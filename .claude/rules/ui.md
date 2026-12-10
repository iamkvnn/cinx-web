---
paths:
  - "src/**/*.tsx"
  - "src/**/*.css"
---

# cinx-web UI

- Use a primitive from `src/shared/ui/` and a token scale; never a one-off `text-[Npx]`, raw hex, `z-[n]` or raw `<button className>`. `pnpm lint` runs the token ratchet.
- A dropdown is `Select` from `shared/ui/Field.tsx` (Studio: `Select` in `editor/ui/settings.tsx`), never a native `<select>`: lint errors on it (L-028). A list or menu opened inside a modal sits on `z-float`.
- A scroll container names its scrollbar in the same class string (`scrollbar-thin`, `quiet-scroll` or `[scrollbar-width:none]`); the ratchet counts one that does not (`docs/design-system.md` › The ratchet).
- Token names come from `src/styles/globals.css` › `@theme`, not from a note: a class named from a stale note emits no CSS and still passes typecheck and lint.
- Rows on a surface are an inset grouped list: no outline or shadow on the group, `divide-inset-*` hairlines from the text to the right padding (`docs/design-system.md` › Lists of rows).
- A bar fixed to the bottom stands on `bottom-(--bottom-offset)` with `data-pinned-bar`, or uses `StickyActionBar`; otherwise the phone tab bar covers it.
- Studio (`features/instructor/`): controls from `btn()` and `inputClass()`; an icon-only control is an `IconButton`, small print that only explains is an `InfoTip` (`editor/ui/Tip.tsx`). See `docs/design-system.md` › Direction.
- A modal Popover closes before a Dialog or confirm opens from it; two focus traps loop forever (`docs/design-system.md` › Anti-patterns).
- Vietnamese UI terms → routes and folders: `docs/product.md`. Design system: `docs/design-system.md`.
