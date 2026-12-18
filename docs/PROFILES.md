# Project profiles

SENTINEL creates a read-only profile for each accessible repository to understand what it appears to contain before selecting tests or proposing changes.

## Evidence collected

- GitHub repository description, visibility, license, homepage, branch and activity dates.
- README content excerpt, when present.
- Package name, description, version, scripts and dependency names when a package manifest exists.
- Important root, source, asset, documentation and workflow paths.
- Deployment hints from homepage metadata, CNAME/Jekyll files and workflow filenames.
- Existing static-diagnostic signals.

## Confidence model

- **Medium purpose confidence:** a GitHub repository description or package description exists.
- **Low purpose confidence:** the README provides a usable excerpt but no repository/package description.
- **Very low purpose confidence:** there is little or no documented purpose.
- **Medium stack confidence:** a package manifest or Python project marker provides evidence.
- **Low stack confidence:** the classification relies mainly on file presence and repository language.

These confidence labels describe evidence availability, not correctness. A README can be outdated; dependencies can be unused; a deployment workflow filename does not prove a successful deployment.

## Safety and boundaries

- Profiling is read-only.
- The script does not install dependencies, execute project code, access production systems or change repository settings.
- Archived projects remain observation-only.
- A project profile is not authorization to merge, rename, redesign or combine projects.
- SEÑOR SHARBIS remains fully independent from Ocarina and Multiverso Ocarina. Supervision does not create a technical, visual, institutional or conceptual connection.
- No public dashboard should expose private repository descriptions or README content.

## Next use

Profiles will guide a separate, stack-specific runtime QA plan. Sentinel should first validate build commands and core user journeys on a small pilot set, then expand only after the checks prove reliable.


## Explicit project-boundary rules

Sentinel reads `config/sentinel.json` for repository-specific independence rules. When a monitored README or description contains a configured forbidden reference, the profile reports `manual-review-required`. This is a keyword signal, not an automatic judgment about intent. Sentinel does not edit the monitored repository. A boundary warning must be reviewed by the owner before any assisted engineering proposal.
