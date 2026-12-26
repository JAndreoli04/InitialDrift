import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { ArrowLeft, ArrowUpRight, Award, Flag, Gauge, MapPin, Pause, RotateCcw, Settings2 } from 'lucide-react';
import type { CarConfig } from '../game/cars';
import { GameRuntime, type HudSnapshot } from '../game/runtime';
import { trackForMap, type MapId } from '../game/track';
import type { Settings } from '../store';

const initialHud: HudSnapshot = { speed: 0, gear: 1, rpm: 1000, score: 0, combo: 0, multiplier: 1, bestCombo: 0, drifting: false, slip: 0, message: '', progress: 0, x: 0, z: 0, heading: Math.PI, reverse: false };

export function Drive({ car, map, settings, paused, setPaused, onSettings, onExit, onRecord, best, runtimeRef }: {
  car: CarConfig; map: MapId; settings: Settings; paused: boolean; setPaused: (paused: boolean | ((v: boolean) => boolean)) => void;
  onSettings: () => void; onExit: (target: 'home' | 'garage') => void; onRecord: (session: number, combo: number) => void;
  best: number; runtimeRef: MutableRefObject<GameRuntime | null>;
}) {
  const track = trackForMap(map);
  const route = track.points.filter((_, i) => i % 4 === 0).map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(' ');
  const xs = track.points.map(p => p.x), zs = track.points.map(p => p.z);
  const minX = Math.min(...xs) - 50, minZ = Math.min(...zs) - 50;
  const viewBox = `${minX} ${minZ} ${Math.max(...xs) - minX + 50} ${Math.max(...zs) - minZ + 50}`;
  const host = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ setPaused, onRecord }); callbacks.current = { setPaused, onRecord };
  const [hud, setHud] = useState(initialHud), [error, setError] = useState<'graphics' | 'car' | 'map' | null>(null);
  const [mapLoading, setMapLoading] = useState(map === 'akina-night');
  useEffect(() => {
    if (!host.current) return;
    let runtime: GameRuntime;
    try {
      runtime = new GameRuntime(host.current, car, settings, map, setHud, () => callbacks.current.setPaused(p => !p), (session, combo) => callbacks.current.onRecord(session, combo), error => { console.error('Unable to load the car:', error); setError('car'); }, () => setMapLoading(false), error => { console.error('Unable to load the map:', error); setError('map'); });
      runtimeRef.current = runtime;
    } catch (e) { console.error('Unable to start 3D driving:', e); setError('graphics'); return; }
    return () => { runtime.dispose(); runtimeRef.current = null; };
    // The runtime owns this driving session; settings are applied separately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [car.id, map]);
  useEffect(() => { runtimeRef.current?.setPaused(paused); }, [paused, runtimeRef]);
  useEffect(() => { runtimeRef.current?.setSettings(settings); }, [settings, runtimeRef]);

  return <main className="drive-screen">
    <div className="game-canvas" ref={host} />
    {error ? <div className="game-error"><Gauge size={44} /><h1>LET’S GET YOU RUNNING.</h1><p>{error === 'map' ? 'The mountain map could not be loaded. Check your connection and try again.' : error === 'car' ? 'The car model could not be loaded. Check your connection and try again.' : 'This game needs a browser with WebGL2 enabled. Try a current desktop browser with hardware acceleration switched on.'}</p><button className="button primary" onClick={() => onExit('home')}>BACK TO HOME <ArrowUpRight size={18} /></button></div> : <>
      {mapLoading && <div className="map-loading" role="status">LOADING AKINA NIGHT…</div>}
      <div className="game-vignette" />
      <header className="hud-top">
        <div className="hud-location"><span className="live-dot" /> <div><strong>MT. AKINA</strong><span>FREE DRIVE <i /> {hud.progress < .5 ? 'UPPER PASS' : 'LOWER PASS'}</span></div></div>
        <span className="hud-wordmark">INITIAL<span>DRIFT</span></span>
        <div className="hud-top-right"><div className="session-points"><span>SESSION SCORE</span><strong data-testid="session-score">{hud.score.toLocaleString()}</strong></div><button className="hud-pause" onClick={() => setPaused(true)} aria-label="Pause driving"><Pause size={20} /></button></div>
      </header>
      <div className={`drift-display ${hud.combo > 0 ? 'visible' : ''}`} aria-live="polite">
        <span>{hud.drifting ? 'KEEP IT SIDEWAYS' : 'HOLD THAT LINE'}</span><strong>{hud.combo.toLocaleString()}<em>×{hud.multiplier}</em></strong><div className="drift-meter"><i style={{ width: `${Math.min(100, hud.slip / 60 * 100)}%` }} /></div>
      </div>
      {hud.message && <div className={`score-message ${hud.message.includes('BANKED') ? 'banked' : ''}`}>{hud.message}</div>}
      <aside className="hud-map">
        <div className="map-heading"><MapPin size={13} /><span>{map === 'akina-night' ? 'AKINA NIGHT' : 'AKINA PASS'}</span><b>N ↑</b></div>
        <svg viewBox={viewBox} aria-label="Mountain road minimap"><path d={route} fill="none" stroke="rgba(240,242,220,.22)" strokeWidth="18" strokeLinecap="round" /><path d={route} fill="none" stroke="#e9ecd6" strokeWidth="7" strokeLinecap="round" /><circle cx={track.points[0].x} cy={track.points[0].z} r="9" fill="#d9f478" /><path d="M0,12 L-7,-7 L0,-3 L7,-7 Z" fill="#d9f478" stroke="#293629" strokeWidth="2" transform={`translate(${hud.x},${hud.z}) rotate(${-hud.heading * 180 / Math.PI})`} /></svg>
        <div className="map-bottom"><span>{(track.length / 1000).toFixed(1)} KM</span><span>OPEN ROAD</span></div>
      </aside>
      <div className="drive-hints"><span><kbd>W A S D</kbd> DRIVE</span><span><kbd>Q / E</kbd> SHIFT</span><span><kbd>SPACE</kbd> HANDBRAKE</span><span><kbd>R</kbd> RECOVER</span></div>
      <section className="speedometer" aria-label="Driving instruments">
        <div className="speed-car-label">{car.name} <span>{car.drive}</span></div>
        <div className="rpm-bars" aria-label={`${Math.round(hud.rpm)} RPM`}>{Array.from({ length: 24 }, (_, i) => <i key={i} className={`${hud.rpm / 8500 > i / 24 ? 'lit' : ''} ${i > 19 ? 'redline' : ''}`} />)}</div>
        <div className="speed-main"><div className={`gear ${hud.rpm > 6800 ? 'shift' : ''}`}><small>GEAR</small><b data-testid="gear">{hud.reverse ? 'R' : hud.gear}</b></div><strong data-testid="speed">{String(hud.speed).padStart(3, '0')}</strong><span>KM/H<br /><small>{hud.rpm > 6800 ? 'E ↑ SHIFT' : '5-SPEED MT'}</small></span></div>
        <div className="speed-bottom"><span><Award size={12} /> BEST {Math.max(best, hud.score).toLocaleString()}</span><span>{hud.drifting ? '● DRIFTING' : 'MAKE YOUR OWN LINE'}</span></div>
      </section>
      {paused && <div className="pause-backdrop"><section className="pause-panel" role="dialog" aria-modal="true" aria-label="Driving paused">
        <span className="eyebrow"><span className="live-dot" /> PIT STOP</span><h1>TAKE A<br /><em>BREATHER.</em></h1><p>The mountain isn’t going anywhere.</p>
        <div className="pause-score"><Flag size={18} /><div><span>SESSION SCORE</span><strong>{hud.score.toLocaleString()}</strong></div><div><span>BEST COMBO</span><strong>{Math.floor(hud.bestCombo).toLocaleString()}</strong></div></div>
        <button className="button primary" onClick={() => setPaused(false)}>BACK TO THE MOUNTAIN <ArrowUpRight size={20} /></button>
        <button className="button pause-secondary" onClick={onSettings}><Settings2 size={17} /> SETTINGS <ArrowUpRight size={16} /></button>
        <button className="button pause-secondary" onClick={() => { runtimeRef.current?.recover(); setPaused(false); }}><RotateCcw size={17} /> RECOVER CAR <ArrowUpRight size={16} /></button>
        <div className="pause-exit"><button onClick={() => onExit('garage')}><ArrowLeft size={15} /> GARAGE</button><button onClick={() => onExit('home')}>MAIN MENU <ArrowUpRight size={15} /></button></div>
        <span className="pause-note">ESC TO RESUME · COMPLETED POINTS SAVE AUTOMATICALLY</span>
      </section></div>}
    </>}
  </main>;
}
