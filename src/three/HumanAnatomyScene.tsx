import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import {
  ANATOMY_REGIONS,
  AnatomyLayerId,
  AnatomyRegionId,
  CAMERA_PRESETS,
  CameraPresetId,
  InspectionMode,
} from '../data/anatomyAtlasData';
import {
  createAnatomyShadowTexture,
  createBeanLymphNodeGeometry,
  createSculptedBrainHemisphereGeometry,
  createSculptedLungGeometry,
  createStudioPlinthTexture,
} from './anatomyGeometry';
import {
  createAnatomicalBodyShellShaderMaterial,
  createLesionDomeShaderMaterial,
  createMorphableLesionDomeGeometry,
  SkinViewMode,
} from './lesionShaders';
import {
  createMedicalOrganMaterial,
  createOcularIrisTexture,
  createOcularScleraTexture,
} from './medicalMaterials';

export interface ActivePlanesState {
  sagital: boolean;
  frontal: boolean;
  transversal: boolean;
}

export type LayerDissectionState = Record<
  AnatomyLayerId,
  { visible: boolean; opacity: number }
>;

export interface HumanAnatomySceneProps {
  selectedId: AnatomyRegionId | null;
  onSelectRegion: (id: AnatomyRegionId) => void;
  visibility: Record<AnatomyRegionId, boolean>;
  layerStates: LayerDissectionState;
  inspectionMode: InspectionMode;
  activePlanes: ActivePlanesState;
  skinViewMode: SkinViewMode;
  lesionPhaseValue: number;
  skinFocusTrigger?: number;
  explodeTarget: number;
  autoRotate: boolean;
  showLabels: boolean;
  studioTheme: 'dark' | 'light';
  cameraPreset: CameraPresetId;
  cameraPresetTrigger: number;
  cameraResetTrigger: number;
  focusTrigger: number;
  leftPanelOpen?: boolean;
  rightDrawerOpen?: boolean;
}

interface HoverTooltipState {
  name: string;
  colorHex: string;
  x: number;
  y: number;
}

interface LesionAnchor {
  pos: [number, number, number];
  normal: [number, number, number];
  radius: number;
}

interface LimbSegmentConfig {
  id: string;
  rawStart: THREE.Vector3;
  rawEnd: THREE.Vector3;
  rawForward: THREE.Vector3;
  targetStart: THREE.Vector3;
  targetEnd: THREE.Vector3;
  targetForward: THREE.Vector3;
  crossScale: number;
}

const INITIAL_CAMERA_POS = new THREE.Vector3(0.42, 0.56, 4.35);
const INITIAL_TARGET = new THREE.Vector3(0, 0.22, 0.04);

// Pre-allocated scratch math objects (zero GC inside animation loop)
const _worldPos = new THREE.Vector3();
const _explodeVec = new THREE.Vector3();
const _bodyCenterProj = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _toAnchor = new THREE.Vector3();
const _highlightTint = new THREE.Color('#FFFFFF');

// Exact surface-sampled anchors & outward normals from MakeHuman CC0 human_anatomy_body.glb
const PRIMARY_LESION_ANCHORS: LesionAnchor[] = [
  { pos: [-0.6761, 0.7375, 0.1523], normal: [0.324, 0.49, 0.809], radius: 0.029 },
  { pos: [-0.747, 0.6609, 0.2297], normal: [0.321, 0.582, 0.747], radius: 0.031 },
  { pos: [-0.7925, 0.6398, 0.2624], normal: [-0.032, 0.773, 0.634], radius: 0.029 },
  { pos: [-0.8355, 0.5797, 0.3385], normal: [0.189, 0.714, 0.674], radius: 0.027 },
  { pos: [-0.8704, 0.4635, 0.3829], normal: [0.636, -0.756, 0.152], radius: 0.025 },
  { pos: [0.8704, 0.4635, 0.3829], normal: [-0.636, -0.756, 0.152], radius: 0.025 },
];

const FULL_BODY_LESION_ANCHORS: LesionAnchor[] = [
  { pos: [-0.0923, 1.4853, 0.2449], normal: [-0.53, 0.235, 0.815], radius: 0.023 },
  { pos: [0.0968, 1.4788, 0.2431], normal: [0.615, 0.157, 0.773], radius: 0.024 },
  { pos: [-0.0336, 1.629, 0.2666], normal: [-0.276, 0.301, 0.913], radius: 0.022 },
  { pos: [0.0595, 1.3747, 0.2563], normal: [0.434, -0.18, 0.883], radius: 0.021 },
  { pos: [-0.1581, 0.8823, 0.2685], normal: [-0.115, 0.424, 0.898], radius: 0.031 },
  { pos: [0.1606, 0.8629, 0.277], normal: [0.16, 0.398, 0.904], radius: 0.03 },
  { pos: [-0.03, 0.7434, 0.2966], normal: [0.004, 0.178, 0.984], radius: 0.029 },
  { pos: [0.1781, 0.647, 0.2445], normal: [0.622, -0.063, 0.781], radius: 0.028 },
  { pos: [-0.0966, 0.4869, 0.2573], normal: [-0.242, -0.121, 0.963], radius: 0.03 },
  { pos: [0.1076, 0.3729, 0.2486], normal: [0.321, -0.01, 0.947], radius: 0.028 },
  { pos: [0.0, 0.5887, 0.2826], normal: [0.0, -0.2, 0.98], radius: 0.027 },
  { pos: [-0.4896, 0.9456, 0.0886], normal: [-0.113, 0.098, 0.989], radius: 0.029 },
  { pos: [-0.5779, 0.8265, 0.0894], normal: [-0.026, -0.037, 0.999], radius: 0.028 },
  { pos: [0.462, 0.934, 0.0853], normal: [-0.245, -0.184, 0.952], radius: 0.029 },
  { pos: [0.6761, 0.7375, 0.1523], normal: [-0.324, 0.49, 0.809], radius: 0.03 },
  { pos: [0.7766, 0.6323, 0.2663], normal: [-0.314, 0.614, 0.724], radius: 0.029 },
  { pos: [0.8245, 0.5716, 0.3371], normal: [-0.528, 0.388, 0.756], radius: 0.027 },
  { pos: [-0.2336, -0.2818, 0.192], normal: [0.312, -0.076, 0.947], radius: 0.03 },
  { pos: [0.2454, -0.3557, 0.189], normal: [-0.267, -0.101, 0.958], radius: 0.029 },
  { pos: [-0.3739, -0.9241, 0.0812], normal: [0.108, -0.133, 0.985], radius: 0.028 },
  { pos: [0.3892, -1.0575, 0.06], normal: [-0.214, -0.163, 0.963], radius: 0.027 },
  { pos: [-0.41, -1.2409, 0.0417], normal: [0.357, -0.083, 0.931], radius: 0.026 },
];

/**
 * Multi-tier resilient WebGLRenderer creation: avoids creating any throwaway probe canvas
 * that could trigger browser context limits on Windows/Chrome, falls back cleanly across
 * powerPreference and explicit WebGL2/WebGL1 contexts before reporting unavailability.
 */
function createSafeWebGLRenderer(): {
  renderer: THREE.WebGLRenderer | null;
  isSoftwareGl: boolean;
} {
  const attempts: Array<() => THREE.WebGLRenderer> = [
    () =>
      new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: false,
      }),
    () =>
      new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        powerPreference: 'low-power',
        failIfMajorPerformanceCaveat: false,
      }),
    () => {
      const canvas = document.createElement('canvas');
      const attrs: WebGLContextAttributes = {
        alpha: true,
        antialias: false,
        depth: true,
        stencil: false,
        failIfMajorPerformanceCaveat: false,
        powerPreference: 'default',
      };
      const ctx =
        (canvas.getContext('webgl2', attrs) as WebGL2RenderingContext | null) ||
        (canvas.getContext('webgl', attrs) as WebGLRenderingContext | null) ||
        (canvas.getContext('experimental-webgl', attrs) as WebGLRenderingContext | null);
      if (!ctx) throw new Error('No GL context');
      return new THREE.WebGLRenderer({
        canvas,
        context: ctx,
        antialias: false,
        alpha: true,
      });
    },
  ];

  for (const make of attempts) {
    try {
      const renderer = make();
      const gl = renderer.getContext();
      let isSoftwareGl = false;
      try {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        isSoftwareGl = false;
      }
      return { renderer, isSoftwareGl };
    } catch {
      // Try next fallback tier cleanly
    }
  }

  return { renderer: null, isSoftwareGl: true };
}

function classifySkeletonBone(name: string): string {
  const isLeft = name.startsWith('left-');
  const isRight = name.startsWith('right-');
  if (!isLeft && !isRight) return 'axial';
  const side = isLeft ? 'left' : 'right';
  if (
    name.includes('clavicle') ||
    name.includes('scapula') ||
    name.includes('hip-bone') ||
    name.includes('rib') ||
    name.includes('costal')
  ) {
    return 'axial';
  }
  if (name.includes('humerus')) return `${side}_upper_arm`;
  if (
    name.includes('radius') ||
    name.includes('ulna') ||
    name.includes('scaphoid') ||
    name.includes('lunate') ||
    name.includes('triquetral') ||
    name.includes('pisiform') ||
    name.includes('trapezium') ||
    name.includes('trapezoid') ||
    name.includes('capitate') ||
    name.includes('hamate') ||
    name.includes('metacarpal') ||
    name.includes('finger') ||
    name.includes('thumb')
  ) {
    return `${side}_forearm`;
  }
  if (name.includes('femur') || name.includes('patella')) {
    return `${side}_thigh`;
  }
  if (
    name.includes('tibia') ||
    name.includes('fibula') ||
    name.includes('talus') ||
    name.includes('calcaneus') ||
    name.includes('navicular') ||
    name.includes('cuboid') ||
    name.includes('cuneiform') ||
    name.includes('metatarsal') ||
    name.includes('toe') ||
    name.includes('sesamoid')
  ) {
    return `${side}_shin`;
  }
  return 'axial';
}

function buildLimbSegmentBasis(axis: THREE.Vector3, forwardHint: THREE.Vector3): THREE.Matrix4 {
  const y = axis.clone().normalize();
  const z = forwardHint.clone().addScaledVector(y, -forwardHint.dot(y)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  const m = new THREE.Matrix4();
  m.makeBasis(x, y, z);
  return m;
}

function createAlignedLimbSegmentGroup(
  cfg: LimbSegmentConfig,
  meshes: THREE.Mesh[]
): THREE.Group {
  const rawVec = new THREE.Vector3().subVectors(cfg.rawEnd, cfg.rawStart);
  const tgtVec = new THREE.Vector3().subVectors(cfg.targetEnd, cfg.targetStart);
  const rawLen = Math.max(0.05, rawVec.length());
  const tgtLen = Math.max(0.05, tgtVec.length());
  const lenScale = tgtLen / rawLen;

  const rawBasis = buildLimbSegmentBasis(rawVec, cfg.rawForward);
  const rawBasisInv = rawBasis.clone().invert();
  const tgtBasis = buildLimbSegmentBasis(tgtVec, cfg.targetForward);

  const outerPivot = new THREE.Group();
  outerPivot.position.copy(cfg.targetStart);
  outerPivot.quaternion.setFromRotationMatrix(tgtBasis);

  const scaleGroup = new THREE.Group();
  scaleGroup.scale.set(cfg.crossScale, lenScale, cfg.crossScale);
  outerPivot.add(scaleGroup);

  const rawAlignGroup = new THREE.Group();
  rawAlignGroup.quaternion.setFromRotationMatrix(rawBasisInv);
  scaleGroup.add(rawAlignGroup);

  const offsetGroup = new THREE.Group();
  offsetGroup.position.copy(cfg.rawStart).negate();
  rawAlignGroup.add(offsetGroup);

  for (const m of meshes) {
    offsetGroup.add(m);
  }
  return outerPivot;
}

/**
 * Builds an anatomically curved muscular thoracic diaphragm dome separating the lungs/heart
 * from the abdominal cavity.
 */
function createDiaphragmDomeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.195, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.48);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    // Double-cupola profile (slightly higher right hepatic dome at -X, lower left dome at +X)
    const rightDome = Math.exp(-Math.pow((x + 0.085) / 0.09, 2)) * 0.022;
    const leftDome = Math.exp(-Math.pow((x - 0.085) / 0.09, 2)) * 0.012;
    y = y * 0.36 + rightDome + leftDome;
    pos.setXYZ(i, x * 1.04, y, z * 0.72);
  }
  geo.computeVertexNormals();
  return geo;
}

export const HumanAnatomyScene: React.FC<HumanAnatomySceneProps> = ({
  selectedId,
  onSelectRegion,
  visibility,
  layerStates,
  inspectionMode,
  activePlanes,
  skinViewMode,
  lesionPhaseValue,
  skinFocusTrigger = 0,
  explodeTarget,
  autoRotate,
  showLabels,
  studioTheme,
  cameraPreset,
  cameraPresetTrigger,
  cameraResetTrigger,
  focusTrigger,
  leftPanelOpen = true,
  rightDrawerOpen = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Partial<Record<AnatomyRegionId, HTMLButtonElement | null>>>({});
  const lineRefs = useRef<Partial<Record<AnatomyRegionId, SVGPolylineElement | null>>>({});
  const pinRefs = useRef<Partial<Record<AnatomyRegionId, SVGCircleElement | null>>>({});

  const [hoverTooltip, setHoverTooltip] = useState<HoverTooltipState | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [retrySeed, setRetrySeed] = useState<number>(0);
  const [modelLoading, setModelLoading] = useState<boolean>(true);

  const selectedIdRef = useRef<AnatomyRegionId | null>(selectedId);
  selectedIdRef.current = selectedId;

  const onSelectRef = useRef(onSelectRegion);
  onSelectRef.current = onSelectRegion;

  const visibilityRef = useRef(visibility);
  visibilityRef.current = visibility;

  const layerStatesRef = useRef(layerStates);
  layerStatesRef.current = layerStates;

  const inspectionModeRef = useRef<InspectionMode>(inspectionMode);
  inspectionModeRef.current = inspectionMode;

  const activePlanesRef = useRef(activePlanes);
  activePlanesRef.current = activePlanes;

  const skinViewModeRef = useRef<SkinViewMode>(skinViewMode);
  skinViewModeRef.current = skinViewMode;

  const lesionPhaseRef = useRef<number>(lesionPhaseValue);
  lesionPhaseRef.current = lesionPhaseValue;

  const explodeTargetRef = useRef(explodeTarget);
  explodeTargetRef.current = explodeTarget;

  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;

  const studioThemeRef = useRef<'dark' | 'light'>(studioTheme);
  studioThemeRef.current = studioTheme;

  const leftPanelOpenRef = useRef<boolean>(leftPanelOpen);
  leftPanelOpenRef.current = leftPanelOpen;

  const rightDrawerOpenRef = useRef<boolean>(rightDrawerOpen);
  rightDrawerOpenRef.current = rightDrawerOpen;

  const triggerResetRef = useRef<(() => void) | null>(null);
  const triggerFocusRef = useRef<((id: AnatomyRegionId | null) => void) | null>(null);
  const triggerSkinFocusRef = useRef<(() => void) | null>(null);
  const triggerCameraPresetRef = useRef<((preset: CameraPresetId) => void) | null>(null);
  const syncSceneFlagsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (cameraResetTrigger > 0) {
      triggerResetRef.current?.();
    }
  }, [cameraResetTrigger]);

  useEffect(() => {
    if (cameraPresetTrigger > 0) {
      triggerCameraPresetRef.current?.(cameraPreset);
    }
  }, [cameraPresetTrigger, cameraPreset]);

  useEffect(() => {
    if (focusTrigger > 0) {
      triggerFocusRef.current?.(selectedId);
    }
  }, [focusTrigger, selectedId]);

  useEffect(() => {
    if (skinFocusTrigger > 0) {
      triggerSkinFocusRef.current?.();
    }
  }, [skinFocusTrigger]);

  useEffect(() => {
    syncSceneFlagsRef.current?.();
  }, [
    visibility,
    layerStates,
    inspectionMode,
    selectedId,
    activePlanes,
    skinViewMode,
    studioTheme,
  ]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { renderer, isSoftwareGl } = createSafeWebGLRenderer();
    if (!renderer) {
      setModelLoading(false);
      setWebglError('WebGL desativado ou sem contexto gráfico disponível neste navegador.');
      return;
    }
    setWebglError(null);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'grab';
    container.appendChild(renderer.domElement);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglError('Contexto WebGL temporariamente interrompido.');
    };
    const onContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.copy(INITIAL_CAMERA_POS);

    // Rich Studio IBL environment map for wet serosal clearcoat & cornea reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.62;
    pmremGenerator.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.minDistance = 0.95;
    controls.maxDistance = 8.4;
    controls.autoRotate = autoRotateRef.current && !isSoftwareGl;
    controls.autoRotateSpeed = 0.36;
    controls.target.copy(INITIAL_TARGET);

    // 3-Point Medical Museum Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xf8fbff, 0xcbd5e1, 1.12);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff9f2, 1.58);
    keyLight.position.set(4.0, 6.4, 5.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 18;
      keyLight.shadow.camera.left = -2.6;
      keyLight.shadow.camera.right = 2.6;
      keyLight.shadow.camera.top = 2.8;
      keyLight.shadow.camera.bottom = -2.8;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.86);
    fillLight.position.set(-4.8, 2.8, 3.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xe2e8f0, 0.85);
    rimLight.position.set(-2.0, 4.4, -5.4);
    scene.add(rimLight);

    const geometriesToDispose: THREE.BufferGeometry[] = [];
    const materialsToDispose: THREE.Material[] = [];
    const texturesToDispose: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      if (!geometriesToDispose.includes(g)) geometriesToDispose.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      if (!materialsToDispose.includes(m)) materialsToDispose.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      if (!texturesToDispose.includes(t)) texturesToDispose.push(t);
      return t;
    };

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // =========================================================================
    // GROUNDING CLINICAL STUDIO CALIBRATION PLINTH & CONTACT SHADOW (y = -1.60)
    // =========================================================================
    const shadowTex = trackTex(createAnatomyShadowTexture());
    const shadowGeo = trackGeo(new THREE.PlaneGeometry(2.65, 2.65));
    const shadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      })
    );
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -1.605;
    scene.add(contactShadow);

    const darkPlinthTex = trackTex(createStudioPlinthTexture(true));
    const lightPlinthTex = trackTex(createStudioPlinthTexture(false));
    darkPlinthTex.anisotropy = Math.min(4, maxAniso);
    lightPlinthTex.anisotropy = Math.min(4, maxAniso);

    const plinthMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: studioThemeRef.current === 'dark' ? darkPlinthTex : lightPlinthTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.94,
      })
    );
    const plinthDisc = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.18, 2.18)), plinthMat);
    plinthDisc.rotation.x = -Math.PI / 2;
    plinthDisc.position.y = -1.598;
    scene.add(plinthDisc);

    // =========================================================================
    // ROOT ANATOMY FIGURE GROUP
    // =========================================================================
    const anatomyRoot = new THREE.Group();
    scene.add(anatomyRoot);

    const regionGroups: Partial<Record<AnatomyRegionId, THREE.Group>> = {};
    const regionMaterials: Partial<Record<AnatomyRegionId, THREE.MeshStandardMaterial[]>> = {};

    const registerMat = <T extends THREE.MeshStandardMaterial>(mat: T, baseOpacity = 1.0): T => {
      if (!mat.userData.baseColor) mat.userData.baseColor = mat.color.clone();
      if (mat.userData.baseOpacity == null) mat.userData.baseOpacity = baseOpacity;
      if (mat.userData.baseTransparent == null) mat.userData.baseTransparent = mat.transparent;
      trackMat(mat);
      return mat;
    };

    const registerRegionMesh = (mesh: THREE.Object3D, id: AnatomyRegionId, castShadow = true) => {
      mesh.userData.regionId = id;
      mesh.layers.enable(1);
      if (castShadow && !isSoftwareGl && (mesh as THREE.Mesh).isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      if (!regionMaterials[id]) regionMaterials[id] = [];
      const mat = (mesh as THREE.Mesh).material;
      if (mat && !Array.isArray(mat) && mat instanceof THREE.MeshStandardMaterial) {
        registerMat(mat, mat.userData.baseOpacity ?? mat.opacity ?? 1.0);
        if (!regionMaterials[id]!.includes(mat)) {
          regionMaterials[id]!.push(mat);
        }
      }
    };

    // =========================================================================
    // 0. OUTER SKIN ENVELOPE (MakeHuman CC0 GLB)
    // =========================================================================
    const bodyShellGroup = new THREE.Group();
    const bodyShellMat = trackMat(createAnatomicalBodyShellShaderMaterial());
    bodyShellMat.depthFunc = THREE.LessEqualDepth;
    const depthPrepassMat = trackMat(
      new THREE.MeshBasicMaterial({
        colorWrite: false,
        depthWrite: true,
        transparent: true,
        side: THREE.FrontSide,
      })
    );
    anatomyRoot.add(bodyShellGroup);

    // =========================================================================
    // 0B. FULL HUMAN SKELETON LAYER (BodyParts3D 242 Bones with Periosteum Material)
    // =========================================================================
    const skeletonGroup = new THREE.Group();
    const corticalBoneMat = registerMat(
      createMedicalOrganMaterial('bone', {
        color: '#EAE2CE',
        roughness: 0.54,
        metalness: 0.03,
        sheen: 0.16,
        sheenColor: '#FFFBEB',
      }),
      1.0
    );
    const cartilageMat = registerMat(
      createMedicalOrganMaterial('cartilage', {
        color: '#A5C2D7',
        roughness: 0.34,
        metalness: 0.04,
        clearcoat: 0.36,
        clearcoatRoughness: 0.25,
        transparent: true,
        opacity: 0.88,
      }),
      0.88
    );

    const skeletonPlaceholder = new THREE.Group();
    const vertPhGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.034, 0.036, 12));
    const vertPhInst = new THREE.InstancedMesh(vertPhGeo, corticalBoneMat, 18);
    const spDummy = new THREE.Object3D();
    for (let i = 0; i < 18; i++) {
      const t = i / 17;
      spDummy.position.set(0, THREE.MathUtils.lerp(0.24, 1.24, t), -0.045);
      spDummy.updateMatrix();
      vertPhInst.setMatrixAt(i, spDummy.matrix);
    }
    vertPhInst.instanceMatrix.needsUpdate = true;
    skeletonPlaceholder.add(vertPhInst);
    skeletonGroup.add(skeletonPlaceholder);
    anatomyRoot.add(skeletonGroup);

    const lymphNodeGeo = trackGeo(createBeanLymphNodeGeometry());

    // =========================================================================
    // 1. SNC — CT REAL BRAIN WITH 3D GYRI/SULCI & PIA MATER CLEARCOAT
    // =========================================================================
    const sncGroup = new THREE.Group();
    const brainMat = registerMat(
      createMedicalOrganMaterial('brain', {
        color: '#D88B9A',
        emissive: '#3F1220',
        emissiveIntensity: 0.12,
        roughness: 0.42,
        metalness: 0.03,
        clearcoat: 0.78,
        clearcoatRoughness: 0.22,
        sheen: 0.24,
        sheenColor: '#FECDD3',
      }),
      1.0
    );
    const stemMat = registerMat(
      createMedicalOrganMaterial('cartilage', {
        color: '#E6B7C1',
        emissive: '#3B1D26',
        emissiveIntensity: 0.08,
        roughness: 0.48,
        metalness: 0.03,
        clearcoat: 0.52,
        clearcoatRoughness: 0.3,
      }),
      1.0
    );
    const stemGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.015, 0.16, 18));
    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    stemMesh.position.set(0, 1.41, 0.015);
    stemMesh.rotation.x = 0.14;
    registerRegionMesh(stemMesh, 'snc');
    sncGroup.add(stemMesh);

    const sncFallbackGroup = new THREE.Group();
    const leftHemi = new THREE.Mesh(
      trackGeo(createSculptedBrainHemisphereGeometry('left')),
      brainMat
    );
    leftHemi.position.set(0.042, 1.565, 0.055);
    leftHemi.scale.setScalar(0.86);
    registerRegionMesh(leftHemi, 'snc');
    const rightHemi = new THREE.Mesh(
      trackGeo(createSculptedBrainHemisphereGeometry('right')),
      brainMat
    );
    rightHemi.position.set(-0.042, 1.565, 0.055);
    rightHemi.scale.setScalar(0.86);
    registerRegionMesh(rightHemi, 'snc');
    sncFallbackGroup.add(leftHemi, rightHemi);
    sncGroup.add(sncFallbackGroup);

    anatomyRoot.add(sncGroup);
    regionGroups.snc = sncGroup;

    // =========================================================================
    // 2. SISTEMA OCULAR (TEXTURED SCLERA, RADIAL IRIS, GLOSSY CORNEA & MUSCLES)
    // =========================================================================
    const ocularGroup = new THREE.Group();
    const scleraTex = trackTex(createOcularScleraTexture());
    const irisTex = trackTex(createOcularIrisTexture());
    const scleraMat = registerMat(
      new THREE.MeshPhysicalMaterial({
        map: scleraTex,
        roughness: 0.18,
        metalness: 0.02,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
      }),
      1.0
    );
    const irisMat = registerMat(
      new THREE.MeshPhysicalMaterial({
        map: irisTex,
        roughness: 0.24,
        metalness: 0.05,
        clearcoat: 0.65,
      }),
      1.0
    );
    const corneaMat = registerMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#E0F2FE'),
        roughness: 0.04,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.32,
      }),
      0.32
    );
    const opticNerveMat = registerMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#E8DCC8'),
        roughness: 0.55,
        metalness: 0.04,
      }),
      1.0
    );
    const eyeMuscleMat = registerMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#B24558'),
        roughness: 0.45,
        metalness: 0.04,
        clearcoat: 0.42,
      }),
      0.92
    );

    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.0265, 24, 18));
    const irisGeo = trackGeo(new THREE.CircleGeometry(0.0135, 24));
    const corneaGeo = trackGeo(
      new THREE.SphereGeometry(0.0155, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.46)
    );
    corneaGeo.rotateX(Math.PI / 2);
    const opticGeo = trackGeo(new THREE.CylinderGeometry(0.0068, 0.0075, 0.11, 12));
    opticGeo.rotateX(Math.PI / 2);
    const rectusGeo = trackGeo(new THREE.BoxGeometry(0.009, 0.0035, 0.068));

    for (const side of [-1, 1] as const) {
      const globe = new THREE.Mesh(eyeGeo, scleraMat);
      globe.position.set(side * 0.062, 1.517, 0.205);
      registerRegionMesh(globe, 'ocular');

      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.position.set(side * 0.062, 1.517, 0.2315);
      registerRegionMesh(iris, 'ocular', false);

      const cornea = new THREE.Mesh(corneaGeo, corneaMat);
      cornea.position.set(side * 0.062, 1.517, 0.223);
      registerRegionMesh(cornea, 'ocular', false);

      const nerve = new THREE.Mesh(opticGeo, opticNerveMat);
      nerve.position.set(side * 0.044, 1.512, 0.145);
      nerve.rotation.y = side * -0.26;
      registerRegionMesh(nerve, 'ocular');

      // Superior & lateral rectus extraocular muscle ribbons
      const supRectus = new THREE.Mesh(rectusGeo, eyeMuscleMat);
      supRectus.position.set(side * 0.056, 1.54, 0.175);
      supRectus.rotation.x = 0.18;
      registerRegionMesh(supRectus, 'ocular', false);

      const latRectus = new THREE.Mesh(rectusGeo, eyeMuscleMat);
      latRectus.position.set(side * 0.083, 1.517, 0.175);
      latRectus.rotation.z = Math.PI / 2;
      latRectus.rotation.y = side * -0.22;
      registerRegionMesh(latRectus, 'ocular', false);

      ocularGroup.add(globe, iris, cornea, nerve, supRectus, latRectus);
    }
    anatomyRoot.add(ocularGroup);
    regionGroups.ocular = ocularGroup;

    // =========================================================================
    // 3. TRATO RESPIRATÓRIO (LARINGE, ANÉIS TRAQUEAIS + 5 LOBOS PULMONARES CT)
    // =========================================================================
    const respGroup = new THREE.Group();
    const tracheaMat = registerMat(
      createMedicalOrganMaterial('trachea', {
        color: '#A3C0D8',
        emissive: '#0F2B46',
        emissiveIntensity: 0.12,
        roughness: 0.38,
        metalness: 0.04,
        clearcoat: 0.56,
        clearcoatRoughness: 0.24,
      }),
      1.0
    );
    const lungMat = registerMat(
      createMedicalOrganMaterial('lung', {
        color: '#D87587',
        emissive: '#4A1824',
        emissiveIntensity: 0.12,
        roughness: 0.46,
        metalness: 0.03,
        clearcoat: 0.68,
        clearcoatRoughness: 0.24,
        sheen: 0.26,
        sheenColor: '#FECDD3',
      }),
      1.0
    );

    // Sculpted Thyroid & Cricoid Laryngeal Cartilages
    const larynxGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.025, 0.072, 22));
    const larynxMesh = new THREE.Mesh(larynxGeo, tracheaMat);
    larynxMesh.position.set(0, 1.245, 0.086);
    registerRegionMesh(larynxMesh, 'respiratorio');

    const upperTracheaGeo = trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.25, 22));
    const upperTracheaMesh = new THREE.Mesh(upperTracheaGeo, tracheaMat);
    upperTracheaMesh.position.set(-0.008, 1.1, 0.088);
    registerRegionMesh(upperTracheaMesh, 'respiratorio');

    const ringGeo = trackGeo(new THREE.TorusGeometry(0.0235, 0.0046, 10, 22));
    ringGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const ring = new THREE.Mesh(ringGeo, cartilageMat);
      ring.position.set(-0.008, 0.965 + i * 0.031, 0.088);
      registerRegionMesh(ring, 'respiratorio', false);
      respGroup.add(ring);
    }
    respGroup.add(larynxMesh, upperTracheaMesh);

    // Sculpted fallback lungs until TotalSegmentator CT GLB finishes loading
    const lungsFallbackGroup = new THREE.Group();
    const rightLungFb = new THREE.Mesh(
      trackGeo(createSculptedLungGeometry('right').scale(0.84, 0.8, 0.8)),
      lungMat
    );
    rightLungFb.position.set(-0.115, 0.62, 0.075);
    registerRegionMesh(rightLungFb, 'respiratorio');
    const leftLungFb = new THREE.Mesh(
      trackGeo(createSculptedLungGeometry('left').scale(0.84, 0.8, 0.8)),
      lungMat
    );
    leftLungFb.position.set(0.115, 0.62, 0.075);
    registerRegionMesh(leftLungFb, 'respiratorio');
    lungsFallbackGroup.add(rightLungFb, leftLungFb);
    respGroup.add(lungsFallbackGroup);

    const ctLungsPivot = new THREE.Group();
    respGroup.add(ctLungsPivot);

    anatomyRoot.add(respGroup);
    regionGroups.respiratorio = respGroup;

    // =========================================================================
    // 3B. CARDIOVASCULAR + DIAPHRAGM THORACIC CONTEXT (inside 'orgaos')
    // =========================================================================
    const vascularContextGroup = new THREE.Group();
    const heartMat = registerMat(
      createMedicalOrganMaterial('heart', {
        color: '#AD2D40',
        emissive: '#3D0C18',
        emissiveIntensity: 0.12,
        roughness: 0.36,
        metalness: 0.04,
        clearcoat: 0.86,
        clearcoatRoughness: 0.18,
      }),
      0.98
    );
    const arteryMat = registerMat(
      createMedicalOrganMaterial('artery', {
        color: '#B83042',
        emissive: '#3A0A14',
        emissiveIntensity: 0.1,
        roughness: 0.4,
        metalness: 0.04,
        clearcoat: 0.56,
        clearcoatRoughness: 0.28,
        transparent: true,
        opacity: 0.92,
      }),
      0.92
    );
    const veinMat = registerMat(
      createMedicalOrganMaterial('vein', {
        color: '#2E6292',
        emissive: '#0B1F36',
        emissiveIntensity: 0.1,
        roughness: 0.4,
        metalness: 0.04,
        clearcoat: 0.56,
        clearcoatRoughness: 0.28,
        transparent: true,
        opacity: 0.92,
      }),
      0.92
    );
    const diaphragmMat = registerMat(
      createMedicalOrganMaterial('diaphragm', {
        color: '#B85460',
        roughness: 0.48,
        metalness: 0.03,
        clearcoat: 0.42,
        clearcoatRoughness: 0.32,
        transparent: true,
        opacity: 0.86,
      }),
      0.86
    );

    const diaphragmMesh = new THREE.Mesh(
      trackGeo(createDiaphragmDomeGeometry()),
      diaphragmMat
    );
    diaphragmMesh.material.side = THREE.DoubleSide;
    diaphragmMesh.position.set(0, 0.59, 0.075);
    diaphragmMesh.renderOrder = 1;

    const ctHeartPivot = new THREE.Group();
    const ctVesselsPivot = new THREE.Group();
    vascularContextGroup.add(diaphragmMesh, ctHeartPivot, ctVesselsPivot);
    anatomyRoot.add(vascularContextGroup);

    // =========================================================================
    // 4-5-7. LINFONODOS TWO-LAYER (CÓRTEX INTERNO + CÁPSULA BRILHANTE + VÁLVULAS)
    // =========================================================================
    const lymphCapsuleMat = registerMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#5EEAD4'),
        emissive: new THREE.Color('#0F766E'),
        emissiveIntensity: 0.18,
        roughness: 0.2,
        metalness: 0.04,
        clearcoat: 0.82,
        clearcoatRoughness: 0.16,
        transparent: true,
        opacity: 0.44,
      }),
      0.44
    );
    const lymphVesselMat = registerMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#5EEAD4'),
        emissive: new THREE.Color('#0F766E'),
        emissiveIntensity: 0.32,
        roughness: 0.34,
        metalness: 0.06,
        clearcoat: 0.5,
      }),
      0.94
    );
    const valveBeadGeo = trackGeo(new THREE.SphereGeometry(0.0082, 10, 8));
    valveBeadGeo.scale(1.0, 1.35, 1.0);

    const addLymphaticVesselWithValves = (
      parent: THREE.Group,
      points: THREE.Vector3[],
      regionId: AnatomyRegionId,
      valveMat: THREE.MeshStandardMaterial
    ) => {
      const curve = new THREE.CatmullRomCurve3(points);
      const vesselMesh = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(curve, 26, 0.0056, 8, false)),
        lymphVesselMat
      );
      registerRegionMesh(vesselMesh, regionId, false);
      parent.add(vesselMesh);

      for (const t of [0.22, 0.5, 0.78]) {
        const pt = curve.getPointAt(t);
        const bead = new THREE.Mesh(valveBeadGeo, valveMat);
        bead.position.copy(pt);
        registerRegionMesh(bead, regionId, false);
        parent.add(bead);
      }
    };

    const addTwoLayerLymphNode = (
      parent: THREE.Group,
      coords: [number, number, number],
      scale: number,
      coreMat: THREE.MeshStandardMaterial,
      regionId: AnatomyRegionId
    ) => {
      const core = new THREE.Mesh(lymphNodeGeo, coreMat);
      core.position.set(coords[0], coords[1], coords[2]);
      core.scale.setScalar(scale * 0.76);
      registerRegionMesh(core, regionId);

      const capsule = new THREE.Mesh(lymphNodeGeo, lymphCapsuleMat);
      capsule.position.set(coords[0], coords[1], coords[2]);
      capsule.scale.setScalar(scale * 1.05);
      registerRegionMesh(capsule, regionId, false);

      parent.add(core, capsule);
    };

    // 4. LINFONODOS CERVICAIS E SUBMANDIBULARES
    const cervicalGroup = new THREE.Group();
    const cervicalNodeMat = registerMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#0F766E'),
        emissive: new THREE.Color('#042F2E'),
        emissiveIntensity: 0.25,
        roughness: 0.36,
        metalness: 0.06,
      }),
      1.0
    );
    for (const side of [-1, 1] as const) {
      addLymphaticVesselWithValves(
        cervicalGroup,
        [
          new THREE.Vector3(side * 0.075, 1.35, 0.1),
          new THREE.Vector3(side * 0.088, 1.26, 0.06),
          new THREE.Vector3(side * 0.092, 1.17, 0.055),
          new THREE.Vector3(side * 0.135, 1.09, 0.07),
        ],
        'cervical',
        cervicalNodeMat
      );
      const nodeCoords: Array<[number, number, number]> = [
        [side * 0.072, 1.34, 0.105],
        [side * 0.092, 1.29, 0.072],
        [side * 0.09, 1.23, 0.058],
        [side * 0.095, 1.17, 0.056],
        [side * 0.105, 1.12, 0.065],
        [side * 0.145, 1.09, 0.075],
      ];
      for (const nc of nodeCoords) {
        addTwoLayerLymphNode(cervicalGroup, nc, 0.95, cervicalNodeMat, 'cervical');
      }
    }
    anatomyRoot.add(cervicalGroup);
    regionGroups.cervical = cervicalGroup;

    // 5. LINFONODOS AXILARES
    const axilarGroup = new THREE.Group();
    const axilarNodeMat = registerMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#0D9488'),
        emissive: new THREE.Color('#042F2E'),
        emissiveIntensity: 0.25,
        roughness: 0.36,
        metalness: 0.06,
      }),
      1.0
    );
    for (const side of [-1, 1] as const) {
      addLymphaticVesselWithValves(
        axilarGroup,
        [
          new THREE.Vector3(side * 0.15, 1.08, 0.075),
          new THREE.Vector3(side * 0.24, 1.03, 0.06),
          new THREE.Vector3(side * 0.31, 0.96, 0.045),
          new THREE.Vector3(side * 0.41, 0.89, 0.03),
        ],
        'axilar',
        axilarNodeMat
      );
      const axCoords: Array<[number, number, number]> = [
        [side * 0.26, 1.01, 0.065],
        [side * 0.3, 0.98, 0.048],
        [side * 0.33, 0.95, 0.06],
        [side * 0.29, 0.92, 0.042],
        [side * 0.34, 0.91, 0.04],
      ];
      for (const ac of axCoords) {
        addTwoLayerLymphNode(axilarGroup, ac, 1.02, axilarNodeMat, 'axilar');
      }
    }
    anatomyRoot.add(axilarGroup);
    regionGroups.axilar = axilarGroup;

    // =========================================================================
    // 6. SISTEMA TEGUMENTAR (PELE + 28 LESÕES 3D MORFÁVEIS EM SHADER GLSL)
    // =========================================================================
    const tegumentoGroup = new THREE.Group();
    const morphLesionGeo = trackGeo(createMorphableLesionDomeGeometry(16, 24));
    const primaryLesionMat = trackMat(createLesionDomeShaderMaterial());
    const progressionLesionMat = trackMat(createLesionDomeShaderMaterial());

    const buildLesionInstancedMesh = (
      anchors: LesionAnchor[],
      mat: THREE.ShaderMaterial
    ): THREE.InstancedMesh => {
      const inst = new THREE.InstancedMesh(morphLesionGeo, mat, anchors.length);
      const upZ = new THREE.Vector3(0, 0, 1);
      const normVec = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const mDummy = new THREE.Object3D();

      anchors.forEach((a, i) => {
        normVec.set(a.normal[0], a.normal[1], a.normal[2]).normalize();
        quat.setFromUnitVectors(upZ, normVec);
        mDummy.position.set(a.pos[0], a.pos[1], a.pos[2]);
        mDummy.quaternion.copy(quat);
        mDummy.scale.set(a.radius, a.radius, a.radius * 0.95);
        mDummy.updateMatrix();
        inst.setMatrixAt(i, mDummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.renderOrder = 5;
      inst.userData.regionId = 'tegumento';
      inst.layers.enable(1);
      return inst;
    };

    const primaryLesionsMesh = buildLesionInstancedMesh(PRIMARY_LESION_ANCHORS, primaryLesionMat);
    const progressionLesionsMesh = buildLesionInstancedMesh(
      FULL_BODY_LESION_ANCHORS,
      progressionLesionMat
    );
    progressionLesionsMesh.visible = false;

    tegumentoGroup.add(primaryLesionsMesh, progressionLesionsMesh);
    anatomyRoot.add(tegumentoGroup);
    regionGroups.tegumento = tegumentoGroup;

    // =========================================================================
    // 7. LINFONODOS INGUINAIS E DUCTO TORÁCICO
    // =========================================================================
    const inguinalGroup = new THREE.Group();
    const inguinalNodeMat = registerMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#047857'),
        emissive: new THREE.Color('#022C22'),
        emissiveIntensity: 0.24,
        roughness: 0.36,
        metalness: 0.06,
      }),
      1.0
    );

    addLymphaticVesselWithValves(
      inguinalGroup,
      [
        new THREE.Vector3(0, 1.05, 0.03),
        new THREE.Vector3(-0.012, 0.68, 0.04),
        new THREE.Vector3(0, 0.34, 0.07),
      ],
      'inguinal',
      inguinalNodeMat
    );

    for (const side of [-1, 1] as const) {
      addLymphaticVesselWithValves(
        inguinalGroup,
        [
          new THREE.Vector3(0, 0.34, 0.07),
          new THREE.Vector3(side * 0.11, 0.22, 0.12),
          new THREE.Vector3(side * 0.18, 0.11, 0.145),
          new THREE.Vector3(side * 0.22, -0.08, 0.12),
        ],
        'inguinal',
        inguinalNodeMat
      );

      const ingCoords: Array<[number, number, number]> = [
        [side * 0.11, 0.22, 0.135],
        [side * 0.16, 0.17, 0.15],
        [side * 0.195, 0.13, 0.15],
        [side * 0.155, 0.09, 0.148],
        [side * 0.19, 0.04, 0.142],
      ];
      for (const ic of ingCoords) {
        addTwoLayerLymphNode(inguinalGroup, ic, 1.04, inguinalNodeMat, 'inguinal');
      }
    }
    anatomyRoot.add(inguinalGroup);
    regionGroups.inguinal = inguinalGroup;

    // =========================================================================
    // 8. REGIÃO ANOGENITAL E MUCOSA RETAL
    // =========================================================================
    const anogenitalGroup = new THREE.Group();
    const anogenitalMat = registerMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#E11D48'),
        emissive: new THREE.Color('#881337'),
        emissiveIntensity: 0.3,
        roughness: 0.32,
        metalness: 0.05,
        clearcoat: 0.6,
        transparent: true,
        opacity: 0.44,
      }),
      0.44
    );
    const anogenitalRingMat = registerMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#FB7185'),
        emissive: new THREE.Color('#9F1239'),
        emissiveIntensity: 0.46,
        roughness: 0.26,
        metalness: 0.08,
        clearcoat: 0.65,
        transparent: true,
        opacity: 0.85,
      }),
      0.85
    );
    const pelvicGeo = trackGeo(new THREE.SphereGeometry(0.058, 24, 18));
    pelvicGeo.scale(1.18, 0.72, 0.88);
    const pelvicMesh = new THREE.Mesh(pelvicGeo, anogenitalMat);
    pelvicMesh.position.set(0, 0.06, 0.072);
    pelvicMesh.renderOrder = 1;
    registerRegionMesh(pelvicMesh, 'anogenital', false);

    const pelvicRingGeo = trackGeo(new THREE.TorusGeometry(0.088, 0.0046, 12, 36));
    pelvicRingGeo.rotateX(Math.PI / 2);
    const pelvicRing = new THREE.Mesh(pelvicRingGeo, anogenitalRingMat);
    pelvicRing.position.set(0, 0.06, 0.072);
    pelvicRing.renderOrder = 1;
    registerRegionMesh(pelvicRing, 'anogenital', false);

    anogenitalGroup.add(pelvicMesh, pelvicRing);
    anatomyRoot.add(anogenitalGroup);
    regionGroups.anogenital = anogenitalGroup;

    // =========================================================================
    // ASYNC REAL MEDICAL 3D MODEL LOADING
    // =========================================================================
    let disposed = false;
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    const disposeGltfScene = (root: THREE.Object3D) => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    };

    const loadMedicalModels = async () => {
      try {
        await MeshoptDecoder.ready;
        if (disposed) return;
        gltfLoader.setMeshoptDecoder(MeshoptDecoder);
      } catch {
        // Proceed cleanly even if MeshoptDecoder init is skipped
      }

      const loadGltf = (url: string) => gltfLoader.loadAsync(url).catch(() => null);

      const [bodyGltf, skelGltf, brainGltf, lungsGltf, heartGltf, vesselsGltf] =
        await Promise.all([
          loadGltf('/assets/models/human_anatomy_body.glb'),
          loadGltf('/assets/models/skeleton_bodyparts3d.glb'),
          loadGltf('/assets/models/ct_brain.glb'),
          loadGltf('/assets/models/ct_lungs.glb'),
          loadGltf('/assets/models/ct_heart.glb'),
          loadGltf('/assets/models/ct_vessels.glb'),
        ]);

      if (disposed) {
        [bodyGltf, skelGltf, brainGltf, lungsGltf, heartGltf, vesselsGltf].forEach((g) => {
          if (g) disposeGltfScene(g.scene);
        });
        return;
      }

      if (bodyGltf) {
        bodyGltf.scene.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const srcMesh = child as THREE.Mesh;
            const geo = trackGeo(srcMesh.geometry);
            const depthMesh = new THREE.Mesh(geo, depthPrepassMat);
            depthMesh.renderOrder = 2;
            const visualMesh = new THREE.Mesh(geo, bodyShellMat);
            visualMesh.renderOrder = 3;
            bodyShellGroup.add(depthMesh, visualMesh);
          }
        });
      }

      if (skelGltf) {
        skeletonPlaceholder.visible = false;
        const axialSubGroup = new THREE.Group();
        axialSubGroup.position.set(0, 0.078, 0.068);
        axialSubGroup.scale.setScalar(0.775);
        skeletonGroup.add(axialSubGroup);

        const limbBuckets: Record<string, THREE.Mesh[]> = {
          left_upper_arm: [],
          right_upper_arm: [],
          left_forearm: [],
          right_forearm: [],
          left_thigh: [],
          right_thigh: [],
          left_shin: [],
          right_shin: [],
        };

        skelGltf.scene.updateMatrixWorld(true);
        skelGltf.scene.traverse((child) => {
          if (!(child as THREE.Mesh).isMesh) return;
          const srcMesh = child as THREE.Mesh;
          const geo = trackGeo(srcMesh.geometry.clone());
          geo.applyMatrix4(srcMesh.matrixWorld);
          const isCartilage =
            srcMesh.name.includes('cartilage') || srcMesh.name.includes('disc');
          const mat = isCartilage ? cartilageMat : corticalBoneMat;
          const mesh = new THREE.Mesh(geo, mat);
          mesh.name = srcMesh.name;
          mesh.renderOrder = 1;
          if (!isSoftwareGl) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }

          const bucket = classifySkeletonBone(srcMesh.name);
          if (bucket === 'axial') {
            axialSubGroup.add(mesh);
          } else if (limbBuckets[bucket]) {
            limbBuckets[bucket].push(mesh);
          } else {
            axialSubGroup.add(mesh);
          }
        });

        disposeGltfScene(skelGltf.scene);

        const segmentConfigs: LimbSegmentConfig[] = [];
        for (const s of ['left', 'right'] as const) {
          const sign = s === 'left' ? 1 : -1;
          segmentConfigs.push(
            {
              id: `${s}_upper_arm`,
              rawStart: new THREE.Vector3(sign * 0.37, 1.29, -0.09),
              rawEnd: new THREE.Vector3(sign * 0.57, 0.565, -0.07),
              rawForward: new THREE.Vector3(0, 0, 1),
              targetStart: new THREE.Vector3(sign * 0.335, 1.095, 0.012),
              targetEnd: new THREE.Vector3(sign * 0.601, 0.778, 0.015),
              targetForward: new THREE.Vector3(0, 0, 1),
              crossScale: 0.72,
            },
            {
              id: `${s}_forearm`,
              rawStart: new THREE.Vector3(sign * 0.57, 0.565, -0.07),
              rawEnd: new THREE.Vector3(sign * 0.656, -0.135, 0.035),
              rawForward: new THREE.Vector3(0, 0, 1),
              targetStart: new THREE.Vector3(sign * 0.601, 0.778, 0.015),
              targetEnd: new THREE.Vector3(sign * 0.905, 0.435, 0.49),
              targetForward: new THREE.Vector3(-sign * 0.45, 0.85, 0.25),
              crossScale: 0.72,
            },
            {
              id: `${s}_thigh`,
              rawStart: new THREE.Vector3(sign * 0.165, 0.035, -0.065),
              rawEnd: new THREE.Vector3(sign * 0.21, -1.025, -0.085),
              rawForward: new THREE.Vector3(0, 0, 1),
              targetStart: new THREE.Vector3(sign * 0.19, 0.144, -0.025),
              targetEnd: new THREE.Vector3(sign * 0.304, -0.629, 0.021),
              targetForward: new THREE.Vector3(0, 0, 1),
              crossScale: 0.75,
            },
            {
              id: `${s}_shin`,
              rawStart: new THREE.Vector3(sign * 0.21, -1.025, -0.085),
              rawEnd: new THREE.Vector3(sign * 0.195, -1.9, -0.11),
              rawForward: new THREE.Vector3(0, 0, 1),
              targetStart: new THREE.Vector3(sign * 0.304, -0.629, 0.021),
              targetEnd: new THREE.Vector3(sign * 0.447, -1.422, -0.005),
              targetForward: new THREE.Vector3(sign * 0.1, 0.25, 0.95),
              crossScale: 0.75,
            }
          );
        }

        for (const cfg of segmentConfigs) {
          const bucketMeshes = limbBuckets[cfg.id];
          if (bucketMeshes && bucketMeshes.length > 0) {
            skeletonGroup.add(createAlignedLimbSegmentGroup(cfg, bucketMeshes));
          }
        }
      }

      if (brainGltf) {
        sncFallbackGroup.visible = false;
        const brainPivot = new THREE.Group();
        brainPivot.position.set(0, 1.448, 0.062);
        brainPivot.scale.setScalar(1.48);
        brainGltf.scene.updateMatrixWorld(true);
        brainGltf.scene.traverse((child) => {
          if (!(child as THREE.Mesh).isMesh) return;
          const srcMesh = child as THREE.Mesh;
          const geo = trackGeo(srcMesh.geometry.clone());
          geo.applyMatrix4(srcMesh.matrixWorld);
          const mesh = new THREE.Mesh(geo, brainMat);
          registerRegionMesh(mesh, 'snc');
          brainPivot.add(mesh);
        });
        disposeGltfScene(brainGltf.scene);
        sncGroup.add(brainPivot);
      }

      if (lungsGltf) {
        lungsFallbackGroup.visible = false;
        ctLungsPivot.position.set(0, 0.615, 0.075);
        ctLungsPivot.scale.set(1.38, 1.44, 1.32);
        lungsGltf.scene.updateMatrixWorld(true);
        lungsGltf.scene.traverse((child) => {
          if (!(child as THREE.Mesh).isMesh) return;
          const srcMesh = child as THREE.Mesh;
          const geo = trackGeo(srcMesh.geometry.clone());
          geo.applyMatrix4(srcMesh.matrixWorld);
          const isTrachea = srcMesh.name.toLowerCase().includes('trachea');
          const mesh = new THREE.Mesh(geo, isTrachea ? tracheaMat : lungMat);
          mesh.name = srcMesh.name;
          registerRegionMesh(mesh, 'respiratorio');
          ctLungsPivot.add(mesh);
        });
        disposeGltfScene(lungsGltf.scene);
      }

      if (heartGltf) {
        ctHeartPivot.position.set(0.022, 0.665, 0.105);
        ctHeartPivot.scale.setScalar(1.32);
        heartGltf.scene.updateMatrixWorld(true);
        heartGltf.scene.traverse((child) => {
          if (!(child as THREE.Mesh).isMesh) return;
          const srcMesh = child as THREE.Mesh;
          const geo = trackGeo(srcMesh.geometry.clone());
          geo.applyMatrix4(srcMesh.matrixWorld);
          const mesh = new THREE.Mesh(geo, heartMat);
          mesh.renderOrder = 1;
          ctHeartPivot.add(mesh);
        });
        disposeGltfScene(heartGltf.scene);
      }

      if (vesselsGltf) {
        ctVesselsPivot.position.set(0.004, 0.11, 0.055);
        ctVesselsPivot.scale.set(1.36, 1.52, 1.32);
        vesselsGltf.scene.updateMatrixWorld(true);
        vesselsGltf.scene.traverse((child) => {
          if (!(child as THREE.Mesh).isMesh) return;
          const srcMesh = child as THREE.Mesh;
          const geo = trackGeo(srcMesh.geometry.clone());
          geo.applyMatrix4(srcMesh.matrixWorld);
          const lower = srcMesh.name.toLowerCase();
          const isVein = lower.includes('vein') || lower.includes('vena');
          const mesh = new THREE.Mesh(geo, isVein ? veinMat : arteryMat);
          mesh.renderOrder = 1;
          ctVesselsPivot.add(mesh);
        });
        disposeGltfScene(vesselsGltf.scene);
      }

      setModelLoading(false);
      syncSceneFlags();
    };

    void loadMedicalModels();

    // =========================================================================
    // 3D INTERACTIVE ANATOMICAL PLANES (SAGITAL · FRONTAL · TRANSVERSAL)
    // =========================================================================
    const makeAnatomicalPlane = (
      w: number,
      h: number,
      colorHex: string,
      rotation: [number, number, number],
      position: [number, number, number]
    ) => {
      const grp = new THREE.Group();
      const geo = trackGeo(new THREE.PlaneGeometry(w, h));
      const mat = trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(colorHex),
          transparent: true,
          opacity: 0.12,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const planeMesh = new THREE.Mesh(geo, mat);
      planeMesh.renderOrder = 6;
      const edges = trackGeo(new THREE.EdgesGeometry(geo));
      const lineMat = trackMat(
        new THREE.LineBasicMaterial({
          color: new THREE.Color(colorHex),
          transparent: true,
          opacity: 0.65,
        })
      );
      const border = new THREE.LineSegments(edges, lineMat);
      border.renderOrder = 6;
      grp.add(planeMesh, border);
      grp.rotation.set(rotation[0], rotation[1], rotation[2]);
      grp.position.set(position[0], position[1], position[2]);
      grp.visible = false;
      return grp;
    };

    const sagitalPlane = makeAnatomicalPlane(
      1.4,
      3.55,
      '#0052A3',
      [0, Math.PI / 2, 0],
      [0, 0.08, 0.05]
    );
    const frontalPlane = makeAnatomicalPlane(2.15, 3.55, '#0F766E', [0, 0, 0], [0, 0.08, 0.05]);
    const transversalPlane = makeAnatomicalPlane(
      2.15,
      1.4,
      '#B45309',
      [Math.PI / 2, 0, 0],
      [0, 0.42, 0.05]
    );
    anatomyRoot.add(sagitalPlane, frontalPlane, transversalPlane);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // =========================================================================
    // SYNC PLANES, HOVER/SELECTION TINT & STUDIO MOOD
    // =========================================================================
    let hoveredId: AnatomyRegionId | null = null;

    const syncSceneFlags = () => {
      const isDark = studioThemeRef.current === 'dark';

      const nextPlinthTex = isDark ? darkPlinthTex : lightPlinthTex;
      if (plinthMat.map !== nextPlinthTex) {
        plinthMat.map = nextPlinthTex;
        plinthMat.needsUpdate = true;
      }
      shadowMat.opacity = isDark ? 0.82 : 0.65;
      hemiLight.intensity = isDark ? 1.04 : 1.18;
      rimLight.color.set(isDark ? 0x7dd3fc : 0xe2e8f0);
      rimLight.intensity = isDark ? 1.08 : 0.78;

      sagitalPlane.visible = activePlanesRef.current.sagital;
      frontalPlane.visible = activePlanesRef.current.frontal;
      transversalPlane.visible = activePlanesRef.current.transversal;

      const sel = selectedIdRef.current;

      for (const r of ANATOMY_REGIONS) {
        const mats = regionMaterials[r.id] ?? [];
        const isSel = sel === r.id;
        const isHov = hoveredId === r.id;
        const lift = isSel ? 0.24 : isHov ? 0.14 : 0;

        for (const mat of mats) {
          const baseColor = mat.userData.baseColor as THREE.Color | undefined;
          if (baseColor) {
            mat.color.copy(baseColor);
            if (lift > 0) {
              mat.color.lerp(_highlightTint, lift);
            }
          }
        }
      }

      const tegHighlight = sel === 'tegumento' ? 0.24 : hoveredId === 'tegumento' ? 0.12 : 0;
      primaryLesionMat.uniforms.uHighlight.value = tegHighlight;
      progressionLesionMat.uniforms.uHighlight.value = tegHighlight;
    };
    syncSceneFlagsRef.current = syncSceneFlags;
    syncSceneFlags();

    // =========================================================================
    // SMOOTH CAMERA PRESETS, REGION FOCUS & RESET
    // =========================================================================
    let isCameraAnimating = false;
    const desiredTarget = new THREE.Vector3().copy(INITIAL_TARGET);
    const desiredCamPos = new THREE.Vector3().copy(INITIAL_CAMERA_POS);

    triggerResetRef.current = () => {
      desiredTarget.copy(INITIAL_TARGET);
      desiredCamPos.copy(INITIAL_CAMERA_POS);
      isCameraAnimating = true;
    };

    triggerCameraPresetRef.current = (presetId: CameraPresetId) => {
      const spec = CAMERA_PRESETS.find((p) => p.id === presetId) ?? CAMERA_PRESETS[0];
      desiredCamPos.set(spec.position[0], spec.position[1], spec.position[2]);
      desiredTarget.set(spec.target[0], spec.target[1], spec.target[2]);
      isCameraAnimating = true;
    };

    triggerSkinFocusRef.current = () => {
      desiredTarget.set(-0.24, 0.54, 0.14);
      desiredCamPos.set(-0.62, 0.72, 2.55);
      isCameraAnimating = true;
    };

    triggerFocusRef.current = (id: AnatomyRegionId | null) => {
      const spec = ANATOMY_REGIONS.find((r) => r.id === id);
      if (spec) {
        desiredTarget.set(
          spec.focusPoint[0] + spec.explodeOffset[0] * explodeTargetRef.current * 0.5,
          spec.focusPoint[1] + spec.explodeOffset[1] * explodeTargetRef.current * 0.5,
          spec.focusPoint[2] + spec.explodeOffset[2] * explodeTargetRef.current * 0.5
        );
        desiredCamPos.set(spec.cameraOffset[0], spec.cameraOffset[1], spec.cameraOffset[2]);
        isCameraAnimating = true;
      } else {
        desiredTarget.copy(INITIAL_TARGET);
        desiredCamPos.copy(INITIAL_CAMERA_POS);
        isCameraAnimating = true;
      }
    };

    const onControlStart = () => {
      isCameraAnimating = false;
    };
    controls.addEventListener('start', onControlStart);

    // =========================================================================
    // RAYCASTING (LAYER 1 ONLY)
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const getVisibleInteractiveMeshes = (): THREE.Object3D[] => {
      const objs: THREE.Object3D[] = [];
      const vis = visibilityRef.current;
      const lStates = layerStatesRef.current;
      const mode = inspectionModeRef.current;
      const sel = selectedIdRef.current;

      for (const r of ANATOMY_REGIONS) {
        const layerConf = lStates[r.layerId];
        const layerVisible = layerConf ? layerConf.visible && layerConf.opacity > 5 : true;
        if (vis[r.id] === false || !layerVisible) continue;
        if (sel && mode === 'isolar' && r.id !== sel) continue;

        const grp = regionGroups[r.id];
        if (!grp || !grp.visible) continue;
        grp.traverse((child) => {
          if ((child as THREE.Mesh).isMesh && child.visible) {
            objs.push(child);
          }
        });
      }
      return objs;
    };

    const raycastAtPoint = (clientX: number, clientY: number): AnatomyRegionId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(getVisibleInteractiveMeshes(), false);
      if (hits.length === 0) return null;
      return (hits[0].object.userData.regionId as AnatomyRegionId) ?? null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.buttons > 0) {
        setHoverTooltip(null);
        return;
      }
      const now = performance.now();
      if (now - lastHoverCheck < 32) return;
      lastHoverCheck = now;

      const hitId = raycastAtPoint(e.clientX, e.clientY);
      if (hitId !== hoveredId) {
        hoveredId = hitId;
        syncSceneFlags();
      }

      if (hitId) {
        const spec = ANATOMY_REGIONS.find((r) => r.id === hitId);
        if (spec) {
          const rect = container.getBoundingClientRect();
          setHoverTooltip({
            name: spec.name,
            colorHex: spec.colorHex,
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
          });
          renderer.domElement.style.cursor = 'pointer';
          return;
        }
      }

      setHoverTooltip(null);
      renderer.domElement.style.cursor = 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      renderer.domElement.style.cursor = hoveredId ? 'pointer' : 'grab';
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) < 6) {
        const hitId = raycastAtPoint(e.clientX, e.clientY);
        if (hitId) {
          onSelectRef.current(hitId);
        }
      }
    };

    const onPointerLeave = () => {
      hoveredId = null;
      setHoverTooltip(null);
      renderer.domElement.style.cursor = 'grab';
      syncSceneFlags();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    let viewportW = width;
    let viewportH = height;
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      if (w === viewportW && h === viewportH) return;
      viewportW = w;
      viewportH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let explodeCurrent = explodeTargetRef.current;
    let phaseCurrent = lesionPhaseRef.current;
    let skinModeCurrent = skinViewModeRef.current === 'fases_lesao' ? 1 : 0;
    let darkStudioCurrent = studioThemeRef.current === 'dark' ? 1 : 0;

    const layerOpacityCurrent: Record<AnatomyLayerId, number> = {
      pele: 1,
      esqueleto: 0.85,
      orgaos: 1,
      linfatico: 1,
    };
    const regionAlphaCurrent: Record<AnatomyRegionId, number> = {
      snc: 1,
      ocular: 1,
      cervical: 1,
      respiratorio: 1,
      axilar: 1,
      tegumento: 1,
      inguinal: 1,
      anogenital: 1,
    };
    let skeletonInspectMult = 1;
    let vesselsInspectMult = 1;
    let peleInspectMult = 1;

    let elapsedTotal = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer!.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const applyMatAlpha = (mat: THREE.MeshStandardMaterial, factor: number) => {
      const baseOp = (mat.userData.baseOpacity as number) ?? 1.0;
      const baseTrans = Boolean(mat.userData.baseTransparent);
      const eff = THREE.MathUtils.clamp(baseOp * factor, 0, 1);
      mat.opacity = eff;
      const shouldBeTrans = baseTrans || eff < 0.99;
      if (mat.transparent !== shouldBeTrans) {
        mat.transparent = shouldBeTrans;
        mat.needsUpdate = true;
      }
      mat.depthWrite = eff > 0.72;
    };

    const updateLabels3D = () => {
      const labelsOn = showLabelsRef.current;
      const vis = visibilityRef.current;
      const lStates = layerStatesRef.current;
      const sel = selectedIdRef.current;
      const mode = inspectionModeRef.current;
      const isLesionMode = skinViewModeRef.current === 'fases_lesao';

      if (!labelsOn || viewportW < 280) {
        for (const r of ANATOMY_REGIONS) {
          const btn = labelRefs.current[r.id];
          const poly = lineRefs.current[r.id];
          const pin = pinRefs.current[r.id];
          if (btn) btn.style.display = 'none';
          if (poly) poly.style.display = 'none';
          if (pin) pin.style.display = 'none';
        }
        return;
      }

      _bodyCenterProj.set(0, 0.55, 0.05).applyMatrix4(anatomyRoot.matrixWorld).project(camera);
      const bodyCenterScreenX = (_bodyCenterProj.x * 0.5 + 0.5) * viewportW;

      _camDir.subVectors(controls.target, camera.position).normalize();

      const safeLeftMin =
        viewportW >= 1024 && leftPanelOpenRef.current ? Math.min(viewportW * 0.34, 294) : 14;
      const safeRightMax =
        viewportW >= 1024 && rightDrawerOpenRef.current
          ? viewportW - Math.min(viewportW * 0.36, 444)
          : viewportW - 14;

      interface ProjectedCallout {
        id: AnatomyRegionId;
        anchorX: number;
        anchorY: number;
        idealY: number;
        resolvedY: number;
        side: 'left' | 'right';
        dimmed: boolean;
      }

      const leftItems: ProjectedCallout[] = [];
      const rightItems: ProjectedCallout[] = [];

      for (const r of ANATOMY_REGIONS) {
        const btn = labelRefs.current[r.id];
        const poly = lineRefs.current[r.id];
        const pin = pinRefs.current[r.id];

        const layerConf = lStates[r.layerId];
        const layerVisible = layerConf ? layerConf.visible && layerConf.opacity > 10 : true;
        const isolateHidden = Boolean(sel && mode === 'isolar' && r.id !== sel);
        const lesionHidden = isLesionMode && r.id !== 'tegumento';

        if (vis[r.id] === false || !layerVisible || isolateHidden || lesionHidden) {
          if (btn) btn.style.display = 'none';
          if (poly) poly.style.display = 'none';
          if (pin) pin.style.display = 'none';
          continue;
        }

        const grp = regionGroups[r.id];
        _worldPos.set(r.labelAnchor[0], r.labelAnchor[1], r.labelAnchor[2]);
        if (grp) _worldPos.add(grp.position);

        _toAnchor.copy(_worldPos).sub(controls.target);
        const backOccluded = _toAnchor.dot(_camDir) > 0.16 && r.id !== sel;

        _worldPos.applyMatrix4(anatomyRoot.matrixWorld);
        _worldPos.project(camera);

        if (_worldPos.z > 1) {
          if (btn) btn.style.display = 'none';
          if (poly) poly.style.display = 'none';
          if (pin) pin.style.display = 'none';
          continue;
        }

        const ax = (_worldPos.x * 0.5 + 0.5) * viewportW;
        const ay = (-_worldPos.y * 0.5 + 0.5) * viewportH;

        let side: 'left' | 'right';
        if (Math.abs(ax - bodyCenterScreenX) > 22) {
          side = ax < bodyCenterScreenX ? 'left' : 'right';
        } else {
          side = _camDir.z <= 0 ? r.preferredSide : r.preferredSide === 'left' ? 'right' : 'left';
        }

        const item: ProjectedCallout = {
          id: r.id,
          anchorX: ax,
          anchorY: ay,
          idealY: THREE.MathUtils.clamp(ay, 78, viewportH - 80),
          resolvedY: THREE.MathUtils.clamp(ay, 78, viewportH - 80),
          side,
          dimmed: backOccluded || Boolean(sel && mode === 'raiox' && r.id !== sel),
        };
        if (side === 'left') leftItems.push(item);
        else rightItems.push(item);
      }

      const resolveVerticalStack = (items: ProjectedCallout[]) => {
        if (items.length === 0) return;
        items.sort((a, b) => a.idealY - b.idealY);
        const minY = 76;
        const maxY = Math.max(120, viewportH - 80);
        const gap = viewportH < 640 ? 28 : 35;

        items[0].resolvedY = Math.max(minY, items[0].idealY);
        for (let i = 1; i < items.length; i++) {
          items[i].resolvedY = Math.max(items[i].idealY, items[i - 1].resolvedY + gap);
        }
        const overflow = items[items.length - 1].resolvedY - maxY;
        if (overflow > 0) {
          items[items.length - 1].resolvedY -= overflow;
          for (let i = items.length - 2; i >= 0; i--) {
            items[i].resolvedY = Math.min(items[i].resolvedY, items[i + 1].resolvedY - gap);
          }
        }
      };

      resolveVerticalStack(leftItems);
      resolveVerticalStack(rightItems);

      const renderColumn = (items: ProjectedCallout[]) => {
        const isCompact = viewportW < 720;
        const spread = isCompact ? 74 : Math.min(235, Math.max(142, viewportW * 0.165));

        for (const item of items) {
          const btn = labelRefs.current[item.id];
          const poly = lineRefs.current[item.id];
          const pin = pinRefs.current[item.id];
          if (!btn) continue;

          let labelEdgeX: number;
          if (item.side === 'left') {
            const desiredRightEdge = Math.min(
              item.anchorX - 26,
              bodyCenterScreenX - spread
            );
            const pillEstWidth = isCompact ? 116 : 158;
            labelEdgeX = Math.max(safeLeftMin + pillEstWidth, desiredRightEdge);
            btn.style.display = 'flex';
            btn.style.opacity = item.dimmed ? '0.48' : '1';
            btn.style.transform = `translate3d(${labelEdgeX.toFixed(1)}px, ${item.resolvedY.toFixed(
              1
            )}px, 0) translate(-100%, -50%)`;
          } else {
            const desiredLeftEdge = Math.max(
              item.anchorX + 26,
              bodyCenterScreenX + spread
            );
            const pillEstWidth = isCompact ? 116 : 158;
            labelEdgeX = Math.min(safeRightMax - pillEstWidth, desiredLeftEdge);
            btn.style.display = 'flex';
            btn.style.opacity = item.dimmed ? '0.48' : '1';
            btn.style.transform = `translate3d(${labelEdgeX.toFixed(1)}px, ${item.resolvedY.toFixed(
              1
            )}px, 0) translate(0, -50%)`;
          }

          if (poly && pin) {
            const elbowOffset = item.side === 'left' ? -18 : 18;
            const midX =
              item.side === 'left'
                ? Math.max(labelEdgeX + 6, item.anchorX + elbowOffset)
                : Math.min(labelEdgeX - 6, item.anchorX + elbowOffset);
            poly.style.display = 'block';
            poly.style.opacity = item.dimmed ? '0.35' : '0.88';
            poly.setAttribute(
              'points',
              `${item.anchorX.toFixed(1)},${item.anchorY.toFixed(1)} ${midX.toFixed(
                1
              )},${item.resolvedY.toFixed(1)} ${labelEdgeX.toFixed(1)},${item.resolvedY.toFixed(1)}`
            );

            pin.style.display = 'block';
            pin.style.opacity = item.dimmed ? '0.45' : '1';
            pin.setAttribute('cx', item.anchorX.toFixed(1));
            pin.setAttribute('cy', item.anchorY.toFixed(1));
          }
        }
      };

      renderColumn(leftItems);
      renderColumn(rightItems);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsedTotal += dt;

      controls.autoRotate = autoRotateRef.current && !isSoftwareGl;

      const isLesionMode = skinViewModeRef.current === 'fases_lesao';
      const targetPhase = isLesionMode ? lesionPhaseRef.current : 3.0;
      phaseCurrent = THREE.MathUtils.damp(phaseCurrent, targetPhase, 7.5, dt);
      skinModeCurrent = THREE.MathUtils.damp(skinModeCurrent, isLesionMode ? 1.0 : 0.0, 6.2, dt);
      darkStudioCurrent = THREE.MathUtils.damp(
        darkStudioCurrent,
        studioThemeRef.current === 'dark' ? 1.0 : 0.0,
        6.5,
        dt
      );

      const lStates = layerStatesRef.current;
      (['pele', 'esqueleto', 'orgaos', 'linfatico'] as AnatomyLayerId[]).forEach((lid) => {
        const cfg = lStates[lid];
        const target = cfg && cfg.visible ? cfg.opacity / 100 : 0;
        layerOpacityCurrent[lid] = THREE.MathUtils.damp(layerOpacityCurrent[lid], target, 8.5, dt);
      });

      const sel = selectedIdRef.current;
      const mode = inspectionModeRef.current;

      const targetSkelMult = sel
        ? mode === 'isolar'
          ? 0
          : mode === 'raiox'
            ? 0.14
            : 1
        : 1;
      const targetVessMult = sel
        ? mode === 'isolar'
          ? 0
          : mode === 'raiox'
            ? 0.14
            : 1
        : 1;
      const targetPeleMult = isLesionMode
        ? 1.0
        : sel
          ? mode === 'isolar'
            ? sel === 'tegumento'
              ? 1
              : 0
            : mode === 'raiox'
              ? sel === 'tegumento'
                ? 1
                : 0.18
              : 1
          : 1;

      skeletonInspectMult = THREE.MathUtils.damp(skeletonInspectMult, targetSkelMult, 8.0, dt);
      vesselsInspectMult = THREE.MathUtils.damp(vesselsInspectMult, targetVessMult, 8.0, dt);
      peleInspectMult = THREE.MathUtils.damp(peleInspectMult, targetPeleMult, 8.0, dt);

      const effectivePeleOp = isLesionMode
        ? Math.max(0.92, layerOpacityCurrent.pele)
        : layerOpacityCurrent.pele * peleInspectMult;
      bodyShellGroup.visible = effectivePeleOp > 0.015;
      bodyShellMat.uniforms.uSkinMode.value = skinModeCurrent;
      bodyShellMat.uniforms.uPhase.value = phaseCurrent;
      bodyShellMat.uniforms.uTime.value = elapsedTotal;
      bodyShellMat.uniforms.uDarkStudio.value = darkStudioCurrent;
      bodyShellMat.uniforms.uOpacityScale.value = effectivePeleOp;

      const effectiveSkelOp =
        (isLesionMode ? 0.15 : 1.0) * layerOpacityCurrent.esqueleto * skeletonInspectMult;
      skeletonGroup.visible = effectiveSkelOp > 0.015;
      applyMatAlpha(corticalBoneMat, effectiveSkelOp);
      applyMatAlpha(cartilageMat, effectiveSkelOp);

      const effectiveVessOp =
        (isLesionMode ? 0.0 : 1.0) * layerOpacityCurrent.orgaos * vesselsInspectMult;
      vascularContextGroup.visible = effectiveVessOp > 0.015;
      applyMatAlpha(heartMat, effectiveVessOp);
      applyMatAlpha(arteryMat, effectiveVessOp);
      applyMatAlpha(veinMat, effectiveVessOp);
      applyMatAlpha(diaphragmMat, effectiveVessOp);

      const vis = visibilityRef.current;
      for (const r of ANATOMY_REGIONS) {
        let targetR = vis[r.id] !== false ? layerOpacityCurrent[r.layerId] : 0;
        if (sel && mode !== 'padrao' && r.id !== sel) {
          targetR *= mode === 'raiox' ? 0.12 : 0.0;
        }
        regionAlphaCurrent[r.id] = THREE.MathUtils.damp(regionAlphaCurrent[r.id], targetR, 8.5, dt);

        const grp = regionGroups[r.id];
        const effR = regionAlphaCurrent[r.id];
        if (grp) {
          grp.visible = effR > 0.015;
        }

        const mats = regionMaterials[r.id] ?? [];
        for (const mat of mats) {
          applyMatAlpha(mat, effR);
        }
      }

      const tegEff = regionAlphaCurrent.tegumento;
      primaryLesionMat.uniforms.uPhase.value = phaseCurrent;
      primaryLesionMat.uniforms.uTime.value = elapsedTotal;
      primaryLesionMat.uniforms.uOpacity.value = tegEff;

      progressionLesionsMesh.visible =
        isLesionMode && vis.tegumento !== false && skinModeCurrent > 0.02 && tegEff > 0.02;
      progressionLesionMat.uniforms.uPhase.value = phaseCurrent;
      progressionLesionMat.uniforms.uTime.value = elapsedTotal;
      progressionLesionMat.uniforms.uOpacity.value = skinModeCurrent * tegEff;

      if (!isSoftwareGl) {
        const breathPhase = Math.sin(elapsedTotal * 1.45);
        const breath = 1.0 + breathPhase * 0.013;
        ctLungsPivot.scale.set(1.38 * breath, 1.44, 1.32 * breath);
        diaphragmMesh.position.y = 0.59 - breathPhase * 0.008;
        const beat = 1.0 + Math.pow(Math.max(0, Math.sin(elapsedTotal * 3.8)), 4) * 0.024;
        ctHeartPivot.scale.setScalar(1.32 * beat);
      }

      explodeCurrent = THREE.MathUtils.damp(explodeCurrent, explodeTargetRef.current, 6.2, dt);
      for (const r of ANATOMY_REGIONS) {
        const grp = regionGroups[r.id];
        if (!grp) continue;
        _explodeVec.set(r.explodeOffset[0], r.explodeOffset[1], r.explodeOffset[2]);
        grp.position.copy(_explodeVec).multiplyScalar(explodeCurrent);
      }

      if (isCameraAnimating) {
        const k = 1 - Math.exp(-5.8 * dt);
        camera.position.lerp(desiredCamPos, k);
        controls.target.lerp(desiredTarget, k);
        if (
          camera.position.distanceTo(desiredCamPos) < 0.02 &&
          controls.target.distanceTo(desiredTarget) < 0.02
        ) {
          camera.position.copy(desiredCamPos);
          controls.target.copy(desiredTarget);
          isCameraAnimating = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      updateLabels3D();

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      dracoLoader.dispose();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);

      envRT.dispose();
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      texturesToDispose.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [retrySeed]);

  const isDark = studioTheme === 'dark';

  // Pick a crisp OpenStax plate for the interactive 2D fallback when WebGL is disabled
  const fallbackPlateSrc =
    skinViewMode === 'fases_lesao'
      ? '/assets/anatomy/openstax_501_skin.jpg'
      : selectedId === 'respiratorio'
        ? '/assets/anatomy/openstax_2301_respiratory.jpg'
        : '/assets/anatomy/openstax_2201_lymphatic.jpg';

  return (
    <div
      className="relative h-full w-full overflow-hidden transition-colors duration-300"
      style={{
        background: isDark
          ? 'radial-gradient(circle at 54% 38%, #1B2A3E 0%, #0E1726 52%, #070C16 100%)'
          : 'radial-gradient(circle at 54% 38%, #F8FBFF 0%, #E7EFF7 56%, #D3DFEC 100%)',
      }}
    >
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={mountRef}
        className="h-full w-full"
        aria-label="Visualizador 3D interativo de anatomia humana clínica na Mpox"
      />

      {/* Loading Indicator while Medical GLBs initialize */}
      {modelLoading && !webglError && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div
            className={`rounded-xl border px-4 py-2 text-xs font-semibold shadow-lg ${
              isDark
                ? 'border-slate-700/80 bg-[#0F172A]/95 text-slate-200'
                : 'border-[#CBD5E1] bg-white/95 text-[#334155]'
            }`}
          >
            Carregando esqueleto e órgãos 3D médicos...
          </div>
        </div>
      )}

      {/* Organized Margin SVG Elbow Leader Lines + Clickable Callouts */}
      {!webglError && (
        <div
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          aria-hidden={!showLabels}
        >
          <svg className="pointer-events-none absolute inset-0 h-full w-full">
            {ANATOMY_REGIONS.map((r) => {
              const isActive = selectedId === r.id;
              return (
                <g key={r.id}>
                  <polyline
                    ref={(el) => {
                      lineRefs.current[r.id] = el;
                    }}
                    fill="none"
                    stroke={
                      isActive
                        ? r.colorHex
                        : isDark
                          ? 'rgba(148, 163, 184, 0.72)'
                          : 'rgba(51, 65, 85, 0.58)'
                    }
                    strokeWidth={isActive ? 2 : 1.35}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    style={{ display: 'none' }}
                  />
                  <circle
                    ref={(el) => {
                      pinRefs.current[r.id] = el;
                    }}
                    r={isActive ? 4.5 : 3.2}
                    fill={r.colorHex}
                    stroke={isDark ? '#0F172A' : '#FFFFFF'}
                    strokeWidth={1.5}
                    style={{ display: 'none' }}
                  />
                </g>
              );
            })}
          </svg>

          {ANATOMY_REGIONS.map((r) => {
            const isActive = selectedId === r.id;
            return (
              <button
                key={r.id}
                ref={(el) => {
                  labelRefs.current[r.id] = el;
                }}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectRegion(r.id);
                }}
                style={{ display: 'none', left: 0, top: 0 }}
                className={`pointer-events-auto absolute flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold tracking-tight shadow-md transition-colors ${
                  isDark
                    ? isActive
                      ? 'border-sky-400/90 bg-[#0C2442] text-sky-100 shadow-[0_6px_18px_rgba(14,165,233,0.28)]'
                      : 'border-slate-700/85 bg-[#0F172A]/95 text-slate-100 hover:border-sky-400/70 hover:bg-[#162235]'
                    : isActive
                      ? 'border-[#0052A3] bg-[#E6F0FA] text-[#003E7E] shadow-[0_6px_18px_rgba(0,82,163,0.18)]'
                      : 'border-[#CBD5E1] bg-white/95 text-[#0F172A] hover:border-[#0052A3] hover:bg-[#F0F7FD]'
                }`}
              >
                <span
                  className="font-mono text-[10px] font-bold tabular-nums opacity-75"
                  style={{ color: isActive ? undefined : r.colorHex }}
                >
                  {r.number}
                </span>
                <span className="max-w-[140px] truncate">{r.shortLabel}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Cursor-Following Hover Tooltip */}
      {hoverTooltip && !webglError && (
        <div
          className={`pointer-events-none absolute z-30 flex items-center gap-2 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-lg ${
            isDark
              ? 'border-slate-700/90 bg-[#0F172A]/96 text-slate-100'
              : 'border-[#CBD5E1] bg-white/96 text-[#0F172A]'
          }`}
          style={{
            left: `${hoverTooltip.x}px`,
            top: `${hoverTooltip.y}px`,
            transform: 'translate(14px, -50%)',
          }}
        >
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/25"
            style={{ backgroundColor: hoverTooltip.colorHex }}
            aria-hidden="true"
          />
          <span>{hoverTooltip.name}</span>
        </div>
      )}

      {/* Interactive 2D Medical Atlas Fallback when WebGL is disabled in the browser */}
      {webglError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-4 pt-16 pb-16">
          <div className="relative flex h-full max-h-[540px] w-full max-w-[460px] items-center justify-center overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white p-3 shadow-xl">
            <img
              src={fallbackPlateSrc}
              alt="Prancha anatômica interativa (OpenStax CC BY 3.0)"
              className="h-full w-full object-contain"
            />
            {ANATOMY_REGIONS.map((region) => {
              const isVis = visibility[region.id] !== false;
              if (!isVis) return null;
              const isActive = selectedId === region.id;
              return (
                <button
                  key={region.id}
                  type="button"
                  onClick={() => onSelectRegion(region.id)}
                  title={region.name}
                  style={{
                    left: `${region.coords.left}%`,
                    top: `${region.coords.top}%`,
                    backgroundColor: region.colorHex,
                  }}
                  className={`absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white font-mono text-[10px] font-bold text-white shadow-md transition-transform hover:scale-115 ${
                    isActive ? 'scale-125 ring-2 ring-[#0052A3]' : ''
                  }`}
                >
                  {region.number}
                </button>
              );
            })}
          </div>

          <div
            className={`mt-2.5 flex flex-wrap items-center justify-center gap-2 rounded-xl border px-3 py-1.5 text-[11px] shadow-md ${
              isDark
                ? 'border-slate-700/80 bg-[#0F172A]/95 text-slate-300'
                : 'border-[#CBD5E1] bg-white/95 text-[#334155]'
            }`}
          >
            <span>Modo interativo 2D ({webglError})</span>
            <button
              type="button"
              onClick={() => setRetrySeed((s) => s + 1)}
              className="rounded-md bg-[#0052A3] px-2 py-0.5 font-semibold text-white hover:bg-[#003E7E]"
            >
              Tentar 3D novamente
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
