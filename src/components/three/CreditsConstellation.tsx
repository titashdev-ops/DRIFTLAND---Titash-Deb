import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { ISLAND_WAYPOINTS_3D } from '../../utils/flight';
import {
  CONSTELLATION_DRAW_SECONDS,
  computeConstellationDashState,
} from '../../utils/cinematics';

/**
 * Connects all six islands into a single continuous glyph using Line2 + LineMaterial
 * drawn smoothly via dashoffset over 1.8s during the Credits pullback shot.
 */
export function CreditsConstellation({
  active,
  lucidMode = false,
}: {
  active: boolean;
  lucidMode?: boolean;
}) {
  const { size } = useThree();
  const progressRef = useRef(0);
  const statusRef = useRef<'idle' | 'drawing' | 'drawn'>('idle');

  const { line2, totalLength, geometry, material } = useMemo(() => {
    // Visit outer perimeter vertices + inner spine to unite all 6 islands into one glyph
    const order = [0, 2, 4, 5, 3, 1, 0, 1, 2, 3, 4, 5];
    const positions: number[] = [];
    let lengthAcc = 0;

    for (let i = 0; i < order.length; i += 1) {
      const wp = ISLAND_WAYPOINTS_3D[order[i]];
      const x = wp.position[0];
      const y = wp.position[1] + 0.35;
      const z = wp.position[2];
      positions.push(x, y, z);

      if (i > 0) {
        const prev = ISLAND_WAYPOINTS_3D[order[i - 1]].position;
        lengthAcc += Math.hypot(
          x - prev[0],
          y - (prev[1] + 0.35),
          z - prev[2]
        );
      }
    }

    const lineGeo = new LineGeometry();
    lineGeo.setPositions(positions);

    const lineMat = new LineMaterial({
      color: lucidMode ? 0x7fd8be : 0xf59e0b,
      linewidth: 3.4,
      dashed: true,
      dashScale: 1,
      dashSize: Math.max(1, lengthAcc),
      gapSize: Math.max(2, lengthAcc + 2),
      dashOffset: Math.max(1, lengthAcc) + 0.05,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    lineMat.resolution.set(window.innerWidth || 1440, window.innerHeight || 900);

    const mesh = new Line2(lineGeo, lineMat);
    mesh.computeLineDistances();
    mesh.frustumCulled = false;
    mesh.name = 'credits-constellation';
    mesh.visible = false;

    return {
      line2: mesh,
      totalLength: Math.max(1, lengthAcc),
      geometry: lineGeo,
      material: lineMat,
    };
  }, []);

  useEffect(() => {
    material.color.set(lucidMode ? 0x7fd8be : 0xf59e0b);
  }, [lucidMode, material]);

  useEffect(() => {
    material.resolution.set(size.width || 1, size.height || 1);
  }, [material, size.width, size.height]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.08);
    if (active) {
      progressRef.current = Math.min(1, progressRef.current + dt / CONSTELLATION_DRAW_SECONDS);
    } else {
      progressRef.current = Math.max(0, progressRef.current - dt / 0.55);
    }

    const p = progressRef.current;
    line2.visible = p > 0.01;
    if (line2.visible) {
      const dash = computeConstellationDashState(p, totalLength);
      material.dashSize = dash.dashSize;
      material.gapSize = dash.gapSize;
      material.dashOffset = dash.dashOffset;
      material.opacity = dash.opacity;
    }

    const nextStatus: 'idle' | 'drawing' | 'drawn' =
      p >= 0.99 ? 'drawn' : p > 0.01 ? 'drawing' : 'idle';
    if (nextStatus !== statusRef.current) {
      statusRef.current = nextStatus;
      document.body.dataset.constellation = nextStatus;
    }
  });

  return <primitive object={line2} />;
}
