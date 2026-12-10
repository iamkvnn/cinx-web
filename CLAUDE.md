# cinx-web

The learner and instructor web app (React 19, Vite, React Router 7, TanStack Query v5,
Zustand, Tailwind v4, i18next). It talks only to the cinx gateway. Running it, its
environment and its folder rules: `README.md`.

## Read when

| Doing | Read |
|---|---|
| anything named by a Vietnamese UI term, a role or a journey | `docs/product.md` |
| anything a user sees | `docs/design-system.md`; token names come from `src/styles/globals.css` › `@theme` |
| UI copy (i18n strings) | `docs/ux-writing.md` |
| the Rive files (tutor owl, streak flame, certificate), wardrobe items, moves | `docs/owl-rive.md` |
| a full-window moment (streak milestone, lost streak, relight, course finished) or `shared/ui/overflow/` | `docs/overflow-moments.md` |
| the guest landing's hill (`features/catalog/components/landing/sky/`, `HillFolk.tsx`, `public/landing/`) | `docs/landing.md` |
| an API call or a type that mirrors the server | the server's DTO and mapper in `../cinx/` before `src/shared/api/endpoints/` |

## Check a change

`pnpm typecheck` · `pnpm lint` (ESLint plus the token ratchet in `tools/check-tokens.mjs`) ·
`pnpm build` · for a screen, `pnpm ui:check --grep "<route id>"` (Playwright on fixtures).

## Conventions

- A feature imports from `shared/` and from another feature's `index.ts`; `shared/` never
  imports a feature.
- Copy comes from i18n (`src/shared/i18n/vi`, `en`), never hard-coded.
- Short reminders tied to parts of the code are in `.claude/rules/`; each links the doc
  that explains it.
