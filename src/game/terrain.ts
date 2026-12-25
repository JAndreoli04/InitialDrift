import * as THREE from 'three';
import { MountainTrack, ROAD_WIDTH, TURNAROUND_RADIUS } from './track';

export function createTerrain(track: MountainTrack, low: boolean) {
  const columns = low ? 65 : 100, rows = low ? 85 : 130;
  const terrain = new THREE.PlaneGeometry(1600, 2100, columns, rows);
  terrain.rotateX(-Math.PI / 2); terrain.translate(-35, 0, -430);
  const vertices = terrain.attributes.position, colors: number[] = [];
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), z = vertices.getZ(i), near = track.closest(x, z);
    const roughness = Math.min(1, Math.max(0, near.distance - 14) / 75);
    vertices.setY(i, near.point.y - .55 + roughness * (Math.sin(x * .018) * 15 + Math.cos(z * .026) * 12 - 9));
    const shade = new THREE.Color('#65775b'); shade.multiplyScalar(.88 + Math.sin(x * .05 + z * .03) * .08 + roughness * .08);
    colors.push(shade.r, shade.g, shade.b);
  }

  // Lower the actual terrain triangle under each part of the road. A nearest-
  // sample height alone can cut across tight bends, especially at low quality.
  const carve = (x: number, z: number, height: number) => {
    const gx = (x + 835) / (1600 / columns), gz = (z + 1480) / (2100 / rows);
    const col = Math.floor(gx), row = Math.floor(gz), u = gx - col, v = gz - row;
    if (col < 0 || row < 0 || col >= columns || row >= rows) return;
    const a = row * (columns + 1) + col, b = a + 1, c = a + columns + 1, d = c + 1;
    const triangle = u + v <= 1 ? [a, b, c] : [d, c, b];
    const y = u + v <= 1
      ? vertices.getY(a) * (1 - u - v) + vertices.getY(b) * u + vertices.getY(c) * v
      : vertices.getY(d) * (u + v - 1) + vertices.getY(c) * (1 - u) + vertices.getY(b) * (1 - v);
    const excess = y - (height - .4);
    if (excess > 0) for (const i of triangle) vertices.setY(i, vertices.getY(i) - excess - .12);
  };
  for (const p of track.points) {
    for (const offset of [-6, -ROAD_WIDTH / 2 - 1.4, -4, 0, 4, ROAD_WIDTH / 2 + 1.4, 6]) carve(p.x + p.nx * offset, p.z + p.nz * offset, p.y);
  }
  for (const p of [track.points[0], track.points.at(-1)!]) {
    for (let r = 0; r <= TURNAROUND_RADIUS + 2; r += 3) for (let i = 0; i < 32; i++) {
      const angle = i / 32 * Math.PI * 2;
      carve(p.x + Math.cos(angle) * r, p.z + Math.sin(angle) * r, p.y);
    }
  }
  terrain.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); terrain.computeVertexNormals();
  return terrain;
}
