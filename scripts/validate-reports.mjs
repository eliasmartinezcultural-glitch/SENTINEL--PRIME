import { readFile } from "node:fs/promises";

const diagnostics = JSON.parse(await readFile("sentinel-report/diagnostics.json", "utf8"));
const triage = JSON.parse(await readFile("sentinel-report/triage.json", "utf8"));
const profiles = JSON.parse(await readFile("sentinel-report/profiles.json", "utf8"));
const qaPlan = JSON.parse(await readFile("sentinel-report/qa-plan.json", "utf8"));
const liveSmoke = JSON.parse(await readFile("sentinel-report/live-smoke.json", "utf8"));
const priorityReport = JSON.parse(await readFile("sentinel-report/priority-projects.json", "utf8"));
const errors = [];
if (diagnostics.mode !== "read-only-static-diagnostics") errors.push("Unexpected diagnostics mode.");
if (diagnostics.repositories_diagnosed !== diagnostics.repositories.length) errors.push("Repository count does not match result array.");
if (diagnostics.repositories_with_errors !== diagnostics.repositories.filter(r => r.diagnostic_error).length) errors.push("Diagnostic error count mismatch.");
if (diagnostics.findings_total !== diagnostics.repositories.reduce((n, r) => n + (r.findings?.length || 0), 0)) errors.push("Finding total mismatch.");
const names = diagnostics.repositories.map(r => r.name);
const boundaryPolicies = JSON.parse(await readFile("config/sentinel.json", "utf8")).project_boundaries || [];
for (const policy of boundaryPolicies) {
  const profile = profiles.profiles.find(p => p.name === policy.repository);
  if (!profile) errors.push(`Missing required boundary profile: ${policy.repository}`);
  if (profile && !profile.boundary_review) errors.push(`Missing boundary review status: ${policy.repository}`);
  if (profile?.boundary_review === "manual-review-required" && !profile.boundary_matches?.length) errors.push(`Boundary review has no evidence: ${policy.repository}`);
}
if (profiles.repositories_profiled !== profiles.profiles.length) errors.push("Project profile count mismatch.");
if (qaPlan.repositories_planned !== qaPlan.plans.length) errors.push("QA plan count mismatch.");
if (liveSmoke.results.length > 10) errors.push("Live smoke exceeded the ten-URL safety limit.");
const priorityConfig = JSON.parse(await readFile("config/sentinel.json", "utf8"));
if (priorityReport.configured !== (priorityConfig.priority_projects || []).length) errors.push("Priority project report count mismatch.");
for (const priority of priorityConfig.priority_projects || []) {
  const profile = profiles.profiles.find(item => item.name === priority.repository);
  if (!profile) errors.push(`Configured priority project missing from profiles: ${priority.repository}`);
  if (profile && profile.homepage !== priority.public_url) errors.push(`Priority homepage override mismatch: ${priority.repository}`);
  if (!Number.isInteger(priority.expected_initiatives) || priority.expected_initiatives < 1) errors.push(`Invalid expected initiative count: ${priority.repository}`);
  const check = priorityReport.results.find(item => item.repository === priority.repository);
  if (!check) errors.push(`Missing dedicated integrity report: ${priority.repository}`);
  if (check && check.expected_initiatives !== priority.expected_initiatives) errors.push(`Priority initiative target mismatch: ${priority.repository}`);
}
for (const repo of diagnostics.repositories) {
  if (repo.diagnostic_error) continue;
  if (!Array.isArray(repo.html_reference_checks)) errors.push(`Missing static reference checks: ${repo.name}`);
  for (const check of repo.html_reference_checks || []) {
    if (!check.html_file || !Number.isInteger(check.missing_count) || check.missing_count < 0) errors.push(`Invalid reference-check summary: ${repo.name}`);
    if (!Array.isArray(check.missing) || check.missing.length > 50) errors.push(`Invalid reference-check detail list: ${repo.name}`);
    if (check.mode !== "static-tree-resolution-no-network-no-execution") errors.push(`Unexpected reference-check mode: ${repo.name}`);
    if (check.missing_count < (check.missing || []).length) errors.push(`Reference-check count is smaller than its evidence list: ${repo.name}`);
  }
}
for (const result of liveSmoke.results) {
  const profile = profiles.profiles.find(p => p.name === result.name);
  if (!profile || profile.visibility !== "public" || profile.homepage !== result.url) errors.push(`Live smoke target is not a declared public homepage: ${result.name}`);
  if (!["passed", "needs-review", "request-error", "invalid-url", "skipped-archived", "skipped-unsafe-or-non-https", "skipped-over-size-limit"].includes(result.status)) errors.push(`Unknown live smoke status: ${result.status}`);
}
if (qaPlan.plans.some(p => !profiles.profiles.some(profile => profile.name === p.name))) errors.push("QA plan contains a project absent from profiles.");
if (qaPlan.plans.some(p => p.archived && (p.candidate_commands.length || p.execution_gate !== "blocked-archived"))) errors.push("Archived project has executable QA commands.");
if (qaPlan.plans.some(p => p.automation_status !== "plan-only-not-executed")) errors.push("QA plan incorrectly marks project execution.");
if (profiles.profiles.some(p => !names.includes(p.name))) errors.push("Profile contains a project absent from diagnostics.");
if (new Set(profiles.profiles.map(p => p.name)).size !== profiles.profiles.length) errors.push("Duplicate project profiles.");
if (triage.projects.some(p => !profiles.profiles.some(profile => profile.name === p.name))) errors.push("Triage project is missing a profile.");
if (new Set(names).size !== names.length) errors.push("Duplicate repository names.");
if (names.includes("SENTINEL--PRIME")) errors.push("Sentinel must not diagnose itself as a monitored project.");
for (const repo of diagnostics.repositories) {
  for (const finding of repo.findings || []) {
    if (!["high", "medium", "low", "info"].includes(finding.severity)) errors.push(`Invalid severity in ${repo.name}: ${finding.severity}`);
  }
}
if (triage.repositories_profiled !== triage.projects.length) errors.push("Triage project count mismatch.");
if (triage.projects.some(p => !names.includes(p.name))) errors.push("Triage contains a project absent from diagnostics.");
if (triage.projects.some(p => p.archived && p.next_actions.some(a => !a.toLowerCase().includes("archived")))) errors.push("Archived project has a change-oriented action.");
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
const referenceChecksTotal = diagnostics.repositories.reduce((n, repo) => n + (repo.html_reference_checks || []).length, 0);
console.log(`Report validation passed: ${diagnostics.repositories_diagnosed} repositories, ${diagnostics.findings_total} findings, ${referenceChecksTotal} HTML reference checks, ${profiles.profiles.length} profiles, ${triage.projects.length} triage entries, ${qaPlan.plans.length} QA plans.`);
