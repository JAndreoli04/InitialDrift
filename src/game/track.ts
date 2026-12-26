import { Vector3 } from 'three';
import akinaLayout from './akina-layout.json';

export interface TrackPoint { x: number; y: number; z: number; nx: number; nz: number; distance: number }
export const ROAD_WIDTH = 14;
export const TURNAROUND_RADIUS = 20;

export class MountainTrack {
  points: TrackPoint[];
  length: number;

  constructor(layout: number[][] = akinaLayout) {
      const source = layout.map(([x, y, z]) => new Vector3(x, y, z));
      const distances = [0];
      for (let i = 1; i < source.length; i++) distances.push(distances[i - 1] + source[i].distanceTo(source[i - 1]));
      this.length = distances[distances.length - 1];
      const count = Math.ceil(this.length / 3);
      let segment = 0;
      this.points = Array.from({ length: count + 1 }, (_, i) => {
        const distance = this.length * i / count;
        while (segment < source.length - 2 && distances[segment + 1] < distance) segment++;
        const a = source[segment], b = source[segment + 1];
        const span = distances[segment + 1] - distances[segment];
        const p = a.clone().lerp(b, span ? (distance - distances[segment]) / span : 0);
        const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz) || 1;
        return { x: p.x, y: p.y, z: p.z, nx: dz / length, nz: -dx / length, distance };
      });
  }

  closest(x: number, z: number, previous?: number) {
    const start = previous === undefined ? 0 : Math.max(0, previous - 45);
    const end = previous === undefined ? this.points.length - 1 : Math.min(this.points.length - 1, previous + 45);
    let best = start;
    let square = Infinity;
    for (let i = start; i <= end; i++) {
      const p = this.points[i];
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < square) { best = i; square = d; }
    }
    let bestPoint = this.points[best];
    for (let i = Math.max(start, best - 1); i <= Math.min(end - 1, best); i++) {
      const a = this.points[i], b = this.points[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z;
      const lengthSquared = dx * dx + dz * dz;
      const t = lengthSquared ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSquared)) : 0;
      const px = a.x + dx * t, pz = a.z + dz * t;
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < square) {
        square = d;
        best = t < .5 ? i : i + 1;
        const nx = a.nx + (b.nx - a.nx) * t, nz = a.nz + (b.nz - a.nz) * t;
        const normalLength = Math.hypot(nx, nz) || 1;
        bestPoint = {
          x: px, y: a.y + (b.y - a.y) * t, z: pz,
          nx: nx / normalLength, nz: nz / normalLength,
          distance: a.distance + (b.distance - a.distance) * t,
        };
      }
    }
    return { point: bestPoint, index: best, offset: (x - bestPoint.x) * bestPoint.nx + (z - bestPoint.z) * bestPoint.nz, distance: Math.sqrt(square) };
  }

  contactPose(x: number, z: number, heading: number, frontOffset: number, rearOffset: number, previous?: number) {
    const wheelbase = frontOffset - rearOffset;
    if (Math.abs(wheelbase) < 1e-6) throw new RangeError('Front and rear axles must be separated');
    const fx = Math.sin(heading), fz = Math.cos(heading);
    let pitch = 0;
    let front = this.closest(x + fx * frontOffset, z + fz * frontOffset, previous).point;
    let rear = this.closest(x + fx * rearOffset, z + fz * rearOffset, previous).point;
    for (let i = 0; i < 5; i++) {
      const horizontalScale = Math.cos(pitch);
      front = this.closest(x + fx * frontOffset * horizontalScale, z + fz * frontOffset * horizontalScale, previous).point;
      rear = this.closest(x + fx * rearOffset * horizontalScale, z + fz * rearOffset * horizontalScale, previous).point;
      pitch = Math.asin(Math.max(-.95, Math.min(.95, (rear.y - front.y) / wheelbase)));
    }
    const y = (front.y + Math.sin(pitch) * frontOffset + rear.y + Math.sin(pitch) * rearOffset) / 2;
    return { y, pitch };
  }

  spawn(index = 5, reverse = false) {
    const p = this.points[index];
    return { x: p.x, y: p.y, z: p.z, heading: Math.atan2(-p.nz, p.nx) + (reverse ? Math.PI : 0), index };
  }

  endpoint(x: number, z: number) {
    for (const index of [0, this.points.length - 1]) {
      const p = this.points[index];
      const distance = Math.hypot(x - p.x, z - p.z);
      if (distance < TURNAROUND_RADIUS + 3) return { point: p, index, distance };
    }
    return null;
  }
}

export const mountainTrack = new MountainTrack();
