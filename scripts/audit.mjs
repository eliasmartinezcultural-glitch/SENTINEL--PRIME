import { mkdir, writeFile } from "node:fs/promises";

const owner = process.env.SENTINEL_OWNER || "eliasmartinezcultural-glitch";
const token = process.env.SENTINEL_GITHUB_TOKEN || process.env.GITHUB_TOKEN || "";
const headers = {
  "Accept": "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "SENTINEL-PRIME-Portfolio-Audit"
};
if (!token) throw new Error("Missing SENTINEL_GITHUB_TOKEN. Add it as an Actions secret with repository metadata and contents read access.");
headers.Authorization = `Bearer ${token}`;

async function github(path) {
  const response = await fetch(`https://api.github.com${path}`, { headers });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub API ${response.status} for ${path}: ${body.slice(0, 300)}`);
  }
  return response.json();
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      try { results[index] = await worker(items[index]); }
      catch (error) { results[index] = { name: items[index].name, audit_error: error.message }; }
    }
  }));
  return results;
}

const repositories = [];
for (let page = 1; ; page++) {
  const batch = await github(`/user/repos?visibility=all&affiliation=owner&sort=updated&per_page=100&page=${page}`);
  repositories.push(...batch.filter(repo => repo.owner?.login?.toLowerCase() === owner.toLowerCase()));
  if (batch.length < 100) break;
}

const monitored = repositories.filter(repo => repo.name !== "SENTINEL--PRIME");
const audited = await mapLimit(monitored, 5, async repo => {
  let root = [];
  let rootError = null;
  try { root = await github(`/repos/${owner}/${repo.name}/contents?ref=${encodeURIComponent(repo.default_branch)}`); }
  catch (error) { rootError = error.message; }
  const names = Array.isArray(root) ? root.map(item => item.name) : [];
  const hasIndex = names.includes("index.html") || names.includes("index.htm");
  const hasReadme = names.some(name => /^readme(?:\.|$)/i.test(name));
  const hasWorkflow = names.includes(".github");
  const likelyWeb = hasIndex || names.some(name => ["package.json","vite.config.js","next.config.js","astro.config.mjs"].includes(name));
  return {
    name: repo.name,
    url: repo.html_url,
    description: repo.description,
    visibility: repo.private ? "private" : "public",
    default_branch: repo.default_branch,
    archived: repo.archived,
    fork: repo.fork,
    size_kb: repo.size,
    stars: repo.stargazers_count,
    open_issues: repo.open_issues_count,
    created_at: repo.created_at,
    updated_at: repo.updated_at,
    pushed_at: repo.pushed_at,
    homepage: repo.homepage || null,
    language: repo.language || null,
    has_readme: hasReadme,
    has_root_index: hasIndex,
    likely_web_project: likelyWeb,
    has_github_directory: hasWorkflow,
    root_file_count: names.length,
    root_scan_error: rootError
  };
});

const report = {
  generated_at: new Date().toISOString(),
  owner,
  repositories_discovered: repositories.length,
  repositories_audited: audited.length,
  private_repositories_visible_to_token: repositories.filter(repo => repo.private).length,
  audit_mode: "read-only",
  note: "Metadata and root-directory inventory only. No source code is changed and no quality claim is inferred from repository size or metadata.",
  repositories: audited
};

await mkdir("sentinel-report", { recursive: true });
await writeFile("sentinel-report/portfolio.json", JSON.stringify(report, null, 2) + "\n");
const rows = audited.map(repo => `| [${repo.name}](${repo.url}) | ${repo.visibility} | ${repo.default_branch} | ${repo.language || "—"} | ${repo.pushed_at ? repo.pushed_at.slice(0,10) : "—"} | ${repo.has_readme ? "Sí" : "No"} | ${repo.has_root_index ? "Sí" : "No"} |`).join("\n");
const markdown = `# SENTINEL PRIME — Portfolio audit

- Generated: ${report.generated_at}
- Owner: ${owner}
- Repositories discovered: ${repositories.length}
- Repositories audited: ${audited.length}
- Mode: read-only

> This first-stage audit inventories repository metadata and root files. It does not yet inspect application behavior, accessibility, security vulnerabilities or deployed pages.

| Repository | Visibility | Default branch | Main language | Last push | README | Root index |
|---|---|---|---|---|---|---|
${rows}

## Errors
${audited.filter(repo => repo.audit_error || repo.root_scan_error).map(repo => `- **${repo.name}:** ${repo.audit_error || repo.root_scan_error}`).join("\n") || "- None reported"}
`;
await writeFile("sentinel-report/portfolio.md", markdown);
console.log(`SENTINEL audit complete: ${audited.length}/${repositories.length} repositories audited.`);
