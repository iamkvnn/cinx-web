import * as THREE from "three";
import { createFolk } from "./ghibli-folk";
import { POSE_OF } from "./poses";
import { createPaintPass } from "./paint-pass";
import type { FrameInput, SkyWorld } from "./world";

/**
 * The landing's grassy hill in 3D, painted rather than rendered: a deep sky with
 * shafts of sunlight, cumulus drawn as lit lobes, a hill whose grass takes its colour from the ground it grows from
 * (light on the crest, cool shade in the hollows, cloud shadows drifting over), and a lone tree whose crown is brushy
 * leaf clumps lit from the side, bright lime against teal shade. The tree and the learner cast shadows away from the sun,
 * long by afternoon. The learner, the kite and the lantern live in the same world (ghibli-folk.ts).
 */

const PHONE = 860;
const WAKE = 12, WAKE_R = 2.0, WAKE_LIFE = 1.8;
// a stone's throw ahead and to the right of the viewer, on a low rise
const TREE = new THREE.Vector3(6, 0, -19);
const TREE_SCALE = 0.74;
// the crown's shadow: how high its middle stands and how wide it is, and the trunk's width, in world units
const CROWN_H = 10.2 * TREE_SCALE, CROWN_R = 8 * TREE_SCALE, TRUNK_R = 0.9 * TREE_SCALE;
// the brush over the learner, in CSS pixels: as coarse as the hill's strokes allow while the face still reads
const FINE = 3;
const LAYERS = [
  { tile: 36, count: 95000, height: 0.5, hole: 0 },
  { tile: 170, count: 80000, height: 0.95, hole: 13 },
];

interface Palette { top: string; hor: string; lit: string; shade: string; grassL: string; grassD: string; grassS: string; rim: string; far: string; leafL: string; leafD: string; leafS: string; cloudL: string; cloudS: string }
const DAY: Palette = { top: "#1f8bd0", hor: "#a8e2ee", lit: "#fff0bc", shade: "#7fa9d6", grassL: "#b9e04c", grassD: "#4fa83f", grassS: "#1f6c4a", rim: "#f2fbb6", far: "#88bfb6", leafL: "#d4ee64", leafD: "#5fa846", leafS: "#3d7a5c", cloudL: "#fff3c8", cloudS: "#8e9fc8" };
const GOLD: Palette = { top: "#3a72bd", hor: "#ffd9a0", lit: "#ffd59a", shade: "#8d8cb8", grassL: "#dcd65a", grassD: "#7f9a3c", grassS: "#365c4e", rim: "#ffe9a6", far: "#a8ae8c", leafL: "#e2d862", leafD: "#7d9a3e", leafS: "#5a6c4c", cloudL: "#fff0d0", cloudS: "#c7a0aa" };
const DUSK: Palette = { top: "#2c3d86", hor: "#f2a08c", lit: "#ffb38c", shade: "#5d5a96", grassL: "#93aa58", grassD: "#4c6e46", grassS: "#25384c", rim: "#ffbf94", far: "#6c7a96", leafL: "#a0ac5a", leafD: "#46683e", leafS: "#384656", cloudL: "#ffc9ab", cloudS: "#7a6a9c" };
const DAWN: Palette = { top: "#4a62ac", hor: "#f7c6c2", lit: "#ffd8d0", shade: "#7c80b4", grassL: "#98bd6c", grassD: "#4f7d56", grassS: "#29465c", rim: "#ffd8cf", far: "#8798b4", leafL: "#a2c272", leafD: "#4c7a52", leafS: "#3c5a5c", cloudL: "#ffe2e2", cloudS: "#8d8ab8" };
const NIGHT: Palette = { top: "#09113a", hor: "#22366c", lit: "#9fb4e8", shade: "#1a2550", grassL: "#3b6b5a", grassD: "#1e4138", grassS: "#0c1f2e", rim: "#93b4e8", far: "#1d3150", leafL: "#3b6b5c", leafD: "#1b3d35", leafS: "#0b1a2a", cloudL: "#5f70a2", cloudS: "#232d58" };
const KEYS = Object.keys(DAY) as (keyof Palette)[];

// ---- the terrain, in JS for placing things and in GLSL for drawing them (keep the two in step) -------------------
const fract = (x: number) => x - Math.floor(x);
const hash2 = (x: number, y: number) => {
  let px = fract(x * 123.34), py = fract(y * 456.21);
  const d = px * (px + 45.32) + py * (py + 45.32);
  px += d; py += d;
  return fract(px * py);
};
const vnoise = (x: number, y: number) => {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
};
const fbm = (x: number, y: number) => {
  let a = 0.5, s = 0;
  for (let i = 0; i < 4; i++) { s += a * vnoise(x, y); x *= 2.03; y *= 2.03; a *= 0.5; }
  return s / 0.9375;
};
const sq = (v: number) => v * v;
const smooth = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
// the hill: a broad slope rising to the viewer's left, the tree on a low rise to the right where the land falls away
// behind it, so the crown stands against open sky
const hillMain = (x: number, z: number) =>
  3.4 * smooth(8, -45, x) - 11 * smooth(-22, -75, z) * smooth(-30, 10, x) + 1.2 * Math.exp(-(sq(x - TREE.x) + sq(z - TREE.z)) / 60);
export const hillAt = (x: number, z: number) =>
  hillMain(x, z) + (vnoise(x * 0.03, z * 0.03) - 0.5) * 0.8 + (vnoise(x * 0.12, z * 0.12) - 0.5) * 0.25;

const GLSL = /* glsl */ `
  uniform float uTime, uGust, uNight, uLow, uFogD, uShadowK;
  uniform vec4 uCaster;
  uniform vec3 uSunDir, uTop, uHor, uLit, uShade, uGrassL, uGrassD, uGrassS, uRim, uFar, uLeafL, uLeafD, uLeafS, uCloudL, uCloudS;
  float hash2( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float vnoise( vec2 p ) {
    vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( hash2( i ), hash2( i + vec2( 1, 0 ) ), f.x ), mix( hash2( i + vec2( 0, 1 ) ), hash2( i + vec2( 1, 1 ) ), f.x ), f.y );
  }
  float fbm( vec2 p ) { float a = 0.5, s = 0.0; for ( int i = 0; i < 4; i ++ ) { s += a * vnoise( p ); p *= 2.03; a *= 0.5; } return s / 0.9375; }
  float sq( float v ) { return v * v; }
  // the hill's broad shape, without its ripples
  float hillMain( vec2 p ) {
    vec2 tr = vec2( ${TREE.x.toFixed(2)}, ${TREE.z.toFixed(2)} );
    return 3.4 * smoothstep( 8.0, -45.0, p.x ) - 11.0 * smoothstep( -22.0, -75.0, p.y ) * smoothstep( -30.0, 10.0, p.x )
      + 1.2 * exp( - dot( p - tr, p - tr ) / 60.0 );
  }
  float hillAt( vec2 p ) { return hillMain( p ) + ( vnoise( p * 0.03 ) - 0.5 ) * 0.8 + ( vnoise( p * 0.12 ) - 0.5 ) * 0.25; }
  vec3 hillNormal( vec2 p ) {
    float h = hillAt( p );
    return normalize( vec3( h - hillAt( p + vec2( 0.8, 0.0 ) ), 0.8, h - hillAt( p + vec2( 0.0, 0.8 ) ) ) );
  }
  // a soft three-tone ramp: shade, mid, lit
  vec3 ramp( vec3 shade, vec3 mid, vec3 lit, float x ) { return mix( mix( shade, mid, smoothstep( -0.2, 0.05, x ) ), lit, smoothstep( 0.3, 0.55, x ) ); }
  vec3 haze( vec3 col, float dist ) { return mix( col, uHor, 1.0 - exp( - pow( dist * uFogD, 1.25 ) ) ); }
  float wind( vec2 p ) { return fbm( p * 0.05 - vec2( uTime * 0.38, uTime * 0.1 ) ) + uGust * 0.6 * sin( p.x * 0.12 - uTime * 4.0 ); }
  // the shadows of the few clouds drifting over the hill, starting clear of the tree and the foreground
  float cloudShade( vec2 p ) {
    vec2 q = p * 0.05 + vec2( uTime * 0.02, uTime * 0.007 + 0.95 );
    return smoothstep( 0.62, 0.7, vnoise( q ) * 0.7 + vnoise( q * 2.6 + 5.0 ) * 0.3 ) * uShadowK;
  }
  // a shadow on the ground from an upright shape at b, h tall and r wide: away from the sun, longer as it sinks, and
  // a soft darkening all round its foot
  float castBy( vec2 p, vec2 b, float h, float r ) {
    vec2 s = - normalize( uSunDir.xz + 1e-4 ), d = p - b;
    float along = clamp( dot( d, s ), 0.0, h * length( uSunDir.xz ) / max( uSunDir.y, 0.15 ) );
    return max( 1.0 - smoothstep( r * 0.5, r, length( d - s * along ) ), ( 1.0 - smoothstep( r * 0.6, r * 2.4, length( d ) ) ) * 0.6 );
  }
  // the crown's shadow on the ground, soft and diffuse at its edge
  float crownShade( vec2 p ) {
    vec2 tr = vec2( ${TREE.x.toFixed(2)}, ${TREE.z.toFixed(2)} ), s = - normalize( uSunDir.xz + 1e-4 );
    float k = length( uSunDir.xz ) / max( uSunDir.y, 0.15 );
    vec2 d = p - tr - s * ${CROWN_H.toFixed(2)} * k;
    vec2 e = vec2( dot( d, s ) / ( ${CROWN_R.toFixed(2)} * ( 1.0 + k * 0.5 ) ), dot( d, vec2( - s.y, s.x ) ) / ${CROWN_R.toFixed(2)} );
    return 1.0 - smoothstep( 0.4, 1.05, length( e ) + ( vnoise( p * 0.5 ) - 0.5 ) * 0.3 );
  }
  // the tree's crown and trunk and the learner (uCaster: x, z, height, width) shading the ground
  float castShade( vec2 p ) {
    vec2 tr = vec2( ${TREE.x.toFixed(2)}, ${TREE.z.toFixed(2)} );
    float crown = crownShade( p );
    float trunk = castBy( p, tr, ${CROWN_H.toFixed(2)} * 0.7, ${TRUNK_R.toFixed(2)} );
    float body = uCaster.w > 0.0 ? castBy( p, uCaster.xy, uCaster.z, uCaster.w ) : 0.0;
    return max( max( crown * 0.8, trunk ), body ) * uShadowK;
  }
  // the hill's painted colour: cool shade in the hollows, under clouds and where the tree and the learner cast their
  // shadows, lime on the slopes that face the sun, patchy, and combed into long strokes along the wind
  vec3 grassTone( vec2 p ) {
    float shadow = castShade( p );
    float lit = ( dot( hillNormal( p ), uSunDir ) - uSunDir.y ) * 0.6 + 0.42 + smoothstep( 6.0, 30.0, length( p - cameraPosition.xz ) ) * 0.25
      + ( vnoise( p * 0.05 ) - 0.5 ) * 0.7 - cloudShade( p ) * 1.4 - shadow * 1.4;
    vec3 col = mix( uGrassS, uGrassD, smoothstep( -0.4, -0.05, lit ) );
    col = mix( col, uGrassL, smoothstep( 0.15, 0.42, lit ) );
    vec2 s = vec2( dot( p, vec2( 0.96, 0.29 ) ), dot( p, vec2( -0.29, 0.96 ) ) );
    return col * ( 0.9 + 0.2 * vnoise( s * vec2( 0.3, 1.8 ) ) ) * ( 1.0 - shadow * 0.4 );
  }
`;

function drawn(size: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!);
  return new THREE.CanvasTexture(c);
}

export function createGhibliWorld(canvas: HTMLCanvasElement): SkyWorld {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  const paint = createPaintPass(renderer);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.3, 6000);
  const disposables: { dispose(): void }[] = [];
  const colour = (hex: string) => new THREE.Color(hex);
  // the palette's uniforms, one per colour (uTop, uHor, uGrassL …), shared by every material
  const PU = Object.fromEntries(KEYS.map((k) => [`u${k[0].toUpperCase()}${k.slice(1)}`, { value: colour(DAY[k]) }])) as Record<string, { value: THREE.Color }>;
  const U = {
    uTime: { value: 0 }, uGust: { value: 0 }, uNight: { value: 0 }, uLow: { value: 0 }, uFogD: { value: 0.0016 }, uShadowK: { value: 1 },
    uSunDir: { value: new THREE.Vector3(-0.5, 0.6, -0.5).normalize() },
    uCaster: { value: new THREE.Vector4(0, -999, 0, 0) },
    ...PU,
  };
  TREE.y = hillAt(TREE.x, TREE.z);

  // --- the sky: a deep painted dome, the sun's glow, the cumulus, stars and the moon at night ----------------------
  // the cumulus come from Blender (tools/landing-3d/hill_clouds.py): a panorama of their brightness, recoloured here
  // for the hour; its window in degrees round the viewer's forward direction is kept in step with that script
  const cloudTex = new THREE.TextureLoader().load("/landing/hill/clouds.webp");
  cloudTex.anisotropy = 4;
  disposables.push(cloudTex);
  // the night: the Milky Way (the same picture as the sky scene's), and now and then a shooting star
  const milkyTex = new THREE.TextureLoader().load("/landing/sky/milkyway.webp");
  milkyTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(milkyTex);
  const meteor = { uMeteor: { value: new THREE.Vector4() }, uMeteorT: { value: -1 } };
  let meteorNext = 4, meteorStart = -10;
  const cloudDrift = { value: 0 };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), new THREE.ShaderMaterial({
    uniforms: { ...U, ...meteor, uSunVis: { value: 1 }, tClouds: { value: cloudTex }, tMilky: { value: milkyTex }, uDrift: cloudDrift },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position + cameraPosition, 1.0 ); }`,
    fragmentShader: /* glsl */ `
      ${GLSL}
      uniform float uSunVis, uDrift, uMeteorT; uniform vec4 uMeteor; uniform sampler2D tClouds, tMilky; varying vec3 vDir;
      vec3 starColour( float h ) { return mix( vec3( 0.72, 0.82, 1.0 ), vec3( 1.0, 0.86, 0.68 ), fract( h * 7.13 ) ); }
      void main() {
        // the stars, in degrees round the viewer; how much of each pixel is a star, so the brush leaves it alone
        float sLon = degrees( atan( vDir.x, - vDir.z ) ), sLat = degrees( asin( clamp( normalize( vDir ).y, -1.0, 1.0 ) ) ), star = 0.0, cover = 0.0;
        vec3 d = normalize( vDir );
        vec3 col = mix( uHor, uTop, pow( smoothstep( -0.02, 0.62, d.y ), 0.75 ) );
        // a faint wash, as if laid on with a wide brush
        col *= 0.96 + 0.08 * fbm( vec2( atan( d.x, d.z ) * 2.5, d.y * 5.0 ) );
        float s = max( dot( d, uSunDir ), 0.0 );
        col += uLit * ( pow( s, 5.0 ) * 0.32 + pow( s, 50.0 ) * 0.4 ) * uSunVis;
        float lon = degrees( atan( d.x, - d.z ) ) + uDrift, lat = degrees( asin( clamp( d.y, -1.0, 1.0 ) ) );
        vec2 cuv = vec2( ( lon + 80.0 ) / 160.0, ( lat + 6.0 ) / 80.0 );
        if ( cuv.x > 0.0 && cuv.x < 1.0 && cuv.y > 0.0 && cuv.y < 1.0 ) {
          vec4 c = texture2D( tClouds, cuv );
          // the render runs from 0.5 in the shade of the sky to 1 in full sun
          float l = smoothstep( 0.52, 0.86, dot( c.rgb, vec3( 0.3, 0.45, 0.25 ) ) / max( c.a, 0.001 ) );
          vec3 cc = mix( uCloudS, mix( uCloudS, uCloudL, 0.55 ), smoothstep( 0.05, 0.35, l ) );
          cc = mix( cc, uCloudL, smoothstep( 0.45, 0.8, l ) );
          cc = mix( cc, uCloudL * mix( vec3( 1.0 ), uLit, 0.6 ), smoothstep( 0.85, 1.0, l ) * 0.6 );
          // low clouds sink into the haze of the horizon
          cc = mix( cc, uHor, smoothstep( 14.0, 0.0, lat ) * 0.35 );
          col = mix( col, cc, c.a );
          cover = c.a;
        }
        if ( uNight > 0.02 ) {
          vec2 q = vec2( sLon, sLat );
          // the Milky Way rising over the tree, fading low down, behind the copy and behind the clouds
          vec3 band = texture2D( tMilky, vec2( 1.0 - ( sLon + 35.0 ) / 90.0, 1.0 - sLat / 48.0 ) ).rgb;
          float bl = dot( band, vec3( 0.333 ) ), seen = smoothstep( 1.0, 9.0, sLat ) * uNight * mix( 0.45, 1.0, smoothstep( -22.0, -4.0, sLon ) ) * ( 1.0 - cover );
          col += ( band * vec3( 0.42, 0.4, 0.55 ) + vec3( 0.1, 0.04, 0.16 ) * bl * fbm( q * 0.25 + 3.0 ) ) * seen;
          // many faint stars, denser in the band, each twinkling at its own pace
          vec2 g = q / 0.5, id = floor( g ), f = fract( g ) - 0.5;
          float h = hash2( id ), th = 0.88 - bl * 0.2;
          if ( h > th ) {
            vec2 p = ( vec2( hash2( id + 1.7 ), hash2( id + 3.1 ) ) - 0.5 ) * 0.6;
            float s = smoothstep( 0.16, 0.0, length( f - p ) ) * ( 0.45 + 1.1 * pow( ( h - th ) / ( 1.0 - th ), 2.0 ) ) * ( 0.65 + 0.35 * sin( uTime * ( 1.1 + h * 3.5 ) + h * 61.0 ) );
            col += starColour( h ) * s * seen; star += s;
          }
          // a few bright stars
          vec2 G = q / 3.0, Id = floor( G ), F = fract( G ) - 0.5;
          float H = hash2( Id + 11.0 );
          if ( H > 0.72 ) {
            float r = length( F - ( vec2( hash2( Id + 5.3 ), hash2( Id + 8.9 ) ) - 0.5 ) * 0.6 ) * 3.0;
            // no drawn halo: the brush would keep it round the core and lose it further out, leaving a square
            float core = smoothstep( 0.1, 0.0, r ) * 1.4 * ( 0.75 + 0.25 * sin( uTime * ( 0.8 + H * 2.0 ) + H * 40.0 ) ) * ( 0.4 + ( H - 0.72 ) * 6.0 );
            col += starColour( H ) * core * seen; star += core;
          }
          // a shooting star: a short bright head with a fading tail
          if ( uMeteorT > 0.0 && uMeteorT < 1.0 ) {
            vec2 hd = uMeteor.xy + uMeteor.zw * uMeteorT, pa = q - hd + uMeteor.zw * 0.3, ba = uMeteor.zw * 0.3;
            float k = clamp( dot( pa, ba ) / dot( ba, ba ), 0.0, 1.0 );
            float s = smoothstep( 0.08, 0.0, length( pa - ba * k ) ) * k * k * sin( 3.14159 * uMeteorT );
            col += vec3( 0.85, 0.92, 1.0 ) * s * 1.6 * uNight; star += s;
          }
          vec3 moon = normalize( vec3( -0.35, 0.42, -0.84 ) );
          float m = dot( d, moon );
          col += vec3( 0.7, 0.78, 1.0 ) * pow( max( m, 0.0 ), 40.0 ) * 0.3 * uNight;
          float disc = smoothstep( 0.99965, 0.99975, m ) * ( 1.0 - smoothstep( 0.99962, 0.99972, dot( d, normalize( moon + vec3( 0.012, 0.008, 0.0 ) ) ) ) );
          col = mix( col, vec3( 1.0, 0.97, 0.88 ), disc * uNight );
        }
        gl_FragColor = vec4( col, 1.0 - clamp( star * uNight * 3.0, 0.0, 1.0 ) );
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  // --- shafts of sunlight fanning from the sun across the sky, behind the hill and the tree ----------------------
  const rayU = { uSunUv: { value: new THREE.Vector2(0.2, 1.3) }, uRayK: { value: 1 }, uAspect: { value: 1 } };
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { ...U, ...rayU },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.9999, 1.0 ); }`,
    fragmentShader: /* glsl */ `
      ${GLSL}
      uniform vec2 uSunUv; uniform float uRayK, uAspect;
      varying vec2 vUv;
      void main() {
        vec2 d = ( vUv - uSunUv ) * vec2( uAspect, 1.0 );
        float r = length( d ), a = atan( d.y, d.x );
        float band = vnoise( vec2( a * 7.0, uTime * 0.04 ) ) * 0.65 + vnoise( vec2( a * 19.0 + 4.0, uTime * 0.07 ) ) * 0.35;
        float shaft = smoothstep( 0.32, 0.78, band ) * exp( - r * 0.7 ) * smoothstep( 0.05, 0.4, r );
        float glow = exp( - r * 2.6 ) * 0.14;
        gl_FragColor = vec4( mix( uLit, vec3( 1.0, 0.96, 0.78 ), 0.5 ), clamp( ( shaft * 0.8 + glow ) * uRayK, 0.0, 0.75 ) );
      }`,
  }));
  rays.frustumCulled = false;
  rays.renderOrder = 2;
  scene.add(rays);
  disposables.push(rays.geometry);

  // --- the hill: the ground under the blades, in the grass's own colours and shadows, the lantern's light ---------
  const SIZE = 1400, SEG = 280;
  const groundGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  groundGeo.rotateX(-Math.PI / 2);
  groundGeo.translate(0, 0, -SIZE * 0.35);
  const gp = groundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < gp.count; i++) gp.setY(i, hillAt(gp.getX(i), gp.getZ(i)));
  groundGeo.computeVertexNormals();
  disposables.push(groundGeo);
  const ground = new THREE.Mesh(groundGeo, new THREE.ShaderMaterial({
    uniforms: { ...U, uLantern: { value: new THREE.Vector4(0, -99, 0, 0) } },
    vertexShader: /* glsl */ `varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: /* glsl */ `
      ${GLSL}
      uniform vec4 uLantern; varying vec3 vW;
      void main() {
        vec2 p = vW.xz;
        float dist = length( cameraPosition - vW );
        vec3 col = grassTone( p ) * 0.92;
        // the lantern's pool of light
        col += vec3( 1.0, 0.7, 0.35 ) * uLantern.w * smoothstep( 5.0, 0.0, length( vW - uLantern.xyz ) ) * 0.45;
        gl_FragColor = vec4( haze( col, dist ), 1.0 );
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(ground);
  const groundU = (ground.material as THREE.ShaderMaterial).uniforms;

  // --- grass: blades coloured by the ground they grow from, soft-edged, combed by gusts, parted by the pointer ----
  const wake = { value: Array.from({ length: WAKE }, () => new THREE.Vector4(0, -999, 0, 0)) };
  const holeC = { value: new THREE.Vector2() };
  const bodyU = { value: [new THREE.Vector4(0, -999, 1, 0), new THREE.Vector4(0, -999, 1, 0), new THREE.Vector4(0, -999, 1, 0)] };
  const lanternU = { value: new THREE.Vector4(0, -99, 0, 0) };
  const grassLayer = ({ tile, count, height: bladeH, hole }: (typeof LAYERS)[number]) => {
    const geo = new THREE.InstancedBufferGeometry();
    const seg = 5, pos: number[] = [], side: number[] = [], idx: number[] = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg, w = 0.5 * (1 - Math.pow(t, 1.4)); pos.push(-w, t, 0, w, t, 0); side.push(-1, 1); }
    for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
    geo.setIndex(idx);
    const n = width() <= PHONE ? Math.round(count * 0.5) : count;
    const off = new Float32Array(n * 2), rnd = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      off[i * 2] = (Math.random() - 0.5) * tile; off[i * 2 + 1] = (Math.random() - 0.5) * tile;
      rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(off, 2));
    geo.setAttribute("aRand", new THREE.InstancedBufferAttribute(rnd, 4));
    geo.instanceCount = n;
    disposables.push(geo);
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uCam: { value: new THREE.Vector2() }, uTile: { value: tile }, uH: { value: bladeH }, uHole: { value: hole }, uHoleC: holeC, uWake: wake, uBody: bodyU, uLantern: lanternU },
      side: THREE.DoubleSide,
      alphaToCoverage: true,
      vertexShader: /* glsl */ `
        ${GLSL}
        uniform vec2 uCam, uHoleC; uniform float uTile, uH, uHole; uniform vec4 uWake[ ${WAKE} ]; uniform vec4 uBody[ 3 ]; uniform vec4 uLantern;
        attribute vec2 aOffset; attribute vec4 aRand; attribute float aSide;
        varying float vT; varying vec3 vTone; varying float vDist; varying float vGust; varying float vPressed; varying float vLamp; varying float vSide;
        void main() {
          vec2 p = uCam + mod( aOffset - uCam + uTile * 0.5, uTile ) - uTile * 0.5;
          float d = length( p - uCam );
          float h = uH * ( 0.5 + 0.9 * aRand.x ) * ( 1.0 - smoothstep( uTile * 0.32, uTile * 0.5, d ) );
          if ( uHole > 0.0 ) h *= smoothstep( uHole * 0.7, uHole, length( p - uHoleC ) );
          h *= 0.65 + 0.7 * fbm( p * 0.07 + 3.0 );
          // short grass in the crown's shade, so the trunk's foot and whoever sits there stay in view
          h *= mix( 0.6, 1.0, smoothstep( 5.0, 14.0, length( p - vec2( ${TREE.x.toFixed(1)}, ${TREE.z.toFixed(1)} ) ) ) );
          // and trodden down round wherever the learner is, so the whole of them shows
          h *= mix( 0.45, 1.0, smoothstep( uBody[ 0 ].z * 0.8, uBody[ 0 ].z * 2.2, length( p - uBody[ 0 ].xy ) ) );
          float t = position.y;
          float g = wind( p );
          float bend = ( 0.2 + 1.2 * smoothstep( 0.35, 0.85, g ) ) * ( 0.6 + 0.4 * aRand.z ) + sin( uTime * 2.6 + aRand.w * 30.0 ) * 0.05;
          vec2 dir = normalize( vec2( 1.0, 0.3 ) );
          vec2 push = vec2( 0.0 );
          for ( int i = 0; i < ${WAKE}; i ++ ) {
            vec2 away = p - uWake[ i ].xz;
            push += normalize( away + 0.0001 ) * ( 1.0 - smoothstep( 0.0, ${WAKE_R.toFixed(1)}, length( away ) ) ) * uWake[ i ].w;
          }
          // the learner's body: blades under it lie flat and splay outwards
          for ( int i = 0; i < 3; i ++ ) {
            vec2 away = p - uBody[ i ].xy;
            float under = ( 1.0 - smoothstep( uBody[ i ].z * 0.4, uBody[ i ].z, length( away ) ) ) * uBody[ i ].w;
            push += normalize( away + 0.0001 ) * under * 1.4;
            h *= 1.0 - under * 0.55;
          }
          float pressed = min( length( push ), 1.0 );
          push = normalize( push + 0.0001 ) * pressed * 2.2;
          float a = aRand.w * 6.2831;
          float w = ( 0.09 + 0.07 * aRand.y ) * ( uH / 0.7 );
          vec3 side = vec3( cos( a ), 0.0, sin( a ) );
          vec3 base = vec3( p.x, hillAt( p ), p.y );
          vec2 lean = ( dir * bend + push ) * t * t * h * 0.55;
          vec3 pos = base + side * position.x * w + vec3( lean.x, t * h * ( 1.0 - 0.25 * length( lean ) / max( h, 0.001 ) ), lean.y );
          vT = t; vSide = aSide; vGust = smoothstep( 0.55, 0.9, g ); vPressed = pressed;
          vTone = grassTone( p ) * ( 0.95 + 0.1 * aRand.y );
          vDist = length( cameraPosition - pos );
          vLamp = uLantern.w * smoothstep( 4.5, 0.0, length( pos - uLantern.xyz ) );
          gl_Position = projectionMatrix * viewMatrix * vec4( pos, 1.0 );
        }`,
      fragmentShader: /* glsl */ `
        ${GLSL}
        varying float vT; varying vec3 vTone; varying float vDist; varying float vGust; varying float vPressed; varying float vLamp; varying float vSide;
        void main() {
          // darker down among the stems, catching the light towards the tips
          // far off only the tips show, so the stems' shade fades with distance
          vec3 col = vTone * mix( mix( 0.72, 0.98, smoothstep( 15.0, 60.0, vDist ) ), 1.04, smoothstep( 0.0, 0.8, vT ) );
          col = mix( col, col * 1.1 + uRim * 0.22, smoothstep( 0.55, 1.0, vT ) );
          col = mix( col, uRim, smoothstep( 0.75, 1.0, vT ) * vGust * 0.4 );
          col += uRim * vPressed * vT * 0.2;
          col += vec3( 1.0, 0.72, 0.36 ) * vLamp * ( 0.25 + 0.5 * vT );
          gl_FragColor = vec4( haze( col, vDist ), 1.0 - smoothstep( 0.4, 1.0, abs( vSide ) ) );
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mat;
  };
  function width() { return canvas.clientWidth || window.innerWidth; }
  const grass = LAYERS.map((spec) => ({ spec, mat: grassLayer(spec) }));

  // --- wildflowers: five-petal billboards in drifts over the grass near the camera --------------------------------
  {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const n = 9000, tile = 60, off = new Float32Array(n * 2), rnd = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      off[i * 2] = (Math.random() - 0.5) * tile; off[i * 2 + 1] = (Math.random() - 0.5) * tile;
      rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(off, 2));
    geo.setAttribute("aRand", new THREE.InstancedBufferAttribute(rnd, 4));
    geo.instanceCount = n;
    disposables.push(geo);
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uCam: grass[0].mat.uniforms.uCam, uTile: { value: tile }, uBody: bodyU },
      alphaToCoverage: true,
      vertexShader: /* glsl */ `
        ${GLSL}
        uniform vec2 uCam; uniform float uTile; uniform vec4 uBody[ 3 ];
        attribute vec2 aOffset; attribute vec4 aRand;
        varying vec2 vUv; varying vec3 vCol; varying float vDist;
        void main() {
          vec2 p = uCam + mod( aOffset - uCam + uTile * 0.5, uTile ) - uTile * 0.5;
          float drift = smoothstep( 0.5, 0.7, fbm( p * 0.06 + 11.0 ) );
          float keep = step( aRand.x, drift );
          float size = ( 0.1 + 0.08 * aRand.y ) * keep * ( 1.0 - smoothstep( uTile * 0.32, uTile * 0.5, length( p - uCam ) ) );
          vec3 c = vec3( p.x + sin( uTime * 1.3 + aRand.w * 20.0 ) * 0.04, hillAt( p ) + 0.3 + aRand.z * 0.22, p.y );
          // none where the learner has trodden the grass down, nor in the line of sight to them
          vec3 toBody = vec3( uBody[ 0 ].x, hillAt( uBody[ 0 ].xy ) + 0.5, uBody[ 0 ].y ) - cameraPosition;
          float clear = smoothstep( uBody[ 0 ].z * 1.7, uBody[ 0 ].z * 3.4, length( p - uBody[ 0 ].xy ) ) * smoothstep( 0.002, 0.006, 1.0 - dot( normalize( c - cameraPosition ), normalize( toBody ) ) );
          size *= mix( 1.0, clear, step( 0.01, uBody[ 0 ].w ) );
          vec4 mv = viewMatrix * vec4( c, 1.0 );
          mv.xy += position.xy * size;
          vUv = position.xy + 0.5;
          vCol = ( aRand.z > 0.72 ? vec3( 0.98, 0.7, 0.8 ) : aRand.z > 0.5 ? vec3( 1.0, 0.9, 0.46 ) : vec3( 1.0, 0.99, 0.95 ) ) * ( 1.0 - cloudShade( p ) * 0.35 );
          vDist = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        ${GLSL}
        varying vec2 vUv; varying vec3 vCol; varying float vDist;
        void main() {
          vec2 q = vUv - 0.5;
          float r = length( q ), a = atan( q.y, q.x );
          float petals = 0.32 + 0.14 * cos( a * 5.0 );
          float alpha = smoothstep( petals, petals - 0.08, r );
          vec3 col = mix( vec3( 1.0, 0.82, 0.3 ), vCol, smoothstep( 0.07, 0.12, r ) ) * mix( 1.0, 0.4, uNight );
          gl_FragColor = vec4( haze( col, vDist ), alpha );
          #include <colorspace_fragment>
        }`,
    });
    const flowers = new THREE.Mesh(geo, mat);
    flowers.frustumCulled = false;
    scene.add(flowers);
  }

  // --- the tree: a flared trunk and curving limbs, a crown of brushy leaf clumps lit lime on one side, teal on the
  // other ------------------------------------------------------------------------------------------------------------
  const tree = new THREE.Group();
  tree.position.copy(TREE).add(new THREE.Vector3(0, -0.3, 0));
  tree.scale.setScalar(TREE_SCALE);
  scene.add(tree);
  const barkMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */ `
      ${GLSL}
      varying vec3 vN; varying vec3 vW; varying vec3 vL;
      void main() {
        vec3 p = position;
        p.x += sin( uTime * 0.8 ) * 0.02 * p.y * p.y * 0.05;
        vec4 w = modelMatrix * vec4( p, 1.0 );
        vN = normalize( mat3( modelMatrix ) * normal ); vW = w.xyz; vL = position;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL}
      varying vec3 vN; varying vec3 vW; varying vec3 vL;
      void main() {
        vec3 n = normalize( vN );
        // long strokes of bark running up the limbs
        float grain = vnoise( vec2( atan( n.x, n.z ) * 3.0, vL.y * 0.9 ) ) - 0.5;
        float lit = dot( n, uSunDir ) * 1.2 + grain * 0.5;
        vec3 col = ramp( vec3( 0.045, 0.03, 0.035 ), vec3( 0.15, 0.085, 0.05 ), vec3( 0.42, 0.26, 0.12 ), lit );
        col = mix( col, col * uShade * 1.3, ( 1.0 - smoothstep( -0.3, 0.2, lit ) ) * 0.2 );
        col += uLit * vec3( 0.42, 0.26, 0.12 ) * pow( 1.0 - max( dot( n, normalize( cameraPosition - vW ) ), 0.0 ), 2.5 ) * smoothstep( -0.1, 0.5, dot( n, uSunDir ) ) * 1.4;
        gl_FragColor = vec4( haze( col * mix( 1.0, 0.45, uNight ), length( vW - cameraPosition ) ), 1.0 );
        #include <colorspace_fragment>
      }`,
  });
  // a tube along a curve, tapering from r0 to r1, flared at its foot
  const bough = (pts: number[][], r0: number, r1: number, flare = 0) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const segs = 18, radial = 12;
    const g = new THREE.TubeGeometry(curve, segs, 1, radial, false);
    const pos = g.attributes.position as THREE.BufferAttribute, nrm = g.attributes.normal as THREE.BufferAttribute;
    const c = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, r = r0 + (r1 - r0) * t + flare * Math.exp(-t * 9);
      curve.getPointAt(t, c);
      for (let j = 0; j <= radial; j++) {
        const k = i * (radial + 1) + j;
        pos.setXYZ(k, c.x + nrm.getX(k) * r, c.y + nrm.getY(k) * r, c.z + nrm.getZ(k) * r);
      }
    }
    tree.add(new THREE.Mesh(g, barkMat));
    disposables.push(g);
  };
  bough([[0, -1.5, 0], [0.4, 2, 0], [1.2, 4.5, 0.1], [1.8, 6.2, 0]], 1.15, 0.62, 0.9);
  bough([[1.0, 4.6, 0], [-1.5, 6.2, 0.4], [-4.5, 7.6, 0.6], [-6.8, 8.4, 0.4]], 0.42, 0.08);
  bough([[1.4, 5.6, 0], [0.2, 8.5, 0.3], [-1.2, 11.4, 0]], 0.36, 0.08);
  bough([[1.8, 6.2, 0], [2.2, 9.5, 0.2], [2.0, 13.5, 0]], 0.42, 0.08);
  bough([[1.8, 6.0, 0], [4.0, 7.8, -0.2], [6.2, 9.4, -0.4]], 0.36, 0.08);
  bough([[1.6, 3.8, 0.1], [3.6, 4.6, 0.6], [5.6, 5.4, 0.8]], 0.26, 0.07);
  bough([[1.6, 6.4, -0.1], [1.0, 9.0, -1.6], [0.2, 11.0, -2.0]], 0.3, 0.07);
  // a low branch on the left
  bough([[0.9, 4.2, 0.2], [-0.8, 4.6, 1.2], [-2.2, 5.0, 1.6]], 0.2, 0.07);

  // x, y, z, radius: a wing at the end of the long left limb, a big top, a heavy right side hanging low
  const LEAF_CLUSTERS: [number, number, number, number][] = [
    [-7.0, 8.8, 0.4, 1.6], [-5.6, 8.2, 1.0, 1.7], [-4.6, 9.4, -0.2, 1.8], [-3.4, 8.0, 1.4, 1.5],
    [-2.2, 11.0, 0.6, 2.0], [-1.0, 12.6, -0.4, 2.1], [-2.8, 10.0, -1.2, 1.6],
    [0.8, 14.2, 0.2, 2.2], [2.6, 14.6, -0.8, 1.9], [1.6, 12.2, 1.2, 2.2], [3.6, 12.8, 0.8, 2.0],
    [4.8, 11.0, 0.2, 2.2], [6.0, 9.6, -0.6, 2.0], [6.4, 11.6, 0.8, 1.6], [5.0, 8.4, 1.0, 1.8],
    [6.4, 6.6, 0.4, 1.6], [5.0, 5.6, 1.2, 1.5], [7.2, 7.8, -0.4, 1.4], [3.6, 6.4, -1.0, 1.4],
    [0.4, 10.0, -1.6, 2.2], [3.0, 9.6, -1.4, 2.0], [-0.6, 9.0, 1.6, 1.5], [2.2, 8.2, 1.6, 1.4],
  ];
  // a clump of pointed leaves, its red channel each leaf's own light: deeper leaves darker, the top ones brightest;
  // few and large, so each survives the brush as a stroke of its own
  const leafTex = drawn(256, (g) => {
    const leaves = Array.from({ length: 20 }, () => {
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * 66;
      const x = 128 + Math.cos(a) * rr, y = 128 + Math.sin(a) * rr * 0.9;
      const light = Math.min(1, Math.max(0.2, 0.5 + 0.38 * (1 - (y - 40) / 176) * 0.9 + (rr / 66) * 0.12 + (Math.random() - 0.5) * 0.3));
      return { x, y, rot: a + Math.PI / 2 + (Math.random() - 0.5) * 1.4, len: 74 + Math.random() * 30, wid: 32 + Math.random() * 12, light };
    }).sort((p, q) => p.light - q.light);
    for (const l of leaves) {
      g.save(); g.translate(l.x, l.y); g.rotate(l.rot);
      const v = Math.round(l.light * 255), u = Math.round(l.light * 200);
      const grd = g.createLinearGradient(0, -l.len / 2, 0, l.len / 2);
      grd.addColorStop(0, `rgb(${v},${v},${v})`); grd.addColorStop(1, `rgb(${u},${u},${u})`);
      g.fillStyle = grd;
      g.beginPath(); g.moveTo(0, -l.len / 2); g.quadraticCurveTo(l.wid, -l.len * 0.1, 0, l.len / 2); g.quadraticCurveTo(-l.wid, -l.len * 0.1, 0, -l.len / 2); g.fill();
      g.restore();
    }
  });
  disposables.push(leafTex);
  {
    const per = (r: number) => Math.round(r * r * 30);
    const n = LEAF_CLUSTERS.reduce((s, c) => s + per(c[3]), 0);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const centre = new Float32Array(n * 3), nrm = new Float32Array(n * 3), rnd = new Float32Array(n * 2);
    const crown = new THREE.Vector3(0.5, 10.5, 0), v = new THREE.Vector3(), c = new THREE.Vector3(), cn = new THREE.Vector3();
    let i = 0;
    for (const [cx, cy, cz, r] of LEAF_CLUSTERS) {
      for (let k = 0; k < per(r); k++, i++) {
        v.set(Math.random() * 2 - 1, Math.random() * 2 - 0.75, Math.random() * 2 - 1).normalize();
        const depth = Math.pow(Math.random(), 0.5);
        c.set(cx, cy, cz).addScaledVector(v, r * depth);
        centre.set([c.x, c.y, c.z], i * 3);
        // the clump's own roundness blended with the whole crown's, so the light reads both
        cn.copy(c).sub(crown); cn.y *= 1.3;
        const nn = v.clone().multiplyScalar(0.85).add(cn.normalize().multiplyScalar(0.3)).normalize();
        nrm.set([nn.x, nn.y, nn.z], i * 3);
        rnd.set([Math.random(), depth], i * 2);
      }
    }
    geo.setAttribute("aCentre", new THREE.InstancedBufferAttribute(centre, 3));
    geo.setAttribute("aNormal", new THREE.InstancedBufferAttribute(nrm, 3));
    geo.setAttribute("aRand", new THREE.InstancedBufferAttribute(rnd, 2));
    geo.instanceCount = n;
    disposables.push(geo);
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, tLeaf: { value: leafTex } },
      alphaToCoverage: true,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        ${GLSL}
        attribute vec3 aCentre; attribute vec3 aNormal; attribute vec2 aRand;
        varying vec2 vUv; varying float vLit; varying float vDepth; varying float vR; varying float vDist; varying float vBack;
        void main() {
          vec3 c = aCentre;
          float sway = ( sin( uTime * 0.9 + c.y * 0.3 ) * 0.12 + sin( uTime * 2.1 + c.x ) * 0.04 + uGust * 0.4 * sin( uTime * 5.0 + c.y ) ) * ( c.y / 12.0 );
          c.x += sway; c.z += sway * 0.4;
          vec4 w = modelMatrix * vec4( c, 1.0 );
          vec4 mv = viewMatrix * w;
          float size = ( 2.3 + aRand.x * 0.9 ) * ${TREE_SCALE.toFixed(2)};
          float a = ( aRand.x - 0.5 ) * 1.1;
          mv.xy += mat2( cos( a ), -sin( a ), sin( a ), cos( a ) ) * position.xy * size;
          vUv = position.xy + 0.5;
          vec3 n = normalize( aNormal );
          vLit = dot( n, uSunDir );
          // the sun shining through the crown's edge when it stands behind the tree
          vec3 toEye = normalize( cameraPosition - w.xyz );
          vBack = pow( max( dot( -toEye, uSunDir ), 0.0 ), 2.0 ) * ( 1.0 - abs( dot( n, toEye ) ) );
          vDepth = aRand.y; vR = aRand.x; vDist = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        ${GLSL}
        uniform sampler2D tLeaf;
        varying vec2 vUv; varying float vLit; varying float vDepth; varying float vR; varying float vDist; varying float vBack;
        void main() {
          vec4 tx = texture2D( tLeaf, vUv );
          if ( tx.a < 0.04 ) discard;
          // deeper leaves sit in the crown's shade; each stroke carries its own light
          float lit = vLit * 0.95 + ( tx.r - 0.62 ) * 0.45 - ( 1.0 - vDepth ) * 0.32 + ( vR - 0.5 ) * 0.1 + 0.06;
          vec3 col = mix( uLeafS, uLeafD, smoothstep( -0.42, -0.02, lit ) );
          col = mix( col, uLeafL, smoothstep( 0.16, 0.5, lit ) );
          col = mix( col, mix( uLeafL, uRim, 0.5 ), smoothstep( 0.6, 0.95, lit ) * 0.45 );
          col += uLit * uLeafL * vBack * 0.5 * tx.r;
          gl_FragColor = vec4( haze( col, vDist ), tx.a );
          #include <colorspace_fragment>
        }`,
    });
    const leaves = new THREE.Mesh(geo, mat);
    leaves.frustumCulled = false;
    tree.add(leaves);
  }

  // --- the learner, the kite, the lantern and the falling leaves (ghibli-folk.ts) ----------------------------------
  const folk = createFolk({
    scene, uniforms: U, glsl: GLSL, hillAt, tree: TREE, crown: tree,
    leafCentres: LEAF_CLUSTERS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    // the middle of the crown's shadow on the ground, as crownShade() draws it
    shade: (out) => {
      const sun = U.uSunDir.value as THREE.Vector3, k = Math.hypot(sun.x, sun.z) / Math.max(sun.y, 0.15);
      return out.set(-sun.x, -sun.z).normalize().multiplyScalar(CROWN_H * k).add(new THREE.Vector2(TREE.x, TREE.z));
    },
  });
  const windAt = (x: number, z: number) => fbm(x * 0.05 - U.uTime.value * 0.38, z * 0.05 - U.uTime.value * 0.1) + U.uGust.value * 0.6 * Math.sin(x * 0.12 - U.uTime.value * 4);
  let lastPointer = { x: 0, y: 0 }, aimed: THREE.Vector3 | null = null;

  // --- fireflies over the grass at night -------------------------------------------------------------------------
  const glow = drawn(64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.3, "rgba(255,255,255,.5)"); grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  });
  disposables.push(glow);
  const FLIES = 180, flyBase = new Float32Array(FLIES * 3);
  for (let i = 0; i < FLIES; i++) flyBase.set([(Math.random() - 0.5) * 50, 0.4 + Math.random() * 2.2, -Math.random() * 60], i * 3);
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute("position", new THREE.Float32BufferAttribute(flyBase.slice(), 3));
  const flies = new THREE.Points(flyGeo, new THREE.PointsMaterial({ color: 0xd9ff7a, size: 8, map: glow, sizeAttenuation: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  flies.frustumCulled = false;
  scene.add(flies);
  disposables.push(flyGeo);

  // --- layout --------------------------------------------------------------------------------------------------
  let w = 1, h = 1, ratio = 0, lastTime = -1, wakeHead = 0;
  const lastWake = new THREE.Vector3(0, -999, 0), tmp = new THREE.Color();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const pal = Object.fromEntries(KEYS.map((k) => [k, new THREE.Color()])) as Record<keyof Palette, THREE.Color>;
  const camBase = new THREE.Vector3(), look = new THREE.Vector3(), fwd = new THREE.Vector3();

  const resize = (width: number, height: number) => {
    w = width; h = height;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const phone = w <= PHONE;
    camera.fov = phone ? 65 : 46;
    camera.updateProjectionMatrix();
    rayU.uAspect.value = w / h;
    ratio = 0;
  };

  const frame = ({ time, sky: s, scrollY, pointer, covered }: FrameInput) => {
    const dt = lastTime < 0 ? 0 : time - lastTime;
    lastTime = time;
    U.uTime.value = time;
    U.uGust.value *= Math.exp(-dt / 1.4);
    // now and then at night, a shooting star in the strip of open sky over the crown, right of the copy, running
    // away from it and down behind the tree (degrees: start, then travel over its life)
    if (s.night > 0.8 && time > meteorNext) {
      meteor.uMeteor.value.set(-2 + Math.random() * 8, 33 + Math.random() * 3, 14 + Math.random() * 6, -(2 + Math.random() * 2));
      meteorStart = time;
      meteorNext = time + 6 + Math.random() * 10;
    }
    meteor.uMeteorT.value = time - meteorStart < 0.9 ? (time - meteorStart) / 0.9 : -1;

    const warm = THREE.MathUtils.smoothstep(s.hour, 14.5, 17.2);
    U.uNight.value = s.night;
    U.uLow.value = s.low;
    U.uShadowK.value = 1 - s.night;
    // the sun from the viewer's left all day, swinging a little ahead of them by evening, its height from the hour
    // but kept low enough to model the crown and the grass from the side, and low by mid-afternoon so the shadows
    // grow long; the moon's light at night
    const elDeg = Math.min(50, Math.max(10, s.sun.el));
    const el = (Math.min(elDeg, THREE.MathUtils.lerp(elDeg, 16, warm)) * Math.PI) / 180;
    const az = -1.6 + THREE.MathUtils.smoothstep(s.hour, 6, 18);
    U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    if (s.night > 0.5) U.uSunDir.value.set(-0.35, 0.42, -0.84).normalize();
    const sunVis = Math.min(1, Math.max(0, (s.sun.el + 2) / 6)) * (1 - s.night);
    (sky.material as THREE.ShaderMaterial).uniforms.uSunVis.value = sunVis;

    // the camera stands on the slope; scrolling lifts its gaze to the clouds
    const phone = w <= PHONE;
    // low on the slope, the tree ahead on the right as in a painted establishing shot; a phone stands further back,
    // faces the tree and looks a little down, so the whole tree fits in the band above the copy
    camBase.set(phone ? 3 : 1.5, 0, phone ? 22 : 1);
    camBase.y = hillAt(camBase.x, camBase.z) + 1.5;
    const k = Math.min(1, scrollY / (h * 2.2));
    camera.position.copy(camBase);
    const pitch = (phone ? -0.16 : 0.25) + k * 0.6, yaw = phone ? 0.08 : 0;
    look.set(camBase.x + Math.sin(yaw) * Math.cos(pitch) * 10, camBase.y + Math.sin(pitch) * 10, camBase.z - Math.cos(yaw) * Math.cos(pitch) * 10);
    camera.up.set(-Math.sin(0.07), Math.cos(0.07), 0);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    cloudDrift.value = Math.sin(time * 0.012) * 1.5;

    // the shafts of light fan from beyond the upper-left corner, lower as the sun sinks
    camera.getWorldDirection(fwd);
    rayU.uSunUv.value.set(-0.18 + 0.12 * (az + 1.6), 0.95 + 0.55 * Math.sin(el));
    rayU.uRayK.value = sunVis * (0.8 + 0.6 * s.low);

    const nearTile = grass[0].spec.tile;
    holeC.value.set(camera.position.x + fwd.x * nearTile * 0.36, camera.position.z + fwd.z * nearTile * 0.36);
    grass[0].mat.uniforms.uCam.value.copy(holeC.value);
    grass[1].mat.uniforms.uCam.value.set(camera.position.x + fwd.x * 50, camera.position.z + fwd.z * 50);

    // the pointer's wake through the grass
    ndc.set(pointer.x * 2, -pointer.y * 2);
    ray.setFromCamera(ndc, camera);
    plane.constant = -hillAt(camera.position.x, camera.position.z - 8);
    aimed = null;
    if (ray.ray.intersectPlane(plane, hit)) {
      aimed = hit;
      hit.y = hillAt(hit.x, hit.z);
      if (hit.distanceTo(camera.position) < 60 && hit.distanceTo(lastWake) > 0.4) {
        wake.value[wakeHead].set(hit.x, hit.y, hit.z, 1);
        wakeHead = (wakeHead + 1) % WAKE;
        lastWake.copy(hit);
      }
    }
    for (const v of wake.value) v.w *= Math.exp(-dt / WAKE_LIFE);

    flies.material.opacity = s.night * 0.95;
    if (s.night > 0.05) {
      const a = flyGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < FLIES; i++) {
        const x = TREE.x * 0.5 + flyBase[i * 3] + Math.sin(time * 0.5 + i) * 0.8, z = -10 + flyBase[i * 3 + 2] * 0.6;
        a.setXYZ(i, x, hillAt(x, z) + flyBase[i * 3 + 1] + Math.sin(time * 1.1 + i * 2) * 0.3, z);
      }
      a.needsUpdate = true;
    }

    // the learner and their world, posed for the hour
    lastPointer = pointer;
    folk.update({ time, dt, pose: POSE_OF[s.greeting] ?? "read", target: aimed, gust: U.uGust.value, night: s.night, wind: windAt });
    folk.bodies.forEach((b, i) => bodyU.value[i].copy(b));
    U.uCaster.value.copy(folk.caster);
    lanternU.value.copy(folk.lantern);
    groundU.uLantern.value.copy(folk.lantern);

    const want = Math.min(window.devicePixelRatio, 1.5);
    if (want !== ratio) {
      ratio = want;
      renderer.setPixelRatio(want); renderer.setSize(w, h, false);
      paint.setSize(w * want, h * want, 0.5 / want);
      paint.setFine(FINE * want);
    }
    if (covered) return;
    // colours for the hour: day, then the low sun (golden through the afternoon, whatever its height), the twilight
    // (dawn or dusk) and the night over it; only the render reads them
    const twilight = s.hour < 12 ? DAWN : DUSK;
    const lowSun = Math.max(s.low, warm) * s.day, tw = s.twilight * (1 - s.night);
    for (const k of KEYS) {
      pal[k].set(DAY[k]).lerp(tmp.set(GOLD[k]), lowSun).lerp(tmp.set(twilight[k]), tw).lerp(tmp.set(NIGHT[k]), s.night);
      PU[`u${k[0].toUpperCase()}${k.slice(1)}`].value.copy(pal[k]);
    }
    paint.render(scene, camera);
  };

  return {
    resize,
    frame,
    // a press on the learner makes them wave; anywhere else it sends a gust across the hill and shakes leaves loose
    press() {
      if (folk.hit(camera, lastPointer)) return;
      U.uGust.value = 1;
      folk.gust();
    },
    dispose() {
      folk.dispose();
      paint.dispose();
      disposables.forEach((d) => d.dispose());
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        mats.forEach((x) => x.dispose());
      });
      renderer.dispose();
    },
  };
}
