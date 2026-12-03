import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Calculator,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  HelpCircle,
  Info,
  MapPin,
  RefreshCw,
  RotateCcw,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { CLADE_COMPARISON } from '../data/mpoxTimeline';
import { LiveMpoxController } from '../hooks/useLiveMpoxData';
import { LiveUfNode } from '../types/liveMpox';
import { SAMPLE_UF_CSV_TEMPLATE } from '../utils/ufFeedParser';
import { LiveSurveillancePanel } from './LiveSurveillancePanel';

interface BiostatisticsViewProps {
  liveData: LiveMpoxController;
}

interface CalcPreset {
  label: string;
  cases: number;
  population: number;
  deaths: number;
}

function formatPtTime(isoTs: string): string {
  try {
    return new Date(isoTs).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '—';
  }
}

function computeEpidemiologicalMetrics(casesInput: number, popInput: number, deathsInput: number) {
  const safeCases = Math.max(0, Number.isFinite(casesInput) ? casesInput : 0);
  const safePop = Math.max(1, Number.isFinite(popInput) ? popInput : 1);
  const safeDeaths = Math.min(safeCases, Math.max(0, Number.isFinite(deathsInput) ? deathsInput : 0));

  const incidencePer100k = (safeCases / safePop) * 100_000;
  const fatalityPct = safeCases > 0 ? (safeDeaths / safeCases) * 100 : 0;
  const recoveryPct = safeCases > 0 ? Math.max(0, 100 - fatalityPct) : 100;

  // 95% Wilson CI for Case Fatality Rate
  let ciLow = 0;
  let ciHigh = 0;
  if (safeCases > 0) {
    const z = 1.96;
    const p = safeDeaths / safeCases;
    const denom = 1 + (z * z) / safeCases;
    const center = (p + (z * z) / (2 * safeCases)) / denom;
    const margin =
      (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * safeCases)) / safeCases)) / denom;
    ciLow = Math.max(0, (center - margin) * 100);
    ciHigh = Math.min(100, (center + margin) * 100);
  }

  return {
    safeCases,
    safePop,
    safeDeaths,
    incidencePer100k,
    fatalityPct,
    recoveryPct,
    ciLow,
    ciHigh,
  };
}

export const BiostatisticsView: React.FC<BiostatisticsViewProps> = ({ liveData }) => {
  const {
    ufNodes,
    customFeedUrl,
    customFeedMeta,
    customFeedLoading,
    customFeedError,
    syncRemoteFeed,
    importLocalCsv,
    resetUfData,
    snapshot,
  } = liveData;

  const [selectedUf, setSelectedUf] = useState<string>('SP');
  const [modalUfNode, setModalUfNode] = useState<LiveUfNode | null>(null);
  const [activeCalcSource, setActiveCalcSource] = useState<string>('São Paulo (SP)');
  const [urlInput, setUrlInput] = useState<string>(customFeedUrl);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const calcRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Interactive epidemiological calculator state
  const [cases, setCases] = useState<number>(4120);
  const [population, setPopulation] = useState<number>(44411238);
  const [deaths, setDeaths] = useState<number>(6);

  // Close UF modal on Escape key
  useEffect(() => {
    if (!modalUfNode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalUfNode(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalUfNode]);

  const calcPresets = useMemo<CalcPreset[]>(() => {
    const topFromUf: CalcPreset[] = ufNodes.slice(0, 3).map((n) => ({
      label: `${n.name} (${n.uf})`,
      cases: n.cases,
      population: n.population,
      deaths: n.deaths,
    }));
    if (snapshot?.brazil && snapshot.brazil.totalCases > 0) {
      topFromUf.push({
        label: 'Brasil (OMS ao vivo)',
        cases: snapshot.brazil.totalCases,
        population: snapshot.brazil.estimatedPopulation ?? 212_600_000,
        deaths: snapshot.brazil.totalDeaths,
      });
    } else {
      topFromUf.push({
        label: 'Exemplo Cidade Média (UBS)',
        cases: 38,
        population: 250000,
        deaths: 0,
      });
    }
    return topFromUf;
  }, [ufNodes, snapshot]);

  const maxUfShare = useMemo(
    () => Math.max(10, ...ufNodes.map((n) => n.sharePercent)),
    [ufNodes]
  );

  const handleApplyLiveToCalculator = (payload: {
    label: string;
    cases: number;
    population: number;
    deaths: number;
  }) => {
    setCases(payload.cases);
    setPopulation(payload.population);
    setDeaths(payload.deaths);
    setActiveCalcSource(`${payload.label} · OMS ao vivo`);
    calcRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const metrics = useMemo(
    () => computeEpidemiologicalMetrics(cases, population, deaths),
    [cases, population, deaths]
  );

  const modalMetrics = useMemo(() => {
    if (!modalUfNode) return null;
    return computeEpidemiologicalMetrics(
      modalUfNode.cases,
      modalUfNode.population,
      modalUfNode.deaths
    );
  }, [modalUfNode]);

  const handleSyncSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSyncNotice(null);
    const ok = await syncRemoteFeed(urlInput);
    if (ok) {
      setSyncNotice(
        'Dados sincronizados com sucesso! O gráfico por UF acima, a calculadora e as colunas 3D do Globo foram atualizados.'
      );
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSyncNotice(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const ok = importLocalCsv(content, file.name);
      if (ok) {
        setSyncNotice(
          `Arquivo "${file.name}" carregado! Os indicadores estaduais acima e o Globo 3D já estão exibindo seus dados.`
        );
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_UF_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mpox_uf_modelo.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:py-12">
      {/* Header */}
      <header className="max-w-3xl">
        <p className="text-xs font-semibold text-[#0052A3]">
          Dados & Bioestatística · Extensão Universitária em Farmácia
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl">
          Vigilância Epidemiológica em Tempo Real e Indicadores
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#334155]">
          Painel conectado em tempo real à série oficial da Organização Mundial da Saúde (OMS /
          OWID), com distribuição pelos estados brasileiros (UFs) e uma calculadora explicativa
          pensada para estudantes, profissionais de saúde e toda a comunidade.
        </p>
      </header>

      {/* Section 1: Live Official WHO/OWID Surveillance */}
      <LiveSurveillancePanel
        liveData={liveData}
        onApplyToCalculator={handleApplyLiveToCalculator}
      />

      {/* Section 2: Methodology Explanation — How Real-Time Updates & State (UF) Data Work */}
      <section
        className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2"
        aria-label="Explicação metodológica da atualização em tempo real e dados estaduais"
      >
        <div className="rounded-xl border border-[#CBD5E1] bg-white p-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#047857]">
            <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Atualização Automática · Conexão Direta OMS / OWID</span>
          </div>
          <h2 className="mt-2 font-display text-lg font-bold text-[#0F172A]">
            Como Funciona a Vigilância em Tempo Real
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#334155]">
            O servidor da plataforma consulta diretamente a base oficial de vigilância global da{' '}
            <strong className="font-semibold text-[#0F172A]">
              Organização Mundial da Saúde (via Our World in Data)
            </strong>
            . Sempre que a OMS publica novos boletins consolidados dos países, os indicadores globais
            e o acumulado nacional do Brasil são atualizados automaticamente.
          </p>
          <ul className="mt-4 space-y-2 border-t border-[#E2E8F0] pt-3.5 text-xs leading-relaxed text-[#475569]">
            <li>
              <strong className="font-semibold text-[#0F172A]">Sincronização contínua:</strong> O
              painel mantém um canal ativo (<em>Server-Sent Events</em>) e verifica atualizações a
              cada 5 ou 15 minutos, além de permitir a leitura imediata pelo botão{' '}
              <strong className="font-semibold text-[#0052A3]">Atualizar agora</strong>.
            </li>
            <li>
              <strong className="font-semibold text-[#0F172A]">Dados extraídos ao vivo:</strong>{' '}
              Total de casos confirmados, óbitos acumulados, taxa de letalidade bruta, ranking dos
              países mais afetados e série mensal de novos casos (Mundo e Brasil).
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-[#CBD5E1] bg-white p-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0052A3]">
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Metodologia Nacional · Distribuição por Estado (UF)</span>
          </div>
          <h2 className="mt-2 font-display text-lg font-bold text-[#0F172A]">
            Como os Dados Estaduais do Brasil Foram Estruturados
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#334155]">
            Enquanto a OMS fornece o total consolidado do Brasil em tempo real, o Ministério da
            Saúde divulga os recortes por Unidade Federativa (UF) em boletins periódicos do{' '}
            <strong className="font-semibold text-[#0F172A]">SINAN / e-SUS</strong> (sem uma API
            pública aberta em tempo real por estado).
          </p>
          <ul className="mt-4 space-y-2 border-t border-[#E2E8F0] pt-3.5 text-xs leading-relaxed text-[#475569]">
            <li>
              <strong className="font-semibold text-[#0F172A]">Base de referência SUS:</strong> Por
              padrão, o gráfico estadual e as colunas 3D do Globo utilizam a distribuição
              proporcional consolidada da vigilância nacional (concentrada em{' '}
              <strong className="font-semibold text-[#0F172A]">SP, RJ e RO</strong>, seguidos por{' '}
              <strong className="font-semibold text-[#0F172A]">MG, RS, DF e PR</strong>) cruzada com
              a população do IBGE para calcular a taxa a cada 100 mil habitantes.
            </li>
            <li>
              <strong className="font-semibold text-[#0F172A]">Consulta rápida em janela (Modal):</strong>{' '}
              Clique em qualquer estado na lista abaixo para abrir uma janela na tela com todos os
              detalhes daquela UF sem precisar rolar a página.
            </li>
          </ul>
        </div>
      </section>

      {/* Section 3: Brazil State Concentration Chart + Didactic Biostatistics Calculator */}
      <section className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Interactive State Concentration Chart (Opens Modal on Click) */}
        <div className="rounded-xl border border-[#CBD5E1] bg-white p-6 lg:col-span-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">
              Concentração Proporcional e Incidência por UF
            </h2>
            <span className="font-mono text-xs text-[#475569]">
              {customFeedMeta.kind === 'reference'
                ? 'Base de referência · Vigilância SUS'
                : `Dados personalizados · ${customFeedMeta.label}`}
            </span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
            Cada barra mostra a participação do estado no total de casos registrados e a{' '}
            <strong className="font-semibold text-[#0F172A]">
              incidência a cada 100.000 habitantes
            </strong>
            . <strong className="font-semibold text-[#0052A3]">Clique em qualquer UF</strong> para
            abrir uma janela (modal) com a ficha completa do estado.
          </p>

          {/* Clean interactive horizontal bar chart that triggers the UF modal */}
          <div className="mt-6 space-y-3" role="list" aria-label="Distribuição por estado">
            {ufNodes.map((node, idx) => {
              const isSelected = node.uf === selectedUf;
              const barWidthPct = (node.sharePercent / maxUfShare) * 100;
              const ufIncidence =
                node.population > 0 ? (node.cases / node.population) * 100_000 : 0;
              const barColor =
                idx === 0
                  ? 'bg-[#C81E3A]'
                  : idx <= 2
                    ? 'bg-[#D97706]'
                    : 'bg-[#0052A3]';

              return (
                <button
                  key={node.uf}
                  type="button"
                  onClick={() => {
                    setSelectedUf(node.uf);
                    setModalUfNode(node);
                    setCases(node.cases);
                    setPopulation(node.population);
                    setDeaths(node.deaths);
                    setActiveCalcSource(`${node.name} (${node.uf})`);
                  }}
                  className={`group flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                    isSelected
                      ? 'border-[#0052A3] bg-[#E6F0FA]/70'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0052A3] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <span className="w-8 font-mono text-sm font-bold tabular-nums text-[#0F172A]">
                    {node.uf}
                  </span>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#0F172A] group-hover:text-[#0052A3]">
                        {node.name}
                      </span>
                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <span className="font-semibold text-[#1E293B]">
                          {node.cases.toLocaleString('pt-BR')} casos ({node.sharePercent.toFixed(1)}%)
                        </span>
                        <span className="text-[#CBD5E1]">|</span>
                        <span className="font-semibold text-[#0052A3]">
                          {ufIncidence.toFixed(1)} / 100 mil hab.
                        </span>
                      </div>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-sm bg-[#DDE6EF]">
                      <div
                        className={`h-full rounded-sm transition-all duration-300 ${barColor}`}
                        style={{ width: `${Math.min(100, barWidthPct)}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#475569]">
                      <span className="line-clamp-1">{node.role}</span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#0052A3] group-hover:underline">
                        <Eye className="h-3 w-3" aria-hidden="true" />
                        <span>Ver ficha</span>
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Didactic, Easy-to-Understand Biostatistics Calculator */}
        <div
          ref={calcRef}
          className="rounded-xl border border-[#CBD5E1] bg-white p-6 lg:col-span-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calculator className="h-5 w-5 text-[#0052A3]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                Calculadora Epidemiológica Explicada
              </h2>
            </div>
            <span className="font-mono text-xs font-semibold text-[#0E7490]">
              Analisando: {activeCalcSource}
            </span>
          </div>

          <p className="mt-2 text-sm leading-relaxed text-[#334155]">
            Para comparar locais de tamanhos diferentes de forma justa (como uma capital grande e um
            município pequeno), a Saúde Pública transforma os números brutos em taxas padronizadas.
            Escolha um exemplo pronto abaixo ou digite qualquer valor para ver a explicação passo a
            passo:
          </p>

          {/* Quick scenario buttons */}
          <div className="mt-4">
            <span className="block text-[11px] font-semibold text-[#475569]">
              Carregar exemplo rápido:
            </span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {calcPresets.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setCases(preset.cases);
                    setPopulation(preset.population);
                    setDeaths(preset.deaths);
                    setActiveCalcSource(preset.label);
                  }}
                  className="rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#1E293B] transition-colors hover:border-[#0052A3] hover:bg-[#E6F0FA] hover:text-[#0052A3]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Numeric inputs with friendly explanations */}
          <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <label htmlFor="calc-cases" className="block text-xs font-bold text-[#0F172A]">
                1. Casos confirmados
              </label>
              <p className="mt-0.5 text-[11px] leading-snug text-[#475569]">
                Total de pessoas que testaram positivo no local.
              </p>
              <input
                id="calc-cases"
                type="number"
                min={0}
                value={cases}
                onChange={(e) => {
                  setCases(Number(e.target.value));
                  setActiveCalcSource('Simulação personalizada');
                }}
                className="mt-2 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono text-sm font-bold tabular-nums text-[#0F172A] focus:border-[#0052A3] focus:outline-none"
              />
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <label htmlFor="calc-pop" className="block text-xs font-bold text-[#0F172A]">
                2. População do local
              </label>
              <p className="mt-0.5 text-[11px] leading-snug text-[#475569]">
                Total de moradores da cidade, estado ou país.
              </p>
              <input
                id="calc-pop"
                type="number"
                min={1}
                value={population}
                onChange={(e) => {
                  setPopulation(Number(e.target.value));
                  setActiveCalcSource('Simulação personalizada');
                }}
                className="mt-2 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono text-sm font-bold tabular-nums text-[#0F172A] focus:border-[#0052A3] focus:outline-none"
              />
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <label htmlFor="calc-deaths" className="block text-xs font-bold text-[#0F172A]">
                3. Óbitos confirmados
              </label>
              <p className="mt-0.5 text-[11px] leading-snug text-[#475569]">
                Quantos pacientes com a doença faleceram.
              </p>
              <input
                id="calc-deaths"
                type="number"
                min={0}
                max={cases}
                value={deaths}
                onChange={(e) => {
                  setDeaths(Number(e.target.value));
                  setActiveCalcSource('Simulação personalizada');
                }}
                className="mt-2 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono text-sm font-bold tabular-nums text-[#0F172A] focus:border-[#0052A3] focus:outline-none"
              />
            </div>
          </div>

          {/* Computed Metric Readouts with Plain-Language Explanations */}
          <div className="mt-5 space-y-4 border-t border-[#E2E8F0] pt-5">
            {/* Result Card 1: Incidence Rate */}
            <div className="rounded-xl border border-[#BFD7EE] bg-[#F4F9FE] p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-[#0052A3]">
                    RESULTADO 1 · TAXA DE INCIDÊNCIA
                  </span>
                  <h3 className="mt-0.5 text-sm font-bold text-[#0F172A]">
                    Frequência da doença na população
                  </h3>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-2xl font-bold tabular-nums text-[#0052A3]">
                    {metrics.incidencePer100k.toFixed(2)}
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#1E293B]">
                    a cada 100 mil habitantes
                  </span>
                </div>
              </div>

              <div className="mt-3 space-y-1.5 border-t border-[#D5E6F7] pt-2.5 text-xs leading-relaxed text-[#1E293B]">
                <p>
                  <strong className="font-semibold text-[#0F172A]">O que isso significa?</strong>{' '}
                  Imagine dividir toda a população de{' '}
                  <strong className="font-semibold">{activeCalcSource}</strong> em grupos de{' '}
                  <strong className="font-semibold">100.000 moradores</strong>. Esse resultado mostra
                  quantas pessoas tiveram Mpox em cada grupo de 100 mil habitantes.
                </p>
                <p className="text-[#334155]">
                  <strong className="font-semibold text-[#0052A3]">Leitura prática:</strong> Em{' '}
                  {activeCalcSource}, para cada 100.000 habitantes, aproximadamente{' '}
                  <strong className="font-mono font-bold text-[#0052A3]">
                    {metrics.incidencePer100k.toFixed(2)}
                  </strong>{' '}
                  pessoas foram diagnosticadas ({metrics.safeCases.toLocaleString('pt-BR')} casos em{' '}
                  {metrics.safePop.toLocaleString('pt-BR')} habitantes).
                </p>
              </div>
            </div>

            {/* Result Card 2: Case Fatality Rate + Wilson 95% CI */}
            <div className="rounded-xl border border-[#F5C2C7] bg-[#FFF8F8] p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-[#C81E3A]">
                    RESULTADO 2 · TAXA DE LETALIDADE (GRAVIDADE)
                  </span>
                  <h3 className="mt-0.5 text-sm font-bold text-[#0F172A]">
                    Proporção de óbitos apenas entre quem adoeceu
                  </h3>
                </div>
                <div className="text-right">
                  <span className="font-mono text-2xl font-bold tabular-nums text-[#C81E3A]">
                    {metrics.fatalityPct.toFixed(2)}%
                  </span>
                  <div className="font-mono text-[11px] font-medium tabular-nums text-[#475569]">
                    Margem de segurança (IC 95%): [{metrics.ciLow.toFixed(2)}% a{' '}
                    {metrics.ciHigh.toFixed(2)}%]
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-1.5 border-t border-[#F8D7DA] pt-2.5 text-xs leading-relaxed text-[#1E293B]">
                <p>
                  <strong className="font-semibold text-[#0F172A]">O que isso significa?</strong> A
                  letalidade <strong className="font-semibold">não</strong> é o risco da população
                  inteira falecer. Ela olha somente para o grupo de pessoas que já testaram positivo
                  e mostra, de cada <strong className="font-semibold">100 pacientes doentes</strong>,
                  quantos vieram a óbito.
                </p>
                <p className="text-[#334155]">
                  <strong className="font-semibold text-[#C81E3A]">Leitura prática:</strong> Entre os{' '}
                  {metrics.safeCases.toLocaleString('pt-BR')} casos confirmados, houve{' '}
                  {metrics.safeDeaths.toLocaleString('pt-BR')} óbitos — ou seja,{' '}
                  <strong className="font-mono font-bold text-[#C81E3A]">
                    {metrics.fatalityPct.toFixed(2)}%
                  </strong>{' '}
                  dos casos evoluíram para óbito, enquanto cerca de{' '}
                  <strong className="font-mono font-bold text-[#047857]">
                    {metrics.recoveryPct.toFixed(2)}%
                  </strong>{' '}
                  dos pacientes diagnosticados sobreviveram.
                </p>
                <p className="flex items-start gap-1.5 pt-1 text-[11px] text-[#475569]">
                  <HelpCircle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0052A3]"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-semibold text-[#1E293B]">
                      O que é o IC 95% [{metrics.ciLow.toFixed(2)}% – {metrics.ciHigh.toFixed(2)}%]?
                    </strong>{' '}
                    É o <em>Intervalo de Confiança de 95%</em> (fórmula de Wilson): a faixa onde a
                    letalidade real provavelmente está com 95% de certeza estatística, evitando
                    distorções quando o número de casos analisados é pequeno.
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Clado 1 vs Clado 2 Scientific Comparison Matrix */}
      <section className="mt-8 rounded-xl border border-[#CBD5E1] bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">
            Comparativo Virológico e Epidemiológico: Clado 1 vs. Clado 2
          </h2>
          <span className="text-xs text-[#475569]">
            Referências: OMS · Ministério da Saúde · Fiocruz
          </span>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[#CBD5E1] text-xs font-bold text-[#475569]">
                <th className="py-3 pr-4">Critério de vigilância</th>
                <th className="px-4 py-3 text-[#B91C1C]">Clado 1 (Subclados 1a / 1b)</th>
                <th className="py-3 pl-4 text-[#0052A3]">Clado 2 (Subclados 2a / 2b)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {CLADE_COMPARISON.map((row) => (
                <tr key={row.criterion} className="align-top">
                  <td className="py-3.5 pr-4 font-semibold text-[#0F172A]">{row.criterion}</td>
                  <td className="px-4 py-3.5 leading-relaxed text-[#334155]">{row.clade1}</td>
                  <td className="py-3.5 pl-4 leading-relaxed text-[#334155]">{row.clade2}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 5 (Bottom): Custom State (UF) Data Upload & Repository Sync for Users */}
      <section
        className="mt-8 rounded-xl border border-[#CBD5E1] bg-white p-6"
        aria-labelledby="custom-uf-sync-heading"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
              <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Simulação com Dados Próprios · Opcional</span>
            </div>
            <h2
              id="custom-uf-sync-heading"
              className="mt-1.5 font-display text-lg font-bold text-[#0F172A]"
            >
              Quer Visualizar Seus Próprios Dados por UF?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">
              Caso você tenha coletado dados atualizados no boletim da sua Secretaria Estadual de
              Saúde, TabNet/DATASUS ou planilha de pesquisa, você pode importar seu arquivo{' '}
              <strong className="font-semibold text-[#0F172A]">CSV / JSON</strong> ou colar o link
              de uma planilha pública com as colunas{' '}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#0052A3]">
                uf,casos,populacao,obitos
              </code>
              . O gráfico de concentração por UF acima, a calculadora e as colunas 3D do Globo serão
              atualizados automaticamente com os seus números.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#1E293B] transition-colors hover:border-[#0052A3] hover:text-[#0052A3]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Baixar planilha modelo (.CSV)</span>
          </button>
        </div>

        <form onSubmit={handleSyncSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Database
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Cole o link público CSV/JSON (ex.: GitHub Raw ou Google Sheets publicado em CSV)"
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-2.5 pl-9 pr-3 font-mono text-xs text-[#0F172A] placeholder-[#64748B] focus:border-[#0052A3] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={customFeedLoading}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0052A3] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#003E7E] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${customFeedLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{customFeedLoading ? 'Carregando...' : 'Sincronizar Link'}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#0F766E] bg-[#F0FDFA] px-3.5 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-[#0F766E] hover:text-white"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Enviar arquivo do computador (.CSV / .JSON)</span>
            </button>

            {customFeedMeta.kind !== 'reference' && (
              <button
                type="button"
                onClick={() => {
                  resetUfData();
                  setUrlInput('');
                  setSyncNotice('Base de referência oficial do SUS restaurada.');
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-medium text-[#475569] transition-colors hover:border-[#C81E3A] hover:text-[#C81E3A]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restaurar base padrão</span>
              </button>
            )}
          </div>
        </form>

        {customFeedError && (
          <p className="mt-3 text-xs font-medium text-[#C81E3A]">{customFeedError}</p>
        )}
        {syncNotice && !customFeedError && (
          <p className="mt-3 text-xs font-medium text-[#047857]">{syncNotice}</p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 text-xs text-[#475569]">
          <span>
            Base estadual ativa no momento:{' '}
            <strong className="font-semibold text-[#0F172A]">{customFeedMeta.label}</strong> (
            {customFeedMeta.rowCount} UFs listadas)
          </span>
          <span className="font-mono text-[11px] tabular-nums">
            Última leitura às {formatPtTime(customFeedMeta.updatedAt)}
          </span>
        </div>
      </section>

      {/* UF Epidemiological Detail Modal */}
      {modalUfNode && modalMetrics && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="uf-modal-title"
          onClick={() => setModalUfNode(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0052A3]">
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Ficha Epidemiológica Estadual · Vigilância no SUS</span>
                </div>
                <h2
                  id="uf-modal-title"
                  className="mt-1 font-display text-2xl font-bold text-[#0F172A]"
                >
                  {modalUfNode.name} ({modalUfNode.uf})
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setModalUfNode(null)}
                aria-label="Fechar janela da UF"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#475569] transition-colors hover:border-[#0F172A] hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Key Numbers Grid */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <div className="text-[11px] font-medium text-[#475569]">Casos Confirmados</div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0F172A]">
                  {modalUfNode.cases.toLocaleString('pt-BR')}
                </div>
                <div className="mt-0.5 text-[11px] font-semibold text-[#0052A3]">
                  {modalUfNode.sharePercent.toFixed(1)}% da amostra
                </div>
              </div>

              <div className="rounded-xl border border-[#BFD7EE] bg-[#F4F9FE] p-3.5">
                <div className="text-[11px] font-medium text-[#0052A3]">Taxa de Incidência</div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0052A3]">
                  {modalMetrics.incidencePer100k.toFixed(2)}
                </div>
                <div className="mt-0.5 text-[11px] text-[#334155]">por 100 mil hab.</div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <div className="text-[11px] font-medium text-[#475569]">Óbitos Confirmados</div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#C81E3A]">
                  {modalUfNode.deaths.toLocaleString('pt-BR')}
                </div>
                <div className="mt-0.5 text-[11px] text-[#475569]">
                  Letalidade: {modalMetrics.fatalityPct.toFixed(2)}%
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <div className="flex items-center gap-1 text-[11px] font-medium text-[#475569]">
                  <Users className="h-3 w-3" aria-hidden="true" />
                  <span>População (IBGE)</span>
                </div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-[#0F172A]">
                  {modalUfNode.population.toLocaleString('pt-BR')}
                </div>
                <div className="mt-0.5 text-[11px] text-[#64748B]">habitantes</div>
              </div>
            </div>

            {/* Context & Plain-language explanation inside the Modal */}
            <div className="mt-5 space-y-3.5">
              <div className="rounded-xl border border-[#D5E0EA] bg-[#F8FAFC] p-4">
                <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                  <BookOpen className="h-4 w-4 text-[#0052A3]" aria-hidden="true" />
                  <span>Papel Epidemiológico e Rede de Vigilância no SUS</span>
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">
                  {modalUfNode.role}
                </p>
              </div>

              <div className="rounded-xl border border-[#BFD7EE] bg-[#F4F9FE] p-4 text-xs leading-relaxed text-[#1E293B]">
                <p className="font-bold text-[#0052A3]">
                  Como interpretar os números de {modalUfNode.name} ({modalUfNode.uf}):
                </p>
                <ul className="mt-2 space-y-1.5">
                  <li>
                    • <strong className="font-semibold">A cada 100.000 habitantes</strong> de{' '}
                    {modalUfNode.name}, cerca de{' '}
                    <strong className="font-mono font-bold text-[#0052A3]">
                      {modalMetrics.incidencePer100k.toFixed(2)}
                    </strong>{' '}
                    pessoas tiveram diagnóstico confirmado de Mpox.
                  </li>
                  <li>
                    • O estado representa{' '}
                    <strong className="font-mono font-bold">
                      {modalUfNode.sharePercent.toFixed(1)}%
                    </strong>{' '}
                    do total de casos entre as Unidades Federativas monitoradas nesta base.
                  </li>
                  <li>
                    • Entre os pacientes confirmados no estado, a taxa de letalidade observada é de{' '}
                    <strong className="font-mono font-bold text-[#C81E3A]">
                      {modalMetrics.fatalityPct.toFixed(2)}%
                    </strong>{' '}
                    (Intervalo de Confiança de 95%:{' '}
                    <span className="font-mono">
                      {modalMetrics.ciLow.toFixed(2)}% a {modalMetrics.ciHigh.toFixed(2)}%
                    </span>
                    ).
                  </li>
                </ul>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                onClick={() => {
                  setCases(modalUfNode.cases);
                  setPopulation(modalUfNode.population);
                  setDeaths(modalUfNode.deaths);
                  setActiveCalcSource(`${modalUfNode.name} (${modalUfNode.uf})`);
                  setModalUfNode(null);
                  calcRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0052A3] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#003E7E]"
              >
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ver na Calculadora ao Lado</span>
              </button>

              <button
                type="button"
                onClick={() => setModalUfNode(null)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F1F5F9]"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
