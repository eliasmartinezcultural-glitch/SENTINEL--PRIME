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

Stage 0 inventory and Stage 1 static diagnostics are operational. The diagnostics workflow now adds a read-only triage layer with architecture hypotheses, confidence labels, transparent priority scoring and suggested next checks. A report validator checks counts, severities, duplicates and archived-project safeguards before artifacts are uploaded. No monitored repository is modified; builds, browser tests and assisted engineering remain future stages.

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

- `.github/workflows/portfolio-audit.yml`: scheduled cloud inventory.\n- `.github/workflows/project-diagnostics.yml`: scheduled read-only static diagnostics.\n- `scripts/diagnose.mjs`: source-tree and bounded HTML heuristic checks.\n- `docs/DIAGNOSTICS.md`: diagnostic scope, limits and run instructions.
- `scripts/audit.mjs`: read-only GitHub portfolio scanner.
- `config/sentinel.json`: owner, scope and operating guardrails.
- `docs/ARCHITECTURE.md`: target architecture and staged autonomy.
- `docs/LOCAL-CONTEXT.md`: evidence-based territorial research baseline.
- `reports/`: generated reports (not committed by the audit workflow).

## Status

**Stages 0–1 — read-only inventory, static diagnostics and portfolio triage.** No monitored repository is modified; no automated fixes or deployments are enabled.
