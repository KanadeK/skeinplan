# Contributing to SkeinPlan

Thank you for helping make partial-stash planning more trustworthy.

## Setup

```bash
git clone https://github.com/KanadeK/skeinplan.git
cd skeinplan
npm ci --ignore-scripts
npm test
npm run acceptance
```

Node.js 22 or newer is required. The project has no runtime or development
dependencies; please discuss a new dependency before adding it.

## Good first contributions

- add a minimal failing fixture for an input-contract edge case;
- improve a rejection explanation without changing its meaning;
- clarify documentation with a reproducible example;
- propose one bounded compatibility rule with real-world evidence.

For behavioural changes, open an issue first and include the user problem,
sample input, expected output, and why the existing contract is insufficient.

## Pull requests

1. Branch from `main`.
2. Add a failing test before changing behaviour.
3. Keep the patch focused and update the specification if the public contract
   changes.
4. Run `npm test`, `npm run acceptance`, and `npm pack --dry-run`.
5. Explain the user-visible result and any trade-off in the pull request.

Do not include scraped data, shop credentials, personal stash data, generated
dependency folders, or unrelated formatting changes.

