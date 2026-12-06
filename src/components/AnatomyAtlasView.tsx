import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Box,
  Check,
  ChevronLeft,
  Compass,
  Crosshair,
  ExternalLink,
  Eye,
  EyeOff,
  Focus,
  GraduationCap,
  Layers,
  Maximize2,
  Menu,
  Microscope,
  Moon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Scan,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Sun,
  Tag,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import lesionStagesStripImg from '../assets/images/anatomy_lesion_stages_micro_1796340050145.jpg';
import {
  ANATOMICAL_PLANES,
  ANATOMY_LAYERS,
  ANATOMY_REGIONS,
  AnatomyLayerId,
  AnatomyRegionId,
  CAMERA_PRESETS,
  CameraPresetId,
  DIFFERENTIAL_DIAGNOSIS,
  DIRECTIONAL_TERMS,
  InspectionMode,
  LESION_STAGES,
  LYMPH_NODE_ZONES,
  OPEN_ACCESS_PLATES,
  RegionPlateSpec,
  RESPIRATORY_ZONES,
  SKIN_LAYERS,
} from '../data/anatomyAtlasData';
import {
  ActivePlanesState,
  HumanAnatomyScene,
  LayerDissectionState,
} from '../three/HumanAnatomyScene';
import { LESION_PHASE_3D_SPECS, SkinViewMode } from '../three/lesionShaders';
import { ClassroomPostDraft } from '../utils/googleClassroomApi';
import { getAdminIdToken } from '../utils/googleClassroomAuth';

interface AnatomyAtlasViewProps {
  isOwner: boolean;
  onShareToClassroom?: (draft: ClassroomPostDraft) => void;
}

type SecondaryModalId = 'planes' | 'differential' | 'lesions' | 'sources' | null;

const ALL_REGIONS_VISIBLE: Record<AnatomyRegionId, boolean> = {
  snc: true,
  ocular: true,
  cervical: true,
  respiratorio: true,
  axilar: true,
  tegumento: true,
  inguinal: true,
  anogenital: true,
};

const DEFAULT_LAYER_STATES: LayerDissectionState = {
  pele: { visible: true, opacity: 100 },
  esqueleto: { visible: true, opacity: 85 },
  orgaos: { visible: true, opacity: 100 },
  linfatico: { visible: true, opacity: 100 },
};

const DISSECTION_LAYER_STATES: LayerDissectionState = {
  pele: { visible: false, opacity: 0 },
  esqueleto: { visible: true, opacity: 55 },
  orgaos: { visible: true, opacity: 100 },
  linfatico: { visible: true, opacity: 100 },
};

function getClinicalTagStyle(tag: 'Sítio frequente' | 'Marco diferenciador' | 'Sinal de alerta SUS') {
  if (tag === 'Sinal de alerta SUS') {
    return 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]';
  }
  if (tag === 'Marco diferenciador') {
    return 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]';
  }
  return 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]';
}

async function compressImageFileToDataUrl(file: File): Promise<string> {
  if (file.type === 'image/svg+xml') {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Falha ao ler o arquivo SVG.'));
      reader.readAsDataURL(file);
    });
  }

  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const maxDim = 1600;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxDim || h > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outType, 0.88));
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    };
    reader.onerror = () => reject(new Error('Falha ao ler a imagem selecionada.'));
    reader.readAsDataURL(file);
  });
}

export const AnatomyAtlasView: React.FC<AnatomyAtlasViewProps> = ({
  isOwner,
  onShareToClassroom,
}) => {
  // 3D Stage & Explorer State
  const [selectedId, setSelectedId] = useState<AnatomyRegionId | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [visibility, setVisibility] = useState<Record<AnatomyRegionId, boolean>>(ALL_REGIONS_VISIBLE);
  const [layerStates, setLayerStates] = useState<LayerDissectionState>(DEFAULT_LAYER_STATES);
  const [inspectionMode, setInspectionMode] = useState<InspectionMode>('padrao');
  const [activePlanes, setActivePlanes] = useState<ActivePlanesState>({
    sagital: false,
    frontal: false,
    transversal: false,
  });
  const [explodePct, setExplodePct] = useState<number>(0);
  const [skinViewMode, setSkinViewMode] = useState<SkinViewMode>('anatomia');
  const [lesionPhaseValue, setLesionPhaseValue] = useState<number>(0);
  const [isPlayingProgression, setIsPlayingProgression] = useState<boolean>(false);
  const [skinFocusTrigger, setSkinFocusTrigger] = useState<number>(0);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [studioTheme, setStudioTheme] = useState<'dark' | 'light'>('dark');
  const [leftTab, setLeftTab] = useState<'camadas' | 'pele'>('camadas');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('geral');
  const [cameraPresetTrigger, setCameraPresetTrigger] = useState<number>(0);
  const [cameraResetTrigger, setCameraResetTrigger] = useState<number>(0);
  const [focusTrigger, setFocusTrigger] = useState<number>(0);
  const [leftOpen, setLeftOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  // Secondary Modals & Interactive Sub-Modules State
  const [secondaryModal, setSecondaryModal] = useState<SecondaryModalId>(null);
  const [activePlateIdx, setActivePlateIdx] = useState<number>(0);
  const [zoomedImage, setZoomedImage] = useState<{ src: string; title: string; credit: string } | null>(
    null
  );

  // Interactive Dermatology & Histology States
  const [skinSubTab, setSkinSubTab] = useState<'fases' | 'camadas'>('fases');
  const [lesionDay, setLesionDay] = useState<number>(7);
  const [activeSkinLayerId, setActiveSkinLayerId] = useState<'epiderme' | 'derme' | 'hipoderme'>(
    'epiderme'
  );
  const [activeLymphZoneId, setActiveLymphZoneId] = useState<
    'capsula' | 'cortex' | 'paracortex' | 'medula'
  >('cortex');
  const [activeRespZoneId, setActiveRespZoneId] = useState<
    'condutora_sup' | 'traqueia_bronquios' | 'pulmoes' | 'alveolo'
  >('alveolo');

  // Persisted Admin Custom Plates from /api/anatomy-atlas
  const [customImages, setCustomImages] = useState<Record<string, string>>({});
  const [isSavingPlate, setIsSavingPlate] = useState<boolean>(false);
  const [plateFeedback, setPlateFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/anatomy-atlas', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.customImages && typeof data.customImages === 'object') {
          setCustomImages(data.customImages);
        }
      })
      .catch(() => {
        // Built-in OpenStax plates load directly from /assets/anatomy/
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedRegion = useMemo(
    () => ANATOMY_REGIONS.find((r) => r.id === selectedId) ?? null,
    [selectedId]
  );

  const effectivePlates: RegionPlateSpec[] = useMemo(() => {
    if (!selectedRegion) return [];
    const base = [...selectedRegion.plates];
    if (selectedRegion.id === 'tegumento') {
      base.push({
        id: 'lesion-stages-micro',
        label: 'Evolução em 5 Fases (Histologia)',
        src: lesionStagesStripImg,
        caption:
          'Progressão histológica das lesões cutâneas na Mpox: Mácula → Pápula → Vesícula → Pústula umbilicada → Crosta.',
        credit: 'Ilustração Didática · Atlas Mpox · SUS',
        adminSlot: 'lesions',
      });
    }
    return base;
  }, [selectedRegion]);

  const currentPlate = effectivePlates[activePlateIdx] ?? effectivePlates[0] ?? null;
  const currentPlateSrc = currentPlate
    ? customImages[currentPlate.adminSlot] || currentPlate.src
    : null;
  const currentPlateHasCustom = Boolean(currentPlate && customImages[currentPlate.adminSlot]);

  const activeLesionStage = useMemo(() => {
    const found = LESION_STAGES.find((s) => lesionDay >= s.minDay && lesionDay <= s.maxDay);
    return found ?? LESION_STAGES[LESION_STAGES.length - 1];
  }, [lesionDay]);

  const activeSkinLayer = useMemo(
    () => SKIN_LAYERS.find((l) => l.id === activeSkinLayerId) ?? SKIN_LAYERS[0],
    [activeSkinLayerId]
  );

  const activeLymphZone = useMemo(
    () => LYMPH_NODE_ZONES.find((z) => z.id === activeLymphZoneId) ?? LYMPH_NODE_ZONES[1],
    [activeLymphZoneId]
  );

  const activeRespZone = useMemo(
    () => RESPIRATORY_ZONES.find((z) => z.id === activeRespZoneId) ?? RESPIRATORY_ZONES[3],
    [activeRespZoneId]
  );

  const handleSelectRegion = (id: AnatomyRegionId) => {
    const regionSpec = ANATOMY_REGIONS.find((r) => r.id === id);
    setSelectedId(id);
    setActivePlateIdx(0);
    setPlateFeedback(null);
    setVisibility((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
    if (regionSpec) {
      setLayerStates((prev) => {
        const layer = prev[regionSpec.layerId];
        if (layer.visible && layer.opacity >= 40) return prev;
        return {
          ...prev,
          [regionSpec.layerId]: { visible: true, opacity: 100 },
        };
      });
    }
    setFocusTrigger((n) => n + 1);
    setSecondaryModal(null);
    setDrawerOpen(true);
  };

  const handleToggleLayerVisibility = (layerId: AnatomyLayerId) => {
    setLayerStates((prev) => {
      const curr = prev[layerId];
      const nextVis = !curr.visible;
      return {
        ...prev,
        [layerId]: {
          visible: nextVis,
          opacity: nextVis && curr.opacity === 0 ? 100 : curr.opacity,
        },
      };
    });
  };

  const handleLayerOpacityChange = (layerId: AnatomyLayerId, opacity: number) => {
    setLayerStates((prev) => ({
      ...prev,
      [layerId]: {
        visible: opacity > 0,
        opacity,
      },
    }));
  };

  const handleToggleRegionVisibility = (id: AnatomyRegionId, e: React.MouseEvent) => {
    e.stopPropagation();
    setVisibility((prev) => {
      const nextVal = !prev[id];
      if (!nextVal && selectedId === id) {
        setSelectedId(null);
        setDrawerOpen(false);
      }
      return { ...prev, [id]: nextVal };
    });
  };

  const handleSelectCameraPreset = (presetId: CameraPresetId) => {
    setCameraPreset(presetId);
    setCameraPresetTrigger((n) => n + 1);
    if (presetId !== 'geral') {
      setAutoRotate(false);
    }
  };

  const active3DPhaseSpec = useMemo(() => {
    const idx = Math.min(
      LESION_PHASE_3D_SPECS.length - 1,
      Math.max(0, Math.round(lesionPhaseValue))
    );
    return LESION_PHASE_3D_SPECS[idx];
  }, [lesionPhaseValue]);

  // Smooth real-time progression playback across Mácula -> Pápula -> Vesícula -> Pústula -> Crosta
  useEffect(() => {
    if (!isPlayingProgression || skinViewMode !== 'fases_lesao') return;
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      setLesionPhaseValue((prev) => {
        const next = prev + dt * 0.52;
        return next > 4.0 ? 0.0 : next;
      });
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlayingProgression, skinViewMode]);

  const handleSetSkinViewMode = (mode: SkinViewMode) => {
    setSkinViewMode(mode);
    if (mode === 'fases_lesao') {
      setLayerStates((prev) => ({
        ...prev,
        pele: { visible: true, opacity: 100 },
      }));
      setVisibility((prev) => (prev.tegumento ? prev : { ...prev, tegumento: true }));
      setSkinFocusTrigger((n) => n + 1);
      setLeftTab('pele');
    } else {
      setIsPlayingProgression(false);
    }
  };

  const handleSelect3DPhase = (phaseIdx: number) => {
    setIsPlayingProgression(false);
    if (skinViewMode !== 'fases_lesao') {
      setSkinViewMode('fases_lesao');
      setLayerStates((prev) => ({
        ...prev,
        pele: { visible: true, opacity: 100 },
      }));
      setVisibility((prev) => (prev.tegumento ? prev : { ...prev, tegumento: true }));
      setSkinFocusTrigger((n) => n + 1);
    }
    setLesionPhaseValue(phaseIdx);
    const matchingStage = LESION_STAGES[phaseIdx];
    if (matchingStage) {
      setLesionDay(matchingStage.minDay);
    }
  };

  const handleResetView = () => {
    setSelectedId(null);
    setDrawerOpen(false);
    setInspectionMode('padrao');
    setExplodePct(0);
    setSkinViewMode('anatomia');
    setIsPlayingProgression(false);
    setActivePlanes({ sagital: false, frontal: false, transversal: false });
    setLayerStates(DEFAULT_LAYER_STATES);
    setVisibility(ALL_REGIONS_VISIBLE);
    setCameraPreset('geral');
    setCameraResetTrigger((n) => n + 1);
  };

  const handleTogglePlane = (planeId: keyof ActivePlanesState) => {
    setActivePlanes((prev) => ({ ...prev, [planeId]: !prev[planeId] }));
  };

  // Close drawers/modals on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomedImage) {
          setZoomedImage(null);
        } else if (secondaryModal) {
          setSecondaryModal(null);
        } else if (drawerOpen) {
          setDrawerOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedImage, drawerOpen, secondaryModal]);

  const handleAdminUploadPlate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isOwner || !currentPlate) return;

    setIsSavingPlate(true);
    setPlateFeedback(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      const idToken = await getAdminIdToken(true);
      if (!idToken) {
        throw new Error('Sessão administrativa expirada. Faça login novamente no topo da página.');
      }

      const res = await fetch('/api/anatomy-atlas', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Token': idToken,
        },
        body: JSON.stringify({
          idToken,
          customImages: { [currentPlate.adminSlot]: dataUrl },
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || 'Não foi possível salvar a prancha no servidor.');
      }

      if (payload.customImages) {
        setCustomImages(payload.customImages);
      } else {
        setCustomImages((prev) => ({ ...prev, [currentPlate.adminSlot]: dataUrl }));
      }
      setPlateFeedback({ type: 'ok', text: 'Prancha salva permanentemente no site.' });
    } catch (err) {
      setPlateFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao enviar imagem.',
      });
    } finally {
      setIsSavingPlate(false);
    }
  };

  const handleAdminRestorePlate = async () => {
    if (!isOwner || !currentPlate) return;
    setIsSavingPlate(true);
    setPlateFeedback(null);
    try {
      const idToken = await getAdminIdToken(true);
      if (!idToken) {
        throw new Error('Sessão administrativa expirada.');
      }
      const res = await fetch('/api/anatomy-atlas', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Token': idToken,
        },
        body: JSON.stringify({
          idToken,
          customImages: { [currentPlate.adminSlot]: '' },
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || 'Falha ao restaurar a prancha padrão.');
      }
      if (payload.customImages) {
        setCustomImages(payload.customImages);
      } else {
        setCustomImages((prev) => {
          const next = { ...prev };
          delete next[currentPlate.adminSlot];
          return next;
        });
      }
      setPlateFeedback({ type: 'ok', text: 'Prancha OpenStax padrão restaurada.' });
    } catch (err) {
      setPlateFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao restaurar prancha.',
      });
    } finally {
      setIsSavingPlate(false);
    }
  };

  const handleShareCurrentRegion = () => {
    if (!onShareToClassroom || !selectedRegion) return;
    onShareToClassroom({
      kind: 'assignment',
      title: `Anatomia Clínica 3D na Mpox: ${selectedRegion.name}`,
      description:
        `Estudo Anatômico e Fisiopatológico — Atlas Mpox · SUS\n` +
        `Região / Sistema: ${selectedRegion.name} (${selectedRegion.systemLabel})\n\n` +
        `Explicação para a comunidade:\n${selectedRegion.plainExplanation}\n\n` +
        `Base Fisiopatológica e Farmacêutica:\n${selectedRegion.pathophysiology}\n\n` +
        `Orientação no SUS:\n${selectedRegion.susGuidance}\n\n` +
        `Atividade:\n1. Explore o modelo 3D humano e a prancha científica OpenStax correspondente.\n` +
        `2. Relacione as estruturas anatômicas envolvidas com os sinais clínicos e o acolhimento no SUS.`,
      maxPoints: 100,
      topicName: '2. Anatomia Clínica e Fisiopatologia',
      sourceBadge: `Anatomia 3D · ${selectedRegion.shortLabel}`,
    });
  };

  const isDark = studioTheme === 'dark';

  return (
    <section
      className={`relative h-[calc(100dvh-56px)] min-h-[440px] w-full overflow-hidden select-none transition-colors duration-300 ${
        isDark ? 'bg-[#090E1A] text-slate-100' : 'bg-[#EEF4F9] text-[#0F172A]'
      }`}
      aria-label="Atlas Interativo de Anatomia Humana 3D na Mpox"
    >
      {/* Full-Viewport 3D Interactive Human Anatomy Canvas */}
      <HumanAnatomyScene
        selectedId={selectedId}
        onSelectRegion={handleSelectRegion}
        visibility={visibility}
        layerStates={layerStates}
        inspectionMode={inspectionMode}
        activePlanes={activePlanes}
        skinViewMode={skinViewMode}
        lesionPhaseValue={lesionPhaseValue}
        skinFocusTrigger={skinFocusTrigger}
        explodeTarget={explodePct / 100}
        autoRotate={autoRotate}
        showLabels={showLabels}
        studioTheme={studioTheme}
        cameraPreset={cameraPreset}
        cameraPresetTrigger={cameraPresetTrigger}
        cameraResetTrigger={cameraResetTrigger}
        focusTrigger={focusTrigger}
        leftPanelOpen={leftOpen}
        rightDrawerOpen={drawerOpen && Boolean(selectedRegion)}
      />

      {/* Top HUD Bar — Keeps center unobstructed for the 3D human body */}
      <div className="pointer-events-none absolute left-3 right-3 top-2.5 z-20 flex items-center justify-between gap-2">
        {/* Top-Left: Drawer Toggle + Editorial Lockup */}
        <div className="pointer-events-auto flex min-w-0 items-center gap-2">
          {!leftOpen && (
            <button
              type="button"
              onClick={() => setLeftOpen(true)}
              title="Abrir dissecção em camadas"
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-md transition ${
                isDark
                  ? 'border-slate-700/80 bg-[#0F172A]/95 text-slate-100 hover:border-sky-400/70 hover:bg-[#162235]'
                  : 'border-[#CBD5E1] bg-white/96 text-[#0F172A] hover:border-[#0052A3] hover:bg-[#F0F7FD]'
              }`}
            >
              <Menu
                className={`h-4 w-4 ${isDark ? 'text-sky-400' : 'text-[#0052A3]'}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Camadas</span>
            </button>
          )}

          <div
            className={`min-w-0 rounded-xl border px-3 py-1.5 shadow-md ${
              isDark
                ? 'border-slate-700/75 bg-[#0F172A]/92'
                : 'border-[#CBD5E1] bg-white/95'
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${isDark ? 'bg-sky-400' : 'bg-[#0052A3]'}`}
                aria-hidden="true"
              />
              <h1
                className={`truncate font-display text-xs font-bold tracking-tight whitespace-nowrap sm:text-sm ${
                  isDark ? 'text-slate-50' : 'text-[#0F172A]'
                }`}
              >
                Atlas de Anatomia Humana 3D
              </h1>
            </div>
            <p
              className={`mt-0.5 hidden truncate text-[11px] xl:block ${
                isDark ? 'text-slate-400' : 'text-[#475569]'
              }`}
            >
              Esqueleto BodyParts3D · Órgãos de Tomografia · Clique para ficha clínica
            </p>
          </div>
        </div>

        {/* Top-Right: Quick Camera Views + Studio Toolbar */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          {/* Quick Camera Views */}
          <div
            role="group"
            aria-label="Vistas rápidas de câmera"
            className={`hidden md:flex items-center gap-0.5 rounded-xl border p-1 shadow-md ${
              isDark
                ? 'border-slate-700/80 bg-[#0F172A]/94'
                : 'border-[#CBD5E1] bg-white/96'
            }`}
          >
            {CAMERA_PRESETS.map((preset) => {
              const active = cameraPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectCameraPreset(preset.id)}
                  className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? isDark
                        ? 'bg-sky-500/25 text-sky-200'
                        : 'bg-[#0052A3] text-white'
                      : isDark
                        ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                        : 'text-[#334155] hover:bg-[#F1F5F9]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Studio & Reset Controls */}
          <div
            className={`flex items-center gap-1 rounded-xl border p-1 shadow-md ${
              isDark
                ? 'border-slate-700/80 bg-[#0F172A]/94'
                : 'border-[#CBD5E1] bg-white/96'
            }`}
          >
            <button
              type="button"
              onClick={() => setStudioTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title={isDark ? 'Alternar para estúdio claro' : 'Alternar para estúdio escuro'}
              aria-label={isDark ? 'Alternar para estúdio claro' : 'Alternar para estúdio escuro'}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                isDark
                  ? 'text-amber-300 hover:bg-slate-800'
                  : 'text-[#334155] hover:bg-[#F1F5F9]'
              }`}
            >
              {isDark ? (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="hidden xl:inline">{isDark ? 'Claro' : 'Escuro'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              aria-pressed={showLabels}
              title={showLabels ? 'Ocultar linhas guia e rótulos' : 'Exibir linhas guia e rótulos'}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                showLabels
                  ? isDark
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'bg-[#E6F0FA] text-[#0052A3]'
                  : isDark
                    ? 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    : 'text-[#64748B] hover:bg-[#F1F5F9]'
              }`}
            >
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">Rótulos</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              aria-pressed={autoRotate}
              title={autoRotate ? 'Pausar rotação automática' : 'Ativar rotação automática'}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                autoRotate
                  ? isDark
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'bg-[#E6F0FA] text-[#0052A3]'
                  : isDark
                    ? 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    : 'text-[#64748B] hover:bg-[#F1F5F9]'
              }`}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Girar</span>
            </button>

            <button
              type="button"
              onClick={handleResetView}
              title="Resetar câmera e camadas"
              aria-label="Resetar câmera e camadas"
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                isDark
                  ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  : 'text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <span
              className={`mx-0.5 h-4 w-px ${isDark ? 'bg-slate-700' : 'bg-[#E2E8F0]'}`}
              aria-hidden="true"
            />

            <button
              type="button"
              onClick={() => setSecondaryModal('sources')}
              title="Repositórios abertos 3D & Pranchas (BodyParts3D, TotalSegmentator, OpenStax & BioArt)"
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                isDark
                  ? 'text-slate-200 hover:bg-slate-800 hover:text-sky-300'
                  : 'text-[#0F172A] hover:bg-[#F0F7FD] hover:text-[#0052A3]'
              }`}
            >
              <BookOpen
                className={`h-3.5 w-3.5 ${isDark ? 'text-sky-400' : 'text-[#0052A3]'}`}
                aria-hidden="true"
              />
              <span className="hidden md:inline">Fontes</span>
            </button>
          </div>
        </div>
      </div>

      {/* Slimmer 2-Tab Left Dissection Panel (Camadas | Pele 3D) */}
      <aside
        aria-label="Dissecção em Camadas e Controles 3D"
        className={`absolute bottom-2.5 left-3 top-[60px] z-20 flex w-[276px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border shadow-2xl transition-all duration-300 ${
          isDark
            ? 'border-slate-700/80 bg-[#0F172A]/95 text-slate-100'
            : 'border-[#CBD5E1] bg-white/96 text-[#0F172A]'
        } ${
          leftOpen
            ? 'translate-x-0 opacity-100 pointer-events-auto'
            : '-translate-x-[120%] opacity-0 pointer-events-none'
        }`}
      >
        {/* Segmented 2-Tab Header */}
        <div
          className={`flex items-center justify-between gap-2 border-b px-3 py-2.5 ${
            isDark ? 'border-slate-800 bg-[#0B1220]' : 'border-[#E2E8F0] bg-[#F8FAFC]'
          }`}
        >
          <div
            className={`grid flex-1 grid-cols-2 gap-1 rounded-xl p-1 ${
              isDark ? 'bg-slate-900/90' : 'bg-[#E2E8F0]/70'
            }`}
          >
            <button
              type="button"
              onClick={() => setLeftTab('camadas')}
              className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                leftTab === 'camadas'
                  ? isDark
                    ? 'bg-sky-500/20 text-sky-300 shadow-xs'
                    : 'bg-white text-[#0052A3] shadow-xs'
                  : isDark
                    ? 'text-slate-400 hover:text-slate-200'
                    : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Camadas</span>
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('pele')}
              className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                leftTab === 'pele'
                  ? isDark
                    ? 'bg-amber-500/20 text-amber-300 shadow-xs'
                    : 'bg-white text-[#B45309] shadow-xs'
                  : isDark
                    ? 'text-slate-400 hover:text-slate-200'
                    : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pele 3D</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setLeftOpen(false)}
            title="Recolher painel"
            aria-label="Recolher painel"
            className={`rounded-lg p-1.5 transition ${
              isDark
                ? 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                : 'text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A]'
            }`}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Panel Scroll Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto p-3">
          {leftTab === 'camadas' ? (
            <>
              {/* Inspection Mode: Padrão / Raio-X / Isolar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <p
                    className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${
                      isDark ? 'text-slate-400' : 'text-[#475569]'
                    }`}
                  >
                    <Scan className="h-3 w-3" aria-hidden="true" />
                    <span>Modo de Inspeção</span>
                  </p>
                  {selectedId && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(null);
                        setDrawerOpen(false);
                        setInspectionMode('padrao');
                      }}
                      className={`text-[10px] font-semibold hover:underline ${
                        isDark ? 'text-sky-400' : 'text-[#0052A3]'
                      }`}
                    >
                      Limpar foco
                    </button>
                  )}
                </div>

                <div
                  className={`grid grid-cols-3 gap-1 rounded-xl border p-1 ${
                    isDark
                      ? 'border-slate-800 bg-slate-900/90'
                      : 'border-[#E2E8F0] bg-[#F1F5F9]'
                  }`}
                >
                  {(
                    [
                      { id: 'padrao', label: 'Padrão' },
                      { id: 'raiox', label: 'Raio-X' },
                      { id: 'isolar', label: 'Isolar' },
                    ] as const
                  ).map((m) => {
                    const active = inspectionMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setInspectionMode(m.id)}
                        className={`whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                          active
                            ? isDark
                              ? 'bg-sky-500/25 text-sky-200 shadow-xs'
                              : 'bg-white text-[#0052A3] shadow-xs'
                            : isDark
                              ? 'text-slate-400 hover:text-slate-200'
                              : 'text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
                {inspectionMode !== 'padrao' && !selectedId && (
                  <p
                    className={`text-[10px] leading-snug ${
                      isDark ? 'text-sky-300/80' : 'text-[#0052A3]'
                    }`}
                  >
                    Clique em qualquer órgão ou rótulo para aplicar o modo{' '}
                    {inspectionMode === 'raiox' ? 'Raio-X' : 'Isolar'}.
                  </p>
                )}
              </div>

              {/* Quick Layer Presets */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSkinViewMode('anatomia');
                    setIsPlayingProgression(false);
                    setVisibility(ALL_REGIONS_VISIBLE);
                    setLayerStates(DEFAULT_LAYER_STATES);
                  }}
                  className={`whitespace-nowrap rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                    layerStates.pele.visible && layerStates.pele.opacity >= 70
                      ? isDark
                        ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                        : 'border-[#0052A3]/40 bg-[#E6F0FA] text-[#0052A3]'
                      : isDark
                        ? 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                        : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155] hover:bg-[#F0F7FD]'
                  }`}
                >
                  Corpo Completo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSkinViewMode('anatomia');
                    setIsPlayingProgression(false);
                    setVisibility(ALL_REGIONS_VISIBLE);
                    setLayerStates(DISSECTION_LAYER_STATES);
                  }}
                  className={`whitespace-nowrap rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                    !layerStates.pele.visible || layerStates.pele.opacity < 20
                      ? isDark
                        ? 'border-teal-500/50 bg-teal-500/15 text-teal-300'
                        : 'border-[#0F766E]/40 bg-[#F0FDFA] text-[#0F766E]'
                      : isDark
                        ? 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                        : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155] hover:bg-[#F0FDFA]'
                  }`}
                >
                  Dissecção Interna
                </button>
              </div>

              {/* 4 Dissection Strata Cards with Opacity Sliders */}
              <div className="space-y-2">
                <p
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    isDark ? 'text-slate-400' : 'text-[#475569]'
                  }`}
                >
                  Transparência por Camada
                </p>
                {ANATOMY_LAYERS.map((layer) => {
                  const st = layerStates[layer.id];
                  const isVis = st.visible && st.opacity > 0;
                  return (
                    <div
                      key={layer.id}
                      className={`rounded-xl border px-2.5 py-2 transition ${
                        isDark
                          ? 'border-slate-800/90 bg-slate-900/65'
                          : 'border-[#E2E8F0] bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/20"
                            style={{
                              backgroundColor: layer.colorHex,
                              opacity: isVis ? 1 : 0.3,
                            }}
                            aria-hidden="true"
                          />
                          <span
                            className={`truncate text-xs font-semibold ${
                              isVis
                                ? isDark
                                  ? 'text-slate-100'
                                  : 'text-[#0F172A]'
                                : isDark
                                  ? 'text-slate-500'
                                  : 'text-[#94A3B8]'
                            }`}
                          >
                            {layer.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span
                            className={`font-mono text-[10px] font-semibold tabular-nums ${
                              isDark ? 'text-slate-400' : 'text-[#64748B]'
                            }`}
                          >
                            {st.visible ? `${st.opacity}%` : '0%'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggleLayerVisibility(layer.id)}
                            title={isVis ? `Ocultar ${layer.shortLabel}` : `Exibir ${layer.shortLabel}`}
                            aria-label={
                              isVis ? `Ocultar ${layer.shortLabel}` : `Exibir ${layer.shortLabel}`
                            }
                            className={`rounded-md p-1 transition ${
                              isVis
                                ? isDark
                                  ? 'text-sky-400 hover:bg-sky-500/15'
                                  : 'text-[#0052A3] hover:bg-[#0052A3]/10'
                                : isDark
                                  ? 'text-slate-600 hover:bg-slate-800 hover:text-slate-300'
                                  : 'text-[#94A3B8] hover:bg-[#E2E8F0]'
                            }`}
                          >
                            {isVis ? (
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={st.visible ? st.opacity : 0}
                        onChange={(e) => handleLayerOpacityChange(layer.id, Number(e.target.value))}
                        aria-label={`Opacidade de ${layer.label}`}
                        className={`mt-1.5 h-1.5 w-full cursor-pointer appearance-none rounded-full ${
                          isDark ? 'bg-slate-800 accent-sky-400' : 'bg-[#CBD5E1] accent-[#0052A3]'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>

              {/* 8 Clickable Anatomical Clinical Regions */}
              <div
                className={`space-y-1.5 border-t pt-3 ${
                  isDark ? 'border-slate-800' : 'border-[#E2E8F0]'
                }`}
              >
                <p
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    isDark ? 'text-slate-400' : 'text-[#475569]'
                  }`}
                >
                  Estruturas Clínicas da Mpox
                </p>
                <div className="space-y-1">
                  {ANATOMY_REGIONS.map((region) => {
                    const isVis = visibility[region.id] !== false;
                    const isSel = selectedId === region.id;
                    return (
                      <div
                        key={region.id}
                        onClick={() => handleSelectRegion(region.id)}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 transition ${
                          isDark
                            ? isSel
                              ? 'border-sky-400/70 bg-sky-500/15'
                              : 'border-slate-800/90 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-800/70'
                            : isSel
                              ? 'border-[#0052A3] bg-[#E6F0FA]'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0052A3]/45 hover:bg-[#F0F7FD]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="font-mono text-[10px] font-bold tabular-nums"
                            style={{ color: region.colorHex, opacity: isVis ? 1 : 0.3 }}
                          >
                            {region.number}
                          </span>
                          <p
                            className={`truncate text-xs font-semibold ${
                              isVis
                                ? isDark
                                  ? isSel
                                    ? 'text-sky-200'
                                    : 'text-slate-100'
                                  : isSel
                                    ? 'text-[#003E7E]'
                                    : 'text-[#0F172A]'
                                : isDark
                                  ? 'text-slate-500 line-through'
                                  : 'text-[#94A3B8] line-through'
                            }`}
                          >
                            {region.shortLabel}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => handleToggleRegionVisibility(region.id, e)}
                          title={
                            isVis ? `Ocultar ${region.shortLabel}` : `Exibir ${region.shortLabel}`
                          }
                          aria-label={
                            isVis ? `Ocultar ${region.shortLabel}` : `Exibir ${region.shortLabel}`
                          }
                          className={`shrink-0 rounded-md p-1 transition ${
                            isVis
                              ? isDark
                                ? 'text-sky-400 hover:bg-sky-500/15'
                                : 'text-[#0052A3] hover:bg-[#0052A3]/10'
                              : isDark
                                ? 'text-slate-600 hover:bg-slate-800 hover:text-slate-300'
                                : 'text-[#94A3B8] hover:bg-[#E2E8F0]'
                          }`}
                        >
                          {isVis ? (
                            <Eye className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <EyeOff className="h-3 w-3" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Exploded View Slider */}
              <div
                className={`space-y-1.5 border-t pt-3 ${
                  isDark ? 'border-slate-800' : 'border-[#E2E8F0]'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span
                    className={`flex items-center gap-1.5 font-semibold ${
                      isDark ? 'text-slate-200' : 'text-[#1E293B]'
                    }`}
                  >
                    <Maximize2
                      className={`h-3.5 w-3.5 ${isDark ? 'text-sky-400' : 'text-[#0E7490]'}`}
                      aria-hidden="true"
                    />
                    <span>Vista Explodida</span>
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold tabular-nums ${
                      isDark ? 'text-sky-300' : 'text-[#0052A3]'
                    }`}
                  >
                    {explodePct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={explodePct}
                  onChange={(e) => setExplodePct(Number(e.target.value))}
                  aria-label="Separar sistemas anatômicos em vista explodida"
                  className={`h-1.5 w-full cursor-pointer appearance-none rounded-full ${
                    isDark ? 'bg-slate-800 accent-sky-400' : 'bg-[#CBD5E1] accent-[#0052A3]'
                  }`}
                />
              </div>

              {/* 3D Cutting Planes */}
              <div
                className={`space-y-2 border-t pt-3 ${
                  isDark ? 'border-slate-800' : 'border-[#E2E8F0]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <p
                    className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${
                      isDark ? 'text-slate-400' : 'text-[#475569]'
                    }`}
                  >
                    <Compass
                      className={`h-3.5 w-3.5 ${isDark ? 'text-sky-400' : 'text-[#0052A3]'}`}
                      aria-hidden="true"
                    />
                    <span>Planos 3D</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setSecondaryModal('planes')}
                    className={`text-[11px] font-semibold hover:underline ${
                      isDark ? 'text-sky-400' : 'text-[#0052A3]'
                    }`}
                  >
                    Guia
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {ANATOMICAL_PLANES.map((plane) => {
                    const isOn = activePlanes[plane.id];
                    return (
                      <button
                        key={plane.id}
                        type="button"
                        onClick={() => handleTogglePlane(plane.id)}
                        aria-pressed={isOn}
                        className={`rounded-lg border px-1.5 py-1.5 text-[11px] font-semibold transition ${
                          isOn
                            ? isDark
                              ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                              : 'border-[#0052A3] bg-[#0052A3] text-white'
                            : isDark
                              ? 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                              : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155] hover:border-[#0052A3]/50 hover:bg-[#F0F7FD]'
                        }`}
                      >
                        {plane.name.replace('Plano ', '')}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            /* TAB 2: PELE 3D & PROGRESSÃO DAS LESÕES (SHADERS GLSL) */
            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <p
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    isDark ? 'text-slate-400' : 'text-[#475569]'
                  }`}
                >
                  Superfície do Modelo 3D
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSetSkinViewMode('anatomia')}
                    aria-pressed={skinViewMode === 'anatomia'}
                    className={`rounded-xl border px-2 py-2 text-[11px] font-semibold transition ${
                      skinViewMode === 'anatomia'
                        ? isDark
                          ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                          : 'border-[#0052A3] bg-[#0052A3] text-white'
                        : isDark
                          ? 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                          : 'border-[#CBD5E1] bg-white text-[#334155]'
                    }`}
                  >
                    Vidro Médico
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetSkinViewMode('fases_lesao')}
                    aria-pressed={skinViewMode === 'fases_lesao'}
                    className={`rounded-xl border px-2 py-2 text-[11px] font-semibold transition ${
                      skinViewMode === 'fases_lesao'
                        ? 'border-amber-500 bg-amber-500 text-slate-950'
                        : isDark
                          ? 'border-amber-500/35 bg-amber-500/10 text-amber-300 hover:border-amber-400'
                          : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                    }`}
                  >
                    Pele Clínica
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p
                    className={`text-[10px] font-bold uppercase tracking-wider ${
                      isDark ? 'text-slate-400' : 'text-[#475569]'
                    }`}
                  >
                    Fases da Lesão
                  </p>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      isDark
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-[#FEF3C7] text-[#92400E]'
                    }`}
                  >
                    {active3DPhaseSpec.dayRange}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {LESION_PHASE_3D_SPECS.map((phase) => {
                    const isActive =
                      skinViewMode === 'fases_lesao' && active3DPhaseSpec.id === phase.id;
                    return (
                      <button
                        key={phase.id}
                        type="button"
                        onClick={() => handleSelect3DPhase(phase.index)}
                        className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold transition ${
                          isActive
                            ? isDark
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-[#D97706] bg-[#FEF3C7] text-[#78350F]'
                            : isDark
                              ? 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-[#D97706]/50'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/25"
                          style={{ backgroundColor: phase.colorHex }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{phase.label}</span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      if (skinViewMode !== 'fases_lesao') {
                        handleSetSkinViewMode('fases_lesao');
                      }
                      setIsPlayingProgression((p) => !p);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                      isPlayingProgression
                        ? 'border-teal-400 bg-teal-500 text-slate-950'
                        : isDark
                          ? 'border-sky-500/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                          : 'border-[#0052A3]/40 bg-[#F0F7FD] text-[#0052A3] hover:bg-[#E6F0FA]'
                    }`}
                  >
                    {isPlayingProgression ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pausar</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Simular</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Continuous Morph Slider */}
                <div className="pt-1">
                  <input
                    type="range"
                    min={0}
                    max={4}
                    step={0.02}
                    value={lesionPhaseValue}
                    onChange={(e) => {
                      if (skinViewMode !== 'fases_lesao') {
                        handleSetSkinViewMode('fases_lesao');
                      }
                      setIsPlayingProgression(false);
                      setLesionPhaseValue(Number(e.target.value));
                    }}
                    aria-label="Progressão contínua das fases da lesão na pele 3D"
                    className={`h-1.5 w-full cursor-pointer appearance-none rounded-full ${
                      isDark ? 'bg-slate-800 accent-amber-400' : 'bg-[#FDE68A] accent-[#D97706]'
                    }`}
                  />
                </div>
              </div>

              {/* Concise Clinical Morphology Card */}
              <div
                className={`space-y-1.5 rounded-xl border p-3 text-xs ${
                  isDark
                    ? 'border-slate-800 bg-slate-900/80'
                    : 'border-[#FDE68A] bg-[#FFFBEB]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-bold ${isDark ? 'text-slate-100' : 'text-[#0F172A]'}`}>
                    {active3DPhaseSpec.label}
                  </span>
                  <span
                    className={`text-[10px] font-bold ${
                      isDark ? 'text-rose-400' : 'text-[#B91C1C]'
                    }`}
                  >
                    {active3DPhaseSpec.infectiousBadge}
                  </span>
                </div>
                <p
                  className={`text-[11px] leading-relaxed ${
                    isDark ? 'text-slate-300' : 'text-[#475569]'
                  }`}
                >
                  {active3DPhaseSpec.shortMorphology}
                </p>
                <button
                  type="button"
                  onClick={() => setSecondaryModal('lesions')}
                  className={`mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold hover:underline ${
                    isDark ? 'text-amber-300' : 'text-[#B45309]'
                  }`}
                >
                  <Microscope className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ver histologia completa (Dia 1–28) →</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Minimal Footer Interaction Hint */}
        <div
          className={`flex items-center justify-between border-t px-3.5 py-2 text-[10px] font-medium ${
            isDark
              ? 'border-slate-800 bg-[#0B1220] text-slate-400'
              : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]'
          }`}
        >
          <span>Arrastar: girar</span>
          <span>Scroll: zoom</span>
          <span>Clique: ficha</span>
        </div>
      </aside>

      {/* Single-Row Adaptive Bottom Floating Dock */}
      <div
        className={`pointer-events-none absolute inset-x-3 bottom-2.5 z-20 flex items-center justify-center transition-all duration-300 ${
          leftOpen && !drawerOpen ? 'lg:pl-[288px]' : ''
        }`}
      >
        {skinViewMode === 'fases_lesao' ? (
          <div
            className={`pointer-events-auto flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border px-2.5 py-1.5 shadow-xl ${
              isDark
                ? 'border-slate-700/85 bg-[#0F172A]/95'
                : 'border-[#CBD5E1] bg-white/96'
            }`}
          >
            {LESION_PHASE_3D_SPECS.map((phase) => {
              const isActive = active3DPhaseSpec.id === phase.id;
              return (
                <button
                  key={phase.id}
                  type="button"
                  onClick={() => handleSelect3DPhase(phase.index)}
                  className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 shadow-xs'
                      : isDark
                        ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                        : 'text-[#334155] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full ring-1 ring-white/30"
                    style={{ backgroundColor: isActive ? '#0F172A' : phase.colorHex }}
                    aria-hidden="true"
                  />
                  <span>{phase.label}</span>
                </button>
              );
            })}

            <span
              className={`mx-0.5 h-4 w-px shrink-0 ${isDark ? 'bg-slate-700' : 'bg-[#E2E8F0]'}`}
              aria-hidden="true"
            />

            <button
              type="button"
              onClick={() => setIsPlayingProgression((p) => !p)}
              title={isPlayingProgression ? 'Pausar progressão' : 'Reproduzir progressão clínica'}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
                isPlayingProgression
                  ? 'bg-teal-500 text-slate-950'
                  : isDark
                    ? 'bg-sky-500/20 text-sky-300 hover:bg-sky-500/30'
                    : 'bg-[#E6F0FA] text-[#0052A3] hover:bg-[#D5E6F7]'
              }`}
            >
              {isPlayingProgression ? (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="hidden md:inline">
                {isPlayingProgression ? 'Pausar' : 'Evoluir'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSetSkinViewMode('anatomia')}
              title="Voltar ao modo anatômico padrão"
              className={`shrink-0 rounded-xl p-1 transition ${
                isDark
                  ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  : 'text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
              }`}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div
            className={`pointer-events-auto flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border p-1 shadow-xl ${
              isDark
                ? 'border-slate-700/85 bg-[#0F172A]/95'
                : 'border-[#CBD5E1] bg-white/96'
            }`}
          >
            <button
              type="button"
              onClick={() => handleSetSkinViewMode('fases_lesao')}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                isDark
                  ? 'bg-amber-500/18 text-amber-300 hover:bg-amber-500/28'
                  : 'bg-[#FFFBEB] text-[#92400E] hover:bg-[#FEF3C7]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Fases da Lesão 3D</span>
            </button>

            <button
              type="button"
              onClick={() => setSecondaryModal('lesions')}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                isDark
                  ? 'text-slate-200 hover:bg-slate-800'
                  : 'text-[#334155] hover:bg-[#F1F5F9]'
              }`}
            >
              <Microscope
                className={`h-3.5 w-3.5 ${isDark ? 'text-amber-400' : 'text-[#D97706]'}`}
                aria-hidden="true"
              />
              <span>Histologia</span>
            </button>

            <button
              type="button"
              onClick={() => setSecondaryModal('differential')}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                isDark
                  ? 'text-slate-200 hover:bg-slate-800'
                  : 'text-[#334155] hover:bg-[#F1F5F9]'
              }`}
            >
              <Stethoscope
                className={`h-3.5 w-3.5 ${isDark ? 'text-teal-400' : 'text-[#0F766E]'}`}
                aria-hidden="true"
              />
              <span>Diagnóstico Diferencial</span>
            </button>

            <button
              type="button"
              onClick={() => setSecondaryModal('planes')}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                isDark
                  ? 'text-slate-200 hover:bg-slate-800'
                  : 'text-[#334155] hover:bg-[#F1F5F9]'
              }`}
            >
              <Compass
                className={`h-3.5 w-3.5 ${isDark ? 'text-sky-400' : 'text-[#0052A3]'}`}
                aria-hidden="true"
              />
              <span>Planos & Termos</span>
            </button>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* NON-BLOCKING RIGHT CLINICAL SLIDE-OVER DRAWER (Keeps 3D Organ Live)   */}
      {/* ===================================================================== */}
      {drawerOpen && selectedRegion && (
        <aside
          aria-label={`Ficha clínica: ${selectedRegion.name}`}
          className="select-text fixed inset-x-3 bottom-3 z-40 flex max-h-[72vh] flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white text-[#0F172A] shadow-2xl lg:inset-x-auto lg:bottom-14 lg:right-3 lg:top-[60px] lg:max-h-none lg:w-[432px]"
        >
          {/* Color-coded Anatomical Top Accent Rule */}
          <div
            className="h-1.5 w-full shrink-0"
            style={{ backgroundColor: selectedRegion.colorHex }}
            aria-hidden="true"
          />

          {/* Drawer Header */}
          <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold text-white shadow-xs"
                  style={{ backgroundColor: selectedRegion.colorHex }}
                >
                  {selectedRegion.number}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                      {selectedRegion.systemLabel}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${getClinicalTagStyle(
                        selectedRegion.clinicalTag
                      )}`}
                    >
                      {selectedRegion.clinicalTag}
                    </span>
                  </div>
                  <h2 className="mt-0.5 truncate font-display text-sm font-bold text-[#0F172A] sm:text-base">
                    {selectedRegion.name}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fechar ficha anatômica"
                className="shrink-0 rounded-lg border border-[#CBD5E1] bg-white p-1.5 text-[#475569] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Direct Isolate / X-Ray / Refocus Action Bar inside Drawer Header */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white p-0.5">
                {(
                  [
                    { id: 'padrao', label: 'Padrão' },
                    { id: 'raiox', label: 'Raio-X' },
                    { id: 'isolar', label: 'Isolar' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setInspectionMode(m.id)}
                    className={`whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                      inspectionMode === m.id
                        ? 'bg-[#0052A3] text-white'
                        : 'text-[#475569] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFocusTrigger((n) => n + 1)}
                  title="Centralizar câmera neste órgão"
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155] transition hover:border-[#0052A3] hover:text-[#0052A3]"
                >
                  <Crosshair className="h-3 w-3" aria-hidden="true" />
                  <span>Focar</span>
                </button>

                {isOwner && onShareToClassroom && (
                  <button
                    type="button"
                    onClick={handleShareCurrentRegion}
                    title="Publicar ficha no Google Classroom"
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#99F6E4] bg-[#F0FDFA] px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] transition hover:bg-[#0F766E] hover:text-white"
                  >
                    <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Classroom</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Drawer Scrollable Clinical Content */}
          <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
            {/* Plain Language Summary */}
            <div className="rounded-xl border border-[#BFD7EE] bg-[#F0F7FD] p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#0052A3]">
                Explicação em linguagem simples
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#0F172A] sm:text-sm">
                {selectedRegion.plainExplanation}
              </p>
            </div>

            {/* Anatomical Structures */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                Estruturas anatômicas envolvidas
              </p>
              <ul className="mt-1.5 space-y-1">
                {selectedRegion.anatomicalStructures.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs text-[#1E293B]">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: selectedRegion.colorHex }}
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Pathophysiology */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">
                <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Fisiopatologia e Farmácia Clínica</span>
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                {selectedRegion.pathophysiology}
              </p>
            </div>

            {/* SUS Guidance */}
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#B45309]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Atenção e Orientação no SUS</span>
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#78350F]">
                {selectedRegion.susGuidance}
              </p>
            </div>

            {/* Contextual Interactive Module — SKIN / LESIONS */}
            {selectedRegion.id === 'tegumento' && (
              <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
                  <span className="text-xs font-bold text-[#0F172A]">
                    Explorar Pele e Lesões da Mpox
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setSkinSubTab('fases')}
                      className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                        skinSubTab === 'fases'
                          ? 'bg-[#D97706] text-white'
                          : 'border border-[#CBD5E1] bg-white text-[#475569]'
                      }`}
                    >
                      5 Fases (Dia 1–28)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSkinSubTab('camadas')}
                      className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                        skinSubTab === 'camadas'
                          ? 'bg-[#0052A3] text-white'
                          : 'border border-[#CBD5E1] bg-white text-[#475569]'
                      }`}
                    >
                      Camadas da Pele
                    </button>
                  </div>
                </div>

                {skinSubTab === 'fases' ? (
                  <div className="mt-2.5 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#334155]">Linha do tempo</span>
                      <span className="font-mono font-bold tabular-nums text-[#B45309]">
                        Dia {lesionDay} · {activeLesionStage.name}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={28}
                      value={lesionDay}
                      onChange={(e) => setLesionDay(Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#CBD5E1] accent-[#D97706]"
                    />
                    <div className="flex flex-wrap gap-1">
                      {LESION_STAGES.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setLesionDay(st.minDay)}
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
                            activeLesionStage.id === st.id
                              ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                              : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#D97706]/50'
                          }`}
                        >
                          {st.name}
                        </button>
                      ))}
                    </div>
                    <div className="space-y-1 rounded-lg border border-[#E2E8F0] bg-white p-2.5 text-xs">
                      <p className="font-semibold text-[#0F172A]">
                        {activeLesionStage.dayRange} — {activeLesionStage.infectiousLabel}
                      </p>
                      <p className="text-[#334155]">{activeLesionStage.plainSummary}</p>
                      <p className="text-[#475569]">
                        <strong className="text-[#0F172A]">Histologia:</strong>{' '}
                        {activeLesionStage.histologyDetail}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2.5 space-y-2.5">
                    <div className="grid grid-cols-3 gap-1.5">
                      {SKIN_LAYERS.map((layer) => (
                        <button
                          key={layer.id}
                          type="button"
                          onClick={() => setActiveSkinLayerId(layer.id)}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                            activeSkinLayer.id === layer.id
                              ? 'border-[#0052A3] bg-[#E6F0FA] text-[#003E7E]'
                              : 'border-[#E2E8F0] bg-white text-[#475569]'
                          }`}
                        >
                          {layer.name.split(' ')[0]}
                        </button>
                      ))}
                    </div>
                    <div className="space-y-1 rounded-lg border border-[#E2E8F0] bg-white p-2.5 text-xs">
                      <p className="font-bold text-[#0F172A]">{activeSkinLayer.subtitle}</p>
                      <p className="text-[#334155]">{activeSkinLayer.mpoxImpact}</p>
                      <p className="text-[#0F766E]">
                        <strong>Cuidado farmacêutico:</strong> {activeSkinLayer.pharmacyCare}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Contextual Interactive Module — LYMPH NODES */}
            {(selectedRegion.id === 'cervical' ||
              selectedRegion.id === 'axilar' ||
              selectedRegion.id === 'inguinal') && (
              <div className="space-y-2.5 rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F766E]">
                    Por dentro do linfonodo (Histologia)
                  </span>
                  <button
                    type="button"
                    onClick={() => setSecondaryModal('differential')}
                    className="text-[11px] font-semibold text-[#0052A3] hover:underline"
                  >
                    Comparar com Catapora / Sífilis →
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {LYMPH_NODE_ZONES.map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setActiveLymphZoneId(z.id)}
                      className={`rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold transition ${
                        activeLymphZone.id === z.id
                          ? 'border-[#0F766E] bg-[#0F766E] text-white'
                          : 'border-[#CCFBF1] bg-white text-[#115E59] hover:border-[#0F766E]'
                      }`}
                    >
                      {z.label}
                    </button>
                  ))}
                </div>
                <div className="space-y-1 rounded-lg border border-[#CCFBF1] bg-white p-2.5 text-xs">
                  <p className="font-semibold text-[#0F172A]">{activeLymphZone.plainSummary}</p>
                  <p className="text-[#475569]">{activeLymphZone.histologyRole}</p>
                </div>
              </div>
            )}

            {/* Contextual Interactive Module — RESPIRATORY */}
            {selectedRegion.id === 'respiratorio' && (
              <div className="space-y-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5">
                <span className="text-xs font-bold text-[#0F172A]">
                  Porção Condutora vs. Porção Respiratória (Hematose)
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {RESPIRATORY_ZONES.map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setActiveRespZoneId(z.id)}
                      className={`rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold transition ${
                        activeRespZone.id === z.id
                          ? 'border-[#C85A6E] bg-[#C85A6E] text-white'
                          : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#C85A6E]'
                      }`}
                    >
                      <span className="block text-[9px] opacity-80">{z.portion}</span>
                      <span>{z.title.split(',')[0]}</span>
                    </button>
                  ))}
                </div>
                <div className="space-y-1 rounded-lg border border-[#E2E8F0] bg-white p-2.5 text-xs">
                  <p className="font-semibold text-[#0F172A]">{activeRespZone.title}</p>
                  <p className="text-[#334155]">{activeRespZone.plainSummary}</p>
                  <p className="text-[#9F1239]">
                    <strong>Relevância na Mpox:</strong> {activeRespZone.mpoxRelevance}
                  </p>
                </div>
              </div>
            )}

            {/* Scientific Plate Card (OpenStax / Custom Upload) */}
            <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                  Prancha Anatômica Científica
                </p>
                {effectivePlates.length > 1 && (
                  <div className="flex flex-wrap gap-1">
                    {effectivePlates.map((pl, idx) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => {
                          setActivePlateIdx(idx);
                          setPlateFeedback(null);
                        }}
                        className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold transition ${
                          activePlateIdx === idx
                            ? 'border-[#0052A3] bg-[#0052A3] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0052A3]'
                        }`}
                      >
                        {pl.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {currentPlate && currentPlateSrc && (
                <div className="overflow-hidden rounded-xl border border-[#CBD5E1] bg-[#F8FAFC]">
                  <div className="relative flex min-h-[200px] items-center justify-center bg-white p-2.5">
                    <img
                      src={currentPlateSrc}
                      alt={currentPlate.label}
                      className="max-h-[250px] w-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setZoomedImage({
                          src: currentPlateSrc,
                          title: currentPlate.label,
                          credit: currentPlateHasCustom
                            ? 'Prancha personalizada pela coordenação do projeto'
                            : currentPlate.credit,
                        })
                      }
                      title="Ampliar prancha científica"
                      className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white/95 px-2 py-1 text-[11px] font-semibold text-[#0F172A] shadow-sm transition hover:border-[#0052A3] hover:text-[#0052A3]"
                    >
                      <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ampliar</span>
                    </button>
                  </div>

                  <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                    <p className="font-semibold text-[#0F172A]">{currentPlate.label}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#475569]">
                      {currentPlate.caption}
                    </p>
                    <p className="mt-1.5 text-[10px] font-medium text-[#64748B]">
                      Crédito:{' '}
                      {currentPlateHasCustom
                        ? 'Imagem personalizada (Coordenação · Atlas Mpox)'
                        : currentPlate.credit}
                    </p>
                  </div>
                </div>
              )}

              {/* Admin-Only Plate Customization */}
              {isOwner && currentPlate && (
                <div className="rounded-xl border border-dashed border-[#94A3B8] bg-[#F8FAFC] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold text-[#0F172A]">
                        Modo Administradora · Trocar Prancha
                      </p>
                      <p className="text-[10px] text-[#475569]">
                        Envie um vetor PNG/SVG (ex.: NIH BioArt) para salvar permanentemente.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={(e) => void handleAdminUploadPlate(e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={isSavingPlate}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0052A3] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#003E7E] disabled:opacity-50"
                      >
                        <Upload className="h-3 w-3" aria-hidden="true" />
                        <span>{isSavingPlate ? 'Salvando...' : 'Enviar'}</span>
                      </button>
                      {currentPlateHasCustom && (
                        <button
                          type="button"
                          disabled={isSavingPlate}
                          onClick={() => void handleAdminRestorePlate()}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#FCA5A5] bg-white px-2 py-1 text-[11px] font-semibold text-[#B91C1C] transition hover:bg-[#FEF2F2] disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>Restaurar</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {plateFeedback && (
                    <p
                      className={`mt-1.5 flex items-center gap-1 text-[11px] font-semibold ${
                        plateFeedback.type === 'ok' ? 'text-[#0F766E]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {plateFeedback.type === 'ok' ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{plateFeedback.text}</span>
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Quick Navigation Between Regions */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                <Focus className="h-3 w-3" aria-hidden="true" />
                <span>Alternar estrutura no modelo 3D</span>
              </p>
              <div className="flex flex-wrap gap-1">
                {ANATOMY_REGIONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleSelectRegion(r.id)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                      r.id === selectedRegion.id
                        ? 'border-[#0052A3] bg-[#E6F0FA] text-[#003E7E]'
                        : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0052A3]'
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: r.colorHex }}
                      aria-hidden="true"
                    />
                    <span>{r.shortLabel}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* ===================================================================== */}
      {/* SECONDARY MODAL 1: 5-STAGE LESION EVOLUTION + SKIN LAYERS            */}
      {/* ===================================================================== */}
      {secondaryModal === 'lesions' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lesions-modal-title"
          onClick={() => setSecondaryModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-5 select-text"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white text-[#0F172A] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
                  Sistema Tegumentar · Evolução Clínica
                </p>
                <h2
                  id="lesions-modal-title"
                  className="font-display text-lg font-bold text-[#0F172A]"
                >
                  Evolução das Lesões da Mpox (Dia 1 ao Dia 28) e Camadas da Pele
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSecondaryModal(null)}
                aria-label="Fechar janela"
                className="rounded-lg border border-[#CBD5E1] bg-white p-2 text-[#475569] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div className="overflow-hidden rounded-xl border border-[#CBD5E1] bg-white p-3">
                  <img
                    src={customImages.lesions || lesionStagesStripImg}
                    alt="Corte histológico comparativo das 5 fases das lesões de Mpox na pele"
                    className="w-full rounded-lg object-contain"
                  />
                  <p className="mt-2 text-[11px] text-[#64748B]">
                    Progressão sincronizada típica: Mácula → Pápula → Vesícula → Pústula umbilicada →
                    Crosta e reepitelização.
                  </p>
                </div>

                {/* Day Slider */}
                <div className="space-y-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#92400E]">
                      Simulador da Linha do Tempo Cutânea
                    </span>
                    <span className="rounded-md bg-[#D97706] px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-white">
                      Dia {lesionDay} do exantema
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={28}
                    value={lesionDay}
                    onChange={(e) => setLesionDay(Number(e.target.value))}
                    className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#FDE68A] accent-[#D97706]"
                  />
                  <div className="grid grid-cols-5 gap-1.5">
                    {LESION_STAGES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setLesionDay(st.minDay)}
                        className={`rounded-lg border px-1.5 py-1.5 text-center text-[11px] font-semibold transition ${
                          activeLesionStage.id === st.id
                            ? 'border-[#D97706] bg-[#D97706] text-white'
                            : 'border-[#FDE68A] bg-white text-[#78350F] hover:bg-[#FEF3C7]'
                        }`}
                      >
                        {st.name.split('.')[0]}. {st.name.split(' ')[1]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Active Stage Details */}
                <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs sm:text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-[#0F172A]">
                      {activeLesionStage.name} ({activeLesionStage.dayRange})
                    </h3>
                    <span className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                      {activeLesionStage.infectiousLabel}
                    </span>
                  </div>
                  <p className="text-[#1E293B]">{activeLesionStage.plainSummary}</p>
                  <p className="text-xs text-[#475569]">
                    <strong className="text-[#0F172A]">Camada atingida:</strong>{' '}
                    {activeLesionStage.depthLabel} — {activeLesionStage.histologyDetail}
                  </p>
                  <p className="text-xs text-[#0F766E]">
                    <strong>Orientação SUS:</strong> {activeLesionStage.careOrientation}
                  </p>
                </div>
              </div>

              {/* Right: OpenStax Fig. 501 Skin Cross-Section + Layer Selector */}
              <div className="space-y-4 lg:col-span-5">
                <div className="overflow-hidden rounded-xl border border-[#CBD5E1] bg-white">
                  <img
                    src={customImages.skin || '/assets/anatomy/openstax_501_skin.jpg'}
                    alt="Estrutura da Pele — OpenStax Fig. 501"
                    className="max-h-[260px] w-full object-contain p-2"
                  />
                  <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#64748B]">
                    OpenStax Fig. 501 · Epiderme, Derme e Hipoderme (CC BY 3.0)
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Camadas do Sistema Tegumentar
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SKIN_LAYERS.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setActiveSkinLayerId(l.id)}
                        className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                          activeSkinLayer.id === l.id
                            ? 'border-[#0052A3] bg-[#0052A3] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#334155]'
                        }`}
                      >
                        {l.name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
                    <p className="font-bold text-[#0F172A]">{activeSkinLayer.subtitle}</p>
                    <p className="text-[#475569]">
                      <strong>Espessura média:</strong> {activeSkinLayer.thickness}
                    </p>
                    <p className="text-[#1E293B]">{activeSkinLayer.mpoxImpact}</p>
                    <p className="text-[#0F766E]">
                      <strong>Assistência Farmacêutica:</strong> {activeSkinLayer.pharmacyCare}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECONDARY MODAL 2: ANATOMICAL PLANES & DIRECTIONAL TERMS             */}
      {/* ===================================================================== */}
      {secondaryModal === 'planes' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="planes-modal-title"
          onClick={() => setSecondaryModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-5 select-text"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white text-[#0F172A] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#0052A3]">
                  Fundamentos de Anatomia Humana · OpenStax Fig. 27.02.03
                </p>
                <h2
                  id="planes-modal-title"
                  className="font-display text-lg font-bold text-[#0F172A]"
                >
                  Planos Anatômicos e Termos de Direção Aplicados à Clínica
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSecondaryModal(null)}
                aria-label="Fechar janela"
                className="rounded-lg border border-[#CBD5E1] bg-white p-2 text-[#475569] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div className="overflow-hidden rounded-xl border border-[#CBD5E1] bg-white">
                  <img
                    src="/assets/anatomy/openstax_planes.jpg"
                    alt="Planos Anatômicos: Sagital, Frontal e Transversal — OpenStax"
                    className="max-h-[340px] w-full object-contain p-3"
                  />
                  <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[11px] text-[#64748B]">
                    OpenStax College, Anatomy & Physiology (CC BY 3.0)
                  </div>
                </div>

                <div className="rounded-xl border border-[#BFD7EE] bg-[#F0F7FD] p-3.5">
                  <p className="text-xs font-bold text-[#003E7E]">
                    Ativar planos diretamente no corpo 3D:
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {ANATOMICAL_PLANES.map((p) => {
                      const active = activePlanes[p.id];
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleTogglePlane(p.id)}
                          className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                            active
                              ? 'border-[#0052A3] bg-[#0052A3] text-white'
                              : 'border-[#CBD5E1] bg-white text-[#334155]'
                          }`}
                        >
                          {p.name.replace('Plano ', '')}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-4 lg:col-span-7">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {ANATOMICAL_PLANES.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                    >
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: p.accentColor }}
                        aria-hidden="true"
                      />
                      <h3 className="mt-1 font-bold text-[#0F172A]">{p.name}</h3>
                      <p className="text-[11px] font-medium text-[#64748B]">{p.synonym}</p>
                      <p className="mt-1.5 text-[#334155]">
                        <strong>Divide em:</strong> {p.dividesInto}
                      </p>
                      <p className="mt-1.5 text-[#475569]">{p.clinicalExample}</p>
                    </div>
                  ))}
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Termos de Direção no Exame Físico da Mpox
                  </h3>
                  <div className="space-y-2">
                    {DIRECTIONAL_TERMS.map((term) => (
                      <div
                        key={term.pair}
                        className="rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs"
                      >
                        <p className="font-bold text-[#0052A3]">{term.pair}</p>
                        <p className="mt-0.5 text-[#475569]">{term.meaning}</p>
                        <p className="mt-1 text-[#0F172A]">
                          <strong>Aplicação na Mpox:</strong> {term.mpoxApplication}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECONDARY MODAL 3: DIFFERENTIAL DIAGNOSIS TABLE                       */}
      {/* ===================================================================== */}
      {secondaryModal === 'differential' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="diff-modal-title"
          onClick={() => setSecondaryModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-5 select-text"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white text-[#0F172A] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                  Triagem Clínica no SUS · Diagnóstico Diferencial
                </p>
                <h2
                  id="diff-modal-title"
                  className="font-display text-lg font-bold text-[#0F172A]"
                >
                  Como diferenciar Mpox de Varicela (Catapora), Herpes e Sífilis
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSecondaryModal(null)}
                aria-label="Fechar diagnóstico diferencial"
                className="rounded-lg border border-[#CBD5E1] bg-white p-2 text-[#475569] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-4 text-xs leading-relaxed text-[#115E59] sm:text-sm">
                <strong>Dica prática de anatomia clínica:</strong> A combinação de{' '}
                <strong>linfonodos inchados ("ínguas")</strong> +{' '}
                <strong>lesões profundas e firmes no mesmo estágio</strong> +{' '}
                <strong>acometimento das palmas das mãos e plantas dos pés</strong> diferencia a
                Mpox da catapora. A confirmação definitiva no SUS é gratuita via exame{' '}
                <strong>qPCR no LACEN</strong>.
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#CBD5E1]">
                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                      <th className="p-3">Doença</th>
                      <th className="p-3">Evolução das Lesões</th>
                      <th className="p-3">Distribuição Anatômica</th>
                      <th className="p-3">Linfonodos ("Ínguas")</th>
                      <th className="p-3">Palmas e Plantas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {DIFFERENTIAL_DIAGNOSIS.map((row, idx) => (
                      <tr
                        key={row.condition}
                        className={idx === 0 ? 'bg-[#F0F7FD] font-medium' : 'bg-white'}
                      >
                        <td className="p-3 font-bold text-[#0F172A]">{row.condition}</td>
                        <td className="p-3 text-[#334155]">{row.lesionEvolution}</td>
                        <td className="p-3 text-[#334155]">{row.anatomicalDistribution}</td>
                        <td className="p-3 font-semibold text-[#0F766E]">{row.lymphadenopathy}</td>
                        <td className="p-3 text-[#334155]">{row.palmsAndSoles}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECONDARY MODAL 4: OPEN-ACCESS 3D REPOSITORIES & SCIENTIFIC CREDITS   */}
      {/* ===================================================================== */}
      {secondaryModal === 'sources' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sources-modal-title"
          onClick={() => setSecondaryModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-5 select-text"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white text-[#0F172A] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#0052A3]">
                  Ciência Aberta e Modelos Anatômicos Médicos
                </p>
                <h2
                  id="sources-modal-title"
                  className="font-display text-lg font-bold text-[#0F172A]"
                >
                  Acervos 3D (BodyParts3D, TotalSegmentator, MakeHuman) & Pranchas (OpenStax / NIH BioArt)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSecondaryModal(null)}
                aria-label="Fechar referências"
                className="rounded-lg border border-[#CBD5E1] bg-white p-2 text-[#475569] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="rounded-xl border border-[#BFD7EE] bg-[#F0F7FD] p-4 text-xs leading-relaxed text-[#1E3A5F]">
                <p className="font-bold text-[#003E7E]">
                  Sobre os modelos 3D e pranchas científicas integrados neste Atlas:
                </p>
                <p className="mt-1">
                  O visualizador 3D combina malhas anatômicas médicas reais de acesso aberto —
                  esqueleto humano completo com 242 ossos individuais (
                  <strong>BodyParts3D, CC BY-SA 2.1 JP</strong>), encéfalo, pulmões lobares,
                  traqueia, coração e grandes vasos segmentados por tomografia clínica (
                  <strong>TotalSegmentator, CC BY 4.0</strong>) e envoltório cutâneo (
                  <strong>MakeHuman, CC0</strong>) — além das pranchas didáticas{' '}
                  <strong>OpenStax College (CC BY 3.0)</strong> e referências{' '}
                  <strong>NIAID / NIH BioArt Source</strong>.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {OPEN_ACCESS_PLATES.map((ref) => (
                  <a
                    key={ref.code + ref.title}
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col justify-between rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 transition hover:border-[#0052A3] hover:bg-white"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-[#E6F0FA] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0052A3]">
                          {ref.code}
                        </span>
                        <span className="text-[10px] font-semibold text-[#64748B]">
                          {ref.repository}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-bold text-[#0F172A] group-hover:text-[#0052A3]">
                        {ref.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                        {ref.description}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-[#E2E8F0] pt-2 text-[11px] text-[#64748B]">
                      <span className="truncate">{ref.credit}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#0052A3]" aria-hidden="true" />
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* FULLSCREEN IMAGE ZOOM LIGHTBOX                                        */}
      {/* ===================================================================== */}
      {zoomedImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomedImage(null)}
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-slate-950/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[92vh] max-w-5xl flex-col overflow-hidden rounded-2xl bg-white text-[#0F172A] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
              <div className="flex items-center gap-2">
                <Box className="h-4 w-4 text-[#0052A3]" aria-hidden="true" />
                <span className="text-sm font-bold text-[#0F172A]">{zoomedImage.title}</span>
              </div>
              <button
                type="button"
                onClick={() => setZoomedImage(null)}
                aria-label="Fechar ampliação"
                className="rounded-lg p-1.5 text-[#475569] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="overflow-auto bg-white p-4">
              <img
                src={zoomedImage.src}
                alt={zoomedImage.title}
                className="mx-auto max-h-[76vh] w-auto object-contain"
              />
            </div>
            <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs text-[#64748B]">
              {zoomedImage.credit}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
