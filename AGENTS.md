## Formatting

Fix formatting in place with `prettier --write` (what `npm run format` and the
pre-commit hook run). Don't stop at `--check` or ask first. `.nvmrc` pins Node
22.16.0, which Astro rejects; use Node >=22.23.4 (e.g.
`mise exec node@22.23.5 -- npx prettier --write <file>`).
