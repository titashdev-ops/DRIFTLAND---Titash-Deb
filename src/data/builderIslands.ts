export type BuilderIslandId =
  | 'busfactor'
  | 'ai-growth-engine'
  | 'clientos-careeros'
  | 'physio-suite'
  | 'cnc-microfactory'
  | 'venture-lab';

export interface IslandLink {
  label: string;
  href: string;
  external?: boolean;
}

export interface IslandSlot {
  id: string;
  label: string;
}

export interface IslandNoteChip {
  kind: 'decision' | 'outcome';
  text: string;
}

export interface BuilderIslandChapter {
  id: BuilderIslandId;
  islandIndex: number;
  numberLabel: string;
  title: string;
  honestyLabel: string;
  accentColor: 'mint' | 'lavender' | 'gold' | 'coral';
  quote: string;
  body: string;
  notes?: IslandNoteChip[];
  links?: IslandLink[];
  cta?: IslandLink;
  slots?: IslandSlot[];
}

export const BUILDER_ISLANDS: BuilderIslandChapter[] = [
  {
    id: 'busfactor',
    islandIndex: 0,
    numberLabel: '01',
    title: 'BusFactor.fyi',
    honestyLabel: 'LIVE MVP',
    accentColor: 'coral',
    quote: "Find the person your repo can't afford to lose.",
    body: 'A healthy commit graph hides single-owner risk. BusFactor scores bus factor and ownership concentration, maps contributor-to-file links, and outputs a plain-language risk report. Built with React and TypeScript.',
    notes: [
      { kind: 'decision', text: 'GitHub token stays in local session memory.' },
      { kind: 'outcome', text: 'Live, inspectable risk report.' },
    ],
    links: [
      {
        label: 'Open live app',
        href: 'https://bus-factor-risk-anal-1g9y.bolt.host/',
        external: true,
      },
      {
        label: 'GitHub repository',
        href: 'https://github.com/titashdev-ops/Repo-Risk-Intelligence',
        external: true,
      },
    ],
  },
  {
    id: 'ai-growth-engine',
    islandIndex: 1,
    numberLabel: '02',
    title: 'AI Growth Engine',
    honestyLabel: 'INTERNAL BUILD',
    accentColor: 'mint',
    quote: 'Growth work, run like a product.',
    body: 'Hero sequence, operating-system pages, pricing, blog, case studies, and an audit flow. Built with Next.js, TypeScript, Tailwind, shadcn/ui, and Framer Motion.',
    notes: [{ kind: 'decision', text: 'Proof surface first. Pitch second.' }],
    slots: [
      { id: 'growth-url', label: 'Live URL' },
      { id: 'growth-shot', label: 'Screenshot' },
    ],
  },
  {
    id: 'clientos-careeros',
    islandIndex: 2,
    numberLabel: '03',
    title: 'ClientOS + CareerOS',
    honestyLabel: 'INTERNAL SYSTEMS',
    accentColor: 'lavender',
    quote: 'Enter the facts once. Stop contradicting yourself.',
    body: 'ClientOS turns discovery notes into reusable scoping summaries. CareerOS ties every claim to one source and one confidence level.',
    notes: [{ kind: 'decision', text: 'Tailoring changes emphasis. Facts stay fixed.' }],
    slots: [
      { id: 'clientos-shot', label: 'ClientOS preview' },
      { id: 'careeros-shot', label: 'CareerOS preview' },
    ],
  },
  {
    id: 'physio-suite',
    islandIndex: 3,
    numberLabel: '04',
    title: 'Physio Suite',
    honestyLabel: 'PROTOTYPE',
    accentColor: 'coral',
    quote: 'Pose feedback on a phone. The camera never leaves the device.',
    body: 'Three clickable prototypes: triage, motion, and practice. On-device inference handles pose tracking at low latency. Demo data is illustrative. No clinical claims.',
    links: [
      {
        label: 'Triage prototype',
        href: 'https://physiotherapy-client-8g1c.bolt.host/',
        external: true,
      },
      {
        label: 'Motion prototype',
        href: 'https://dr-harshad-ali-biome-m7na.bolt.host/',
        external: true,
      },
      {
        label: 'Practice prototype',
        href: 'https://dr-ali-gamified-nexu-xbnu.bolt.host/#configurator',
        external: true,
      },
    ],
  },
  {
    id: 'cnc-microfactory',
    islandIndex: 4,
    numberLabel: '05',
    title: 'CNC Microfactory',
    honestyLabel: 'VENTURE STUDY',
    accentColor: 'gold',
    quote: 'One narrow wedge, phased capital, export-first.',
    body: 'Feasibility study for AI-enabled precision CNC on demand. Capital phases in behind validated export demand.',
    notes: [{ kind: 'decision', text: 'Validate the wedge before funding the build.' }],
    cta: {
      label: 'Request the memo',
      href: 'mailto:titashdev@gmail.com?subject=CNC%20memo',
      external: false,
    },
    slots: [{ id: 'cnc-diagram', label: 'System diagram' }],
  },
  {
    id: 'venture-lab',
    islandIndex: 5,
    numberLabel: '06',
    title: 'Venture Lab',
    honestyLabel: 'STRATEGY LAYER',
    accentColor: 'lavender',
    quote: 'Research → audience → deal flow.',
    body: 'India AI research feeds opportunity notes, explainers, an audience, and selected bets.',
    notes: [{ kind: 'decision', text: 'Media operates as infrastructure.' }],
    slots: [{ id: 'venturelab-diagram', label: 'Ecosystem diagram' }],
  },
];
