import * as THREE from 'three';

/**
 * Pure deterministic per-bay oiled-cedar tonal variation so adjacent 50-inch
 * cassettes display natural lumber batch richness instead of flat cloned shading.
 */
export function getBayWoodTint(side: string, index: number, salt = 0): number {
  let hash = 2166136261;
  const key = `${side}:${index}:${salt}`;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const n = ((hash >>> 0) % 1000) / 1000; // 0..1
  // Subtle natural oiled Jamaican cedar range: 0.90..1.08 brightness
  return 0.9 + n * 0.18;
}

/**
 * Computes how smoothly distant hillside terrain fades into the photographic
 * horizon cyclorama edge (0 = crisp foreground lawn, 1 = full horizon blend).
 */
export function getTerrainHorizonBlend(distFromCenter: number, innerR = 38, outerR = 88): number {
  if (!Number.isFinite(distFromCenter)) return 0;
  if (distFromCenter <= innerR) return 0;
  if (distFromCenter >= outerR) return 1;
  const t = (distFromCenter - innerR) / Math.max(0.001, outerR - innerR);
  return t * t * (3 - 2 * t);
}

/**
 * Enhances a MeshStandardMaterial lawn surface via `onBeforeCompile` with
 * multi-octave world-space value noise, mower-stripe micro-variation, dappled
 * cloud-shadow bands, and soft limestone perimeter wear. Completely eliminates
 * visible repeating square tile patterns at any camera distance or elevation.
 */
export function applyWorldSpaceLawnShader(
  material: THREE.MeshStandardMaterial,
  padHalfW: number,
  padHalfD: number,
  garageCenterX: number,
  garageCenterZ: number,
  garagePadHalfW: number,
  garagePadHalfD: number,
): void {
  material.customProgramCacheKey = () => 'jackshill-world-lawn-v1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHouseHalf = { value: new THREE.Vector2(padHalfW, padHalfD) };
    shader.uniforms.uGarageCenter = { value: new THREE.Vector2(garageCenterX, garageCenterZ) };
    shader.uniforms.uGarageHalf = { value: new THREE.Vector2(garagePadHalfW, garagePadHalfD) };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vLawnWorldPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 lawnWp = modelMatrix * vec4(transformed, 1.0);
         vLawnWorldPos = lawnWp.xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vLawnWorldPos;
         uniform vec2 uHouseHalf;
         uniform vec2 uGarageCenter;
         uniform vec2 uGarageHalf;

         float lh21(vec2 p) {
           p = fract(p * vec2(123.34, 456.21));
           p += dot(p, p + 45.32);
           return fract(p.x * p.y);
         }
         float lNoise(vec2 p) {
           vec2 i = floor(p);
           vec2 f = fract(p);
           vec2 u = f * f * (3.0 - 2.0 * f);
           return mix(
             mix(lh21(i), lh21(i + vec2(1.0, 0.0)), u.x),
             mix(lh21(i + vec2(0.0, 1.0)), lh21(i + vec2(1.0, 1.0)), u.x),
             u.y
           );
         }
         float lFbm(vec2 p) {
           float v = 0.0;
           float a = 0.5;
           mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
           for (int i = 0; i < 4; i++) {
             v += a * lNoise(p);
             p = rot * p * 2.04 + vec2(17.1, 31.7);
             a *= 0.5;
           }
           return v;
         }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec2 wp = vLawnWorldPos.xz;
         // Three non-aligned world-space octaves matching hero photo lush olive/emerald turf
         float microBlade = lNoise(wp * 8.5) * 0.45 + lNoise(wp * 19.3 + vec2(4.2, 9.1)) * 0.35 + lNoise(wp * 37.0 - vec2(1.7, 6.3)) * 0.2;
         float patchMacro = lFbm(wp * 0.14 + vec2(3.1, 1.7));
         float cloudDapple = lFbm(wp * 0.05 - vec2(1.4, 2.8));
         // Subtle organic diagonal lawn mowing sheen
         float stripe = sin((wp.x * 0.92 + wp.y * 0.39) * 2.2) * 0.5 + 0.5;

         // Rich warm olive-emerald tropical Bermuda turf matched to Jack's Hill hero photo (zero neon lime!)
         vec3 deepTurf = vec3(0.082, 0.142, 0.032);
         vec3 midTurf = vec3(0.165, 0.238, 0.052);
         vec3 sunlitTurf = vec3(0.268, 0.342, 0.072);
         vec3 warmDry = vec3(0.305, 0.285, 0.095);

         vec3 turf = mix(deepTurf, midTurf, smoothstep(0.22, 0.68, patchMacro));
         turf = mix(turf, sunlitTurf, smoothstep(0.36, 0.80, cloudDapple) * 0.72);
         turf = mix(turf, warmDry, smoothstep(0.60, 0.90, patchMacro * microBlade) * 0.34);
         turf *= (0.72 + microBlade * 0.54) * (0.92 + stripe * 0.11);

         // Broad organic tree/cloud-shadow depth bands across foreground & flank lawns
         float shadowBand = smoothstep(0.24, 0.76, lNoise(wp * 0.09 + vec2(8.0, -3.5)));
         turf *= mix(0.62, 1.08, shadowBand);

         // Crisp dark-loam contact AO hugging house concrete plinth & gravel driveway kerbs
         vec2 dHouse = max(abs(wp) - uHouseHalf, 0.0);
         float houseDist = length(dHouse);
         float houseEdgeAo = mix(0.38, 1.0, smoothstep(0.0, 1.15, houseDist));

         vec2 dGar = max(abs(wp - uGarageCenter) - uGarageHalf, 0.0);
         float garDist = length(dGar);
         float garEdgeAo = mix(0.42, 1.0, smoothstep(0.0, 1.05, garDist));

         // Softly blend distant edge into deep rainforest canopy tone
         float radDist = length(wp);
         float farCanopy = smoothstep(22.0, 56.0, radDist);
         turf = mix(turf, vec3(0.048, 0.088, 0.028), farCanopy * 0.72);

         diffuseColor.rgb = mix(diffuseColor.rgb * 0.20 + turf * 0.92, turf, 0.90) * min(houseEdgeAo, garEdgeAo);`,
      );
  };
  material.needsUpdate = true;
}

/**
 * Subtle GPU architectural finishing pass (micro-contrast unsharp clarity, gentle
 * warm/cool tonal separation, and calibrated 24mm full-frame optical vignette).
 * Runs exclusively inside GPU EffectComposer (bypassed on software WebGL).
 */
export const ArchitecturalFinishShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1440, 900) },
    uSharpness: { value: 0.28 },
    uVignette: { value: 0.14 },
    uContrast: { value: 1.045 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uSharpness;
    uniform float uVignette;
    uniform float uContrast;
    varying vec2 vUv;

    void main() {
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 blur = (
        texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb +
        texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb +
        texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb +
        texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb
      ) * 0.25;

      // Subtle architectural micro-contrast unsharp mask (keeps cedar grain & louvers crisp)
      vec3 sharpened = base.rgb + (base.rgb - blur) * uSharpness;

      // Gentle midtone S-curve contrast without clipping highlights
      vec3 graded = (sharpened - 0.5) * uContrast + 0.5;
      graded = clamp(graded, 0.0, 1.0);

      // Subtle full-frame 24mm corner light falloff
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * uVignette * 2.2;
      graded *= clamp(vig, 0.72, 1.0);

      gl_FragColor = vec4(graded, base.a);
    }
  `,
};
