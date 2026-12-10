import * as THREE from "three";
import type { FrameInput, SkyWorld } from "./world";

/**
 * A hill painted in the manner of hand-drawn animation, the 3D hill's fallback on slower machines: a saturated
 * sky with big cumulus, a grassy slope rising to a lone tree, wildflowers, a dirt path, blades of grass in front.
 * Everything is one full-screen shader in screen space, coloured for the visitor's hour. The wind combs the grass,
 * the pointer parts the blades in front of it, a press sends a gust across the hill. The tree's foot is published as
 * CSS variables on the canvas's parent, so the figure under it (HillFolk) stands in the right place.
 */

const WAKE = 10, WAKE_LIFE = 1.6;
const PHONE = 860;

interface Palette { top: string; hor: string; grassL: string; grassD: string; rim: string; cloudL: string; cloudS: string; far: string; leafL: string; leafD: string }
// day, golden (low sun), dusk/dawn, night; mixed by the sky state's weights
const DAY: Palette = { top: "#1f7fd0", hor: "#a4d8f2", grassL: "#9ad64f", grassD: "#2f8a3c", rim: "#e4f8a8", cloudL: "#ffffff", cloudS: "#aebfd8", far: "#7fb7a8", leafL: "#8fd05a", leafD: "#245f36" };
const GOLD: Palette = { top: "#3a74bf", hor: "#ffd59a", grassL: "#bcd456", grassD: "#3f7a30", rim: "#ffe6a0", cloudL: "#fff0d2", cloudS: "#d6a3a6", far: "#9fae8a", leafL: "#b8d45a", leafD: "#3a5f2a" };
const DUSK: Palette = { top: "#2c3d86", hor: "#f2a08c", grassL: "#6f9a56", grassD: "#22463a", rim: "#ffbc90", cloudL: "#ffc8aa", cloudS: "#7a6a9c", far: "#6c7a96", leafL: "#6f9a56", leafD: "#1f3d32" };
const DAWN: Palette = { top: "#4a62ac", hor: "#f7c6c2", grassL: "#79a866", grassD: "#25503e", rim: "#ffd6cc", cloudL: "#ffe0e0", cloudS: "#8d8ab8", far: "#8798b4", leafL: "#79a866", leafD: "#21463a" };
const NIGHT: Palette = { top: "#0a1236", hor: "#24386c", grassL: "#2f5c4c", grassD: "#0e2a26", rim: "#90b2e6", cloudL: "#5d6ea0", cloudS: "#252f5a", far: "#1d3150", leafL: "#2f5c4c", leafD: "#0c2420" };
const KEYS = Object.keys(DAY) as (keyof Palette)[];

const SHADER = /* glsl */ `
  uniform vec2 uRes; uniform float uDpr, uTime, uScroll, uGust;
  uniform vec3 uTop, uHor, uGrassL, uGrassD, uRim, uCloudL, uCloudS, uFar, uLeafL, uLeafD, uSunCol;
  uniform vec2 uSun; uniform float uSunVis, uNight;
  uniform vec4 uHill; uniform vec2 uTree; uniform float uTreeS;
  uniform vec4 uWake[ ${WAKE} ];

  float hash1( float n ) { return fract( sin( n * 127.1 ) * 43758.5453 ); }
  float hash2( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float vnoise( vec2 p ) {
    vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( hash2( i ), hash2( i + vec2( 1, 0 ) ), f.x ), mix( hash2( i + vec2( 0, 1 ) ), hash2( i + vec2( 1, 1 ) ), f.x ), f.y );
  }
  float fbm( vec2 p ) { float a = 0.5, s = 0.0; for ( int i = 0; i < 4; i ++ ) { s += a * vnoise( p ); p *= 2.03; a *= 0.5; } return s / 0.9375; }

  // the hill's surface: low on the left, rising to a crest on the right, a few soft rolls
  float hill( float x ) {
    float t = clamp( x / uHill.z, 0.0, 1.5 );
    float y = mix( uHill.x, uHill.y, smoothstep( 0.0, 1.0, t ) ) + 0.012 * sin( x * 5.0 + 1.0 ) + 0.006 * sin( x * 13.0 + 2.0 );
    return y - max( x - uHill.z, 0.0 ) * 0.1 - uScroll;
  }
  float farHill( float x ) { return uHill.x + 0.16 + 0.05 * sin( x * 2.3 + 0.5 ) + 0.025 * sin( x * 5.1 ) - uScroll * 0.55; }

  // the wind: slow gusts rolling across the hill, plus a pressed gust when the visitor clicks
  float wind( float x, float y ) { return 0.5 + 0.5 * sin( x * 4.0 - y * 2.0 - uTime * 1.3 + fbm( vec2( x, y ) * 2.0 + uTime * 0.1 ) * 3.0 ) + uGust * 0.8 * sin( x * 3.0 - uTime * 6.0 ); }

  // the pointer's recent path pushes blades aside
  float push( vec2 base ) {
    float s = 0.0;
    for ( int i = 0; i < ${WAKE}; i ++ ) {
      vec2 d = base - uWake[ i ].xy;
      float near = ( 1.0 - smoothstep( 0.0, 0.09, length( d ) ) ) * uWake[ i ].z;
      s += sign( d.x ) * near;
    }
    return clamp( s, -1.5, 1.5 );
  }

  float smin( float a, float b, float k ) { float h = clamp( 0.5 + 0.5 * ( b - a ) / k, 0.0, 1.0 ); return mix( b, a, h ) - k * h * ( 1.0 - h ); }

  // a cumulus bank as one soft shape: puffs melted together over a flat base
  float cloudD( vec2 p, vec2 c, float w, float h, float seed ) {
    float d = 1e5;
    for ( int k = 0; k < 12; k ++ ) {
      float t = float( k ) / 11.0, hk = hash1( seed + float( k ) * 1.7 );
      float r = h * ( 0.22 + 0.78 * sin( 3.14159 * t ) ) * ( 0.62 + 0.5 * hk );
      vec2 pc = c + vec2( ( t - 0.5 ) * w + ( hk - 0.5 ) * 0.03, r * 0.5 + hash1( seed + float( k ) * 5.3 ) * h * 0.28 );
      d = smin( d, length( p - pc ) - r, h * 0.16 );
    }
    return max( d, c.y - p.y );
  }

  // painted like a cel: bright where the sun meets the bumps, a mid tone, cool shadow underneath, soft band edges
  vec4 cloud( vec2 p, vec2 c, float w, float h, float seed ) {
    if ( abs( p.x - c.x ) > w * 0.75 || p.y < c.y - 0.01 || p.y > c.y + h * 2.2 ) return vec4( 0.0 );
    float d = cloudD( p, c, w, h, seed );
    float a = smoothstep( 0.0025, -0.0015, d + ( fbm( p * 40.0 + seed ) - 0.5 ) * 0.005 );
    if ( a <= 0.0 ) return vec4( 0.0 );
    vec2 e = vec2( 0.004, 0.0 );
    vec2 n = normalize( vec2( cloudD( p + e.xy, c, w, h, seed ) - cloudD( p - e.xy, c, w, h, seed ), cloudD( p + e.yx, c, w, h, seed ) - cloudD( p - e.yx, c, w, h, seed ) ) + 1e-5 );
    // brighter towards the top, the bumps facing the sun brightest, the flat underside in cool shadow
    float edge = 1.0 - clamp( -d / ( h * 0.22 ), 0.0, 1.0 );
    vec2 L = normalize( uSun - c + vec2( 0.0, 0.9 ) );
    float vert = smoothstep( c.y, c.y + h * 1.1, p.y );
    float lit = 0.1 + 0.62 * vert + 0.38 * dot( n, L ) * edge + ( fbm( p * 6.0 + seed ) - 0.5 ) * 0.3;
    vec3 mid = mix( uCloudS, uCloudL, 0.62 );
    vec3 col = mix( uCloudS, mid, smoothstep( 0.18, 0.3, lit ) );
    col = mix( col, uCloudL, smoothstep( 0.46, 0.58, lit ) );
    return vec4( col, a );
  }

  // cells for the canopy's leaf clumps: distance to the nearest clump centre and the offset to it
  vec3 voro( vec2 x ) {
    vec2 n = floor( x ), f = fract( x ), mr = vec2( 0.0 ); float md = 8.0;
    for ( int j = -1; j <= 1; j ++ ) for ( int i = -1; i <= 1; i ++ ) {
      vec2 g = vec2( float( i ), float( j ) ), o = vec2( hash2( n + g ), hash2( n + g + 17.3 ) ) * 0.8 + 0.1;
      vec2 r = g + o - f; float dd = dot( r, r );
      if ( dd < md ) { md = dd; mr = r; }
    }
    return vec3( sqrt( md ), mr );
  }

  float canopyD( vec2 q, float sway ) {
    float d = 1e5;
    for ( int k = 0; k < 16; k ++ ) {
      float t = float( k ) / 15.0, hk = hash1( float( k ) * 3.1 );
      float ang = mix( -0.3, 3.44, t );
      vec2 c = vec2( 0.0, 0.7 ) + vec2( cos( ang ) * 0.38, sin( ang ) * 0.22 ) + ( vec2( hk, hash1( float( k ) * 7.3 ) ) - 0.5 ) * 0.09;
      if ( k > 11 ) c = vec2( ( float( k ) - 13.5 ) * 0.17, 0.74 + hk * 0.06 );
      c.x += sway * ( 1.0 + c.y );
      d = smin( d, length( q - c ) - ( 0.15 + 0.07 * hash1( float( k ) * 11.7 ) ), 0.05 );
    }
    return d;
  }

  // the lone tree: a leaning trunk, two limbs, and a canopy of leaf clumps each lit on its sunny side
  vec4 tree( vec2 p ) {
    vec2 b = vec2( uTree.x, hill( uTree.x ) - 0.01 );
    vec2 q = ( p - b ) / uTreeS;
    if ( abs( q.x ) > 0.75 || q.y < -0.05 || q.y > 1.15 ) return vec4( 0.0 );
    float sway = sin( uTime * 0.8 ) * 0.012 + sin( uTime * 1.9 ) * 0.004 + uGust * 0.02 * sin( uTime * 5.0 );
    vec2 L = normalize( uSun - b + vec2( 0.0, 0.4 ) );
    vec4 res = vec4( 0.0 );
    if ( q.y > -0.03 && q.y < 0.6 ) {
      float cx = 0.035 * sin( q.y * 4.0 ) + sway * q.y * q.y;
      float w = mix( 0.06, 0.026, clamp( q.y / 0.6, 0.0, 1.0 ) ) + 0.018 * smoothstep( 0.05, -0.03, q.y );
      float dx = q.x - cx;
      if ( abs( dx ) < w ) {
        float side = dx / w * sign( L.x );
        vec3 bark = mix( vec3( 0.25, 0.17, 0.12 ), vec3( 0.5, 0.37, 0.26 ), smoothstep( -0.6, 0.7, side ) );
        bark *= 0.88 + 0.22 * vnoise( q * vec2( 50.0, 5.0 ) );
        res = vec4( bark, 1.0 );
      }
    }
    for ( int k = 0; k < 2; k ++ ) {
      float side = k == 0 ? -1.0 : 1.0;
      vec2 a0 = vec2( 0.02 * side, 0.38 ), a1 = vec2( 0.24 * side + sway, 0.64 );
      vec2 pa = q - a0, ba = a1 - a0;
      float hh = clamp( dot( pa, ba ) / dot( ba, ba ), 0.0, 1.0 );
      if ( length( pa - ba * hh ) < mix( 0.024, 0.008, hh ) ) res = vec4( vec3( 0.3, 0.21, 0.15 ), 1.0 );
    }
    float d = canopyD( q, sway ) + ( fbm( q * 18.0 ) - 0.5 ) * 0.035;
    float a = smoothstep( 0.006, -0.004, d );
    if ( a > 0.0 ) {
      vec2 e = vec2( 0.01, 0.0 );
      vec2 n = normalize( vec2( canopyD( q + e.xy, sway ) - canopyD( q - e.xy, sway ), canopyD( q + e.yx, sway ) - canopyD( q - e.yx, sway ) ) + 1e-5 );
      float inside = clamp( -d / 0.18, 0.0, 1.0 );
      // each clump a small dome, lit from the sun's side; the whole crown darker underneath and inside
      vec3 v = voro( ( q + vec2( sway, 0.0 ) ) * 5.5 );
      vec2 local = -v.yz;
      float dome = dot( normalize( vec3( local, 0.7 ) ), normalize( vec3( L, 0.6 ) ) );
      float lit = dot( n, L ) * ( 1.0 - inside * 0.6 ) * 0.55 + dome * 0.4 - inside * 0.15 - smoothstep( 0.78, 0.5, q.y ) * 0.35 + 0.08;
      lit += ( fbm( q * 6.0 ) - 0.5 ) * 0.2 - smoothstep( 0.35, 0.6, v.x ) * 0.12;
      vec3 mid = mix( uLeafD, uLeafL, 0.5 );
      vec3 col = mix( uLeafD * 0.85, mid, smoothstep( -0.12, 0.02, lit ) );
      col = mix( col, uLeafL, smoothstep( 0.22, 0.34, lit ) );
      col = mix( col, mix( uLeafL, uRim, 0.55 ), smoothstep( 0.5, 0.62, lit ) * 0.7 );
      res = vec4( mix( res.rgb, col, a ), max( res.a, a ) );
    }
    return res;
  }

  // a row of grass blades rooted on a curve: density, height and width in screen units, tinted dark to light
  vec4 blades( vec2 p, float rootY, float dens, float hgt, float wid, float seed, bool onHill ) {
    vec4 res = vec4( 0.0 );
    float cell = floor( p.x * dens );
    for ( int k = -2; k <= 2; k ++ ) {
      float c = cell + float( k );
      float hh = hash1( c * 1.37 + seed );
      float bx = ( c + 0.5 + ( hh - 0.5 ) * 0.9 ) / dens;
      float by = onHill ? hill( bx ) - 0.004 : rootY;
      float bh = hgt * ( 0.45 + 0.9 * hash1( c * 2.11 + seed ) );
      float t = ( p.y - by ) / bh;
      if ( t < 0.0 || t > 1.0 ) continue;
      float lean = ( ( wind( bx, by ) - 0.4 ) * 0.5 + push( vec2( bx, by + bh * 0.5 ) ) * 1.6 + ( hh - 0.5 ) * 0.6 ) * t * t * bh * 0.7;
      float w = wid * ( 1.0 - t ) * ( 0.7 + 0.6 * hash1( c * 5.3 + seed ) );
      if ( abs( p.x - ( bx + lean ) ) < w ) {
        vec3 col = mix( uGrassD, uGrassL, t * 0.9 + 0.1 * hh );
        col = mix( col, uRim, smoothstep( 0.7, 1.0, t ) * 0.35 );
        res = vec4( col, 1.0 );
      }
    }
    return res;
  }

  void main() {
    vec2 p = ( gl_FragCoord.xy / uDpr ) / uRes.y;
    float aspect = uRes.x / uRes.y;
    // sky: painted gradient, the sun's glow, the moon and stars at night
    vec3 col = mix( uHor, uTop, pow( clamp( p.y + uScroll * 0.2, 0.0, 1.0 ), 0.75 ) );
    col *= 0.985 + 0.03 * vnoise( p * vec2( 3.0, 14.0 ) );
    float sd = length( p - uSun );
    col += uSunCol * exp( - sd * 5.0 ) * 0.45 * uSunVis;
    col = mix( col, uSunCol * 1.1, smoothstep( 0.05, 0.043, sd ) * uSunVis );
    if ( uNight > 0.05 ) {
      vec2 g = p * 140.0, id = floor( g );
      float h = hash2( id );
      if ( h > 0.965 ) col += vec3( 0.9, 0.92, 1.0 ) * smoothstep( 0.18, 0.0, length( fract( g ) - 0.5 ) ) * ( 0.6 + 0.4 * sin( uTime * ( 1.0 + h * 3.0 ) + h * 40.0 ) ) * uNight;
      vec2 mc = vec2( aspect * 0.64, 0.8 - uScroll * 0.15 );
      float md = length( p - mc );
      col += vec3( 0.75, 0.8, 1.0 ) * exp( - md * 9.0 ) * 0.25 * uNight;
      float moon = smoothstep( 0.036, 0.032, md ) * ( 1.0 - smoothstep( 0.03, 0.026, length( p - mc - vec2( 0.014, 0.008 ) ) ) );
      col = mix( col, vec3( 1.0, 0.97, 0.88 ), moon * uNight );
    }
    // clouds, drifting slowly, a little slower than the hill when the page scrolls
    float drift = uTime * 0.004;
    vec4 c1 = cloud( p, vec2( mod( 0.12 * aspect + drift, aspect + 1.0 ) - 0.4, 0.3 + uHill.x - uScroll * 0.3 ), 0.95, 0.24, 1.0 );
    vec4 c2 = cloud( p, vec2( mod( 0.86 * aspect + drift * 0.8, aspect + 1.0 ) - 0.2, 0.52 - uScroll * 0.3 ), 0.7, 0.2, 9.0 );
    vec4 c3 = cloud( p, vec2( mod( 0.46 * aspect + drift * 1.2, aspect + 1.0 ) - 0.2, 0.84 - uScroll * 0.3 ), 0.36, 0.09, 17.0 );
    col = mix( col, c3.rgb, c3.a );
    col = mix( col, c2.rgb, c2.a );
    col = mix( col, c1.rgb, c1.a );
    // far hills in the haze
    if ( p.y < farHill( p.x ) ) col = mix( uFar, uHor, 0.35 + 0.25 * ( farHill( p.x ) - p.y ) * 4.0 );
    // the hill
    float hy = hill( p.x );
    if ( p.y < hy ) {
      float depth = hy - p.y;
      vec3 g = mix( uGrassL, uGrassD, smoothstep( 0.0, 0.45, depth ) );
      g *= 0.93 + 0.14 * vnoise( vec2( p.x * 70.0 + p.y * 30.0, p.y * 260.0 ) );
      float wave = wind( p.x, p.y );
      g = mix( g, uGrassL * 1.12 + uRim * 0.05, smoothstep( 1.05, 1.35, wave ) * 0.4 * smoothstep( 0.015, 0.12, depth ) );
      g = mix( g, uRim, smoothstep( 0.014, 0.0, depth ) * 0.55 );
      // the path from the foot of the hill up to the tree
      float ty = hill( uTree.x );
      float pk = clamp( ( p.y + uScroll + 0.05 ) / ( ty + uScroll + 0.05 ), 0.0, 1.0 );
      float px = mix( 0.3 * aspect, uTree.x - 0.04 * uTreeS / 0.4, smoothstep( 0.0, 1.0, pk ) ) + 0.04 * sin( pk * 6.0 ) * ( 1.0 - pk );
      float pw = mix( 0.06, 0.006, pk );
      float onPath = smoothstep( pw, pw * 0.6, abs( p.x - px ) ) * step( p.y, ty - 0.004 );
      g = mix( g, mix( vec3( 0.86, 0.76, 0.52 ), vec3( 0.7, 0.58, 0.38 ), smoothstep( 0.0, pw, abs( p.x - px ) ) ) * mix( 1.0, 0.35, uNight ), onPath );
      // the tree's shadow, cast away from the sun
      vec2 sc = vec2( uTree.x + ( uTree.x - uSun.x ) * 0.06, hill( uTree.x ) - 0.025 );
      float sh = smoothstep( 1.0, 0.7, length( ( p - sc ) / vec2( 0.3 * uTreeS / 0.4, 0.03 ) ) );
      g = mix( g, uGrassD * 0.8, sh * 0.55 );
      // wildflowers in drifts, scattered at random, larger nearer the viewer, swaying
      vec2 fg = vec2( p.x * 60.0, p.y * 80.0 ), fid = floor( fg );
      float fh = hash2( fid );
      float drift = smoothstep( 0.42, 0.62, fbm( p * 4.5 + 3.0 ) );
      if ( fh < drift * 0.8 && depth < 0.34 ) {
        vec2 off = vec2( hash2( fid + 3.1 ), hash2( fid + 7.7 ) ) * 0.6 + 0.2;
        vec2 fp = fract( fg ) - off + vec2( sin( uTime * 1.4 + fh * 30.0 ) * 0.06, 0.0 );
        float size = mix( 0.1, 0.22, smoothstep( 0.0, 0.3, depth ) ) * ( 0.7 + 0.6 * hash2( fid + 1.3 ) );
        float petal = smoothstep( size, size * 0.55, length( fp * vec2( 1.0, 1.35 ) ) );
        float kind = hash2( fid + 9.9 );
        vec3 fc = kind > 0.72 ? vec3( 0.98, 0.7, 0.78 ) : kind > 0.5 ? vec3( 1.0, 0.9, 0.48 ) : vec3( 0.99, 0.98, 0.94 );
        g = mix( g, fc * mix( 1.0, 0.4, uNight ), petal * ( 1.0 - onPath ) );
      }
      col = g;
    }
    // tufts silhouetted along the crest, then the tree
    vec4 tufts = blades( p, 0.0, 260.0, 0.02, 0.0016, 3.0, true );
    col = mix( col, tufts.rgb, tufts.a );
    vec4 tr = tree( p );
    col = mix( col, tr.rgb, tr.a );
    // fireflies over the grass at night
    if ( uNight > 0.05 && p.y < hy + 0.12 ) {
      vec2 fg = p * vec2( 22.0, 26.0 ) + vec2( uTime * 0.05, sin( uTime * 0.3 ) * 0.2 ), id = floor( fg );
      float h = hash2( id );
      if ( h > 0.82 ) {
        vec2 fp = fract( fg ) - 0.5 + 0.3 * vec2( sin( uTime * ( 0.6 + h ) + h * 10.0 ), cos( uTime * ( 0.8 + h ) ) );
        col += vec3( 0.85, 1.0, 0.45 ) * smoothstep( 0.09, 0.0, length( fp ) ) * ( 0.5 + 0.5 * sin( uTime * 2.5 + h * 30.0 ) ) * uNight * 1.4;
      }
    }
    // blades in front
    vec4 f1 = blades( p, -0.02, 90.0, 0.08, 0.004, 11.0, false );
    col = mix( col, f1.rgb * 0.85, f1.a );
    vec4 f2 = blades( p, -0.04, 60.0, 0.12, 0.006, 23.0, false );
    col = mix( col, f2.rgb * 0.7, f2.a );
    // a soft vignette and paper grain, as on a painted cel
    vec2 v = gl_FragCoord.xy / ( uRes * uDpr ) - 0.5;
    col *= 1.0 - dot( v, v ) * 0.22;
    col += ( hash2( gl_FragCoord.xy + fract( uTime ) ) - 0.5 ) * 0.012;
    gl_FragColor = vec4( col, 1.0 );
    #include <colorspace_fragment>
  }
`;

export function createHillWorld(canvas: HTMLCanvasElement): SkyWorld {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const colour = (hex: string) => new THREE.Color(hex);
  const U = {
    uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 }, uTime: { value: 0 }, uScroll: { value: 0 }, uGust: { value: 0 },
    uTop: { value: colour(DAY.top) }, uHor: { value: colour(DAY.hor) }, uGrassL: { value: colour(DAY.grassL) }, uGrassD: { value: colour(DAY.grassD) },
    uRim: { value: colour(DAY.rim) }, uCloudL: { value: colour(DAY.cloudL) }, uCloudS: { value: colour(DAY.cloudS) }, uFar: { value: colour(DAY.far) },
    uLeafL: { value: colour(DAY.leafL) }, uLeafD: { value: colour(DAY.leafD) }, uSunCol: { value: new THREE.Color(1, 0.96, 0.85) },
    uSun: { value: new THREE.Vector2() }, uSunVis: { value: 1 }, uNight: { value: 0 },
    uHill: { value: new THREE.Vector4() }, uTree: { value: new THREE.Vector2() }, uTreeS: { value: 0.4 },
    uWake: { value: Array.from({ length: WAKE }, () => new THREE.Vector4(0, -9, 0, 0)) },
  };
  const material = new THREE.ShaderMaterial({ uniforms: U, vertexShader: "void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }", fragmentShader: SHADER, depthTest: false, depthWrite: false });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  const host = canvas.parentElement;

  let width = 1, height = 1, ratio = 0, lastTime = -1, wakeHead = 0;
  const last = new THREE.Vector2(-9, -9), tmp = new THREE.Color();
  const pal = Object.fromEntries(KEYS.map((k) => [k, new THREE.Color()])) as Record<keyof Palette, THREE.Color>;

  const resize = (w: number, h: number) => {
    width = w; height = h;
    renderer.setSize(w, h, false);
    U.uRes.value.set(w, h);
    const aspect = w / h, phone = w <= PHONE;
    // left height, crest height, crest x (in screen heights); the tree near the crest
    // on a phone the copy fills the lower half, so the crest, the tree and the learner sit above it
    if (phone) U.uHill.value.set(0.4, 0.75, aspect * 1.05, 1);
    else U.uHill.value.set(0.06, 0.42, aspect * 0.84, 0);
    U.uTree.value.set(aspect * (phone ? 0.68 : 0.76), 0);
    U.uTreeS.value = phone ? 0.21 : 0.4;
    ratio = 0;
  };

  const frame = ({ time, sky: s, scrollY, pointer, covered }: FrameInput) => {
    const dt = lastTime < 0 ? 0 : time - lastTime;
    lastTime = time;
    U.uTime.value = time;
    const aspect = width / height;
    // the hill sinks as the page scrolls, the sky and clouds less: the chapters float over the sky
    U.uScroll.value = Math.min(1.1, scrollY / height) * 0.45;

    // colours for the hour: day, then the low sun, the twilight (dawn or dusk) and the night over it
    const twilight = s.hour < 12 ? DAWN : DUSK;
    const lowSun = s.low * s.day, tw = s.twilight * (1 - s.night);
    for (const k of KEYS) {
      pal[k].set(DAY[k]).lerp(tmp.set(GOLD[k]), lowSun).lerp(tmp.set(twilight[k]), tw).lerp(tmp.set(NIGHT[k]), s.night);
      (U[`u${k[0].toUpperCase()}${k.slice(1)}` as keyof typeof U].value as THREE.Color).copy(pal[k]);
    }
    U.uNight.value = s.night;
    // the sun crosses from right to left through the day; it hides when it is down
    const day = Math.min(1, Math.max(0, (s.hour - 6) / 12.5));
    U.uSun.value.set(aspect * (0.92 - 0.84 * day), 0.3 + 0.62 * Math.sin(Math.PI * day) - U.uScroll.value * 0.2);
    U.uSunVis.value = Math.min(1, Math.max(0, (s.sun.el + 2) / 6)) * (1 - s.night);
    U.uSunCol.value.setHSL(0.11, 0.6 + s.low * 0.3, 0.9 - s.low * 0.2);

    // the pointer's wake through the blades in front and on the hill
    const px = (pointer.x + 0.5) * aspect, py = 0.5 - pointer.y;
    if (Math.hypot(px - last.x, py - last.y) > 0.012) {
      U.uWake.value[wakeHead].set(px, py, 1, 0);
      wakeHead = (wakeHead + 1) % WAKE;
      last.set(px, py);
    }
    for (const w of U.uWake.value) w.z *= Math.exp(-dt / WAKE_LIFE);
    U.uGust.value *= Math.exp(-dt / 1.4);

    // where the tree stands on screen, for the figure under it
    if (host) {
      const h = U.uHill.value, tx = U.uTree.value.x;
      const t = Math.min(1.5, Math.max(0, tx / h.z));
      const sm = t > 1 ? 1 : t * t * (3 - 2 * t);
      const ty = h.x + (h.y - h.x) * sm + 0.012 * Math.sin(tx * 5 + 1) + 0.006 * Math.sin(tx * 13 + 2) - Math.max(tx - h.z, 0) * 0.1 - U.uScroll.value;
      host.style.setProperty("--tree-x", `${(tx * height).toFixed(1)}px`);
      host.style.setProperty("--tree-y", `${((1 - ty) * height).toFixed(1)}px`);
      host.style.setProperty("--tree-s", `${(U.uTreeS.value * height).toFixed(1)}px`);
    }

    const want = Math.min(window.devicePixelRatio, width <= PHONE ? 1 : 1.25);
    if (want !== ratio) { ratio = want; renderer.setPixelRatio(want); renderer.setSize(width, height, false); U.uDpr.value = want; }
    if (covered) return;
    renderer.render(scene, camera);
  };

  return {
    resize,
    frame,
    // a press sends a gust across the hill
    press() { U.uGust.value = 1; },
    dispose() {
      material.dispose();
      renderer.dispose();
    },
  };
}
