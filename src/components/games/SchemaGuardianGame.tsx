import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  Flame,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  GAME_DURATION_SECONDS,
  GAME_FUN_CAPTION,
  MAX_SCHEMA_MISSES,
  SCHEMA_GUARDIAN_BEST_KEY,
  SCHEMA_GUARDIAN_END_COPY,
  evaluateClaimCrossGate,
  evaluateClaimTap,
  formatComboMultiplier,
  generateClaimBlob,
  getSchemaDriftDurationMs,
  getSchemaSpawnIntervalMs,
  isPerfectGameRun,
  readBestScore,
  saveBestScore,
  type ClaimBlobData,
  type GameCompletionMeta,
} from '../../utils/games';
import { GAME_JUICE } from '../../utils/cinematics';
import { driftAudio } from '../../utils/audio';

interface SchemaGuardianGameProps {
  id?: string;
  lumenAwarded: boolean;
  onComplete: (score: number, meta?: GameCompletionMeta) => number;
  onSkip: () => void;
}

type GamePhase = 'idle' | 'playing' | 'ended';

interface ActiveBlob {
  data: ClaimBlobData;
  laneXRatio: number;
  yRatio: number; // -0.10 .. 0.90 (gate at 0.87)
  driftDurationMs: number;
  wobblePhase: number;
  wobbleAmp: number;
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
  tone: 'mint' | 'gold' | 'miss';
  xPercent: number;
  yPercent: number;
}

const GATE_Y_RATIO = 0.86;

function safeStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function SchemaGuardianGame({
  id = 'game-schema-guardian',
  lumenAwarded,
  onComplete,
  onSkip,
}: SchemaGuardianGameProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [phase, setPhase] = useState<GamePhase>('idle');
  const [timeLeft, setTimeLeft] = useState<number>(GAME_DURATION_SECONDS);
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(() =>
    readBestScore(SCHEMA_GUARDIAN_BEST_KEY, safeStorage())
  );
  const [streak, setStreak] = useState<number>(0);
  const [misses, setMisses] = useState<number>(0);
  const [blockedCount, setBlockedCount] = useState<number>(0);
  const [passedCount, setPassedCount] = useState<number>(0);
  const [endReason, setEndReason] = useState<'time' | 'misses'>('time');
  const [isPerfectEnd, setIsPerfectEnd] = useState<boolean>(false);
  const [lastBonusGained, setLastBonusGained] = useState<number>(0);
  const [blobs, setBlobs] = useState<ActiveBlob[]>([]);
  const [focusedId, setFocusedId] = useState<number | null>(null);
  const [shakeTick, setShakeTick] = useState<number>(0);
  const [scorePopTick, setScorePopTick] = useState<number>(0);
  const [gateFlashTone, setGateFlashTone] = useState<'gold' | 'miss' | null>(null);
  const [toasts, setToasts] = useState<FeedbackToast[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const blobDomRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const blobsRef = useRef<ActiveBlob[]>([]);
  const particlesRef = useRef<BurstParticle[]>([]);
  const phaseRef = useRef<GamePhase>('idle');
  const scoreRef = useRef<number>(0);
  const streakRef = useRef<number>(0);
  const missesRef = useRef<number>(0);
  const blockedRef = useRef<number>(0);
  const passedRef = useRef<number>(0);
  const focusedIdRef = useRef<number | null>(null);
  const nextBlobIdRef = useRef<number>(1);
  const nextToastIdRef = useRef<number>(1);
  const startTimeRef = useRef<number>(0);
  const lastSpawnRef = useRef<number>(0);
  const lastSecondShownRef = useRef<number>(GAME_DURATION_SECONDS);
  const hitStopUntilRef = useRef<number>(0);
  const finishHandledRef = useRef<boolean>(false);

  const pushToast = useCallback((toast: Omit<FeedbackToast, 'id'>) => {
    const tid = nextToastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id: tid }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== tid));
    }, 780);
  }, []);

  const spawnBurst = useCallback(
    (xRatio: number, yRatio: number, primary: string, count = 14) => {
      if (prefersReducedMotion) return;
      const stage = stageRef.current;
      if (!stage) return;
      const w = stage.clientWidth || 640;
      const h = stage.clientHeight || 420;
      const cx = xRatio * w;
      const cy = Math.max(24, Math.min(h - 20, yRatio * h));
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 50 + Math.random() * 130;
        particlesRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 20,
          radius: 2.5 + Math.random() * 4.5,
          color: i % 2 === 0 ? primary : '#F5C86B',
          life: 0,
          maxLife: 0.48 + Math.random() * 0.28,
        });
      }
    },
    [prefersReducedMotion]
  );

  const finishRound = useCallback(
    (reason: 'time' | 'misses') => {
      if (finishHandledRef.current) return;
      finishHandledRef.current = true;
      phaseRef.current = 'ended';
      setPhase('ended');
      setEndReason(reason);
      if (reason === 'time') setTimeLeft(0);
      blobsRef.current = [];
      setBlobs([]);
      focusedIdRef.current = null;
      setFocusedId(null);

      const finalScore = scoreRef.current;
      const saved = saveBestScore(SCHEMA_GUARDIAN_BEST_KEY, finalScore, safeStorage());
      setBestScore(saved);
      const meta: GameCompletionMeta = {
        misses: missesRef.current,
        completed: reason === 'time',
        handledCount: blockedRef.current + passedRef.current,
      };
      setIsPerfectEnd(isPerfectGameRun(meta));
      const bonus = onComplete(finalScore, meta);
      setLastBonusGained(bonus);
    },
    [onComplete]
  );

  const syncFocusedBlob = useCallback(() => {
    const list = blobsRef.current;
    if (list.length === 0) {
      focusedIdRef.current = null;
      setFocusedId(null);
      return;
    }
    if (list.some((b) => b.data.id === focusedIdRef.current)) return;
    const closest = list.reduce((best, item) => (item.yRatio > best.yRatio ? item : best), list[0]);
    focusedIdRef.current = closest.data.id;
    setFocusedId(closest.data.id);
  }, []);

  const interceptBlob = useCallback(
    (blobId: number) => {
      if (phaseRef.current !== 'playing') return;
      const target = blobsRef.current.find((b) => b.data.id === blobId);
      if (!target) return;

      const evalRes = evaluateClaimTap(target.data, streakRef.current);
      blobsRef.current = blobsRef.current.filter((b) => b.data.id !== blobId);
      blobDomRefs.current.delete(blobId);
      setBlobs([...blobsRef.current]);

      streakRef.current = evalRes.nextStreak;
      setStreak(evalRes.nextStreak);

      if (evalRes.isGood) {
        scoreRef.current += evalRes.pointsAwarded;
        setScore(scoreRef.current);
        setScorePopTick((t) => t + 1);
        hitStopUntilRef.current = performance.now() + GAME_JUICE.hitStopMs;
        driftAudio.playComboCatch(evalRes.nextStreak, evalRes.nextStreak >= 3);
        setGateFlashTone('gold');
        window.setTimeout(() => setGateFlashTone((c) => (c === 'gold' ? null : c)), 260);
        blockedRef.current += 1;
        setBlockedCount(blockedRef.current);
        spawnBurst(
          target.laneXRatio,
          Math.max(0.14, target.yRatio),
          '#A78BFA',
          GAME_JUICE.catchParticleCount
        );
        pushToast({
          label: `+${evalRes.pointsAwarded} · ${evalRes.feedbackLabel}`,
          tone: 'mint',
          xPercent: target.laneXRatio * 100,
          yPercent: Math.max(16, Math.min(72, target.yRatio * 100)),
        });
      } else {
        missesRef.current += 1;
        setMisses(missesRef.current);
        setShakeTick((t) => t + 1);
        driftAudio.playGameMiss();
        setGateFlashTone('miss');
        window.setTimeout(() => setGateFlashTone(null), 260);
        pushToast({
          label: evalRes.feedbackLabel,
          tone: 'miss',
          xPercent: target.laneXRatio * 100,
          yPercent: Math.max(16, Math.min(72, target.yRatio * 100)),
        });
        if (missesRef.current >= MAX_SCHEMA_MISSES) {
          finishRound('misses');
          return;
        }
      }

      syncFocusedBlob();
    },
    [finishRound, pushToast, spawnBurst, syncFocusedBlob]
  );

  const cycleFocus = useCallback((dir: 1 | -1) => {
    const list = blobsRef.current;
    if (list.length === 0) return;
    const sorted = [...list].sort((a, b) => a.laneXRatio - b.laneXRatio);
    const currentIdx = sorted.findIndex((b) => b.data.id === focusedIdRef.current);
    const nextIdx =
      currentIdx === -1 ? 0 : (currentIdx + dir + sorted.length) % sorted.length;
    const nextBlob = sorted[nextIdx];
    focusedIdRef.current = nextBlob.data.id;
    setFocusedId(nextBlob.data.id);
  }, []);

  const startGame = useCallback(() => {
    finishHandledRef.current = false;
    scoreRef.current = 0;
    streakRef.current = 0;
    missesRef.current = 0;
    blockedRef.current = 0;
    passedRef.current = 0;
    blobsRef.current = [];
    particlesRef.current = [];
    blobDomRefs.current.clear();
    nextBlobIdRef.current = 1;
    lastSecondShownRef.current = GAME_DURATION_SECONDS;

    const now = performance.now();
    startTimeRef.current = now;
    lastSpawnRef.current = now - 2500;

    setScore(0);
    setStreak(0);
    setMisses(0);
    setBlockedCount(0);
    setPassedCount(0);
    setIsPerfectEnd(false);
    setLastBonusGained(0);
    setTimeLeft(GAME_DURATION_SECONDS);
    setToasts([]);
    setBlobs([]);
    setGateFlashTone(null);
    focusedIdRef.current = null;
    setFocusedId(null);
    phaseRef.current = 'playing';
    setPhase('playing');
  }, []);

  // Keyboard support: arrows cycle focus across drifting blobs, Space/X/Enter blocks focused blob
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || document.querySelector('dialog[open]')) {
        return;
      }
      if (phaseRef.current !== 'playing') return;

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        phaseRef.current = 'idle';
        setPhase('idle');
        blobsRef.current = [];
        setBlobs([]);
        focusedIdRef.current = null;
        setFocusedId(null);
        setTimeLeft(GAME_DURATION_SECONDS);
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        cycleFocus(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        cycleFocus(1);
      } else if (event.key.toLowerCase() === 'x' || (event.key === ' ' && focusedIdRef.current !== null)) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        if (focusedIdRef.current !== null) {
          interceptBlob(focusedIdRef.current);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [cycleFocus, interceptBlob]);

  // 60fps canvas + organic claim blob motion loop
  useEffect(() => {
    let rafId = 0;
    let prevTime = performance.now();

    const resizeCanvas = () => {
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (!canvas || !stage) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = stage.clientWidth || 640;
      const h = stage.clientHeight || 420;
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
      const h = stage?.clientHeight || 420;

      if (phaseRef.current === 'playing') {
        const elapsedSec = (now - startTimeRef.current) / 1000;
        const remainingSec = Math.max(0, Math.ceil(GAME_DURATION_SECONDS - elapsedSec));

        if (remainingSec !== lastSecondShownRef.current) {
          lastSecondShownRef.current = remainingSec;
          setTimeLeft(remainingSec);
        }

        if (elapsedSec >= GAME_DURATION_SECONDS) {
          finishRound('time');
        } else {
          const spawnInterval = getSchemaSpawnIntervalMs(elapsedSec);
          if (now - lastSpawnRef.current >= spawnInterval && blobsRef.current.length < 4) {
            lastSpawnRef.current = now;
            const data = generateClaimBlob(nextBlobIdRef.current++);
            const lanes = [0.22, 0.5, 0.78];
            const occupied = blobsRef.current
              .filter((b) => b.yRatio < 0.28)
              .map((b) => b.laneXRatio);
            const openLanes = lanes.filter((lx) => occupied.every((ox) => Math.abs(ox - lx) > 0.16));
            const pool = openLanes.length > 0 ? openLanes : lanes;
            const laneBase = pool[Math.floor(Math.random() * pool.length)] ?? 0.5;
            const newBlob: ActiveBlob = {
              data,
              laneXRatio: Math.max(0.2, Math.min(0.8, laneBase + (Math.random() - 0.5) * 0.04)),
              yRatio: -0.09,
              driftDurationMs: getSchemaDriftDurationMs(elapsedSec),
              wobblePhase: Math.random() * Math.PI * 2,
              wobbleAmp: prefersReducedMotion ? 0 : w < 420 ? 4 : 8,
            };
            blobsRef.current = [...blobsRef.current, newBlob];
            setBlobs([...blobsRef.current]);
            if (focusedIdRef.current === null) {
              focusedIdRef.current = newBlob.data.id;
              setFocusedId(newBlob.data.id);
            }
          }

          const inHitStop = now < hitStopUntilRef.current;
          const crossed: ActiveBlob[] = [];
          if (!inHitStop) {
            for (const blob of blobsRef.current) {
              blob.yRatio += (dt * 1000) / blob.driftDurationMs;
              if (blob.yRatio >= GATE_Y_RATIO) {
                crossed.push(blob);
              } else {
                const el = blobDomRefs.current.get(blob.data.id);
                if (el) {
                  const swayX = Math.sin(now * 0.002 + blob.wobblePhase) * blob.wobbleAmp;
                  const halfW = (el.offsetWidth || (w < 460 ? 156 : 196)) / 2 + 8;
                  const rawX = blob.laneXRatio * w + swayX;
                  const pxX = Math.max(halfW, Math.min(w - halfW, rawX));
                  const pxY = blob.yRatio * h;
                  el.style.transform = `translate3d(${pxX.toFixed(1)}px, ${pxY.toFixed(1)}px, 0) translate(-50%, -50%)`;
                }
              }
            }
          }

          if (crossed.length > 0) {
            const crossedIds = new Set(crossed.map((b) => b.data.id));
            blobsRef.current = blobsRef.current.filter((b) => !crossedIds.has(b.data.id));
            for (const c of crossed) {
              blobDomRefs.current.delete(c.data.id);
            }
            setBlobs([...blobsRef.current]);

            for (const c of crossed) {
              const res = evaluateClaimCrossGate(c.data, streakRef.current);
              streakRef.current = res.nextStreak;
              setStreak(res.nextStreak);
              if (res.isGood) {
                scoreRef.current += res.pointsAwarded;
                setScore(scoreRef.current);
                setScorePopTick((t) => t + 1);
                hitStopUntilRef.current = performance.now() + GAME_JUICE.hitStopMs;
                driftAudio.playComboCatch(res.nextStreak, true);
                passedRef.current += 1;
                setPassedCount(passedRef.current);
                setGateFlashTone('gold');
                window.setTimeout(() => setGateFlashTone((g) => (g === 'gold' ? null : g)), 260);
                spawnBurst(c.laneXRatio, GATE_Y_RATIO, '#7FD8BE', GAME_JUICE.catchParticleCount);
                pushToast({
                  label: `+${res.pointsAwarded} · ${res.feedbackLabel}`,
                  tone: 'gold',
                  xPercent: c.laneXRatio * 100,
                  yPercent: 78,
                });
              } else {
                missesRef.current += 1;
                setMisses(missesRef.current);
                setShakeTick((t) => t + 1);
                driftAudio.playGameMiss();
                setGateFlashTone('miss');
                window.setTimeout(() => setGateFlashTone(null), 260);
                pushToast({
                  label: res.feedbackLabel,
                  tone: 'miss',
                  xPercent: c.laneXRatio * 100,
                  yPercent: 78,
                });
                if (missesRef.current >= MAX_SCHEMA_MISSES) {
                  finishRound('misses');
                  break;
                }
              }
            }
            syncFocusedBlob();
          }
        }
      }

      // Render pastel atmosphere, soft organic bubble halos & glowing golden gate
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          const sky = ctx.createLinearGradient(0, 0, 0, h);
          sky.addColorStop(0, '#F6E7F2');
          sky.addColorStop(0.55, '#EAF2FF');
          sky.addColorStop(1, '#FFE9D6');
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, w, h);

          // Soft ambient cloud currents
          const drift = prefersReducedMotion ? 0 : now * 0.008;
          ctx.fillStyle = 'rgba(251, 250, 247, 0.5)';
          for (let i = 0; i < 3; i += 1) {
            const cx = ((i * w * 0.45 - drift * 0.5 + w * 4) % (w + 180)) - 90;
            const cy = 78 + i * 95;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 86, 26, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          // Glowing golden Schema Gate along the bottom horizon
          const gateY = h * GATE_Y_RATIO;
          const gateGlow = ctx.createLinearGradient(0, gateY - 46, 0, gateY + 46);
          gateGlow.addColorStop(0, 'rgba(245, 200, 107, 0)');
          gateGlow.addColorStop(0.5, 'rgba(245, 200, 107, 0.42)');
          gateGlow.addColorStop(1, 'rgba(245, 200, 107, 0)');
          ctx.fillStyle = gateGlow;
          ctx.fillRect(0, gateY - 46, w, 92);

          // Gate bar arch
          ctx.save();
          ctx.lineWidth = 4;
          const barGrad = ctx.createLinearGradient(20, gateY, w - 20, gateY);
          barGrad.addColorStop(0, 'rgba(245, 200, 107, 0.25)');
          barGrad.addColorStop(0.5, '#F5C86B');
          barGrad.addColorStop(1, 'rgba(245, 200, 107, 0.25)');
          ctx.strokeStyle = barGrad;
          ctx.beginPath();
          ctx.moveTo(16, gateY);
          ctx.lineTo(w - 16, gateY);
          ctx.stroke();
          ctx.restore();

          // Soft organic bubble aura behind each drifting claim blob
          if (phaseRef.current === 'playing') {
            for (const blob of blobsRef.current) {
              const swayX = Math.sin(now * 0.002 + blob.wobblePhase) * blob.wobbleAmp;
              const bx = blob.laneXRatio * w + swayX;
              const by = blob.yRatio * h;
              const aura = ctx.createRadialGradient(bx, by, 14, bx, by, 92);
              aura.addColorStop(0, 'rgba(251, 250, 247, 0.72)');
              aura.addColorStop(1, 'rgba(251, 250, 247, 0)');
              ctx.fillStyle = aura;
              ctx.beginPath();
              ctx.arc(bx, by, 92, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Particle bursts
          const alive: BurstParticle[] = [];
          for (const pt of particlesRef.current) {
            pt.life += dt;
            if (pt.life < pt.maxLife) {
              pt.x += pt.vx * dt;
              pt.y += pt.vy * dt;
              pt.vy += 180 * dt;
              const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
              ctx.globalAlpha = alpha;
              ctx.fillStyle = pt.color;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, pt.radius * (0.65 + 0.35 * alpha), 0, Math.PI * 2);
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

    frame(performance.now());
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [finishRound, phase, prefersReducedMotion, pushToast, spawnBurst, syncFocusedBlob]);

  return (
    <article
      id={id}
      data-testid="game-schema-guardian"
      data-phase={phase}
      className="rounded-[30px] bg-[#FBFAF7]/92 p-5 ring-1 ring-[#23283B]/10 sm:p-7"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#23283B]/10 pb-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#A78BFA]/30 text-[#23283B]"
          >
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <p className="font-mono-label text-[10px] tracking-[0.14em] text-[#23283B]/72">
              Game 02 · 30s
            </p>
            <h3 className="font-display text-lg font-bold tracking-[-0.02em] text-[#23283B] sm:text-xl">
              Schema Guardian
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          {/* 3-miss indicator pips */}
          <div
            className="flex items-center gap-1.5"
            aria-label={`Misses: ${misses} of ${MAX_SCHEMA_MISSES}`}
          >
            {Array.from({ length: MAX_SCHEMA_MISSES }).map((_, idx) => {
              const remaining = idx < MAX_SCHEMA_MISSES - misses;
              return (
                <span
                  key={idx}
                  className={`h-2.5 w-2.5 rounded-full transition-colors ${
                    remaining
                      ? 'bg-[#7FD8BE] ring-1 ring-[#23283B]/18'
                      : 'bg-[#FF7A59]/25 ring-1 ring-[#FF7A59]/60'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono-label text-xs text-[#23283B]/80 sm:gap-4">
            <span>
              <strong
                key={`sg-score-${scorePopTick}`}
                className={`inline-block text-[#23283B] ${
                  scorePopTick > 0 && !prefersReducedMotion ? 'animate-score-pop' : ''
                }`}
              >
                {score}
              </strong>{' '}
              pts
            </span>
            <span
              data-testid="schema-guardian-streak"
              aria-label={`Streak ${streak}, combo multiplier ${formatComboMultiplier(streak)}`}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] transition-colors ${
                streak >= 3
                  ? 'bg-[#F5C86B]/55 text-[#23283B] ring-1 ring-[#F5C86B]'
                  : streak >= 1
                  ? 'bg-[#A78BFA]/22 text-[#23283B]'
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
                aria-label="Restart Schema Guardian"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#EAF2FF] px-3 text-xs font-medium text-[#23283B] transition-colors hover:bg-[#dce8fc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Retry</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSkip}
              data-testid="skip-schema-guardian"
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

          {/* Glowing gate label along bottom horizon */}
          <div
            aria-hidden="true"
            data-testid="schema-gate-label"
            data-flash={gateFlashTone ?? 'idle'}
            className={`pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center transition-opacity ${
              gateFlashTone
                ? 'opacity-100'
                : 'animate-gate-glow opacity-90'
            }`}
          >
            <span
              style={
                gateFlashTone === 'gold'
                  ? { boxShadow: '0 0 0 2px #F5C86B, 0 0 24px 6px rgba(245, 200, 107, 0.72)' }
                  : gateFlashTone === 'miss'
                  ? { boxShadow: '0 0 0 2px #23283B, 0 0 20px 4px rgba(255, 122, 89, 0.65)' }
                  : undefined
              }
              className={`font-mono-label rounded-full px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#23283B] transition-[background-color,box-shadow] ${
                gateFlashTone === 'miss'
                  ? 'bg-[#FF7A59]/90'
                  : gateFlashTone === 'gold'
                  ? 'bg-[#F5C86B]'
                  : 'bg-[#F5C86B]/85'
              }`}
            >
              Evidence Gate · Valid Claims Pass
            </span>
          </div>

          {/* Drifting organic claim blobs */}
          {phase === 'playing' &&
            blobs.map((blob) => {
              const isFocused = blob.data.id === focusedId;
              return (
                <button
                  key={blob.data.id}
                  ref={(el) => {
                    if (el) {
                      blobDomRefs.current.set(blob.data.id, el);
                    } else {
                      blobDomRefs.current.delete(blob.data.id);
                    }
                  }}
                  type="button"
                  data-testid={`claim-blob-${blob.data.validity.toLowerCase()}`}
                  onClick={() => interceptBlob(blob.data.id)}
                  style={{
                    left: 0,
                    top: 0,
                    willChange: 'transform',
                    transform: `translate3d(${(blob.laneXRatio * 100).toFixed(1)}%, -60px, 0) translate(-50%, -50%)`,
                  }}
                  className={`absolute z-10 w-[156px] cursor-pointer touch-manipulation rounded-[26px] bg-[#FBFAF7] px-3 py-2 text-left transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B] sm:w-[196px] sm:px-3.5 sm:py-2.5 ${
                    isFocused
                      ? 'z-20 shadow-[0_14px_28px_-14px_rgba(35,40,59,0.34)] ring-2 ring-[#23283B]'
                      : 'shadow-[0_10px_20px_-14px_rgba(35,40,59,0.24)] ring-1 ring-[#23283B]/14'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold leading-snug text-[#23283B] sm:text-[13px]">
                      {blob.data.text}
                    </p>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <span className="rounded-full bg-[#EAF2FF] px-2 py-0.5 font-mono-label text-[9px] text-[#23283B]/84">
                      SRC: {blob.data.sourceLabel ?? 'none'}
                    </span>
                    <span className="rounded-full bg-[#F6E7F2] px-2 py-0.5 font-mono-label text-[9px] text-[#23283B]/84">
                      {blob.data.confidenceLabel ?? 'No conf.'}
                    </span>
                  </div>
                </button>
              );
            })}

          {/* Spring score feedback toasts */}
          <AnimatePresence>
            {toasts.map((toast) => (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, scale: 0.72, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: -16 }}
                exit={{ opacity: 0, y: -32 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                style={{ left: `${toast.xPercent}%`, top: `${toast.yPercent}%` }}
                className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2"
              >
                <span
                  className={`font-mono-label whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold text-[#23283B] shadow-sm ring-1 ring-[#23283B]/10 ${
                    toast.tone === 'gold'
                      ? 'bg-[#F5C86B]'
                      : toast.tone === 'mint'
                      ? 'bg-[#7FD8BE]'
                      : 'bg-[#FF7A59]'
                  }`}
                >
                  {toast.label}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Start Overlay */}
          {phase === 'idle' && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#FBFAF7]/84 px-6 text-center"
            >
              <span className="font-mono-label text-[10px] tracking-[0.14em] text-[#23283B]/72">
                Best {bestScore} pts · 3 misses end round · +15 Lumen on finish
              </span>
              <h4 className="font-display mt-2 text-2xl font-bold tracking-[-0.02em] text-[#23283B]">
                Schema Guardian
              </h4>
              <p className="mt-2.5 max-w-[48ch] text-xs leading-relaxed text-[#23283B]/80 sm:text-sm">
                Tap invalid claims (missing source, clashing dates, invented metrics, UNKNOWN as fact) before crossing; let valid claims pass.
              </p>
              <button
                type="button"
                onClick={startGame}
                data-testid="start-schema-guardian"
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#FF7A59] px-7 py-2.5 text-sm font-semibold text-[#23283B] transition-colors hover:bg-[#f26846] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B]"
              >
                <span>Play 30s</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <p className="mt-3 text-[11px] text-[#23283B]/72">
                Tap/click blobs · or ← / → to select and Space / X to block
              </p>
            </motion.div>
          )}

          {/* End Overlay */}
          {phase === 'ended' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              data-testid="schema-guardian-end-card"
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
                    data-testid="schema-guardian-perfect-run"
                    className="font-mono-label inline-flex items-center gap-1 rounded-full bg-[#7FD8BE]/55 px-3 py-1 text-[11px] font-bold text-[#23283B] ring-1 ring-[#23283B]/15"
                  >
                    <Flame className="h-3.5 w-3.5 text-[#23283B]" aria-hidden="true" />
                    Perfect run · 0 misses
                  </span>
                )}
              </div>
              <p className="font-display mt-4 max-w-[28ch] text-lg font-bold leading-snug tracking-[-0.02em] text-[#23283B] sm:text-xl">
                {SCHEMA_GUARDIAN_END_COPY}
              </p>
              <p className="mt-1.5 font-mono-label text-[11px] text-[#23283B]/74">
                {isPerfectEnd
                  ? 'Zero misses across 30s.'
                  : endReason === 'misses'
                  ? '3 misses reached'
                  : '30s completed'}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-5 font-mono-label text-xs text-[#23283B]/78">
                <span>
                  Score <strong className="text-[#23283B]">{score}</strong>
                </span>
                <span>
                  Best <strong className="text-[#23283B]">{bestScore}</strong>
                </span>
                <span>
                  Blocked <strong className="text-[#23283B]">{blockedCount}</strong>
                </span>
                <span>
                  Passed <strong className="text-[#23283B]">{passedCount}</strong>
                </span>
              </div>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={startGame}
                  data-testid="retry-schema-guardian"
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
                  <span>Continue to Act IV</span>
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}
        </div>

        {/* Keyboard & Single-Thumb Intercept Bar */}
        <div className="flex min-h-[76px] flex-wrap items-center justify-between gap-2 border-t border-[#23283B]/10 bg-[#FBFAF7] px-3 py-2.5 sm:px-4">
          <span className="text-[11px] text-[#23283B]/72">
            Tap invalid blobs before the gate · let valid claims cross
          </span>
          <motion.button
            type="button"
            disabled={phase !== 'playing' || focusedId === null}
            onClick={() => focusedIdRef.current !== null && interceptBlob(focusedIdRef.current)}
            whileTap={{ scale: 0.96 }}
            data-testid="block-focused-blob"
            className="inline-flex min-h-[38px] touch-manipulation items-center gap-1.5 rounded-full bg-[#D5C9FC] px-4 py-1.5 font-mono-label text-[11px] font-bold text-[#23283B] transition-colors hover:bg-[#c5b5fa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23283B] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Block focused (Space)</span>
          </motion.button>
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
