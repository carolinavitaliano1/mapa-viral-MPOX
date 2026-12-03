import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FolderOpen,
  GraduationCap,
  Loader2,
  Megaphone,
  RefreshCw,
  Users,
} from 'lucide-react';
import {
  ClassroomAnnouncement,
  ClassroomCourse,
  ClassroomCourseWork,
  ClassroomCourseWorkMaterial,
  ClassroomTopic,
  listClassroomCourses,
  listCourseAnnouncements,
  listCourseStudents,
  listCourseTopics,
  listCourseWork,
  listCourseWorkMaterials,
} from '../utils/googleClassroomApi';
import {
  OFFICIAL_CLASSROOM_INVITE_LINK,
  initAuth,
  isClassroomOwner,
} from '../utils/googleClassroomAuth';

const CLASSROOM_SHOWCASE_STORAGE_KEY = 'atlas_mpox_sus_classroom_showcase_v2';
const OFFICIAL_CLASSROOM_COURSE_ID = '900989058564';
const OFFICIAL_CLASSROOM_CODE = 'f26my4bk';
const OFFICIAL_CLASSROOM_ALTERNATE_LINK = 'https://classroom.google.com/c/OTAwOTg5MDU4NTY0';

interface SavedClassroomShowcase {
  courseId: string;
  name: string;
  section: string;
  room: string;
  description: string;
  enrollmentCode: string;
  inviteLink: string;
  alternateLink: string;
  studentCount: number;
  topics: ClassroomTopic[];
  courseWork: ClassroomCourseWork[];
  materials: ClassroomCourseWorkMaterial[];
  announcements: ClassroomAnnouncement[];
  syncedAt?: string;
}

const DEFAULT_CLASSROOM_SHOWCASE: SavedClassroomShowcase = {
  courseId: OFFICIAL_CLASSROOM_COURSE_ID,
  name: 'Atlas Mpox · Extensão Universitária em Farmácia (SUS)',
  section: 'Saúde Pública, Epidemiologia e Virologia Aplicada',
  room: 'Sala Virtual · Google Classroom',
  description:
    'Turma oficial do projeto de extensão para acompanhamento dos estudos de caso 3D (Globo Histórico e Morfologia do Orthopoxvirus), práticas de bioestatística em R/Python e discussão de protocolos assistenciais no SUS.',
  enrollmentCode: OFFICIAL_CLASSROOM_CODE,
  inviteLink: OFFICIAL_CLASSROOM_INVITE_LINK,
  alternateLink: OFFICIAL_CLASSROOM_ALTERNATE_LINK,
  studentCount: 0,
  topics: [
    {
      courseId: OFFICIAL_CLASSROOM_COURSE_ID,
      topicId: 't1',
      name: '1. Virologia e Morfologia 3D (MPXV)',
    },
    {
      courseId: OFFICIAL_CLASSROOM_COURSE_ID,
      topicId: 't2',
      name: '2. Epidemiologia Histórica e Clados (1958–2025)',
    },
    {
      courseId: OFFICIAL_CLASSROOM_COURSE_ID,
      topicId: 't3',
      name: '3. Bioestatística em Saúde Pública (R & Python)',
    },
    {
      courseId: OFFICIAL_CLASSROOM_COURSE_ID,
      topicId: 't4',
      name: '4. Vigilância, Farmacoterapia e Prevenção no SUS',
    },
  ],
  courseWork: [],
  materials: [],
  announcements: [],
};

interface ClassroomPageViewProps {
  onOpenClassroomModal: () => void;
}

type ClassroomContentTab = 'tudo' | 'atividades' | 'materiais' | 'mural' | 'topicos';

function buildDirectJoinUrl(course: {
  inviteLink?: string;
  alternateLink?: string;
  enrollmentCode?: string;
}): string {
  if (course.inviteLink && /^https?:\/\//i.test(course.inviteLink.trim())) {
    return course.inviteLink.trim();
  }
  if (course.alternateLink && /^https?:\/\//i.test(course.alternateLink.trim())) {
    if (course.enrollmentCode && !course.alternateLink.includes('cjc=')) {
      const sep = course.alternateLink.includes('?') ? '&' : '?';
      return `${course.alternateLink}${sep}cjc=${encodeURIComponent(course.enrollmentCode)}`;
    }
    return course.alternateLink;
  }
  return OFFICIAL_CLASSROOM_INVITE_LINK;
}

export const ClassroomPageView: React.FC<ClassroomPageViewProps> = ({ onOpenClassroomModal }) => {
  const [showcase, setShowcase] = useState<SavedClassroomShowcase>(() => {
    try {
      const raw = window.localStorage.getItem(CLASSROOM_SHOWCASE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedClassroomShowcase>;
        return {
          ...DEFAULT_CLASSROOM_SHOWCASE,
          ...parsed,
          courseId: OFFICIAL_CLASSROOM_COURSE_ID,
          enrollmentCode: OFFICIAL_CLASSROOM_CODE,
          inviteLink: OFFICIAL_CLASSROOM_INVITE_LINK,
          alternateLink: OFFICIAL_CLASSROOM_ALTERNATE_LINK,
        };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_CLASSROOM_SHOWCASE;
  });

  const [user, setUser] = useState<User | null>(null);
  const [isAuthed, setIsAuthed] = useState(false);
  const [classroomError, setClassroomError] = useState<string | null>(null);
  const [classroomNotice, setClassroomNotice] = useState<string | null>(null);

  const [liveCourses, setLiveCourses] = useState<ClassroomCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(OFFICIAL_CLASSROOM_COURSE_ID);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const [activeClassTab, setActiveClassTab] = useState<ClassroomContentTab>('tudo');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    const unsub = initAuth(
      (authedUser) => {
        setUser(authedUser);
        setIsAuthed(true);
      },
      () => {
        setUser(null);
        setIsAuthed(false);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (isAuthed) {
      void loadRealCourses();
    }
  }, [isAuthed]);

  useEffect(() => {
    if (isAuthed && selectedCourseId) {
      const targetCourse = liveCourses.find((c) => c.id === selectedCourseId);
      if (targetCourse) {
        void loadRealCourseContents(targetCourse);
      }
    }
  }, [isAuthed, selectedCourseId, liveCourses]);

  const persistShowcase = (next: SavedClassroomShowcase) => {
    setShowcase(next);
    try {
      window.localStorage.setItem(CLASSROOM_SHOWCASE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const loadRealCourses = async () => {
    setLoadingCourses(true);
    setClassroomError(null);
    setClassroomNotice(null);
    try {
      const list = await listClassroomCourses();
      setLiveCourses(list);
      if (list.length > 0) {
        const officialMatch = list.find(
          (c) =>
            c.id === OFFICIAL_CLASSROOM_COURSE_ID ||
            c.enrollmentCode === OFFICIAL_CLASSROOM_CODE
        );
        if (officialMatch) {
          setSelectedCourseId(officialMatch.id);
        } else {
          setSelectedCourseId((prev) =>
            prev && list.some((c) => c.id === prev) ? prev : list[0].id
          );
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'AUTH_REQUIRED') {
        setIsAuthed(false);
      } else {
        setClassroomError(msg);
      }
    } finally {
      setLoadingCourses(false);
    }
  };

  const loadRealCourseContents = async (course: ClassroomCourse) => {
    setLoadingDetails(true);
    setClassroomError(null);
    try {
      const [topics, courseWork, materials, announcements, students] = await Promise.all([
        listCourseTopics(course.id),
        listCourseWork(course.id),
        listCourseWorkMaterials(course.id),
        listCourseAnnouncements(course.id),
        listCourseStudents(course.id),
      ]);

      const isOfficialCourse =
        course.id === OFFICIAL_CLASSROOM_COURSE_ID ||
        course.enrollmentCode === OFFICIAL_CLASSROOM_CODE;

      const nextShowcase: SavedClassroomShowcase = {
        courseId: course.id,
        name: course.name,
        section: course.section || '',
        room: course.room || '',
        description:
          course.description ||
          course.descriptionHeading ||
          DEFAULT_CLASSROOM_SHOWCASE.description,
        enrollmentCode: isOfficialCourse
          ? OFFICIAL_CLASSROOM_CODE
          : course.enrollmentCode || OFFICIAL_CLASSROOM_CODE,
        inviteLink: isOfficialCourse
          ? OFFICIAL_CLASSROOM_INVITE_LINK
          : buildDirectJoinUrl({
              alternateLink: course.alternateLink,
              enrollmentCode: course.enrollmentCode,
            }),
        alternateLink: isOfficialCourse
          ? OFFICIAL_CLASSROOM_ALTERNATE_LINK
          : course.alternateLink || OFFICIAL_CLASSROOM_ALTERNATE_LINK,
        studentCount: students.length,
        topics: topics.length > 0 ? topics : DEFAULT_CLASSROOM_SHOWCASE.topics,
        courseWork,
        materials,
        announcements,
        syncedAt: new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      persistShowcase(nextShowcase);
      setClassroomNotice('Dados da turma sincronizados em tempo real com o Google Classroom.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'AUTH_REQUIRED') {
        setIsAuthed(false);
      } else {
        setClassroomError(msg);
      }
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleCopyText = async (text: string, target: 'code' | 'link') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (target === 'code') {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 2000);
      } else {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 2000);
      }
    } catch {
      // ignore clipboard restriction
    }
  };

  const directJoinUrl = buildDirectJoinUrl(showcase);
  const isOwner = isClassroomOwner(user);

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:py-10">
      <section
        aria-labelledby="classroom-page-heading"
        className="rounded-2xl border border-[#CBD5E1] bg-white p-6 sm:p-8"
      >
        {/* Top Row: Title + Authenticated Controls Only */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] pb-6 lg:flex-row lg:items-start">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              <span>Sala de Aula Virtual · Google Classroom</span>
            </div>
            <h1
              id="classroom-page-heading"
              className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl"
            >
              {showcase.name}
            </h1>
            {showcase.section && (
              <p className="mt-1.5 text-sm font-medium text-[#475569]">
                {showcase.section}
                {showcase.room ? ` · ${showcase.room}` : ''}
                {showcase.syncedAt ? ` · Sincronizado às ${showcase.syncedAt}` : ''}
              </p>
            )}
            <p className="mt-3 text-sm leading-relaxed text-[#334155]">
              {showcase.description}
            </p>
          </div>

          {isAuthed && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void loadRealCourses()}
                disabled={loadingCourses || loadingDetails}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#334155] transition hover:border-[#0052A3] hover:text-[#0052A3] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    loadingCourses || loadingDetails ? 'animate-spin text-[#0052A3]' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>Atualizar Turma</span>
              </button>
              {isOwner && (
                <button
                  type="button"
                  onClick={onOpenClassroomModal}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0052A3] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#003E7E]"
                >
                  <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Gerenciar e Publicar</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Live Course Picker for Owner when Authenticated with Multiple Courses */}
        {isAuthed && isOwner && liveCourses.length > 1 && (
          <div className="mt-5 flex flex-wrap items-center gap-2.5 rounded-xl border border-[#BFD7EE] bg-[#F0F7FD] p-3.5 text-xs">
            <span className="font-bold text-[#0052A3]">
              Coordenação ({user?.displayName || user?.email}):
            </span>
            {loadingCourses ? (
              <span className="inline-flex items-center gap-1.5 text-[#334155]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0052A3]" />
                <span>Carregando turmas...</span>
              </span>
            ) : (
              <select
                aria-label="Selecionar turma do Google Classroom"
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="max-w-md rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] focus:border-[#0052A3] focus:outline-none"
              >
                {liveCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.section ? ` — ${c.section}` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* Feedback Banners */}
        {classroomNotice && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#86EFAC] bg-[#F0FDF4] px-3.5 py-2.5 text-xs font-medium text-[#166534]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
            <span>{classroomNotice}</span>
          </div>
        )}

        {classroomError && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
            <span>{classroomError}</span>
          </div>
        )}

        {/* Prominent Join & Enrollment Action Bar (Read-Only Access for Visitors) */}
        <div className="mt-6 grid grid-cols-1 items-center gap-4 rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="text-xs font-semibold text-[#0F766E]">
              Acesso Aberto para Participantes e Estudantes
            </div>
            <p className="mt-1 text-sm font-bold text-[#0F172A]">
              Entre na turma do projeto no Google Classroom
            </p>
            <p className="mt-1 text-xs text-[#334155]">
              Clique em &ldquo;Entrar na Turma&rdquo; para participar diretamente da sala virtual ou
              use o código de inscrição abaixo no Google Classroom.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 lg:col-span-3">
            <div className="w-full rounded-lg border border-[#99F6E4] bg-white px-3.5 py-2">
              <div className="text-[11px] font-medium text-[#475569]">Código da Turma</div>
              <div className="mt-0.5 flex items-center justify-between gap-2">
                <span className="font-mono text-base font-bold tracking-wider tabular-nums text-[#0F172A]">
                  {showcase.enrollmentCode}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyText(showcase.enrollmentCode, 'code')}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-[#F0FDFA]"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-start gap-2.5 lg:col-span-4 lg:justify-end">
            <a
              href={directJoinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#115E59]"
            >
              <span>Entrar na Turma</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={() => void handleCopyText(directJoinUrl, 'link')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F766E] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0F766E] transition hover:bg-[#CCFBF1]/40"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Link copiado</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copiar link</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Full Class Counters */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="text-[11px] font-medium text-[#475569]">Tópicos</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0F172A]">
              {showcase.topics.length}
            </div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="text-[11px] font-medium text-[#475569]">Atividades</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0052A3]">
              {showcase.courseWork.length}
            </div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="text-[11px] font-medium text-[#475569]">Materiais</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0E7490]">
              {showcase.materials.length}
            </div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="text-[11px] font-medium text-[#475569]">Avisos no Mural</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0F766E]">
              {showcase.announcements.length}
            </div>
          </div>
          <div className="col-span-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:col-span-1">
            <div className="flex items-center gap-1 text-[11px] font-medium text-[#475569]">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Estudantes</span>
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0F172A]">
              {showcase.studentCount}
            </div>
          </div>
        </div>

        {/* Interactive Class Content Tabs */}
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
              {(
                [
                  { id: 'tudo', label: 'Tudo da Turma' },
                  { id: 'topicos', label: `Tópicos (${showcase.topics.length})` },
                  { id: 'atividades', label: `Atividades (${showcase.courseWork.length})` },
                  { id: 'materiais', label: `Materiais (${showcase.materials.length})` },
                  { id: 'mural', label: `Mural (${showcase.announcements.length})` },
                ] as { id: ClassroomContentTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveClassTab(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    activeClassTab === tab.id
                      ? 'bg-white text-[#0052A3] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {loadingDetails && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#0052A3]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Atualizando conteúdos da turma...</span>
              </span>
            )}
          </div>

          {/* Tab Content Area */}
          <div className="mt-5">
            {activeClassTab === 'tudo' && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Topics */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <h2 className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <FolderOpen className="h-4 w-4 text-[#0052A3]" aria-hidden="true" />
                    <span>Tópicos Curriculares ({showcase.topics.length})</span>
                  </h2>
                  {showcase.topics.length === 0 ? (
                    <p className="mt-3 text-xs text-[#64748B]">
                      Nenhum tópico cadastrado ainda nesta turma.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {showcase.topics.map((topic) => (
                        <li
                          key={topic.topicId}
                          className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#1E293B]"
                        >
                          {topic.name}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* CourseWork */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <h2 className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <BookOpen className="h-4 w-4 text-[#0052A3]" aria-hidden="true" />
                    <span>Atividades Avaliativas ({showcase.courseWork.length})</span>
                  </h2>
                  {showcase.courseWork.length === 0 ? (
                    <p className="mt-3 text-xs leading-relaxed text-[#64748B]">
                      {isAuthed
                        ? isOwner
                          ? 'Esta turma ainda não possui atividades publicadas. Use "Gerenciar e Publicar" ou os botões nos módulos 3D para criar.'
                          : 'Esta turma ainda não possui atividades publicadas no momento.'
                        : 'Acesse a turma pelo botão "Entrar na Turma" para acompanhar todas as atividades publicadas no Google Classroom.'}
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {showcase.courseWork.slice(0, 4).map((cw) => (
                        <li
                          key={cw.id}
                          className="rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold text-[#0F172A]">{cw.title}</span>
                            {cw.maxPoints !== undefined && (
                              <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-[#0052A3]">
                                {cw.maxPoints} pts
                              </span>
                            )}
                          </div>
                          {cw.description && (
                            <p className="mt-1 line-clamp-2 text-[11px] text-[#475569]">
                              {cw.description}
                            </p>
                          )}
                          {cw.alternateLink && (
                            <a
                              href={cw.alternateLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0052A3] hover:underline"
                            >
                              <span>Abrir atividade no Classroom</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Materials */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <h2 className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <FolderOpen className="h-4 w-4 text-[#0E7490]" aria-hidden="true" />
                    <span>Materiais de Apoio ({showcase.materials.length})</span>
                  </h2>
                  {showcase.materials.length === 0 ? (
                    <p className="mt-3 text-xs leading-relaxed text-[#64748B]">
                      {isAuthed
                        ? isOwner
                          ? 'Nenhum material de apoio publicado ainda. Você pode publicar scripts R/Python e fichas técnicas diretamente pelo app.'
                          : 'Nenhum material de apoio publicado na turma no momento.'
                        : 'Acesse a sala virtual no Google Classroom para consultar os materiais de referência compartilhados com a turma.'}
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {showcase.materials.slice(0, 4).map((mat) => (
                        <li
                          key={mat.id}
                          className="rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs"
                        >
                          <div className="font-bold text-[#0F172A]">{mat.title}</div>
                          {mat.description && (
                            <p className="mt-1 line-clamp-2 text-[11px] text-[#475569]">
                              {mat.description}
                            </p>
                          )}
                          {mat.alternateLink && (
                            <a
                              href={mat.alternateLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0E7490] hover:underline"
                            >
                              <span>Abrir material</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Announcements */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <h2 className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <Megaphone className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                    <span>Avisos no Mural ({showcase.announcements.length})</span>
                  </h2>
                  {showcase.announcements.length === 0 ? (
                    <p className="mt-3 text-xs leading-relaxed text-[#64748B]">
                      {isAuthed
                        ? isOwner
                          ? 'Nenhum aviso publicado no mural ainda. Use "Gerenciar e Publicar" para enviar boletins atualizados.'
                          : 'Nenhum aviso publicado no mural no momento.'
                        : 'Os avisos e comunicados oficiais são publicados diretamente no mural da turma no Google Classroom.'}
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {showcase.announcements.slice(0, 4).map((ann) => (
                        <li
                          key={ann.id}
                          className="rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs"
                        >
                          <p className="line-clamp-3 whitespace-pre-line text-[11px] text-[#1E293B]">
                            {ann.text}
                          </p>
                          {ann.alternateLink && (
                            <a
                              href={ann.alternateLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline"
                            >
                              <span>Ver aviso no mural</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {activeClassTab === 'topicos' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {showcase.topics.length === 0 ? (
                  <p className="text-xs text-[#64748B]">Nenhum tópico encontrado nesta turma.</p>
                ) : (
                  showcase.topics.map((topic) => (
                    <div
                      key={topic.topicId}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm font-semibold text-[#0F172A]"
                    >
                      {topic.name}
                    </div>
                  ))
                )}
              </div>
            )}

            {activeClassTab === 'atividades' && (
              <div className="space-y-3">
                {showcase.courseWork.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    {isAuthed
                      ? 'Nenhuma atividade publicada nesta turma no momento.'
                      : 'Entre na turma no Google Classroom para visualizar todas as atividades disponíveis.'}
                  </p>
                ) : (
                  showcase.courseWork.map((cw) => (
                    <article
                      key={cw.id}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#0F172A]">{cw.title}</h3>
                        <div className="flex items-center gap-3 text-xs">
                          {cw.maxPoints !== undefined && (
                            <span className="font-mono font-semibold tabular-nums text-[#0052A3]">
                              {cw.maxPoints} pontos
                            </span>
                          )}
                          {cw.alternateLink && (
                            <a
                              href={cw.alternateLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[#0052A3] hover:underline"
                            >
                              <span>Abrir no Classroom</span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </div>
                      {cw.description && (
                        <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#334155]">
                          {cw.description}
                        </p>
                      )}
                    </article>
                  ))
                )}
              </div>
            )}

            {activeClassTab === 'materiais' && (
              <div className="space-y-3">
                {showcase.materials.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    {isAuthed
                      ? 'Nenhum material didático publicado nesta turma no momento.'
                      : 'Entre na turma no Google Classroom para acessar os materiais didáticos compartilhados.'}
                  </p>
                ) : (
                  showcase.materials.map((mat) => (
                    <article
                      key={mat.id}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#0F172A]">{mat.title}</h3>
                        {mat.alternateLink && (
                          <a
                            href={mat.alternateLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E7490] hover:underline"
                          >
                            <span>Abrir material</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                      {mat.description && (
                        <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#334155]">
                          {mat.description}
                        </p>
                      )}
                    </article>
                  ))
                )}
              </div>
            )}

            {activeClassTab === 'mural' && (
              <div className="space-y-3">
                {showcase.announcements.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    {isAuthed
                      ? 'Nenhum aviso publicado no mural desta turma no momento.'
                      : 'Entre na turma no Google Classroom para acompanhar os avisos do mural.'}
                  </p>
                ) : (
                  showcase.announcements.map((ann) => (
                    <article
                      key={ann.id}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                    >
                      <p className="whitespace-pre-line text-xs leading-relaxed text-[#1E293B]">
                        {ann.text}
                      </p>
                      {ann.alternateLink && (
                        <a
                          href={ann.alternateLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline"
                        >
                          <span>Abrir no mural do Google Classroom</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </article>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
};
