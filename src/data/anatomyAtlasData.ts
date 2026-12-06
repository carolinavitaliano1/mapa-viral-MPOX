export type AnatomySystemId =
  | 'todos'
  | 'tegumentar'
  | 'linfatico'
  | 'respiratorio'
  | 'sistemico';

export type AnatomyRegionId =
  | 'snc'
  | 'ocular'
  | 'cervical'
  | 'respiratorio'
  | 'axilar'
  | 'tegumento'
  | 'inguinal'
  | 'anogenital';

export interface RegionPlateSpec {
  id: string;
  label: string;
  src: string;
  caption: string;
  credit: string;
  adminSlot: 'body' | 'skin' | 'lesions' | 'lymphSystem' | 'lymphNode' | 'respiratory';
}

export type AnatomyLayerId = 'pele' | 'esqueleto' | 'orgaos' | 'linfatico';

export type InspectionMode = 'padrao' | 'raiox' | 'isolar';

export type CameraPresetId = 'geral' | 'frente' | 'costas' | 'perfil' | 'cabeca';

export interface AnatomyLayerSpec {
  id: AnatomyLayerId;
  label: string;
  shortLabel: string;
  description: string;
  colorHex: string;
  defaultOpacity: number;
}

export interface CameraPresetSpec {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface AnatomyRegionSpec {
  id: AnatomyRegionId;
  number: number;
  name: string;
  shortLabel: string;
  system: Exclude<AnatomySystemId, 'todos'>;
  systemLabel: string;
  layerId: AnatomyLayerId;
  preferredSide: 'left' | 'right';
  colorHex: string;
  coords: { left: number; top: number };
  focusPoint: [number, number, number];
  cameraOffset: [number, number, number];
  labelAnchor: [number, number, number];
  explodeOffset: [number, number, number];
  clinicalTag: 'Sítio frequente' | 'Marco diferenciador' | 'Sinal de alerta SUS';
  anatomicalStructures: string[];
  plainExplanation: string;
  pathophysiology: string;
  susGuidance: string;
  plates: RegionPlateSpec[];
}

export interface SkinLayerSpec {
  id: 'epiderme' | 'derme' | 'hipoderme';
  name: string;
  subtitle: string;
  thickness: string;
  keyStructures: string[];
  mpoxImpact: string;
  pharmacyCare: string;
}

export interface LesionStageSpec {
  id: number;
  name: string;
  dayRange: string;
  minDay: number;
  maxDay: number;
  depthLabel: string;
  infectiousStatus: 'alta' | 'moderada' | 'encerrada';
  infectiousLabel: string;
  plainSummary: string;
  histologyDetail: string;
  careOrientation: string;
}

export interface LymphChainSpec {
  id: 'cervical' | 'axilar' | 'inguinal';
  name: string;
  coords: { left: number; top: number };
  drainageArea: string;
  palpationClue: string;
  clinicalSignificance: string;
}

export interface DifferentialRow {
  condition: string;
  lesionEvolution: string;
  anatomicalDistribution: string;
  lymphadenopathy: string;
  palmsAndSoles: string;
}

export const ANATOMY_SYSTEM_FILTERS: { id: AnatomySystemId; label: string }[] = [
  { id: 'todos', label: 'Todos os sistemas' },
  { id: 'tegumentar', label: 'Pele e Mucosas' },
  { id: 'linfatico', label: 'Sistema Linfático' },
  { id: 'respiratorio', label: 'Vias Aéreas' },
  { id: 'sistemico', label: 'Sistêmico e Alerta' },
];

export const ANATOMY_LAYERS: AnatomyLayerSpec[] = [
  {
    id: 'pele',
    label: 'Pele e Envoltório',
    shortLabel: 'Pele',
    description: 'Superfície cutânea 3D (MakeHuman CC0) e lesões de Mpox',
    colorHex: '#D97706',
    defaultOpacity: 100,
  },
  {
    id: 'esqueleto',
    label: 'Sistema Esquelético',
    shortLabel: 'Esqueleto',
    description: '242 ossos individuais (BodyParts3D) — crânio, coluna, tórax e membros',
    colorHex: '#94A3B8',
    defaultOpacity: 85,
  },
  {
    id: 'orgaos',
    label: 'Órgãos, Encéfalo e Vasos',
    shortLabel: 'Órgãos',
    description: 'Encéfalo, olhos, traqueia, lobos pulmonares, coração e vasos',
    colorHex: '#C85A6E',
    defaultOpacity: 100,
  },
  {
    id: 'linfatico',
    label: 'Rede Linfática e Sítios',
    shortLabel: 'Linfático',
    description: 'Cadeias cervical, axilar, inguinal, ducto torácico e sítio pélvico',
    colorHex: '#0F766E',
    defaultOpacity: 100,
  },
];

export const CAMERA_PRESETS: CameraPresetSpec[] = [
  {
    id: 'geral',
    label: 'Geral',
    position: [0.42, 0.56, 4.35],
    target: [0, 0.22, 0.04],
  },
  {
    id: 'frente',
    label: 'Frente',
    position: [0, 0.34, 4.25],
    target: [0, 0.22, 0.04],
  },
  {
    id: 'costas',
    label: 'Costas',
    position: [0, 0.34, -4.15],
    target: [0, 0.22, 0.04],
  },
  {
    id: 'perfil',
    label: 'Perfil',
    position: [3.85, 0.34, 0.35],
    target: [0, 0.22, 0.04],
  },
  {
    id: 'cabeca',
    label: 'Cabeça',
    position: [0.38, 1.56, 1.75],
    target: [0, 1.46, 0.08],
  },
];

export const ANATOMY_REGIONS: AnatomyRegionSpec[] = [
  {
    id: 'snc',
    number: 1,
    name: 'Sistema Nervoso Central e Termorregulação',
    shortLabel: 'Encéfalo e Febre',
    system: 'sistemico',
    systemLabel: 'Resposta Sistêmica e Alerta',
    layerId: 'orgaos',
    preferredSide: 'left',
    colorHex: '#C25975',
    coords: { left: 50, top: 8 },
    focusPoint: [0, 1.58, 0.06],
    cameraOffset: [-0.52, 1.72, 1.38],
    labelAnchor: [-0.075, 1.62, 0.09],
    explodeOffset: [0, 0.36, 0],
    clinicalTag: 'Sinal de alerta SUS',
    anatomicalStructures: [
      'Hipotálamo anterior (centro termorregulador)',
      'Hemisférios cerebrais, meninges e tronco encefálico',
      'Fibras musculares esqueléticas (mialgia e lombalgia)',
    ],
    plainExplanation:
      'Antes mesmo de surgirem manchas na pele, o organismo reage à presença do vírus com febre alta, dor de cabeça forte, cansaço intenso e dores no corpo e nas costas. Em situações raras e graves, a inflamação pode atingir o sistema nervoso.',
    pathophysiology:
      'Na fase prodrômica (1 a 5 dias), citocinas pró-inflamatórias (IL-1, IL-6 e TNF-α) atuam sobre o hipotálamo elevando o ponto de ajuste térmico. A viremia primária e secundária dissemina o MPXV pelo organismo. Complicações neurológicas (encefalite) são raras, mas exigem manejo hospitalar imediato.',
    susGuidance:
      'Dor de cabeça intensa com rigidez de nuca, confusão mental, sonolência excessiva ou convulsões são sinais de alerta que exigem encaminhamento imediato à UPA ou pronto-socorro hospitalar.',
    plates: [
      {
        id: 'planes-openstax',
        label: 'Planos Anatômicos (OpenStax)',
        src: '/assets/anatomy/openstax_planes.jpg',
        caption: 'Referência anatômica geral e planos de secção corporal (sagital, frontal e transversal).',
        credit: 'OpenStax College, Anatomy & Physiology (CC BY 3.0)',
        adminSlot: 'body',
      },
    ],
  },
  {
    id: 'ocular',
    number: 2,
    name: 'Sistema Ocular (Conjuntiva e Córnea)',
    shortLabel: 'Olhos e Córnea',
    system: 'sistemico',
    systemLabel: 'Resposta Sistêmica e Alerta',
    layerId: 'orgaos',
    preferredSide: 'right',
    colorHex: '#0284C7',
    coords: { left: 55.5, top: 12.8 },
    focusPoint: [0.06, 1.52, 0.22],
    cameraOffset: [0.44, 1.58, 1.18],
    labelAnchor: [0.065, 1.517, 0.225],
    explodeOffset: [0, 0.2, 0.28],
    clinicalTag: 'Sinal de alerta SUS',
    anatomicalStructures: [
      'Túnica conjuntiva (palpebral e bulbar)',
      'Epitélio corneano (córnea)',
      'Margem palpebral e ducto nasolacrimal',
    ],
    plainExplanation:
      'Os olhos podem ser infectados quando a pessoa toca em uma lesão da pele e depois coça ou esfrega os olhos (autoinoculação). Isso pode causar vermelhidão, dor ocular, sensibilidade à luz e risco à visão se não for tratado rapidamente.',
    pathophysiology:
      'A replicação viral no epitélio conjuntival e corneano pode evoluir de conjuntivite folicular para ceratite ulcerativa e cicatrização estromal da córnea, comprometendo a acuidade visual. Evitar corticoides tópicos sem avaliação oftalmológica é fundamental para não agravar a replicação viral.',
    susGuidance:
      'Qualquer lesão próxima aos olhos, dor ocular ou visão turva é critério prioritário de avaliação médica e oftalmológica no SUS. Não use lentes de contato nem colírios por conta própria.',
    plates: [
      {
        id: 'eye-openstax',
        label: 'Estrutura do Olho (OpenStax Fig. 1413)',
        src: '/assets/anatomy/openstax_eye.jpg',
        caption: 'Anatomia detalhada do globo ocular evidenciando córnea, conjuntiva, câmara anterior e nervo óptico.',
        credit: 'OpenStax College, Anatomy & Physiology (CC BY 3.0)',
        adminSlot: 'body',
      },
    ],
  },
  {
    id: 'cervical',
    number: 3,
    name: 'Linfonodos Cervicais e Submandibulares',
    shortLabel: 'Linfonodos Cervicais',
    system: 'linfatico',
    systemLabel: 'Sistema Linfático',
    layerId: 'linfatico',
    preferredSide: 'left',
    colorHex: '#0F766E',
    coords: { left: 43.5, top: 21.5 },
    focusPoint: [-0.08, 1.24, 0.05],
    cameraOffset: [-0.78, 1.34, 1.38],
    labelAnchor: [-0.092, 1.24, 0.065],
    explodeOffset: [-0.26, 0.12, 0.12],
    clinicalTag: 'Marco diferenciador',
    anatomicalStructures: [
      'Cadeia linfonodal submandibular e submentoniana',
      'Linfonodos cervicais anteriores e posteriores',
      'Vasos linfáticos aferentes da cabeça e orofaringe',
    ],
    plainExplanation:
      'São as famosas "ínguas" — pequenos caroços sensíveis ou doloridos que incham no pescoço ou abaixo do queixo. Esse inchaço é uma pista importante porque costuma aparecer na Mpox, mas raramente ocorre na catapora (varicela).',
    pathophysiology:
      'Após a entrada do MPXV pelas mucosas oral ou cutânea, células apresentadoras de antígenos migram até os linfonodos regionais, desencadeando hiperplasia folicular linfoide e ativação de linfócitos T e B. A linfadenopatia firme (1 a 4 cm) costuma preceder ou acompanhar o início do exantema.',
    susGuidance:
      'A presença de linfadenopatia associada a lesões vesiculopustulares ajuda a equipe da UBS a suspeitar precocemente de Mpox e solicitar coleta de swab para diagnóstico por qPCR no LACEN.',
    plates: [
      {
        id: 'lymph-node-openstax',
        label: 'Histologia do Linfonodo (OpenStax Fig. 2207)',
        src: '/assets/anatomy/openstax_lymph_node.jpg',
        caption: 'Corte anatômico do linfonodo: cápsula, vasos aferentes, centros germinativos no córtex e hilo.',
        credit: 'OpenStax College, Anatomy & Physiology (CC BY 3.0)',
        adminSlot: 'lymphNode',
      },
      {
        id: 'lymph-sys-openstax',
        label: 'Sistema Linfático Completo (OpenStax Fig. 2201)',
        src: '/assets/anatomy/openstax_2201_lymphatic.jpg',
        caption: 'Mapeamento corporal das cadeias linfonodais cervical, axilar e inguinal.',
        credit: 'OpenStax College, Anatomy & Physiology (CC BY 3.0)',
        adminSlot: 'lymphSystem',
      },
    ],
  },
  {
    id: 'respiratorio',
    number: 4,
    name: 'Orofaringe, Traqueia, Brônquios e Pulmões',
    shortLabel: 'Vias Aéreas e Pulmões',
    system: 'respiratorio',
    systemLabel: 'Trato Respiratório',
    layerId: 'orgaos',
    preferredSide: 'right',
    colorHex: '#C85A6E',
    coords: { left: 54.5, top: 31.5 },
    focusPoint: [0, 0.82, 0.07],
    cameraOffset: [0.85, 0.96, 1.85],
    labelAnchor: [0.12, 0.78, 0.085],
    explodeOffset: [0, 0.08, 0.38],
    clinicalTag: 'Sítio frequente',
    anatomicalStructures: [
      'Orofaringe, mucosa oral e laringe (porção condutora superior)',
      'Traqueia cartilaginosa e árvore brônquica',
      'Pulmões (lobos) e alvéolos pulmonares (porção respiratória / hematose)',
    ],
    plainExplanation:
      'O vírus pode causar feridinhas dolorosas dentro da boca e na garganta (dificultando engolir líquidos ou alimentos) e pode ser transmitido por gotículas respiratórias em contato próximo e prolongado face a face. Em casos graves, pode evoluir para pneumonia e comprometer os alvéolos.',
    pathophysiology:
      'As primeiras lesões frequentemente surgem como enantema na mucosa oral e faríngea, onde o epitélio escamoso não queratinizado ulcera rapidamente e libera alta carga viral na saliva. O comprometimento da membrana alveolocapilar (pneumonia) ocorre principalmente em imunossuprimidos.',
    susGuidance:
      'O uso de máscara cirúrgica pelo paciente com lesões orais ou sintomas respiratórios reduz a dispersão de gotículas. Dificuldade para engolir ou falta de ar exige avaliação de urgência.',
    plates: [
      {
        id: 'resp-openstax',
        label: 'Órgãos Respiratórios (OpenStax Fig. 2301)',
        src: '/assets/anatomy/openstax_2301_respiratory.jpg',
        caption: 'Porção condutora (cavidade nasal, faringe, laringe, traqueia, brônquios) e pulmões.',
        credit: 'OpenStax College, Anatomy & Physiology (CC BY 3.0)',
        adminSlot: 'respiratory',
      },
      {
        id: 'alveolus-openstax',
        label: 'Alvéolo e Hematose (OpenStax Fig. 2310)',
        src: '/assets/anatomy/openstax_alveolus.jpg',
        caption: 'Porção respiratória: bronquíolos respiratórios, sacos alveolares e rede capilar da hematose.',
        credit: 'OpenStax College, Anatomy & Physiology (CC BY 3.0)',
        adminSlot: 'respiratory',
      },
    ],
  },
  {
    id: 'axilar',
    number: 5,
    name: 'Cadeia Linfonodal Axilar',
    shortLabel: 'Linfonodos Axilares',
    system: 'linfatico',
    systemLabel: 'Sistema Linfático',
    layerId: 'linfatico',
    preferredSide: 'right',
    colorHex: '#0D9488',
    coords: { left: 63.8, top: 28 },
    focusPoint: [0.31, 0.97, 0.04],
    cameraOffset: [1.15, 1.08, 1.48],
    labelAnchor: [0.305, 0.965, 0.052],
    explodeOffset: [0.34, 0.08, 0.1],
    clinicalTag: 'Marco diferenciador',
    anatomicalStructures: [
      'Linfonodos axilares peitorais (anteriores) e laterais',
      'Linfonodos axilares centrais e apicais',
      'Drenagem linfática dos membros superiores e parede torácica',
    ],
    plainExplanation:
      'Os linfonodos das axilas filtram a linfa que vem dos braços, mãos e parte superior do tronco. Quando há infecção ou lesões nessas áreas, eles aumentam de tamanho como parte da defesa natural do sistema imunológico.',
    pathophysiology:
      'A linfadenopatia axilar pode ser unilateral ou bilateral, refletindo a drenagem linfática direta de lesões cutâneas nos membros superiores ou tronco. A resposta inflamatória nodal integra a vigilância imunológica para contenção da disseminação viral.',
    susGuidance:
      'Não esprema nem aplique compressas muito quentes sobre linfonodos inchados. Caso haja dor intensa, vermelhidão local progressiva ou calor excessivo, informe a equipe de saúde para descartar infecção bacteriana secundária.',
    plates: [
      {
        id: 'lymph-sys-ax',
        label: 'Sistema Linfático (OpenStax Fig. 2201)',
        src: '/assets/anatomy/openstax_2201_lymphatic.jpg',
        caption: 'Cadeia linfonodal axilar e vasos linfáticos drenando os membros superiores e tórax.',
        credit: 'OpenStax College, Anatomy & Physiology (CC BY 3.0)',
        adminSlot: 'lymphSystem',
      },
      {
        id: 'lymph-node-ax',
        label: 'Corte do Linfonodo (OpenStax Fig. 2207)',
        src: '/assets/anatomy/openstax_lymph_node.jpg',
        caption: 'Organização interna de um linfonodo reativo na defesa contra o MPXV.',
        credit: 'OpenStax College, Anatomy & Physiology (CC BY 3.0)',
        adminSlot: 'lymphNode',
      },
    ],
  },
  {
    id: 'tegumento',
    number: 6,
    name: 'Sistema Tegumentar (Pele e Lesões Cutâneas)',
    shortLabel: 'Pele e Lesões',
    system: 'tegumentar',
    systemLabel: 'Sistema Tegumentar',
    layerId: 'pele',
    preferredSide: 'left',
    colorHex: '#D97706',
    coords: { left: 26, top: 53 },
    focusPoint: [-0.74, 0.64, 0.22],
    cameraOffset: [-1.45, 0.78, 1.45],
    labelAnchor: [-0.75, 0.66, 0.23],
    explodeOffset: [-0.34, 0, 0.16],
    clinicalTag: 'Sítio frequente',
    anatomicalStructures: [
      'Epiderme (estrato córneo, granuloso, espinhoso e basal)',
      'Derme papilar e reticular (capilares e terminações nervosas)',
      'Hipoderme e pele glabra de palmas das mãos e plantas dos pés',
    ],
    plainExplanation:
      'A pele é o local mais visível da doença. As lesões passam por 5 fases — de uma manchinha plana até bolhas firmes com um pequeno afundamento no centro (umbilicação), formando depois casquinhas. Um detalhe típico da Mpox é poder atingir as palmas das mãos e plantas dos pés.',
    pathophysiology:
      'O MPXV infecta queratinócitos da epiderme, causando degeneração balonizante, acantólise e formação de vesículas intraepidérmicas profundas e bem delimitadas que evoluem para pústulas umbilicadas. Em geral, as lesões de uma mesma área anatômica evoluem de forma sincronizada.',
    susGuidance:
      'Mantenha a pele limpa e seca, não estoure as bolhas e cubra lesões abertas com roupas ou curativos leves. O isolamento só termina quando todas as crostas caem e uma nova camada de pele íntegra se forma.',
    plates: [
      {
        id: 'skin-openstax',
        label: 'Estrutura da Pele (OpenStax Fig. 501)',
        src: '/assets/anatomy/openstax_501_skin.jpg',
        caption: 'Corte histológico completo diferenciando epiderme, derme (vasos, nervos e folículos) e hipoderme.',
        credit: 'OpenStax College, Anatomy & Physiology (CC BY 3.0)',
        adminSlot: 'skin',
      },
    ],
  },
  {
    id: 'inguinal',
    number: 7,
    name: 'Linfonodos Inguinais (Região da Virilha)',
    shortLabel: 'Linfonodos Inguinais',
    system: 'linfatico',
    systemLabel: 'Sistema Linfático',
    layerId: 'linfatico',
    preferredSide: 'right',
    colorHex: '#047857',
    coords: { left: 56.2, top: 58.8 },
    focusPoint: [0.17, 0.15, 0.14],
    cameraOffset: [0.88, 0.24, 1.52],
    labelAnchor: [0.175, 0.14, 0.15],
    explodeOffset: [0.26, -0.1, 0.18],
    clinicalTag: 'Marco diferenciador',
    anatomicalStructures: [
      'Linfonodos inguinais superficiais (grupos horizontal e vertical)',
      'Linfonodos inguinais profundos (canal femoral)',
      'Rede linfática da pelve superficial, períneo e membros inferiores',
    ],
    plainExplanation:
      'Quando a infecção ocorre por contato íntimo ou próximo na região inferior do corpo, os linfonodos da virilha costumam inchar primeiro e ficar doloridos ao toque.',
    pathophysiology:
      'Os linfonodos inguinais superficiais recebem drenagem direta da genitália externa, região perianal e membros inferiores. Nos surtos do Clado IIb (2022–2025), a linfadenopatia inguinal localizada tornou-se uma das apresentações mais frequentes no exame físico inicial.',
    susGuidance:
      'A avaliação clínica na UBS inclui diferenciar linfadenopatia inguinal por Mpox de outras infecções sexualmente transmissíveis (como sífilis, cancro mole ou linfogranuloma venéreo), com oferta de testes rápidos gratuitos.',
    plates: [
      {
        id: 'lymph-sys-ing',
        label: 'Sistema Linfático (OpenStax Fig. 2201)',
        src: '/assets/anatomy/openstax_2201_lymphatic.jpg',
        caption: 'Localização dos linfonodos inguinais e drenagem linfática pélvica e dos membros inferiores.',
        credit: 'OpenStax College, Anatomy & Physiology (CC BY 3.0)',
        adminSlot: 'lymphSystem',
      },
      {
        id: 'lymph-node-ing',
        label: 'Corte do Linfonodo (OpenStax Fig. 2207)',
        src: '/assets/anatomy/openstax_lymph_node.jpg',
        caption: 'Anatomia microscópica do linfonodo durante resposta inflamatória ativa.',
        credit: 'OpenStax College, Anatomy & Physiology (CC BY 3.0)',
        adminSlot: 'lymphNode',
      },
    ],
  },
  {
    id: 'anogenital',
    number: 8,
    name: 'Região Anogenital e Mucosa Retal',
    shortLabel: 'Região Anogenital',
    system: 'tegumentar',
    systemLabel: 'Pele e Mucosas',
    layerId: 'linfatico',
    preferredSide: 'left',
    colorHex: '#9F1239',
    coords: { left: 49.8, top: 65.5 },
    focusPoint: [0, 0.06, 0.08],
    cameraOffset: [-0.62, 0.18, 1.52],
    labelAnchor: [-0.045, 0.06, 0.095],
    explodeOffset: [0, -0.22, 0.24],
    clinicalTag: 'Sítio frequente',
    anatomicalStructures: [
      'Pele e semimucosa da genitália externa',
      'Canal anal e mucosa retal distal',
      'Região perianal e perineal',
    ],
    plainExplanation:
      'A região íntima e perianal pode apresentar lesões localizadas (às vezes únicas ou em pequeno número) quando o contágio acontece por contato direto pele a pele ou mucosa a mucosa. Pode causar dor local ou inflamação no reto (proctite).',
    pathophysiology:
      'A inoculação direta no epitélio mucoso genital ou anorretal provoca inflamação localizada intensa, edema e ulcerações dolorosas. A proctite viral manifesta-se com tenesmo, dor anorretal e secreção mucopurulenta, exigindo controle adequado de dor e investigação de coinfecções.',
    susGuidance:
      'O atendimento no SUS é acolhedor, sigiloso e livre de estigma. Dor anorretal intensa, dificuldade para urinar ou sangramento são critérios para avaliação médica prioritária e manejo analgésico adequado.',
    plates: [
      {
        id: 'skin-anogenital',
        label: 'Estrutura Cutâneo-Mucosa (OpenStax Fig. 501)',
        src: '/assets/anatomy/openstax_501_skin.jpg',
        caption: 'Camadas epiteliais e vascularização dérmica envolvidas nas lesões vesiculopustulares e ulcerações.',
        credit: 'OpenStax College, Anatomy & Physiology (CC BY 3.0)',
        adminSlot: 'skin',
      },
    ],
  },
];

export const SKIN_LAYERS: SkinLayerSpec[] = [
  {
    id: 'epiderme',
    name: 'Epiderme',
    subtitle: 'Camada superficial · Principal sítio de replicação do MPXV',
    thickness: '0,05 a 1,5 mm (mais espessa em palmas e plantas)',
    keyStructures: [
      'Estrato córneo (barreira queratinizada externa)',
      'Camada espinhosa (onde ocorre a degeneração balonizante)',
      'Camada basal (células-tronco responsáveis pela reepitelização)',
      'Células de Langerhans (vigilância imune cutânea)',
    ],
    mpoxImpact:
      'É na epiderme que o vírus Mpox se multiplica intensamente dentro dos queratinócitos. O acúmulo de fluido e células inflamatórias dentro desta camada forma as bolhas firmes (vesículas) e pústulas umbilicadas com alta concentração de partículas virais.',
    pharmacyCare:
      'Higienização suave com água e sabonete neutro; não romper o teto da vesícula para preservar a barreira biológica e evitar infecção bacteriana secundária.',
  },
  {
    id: 'derme',
    name: 'Derme',
    subtitle: 'Camada intermediária · Vasos sanguíneos, nervos e resposta inflamatória',
    thickness: '1 a 4 mm de tecido conjuntivo denso',
    keyStructures: [
      'Plexos capilares sanguíneos (eritema e chegada de leucócitos)',
      'Terminações nervosas livres (dor e prurido nas lesões)',
      'Folículos pilosos e glândulas sudoríparas',
      'Vasos linfáticos iniciais (drenagem para os linfonodos)',
    ],
    mpoxImpact:
      'A dilatação dos capilares dérmicos origina a mancha avermelhada inicial (mácula) e o edema local. Pelos vasos linfáticos da derme, antígenos virais chegam aos linfonodos regionais, provocando a linfadenopatia.',
    pharmacyCare:
      'O envolvimento inflamatório próximo às terminações nervosas explica a dor e coceira; analgésicos comuns (ex.: paracetamol ou dipirona) e anti-histamínicos podem ser orientados pelo profissional de saúde.',
  },
  {
    id: 'hipoderme',
    name: 'Hipoderme (Tecido Subcutâneo)',
    subtitle: 'Camada profunda · Reserva adiposa e proteção mecânica',
    thickness: 'Variável conforme a região anatômica',
    keyStructures: [
      'Lóbulos de adipócitos (isolamento térmico e suporte)',
      'Vasos sanguíneos calibrosos e septos fibrosos',
      'Ligação com a fáscia muscular subjacente',
    ],
    mpoxImpact:
      'Na Mpox não complicada, o vírus permanece restrito à epiderme e derme superficial. O comprometimento profundo da hipoderme (celulite infecciosa ou abscesso) geralmente indica infecção bacteriana secundária por coçadura ou contaminação da ferida.',
    pharmacyCare:
      'Sinais de calor local intenso, inchaço expansivo, vermelhidão crescente ao redor da crosta ou pus espesso exigem avaliação médica para eventual antibioticoterapia — nunca use antibióticos por conta própria.',
  },
];

export const LESION_STAGES: LesionStageSpec[] = [
  {
    id: 1,
    name: '1. Mácula',
    dayRange: 'Dias 1 a 2 do exantema',
    minDay: 1,
    maxDay: 2,
    depthLabel: 'Derme papilar (vasodilatação inicial)',
    infectiousStatus: 'alta',
    infectiousLabel: 'Período transmissível ativo',
    plainSummary:
      'Mancha plana, pequena e avermelhada ou levemente escurecida na pele, sem relevo ao passar o dedo.',
    histologyDetail:
      'Vasodilatação dos capilares da derme superficial e início da replicação viral nos queratinócitos da epiderme, ainda sem elevação perceptível da superfície.',
    careOrientation:
      'Iniciar isolamento domiciliar e procurar a UBS/UPA para avaliação clínica, registro de notificação e monitoramento.',
  },
  {
    id: 2,
    name: '2. Pápula',
    dayRange: 'Dias 2 a 4 do exantema',
    minDay: 2,
    maxDay: 4,
    depthLabel: 'Epiderme + infiltrado na derme superficial',
    infectiousStatus: 'alta',
    infectiousLabel: 'Período transmissível ativo',
    plainSummary:
      'A mancha fica elevada, firme e endurecida ao toque (como uma pequena bolinha sólida de 2 a 5 mm).',
    histologyDetail:
      'Hiperplasia epidérmica acompanhada de infiltrado inflamatório mononuclear perivascular na derme papilar, tornando a lesão palpável e bem delimitada.',
    careOrientation:
      'Evitar atrito com roupas apertadas e não manipular a lesão. Manter hidratação oral e controle sintomático da febre/dor.',
  },
  {
    id: 3,
    name: '3. Vesícula',
    dayRange: 'Dias 4 a 6 do exantema',
    minDay: 4,
    maxDay: 6,
    depthLabel: 'Cavidade intraepidérmica profunda',
    infectiousStatus: 'alta',
    infectiousLabel: 'Alta carga viral no fluido da bolha',
    plainSummary:
      'Surge uma bolha firme preenchida por líquido claro/transparente. Diferente da catapora, a parede da bolha é mais espessa e resistente.',
    histologyDetail:
      'Degeneração balonizante dos queratinócitos e separação celular (acantólise) criam cavidades preenchidas por exsudato seroso rico em vírions MPXV.',
    careOrientation:
      'Fase ideal para coleta de swab (cotonete estéril) para exame qPCR gratuito no SUS. Nunca furar ou espremer a bolha.',
  },
  {
    id: 4,
    name: '4. Pústula Umbilicada',
    dayRange: 'Dias 6 a 13 do exantema',
    minDay: 6,
    maxDay: 13,
    depthLabel: 'Epiderme plena com depressão central típica',
    infectiousStatus: 'alta',
    infectiousLabel: 'Alta carga viral · Máximo cuidado de contato',
    plainSummary:
      'O líquido fica esbranquiçado ou amarelado e surge uma pequena "covinha" no centro da bolha (umbilicação), muito característica dos poxvírus.',
    histologyDetail:
      'Migração intensa de neutrófilos polimorfonucleares para a cavidade epidérmica com necrose central que produz a depressão (umbilicação) clássica.',
    careOrientation:
      'Manter a região limpa, cobrir se houver contato próximo inevitável e não compartilhar toalhas, lençóis ou talheres.',
  },
  {
    id: 5,
    name: '5. Crosta e Reepitelização',
    dayRange: 'Dias 14 a 28 do exantema',
    minDay: 14,
    maxDay: 28,
    depthLabel: 'Regeneração da camada basal da epiderme',
    infectiousStatus: 'moderada',
    infectiousLabel: 'Ainda transmissível até TODAS as crostas caírem',
    plainSummary:
      'A pústula seca e forma uma casquinha escura (crosta). O isolamento só acaba quando todas as casquinhas se soltam naturalmente e uma pele nova surge por baixo.',
    histologyDetail:
      'Ressecamento do exsudato forma a crosta aderida enquanto queratinócitos da camada basal proliferam e migram para restaurar integralmente o epitélio.',
    careOrientation:
      'Não arrancar as casquinhas (as crostas ainda contêm vírus viável e arrancá-las favorece cicatrizes). Após queda total e pele nova formada, o risco de transmissão encerra.',
  },
];

export const LYMPH_CHAINS: LymphChainSpec[] = [
  {
    id: 'cervical',
    name: 'Cadeia Submandibular e Cervical',
    coords: { left: 46.5, top: 19.5 },
    drainageArea: 'Face, couro cabeludo, mucosa oral, língua e orofaringe',
    palpationClue:
      'Nódulos firmes, arredondados e sensíveis na lateral do pescoço ou sob a mandíbula (1 a 4 cm).',
    clinicalSignificance:
      'Frequentíssima quando há enantema oral ou lesões na face; é um dos sinais mais confiáveis na triagem inicial para diferenciar Mpox da varicela.',
  },
  {
    id: 'axilar',
    name: 'Cadeia Axilar',
    coords: { left: 60, top: 30.5 },
    drainageArea: 'Membros superiores, mãos, antebraços e parede torácica anterior',
    palpationClue:
      'Aumento palpável no cavo axilar, podendo ser unilateral ou bilateral conforme a distribuição das lesões.',
    clinicalSignificance:
      'Sinaliza resposta imune regional ativa diante de inoculação ou disseminação cutânea em braços, mãos e tronco.',
  },
  {
    id: 'inguinal',
    name: 'Cadeia Inguinal',
    coords: { left: 54.2, top: 56 },
    drainageArea: 'Região anogenital, períneo, abdome inferior e membros inferiores',
    palpationClue:
      'Linfonodos sensíveis e aumentados na região da virilha, frequentemente acompanhando lesões anogenitais.',
    clinicalSignificance:
      'Muito prevalente nos casos associados ao contato íntimo; orienta a equipe de saúde a investigar também coinfecções por ISTs no SUS.',
  },
];

export const DIFFERENTIAL_DIAGNOSIS: DifferentialRow[] = [
  {
    condition: 'Mpox (MPXV)',
    lesionEvolution: 'Lesões profundas, firmes e sincronizadas na mesma região (frequentemente umbilicadas)',
    anatomicalDistribution: 'Face, tronco, extremidades e região anogenital; distribuição centrífuga clássica',
    lymphadenopathy: 'Frequente e marcante (cervical, axilar ou inguinal)',
    palmsAndSoles: 'Frequentemente acometidas',
  },
  {
    condition: 'Varicela (Catapora)',
    lesionEvolution: 'Superficiais e pleomórficas (máculas, vesículas e crostas juntas ao mesmo tempo)',
    anatomicalDistribution: 'Predomínio centrípeto (tronco e couro cabeludo), poupando extremidades',
    lymphadenopathy: 'Rara ou discreta',
    palmsAndSoles: 'Geralmente poupadas',
  },
  {
    condition: 'Herpes Simples (HSV-1 / HSV-2)',
    lesionEvolution: 'Microvesículas agrupadas em "cacho" sobre base avermelhada que rompem rápido em úlceras rasas',
    anatomicalDistribution: 'Localizadas em lábios (perioral) ou região genital/perianal; episódios recorrentes',
    lymphadenopathy: 'Discreta na primoinfecção',
    palmsAndSoles: 'Raramente acometidas',
  },
  {
    condition: 'Sífilis Secundária',
    lesionEvolution: 'Máculas ou pápulas acobreadas/descamativas (roséola), geralmente sem bolhas com líquido',
    anatomicalDistribution: 'Difusa no tronco, mucosas e extremidades; costuma ser indolor',
    lymphadenopathy: 'Generalizada e indolor (micropoliadenopatia)',
    palmsAndSoles: 'Frequentemente acometidas (lesões secas/descamativas)',
  },
];

export interface LymphNodeZoneSpec {
  id: 'capsula' | 'cortex' | 'paracortex' | 'medula';
  label: string;
  coords: { left: number; top: number };
  plainSummary: string;
  histologyRole: string;
}

export const LYMPH_NODE_ZONES: LymphNodeZoneSpec[] = [
  {
    id: 'capsula',
    label: 'Cápsula e Vasos Aferentes',
    coords: { left: 32, top: 18 },
    plainSummary:
      'Portas de entrada por onde a linfa drenada da pele e mucosas chega ao linfonodo trazendo sinais do vírus.',
    histologyRole:
      'Os vasos linfáticos aferentes perfuram a face convexa da cápsula fibrosa e despejam a linfa no seio subcapsular, onde macrófagos realizam a primeira filtração antigênica.',
  },
  {
    id: 'cortex',
    label: 'Córtex e Folículos Linfoides',
    coords: { left: 49, top: 27 },
    plainSummary:
      'Fábrica de anticorpos: quando o vírus é detectado, esses folículos crescem rapidamente — causando o inchaço palpável da "íngua".',
    histologyRole:
      'Região rica em linfócitos B organizados em folículos primários e secundários (com centros germinativos ativos), que sofrem hiperplasia folicular durante a resposta imune contra o MPXV.',
  },
  {
    id: 'paracortex',
    label: 'Paracórtex (Zona de Linfócitos T)',
    coords: { left: 38, top: 48 },
    plainSummary:
      'Área de comunicação imunológica onde as células de defesa aprendem a reconhecer e eliminar células infectadas pelo vírus.',
    histologyRole:
      'Células dendríticas vindas da epiderme (células de Langerhans) apresentam antígenos do Orthopoxvirus aos linfócitos T CD4+ e CD8+, coordenando a imunidade celular.',
  },
  {
    id: 'medula',
    label: 'Medula e Hilo (Vaso Eferente)',
    coords: { left: 58, top: 72 },
    plainSummary:
      'Saída do linfonodo: libera a linfa filtrada, anticorpos e células de defesa de volta para a circulação.',
    histologyRole:
      'Os cordões medulares concentram plasmócitos secretores de imunoglobulinas; pelo hilo saem o vaso linfático eferente e entram a artéria e a veia linfonodais.',
  },
];

export interface RespiratoryZoneSpec {
  id: 'condutora_sup' | 'traqueia_bronquios' | 'pulmoes' | 'alveolo';
  portion: 'Porção Condutora' | 'Porção Respiratória';
  title: string;
  coords: { left: number; top: number };
  structures: string[];
  plainSummary: string;
  mpoxRelevance: string;
}

export const RESPIRATORY_ZONES: RespiratoryZoneSpec[] = [
  {
    id: 'condutora_sup',
    portion: 'Porção Condutora',
    title: 'Laringe, Orofaringe e Vias Aéreas Superiores',
    coords: { left: 26, top: 15 },
    structures: ['Cavidade nasal e faringe', 'Orofaringe e tonsilas', 'Laringe e epiglote'],
    plainSummary:
      'Caminho de entrada do ar que filtra, aquece e umidifica o ar inspirado. Na Mpox, lesões na boca e garganta podem causar dor ao engolir e liberar gotículas com o vírus.',
    mpoxRelevance:
      'O enantema oral/orofaríngeo frequentemente antecede as manchas na pele; o contato face a face prolongado pode transmitir o vírus por gotículas respiratórias maiores.',
  },
  {
    id: 'traqueia_bronquios',
    portion: 'Porção Condutora',
    title: 'Traqueia e Árvore Brônquica',
    coords: { left: 26, top: 36 },
    structures: ['Anéis cartilaginosos da traqueia', 'Carina e brônquios principais', 'Brônquios lobares e segmentares'],
    plainSummary:
      'Tubos revestidos por epitélio ciliado e muco que conduzem o ar até os pulmões e retêm partículas estranhas.',
    mpoxRelevance:
      'Integra a barreira mucociliar de defesa; em casos sistêmicos com comprometimento respiratório, pode haver traqueobronquite inflamatória.',
  },
  {
    id: 'pulmoes',
    portion: 'Porção Condutora',
    title: 'Pulmões e Lobos Pulmonares',
    coords: { left: 37, top: 58 },
    structures: ['Pulmão direito (3 lobos) e esquerdo (2 lobos)', 'Pleura visceral e parietal', 'Bronquíolos terminais'],
    plainSummary:
      'Órgãos esponjosos protegidos pela caixa torácica. Na imensa maioria dos casos leves de Mpox eles não são afetados, mas podem sofrer inflamação em quadros graves.',
    mpoxRelevance:
      'Pneumonia viral ou infecção bacteriana secundária pulmonar é uma complicação de alerta em pacientes imunossuprimidos, exigindo acompanhamento hospitalar no SUS.',
  },
  {
    id: 'alveolo',
    portion: 'Porção Respiratória',
    title: 'Alvéolo Pulmonar e Hematose',
    coords: { left: 74, top: 50 },
    structures: ['Sacos alveolares e pneumócitos tipo I e II', 'Surfactante pulmonar', 'Rede capilar alveolocapilar (hematose)'],
    plainSummary:
      'Pequenas bolsas microscópicas envoltas por vasos sanguíneos muito finos onde o oxigênio (O₂) passa para o sangue e o gás carbônico (CO₂) é eliminado na expiração.',
    mpoxRelevance:
      'Unidade funcional da troca gasosa (hematose). Inflamação alveolar grave reduz a oxigenação sanguínea — por isso falta de ar ou queda de saturação é sinal de urgência imediata.',
  },
];

export interface AnatomicalPlaneSpec {
  id: 'sagital' | 'frontal' | 'transversal';
  name: string;
  synonym: string;
  dividesInto: string;
  clinicalExample: string;
  accentColor: string;
}

export const ANATOMICAL_PLANES: AnatomicalPlaneSpec[] = [
  {
    id: 'sagital',
    name: 'Plano Sagital',
    synonym: 'Mediano / Paramediano',
    dividesInto: 'Metades direita e esquerda do corpo',
    clinicalExample:
      'Permite descrever na ficha clínica se a linfadenopatia cervical ou axilar é unilateral (apenas de um lado) ou bilateral (dos dois lados).',
    accentColor: '#0052A3',
  },
  {
    id: 'frontal',
    name: 'Plano Frontal',
    synonym: 'Plano Coronal',
    dividesInto: 'Porção anterior (ventral / frente) e posterior (dorsal / costas)',
    clinicalExample:
      'Usado na visualização coronal dos pulmões e brônquios e na inspeção dermatológica comparando tronco anterior e dorso.',
    accentColor: '#0F766E',
  },
  {
    id: 'transversal',
    name: 'Plano Transversal',
    synonym: 'Plano Axial / Horizontal',
    dividesInto: 'Porção superior (cranial) e inferior (caudal)',
    clinicalExample:
      'Fundamenta cortes transversais anatômicos (como o da pele e de exames de imagem) e distingue cadeias linfonodais superiores (cervicais) das inferiores (inguinais).',
    accentColor: '#B45309',
  },
];

export interface DirectionalTermSpec {
  pair: string;
  meaning: string;
  mpoxApplication: string;
}

export const DIRECTIONAL_TERMS: DirectionalTermSpec[] = [
  {
    pair: 'Superficial × Profundo',
    meaning: 'Mais próximo da superfície externa da pele versus mais interno nos tecidos.',
    mpoxApplication:
      'Lesões da Mpox são mais profundas na epiderme/derme papilar que as bolhas superficiais da catapora; infecções bacterianas podem atingir a hipoderme profunda.',
  },
  {
    pair: 'Proximal × Distal',
    meaning: 'Mais próximo da raiz do membro/tronco versus mais distante (extremidades).',
    mpoxApplication:
      'O exantema clássico da Mpox tem padrão centrífugo — acomete com frequência regiões distais como antebraços, mãos (palmas) e pés (plantas).',
  },
  {
    pair: 'Anterior (Ventral) × Posterior (Dorsal)',
    meaning: 'Voltado para a frente do corpo versus voltado para as costas.',
    mpoxApplication:
      'No exame do pescoço, o profissional palpa linfonodos cervicais anteriores e posteriores para mapear a cadeia acometida.',
  },
  {
    pair: 'Cranial (Superior) × Caudal (Inferior)',
    meaning: 'Em direção à cabeça versus em direção aos pés.',
    mpoxApplication:
      'Ajuda a registrar a progressão das lesões da cabeça/face (cranial) para tronco e região anogenital/membros inferiores (caudal).',
  },
  {
    pair: 'Medial × Lateral',
    meaning: 'Mais próximo da linha mediana do corpo versus mais afastado para os lados.',
    mpoxApplication:
      'Diferencia estruturas da linha média (traqueia, orofaringe) de cadeias laterais (linfonodos axilares e cervicais laterais).',
  },
];

export interface OpenAccessPlateRef {
  repository:
    | 'NIH BioArt Source'
    | 'OpenStax · Wikimedia Commons'
    | 'BodyParts3D · DBCLS'
    | 'TotalSegmentator · CT Atlas'
    | 'MakeHuman Community';
  code: string;
  title: string;
  description: string;
  url: string;
  credit: string;
}

export const OPEN_ACCESS_PLATES: OpenAccessPlateRef[] = [
  {
    repository: 'BodyParts3D · DBCLS',
    code: '242 Ossos 3D',
    title: 'Esqueleto Humano Completo em Alta Fidelidade',
    description:
      'Malha anatômica médica completa com crânio, coluna vertebral, costelas, clavículas, pelve e membros articulados.',
    url: 'https://lifesciencedb.jp/bp3d/',
    credit: 'BodyParts3D, © The Database Center for Life Science (CC BY-SA 2.1 JP)',
  },
  {
    repository: 'TotalSegmentator · CT Atlas',
    code: 'Tomografia 3D',
    title: 'Encéfalo, Lobos Pulmonares, Traqueia, Coração e Vasos',
    description:
      'Órgãos internos reais segmentados a partir de tomografia computadorizada clínica de alta resolução.',
    url: 'https://github.com/wasserth/TotalSegmentator',
    credit: 'TotalSegmentator · University Hospital Basel (CC BY 4.0)',
  },
  {
    repository: 'MakeHuman Community',
    code: 'Malha CC0',
    title: 'Envoltório Cutâneo Humano de Alta Resolução',
    description:
      'Superfície externa anatômica para estudo das camadas dermatológicas e progressão 3D das lesões de Mpox.',
    url: 'http://www.makehumancommunity.org/',
    credit: 'MakeHuman Community (CC0 Public Domain)',
  },
  {
    repository: 'NIH BioArt Source',
    code: 'BioArt #519',
    title: 'Human Anatomy (Sistemas Integrados)',
    description: 'Corpo humano com sistema linfático, traqueia e pulmões em vetor limpo (SVG/PNG).',
    url: 'https://bioart.niaid.nih.gov/bioart/519',
    credit: 'Courtesy of NIAID / NIH BioArt Source',
  },
  {
    repository: 'NIH BioArt Source',
    code: 'BioArt #304',
    title: 'Lymph Node (Corte Transversal)',
    description: 'Corte transversal vetorial de linfonodo para estudo da linfadenopatia.',
    url: 'https://bioart.niaid.nih.gov/bioart/304',
    credit: 'Courtesy of NIAID / NIH BioArt Source',
  },
  {
    repository: 'NIH BioArt Source',
    code: 'BioArt #254',
    title: 'Skin Cross-Section (Pele com Inflamação)',
    description: 'Corte transversal de epiderme e derme com área inflamada.',
    url: 'https://bioart.niaid.nih.gov/bioart/254',
    credit: 'Courtesy of NIAID / NIH BioArt Source',
  },
  {
    repository: 'NIH BioArt Source',
    code: 'BioArt #231 & #567',
    title: 'Human Lungs & Pulmonary Alveolus',
    description: 'Vista coronal dos pulmões/brônquios (#231) e detalhe do alvéolo pulmonar (#567).',
    url: 'https://bioart.niaid.nih.gov/bioart/231',
    credit: 'Courtesy of NIAID / NIH BioArt Source',
  },
  {
    repository: 'OpenStax · Wikimedia Commons',
    code: 'Fig. 2201 & 501',
    title: 'Sistema Linfático e Estrutura da Pele',
    description: 'Pranchas didáticas completas de corpo inteiro linfático e histologia tegumentar.',
    url: 'https://commons.wikimedia.org/wiki/File:2201_Anatomy_of_the_Lymphatic_System.jpg',
    credit: 'OpenStax College, Anatomy & Physiology (CC BY 3.0)',
  },
  {
    repository: 'OpenStax · Wikimedia Commons',
    code: 'Fig. 2301 & 27.02.03',
    title: 'Órgãos Respiratórios e Planos Anatômicos',
    description: 'Porção condutora/respiratória e planos sagital, frontal e transversal.',
    url: 'https://commons.wikimedia.org/wiki/File:2301_Major_Respiratory_Organs.jpg',
    credit: 'OpenStax College, Anatomy & Physiology (CC BY 3.0)',
  },
];

