# SkeinPlan v0.1 implementation plan

## Goal

Ship a public, tagged, installable CLI that converts partial-skein stash data
and one project requirement into deterministic feasible plans or an explicit
purchase gap.

## Phase 1 — contract and repository foundation

Files: `package.json`, `.gitignore`, `LICENSE`, `docs/spec.md`,
`docs/decisions/0001-zero-dependency-node-cli.md`.

- Freeze the strict v1 JSON contract, algorithm, output, exit codes, and limits.
- Initialise an isolated Git repository on a non-default development branch.
- Define zero-dependency package metadata and entry points.

Verify: package metadata parses; spec contains executable acceptance criteria.

## Phase 2 — input boundary, test first

Files: `test/contract.test.js`, `src/contract.js`, `src/io.js`.

- Write failing tests for valid documents, unknown fields, duplicate IDs,
  fibre totals, overlaps, bad limits, malformed JSON, and the 1 MiB boundary.
- Implement only the validation and file-reading behaviour demanded by tests.

Verify: focused contract tests pass.

## Phase 3 — exact matcher, test first

Files: `test/matcher.test.js`, `src/matcher.js`, `src/index.js`.

- Write failing tests for eligibility, policy grouping, exact enumeration,
  allocation, ranking, near misses, and determinism.
- Implement the exact bounded subset search and stable result model.

Verify: contract plus matcher tests pass.

## Phase 4 — reports and CLI, test first

Files: `test/report.test.js`, `test/cli.test.js`, `src/report.js`, `src/cli.js`,
`bin/skeinplan.js`.

- Write failing tests for JSON/Markdown/HTML parity and HTML escaping.
- Implement strict commands/options, output writing, and exit codes.
- Exercise the executable in child processes without mocks.

Verify: complete unit and CLI test suite passes.

## Phase 5 — examples and release surface

Files: `examples/*`, `README.md`, `CONTRIBUTING.md`, `SECURITY.md`,
`scripts/acceptance.mjs`.

- Add feasible and no-fit datasets with expected reports.
- Document install, five-minute use, interpretation, repair flow, and limits.
- Add one deterministic acceptance command that exercises both result paths.

Verify: `npm run acceptance`; inspect generated HTML and packed file list.

## Phase 6 — automation and publication

Files: `.github/workflows/ci.yml`, `.github/workflows/release.yml`,
`.github/ISSUE_TEMPLATE/*`, `CHANGELOG.md`, `RELEASE_NOTES.md`.

- Run tests and acceptance on Linux, macOS, and Windows.
- Verify npm packing in CI and build a tarball for version tags.
- Perform security, secret, author, package, and documentation checks.
- Publish `main`, tag `v0.1.0`, create the public GitHub release, and verify CI.
- Send the final repository/release/acceptance summary to the owner's Gmail.

Verify: public repository and release resolve without local assumptions; all
required GitHub Actions runs succeed.

## Rollback

Before publication, revert the atomic commit for the failed phase. After
publication, fix forward on a new `codex/*` branch and publish a patch release;
do not rewrite a public tag.

