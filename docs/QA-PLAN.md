# Runtime QA planning

SENTINEL generates a project-specific QA plan from the read-only repository profiles. The plan selects candidate checks based on detected manifests, scripts, lockfiles, source paths, activity, deployment metadata and archive status.

## Planning rules

- Static HTML/CSS/JS projects receive structural HTML, local asset/reference and later browser-smoke recommendations.
- JavaScript projects receive candidate install/build/test commands only when a package manifest and committed lockfile are detected. Commands are proposals, not executed actions.
- Python projects receive syntax-check recommendations; test execution requires dependency and test configuration review.
- Hybrid or unclear stacks require manual review before choosing commands.
- Only a declared homepage URL may be used for a live check. Sentinel does not guess GitHub Pages URLs.
- Archived projects receive no executable commands.
- Projects with boundary warnings require owner review before assisted engineering.

## Public homepage smoke checks

The workflow performs a basic HTTP/HTML check only for up to ten explicitly declared HTTPS homepages on public repositories. It follows a small number of redirects after revalidating each destination, rejects local/private targets, and sends no credentials. It checks response status, HTML content type, title, viewport, language, main landmark and image-alt presence. It does not execute JavaScript or use a browser.

## Execution boundary

This stage is planning-only. Build and test scripts execute repository-controlled code and must run in isolated cloud runners with explicit limits. The first runtime QA pilot must be approved and verified before broadening execution across the portfolio.
