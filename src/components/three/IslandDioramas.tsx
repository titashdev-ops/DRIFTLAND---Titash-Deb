import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { ISLAND_WAYPOINTS_3D, type IslandWaypoint3D } from '../../utils/flight';
import {
  EXPLODED_SPRING,
  ISLAND_INSPECT_LAYERS,
  advanceGravityFlip,
  computeUnfoldPose,
} from '../../utils/cinematics';
import { stepSpring, type SpringState } from '../../utils/motionSystem';

const CAP_TOP_Y = 0.24;

function useSharedPalette() {
  return useMemo(() => {
    const rock = new THREE.MeshStandardMaterial({
      color: '#C9C4D6',
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    });
    const rockWarm = new THREE.MeshStandardMaterial({
      color: '#D8CBC3',
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true,
    });
    const meadow = new THREE.MeshStandardMaterial({
      color: '#AED8C0',
      roughness: 0.86,
      metalness: 0.0,
      flatShading: true,
    });
    const mint = new THREE.MeshStandardMaterial({
      color: '#7FD8BE',
      roughness: 0.72,
      metalness: 0.05,
      flatShading: true,
    });
    const ivory = new THREE.MeshStandardMaterial({
      color: '#FBFAF7',
      roughness: 0.65,
      metalness: 0.04,
      flatShading: true,
    });
    const slate = new THREE.MeshStandardMaterial({
      color: '#4B536C',
      roughness: 0.55,
      metalness: 0.28,
      flatShading: true,
    });
    const lavender = new THREE.MeshStandardMaterial({
      color: '#A78BFA',
      roughness: 0.58,
      metalness: 0.1,
      flatShading: true,
    });
    const coral = new THREE.MeshStandardMaterial({
      color: '#FF7A59',
      roughness: 0.48,
      metalness: 0.08,
      flatShading: true,
    });
    const coralGlow = new THREE.MeshStandardMaterial({
      color: '#FF7A59',
      emissive: '#FF7A59',
      emissiveIntensity: 0.9,
      roughness: 0.35,
      metalness: 0.1,
      toneMapped: false,
    });
    const gold = new THREE.MeshStandardMaterial({
      color: '#F5C86B',
      roughness: 0.28,
      metalness: 0.78,
      flatShading: true,
    });
    const goldGlow = new THREE.MeshStandardMaterial({
      color: '#F5C86B',
      emissive: '#F5C86B',
      emissiveIntensity: 1.05,
      roughness: 0.25,
      metalness: 0.4,
      toneMapped: false,
    });
    const glass = new THREE.MeshPhysicalMaterial({
      color: '#EAF2FF',
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.85,
      transparent: true,
      opacity: 0.7,
    });
    const puff = new THREE.MeshStandardMaterial({
      color: '#FBFAF7',
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: 0.72,
    });
    const ringGlow = new THREE.MeshBasicMaterial({
      color: '#F5C86B',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const list = [
      rock,
      rockWarm,
      meadow,
      mint,
      ivory,
      slate,
      lavender,
      coral,
      coralGlow,
      gold,
      goldGlow,
      glass,
      puff,
      ringGlow,
    ];

    return {
      rock,
      rockWarm,
      meadow,
      mint,
      ivory,
      slate,
      lavender,
      coral,
      coralGlow,
      gold,
      goldGlow,
      glass,
      puff,
      ringGlow,
      dispose: () => list.forEach((m) => m.dispose()),
    };
  }, []);
}

type Palette = ReturnType<typeof useSharedPalette>;

function FloatingIslandBase({
  radius = 2.0,
  depth = 2.1,
  seed = 1,
  palette,
}: {
  radius?: number;
  depth?: number;
  seed?: number;
  palette: Palette;
}) {
  const { underGeo, capGeo } = useMemo(() => {
    const u = new THREE.CylinderGeometry(radius * 0.98, radius * 0.14, depth, 7, 2);
    const pos = u.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      if (y < depth * 0.42 && r > 0.05) {
        const wobble = 1 + Math.sin(x * 1.9 + z * 1.3 + seed * 2.1) * 0.16;
        pos.setX(i, x * wobble);
        pos.setZ(i, z * wobble);
      }
    }
    u.computeVertexNormals();

    const c = new THREE.CylinderGeometry(radius * 1.01, radius * 0.94, 0.34, 7, 1);
    const cp = c.attributes.position;
    for (let i = 0; i < cp.count; i += 1) {
      const x = cp.getX(i);
      const z = cp.getZ(i);
      const wobble = 1 + Math.sin(x * 1.7 + z * 1.1 + seed) * 0.08;
      cp.setX(i, x * wobble);
      cp.setZ(i, z * wobble);
    }
    c.computeVertexNormals();
    return { underGeo: u, capGeo: c };
  }, [radius, depth, seed]);

  useEffect(() => {
    return () => {
      underGeo.dispose();
      capGeo.dispose();
    };
  }, [underGeo, capGeo]);

  return (
    <group>
      <mesh geometry={underGeo} material={seed % 2 === 0 ? palette.rockWarm : palette.rock} position={[0, -depth / 2 + 0.08, 0]} />
      <mesh geometry={capGeo} material={palette.meadow} position={[0, 0.08, 0]} />
      {/* Secondary rim ledge stones */}
      <mesh material={palette.rockWarm} position={[-radius * 0.56, 0.14, radius * 0.4]} rotation={[0.1, 0.6, 0]}>
        <dodecahedronGeometry args={[0.26, 0]} />
      </mesh>
      <mesh material={palette.rock} position={[radius * 0.62, 0.1, -radius * 0.32]} rotation={[0.2, 1.1, 0.1]}>
        <dodecahedronGeometry args={[0.22, 0]} />
      </mesh>
      {/* Tiny underside floating pebble */}
      <mesh material={palette.rockWarm} position={[radius * 0.25, -depth * 0.92, -0.3]}>
        <octahedronGeometry args={[0.18, 0]} />
      </mesh>
    </group>
  );
}

/** Island 1: Radar antenna + contributor graph tree */
function RadarTreeDiorama({
  palette,
  speedRef,
  explodedFactorRef,
}: {
  palette: Palette;
  speedRef: React.MutableRefObject<number>;
  explodedFactorRef: React.MutableRefObject<number>;
}) {
  const dishRef = useRef<THREE.Group>(null);
  const nodesRef = useRef<THREE.Group>(null);
  const layer0Ref = useRef<THREE.Group>(null);
  const layer1Ref = useRef<THREE.Group>(null);
  const layer2Ref = useRef<THREE.Group>(null);
  const timeRef = useRef(0);

  const dishGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.02, 0),
      new THREE.Vector2(0.28, 0.06),
      new THREE.Vector2(0.46, 0.2),
      new THREE.Vector2(0.54, 0.34),
    ];
    return new THREE.LatheGeometry(pts, 12);
  }, []);

  useEffect(() => () => dishGeo.dispose(), [dishGeo]);

  useFrame((_, rawDelta) => {
    timeRef.current += Math.min(rawDelta, 0.08) * speedRef.current;
    const t = timeRef.current;
    if (dishRef.current) {
      dishRef.current.rotation.y = Math.sin(t * 0.55) * 0.85 + 0.35;
    }
    if (nodesRef.current) {
      nodesRef.current.rotation.y = t * 0.14;
    }
    const ef = explodedFactorRef.current;
    const layers = ISLAND_INSPECT_LAYERS[0];
    if (layer0Ref.current) layer0Ref.current.position.y = layers[0].offsetY * ef;
    if (layer1Ref.current) layer1Ref.current.position.y = layers[1].offsetY * ef;
    if (layer2Ref.current) layer2Ref.current.position.y = layers[2].offsetY * ef;
  });

  const graphLeaves: Array<[number, number, number, 'mint' | 'lavender' | 'gold' | 'coral']> = [
    [0, 1.38, 0, 'gold'],
    [-0.36, 1.06, 0.2, 'mint'],
    [0.34, 1.12, -0.16, 'mint'],
    [-0.22, 1.24, -0.28, 'lavender'],
    [0.24, 0.94, 0.3, 'coral'],
    [0.04, 1.14, 0.36, 'mint'],
    [-0.42, 0.9, -0.06, 'lavender'],
  ];

  return (
    <group>
      <group ref={layer0Ref}>
        <FloatingIslandBase radius={2.05} depth={2.25} seed={1} palette={palette} />
      </group>

      {/* Layer 1: Radar pedestal + contributor graph trunk & branches */}
      <group ref={layer1Ref}>
        <group position={[-0.68, CAP_TOP_Y, 0.18]}>
          <mesh material={palette.ivory} position={[0, 0.16, 0]}>
            <cylinderGeometry args={[0.38, 0.46, 0.32, 6]} />
          </mesh>
          <mesh material={palette.slate} position={[0, 0.56, 0]}>
            <cylinderGeometry args={[0.09, 0.12, 0.56, 6]} />
          </mesh>
        </group>
        <group position={[0.66, CAP_TOP_Y, -0.12]}>
          <mesh material={palette.slate} position={[0, 0.48, 0]}>
            <cylinderGeometry args={[0.065, 0.13, 0.96, 6]} />
          </mesh>
          <mesh material={palette.slate} position={[-0.22, 0.78, 0.08]} rotation={[0.15, 0, 0.65]}>
            <cylinderGeometry args={[0.03, 0.045, 0.52, 5]} />
          </mesh>
          <mesh material={palette.slate} position={[0.2, 0.84, -0.06]} rotation={[-0.1, 0, -0.58]}>
            <cylinderGeometry args={[0.03, 0.045, 0.48, 5]} />
          </mesh>
        </group>
      </group>

      {/* Layer 2: Rotating radar dish + graph leaf nodes */}
      <group ref={layer2Ref}>
        <group position={[-0.68, CAP_TOP_Y, 0.18]}>
          <group ref={dishRef} position={[0, 0.88, 0]}>
            <group rotation={[Math.PI * 0.28, 0, 0]}>
              <mesh geometry={dishGeo} material={palette.ivory} />
              <mesh material={palette.slate} position={[0, 0.28, 0]}>
                <cylinderGeometry args={[0.025, 0.025, 0.52, 5]} />
              </mesh>
              <mesh material={palette.coralGlow} position={[0, 0.56, 0]}>
                <sphereGeometry args={[0.075, 10, 10]} />
              </mesh>
            </group>
          </group>
        </group>

        <group position={[0.66, CAP_TOP_Y, -0.12]}>
          <group ref={nodesRef}>
            {graphLeaves.map(([x, y, z, tone], i) => (
              <mesh
                key={i}
                material={palette[tone]}
                position={[x, y, z]}
                rotation={[0.3 * i, 0.6 * i, 0.2]}
              >
                <boxGeometry args={[0.22, 0.22, 0.22]} />
              </mesh>
            ))}
          </group>
        </group>
      </group>
    </group>
  );
}

/** Island 2: Growth turbine */
function GrowthTurbineDiorama({
  palette,
  speedRef,
  explodedFactorRef,
}: {
  palette: Palette;
  speedRef: React.MutableRefObject<number>;
  explodedFactorRef: React.MutableRefObject<number>;
}) {
  const rotorRef = useRef<THREE.Group>(null);
  const layer0Ref = useRef<THREE.Group>(null);
  const layer1Ref = useRef<THREE.Group>(null);
  const layer2Ref = useRef<THREE.Group>(null);
  const layer3Ref = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (rotorRef.current) {
      rotorRef.current.rotation.z -= Math.min(delta, 0.08) * 0.95 * speedRef.current;
    }
    const ef = explodedFactorRef.current;
    const layers = ISLAND_INSPECT_LAYERS[1];
    if (layer0Ref.current) layer0Ref.current.position.y = layers[0].offsetY * ef;
    if (layer1Ref.current) layer1Ref.current.position.y = layers[1].offsetY * ef;
    if (layer2Ref.current) layer2Ref.current.position.y = layers[2].offsetY * ef;
    if (layer3Ref.current) layer3Ref.current.position.y = layers[3].offsetY * ef;
  });

  return (
    <group>
      <group ref={layer0Ref}>
        <FloatingIslandBase radius={1.95} depth={2.05} seed={2} palette={palette} />
      </group>

      {/* Layer 1: Stepped terrace plinth & growth bars */}
      <group ref={layer1Ref}>
        <group position={[0, CAP_TOP_Y, 0]}>
          <mesh material={palette.ivory} position={[0, 0.11, 0]}>
            <cylinderGeometry args={[0.88, 1.0, 0.22, 8]} />
          </mesh>
          <mesh material={palette.mint} position={[-0.56, 0.28, 0.34]}>
            <dodecahedronGeometry args={[0.2, 0]} />
          </mesh>
          <mesh material={palette.mint} position={[0.62, 0.26, -0.3]}>
            <dodecahedronGeometry args={[0.18, 0]} />
          </mesh>
          {[0.22, 0.36, 0.52].map((h, i) => (
            <mesh key={i} material={i === 2 ? palette.coral : palette.gold} position={[0.58 + i * 0.18, h / 2, 0.42]}>
              <boxGeometry args={[0.14, h, 0.14]} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Layer 2: Turbine mast & nacelle */}
      <group ref={layer2Ref}>
        <group position={[0, CAP_TOP_Y, 0]}>
          <mesh material={palette.ivory} position={[0, 1.18, 0]}>
            <cylinderGeometry args={[0.09, 0.19, 2.0, 8]} />
          </mesh>
          <mesh material={palette.lavender} position={[0, 2.18, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.14, 0.16, 0.44, 8]} />
          </mesh>
        </group>
      </group>

      {/* Layer 3: Spinning three-blade turbine */}
      <group ref={layer3Ref}>
        <group position={[0, CAP_TOP_Y, 0]}>
          <group ref={rotorRef} position={[0, 2.18, 0.34]}>
            <mesh material={palette.goldGlow} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.13, 0.24, 8]} />
            </mesh>
            {[0, 1, 2].map((i) => (
              <group key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]}>
                <mesh material={palette.ivory} position={[0, 0.68, 0]} rotation={[0.12, 0.2, 0]}>
                  <boxGeometry args={[0.12, 1.24, 0.035]} />
                </mesh>
                <mesh material={palette.gold} position={[0, 1.22, 0]}>
                  <boxGeometry args={[0.09, 0.16, 0.04]} />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      </group>
    </group>
  );
}

/** Island 3: Two linked pavilions */
function LinkedPavilionsDiorama({
  palette,
  speedRef,
  explodedFactorRef,
}: {
  palette: Palette;
  speedRef: React.MutableRefObject<number>;
  explodedFactorRef: React.MutableRefObject<number>;
}) {
  const lanternRef = useRef<THREE.Mesh>(null);
  const layer0Ref = useRef<THREE.Group>(null);
  const layer1Ref = useRef<THREE.Group>(null);
  const layer2Ref = useRef<THREE.Group>(null);
  const timeRef = useRef(0);

  const bridgeCurve = useMemo(() => {
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.78, CAP_TOP_Y + 0.18, 0),
      new THREE.Vector3(0, CAP_TOP_Y + 0.62, 0),
      new THREE.Vector3(0.78, CAP_TOP_Y + 0.18, 0),
    ]);
  }, []);

  const bridgeGeo = useMemo(() => new THREE.TubeGeometry(bridgeCurve, 16, 0.12, 6, false), [bridgeCurve]);
  const ptScratch = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => () => bridgeGeo.dispose(), [bridgeGeo]);

  useFrame((_, rawDelta) => {
    timeRef.current += Math.min(rawDelta, 0.08) * speedRef.current;
    if (lanternRef.current) {
      const u = (Math.sin(timeRef.current * 0.7) + 1) * 0.5;
      bridgeCurve.getPointAt(u, ptScratch);
      lanternRef.current.position.set(ptScratch.x, ptScratch.y + 0.2, ptScratch.z);
    }
    const ef = explodedFactorRef.current;
    const layers = ISLAND_INSPECT_LAYERS[2];
    if (layer0Ref.current) layer0Ref.current.position.y = layers[0].offsetY * ef;
    if (layer1Ref.current) layer1Ref.current.position.y = layers[1].offsetY * ef;
    if (layer2Ref.current) layer2Ref.current.position.y = layers[2].offsetY * ef;
  });

  const renderPavilion = (x: number, roofMat: THREE.Material) => (
    <group position={[x, CAP_TOP_Y, 0]}>
      <mesh material={palette.ivory} position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.62, 0.68, 0.16, 6]} />
      </mesh>
      {[0, 1, 2, 3].map((k) => {
        const ang = (k * Math.PI) / 2 + Math.PI / 4;
        return (
          <mesh key={k} material={palette.ivory} position={[Math.cos(ang) * 0.42, 0.48, Math.sin(ang) * 0.42]}>
            <cylinderGeometry args={[0.055, 0.065, 0.68, 6]} />
          </mesh>
        );
      })}
      <mesh material={palette.glass} position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.54, 6]} />
      </mesh>
      <mesh material={roofMat} position={[0, 0.88, 0]}>
        <coneGeometry args={[0.66, 0.44, 6]} />
      </mesh>
      <mesh material={palette.gold} position={[0, 1.16, 0]}>
        <octahedronGeometry args={[0.09, 0]} />
      </mesh>
    </group>
  );

  return (
    <group>
      <group ref={layer0Ref}>
        <FloatingIslandBase radius={2.25} depth={2.15} seed={3} palette={palette} />
      </group>
      <group ref={layer1Ref}>
        {renderPavilion(-0.98, palette.lavender)}
        {renderPavilion(0.98, palette.mint)}
      </group>
      <group ref={layer2Ref}>
        <mesh geometry={bridgeGeo} material={palette.ivory} />
        <mesh ref={lanternRef} material={palette.goldGlow}>
          <sphereGeometry args={[0.09, 10, 10]} />
        </mesh>
      </group>
    </group>
  );
}

/** Island 4: Clinic loop with walking figure */
function ClinicLoopDiorama({
  palette,
  speedRef,
  explodedFactorRef,
}: {
  palette: Palette;
  speedRef: React.MutableRefObject<number>;
  explodedFactorRef: React.MutableRefObject<number>;
}) {
  const walkerRef = useRef<THREE.Group>(null);
  const legLRef = useRef<THREE.Mesh>(null);
  const legRRef = useRef<THREE.Mesh>(null);
  const layer0Ref = useRef<THREE.Group>(null);
  const layer1Ref = useRef<THREE.Group>(null);
  const layer2Ref = useRef<THREE.Group>(null);
  const timeRef = useRef(0);

  useFrame((_, rawDelta) => {
    timeRef.current += Math.min(rawDelta, 0.08) * speedRef.current;
    const t = timeRef.current;
    const angle = t * 0.72;
    const loopR = 1.05;
    if (walkerRef.current) {
      walkerRef.current.position.set(
        Math.cos(angle) * loopR,
        CAP_TOP_Y + 0.06,
        Math.sin(angle) * loopR
      );
      walkerRef.current.rotation.y = -angle;
    }
    const stride = Math.sin(t * 6.5) * 0.38;
    if (legLRef.current) legLRef.current.rotation.x = stride;
    if (legRRef.current) legRRef.current.rotation.x = -stride;

    const ef = explodedFactorRef.current;
    const layers = ISLAND_INSPECT_LAYERS[3];
    if (layer0Ref.current) layer0Ref.current.position.y = layers[0].offsetY * ef;
    if (layer1Ref.current) layer1Ref.current.position.y = layers[1].offsetY * ef;
    if (layer2Ref.current) layer2Ref.current.position.y = layers[2].offsetY * ef;
  });

  return (
    <group>
      <group ref={layer0Ref}>
        <FloatingIslandBase radius={2.0} depth={2.0} seed={4} palette={palette} />
      </group>

      {/* Layer 1: Clinic center shelter */}
      <group ref={layer1Ref}>
        <group position={[0, CAP_TOP_Y, 0]}>
          <mesh material={palette.ivory} position={[0, 0.32, 0]}>
            <boxGeometry args={[0.88, 0.64, 0.72]} />
          </mesh>
          <mesh material={palette.mint} position={[0, 0.72, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.68, 0.36, 4]} />
          </mesh>
          <mesh material={palette.coral} position={[0, 0.38, 0.37]}>
            <boxGeometry args={[0.24, 0.07, 0.03]} />
          </mesh>
          <mesh material={palette.coral} position={[0, 0.38, 0.37]}>
            <boxGeometry args={[0.07, 0.24, 0.03]} />
          </mesh>
        </group>
      </group>

      {/* Layer 2: Circular loop walkway + walking figure */}
      <group ref={layer2Ref}>
        <mesh
          material={palette.ivory}
          position={[0, CAP_TOP_Y + 0.03, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <torusGeometry args={[1.05, 0.14, 6, 24]} />
        </mesh>
        <group ref={walkerRef}>
          <mesh ref={legLRef} material={palette.slate} position={[-0.055, 0.14, 0]}>
            <boxGeometry args={[0.065, 0.26, 0.065]} />
          </mesh>
          <mesh ref={legRRef} material={palette.slate} position={[0.055, 0.14, 0]}>
            <boxGeometry args={[0.065, 0.26, 0.065]} />
          </mesh>
          <mesh material={palette.coral} position={[0, 0.4, 0]}>
            <capsuleGeometry args={[0.1, 0.18, 4, 8]} />
          </mesh>
          <mesh material={palette.ivory} position={[0, 0.64, 0]}>
            <sphereGeometry args={[0.095, 10, 10]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** Island 5: Micro-factory with crane */
function MicroFactoryDiorama({
  palette,
  speedRef,
  explodedFactorRef,
}: {
  palette: Palette;
  speedRef: React.MutableRefObject<number>;
  explodedFactorRef: React.MutableRefObject<number>;
}) {
  const craneArmRef = useRef<THREE.Group>(null);
  const crateRef = useRef<THREE.Group>(null);
  const puff1Ref = useRef<THREE.Mesh>(null);
  const puff2Ref = useRef<THREE.Mesh>(null);
  const layer0Ref = useRef<THREE.Group>(null);
  const layer1Ref = useRef<THREE.Group>(null);
  const layer2Ref = useRef<THREE.Group>(null);
  const timeRef = useRef(0);

  useFrame((_, rawDelta) => {
    timeRef.current += Math.min(rawDelta, 0.08) * speedRef.current;
    const t = timeRef.current;
    if (craneArmRef.current) {
      craneArmRef.current.rotation.y = Math.sin(t * 0.45) * 0.72 + 0.3;
    }
    if (crateRef.current) {
      crateRef.current.rotation.z = Math.sin(t * 1.4) * 0.09;
    }
    if (puff1Ref.current) {
      const k = (t * 0.35) % 1;
      puff1Ref.current.position.set(-0.88 + k * 0.22, CAP_TOP_Y + 1.15 + k * 0.9, -0.22);
      puff1Ref.current.scale.setScalar(0.75 + k * 0.65);
    }
    if (puff2Ref.current) {
      const k = ((t * 0.35) + 0.5) % 1;
      puff2Ref.current.position.set(-0.88 + k * 0.18, CAP_TOP_Y + 1.15 + k * 0.9, -0.22);
      puff2Ref.current.scale.setScalar(0.7 + k * 0.6);
    }
    const ef = explodedFactorRef.current;
    const layers = ISLAND_INSPECT_LAYERS[4];
    if (layer0Ref.current) layer0Ref.current.position.y = layers[0].offsetY * ef;
    if (layer1Ref.current) layer1Ref.current.position.y = layers[1].offsetY * ef;
    if (layer2Ref.current) layer2Ref.current.position.y = layers[2].offsetY * ef;
  });

  return (
    <group>
      <group ref={layer0Ref}>
        <FloatingIslandBase radius={2.1} depth={2.1} seed={5} palette={palette} />
      </group>

      {/* Layer 1: Sawtooth workshop + chimney */}
      <group ref={layer1Ref}>
        <group position={[-0.44, CAP_TOP_Y, 0.06]}>
          <mesh material={palette.ivory} position={[0, 0.34, 0]}>
            <boxGeometry args={[1.18, 0.68, 0.88]} />
          </mesh>
          {[-0.36, 0, 0.36].map((rx, i) => (
            <mesh key={i} material={palette.lavender} position={[rx, 0.79, 0]} rotation={[0, 0, 0.4]}>
              <boxGeometry args={[0.34, 0.28, 0.86]} />
            </mesh>
          ))}
          <mesh material={palette.slate} position={[-0.44, 0.82, -0.28]}>
            <cylinderGeometry args={[0.09, 0.12, 0.72, 6]} />
          </mesh>
        </group>
      </group>

      {/* Layer 2: Rotating tower crane + cloud puffs */}
      <group ref={layer2Ref}>
        <mesh ref={puff1Ref} material={palette.puff}>
          <dodecahedronGeometry args={[0.14, 0]} />
        </mesh>
        <mesh ref={puff2Ref} material={palette.puff}>
          <dodecahedronGeometry args={[0.12, 0]} />
        </mesh>
        <group position={[0.78, CAP_TOP_Y, -0.14]}>
          <mesh material={palette.gold} position={[0, 0.88, 0]}>
            <boxGeometry args={[0.16, 1.76, 0.16]} />
          </mesh>
          <group ref={craneArmRef} position={[0, 1.72, 0]}>
            <mesh material={palette.gold} position={[-0.36, 0, 0]}>
              <boxGeometry args={[1.42, 0.1, 0.1]} />
            </mesh>
            <mesh material={palette.slate} position={[0.42, 0.06, 0]}>
              <boxGeometry args={[0.26, 0.22, 0.18]} />
            </mesh>
            <group ref={crateRef} position={[-0.92, -0.05, 0]}>
              <mesh material={palette.slate} position={[0, -0.36, 0]}>
                <cylinderGeometry args={[0.015, 0.015, 0.72, 4]} />
              </mesh>
              <mesh material={palette.coral} position={[0, -0.82, 0]}>
                <boxGeometry args={[0.24, 0.24, 0.24]} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

/** Island 6: Observatory signal tower */
function ObservatoryTowerDiorama({
  palette,
  speedRef,
  explodedFactorRef,
}: {
  palette: Palette;
  speedRef: React.MutableRefObject<number>;
  explodedFactorRef: React.MutableRefObject<number>;
}) {
  const domeRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const layer0Ref = useRef<THREE.Group>(null);
  const layer1Ref = useRef<THREE.Group>(null);
  const layer2Ref = useRef<THREE.Group>(null);
  const timeRef = useRef(0);

  useFrame((_, rawDelta) => {
    timeRef.current += Math.min(rawDelta, 0.08) * speedRef.current;
    const t = timeRef.current;
    if (domeRef.current) {
      domeRef.current.rotation.y = t * 0.28;
    }
    if (ring1Ref.current) {
      const k = (t * 0.36) % 1;
      ring1Ref.current.position.y = CAP_TOP_Y + 2.55 + k * 0.9;
      ring1Ref.current.scale.setScalar(0.5 + k * 1.65);
    }
    if (ring2Ref.current) {
      const k = ((t * 0.36) + 0.5) % 1;
      ring2Ref.current.position.y = CAP_TOP_Y + 2.55 + k * 0.9;
      ring2Ref.current.scale.setScalar(0.5 + k * 1.65);
    }
    const ef = explodedFactorRef.current;
    const layers = ISLAND_INSPECT_LAYERS[5];
    if (layer0Ref.current) layer0Ref.current.position.y = layers[0].offsetY * ef;
    if (layer1Ref.current) layer1Ref.current.position.y = layers[1].offsetY * ef;
    if (layer2Ref.current) layer2Ref.current.position.y = layers[2].offsetY * ef;
  });

  return (
    <group>
      <group ref={layer0Ref}>
        <FloatingIslandBase radius={2.05} depth={2.35} seed={6} palette={palette} />
      </group>

      {/* Layer 1: Stepped ivory observatory tower */}
      <group ref={layer1Ref}>
        <group position={[0, CAP_TOP_Y, 0]}>
          <mesh material={palette.ivory} position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.62, 0.78, 0.84, 8]} />
          </mesh>
          <mesh material={palette.lavender} position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.66, 0.66, 0.12, 8]} />
          </mesh>
          <mesh material={palette.ivory} position={[0, 1.24, 0]}>
            <cylinderGeometry args={[0.52, 0.58, 0.56, 8]} />
          </mesh>
        </group>
      </group>

      {/* Layer 2: Rotating dome, beacon spire & signal rings */}
      <group ref={layer2Ref}>
        <group position={[0, CAP_TOP_Y, 0]}>
          <group ref={domeRef} position={[0, 1.52, 0]}>
            <mesh material={palette.glass}>
              <sphereGeometry args={[0.52, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            </mesh>
            <mesh material={palette.gold} position={[0, 0.24, 0.38]} rotation={[Math.PI * 0.32, 0, 0]}>
              <cylinderGeometry args={[0.075, 0.095, 0.68, 8]} />
            </mesh>
          </group>
          <mesh material={palette.gold} position={[0, 2.22, 0]}>
            <cylinderGeometry args={[0.025, 0.045, 0.72, 6]} />
          </mesh>
          <mesh material={palette.goldGlow} position={[0, 2.58, 0]}>
            <sphereGeometry args={[0.11, 10, 10]} />
          </mesh>
        </group>
        <mesh ref={ring1Ref} material={palette.ringGlow} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.26, 0.31, 20]} />
        </mesh>
        <mesh ref={ring2Ref} material={palette.ringGlow} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.26, 0.31, 20]} />
        </mesh>
      </group>
    </group>
  );
}

function BobbingIsland({
  index,
  waypoint,
  highlightedIslandRef,
  hoveredIslandRef,
  unfoldedSetRef,
  isInspected = false,
  revealAll = false,
  lucidMode = false,
  renderDiorama,
}: {
  index: number;
  waypoint: IslandWaypoint3D;
  highlightedIslandRef: React.MutableRefObject<number>;
  hoveredIslandRef?: React.MutableRefObject<number>;
  unfoldedSetRef: React.MutableRefObject<Set<number>>;
  isInspected?: boolean;
  revealAll?: boolean;
  lucidMode?: boolean;
  renderDiorama: (
    speedRef: React.MutableRefObject<number>,
    explodedFactorRef: React.MutableRefObject<number>
  ) => React.ReactNode;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const flipGroupRef = useRef<THREE.Group>(null);
  const dioramaWrapRef = useRef<THREE.Group>(null);
  const paperPlaneRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const labelGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const speedRef = useRef<number>(1);
  const explodedFactorRef = useRef<number>(0);
  const explodedSpringRef = useRef<SpringState>({ value: 0, velocity: 0 });
  const flipProgressRef = useRef<number>(0);
  const phaseTimeRef = useRef<number>(0);
  const unfoldStateRef = useRef<{ started: boolean; progress: number; age: number }>({
    started: false,
    progress: 0,
    age: 0,
  });

  const inspectParts = ISLAND_INSPECT_LAYERS[index] ?? [];

  const haloMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#F5C86B',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    []
  );
  const planeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FBFAF7',
        emissive: '#FFE9D6',
        emissiveIntensity: 0.25,
        roughness: 0.55,
        metalness: 0.04,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1,
        depthWrite: false,
      }),
    []
  );

  const planeWingGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const verts = new Float32Array([
      // Left origami wing
      0, 0, -1.6,   -1.35, 0.26, 1.15,   0, 0.06, 0.72,
      // Right origami wing
      0, 0, -1.6,    0, 0.06, 0.72,      1.35, 0.26, 1.15,
      // Center keel fold
      0, 0, -1.6,    0, -0.34, 0.9,      0, 0.06, 0.72,
    ]);
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.computeVertexNormals();
    return g;
  }, []);

  // Reusable connector LineSegments geometry for exploded view (zero allocation in render loop)
  const { connectorLine, connectorGeo, connectorMat } = useMemo(() => {
    const segCount = 1 + inspectParts.length;
    const positions = new Float32Array(segCount * 6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: '#23283B',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const obj = new THREE.LineSegments(geo, mat);
    obj.visible = false;
    obj.frustumCulled = false;
    return { connectorLine: obj, connectorGeo: geo, connectorMat: mat };
  }, [inspectParts.length]);

  useEffect(() => {
    haloMat.color.set(lucidMode ? (index % 2 === 0 ? '#7FD8BE' : '#A78BFA') : '#F5C86B');
    connectorMat.color.set(lucidMode ? '#7FD8BE' : '#23283B');
  }, [connectorMat, haloMat, index, lucidMode]);

  useEffect(() => {
    return () => {
      haloMat.dispose();
      planeMat.dispose();
      planeWingGeo.dispose();
      connectorGeo.dispose();
      connectorMat.dispose();
    };
  }, [connectorGeo, connectorMat, haloMat, planeMat, planeWingGeo]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.08);
    const isHighlighted = highlightedIslandRef.current === index;
    const isHovered = hoveredIslandRef ? hoveredIslandRef.current === index : false;
    const targetSpeed = isHovered ? 2.6 : 1.0;
    speedRef.current = THREE.MathUtils.damp(speedRef.current, targetSpeed, 5.2, delta);
    phaseTimeRef.current += delta * speedRef.current;
    const t = phaseTimeRef.current;

    // 2. Island Exploded View spring (stiffness 260, damping 22)
    const nextSpring = stepSpring(
      explodedSpringRef.current,
      isInspected ? 1 : 0,
      EXPLODED_SPRING.stiffness,
      EXPLODED_SPRING.damping,
      delta
    );
    explodedSpringRef.current = nextSpring;
    const ef = Math.max(0, nextSpring.value);
    explodedFactorRef.current = ef;

    // 4. Lucid Gravity Flip (z toward pi over 2.5s; revert on exit)
    const flip = advanceGravityFlip(flipProgressRef.current, lucidMode, delta);
    flipProgressRef.current = flip.progress;
    if (flipGroupRef.current) {
      flipGroupRef.current.rotation.z = flip.rotationZ;
    }
    if (index === 0) {
      const nextGravity =
        flip.progress >= 0.99 ? 'inverted' : flip.progress <= 0.01 ? 'normal' : 'flipping';
      if (document.body.dataset.gravityFlip !== nextGravity) {
        document.body.dataset.gravityFlip = nextGravity;
      }
    }

    const uState = unfoldStateRef.current;
    uState.age += delta;
    if (!uState.started && (revealAll || isHighlighted || isHovered || isInspected || (index === 0 && uState.age > 0.15))) {
      uState.started = true;
      unfoldedSetRef.current.add(index);
      document.body.dataset.unfoldedIslands = String(unfoldedSetRef.current.size);
    }
    if (uState.started && uState.progress < 1) {
      const unfoldDuration = isInspected ? 0.22 : 1.15;
      uState.progress = Math.min(1, uState.progress + delta / unfoldDuration);
    }
    const unfoldPose = computeUnfoldPose(uState.progress);

    if (dioramaWrapRef.current) {
      dioramaWrapRef.current.scale.setScalar(unfoldPose.islandScale);
      dioramaWrapRef.current.rotation.x = unfoldPose.islandPitchX;
      dioramaWrapRef.current.visible = uState.progress > 0.04;
    }

    if (paperPlaneRef.current) {
      const showPlane = unfoldPose.planeOpacity > 0.02;
      paperPlaneRef.current.visible = showPlane;
      if (showPlane) {
        paperPlaneRef.current.scale.setScalar(unfoldPose.planeScale);
        paperPlaneRef.current.rotation.set(
          -0.08 + uState.progress * 0.35,
          Math.sin(t * 0.9 + index) * 0.16,
          Math.sin(t * 1.1 + index) * 0.08
        );
        planeMat.opacity = unfoldPose.planeOpacity;
      }
    }

    // Update exploded connector lines and Html label anchor positions in-place (zero allocations)
    const showExplodedHelpers = ef > 0.02 && uState.progress > 0.25;
    connectorLine.visible = showExplodedHelpers;
    if (showExplodedHelpers && inspectParts.length > 0) {
      const attr = connectorGeo.getAttribute('position') as THREE.BufferAttribute;
      const drawT = Math.min(1, ef);
      const bottomY = inspectParts[0].offsetY * ef;
      const topPart = inspectParts[inspectParts.length - 1];
      const fullTopY = topPart.labelAnchor[1] + topPart.offsetY * ef;
      const currentTopY = bottomY + (fullTopY - bottomY) * drawT;

      // Vertical central spine
      attr.setXYZ(0, 0, bottomY, 0);
      attr.setXYZ(1, 0, currentTopY, 0);

      for (let i = 0; i < inspectParts.length; i += 1) {
        const part = inspectParts[i];
        const py = part.labelAnchor[1] + part.offsetY * ef;
        const px = part.labelAnchor[0] * drawT;
        const pz = part.labelAnchor[2] * drawT;
        attr.setXYZ(2 + i * 2, 0, py, 0);
        attr.setXYZ(3 + i * 2, px, py, pz);

        const labelGrp = labelGroupRefs.current[i];
        if (labelGrp) {
          labelGrp.position.set(part.labelAnchor[0], py, part.labelAnchor[2]);
        }
      }
      attr.needsUpdate = true;
      connectorMat.opacity = Math.min(0.88, ef * 0.88);
    }

    if (groupRef.current) {
      groupRef.current.position.y =
        waypoint.position[1] + Math.sin(t * waypoint.bobSpeed + waypoint.phase) * waypoint.bobAmp;
      groupRef.current.rotation.z =
        Math.sin(t * waypoint.bobSpeed * 0.55 + waypoint.phase) * (isHighlighted ? 0.018 : 0.028);

      const targetScale = isInspected ? 1.16 : isHovered ? 1.14 : isHighlighted ? 1.1 : 0.94;
      const nextScale = THREE.MathUtils.damp(groupRef.current.scale.x, targetScale, 4.2, delta);
      groupRef.current.scale.setScalar(nextScale);
    }

    if (haloRef.current) {
      const targetOpacity = isInspected
        ? 0.68
        : isHighlighted
        ? (lucidMode ? 0.72 : isHovered ? 0.58 : 0.42) + Math.sin(t * 2.2) * 0.08
        : isHovered
        ? 0.36
        : lucidMode
        ? 0.34 + Math.sin(t * 1.6 + index) * 0.06
        : 0;
      haloMat.opacity = THREE.MathUtils.damp(haloMat.opacity, targetOpacity, 5.0, delta);
      haloRef.current.visible = haloMat.opacity > 0.01;
      const ringScale = 1 + Math.sin(t * 1.4) * 0.035;
      haloRef.current.scale.setScalar(ringScale);
    }
  });

  return (
    <group
      ref={groupRef}
      position={[waypoint.position[0], waypoint.position[1], waypoint.position[2]]}
    >
      <group ref={flipGroupRef}>
        <group ref={dioramaWrapRef} visible={false}>
          {renderDiorama(speedRef, explodedFactorRef)}
        </group>
        <group ref={paperPlaneRef} position={[0, 0.36, 0]}>
          <mesh geometry={planeWingGeo} material={planeMat} />
        </group>
        <mesh
          ref={haloRef}
          material={haloMat}
          position={[0, 0.27, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[2.22, 2.42, 32]} />
        </mesh>
        <primitive object={connectorLine} />
      </group>

      {isInspected &&
        inspectParts.map((part, layerIdx) => (
          <group
            key={part.label}
            ref={(el) => {
              labelGroupRefs.current[layerIdx] = el;
            }}
            position={[
              part.labelAnchor[0],
              part.labelAnchor[1] + part.offsetY,
              part.labelAnchor[2],
            ]}
          >
            <Html center zIndexRange={[14, 20]} style={{ pointerEvents: 'none' }}>
              <span
                data-testid={`inspect-label-${index}-${layerIdx}`}
                className={`font-mono-label inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] uppercase shadow-sm ring-1 transition-opacity duration-300 ${
                  lucidMode
                    ? 'bg-[#141A33]/92 text-[#7FD8BE] ring-[#7FD8BE]/35'
                    : 'bg-[#FBFAF7]/92 text-[#23283B] ring-[#23283B]/18'
                }`}
              >
                {part.label}
              </span>
            </Html>
          </group>
        ))}
    </group>
  );
}

export function ArchipelagoIslands({
  highlightedIslandRef,
  hoveredIslandRef,
  inspectedIslandIndex = null,
  revealAll = false,
  lucidMode = false,
}: {
  highlightedIslandRef: React.MutableRefObject<number>;
  hoveredIslandRef?: React.MutableRefObject<number>;
  inspectedIslandIndex?: number | null;
  revealAll?: boolean;
  lucidMode?: boolean;
}) {
  const palette = useSharedPalette();
  const unfoldedSetRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    palette.mint.emissive.set(lucidMode ? '#7FD8BE' : '#000000');
    palette.mint.emissiveIntensity = lucidMode ? 0.42 : 0;
    palette.lavender.emissive.set(lucidMode ? '#A78BFA' : '#000000');
    palette.lavender.emissiveIntensity = lucidMode ? 0.45 : 0;
    palette.goldGlow.emissiveIntensity = lucidMode ? 1.65 : 1.05;
    palette.coralGlow.emissiveIntensity = lucidMode ? 1.55 : 0.9;
  }, [lucidMode, palette]);

  useEffect(() => () => palette.dispose(), [palette]);

  return (
    <group name="driftlands-archipelago">
      <BobbingIsland
        index={0}
        waypoint={ISLAND_WAYPOINTS_3D[0]}
        highlightedIslandRef={highlightedIslandRef}
        hoveredIslandRef={hoveredIslandRef}
        unfoldedSetRef={unfoldedSetRef}
        isInspected={inspectedIslandIndex === 0}
        revealAll={revealAll}
        lucidMode={lucidMode}
        renderDiorama={(speedRef, explodedFactorRef) => (
          <RadarTreeDiorama palette={palette} speedRef={speedRef} explodedFactorRef={explodedFactorRef} />
        )}
      />
      <BobbingIsland
        index={1}
        waypoint={ISLAND_WAYPOINTS_3D[1]}
        highlightedIslandRef={highlightedIslandRef}
        hoveredIslandRef={hoveredIslandRef}
        unfoldedSetRef={unfoldedSetRef}
        isInspected={inspectedIslandIndex === 1}
        revealAll={revealAll}
        lucidMode={lucidMode}
        renderDiorama={(speedRef, explodedFactorRef) => (
          <GrowthTurbineDiorama palette={palette} speedRef={speedRef} explodedFactorRef={explodedFactorRef} />
        )}
      />
      <BobbingIsland
        index={2}
        waypoint={ISLAND_WAYPOINTS_3D[2]}
        highlightedIslandRef={highlightedIslandRef}
        hoveredIslandRef={hoveredIslandRef}
        unfoldedSetRef={unfoldedSetRef}
        isInspected={inspectedIslandIndex === 2}
        revealAll={revealAll}
        lucidMode={lucidMode}
        renderDiorama={(speedRef, explodedFactorRef) => (
          <LinkedPavilionsDiorama palette={palette} speedRef={speedRef} explodedFactorRef={explodedFactorRef} />
        )}
      />
      <BobbingIsland
        index={3}
        waypoint={ISLAND_WAYPOINTS_3D[3]}
        highlightedIslandRef={highlightedIslandRef}
        hoveredIslandRef={hoveredIslandRef}
        unfoldedSetRef={unfoldedSetRef}
        isInspected={inspectedIslandIndex === 3}
        revealAll={revealAll}
        lucidMode={lucidMode}
        renderDiorama={(speedRef, explodedFactorRef) => (
          <ClinicLoopDiorama palette={palette} speedRef={speedRef} explodedFactorRef={explodedFactorRef} />
        )}
      />
      <BobbingIsland
        index={4}
        waypoint={ISLAND_WAYPOINTS_3D[4]}
        highlightedIslandRef={highlightedIslandRef}
        hoveredIslandRef={hoveredIslandRef}
        unfoldedSetRef={unfoldedSetRef}
        isInspected={inspectedIslandIndex === 4}
        revealAll={revealAll}
        lucidMode={lucidMode}
        renderDiorama={(speedRef, explodedFactorRef) => (
          <MicroFactoryDiorama palette={palette} speedRef={speedRef} explodedFactorRef={explodedFactorRef} />
        )}
      />
      <BobbingIsland
        index={5}
        waypoint={ISLAND_WAYPOINTS_3D[5]}
        highlightedIslandRef={highlightedIslandRef}
        hoveredIslandRef={hoveredIslandRef}
        unfoldedSetRef={unfoldedSetRef}
        isInspected={inspectedIslandIndex === 5}
        revealAll={revealAll}
        lucidMode={lucidMode}
        renderDiorama={(speedRef, explodedFactorRef) => (
          <ObservatoryTowerDiorama palette={palette} speedRef={speedRef} explodedFactorRef={explodedFactorRef} />
        )}
      />
    </group>
  );
}
