import * as THREE from 'three';
import { expect, it } from 'vitest';
import { mountainTrack, ROAD_WIDTH } from './track';
import { mountainSupport } from './world';

it('keeps mountain support clear of the upper road at both tunnels', () => {
  for (const section of mountainTrack.tunnels) {
    const mountain = mountainSupport(mountainTrack, section);
    let minimumClearance = Infinity;
    for (const mesh of mountain.children) {
      if (!(mesh instanceof THREE.Mesh)) continue;
      const { position } = mesh.geometry.attributes;
      const index = mesh.geometry.index;
      const count = index?.count ?? position.count;
      const vertexIndex = (i: number) => index?.getX(i) ?? i;
      for (let i = 0; i < count; i += 3) {
        const vertices = [0, 1, 2].map(corner => {
          const vertex = vertexIndex(i + corner);
          return [position.getX(vertex), position.getY(vertex), position.getZ(vertex)];
        });
        for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4 - a; b++) {
          const c = 4 - a - b;
          const x = (vertices[0][0] * a + vertices[1][0] * b + vertices[2][0] * c) / 4;
          const y = (vertices[0][1] * a + vertices[1][1] * b + vertices[2][1] * c) / 4;
          const z = (vertices[0][2] * a + vertices[1][2] * b + vertices[2][2] * c) / 4;
          const lowerY = mountainTrack.points.slice(section.startIndex, section.endIndex + 1)
            .reduce((best, lower) => Math.hypot(x - lower.x, z - lower.z) < best.distance
              ? { distance: Math.hypot(x - lower.x, z - lower.z), y: lower.y }
              : best, { distance: Infinity, y: 0 }).y;
          for (let j = section.upperIndex - 30; j < section.upperIndex + 30; j++) {
            const p = mountainTrack.points[j], q = mountainTrack.points[j + 1];
            const dx = q.x - p.x, dz = q.z - p.z, lengthSquared = dx * dx + dz * dz;
            const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / lengthSquared));
            const distance = Math.hypot(x - (p.x + dx * t), z - (p.z + dz * t));
            const roadY = p.y + (q.y - p.y) * t + .012;
            if (distance <= ROAD_WIDTH / 2 && roadY > lowerY + 1) {
              minimumClearance = Math.min(minimumClearance, roadY - y);
            }
          }
        }
      }
    }
    expect(Number.isFinite(minimumClearance)).toBe(true);
    expect(minimumClearance).toBeGreaterThan(.5);
  }
});
