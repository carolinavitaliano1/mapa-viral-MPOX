import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Globe2,
  GraduationCap,
  Microscope,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { LiveMpoxController } from '../hooks/useLiveMpoxData';
import {
  CLASSROOM_OWNER_EMAIL,
  OFFICIAL_CLASSROOM_INVITE_LINK,
} from '../utils/googleClassroomAuth';
import { ActiveSection } from './TopNav';

const HERO_IMAGE_PATH = '/src/assets/images/hero_atlas_mpox_sus_1795474903496.jpg';
const OFFICIAL_CLASSROOM_CODE = 'f26my4bk';

interface AuthorProfile {
  name: string;
  instagram: string;
  instagramUrl: string;
  linkedinUrl: string;
  institution: string;
  email: string;
}

const AUTHOR_PROFILE: AuthorProfile = {
  name: 'Carolina Vitaliano',
  instagram: '@carolgurgel_biofarma',
  instagramUrl:
    'https://www.instagram.com/carolgurgel_biofarma?lqvp=MTc3eGZ6Y2ZtOHB2cQ%3D%3D&utm_source=qr',
  linkedinUrl: 'https://www.linkedin.com/in/carolinavitaliano',
  institution: 'Graduação em Farmácia · Projeto de Extensão em Saúde Pública e SUS',
  email: CLASSROOM_OWNER_EMAIL,
};

interface HomeViewProps {
  liveData: LiveMpoxController;
  onNavigate: (section: ActiveSection) => void;
  onOpenGithubModal: () => void;
}

function formatLinkedinLabel(url: string): string {
  try {
    const u = new URL(url);
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts[0] === 'in' && parts[1]) {
      return `in/${parts[1]}`;
    }
    return 'Perfil no LinkedIn';
  } catch {
    return 'Perfil no LinkedIn';
  }
}

export const HomeView: React.FC<HomeViewProps> = ({
  liveData,
  onNavigate,
  onOpenGithubModal,
}) => {
  const [heroImgError, setHeroImgError] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(OFFICIAL_CLASSROOM_CODE);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const globalCases = liveData.snapshot?.global.totalCases
    ? liveData.snapshot.global.totalCases.toLocaleString('pt-BR')
    : '100.000+';
  const brazilCases = liveData.snapshot?.brazil.totalCases
    ? liveData.snapshot.brazil.totalCases.toLocaleString('pt-BR')
    : '12.000+';

  const MODULES: {
    id: ActiveSection;
    index: string;
    meta: string;
    title: string;
    description: string;
    cta: string;
    accentColor: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'turma',
      index: '01.',
      meta: 'Google Classroom · Código f26my4bk',
      title: 'Sala Virtual (Turma do Projeto)',
      description:
        'Acesse a turma oficial de extensão no Google Classroom, consulte os 4 tópicos curriculares, atividades avaliativas, materiais de apoio e avisos publicados no mural.',
      cta: 'Abrir Sala Virtual',
      accentColor: 'text-[#0F766E]',
      icon: GraduationCap,
    },
    {
      id: 'mapa',
      index: '02.',
      meta: 'Cartografia 3D · 8 marcos · 1958–2025',
      title: 'Atlas 3D (História da Mpox)',
      description:
        'Globo terrestre interativo com a trajetória histórica do vírus da Dinamarca (1958) e RDC (1970) até o Brasil e o Clado Ib, integrado com colunas 3D por UF e série ao vivo da OMS.',
      cta: 'Explorar Atlas 3D',
      accentColor: 'text-[#0052A3]',
      icon: Globe2,
    },
    {
      id: 'virus',
      index: '03.',
      meta: 'Anatomia PBR 3D · 7 camadas · ~197 kb dsDNA',
      title: 'Vírus Mpox 3D (MPXV)',
      description:
        'Modelo morfológico interativo em corte transversal e vista explodida do Orthopoxvirus, detalhando membrana externa, corpos laterais, núcleo bicôncavo e alvo do antiviral Tecovirimat (VP37).',
      cta: 'Inspecionar Vírus 3D',
      accentColor: 'text-[#0E7490]',
      icon: Microscope,
    },
    {
      id: 'anatomia',
      index: '04.',
      meta: 'Corpo Humano 3D · 8 Sistemas · OpenStax CC BY 3.0',
      title: 'Atlas de Anatomia 3D',
      description:
        'Corpo humano interativo em 3D com planos anatômicos, vista explodida e pranchas científicas OpenStax: lesões cutâneas em 5 fases, cadeias linfonodais ("ínguas"), pulmões e diagnóstico diferencial.',
      cta: 'Explorar Anatomia 3D',
      accentColor: 'text-[#0052A3]',
      icon: Stethoscope,
    },
    {
      id: 'dados',
      index: '05.',
      meta: 'OMS em tempo real · UFs no SUS · Calculadora',
      title: 'Dados & Bioestatística',
      description:
        'Painel de vigilância em tempo real da OMS/OWID, metodologia e concentração por UF no Brasil, calculadora com Intervalo de Confiança de 95% (Wilson) e comparativo de Clados I e II.',
      cta: 'Abrir Bioestatística',
      accentColor: 'text-[#0F766E]',
      icon: BarChart3,
    },
    {
      id: 'prevencao',
      index: '06.',
      meta: 'Trilha Interativa · Fiocruz · Ministério da Saúde · ANVISA',
      title: 'Prevenção & SUS',
      description:
        'Trilha de Cuidado interativa no SUS em 5 passos (da detecção à alta), protocolos de biossegurança em farmácias e UBS, diagnóstico qPCR gratuito e educação em saúde sem estigma.',
      cta: 'Abrir Prevenção & SUS',
      accentColor: 'text-[#B45309]',
      icon: ShieldCheck,
    },
  ];

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:py-12">
      {/* SECTION 1: HERO SPLIT — PROJECT PRESENTATION + AUTHOR IDENTITY + SCIENTIFIC VISUAL */}
      <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        {/* Left: Project Narrative & Author Profile */}
        <div className="flex flex-col justify-between lg:col-span-7">
          <div>
            <p className="text-xs font-semibold text-[#0052A3]">
              Projeto de Extensão Universitária em Farmácia · Saúde Pública e Vigilância no SUS
            </p>
            <h1 className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight text-[#0F172A] sm:text-4xl lg:text-[42px]">
              Atlas Mpox · Ciência, Virologia 3D e Educação em Saúde no SUS
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[#334155] sm:text-base">
              Plataforma educativa interativa criada para aproximar a pesquisa universitária em
              Farmácia da comunidade acadêmica e dos profissionais de saúde. Reúne cartografia
              epidemiológica em 3D, morfologia viral em corte transversal, bioestatística aberta em
              R e Python e diretrizes assistenciais do SUS — integrada diretamente à nossa turma no{' '}
              <strong className="font-semibold text-[#0F172A]">Google Classroom</strong>.
            </p>

            {/* Primary & Secondary Actions */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('mapa')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0052A3] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#003E7E]"
              >
                <span>Iniciar pelo Atlas 3D</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('turma')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#0F766E] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F766E] transition-colors hover:bg-[#F0FDFA]"
              >
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
                <span>Acessar Sala Virtual</span>
              </button>
            </div>
          </div>

          {/* Author & Social Identity Block (Read-Only) */}
          <div className="mt-8 rounded-xl border border-[#CBD5E1] bg-white p-5">
            <div className="border-b border-[#E2E8F0] pb-3">
              <p className="text-xs font-semibold text-[#0052A3]">Autoria e Coordenação</p>
              <h2 className="mt-0.5 font-display text-lg font-bold text-[#0F172A]">
                {AUTHOR_PROFILE.name}
              </h2>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-3.5 text-xs sm:grid-cols-2">
              <div>
                <div className="font-medium text-[#64748B]">Instagram</div>
                <a
                  href={AUTHOR_PROFILE.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex items-center gap-1 font-mono text-sm font-semibold text-[#0052A3] hover:underline"
                >
                  <span>{AUTHOR_PROFILE.instagram}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              </div>

              <div>
                <div className="font-medium text-[#64748B]">LinkedIn</div>
                <a
                  href={AUTHOR_PROFILE.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex items-center gap-1 font-mono text-sm font-semibold text-[#0A66C2] hover:underline"
                >
                  <span>{formatLinkedinLabel(AUTHOR_PROFILE.linkedinUrl)}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              </div>

              <div>
                <div className="font-medium text-[#64748B]">Curso / Extensão</div>
                <div className="mt-0.5 font-medium text-[#0F172A]">
                  {AUTHOR_PROFILE.institution}
                </div>
              </div>

              <div>
                <div className="font-medium text-[#64748B]">Contato Acadêmico</div>
                <div className="mt-0.5 font-mono text-xs font-medium text-[#1E293B]">
                  {AUTHOR_PROFILE.email}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Balanced Scientific Editorial Visual */}
        <div className="lg:col-span-5">
          <div className="relative h-64 overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#EAF1F7] sm:h-80 lg:h-full">
            {!heroImgError ? (
              <img
                src={HERO_IMAGE_PATH}
                alt="Ilustração científica do globo terrestre com rotas epidemiológicas e corte transversal do vírus Mpox"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#EAF2FA] via-[#F4F7FA] to-[#E6F4F1] p-8 text-center">
                <Globe2 className="h-14 w-14 text-[#0052A3]" aria-hidden="true" />
                <p className="mt-3 font-display text-base font-bold text-[#0F172A]">
                  Atlas Mpox · SUS
                </p>
                <p className="mt-1 text-xs text-[#475569]">
                  Cartografia 3D · Virologia MPXV · Bioestatística Aberta
                </p>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/75 via-slate-900/35 to-transparent p-4 text-white">
              <p className="text-xs font-semibold">
                Vigilância Epidemiológica & Modelagem 3D Interativa
              </p>
              <p className="mt-0.5 text-[11px] text-slate-200">
                Referências: OMS · Ministério da Saúde · Fiocruz · Instituto Adolfo Lutz
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: 4-COLUMN LIVE PROOF METRICS STRIP */}
      <section
        aria-label="Indicadores do projeto e vigilância OMS"
        className="mt-8 grid grid-cols-2 gap-4 rounded-xl border border-[#CBD5E1] bg-white p-5 lg:grid-cols-4"
      >
        <div className="border-r-0 lg:border-r lg:border-[#E2E8F0] lg:pr-4">
          <div className="text-xs font-medium text-[#475569]">Casos Globais · OMS</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F172A]">
            {globalCases}
          </div>
          <div className="mt-0.5 text-[11px] text-[#64748B]">Série oficial sincronizada</div>
        </div>

        <div className="lg:border-r lg:border-[#E2E8F0] lg:pr-4">
          <div className="text-xs font-medium text-[#475569]">Casos no Brasil · OMS</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0052A3]">
            {brazilCases}
          </div>
          <div className="mt-0.5 text-[11px] text-[#64748B]">Monitoramento nacional SUS</div>
        </div>

        <div className="lg:border-r lg:border-[#E2E8F0] lg:pr-4">
          <div className="text-xs font-medium text-[#475569]">Cartografia Histórica 3D</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F172A]">
            8 marcos
          </div>
          <div className="mt-0.5 text-[11px] text-[#64748B]">Trajetória global 1958–2025</div>
        </div>

        <div>
          <div className="text-xs font-medium text-[#475569]">Morfologia Viral MPXV</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0E7490]">
            7 camadas
          </div>
          <div className="mt-0.5 text-[11px] text-[#64748B]">Corte transversal e vista explodida</div>
        </div>
      </section>

      {/* SECTION 3: COMPACT CLASSROOM INVITE STRIP (FULL PAGE IN MENU -> SALA VIRTUAL) */}
      <section
        aria-label="Convite da turma no Google Classroom"
        className="mt-8 flex flex-col justify-between gap-4 rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-5 lg:flex-row lg:items-center"
      >
        <div className="max-w-xl">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            <span>Sala Virtual Oficial · Google Classroom</span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-[#0F172A]">
            Participe da Turma do Projeto de Extensão
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#334155]">
            Acompanhe os tópicos, atividades, materiais didáticos e avisos da turma no Google
            Classroom ou abra a página completa da Sala Virtual no menu superior.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#99F6E4] bg-white px-3 py-2">
            <span className="text-[11px] font-medium text-[#475569]">Código:</span>
            <span className="font-mono text-xs font-bold tracking-wider text-[#0F172A]">
              {OFFICIAL_CLASSROOM_CODE}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-[#0F766E] hover:bg-[#F0FDFA]"
            >
              {copiedCode ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copiar</span>
                </>
              )}
            </button>
          </div>

          <a
            href={OFFICIAL_CLASSROOM_INVITE_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#115E59]"
          >
            <span>Entrar na Turma</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={() => onNavigate('turma')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F766E] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F766E] transition hover:bg-[#CCFBF1]/40"
          >
            <span>Ver Sala Virtual</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* SECTION 4: PLATFORM PAGES GRID */}
      <section aria-labelledby="modules-heading" className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#0052A3]">Estrutura da Plataforma</p>
            <h2
              id="modules-heading"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0F172A]"
            >
              Navegue pelas Páginas do Atlas Mpox
            </h2>
            <p className="mt-2 text-sm text-[#475569]">
              Cada módulo foi organizado para estudo autônomo, demonstração em sala de aula e
              acompanhamento dos conteúdos da turma no Google Classroom.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenGithubModal}
            className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#1E293B] transition-colors hover:border-[#0052A3] hover:text-[#0052A3]"
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ver Código e Scripts no GitHub</span>
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <article
                key={mod.id}
                className="flex flex-col justify-between rounded-xl border border-[#CBD5E1] bg-white p-6 transition-colors hover:border-[#0052A3]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#475569]">{mod.meta}</span>
                    <Icon className={`h-5 w-5 shrink-0 ${mod.accentColor}`} aria-hidden="true" />
                  </div>
                  <h3 className="mt-2.5 font-display text-lg font-bold text-[#0F172A]">
                    <span className={`mr-1.5 font-mono ${mod.accentColor}`}>{mod.index}</span>
                    {mod.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#334155]">{mod.description}</p>
                </div>

                <div className="mt-5 border-t border-[#E2E8F0] pt-4">
                  <button
                    type="button"
                    onClick={() => onNavigate(mod.id)}
                    className={`inline-flex items-center gap-1.5 text-sm font-semibold ${mod.accentColor} hover:underline`}
                  >
                    <span>{mod.cta}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
};
