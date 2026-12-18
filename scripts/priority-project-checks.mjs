import { mkdir, writeFile, readFile } from "node:fs/promises";

const config = JSON.parse(await readFile("config/sentinel.json", "utf8"));
const owner = config.owner;
const token = process.env.SENTINEL_GITHUB_TOKEN || process.env.GITHUB_TOKEN || "";
if (!token) throw new Error("Missing SENTINEL_GITHUB_TOKEN.");
const headers = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "SENTINEL-PRIME-Priority-Project-Checks",
  Authorization: `Bearer ${token}`
};
async function github(path, allow404 = false) {
  const response = await fetch(`https://api.github.com${path}`, { headers });
  if (allow404 && response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub API ${response.status} for ${path}`);
  return response.json();
}
function decode(file) {
  if (!file?.content || file.encoding !== "base64") return "";
  return Buffer.from(file.content.replace(/\n/g, ""), "base64").toString("utf8");
}
const results = [];
for (const target of config.priority_projects || []) {
  const repo = await github(`/repos/${owner}/${target.repository}`);
  const tree = await github(`/repos/${owner}/${target.repository}/git/trees/${encodeURIComponent(repo.default_branch)}?recursive=1`);
  const paths = (tree.tree || []).filter(item => item.type === "blob").map(item => item.path);
  const indexFile = await github(`/repos/${owner}/${target.repository}/contents/index.html?ref=${encodeURIComponent(repo.default_branch)}`);
  const index = decode(indexFile);
  const readmeFile = await github(`/repos/${owner}/${target.repository}/readme`);
  const readme = decode(readmeFile);
  const qualityRuns = await github(`/repos/${owner}/${target.repository}/actions/workflows/calidad.yml/runs?per_page=1`, true);
  const watchRuns = await github(`/repos/${owner}/${target.repository}/actions/workflows/vigilancia-autonoma.yml/runs?per_page=1`, true);
  const latestQualityRun = qualityRuns?.workflow_runs?.[0] || null;
  const latestWatchRun = watchRuns?.workflow_runs?.[0] || null;
  const browserTestFiles = paths.filter(path => /(^|\/)(playwright\.config\.|tests?\/).*(\.spec\.|\.test\.)|playwright\.config\./i.test(path));
  const roomButtons = [...index.matchAll(/data-room-open\s*=\s*["'][^"']+["']/gi)].length;
  const version = index.match(/<meta[^>]+name=["']application-version["'][^>]+content=["']([^"']+)/i)?.[1] || null;
  const workflowFiles = paths.filter(path => path.startsWith(".github/workflows/") && /\.ya?ml$/i.test(path));
  const checks = [
    { name: "repository_exists_and_not_archived", pass: !repo.archived, detail: repo.archived ? "Repository is archived." : "Repository is active." },
    { name: "root_index_exists", pass: paths.includes("index.html"), detail: paths.includes("index.html") ? "index.html exists." : "Root index missing." },
    { name: "expected_initiative_count", pass: roomButtons === target.expected_initiatives, detail: `Found ${roomButtons} room-open controls; expected ${target.expected_initiatives}.` },
    { name: "application_version_declared", pass: Boolean(version), detail: version ? `Declared application version ${version}.` : "No application-version metadata detected." },
    { name: "readme_declares_nine_initiatives", pass: /nueve iniciativas|nueve proyectos/i.test(readme), detail: /nueve iniciativas|nueve proyectos/i.test(readme) ? "README describes the nine-part portfolio." : "README does not explicitly describe nine initiatives." },
    { name: "quality_workflow_present", pass: workflowFiles.some(path => /calidad/i.test(path)), detail: workflowFiles.some(path => /calidad/i.test(path)) ? "Quality workflow file detected." : "No quality workflow filename detected." },
    { name: "autonomous_watch_workflow_present", pass: workflowFiles.some(path => /vigilancia-autonoma/i.test(path)), detail: workflowFiles.some(path => /vigilancia-autonoma/i.test(path)) ? "Autonomous-watch workflow file detected; its permissions and behavior require separate review." : "No autonomous-watch workflow filename detected.",
    { name: "browser_test_assets_detected", pass: browserTestFiles.length > 0, detail: browserTestFiles.length ? `${browserTestFiles.length} likely browser-test files/configs detected.` : "No obvious browser-test files/config detected." },
    { name: "latest_quality_workflow", pass: latestQualityRun?.conclusion === "success", detail: latestQualityRun ? `Latest run: ${latestQualityRun.status}/${latestQualityRun.conclusion || "pending"} at ${latestQualityRun.updated_at}.` : "No quality workflow run found." },
    { name: "latest_autonomous_watch_workflow", pass: latestWatchRun?.conclusion === "success", detail: latestWatchRun ? `Latest run: ${latestWatchRun.status}/${latestWatchRun.conclusion || "pending"} at ${latestWatchRun.updated_at}.` : "No autonomous-watch workflow run found." },
    { name: "browser_test_assets_detected", pass: browserTestFiles.length > 0, detail: browserTestFiles.length ? `${browserTestFiles.length} likely browser-test files/configs detected.` : "No obvious browser-test files/config detected." },
    { name: "latest_quality_workflow", pass: latestQualityRun?.conclusion === "success", detail: latestQualityRun ? `Latest run: ${latestQualityRun.status}/${latestQualityRun.conclusion || "pending"} at ${latestQualityRun.updated_at}.` : "No quality workflow run found." },
    { name: "latest_autonomous_watch_workflow", pass: latestWatchRun?.conclusion === "success", detail: latestWatchRun ? `Latest run: ${latestWatchRun.status}/${latestWatchRun.conclusion || "pending"} at ${latestWatchRun.updated_at}.` : "No autonomous-watch workflow run found." }
  ];
  results.push({
    repository: target.repository, repository_url: repo.html_url, public_url: target.public_url,
    default_branch: repo.default_branch, pushed_at: repo.pushed_at,
    application_version: version, initiative_controls_found: roomButtons,
    expected_initiatives: target.expected_initiatives, workflow_files: workflowFiles,
    browser_test_files: browserTestFiles,
    latest_quality_run: latestQualityRun ? { id: latestQualityRun.id, status: latestQualityRun.status, conclusion: latestQualityRun.conclusion, updated_at: latestQualityRun.updated_at, url: latestQualityRun.html_url } : null,
    latest_watch_run: latestWatchRun ? { id: latestWatchRun.id, status: latestWatchRun.status, conclusion: latestWatchRun.conclusion, updated_at: latestWatchRun.updated_at, url: latestWatchRun.html_url } : null,
    file_count: paths.length, checks, status: checks.every(check => check.pass) ? "passed" : "needs-review",
    mode: "read-only-github-source-inspection-no-project-execution"
  });
}
const summary = {
  generated_at: new Date().toISOString(), configured: (config.priority_projects || []).length,
  passed: results.filter(result => result.status === "passed").length,
  needs_review: results.filter(result => result.status === "needs-review").length,
  mode: "read-only-priority-project-integrity", results
};
await mkdir("sentinel-report", { recursive: true });
await writeFile("sentinel-report/priority-projects.json", JSON.stringify(summary, null, 2) + "\n");
const rows = results.map(result => `| [${result.repository}](${result.repository_url}) | ${result.application_version || "—"} | ${result.initiative_controls_found}/${result.expected_initiatives} | ${result.status} | ${result.checks.filter(check => !check.pass).map(check => check.name).join(", ") || "—"} |`).join("\n");
const markdown = `# SENTINEL PRIME — Priority project integrity

- Generated: ${summary.generated_at}
- Configured priority projects: ${summary.configured}
- Passed: ${summary.passed}
- Needs review: ${summary.needs_review}

| Project | Declared version | Initiative controls | Status | Review signals |
|---|---|---:|---|---|
${rows}

## Safety

- Read-only GitHub source inspection.
- No project JavaScript is executed and no monitored repository is modified.
- The public homepage is checked separately by the HTTP smoke stage.
- Filename detection does not certify workflow safety; workflow contents need a separate review.
`;
await writeFile("sentinel-report/priority-projects.md", markdown);
console.log(`Priority project checks complete: ${summary.configured} configured; ${summary.passed} passed; ${summary.needs_review} need review.`);
