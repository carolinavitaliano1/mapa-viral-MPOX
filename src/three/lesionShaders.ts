import * as THREE from 'three';

export type SkinViewMode = 'anatomia' | 'fases_lesao';

export type LesionPhaseId = 'macula' | 'papula' | 'vesicula' | 'pustula' | 'crosta';

export interface LesionPhase3DSpec {
  id: LesionPhaseId;
  index: number;
  label: string;
  dayRange: string;
  colorHex: string;
  shortMorphology: string;
  clinicalNote: string;
  infectiousBadge: string;
}

export const LESION_PHASE_3D_SPECS: LesionPhase3DSpec[] = [
  {
    id: 'macula',
    index: 0,
    label: 'Mácula',
    dayRange: 'Dias 1–2',
    colorHex: '#DC4C64',
    shortMorphology: 'Mancha plana avermelhada (sem relevo)',
    clinicalNote:
      'Vasodilatação capilar na derme papilar sem elevação perceptível da epiderme.',
    infectiousBadge: 'Transmissível',
  },
  {
    id: 'papula',
    index: 1,
    label: 'Pápula',
    dayRange: 'Dias 2–4',
    colorHex: '#B93848',
    shortMorphology: 'Elevação firme e sólida (2–5 mm)',
    clinicalNote:
      'Hiperplasia epidérmica com infiltrado inflamatório torna a lesão endurecida ao toque.',
    infectiousBadge: 'Transmissível',
  },
  {
    id: 'vesicula',
    index: 2,
    label: 'Vesícula',
    dayRange: 'Dias 4–6',
    colorHex: '#E09F3E',
    shortMorphology: 'Bolha tensa com líquido claro/seroso',
    clinicalNote:
      'Cavidade intraepidérmica profunda cheia de fluido translúcido rico em partículas MPXV.',
    infectiousBadge: 'Alta carga viral',
  },
  {
    id: 'pustula',
    index: 3,
    label: 'Pústula',
    dayRange: 'Dias 6–13',
    colorHex: '#D97706',
    shortMorphology: 'Cúpula amarelada com umbilicação central',
    clinicalNote:
      'Infiltrado neutrofílico denso e depressão central característica ("covinha") dos poxvírus.',
    infectiousBadge: 'Alta carga viral',
  },
  {
    id: 'crosta',
    index: 4,
    label: 'Crosta',
    dayRange: 'Dias 14–28',
    colorHex: '#7C3F1D',
    shortMorphology: 'Casquinha seca aderida em cicatrização',
    clinicalNote:
      'Exsudato ressecado sobre pele em reepitelização; isolamento segue até queda total das crostas.',
    infectiousBadge: 'Até queda total',
  },
];

/**
 * Parametric radial grid geometry in XY plane (radius 0..1) whose Z height is
 * dynamically sculpted by the vertex shader according to clinical lesion phase.
 * uv.x stores normalized radial distance r in [0, 1]; uv.y stores angle / 2PI.
 */
export function createMorphableLesionDomeGeometry(
  radialRings = 16,
  angularSegments = 24
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= radialRings; i++) {
    const r = i / radialRings;
    for (let j = 0; j <= angularSegments; j++) {
      const v = j / angularSegments;
      const theta = v * Math.PI * 2;
      positions.push(Math.cos(theta) * r, Math.sin(theta) * r, 0);
      uvs.push(r, v);
    }
  }

  const stride = angularSegments + 1;
  for (let i = 0; i < radialRings; i++) {
    for (let j = 0; j < angularSegments; j++) {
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
 * Custom GLSL ShaderMaterial for 3D morphing Mpox cutaneous lesions (InstancedMesh).
 * Smoothly transitions geometry elevation, central umbilication, fluid translucency,
 * purulent opacity, erythema collar, and dry crust roughness across uPhase (0.0 -> 4.0).
 */
export function createLesionDomeShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPhase: { value: 3.0 },
      uTime: { value: 0.0 },
      uOpacity: { value: 1.0 },
      uHighlight: { value: 0.0 },
    },
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    vertexShader: /* glsl */ `
      uniform float uPhase;
      uniform float uTime;

      varying float vRadius;
      varying float vAngle;
      varying float vHeight;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vSeed;

      float heightAt(float r, float p) {
        // Phase weights: 0=Macule, 1=Papule, 2=Vesicle, 3=Pustule, 4=Crust
        float wMac = 1.0 - smoothstep(0.0, 1.0, p);
        float wPap = smoothstep(0.0, 1.0, p) * (1.0 - smoothstep(1.0, 2.0, p));
        float wVes = smoothstep(1.0, 2.0, p) * (1.0 - smoothstep(2.0, 3.0, p));
        float wPus = smoothstep(2.0, 3.0, p) * (1.0 - smoothstep(3.0, 4.0, p));
        float wCru = smoothstep(3.0, 4.0, p);

        // Smooth bell profile tapering to 0 at r = 0.72 (outer 0.72..1.0 is erythema halo)
        float dome = pow(max(0.0, 1.0 - smoothstep(0.0, 0.72, r)), 1.35);
        float broadDome = pow(max(0.0, 1.0 - smoothstep(0.0, 0.78, r)), 1.15);

        // Macule: completely flat erythematous disc
        float hMac = 0.04 * dome;

        // Papule: firm raised solid nodule
        float hPap = 0.42 * dome;

        // Vesicle: tense rounded fluid blister
        float hVes = 0.68 * broadDome;

        // Pustule: elevated firm dome with classic central umbilication crater
        float crater = exp(-r * r * 26.0);
        float hPus = 0.78 * broadDome - 0.34 * crater;

        // Crust: flattened, slightly irregular dried scab
        float scabPlateau = 0.34 * pow(max(0.0, 1.0 - smoothstep(0.0, 0.65, r)), 0.85);
        float hCru = scabPlateau - 0.05 * crater;

        return max(0.015, wMac * hMac + wPap * hPap + wVes * hVes + wPus * hPus + wCru * hCru);
      }

      void main() {
        float r = uv.x;
        float theta = uv.y * 6.2831853;
        vRadius = r;
        vAngle = theta;

        // Extract deterministic per-instance seed from instanceMatrix translation
        vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float seed = fract(sin(dot(instOrigin, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        vSeed = seed;

        // Slight organic asymmetry & micro-irregularity for crust/pustule realism
        float organic = 1.0 + 0.08 * sin(theta * 3.0 + seed * 6.28) * smoothstep(0.2, 0.7, r);
        float rEff = clamp(r / organic, 0.0, 1.0);

        float h = heightAt(rEff, uPhase);
        // Subtle physiological vascular pulse on active inflammatory phases (Papule..Pustule)
        float pulseMask = smoothstep(0.5, 1.5, uPhase) * (1.0 - smoothstep(3.2, 4.0, uPhase));
        h *= 1.0 + 0.03 * sin(uTime * 2.1 + seed * 6.28) * pulseMask;

        // Finite-difference local normal from analytic height profile
        float eps = 0.025;
        float hNext = heightAt(min(1.0, rEff + eps), uPhase);
        float dhdr = (hNext - h) / eps;
        vec3 localNormal = normalize(vec3(-dhdr * cos(theta), -dhdr * sin(theta), 1.0));

        vec3 displaced = vec3(position.x, position.y, h);
        vHeight = h;

        mat4 instMV = modelViewMatrix * instanceMatrix;
        vec4 mvPosition = instMV * vec4(displaced, 1.0);
        vViewPos = mvPosition.xyz;
        vNormalView = normalize(mat3(instMV) * localNormal);

        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPhase;
      uniform float uOpacity;
      uniform float uHighlight;

      varying float vRadius;
      varying float vAngle;
      varying float vHeight;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vSeed;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        float r = vRadius;
        float p = uPhase;

        float wMac = 1.0 - smoothstep(0.0, 1.0, p);
        float wPap = smoothstep(0.0, 1.0, p) * (1.0 - smoothstep(1.0, 2.0, p));
        float wVes = smoothstep(1.0, 2.0, p) * (1.0 - smoothstep(2.0, 3.0, p));
        float wPus = smoothstep(2.0, 3.0, p) * (1.0 - smoothstep(3.0, 4.0, p));
        float wCru = smoothstep(3.0, 4.0, p);

        vec3 N = normalize(vNormalView);
        vec3 V = normalize(-vViewPos);
        vec3 L1 = normalize(vec3(0.45, 0.72, 0.55));
        vec3 L2 = normalize(vec3(-0.6, 0.3, 0.5));
        float diff = max(dot(N, L1), 0.0) * 0.78 + max(dot(N, L2), 0.0) * 0.25 + 0.26;
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);
        vec3 H = normalize(L1 + V);
        float specSharp = pow(max(dot(N, H), 0.0), 42.0);
        float specSoft = pow(max(dot(N, H), 0.0), 14.0);

        // Organic grain for crust & inflamed skin
        float grain = hash21(vec2(cos(vAngle) * r * 18.0 + vSeed * 10.0, sin(vAngle) * r * 18.0));

        // 1. MACULE: Flat rose-red vasodilated skin spot fading outward
        vec3 colMac = mix(vec3(0.84, 0.24, 0.34), vec3(0.92, 0.48, 0.54), smoothstep(0.15, 0.85, r));

        // 2. PAPULE: Firm deep rose-crimson raised nodule
        vec3 colPap = mix(vec3(0.76, 0.19, 0.27), vec3(0.86, 0.36, 0.42), smoothstep(0.25, 0.8, r));

        // 3. VESICLE: Erythematous base ring + glistening translucent pale serous dome
        vec3 vesFluid = mix(vec3(0.99, 0.94, 0.84), vec3(0.94, 0.78, 0.56), smoothstep(0.0, 0.58, r));
        vec3 vesRing = vec3(0.82, 0.23, 0.29);
        vec3 colVes = mix(vesFluid, vesRing, smoothstep(0.50, 0.74, r));

        // 4. PUSTULE: Opaque creamy-yellow dome + dark amber central umbilication + red halo
        vec3 pusDimple = vec3(0.46, 0.15, 0.08);
        vec3 pusWall = vec3(0.95, 0.88, 0.62);
        vec3 pusHalo = vec3(0.82, 0.21, 0.24);
        vec3 colPus = mix(pusDimple, pusWall, smoothstep(0.08, 0.26, r));
        colPus = mix(colPus, pusHalo, smoothstep(0.56, 0.78, r));

        // 5. CRUST: Dark brown dry scab with rough textured edge + fading rosy border
        vec3 cruCore = mix(vec3(0.32, 0.15, 0.08), vec3(0.49, 0.26, 0.13), grain * 0.65 + r * 0.35);
        vec3 cruBorder = vec3(0.76, 0.48, 0.44);
        vec3 colCru = mix(cruCore, cruBorder, smoothstep(0.52, 0.76, r));

        vec3 baseColor =
          wMac * colMac +
          wPap * colPap +
          wVes * colVes +
          wPus * colPus +
          wCru * colCru;

        // Phase-specific lighting & specular gloss
        float specWeight = wVes * 0.95 + wPus * 0.35 + wPap * 0.15;
        float spec = (wVes * specSharp * 0.85 + specSoft * 0.25) * specWeight;
        vec3 litColor = baseColor * diff + vec3(1.0, 0.97, 0.92) * spec;

        // Translucent fluid Fresnel sheen for Vesicle
        litColor += vec3(1.0, 0.95, 0.86) * fresnel * (wVes * 0.45 + wPus * 0.12);

        // Selection / hover lift
        litColor = mix(litColor, vec3(1.0), uHighlight);

        // Soft radial alpha mask so erythema halo blends seamlessly into skin surface
        float outerFade = 1.0 - smoothstep(0.68, 1.0, r);
        float haloAlpha = mix(0.82, 0.98, 1.0 - smoothstep(0.0, 0.66, r));
        float macSoft = mix(0.76, 0.98, 1.0 - wMac * 0.24);
        float alpha = outerFade * haloAlpha * macSoft * uOpacity;

        if (alpha < 0.02) discard;
        gl_FragColor = vec4(litColor, alpha);
      }
    `,
  });
}

/**
 * Unified Medical-Grade GLSL Shader for the sculpted MakeHuman anatomical body mesh.
 * - When uSkinMode = 0.0 (Anatomical Mode): Renders a clean, BioDigital/Complete Anatomy style
 *   luminous medical-glass Fresnel shell (crystal-clear center revealing internal organs, sculpted
 *   silky rim highlights tracing clavicles, jaw, ribcage, limbs, and fingers).
 * - When uSkinMode = 1.0 (Skin Lesion Phase Mode): Smoothly transitions into a realistic
 *   studio subsurface-scattering dermatological skin surface with subtle phase-driven erythema flush.
 */
export function createAnatomicalBodyShellShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSkinMode: { value: 0.0 },
      uPhase: { value: 3.0 },
      uTime: { value: 0.0 },
      uOpacityScale: { value: 1.0 },
      uDarkStudio: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = mvPosition.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uSkinMode;
      uniform float uPhase;
      uniform float uTime;
      uniform float uOpacityScale;
      uniform float uDarkStudio;

      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      float flushField(vec3 p) {
        float f = sin(p.x * 13.0 + p.y * 7.5) * cos(p.y * 11.0 - p.z * 10.0);
        float g = sin(p.z * 15.0 + p.x * 8.5 + p.y * 4.0);
        return clamp((f * 0.5 + g * 0.5) * 0.5 + 0.5, 0.0, 1.0);
      }

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(-vViewPos);

        // 3-point clinical studio lighting in view space
        vec3 Lkey = normalize(vec3(0.42, 0.68, 0.60));
        vec3 Lfill = normalize(vec3(-0.68, 0.25, 0.48));
        vec3 Lrim = normalize(vec3(-0.22, 0.50, -0.82));

        float ndlKey = dot(N, Lkey);
        float ndlFill = max(dot(N, Lfill), 0.0);
        float ndlRim = max(dot(N, Lrim), 0.0);

        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.15);
        float sharpRim = pow(1.0 - ndv, 3.8);

        vec3 Hkey = normalize(Lkey + V);
        float spec = pow(max(dot(N, Hkey), 0.0), 40.0);

        // -----------------------------------------------------------------
        // 1. MEDICAL GLASS ANATOMY LOOK (uSkinMode = 0.0)
        // Adaptive contrast for Dark Medical Studio vs Light Clinical Studio
        // -----------------------------------------------------------------
        float glassDiff = max(ndlKey, 0.0) * 0.56 + ndlFill * 0.26 + 0.28;

        // Dark studio: luminous ice-cyan / porcelain holographic medical glass
        vec3 darkGlassCore = vec3(0.45, 0.68, 0.88) * glassDiff;
        vec3 darkGlassEdge = vec3(0.52, 0.84, 1.00);
        vec3 darkGlassCol = mix(darkGlassCore, darkGlassEdge, fresnel * 0.82);
        darkGlassCol += vec3(0.92, 0.98, 1.0) * (spec * 0.45 + sharpRim * 0.52);
        float darkGlassAlpha = clamp(0.08 + fresnel * 0.58 + sharpRim * 0.24 + spec * 0.16, 0.0, 0.84);

        // Light studio: crisp deep-sapphire sculpted contour glass
        vec3 lightGlassCore = vec3(0.68, 0.80, 0.92) * glassDiff;
        vec3 lightGlassEdge = vec3(0.14, 0.36, 0.64);
        vec3 lightGlassCol = mix(lightGlassCore, lightGlassEdge, fresnel * 0.78);
        lightGlassCol += vec3(0.96, 0.99, 1.0) * (spec * 0.35 + sharpRim * 0.28);
        float lightGlassAlpha = clamp(0.12 + fresnel * 0.58 + spec * 0.14, 0.0, 0.78);

        vec3 glassCol = mix(lightGlassCol, darkGlassCol, uDarkStudio);
        float glassAlpha = mix(lightGlassAlpha, darkGlassAlpha, uDarkStudio);

        // -----------------------------------------------------------------
        // 2. CLINICAL SUBSURFACE SKIN LOOK (uSkinMode = 1.0)
        // -----------------------------------------------------------------
        float wrapDiff = clamp((ndlKey + 0.44) / 1.44, 0.0, 1.0);
        float sssBand = smoothstep(-0.25, 0.38, ndlKey) * (1.0 - smoothstep(0.22, 0.85, ndlKey));

        vec3 baseSkin = vec3(0.90, 0.75, 0.66);
        vec3 shadowSkin = vec3(0.54, 0.38, 0.34);
        vec3 sssTint = vec3(0.92, 0.46, 0.38);

        float pattern = flushField(vLocalPos);
        float erythemaBand = smoothstep(0.58, 0.90, pattern);
        float inflIntensity = 1.0 - smoothstep(3.1, 4.0, uPhase) * 0.58;
        vec3 erythemaColor = mix(vec3(0.86, 0.34, 0.39), vec3(0.78, 0.42, 0.31), smoothstep(2.0, 4.0, uPhase));

        vec3 skinAlbedo = mix(baseSkin, erythemaColor, erythemaBand * 0.24 * inflIntensity);
        vec3 skinCol = mix(shadowSkin, skinAlbedo, wrapDiff * 0.84 + 0.16);
        skinCol += sssTint * sssBand * 0.16;
        skinCol += vec3(0.72, 0.84, 0.98) * ndlFill * 0.14;
        skinCol += vec3(0.96, 0.90, 0.86) * (spec * 0.16 + fresnel * 0.20 + ndlRim * 0.12);
        float skinAlpha = clamp(0.88 + fresnel * 0.12, 0.0, 0.98);

        vec3 finalCol = mix(glassCol, skinCol, uSkinMode);
        float finalAlpha = mix(glassAlpha, skinAlpha, uSkinMode) * uOpacityScale;

        if (finalAlpha < 0.008) discard;
        gl_FragColor = vec4(finalCol, finalAlpha);
      }
    `,
  });
}

