import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Bloom,
  ChromaticAberration,
  DepthOfField,
  EffectComposer,
} from '@react-three/postprocessing';
import { Pass, type ChromaticAberrationEffect } from 'postprocessing';
import * as THREE from 'three';
import { AfterimageShader } from 'three/examples/jsm/shaders/AfterimageShader.js';
import { CopyShader } from 'three/examples/jsm/shaders/CopyShader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ISLAND_WAYPOINTS_3D,
  getCameraPoseAtProgress,
  isSoftwareRendererString,
} from '../../utils/flight';
import {
  BASE_CAMERA_FOV,
  CREDITS_PULLBACK_POSE,
  QUALITY_TIER_SETTINGS,
  computeAfterimageDamp,
  computeChromaticAberrationOffset,
  computeFocusDistanceNorm,
  createAdaptiveQualityState,
  resolveWeatherPalette,
  sampleDollyZoom,
  stepAdaptiveQuality,
  weatherCrossfadeAlpha,
  type QualityTier,
  type WeatherPalette,
} from '../../utils/cinematics';
import { ArchipelagoIslands } from './IslandDioramas';
import { CreditsConstellation } from './CreditsConstellation';
import {
  CloudCorridorGates,
  CloudSprites,
  DawnSkyDome,
  GoldDust,
  HorizonGodRays,
} from './SkyAtmosphere';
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

/**
 * Velocity-gated Afterimage post-processing pass (desktop hardware GPU only).
 * Integrates Three's AfterimageShader cleanly as a postprocessing Pass before EffectPass tone-mapping.
 */
class VelocityAfterimagePass extends Pass {
  private targetComp: THREE.WebGLRenderTarget;
  private targetOld: THREE.WebGLRenderTarget;
  private afterimageMat: THREE.ShaderMaterial;
  private copyMat: THREE.ShaderMaterial;
  private quadGeo: THREE.PlaneGeometry;
  private quadMesh: THREE.Mesh;
  private initializedSize = false;
  private needsSeed = true;

  constructor() {
    const quadScene = new THREE.Scene();
    const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    super('VelocityAfterimagePass', quadScene, quadCamera);
    this.needsSwap = true;
    this.enabled = false;

    const rtOpts: THREE.RenderTargetOptions = {
      magFilter: THREE.LinearFilter,
      minFilter: THREE.LinearFilter,
      type: THREE.HalfFloatType,
      depthBuffer: false,
      stencilBuffer: false,
    };
    this.targetComp = new THREE.WebGLRenderTarget(1, 1, rtOpts);
    this.targetOld = new THREE.WebGLRenderTarget(1, 1, rtOpts);

    this.afterimageMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(AfterimageShader.uniforms),
      vertexShader: AfterimageShader.vertexShader,
      fragmentShader: AfterimageShader.fragmentShader,
      depthWrite: false,
      depthTest: false,
    });
    this.afterimageMat.uniforms.damp.value = 0;

    this.copyMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms),
      vertexShader: CopyShader.vertexShader,
      fragmentShader: CopyShader.fragmentShader,
      depthWrite: false,
      depthTest: false,
    });

    this.quadGeo = new THREE.PlaneGeometry(2, 2);
    this.quadMesh = new THREE.Mesh(this.quadGeo, this.afterimageMat);
    this.quadMesh.frustumCulled = false;
    quadScene.add(this.quadMesh);
  }

  setVelocity(velocityAbs: number) {
    const damp = computeAfterimageDamp(velocityAbs);
    this.afterimageMat.uniforms.damp.value = damp;
    if (damp > 0.001) {
      if (!this.enabled) {
        this.needsSeed = true;
      }
      this.enabled = true;
    } else {
      this.enabled = false;
      this.needsSeed = true;
    }
  }

  override render(
    renderer: THREE.WebGLRenderer,
    inputBuffer: THREE.WebGLRenderTarget | null,
    outputBuffer: THREE.WebGLRenderTarget | null
  ) {
    if (!inputBuffer) return;
    if (!this.initializedSize) {
      this.targetComp.setSize(inputBuffer.width, inputBuffer.height);
      this.targetOld.setSize(inputBuffer.width, inputBuffer.height);
      this.initializedSize = true;
    }

    if (this.needsSeed) {
      this.needsSeed = false;
      this.copyMat.uniforms.tDiffuse.value = inputBuffer.texture;
      this.quadMesh.material = this.copyMat;
      renderer.setRenderTarget(this.targetOld);
      renderer.render(this.scene, this.camera);
      renderer.setRenderTarget(this.renderToScreen ? null : outputBuffer);
      renderer.render(this.scene, this.camera);
      return;
    }

    this.afterimageMat.uniforms.tOld.value = this.targetOld.texture;
    this.afterimageMat.uniforms.tNew.value = inputBuffer.texture;
    this.quadMesh.material = this.afterimageMat;
    renderer.setRenderTarget(this.targetComp);
    renderer.render(this.scene, this.camera);

    this.copyMat.uniforms.tDiffuse.value = this.targetComp.texture;
    this.quadMesh.material = this.copyMat;
    renderer.setRenderTarget(this.renderToScreen ? null : outputBuffer);
    renderer.render(this.scene, this.camera);

    const tmp = this.targetOld;
    this.targetOld = this.targetComp;
    this.targetComp = tmp;
  }

  override setSize(width: number, height: number) {
    this.targetComp.setSize(Math.max(1, width), Math.max(1, height));
    this.targetOld.setSize(Math.max(1, width), Math.max(1, height));
    this.initializedSize = true;
  }

  override dispose() {
    this.targetComp.dispose();
    this.targetOld.dispose();
    this.afterimageMat.dispose();
    this.copyMat.dispose();
    this.quadGeo.dispose();
    super.dispose();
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
  inspectedIslandIndex,
  dofRef,
  scrollVelocityRef,
}: {
  flightProgressRef: React.MutableRefObject<number>;
  highlightedIslandRef: React.MutableRefObject<number>;
  activeChapterId: string;
  inspectedIslandIndex: number | null;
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
    const isInspecting =
      inspectedIslandIndex !== null &&
      inspectedIslandIndex >= 0 &&
      inspectedIslandIndex < ISLAND_WAYPOINTS_3D.length &&
      !isCredits;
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
    } else if (isInspecting) {
      const wp = ISLAND_WAYPOINTS_3D[inspectedIslandIndex!];
      _desiredPos.set(wp.position[0] * 0.42, wp.position[1] + 2.35, wp.position[2] + 9.2);
      _desiredTarget.set(wp.position[0], wp.position[1] + 0.85, wp.position[2]);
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
      const posDamp = isCredits ? 1.8 : dollyActive ? 4.4 : isInspecting ? 3.4 : 2.8;
      const lookDamp = isCredits ? 2.1 : isInspecting ? 3.6 : 3.1;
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

    // Rack-focus DoF toward the arriving or inspected island
    const dof = dofRef.current;
    const focusUniform = dof?.circleOfConfusionMaterial?.uniforms?.focusDistance;
    if (focusUniform) {
      const idx = isInspecting
        ? inspectedIslandIndex!
        : Math.max(0, Math.min(ISLAND_WAYPOINTS_3D.length - 1, highlightedIslandRef.current));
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
        const targetBokeh = isCredits ? 0.9 : isInspecting ? 1.15 : 1.45 + transitBoost;
        dof.bokehScale = THREE.MathUtils.damp(dof.bokehScale, targetBokeh, 4.0, delta);
      }
    }

    if (pose.islandIndex !== lastIslandRef.current) {
      lastIslandRef.current = pose.islandIndex;
      document.body.dataset.dreamIsland = String(pose.islandIndex);
    }

    const mode = isCredits
      ? 'pullback'
      : dollyActive
      ? 'dolly-zoom'
      : isInspecting
      ? 'inspect'
      : 'flight';
    if (mode !== lastCameraModeRef.current) {
      lastCameraModeRef.current = mode;
      document.body.dataset.cameraMode = mode;
    }
  });

  return null;
}

/**
 * Software-WebGL frame pacer: waits for CPU draw completion via WebGL2 fenceSync
 * and pauses 90ms before requesting the next frame so Chromium stays responsive.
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
          const status = sync
            ? context.getSyncParameter(sync, context.SYNC_STATUS)
            : context.SIGNALED;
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

/**
 * 3. Velocity Lens driver (ChromaticAberration + AfterimagePass; hardware GPU only).
 */
function VelocityLensRig({
  enabled,
  scrollVelocityRef,
  chromaticRef,
  afterimagePass,
}: {
  enabled: boolean;
  scrollVelocityRef?: React.MutableRefObject<number>;
  chromaticRef: React.MutableRefObject<ChromaticAberrationEffect | null>;
  afterimagePass: VelocityAfterimagePass | null;
}) {
  useFrame(() => {
    if (!enabled) return;
    const absVel = scrollVelocityRef ? Math.abs(scrollVelocityRef.current) : 0;
    const caOff = computeChromaticAberrationOffset(absVel);
    if (chromaticRef.current) {
      chromaticRef.current.offset.set(caOff, caOff);
    }
    if (afterimagePass) {
      afterimagePass.setVelocity(absVel);
    }
  });

  return null;
}

/**
 * 7. Rolling FPS adaptive quality controller (hardware GPU only; exposes data-quality on body).
 */
function AdaptiveQualityRig({
  isSoftwareGl,
  qualityTier,
  onTierChange,
}: {
  isSoftwareGl: boolean;
  qualityTier: QualityTier;
  onTierChange: (tier: QualityTier) => void;
}) {
  const { gl } = useThree();
  const stateRef = useRef(createAdaptiveQualityState());

  useEffect(() => {
    document.body.dataset.quality = isSoftwareGl ? 'software' : qualityTier;
    if (!isSoftwareGl && typeof window !== 'undefined') {
      const cap = QUALITY_TIER_SETTINGS[qualityTier].dprCap;
      const nextDpr = Math.min(window.devicePixelRatio || 1, cap);
      gl.setPixelRatio(nextDpr);
    }
  }, [gl, isSoftwareGl, qualityTier]);

  useFrame((_, rawDelta) => {
    if (isSoftwareGl || rawDelta <= 0 || rawDelta > 0.5) return;
    const fps = 1 / Math.max(rawDelta, 1 / 240);
    const next = stepAdaptiveQuality(stateRef.current, fps, rawDelta);
    stateRef.current = next;
    if (next.tier !== qualityTier) {
      onTierChange(next.tier);
    }
  });

  return null;
}

interface DreamSceneCanvasProps {
  flightProgressRef: React.MutableRefObject<number>;
  highlightedIslandRef: React.MutableRefObject<number>;
  scrollVelocityRef?: React.MutableRefObject<number>;
  hoveredIslandRef?: React.MutableRefObject<number>;
  inspectedIslandIndex?: number | null;
  soundEnabled?: boolean;
  activeBoundary?: string | null;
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
  inspectedIslandIndex = null,
  soundEnabled = false,
  activeBoundary = null,
  lucidMode = false,
  activeChapterId = 'operator',
  showingPreloader = false,
  onContextLost,
}: DreamSceneCanvasProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const [tabHidden, setTabHidden] = useState<boolean>(
    () => typeof document !== 'undefined' && document.hidden
  );
  const [qualityTier, setQualityTier] = useState<QualityTier>('high');

  const dofRef = useRef<DoFUniformsLike | null>(null);
  const chromaticRef = useRef<ChromaticAberrationEffect | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);

  const chromaticOffset = useMemo(() => new THREE.Vector2(0, 0), []);
  const afterimagePass = useMemo(
    () => (isSoftwareGl ? null : new VelocityAfterimagePass()),
    [isSoftwareGl]
  );

  useEffect(() => {
    return () => {
      afterimagePass?.dispose();
    };
  }, [afterimagePass]);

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
  const qualitySettings = QUALITY_TIER_SETTINGS[qualityTier];

  return (
    <Canvas
      dpr={isSoftwareGl ? 1 : [1, qualitySettings.dprCap]}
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
        inspectedIslandIndex={inspectedIslandIndex}
        revealAll={activeChapterId === 'credits'}
        lucidMode={lucidMode}
      />
      <CreditsConstellation active={activeChapterId === 'credits'} lucidMode={lucidMode} />
      <CloudSprites scrollVelocityRef={scrollVelocityRef} />
      <CloudCorridorGates activeBoundary={activeBoundary} />
      <GoldDust lucidMode={lucidMode} soundEnabled={soundEnabled} />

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
        inspectedIslandIndex={inspectedIslandIndex}
        dofRef={dofRef}
        scrollVelocityRef={scrollVelocityRef}
      />
      <AdaptiveQualityRig
        isSoftwareGl={isSoftwareGl}
        qualityTier={qualityTier}
        onTierChange={setQualityTier}
      />

      {!isSoftwareGl && (
        <VelocityLensRig
          enabled={!tabHidden}
          scrollVelocityRef={scrollVelocityRef}
          chromaticRef={chromaticRef}
          afterimagePass={afterimagePass}
        />
      )}

      {isSoftwareGl && <SoftwareFramePacer paused={tabHidden} />}

      {/* Hardware GPU Post-Processing: VelocityAfterimagePass -> Bloom -> Rack-Focus DoF -> Velocity ChromaticAberration */}
      {!isSoftwareGl && (
        <EffectComposer multisampling={0}>
          {afterimagePass ? <primitive object={afterimagePass} /> : <></>}
          {qualitySettings.bloomEnabled ? (
            <Bloom
              mipmapBlur
              intensity={0.28}
              luminanceThreshold={0.92}
              luminanceSmoothing={0.24}
            />
          ) : (
            <></>
          )}
          {qualitySettings.dofEnabled ? (
            <DepthOfField
              ref={(instance: unknown) => {
                dofRef.current = (instance as DoFUniformsLike | null) ?? null;
              }}
              focusDistance={0.075}
              focalLength={0.09}
              bokehScale={1.45}
              height={360}
            />
          ) : (
            <></>
          )}
          <ChromaticAberration
            ref={chromaticRef}
            offset={chromaticOffset}
            radialModulation={false}
            modulationOffset={0.15}
          />
        </EffectComposer>
      )}
    </Canvas>
  );
}
