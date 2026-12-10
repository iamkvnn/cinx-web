import * as THREE from "three";

/**
 * The painterly filter over the 3D hill (flow 2026-10-28-ui-v2-landing): an anisotropic Kuwahara filter (Kyprianidis
 * et al., polynomial weights) that turns the render into brush strokes running along the picture's own edges, run at
 * half resolution, then brought up along the scene's own edges and laid over the screen with a soft glow from the bright
 * parts. Pixels a material writes with
 * alpha 0 (the learner, the owl) skip the coarse brush: they get a fine one at full resolution, or stay sharp.
 */
export interface PaintPass {
  /** the scene's size in device pixels, and the painting's size as a share of it */
  setSize(width: number, height: number, paintScale?: number): void;
  /** the fine brush's radius in device pixels for the alpha-0 figures; 0 leaves them sharp */
  setFine(radius: number): void;
  render(scene: THREE.Scene, camera: THREE.Camera): void;
  dispose(): void;
}

const FULL = /* glsl */ `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;
const SRGB = /* glsl */ `vec3 toSrgb( vec3 c ) { c = max( c, 0.0 ); return mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) ); }`;

// the brush: eight sectors of an ellipse stretched along the local edge; the calmest sectors win. The shader that
// includes it defines fetchAt(uv): the picture in sRGB, and how much each pixel counts.
const BRUSH = /* glsl */ `
  vec3 brush( vec2 uv, vec2 texel, float radius, vec3 g ) {
    float root = sqrt( max( g.y * g.y - 2.0 * g.x * g.y + g.x * g.x + 4.0 * g.z * g.z, 0.0 ) );
    float l1 = 0.5 * ( g.y + g.x + root ), l2 = 0.5 * ( g.y + g.x - root );
    vec2 v0 = vec2( l1 - g.x, - g.z );
    vec2 t = length( v0 ) > 0.0 ? normalize( v0 ) : vec2( 0.0, 1.0 );
    float phi = - atan( t.y, t.x );
    float A = l1 + l2 > 0.0 ? ( l1 - l2 ) / ( l1 + l2 ) : 0.0;
    float a = radius * clamp( ( 1.0 + A ), 0.1, 2.0 ), b = radius * clamp( 1.0 / ( 1.0 + A ), 0.1, 2.0 );
    float cp = cos( phi ), sp = sin( phi );
    mat2 SR = mat2( 0.5 / a, 0.0, 0.0, 0.5 / b ) * mat2( cp, sp, - sp, cp );
    int mx = int( sqrt( a * a * cp * cp + b * b * sp * sp ) ), my = int( sqrt( a * a * sp * sp + b * b * cp * cp ) );
    float zeta = 1.0 / radius, zc = 0.58, eta = ( zeta + cos( zc ) ) / ( sin( zc ) * sin( zc ) );
    vec4 m[ 8 ]; vec3 s[ 8 ];
    for ( int k = 0; k < 8; k ++ ) { m[ k ] = vec4( 0.0 ); s[ k ] = vec3( 0.0 ); }
    for ( int y = - my; y <= my; y ++ ) for ( int x = - mx; x <= mx; x ++ ) {
      vec2 v = SR * vec2( x, y );
      if ( dot( v, v ) > 0.25 ) continue;
      vec4 f = fetchAt( uv + vec2( x, y ) * texel );
      vec3 c = clamp( f.rgb, 0.0, 1.0 );
      float w[ 8 ], sum = 0.0, z, vxx, vyy;
      vxx = zeta - eta * v.x * v.x; vyy = zeta - eta * v.y * v.y;
      z = max( 0.0, v.y + vxx ); w[ 0 ] = z * z;
      z = max( 0.0, - v.x + vyy ); w[ 2 ] = z * z;
      z = max( 0.0, - v.y + vxx ); w[ 4 ] = z * z;
      z = max( 0.0, v.x + vyy ); w[ 6 ] = z * z;
      v = 0.70710678 * vec2( v.x - v.y, v.x + v.y );
      vxx = zeta - eta * v.x * v.x; vyy = zeta - eta * v.y * v.y;
      z = max( 0.0, v.y + vxx ); w[ 1 ] = z * z;
      z = max( 0.0, - v.x + vyy ); w[ 3 ] = z * z;
      z = max( 0.0, - v.y + vxx ); w[ 5 ] = z * z;
      z = max( 0.0, v.x + vyy ); w[ 7 ] = z * z;
      for ( int k = 0; k < 8; k ++ ) sum += w[ k ];
      float gw = exp( - 3.125 * dot( v, v ) ) / max( sum, 1e-6 ) * f.a;
      for ( int k = 0; k < 8; k ++ ) { float wk = w[ k ] * gw; m[ k ] += vec4( c * wk, wk ); s[ k ] += c * c * wk; }
    }
    vec4 o = vec4( 0.0 );
    for ( int k = 0; k < 8; k ++ ) {
      if ( m[ k ].w <= 0.0 ) continue;
      vec3 mean = m[ k ].rgb / m[ k ].w;
      vec3 sd = abs( s[ k ] / m[ k ].w - mean * mean );
      float wk = 1.0 / ( 1.0 + pow( 8000.0 * ( sd.r + sd.g + sd.b ), 4.0 ) );
      o += vec4( mean * wk, wk );
    }
    return o.w > 0.0 ? o.rgb / o.w : fetchAt( uv ).rgb;
  }
`;

export function createPaintPass(renderer: THREE.WebGLRenderer, radius = 5): PaintPass {
  const post = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  post.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // the scene, multisampled and stored as sRGB so the darks keep their steps; the half-size working images
  const shot = new THREE.WebGLRenderTarget(1, 1, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const half = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const tfm = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const tfmBlur = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const paint = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const targets = [shot, half, tfm, tfmBlur, paint];
  const halfTexel = new THREE.Vector2(), fullTexel = new THREE.Vector2();
  const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
    new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms: { ...uniforms, uTexel: { value: halfTexel } }, depthTest: false, depthWrite: false });

  const down = pass(/* glsl */ `
    ${SRGB}
    uniform sampler2D tSrc; varying vec2 vUv;
    void main() { vec4 c = texture2D( tSrc, vUv ); gl_FragColor = vec4( toSrgb( c.rgb ), c.a ); }`, { tSrc: { value: shot.texture } });

  // how the colour changes round each pixel (Sobel), as a structure tensor
  const tensor = pass(/* glsl */ `
    uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
    vec3 at( float x, float y ) { return texture2D( tSrc, vUv + vec2( x, y ) * uTexel ).rgb; }
    void main() {
      vec3 gx = ( at( 1.0, -1.0 ) + 2.0 * at( 1.0, 0.0 ) + at( 1.0, 1.0 ) - at( -1.0, -1.0 ) - 2.0 * at( -1.0, 0.0 ) - at( -1.0, 1.0 ) ) / 4.0;
      vec3 gy = ( at( -1.0, 1.0 ) + 2.0 * at( 0.0, 1.0 ) + at( 1.0, 1.0 ) - at( -1.0, -1.0 ) - 2.0 * at( 0.0, -1.0 ) - at( 1.0, -1.0 ) ) / 4.0;
      gl_FragColor = vec4( dot( gx, gx ), dot( gy, gy ), dot( gx, gy ), 1.0 );
    }`, { tSrc: { value: half.texture } });

  const blur = pass(/* glsl */ `
    uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
    void main() {
      vec4 s = vec4( 0.0 ); float w = 0.0;
      for ( int y = -3; y <= 3; y ++ ) for ( int x = -3; x <= 3; x ++ ) {
        float k = exp( - float( x * x + y * y ) / 8.0 );
        s += texture2D( tSrc, vUv + vec2( x, y ) * uTexel ) * k; w += k;
      }
      gl_FragColor = s / w;
    }`, { tSrc: { value: tfm.texture } });

  const kuwahara = pass(/* glsl */ `
    uniform sampler2D tSrc, tTfm; uniform vec2 uTexel; uniform float uRadius; varying vec2 vUv;
    // the figures left out, so their colours do not smear into a halo round them
    vec4 fetchAt( vec2 uv ) { vec4 c = texture2D( tSrc, uv ); return vec4( c.rgb, smoothstep( 0.75, 1.0, c.a ) ); }
    ${BRUSH}
    void main() { gl_FragColor = vec4( brush( vUv, uTexel, uRadius, texture2D( tTfm, vUv ).xyz ), 1.0 ); }`, { tSrc: { value: half.texture }, tTfm: { value: tfmBlur.texture }, uRadius: { value: radius } });

  // the painting on screen, a soft glow off its bright parts, and the learner where the scene asked for it: finely
  // brushed, or sharp
  const fine = { value: 0 };
  const show = pass(/* glsl */ `
    ${SRGB}
    uniform sampler2D tPaint, tShot, tTfm; uniform vec2 uTexel, uFull; uniform float uFine; varying vec2 vUv;
    vec4 fetchAt( vec2 uv ) { return vec4( toSrgb( texture2D( tShot, uv ).rgb ), 1.0 ); }
    ${BRUSH}
    // the painting brought up to full size along the scene's own edges, so outlines stay clean instead of stepping
    vec3 upsample( vec2 uv ) {
      vec2 pos = uv / uTexel - 0.5, f = fract( pos ), base = ( floor( pos ) + 0.5 ) * uTexel;
      vec3 ref = texture2D( tShot, uv ).rgb;
      vec4 acc = vec4( 0.0 );
      for ( int i = 0; i < 4; i ++ ) {
        vec2 o = vec2( mod( float( i ), 2.0 ), floor( float( i ) / 2.0 ) ), t = base + o * uTexel;
        vec3 d = toSrgb( texture2D( tShot, t ).rgb ) - toSrgb( ref );
        float w = mix( 1.0 - f.x, f.x, o.x ) * mix( 1.0 - f.y, f.y, o.y ) * ( exp( - dot( d, d ) * 60.0 ) + 1e-3 );
        acc += vec4( texture2D( tPaint, t ).rgb * w, w );
      }
      return acc.rgb / acc.w;
    }
    void main() {
      vec3 col = upsample( vUv );
      vec3 glow = vec3( 0.0 );
      for ( int i = 0; i < 12; i ++ ) {
        float a = float( i ) * 0.5236, r = mod( float( i ), 2.0 ) > 0.5 ? 9.0 : 5.0;
        glow += texture2D( tPaint, vUv + vec2( cos( a ), sin( a ) ) * r * uTexel ).rgb;
      }
      glow /= 12.0;
      // the learner, and a few pixels round them, so grass blades in front stay whole instead of striping them
      vec4 raw = texture2D( tShot, vUv );
      float a = raw.a;
      for ( int i = 0; i < 8; i ++ ) {
        float ang = float( i ) * 0.7854;
        a = min( a, texture2D( tShot, vUv + vec2( cos( ang ), sin( ang ) ) * 4.0 * uFull ).a );
      }
      float k = 1.0 - smoothstep( 0.02, 0.6, a );
      // the figures' brush takes at most two steps each way, spaced to its width, so a large figure stays cheap
      float steps = min( uFine, 2.0 );
      if ( k > 0.0 ) col = mix( col, uFine > 0.0 ? brush( vUv, uFull * uFine / max( steps, 1e-3 ), steps, texture2D( tTfm, vUv ).xyz ) : toSrgb( raw.rgb ), k );
      // the glow on everything but the figures themselves, so the ground round them matches the rest
      col += max( glow - 0.62, 0.0 ) * 0.55 * smoothstep( 0.02, 0.6, raw.a );
      gl_FragColor = vec4( col, 1.0 );
    }`, { tPaint: { value: paint.texture }, tShot: { value: shot.texture }, tTfm: { value: tfmBlur.texture }, uFull: { value: fullTexel }, uFine: fine });
  const passes = [down, tensor, blur, kuwahara, show];

  const run = (material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) => {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(post, cam);
  };

  return {
    setSize(width, height, paintScale = 0.5) {
      const w = Math.max(1, Math.round(width)), h = Math.max(1, Math.round(height));
      shot.setSize(w, h);
      fullTexel.set(1 / w, 1 / h);
      const hw = Math.max(1, Math.round(w * paintScale)), hh = Math.max(1, Math.round(h * paintScale));
      for (const t of [half, tfm, tfmBlur, paint]) t.setSize(hw, hh);
      halfTexel.set(1 / hw, 1 / hh);
    },
    setFine(r) {
      fine.value = r;
    },
    render(scene, camera) {
      renderer.setRenderTarget(shot);
      renderer.render(scene, camera);
      run(down, half);
      run(tensor, tfm);
      run(blur, tfmBlur);
      run(kuwahara, paint);
      run(show, null);
    },
    dispose() {
      targets.forEach((t) => t.dispose());
      passes.forEach((p) => p.dispose());
      quad.geometry.dispose();
    },
  };
}
