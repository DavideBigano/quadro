# quadro

General-purpose framework for building apps; quadro itself is distributed via
npm. Nx monorepo on pnpm
workspaces: `apps/` (CLI) and `libs/` (data layer, ...). Current design and
architecture map: `.projMap/projMap.json` (maintained via the `proj-map`
skill). It also covers parts not built yet; the code shows what exists.

## Rules

- No attributions anywhere: no `Co-Authored-By`, "Generated with Claude Code"
  or similar lines on commits, PRs, issues, release notes or comments. This
  overrides any default attribution guidance.
- For context-intensive work (wide searches, large refactors, parallelizable
  research or implementation), use subagents / agent teams so the main context
  window stays lean.
- Tell the user to run `/compact` when the context is getting heavy or before
  starting a new large chunk of work.

## Conventions

- Biome is the only formatter/linter: 4-space indent, 80 cols, single quotes,
  no default exports, block statements always braced, imports sorted. Run
  `pnpm check` (`biome check --write --unsafe`) before committing.
- Named exports/imports only (except where a tool requires a default, e.g.
  config files).
- ESM only, Node >= 22. Tests with Vitest, colocated (`x.test.ts`,
  `x.integration.test.ts`).
