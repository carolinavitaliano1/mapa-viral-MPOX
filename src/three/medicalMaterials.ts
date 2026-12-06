import * as THREE from 'three';

export type MedicalTissueKind =
  | 'brain'
  | 'lung'
  | 'trachea'
  | 'heart'
  | 'artery'
  | 'vein'
  | 'bone'
  | 'cartilage'
  | 'diaphragm';

/**
 * Generates an anatomical iris CanvasTexture with radial stromal fibers, collarette ring,
 * and limbal gradient for close-up ocular inspection.
 */
export function createOcularIrisTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const rOuter = size * 0.48;

    // Base iris gradient (limbal dark teal-navy -> rich cerulean stroma -> amber peripupillary ring)
    const grad = ctx.createRadialGradient(cx, cy, size * 0.14, cx, cy, rOuter);
    grad.addColorStop(0.0, '#09111E');
    grad.addColorStop(0.32, '#0B1324');
    grad.addColorStop(0.36, '#3B7A8C');
    grad.addColorStop(0.62, '#0284C7');
    grad.addColorStop(0.88, '#035388');
    grad.addColorStop(1.0, '#082F49');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Fine radial iris crypts & stromal fibers
    for (let i = 0; i < 140; i++) {
      const angle = (i / 140) * Math.PI * 2;
      const r0 = size * (0.19 + (i % 5) * 0.015);
      const r1 = size * (0.42 + (i % 3) * 0.02);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
      ctx.lineTo(
        cx + Math.cos(angle + 0.015) * r1,
        cy + Math.sin(angle + 0.015) * r1
      );
      ctx.lineWidth = i % 3 === 0 ? 1.6 : 0.9;
      ctx.strokeStyle =
        i % 2 === 0 ? 'rgba(186, 230, 253, 0.34)' : 'rgba(12, 74, 110, 0.38)';
      ctx.stroke();
    }

    // Crisp pupil center
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.17, 0, Math.PI * 2);
    ctx.fillStyle = '#040812';
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an anatomical sclera CanvasTexture with delicate episcleral capillaries
 * radiating from the posterior pole toward the limbus.
 */
export function createOcularScleraTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F7F8FA';
    ctx.fillRect(0, 0, size, size);

    // Subtle delicate episcleral blood vessels
    ctx.lineCap = 'round';
    for (let i = 0; i < 24; i++) {
      const startY = ((i * 29 + 17) % (size * 0.76)) + size * 0.12;
      const startX = i % 2 === 0 ? 6 : size - 6;
      const dir = i % 2 === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      const midX = startX + dir * (44 + (i % 4) * 14);
      const midY = startY + Math.sin(i * 1.7) * 18;
      const endX = midX + dir * (28 + (i % 3) * 10);
      const endY = midY + Math.cos(i * 2.1) * 14;
      ctx.quadraticCurveTo(midX, midY, endX, endY);
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = 'rgba(220, 68, 86, 0.24)';
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const GLSL_3D_NOISE_HELPERS = /* glsl */ `
  varying vec3 vMedObjPos;
  varying vec3 vMedObjNorm;

  float medHash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float medNoise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(medHash31(i + vec3(0,0,0)), medHash31(i + vec3(1,0,0)), f.x),
        mix(medHash31(i + vec3(0,1,0)), medHash31(i + vec3(1,1,0)), f.x),
        f.y
      ),
      mix(
        mix(medHash31(i + vec3(0,0,1)), medHash31(i + vec3(1,0,1)), f.x),
        mix(medHash31(i + vec3(0,1,1)), medHash31(i + vec3(1,1,1)), f.x),
        f.y
      ),
      f.z
    );
  }

  float medFbm(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * medNoise3(p);
      p = p * 2.07 + vec3(13.1, 7.7, 19.3);
      a *= 0.48;
    }
    return v;
  }

  // Ridged gyral fold pattern (used for cerebral cortex sulci & lobular fissures)
  float medGyri(vec3 p) {
    vec3 q = p + 0.35 * vec3(
      medNoise3(p * 1.4),
      medNoise3(p * 1.4 + 17.3),
      medNoise3(p * 1.4 + 31.7)
    );
    float f1 = abs(medNoise3(q * 2.2) * 2.0 - 1.0);
    float f2 = abs(medNoise3(q * 4.1 + 9.2) * 2.0 - 1.0);
    return smoothstep(0.06, 0.72, f1 * 0.72 + f2 * 0.28);
  }

  vec3 perturbNormalFromScalar(vec3 viewPos, vec3 baseNormal, float h, float strength) {
    vec3 dPosX = dFdx(viewPos);
    vec3 dPosY = dFdy(viewPos);
    float dHx = dFdx(h);
    float dHy = dFdy(h);
    vec3 r1 = cross(dPosY, baseNormal);
    vec3 r2 = cross(baseNormal, dPosX);
    float det = dot(dPosX, r1);
    if (abs(det) < 1e-8) return baseNormal;
    vec3 surfGrad = sign(det) * (dHx * r1 + dHy * r2);
    return normalize(abs(det) * baseNormal - strength * surfGrad);
  }
`;

function buildColorAndBumpSnippet(kind: MedicalTissueKind): {
  colorChunk: string;
  bumpChunk: string;
} {
  switch (kind) {
    case 'brain':
      return {
        colorChunk: /* glsl */ `
          float gyrus = medGyri(vMedObjPos * 145.0);
          float micro = medFbm(vMedObjPos * 290.0);
          float pialVessel = smoothstep(0.92, 0.99, 1.0 - abs(medNoise3(vMedObjPos * 220.0) * 2.0 - 1.0));
          vec3 sulcusCol = vec3(0.46, 0.16, 0.25);
          vec3 gyrusCol = vec3(0.91, 0.65, 0.71);
          vec3 cortexCol = mix(sulcusCol, gyrusCol, clamp(gyrus * 0.88 + micro * 0.16, 0.0, 1.0));
          cortexCol = mix(cortexCol, vec3(0.70, 0.14, 0.22), pialVessel * 0.34);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (cortexCol / vec3(0.84, 0.54, 0.60)), 0.92);
        `,
        bumpChunk: /* glsl */ `
          float medH = medGyri(vMedObjPos * 145.0) * 0.82 + medFbm(vMedObjPos * 320.0) * 0.18;
          normal = perturbNormalFromScalar(vViewPosition, normal, medH, 0.014);
        `,
      };

    case 'lung':
      return {
        colorChunk: /* glsl */ `
          // Secondary pulmonary lobule mosaic + oxygenated coral-rose parenchyma
          float lobule = abs(medNoise3(vMedObjPos * 95.0) * 2.0 - 1.0);
          float septa = 1.0 - smoothstep(0.0, 0.24, lobule);
          float parench = medFbm(vMedObjPos * 140.0);
          vec3 baseTone = mix(vec3(0.80, 0.42, 0.51), vec3(0.92, 0.58, 0.65), parench);
          baseTone = mix(baseTone, vec3(0.56, 0.26, 0.36), septa * 0.42);
          diffuseColor.rgb *= (baseTone / vec3(0.85, 0.48, 0.56));
        `,
        bumpChunk: /* glsl */ `
          float lobB = smoothstep(0.0, 0.32, abs(medNoise3(vMedObjPos * 95.0) * 2.0 - 1.0));
          float medH = lobB * 0.65 + medFbm(vMedObjPos * 180.0) * 0.35;
          normal = perturbNormalFromScalar(vViewPosition, normal, medH, 0.0085);
        `,
      };

    case 'trachea':
      return {
        colorChunk: /* glsl */ `
          // Hyaline cartilage rings vs vascular annular ligaments
          float ringPhase = sin(vMedObjPos.y * 420.0 + medNoise3(vMedObjPos * 60.0) * 0.8);
          float cartMask = smoothstep(-0.25, 0.45, ringPhase);
          vec3 ligamentCol = vec3(0.62, 0.36, 0.45);
          vec3 ringCol = vec3(0.76, 0.88, 0.96);
          vec3 tracheaTint = mix(ligamentCol, ringCol, cartMask);
          diffuseColor.rgb *= (tracheaTint / vec3(0.64, 0.74, 0.84));
        `,
        bumpChunk: /* glsl */ `
          float medH = smoothstep(-0.35, 0.55, sin(vMedObjPos.y * 420.0)) * 0.85 + medNoise3(vMedObjPos * 160.0) * 0.15;
          normal = perturbNormalFromScalar(vViewPosition, normal, medH, 0.011);
        `,
      };

    case 'heart':
      return {
        colorChunk: /* glsl */ `
          // Helical myocardial muscle fibers + subepicardial coronary fat groove accents
          vec3 fiberCoord = vec3(vMedObjPos.x * 95.0, (vMedObjPos.y + vMedObjPos.x * 0.45) * 240.0, vMedObjPos.z * 95.0);
          float striation = medNoise3(fiberCoord);
          float sulcusGroove = 1.0 - smoothstep(0.0, 0.18, abs(medNoise3(vMedObjPos * 42.0) * 2.0 - 1.0));
          vec3 myoTone = mix(vec3(0.56, 0.12, 0.20), vec3(0.78, 0.22, 0.30), striation);
          myoTone = mix(myoTone, vec3(0.86, 0.68, 0.44), sulcusGroove * 0.36);
          diffuseColor.rgb *= (myoTone / vec3(0.68, 0.18, 0.26));
        `,
        bumpChunk: /* glsl */ `
          float fiberH = medNoise3(vec3(vMedObjPos.x * 95.0, (vMedObjPos.y + vMedObjPos.x * 0.45) * 240.0, vMedObjPos.z * 95.0));
          float medH = fiberH * 0.6 + medFbm(vMedObjPos * 110.0) * 0.4;
          normal = perturbNormalFromScalar(vViewPosition, normal, medH, 0.008);
        `,
      };

    case 'artery':
    case 'vein':
      return {
        colorChunk: /* glsl */ `
          float wallTone = medFbm(vMedObjPos * 75.0);
          float ring = 0.5 + 0.5 * sin(vMedObjPos.y * 140.0);
          diffuseColor.rgb *= (0.86 + wallTone * 0.22 + ring * 0.04);
        `,
        bumpChunk: /* glsl */ `
          float medH = medNoise3(vMedObjPos * 90.0) * 0.6 + 0.4 * sin(vMedObjPos.y * 140.0);
          normal = perturbNormalFromScalar(vViewPosition, normal, medH, 0.004);
        `,
      };

    case 'diaphragm':
      return {
        colorChunk: /* glsl */ `
          // Central tendinous aponeurosis (pearly cream) surrounded by radial striated muscle
          float rCenter = length(vMedObjPos.xz);
          float tendon = 1.0 - smoothstep(0.03, 0.105, rCenter);
          float fibers = medNoise3(vec3(atan(vMedObjPos.z, vMedObjPos.x) * 14.0, vMedObjPos.y * 50.0, rCenter * 85.0));
          vec3 muscleCol = mix(vec3(0.55, 0.20, 0.26), vec3(0.76, 0.32, 0.38), fibers);
          vec3 tendonCol = vec3(0.88, 0.82, 0.76);
          diffuseColor.rgb = mix(muscleCol, tendonCol, tendon * 0.72);
        `,
        bumpChunk: /* glsl */ `
          float rC = length(vMedObjPos.xz);
          float medH = medNoise3(vec3(atan(vMedObjPos.z, vMedObjPos.x) * 14.0, 0.0, rC * 85.0));
          normal = perturbNormalFromScalar(vViewPosition, normal, medH, 0.007);
        `,
      };

    case 'cartilage':
      return {
        colorChunk: /* glsl */ `
          float hyal = medFbm(vMedObjPos * 14.0);
          diffuseColor.rgb *= (0.90 + hyal * 0.18);
        `,
        bumpChunk: /* glsl */ `
          float medH = medNoise3(vMedObjPos * 18.0);
          normal = perturbNormalFromScalar(vViewPosition, normal, medH, 0.003);
        `,
      };

    case 'bone':
    default:
      return {
        colorChunk: /* glsl */ `
          // Subtle cortical periosteum ivory grain & mineral variation
          float grain = medFbm(vec3(vMedObjPos.x * 16.0, vMedObjPos.y * 6.0, vMedObjPos.z * 16.0));
          vec3 mineralTone = mix(vec3(0.84, 0.78, 0.67), vec3(0.96, 0.93, 0.86), grain);
          diffuseColor.rgb *= (mineralTone / vec3(0.92, 0.89, 0.81));
        `,
        bumpChunk: /* glsl */ `
          float medH = medFbm(vec3(vMedObjPos.x * 18.0, vMedObjPos.y * 7.0, vMedObjPos.z * 18.0));
          normal = perturbNormalFromScalar(vViewPosition, normal, medH, 0.0045);
        `,
      };
  }
}

/**
 * Creates a physical PBR medical organ material enhanced via onBeforeCompile with
 * UV-independent 3D procedural anatomical micro-structure, wet serosal clearcoat,
 * and clean opacity/transparency control for dissection & X-Ray modes.
 */
export function createMedicalOrganMaterial(
  kind: MedicalTissueKind,
  options: {
    color: string;
    emissive?: string;
    emissiveIntensity?: number;
    roughness?: number;
    metalness?: number;
    clearcoat?: number;
    clearcoatRoughness?: number;
    sheen?: number;
    sheenColor?: string;
    opacity?: number;
    transparent?: boolean;
  }
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(options.color),
    emissive: new THREE.Color(options.emissive ?? '#000000'),
    emissiveIntensity: options.emissiveIntensity ?? 0,
    roughness: options.roughness ?? 0.5,
    metalness: options.metalness ?? 0.04,
    clearcoat: options.clearcoat ?? 0.0,
    clearcoatRoughness: options.clearcoatRoughness ?? 0.28,
    sheen: options.sheen ?? 0.0,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(options.sheenColor ?? '#FFE4E6'),
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1.0,
  });

  const { colorChunk, bumpChunk } = buildColorAndBumpSnippet(kind);
  mat.customProgramCacheKey = () => `medical_organ_${kind}_v1`;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vMedObjPos;\nvarying vec3 vMedObjNorm;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvMedObjPos = position;\nvMedObjNorm = normalize(normal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_3D_NOISE_HELPERS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${colorChunk}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bumpChunk}`);
  };

  return mat;
}
