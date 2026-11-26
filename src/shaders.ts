export const NOISE_GLSL = `
// Simplex noise and 3D Perlin noise utilities
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);

  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);

  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;

  i = mod289(i);
  vec4 p = permute(permute(permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0));

  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z);

  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);

  vec4 x = x_ *ns.x + ns.yyyy;
  vec4 y = y_ *ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);

  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;

  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);

  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;

  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}

// Fractal Brownian Motion (FBM)
float fbm(vec3 p) {
  float f = 0.0;
  f += 0.5000 * snoise(p); p = p * 2.02;
  f += 0.2500 * snoise(p); p = p * 2.03;
  f += 0.1250 * snoise(p); p = p * 2.01;
  f += 0.0625 * snoise(p);
  return f;
}
`;

/**
 * MODE 1: NEBULA CORE SHADERS
 * Deformed morphing energy sphere with concentric acoustic shockwaves and cosmic corona
 */
export const NebulaCoreShaders = {
  vertex: `
    uniform float uTime;
    uniform float uBass;
    uniform float uMid;
    uniform float uTreble;
    uniform float uDeform;
    uniform float uBeat;

    varying vec3 vNormal;
    varying vec3 vPosition;
    varying float vDisplacement;
    varying vec2 vUv;

    ${NOISE_GLSL}

    void main() {
      vUv = uv;
      vNormal = normalize(normalMatrix * normal);

      // Multi-frequency harmonic vertex displacement
      vec3 p = position;
      float noiseFreq = 1.4;
      float noiseSpeed = uTime * 0.8;
      
      float n1 = snoise(p * noiseFreq + vec3(noiseSpeed, 0.0, noiseSpeed * 0.5));
      float n2 = snoise(p * (noiseFreq * 2.8) - vec3(0.0, noiseSpeed * 1.2, 0.0));
      
      // Audio reaction mapping
      float displacement = (n1 * uBass * 1.2 + n2 * uTreble * 0.6) * uDeform;
      displacement += sin(p.y * 6.0 + uTime * 3.0) * (uMid * 0.35);
      displacement += (uBeat * 0.5) * sin(length(p) * 4.0 - uTime * 5.0);

      vDisplacement = displacement;
      vec3 newPosition = position + normal * displacement;
      vPosition = newPosition;

      gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
    }
  `,
  fragment: `
    uniform vec3 uColorPrimary;
    uniform vec3 uColorSecondary;
    uniform vec3 uColorAccent;
    uniform float uTime;
    uniform float uBloom;
    uniform float uBass;
    uniform float uMid;
    uniform float uTreble;

    varying vec3 vNormal;
    varying vec3 vPosition;
    varying float vDisplacement;
    varying vec2 vUv;

    void main() {
      vec3 viewDir = normalize(-vPosition);
      // Fresnel edge glow for ethereal plasma rim
      float fresnel = pow(1.0 - abs(dot(viewDir, vNormal)), 2.8);

      // Color gradation mapped to displacement amplitude and audio frequencies
      float t = clamp(vDisplacement * 0.7 + 0.4, 0.0, 1.0);
      vec3 baseColor = mix(uColorPrimary, uColorSecondary, t);
      baseColor = mix(baseColor, uColorAccent, pow(fresnel, 1.5) * (0.8 + uTreble));

      // Internal chromatic pulse rings
      float rings = sin(length(vPosition) * 12.0 - uTime * 4.0) * 0.5 + 0.5;
      baseColor += uColorAccent * rings * (uMid * 0.6);

      // Specular energy glints
      vec3 lightDir = normalize(vec3(1.0, 2.0, 1.5));
      float spec = pow(max(dot(reflect(-lightDir, vNormal), viewDir), 0.0), 32.0);
      baseColor += vec3(1.0) * spec * (0.4 + uBass * 0.8);

      // Glow amplification
      vec3 finalColor = baseColor * (1.0 + fresnel * 2.0 * uBloom);
      gl_FragColor = vec4(finalColor, 0.95);
    }
  `
};

/**
 * MODE 2: PLASMA TUNNEL SHADERS
 * High-velocity infinite warp tunnel with twisting soundwaves and audio-reactive ribs
 */
export const PlasmaTunnelShaders = {
  vertex: `
    uniform float uTime;
    uniform float uBass;
    uniform float uMid;
    uniform float uTreble;
    uniform float uSpeed;

    varying vec2 vUv;
    varying vec3 vPosition;
    varying float vAudioImpulse;

    ${NOISE_GLSL}

    void main() {
      vUv = uv;
      vec3 pos = position;

      // Twist the tunnel along Z axis based on time & mid-frequency
      float twist = pos.z * 0.05 + uTime * (0.6 * uSpeed);
      float c = cos(twist);
      float s = sin(twist);
      mat2 rot = mat2(c, -s, s, c);
      pos.xy = rot * pos.xy;

      // Radial acoustic ribs pulsation
      float angle = atan(pos.y, pos.x);
      float ribCount = 12.0;
      float wave = sin(angle * ribCount + pos.z * 0.4 - uTime * 4.0 * uSpeed);
      
      float audioImpulse = (wave * 0.5 + 0.5) * (uBass * 1.8 + uMid * 0.8);
      pos.xy += normalize(pos.xy) * (audioImpulse * 2.5);

      vAudioImpulse = audioImpulse;
      vPosition = pos;

      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  fragment: `
    uniform vec3 uColorPrimary;
    uniform vec3 uColorSecondary;
    uniform vec3 uColorAccent;
    uniform float uTime;
    uniform float uBloom;
    uniform float uSpeed;

    varying vec2 vUv;
    varying vec3 vPosition;
    varying float vAudioImpulse;

    void main() {
      // Tunnel depth attenuation & fog
      float depth = clamp(1.0 - (-vPosition.z / 90.0), 0.0, 1.0);

      // Electric grid & plasma stream lines
      float gridV = sin(vUv.y * 180.0 - uTime * 6.0 * uSpeed) * 0.5 + 0.5;
      float gridU = sin(vUv.x * 24.0 * 3.14159) * 0.5 + 0.5;
      float energyGrid = pow(gridV * gridU, 4.0);

      vec3 col = mix(uColorPrimary, uColorSecondary, sin(vPosition.z * 0.08 + uTime) * 0.5 + 0.5);
      col = mix(col, uColorAccent, vAudioImpulse * 0.8);
      col += uColorAccent * energyGrid * 3.0;

      // Front aperture glow
      col *= pow(depth, 1.4);
      col *= (1.0 + uBloom * 0.7);

      gl_FragColor = vec4(col, depth);
    }
  `
};

/**
 * MODE 3: FRACTAL DREAM SHADERS
 * Raymarched infinite fractal / kaleidoscopic geometry with audio-modulated iteration folding
 */
export const FractalDreamShaders = {
  vertex: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragment: `
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uBass;
    uniform float uMid;
    uniform float uTreble;
    uniform float uSpeed;
    uniform float uBloom;
    uniform vec3 uColorPrimary;
    uniform vec3 uColorSecondary;
    uniform vec3 uColorAccent;

    varying vec2 vUv;

    // 2D Rotation matrix
    mat2 rot(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    // Distance estimator for audio-reactive folded fractal (Mandelbox-style folding)
    float map(vec3 p) {
      vec3 q = p;
      q.xy *= rot(uTime * 0.2 * uSpeed + uBass * 0.4);
      q.yz *= rot(uTime * 0.15 * uSpeed);

      float scale = 1.0;
      float foldingFactor = 1.2 + uMid * 0.6;

      for (int i = 0; i < 4; i++) {
        q = abs(q) - vec3(foldingFactor, foldingFactor * 0.8, foldingFactor * 1.1);
        q.xy *= rot(0.52 + uTreble * 0.2);
        q.xz *= rot(0.35);

        float r2 = dot(q, q);
        float k = max(0.5 / r2, 1.0);
        q *= k;
        scale *= k;
      }

      // Base geometric primitive: torus / cross fusion
      float d = length(vec2(length(q.xy) - 1.2, q.z)) - (0.35 + uBass * 0.3);
      return (d / scale) * 0.85;
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution.xy) / min(uResolution.x, uResolution.y);
      
      // Ray setup
      vec3 ro = vec3(0.0, 0.0, -3.2 - uBass * 0.8);
      vec3 rd = normalize(vec3(uv, 1.2));

      // Raymarching loop
      float t = 0.0;
      float d = 0.0;
      float glow = 0.0;
      int steps = 0;

      for (int i = 0; i < 64; i++) {
        vec3 p = ro + rd * t;
        d = map(p);
        glow += 0.015 / (0.05 + abs(d)); // Volumetric neon glow accumulator
        if (d < 0.002 || t > 18.0) break;
        t += d * 0.65;
        steps = i;
      }

      vec3 col = vec3(0.0);
      if (t < 18.0) {
        vec3 p = ro + rd * t;
        // Surface normal approximation
        vec2 e = vec2(0.005, 0.0);
        vec3 n = normalize(vec3(
          map(p + e.xyy) - map(p - e.xyy),
          map(p + e.yxy) - map(p - e.yxy),
          map(p + e.yyx) - map(p - e.yyx)
        ));

        float diff = max(dot(n, normalize(vec3(1.0, 2.0, -1.0))), 0.0);
        float fres = pow(1.0 - abs(dot(n, -rd)), 3.0);

        vec3 surfCol = mix(uColorPrimary, uColorSecondary, sin(p.z * 2.0 + uTime) * 0.5 + 0.5);
        surfCol = mix(surfCol, uColorAccent, fres);
        col = surfCol * (diff + 0.25) + uColorAccent * fres * 1.5;
      }

      // Add volumetric glow
      col += mix(uColorPrimary, uColorAccent, sin(uTime + t * 0.5) * 0.5 + 0.5) * (glow * 0.28 * uBloom);
      // Vignette
      col *= 1.0 - 0.35 * length(uv);

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

/**
 * MODE 4: FREQUENCY LANDSCAPE SHADERS
 * Cyberpunk neon terrain grid with rolling bass mountains, traveling waveform ripples and neon wireframe horizon
 */
export const FrequencyLandscapeShaders = {
  vertex: `
    uniform float uTime;
    uniform float uBass;
    uniform float uMid;
    uniform float uTreble;
    uniform float uSpeed;
    uniform float uDeform;
    uniform sampler2D uSpectrumTexture;

    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying float vElevation;

    ${NOISE_GLSL}

    void main() {
      vUv = uv;
      vec3 pos = position;

      // Dynamic forward rolling terrain
      float scrollSpeed = uTime * 0.8 * uSpeed;
      vec3 samplePos = vec3(pos.x * 0.08, (pos.y + scrollSpeed * 20.0) * 0.08, 0.0);

      // Low frequency terrain rolling hills + audio amplification
      float hills = fbm(samplePos) * 12.0 * uDeform;
      
      // Central valley sound canyon: edges rise higher
      float canyonFactor = pow(abs(pos.x / 45.0), 1.8) * 15.0;

      // Audio waveform modulation
      float distFromCenter = abs(pos.x);
      float specCoord = clamp(distFromCenter / 40.0, 0.0, 1.0);
      float audioHeight = (uBass * 16.0 * exp(-distFromCenter * 0.08)) + (uMid * 8.0 * sin(pos.y * 0.3 - uTime * 4.0));

      float totalElevation = hills + canyonFactor + audioHeight;
      pos.z += totalElevation;

      vElevation = totalElevation;
      vWorldPos = pos;
      vNormal = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));

      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  fragment: `
    uniform vec3 uColorPrimary;
    uniform vec3 uColorSecondary;
    uniform vec3 uColorAccent;
    uniform float uTime;
    uniform float uBloom;
    uniform float uSpeed;
    uniform bool uWireframeMode;

    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying float vElevation;

    void main() {
      // Perspective distance fog
      float dist = length(vWorldPos.xy);
      float fog = clamp((85.0 - vWorldPos.y) / 130.0, 0.0, 1.0);

      // Cyber grid lines
      vec2 grid = abs(fract(vWorldPos.xy * 0.35 - 0.5) - 0.5) / fwidth(vWorldPos.xy * 0.35);
      float line = min(grid.x, grid.y);
      float gridIntensity = 1.0 - min(line, 1.0);

      // Color based on height and grid
      float heightPct = clamp(vElevation / 28.0, 0.0, 1.0);
      vec3 col = mix(uColorPrimary * 0.2, uColorSecondary, heightPct);
      
      // Neon grid glowing stripes
      col += uColorAccent * gridIntensity * 2.5;

      // Horizon glow
      col *= fog;
      col *= (1.0 + uBloom * 0.8);

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

/**
 * GPU PARTICLE FIELD SHADERS (Universal Starfield / Audio Dust)
 */
export const ParticleFieldShaders = {
  vertex: `
    uniform float uTime;
    uniform float uBass;
    uniform float uTreble;
    uniform float uSpeed;
    uniform float uPixelRatio;

    attribute float aSize;
    attribute vec3 aVelocity;
    attribute float aPhase;

    varying float vPhase;
    varying float vEnergy;

    void main() {
      vPhase = aPhase;
      vec3 pos = position;

      // Swirling cosmic flow influenced by audio energy
      float angle = uTime * 0.15 * uSpeed + aPhase;
      pos.x += sin(angle + pos.z * 0.02) * (1.2 + uBass * 3.5);
      pos.y += cos(angle + pos.x * 0.02) * (1.2 + uBass * 3.5);
      pos.z = mod(pos.z + uTime * 15.0 * uSpeed * aVelocity.z + 100.0, 200.0) - 100.0;

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mvPosition;

      // Point size attenuation with distance and audio treble sparkle
      float sparkle = 1.0 + uTreble * 2.0 * sin(uTime * 8.0 + aPhase * 10.0);
      gl_PointSize = (aSize * sparkle * (150.0 / -mvPosition.z)) * uPixelRatio;
      vEnergy = uBass;
    }
  `,
  fragment: `
    uniform vec3 uColorPrimary;
    uniform vec3 uColorAccent;
    uniform float uBloom;

    varying float vPhase;
    varying float vEnergy;

    void main() {
      // Soft radial glow disc
      vec2 center = gl_PointCoord - vec2(0.5);
      float dist = length(center);
      if (dist > 0.5) discard;

      float alpha = clamp(pow(1.0 - (dist * 2.0), 2.2), 0.0, 1.0);
      vec3 col = mix(uColorPrimary, uColorAccent, sin(vPhase * 6.28) * 0.5 + 0.5);
      col *= (1.0 + vEnergy * 1.5) * (1.0 + uBloom * 0.5);

      gl_FragColor = vec4(col, alpha);
    }
  `
};
