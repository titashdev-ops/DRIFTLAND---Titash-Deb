import horizonIslandImg from '../assets/images/driftlands_dawn_horizon_1797969819777.jpg';
import builderIslandImg from '../assets/images/driftlands_builder_island_1797969823085.jpg';
import systemsIslandImg from '../assets/images/driftlands_systems_island_1797969824131.jpg';
import labIslandImg from '../assets/images/driftlands_lab_island_1797969826201.jpg';

export type ChapterId = 'operator' | 'builder' | 'systems' | 'lab' | 'credits';

export interface ChapterDefinition {
  id: ChapterId;
  actLabel: string;
  navLabel: string;
  title: string;
  altitudeLabel: string;
  accentToken: 'mint' | 'lavender' | 'gold' | 'coral';
}

export interface TimelineWaypoint {
  id: string;
  period: string;
  label: string;
  accent: 'mint' | 'lavender' | 'gold' | 'coral';
  driftVariant: 'a' | 'b' | 'c';
}

export const PRELOADER_STORAGE_KEY = 'driftlands_descent_seen';

export const OPERATOR_COPY_VERBATIM =
  "Economics degree, 2015. Then the unglamorous education: healthcare queues at Firstsource, financial-services disputes at Concentrix, and 220–250 enterprise cases a month on the Autodesk desk: licensing, access, escalations, documentation, a 24-hour clock. That desk taught me where systems actually break. Since September 2025 I build the systems myself: BusFactor.fyi, ClientOS, CareerOS, and this world. Same instinct as the support desk: make hidden work visible, then show the evidence.";

export const TIMELINE_WAYPOINTS: TimelineWaypoint[] = [
  {
    id: 'wp-economics',
    period: '2012–15',
    label: 'B.A. Economics',
    accent: 'mint',
    driftVariant: 'a',
  },
  {
    id: 'wp-firstsource',
    period: 'Nov 2021–May 2022',
    label: 'Firstsource',
    accent: 'lavender',
    driftVariant: 'b',
  },
  {
    id: 'wp-concentrix',
    period: 'Jul 2022–Aug 2023',
    label: 'Concentrix',
    accent: 'gold',
    driftVariant: 'c',
  },
  {
    id: 'wp-cisco',
    period: 'Jun 2023',
    label: 'Cisco Cybersecurity cert',
    accent: 'mint',
    driftVariant: 'a',
  },
  {
    id: 'wp-dgca',
    period: 'Dec 2023',
    label: 'DGCA-certified drone pilot',
    accent: 'gold',
    driftVariant: 'b',
  },
  {
    id: 'wp-autodesk-role',
    period: 'Nov 2024–Sep 2025',
    label: 'Senior Consultant, CIEL HR Services (deputed to LTIMindtree, Autodesk engagement)',
    accent: 'coral',
    driftVariant: 'c',
  },
  {
    id: 'wp-ai-essentials',
    period: 'Jun 2025',
    label: 'Autodesk AI Essentials',
    accent: 'lavender',
    driftVariant: 'a',
  },
  {
    id: 'wp-privacy',
    period: 'Jul 2025',
    label: 'Autodesk Privacy Basics',
    accent: 'mint',
    driftVariant: 'b',
  },
  {
    id: 'wp-independent',
    period: 'Sep 2025–now',
    label: 'independent builder',
    accent: 'coral',
    driftVariant: 'c',
  },
  {
    id: 'wp-notion',
    period: 'Sep 2026',
    label: 'Notion badges',
    accent: 'gold',
    driftVariant: 'a',
  },
];

export const CHAPTERS: ChapterDefinition[] = [
  {
    id: 'operator',
    actLabel: 'Act I',
    navLabel: 'Operator',
    title: 'The Operator',
    altitudeLabel: '1,200 m',
    accentToken: 'coral',
  },
  {
    id: 'builder',
    actLabel: 'Act II',
    navLabel: 'Builder',
    title: 'The Builder',
    altitudeLabel: '920 m',
    accentToken: 'mint',
  },
  {
    id: 'systems',
    actLabel: 'Act III',
    navLabel: 'Systems',
    title: 'The Systems',
    altitudeLabel: '640 m',
    accentToken: 'lavender',
  },
  {
    id: 'lab',
    actLabel: 'Act IV',
    navLabel: 'Lab',
    title: 'The Lab',
    altitudeLabel: '360 m',
    accentToken: 'gold',
  },
  {
    id: 'credits',
    actLabel: 'Credits',
    navLabel: 'Credits',
    title: 'Say hello',
    altitudeLabel: '0 m',
    accentToken: 'coral',
  },
];

export const PRODUCTION_URL = 'https://driftlands.example.com/';
export const SITE_URL = PRODUCTION_URL;

export const CONTACT_LINKS = {
  email: 'titashdev@gmail.com',
  githubDisplay: 'github.com/titashdev-ops',
  githubUrl: 'https://github.com/titashdev-ops',
  linkedinDisplay: 'linkedin.com/in/titashdeb',
  linkedinUrl: 'https://linkedin.com/in/titashdeb',
  repoRiskUrl: 'https://github.com/titashdev-ops/Repo-Risk-Intelligence',
  /** Optional booking URL: renders a subtle "Calendar · soon" chip when null. */
  calendarUrl: null as string | null,
};

/** Optional portrait photo URL: renders a cloud-framed circular monogram when null. */
export const PORTRAIT_IMAGE_URL: string | null = null;

export interface LabGalleryItem {
  id: 'busfactor-deep-dive' | 'evidence-gating' | 'driftlands-build';
  eyebrow: string;
  title: string;
  summary: string;
  accent: 'mint' | 'gold' | 'lavender';
  actionKind: 'external' | 'vault';
  actionLabel: string;
  href?: string;
}

export const LAB_GALLERY_ITEMS: LabGalleryItem[] = [
  {
    id: 'busfactor-deep-dive',
    eyebrow: 'Note 01 · Repo',
    title: 'BusFactor deep-dive',
    summary: 'Ownership-concentration scoring and local-session GitHub token handling.',
    accent: 'mint',
    actionKind: 'external',
    actionLabel: 'Open repository',
    href: 'https://github.com/titashdev-ops/Repo-Risk-Intelligence',
  },
  {
    id: 'evidence-gating',
    eyebrow: 'Note 02 · Pattern',
    title: 'The evidence-gating pattern',
    summary: 'Claims bound to source, timestamp, and confidence. Disagreements stay visible.',
    accent: 'gold',
    actionKind: 'vault',
    actionLabel: 'Open Aurora Vault',
  },
  {
    id: 'driftlands-build',
    eyebrow: 'Note 03 · Build',
    title: 'DRIFTLANDS itself: built with Google AI Studio, shipped via GitHub',
    summary: 'Scroll-driven WebGL scene, two 2D games, WebAudio pad, mobile 2.5D fallback.',
    accent: 'lavender',
    actionKind: 'external',
    actionLabel: 'View GitHub profile',
    href: 'https://github.com/titashdev-ops',
  },
];

export const LAB_FOOTNOTE = 'Predecessor portfolio: command-matrix, retired.';

export interface OfferDefinition {
  id: string;
  title: string;
  detail?: string;
  lead?: boolean;
}

export const OFFERS_PRICING_LINE = 'Scoped on brief.';

export const OFFERS: OfferDefinition[] = [
  {
    id: 'prototype-spike',
    title: 'Working prototype spike',
    detail: 'a scoped build proof in 2–3 weeks, not a full product.',
    lead: true,
  },
  {
    id: 'architecture-review',
    title: 'Architecture review',
    detail: "where it bends, what I'd change first.",
  },
  {
    id: 'client-discovery-workflow',
    title: 'Client discovery workflow',
  },
  {
    id: 'ai-pipeline-design',
    title: 'AI pipeline design',
  },
];

export const ISLAND_ASSETS = {
  horizon: horizonIslandImg,
  builder: builderIslandImg,
  systems: systemsIslandImg,
  lab: labIslandImg,
};
