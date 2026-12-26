import { describe, expect, it } from 'vitest';
import { CARS } from './cars';
import { MountainTrack, mountainTrack as track, ROAD_WIDTH } from './track';
import { bankCombo, createScore, createVehicle, EMPTY_INPUT, recoverVehicle, shiftGear, stepVehicle, type DriveInput } from './simulation';

const throttle = { ...EMPTY_INPUT, throttle: true };

describe('arcade driving', () => {
  it('has a continuous mountain pass, safe spawns, and two reachable turnarounds', () => {
    expect(track.length).toBeGreaterThan(7000);
    expect(track.length).toBeLessThan(8000);
    expect(track.points[0].y).toBeGreaterThan(track.points.at(-1)!.y);
    const spawn = track.spawn();
    expect(track.closest(spawn.x, spawn.z).distance).toBeLessThan(.01);
    for (const p of [track.points[0], track.points.at(-1)!]) expect(track.endpoint(p.x, p.z)?.distance).toBe(0);
  });

  it('keeps vehicle height continuous between sampled road points', () => {
    let steepest = 2;
    for (let i = 2; i < track.points.length - 3; i++) {
      if (Math.abs(track.points[i + 1].y - track.points[i].y) > Math.abs(track.points[steepest + 1].y - track.points[steepest].y)) steepest = i;
    }
    const a = track.points[steepest], b = track.points[steepest + 1], t = .37;
    const state = createVehicle(track);
    Object.assign(state, { x: a.x + (b.x - a.x) * t, y: a.y, z: a.z + (b.z - a.z) * t, trackIndex: steepest });
    stepVehicle(state, EMPTY_INPUT, CARS[0], track, createScore(), 1 / 60);
    expect(state.y).toBeCloseTo(a.y + (b.y - a.y) * t, 5);
  });

  it('fits both axle contact heights to a steep downhill grade', () => {
    let steepest = 2;
    for (let i = 2; i < track.points.length - 3; i++) {
      if (track.points[i].y - track.points[i + 1].y > track.points[steepest].y - track.points[steepest + 1].y) steepest = i;
    }
    const point = track.points[steepest], heading = Math.atan2(-point.nz, point.nx);
    for (const frontSign of [1, -1]) {
      const frontOffset = 1.2 * frontSign, rearOffset = -frontOffset;
      const pose = track.contactPose(point.x, point.z, heading, frontOffset, rearOffset, steepest);
      const fx = Math.sin(heading), fz = Math.cos(heading), scale = Math.cos(pose.pitch);
      const front = track.closest(point.x + fx * frontOffset * scale, point.z + fz * frontOffset * scale, steepest).point;
      const rear = track.closest(point.x + fx * rearOffset * scale, point.z + fz * rearOffset * scale, steepest).point;
      expect(pose.y - Math.sin(pose.pitch) * frontOffset).toBeCloseTo(front.y, 2);
      expect(pose.y - Math.sin(pose.pitch) * rearOffset).toBeCloseTo(rear.y, 2);
    }
  });

  it('keeps the same trajectory with 30, 60, and 144 Hz render schedules', () => {
    function run(hz: number) {
      const state = createVehicle(track), score = createScore(); let accumulator = 0;
      for (let frame = 0; frame < hz * 2; frame++) {
        accumulator += 1 / hz;
        while (accumulator + 1e-9 >= 1 / 60) { stepVehicle(state, throttle, CARS[0], track, score, 1 / 60); accumulator -= 1 / 60; }
      }
      return state;
    }
    const base = run(60);
    for (const hz of [30, 144]) {
      const state = run(hz); expect(state.x).toBeCloseTo(base.x, 5); expect(state.z).toBeCloseTo(base.z, 5); expect(state.speed).toBeCloseTo(base.speed, 5);
    }
    expect(base.speed).toBeGreaterThan(8);
  });

  it('bounds manual gears and can pull away without a clutch in every gear', () => {
    const state = createVehicle(track);
    for (let i = 0; i < 12; i++) shiftGear(state, 1);
    expect(state.gear).toBe(5);
    for (let i = 0; i < 120; i++) stepVehicle(state, throttle, CARS[0], track, createScore(), 1 / 60);
    expect(state.speed).toBeGreaterThan(2);
    for (let i = 0; i < 12; i++) shiftGear(state, -1);
    expect(state.gear).toBe(1);
  });

  it('ramps steering toward its turn limit while the direction is held', () => {
    const state = createVehicle(track), score = createScore();
    const input = { ...EMPTY_INPUT, left: true };
    for (let i = 0; i < 6; i++) stepVehicle(state, input, CARS[0], track, score, 1 / 60);
    expect(state.steering).toBeGreaterThan(0);
    expect(state.steering).toBeLessThan(.5);
    for (let i = 0; i < 60; i++) stepVehicle(state, input, CARS[0], track, score, 1 / 60);
    expect(state.steering).toBeGreaterThan(.95);
  });

  it('accelerates quickly and reaches the first-gear limit', () => {
    const state = createVehicle(track);
    for (let i = 0; i < 60; i++) stepVehicle(state, throttle, CARS[0], track, createScore(), 1 / 60);
    expect(state.speed).toBeGreaterThan(10);
    for (let i = 0; i < 180; i++) stepVehicle(state, throttle, CARS[0], track, createScore(), 1 / 60);
    expect(state.speed).toBeGreaterThan(15);
    expect(state.speed).toBeCloseTo(18, 2);
  });

  it('lets throttle and steering hold more rear slip in an FR car', () => {
    const fr = createVehicle(track), awd = createVehicle(track), score = createScore();
    const spawn = track.spawn(40);
    for (const state of [fr, awd]) {
      Object.assign(state, { x: spawn.x, y: spawn.y, z: spawn.z, heading: spawn.heading, trackIndex: spawn.index });
      state.vx = Math.sin(state.heading) * 14;
      state.vz = Math.cos(state.heading) * 14;
      state.speed = 14;
    }
    const input = { ...EMPTY_INPUT, throttle: true, left: true };
    for (let i = 0; i < 45; i++) {
      stepVehicle(fr, input, CARS[0], track, score, 1 / 60);
      stepVehicle(awd, input, { ...CARS[0], drive: 'AWD' }, track, createScore(), 1 / 60);
    }
    expect(Math.abs(fr.slip)).toBeGreaterThan(Math.abs(awd.slip) + 5);
  });

  it('sustains a powered FR drift while holding a turn', () => {
    const openTrack = new MountainTrack(), point = openTrack.points[40];
    openTrack.closest = () => ({ point, index: 40, offset: 0, distance: 0 });
    openTrack.endpoint = () => null;
    const state = createVehicle(openTrack), score = createScore(), spawn = openTrack.spawn(40);
    Object.assign(state, { x: spawn.x, y: spawn.y, z: spawn.z, heading: spawn.heading, trackIndex: spawn.index });
    state.vx = Math.sin(state.heading) * 14;
    state.vz = Math.cos(state.heading) * 14;
    state.speed = 14;
    const input = { ...EMPTY_INPUT, throttle: true, left: true };
    for (let i = 0; i < 120; i++) stepVehicle(state, input, CARS[0], openTrack, score, 1 / 60);
    expect(score.driftTime).toBeGreaterThan(1);
    expect(score.drifting).toBe(true);
    expect(Math.abs(state.slip)).toBeGreaterThanOrEqual(12);
    expect(Math.abs(state.slip)).toBeLessThanOrEqual(85);
  });

  it('makes the handbrake slow the car without adding steering assistance', () => {
    const free = createVehicle(track), handbraked = createVehicle(track), score = createScore();
    const spawn = track.spawn(40);
    for (const state of [free, handbraked]) {
      Object.assign(state, { x: spawn.x, y: spawn.y, z: spawn.z, heading: spawn.heading, trackIndex: spawn.index });
      state.vx = Math.sin(state.heading) * 15;
      state.vz = Math.cos(state.heading) * 15;
      state.speed = 15;
    }
    const left = { ...EMPTY_INPUT, left: true };
    for (let i = 0; i < 6; i++) {
      stepVehicle(free, left, CARS[0], track, score, 1 / 60);
      stepVehicle(handbraked, { ...left, handbrake: true }, CARS[0], track, createScore(), 1 / 60);
    }
    expect(Math.abs(handbraked.speed)).toBeLessThan(Math.abs(free.speed));
    expect(Math.abs(handbraked.heading - spawn.heading)).toBeLessThan(Math.abs(free.heading - spawn.heading));
  });

  it('awards a moving slide and banks its combo after two seconds of clean driving', () => {
    const state = createVehicle(track), score = createScore();
    const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
    state.vx = fx * 15 + fz * 5; state.vz = fz * 15 - fx * 5;
    stepVehicle(state, EMPTY_INPUT, CARS[0], track, score, 1 / 60);
    expect(score.drifting).toBe(true); expect(score.combo).toBeGreaterThan(0);
    state.vx = fx * 10; state.vz = fz * 10;
    for (let i = 0; i < 122; i++) stepVehicle(state, EMPTY_INPUT, CARS[0], track, score, 1 / 60);
    expect(score.combo).toBe(0); expect(score.total).toBeGreaterThan(0); expect(score.bestCombo).toBe(score.total);
  });

  it('does not award stationary handbraking or reverse driving', () => {
    for (const input of [{ ...EMPTY_INPUT, handbrake: true, left: true }, { ...EMPTY_INPUT, brake: true, left: true }]) {
      const state = createVehicle(track), score = createScore();
      for (let i = 0; i < 200; i++) stepVehicle(state, input, CARS[2], track, score, 1 / 60);
      expect(score.combo).toBe(0); expect(score.total).toBe(0);
    }
  });

  it('penalizes wall contact and lets a car continue along the rail', () => {
    const state = createVehicle(track), score = createScore();
    score.combo = 500; score.multiplier = 3; score.total = 100;
    const spawn = track.spawn(40), p = track.points[40];
    Object.assign(state, { x: spawn.x + p.nx * ROAD_WIDTH, y: spawn.y, z: spawn.z + p.nz * ROAD_WIDTH, heading: spawn.heading, trackIndex: spawn.index });
    state.vx = -p.nz * 15 + p.nx * 4; state.vz = p.nx * 15 + p.nz * 4;
    stepVehicle(state, throttle, CARS[0], track, score, 1 / 60);
    expect(score.combo).toBe(0); expect(score.total).toBe(100); expect(score.message).toBe('WALL TAP');
    expect(track.closest(state.x, state.z, state.trackIndex).distance).toBeLessThan(9);
    expect(Math.hypot(state.vx, state.vz)).toBeGreaterThan(1);
  });

  it('recovers safely in the current travel direction and discards unbanked points', () => {
    const state = createVehicle(track), score = createScore();
    state.heading += Math.PI; state.x = 7; state.vx = 18; score.combo = 1000; score.total = 200;
    const heading = state.heading;
    recoverVehicle(state, score, track);
    expect(state.heading).toBeCloseTo(heading); expect(state.speed).toBe(0); expect(state.gear).toBe(1);
    expect(track.closest(state.x, state.z).distance).toBeLessThan(.01); expect(score.combo).toBe(0); expect(score.total).toBe(200);
  });

  it('applies multipliers once when banking and caps the multiplier at five', () => {
    const score = createScore(); score.combo = 201; score.multiplier = 5;
    bankCombo(score); bankCombo(score);
    expect(score.total).toBe(1005); expect(score.bestCombo).toBe(1005); expect(score.multiplier).toBe(1);
  });

  it('can travel the complete pass in both directions with every car', () => {
    // A simple road-following controller exercises all bends, grades, and endpoints.
    for (const car of CARS) for (const reverse of [false, true]) {
      const state = createVehicle(track), score = createScore();
      if (reverse) {
        const start = track.spawn(track.points.length - 6, true);
        Object.assign(state, { x: start.x, y: start.y, z: start.z, heading: start.heading, trackIndex: start.index });
      }
      for (let i = 0; i < 60000; i++) {
        const lookIndex = Math.max(0, Math.min(track.points.length - 1, state.trackIndex + (reverse ? -5 : 5)));
        const target = track.points[lookIndex];
        const heading = Math.atan2(target.x - state.x, target.z - state.z);
        const error = Math.atan2(Math.sin(heading - state.heading), Math.cos(heading - state.heading));
        const input: DriveInput = { ...EMPTY_INPUT, throttle: Math.abs(state.speed) < 11, brake: Math.abs(state.speed) > 12, left: error > .025, right: error < -.025 };
        stepVehicle(state, input, car, track, score, 1 / 60, .6);
        if ((!reverse && state.trackIndex > track.points.length - 12) || (reverse && state.trackIndex < 12)) break;
      }
      expect(reverse ? state.trackIndex : track.points.length - state.trackIndex, `${car.id} ${reverse ? 'uphill' : 'downhill'}`).toBeLessThan(14);
    }
  });
});
