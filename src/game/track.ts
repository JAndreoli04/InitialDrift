import { CatmullRomCurve3, Vector3 } from 'three';
import akinaLayout from './akina-layout.json';

export interface TrackPoint { x: number; y: number; z: number; nx: number; nz: number; distance: number }
export interface TrackTunnel { startIndex: number; endIndex: number; lowerIndex: number; upperIndex: number }
export const ROAD_WIDTH = 14;
export const TURNAROUND_RADIUS = 20;

const TRACK_CROSSINGS = [[73, 196], [459, 724]] as const;
const TUNNEL_CLEARANCE = 12.5;
const TUNNEL_HALF_LENGTH = 26;
const TUNNEL_RAMP_LENGTH = 70;

export class MountainTrack {
  points: TrackPoint[];
  length: number;
  tunnels: TrackTunnel[];

  constructor(layout?: number[][]) {
    if (layout) {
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
      this.tunnels = [];
      return;
    }
    const control = [
      [110, 435], [111, 418], [113, 399], [117, 382], [123, 366], [128, 350],
      [127, 338], [120, 328], [110, 323], [103, 326], [100, 335], [103, 345],
      [111, 354], [122, 363], [134, 371], [146, 372], [153, 365], [150, 354],
      [144, 341], [141, 328], [142, 311], [155, 300], [165, 285],
      [181, 267], [202, 251], [224, 239], [249, 234], [261, 225], [255, 214],
      [241, 208], [224, 210], [211, 207], [195, 208], [181, 211], [169, 207],
      [160, 208], [156, 216], [155, 228], [158, 238], [166, 237], [175, 228],
      [183, 221], [198, 220], [218, 222], [238, 223], [254, 220], [266, 213],
      [278, 213], [291, 220], [298, 217], [297, 208], [287, 199], [274, 192],
      [264, 186], [263, 176], [262, 166], [254, 162], [240, 160], [230, 157],
      [227, 147], [228, 133], [232, 126], [240, 126], [246, 132], [252, 129],
      [255, 120], [262, 114], [264, 104], [260, 93], [252, 83], [249, 75],
      [251, 67], [266, 67], [286, 69], [307, 72], [325, 77], [331, 82],
      [327, 89], [319, 96], [317, 106], [318, 116], [322, 123], [331, 123],
      [341, 117], [350, 112], [359, 112], [367, 116], [371, 125], [377, 132],
      [384, 134], [390, 129], [391, 119], [392, 109], [397, 101], [401, 101],
      [404, 111], [404, 116],
    ].map(([x, z]) => new Vector3((x - 250) * 3.2, 195 - (435 - z) * .65, (z - 435) * 3.2));
    const curve = new CatmullRomCurve3(control, false, 'centripetal');
    this.length = curve.getLength();
    const count = Math.ceil(this.length / 3);
    this.points = curve.getSpacedPoints(count).map((p, i) => {
      const t = curve.getTangentAt(i / count);
      const l = Math.hypot(t.x, t.z) || 1;
      return { x: p.x, y: p.y, z: p.z, nx: t.z / l, nz: -t.x / l, distance: this.length * i / count };
    });
    for (const p of this.points) {
      const startBlend = Math.max(0, Math.min(1, (p.distance - 25) / 30));
      const endBlend = Math.max(0, Math.min(1, (this.length - p.distance - 25) / 30));
      if (startBlend < 1) p.y = control[0].y + (p.y - control[0].y) * startBlend;
      if (endBlend < 1) p.y = control.at(-1)!.y + (p.y - control.at(-1)!.y) * endBlend;
    }
    this.tunnels = TRACK_CROSSINGS.map(([aIndex, bIndex]) => {
      const a = this.points[aIndex], b = this.points[bIndex];
      const lowerIndex = a.y < b.y ? aIndex : bIndex;
      const upperIndex = lowerIndex === aIndex ? bIndex : aIndex;
      const lower = this.points[lowerIndex], upper = this.points[upperIndex];
      const depth = Math.max(0, TUNNEL_CLEARANCE - (upper.y - lower.y));
      const centerDistance = lower.distance;
      for (const p of this.points) {
        const distance = Math.abs(p.distance - centerDistance);
        if (distance <= TUNNEL_HALF_LENGTH) p.y -= depth;
        else if (distance < TUNNEL_HALF_LENGTH + TUNNEL_RAMP_LENGTH) {
          const t = (distance - TUNNEL_HALF_LENGTH) / TUNNEL_RAMP_LENGTH;
          p.y -= depth * (1 - t * t * (3 - 2 * t));
        }
      }
      const startDistance = centerDistance - TUNNEL_HALF_LENGTH;
      const endDistance = centerDistance + TUNNEL_HALF_LENGTH;
      return {
        lowerIndex,
        upperIndex,
        startIndex: this.points.findIndex(p => p.distance >= startDistance),
        endIndex: this.points.findIndex(p => p.distance >= endDistance),
      };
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
export const akinaNightTrack = new MountainTrack(akinaLayout);
export type MapId = 'classic' | 'akina-night';
export const trackForMap = (map: MapId) => map === 'akina-night' ? akinaNightTrack : mountainTrack;
