import type { CarConfig } from './cars';
import { MountainTrack, ROAD_WIDTH, TURNAROUND_RADIUS } from './track';

export interface DriveInput { throttle: boolean; brake: boolean; left: boolean; right: boolean; handbrake: boolean }
export const EMPTY_INPUT: DriveInput = { throttle: false, brake: false, left: false, right: false, handbrake: false };
export interface VehicleState {
  x: number; y: number; z: number; heading: number;
  vx: number; vz: number; speed: number; gear: number; rpm: number;
  steering: number; slip: number; trackIndex: number; collisionCooldown: number;
}
export interface ScoreState {
  total: number; combo: number; multiplier: number; bestCombo: number;
  driftTime: number; cleanTime: number; drifting: boolean; message: string; messageTime: number;
}
export const createScore = (): ScoreState => ({ total: 0, combo: 0, multiplier: 1, bestCombo: 0, driftTime: 0, cleanTime: 0, drifting: false, message: '', messageTime: 0 });
export const createVehicle = (track: MountainTrack): VehicleState => {
  const p = track.spawn();
  return { x: p.x, y: p.y, z: p.z, heading: p.heading, vx: 0, vz: 0, speed: 0, gear: 1, rpm: 1000, steering: 0, slip: 0, trackIndex: p.index, collisionCooldown: 0 };
};

export function shiftGear(state: VehicleState, direction: -1 | 1) {
  state.gear = Math.max(1, Math.min(5, state.gear + direction));
}

export function bankCombo(score: ScoreState) {
  if (score.combo > 0) {
    const earned = Math.floor(score.combo * score.multiplier);
    score.total += earned;
    score.bestCombo = Math.max(score.bestCombo, earned);
    score.message = `+${earned.toLocaleString()} BANKED`;
    score.messageTime = 2.5;
  }
  score.combo = 0; score.multiplier = 1; score.driftTime = 0; score.cleanTime = 0; score.drifting = false;
}

export function cancelCombo(score: ScoreState, message = 'WALL TAP') {
  score.combo = 0; score.multiplier = 1; score.driftTime = 0; score.cleanTime = 0; score.drifting = false;
  score.message = message; score.messageTime = 1.6;
}

export function recoverVehicle(state: VehicleState, score: ScoreState, track: MountainTrack) {
  const p = track.points[state.trackIndex];
  const tangent = Math.atan2(-p.nz, p.nx);
  const reverse = Math.cos(state.heading - tangent) < 0;
  const spawn = track.spawn(state.trackIndex, reverse);
  Object.assign(state, { x: spawn.x, y: spawn.y, z: spawn.z, heading: spawn.heading, vx: 0, vz: 0, speed: 0, steering: 0, slip: 0, gear: 1, rpm: 1000, collisionCooldown: 1 });
  cancelCombo(score, 'BACK ON THE LINE');
}

const GEARS = [0, 18, 31, 44, 57, 72];

export function stepVehicle(state: VehicleState, input: DriveInput, car: CarConfig, track: MountainTrack, score: ScoreState, dt: number, sensitivity = 1) {
  dt = Math.min(dt, 1 / 30);
  state.collisionCooldown = Math.max(0, state.collisionCooldown - dt);
  score.messageTime = Math.max(0, score.messageTime - dt);
  const oldFX = Math.sin(state.heading), oldFZ = Math.cos(state.heading);
  let forward = state.vx * oldFX + state.vz * oldFZ;
  const rearWheelDrive = car.drive === 'FR';
  const steerTarget = ((input.left ? 1 : 0) - (input.right ? 1 : 0)) * sensitivity;
  state.steering += (steerTarget - state.steering) * (1 - Math.exp(-4 * dt));
  const limit = GEARS[state.gear];
  let force = 0;
  if (input.throttle) force += car.acceleration * Math.max(.25, 1 - Math.max(0, forward) / (limit * 1.32)) * (1 - (state.gear - 1) * .105);
  if (input.brake) force -= forward > 1 ? 17 : forward > -5 ? 5 : 0;
  if (!input.throttle && !input.brake && Math.abs(forward) < .12) forward = 0;
  force -= Math.sign(forward) * (.24 + forward * forward * .0018);
  if (input.handbrake && Math.abs(forward) > 1) force -= Math.sign(forward) * 4.8;
  forward += force * dt;
  if (input.throttle) forward = Math.min(forward, limit);
  forward = Math.max(-5.5, forward);
  const oldLateral = state.vx * oldFZ - state.vz * oldFX;
  state.vx = oldFX * forward + oldFZ * oldLateral;
  state.vz = oldFZ * forward - oldFX * oldLateral;
  const pace = Math.abs(forward);
  const powerSlide = rearWheelDrive && input.throttle
    ? Math.min(1, pace / 12) * Math.abs(state.steering)
    : 0;
  const currentSlip = Math.atan2(oldLateral, Math.max(.1, Math.abs(forward))) * 180 / Math.PI;
  const driftYawScale = 1 - powerSlide * Math.min(.5, Math.max(0, (Math.abs(currentSlip) - 25) / 60) * .5);
  const yawRate = state.steering * car.agility * (.32 + Math.min(pace, 27) * .05) / (1 + Math.max(0, pace - 27) * .025) * (1 + powerSlide * .6) * driftYawScale;
  state.heading += yawRate * Math.sign(forward) * Math.min(1, pace / 3) * dt;
  const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
  const newForward = state.vx * fx + state.vz * fz;
  let lateral = state.vx * fz - state.vz * fx;
  lateral -= state.steering * powerSlide * 5.5 * dt;
  const grip = Math.max(.18, car.grip * (1 - Math.abs(state.steering) * .78 - powerSlide * .28) + (pace < 9 ? 1.2 : 0));
  lateral *= Math.exp(-grip * dt);
  state.vx = fx * newForward + fz * lateral;
  state.vz = fz * newForward - fx * lateral;
  state.x += state.vx * dt; state.z += state.vz * dt;
  const nearest = track.closest(state.x, state.z, state.trackIndex);
  state.trackIndex = nearest.index;
  state.y += (nearest.point.y - state.y) * Math.min(1, 14 * dt);
  let hit = false;
  const endpoint = track.endpoint(state.x, state.z);
  const onRoad = nearest.index > 1 && nearest.index < track.points.length - 2 && Math.abs(nearest.offset) <= ROAD_WIDTH / 2 + .6;
  if (endpoint && !onRoad) {
    if (endpoint.distance > TURNAROUND_RADIUS - 1.5) {
      const ratio = (TURNAROUND_RADIUS - 1.6) / endpoint.distance;
      state.x = endpoint.point.x + (state.x - endpoint.point.x) * ratio;
      state.z = endpoint.point.z + (state.z - endpoint.point.z) * ratio;
      hit = true;
    }
  } else if (!endpoint && Math.abs(nearest.offset) > ROAD_WIDTH / 2 + .6) {
    const side = Math.sign(nearest.offset) * (ROAD_WIDTH / 2 + .4);
    state.x = nearest.point.x + nearest.point.nx * side;
    state.z = nearest.point.z + nearest.point.nz * side;
    hit = true;
  }
  if (hit) {
    // Retain the tangent component, so scraping a rail never traps the car.
    const p = nearest.point;
    const outward = state.vx * p.nx + state.vz * p.nz;
    state.vx -= outward * p.nx * 1.08; state.vz -= outward * p.nz * 1.08;
    if (state.collisionCooldown <= 0) {
      state.vx *= .55; state.vz *= .55;
      state.collisionCooldown = .7;
      cancelCombo(score);
    }
  }
  state.speed = Math.hypot(state.vx, state.vz) * Math.sign(newForward || 1);
  state.slip = Math.atan2(lateral, Math.max(.1, Math.abs(newForward))) * 180 / Math.PI;
  state.rpm = Math.min(8200, 1000 + Math.abs(state.speed) / limit * 7000 + (input.throttle ? 180 : 0));
  const angle = Math.abs(state.slip);
  score.drifting = !hit && state.collisionCooldown === 0 && state.speed * 3.6 > 25 && angle >= 12 && angle <= 85;
  if (score.drifting) {
    score.cleanTime = 0; score.driftTime += dt;
    score.multiplier = Math.min(5, 1 + Math.floor(score.driftTime / 2));
    score.combo += state.speed * (angle / 24) * 9 * dt;
  } else if (score.combo > 0) {
    score.cleanTime += dt;
    if (score.cleanTime >= 2) bankCombo(score);
  }
}
