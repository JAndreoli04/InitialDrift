import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, readSave, writeSave } from './store';

describe('local progress', () => {
  beforeEach(() => {
    const memory = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => memory.set(key, value) });
  });
  afterEach(() => vi.unstubAllGlobals());
  it('round-trips settings, selected car, and records', () => {
    const data = readSave(); data.selectedCar = 'r32-low'; data.settings.volume = .8; data.records['r32-low'] = { session: 900, combo: 500 };
    writeSave(data); expect(readSave()).toEqual(data);
  });
  it('sanitizes malformed settings and ignores unsupported save versions', () => {
    localStorage.setItem('initial-drift-v1', JSON.stringify({ version: 1, selectedCar: 'nope', settings: { volume: 5, sensitivity: -10, quality: 'ultra', shake: 'no' } }));
    expect(readSave()).toMatchObject({ selectedCar: 'ae86', settings: { volume: 1, sensitivity: .6, quality: 'high', shake: true } });
    localStorage.setItem('initial-drift-v1', '{invalid'); expect(readSave().settings).toEqual(DEFAULT_SETTINGS);
    localStorage.setItem('initial-drift-v1', '{"version":99}'); expect(readSave().selectedCar).toBe('ae86');
  });
  it('works when browser storage is blocked', () => {
    vi.stubGlobal('localStorage', { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } });
    const data = readSave(); expect(data.selectedCar).toBe('ae86'); expect(() => writeSave(data)).not.toThrow();
  });
});
