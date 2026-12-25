import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  Flame,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  GAME_DURATION_SECONDS,
  GAME_FUN_CAPTION,
  SIGNAL_STORM_BEST_KEY,
  SIGNAL_STORM_END_COPY,
  evaluateSignalMove,
  formatComboMultiplier,
  generateSignalCard,
  getSignalFallDurationMs,
  getSignalSpawnIntervalMs,
  isPerfectGameRun,
  readBestScore,
  saveBestScore,
  type GameCompletionMeta,
  type GateAction,
  type IssueType,
  type SignalIncidentCard,
} from '../../utils/games';
import { GAME_JUICE } from '../../utils/cinematics';
import { driftAudio } from '../../utils/audio';

interface SignalStormGameProps {
  id?: string;
  lumenAwarded: boolean;
  onComplete: (score: number, meta?: GameCompletionMeta) => number;
  onSkip: () => void;
}

type GamePhase = 'idle' | 'playing' | 'ended';

interface ActivePlane {
  card: SignalIncidentCard;
  laneXRatio: number; // 0.17..0.83
  yRatio: number; // -0.14..1.05
  fallDurationMs: number;
  swayPhase: number;
  swayAmp: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FeedbackToast {
  id: number;
  label: string;
  sublabel?: string;
  tone: 'mint' | 'lavender' | 'coral' | 'gold' | 'miss';
  xPercent: number;
  yPercent: number;
}

const GATE_COLORS: Record<GateAction, string> = {
  SOLVE: '#7FD8BE',
  NORMALIZE: '#C9BAFB',
  ESCALATE: '#FF7A59',
};

const GATE_LANES: { action: GateAction; label: string; keyHint: string; bg: string; hover: string }[] = [
  {
    action: 'SOLVE',
    label: 'SOLVE',
    keyHint: '1 / ←',
    bg: 'bg-[#7FD8BE]',
    hover: 'hover:bg-[#6ecdb0]',
  },
  {
    action: 'NORMALIZE',
    label: 'NORMALIZE',
    keyHint: '2 / ↓',
    bg: 'bg-[#D5C9FC]',
    hover: 'hover:bg-[#c5b5fa]',
  },
  {
    action: 'ESCALATE',
    label: 'ESCALATE',
    keyHint: '3 / →',
    bg: 'bg-[#FF7A59]',
    hover: 'hover:bg-[#f26846]',
  },
];

function safeStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function SignalStormGame({
  id = 'game-signal-storm',
  lumenAwarded,
  onComplete,
  onSkip,
}: SignalStormGameProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [phase, setPhase] = useState<GamePhase>('idle');
  const [timeLeft, setTimeLeft] = useState<number>(GAME_DURATION_SECONDS);
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(() =>
    readBestScore(SIGNAL_STORM_BEST_KEY, safeStorage())
  );
  const [streak, setStreak] = useState<number>(0);
  const [maxStreak, setMaxStreak] = useState<number>(0);
  const [misses, setMisses] = useState<number>(0);
  const [isPerfectEnd, setIsPerfectEnd] = useState<boolean>(false);
  const [kbBonuses, setKbBonuses] = useState<number>(0);
  const [lastBonusGained, setLastBonusGained] = useState<number>(0);
  const [planes, setPlanes] = useState<ActivePlane[]>([]);
  const [focusedId, setFocusedId] = useState<number | null>(null);
  const [shakeTick, setShakeTick] = useState<number>(0);
  const [scorePopTick, setScorePopTick] = useState<number>(0);
  const [toasts, setToasts] = useState<FeedbackToast[]>([]);
  const [activeGatePulse, setActiveGatePulse] = useState<GateAction | null>(null);
  const [glowGate, setGlowGate] = useState<{ action: GateAction; tone: 'good' | 'miss' } | null>(null);
  const [solvedSnapshot, setSolvedSnapshot] = useState<Set<IssueType>>(() => new Set());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const planeDomRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const planesRef = useRef<ActivePlane[]>([]);
  const particlesRef = useRef<BurstParticle[]>([]);
  const phaseRef = useRef<GamePhase>('idle');
  const scoreRef = useRef<number>(0);
  const streakRef = useRef<number>(0);
  const maxStreakRef = useRef<number>(0);
  const missesRef = useRef<number>(0);
  const handledCountRef = useRef<number>(0);
  const kbCountRef = useRef<number>(0);
  const solvedTypesRef = useRef<Set<IssueType>>(new Set());
  const nextCardIdRef = useRef<number>(1);
  const nextToastIdRef = useRef<number>(1);
  const startTimeRef = useRef<number>(0);
  const lastSpawnRef = useRef<number>(0);
  const lastSecondShownRef = useRef<number>(GAME_DURATION_SECONDS);
  const hitStopUntilRef = useRef<number>(0);
  const focusedIdRef = useRef<number | null>(null);
  const finishHandledRef = useRef<boolean>(false);

  const pushToast = useCallback((toast: Omit<FeedbackToast, 'id'>) => {
    const tid = nextToastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id: tid }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== tid));
    }, 780);
  }, []);

  const spawnBurst = useCallback(
    (xRatio: number, yRatio: number, color: string, count = 14) => {
      if (prefersReducedMotion) return;
      const stage = stageRef.current;
      if (!stage) return;
      const w = stage.clientWidth || 640;
      const h = stage.clientHeight || 460;
      const cx = xRatio * w;
      const cy = Math.max(24, Math.min(h - 24, yRatio * h));
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = 55 + Math.random() * 140;
        particlesRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 30,
          radius: 2.5 + Math.random() * 4,
          color: i % 3 === 0 ? '#F5C86B' : color,
          life: 0,
          maxLife: 0.48 + Math.random() * 0.28,
        });
      }
    },
    [prefersReducedMotion]
  );

  const finishRound = useCallback(() => {
    if (finishHandledRef.current) return;
    finishHandledRef.current = true;
    phaseRef.current = 'ended';
    setPhase('ended');
    setTimeLeft(0);
    planesRef.current = [];
    setPlanes([]);
    setFocusedId(null);
    focusedIdRef.current = null;

    const finalScore = scoreRef.current;
    const saved = saveBestScore(SIGNAL_STORM_BEST_KEY, finalScore, safeStorage());
    setBestScore(saved);
    const meta: GameCompletionMeta = {
      misses: missesRef.current,
      completed: true,
      handledCount: handledCountRef.current,
    };
    setIsPerfectEnd(isPerfectGameRun(meta));
    const bonus = onComplete(finalScore, meta);
    setLastBonusGained(bonus);
  }, [onComplete]);

  const syncFocusedPlane = useCallback(() => {
    const list = planesRef.current;
    if (list.length === 0) {
      focusedIdRef.current = null;
      setFocusedId(null);
      return;
    }
    const existing = list.find((p) => p.card.id === focusedIdRef.current);
    if (existing) return;
    // Focus lowest (closest to bottom gates) paper plane
    const lowest = list.reduce((best, item) => (item.yRatio > best.yRatio ? item : best), list[0]);
    focusedIdRef.current = lowest.card.id;
    setFocusedId(lowest.card.id);
  }, []);

  const routeActivePlane = useCallback(
    (action: GateAction) => {
      if (phaseRef.current !== 'playing') return;
      const list = planesRef.current;
      if (list.length === 0) return;

      setActiveGatePulse(action);
      window.setTimeout(() => setActiveGatePulse((curr) => (curr === action ? null : curr)), 180);

      let target = list.find((p) => p.card.id === focusedIdRef.current);
      if (!target) {
        target = list.reduce((best, item) => (item.yRatio > best.yRatio ? item : best), list[0]);
      }
      if (!target) return;

      const evalRes = evaluateSignalMove(
        target.card,
        action,
        streakRef.current,
        solvedTypesRef.current
      );

      planesRef.current = list.filter((p) => p.card.id !== target!.card.id);
      setPlanes([...planesRef.current]);
      planeDomRefs.current.delete(target.card.id);

      streakRef.current = evalRes.nextStreak;
      setStreak(evalRes.nextStreak);
      if (evalRes.nextStreak > maxStreakRef.current) {
        maxStreakRef.current = evalRes.nextStreak;
        setMaxStreak(evalRes.nextStreak);
      }

      if (evalRes.isCorrect) {
        handledCountRef.current += 1;
        scoreRef.current += evalRes.pointsAwarded;
        setScore(scoreRef.current);
        setScorePopTick((t) => t + 1);
        hitStopUntilRef.current = performance.now() + GAME_JUICE.hitStopMs;
        driftAudio.playComboCatch(evalRes.nextStreak, evalRes.kbBonusAwarded > 0);
        setGlowGate({ action, tone: 'good' });
        window.setTimeout(
          () => setGlowGate((curr) => (curr?.action === action ? null : curr)),
          260
        );
        solvedTypesRef.current = evalRes.nextSolvedTypes;
        setSolvedSnapshot(new Set(evalRes.nextSolvedTypes));
        if (evalRes.kbBonusAwarded > 0) {
          kbCountRef.current += 1;
          setKbBonuses(kbCountRef.current);
        }
        spawnBurst(
          target.laneXRatio,
          Math.max(0.18, target.yRatio),
          GATE_COLORS[action],
          GAME_JUICE.catchParticleCount
        );
        pushToast({
          label: `+${evalRes.pointsAwarded}`,
          sublabel:
            evalRes.kbBonusAwarded > 0
              ? `KB +${evalRes.kbBonusAwarded}`
              : evalRes.nextStreak >= 3
              ? `${evalRes.nextStreak}× streak`
              : action,
          tone:
            evalRes.kbBonusAwarded > 0
              ? 'gold'
              : action === 'SOLVE'
              ? 'mint'
              : action === 'NORMALIZE'
              ? 'lavender'
              : 'coral',
          xPercent: target.laneXRatio * 100,
          yPercent: Math.max(16, Math.min(72, target.yRatio * 100)),
        });
      } else {
        missesRef.current += 1;
        setMisses(missesRef.current);
        setShakeTick((t) => t + 1);
        driftAudio.playGameMiss();
        setGlowGate({ action, tone: 'miss' });
        window.setTimeout(
          () => setGlowGate((curr) => (curr?.action === action ? null : curr)),
          220
        );
        pushToast({
          label: `Use ${evalRes.correctGate}`,
          tone: 'miss',
          xPercent: target.laneXRatio * 100,
          yPercent: Math.max(18, Math.min(72, target.yRatio * 100)),
        });
      }

      syncFocusedPlane();
    },
    [pushToast, spawnBurst, syncFocusedPlane]
  );

  const startGame = useCallback(() => {
    finishHandledRef.current = false;
    scoreRef.current = 0;
    streakRef.current = 0;
    maxStreakRef.current = 0;
    missesRef.current = 0;
    handledCountRef.current = 0;
    kbCountRef.current = 0;
    solvedTypesRef.current = new Set();
    planesRef.current = [];
    particlesRef.current = [];
    planeDomRefs.current.clear();
    nextCardIdRef.current = 1;
    lastSecondShownRef.current = GAME_DURATION_SECONDS;

    const now = performance.now();
    startTimeRef.current = now;
    lastSpawnRef.current = now - 2500; // Spawn first plane immediately

    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setMisses(0);
    setIsPerfectEnd(false);
    setKbBonuses(0);
    setLastBonusGained(0);
    setTimeLeft(GAME_DURATION_SECONDS);
    setSolvedSnapshot(new Set());
    setToasts([]);
    setPlanes([]);
    setFocusedId(null);
    focusedIdRef.current = null;
    phaseRef.current = 'playing';
    setPhase('playing');
  }, []);

  // Keyboard shortcuts during play (1/2/3, A/S/D, Arrow keys) and R on end
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || document.querySelector('dialog[open]')) {
        return;
      }

      if (phaseRef.current === 'playing') {
        const key = event.key.toLowerCase();
        if (key === 'escape') {
          event.preventDefault();
          event.stopPropagation();
          phaseRef.current = 'idle';
          setPhase('idle');
          planesRef.current = [];
          setPlanes([]);
          setFocusedId(null);
          focusedIdRef.current = null;
          setTimeLeft(GAME_DURATION_SECONDS);
          return;
        }
        if (key === '1' || key === 'a' || key === 'arrowleft') {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation();
          routeActivePlane('SOLVE');
        } else if (key === '2' || key === 's' || key === 'arrowdown') {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation();
          routeActivePlane('NORMALIZE');
        } else if (key === '3' || key === 'd' || key === 'arrowright') {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation();
          routeActivePlane('ESCALATE');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [routeActivePlane]);

  // 60fps canvas + hardware-accelerated plane motion loop (no per-frame React reconciles)
  useEffect(() => {
    let rafId = 0;
    let prevTime = performance.now();

    const resizeCanvas = () => {
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (!canvas || !stage) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = stage.clientWidth || 640;
      const h = stage.clientHeight || 460;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      const canvas = canvasRef.current;
      const stage = stageRef.current;
      const w = stage?.clientWidth || 640;
      const h = stage?.clientHeight || 460;

      // Update game simulation when actively playing
      if (phaseRef.current === 'playing') {
        const elapsedMs = now - startTimeRef.current;
        const elapsedSec = elapsedMs / 1000;
        const remainingSec = Math.max(0, Math.ceil(GAME_DURATION_SECONDS - elapsedSec));

        if (remainingSec !== lastSecondShownRef.current) {
          lastSecondShownRef.current = remainingSec;
          setTimeLeft(remainingSec);
        }

        if (elapsedSec >= GAME_DURATION_SECONDS) {
          finishRound();
        } else {
          // Spawn new paper plane in an open lane with a fresh headline
          const spawnInterval = getSignalSpawnIntervalMs(elapsedSec);
          if (now - lastSpawnRef.current >= spawnInterval && planesRef.current.length < 4) {
            lastSpawnRef.current = now;
            const activeHeadlines = new Set(planesRef.current.map((p) => p.card.headline));
            const card = generateSignalCard(nextCardIdRef.current++, Math.random, activeHeadlines);
            const lanes = [0.24, 0.5, 0.76];
            const busyTop = planesRef.current
              .filter((p) => p.yRatio < 0.34)
              .map((p) => p.laneXRatio);
            const openLanes = lanes.filter((lx) => busyTop.every((bx) => Math.abs(bx - lx) > 0.16));
            const lanePool = openLanes.length > 0 ? openLanes : lanes;
            const laneBase = lanePool[Math.floor(Math.random() * lanePool.length)] ?? 0.5;
            const laneJitter = (Math.random() - 0.5) * 0.04;
            const newPlane: ActivePlane = {
              card,
              laneXRatio: Math.max(0.22, Math.min(0.78, laneBase + laneJitter)),
              yRatio: -0.11,
              fallDurationMs: getSignalFallDurationMs(elapsedSec),
              swayPhase: Math.random() * Math.PI * 2,
              swayAmp: prefersReducedMotion ? 0 : w < 420 ? 4 : 10,
            };
            planesRef.current = [...planesRef.current, newPlane];
            setPlanes([...planesRef.current]);
            if (focusedIdRef.current === null) {
              focusedIdRef.current = newPlane.card.id;
              setFocusedId(newPlane.card.id);
            }
          }

          // Advance falling planes via direct DOM transform clamped strictly inside stage width
          const inHitStop = now < hitStopUntilRef.current;
          const expired: ActivePlane[] = [];
          if (!inHitStop) {
            for (const plane of planesRef.current) {
              plane.yRatio += (dt * 1000) / plane.fallDurationMs;
              if (plane.yRatio >= 0.98) {
                expired.push(plane);
              } else {
                const el = planeDomRefs.current.get(plane.card.id);
                if (el) {
                  const swayX = Math.sin(now * 0.0022 + plane.swayPhase) * plane.swayAmp;
                  const tiltDeg = prefersReducedMotion
                    ? 0
                    : Math.cos(now * 0.0022 + plane.swayPhase) * 3;
                  const halfW = (el.offsetWidth || (w < 460 ? 156 : 196)) / 2 + 8;
                  const rawX = plane.laneXRatio * w + swayX;
                  const pxX = Math.max(halfW, Math.min(w - halfW, rawX));
                  const pxY = plane.yRatio * h;
                  el.style.transform = `translate3d(${pxX.toFixed(1)}px, ${pxY.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${tiltDeg.toFixed(2)}deg)`;
                }
              }
            }
          }

          if (expired.length > 0) {
            const expiredIds = new Set(expired.map((p) => p.card.id));
            planesRef.current = planesRef.current.filter((p) => !expiredIds.has(p.card.id));
            for (const p of expired) {
              planeDomRefs.current.delete(p.card.id);
            }
            missesRef.current += expired.length;
            setMisses(missesRef.current);
            streakRef.current = 0;
            setStreak(0);
            setShakeTick((t) => t + 1);
            driftAudio.playGameMiss();
            setPlanes([...planesRef.current]);
            pushToast({
              label: 'SLA missed',
              tone: 'miss',
              xPercent: expired[0].laneXRatio * 100,
              yPercent: 72,
            });
            syncFocusedPlane();
          }
        }
      }

      // Draw soft pastel sky & VFX on 2D canvas
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          const sky = ctx.createLinearGradient(0, 0, 0, h);
          sky.addColorStop(0, '#EAF2FF');
          sky.addColorStop(0.54, '#F6E7F2');
          sky.addColorStop(1, '#FFE9D6');
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, w, h);

          // Drifting translucent cloud puffs
          const cloudDrift = prefersReducedMotion ? 0 : now * 0.009;
          ctx.fillStyle = 'rgba(251, 250, 247, 0.56)';
          for (let i = 0; i < 4; i += 1) {
            const cx = ((i * w * 0.34 + cloudDrift * (0.4 + i * 0.14)) % (w + 180)) - 90;
            const cy = 62 + i * 82;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 74 + (i % 2) * 26, 22, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          // Three subtle glide lane guides pointing down to SOLVE / NORMALIZE / ESCALATE
          ctx.save();
          ctx.setLineDash([5, 9]);
          ctx.strokeStyle = 'rgba(35, 40, 59, 0.10)';
          ctx.lineWidth = 1.2;
          for (const ratio of [1 / 3, 2 / 3]) {
            ctx.beginPath();
            ctx.moveTo(w * ratio, 16);
            ctx.lineTo(w * ratio, h - 18);
            ctx.stroke();
          }
          ctx.restore();

          // Soft paper-plane airflow tails
          if (!prefersReducedMotion && phaseRef.current === 'playing') {
            for (const plane of planesRef.current) {
              const swayX = Math.sin(now * 0.0022 + plane.swayPhase) * plane.swayAmp;
              const px = plane.laneXRatio * w + swayX;
              const py = plane.yRatio * h;
              const trailGrad = ctx.createLinearGradient(px, py - 70, px, py);
              trailGrad.addColorStop(0, 'rgba(251,250,247,0)');
              trailGrad.addColorStop(1, 'rgba(251,250,247,0.72)');
              ctx.strokeStyle = trailGrad;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(px - 6, py - 68);
              ctx.lineTo(px, py - 10);
              ctx.stroke();
            }
          }

          // Spring burst particles
          const alive: BurstParticle[] = [];
          for (const pt of particlesRef.current) {
            pt.life += dt;
            if (pt.life < pt.maxLife) {
              pt.x += pt.vx * dt;
              pt.y += pt.vy * dt;
              pt.vy += 210 * dt;
              const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
              ctx.globalAlpha = alpha;
              ctx.fillStyle = pt.color;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, pt.radius * (0.6 + 0.4 * alpha), 0, Math.PI * 2);
              ctx.fill();
              alive.push(pt);
            }
          }
          ctx.globalAlpha = 1;
          particlesRef.current = alive;
        }
      }

      if (
        !document.hidden &&
        isInView &&
        (phaseRef.current === 'playing' || particlesRef.current.length > 0)
      ) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        rafId = 0;
      }
    };

    let isInView = true;
    const kickLoop = () => {
      if (rafId !== 0) return;
      if (document.hidden || !isInView) return;
      prevTime = performance.now();
      rafId = window.requestAnimationFrame(frame);
    };

    let io: IntersectionObserver | null = null;
    if (stageRef.current && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          isInView = entries.some((e) => e.isIntersecting);
          if (isInView) kickLoop();
        },
        { threshold: 0.05 }
      );
      io.observe(stageRef.current);
    }

    const onVisibility = () => {
      if (!document.hidden && isInView) kickLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Paint initial static pastel sky immediately, then loop only while playing/particles active
    frame(performance.now());
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [finishRound, phase, prefersReducedMotion, pushToast, syncFocusedPlane]);

  return (
    <article
      id={id}
      data-testid="game-signal-storm"
      data-phase={phase}
      className="rounded-[30px] bg-[#FBFAF7]/92 p-5 ring-1 ring-[#23283B]/10 sm:p-7"
    >
      {/* Top Bar: Title, Live Readouts, Always-Visible Skip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#23283B]/10 pb-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#7FD8BE]/35 text-[#23283B]"
          >
            <Send className="h-4 w-4" />
          </span>
          <div>
            <p className="font-mono-label text-[10px] tracking-[0.14em] text-[#23283B]/72">
              Game 01 · 30s
            </p>
            <h3 className="font-display text-lg font-bold tracking-[-0.02em] text-[#23283B] sm:text-xl">
              Signal Storm
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <div className="flex flex-wrap items-center gap-3 font-mono-label text-xs text-[#23283B]/80 sm:gap-4">
            <span>
              <strong
                key={`ss-score-${scorePopTick}`}
                className={`inline-block text-[#23283B] ${
                  scorePopTick > 0 && !prefersReducedMotion ? 'animate-score-pop' : ''
                }`}
              >
                {score}
              </strong>{' '}
              pts
            </span>
            <span
              data-testid="signal-storm-streak"
              aria-label={`Streak ${streak}, combo multiplier ${formatComboMultiplier(streak)}`}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] transition-colors ${
                streak >= 3
                  ? 'bg-[#F5C86B]/55 text-[#23283B] ring-1 ring-[#F5C86B]'
                  : streak >= 1
                  ? 'bg-[#FF7A59]/18 text-[#23283B]'
                  : 'text-[#23283B]/74'
              }`}
            >
              <Flame
                className={`h-3.5 w-3.5 ${
                  streak >= 2 ? 'text-[#c24222]' : 'text-[#23283B]/65'
                }`}
                aria-hidden="true"
              />
              <strong className="text-[#23283B]">{streak}</strong>
              <span className="text-[#23283B]/76">· {formatComboMultiplier(streak)}</span>
            </span>
            <span className={timeLeft <= 6 && phase === 'playing' ? 'font-bold text-[#c24222]' : ''}>
              {timeLeft}s
            </span>
            <span className="hidden text-[#23283B]/72 sm:inline">Best {bestScore}</span>
          </div>

          <div className="flex items-center gap-2">
            {phase === 'playing' && (
              <button
                type="button"
                onClick={startGame}
                aria-label="Restart Signal Storm"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#EAF2FF] px-3 text-xs font-medium text-[#23283B] transition-colors hover:bg-[#dce8fc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Retry</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSkip}
              data-testid="skip-signal-storm"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-xs font-medium text-[#23283B]/72 ring-1 ring-[#23283B]/14 transition-colors hover:bg-[#23283B]/5 hover:text-[#23283B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
            >
              <span>Skip</span>
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Playfield */}
      <div
        key={shakeTick}
        className={`relative mt-4 overflow-hidden rounded-[22px] ring-1 ring-[#23283B]/10 ${
          shakeTick > 0 && !prefersReducedMotion ? 'animate-arcade-shake' : ''
        }`}
      >
        <div
          ref={stageRef}
          className="relative h-[360px] w-full select-none overflow-hidden sm:h-[380px]"
        >
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="absolute inset-0 h-full w-full"
          />

          {/* Falling paper plane DOM nodes synced at 60fps via transform refs */}
          {phase === 'playing' &&
            planes.map((plane) => {
              const isFocused = plane.card.id === focusedId;
              const isRepeatKb =
                plane.card.correctGate === 'SOLVE' &&
                solvedSnapshot.has(plane.card.issueType);

              return (
                <button
                  key={plane.card.id}
                  ref={(el) => {
                    if (el) {
                      planeDomRefs.current.set(plane.card.id, el);
                    } else {
                      planeDomRefs.current.delete(plane.card.id);
                    }
                  }}
                  type="button"
                  onClick={() => {
                    focusedIdRef.current = plane.card.id;
                    setFocusedId(plane.card.id);
                  }}
                  style={{
                    left: 0,
                    top: 0,
                    willChange: 'transform',
                    transform: `translate3d(${(plane.laneXRatio * 100).toFixed(1)}%, -60px, 0) translate(-50%, -50%)`,
                  }}
                  className={`absolute z-10 w-[156px] cursor-pointer rounded-2xl bg-[#FBFAF7] px-2.5 py-2 text-left transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B] sm:w-[192px] sm:px-3.5 sm:py-2.5 ${
                    isFocused
                      ? 'z-20 shadow-[0_14px_28px_-14px_rgba(35,40,59,0.34)] ring-2 ring-[#23283B]'
                      : 'shadow-[0_8px_18px_-12px_rgba(35,40,59,0.22)] ring-1 ring-[#23283B]/14'
                  }`}
                >
                  {/* Folded paper-plane corner tab */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-px -top-px h-4 w-4 rounded-bl-lg rounded-tr-2xl bg-[#DDE7F5]"
                  />
                  <div className="flex items-center justify-between gap-1.5 pr-3">
                    <span className="font-mono-label text-[9px] font-bold uppercase tracking-[0.1em] text-[#23283B]/72">
                      {plane.card.issueType}
                    </span>
                    {isRepeatKb && (
                      <span className="font-mono-label rounded-full bg-[#F5C86B]/55 px-1.5 py-0.5 text-[8px] font-bold text-[#23283B]">
                        KB +8
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs font-semibold leading-snug text-[#23283B] sm:text-[13px]">
                    {plane.card.headline}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {plane.card.flags.map((flag) => {
                      const isUrgent = flag === 'High impact' || flag === 'SLA risk';
                      const isCross = flag.includes('↔') || flag === 'ServiceNow' || flag === 'Salesforce' || flag === 'SAP';
                      return (
                        <span
                          key={flag}
                          className={`rounded-md px-1.5 py-0.5 text-[9px] font-medium leading-tight text-[#23283B] ${
                            isUrgent
                              ? 'bg-[#FF7A59]/32'
                              : isCross
                              ? 'bg-[#A78BFA]/28'
                              : 'bg-[#7FD8BE]/36'
                          }`}
                        >
                          {flag}
                        </span>
                      );
                    })}
                  </div>
                </button>
              );
            })}

          {/* Spring score / KB feedback toasts */}
          <AnimatePresence>
            {toasts.map((toast) => (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, scale: 0.7, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: -18 }}
                exit={{ opacity: 0, y: -38 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                style={{ left: `${toast.xPercent}%`, top: `${toast.yPercent}%` }}
                className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 text-center"
              >
                <span
                  className={`font-mono-label inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold text-[#23283B] shadow-sm ring-1 ring-[#23283B]/10 ${
                    toast.tone === 'gold'
                      ? 'bg-[#F5C86B]'
                      : toast.tone === 'mint'
                      ? 'bg-[#7FD8BE]'
                      : toast.tone === 'lavender'
                      ? 'bg-[#D5C9FC]'
                      : toast.tone === 'coral'
                      ? 'bg-[#FF7A59]'
                      : 'bg-[#FBFAF7]'
                  }`}
                >
                  {toast.label}
                  {toast.sublabel && <span className="opacity-85">· {toast.sublabel}</span>}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Start Overlay */}
          {phase === 'idle' && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#FBFAF7]/82 px-6 text-center"
            >
              <span className="font-mono-label text-[10px] tracking-[0.14em] text-[#23283B]/72">
                Best {bestScore} pts · +15 Lumen on finish
              </span>
              <h4 className="font-display mt-2 text-2xl font-bold tracking-[-0.02em] text-[#23283B]">
                Signal Storm
              </h4>
              <p className="mt-2.5 max-w-[46ch] text-xs leading-relaxed text-[#23283B]/80 sm:text-sm">
                Known SOP → <strong>SOLVE</strong> · crosses ServiceNow/Salesforce/SAP →{' '}
                <strong>NORMALIZE</strong> · high impact/SLA → <strong>ESCALATE</strong>.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={startGame}
                  data-testid="start-signal-storm"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#FF7A59] px-7 py-2.5 text-sm font-semibold text-[#23283B] transition-colors hover:bg-[#f26846] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
                >
                  <span>Play 30s</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-3 text-[11px] text-[#23283B]/72">
                Keys 1 / 2 / 3 · A / S / D · ← / ↓ / → · or tap gates below
              </p>
            </motion.div>
          )}

          {/* End Overlay */}
          {phase === 'ended' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              data-testid="signal-storm-end-card"
              data-perfect={isPerfectEnd ? 'true' : 'false'}
              className={`absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#FBFAF7]/94 px-6 text-center ${
                isPerfectEnd ? 'ring-2 ring-inset ring-[#F5C86B]' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="font-mono-label inline-flex items-center gap-1.5 rounded-full bg-[#F5C86B]/55 px-3 py-1 text-[11px] font-bold text-[#23283B]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {lastBonusGained > 0
                    ? `+${lastBonusGained} Lumen added`
                    : lumenAwarded
                    ? 'Lumen collected (+15)'
                    : '+15 Lumen'}
                </span>
                {isPerfectEnd && (
                  <span
                    data-testid="signal-storm-perfect-run"
                    className="font-mono-label inline-flex items-center gap-1 rounded-full bg-[#7FD8BE]/55 px-3 py-1 text-[11px] font-bold text-[#23283B] ring-1 ring-[#23283B]/15"
                  >
                    <Flame className="h-3.5 w-3.5 text-[#23283B]" aria-hidden="true" />
                    Perfect run · 0 misses
                  </span>
                )}
              </div>
              <p className="font-display mt-4 max-w-[30ch] text-lg font-bold leading-snug tracking-[-0.02em] text-[#23283B] sm:text-xl">
                {SIGNAL_STORM_END_COPY}
              </p>
              {isPerfectEnd && (
                <p className="mt-1.5 font-mono-label text-[11px] text-[#23283B]/78">
                  Zero misses across 30s. Perfect Route earned.
                </p>
              )}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-4 font-mono-label text-xs text-[#23283B]/78 sm:gap-5">
                <span>
                  Score <strong className="text-[#23283B]">{score}</strong>
                </span>
                <span>
                  Best <strong className="text-[#23283B]">{bestScore}</strong>
                </span>
                <span>
                  Max streak <strong className="text-[#23283B]">{maxStreak}×</strong>
                </span>
                <span>
                  Misses <strong className="text-[#23283B]">{misses}</strong>
                </span>
                <span>
                  KB bonus <strong className="text-[#23283B]">{kbBonuses}</strong>
                </span>
              </div>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={startGame}
                  data-testid="retry-signal-storm"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#23283B] px-5 py-2 text-xs font-semibold text-[#FBFAF7] transition-opacity hover:opacity-88 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B] sm:text-sm"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  onClick={onSkip}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#FF7A59] px-5 py-2 text-xs font-semibold text-[#23283B] transition-colors hover:bg-[#f26846] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B] sm:text-sm"
                >
                  <span>Next: Schema Guardian</span>
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}
        </div>

        {/* Three Tactile Sorting Gates */}
        <div className="grid min-h-[76px] grid-cols-3 items-center gap-2 border-t border-[#23283B]/10 bg-[#FBFAF7] p-2.5 sm:gap-3 sm:p-3">
          {GATE_LANES.map((gate) => {
            const isPulsed = activeGatePulse === gate.action;
            const isGoodGlow = glowGate?.action === gate.action && glowGate.tone === 'good';
            const isMissGlow = glowGate?.action === gate.action && glowGate.tone === 'miss';
            return (
              <motion.button
                key={gate.action}
                type="button"
                disabled={phase !== 'playing'}
                onClick={() => routeActivePlane(gate.action)}
                whileTap={{ scale: 0.96 }}
                animate={{ scale: isPulsed ? 0.95 : 1 }}
                transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                data-testid={`gate-${gate.action.toLowerCase()}`}
                data-glow={isGoodGlow ? 'good' : isMissGlow ? 'miss' : 'none'}
                style={
                  isGoodGlow
                    ? {
                        boxShadow: `0 0 0 2px #F5C86B, 0 0 22px 4px ${GATE_COLORS[gate.action]}`,
                      }
                    : isMissGlow
                    ? {
                        boxShadow: '0 0 0 2px #23283B, 0 0 18px 2px rgba(255, 122, 89, 0.55)',
                      }
                    : undefined
                }
                className={`flex min-h-[54px] touch-manipulation flex-col items-center justify-center rounded-2xl px-2 py-2 text-[#23283B] transition-[background-color,box-shadow] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B] disabled:cursor-not-allowed disabled:opacity-55 ${gate.bg} ${gate.hover}`}
              >
                <span className="font-mono-label text-[11px] font-bold tracking-[0.06em] sm:text-xs">
                  {gate.label}
                </span>
                <span className="font-mono-label mt-0.5 text-[9px] text-[#23283B]/74">
                  {gate.keyHint}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Required Honesty Caption */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#23283B]/72">
        <span>{GAME_FUN_CAPTION}</span>
        <span className="font-mono-label sm:hidden">Best {bestScore}</span>
      </div>
    </article>
  );
}
