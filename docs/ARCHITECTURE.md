# SENTINEL PRIME — Target architecture

## Role

SENTINEL PRIME is the engineering control plane, not a generic chatbot and not a replacement brand for the products it supervises. It should understand each repository's own mission, users, constraints and visual identity before proposing work.

## Operating layers

1. **Discovery:** enumerate all owner repositories, default branches, visibility, languages, deployment hints and recent activity.
2. **Project intelligence:** inspect README, source tree, build configuration, tests, Pages settings and deployment workflows; create a project profile with confidence levels.
3. **Quality assurance:** run only safe, reproducible checks appropriate to each stack: build, unit tests, link checks, accessibility, responsive viewport smoke tests, dependency/security scans.
4. **Planning:** rank work by user impact, severity, confidence, effort, cost and maintenance burden.
5. **Engineering agent:** propose small, coherent changes in a dedicated branch. Never rewrite a project wholesale merely to make it look different.
6. **Validation:** compare against baseline metrics and run project-specific tests. A failed gate blocks publication.
7. **Delivery:** create a pull request with a clear summary, screenshots where useful, test evidence, risks and rollback instructions.
8. **Learning:** record outcomes, known issues, stable versions and recurring failures.

## Autonomy ladder

- **Stage 0 — Inventory:** read-only discovery and reporting. Implemented and manually verified.
- **Stage 1 — Static diagnostics and triage:** repository-tree, manifests, bounded HTML heuristics, README-derived project profiles, technology/deployment hypotheses, project-boundary signals and report-integrity checks. Implemented and successfully executed across 62 repositories.
- **Stage 2 — Runtime QA planning:** classify each repository and propose proportionate stack-specific checks, install policies and execution gates. Planning report implemented; no monitored project code is executed yet.
- **Stage 3 — Runtime quality assurance:** run approved build/test checks, link validation and mobile/desktop smoke tests in isolated cloud runners.
- **Stage 4 — Assisted engineering:** generate small isolated-branch changes and draft pull requests with evidence and rollback instructions.
- **Stage 5 — Guarded autonomy:** merge only low-risk changes when all required checks pass and each repository explicitly opts in.
- **Stage 6 — Product creation:** create new sites/tools in separate repositories after a documented need, owner, audience, hosting plan, privacy review and maintenance plan are verified.

## Non-regression model

Before each change, capture the base commit SHA and relevant baseline checks. For every candidate change:

- Build and tests must pass.
- Existing working routes and core interactions must remain functional.
- No unexplained removal of content, features, data or accessibility support.
- Responsive smoke checks must cover mobile and desktop breakpoints.
- Security and dependency checks must not introduce a known critical/high vulnerability.
- Performance and accessibility scores must not materially regress.
- If a gate fails, keep the candidate branch unmerged and preserve the last known good commit.

A version is not "better" merely because it has more code, more animations or more features. It must improve measurable user outcomes without harming existing strengths.

## Permissions and secrets

The inventory and static-diagnostics workflows are read-only. For the current audit, use a fine-grained personal access token restricted to the selected repositories, with Contents: read and Metadata: read. A GitHub App user-access-token flow is the preferred long-term integration once implemented. Later PR automation requires Contents: write and Pull requests: write only on explicitly opted-in repositories. Avoid classic personal access tokens.

An AI provider key is required only for the future reasoning/coding layer. Store it as an Actions secret, never in source code or logs. Set spending limits and per-run budgets before enabling it.

## Project boundaries

Project profiles must retain hard exclusions and ownership rules. In particular, SEÑOR SHARBIS remains independent from Ocarina and Multiverso Ocarina. SENTINEL may supervise both, but must not connect their code, branding, data, concepts or institutional identity.

## Hosting

Use GitHub-hosted Actions runners for scheduled jobs and cloud build/test tasks. Publish reports as artifacts first. A public dashboard or a hosted application should be added only if it provides clear value and does not expose private repository metadata.

## Failure handling

- API rate limit or network error: stop safely, retry with bounded backoff, report partial coverage.
- Missing credentials: do not silently claim full portfolio coverage.
- Build/test failure: block publication.
- Baseline unknown: no autonomous merge.
- Ambiguous requirement or high-impact change: request human review.
- Rollback: revert the offending commit through a reviewed change; do not force-push or erase history.
