# Static reference integrity

SENTINEL checks local references found in a bounded sample of HTML files in each monitored repository.

## What is checked

- Anchor and area `href` targets.
- Link-element `href` targets such as stylesheets and icons.
- Script, image, source, audio, video, iframe, object and embed `src` / `data` targets.
- Video `poster` targets.
- Same-document fragment identifiers.
- Relative paths, root-relative paths, query/hash suffixes, and simple `base href` handling.
- Directory targets with `index.html` or `index.htm`.

## Safety and limits

- The repository tree is read from GitHub; monitored repositories are never modified.
- No project JavaScript is executed, no dependencies are installed, and no external URL is requested by this check.
- The check is limited to the HTML files already selected by the static diagnostic (up to four per repository).
- At most 50 missing-reference examples are retained per inspected HTML file; the total missing count is preserved.
- Template-generated URLs, runtime routes, framework aliases, case-insensitive hosting behavior, and deployment rewrites can produce false positives or false negatives.
- A reported missing reference is a review signal, not proof of a broken production page.

## Report fields

Each repository may contain `html_reference_checks`. Each entry records the HTML file, number of inspected elements, missing count, bounded evidence list, truncation flag, and explicit static-only mode. Missing references also create the heuristic finding `HTML_LOCAL_REFERENCE_MISSING`.

## Next verification layer

A browser-based smoke test is a separate stage. It requires explicit approval because it executes the public site's JavaScript in an isolated runner. Static reference checks do not claim to replace browser testing.
