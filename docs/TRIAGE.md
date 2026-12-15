# Portfolio triage

The triage stage converts Stage 1 observations into a readable review queue. It does not modify repositories or make merge decisions.

## What each profile contains

- Repository identity and archived status.
- Technology and architecture hypotheses based on detected manifests and HTML presence.
- Confidence label for the hypothesis.
- Static findings separated from maturity signals such as missing CI or tests.
- A transparent triage score and suggested next verification step.

## Scoring

- High severity: 100 points.
- Medium severity: 50 points.
- Low severity: 15 points.
- Missing README: 8 points.
- CI workflow not detected: 2 points.
- Test files not detected: 2 points.

Informational signals do not add points. Scores help order manual review; they are not quality ratings, security certifications or proof of defects. The scoring model may change as project-specific profiles and runtime evidence become available.

## Guardrails

- Architecture labels are hypotheses, not confirmed stack assessments.
- Missing tests or CI are maturity signals, not automatic defects.
- Archived projects are observation-only.
- A report validator blocks artifact publication if core counts, severities, uniqueness or archive safeguards are inconsistent.
- No automated source changes, branch creation, pull requests or deployments are enabled.
