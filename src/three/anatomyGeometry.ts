import * as THREE from 'three';

/**
 * Generates a soft radial contact shadow CanvasTexture for grounding the 3D anatomical figure.
 */
export function createAnatomyShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.06,
      size / 2,
      size / 2,
      size * 0.48
    );
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.28)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.11)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural subtle organic bump texture for cerebral gyri / parenchymal tissue realism.
 */
export function createOrganicTissueBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    // Subtle organic sulci / lobule ripples
    for (let i = 0; i < 65; i++) {
      const cx = ((i * 73) % size);
      const cy = ((i * 47 + 29) % size);
      const r = 10 + (i % 16);
      const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
      const shade = i % 2 === 0 ? 175 : 85;
      grad.addColorStop(0, `rgba(${shade},${shade},${shade},0.42)`);
      grad.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = Math.min(maxAniso, 8);
  return tex;
}

/**
 * Creates a smooth lofted elliptical anatomical geometry from vertical cross-section slices.
 * Each slice defines [y, radiusX, radiusZ, offsetZ].
 */
export function createAnatomicalLoftGeometry(
  slices: Array<[number, number, number, number]>,
  radialSegments = 36
): THREE.BufferGeometry {
  const rings = slices.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < rings; i++) {
    const [y, rx, rz, oz] = slices[i];
    const v = i / Math.max(1, rings - 1);
    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const x = Math.cos(theta) * rx;
      const z = Math.sin(theta) * rz + oz;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted anatomical human torso (neck base -> shoulders -> thorax -> waist -> pelvis).
 */
export function createSculptedTorsoGeometry(): THREE.BufferGeometry {
  return createAnatomicalLoftGeometry(
    [
      [-0.22, 0.04, 0.04, 0.0], // pelvic floor cap
      [-0.17, 0.25, 0.165, 0.0], // lower pelvis
      [-0.04, 0.305, 0.19, 0.005], // iliac crest / hips
      [0.14, 0.27, 0.17, 0.008], // waist taper
      [0.34, 0.315, 0.195, 0.014], // lower ribcage
      [0.58, 0.365, 0.215, 0.016], // mid-chest / pectorals
      [0.78, 0.41, 0.2, 0.005], // upper chest / clavicular line
      [0.9, 0.36, 0.165, -0.005], // trapezius slope
      [0.98, 0.145, 0.125, -0.005], // neck base
      [1.15, 0.122, 0.115, 0.0], // upper neck
      [1.22, 0.135, 0.125, 0.01], // submandibular join
    ],
    44
  );
}

/**
 * Builds a sculpted cranium & face profile.
 */
export function createSculptedHeadGeometry(): THREE.BufferGeometry {
  return createAnatomicalLoftGeometry(
    [
      [1.19, 0.05, 0.05, 0.02], // chin bottom
      [1.24, 0.115, 0.135, 0.032], // jaw / chin
      [1.34, 0.155, 0.175, 0.028], // mouth / maxilla
      [1.46, 0.175, 0.195, 0.018], // zygomatic / eye orbit level
      [1.58, 0.185, 0.208, 0.005], // forehead / parietal
      [1.68, 0.165, 0.188, -0.005], // upper cranium
      [1.75, 0.11, 0.13, -0.008], // crown
      [1.78, 0.01, 0.01, -0.008], // apex
    ],
    40
  );
}

/**
 * Builds an anatomical lung lobe with costal curvature, tapered apex, and concave mediastinal face.
 */
export function createSculptedLungGeometry(side: 'left' | 'right'): THREE.BufferGeometry {
  const dir = side === 'right' ? -1 : 1; // anatomical right is viewer's -X
  const baseGeo = createAnatomicalLoftGeometry(
    [
      [0.0, 0.01, 0.01, 0],
      [0.03, 0.125, 0.12, 0.005],
      [0.12, 0.148, 0.138, 0.008],
      [0.24, 0.142, 0.132, 0.005],
      [0.36, 0.122, 0.112, -0.004],
      [0.46, 0.088, 0.082, -0.01],
      [0.53, 0.042, 0.042, -0.012],
      [0.56, 0.008, 0.008, -0.012],
    ],
    32
  );

  // Sculpt cardiac notch on anatomical left lung (+X) and flatten mediastinal inner wall
  const pos = baseGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Flatten medial surface facing the mediastinum
    const isMedial = dir * x < 0;
    if (isMedial) {
      x *= 0.58;
      // Left lung cardiac notch (anatomical left = +X)
      if (side === 'left' && y < 0.25 && z > -0.02) {
        x += 0.035 * Math.sin((y / 0.25) * Math.PI);
      }
    }
    pos.setXYZ(i, x, y, z);
  }
  baseGeo.computeVertexNormals();
  return baseGeo;
}

/**
 * Creates a smooth curved tubular limb (arm or leg) with tapering radius along a CatmullRomCurve3.
 */
export function createTaperedLimbGeometry(
  points: THREE.Vector3[],
  radii: number[],
  tubularSegments = 32,
  radialSegments = 20
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const center = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Interpolate radius piecewise along radii array
    const scaled = t * (radii.length - 1);
    const idx0 = Math.min(Math.floor(scaled), radii.length - 1);
    const idx1 = Math.min(idx0 + 1, radii.length - 1);
    const frac = scaled - idx0;
    const r = THREE.MathUtils.lerp(radii[idx0], radii[idx1], frac);

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      const vx = center.x + r * (cos * N.x + sin * B.x);
      const vy = center.y + r * (cos * N.y + sin * B.y);
      const vz = center.z + r * (cos * N.z + sin * B.z);

      positions.push(vx, vy, vz);
      uvs.push(u, t);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a sculpted bean-shaped lymph node geometry for realistic lymphatic chain instancing.
 */
export function createBeanLymphNodeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.025, 16, 12);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const indent = x < 0 ? 0.8 : 1.0;
    pos.setXYZ(i, x * 0.76 * indent, y * 1.32, z * 0.76);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates an anatomically sculpted cerebral hemisphere with flat medial fissure,
 * temporal lobe contour, and subtle cortical gyri undulations.
 */
export function createSculptedBrainHemisphereGeometry(
  side: 'left' | 'right'
): THREE.BufferGeometry {
  const dir = side === 'left' ? 1 : -1;
  const geo = new THREE.SphereGeometry(0.102, 36, 28);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Base proportions: taller dome, longer anterior-posterior axis
    x *= 0.64;
    y *= 0.86;
    z *= 1.24;

    // Flatten medial wall facing the longitudinal fissure
    const isMedial = dir * x < 0;
    if (isMedial) {
      x *= 0.32;
    } else {
      // Sculpt subtle temporal lobe protrusion laterally & inferiorly
      const tempMask = Math.exp(-Math.pow((y + 0.025) / 0.045, 2) - Math.pow((z - 0.01) / 0.065, 2));
      x += dir * 0.016 * tempMask;
    }

    // Taper inferior orbital/frontal base gently
    if (y < -0.02) {
      y *= 0.82;
    }

    // Subtle procedural cortical gyri ripples
    const gyri =
      0.0042 *
      (Math.sin(x * 78 + z * 54) * Math.cos(y * 68 - z * 42) +
        0.5 * Math.sin(z * 92 + y * 58));
    const len = Math.hypot(x, y, z) || 1;
    x += (x / len) * gyri;
    y += (y / len) * gyri;
    z += (z / len) * gyri;

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * High-resolution architectural studio calibration plinth CanvasTexture (subtle concentric
 * rings + radial degree markers like Complete Anatomy / BioDigital).
 */
export function createStudioPlinthTexture(darkStudio: boolean): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    // Soft radial studio spotlight pool
    const pool = ctx.createRadialGradient(cx, cy, size * 0.02, cx, cy, size * 0.49);
    if (darkStudio) {
      pool.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
      pool.addColorStop(0.45, 'rgba(14, 165, 233, 0.06)');
      pool.addColorStop(0.85, 'rgba(15, 23, 42, 0.02)');
      pool.addColorStop(1, 'rgba(15, 23, 42, 0)');
    } else {
      pool.addColorStop(0, 'rgba(0, 82, 163, 0.10)');
      pool.addColorStop(0.5, 'rgba(15, 23, 42, 0.05)');
      pool.addColorStop(1, 'rgba(15, 23, 42, 0)');
    }
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, size, size);

    // Concentric hairline calibration rings
    const rings = [0.22, 0.34, 0.44, 0.47];
    rings.forEach((rf, idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, size * rf, 0, Math.PI * 2);
      ctx.lineWidth = idx === 2 ? 1.8 : 1.0;
      ctx.strokeStyle = darkStudio
        ? idx === 2
          ? 'rgba(125, 211, 252, 0.36)'
          : 'rgba(148, 163, 184, 0.18)'
        : idx === 2
          ? 'rgba(0, 82, 163, 0.28)'
          : 'rgba(71, 85, 105, 0.16)';
      ctx.stroke();
    });

    // Precision compass ticks around outer ring
    for (let deg = 0; deg < 360; deg += 5) {
      const rad = (deg * Math.PI) / 180;
      const major = deg % 30 === 0;
      const r0 = size * (major ? 0.415 : 0.43);
      const r1 = size * 0.44;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rad) * r0, cy + Math.sin(rad) * r0);
      ctx.lineTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
      ctx.lineWidth = major ? 1.5 : 0.8;
      ctx.strokeStyle = darkStudio
        ? major
          ? 'rgba(125, 211, 252, 0.42)'
          : 'rgba(148, 163, 184, 0.18)'
        : major
          ? 'rgba(0, 82, 163, 0.32)'
          : 'rgba(100, 116, 139, 0.18)';
      ctx.stroke();
    }

    // Subtle cardinal axis crosshairs
    ctx.lineWidth = 1;
    ctx.strokeStyle = darkStudio ? 'rgba(125, 211, 252, 0.14)' : 'rgba(0, 82, 163, 0.12)';
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.46, cy);
    ctx.lineTo(cx + size * 0.46, cy);
    ctx.moveTo(cx, cy - size * 0.46);
    ctx.lineTo(cx, cy + size * 0.46);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

