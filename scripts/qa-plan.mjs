import { readFile, writeFile } from "node:fs/promises";

const profiles = JSON.parse(await readFile("sentinel-report/profiles.json", "utf8"));
const diagnostics = JSON.parse(await readFile("sentinel-report/diagnostics.json", "utf8"));
const liveSmoke = JSON.parse(await readFile("sentinel-report/live-smoke.json", "utf8"));
const liveSmokeByName = new Map(liveSmoke.results.map(result => [result.name, result]));
const diagnosticByName = new Map(diagnostics.repositories.map(repo => [repo.name, repo]));

function planFor(profile) {
  const diagnostic = diagnosticByName.get(profile.name) || {};
  const archived = Boolean(profile.archived);
  const scripts = profile.package_scripts || [];
  const hasLock = Boolean(diagnostic.configs?.lockfile);
  const hasPackage = Boolean(diagnostic.configs?.package_json);
  const python = Boolean(diagnostic.configs?.python_project);
  const testsDetected = Boolean(diagnostic.configs?.test_files_detected);
  const commands = [];
  const checks = [];
  let stackPlan = "manual-review";
  let installPolicy = "no-dependency-install";
  let executionGate = "human-approved-pilot-only";

  if (archived) {
    stackPlan = "archived-observation-only";
    executionGate = "blocked-archived";
    checks.push("Metadata and source-tree observation only; do not execute or modify.");
  } else if (python && hasPackage) {
    stackPlan = "hybrid-python-javascript";
    checks.push("Identify separate Python and JavaScript entry points before selecting a build matrix.");
    executionGate = "manual-stack-review";
  } else if (python) {
    stackPlan = "python";
    checks.push("Check Python syntax with compileall in an isolated runner.");
    if (testsDetected) checks.push("Inspect test configuration and dependencies before running pytest.");
    executionGate = "human-approved-pilot-only";
  } else if (hasPackage) {
    stackPlan = "javascript-node";
    if (hasLock) {
      installPolicy = "npm-ci-lockfile-required";
      commands.push("npm ci");
      if (scripts.includes("build")) commands.push("npm run build");
      if (scripts.includes("test")) commands.push("npm test");
      else if (scripts.includes("test:unit")) commands.push("npm run test:unit");
      else checks.push("No recognized test script; define a project-specific smoke test.");
    } else {
      checks.push("A package manifest exists without a detected lockfile; do not guess an install command.");
      executionGate = "manual-dependency-review";
    }
  } else if (profile.stack_hypothesis === "static-web-project") {
    stackPlan = "static-html-css-js";
    checks.push("Validate HTML document structure, metadata and semantic landmarks.");
    checks.push("Resolve relative CSS, JavaScript, image and navigation references without modifying files.");
    checks.push("After a public deployment URL is verified, run mobile and desktop browser smoke checks.");
  } else {
    checks.push("Identify the actual entry point, runtime and deployment method before selecting checks.");
    executionGate = "manual-stack-review";
  }

  if (profile.homepage) {
    checks.push(`Check only the declared homepage URL: ${profile.homepage}`);
  } else {
    checks.push("No homepage URL is declared; do not invent a GitHub Pages or production URL.");
  }
  if (profile.boundary_review === "manual-review-required") {
    checks.unshift("Owner review required for project-boundary warning before any assisted engineering proposal.");
  }
  if (!archived && profile.activity_signal === "no-recent-push-over-one-year") {
    checks.push("Confirm the project is still maintained before spending effort on runtime automation.");
  }
  if (archived) commands.length = 0;

  return {
    name: profile.name,
    priority: profile.priority || "standard",
    monitoring_scope: profile.monitoring_scope || [],
    monitoring_autonomy: profile.monitoring_autonomy || "standard-read-only-policy",
    url: profile.url,
    archived,
    stack_hypothesis: profile.stack_hypothesis,
    stack_plan: stackPlan,
    purpose_confidence: profile.purpose_confidence,
    activity_signal: profile.activity_signal,
    homepage: profile.homepage,
    install_policy: installPolicy,
    candidate_commands: commands,
    checks,
    execution_gate: executionGate,
    boundary_review: profile.boundary_review,
    live_smoke_status: liveSmokeByName.get(profile.name)?.status || (profile.homepage ? "not-checked" : "no-declared-homepage"),
    expected_initiatives: profile.expected_initiatives || null,
    automation_status: "plan-only-not-executed"
  };
}

const plans = profiles.profiles.map(planFor);
const counts = {
  static_web: plans.filter(p => p.stack_plan === "static-html-css-js").length,
  javascript_node: plans.filter(p => p.stack_plan === "javascript-node").length,
  python: plans.filter(p => p.stack_plan === "python").length,
  hybrid: plans.filter(p => p.stack_plan === "hybrid-python-javascript").length,
  archived: plans.filter(p => p.archived).length,
  manual_review: plans.filter(p => p.execution_gate.includes("manual")).length,
  boundary_review: plans.filter(p => p.boundary_review === "manual-review-required").length,
  commands_proposed: plans.filter(p => p.candidate_commands.length > 0).length
};
const summary = {
  generated_at: new Date().toISOString(),
  repositories_planned: plans.length,
  mode: "qa-planning-only-no-project-code-executed",
  counts,
  plans
};
await writeFile("sentinel-report/qa-plan.json", JSON.stringify(summary, null, 2) + "\n");
const rows = plans.map(p => `| [${p.name}](${p.url}) | ${p.priority} | ${p.stack_plan} | ${p.install_policy} | ${p.execution_gate} | ${p.candidate_commands.join("; ") || "None"} | `).join("\n");
const markdown = `# SENTINEL PRIME — Runtime QA plan

- Generated: ${summary.generated_at}
- Projects planned: ${summary.repositories_planned}
- Mode: planning only; no project code executed.

## Portfolio coverage

| Signal | Count |
|---|---:|
| Static web | ${counts.static_web} |
| JavaScript / Node | ${counts.javascript_node} |
| Python | ${counts.python} |
| Hybrid | ${counts.hybrid} |
| Archived / observation-only | ${counts.archived} |
| Manual stack/dependency review | ${counts.manual_review} |
| Project-boundary review | ${counts.boundary_review} |
| Projects with candidate commands | ${counts.commands_proposed} |

## Project matrix

| Project | Priority | QA plan | Install policy | Execution gate | Candidate commands |
|---|---|---|---|---|
${rows}

## Execution safety

- This report does not run commands in monitored repositories.
- Build and test scripts execute project-controlled code and require isolated runners.
- Install dependencies only when a committed lockfile and known package manager are present.
- Never guess a deployment URL. Use only a declared homepage or independently verified deployment metadata.
- Archived repositories remain observation-only.
- Project-boundary warnings must be resolved by the owner before assisted engineering changes.
- Begin runtime QA with a small, explicitly approved pilot and expand only after results are reproducible.
`;
await writeFile("sentinel-report/qa-plan.md", markdown);
console.log(`QA planning complete: ${plans.length} projects; ${counts.static_web} static web; ${counts.javascript_node} JavaScript; ${counts.python} Python; ${counts.archived} archived.`);
