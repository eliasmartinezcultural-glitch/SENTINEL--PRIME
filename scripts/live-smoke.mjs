import { mkdir, writeFile, readFile } from "node:fs/promises";
import { isIP } from "node:net";

const report = JSON.parse(await readFile("sentinel-report/profiles.json", "utf8"));
const candidates = report.profiles.filter(p => p.visibility === "public" && p.homepage).sort((a, b) => (a.priority === "high" ? 0 : 1) - (b.priority === "high" ? 0 : 1) || a.name.localeCompare(b.name)).slice(0, 10);

function isSafePublicHttps(raw) {
  let url;
  try { url = new URL(raw); } catch { return false; }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".test")) return false;
  const ipType = isIP(host.replace(/^\[|\]$/g, ""));
  if (ipType === 6) return false;
  if (ipType === 4) {
    const [a,b] = host.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return false;
  }
  return true;
}
async function check(profile) {
  let current;
  try { current = new URL(profile.homepage); }
  catch { return { name: profile.name, url: profile.homepage, status: "invalid-url", checks: [] }; }
  if (profile.archived) return { name: profile.name, url: profile.homepage, status: "skipped-archived", checks: [] };
  if (!isSafePublicHttps(current.href)) return { name: profile.name, url: profile.homepage, status: "skipped-unsafe-or-non-https", checks: [] };
  try {
    let response = null;
    for (let hop = 0; hop <= 4; hop++) {
      if (!isSafePublicHttps(current.href)) throw new Error("Redirect target rejected by public-HTTPS policy.");
      response = await fetch(current, {
        redirect: "manual",
        signal: AbortSignal.timeout(12000),
        headers: { "User-Agent": "SENTINEL-PRIME-Live-Smoke/1.0", Accept: "text/html" }
      });
      if ([301,302,303,307,308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location) break;
        current = new URL(location, current);
        continue;
      }
      break;
    }
    if (!response) throw new Error("No HTTP response.");
    const contentType = response.headers.get("content-type") || "";
    const length = Number(response.headers.get("content-length") || 0);
    if (length > 2_000_000) return { name: profile.name, url: profile.homepage, final_url: current.href, status: "skipped-over-size-limit", http_status: response.status, checks: [] };
    const body = contentType.includes("text/html") ? await response.text() : "";
    const imageTags = [...body.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]);
    const imagesMissingAlt = imageTags.filter(tag => !/\balt\s*=/i.test(tag)).length;
    const checks = [
      { name: "http_success", pass: response.status >= 200 && response.status < 300, detail: `HTTP ${response.status}` },
      { name: "html_content_type", pass: contentType.toLowerCase().includes("text/html"), detail: contentType || "missing content-type" },
      { name: "document_title", pass: /<title(?:\s|>)/i.test(body), detail: /<title(?:\s|>)/i.test(body) ? "title detected" : "title not detected" },
      { name: "mobile_viewport", pass: /<meta[^>]+name\s*=\s*["']viewport["']/i.test(body), detail: /<meta[^>]+name\s*=\s*["']viewport["']/i.test(body) ? "viewport detected" : "viewport not detected" },
      { name: "html_language", pass: /<html[^>]+lang\s*=/i.test(body), detail: /<html[^>]+lang\s*=/i.test(body) ? "lang detected" : "lang not detected" },
      { name: "main_landmark", pass: /<main(?:\s|>)/i.test(body), detail: /<main(?:\s|>)/i.test(body) ? "main detected" : "main not detected" },
      { name: "image_alt", pass: imagesMissingAlt === 0, detail: `${imagesMissingAlt} image(s) without alt detected in fetched HTML` }
    ];
    return {
      name: profile.name, priority: profile.priority || "standard", url: profile.homepage, final_url: current.href,
      status: checks.every(c => c.pass) ? "passed" : "needs-review",
      http_status: response.status, content_type: contentType,
      bytes_read: Buffer.byteLength(body), images_found: imageTags.length,
      links_found: [...body.matchAll(/<a\b/gi)].length,
      checks
    };
  } catch (error) {
    return { name: profile.name, url: profile.homepage, status: "request-error", error: error.message, checks: [] };
  }
}
const results = [];
for (const profile of candidates) results.push(await check(profile));
const summary = {
  generated_at: new Date().toISOString(),
  candidates_found: report.profiles.filter(p => p.visibility === "public" && p.homepage).length,
  checked: results.length,
  passed: results.filter(r => r.status === "passed").length,
  needs_review: results.filter(r => r.status === "needs-review").length,
  errors: results.filter(r => r.status === "request-error" || r.status === "invalid-url").length,
  skipped: results.filter(r => r.status.startsWith("skipped")).length,
  mode: "unauthenticated-read-only-http-smoke-no-project-code-execution",
  results
};
await writeFile("sentinel-report/live-smoke.json", JSON.stringify(summary, null, 2) + "\n");
const rows = results.map(r => `| [${r.name}](${r.url}) | ${r.priority || "standard"} | ${r.status} | ${r.http_status ?? "—"} | ${(r.checks || []).filter(c => !c.pass).map(c => c.name).join(", ") || "—"} |`).join("\n");
const markdown = `# SENTINEL PRIME — Public homepage smoke checks

- Generated: ${summary.generated_at}
- Public declared homepages found: ${summary.candidates_found}
- Checked: ${summary.checked}
- Passed: ${summary.passed}
- Needs review: ${summary.needs_review}
- Request/URL errors: ${summary.errors}
- Skipped: ${summary.skipped}

> This is a basic unauthenticated HTTP/HTML smoke check. It does not execute JavaScript, run a browser, test forms or certify accessibility.

| Project | Priority | Result | HTTP | Failed signals |
|---|---|---:|---|
${rows}

## Safety

- Only public repositories with an explicitly declared HTTPS homepage are considered.
- No guessed URLs, credentials, cookies or project code execution.
- Redirects are revalidated and private/local IP targets are rejected.
- At most ten homepages are checked per run.
- HTML checks are heuristic and require manual review.
`;
await writeFile("sentinel-report/live-smoke.md", markdown);
console.log(`Live smoke checks complete: ${summary.checked} URLs; ${summary.passed} passed; ${summary.needs_review} need review; ${summary.errors} errors.`);
