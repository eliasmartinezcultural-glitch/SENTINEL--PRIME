import { readFile } from "node:fs/promises";

const diagnostics = JSON.parse(await readFile("sentinel-report/diagnostics.json", "utf8"));
const triage = JSON.parse(await readFile("sentinel-report/triage.json", "utf8"));
const errors = [];
if (diagnostics.mode !== "read-only-static-diagnostics") errors.push("Unexpected diagnostics mode.");
if (diagnostics.repositories_diagnosed !== diagnostics.repositories.length) errors.push("Repository count does not match result array.");
if (diagnostics.repositories_with_errors !== diagnostics.repositories.filter(r => r.diagnostic_error).length) errors.push("Diagnostic error count mismatch.");
if (diagnostics.findings_total !== diagnostics.repositories.reduce((n, r) => n + (r.findings?.length || 0), 0)) errors.push("Finding total mismatch.");
const names = diagnostics.repositories.map(r => r.name);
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
  console.error(errors.join("\\n"));
  process.exit(1);
}
console.log(`Report validation passed: ${diagnostics.repositories_diagnosed} repositories, ${diagnostics.findings_total} findings, ${triage.projects.length} triage profiles.`);
