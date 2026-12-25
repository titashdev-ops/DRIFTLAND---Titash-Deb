import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type Lenis from 'lenis';
import {
  CHAPTERS,
  PRELOADER_STORAGE_KEY,
  type ChapterId,
} from './data/world';
import {
  computeScrollProgress,
  resolveActiveChapterIndex,
  resolveTargetHash,
  shouldShowDescentPreloader,
  type DreamLayerMode,
} from './utils/flight';
import { resolveActBoundaryTransition } from './utils/cinematics';
import {
  resolveNextActPrefetchTargets,
  scheduleActPrefetch,
  type ActChunkKey,
} from './utils/prefetch';
import { DreamCanvas } from './components/DreamCanvas';
import { DescentPreloader } from './components/DescentPreloader';
import { TopBar } from './components/TopBar';
import { AltitudeRail } from './components/AltitudeRail';
import { BUILDER_ISLANDS, type BuilderIslandId } from './data/builderIslands';
import {
  SCHEMA_GUARDIAN_BEST_KEY,
  SIGNAL_STORM_BEST_KEY,
  markGameCompleted,
  readBestScore,
  readLumenState,
  writeLumenState,
  type ArcadeGameId,
  type GameCompletionMeta,
  type LumenCompletionState,
} from './utils/gameMeta';
import {
  KONAMI_HINT_TOAST_MESSAGE,
  awardAchievements,
  getAchievementIdsForGameResult,
  getAchievementIdsForWispCount,
  readEarnedAchievements,
  readFlightLog,
  readKonamiHintShown,
  recordLucidDiscovered,
  recordVisitedAct,
  shouldTriggerKonamiHint,
  writeEarnedAchievements,
  writeFlightLog,
  writeKonamiHintShown,
  type AchievementId,
  type FlightLogState,
} from './utils/progression';
import {
  TOTAL_WISPS,
  WISPS,
  advanceKonamiProgress,
  collectWisp,
  computeCombinedLumen,
  isVaultUnlocked,
  readCollectedWisps,
  readLucidMode,
  writeCollectedWisps,
  writeLucidMode,
  type WispId,
} from './utils/secrets';
import { driftAudio } from './utils/audio';
import { ActOperator } from './components/ActOperator';
import { StickyMiniCta } from './components/StickyMiniCta';
import { WispToast, type ActiveWispToast } from './components/WispToast';
import { WispCursorGlow } from './components/WispCursorGlow';
import { shouldShowStickyMiniCta, trackFunnelEvent } from './utils/analytics';
import {
  LENIS_LERP,
  clampGallerySkew,
  isSpringSettled,
  stepSpring,
} from './utils/motionSystem';

const LazyVercelAnalytics = lazy(() =>
  import('./components/VercelAnalyticsBridge').then((m) => ({
    default: m.VercelAnalyticsBridge,
  }))
);
const loadActBuilderIslands = () => import('./components/ActBuilderIslands');
const loadActSystemsGames = () => import('./components/ActSystemsGames');
const loadActLabGallery = () => import('./components/ActLabGallery');
const loadOffersSection = () => import('./components/OffersSection');
const loadCreditsSection = () => import('./components/CreditsSection');
const loadAuroraVaultSection = () => import('./components/AuroraVaultSection');

const ACT_CHUNK_LOADERS: Record<ActChunkKey, () => Promise<unknown>> = {
  builder: loadActBuilderIslands,
  systems: loadActSystemsGames,
  lab: loadActLabGallery,
  vault: loadAuroraVaultSection,
  offers: loadOffersSection,
  credits: loadCreditsSection,
};

const ActBuilderIslands = lazy(() =>
  loadActBuilderIslands().then((m) => ({
    default: m.ActBuilderIslands,
  }))
);
const ActSystemsGames = lazy(() =>
  loadActSystemsGames().then((m) => ({
    default: m.ActSystemsGames,
  }))
);
const OffersSection = lazy(() =>
  loadOffersSection().then((m) => ({
    default: m.OffersSection,
  }))
);
const CreditsSection = lazy(() =>
  loadCreditsSection().then((m) => ({
    default: m.CreditsSection,
  }))
);
const ActLabGallery = lazy(() =>
  loadActLabGallery().then((m) => ({
    default: m.ActLabGallery,
  }))
);
const AuroraVaultSection = lazy(() =>
  loadAuroraVaultSection().then((m) => ({
    default: m.AuroraVaultSection,
  }))
);
const ProjectDialog = lazy(() =>
  import('./components/ProjectDialog').then((m) => ({
    default: m.ProjectDialog,
  }))
);
const LucidEffectsLayer = lazy(() =>
  import('./components/LucidEffectsLayer').then((m) => ({
    default: m.LucidEffectsLayer,
  }))
);

function readInitialPreloaderState(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  let stored: string | null = null;
  try {
    stored = window.sessionStorage.getItem(PRELOADER_STORAGE_KEY);
  } catch {
    stored = null;
  }
  return shouldShowDescentPreloader(stored, window.location.search);
}

export default function App() {
  const [showPreloader, setShowPreloader] = useState<boolean>(readInitialPreloaderState);
  const [activeChapterId, setActiveChapterId] = useState<ChapterId>('operator');
  const [activeIslandIndex, setActiveIslandIndex] = useState<number>(0);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [dialogOpen, setDialogOpen] = useState<boolean>(false);
  const [selectedOffer, setSelectedOffer] = useState<string | null>(null);
  const [lumenState, setLumenState] = useState<LumenCompletionState>(() => {
    if (typeof window === 'undefined') {
      return { signalStormDone: false, schemaGuardianDone: false };
    }
    try {
      return readLumenState(window.localStorage);
    } catch {
      return { signalStormDone: false, schemaGuardianDone: false };
    }
  });
  const [collectedWisps, setCollectedWisps] = useState<WispId[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      return readCollectedWisps(window.localStorage);
    } catch {
      return [];
    }
  });
  const [lucidMode, setLucidMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return readLucidMode(window.localStorage);
    } catch {
      return false;
    }
  });
  const [earnedAchievements, setEarnedAchievements] = useState<AchievementId[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      return readEarnedAchievements(window.localStorage);
    } catch {
      return [];
    }
  });
  const [flightLog, setFlightLog] = useState<FlightLogState>(() => {
    if (typeof window === 'undefined') {
      return { visitedActs: ['operator'], lucidDiscovered: false };
    }
    try {
      return readFlightLog(window.localStorage);
    } catch {
      return { visitedActs: ['operator'], lucidDiscovered: false };
    }
  });
  const [signalStormBest, setSignalStormBest] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    return readBestScore(SIGNAL_STORM_BEST_KEY, window.localStorage);
  });
  const [schemaGuardianBest, setSchemaGuardianBest] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    return readBestScore(SCHEMA_GUARDIAN_BEST_KEY, window.localStorage);
  });
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [wispToast, setWispToast] = useState<ActiveWispToast | null>(null);
  const [rippleTrigger, setRippleTrigger] = useState<number>(0);
  const [dreamMode, setDreamMode] = useState<DreamLayerMode>('static-sky');
  const [inspectedIslandIndex, setInspectedIslandIndex] = useState<number | null>(null);
  const [activeBoundary, setActiveBoundary] = useState<string | null>(null);
  const [fogVeilActive, setFogVeilActive] = useState<boolean>(false);

  const vaultUnlocked = isVaultUnlocked(collectedWisps);
  const lumen = computeCombinedLumen({
    scrollProgress,
    wispsCount: collectedWisps.length,
    games: lumenState,
  });

  const lumenStateRef = useRef<LumenCompletionState>(lumenState);
  const collectedWispsRef = useRef<WispId[]>(collectedWisps);
  const earnedAchievementsRef = useRef<AchievementId[]>(earnedAchievements);
  const flightLogRef = useRef<FlightLogState>(flightLog);
  const lucidModeRef = useRef<boolean>(lucidMode);
  const konamiHintShownRef = useRef<boolean>(
    typeof window !== 'undefined' ? readKonamiHintShown(window.localStorage) : false
  );
  const prevLumenRef = useRef<number>(lumen);
  const konamiIndexRef = useRef<number>(0);
  const toastTimerRef = useRef<number>(0);
  const toastQueueRef = useRef<Array<{ title: string; message: string; badge?: string; durationMs?: number }>>([]);
  const fogVeilTimerRef = useRef<number>(0);
  const boundaryClearTimerRef = useRef<number>(0);
  const toastIdRef = useRef<number>(1);
  const lenisRef = useRef<Lenis | null>(null);
  const lastProgressRef = useRef<number>(0);
  const flightProgressRef = useRef<number>(0);
  const highlightedIslandRef = useRef<number>(0);
  const scrollVelocityRef = useRef<number>(0);
  const hoveredIslandRef = useRef<number>(-1);
  const mainContainerRef = useRef<HTMLDivElement | null>(null);
  const prevChapterForBoundaryRef = useRef<string>('operator');
  const crossedBoundariesRef = useRef<Set<string>>(new Set());
  const initialHashRef = useRef<string>(
    typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : ''
  );
  const hashReadyRef = useRef<boolean>(!initialHashRef.current);
  const prevSyncedHashRef = useRef<string | null>(null);
  const prefetchedChunksRef = useRef<Set<ActChunkKey>>(new Set());
  const dialogOpenerRef = useRef<HTMLElement | null>(null);

  // Sync DOM scroll position as the single source of truth for Altitude rail, active chapter & 3D island highlight
  const syncScrollMetrics = useCallback(() => {
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const viewportHeight = window.innerHeight || 900;
    const scrollHeight = document.documentElement.scrollHeight || viewportHeight;

    const nextProgress = computeScrollProgress(scrollY, scrollHeight, viewportHeight);
    if (Math.abs(nextProgress - lastProgressRef.current) > 0.002 || nextProgress === 0 || nextProgress === 1) {
      lastProgressRef.current = nextProgress;
      setScrollProgress(nextProgress);
    }

    const tops = CHAPTERS.map((chapter) => {
      const el = document.getElementById(chapter.id);
      if (!el) {
        return Number.POSITIVE_INFINITY;
      }
      return el.getBoundingClientRect().top + scrollY;
    });

    const activeIdx = resolveActiveChapterIndex(scrollY, viewportHeight, tops);
    const nextChapter = CHAPTERS[activeIdx]?.id ?? 'operator';
    setActiveChapterId((current) => (current === nextChapter ? current : nextChapter));

    const islandTops = BUILDER_ISLANDS.map((island) => {
      const el = document.getElementById(island.id);
      if (!el) {
        return Number.POSITIVE_INFINITY;
      }
      return el.getBoundingClientRect().top + scrollY;
    });
    const probeY = scrollY + viewportHeight * 0.44;
    let nextIslandIdx = 0;
    for (let i = 0; i < islandTops.length; i += 1) {
      if (islandTops[i] <= probeY) {
        nextIslandIdx = i;
      } else {
        break;
      }
    }
    highlightedIslandRef.current = nextIslandIdx;
    setActiveIslandIndex((current) => (current === nextIslandIdx ? current : nextIslandIdx));

    // Map camera descent smoothly across the six Act II chapter centers
    const firstCenter = islandTops[0];
    const lastCenter = islandTops[islandTops.length - 1];
    if (Number.isFinite(firstCenter) && Number.isFinite(lastCenter) && lastCenter > firstCenter) {
      const t = (probeY - firstCenter) / (lastCenter - firstCenter);
      flightProgressRef.current = Math.max(0, Math.min(1, t));
    } else {
      flightProgressRef.current = nextProgress;
    }
  }, []);

  // Lazy-load Lenis smooth scroll + GSAP ScrollTrigger after first paint so initial JS stays tiny
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cancelled = false;
    let rafId = 0;
    let timerId = 0;
    let teardownScroll: (() => void) | null = null;

    const initScrollLibs = async () => {
      try {
        const [{ default: LenisCtor }, { default: gsapMod }, { ScrollTrigger: ST }] =
          await Promise.all([
            import('lenis'),
            import('gsap'),
            import('gsap/ScrollTrigger'),
          ]);
        if (cancelled) return;
        gsapMod.registerPlugin(ST);

        let rafCallback: ((time: number) => void) | null = null;
        let trigger: { kill: () => void } | null = null;

        const setupScroll = () => {
          if (trigger) {
            trigger.kill();
            trigger = null;
          }
          if (rafCallback) {
            gsapMod.ticker.remove(rafCallback);
            rafCallback = null;
          }
          if (lenisRef.current) {
            lenisRef.current.destroy();
            lenisRef.current = null;
          }

          const isDesktopFinePointer = !window.matchMedia('(pointer: coarse)').matches;
          const velSpring = { value: 0, velocity: 0 };
          let velTarget = 0;
          let velRafId = 0;
          let velLastTs = 0;

          const applyVelocityCss = (v: number) => {
            scrollVelocityRef.current = v;
            const gallery = document.querySelector<HTMLElement>('[data-testid="lab-drift-gallery"]');
            if (gallery) {
              gallery.style.setProperty('--scroll-skew', `${clampGallerySkew(v).toFixed(3)}deg`);
            }
          };

          const tickVelocity = (ts: number) => {
            const dt = velLastTs ? Math.min(0.05, (ts - velLastTs) / 1000) : 1 / 60;
            velLastTs = ts;
            // Decay target rapidly toward 0 once scrolling stops so inertia settles naturally
            velTarget *= Math.pow(0.06, dt);
            const next = stepSpring(velSpring, velTarget, 180, 22, dt);
            velSpring.value = next.value;
            velSpring.velocity = next.velocity;
            applyVelocityCss(velSpring.value);

            if (Math.abs(velTarget) < 0.05 && isSpringSettled(velSpring, 0, 0.04)) {
              velTarget = 0;
              velSpring.value = 0;
              velSpring.velocity = 0;
              applyVelocityCss(0);
              velRafId = 0;
              velLastTs = 0;
              return;
            }
            velRafId = window.requestAnimationFrame(tickVelocity);
          };

          if (!mediaQuery.matches) {
            const lenis = new LenisCtor({
              lerp: LENIS_LERP,
              smoothWheel: true,
              syncTouch: false,
            });
            lenisRef.current = lenis;
            lenis.on('scroll', (e: { velocity?: number }) => {
              ST.update();
              syncScrollMetrics();
              if (isDesktopFinePointer) {
                const rawVel = typeof e?.velocity === 'number' ? e.velocity : 0;
                velTarget = Math.max(-60, Math.min(60, rawVel));
                if (!velRafId) {
                  velRafId = window.requestAnimationFrame(tickVelocity);
                }
              }
            });

            rafCallback = (time: number) => {
              lenis.raf(time * 1000);
            };
            gsapMod.ticker.add(rafCallback);
            gsapMod.ticker.lagSmoothing(0);
          } else {
            applyVelocityCss(0);
          }

          if (mainContainerRef.current) {
            trigger = ST.create({
              trigger: mainContainerRef.current,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.6,
              onUpdate: () => {
                syncScrollMetrics();
              },
            });
          }

          return () => {
            if (velRafId) {
              window.cancelAnimationFrame(velRafId);
              velRafId = 0;
            }
            applyVelocityCss(0);
          };
        };

        const handleResize = () => {
          ST.refresh();
          syncScrollMetrics();
        };

        let cancelVel = setupScroll();
        const handleMotionChange = () => {
          cancelVel();
          cancelVel = setupScroll();
        };
        window.addEventListener('resize', handleResize, { passive: true });
        mediaQuery.addEventListener('change', handleMotionChange);

        teardownScroll = () => {
          cancelVel();
          if (trigger) trigger.kill();
          if (rafCallback) gsapMod.ticker.remove(rafCallback);
          if (lenisRef.current) {
            lenisRef.current.destroy();
            lenisRef.current = null;
          }
          window.removeEventListener('resize', handleResize);
          mediaQuery.removeEventListener('change', handleMotionChange);
        };
      } catch {
        // Fallback: native browser scroll already drives syncScrollMetrics
      }
    };

    syncScrollMetrics();
    window.addEventListener('scroll', syncScrollMetrics, { passive: true });
    window.addEventListener('resize', syncScrollMetrics, { passive: true });

    rafId = window.requestAnimationFrame(() => {
      timerId = window.setTimeout(() => {
        if (!cancelled) void initScrollLibs();
      }, 0);
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      if (teardownScroll) teardownScroll();
      window.removeEventListener('scroll', syncScrollMetrics);
      window.removeEventListener('resize', syncScrollMetrics);
    };
  }, [syncScrollMetrics]);

  // On initial load, scroll to hash target if present (waiting briefly for lazy acts)
  useEffect(() => {
    const rawHash = initialHashRef.current;
    if (!rawHash) {
      hashReadyRef.current = true;
      return;
    }

    let attempts = 0;
    let cancelled = false;
    let timerId = 0;

    const tryScrollToHash = () => {
      if (cancelled) return;
      attempts += 1;
      const target = document.getElementById(rawHash);
      const lazyHydrated =
        rawHash === 'operator' || Boolean(document.getElementById('busfactor'));
      if (target && (lazyHydrated || attempts >= 20)) {
        const headerOffset = rawHash === 'operator' ? 0 : 68;
        const top = Math.max(
          0,
          target.getBoundingClientRect().top + window.scrollY - headerOffset
        );
        window.scrollTo({ top, behavior: 'auto' });
        syncScrollMetrics();
        prevSyncedHashRef.current = rawHash;
        hashReadyRef.current = true;
        return;
      }
      if (attempts >= 40) {
        hashReadyRef.current = true;
        return;
      }
      timerId = window.setTimeout(tryScrollToHash, 50);
    };

    timerId = window.setTimeout(tryScrollToHash, 20);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [syncScrollMetrics]);

  // Expose world state attributes, Flight Log visited acts, track act_view funnel events, and trigger one-shot cloud-corridor boundary transitions
  useEffect(() => {
    document.body.dataset.chapter = activeChapterId;
    trackFunnelEvent('act_view', { act: activeChapterId });

    const visitRes = recordVisitedAct(flightLogRef.current, activeChapterId);
    if (visitRes.changed) {
      flightLogRef.current = visitRes.nextState;
      setFlightLog(visitRes.nextState);
      try {
        writeFlightLog(visitRes.nextState, window.localStorage);
      } catch {
        // Ignore storage restrictions
      }
    }

    const prevAct = prevChapterForBoundaryRef.current;
    prevChapterForBoundaryRef.current = activeChapterId;

    if (dreamMode === 'webgl') {
      const res = resolveActBoundaryTransition(
        prevAct,
        activeChapterId,
        crossedBoundariesRef.current
      );
      if (res.triggered && res.boundaryId) {
        setActiveBoundary(res.boundaryId);
        setFogVeilActive(true);
        document.body.dataset.lastBoundary = res.boundaryId;
        document.body.dataset.boundaryCount = String(crossedBoundariesRef.current.size);
        window.clearTimeout(fogVeilTimerRef.current);
        window.clearTimeout(boundaryClearTimerRef.current);
        fogVeilTimerRef.current = window.setTimeout(() => {
          setFogVeilActive(false);
        }, 400);
        boundaryClearTimerRef.current = window.setTimeout(() => {
          setActiveBoundary(null);
        }, 900);
      }
    }
  }, [activeChapterId, dreamMode]);

  // Speculatively prefetch next act chunks on idle time without blocking initial interaction
  useEffect(() => {
    const targets = resolveNextActPrefetchTargets(activeChapterId, vaultUnlocked);
    return scheduleActPrefetch(targets, ACT_CHUNK_LOADERS, prefetchedChunksRef.current);
  }, [activeChapterId, vaultUnlocked]);

  useEffect(() => {
    document.body.dataset.inspectedIsland =
      inspectedIslandIndex === null ? '' : String(inspectedIslandIndex);
  }, [inspectedIslandIndex]);

  useEffect(() => {
    if (dreamMode !== 'webgl' && inspectedIslandIndex !== null) {
      setInspectedIslandIndex(null);
    }
  }, [dreamMode, inspectedIslandIndex]);

  useEffect(() => {
    if (!hashReadyRef.current || typeof window === 'undefined') {
      return;
    }
    const targetHash = resolveTargetHash(
      activeChapterId,
      BUILDER_ISLANDS[activeIslandIndex]?.id
    );
    if (prevSyncedHashRef.current === null) {
      prevSyncedHashRef.current = targetHash;
      return;
    }
    if (prevSyncedHashRef.current !== targetHash) {
      prevSyncedHashRef.current = targetHash;
      window.history.replaceState(null, '', `#${targetHash}`);
    }
  }, [activeChapterId, activeIslandIndex]);

  const displayToastItem = useCallback(
    (item: { title: string; message: string; badge?: string; durationMs?: number }) => {
      window.clearTimeout(toastTimerRef.current);
      const tid = toastIdRef.current++;
      setWispToast({
        id: tid,
        title: item.title,
        message: item.message,
        badge: item.badge,
      });
      const hasMore = toastQueueRef.current.length > 0;
      const delay = hasMore ? 2600 : item.durationMs ?? 4800;
      toastTimerRef.current = window.setTimeout(() => {
        const next = toastQueueRef.current.shift();
        if (next) {
          displayToastItem(next);
        } else {
          setWispToast((curr) => (curr?.id === tid ? null : curr));
        }
      }, delay);
    },
    []
  );

  const enqueueToastSequence = useCallback(
    (
      items: Array<{ title: string; message: string; badge?: string; durationMs?: number }>,
      replaceCurrent = false
    ) => {
      if (items.length === 0) return;
      if (replaceCurrent) {
        const [first, ...rest] = items;
        toastQueueRef.current = [...rest];
        displayToastItem(first);
      } else {
        toastQueueRef.current.push(...items);
        if (!wispToast) {
          const first = toastQueueRef.current.shift();
          if (first) displayToastItem(first);
        }
      }
    },
    [displayToastItem, wispToast]
  );

  const handleDismissToast = useCallback(() => {
    window.clearTimeout(toastTimerRef.current);
    const next = toastQueueRef.current.shift();
    if (next) {
      displayToastItem(next);
    } else {
      setWispToast(null);
    }
  }, [displayToastItem]);

  const grantAchievements = useCallback((candidates: readonly AchievementId[]) => {
    if (candidates.length === 0) return [];
    const res = awardAchievements(earnedAchievementsRef.current, candidates);
    if (res.newlyEarned.length > 0) {
      earnedAchievementsRef.current = res.nextEarned;
      setEarnedAchievements(res.nextEarned);
      try {
        writeEarnedAchievements(res.nextEarned, window.localStorage);
      } catch {
        // Ignore storage restrictions
      }
    }
    return res.newlyEarned;
  }, []);

  useEffect(() => {
    lucidModeRef.current = lucidMode;
    document.body.dataset.lucid = lucidMode ? 'true' : 'false';
    try {
      writeLucidMode(lucidMode, window.localStorage);
    } catch {
      // Ignore storage restrictions
    }
  }, [lucidMode]);

  useEffect(() => {
    document.body.dataset.lumenFull = lumen >= 100 ? 'true' : 'false';
    if (lumen >= 100 && prevLumenRef.current < 100) {
      setRippleTrigger((n) => n + 1);
      driftAudio.playVaultUnlock();
    }
    prevLumenRef.current = lumen;
  }, [lumen]);

  // Clean up WebAudio context & timers on unmount
  useEffect(() => {
    return () => {
      driftAudio.dispose();
      window.clearTimeout(toastTimerRef.current);
      window.clearTimeout(fogVeilTimerRef.current);
      window.clearTimeout(boundaryClearTimerRef.current);
    };
  }, []);

  // Konami code toggles Lucid Mode; Escape collapses inspected island or reverts Lucid Mode
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        return;
      }

      if (event.key === 'Escape') {
        if (wispToast || toastQueueRef.current.length > 0) {
          window.clearTimeout(toastTimerRef.current);
          toastQueueRef.current = [];
          setWispToast(null);
        }
        if (inspectedIslandIndex !== null && !document.querySelector('dialog[open]')) {
          setInspectedIslandIndex(null);
          return;
        }
        if (!document.querySelector('dialog[open]') && lucidMode) {
          setLucidMode(false);
          driftAudio.playLucidToggle(false);
        }
        return;
      }

      const step = advanceKonamiProgress(konamiIndexRef.current, event.key);
      konamiIndexRef.current = step.nextIndex;
      if (step.triggered) {
        const nextLucid = !lucidModeRef.current;
        lucidModeRef.current = nextLucid;
        setLucidMode(nextLucid);
        driftAudio.playLucidToggle(nextLucid);

        const lucidRes = recordLucidDiscovered(flightLogRef.current);
        if (lucidRes.changed) {
          flightLogRef.current = lucidRes.nextState;
          setFlightLog(lucidRes.nextState);
          try {
            writeFlightLog(lucidRes.nextState, window.localStorage);
          } catch {
            // Ignore storage restrictions
          }
        }

        const newlyEarned = grantAchievements(['lucid-dreamer']);
        const sequence: Array<{ title: string; message: string; badge?: string; durationMs?: number }> = [
          {
            title: nextLucid ? 'Lucid Mode' : 'Dawn restored',
            message: nextLucid
              ? 'Night palette active. Press Esc to return.'
              : 'Morning palette restored.',
            badge: nextLucid ? '↑↑↓↓←→←→BA' : undefined,
            durationMs: 4200,
          },
          ...newlyEarned.map((def) => ({
            title: 'Badge earned',
            message: `${def.title}: ${def.criteria}.`,
            badge: def.title,
            durationMs: 4200,
          })),
        ];
        enqueueToastSequence(sequence, true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enqueueToastSequence, grantAchievements, inspectedIslandIndex, lucidMode, wispToast]);

  const handleCompletePreloader = useCallback(() => {
    try {
      window.sessionStorage.setItem(PRELOADER_STORAGE_KEY, '1');
    } catch {
      // Ignore storage access errors in restricted browsing modes
    }
    setShowPreloader(false);
  }, []);

  const handleNavigate = useCallback((id: ChapterId) => {
    const target = document.getElementById(id);
    if (!target) {
      return;
    }
    if (typeof window !== 'undefined') {
      prevSyncedHashRef.current = id;
      window.history.replaceState(null, '', `#${id}`);
    }
    const headerOffset = 64;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: -headerOffset });
    } else {
      const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerOffset);
      window.scrollTo({ top, behavior: 'auto' });
    }
  }, []);

  const handleJumpToIsland = useCallback((id: BuilderIslandId) => {
    const target = document.getElementById(id);
    if (!target) {
      return;
    }
    if (typeof window !== 'undefined') {
      prevSyncedHashRef.current = id;
      window.history.replaceState(null, '', `#${id}`);
    }
    const headerOffset = 72;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: -headerOffset });
    } else {
      const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerOffset);
      window.scrollTo({ top, behavior: 'auto' });
    }
    target.focus({ preventScroll: true });
  }, []);

  const handleStartProject = useCallback((offerTitle?: string, source = 'cta') => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      dialogOpenerRef.current = document.activeElement;
    }
    setSelectedOffer(offerTitle ?? null);
    setDialogOpen(true);
    trackFunnelEvent('brief_open', {
      source,
      offer: offerTitle ?? 'general',
    });
  }, []);

  const handleCloseProjectDialog = useCallback(() => {
    setDialogOpen(false);
    const opener = dialogOpenerRef.current;
    dialogOpenerRef.current = null;
    if (opener && opener.isConnected && typeof opener.focus === 'function') {
      window.requestAnimationFrame(() => {
        opener.focus();
      });
    }
  }, []);

  const handleScrollToOffers = useCallback(() => {
    const target = document.getElementById('offers');
    if (!target) return;
    if (typeof window !== 'undefined') {
      prevSyncedHashRef.current = 'offers';
      window.history.replaceState(null, '', '#offers');
    }
    const headerOffset = 64;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: -headerOffset });
    } else {
      const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerOffset);
      window.scrollTo({ top, behavior: 'auto' });
    }
  }, []);

  const handleHintVaultLocked = useCallback(() => {
    const count = collectedWispsRef.current.length;
    enqueueToastSequence(
      [
        {
          title: `Aurora Vault · ${count}/${TOTAL_WISPS} wisps`,
          message: 'Find all 5 gold wisps across Acts I–IV to open the evidence vault.',
          badge: 'Pattern preview',
          durationMs: 5200,
        },
      ],
      true
    );
  }, [enqueueToastSequence]);

  const handleGameComplete = useCallback(
    (gameId: ArcadeGameId, score: number, meta?: GameCompletionMeta): number => {
      const result = markGameCompleted(lumenStateRef.current, gameId);
      if (result.bonusAwarded > 0) {
        lumenStateRef.current = result.nextState;
        setLumenState(result.nextState);
        try {
          writeLumenState(result.nextState, window.localStorage);
        } catch {
          // Ignore storage restrictions
        }
      }

      if (gameId === 'signal-storm') {
        setSignalStormBest((curr) => Math.max(curr, Math.max(0, Math.round(score))));
      } else {
        setSchemaGuardianBest((curr) => Math.max(curr, Math.max(0, Math.round(score))));
      }

      const newlyEarned = grantAchievements(getAchievementIdsForGameResult(gameId, score, meta));
      if (newlyEarned.length > 0) {
        enqueueToastSequence(
          newlyEarned.map((def) => ({
            title: 'Badge earned',
            message: `${def.title}: ${def.criteria}.`,
            badge: def.title,
            durationMs: 4200,
          })),
          false
        );
      }

      trackFunnelEvent('game_complete', {
        game_id: gameId,
        score,
        lumen_awarded: result.bonusAwarded,
      });
      return result.bonusAwarded;
    },
    [enqueueToastSequence, grantAchievements]
  );

  const handleCollectWisp = useCallback(
    (wispId: WispId) => {
      const def = WISPS.find((w) => w.id === wispId);
      if (!def) return;
      const res = collectWisp(collectedWispsRef.current, wispId);
      if (res.added) {
        collectedWispsRef.current = res.nextWisps;
        setCollectedWisps(res.nextWisps);
        try {
          writeCollectedWisps(res.nextWisps, window.localStorage);
        } catch {
          // Ignore storage restrictions
        }
        trackFunnelEvent('wisp_collect', {
          wisp_id: wispId,
          count: res.count,
        });
        if (res.count >= TOTAL_WISPS) {
          driftAudio.playVaultUnlock();
        } else {
          driftAudio.playWispChime(def.order);
        }
      } else {
        driftAudio.playWispChime(def.order);
      }

      const newlyEarned = grantAchievements(getAchievementIdsForWispCount(res.count));
      const sequence: Array<{ title: string; message: string; badge?: string; durationMs?: number }> = [
        {
          title: `Wisp ${res.count}/${TOTAL_WISPS}`,
          message: def.whisper,
          badge: res.added
            ? res.count >= TOTAL_WISPS
              ? 'Aurora Vault open'
              : '+10 Lumen'
            : def.locationLabel,
          durationMs: 5200,
        },
      ];

      if (shouldTriggerKonamiHint(res.count, konamiHintShownRef.current)) {
        konamiHintShownRef.current = true;
        try {
          writeKonamiHintShown(true, window.localStorage);
        } catch {
          // Ignore storage restrictions
        }
        sequence.push({
          title: 'Whisper',
          message: KONAMI_HINT_TOAST_MESSAGE,
          badge: '3/5 wisps',
          durationMs: 5200,
        });
      }

      for (const badgeDef of newlyEarned) {
        sequence.push({
          title: 'Badge earned',
          message: `${badgeDef.title}: ${badgeDef.criteria}.`,
          badge: badgeDef.title,
          durationMs: 4200,
        });
      }

      enqueueToastSequence(sequence, true);
    },
    [enqueueToastSequence, grantAchievements]
  );

  const handleSelectVault = useCallback(() => {
    const target = document.getElementById('aurora-vault');
    if (!target) return;
    const headerOffset = 64;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: -headerOffset });
    } else {
      const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerOffset);
      window.scrollTo({ top, behavior: 'auto' });
    }
  }, []);

  const handleExitLucid = useCallback(() => {
    setLucidMode(false);
    driftAudio.playLucidToggle(false);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((current) => {
      const next = !current;
      driftAudio.setEnabled(next);
      return next;
    });
  }, []);

  return (
    <div ref={mainContainerRef} className="relative min-h-screen">
      {/* Keyboard skip-to-content link */}
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-[60] rounded-full bg-[#23283B] px-5 py-2.5 text-sm font-semibold text-[#FBFAF7] shadow-lg focus:not-sr-only focus:outline-2 focus:outline-offset-2 focus:outline-[#FF7A59]"
      >
        Skip to content
      </a>

      {/* Fixed 3D archipelago behind the DOM (lazy WebGL on desktop, 2.5D parallax on mobile) */}
        <DreamCanvas
          flightProgressRef={flightProgressRef}
          highlightedIslandRef={highlightedIslandRef}
          scrollVelocityRef={scrollVelocityRef}
          hoveredIslandRef={hoveredIslandRef}
          inspectedIslandIndex={inspectedIslandIndex}
          soundEnabled={soundEnabled}
          activeBoundary={activeBoundary}
          fogVeilActive={fogVeilActive}
          scrollProgress={scrollProgress}
          lucidMode={lucidMode}
          activeChapterId={activeChapterId}
          showingPreloader={showPreloader}
          onModeChange={setDreamMode}
        />

        {/* Cursor golden glow near uncollected wisps (desktop fine pointer only) */}
        <WispCursorGlow />

        {/* Lucid Mode aurora ribbons, cursor stardust trail & Lumen-100 aurora ripple */}
        {(lucidMode || rippleTrigger > 0) && (
          <Suspense fallback={null}>
            <LucidEffectsLayer lucidMode={lucidMode} rippleTrigger={rippleTrigger} />
          </Suspense>
        )}

        {/* Act 0 "Descent" preloader (once per session, click to skip) */}
        {showPreloader && (
          <DescentPreloader
            onComplete={handleCompletePreloader}
            wispCollected={collectedWisps.includes('wisp-act-0')}
            onCollectWisp={handleCollectWisp}
          />
        )}

        <TopBar
          chapters={CHAPTERS}
          activeChapterId={activeChapterId}
          onSelectChapter={handleNavigate}
          onStartProject={() => handleStartProject(undefined, 'topbar')}
        />

        <AltitudeRail
          chapters={CHAPTERS}
          activeChapterId={activeChapterId}
          scrollProgress={scrollProgress}
          lumen={lumen}
          collectedWisps={collectedWisps}
          vaultUnlocked={vaultUnlocked}
          lucidMode={lucidMode}
          soundEnabled={soundEnabled}
          onSelectChapter={handleNavigate}
          onSelectVault={handleSelectVault}
          onExitLucid={handleExitLucid}
          onToggleSound={handleToggleSound}
        />

      <main id="main-content" tabIndex={-1} className="relative z-10 focus:outline-none">
          <ActOperator
            onNavigate={handleNavigate}
            onStartProject={() => handleStartProject(undefined, 'operator')}
            collectedWisps={collectedWisps}
            onCollectWisp={handleCollectWisp}
          />

          <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
            <div aria-hidden="true" className="h-px w-full bg-[#23283B]/10" />
          </div>

          <Suspense fallback={<section id="builder" aria-label="Act II: The Builder" className="min-h-[900px]" />}>
            <ActBuilderIslands
              activeIslandIndex={activeIslandIndex}
              inspectedIslandIndex={inspectedIslandIndex}
              canInspectDiorama={dreamMode === 'webgl'}
              collectedWisps={collectedWisps}
              onCollectWisp={handleCollectWisp}
              onJumpToIsland={handleJumpToIsland}
              onToggleInspect={(islandIndex) =>
                setInspectedIslandIndex((curr) => (curr === islandIndex ? null : islandIndex))
              }
              onHoverIsland={(idx) => {
                hoveredIslandRef.current = idx;
              }}
              onNavigate={handleNavigate}
            />
          </Suspense>

          <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
            <div aria-hidden="true" className="h-px w-full bg-[#23283B]/10" />
          </div>

          <Suspense fallback={<section id="systems" aria-label="Act III: The Systems" className="min-h-[680px]" />}>
            <ActSystemsGames
              lumen={lumen}
              lumenState={lumenState}
              collectedWisps={collectedWisps}
              onCollectWisp={handleCollectWisp}
              onGameComplete={handleGameComplete}
              onNavigate={handleNavigate}
            />
          </Suspense>

          <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
            <div aria-hidden="true" className="h-px w-full bg-[#23283B]/10" />
          </div>

          <Suspense fallback={<section id="lab" aria-label="Act IV: The Lab" className="min-h-[480px]" />}>
            <ActLabGallery
              vaultUnlocked={vaultUnlocked}
              collectedWisps={collectedWisps}
              onCollectWisp={handleCollectWisp}
              onOpenVault={handleSelectVault}
              onHintVaultLocked={handleHintVaultLocked}
              onScrollToOffers={handleScrollToOffers}
            />
          </Suspense>

          {vaultUnlocked && (
            <>
              <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
                <div aria-hidden="true" className="h-px w-full bg-[#F5C86B]/30" />
              </div>
              <Suspense fallback={null}>
                <AuroraVaultSection
                  earnedAchievements={earnedAchievements}
                  flightLog={flightLog}
                  wispsCount={collectedWisps.length}
                  signalStormBest={signalStormBest}
                  schemaGuardianBest={schemaGuardianBest}
                  onStartProject={() => handleStartProject(undefined, 'aurora_vault')}
                  onNavigate={handleNavigate}
                />
              </Suspense>
            </>
          )}

          <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
            <div aria-hidden="true" className="h-px w-full bg-[#23283B]/10" />
          </div>

          <Suspense fallback={<section id="offers" aria-label="Offers" className="min-h-[420px]" />}>
            <OffersSection onSelectOffer={(offerTitle) => handleStartProject(offerTitle, 'offer_card')} />
          </Suspense>

          <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
            <div aria-hidden="true" className="h-px w-full bg-[#23283B]/10" />
          </div>
        </main>

        <Suspense fallback={<footer id="credits" aria-label="Credits" className="min-h-[380px]" />}>
          <CreditsSection onStartProject={() => handleStartProject(undefined, 'credits')} />
        </Suspense>

        {/* Sticky mini-CTA appears after Act II and persists through Credits */}
        <StickyMiniCta
          visible={shouldShowStickyMiniCta(activeChapterId)}
          onStartProject={() => handleStartProject(undefined, 'sticky_mini_cta')}
        />

        <WispToast toast={wispToast} onDismiss={handleDismissToast} />

        {dialogOpen && (
          <Suspense fallback={null}>
            <ProjectDialog
              open={dialogOpen}
              preselectedOffer={selectedOffer}
              onClose={handleCloseProjectDialog}
            />
          </Suspense>
        )}

        <Suspense fallback={null}>
          <LazyVercelAnalytics />
        </Suspense>
    </div>
  );
}
