import { CARS, type CarId } from './game/cars';

export interface Settings {
  volume: number;
  sensitivity: number;
  quality: 'high' | 'low';
  shake: boolean;
}
export interface PersonalBest { session: number; combo: number }
export interface SaveData {
  version: 1;
  selectedCar: CarId;
  settings: Settings;
  records: Partial<Record<CarId, PersonalBest>>;
}

const KEY = 'initial-drift-v1';
export const DEFAULT_SETTINGS: Settings = { volume: 0.45, sensitivity: 1, quality: 'high', shake: true };
const clamp = (n: unknown, fallback: number, min: number, max: number) => typeof n === 'number' && Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;

export function readSave(): SaveData {
  const fallback: SaveData = { version: 1, selectedCar: 'ae86', settings: { ...DEFAULT_SETTINGS }, records: {} };
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!data || data.version !== 1) return fallback;
    const settings = data.settings || {};
    const records: SaveData['records'] = {};
    for (const car of CARS) {
      const record = data.records?.[car.id];
      if (record) records[car.id] = { session: clamp(record.session, 0, 0, 1e12), combo: clamp(record.combo, 0, 0, 1e12) };
    }
    return { version: 1, selectedCar: CARS.some(c => c.id === data.selectedCar) ? data.selectedCar : 'ae86', settings: { volume: clamp(settings.volume, .45, 0, 1), sensitivity: clamp(settings.sensitivity, 1, .6, 1.5), quality: settings.quality === 'low' ? 'low' : 'high', shake: typeof settings.shake === 'boolean' ? settings.shake : true }, records };
  } catch { return fallback; }
}

export function writeSave(data: SaveData) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* Private browsing can disable storage. */ }
}
