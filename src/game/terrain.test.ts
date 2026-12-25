import { describe, expect, it } from 'vitest';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { createTerrain } from './terrain';
import { mountainTrack as track } from './track';

describe('mountain road clearance', () => {
  for (const low of [false, true]) it(`keeps terrain below both lanes along the whole pass on ${low ? 'Low' : 'High'}`, () => {
    const geometry = createTerrain(track, low), material = new MeshBasicMaterial(), terrain = new Mesh(geometry, material);
    terrain.updateMatrixWorld(true);
    const ray = new Raycaster(), down = new Vector3(0, -1, 0);
    let maximum = -Infinity;
    for (let i = 0; i < track.points.length; i += 3) {
      const p = track.points[i];
      for (const offset of [-6, -3, 0, 3, 6]) {
        ray.set(new Vector3(p.x + p.nx * offset, p.y + 50, p.z + p.nz * offset), down);
        const hit = ray.intersectObject(terrain)[0];
        expect(hit).toBeDefined();
        maximum = Math.max(maximum, hit.point.y - p.y);
      }
    }
    expect(maximum).toBeLessThan(-.05);
    geometry.dispose(); material.dispose();
  }, 10_000);
});
