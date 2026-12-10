# Landing assets

Blender scripts that build the guest landing's 3D and sky assets. Run them with Blender 5 headless from the repository
root (`Blender` is `/Applications/Blender.app/Contents/MacOS/Blender` on macOS). Compress WebP with `cwebp`
(`-q 84 -alpha_q 90 -m 6` for stills, `-q 80 -m 6` for skies) and GLBs with
`npx @gltf-transform/cli meshopt <in> <out>` (not `optimize`: it prunes the hero's `light_*` empties).

| Script | Builds | Into |
|---|---|---|
| `owl.py C <dir> eevee M4 --ship <out.glb>` | the 3D owl the Keycloak backdrop is posed around (`island.py perch` reads it), with its motion clips and baked feather textures | `inputs/owl.glb` |
| `learner.py <dir> --ship <out.glb>` | the learner on the painted hill: a skinned figure with its cloth as materials and the head's parts on the head bone (look-dev renders without `--ship`) | `public/landing/models/learner.glb` |
| `hill_clouds.py <out.png> 3840` | the painted hill's cumulus as one partial panorama of their brightness, recoloured by the page for the hour | `public/landing/hill/clouds.webp` (`cwebp -q 82 -alpha_q 85 -m 6`) |
| `island.py perch <out.png> <light>` | the hero still without the 3D owl (prints the owl's seat in the frame) | `cinx/keycloak/theme/src/assets/isles/perch-<light>.webp` (the Rive owl stands on it) |
| `skyenv.py env <in.jpg> <out.png> <grade> 1024` | the environment map lighting that hour (the perch stills read them) | `inputs/env/<key>.webp` |
| `skyenv.py milkyway <out.png>` | the Milky Way the night shader draws | `public/landing/sky/milkyway.webp` |

Lights are `dawn`, `day`, `golden`, `dusk` and `night`. The perch stills read the environment maps, so build those first.
`models/` holds the source GLBs the island is made from and `inputs/` what the perch stills read; neither is served.

## Sky HDRIs (for the environment maps)

Poly Haven "pure sky" HDRIs, the tone-mapped JPG (8192×4096), all CC0. They are not in the repository; download them
from `https://polyhaven.com/a/<id>`.

| Key | Poly Haven id | Centre `u` | Grade |
|---|---|---|---|
| dawn | `qwantani_dawn_puresky` | 0.5425 | `{"exp":0.62,"sat":1.6,"con":1.18,"tint":[1.0,0.9,1.06]}` |
| sunrise | `industrial_sunset_02_puresky` | 0.5625 | `{"exp":0.85,"sat":1.3,"con":1.12}` |
| morning | `sunflowers_puresky` | 0.30 | `{"exp":0.95,"sat":1.35,"con":1.1,"tint":[0.96,1.0,1.06]}` |
| noon | `kloofendal_48d_partly_cloudy_puresky` | 0.25 | `{"exp":1.0,"sat":1.1,"con":1.05}` |
| afternoon | `table_mountain_1_puresky` | 0.55 | `{"exp":0.8,"sat":1.35,"con":1.12}` |
| golden | `table_mountain_2_puresky` | 0.5825 | `{"exp":0.88,"sat":1.25,"con":1.1,"tint":[1.06,1.0,0.9]}` |
| sunset | `evening_road_01_puresky` | 0.5625 | `{"exp":0.78,"sat":1.55,"con":1.16,"tint":[1.18,0.97,0.8]}` |
| dusk | `belfast_sunset_puresky` | 0.5825 | `{"exp":0.85,"sat":1.3,"con":1.1}` |
| bluehour | `qwantani_dusk_1_puresky` | 0.56 | `{"exp":0.38,"sat":1.7,"con":1.2,"tint":[0.82,0.92,1.2]}` |

The numbers in `landing/sky/skies.ts` (brightness behind the hero copy, top and horizon colours) were measured from
crops of these photos.
