import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { computeCloudStretch } from '../../utils/motionSystem';

import {
  WEATHER_PALETTES,
  weatherCrossfadeAlpha,
  type WeatherPalette,
} from '../../utils/cinematics';

const SKY_VERTEX_SHADER = `
  varying vec3 vWorldPosition;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

// Cheap single-pass 3-stop gradient + 3-octave animated fbm noise band (aurora in Lucid)
const SKY_FRAGMENT_SHADER = `
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform float uSunIntensity;
  uniform float uAurora;
  uniform float uTime;
  uniform float uLucid;
  varying vec3 vWorldPosition;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldPosition);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uHorizon, uMid, smoothstep(0.28, 0.56, h));
    col = mix(col, uTop, smoothstep(0.52, 0.88, h));

    // Animated fbm noise band across the mid/upper sky
    vec2 uv = vec2(dir.x * 2.8 + uTime * 0.045, dir.y * 5.2 - uTime * 0.018);
    float f = fbm(uv + fbm(uv * 1.15 - uTime * 0.025) * 0.65);
    float band = smoothstep(0.32, 0.68, h) * (1.0 - smoothstep(0.76, 0.96, h));
    float veil = smoothstep(0.36, 0.82, f) * band;

    // Daylight subtle luminous cloud veil + soft morning sun disc glow
    vec3 sunDir = normalize(vec3(-0.32, 0.16, -0.92));
    float sun = max(dot(dir, sunDir), 0.0);
    col += uSunColor * pow(sun, 12.0) * uSunIntensity * (1.0 - uLucid);
    col += mix(uHorizon, vec3(1.0), 0.55) * veil * 0.12 * (1.0 - uLucid);

    // Subtle colored atmospheric fbm tint in dusk/evening & vivid mint/lavender aurora in Lucid
    vec3 auroraMint = vec3(0.498, 0.847, 0.745);
    vec3 auroraLav = vec3(0.655, 0.545, 0.980);
    vec3 auroraCol = mix(auroraMint, auroraLav, smoothstep(0.3, 0.75, fbm(uv * 0.9 + vec2(3.1, uTime * 0.04))));
    col += auroraCol * veil * (0.48 * uLucid + 0.05 * uAurora * (1.0 - uLucid));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const _targetTop = new THREE.Color();
const _targetMid = new THREE.Color();
const _targetHorizon = new THREE.Color();
const _targetSun = new THREE.Color();

export function DawnSkyDome({
  weatherPalette = WEATHER_PALETTES.operator,
  lucidMode = false,
}: {
  weatherPalette?: WeatherPalette;
  lucidMode?: boolean;
}) {
  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTop: { value: new THREE.Color(WEATHER_PALETTES.descent.top) },
          uMid: { value: new THREE.Color(WEATHER_PALETTES.descent.mid) },
          uHorizon: { value: new THREE.Color(WEATHER_PALETTES.descent.horizon) },
          uSunColor: { value: new THREE.Color(WEATHER_PALETTES.descent.sun) },
          uSunIntensity: { value: WEATHER_PALETTES.descent.sunIntensity },
          uAurora: { value: WEATHER_PALETTES.descent.auroraStrength },
          uTime: { value: 0 },
          uLucid: { value: lucidMode ? 1 : 0 },
        },
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    []
  );

  useEffect(() => () => skyMaterial.dispose(), [skyMaterial]);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.08);
    const alpha = weatherCrossfadeAlpha(dt, 1.5);
    skyMaterial.uniforms.uTime.value = clock.getElapsedTime();

    const targetLucid = lucidMode ? 1 : 0;
    skyMaterial.uniforms.uLucid.value = THREE.MathUtils.lerp(
      skyMaterial.uniforms.uLucid.value,
      targetLucid,
      alpha
    );

    _targetTop.set(weatherPalette.top);
    _targetMid.set(weatherPalette.mid);
    _targetHorizon.set(weatherPalette.horizon);
    _targetSun.set(weatherPalette.sun);

    skyMaterial.uniforms.uTop.value.lerp(_targetTop, alpha);
    skyMaterial.uniforms.uMid.value.lerp(_targetMid, alpha);
    skyMaterial.uniforms.uHorizon.value.lerp(_targetHorizon, alpha);
    skyMaterial.uniforms.uSunColor.value.lerp(_targetSun, alpha);
    skyMaterial.uniforms.uSunIntensity.value = THREE.MathUtils.lerp(
      skyMaterial.uniforms.uSunIntensity.value,
      weatherPalette.sunIntensity,
      alpha
    );
    skyMaterial.uniforms.uAurora.value = THREE.MathUtils.lerp(
      skyMaterial.uniforms.uAurora.value,
      weatherPalette.auroraStrength,
      alpha
    );
  });

  return (
    <mesh name="dawn-sky-dome" material={skyMaterial} renderOrder={-10}>
      <sphereGeometry args={[95, 24, 16]} />
    </mesh>
  );
}

const RAY_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RAY_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float edgeX = sin(vUv.x * 3.14159265);
    float fadeY = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.3, 1.0, vUv.y));
    float a = pow(edgeX, 2.2) * fadeY * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`;

/**
 * Faked horizon god-rays using 3 additive gradient planes — zero volumetrics.
 */
export function HorizonGodRays({
  weatherPalette = WEATHER_PALETTES.operator,
}: {
  weatherPalette?: WeatherPalette;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const rayMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(WEATHER_PALETTES.operator.sun) },
          uOpacity: { value: 0.22 },
        },
        vertexShader: RAY_VERTEX_SHADER,
        fragmentShader: RAY_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
      }),
    []
  );

  useEffect(() => () => rayMat.dispose(), [rayMat]);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.08);
    const alpha = weatherCrossfadeAlpha(dt, 1.5);
    _targetSun.set(weatherPalette.sun);
    rayMat.uniforms.uColor.value.lerp(_targetSun, alpha);
    const breath = 0.88 + Math.sin(clock.getElapsedTime() * 0.35) * 0.12;
    rayMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
      rayMat.uniforms.uOpacity.value,
      weatherPalette.rayOpacity * breath,
      alpha
    );
    if (groupRef.current) {
      groupRef.current.rotation.z = -0.18 + Math.sin(clock.getElapsedTime() * 0.12) * 0.025;
    }
  });

  return (
    <group ref={groupRef} position={[-12, -2, -32]} name="horizon-god-rays">
      <mesh material={rayMat} position={[0, 6, 0]} rotation={[0, 0, -0.22]}>
        <planeGeometry args={[12, 46]} />
      </mesh>
      <mesh material={rayMat} position={[10, 4, -2]} rotation={[0, 0, -0.34]}>
        <planeGeometry args={[9, 44]} />
      </mesh>
      <mesh material={rayMat} position={[-8, 3, 1]} rotation={[0, 0, -0.08]}>
        <planeGeometry args={[10, 40]} />
      </mesh>
    </group>
  );
}

function createCloudTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const puffs = [
      [128, 72, 56, 0.42],
      [82, 78, 42, 0.34],
      [176, 80, 44, 0.34],
      [108, 56, 40, 0.36],
      [152, 60, 38, 0.32],
    ];
    for (const [cx, cy, r, alpha] of puffs) {
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      grad.addColorStop(0, `rgba(251, 250, 247, ${alpha})`);
      grad.addColorStop(0.55, `rgba(248, 244, 246, ${alpha * 0.52})`);
      grad.addColorStop(1, 'rgba(251, 250, 247, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface CloudSeed {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  speed: number;
  phase: number;
}

export function CloudSprites({
  scrollVelocityRef,
}: {
  scrollVelocityRef?: React.MutableRefObject<number>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const stretchRef = useRef(1);
  const texture = useMemo(() => createCloudTexture(), []);

  const clouds = useMemo<CloudSeed[]>(() => {
    const rows: CloudSeed[] = [];
    for (let i = 0; i < 20; i += 1) {
      const t = i / 19;
      rows.push({
        x: ((i % 4) - 1.5) * 6.5 + Math.sin(i * 2.1) * 2.2,
        y: 16 - t * 42 + Math.cos(i * 1.4) * 1.8,
        z: -6.5 - (i % 3) * 5.2,
        sx: 8.5 + (i % 4) * 2.6,
        sy: 4.1 + (i % 3) * 1.1,
        speed: 0.14 + (i % 5) * 0.035,
        phase: i * 1.37,
      });
    }
    return rows;
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  useFrame(({ clock }, rawDelta) => {
    const group = groupRef.current;
    if (!group) return;
    const dt = Math.min(rawDelta, 0.08);
    const t = clock.getElapsedTime();
    const vel = scrollVelocityRef ? Math.abs(scrollVelocityRef.current) : 0;
    const targetStretch = computeCloudStretch(vel);
    stretchRef.current = THREE.MathUtils.damp(stretchRef.current, targetStretch, 3.8, dt);

    for (let i = 0; i < group.children.length; i += 1) {
      const seed = clouds[i];
      const sprite = group.children[i];
      sprite.position.x = seed.x + Math.sin(t * seed.speed + seed.phase) * 2.4;
      sprite.position.y = seed.y + Math.cos(t * seed.speed * 0.6 + seed.phase) * 0.25;
      sprite.scale.set(seed.sx, seed.sy * stretchRef.current, 1);
    }
  });

  return (
    <group ref={groupRef} name="cloud-sprites">
      {clouds.map((c, idx) => (
        <sprite key={idx} position={[c.x, c.y, c.z]} scale={[c.sx, c.sy, 1]}>
          <spriteMaterial
            map={texture}
            transparent
            opacity={0.78}
            depthWrite={false}
          />
        </sprite>
      ))}
    </group>
  );
}

const DUST_COUNT = 140;
const _dustDummy = new THREE.Object3D();

interface DustParticle {
  x: number;
  y: number;
  z: number;
  scale: number;
  speed: number;
  drift: number;
  phase: number;
}

export function GoldDust() {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const particles = useMemo<DustParticle[]>(() => {
    const list: DustParticle[] = [];
    for (let i = 0; i < DUST_COUNT; i += 1) {
      const rx = Math.sin(i * 12.9898) * 43758.5453;
      const ry = Math.sin(i * 78.233) * 19534.2341;
      const rz = Math.sin(i * 39.425) * 28471.7123;
      const fx = rx - Math.floor(rx);
      const fy = ry - Math.floor(ry);
      const fz = rz - Math.floor(rz);

      list.push({
        x: (fx - 0.5) * 18,
        y: 16 - fy * 42,
        z: -6 + fz * 11,
        scale: 0.045 + (i % 5) * 0.018,
        speed: 0.22 + (i % 7) * 0.04,
        drift: 0.45 + (i % 4) * 0.16,
        phase: i * 0.91,
      });
    }
    return list;
  }, []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < DUST_COUNT; i += 1) {
      const p = particles[i];
      _dustDummy.position.set(p.x, p.y, p.z);
      _dustDummy.scale.setScalar(p.scale);
      _dustDummy.updateMatrix();
      mesh.setMatrixAt(i, _dustDummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [particles]);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();
    for (let i = 0; i < DUST_COUNT; i += 1) {
      const p = particles[i];
      const yOffset = Math.sin(t * p.speed + p.phase) * 0.95;
      const xOffset = Math.cos(t * p.speed * 0.7 + p.phase) * p.drift;
      _dustDummy.position.set(p.x + xOffset, p.y + yOffset, p.z);
      _dustDummy.rotation.set(t * 0.5 + p.phase, t * 0.4, 0);
      _dustDummy.scale.setScalar(p.scale * (0.85 + Math.sin(t * 1.4 + p.phase) * 0.2));
      _dustDummy.updateMatrix();
      mesh.setMatrixAt(i, _dustDummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, DUST_COUNT]}
      frustumCulled={false}
      name="instanced-gold-dust"
    >
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#F5C86B" transparent opacity={0.78} />
    </instancedMesh>
  );
}
