import { readFile, writeFile } from "node:fs/promises";

const diagnostics = JSON.parse(await readFile("sentinel-report/diagnostics.json", "utf8"));
const policyConfig = JSON.parse(await readFile("config/sentinel.json", "utf8"));
const owner = diagnostics.owner;
const priorityProjects = new Map((policyConfig.priority_projects || []).map(project => [project.repository, project]));
const token = process.env.SENTINEL_GITHUB_TOKEN || process.env.GITHUB_TOKEN || "";
if (!token) throw new Error("Missing SENTINEL_GITHUB_TOKEN.");
const headers = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "SENTINEL-PRIME-Project-Profiler",
  Authorization: `Bearer ${token}`
};
async function github(path) {
  const response = await fetch(`https://api.github.com${path}`, { headers });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub API ${response.status} for ${path}`);
  return response.json();
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function mapLimit(items, limit, worker) {
  const out = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({length: Math.min(limit, items.length)}, async () => {
    while (cursor < items.length) {
      const i = cursor++;
      try { out[i] = await worker(items[i]); }
      catch (error) { out[i] = { name: items[i].name, profile_error: error.message }; }
      await sleep(90);
    }
  }));
  return out;
}
function decode(file) {
  if (!file?.content || file.encoding !== "base64") return "";
  return Buffer.from(file.content.replace(/\n/g, ""), "base64").toString("utf8");
}
function cleanReadme(raw) {
  const text = raw
    .replace(/<[^>]*>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s*[-*#>\x60]+\s*/gm, "")
    .replace(/\x60{1,3}/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return text.slice(0, 900);
}
function classify(repo) {
  const deps = new Set([
    ...(repo.package_metadata?.dependency_names || []),
    ...(repo.package_metadata?.dev_dependency_names || [])
  ].map(x => x.toLowerCase()));
  const evidence = [];
  const add = (name, when) => { if (when) evidence.push(name); };
  add("React", deps.has("react"));
  add("Vite", deps.has("vite"));
  add("Next.js", deps.has("next"));
  add("Astro", deps.has("astro"));
  add("Vue", deps.has("vue"));
  add("Svelte", deps.has("svelte"));
  add("Tailwind CSS", deps.has("tailwindcss"));
  add("Bootstrap", deps.has("bootstrap"));
  add("Express", deps.has("express"));
  add("Three.js", deps.has("three"));
  add("Playwright", deps.has("@playwright/test") || deps.has("playwright"));
  add("Jest", deps.has("jest"));
  add("Vitest", deps.has("vitest"));
  if (repo.configs?.python_project) evidence.push("Python project marker");
  if (repo.html_files_found > 0) evidence.push("HTML documents");
  if (repo.configs?.github_workflows) evidence.push("GitHub Actions");
  if (repo.configs?.static_site_config) evidence.push("Static-site configuration");
  let type = "unclassified";
  if (deps.has("next")) type = "web-application-nextjs";
  else if (deps.has("astro")) type = "content-site-astro";
  else if (deps.has("vite") && deps.has("react")) type = "web-application-react-vite";
  else if (deps.has("vite") && deps.has("vue")) type = "web-application-vue-vite";
  else if (repo.configs?.python_project && repo.html_files_found) type = "hybrid-python-web";
  else if (repo.configs?.python_project) type = "python-project";
  else if (repo.html_files_found && !repo.configs?.package_json) type = "static-web-project";
  else if (repo.configs?.package_json) type = "javascript-project";
  const confidence = (repo.package_metadata || repo.configs?.python_project) ? "medium" : "low";
  return { type, confidence, technology_evidence: [...new Set(evidence)] };
}
const now = Date.now();
const profiles = await mapLimit(diagnostics.repositories.filter(r => !r.diagnostic_error), 4, async repo => {
  let readmeText = "";
  let readmeStatus = repo.has_readme ? "declared-but-unread" : "missing";
  if (repo.has_readme) {
    const file = await github(`/repos/${owner}/${repo.name}/readme`);
    if (file) {
      readmeText = decode(file);
      readmeStatus = readmeText ? "read" : "not-decoded";
    } else readmeStatus = "not-found";
  }
  const purposeExcerpt = cleanReadme(readmeText);
  const boundaryPolicy = (policyConfig.project_boundaries || []).find(rule => rule.repository === repo.name) || null;
  const boundaryText = [repo.description, repo.package_metadata?.description, readmeText].filter(Boolean).join("\\n").toLowerCase();
  const boundaryMatches = boundaryPolicy ? boundaryPolicy.forbidden_references.filter(term => boundaryText.includes(term.toLowerCase())) : [];
  const boundaryReview = !boundaryPolicy ? "not-configured" : boundaryMatches.length ? "manual-review-required" : "no-keyword-conflict-detected";
  const packageDescription = repo.package_metadata?.description || null;
  const repositoryDescription = repo.description || null;
  const purposeConfidence = repositoryDescription ? "medium"
    : packageDescription ? "medium"
    : purposeExcerpt.length >= 120 ? "low" : "very-low";
  const stack = classify(repo);
  const priorityProject = priorityProjects.get(repo.name) || null;
  const deployWorkflow = (repo.workflow_files || []).filter(path => /deploy|pages|publish|release|hosting/i.test(path));
  const deploymentEvidence = [];
  if (repo.homepage) deploymentEvidence.push(repo.homepage.includes(".github.io") ? "GitHub Pages homepage URL" : "repository homepage URL");
  if (repo.important_paths?.some(path => /^CNAME$/i.test(path))) deploymentEvidence.push("CNAME file");
  if (repo.important_paths?.some(path => /^_config\.yml$/i.test(path))) deploymentEvidence.push("Jekyll configuration");
  if (repo.important_paths?.some(path => /^vercel\.json$/i.test(path))) deploymentEvidence.push("Vercel configuration");
  if (repo.important_paths?.some(path => /^netlify\.toml$/i.test(path))) deploymentEvidence.push("Netlify configuration");
  if (repo.important_paths?.some(path => /^wrangler\.toml$/i.test(path))) deploymentEvidence.push("Cloudflare Wrangler configuration");
  if (deployWorkflow.length) deploymentEvidence.push("deployment-related workflow filename");
  if (repo.important_paths?.some(path => /^index\.html$/i.test(path))) deploymentEvidence.push("root index.html");
  let activity = "unknown";
  let daysSincePush = null;
  if (repo.pushed_at) {
    daysSincePush = Math.max(0, Math.floor((now - Date.parse(repo.pushed_at)) / 86400000));
    activity = daysSincePush <= 30 ? "recent-activity"
      : daysSincePush <= 180 ? "some-recent-activity"
      : daysSincePush <= 365 ? "low-recent-activity" : "no-recent-push-over-one-year";
  }
  return {
    name: repo.name, url: repo.url, archived: repo.archived,
    visibility: repo.visibility, description: repositoryDescription || packageDescription,
    purpose_source: repositoryDescription ? "GitHub repository description"
      : packageDescription ? "package.json description"
      : readmeStatus === "read" ? "README excerpt" : "not-documented",
    purpose_confidence: purposeConfidence,
    purpose_excerpt: purposeExcerpt || null,
    readme_status: readmeStatus,
    boundary_policy: boundaryPolicy?.policy || null,
    boundary_review: boundaryReview,
    boundary_matches: boundaryMatches,
    stack_hypothesis: stack.type, stack_confidence: stack.confidence,
    technology_evidence: stack.technology_evidence,
    package_scripts: repo.package_scripts || [],
    package_name: repo.package_metadata?.name || null,
    package_version: repo.package_metadata?.version || null,
    important_paths: repo.important_paths || [],
    workflow_files: repo.workflow_files || [],
    deployment_hypothesis: deploymentEvidence.length ? "deployment-signals-detected" : "deployment-not-detected",
    deployment_evidence: deploymentEvidence,
    homepage: priorityProject?.public_url || repo.homepage,
    priority: priorityProject?.priority || "standard",
    priority_reason: priorityProject?.purpose || null,
    monitoring_scope: priorityProject?.monitoring_scope || [],
    monitoring_autonomy: priorityProject?.autonomy || "standard-read-only-policy",
    expected_initiatives: priorityProject?.expected_initiatives || null,
    license: repo.license,
    default_branch: repo.default_branch,
    language_signal: repo.language,
    file_count: repo.file_count,
    last_push: repo.pushed_at,
    days_since_push: daysSincePush,
    activity_signal: activity,
    profile_caveat: "Purpose and technology are extracted from repository metadata and README; stack and deployment labels are hypotheses, not runtime verification."
  };
});
const summary = {
  generated_at: new Date().toISOString(),
  owner,
  repositories_profiled: profiles.length,
  repositories_with_profile_errors: profiles.filter(p => p.profile_error).length,
  mode: "read-only-repository-profiles",
  profiles
};
await writeFile("sentinel-report/profiles.json", JSON.stringify(summary, null, 2) + "\n");
const rows = profiles.map(p => `| [${p.name}](${p.url}) | ${(p.description || p.purpose_excerpt || "Not documented").replaceAll("|", "/").slice(0, 120)} | ${p.stack_hypothesis} | ${p.stack_confidence} | ${p.activity_signal} | ${p.deployment_hypothesis} | ${p.boundary_review} |`).join("\n");
const markdown = `# SENTINEL PRIME — Project profiles

- Generated: ${summary.generated_at}
- Profiles: ${summary.repositories_profiled}
- Profile errors: ${summary.repositories_with_profile_errors}
- Mode: read-only

> Profiles distinguish repository facts from hypotheses. No application is executed and no repository is modified.

| Project | Declared purpose / README excerpt | Stack hypothesis | Confidence | Activity signal | Deployment signal | Boundary review |
|---|---|---|---|---|---|
${rows}

## Interpretation rules

- Repository and package descriptions are metadata, not independent validation of product purpose.
- README excerpts are source-derived context, not a complete specification.
- Technology labels are hypotheses based on manifests and file signals.
- A recent push does not prove the project is healthy or deployed.
- No deployment signal does not prove the site is offline.
- Archived repositories remain observation-only.
`;
await writeFile("sentinel-report/profiles.md", markdown);
console.log(`Project profiles complete: ${profiles.length} profiles; ${summary.repositories_with_profile_errors} errors.`);
