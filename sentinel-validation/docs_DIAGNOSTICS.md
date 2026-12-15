# Stage 1 — Project diagnostics

The Project diagnostics workflow performs a read-only static inspection across repositories accessible to the configured fine-grained token.

## What it checks

- Recursive repository tree and project footprint.
- README, common project manifests, lockfiles, workflows and test-file signals.
- Up to four HTML files per repository for basic title, language, viewport, image-alt, external-link rel and main-landmark signals.
- Presence of common build scripts in package.json.

## What it does not do

It does not execute websites, install dependencies, run builds or tests, scan deployed URLs, measure performance, certify accessibility, or perform a complete security audit. Heuristic findings must be verified before action.

## Run

GitHub → Actions → Project diagnostics → Run workflow. The workflow uses the existing `sentinel` environment and `SENTINEL_GITHUB_TOKEN` secret. Reports are uploaded as a 30-day artifact.

## Safety

- Read-only permissions.
- No writes to monitored repositories.
- No automatic fixes, branches, pull requests or deployments.
- Archived repositories are marked and must not be changed automatically.
- If coverage is partial or an API request fails, the report records the error instead of claiming success.
