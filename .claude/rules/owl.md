---
paths:
  - "public/rive/**"
  - "src/shared/ui/learn/RiveOwl.tsx"
  - "src/shared/ui/learn/owl-skins.ts"
  - "src/shared/ui/learn/StreakFlame.tsx"
  - "src/features/player/components/finished/**"
---

# The Rive files (owl, flame, certificate)

- `public/rive/*.riv` are exports of Rive editor files (the owl, the flame, the certificate); never edit them any other way.
- One artboard per exported file: a new piece gets its own Rive file. The stills beside a file are renders of it.
- A wardrobe item is four things: art and a number in the Rive file, `owl-skins.ts` › `RIVE_CODES`, a learning catalog row, and `public/rive/skins/owl-<code>.png`.
- Slot states and Mood timelines must key everything they share at frame 0, or a state inherits the last one's pose. How the file is built: `docs/owl-rive.md`.
