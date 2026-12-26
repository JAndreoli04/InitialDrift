import type { MapId } from './game/track';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronRight, CircleHelp, Flag, Gauge, Globe2, Mountain, Settings2, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { CarPreview } from './components/CarPreview';
import { Drive } from './components/Drive';
import { Modal } from './components/Modal';
import { CARS, getCar, type CarId } from './game/cars';
import type { GameRuntime } from './game/runtime';
import { readSave, writeSave, type Settings } from './store';

type Screen = 'home' | 'garage' | 'drive';
type Overlay = 'settings' | 'online' | 'controls' | null;
const format = (n: number) => n.toLocaleString();

function Wordmark({ onClick }: { onClick: () => void }) {
  return <button className="brand" onClick={onClick} aria-label="Initial Drift homepage"><span className="brand-mark"><i /><i /><i /></span><span>INITIAL<span>DRIFT<span className="brand-dot">®</span></span></span></button>;
}

function Key({ children }: { children: React.ReactNode }) { return <kbd>{children}</kbd>; }

function Controls({ compact = false }: { compact?: boolean }) {
  if (compact) return <div className="compact-controls"><span><Key>W A S D</Key> DRIVE</span><span><Key>Q / E</Key> SHIFT</span><span><Key>SPACE</Key> HANDBRAKE</span><span><Key>ESC</Key> PAUSE</span></div>;
  return <div className="control-grid">
    <div><Key>W</Key><span>THROTTLE<small>Give it some gas.</small></span></div><div><Key>S</Key><span>BRAKE / REVERSE<small>Slow in. Fast out.</small></span></div>
    <div><Key>A / D</Key><span>STEER<small>Countersteer to catch a slide.</small></span></div><div><Key>Q / E</Key><span>SHIFT DOWN / UP<small>Shift up when the revs climb.</small></span></div>
    <div><Key>SPACE</Key><span>HANDBRAKE<small>A quick tap starts the slide.</small></span></div><div><Key>R</Key><span>RECOVER<small>A fresh start on the road.</small></span></div>
  </div>;
}

export default function App() {
  const [save, setSave] = useState(readSave);
  const [screen, setScreen] = useState<Screen>('home');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [paused, setPaused] = useState(false);
  const [selectedMap, setSelectedMap] = useState<MapId>('classic');
  const previousVolume = useRef(save.settings.volume || .45);
  const runtimeRef = useRef<GameRuntime | null>(null);
  const car = getCar(save.selectedCar);
  useEffect(() => { writeSave(save); }, [save]);
  const selectCar = (id: CarId) => setSave(prev => ({ ...prev, selectedCar: id }));
  const settings = (patch: Partial<Settings>) => {
    if (patch.volume) previousVolume.current = patch.volume;
    setSave(prev => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  };
  const navigate = (target: Screen) => { setScreen(target); window.scrollTo({ top: 0, behavior: 'instant' }); };
  const record = useCallback((session: number, combo: number) => {
    setSave(prev => {
      const id = prev.selectedCar, old = prev.records[id] || { session: 0, combo: 0 };
      if (session <= old.session && combo <= old.combo) return prev;
      return { ...prev, records: { ...prev.records, [id]: { session: Math.max(old.session, Math.floor(session)), combo: Math.max(old.combo, Math.floor(combo)) } } };
    });
  }, []);
  const leaveDrive = (target: 'home' | 'garage') => { runtimeRef.current?.endSession(); setPaused(false); setOverlay(null); navigate(target); };

  return <>
    {screen === 'drive' ? <Drive car={car} map={selectedMap} settings={save.settings} paused={paused} setPaused={setPaused} onSettings={() => setOverlay('settings')} onExit={leaveDrive} onRecord={record} best={save.records[car.id]?.session || 0} runtimeRef={runtimeRef} /> : <div className="site-shell">
      <header className="site-header">
        <Wordmark onClick={() => navigate('home')} />
        <nav aria-label="Main navigation"><button className={screen === 'home' ? 'active' : ''} onClick={() => navigate('home')}>THE MOUNTAIN</button><button className={screen === 'garage' ? 'active' : ''} onClick={() => navigate('garage')}>THE GARAGE <span>{CARS.length.toString().padStart(2, '0')}</span></button><button onClick={() => setOverlay('controls')}>HOW TO PLAY <ArrowUpRight size={12} /></button></nav>
        <div className="header-actions"><span className="build-label"><span className="live-dot" /> FREE DRIVE / V.01</span><button className="icon-button sound-button" onClick={() => settings({ volume: save.settings.volume ? 0 : previousVolume.current })} aria-label={save.settings.volume ? 'Mute audio' : 'Unmute audio'}>{save.settings.volume ? <Volume2 size={19} /> : <VolumeX size={19} />}</button><button className="icon-button" onClick={() => setOverlay('settings')} aria-label="Open settings"><Settings2 size={20} /></button></div>
      </header>

      {screen === 'home' ? <main className="home-main">
        <section className="hero" aria-label="Welcome to Initial Drift">
          <img className="hero-art" src="/akina-key-art.png" alt="An anime illustration of a panda AE86 drifting around a mountain hairpin at dusk" fetchPriority="high" />
          <div className="hero-shade" />
          <div className="hero-topline"><span><span className="live-dot" /> A LOVE LETTER TO THE TOUGE</span><span>峠の伝説 <i /> EST. 1983</span></div>
          <div className="hero-copy"><span className="eyebrow">SIX RIDES. ONE MOUNTAIN.</span><h1>THE MOUNTAIN<br /><em>IS YOURS.</em></h1><p>No finish line. No pressure.<br />Just you, the car, and the next corner.</p><div className="hero-buttons"><button className="button primary" onClick={() => navigate('garage')}>PLAY SOLO <ArrowUpRight size={22} /></button><button className="button online-button" onClick={() => setOverlay('online')}><Globe2 size={17} /> ONLINE <span>SOON</span></button></div><button className="hero-help" onClick={() => setOverlay('controls')}><CircleHelp size={14} /> FIRST TIME ON THE MOUNTAIN? <ArrowRight size={14} /></button></div>
          <div className="hero-location"><span className="vertical-japanese">秋名山</span><div><span>THE HOME OF THE HAIRPIN</span><strong>MT. AKINA</strong><small>GUNMA, JAPAN <i /> ALT. 1,390 M</small></div><Mountain size={33} strokeWidth={1} /></div>
          <div className="hero-bottom"><span><Flag size={13} /> FREE DRIVE · UPHILL & DOWNHILL</span><span>SCROLL TO MEET THE LEGENDS <ArrowDown size={13} /></span></div>
        </section>

        <div className="mountain-strip"><span><span className="strip-number">01</span><strong>ALL FEEL. NO PHYSICS DEGREE.</strong><small>Arcade handling. Serious fun.</small></span><span><span className="strip-number">02</span><strong>MAKE EVERY CORNER COUNT.</strong><small>Link your drifts. Chase your best.</small></span><span><span className="strip-number">03</span><strong>YOUR PACE. YOUR MOUNTAIN.</strong><small>Take the long way down. Or up.</small></span></div>

        <section className="garage-section" aria-labelledby="garage-title"><div className="section-top"><div><span className="eyebrow">THE GARAGE <span className="tiny-slash">/</span> 01—{CARS.length.toString().padStart(2, '0')}</span><h2 id="garage-title">PICK YOUR LEGEND<span>.</span></h2></div><button className="text-link" onClick={() => navigate('garage')}>STEP INSIDE THE GARAGE <ArrowUpRight size={18} /></button></div>
          <div className="car-grid">{CARS.map((entry, i) => <button key={entry.id} className={`car-card ${entry.id === car.id ? 'selected' : ''}`} onClick={() => { selectCar(entry.id); navigate('garage'); }} aria-label={`Select ${entry.name}`}><div className="car-card-top"><span>{entry.maker} <i>/</i> {entry.year}</span><span>{(i + 1).toString().padStart(2, '0')}</span></div><CarPreview carId={entry.id} /><div className="car-card-bottom"><div><h3>{entry.name}</h3><span>{entry.code} <i /> {entry.drive} <i /> {entry.power} HP</span></div><span className="car-card-arrow"><ArrowUpRight size={20} /></span></div>{entry.id === car.id && <span className="selected-label"><span className="live-dot" /> YOUR CURRENT RIDE</span>}</button>)}</div>
        </section>
        <section className="controls-strip"><div className="controls-strip-title"><Gauge size={26} strokeWidth={1.3} /><div><strong>LESS LEARNING.<br />MORE SIDEWAYS.</strong><span>KEYBOARD REQUIRED. INSTINCT OPTIONAL.</span></div></div><Controls compact /><button className="round-arrow" onClick={() => setOverlay('controls')} aria-label="View all controls"><ArrowUpRight size={21} /></button></section>
      </main> : <main className="garage-main">
        <div className="garage-page-top"><button className="text-link" onClick={() => navigate('home')}><ArrowLeft size={16} /> BACK TO THE MOUNTAIN</button><span className="eyebrow">THE GARAGE <span className="tiny-slash">/</span> {CARS.length} KEYS. ALL YOURS.</span></div>
        <div className="garage-layout"><section className="garage-stage"><div className="stage-top"><span className="eyebrow">MEET YOUR NEXT OBSESSION</span><span className="stage-index">{(CARS.findIndex(c => c.id === car.id) + 1).toString().padStart(2, '0')}<small>/{CARS.length.toString().padStart(2, '0')}</small></span></div><span className="stage-ghost" aria-hidden="true">{car.code}</span><CarPreview carId={car.id} animated className="large-preview" /><div className="stage-bottom"><span><span className="live-dot" /> READY FOR THE MOUNTAIN</span><span>MADE FOR THE CORNERS.</span></div></section>
          <section className="garage-info" key={car.id}><span className="eyebrow">{car.maker} <span className="tiny-slash">/</span> {car.year} <span className="tiny-slash">/</span> {car.character}</span><h1>{car.fullName}<span>{car.code}</span></h1><p>{car.description}</p><div className="specs"><div><strong>{car.power}<small>HP</small></strong><span>POWER</span></div><div><strong>{car.weight}<small>KG</small></strong><span>WEIGHT</span></div><div><strong>{car.drive}</strong><span>DRIVETRAIN</span></div></div><div className="car-stats">{['ACCELERATION', 'HANDLING', 'DRIFT POTENTIAL'].map((label, i) => <div key={label}><span>{label}</span><div><i style={{ width: `${car.stats[i]}%` }} /></div></div>)}</div><div className="garage-record"><AwardIcon /><span>PERSONAL BEST</span><strong>{format(save.records[car.id]?.session || 0)}<small>PTS</small></strong></div><div className="map-choice" role="group" aria-label="Choose a map"><span>CHOOSE YOUR ROAD</span><div><button type="button" className={selectedMap === 'classic' ? 'selected' : ''} aria-pressed={selectedMap === 'classic'} onClick={() => setSelectedMap('classic')}><strong>AKINA CLASSIC</strong><small>Daytime · original route</small></button><button type="button" className={selectedMap === 'akina-night' ? 'selected' : ''} aria-pressed={selectedMap === 'akina-night'} onClick={() => setSelectedMap('akina-night')}><strong>AKINA NIGHT</strong><small>Midnight · new mountain pass</small></button></div></div><button className="button primary start-drive" onClick={() => { setPaused(false); navigate('drive'); }}>TAKE IT TO AKINA <ArrowUpRight size={22} /></button><span className="start-caption"><ShieldCheck size={12} /> NO TIMER. NO LIMITS. JUST THE LINE.</span><p className="touch-guidance">A physical keyboard is required to drive. For the best experience, play on desktop.</p></section>
        </div>
        <div className="garage-selectors">{CARS.map((entry, i) => <button key={entry.id} className={entry.id === car.id ? 'selected' : ''} onClick={() => selectCar(entry.id)}><span>{(i + 1).toString().padStart(2, '0')}</span><div><small>{entry.maker}</small><strong>{entry.name}</strong></div>{entry.id === car.id ? <Check size={18} /> : <ChevronRight size={18} />}</button>)}</div>
        <div className="garage-controls"><Controls compact /><button className="text-link" onClick={() => setOverlay('controls')}>DRIVING GUIDE <ArrowUpRight size={16} /></button></div>
      </main>}
      <footer className="site-footer"><span>INITIAL DRIFT <i>© 2026</i></span><span>BUILT FOR THE LOVE OF THE DRIVE.</span><span><span className="live-dot" /> YOUR PROGRESS STAYS WITH YOU</span></footer>
    </div>}

    {overlay === 'settings' && <Modal label="Game settings" onClose={() => setOverlay(null)}><span className="eyebrow">THE LITTLE ADJUSTMENTS</span><h2>MAKE IT<br /><em>YOUR OWN.</em></h2><p className="modal-intro">Settle in. Find your sweet spot.</p><div className="setting-row"><label htmlFor="volume"><Volume2 size={16} /> MASTER VOLUME</label><strong>{Math.round(save.settings.volume * 100)}%</strong><input id="volume" type="range" min="0" max="100" value={Math.round(save.settings.volume * 100)} onChange={e => settings({ volume: +e.target.value / 100 })} /></div><div className="setting-row"><label htmlFor="steering"><Gauge size={16} /> STEERING SENSITIVITY</label><strong>{save.settings.sensitivity.toFixed(1)}×</strong><input id="steering" type="range" min="0.6" max="1.5" step="0.1" value={save.settings.sensitivity} onChange={e => settings({ sensitivity: +e.target.value })} /></div><div className="setting-option"><div><strong>GRAPHICS QUALITY</strong><small>Low reduces shadows and rendering resolution.</small></div><div className="segmented">{(['low', 'high'] as const).map(quality => <button key={quality} className={save.settings.quality === quality ? 'active' : ''} onClick={() => settings({ quality })}>{quality.toUpperCase()}</button>)}</div></div><div className="setting-option"><div><strong>CAMERA SHAKE</strong><small>A little road feel. Your call.</small></div><button className={`toggle ${save.settings.shake ? 'on' : ''}`} onClick={() => settings({ shake: !save.settings.shake })} role="switch" aria-checked={save.settings.shake} aria-label="Camera shake"><i /></button></div><button className="button primary modal-done" onClick={() => setOverlay(null)}>LOOKING GOOD <Check size={19} /></button><span className="settings-saved"><ShieldCheck size={12} /> SETTINGS SAVE AUTOMATICALLY ON THIS DEVICE</span><p className="asset-credit">Modified 3D models: AE86 by <a href="https://sketchfab.com/3d-models/toyota-ae86-sprinter-trueno-zenki-a5737bf3cc9b4179a6e5ebe173ff70d9" target="_blank" rel="noreferrer">Martin Trafas</a>, FD by <a href="https://sketchfab.com/3d-models/mazda-rx-7-45cb02e634ed477a9a04bb19813443f2" target="_blank" rel="noreferrer">wallon</a>, R32 by <a href="https://sketchfab.com/3d-models/nissan-skyline-r32-gt-r-d739b0650f6b49e7a3b80d46106ed749" target="_blank" rel="noreferrer">David_Holiday</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a> · Low-poly model source/license details not supplied</p></Modal>}

    {overlay === 'online' && <Modal label="Online mode coming soon" onClose={() => setOverlay(null)} className="online-modal"><span className="eyebrow"><span className="live-dot" /> THE NEXT CHAPTER</span><div className="online-graphic"><Globe2 size={108} strokeWidth={.6} /><span>STAY TUNED</span><i /><i /></div><span className="coming-label">ONLINE MULTIPLAYER / COMING SOON</span><h2>GOOD THINGS<br /><em>TAKE A CORNER.</em></h2><p className="modal-intro">The rivals are on their way. Until then, get to know the mountain. Every corner is a head start.</p><button className="button primary" onClick={() => { setOverlay(null); navigate('garage'); }}>HIT THE ROAD SOLO <ArrowUpRight size={20} /></button></Modal>}

    {overlay === 'controls' && <Modal label="How to play" onClose={() => setOverlay(null)} className="controls-modal"><span className="eyebrow">A QUICK DRIVER’S BRIEFING</span><h2>FIND YOUR<br /><em>FLOW STATE.</em></h2><p className="modal-intro">Easy to pick up. Always another corner to get right.</p><Controls /><div className="drift-tip"><span>THE ART OF THE SLIDE</span><p>Build speed, steer into a corner, and tap the handbrake. Countersteer to hold the slide. Clean drifts above 25 km/h earn points; link them for up to a 5× multiplier. Straighten up for two seconds to bank your combo.</p></div><div className="controls-note"><Key>ESC</Key><span>Pause anytime. Drive uphill or downhill. There’s no clock to beat.</span></div><button className="button primary modal-done" onClick={() => setOverlay(null)}>GOT IT. LET’S DRIVE. <ArrowUpRight size={20} /></button></Modal>}
  </>;
}

function AwardIcon() { return <span className="award-icon"><Flag size={15} /></span>; }
