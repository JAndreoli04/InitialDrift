import type { VehicleState } from './simulation';

export class DrivingAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private engineGain?: GainNode;
  private engine?: OscillatorNode;
  private overtone?: OscillatorNode;
  private skidGain?: GainNode;
  private sources: AudioScheduledSourceNode[] = [];
  private volume = .45;

  start() {
    try {
      this.context = new AudioContext();
      const ctx = this.context;
      this.master = ctx.createGain(); this.master.gain.value = 0; this.master.connect(ctx.destination);
      this.engineGain = ctx.createGain(); this.engineGain.gain.value = .055;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 650;
      filter.connect(this.engineGain); this.engineGain.connect(this.master);
      this.engine = ctx.createOscillator(); this.engine.type = 'sawtooth'; this.engine.frequency.value = 38;
      this.overtone = ctx.createOscillator(); this.overtone.type = 'triangle'; this.overtone.frequency.value = 76;
      this.engine.connect(filter); this.overtone.connect(filter);
      this.engine.start(); this.overtone.start(); this.sources.push(this.engine, this.overtone);
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
      const skidFilter = ctx.createBiquadFilter(); skidFilter.type = 'bandpass'; skidFilter.frequency.value = 1500; skidFilter.Q.value = 1.4;
      this.skidGain = ctx.createGain(); this.skidGain.gain.value = 0;
      noise.connect(skidFilter); skidFilter.connect(this.skidGain); this.skidGain.connect(this.master); noise.start(); this.sources.push(noise);
      void ctx.resume().catch(() => {});
    } catch { /* Driving remains available when browser audio is disabled. */ }
  }

  setVolume(volume: number) { this.volume = volume; }
  update(vehicle: VehicleState, skid: boolean, paused: boolean) {
    if (!this.context || !this.master) return;
    const t = this.context.currentTime;
    this.master.gain.setTargetAtTime(paused ? 0 : this.volume, t, .12);
    this.engine?.frequency.setTargetAtTime(24 + vehicle.rpm / 38, t, .08);
    this.overtone?.frequency.setTargetAtTime(48 + vehicle.rpm / 19, t, .08);
    this.skidGain?.gain.setTargetAtTime(skid && !paused ? .075 : 0, t, .08);
  }
  dispose() {
    this.sources.forEach(source => { try { source.stop(); } catch { /* Already stopped. */ } });
    void this.context?.close().catch(() => {});
  }
}
