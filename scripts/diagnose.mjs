import { mkdir, writeFile } from "node:fs/promises";\nimport { posix as pathPosix } from "node:path";

const owner = process.env.SENTINEL_OWNER || "eliasmartinezcultural-glitch";
const token = process.env.SENTINEL_GITHUB_TOKEN || process.env.GITHUB_TOKEN || "";
const headers = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "SENTINEL-PRIME-Project-Diagnostics"
};
if (!token) throw new Error("Missing SENTINEL_GITHUB_TOKEN.");
headers.Authorization = `Bearer ${token}`;

async function github(path) {
  const response = await fetch(`https://api.github.com${path}`, { headers });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub API ${response.status} for ${path}: ${body.slice(0, 220)}`);
  }
  return response.json();
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      try { results[index] = await worker(items[index]); }
      catch (error) { results[index] = { name: items[index].name, diagnostic_error: error.message }; }
      await sleep(80);
    }
  }));
  return results;
}

function decodeContent(file) {
  if (!file || file.encoding !== "base64" || !file.content) return "";
  return Buffer.from(file.content.replace(/\n/g, ""), "base64").toString("utf8");
}
function hasPath(paths, pattern) { return paths.some(path => pattern.test(path)); }
function htmlChecks(path, source) {
  const checks = [];
  if (!/<title(?:\s|>)/i.test(source)) checks.push({ code: "HTML_TITLE_MISSING", severity: "medium", file: path, detail: "No se detectó una etiqueta title." });
  if (!/<html[^>]+lang\s*=/i.test(source)) checks.push({ code: "HTML_LANG_MISSING", severity: "medium", file: path, detail: "No se detectó el atributo lang en html." });
  if (!/<meta[^>]+name\s*=\s*["']viewport["']/i.test(source)) checks.push({ code: "VIEWPORT_MISSING", severity: "medium", file: path, detail: "No se detectó la configuración viewport para móviles." });
  const images = [...source.matchAll(/<img\b[^>]*>/gi)].map(match => match[0]);
  const missingAlt = images.filter(tag => !/\balt\s*=/i.test(tag));
  if (missingAlt.length) checks.push({ code: "IMG_ALT_MISSING", severity: "medium", file: path, count: missingAlt.length, detail: `${missingAlt.length} imagen(es) sin atributo alt detectable.` });
  const blankLinks = [...source.matchAll(/<a\b[^>]*target\s*=\s*["']_blank["'][^>]*>/gi)].map(match => match[0]);
  const unsafeBlank = blankLinks.filter(tag => !/\brel\s*=\s*["'][^"']*(noopener|noreferrer)/i.test(tag));
  if (unsafeBlank.length) checks.push({ code: "TARGET_BLANK_REL", severity: "low", file: path, count: unsafeBlank.length, detail: `${unsafeBlank.length} enlace(s) target=_blank sin rel noopener/noreferrer detectable.` });
  if (!/<main(?:\s|>)/i.test(source)) checks.push({ code: "MAIN_LANDMARK_MISSING", severity: "low", file: path, detail: "No se detectó una región main; verificar estructura semántica." });
  return checks;
}

function staticReferenceChecks(htmlPath, source, repositoryPaths) {
  const known = new Set(repositoryPaths);
  const ids = new Set([...source.matchAll(/\\bid\\s*=\\s*["']([^"']+)["']/gi)].map(match => match[1]));
  const baseMatch = source.match(/<base\\b[^>]*href\\s*=\\s*["']([^"']+)["']/i);
  const baseHref = baseMatch?.[1]?.trim() || "";
  const externalBase = /^(?:[a-z][a-z0-9+.-]*:|\\/\\/)/i.test(baseHref);
  const basePathname = baseHref.split(/[?#]/)[0];
  const baseTarget = baseHref && !externalBase
    ? pathPosix.normalize(pathPosix.join(pathPosix.dirname(htmlPath), basePathname))
    : "";
  const baseDirectory = baseHref && !externalBase
    ? (basePathname.endsWith("/") ? baseTarget : pathPosix.dirname(baseTarget))
    : pathPosix.dirname(htmlPath);
  const references = [];
  const tags = [...source.matchAll(/<(?:a|area|link|script|img|source|video|audio|iframe|object|embed)\\b[^>]*>/gi)].map(match => match[0]);
  for (const tag of tags) {
    const tagName = (tag.match(/^<([a-z]+)/i)?.[1] || "").toLowerCase();
    const attrs = tag.matchAll(/\\b(href|src|poster|data)\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))/gi);
    for (const attr of attrs) {
      const attribute = attr[1].toLowerCase();
      const raw = (attr[2] ?? attr[3] ?? attr[4] ?? "").trim();
      if (!raw || /^(?:[a-z][a-z0-9+.-]*:|\\/\\/|data:|blob:|javascript:|mailto:|tel:|sms:|#)/i.test(raw)) {
        if (raw.startsWith("#") && raw.length > 1 && !ids.has(decodeURIComponentSafe(raw.slice(1)))) {
          references.push({ source: htmlPath, tag: tagName, attribute, target: raw, status: "missing-fragment" });
        }
        continue;
      }
      if (externalBase && !raw.startsWith("/")) continue;
      if (raw.startsWith("{") || raw.includes("{{") || raw.includes("${")) continue;
      let pathname;
      try { pathname = decodeURIComponent(raw.split(/[?#]/)[0]); } catch { continue; }
      if (!pathname) continue;
      const rootRelative = pathname.startsWith("/");
      let resolved = pathPosix.normalize(rootRelative ? pathname.slice(1) : pathPosix.join(baseDirectory, pathname));
      if (resolved === ".") resolved = "";
      const candidates = [resolved];
      if (resolved && resolved.endsWith("/")) candidates.push(resolved + "index.html", resolved + "index.htm");
      else if (resolved && !pathPosix.extname(resolved)) candidates.push(resolved + "/index.html", resolved + "/index.htm");
      const exists = candidates.some(candidate => known.has(candidate));
      if (!exists) references.push({ source: htmlPath, tag: tagName, attribute, target: raw, resolved, status: "missing-file" });
    }
  }
  const missing = references.filter(item => item.status.startsWith("missing"));
  return {
    html_file: htmlPath,
    elements_inspected: tags.length,
    missing_count: missing.length,
    missing: missing.slice(0, 50),
    truncated: missing.length > 50,
    mode: "static-tree-resolution-no-network-no-execution"
  };
}

function decodeURIComponentSafe(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}


const discovered = [];
for (let page = 1; ; page++) {
  const batch = await github(`/user/repos?visibility=all&affiliation=owner&sort=updated&per_page=100&page=${page}`);
  discovered.push(...batch.filter(repo => repo.owner?.login?.toLowerCase() === owner.toLowerCase()));
  if (batch.length < 100) break;
}
const targets = discovered.filter(repo => repo.name !== "SENTINEL--PRIME");

const results = await mapLimit(targets, 4, async repo => {
  const base = {
    name: repo.name, url: repo.html_url, visibility: repo.private ? "private" : "public",
    default_branch: repo.default_branch, language: repo.language || null,
    description: repo.description || null, topics: repo.topics || [],
    license: repo.license?.spdx_id || null, size_kb: repo.size || 0,
    created_at: repo.created_at, updated_at: repo.updated_at,
    pushed_at: repo.pushed_at, archived: repo.archived, homepage: repo.homepage || null
  };
  const treeData = await github(`/repos/${owner}/${repo.name}/git/trees/${encodeURIComponent(repo.default_branch)}?recursive=1`);
  const entries = treeData.tree || [];
  const paths = entries.filter(item => item.type === "blob").map(item => item.path);
  const rootNames = paths.filter(path => !path.includes("/"));
  const htmlFiles = paths.filter(path => /\.html?$/i.test(path) && !/(^|\/)(vendor|node_modules|dist|build|chrome-extension|browser-extension|extension)\//i.test(path) && !/(^|\/)(offscreen|background|service-worker)\.html$/i.test(path)).slice(0, 4);
  const packagePath = paths.includes("package.json") ? "package.json" : null;
  const importantPaths = paths.filter(path => /^(index\.html|README(?:\.|$)|package\.json|pyproject\.toml|requirements\.txt|Pipfile|Dockerfile|docker-compose\.yml|vercel\.json|netlify\.toml|wrangler\.toml|firebase\.json|CNAME|\.nojekyll|vite\.config\.|astro\.config\.|next\.config\.|_config\.yml|\.github\/workflows\/|src\/|app\/|pages\/|public\/|assets\/|docs\/)/i.test(path)).slice(0, 100);
  const readme = paths.find(path => /^readme(?:\.|$)/i.test(path));
  const workflows = paths.filter(path => path.startsWith(".github/workflows/") && /\.(yml|yaml)$/i.test(path));
  const tests = paths.filter(path => /(^|\/)(__tests__|tests?|spec)\//i.test(path) || /\.(test|spec)\.[cm]?[jt]sx?$/i.test(path));
  const configs = {
    package_json: Boolean(packagePath),
    lockfile: paths.some(path => /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?)$/.test(path)),
    python_project: paths.some(path => ["pyproject.toml","requirements.txt","Pipfile"].includes(path)),
    static_site_config: paths.some(path => ["vite.config.js","vite.config.ts","astro.config.mjs","next.config.js","next.config.mjs","_config.yml"].includes(path)),
    github_workflows: workflows.length > 0,
    test_files_detected: tests.length
  };
  const findings = [];
  if (!readme) findings.push({ code: "README_MISSING", severity: "low", detail: "No se encontró README en el repositorio." });
  if (treeData.truncated) findings.push({ code: "TREE_TRUNCATED", severity: "medium", detail: "GitHub devolvió un árbol incompleto; el diagnóstico puede no cubrir todos los archivos." });
  if (!configs.github_workflows) findings.push({ code: "CI_WORKFLOW_MISSING", severity: "info", detail: "No se detectaron workflows de GitHub Actions." });
  if (!tests.length) findings.push({ code: "TESTS_NOT_DETECTED", severity: "info", detail: "No se detectaron archivos de pruebas con los patrones conocidos; no prueba que el proyecto carezca de tests." });
  if (repo.archived) findings.push({ code: "REPOSITORY_ARCHIVED", severity: "info", detail: "Repositorio archivado; no proponer cambios automáticos." });

  let packageScripts = [];
  let packageMetadata = null;
  if (packagePath) {
    try {
      const file = await github(`/repos/${owner}/${repo.name}/contents/package.json?ref=${encodeURIComponent(repo.default_branch)}`);
      const pkg = JSON.parse(decodeContent(file));
      packageScripts = Object.keys(pkg.scripts || {});
      packageMetadata = { name: pkg.name || null, description: pkg.description || null, version: pkg.version || null, scripts: pkg.scripts || {}, dependency_names: Object.keys(pkg.dependencies || {}).slice(0, 30), dev_dependency_names: Object.keys(pkg.devDependencies || {}).slice(0, 30) };
      if (!packageScripts.includes("build")) findings.push({ code: "BUILD_SCRIPT_NOT_DETECTED", severity: "info", file: "package.json", detail: "No se detectó script build; revisar si corresponde a este proyecto." });
    } catch (error) {
      findings.push({ code: "PACKAGE_JSON_UNREADABLE", severity: "medium", file: "package.json", detail: error.message });
    }
  }

  const inspectedHtml = [];\n  const referenceChecks = [];
  for (const path of htmlFiles) {
    try {
      const file = await github(`/repos/${owner}/${repo.name}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(repo.default_branch)}`);
      const source = decodeContent(file);
      if (!source) {
        inspectedHtml.push({ file: path, status: "not_decoded" });
        continue;
      }
      inspectedHtml.push({ file: path, status: "inspected", bytes: Buffer.byteLength(source) });
      findings.push(...htmlChecks(path, source));\n      const referenceCheck = staticReferenceChecks(path, source, paths);\n      referenceChecks.push(referenceCheck);\n      if (referenceCheck.missing_count) findings.push({ code: "HTML_LOCAL_REFERENCE_MISSING", severity: "medium", file: path, count: referenceCheck.missing_count, detail: `${referenceCheck.missing_count} referencia(s) local(es) no resuelta(s) en el árbol del repositorio.` });
    } catch (error) {
      inspectedHtml.push({ file: path, status: "error", error: error.message });
    }
  }

  const severityCount = ["high","medium","low","info"].reduce((acc, level) => {
    acc[level] = findings.filter(item => item.severity === level).length;
    return acc;
  }, {});
  return {
    ...base, file_count: paths.length, root_file_count: rootNames.length,
    root_files: rootNames.slice(0, 80), important_paths: importantPaths,
    workflow_files: workflows, has_readme: Boolean(readme), readme_path: readme || null, html_files_found: htmlFiles.length,
    html_files_inspected: inspectedHtml, html_reference_checks: referenceChecks, configs, package_scripts: packageScripts, package_metadata: packageMetadata,
    findings, finding_counts: severityCount,
    diagnostic_scope: "repository tree, selected configuration and up to four HTML files; static heuristic checks only",
    tree_truncated: Boolean(treeData.truncated)
  };
});

const summary = {
  generated_at: new Date().toISOString(), owner,
  repositories_discovered: discovered.length, repositories_diagnosed: results.length,
  repositories_with_errors: results.filter(item => item.diagnostic_error).length,
  findings_total: results.reduce((sum, item) => sum + (item.findings?.length || 0), 0),
  mode: "read-only-static-diagnostics",
  limitations: [
    "No application is executed or built.",\n    "Local HTML href/src/poster/data references are checked against the repository tree; this is static path resolution, not browser navigation or HTTP validation.",
    "No dependency installation, browser test, visual regression or live-site check is performed.",
    "HTML checks are heuristic and require human verification.",
    "A missing test/config pattern is not proof that the project has no tests."
  ],
  repositories: results
};

await mkdir("sentinel-report", { recursive: true });
await writeFile("sentinel-report/diagnostics.json", JSON.stringify(summary, null, 2) + "\n");
const rows = results.map(item => {
  const c = item.finding_counts || {};
  return `| [${item.name}](${item.url}) | ${item.file_count ?? "—"} | ${item.html_files_inspected?.filter(x => x.status === "inspected").length ?? 0} | ${c.high || 0} | ${c.medium || 0} | ${c.low || 0} | ${c.info || 0} | ${item.diagnostic_error ? "Error" : "OK"} |`;
}).join("\n");
const detail = results.map(item => {
  const list = (item.findings || []).map(f => `- **${f.severity.toUpperCase()} · ${f.code}**${f.file ? ` (${f.file})` : ""}: ${f.detail}`).join("\n");
  return `## ${item.name}\n\n${item.diagnostic_error ? `Diagnostic error: ${item.diagnostic_error}` : list || "No heuristic findings."}`;
}).join("\n\n");
const markdown = `# SENTINEL PRIME — Project diagnostics

- Generated: ${summary.generated_at}
- Repositories discovered: ${summary.repositories_discovered}
- Repositories diagnosed: ${summary.repositories_diagnosed}
- Diagnostic errors: ${summary.repositories_with_errors}
- Heuristic findings: ${summary.findings_total}
- Mode: read-only

> This report is an initial static diagnostic, not a certification of quality or security. Findings are signals to verify, not confirmed defects.

| Repository | Files | HTML inspected | High | Medium | Low | Info | Status |
|---|---:|---:|---:|---:|---:|---:|---|
${rows}

## Scope and limitations

${summary.limitations.map(item => `- ${item}`).join("\n")}

## Findings by repository

${detail}
`;
await writeFile("sentinel-report/diagnostics.md", markdown);
console.log(`SENTINEL diagnostics complete: ${results.length} repositories; ${summary.findings_total} heuristic findings; ${summary.repositories_with_errors} errors.`);
