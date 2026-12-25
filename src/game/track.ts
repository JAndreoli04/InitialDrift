import { CatmullRomCurve3, Vector3 } from 'three';

export interface TrackPoint { x: number; y: number; z: number; nx: number; nz: number; distance: number }
export const ROAD_WIDTH = 14;
export const TURNAROUND_RADIUS = 20;

export class MountainTrack {
  points: TrackPoint[];
  length: number;

  constructor() {
    const control = [
      [200, 195, 80], [200, 190, -50], [150, 181, -140], [30, 172, -170],
      [-100, 165, -145], [-200, 158, -170], [-230, 150, -240], [-170, 142, -300],
      [-60, 134, -300], [80, 126, -270], [190, 118, -295], [230, 110, -370],
      [170, 102, -440], [40, 94, -450], [-90, 86, -425], [-210, 78, -455],
      [-260, 70, -530], [-220, 62, -605], [-100, 54, -625], [20, 46, -590],
      [150, 38, -615], [220, 30, -695], [180, 23, -780], [60, 16, -805],
      [-60, 9, -780], [-180, 3, -810], [-230, -3, -890], [-160, -9, -965],
      [-30, -15, -985], [100, -19, -955], [210, -23, -1000],
    ].map(([x, y, z]) => new Vector3(x, y, z));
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
    const p = this.points[best];
    return { point: p, index: best, offset: (x - p.x) * p.nx + (z - p.z) * p.nz, distance: Math.sqrt(square) };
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
