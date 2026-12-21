# SkeinPlan

**Turn the yarn you already own into a project plan—or learn the exact gap
before you cast on.**

[![CI](https://github.com/KanadeK/skeinplan/actions/workflows/ci.yml/badge.svg)](https://github.com/KanadeK/skeinplan/actions/workflows/ci.yml)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)
[![Node 22+](https://img.shields.io/badge/node-%3E%3D22-45634b.svg)](package.json)

SkeinPlan is a local-first CLI for partial skeins. Give it the weight and label
ratio of each lot plus one pattern requirement. It checks density, fibre, care,
and combination policy, then evaluates every allowed combination and writes a
ranked JSON, Markdown, and standalone HTML report.

It is a real solver, not a stash dashboard or a shopping affiliate layer. It
does not make network requests and has zero runtime dependencies.

## Try it in one minute

Requirements: Node.js 22 or newer.

```bash
git clone https://github.com/KanadeK/skeinplan.git
cd skeinplan
npm ci --ignore-scripts
node bin/skeinplan.js match \
  --stash examples/stash.json \
  --project examples/project-feasible.json \
  --out artifacts/demo
```

Open `artifacts/demo/report.html`, or view the
[published example](https://kanadek.github.io/skeinplan/).

Expected terminal result:

```text
Found 1 feasible plan.
```

The included example evaluates seven stash lots, rejects cotton, mohair, and a
density mismatch with concrete reasons, and finds a three-lot blue plan:

```text
Safety-adjusted target   418 m
Selected stash           454.8 m
Remaining after plan      36.8 m
```

## Install the packaged CLI

Download the `.tgz` asset from the
[latest release](https://github.com/KanadeK/skeinplan/releases/latest), then:

```bash
npm install --global ./skeinplan-0.1.0.tgz
skeinplan --help
```

You can also run the checked-out executable directly with Node.

## What it computes

Available metres for one lot are:

```text
remaining grams × label metres ÷ label grams
```

The project target includes the requested safety margin. A lot remains eligible
only if its labelled metres per 100 g falls within tolerance, every component
fibre is allowed, no component is forbidden, and its care method is allowed.

Depending on `combination_policy`, eligible lots can be mixed freely, must share
one colour family, or must share both yarn ID and dye lot. SkeinPlan enumerates
every subset up to `max_lots` (1–4), so the ranked result is exact within the
declared contract—not a heuristic or AI guess.

Plans minimise selected remainder first, then lot count and density deviation.
Allocation consumes the smallest remnants first. If nothing fits, near misses
are ranked by shortage and `minimum_purchase_meters` is the smallest real gap.

See the complete [v0.1 specification](docs/spec.md).

## Input shape

```json
{
  "version": 1,
  "lots": [{
    "id": "fjord-blue-73g",
    "name": "Fjord blue merino — 73 g remainder",
    "yarn_id": "north-mill-fjord",
    "remaining_grams": 73,
    "label_grams": 100,
    "label_meters": 220,
    "fibers": { "wool": 100 },
    "care": "hand-wash",
    "color_family": "blue",
    "dye_lot": "A17"
  }]
}
```

Start from [examples/stash.json](examples/stash.json) and
[examples/project-feasible.json](examples/project-feasible.json). Inputs are
strict: unknown fields fail instead of silently weakening a constraint.

## Commands and exit codes

```text
skeinplan validate --stash <file> --project <file>
skeinplan match --stash <file> --project <file> --out <dir> [--format all|json|md|html]
```

| Code | Meaning |
| ---: | --- |
| `0` | Inputs are valid and, for `match`, a feasible plan exists. |
| `2` | Arguments or input are invalid. No report directory is created. |
| `3` | Inputs are valid but no plan fits. Shortfall reports are still written. |
| `1` | Unexpected internal failure; the error is not hidden. |

## Acceptance and repair

Run the same gates used before release:

```bash
npm ci --ignore-scripts
npm test
npm run acceptance
npm pack --dry-run
```

If a gate fails:

1. `npm ci` failure: confirm `node --version` is 22+ and restore the committed
   `package-lock.json`; do not substitute an ad-hoc dependency install.
2. `npm test` failure: run the named file from the failure, for example
   `node --test test/matcher.test.js`, fix the first failing contract, then rerun
   the full suite.
3. `npm run acceptance` failure: its label identifies validation, feasible,
   determinism, shortfall, or fail-fast behaviour. Reproduce with the example
   command above; generated files live only in a temporary directory.
4. `npm pack --dry-run` failure: run `npm run check`, then confirm every path in
   the package `files` allowlist exists. Do not publish a partial tarball.

## Honest limits

- Metres and labelled density cannot predict drape, halo, elasticity, colour
  interaction, or post-wash behaviour. Always make and wash a gauge swatch.
- Multi-lot plans mean sequential stripes, blocks, or scrappy construction.
  Holding strands together is not modelled.
- The exact search intentionally supports at most 64 stash lots and four lots
  per plan in v0.1.
- SkeinPlan does not parse patterns, recommend products, scrape Ravelry, or sync
  a cloud account.

The selection evidence and rejected ideas are documented in
[docs/research.md](docs/research.md).

## Contributing and security

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Security
boundaries and private reporting instructions are in [SECURITY.md](SECURITY.md).

MIT © 2026 KanadeK.

