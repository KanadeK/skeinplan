# Novelty and demand research

Research date: 2026-08-21.

## Selection method

The workspace's existing projects and prior discussed ideas were inventoried
first. Candidate ideas were then searched on GitHub and the wider web. A
candidate was rejected when an active open-source project already offered the
same central workflow, even if a new implementation could look nicer.

## Chosen gap: stash-first yardage planning

The demand signal is concrete:

- knitters ask how to select projects from yarn already in their stash, using
  gauge, weight, and yardage rather than another shopping catalog;
- owners of partial skeins commonly weigh the remainder and infer remaining
  yardage from the label ratio;
- substitution discussions repeatedly warn that nominal yarn weight is not
  enough: density, fibre, and construction still matter.

Relevant discussions:

- <https://www.reddit.com/r/knittingadvice/comments/1rxuzt1/help_me_use_my_yarn_stash/>
- <https://www.reddit.com/r/knitting/comments/1i8i7lv/>
- <https://www.reddit.com/r/knittinghelp/comments/10i930k/>
- <https://www.reddit.com/r/knitting/comments/sbadh9/>

The closest small GitHub result found was a single-notebook ball-count
calculator with a fixed buffer, not a partial-stash compatibility solver:
<https://github.com/marthasupa/yarn_sub_calculator>. YarnBuddy publicly exposes
documentation rather than its source and focuses on shopping comparison,
single-yarn alternatives, and project requirement calculation:
<https://github.com/YarnBuddy/YarnBuddy>.

Searches for `skeinplan`, `stashsolver yarn`, `fiberfit yarn`, and
`skeinwise` found no repository providing this contract and output model at the
time of research. This is evidence of differentiation, not a guarantee of
future uniqueness or popularity.

## Rejected candidates

| Candidate | Rejection reason |
| --- | --- |
| Home-battery outage planner | Mature optimisers such as PredBat and DOPER already cover the central job. |
| Room-acoustics planner | Existing room-mode and acoustic visualisation tools already occupy the workflow. |
| Motorsport strategy sandbox | Race simulation and telemetry tooling is crowded. |
| Papercraft unfolding | Mature 3D-to-papercraft unfolding software exists. |
| GEDCOM repair assistant | Multiple established parsers and genealogy repair tools exist. |
| Obstruction-aware sunlight planner | Several 2025-2026 tools already model real shade and sunlight windows. |
| Escape-room dependency checker | Active puzzle dependency editors now cover soft-lock analysis. |
| Dance formation path planner | Formetra, GridStage, and related tools cover movement paths and collisions. |
| Knitting pattern validator | Stitch Fiddle and open knitting DSLs cover pattern authoring/validation. |

## Adoption thesis and limit

GitHub's Octoverse analysis reports that TypeScript became the most-used
language on GitHub in 2025 and highlights reproducibility and low-friction
onboarding as recurring traits of fast-growing ecosystems:
<https://github.blog/news-insights/octoverse/what-the-fastest-growing-tools-reveal-about-how-software-is-being-built/>.

SkeinPlan therefore optimises for a one-command demo, deterministic outputs,
zero runtime dependencies, cross-platform CI, and contribution-ready issues.
Those are controllable adoption inputs. Stars and page views are external
outcomes and cannot honestly be guaranteed.

