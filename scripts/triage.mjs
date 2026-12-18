import { readFile, writeFile } from "node:fs/promises";

const input = JSON.parse(await readFile("sentinel-report/diagnostics.json", "utf8"));
const profileReport = JSON.parse(await readFile("sentinel-report/profiles.json", "utf8"));
const profileByName = new Map(profileReport.profiles.map(profile => [profile.name, profile]));
const weight = { high: 100, medium: 50, low: 15, info: 0 };
const projects = input.repositories.filter(repo => !repo.diagnostic_error).map(repo => {
  const findings = repo.findings || [];
  const profile = profileByName.get(repo.name) || null;
  const priority = profile?.priority || "standard";
  const actionable = findings.filter(item => ["high", "medium", "low"].includes(item.severity));
  const signals = {
    missing_readme: findings.some(item => item.code === "README_MISSING"),
    ci_not_detected: findings.some(item => item.code === "CI_WORKFLOW_MISSING"),
    tests_not_detected: findings.some(item => item.code === "TESTS_NOT_DETECTED"),
    build_script_not_detected: findings.some(item => item.code === "BUILD_SCRIPT_NOT_DETECTED")
  };
  const architecture = repo.configs?.python_project
    ? (repo.configs?.package_json ? "hybrid-python-node" : "python")
    : repo.configs?.package_json
      ? (repo.html_files_found ? "node-web" : "node")
      : repo.html_files_found
        ? "static-web"
        : repo.language === "Python" ? "python-signal-only" : "unclassified";
  const profileConfidence = repo.configs?.package_json || repo.configs?.python_project
    ? "medium"
    : repo.html_files_found ? "medium" : "low";
  const score = actionable.reduce((sum, item) => sum + (weight[item.severity] || 0), 0)
    + (signals.missing_readme ? 8 : 0)
    + (signals.ci_not_detected ? 2 : 0)
    + (signals.tests_not_detected ? 2 : 0);
  const nextActions = [];
  if (priority === "high") nextActions.push("Priority project: perform project-specific integrity review and public deployment checks before proposing any change.");
  if (profile?.boundary_review === "manual-review-required") nextActions.push("Review documented project-boundary references with the owner before proposing any change.");
  if (signals.missing_readme) nextActions.push("Document purpose, audience, setup, operating status and maintenance owner.");
  if (actionable.length) nextActions.push("Manually verify each medium/low/high signal before changing source files.");
  if (signals.ci_not_detected) nextActions.push("After the project profile is verified, consider a minimal read-only or build-only CI check.");
  if (signals.tests_not_detected) nextActions.push("Identify one critical user journey and define a proportionate smoke test; do not add a generic test framework blindly.");
  if (!nextActions.length) nextActions.push("No static action is indicated; proceed to project-specific profile and runtime validation.");
  return {
    name: repo.name, url: repo.url, archived: repo.archived, priority, priority_reason: profile?.priority_reason || null, monitoring_scope: profile?.monitoring_scope || [],
    declared_purpose: profile?.description || profile?.purpose_excerpt || null,
    purpose_source: profile?.purpose_source || "not-profiled",
    purpose_confidence: profile?.purpose_confidence || "very-low",
    stack_hypothesis: profile?.stack_hypothesis || architecture,
    technology_evidence: profile?.technology_evidence || [],
    deployment_hypothesis: profile?.deployment_hypothesis || "not-profiled",
    activity_signal: profile?.activity_signal || "unknown",
    boundary_review: profile?.boundary_review || "not-configured",
    boundary_matches: profile?.boundary_matches || [],
    language_signal: repo.language, architecture_hypothesis: architecture,
    profile_confidence: profileConfidence, file_count: repo.file_count,
    html_files_inspected: (repo.html_files_inspected || []).filter(file => file.status === "inspected").length,
    findings: actionable, maturity_signals: signals, triage_score: score,
    triage_band: actionable.some(item => item.severity === "high") ? "urgent-review"
      : actionable.some(item => item.severity === "medium") ? "technical-review"
      : actionable.length ? "minor-review" : "profile-next",
    next_actions: repo.archived ? ["Archived repository: observe only; no automated change proposal."] : nextActions,
    caveat: "Architecture and maturity are hypotheses from repository metadata, not a runtime assessment."
  };
}).sort((a, b) => (a.priority === "high" ? 0 : 1) - (b.priority === "high" ? 0 : 1) || b.triage_score - a.triage_score || a.name.localeCompare(b.name));

const summary = {
  generated_at: new Date().toISOString(),
  source_generated_at: input.generated_at,
  owner: input.owner,
  repositories_profiled: projects.length,
  repositories_with_diagnostic_errors: input.repositories_with_errors,
  urgent_review: projects.filter(p => p.triage_band === "urgent-review").length,
  technical_review: projects.filter(p => p.triage_band === "technical-review").length,
  minor_review: projects.filter(p => p.triage_band === "minor-review").length,
  profile_next: projects.filter(p => p.triage_band === "profile-next").length,
  mode: "read-only-triage-hypotheses",
  projects
};
await writeFile("sentinel-report/triage.json", JSON.stringify(summary, null, 2) + "\n");
const rows = projects.map(p => `| [${p.name}](${p.url}) | ${p.priority} | ${(p.declared_purpose || "Not documented").replaceAll("|", "/").slice(0, 90)} | ${p.stack_hypothesis} | ${p.purpose_confidence} | ${p.triage_score} | ${p.triage_band} | ${p.boundary_review} | ${p.next_actions[0]} |`).join("\n");
const markdown = `# SENTINEL PRIME — Portfolio triage

- Generated: ${summary.generated_at}
- Projects profiled: ${summary.repositories_profiled}
- Urgent review: ${summary.urgent_review}
- Technical review: ${summary.technical_review}
- Minor review: ${summary.minor_review}
- Profile next: ${summary.profile_next}

> This is a transparent prioritization aid, not an automatic approval to modify code. Architecture labels and actions are hypotheses requiring project-owner verification.

| Project | Priority | Declared purpose | Stack hypothesis | Purpose confidence | Score | Band | Boundary review | First suggested action |
|---|---|---|---:|---|---|
${rows}

## Operating rules

- No repository is modified.
- Archived repositories remain observation-only.
- Missing CI/tests are maturity signals, not defects.
- A low score does not certify quality or security.
- Project-specific profiles and runtime checks must precede code changes.
`;
await writeFile("sentinel-report/triage.md", markdown);
console.log(`Triage complete: ${projects.length} project profiles; ${summary.urgent_review} urgent; ${summary.technical_review} technical; ${summary.minor_review} minor.`);
