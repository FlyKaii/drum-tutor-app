// Audio input: listens to music playing on the PC (or a mic / line-in) and
// exposes smoothed level, bass, mid, treble and a simple beat pulse (0..1).
(function (DV) {
  const U = DV.util;

  const audio = (DV.audio = {
    source: 'off', // 'off' | 'system' | 'device'
    deviceId: '',
    status: 'off', // off | starting | on | error
    error: '',
    gain: 1.5,
    level: 0, bass: 0, mid: 0, treble: 0, beat: 0,
    ctx: null, analyser: null, stream: null, node: null, freq: null, wave: null,
    _avgBass: 0, _lastBeat: 0, _listeners: [],

    onStatus(fn) { this._listeners.push(fn); },
    _emit() { this._listeners.forEach((fn) => fn(this.status, this.error)); },

    async devices() {
      try {
        const all = await navigator.mediaDevices.enumerateDevices();
        return all.filter((d) => d.kind === 'audioinput');
      } catch (e) { return []; }
    },

    // label: the device's name, used to find it again when its id changes between sessions.
    async start(source, deviceId = '', label = '') {
      this.stop();
      this.source = source; this.deviceId = deviceId; this.note = '';
      if (source === 'off') { this._emit(); return; }
      this.status = 'starting'; this.error = ''; this._emit();
      const clean = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
      try {
        let stream;
        if (source === 'system') {
          // The Windows app answers this automatically with the PC's own audio output (loopback).
          // In Chrome/Edge you pick a screen and tick "Share system audio".
          stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: clean, systemAudio: 'include' });
          if (!stream.getAudioTracks().length) {
            stream.getTracks().forEach((t) => t.stop());
            throw new Error('no audio was shared. Pick "Entire screen" and tick "Share system audio"');
          }
          stream.getVideoTracks().forEach((t) => t.stop()); // only the sound is needed
        } else {
          const open = (id) => navigator.mediaDevices.getUserMedia({ audio: id ? { ...clean, deviceId: { exact: id } } : clean });
          try {
            stream = await open(deviceId);
          } catch (e) {
            if (!deviceId || (e.name !== 'OverconstrainedError' && e.name !== 'NotFoundError')) throw e;
            // Saved id no longer valid: open the default input (which also unlocks device names),
            // then switch to the device with the saved name if it is still connected.
            stream = await open('');
            const match = label && (await this.devices()).find((d) => d.label === label);
            if (match) { stream.getTracks().forEach((t) => t.stop()); stream = await open(match.deviceId); this.deviceId = match.deviceId; }
            else { this.deviceId = ''; this.note = 'the saved input wasn’t found, so the default input is used'; }
          }
        }
        this.stream = stream;
        if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        await this.ctx.resume();
        this.node = this.ctx.createMediaStreamSource(stream);
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 2048;
        this.analyser.smoothingTimeConstant = 0.55;
        this.node.connect(this.analyser); // analysed only, never played back (no echo)
        this.freq = new Uint8Array(this.analyser.frequencyBinCount);
        this.wave = new Float32Array(this.analyser.fftSize);
        const track = stream.getAudioTracks()[0];
        if (track) track.addEventListener('ended', () => { if (this.stream === stream) { this.stop(); this.status = 'off'; this._emit(); } });
        this.status = 'on';
      } catch (e) {
        this.stop();
        this.status = 'error';
        this.error = (e && (e.message || e.name)) || String(e);
      }
      this._emit();
    },

    stop() {
      if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
      if (this.node) try { this.node.disconnect(); } catch (e) { /* ignore */ }
      this.stream = null; this.node = null; this.analyser = null;
      this.status = 'off';
    },

    // Average of FFT bins between two frequencies, 0..1
    _band(lo, hi) {
      const hz = this.ctx.sampleRate / this.analyser.fftSize;
      const a = Math.max(1, Math.floor(lo / hz)), b = Math.min(this.freq.length - 1, Math.ceil(hi / hz));
      let s = 0;
      for (let i = a; i <= b; i++) s += this.freq[i];
      return s / ((b - a + 1) * 255);
    },

    update(dt) {
      const ease = (cur, target, up, down) => cur + (target - cur) * (1 - Math.exp(-dt * (target > cur ? up : down)));
      this.beat *= Math.exp(-dt * 6);
      if (!this.analyser) {
        this.level = ease(this.level, 0, 1, 3); this.bass = ease(this.bass, 0, 1, 3);
        this.mid = ease(this.mid, 0, 1, 3); this.treble = ease(this.treble, 0, 1, 3);
        return;
      }
      this.analyser.getByteFrequencyData(this.freq);
      this.analyser.getFloatTimeDomainData(this.wave);
      let sum = 0;
      for (let i = 0; i < this.wave.length; i++) sum += this.wave[i] * this.wave[i];
      const rms = Math.sqrt(sum / this.wave.length);
      const g = this.gain;
      const bassRaw = this._band(30, 150);
      this.level = ease(this.level, U.clamp(rms * 3.2 * g), 25, 5);
      this.bass = ease(this.bass, U.clamp(Math.pow(bassRaw, 1.4) * 1.6 * g), 30, 6);
      this.mid = ease(this.mid, U.clamp(this._band(150, 2000) * 1.8 * g), 25, 6);
      this.treble = ease(this.treble, U.clamp(this._band(2000, 10000) * 3 * g), 25, 7);
      // Beat: bass jumps clearly above its recent average
      this._avgBass += (bassRaw - this._avgBass) * (1 - Math.exp(-dt * 2));
      const now = performance.now();
      if (bassRaw > this._avgBass * 1.3 + 0.04 && bassRaw > 0.2 && now - this._lastBeat > 230) {
        this._lastBeat = now; this.beat = 1;
      }
    },
  });
})(window.DV);
