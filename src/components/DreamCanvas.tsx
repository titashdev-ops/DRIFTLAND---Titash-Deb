import {
  Component,
  Suspense,
  lazy,
  useEffect,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { getDreamLayerMode, type DreamLayerMode } from '../utils/flight';
const LazyDreamSceneCanvas = lazy(() => import('./three/DreamSceneCanvas'));
const LazyMobileParallaxSky = lazy(() =>
  import('./three/MobileParallaxSky').then((m) => ({
    default: m.MobileParallaxSky,
  }))
);

interface DreamErrorBoundaryProps {
  onError: () => void;
  children: ReactNode;
}

interface DreamErrorBoundaryState {
  hasError: boolean;
}

class DreamErrorBoundary extends Component<DreamErrorBoundaryProps, DreamErrorBoundaryState> {
  state: DreamErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): DreamErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

interface DreamCanvasProps {
  flightProgressRef: React.MutableRefObject<number>;
  highlightedIslandRef: React.MutableRefObject<number>;
  scrollVelocityRef?: React.MutableRefObject<number>;
  hoveredIslandRef?: React.MutableRefObject<number>;
  scrollProgress: number;
  lucidMode?: boolean;
  activeChapterId?: string;
  showingPreloader?: boolean;
}

let cachedWebGLSupport: boolean | null = null;

function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  if (cachedWebGLSupport !== null) {
    return cachedWebGLSupport;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl');
    cachedWebGLSupport = Boolean(gl);
    return cachedWebGLSupport;
  } catch {
    cachedWebGLSupport = false;
    return false;
  }
}

function readMode(webglFailed: boolean): DreamLayerMode {
  if (typeof window === 'undefined') {
    return 'static-sky';
  }
  const viewportWidth = window.innerWidth;
  const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const noWebGL = webglFailed || (viewportWidth >= 768 && !isCoarsePointer && !prefersReducedMotion && !isWebGLAvailable());
  return getDreamLayerMode({
    viewportWidth,
    isCoarsePointer,
    prefersReducedMotion,
    webglFailed: noWebGL,
  });
}

/**
 * Fixed viewport layer behind the semantic DOM.
 * - Desktop fine pointer: lazy-loads R3F 3D scene after first paint.
 * - Mobile / coarse pointer: zero Three.js cost, renders 2.5D parallax clouds + island art.
 * - Reduced motion or WebGL failure: static dawn-dream gradient sky.
 */
export function DreamCanvas({
  flightProgressRef,
  highlightedIslandRef,
  scrollVelocityRef,
  hoveredIslandRef,
  scrollProgress,
  lucidMode = false,
  activeChapterId = 'operator',
  showingPreloader = false,
}: DreamCanvasProps) {
  const [webglFailed, setWebglFailed] = useState(false);
  const [mode, setMode] = useState<DreamLayerMode>(() => readMode(false));
  const [mountAfterPaint, setMountAfterPaint] = useState(false);

  useEffect(() => {
    const coarseMq = window.matchMedia('(pointer: coarse)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');

    const update = () => setMode(readMode(webglFailed));
    update();

    window.addEventListener('resize', update, { passive: true });
    coarseMq.addEventListener('change', update);
    motionMq.addEventListener('change', update);

    return () => {
      window.removeEventListener('resize', update);
      coarseMq.removeEventListener('change', update);
      motionMq.removeEventListener('change', update);
    };
  }, [webglFailed]);

  // Lazy-mount WebGL strictly after first paint so LCP stays fast
  useEffect(() => {
    if (mode !== 'webgl') {
      setMountAfterPaint(false);
      return;
    }
    let timer = 0;
    const raf = window.requestAnimationFrame(() => {
      timer = window.setTimeout(() => setMountAfterPaint(true), 0);
    });
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [mode]);

  useEffect(() => {
    document.body.dataset.dreamMode = mode;
  }, [mode]);

  return (
    <div
      id="dream-canvas"
      data-testid="dream-canvas"
      data-mode={mode}
      data-motion-tier="scenic"
      aria-hidden="true"
      className="drift-sky-veil pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {mode === 'webgl' && mountAfterPaint && (
        <DreamErrorBoundary onError={() => setWebglFailed(true)}>
          <Suspense fallback={null}>
            <LazyDreamSceneCanvas
              flightProgressRef={flightProgressRef}
              highlightedIslandRef={highlightedIslandRef}
              scrollVelocityRef={scrollVelocityRef}
              hoveredIslandRef={hoveredIslandRef}
              lucidMode={lucidMode}
              activeChapterId={activeChapterId}
              showingPreloader={showingPreloader}
              onContextLost={() => setWebglFailed(true)}
            />
          </Suspense>
        </DreamErrorBoundary>
      )}

      {mode === 'mobile-parallax' && (
        <Suspense fallback={null}>
          <LazyMobileParallaxSky scrollProgress={scrollProgress} />
        </Suspense>
      )}
    </div>
  );
}
