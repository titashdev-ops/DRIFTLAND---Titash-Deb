import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, DepthOfField, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ISLAND_WAYPOINTS_3D,
  getCameraPoseAtProgress,
  isSoftwareRendererString,
} from '../../utils/flight';
import {
  BASE_CAMERA_FOV,
  CREDITS_PULLBACK_POSE,
  computeFocusDistanceNorm,
  resolveWeatherPalette,
  sampleDollyZoom,
  weatherCrossfadeAlpha,
  type WeatherPalette,
} from '../../utils/cinematics';
import { ArchipelagoIslands } from './IslandDioramas';
import { CloudSprites, DawnSkyDome, GoldDust, HorizonGodRays } from './SkyAtmosphere';
import { computeFogDensity } from '../../utils/motionSystem';

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSoftwareRendererString(gpu);
  } catch {
    return false;
  }
}

function ProceduralEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    return () => {
      scene.environment = null;
      envTarget.dispose();
    };
  }, [gl, scene]);

  return null;
}

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _lookCurrent = new THREE.Vector3(1.092, 13.45, -2.0);
const _islandWorld = new THREE.Vector3();
const _targetBg = new THREE.Color();
const _targetFog = new THREE.Color();
const _targetHemiSky = new THREE.Color();
const _targetHemiGround = new THREE.Color();
const _targetKeyColor = new THREE.Color();
const _targetRimColor = new THREE.Color();

interface DoFUniformsLike {
  circleOfConfusionMaterial?: {
    uniforms?: {
      focusDistance?: { value: number };
    };
  };
  bokehScale?: number;
}

function FlightCameraRig({
  flightProgressRef,
  highlightedIslandRef,
  activeChapterId,
  dofRef,
  scrollVelocityRef,
}: {
  flightProgressRef: React.MutableRefObject<number>;
  highlightedIslandRef: React.MutableRefObject<number>;
  activeChapterId: string;
  dofRef: React.MutableRefObject<DoFUniformsLike | null>;
  scrollVelocityRef?: React.MutableRefObject<number>;
}) {
  const { camera } = useThree();
  const initializedRef = useRef(false);
  const lastIslandRef = useRef(-1);
  const lastCameraModeRef = useRef('');
  const prevChapterRef = useRef(activeChapterId);
  const dollyStartMsRef = useRef<number | null>(null);

  // Trigger the SINGLE dolly-zoom strictly at the Act II (builder) -> Act III (systems) boundary.
  useEffect(() => {
    const prev = prevChapterRef.current;
    prevChapterRef.current = activeChapterId;
    if (prev === 'builder' && activeChapterId === 'systems') {
      dollyStartMsRef.current = performance.now();
    }
  }, [activeChapterId]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.08);
    const isCredits = activeChapterId === 'credits';
    const persp = camera as THREE.PerspectiveCamera;

    let dollyActive = false;
    let dollyZOffset = 0;
    let desiredFov = isCredits ? CREDITS_PULLBACK_POSE.fov : BASE_CAMERA_FOV;

    if (dollyStartMsRef.current !== null && !isCredits) {
      const elapsedMs = performance.now() - dollyStartMsRef.current;
      const sample = sampleDollyZoom(elapsedMs);
      if (sample.active) {
        dollyActive = true;
        desiredFov = sample.fov;
        dollyZOffset = sample.zOffset;
      } else {
        dollyStartMsRef.current = null;
      }
    }

    const pose = getCameraPoseAtProgress(flightProgressRef.current);

    if (isCredits) {
      _desiredPos.set(
        CREDITS_PULLBACK_POSE.position[0],
        CREDITS_PULLBACK_POSE.position[1],
        CREDITS_PULLBACK_POSE.position[2]
      );
      _desiredTarget.set(
        CREDITS_PULLBACK_POSE.target[0],
        CREDITS_PULLBACK_POSE.target[1],
        CREDITS_PULLBACK_POSE.target[2]
      );
    } else {
      _desiredPos.set(pose.position[0], pose.position[1], pose.position[2] + dollyZOffset);
      _desiredTarget.set(pose.target[0], pose.target[1], pose.target[2]);
    }

    if (!initializedRef.current) {
      camera.position.copy(_desiredPos);
      _lookCurrent.copy(_desiredTarget);
      if (persp.isPerspectiveCamera && Math.abs(persp.fov - desiredFov) > 0.02) {
        persp.fov = desiredFov;
        persp.updateProjectionMatrix();
      }
      initializedRef.current = true;
    } else {
      const posDamp = isCredits ? 1.8 : dollyActive ? 4.4 : 2.8;
      const lookDamp = isCredits ? 2.1 : 3.1;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, posDamp, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, posDamp, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, posDamp, delta);

      _lookCurrent.x = THREE.MathUtils.damp(_lookCurrent.x, _desiredTarget.x, lookDamp, delta);
      _lookCurrent.y = THREE.MathUtils.damp(_lookCurrent.y, _desiredTarget.y, lookDamp, delta);
      _lookCurrent.z = THREE.MathUtils.damp(_lookCurrent.z, _desiredTarget.z, lookDamp, delta);

      if (persp.isPerspectiveCamera) {
        const nextFov = dollyActive
          ? desiredFov
          : THREE.MathUtils.damp(persp.fov, desiredFov, 2.4, delta);
        if (Math.abs(persp.fov - nextFov) > 0.02) {
          persp.fov = nextFov;
          persp.updateProjectionMatrix();
        }
      }
    }

    camera.lookAt(_lookCurrent);

    // Rack-focus DoF toward the arriving island (slightly stronger bokeh while in transit)
    const dof = dofRef.current;
    const focusUniform = dof?.circleOfConfusionMaterial?.uniforms?.focusDistance;
    if (focusUniform) {
      const idx = Math.max(
        0,
        Math.min(ISLAND_WAYPOINTS_3D.length - 1, highlightedIslandRef.current)
      );
      const wp = ISLAND_WAYPOINTS_3D[idx];
      if (isCredits) {
        _islandWorld.set(
          CREDITS_PULLBACK_POSE.target[0],
          CREDITS_PULLBACK_POSE.target[1],
          CREDITS_PULLBACK_POSE.target[2]
        );
      } else {
        _islandWorld.set(wp.position[0], wp.position[1], wp.position[2]);
      }
      const dist = camera.position.distanceTo(_islandWorld);
      const targetFocus = computeFocusDistanceNorm(dist, persp.near || 0.2, persp.far || 140);
      focusUniform.value = THREE.MathUtils.damp(focusUniform.value, targetFocus, 3.6, delta);
      if (typeof dof.bokehScale === 'number') {
        const vel = scrollVelocityRef ? Math.abs(scrollVelocityRef.current) : 0;
        const transitBoost = dollyActive ? 1.1 : Math.min(1.0, vel / 28) * 0.85;
        const targetBokeh = isCredits ? 0.9 : 1.45 + transitBoost;
        dof.bokehScale = THREE.MathUtils.damp(dof.bokehScale, targetBokeh, 4.0, delta);
      }
    }

    if (pose.islandIndex !== lastIslandRef.current) {
      lastIslandRef.current = pose.islandIndex;
      document.body.dataset.dreamIsland = String(pose.islandIndex);
    }

    const mode = isCredits ? 'pullback' : dollyActive ? 'dolly-zoom' : 'flight';
    if (mode !== lastCameraModeRef.current) {
      lastCameraModeRef.current = mode;
      document.body.dataset.cameraMode = mode;
    }
  });

  return null;
}

/**
 * Software-WebGL frame pacer: waits for CPU draw completion via WebGL2 fenceSync
 * and pauses 80ms before requesting the next frame so Chromium stays responsive.
 */
function SoftwareFramePacer({ paused }: { paused: boolean }) {
  const { gl, invalidate } = useThree();

  useEffect(() => {
    if (paused) return;
    let alive = true;
    let timerId = 0;

    const scheduleNext = () => {
      if (!alive) return;
      const context = gl.getContext() as WebGL2RenderingContext;
      if (context && typeof context.fenceSync === 'function') {
        const sync = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
        context.flush();
        const poll = () => {
          if (!alive) {
            if (sync) context.deleteSync(sync);
            return;
          }
          const status = sync ? context.getSyncParameter(sync, context.SYNC_STATUS) : context.SIGNALED;
          if (status === context.UNSIGNALED) {
            timerId = window.setTimeout(poll, 8);
          } else {
            if (sync) context.deleteSync(sync);
            timerId = window.setTimeout(() => {
              if (!alive) return;
              invalidate();
              scheduleNext();
            }, 90);
          }
        };
        timerId = window.setTimeout(poll, 8);
      } else {
        timerId = window.setTimeout(() => {
          if (!alive) return;
          invalidate();
          scheduleNext();
        }, 120);
      }
    };

    invalidate();
    scheduleNext();

    return () => {
      alive = false;
      window.clearTimeout(timerId);
    };
  }, [gl, invalidate, paused]);

  return null;
}

function WeatherAtmosphereRig({
  weatherPalette,
  lucidMode,
  scrollVelocityRef,
  hemiLightRef,
  keyLightRef,
  rimLightRef,
}: {
  weatherPalette: WeatherPalette;
  lucidMode: boolean;
  scrollVelocityRef?: React.MutableRefObject<number>;
  hemiLightRef: React.MutableRefObject<THREE.HemisphereLight | null>;
  keyLightRef: React.MutableRefObject<THREE.DirectionalLight | null>;
  rimLightRef: React.MutableRefObject<THREE.DirectionalLight | null>;
}) {
  const { scene } = useThree();

  useEffect(() => {
    document.body.dataset.weather = weatherPalette.id;
  }, [weatherPalette.id]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.08);
    const alpha = weatherCrossfadeAlpha(dt, 1.5);

    if (scene.background instanceof THREE.Color) {
      _targetBg.set(weatherPalette.top);
      scene.background.lerp(_targetBg, alpha);
    }

    const fog = scene.fog;
    if (fog && fog instanceof THREE.FogExp2) {
      _targetFog.set(weatherPalette.fog);
      fog.color.lerp(_targetFog, alpha);
      const vel = scrollVelocityRef ? Math.abs(scrollVelocityRef.current) : 0;
      const targetDensity = computeFogDensity(weatherPalette.fogDensity, vel);
      fog.density = THREE.MathUtils.lerp(fog.density, targetDensity, alpha);
    }

    if (hemiLightRef.current) {
      _targetHemiSky.set(lucidMode ? '#7FD8BE' : weatherPalette.top);
      _targetHemiGround.set(lucidMode ? '#242A54' : weatherPalette.horizon);
      hemiLightRef.current.color.lerp(_targetHemiSky, alpha);
      hemiLightRef.current.groundColor.lerp(_targetHemiGround, alpha);
      hemiLightRef.current.intensity = THREE.MathUtils.lerp(
        hemiLightRef.current.intensity,
        lucidMode ? 0.95 : 1.05,
        alpha
      );
    }

    if (keyLightRef.current) {
      _targetKeyColor.set(lucidMode ? '#A7F3D0' : weatherPalette.sun);
      keyLightRef.current.color.lerp(_targetKeyColor, alpha);
      keyLightRef.current.intensity = THREE.MathUtils.lerp(
        keyLightRef.current.intensity,
        lucidMode ? 1.15 : 1.68,
        alpha
      );
    }

    if (rimLightRef.current) {
      _targetRimColor.set(lucidMode ? '#A78BFA' : weatherPalette.mid);
      rimLightRef.current.color.lerp(_targetRimColor, alpha);
      rimLightRef.current.intensity = THREE.MathUtils.lerp(
        rimLightRef.current.intensity,
        lucidMode ? 0.85 : 0.56,
        alpha
      );
    }
  });

  return null;
}

interface DreamSceneCanvasProps {
  flightProgressRef: React.MutableRefObject<number>;
  highlightedIslandRef: React.MutableRefObject<number>;
  scrollVelocityRef?: React.MutableRefObject<number>;
  hoveredIslandRef?: React.MutableRefObject<number>;
  lucidMode?: boolean;
  activeChapterId?: string;
  showingPreloader?: boolean;
  onContextLost: () => void;
}

export default function DreamSceneCanvas({
  flightProgressRef,
  highlightedIslandRef,
  scrollVelocityRef,
  hoveredIslandRef,
  lucidMode = false,
  activeChapterId = 'operator',
  showingPreloader = false,
  onContextLost,
}: DreamSceneCanvasProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const [tabHidden, setTabHidden] = useState<boolean>(
    () => typeof document !== 'undefined' && document.hidden
  );

  const dofRef = useRef<DoFUniformsLike | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);

  const weatherPalette = useMemo(
    () => resolveWeatherPalette(activeChapterId, lucidMode, showingPreloader),
    [activeChapterId, lucidMode, showingPreloader]
  );

  useEffect(() => {
    const handleVisibility = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const frameloop = tabHidden ? 'never' : isSoftwareGl ? 'demand' : 'always';

  return (
    <Canvas
      dpr={isSoftwareGl ? 1 : [1, 1.75]}
      frameloop={frameloop}
      camera={{ position: [-0.75, 14.75, 10.8], fov: BASE_CAMERA_FOV, near: 0.2, far: 140 }}
      gl={{
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.06,
      }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener(
          'webglcontextlost',
          (event) => {
            event.preventDefault();
            onContextLost();
          },
          false
        );
      }}
    >
      <color attach="background" args={[weatherPalette.top]} />
      <fogExp2 attach="fog" args={[weatherPalette.fog, weatherPalette.fogDensity]} />

      <ProceduralEnvironment />

      {/* Warm/cool per-act lighting crossfaded over 1.5s */}
      <hemisphereLight
        ref={hemiLightRef}
        args={[lucidMode ? '#7FD8BE' : '#EAF2FF', lucidMode ? '#242A54' : '#FFE9D6', 1.05]}
      />
      <directionalLight
        ref={keyLightRef}
        position={[11, 18, 13]}
        intensity={lucidMode ? 1.15 : 1.68}
        color={lucidMode ? '#A7F3D0' : '#FFF1DE'}
      />
      <directionalLight
        ref={rimLightRef}
        position={[-9, -6, -8]}
        intensity={lucidMode ? 0.85 : 0.56}
        color={lucidMode ? '#A78BFA' : '#CFC1FA'}
      />

      <DawnSkyDome weatherPalette={weatherPalette} lucidMode={lucidMode} />
      <HorizonGodRays weatherPalette={weatherPalette} />
      <ArchipelagoIslands
        highlightedIslandRef={highlightedIslandRef}
        hoveredIslandRef={hoveredIslandRef}
        revealAll={activeChapterId === 'credits'}
        lucidMode={lucidMode}
      />
      <CloudSprites scrollVelocityRef={scrollVelocityRef} />
      <GoldDust />

      <WeatherAtmosphereRig
        weatherPalette={weatherPalette}
        lucidMode={lucidMode}
        scrollVelocityRef={scrollVelocityRef}
        hemiLightRef={hemiLightRef}
        keyLightRef={keyLightRef}
        rimLightRef={rimLightRef}
      />
      <FlightCameraRig
        flightProgressRef={flightProgressRef}
        highlightedIslandRef={highlightedIslandRef}
        activeChapterId={activeChapterId}
        dofRef={dofRef}
        scrollVelocityRef={scrollVelocityRef}
      />

      {isSoftwareGl && <SoftwareFramePacer paused={tabHidden} />}

      {/* Subtle Bloom + Rack-Focus Depth-of-Field on desktop hardware GPUs only */}
      {!isSoftwareGl && (
        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            intensity={0.28}
            luminanceThreshold={0.92}
            luminanceSmoothing={0.24}
          />
          <DepthOfField
            ref={(instance: unknown) => {
              dofRef.current = (instance as DoFUniformsLike | null) ?? null;
            }}
            focusDistance={0.075}
            focalLength={0.09}
            bokehScale={1.45}
            height={360}
          />
        </EffectComposer>
      )}
    </Canvas>
  );
}
