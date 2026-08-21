# ADR 0001: zero-dependency Node.js CLI

- Status: accepted
- Date: 2026-08-21

## Context

SkeinPlan needs deterministic local file processing, an installable CLI, tests,
and a generated static report. It does not need a server, database, or browser
runtime. The available workspace includes Node.js 24; GitHub-hosted runners can
provide the declared Node.js 22 baseline.

## Decision

Use ECMAScript modules on Node.js 22 or newer with no runtime dependencies.

- `node:test` supplies the test runner:
  <https://nodejs.org/docs/latest-v22.x/api/test.html>.
- `util.parseArgs` supplies strict option parsing:
  <https://nodejs.org/docs/latest-v22.x/api/util.html#utilparseargsconfig>.
- npm's `bin` package field supplies the installed `skeinplan` command:
  <https://docs.npmjs.com/cli/v11/configuring-npm/package-json#bin>.
- GitHub Actions follows the official Node build-and-test guidance:
  <https://docs.github.com/en/actions/tutorials/build-and-test-code/nodejs>.
- tagged releases use the official GitHub CLI release command:
  <https://cli.github.com/manual/gh_release_create>.

## Consequences

Positive:

- `npm ci`, tests, and packaging do not execute third-party install scripts;
- users can inspect the complete computation path;
- Linux, macOS, and Windows share one implementation;
- a self-contained HTML report needs no application server.

Trade-offs:

- Node.js 22 is required;
- schema validation and report rendering are small project-owned modules;
- the CLI does not provide interactive forms in v0.1.

No framework fallback or compatibility shim will be added unless a real user
requirement establishes it.

