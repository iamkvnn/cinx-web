# The guest landing's hill

The guest home `/` (`features/catalog/components/landing/LandingPage.tsx`) draws a painted hill under the visitor's
sky behind the hero and the chapters: a lone tree, and a learner under it doing what the hour suggests. Read this
before changing anything under `landing/sky/`, `HillFolk.tsx` or `public/landing/`.

## Three tiers, one look

The page picks how to draw the hill per device, and steps down when a tier runs slower than about 35 fps
(`sky/SkyStage.tsx` › `FullSky` samples the frames after start-up).

| Tier | Drawn by | When |
|---|---|---|
| 3D hill | `sky/ghibli.ts` (scene), `sky/ghibli-folk.ts` (learner, kite, lantern, leaves), `sky/paint-pass.ts` (the painterly brush) | WebGL2 and not a weak device |
| 2D painting | `sky/hill.ts` (one full-screen shader) and `HillFolk.tsx` (the learner as SVG over it) | a weak device (`sky/render-mode.ts` › `startsFlat`), or the 3D hill is slow |
| Still | `sky/SkyStage.tsx` › `HillStill`: two WebP stills cross-faded for the hour | reduced motion, Save-Data, no WebGL2, or the painting is slow too |

A change to what the hill shows lands in all three: the 3D scene, the SVG learner and the stills. What the learner
does at each hour is one table, `sky/poses.ts` › `POSE_OF`, read by both live tiers; it lives apart from the 3D code
so the 2D tier does not load three.js.

In development, `?mode=full|lite|still` pins the mode, `?hill=2d` starts on the painting and `?t=<hour>` sets the
clock (`?t=21` for night).

## Rebuilding the assets

- The learner is a Blender model: `tools/landing-3d/learner.py` → `public/landing/models/learner.glb` (the script's
  header has the commands). Its colours are set there; `HillFolk.tsx`'s SVG uses the same ones in `hill.css`.
- The stills are screenshots of the 3D hill on a real GPU, the canvas alone, at 1920×1080 and 390×844 (both at 2×),
  one per light (`dawn`, `day`, `golden`, `dusk`, `night`), encoded with `cwebp -q 80 -m 6` into
  `public/landing/hill/still-<light>.webp` and `still-<light>-phone.webp`. Retake them after any change a visitor can
  see in the 3D hill.
- The stills have one more user: the learner home's hero (`features/home/components/HillHero.tsx`, straight from
  `public/landing/hill/`). Retaking the stills means checking the home's hero text contrast.
- The clouds and the Milky Way: `tools/landing-3d/README.md`.

## Keep in mind

- The left 45 % of the hero holds the copy on a wash (`hill.css`, `--wash`); nothing on the hill goes there. The
  hero subtitle must stay at 4.5:1 or better against the worst pixel behind it at every hour.
- Pixels a 3D material writes with alpha 0 skip the coarse brush (`paint-pass.ts`): the learner, the props, the kite's
  string and the stars use this, or the brush wipes them away.
