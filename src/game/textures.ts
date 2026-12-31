import * as THREE from 'three';

export interface SandPbrMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface MetalPbrMaps {
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export interface SandstonePbrMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function configureTexture(
  tex: THREE.CanvasTexture,
  maxAnisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic lightweight value noise for seamless tileable procedural textures */
function hash2(ix: number, iy: number, period: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let n = x * 374761393 + y * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function tileableNoise(u: number, v: number, freq: number): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, freq);
  const b = hash2(ix + 1, iy, freq);
  const c = hash2(ix, iy + 1, freq);
  const d = hash2(ix + 1, iy + 1, freq);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/**
 * Generates seamless wind-rippled desert sand PBR textures (albedo, tangent-space normal, roughness).
 */
export function createSandTextures(maxAnisotropy: number, repeatX = 18, repeatY = 18): SandPbrMaps {
  const size = 512;
  const heightField = new Float32Array(size * size);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;

      // Multi-octave organic wind warping
      const warp = tileableNoise(u, v, 4) * 0.65 + tileableNoise(u, v, 8) * 0.25;
      const microWarp = tileableNoise(u, v, 16) * 0.08;

      // Asymmetric wind-blown sand ripples (sharper leeward crests)
      const phase = (u * 10 + v * 2 + warp * 0.72 + microWarp) * Math.PI * 2;
      const rawWave = Math.sin(phase) * 0.5 + 0.5;
      const ripple = Math.pow(rawWave, 0.72) * 0.68 + Math.sin(phase * 2 - 0.6) * 0.1;

      const secondary =
        tileableNoise(u, v, 6) * 0.18 +
        tileableNoise(u, v, 24) * 0.07 +
        tileableNoise(u, v, 48) * 0.04;

      const grain = (hash2(x, y, size) - 0.5) * 0.055;
      const h = ripple + secondary + grain;
      heightField[y * size + x] = h;

      // Warm golden-sand albedo with subtle mineral flecks & sunlit crest lightening
      const idx = (y * size + x) * 4;
      const crest = Math.max(0, Math.min(1, ripple));
      const sparkle = hash2(x * 3 + 11, y * 5 + 7, size * 4) > 0.992 ? 22 : 0;

      aImg.data[idx] = Math.min(255, Math.round(182 + crest * 46 + (secondary - 0.15) * 58 + grain * 80 + sparkle));
      aImg.data[idx + 1] = Math.min(255, Math.round(133 + crest * 40 + (secondary - 0.15) * 46 + grain * 65 + sparkle));
      aImg.data[idx + 2] = Math.min(255, Math.round(89 + crest * 32 + (secondary - 0.15) * 32 + grain * 48 + sparkle * 0.8));
      aImg.data[idx + 3] = 255;

      // High matte roughness for desert sand, slightly smoother on tiny quartz glints
      const roughVal = sparkle > 0 ? 115 : Math.max(198, Math.min(248, Math.round(228 - crest * 16 + grain * 40)));
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Tangent-space normal map derived from heightField via central differences
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);
  const strength = 2.6;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heightField[y * size + xp] - heightField[y * size + xm]) * strength;
      const dy = (heightField[yp * size + x] - heightField[ym * size + x]) * strength;
      const nz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + nz * nz);
      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoCanvas), maxAnisotropy, true, repeatX, repeatY),
    normalMap: configureTexture(new THREE.CanvasTexture(normalCanvas), maxAnisotropy, false, repeatX, repeatY),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), maxAnisotropy, false, repeatX, repeatY),
  };
}

/**
 * Generates brushed anodized metal roughness & bump maps for rover armor, gold trim, and monoliths.
 */
export function createBrushedMetalTextures(maxAnisotropy: number): MetalPbrMaps {
  const size = 256;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const y = Math.floor(hash2(i, 3, 1000) * size);
    const v = 54 + Math.floor(hash2(i, 19, 1000) * 62);
    const a = 0.08 + hash2(i, 41, 1000) * 0.22;
    rCtx.fillStyle = `rgba(${v},${v},${v},${a})`;
    rCtx.fillRect(0, y, size, 1 + (i % 2));

    const bv = 100 + Math.floor(hash2(i, 29, 1000) * 56);
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},${a * 0.8})`;
    bCtx.fillRect(0, y, size, 1);
  }

  return {
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), maxAnisotropy, false, 2, 2),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpCanvas), maxAnisotropy, false, 2, 2),
  };
}

/**
 * Generates stratified desert sandstone maps for rock outcrops and monolith plinths.
 */
export function createSandstoneTextures(maxAnisotropy: number): SandstonePbrMaps {
  const size = 256;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const distort = tileableNoise(u, v, 4) * 0.14 + tileableNoise(u, v, 8) * 0.05;
      const strata =
        Math.sin((v + distort) * Math.PI * 12) * 0.5 +
        Math.sin((v + distort * 0.6) * Math.PI * 26) * 0.25 +
        0.5;
      const grain = tileableNoise(u, v, 24) * 0.35 + (hash2(x, y, size) - 0.5) * 0.14;
      const s = Math.max(0, Math.min(1, strata * 0.65 + grain * 0.35));

      const idx = (y * size + x) * 4;
      aImg.data[idx] = Math.round(92 + s * 86);
      aImg.data[idx + 1] = Math.round(54 + s * 54);
      aImg.data[idx + 2] = Math.round(37 + s * 35);
      aImg.data[idx + 3] = 255;

      const bv = Math.round(s * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      const rv = Math.round(192 + (1 - s) * 52);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: configureTexture(new THREE.CanvasTexture(aCanvas), maxAnisotropy, true, 1, 1),
    bumpMap: configureTexture(new THREE.CanvasTexture(bCanvas), maxAnisotropy, false, 1, 1),
    roughnessMap: configureTexture(new THREE.CanvasTexture(rCanvas), maxAnisotropy, false, 1, 1),
  };
}

/**
 * Soft radial contact shadow decal to ground hero subjects and obstacles on sand.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(18, 9, 4, 0.72)');
  grad.addColorStop(0.48, 'rgba(24, 12, 6, 0.34)');
  grad.addColorStop(1, 'rgba(24, 12, 6, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft glowing sprite texture for volumetric dust puffs, thruster sparks, and Insight halos.
 */
export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 246, 226, 1)');
  grad.addColorStop(0.28, 'rgba(238, 194, 118, 0.72)');
  grad.addColorStop(0.62, 'rgba(208, 124, 68, 0.24)');
  grad.addColorStop(1, 'rgba(208, 124, 68, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Atmospheric Rayleigh/Mie-inspired desert sky dome shader with warm solar disc,
 * smooth horizon scattering, subtle dusk stars, and dynamic epoch palette blending.
 */
export function createSkyDome(): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  uniforms: {
    uTopColor: {value: THREE.Color};
    uMidColor: {value: THREE.Color};
    uHorizonColor: {value: THREE.Color};
    uSunColor: {value: THREE.Color};
    uSunDir: {value: THREE.Vector3};
    uTime: {value: number};
    uStarStrength: {value: number};
  };
} {
  const uniforms = {
    uTopColor: {value: new THREE.Color('#231510')},
    uMidColor: {value: new THREE.Color('#7a3c24')},
    uHorizonColor: {value: new THREE.Color('#dc9058')},
    uSunColor: {value: new THREE.Color('#fff0cf')},
    uSunDir: {value: new THREE.Vector3(0.68, 0.22, -0.7).normalize()},
    uTime: {value: 0},
    uStarStrength: {value: 0.25},
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uStarStrength;
      varying vec3 vWorldDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.05, 1.0);

        // Smooth three-stop atmospheric sky gradient
        float horizonBlend = pow(1.0 - max(h, 0.0), 2.5);
        float upperBlend = smoothstep(0.06, 0.62, max(h, 0.0));
        vec3 col = mix(uMidColor, uTopColor, upperBlend);
        col = mix(col, uHorizonColor, horizonBlend);

        // Broad golden Mie dust scattering around low desert sun
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float broadHalo = pow(sunDot, 4.5) * 0.42;
        float tightHalo = pow(sunDot, 28.0) * 0.55;
        float sunDisc = smoothstep(0.9968, 0.9984, sunDot);
        col += uSunColor * (broadHalo + tightHalo);
        col = mix(col, uSunColor * 1.18, sunDisc);

        // Subtle atmospheric horizon band haze
        float haze = exp(-abs(h - 0.01) * 14.0) * 0.18;
        col += uHorizonColor * haze;

        // Subtle high-altitude stars during dusk/twilight
        if (h > 0.14 && uStarStrength > 0.01) {
          vec3 starCell = floor(dir * 260.0);
          float s = hash(starCell);
          if (s > 0.9968) {
            float twinkle = 0.72 + 0.28 * sin(uTime * 1.8 + s * 60.0);
            float elevFade = smoothstep(0.14, 0.42, h);
            col += vec3(1.0, 0.95, 0.86) * elevFade * uStarStrength * twinkle * 0.75;
          }
        }

        // Below horizon smoothly matches warm desert shadow floor
        if (dir.y < 0.0) {
          col = mix(col, uTopColor * 0.75, clamp(-dir.y * 6.0, 0.0, 1.0));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geo = new THREE.SphereGeometry(260, 32, 24);
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;

  return {mesh, material, uniforms};
}
