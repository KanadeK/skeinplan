# Security policy

## Supported versions

The latest tagged release receives security fixes.

## Boundary

SkeinPlan reads local JSON and writes fixed report file names to a user-selected
directory. It performs no network requests, executes no input as code, collects
no telemetry, and has no runtime dependencies. Inputs are limited to 1 MiB,
strictly validated before output is created, and escaped in generated HTML and
Markdown.

## Report a vulnerability

Please use GitHub's private vulnerability reporting page:
<https://github.com/KanadeK/skeinplan/security/advisories/new>.

Include a minimal input, the command used, actual behaviour, expected boundary,
and affected version. Do not open a public issue for an unpatched vulnerability.

