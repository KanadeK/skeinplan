# SkeinPlan v0.1 specification

Status: accepted for implementation on 2026-08-21.

## Problem

Knitters and crocheters often know the approximate weight of several partial
skeins but cannot quickly answer a narrower question: "Can this stash cover
this project, and if not, how much more do I need?" Existing product catalogs
and yarn-substitution tools usually start from purchasable products. SkeinPlan
starts from yarn already on hand and produces a deterministic, inspectable use
plan.

## User and job

The primary user has a known pattern requirement and a small stash of labelled
full or partial skeins. They want to:

1. reject lots whose density, fibre, or care requirements are incompatible;
2. find up to five viable single- or multi-lot plans;
3. see how many metres to use from each lot and what remains;
4. receive a precise purchase gap when no plan is viable.

The answer is planning evidence, not a replacement for making and washing a
gauge swatch.

## Scope

Version 0.1 is a local, zero-runtime-dependency Node.js command-line tool. It
reads two JSON files and writes JSON, Markdown, and self-contained HTML reports.

"Multi-lot" means using compatible yarn lots sequentially for stripes, blocks,
or scrappy construction. It does **not** model holding strands together.

### Non-goals

- no Ravelry, shop, or manufacturer scraping;
- no account, cloud sync, telemetry, or network access;
- no pattern parsing or gauge-swatch prediction;
- no claim that matching metres alone guarantees fabric behaviour;
- no GUI-only shell; the generated HTML is a view of the same computed result.

## Input contracts

Both documents are UTF-8 JSON, at most 1 MiB each. Unknown object fields are
errors so a misspelled constraint cannot be silently ignored.

### Stash

```json
{
  "version": 1,
  "lots": [
    {
      "id": "harbour-blue-73g",
      "name": "Harbour blue merino remainder",
      "yarn_id": "north-mill-220",
      "remaining_grams": 73,
      "label_grams": 100,
      "label_meters": 220,
      "fibers": { "wool": 100 },
      "care": "hand-wash",
      "color_family": "blue",
      "dye_lot": "A17"
    }
  ]
}
```

Rules:

- `version` is exactly `1`.
- `lots` contains 1 to 64 items with unique IDs.
- `id` matches `[a-z0-9][a-z0-9._-]{0,63}`.
- descriptive strings are non-empty and at most 100 characters.
- gram and metre values are finite and greater than zero.
- fibre keys are non-empty lowercase slugs; percentages are positive and total
  exactly 100.

Available metres are calculated as:

`remaining_grams × label_meters ÷ label_grams`

### Project

```json
{
  "version": 1,
  "name": "Textured weekend wrap",
  "required_meters": 440,
  "safety_margin_percent": 10,
  "density": {
    "target_meters_per_100g": 220,
    "tolerance_percent": 12
  },
  "allowed_fibers": ["wool", "alpaca"],
  "forbidden_fibers": ["mohair"],
  "allowed_care": ["hand-wash"],
  "combination_policy": "same_color_family",
  "max_lots": 4
}
```

Rules:

- `version` is exactly `1`.
- `required_meters` and target density are finite and greater than zero.
- safety margin is from 0 to 50 percent; tolerance is from 0 to 50 percent.
- allowed lists are non-empty, contain unique lowercase slugs, and have at most
  32 entries; the forbidden list may be empty.
- allowed and forbidden fibres cannot overlap.
- `combination_policy` is one of `mixed`, `same_color_family`, or
  `same_yarn_and_dye_lot`.
- `max_lots` is an integer from 1 to 4. This deliberate bound keeps the exact
  search small enough to be predictable for a 64-lot stash.

## Eligibility and grouping

A lot is eligible only when all of these hold:

- its labelled metres per 100 g is within the requested density tolerance;
- every component fibre is allowed and no component is forbidden;
- its care value is allowed.

The combination policy then partitions eligible lots:

- `mixed`: one group containing all eligible lots;
- `same_color_family`: one group per exact colour-family value;
- `same_yarn_and_dye_lot`: one group per exact `(yarn_id, dye_lot)` pair.

The engine enumerates every subset of 1 through `max_lots` inside each group.
For each subset it allocates the target metres from the smallest available lot
first, preserving a deterministic plan that preferentially consumes remnants.

Target metres equal `required_meters × (1 + safety_margin_percent ÷ 100)`.

## Ranking and result

Feasible plans have total available metres at or above the target. They rank by:

1. metres remaining in the selected lots after the plan, ascending;
2. selected lot count, ascending;
3. mean absolute density deviation, ascending;
4. selected lot IDs, lexicographically.

The report contains at most five plans. When no plan is feasible, it contains up
to five near misses ranked by shortage, then lot count, density deviation, and
IDs. Every ineligible lot carries one or more concrete rejection reasons.

All numeric report values are rounded to two decimal places. Re-running against
the same input must produce byte-for-byte identical reports.

## CLI

```text
skeinplan validate --stash <file> --project <file>
skeinplan match --stash <file> --project <file> --out <directory> [--format all|json|md|html]
skeinplan --help
skeinplan --version
```

Exit codes:

- `0`: valid input and, for `match`, at least one feasible plan;
- `2`: invalid arguments or input;
- `3`: valid input but no feasible plan;
- `1`: unexpected internal failure, surfaced rather than hidden.

Input errors are printed to stderr before any output directory is created.
Report file names are fixed: `report.json`, `report.md`, and `report.html`.
User-provided strings are HTML-escaped.

## Acceptance criteria

The release is complete only when all of these succeed:

```powershell
npm ci --ignore-scripts
npm test
npm run acceptance
npm pack --dry-run
```

In addition:

- the feasible example exits 0 and creates all three report formats;
- the no-fit example exits 3 and reports a positive purchase gap;
- malformed, oversized, duplicate-ID, and unknown-field inputs exit 2 without
  writing output;
- tests cover each compatibility rule, grouping policy, deterministic ranking,
  escaping, and CLI exit code;
- CI runs on Linux, macOS, and Windows;
- the public repository has a tagged `v0.1.0` release with an installable npm
  tarball and no credentials or unrelated authors in its history.

