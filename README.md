# SENTINEL PRIME

**Autonomous engineering, quality assurance and continuous improvement for the GitHub ecosystem of eliasmartinezcultural-glitch.**

SENTINEL PRIME is the central control plane for discovering, understanding, auditing, testing and progressively improving the owner's repositories and cloud-hosted digital products.

## Mission

- Maintain a continuously refreshed inventory of repositories.
- Understand each product's purpose, audience, technology and deployment model before proposing changes.
- Detect regressions, broken links, accessibility issues, security risks and deployment failures.
- Build and validate improvements in isolated branches.
- Preserve stable releases and never overwrite a healthier version with an unverified change.
- Create useful cloud-hosted resources and responsive web experiences when a verified need exists.
- Keep project boundaries, ownership and identity intact.

## Non-negotiable engineering rules

1. **No blind overwrites.** Read the current state and compare against the stable baseline before every write.
2. **No direct-to-main autonomous feature changes.** Work in a dedicated branch and open a pull request.
3. **Evidence before merge.** A change must pass the applicable tests and quality gates.
4. **No regression accepted.** If a quality dimension degrades, stop, report and retain the stable version.
5. **Least privilege.** Use narrowly scoped GitHub credentials and never print secrets.
6. **Project sovereignty.** Never merge unrelated projects, identities, branding, data or audiences.
7. **Truthful reporting.** Distinguish verified facts, inferred hypotheses and unknowns.
8. **Human approval for high-impact actions.** Destructive changes, production data migrations, paid services, legal/medical/safety content and identity changes require review.

## Current operating stage

Stages 0 and 1 are operational: inventory, read-only static diagnostics and portfolio triage. The workflow now creates project profiles, flags configured project-boundary conflicts, and generates a stack-aware runtime QA plan with explicit install and execution gates. It validates all reports before publishing artifacts. QA is planning-only: no monitored project code is executed or modified.

## Cloud operation

The intended runtime is GitHub Actions. No local installation or download is required for normal operation. Scheduled workflows run in GitHub-hosted cloud runners. Reports are retained as workflow artifacts and may later be published to a dashboard.

## Initial setup

1. In repository Settings → Secrets and variables → Actions, add `SENTINEL_GITHUB_TOKEN` with access only to the repositories Sentinel must inspect. For this initial workflow, use a fine-grained personal access token restricted to the selected repositories; a GitHub App user-access-token flow can replace it after that integration is implemented.
2. Enable GitHub Actions for this repository.
3. Run the workflow **Portfolio audit** manually once, then allow its schedule to run.
4. Review the generated report artifact.

Both inventory and diagnostics use the existing GitHub read-only token. No AI-provider key is required, and neither workflow writes to monitored repositories.

## Local context: San Patricio del Chañar

Sentinel's opportunity research should prioritize the real territory and its people: local institutions and services, rural and agricultural activity, local history and culture, tourism, education, accessibility, connectivity, environment and public information. It must not assume that every local need is a software opportunity; each proposal needs evidence, a clear beneficiary and a realistic maintenance model.

## Repository structure

- `.github/workflows/portfolio-audit.yml`: scheduled cloud inventory.
- `.github/workflows/project-diagnostics.yml`: scheduled read-only diagnostics, profiling, triage, script syntax checks and report validation.
- `scripts/diagnose.mjs`: repository metadata, source-tree and HTML heuristic checks, including static local-reference integrity against each repository tree.\n- Static reference checks resolve local HTML `href`, `src`, `poster` and `data` targets without network requests or JavaScript execution; results are heuristic and capped per file.
- `scripts/profile-projects.mjs`: read-only purpose, stack, deployment and activity profiles.
- `scripts/triage.mjs`: evidence-based prioritization enriched with project profiles.
- `scripts/live-smoke.mjs`: safe HTTP/HTML checks for declared public homepages.
- `scripts/qa-plan.mjs`: stack-aware QA plan; does not execute monitored code.
- `scripts/validate-reports.mjs`: report integrity and safety gates.
- `docs/DIAGNOSTICS.md`: diagnostic scope and limitations.
- `docs/PROFILES.md`: project profile model and confidence rules.
- `docs/QA-PLAN.md`: stack-aware QA planning and execution safeguards.
- `docs/TRIAGE.md`: priority scoring and interpretation.
- `scripts/audit.mjs`: read-only GitHub portfolio scanner.
- `config/sentinel.json`: owner, scope and operating guardrails.
- `docs/ARCHITECTURE.md`: target architecture and staged autonomy.
- `docs/LOCAL-CONTEXT.md`: evidence-based territorial research baseline.
- Generated reports are uploaded as workflow artifacts, not committed into monitored projects.

## Status

**Stages 0–2 — read-only inventory, diagnostics, project profiles, triage and QA planning.** Runtime commands remain proposals; no monitored project code is executed or modified.
