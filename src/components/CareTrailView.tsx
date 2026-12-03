import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Crosshair,
  ImagePlus,
  Loader2,
  PanelTop,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getAdminIdToken } from '../utils/googleClassroomAuth';

const TRAIL_IMAGE_SRC = '/assets/aistudio/Trilha_de_cuidado_no_Sus_imagem-06_68d7351c.png';
const STORAGE_POSITIONS_KEY = 'atlas_mpox_sus_care_trail_positions_v2';
const STORAGE_LAYOUTS_KEY = 'atlas_mpox_sus_care_trail_layouts_v2';
const STORAGE_IMAGES_PREFIX = 'atlas_mpox_sus_care_trail_step_img_v2_';

export type StepImageLayout = 'side' | 'top';

export interface CareTrailStepSpec {
  id: number;
  shortLabel: string;
  modalTitle: string;
  description: string;
  defaultLeft: number;
  defaultTop: number;
}

export interface StepCoords {
  left: number;
  top: number;
}

interface CareTrailViewProps {
  isOwner: boolean;
  embedded?: boolean;
}

interface ServerCareTrailState {
  positions?: Record<string, StepCoords>;
  layouts?: Record<string, StepImageLayout>;
  images?: Record<string, string>;
  updatedAt?: string;
}

const CARE_TRAIL_STEPS: CareTrailStepSpec[] = [
  {
    id: 1,
    shortLabel: 'Detecção e Acolhimento',
    modalTitle: 'Passo 1 — Detecção e Acolhimento (UBS e UPA)',
    description:
      'Vá até a Unidade Básica de Saúde (UBS) ou UPA mais próxima se notar febre, dor de cabeça, dores no corpo, cansaço, ínguas (caroços no pescoço, axila ou virilha) ou manchas e bolhas na pele. A equipe de saúde examina os sintomas, verifica a quantidade de lesões na pele e observa sinais de alerta (como febre por mais de 7 dias ou muita dor). Crianças menores de 8 anos, gestantes e pessoas com imunidade baixa recebem atenção redobrada.',
    defaultLeft: 28,
    defaultTop: 23,
  },
  {
    id: 2,
    shortLabel: 'Coleta e Diagnóstico',
    modalTitle: 'Passo 2 — Coleta e Diagnóstico Gratuito no SUS',
    description:
      'A confirmação é feita pelo exame de PCR nos laboratórios públicos de referência (como LACEN e Fiocruz), sem custo para o paciente. O profissional passa um cotonete estéril suavemente sobre a lesão ou casquinha para coletar a amostra (procedimento rápido e seguro). Também podem ser feitos exames de sangue e testes rápidos para descartar doenças parecidas, como catapora, herpes, sífilis e HIV.',
    defaultLeft: 73,
    defaultTop: 32,
  },
  {
    id: 3,
    shortLabel: 'Notificação e Rastreamento',
    modalTitle: 'Passo 3 — Notificação e Proteção de Contatos',
    description:
      'Toda suspeita é registrada imediatamente no sistema de vigilância do SUS para acompanhar a situação na cidade. O paciente é orientado a avisar familiares, parceiros e pessoas com quem teve contato próximo recentemente, e a equipe de saúde monitora esses contatos para identificar qualquer sintoma logo no início e evitar novas transmissões.',
    defaultLeft: 30,
    defaultTop: 49,
  },
  {
    id: 4,
    shortLabel: 'Isolamento e Monitoramento',
    modalTitle: 'Passo 4 — Isolamento e Acompanhamento',
    description:
      'Casos leves (a maioria) se recuperam em casa com acompanhamento e telemonitoramento pela equipe da UBS. O isolamento deve durar até todas as casquinhas caírem e uma pele nova se formar (geralmente de 2 a 4 semanas). Não compartilhe toalhas, roupas de cama, talheres ou objetos pessoais e lave bem as mãos. Casos graves recebem internação hospitalar com total proteção e atendimento humanizado, sem preconceito.',
    defaultLeft: 73,
    defaultTop: 61,
  },
  {
    id: 5,
    shortLabel: 'Tratamento e Prevenção',
    modalTitle: 'Passo 5 — Tratamento, Cuidados com a Pele e Vacina',
    description:
      'Na maioria dos casos o corpo se recupera sozinho, usando medicamentos comuns para febre e dor e boa hidratação. Mantenha a pele limpa e hidratada, não coce ou estoure as bolhas e cubra as feridas se precisar ficar perto de outras pessoas (antibióticos só são usados se houver infecção bacteriana; casos graves podem receber antivirais no hospital). A vacina contra Mpox é gratuita no SUS para os grupos prioritários definidos pelo Ministério da Saúde.',
    defaultLeft: 30,
    defaultTop: 76,
  },
];

function getDefaultPositions(): Record<number, StepCoords> {
  const map: Record<number, StepCoords> = {};
  for (const step of CARE_TRAIL_STEPS) {
    map[step.id] = { left: step.defaultLeft, top: step.defaultTop };
  }
  return map;
}

function getDefaultLayouts(): Record<number, StepImageLayout> {
  return {
    1: 'side',
    2: 'side',
    3: 'side',
    4: 'side',
    5: 'side',
  };
}

function optimizeImageForStorage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo de imagem.'));
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        reject(new Error('Arquivo de imagem inválido.'));
        return;
      }

      if (rawDataUrl.length < 650_000) {
        resolve(rawDataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(rawDataUrl);
      img.onload = () => {
        try {
          const maxDim = 1280;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.85);
          resolve(compressed);
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const CareTrailView: React.FC<CareTrailViewProps> = ({ isOwner, embedded = false }) => {
  // Button positions in %
  const [positions, setPositions] = useState<Record<number, StepCoords>>(() => {
    const defaults = getDefaultPositions();
    try {
      const saved = window.localStorage.getItem(STORAGE_POSITIONS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, StepCoords>;
        const merged: Record<number, StepCoords> = { ...defaults };
        for (const step of CARE_TRAIL_STEPS) {
          const item = parsed[String(step.id)];
          if (
            item &&
            typeof item.left === 'number' &&
            typeof item.top === 'number' &&
            Number.isFinite(item.left) &&
            Number.isFinite(item.top)
          ) {
            merged[step.id] = {
              left: Math.min(98, Math.max(2, Number(item.left.toFixed(1)))),
              top: Math.min(98, Math.max(2, Number(item.top.toFixed(1)))),
            };
          }
        }
        return merged;
      }
    } catch {
      // ignore storage errors
    }
    return defaults;
  });

  // Per-step image layout ('side' = ao lado do texto, 'top' = em cima do texto)
  const [layouts, setLayouts] = useState<Record<number, StepImageLayout>>(() => {
    const defaults = getDefaultLayouts();
    try {
      const saved = window.localStorage.getItem(STORAGE_LAYOUTS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, StepImageLayout>;
        const merged: Record<number, StepImageLayout> = { ...defaults };
        for (const step of CARE_TRAIL_STEPS) {
          const val = parsed[String(step.id)];
          if (val === 'side' || val === 'top') {
            merged[step.id] = val;
          }
        }
        return merged;
      }
    } catch {
      // ignore
    }
    return defaults;
  });

  // Saved images per step
  const [savedImages, setSavedImages] = useState<Record<number, string>>(() => {
    const initial: Record<number, string> = {};
    try {
      for (const step of CARE_TRAIL_STEPS) {
        const stored = window.localStorage.getItem(`${STORAGE_IMAGES_PREFIX}${step.id}`);
        if (stored) {
          initial[step.id] = stored;
        }
      }
    } catch {
      // ignore storage errors
    }
    return initial;
  });

  // Snapshot of the last permanently saved positions (used to detect unsaved changes / cancel)
  const [savedPositions, setSavedPositions] = useState<Record<number, StepCoords>>(() => positions);

  // Admin adjustment mode state (only allowed when isOwner is true)
  const [adjustMode, setAdjustMode] = useState(false);
  const [stepToAdjust, setStepToAdjust] = useState<number>(1);
  const [hasUnsavedPositions, setHasUnsavedPositions] = useState(false);
  const [savingToServer, setSavingToServer] = useState(false);
  const [positionSaveNotice, setPositionSaveNotice] = useState<string | null>(null);
  const [positionSaveError, setPositionSaveError] = useState<string | null>(null);
  const imageContainerRef = useRef<HTMLDivElement | null>(null);

  // Active modal step
  const [activeStepId, setActiveStepId] = useState<number | null>(null);

  // Pending image preview inside modal before clicking "Salvar imagem"
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeStep = CARE_TRAIL_STEPS.find((s) => s.id === activeStepId) ?? null;

  // Turn off adjustMode automatically if user logs out of Admin
  useEffect(() => {
    if (!isOwner && adjustMode) {
      setAdjustMode(false);
    }
  }, [isOwner, adjustMode]);

  // Fetch saved positions, layouts, and images from site server so any PC sees the admin's changes
  useEffect(() => {
    let cancelled = false;
    const loadServerState = async () => {
      try {
        const res = await fetch(`/api/care-trail?t=${Date.now()}`, {
          cache: 'no-store',
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) return;
        const data = (await res.json()) as ServerCareTrailState;
        if (cancelled || !data) return;

        if (data.positions && typeof data.positions === 'object') {
          const nextPos = getDefaultPositions();
          for (const step of CARE_TRAIL_STEPS) {
            const item = data.positions[String(step.id)];
            if (
              item &&
              typeof item.left === 'number' &&
              typeof item.top === 'number'
            ) {
              nextPos[step.id] = {
                left: Number(item.left),
                top: Number(item.top),
              };
            }
          }
          setPositions(nextPos);
          setSavedPositions(nextPos);
          setHasUnsavedPositions(false);
          try {
            window.localStorage.setItem(STORAGE_POSITIONS_KEY, JSON.stringify(nextPos));
          } catch {
            // ignore
          }
        }

        if (data.layouts && typeof data.layouts === 'object') {
          const nextLayouts = getDefaultLayouts();
          for (const step of CARE_TRAIL_STEPS) {
            const l = data.layouts[String(step.id)];
            if (l === 'side' || l === 'top') {
              nextLayouts[step.id] = l;
            }
          }
          setLayouts(nextLayouts);
          try {
            window.localStorage.setItem(STORAGE_LAYOUTS_KEY, JSON.stringify(nextLayouts));
          } catch {
            // ignore
          }
        }

        if (data.images && typeof data.images === 'object') {
          const nextImgs: Record<number, string> = {};
          for (const step of CARE_TRAIL_STEPS) {
            const img = data.images[String(step.id)];
            if (typeof img === 'string' && img.startsWith('data:image/')) {
              nextImgs[step.id] = img;
              try {
                window.localStorage.setItem(`${STORAGE_IMAGES_PREFIX}${step.id}`, img);
              } catch {
                // ignore
              }
            }
          }
          setSavedImages(nextImgs);
        }
      } catch {
        // Fallback to local state if offline
      }
    };

    void loadServerState();
    return () => {
      cancelled = true;
    };
  }, []);

  // Helper to push state updates to the server via POST + X-Admin-Token (proxy-safe)
  const syncStateToServer = useCallback(
    async (payload: {
      positions?: Record<number, StepCoords>;
      layouts?: Record<number, StepImageLayout>;
      images?: Record<string, string>;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!isOwner) {
        return { ok: false, error: 'Entre como Adm para salvar alterações.' };
      }
      setSavingToServer(true);
      try {
        const token = await getAdminIdToken(false);
        if (!token) {
          return {
            ok: false,
            error: 'Sessão administrativa expirada. Entre novamente pelo botão Adm no cabeçalho.',
          };
        }

        const body: Record<string, unknown> = {
          idToken: token,
        };
        if (payload.positions) {
          const posMap: Record<string, StepCoords> = {};
          for (const [k, v] of Object.entries(payload.positions)) {
            posMap[String(k)] = v;
          }
          body.positions = posMap;
        }
        if (payload.layouts) {
          const layoutMap: Record<string, StepImageLayout> = {};
          for (const [k, v] of Object.entries(payload.layouts)) {
            layoutMap[String(k)] = v;
          }
          body.layouts = layoutMap;
        }
        if (payload.images) {
          body.images = payload.images;
        }

        const res = await fetch('/api/care-trail', {
          method: 'POST',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Token': token,
          },
          body: JSON.stringify(body),
        });

        if (!res.ok) {
          const errPayload = (await res.json().catch(() => ({}))) as { error?: string };
          return {
            ok: false,
            error: errPayload.error ?? `Erro HTTP ${res.status} ao salvar no servidor.`,
          };
        }

        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Falha de conexão ao salvar alterações no servidor.',
        };
      } finally {
        setSavingToServer(false);
      }
    },
    [isOwner]
  );

  // Reset modal preview state whenever activeStepId changes
  useEffect(() => {
    setPendingPreviewUrl(null);
    setSaveFeedback(null);
    setUploadError(null);
  }, [activeStepId]);

  // Close modal on Escape key
  useEffect(() => {
    if (activeStepId === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveStepId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeStepId]);

  const updateDraftPositions = (next: Record<number, StepCoords>) => {
    setPositions(next);
    setHasUnsavedPositions(true);
    setPositionSaveNotice(null);
    setPositionSaveError(null);
  };

  const handleSavePositionsPermanently = async () => {
    if (!isOwner) return;
    setPositionSaveNotice(null);
    setPositionSaveError(null);

    const result = await syncStateToServer({ positions });
    if (result.ok) {
      setSavedPositions(positions);
      setHasUnsavedPositions(false);
      try {
        window.localStorage.setItem(STORAGE_POSITIONS_KEY, JSON.stringify(positions));
      } catch {
        // ignore
      }
      setPositionSaveNotice(
        'Posições salvas permanentemente no site! Agora só mudam se você editar e salvar novamente.'
      );
      setAdjustMode(false);
    } else {
      setPositionSaveError(
        result.error ?? 'Não foi possível salvar as posições no servidor.'
      );
    }
  };

  const handleDiscardPositionDraft = () => {
    setPositions(savedPositions);
    setHasUnsavedPositions(false);
    setPositionSaveNotice(null);
    setPositionSaveError(null);
    setAdjustMode(false);
  };

  const handleImageClickForAdjustment = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isOwner || !adjustMode || !imageContainerRef.current) return;
    const rect = imageContainerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const rawLeft = ((e.clientX - rect.left) / rect.width) * 100;
    const rawTop = ((e.clientY - rect.top) / rect.height) * 100;

    const clampedLeft = Math.min(98, Math.max(2, Number(rawLeft.toFixed(1))));
    const clampedTop = Math.min(98, Math.max(2, Number(rawTop.toFixed(1))));

    const next = {
      ...positions,
      [stepToAdjust]: { left: clampedLeft, top: clampedTop },
    };
    updateDraftPositions(next);
  };

  const handleManualCoordChange = (stepId: number, axis: 'left' | 'top', value: number) => {
    if (!isOwner) return;
    const clamped = Math.min(98, Math.max(2, Number((Number.isFinite(value) ? value : 0).toFixed(1))));
    const current = positions[stepId] ?? { left: 50, top: 50 };
    const next = {
      ...positions,
      [stepId]: {
        ...current,
        [axis]: clamped,
      },
    };
    updateDraftPositions(next);
  };

  const handleResetDefaultPositions = () => {
    if (!isOwner) return;
    const defaults = getDefaultPositions();
    updateDraftPositions(defaults);
  };

  const handleChangeStepLayout = (stepId: number, layout: StepImageLayout) => {
    if (!isOwner) return;
    const next = {
      ...layouts,
      [stepId]: layout,
    };
    setLayouts(next);
    setUploadError(null);
    try {
      window.localStorage.setItem(STORAGE_LAYOUTS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    void syncStateToServer({ layouts: next }).then((result) => {
      if (result.ok) {
        setSaveFeedback(
          layout === 'side'
            ? 'Posição "Ao lado do texto" salva permanentemente no site!'
            : 'Posição "Em cima do texto" salva permanentemente no site!'
        );
      } else {
        setUploadError(result.error ?? 'Falha ao salvar posição da imagem no servidor.');
      }
    });
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isOwner) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setSaveFeedback(null);

    try {
      const dataUrl = await optimizeImageForStorage(file);
      setPendingPreviewUrl(dataUrl);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Não foi possível carregar a imagem selecionada.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveStepImage = async () => {
    if (!isOwner || !activeStep || !pendingPreviewUrl) return;
    setUploadError(null);
    setSaveFeedback(null);

    try {
      window.localStorage.setItem(`${STORAGE_IMAGES_PREFIX}${activeStep.id}`, pendingPreviewUrl);
    } catch {
      // ignore local cache limit if server save succeeds
    }

    setSavedImages((prev) => ({
      ...prev,
      [activeStep.id]: pendingPreviewUrl,
    }));

    const result = await syncStateToServer({
      images: { [String(activeStep.id)]: pendingPreviewUrl },
      layouts,
    });

    setPendingPreviewUrl(null);
    if (result.ok) {
      setSaveFeedback(
        'Imagem salva permanentemente no site! Ela já pode ser vista em qualquer computador.'
      );
    } else {
      setUploadError(
        result.error ?? 'Imagem salva neste navegador, mas houve falha ao gravar no servidor.'
      );
    }
  };

  const handleRemoveStepImage = async () => {
    if (!isOwner || !activeStep) return;
    setUploadError(null);
    setSaveFeedback(null);

    try {
      window.localStorage.removeItem(`${STORAGE_IMAGES_PREFIX}${activeStep.id}`);
    } catch {
      // ignore
    }
    setSavedImages((prev) => {
      const next = { ...prev };
      delete next[activeStep.id];
      return next;
    });
    setPendingPreviewUrl(null);

    const result = await syncStateToServer({
      images: { [String(activeStep.id)]: '' },
    });

    if (result.ok) {
      setSaveFeedback('Imagem removida permanentemente do site em todos os computadores.');
    } else {
      setUploadError(result.error ?? 'Imagem removida localmente, mas houve falha no servidor.');
    }
  };

  const currentSavedImage = activeStep ? savedImages[activeStep.id] ?? null : null;
  const displayedImage = pendingPreviewUrl ?? currentSavedImage;
  const currentStepLayout: StepImageLayout = activeStep ? layouts[activeStep.id] ?? 'side' : 'side';
  const showImageSection = Boolean(displayedImage) || isOwner;

  // Render the image frame (for visitors: clean image only; for admin: image + upload/save/layout controls)
  const renderImageBlock = () => {
    if (!activeStep || !showImageSection) return null;

    return (
      <div className="flex flex-col justify-between rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 sm:p-5">
        <div>
          {isOwner && (
            <div className="mb-3 border-b border-[#E2E8F0] pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F172A]">
                  Configuração da Imagem (Exclusivo Adm)
                </span>
                {savingToServer && (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#0052A3]">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    <span>Salvando no site...</span>
                  </span>
                )}
                {!savingToServer && currentSavedImage && !pendingPreviewUrl && (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#047857]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Salva no site</span>
                  </span>
                )}
                {pendingPreviewUrl && (
                  <span className="font-mono text-[11px] font-semibold text-[#D97706]">
                    Pré-visualização (clique em Salvar)
                  </span>
                )}
              </div>

              {/* Admin-only Layout Toggle: Ao lado do texto vs Em cima do texto */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#475569]">
                  Posição da imagem neste passo:
                </span>
                <div className="inline-flex rounded-lg border border-[#CBD5E1] bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => handleChangeStepLayout(activeStep.id, 'side')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      currentStepLayout === 'side'
                        ? 'bg-[#0052A3] text-white'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ao lado do texto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeStepLayout(activeStep.id, 'top')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      currentStepLayout === 'top'
                        ? 'bg-[#0052A3] text-white'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    <PanelTop className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Em cima do texto</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Hidden file input (Admin only) */}
          {isOwner && (
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
            />
          )}

          {/* Image Frame */}
          <div
            className={`flex flex-col items-center justify-center overflow-hidden rounded-xl bg-white p-3 ${
              displayedImage
                ? 'border border-[#E2E8F0]'
                : 'min-h-[210px] border-2 border-dashed border-[#CBD5E1]'
            }`}
          >
            {displayedImage ? (
              <img
                src={displayedImage}
                alt={`Ilustração associada ao ${activeStep.modalTitle}`}
                className="max-h-[300px] w-full rounded-lg object-contain"
              />
            ) : (
              isOwner && (
                <div className="flex flex-col items-center justify-center py-6 text-center">
                  <ImagePlus className="h-9 w-9 text-[#94A3B8]" aria-hidden="true" />
                  <p className="mt-2 text-xs font-semibold text-[#334155]">
                    Nenhuma imagem adicionada para o Passo {activeStep.id}
                  </p>
                  <p className="mt-1 max-w-xs text-[11px] text-[#64748B]">
                    Selecione uma imagem do seu computador e clique em Salvar imagem para publicá-la
                    no site.
                  </p>
                </div>
              )
            )}
          </div>
        </div>

        {/* Admin-Only Upload / Save / Remove Controls */}
        {isOwner && (
          <div className="mt-3.5 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E293B] transition-colors hover:border-[#0052A3] hover:text-[#0052A3]"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{displayedImage ? 'Trocar imagem' : 'Selecionar imagem'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleSaveStepImage()}
                disabled={!pendingPreviewUrl || savingToServer}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0052A3] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#003E7E] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{savingToServer ? 'Salvando...' : 'Salvar imagem'}</span>
              </button>

              {(currentSavedImage || pendingPreviewUrl) && (
                <button
                  type="button"
                  onClick={() => void handleRemoveStepImage()}
                  disabled={savingToServer}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-white px-3 py-1.5 text-xs font-semibold text-[#C81E3A] transition-colors hover:bg-[#FEF2F2] disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remover</span>
                </button>
              )}
            </div>

            {saveFeedback && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#047857]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{saveFeedback}</span>
              </p>
            )}

            {uploadError && (
              <p className="text-xs font-medium text-[#C81E3A]">{uploadError}</p>
            )}
          </div>
        )}
      </div>
    );
  };

  const Wrapper: 'section' | 'main' = embedded ? 'section' : 'main';

  return (
    <Wrapper
      aria-labelledby="care-trail-heading"
      className={
        embedded
          ? 'mt-8 rounded-2xl border border-[#CBD5E1] bg-white p-5 sm:p-6'
          : 'mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:py-10'
      }
    >
      {/* Header & Admin-Only Discreet Adjust Positions Toggle */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold text-[#0052A3]">
            Linha de Cuidado Interativa · Da Detecção à Alta
          </p>
          {embedded ? (
            <h2
              id="care-trail-heading"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0F172A]"
            >
              Trilha de Cuidado no SUS
            </h2>
          ) : (
            <h1
              id="care-trail-heading"
              className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl"
            >
              Trilha de Cuidado no SUS
            </h1>
          )}
          <p className="mt-2 text-sm leading-relaxed text-[#334155]">
            Clique nos <strong className="font-semibold text-[#0052A3]">5 pontos pulsantes</strong>{' '}
            sobre os passos da trilha abaixo para abrir a explicação simples de cada etapa do
            atendimento gratuito no SUS.
          </p>
        </div>

        {/* Rule: ONLY visible when Admin (isOwner) is logged in */}
        {isOwner && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {adjustMode && (
              <button
                type="button"
                disabled={savingToServer}
                onClick={() => void handleSavePositionsPermanently()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#047857] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#065F46] disabled:opacity-60"
              >
                {savingToServer ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {savingToServer ? 'Salvando...' : 'Salvar posições permanentemente'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (adjustMode) {
                  handleDiscardPositionDraft();
                } else {
                  setPositionSaveNotice(null);
                  setPositionSaveError(null);
                  setAdjustMode(true);
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                adjustMode
                  ? 'border-[#CBD5E1] bg-white text-[#475569] hover:border-[#C81E3A] hover:text-[#C81E3A]'
                  : 'border-[#CBD5E1] bg-white text-[#475569] hover:border-[#0052A3] hover:text-[#0052A3]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{adjustMode ? 'Cancelar ajuste' : 'Ajustar posições dos botões'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Persistent Confirmation / Error Banner visible even after closing Adjust Mode */}
      {isOwner && positionSaveNotice && !adjustMode && (
        <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-4 py-2.5 text-xs font-semibold text-[#166534]">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
            <span>{positionSaveNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setPositionSaveNotice(null)}
            aria-label="Fechar aviso"
            className="text-[#166534] hover:opacity-75"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Interactive Position Calibration Bar (Strictly restricted to isOwner && adjustMode) */}
      {isOwner && adjustMode && (
        <section
          aria-label="Painel de ajuste de coordenadas dos botões"
          className="mt-4 rounded-xl border border-[#BFD7EE] bg-[#F4F9FE] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D5E6F7] pb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0052A3]">
              <Crosshair className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Modo de Ajuste (Adm): selecione o passo abaixo, clique no local exato da imagem e
                depois clique em <strong className="text-[#047857]">Salvar posições permanentemente</strong>.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasUnsavedPositions && !savingToServer && (
                <span className="font-mono text-[11px] font-semibold text-[#B45309]">
                  Alterações não salvas
                </span>
              )}
              <button
                type="button"
                disabled={savingToServer}
                onClick={() => void handleSavePositionsPermanently()}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#047857] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#065F46] disabled:opacity-60"
              >
                {savingToServer ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{savingToServer ? 'Salvando...' : 'Salvar posições permanentemente'}</span>
              </button>
              <button
                type="button"
                onClick={handleResetDefaultPositions}
                className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#334155] transition-colors hover:border-[#0052A3] hover:text-[#0052A3]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restaurar padrão</span>
              </button>
            </div>
          </div>

          {positionSaveError && (
            <div className="mt-3 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2 text-xs font-semibold text-[#991B1B]">
              {positionSaveError}
            </div>
          )}

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {CARE_TRAIL_STEPS.map((step) => {
              const coord = positions[step.id] ?? {
                left: step.defaultLeft,
                top: step.defaultTop,
              };
              const isSelected = stepToAdjust === step.id;
              return (
                <div
                  key={step.id}
                  onClick={() => setStepToAdjust(step.id)}
                  className={`cursor-pointer rounded-lg border p-2.5 transition-colors ${
                    isSelected
                      ? 'border-[#0052A3] bg-white shadow-xs'
                      : 'border-[#D5E6F7] bg-[#F8FAFC] hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-xs font-bold text-[#0052A3]">
                      Passo {step.id}
                    </span>
                    {isSelected && (
                      <span className="font-mono text-[10px] font-semibold text-[#047857]">
                        Clique na imagem
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-[#1E293B]">
                    {step.shortLabel}
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
                    <label className="flex items-center gap-1 font-mono text-[#475569]">
                      <span>L%:</span>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={100}
                        value={coord.left}
                        onChange={(e) =>
                          handleManualCoordChange(step.id, 'left', Number(e.target.value))
                        }
                        onClick={(e) => e.stopPropagation()}
                        className="w-full rounded border border-[#CBD5E1] bg-white px-1.5 py-0.5 font-mono text-xs font-semibold text-[#0F172A]"
                      />
                    </label>
                    <label className="flex items-center gap-1 font-mono text-[#475569]">
                      <span>T%:</span>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={100}
                        value={coord.top}
                        onChange={(e) =>
                          handleManualCoordChange(step.id, 'top', Number(e.target.value))
                        }
                        onClick={(e) => e.stopPropagation()}
                        className="w-full rounded border border-[#CBD5E1] bg-white px-1.5 py-0.5 font-mono text-xs font-semibold text-[#0F172A]"
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Quick Step Selector Bar */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {CARE_TRAIL_STEPS.map((step) => {
          const hasImage = Boolean(savedImages[step.id]);
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setActiveStepId(step.id)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E293B] transition-colors hover:border-[#0052A3] hover:bg-[#E6F0FA] hover:text-[#0052A3]"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#0052A3] font-mono text-[11px] font-bold text-white">
                {step.id}
              </span>
              <span>{step.shortLabel}</span>
              {isOwner && hasImage && (
                <span
                  className="h-2 w-2 rounded-full bg-[#047857]"
                  title="Imagem salva neste passo"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Original PNG Illustration Container + 5 Pulsing Overlay Buttons */}
      <section
        aria-label="Ilustração interativa da Trilha de Cuidado e Procedimentos no SUS"
        className="mt-4 overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white p-2 shadow-sm sm:p-4"
      >
        <div
          ref={imageContainerRef}
          onClick={handleImageClickForAdjustment}
          className={`relative w-full select-none ${
            isOwner && adjustMode ? 'cursor-crosshair ring-2 ring-[#0052A3]' : ''
          }`}
        >
          {/* Rule 1: Exact original PNG intact inside responsive <img> (w-full h-auto) */}
          <img
            src={TRAIL_IMAGE_SRC}
            alt="Trilha de Cuidado e Procedimentos no SUS — Da Detecção à Alta"
            className="block w-full h-auto"
            draggable={false}
          />

          {/* Rule 2: 5 Pulsing Clickable Buttons positioned in % top and left */}
          {CARE_TRAIL_STEPS.map((step) => {
            const coord = positions[step.id] ?? {
              left: step.defaultLeft,
              top: step.defaultTop,
            };
            const isBeingAdjusted = isOwner && adjustMode && stepToAdjust === step.id;

            return (
              <button
                key={step.id}
                type="button"
                style={{
                  left: `${coord.left}%`,
                  top: `${coord.top}%`,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isOwner && adjustMode) {
                    setStepToAdjust(step.id);
                  } else {
                    setActiveStepId(step.id);
                  }
                }}
                aria-label={`Abrir ${step.modalTitle}`}
                title={`${step.modalTitle} (Clique para abrir)`}
                className="group absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none"
              >
                {/* Pulsing outer halo */}
                <span
                  className={`pointer-events-none absolute -inset-2 rounded-full opacity-75 animate-ping ${
                    isBeingAdjusted ? 'bg-[#D97706]' : 'bg-[#0052A3]'
                  }`}
                  aria-hidden="true"
                />
                {/* High-contrast interactive badge */}
                <span
                  className={`relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-white font-mono text-sm font-bold text-white shadow-lg transition-transform duration-200 group-hover:scale-110 sm:h-11 sm:w-11 sm:text-base ${
                    isBeingAdjusted
                      ? 'bg-[#D97706] ring-4 ring-[#FDE68A]'
                      : 'bg-[#0052A3] group-hover:bg-[#003E7E]'
                  }`}
                >
                  {step.id}
                </span>
                {/* Floating tooltip label on hover */}
                <span className="pointer-events-none absolute left-1/2 top-full z-10 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#0F172A]/95 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                  Passo {step.id}: {step.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step Modal: Never places image below text — either Side-by-Side ('side') or Above ('top') */}
      {activeStep && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="care-trail-modal-title"
          onClick={() => setActiveStepId(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Top Bar */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0052A3] font-mono text-sm font-bold text-white">
                  {activeStep.id}
                </span>
                <div>
                  <span className="text-xs font-semibold text-[#0052A3]">
                    Trilha de Cuidado no SUS · Passo {activeStep.id} de {CARE_TRAIL_STEPS.length}
                  </span>
                  <h2
                    id="care-trail-modal-title"
                    className="font-display text-xl font-bold text-[#0F172A] sm:text-2xl"
                  >
                    {activeStep.modalTitle}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveStepId(null)}
                aria-label="Fechar janela"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#475569] transition-colors hover:border-[#0F172A] hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Content Area: either 'top' (Image Above Text) or 'side' (Image Side-by-Side with Text) */}
            {showImageSection && currentStepLayout === 'top' ? (
              <div className="mt-6 space-y-5">
                {/* Image placed ABOVE the text */}
                {renderImageBlock()}

                {/* Text Card */}
                <div className="rounded-xl border border-[#D5E0EA] bg-[#F8FAFC] p-5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#0052A3]">
                    Orientação ao Paciente e Equipe de Saúde
                  </h3>
                  <p className="mt-3 text-base leading-relaxed text-[#1E293B]">
                    {activeStep.description}
                  </p>
                </div>
              </div>
            ) : (
              <div
                className={`mt-6 grid gap-6 ${
                  showImageSection ? 'grid-cols-12 items-stretch' : 'grid-cols-1'
                }`}
              >
                {/* Text Column (Left 6 of 12 columns when image section is active) */}
                <div
                  className={`flex flex-col justify-between ${
                    showImageSection ? 'col-span-12 sm:col-span-6' : ''
                  }`}
                >
                  <div className="h-full rounded-xl border border-[#D5E0EA] bg-[#F8FAFC] p-5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#0052A3]">
                      Orientação ao Paciente e Equipe de Saúde
                    </h3>
                    <p className="mt-3 text-base leading-relaxed text-[#1E293B]">
                      {activeStep.description}
                    </p>
                  </div>
                </div>

                {/* Image Column (Right 6 of 12 columns — side-by-side with text) */}
                {showImageSection && (
                  <div className="col-span-12 sm:col-span-6">{renderImageBlock()}</div>
                )}
              </div>
            )}

            {/* Modal Footer: Prev / Next Step Switcher */}
            <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                disabled={activeStep.id <= 1}
                onClick={() => setActiveStepId(Math.max(1, activeStep.id - 1))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#334155] transition-colors hover:border-[#0052A3] hover:text-[#0052A3] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Passo anterior</span>
              </button>

              <span className="font-mono text-xs font-semibold text-[#64748B]">
                {activeStep.id} / {CARE_TRAIL_STEPS.length}
              </span>

              <button
                type="button"
                disabled={activeStep.id >= CARE_TRAIL_STEPS.length}
                onClick={() =>
                  setActiveStepId(Math.min(CARE_TRAIL_STEPS.length, activeStep.id + 1))
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#334155] transition-colors hover:border-[#0052A3] hover:text-[#0052A3] disabled:opacity-40"
              >
                <span>Próximo passo</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </Wrapper>
  );
};
