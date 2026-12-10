// MIDI input: Web MIDI access, note mapping, velocity curve, "learn" mode.
(function (DV) {
  const U = DV.util;
  const MAP_KEY = 'drumvis.noteMap.v1';

  const input = (DV.input = {
    access: null,
    inputs: [],
    status: 'starting', // starting | unsupported | denied | none | connected
    selectedId: 'all',
    channel: -1, // -1 = omni, otherwise 0-15
    sensitivity: 1,
    curve: 0.75, // <1 makes soft hits react more
    hhOpen: 1, // 0 closed .. 1 open (from CC4)
    noteMap: null,
    learnPad: null,
    _hit: [], _choke: [], _status: [], _raw: [], _prog: [],

    onHit(fn) { this._hit.push(fn); },
    onChoke(fn) { this._choke.push(fn); },
    onStatus(fn) { this._status.push(fn); },
    onRaw(fn) { this._raw.push(fn); }, // every note-on, mapped or not (for HUD / learn UI)
    onProgram(fn) { this._prog.push(fn); }, // program change = kit dial on the TD-17

    loadMap() {
      try {
        const s = JSON.parse(localStorage.getItem(MAP_KEY));
        if (s && typeof s === 'object') { this.noteMap = s; return; }
      } catch (e) { /* ignore */ }
      this.noteMap = DV.defaultNoteMap();
    },
    saveMap() {
      try { localStorage.setItem(MAP_KEY, JSON.stringify(this.noteMap)); } catch (e) { /* ignore */ }
    },
    resetMap() { this.noteMap = DV.defaultNoteMap(); this.saveMap(); },
    notesFor(padId) {
      return Object.keys(this.noteMap)
        .filter((n) => this.noteMap[n].pad === padId)
        .map(Number)
        .sort((a, b) => a - b);
    },
    clearPad(padId) {
      for (const n of this.notesFor(padId)) delete this.noteMap[n];
      this.saveMap();
    },

    async init() {
      if (!navigator.requestMIDIAccess) {
        this.status = 'unsupported';
        return this._emitStatus();
      }
      try {
        this.access = await navigator.requestMIDIAccess({ sysex: false });
      } catch (e) {
        this.status = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'denied' : 'error';
        this.error = (e && e.message) || String(e);
        return this._emitStatus();
      }
      this.access.onstatechange = () => this._bind();
      this._bind();
    },

    _bind() {
      this.inputs = [];
      this.access.inputs.forEach((inp) => {
        this.inputs.push(inp);
        inp.onmidimessage = (e) => this._onMessage(inp, e);
      });
      this.status = this.inputs.length ? 'connected' : 'none';
      this._emitStatus();
    },

    _emitStatus() { this._status.forEach((fn) => fn(this.status, this.inputs)); },

    _onMessage(inp, e) {
      if (this.selectedId !== 'all' && inp.id !== this.selectedId) return;
      const d = e.data;
      if (!d || d.length < 2 || d[0] >= 0xf0) return; // ignore clock / sysex / active sensing
      const type = d[0] & 0xf0, ch = d[0] & 0x0f;
      if (this.channel >= 0 && ch !== this.channel) return;
      if (type === 0x90 && d[2] > 0) this.noteOn(d[1], d[2], 'midi', e.timeStamp);
      else if (type === 0xb0 && d[1] === 4) this.hhOpen = 1 - d[2] / 127; // TD-17 hi-hat pedal position
      else if (type === 0xc0) this._prog.forEach((fn) => fn(d[1], ch)); // kit dial turned
      else if (type === 0xa0 && d[2] > 0) {
        // Polyphonic aftertouch = cymbal choke on Roland modules.
        const m = this.noteMap[d[1]];
        if (m) this._choke.forEach((fn) => fn({ pad: m.pad, group: DV.PAD[m.pad] && DV.PAD[m.pad].group }));
      }
    },

    noteOn(note, rawVel, source, time) {
      if (this.learnPad) {
        // Move this note to the pad being learned.
        this.noteMap[note] = { pad: this.learnPad, zone: 'head' };
        this.saveMap();
        const pad = this.learnPad;
        this.learnPad = null;
        this._raw.forEach((fn) => fn({ note, rawVel, pad, zone: 'head', learned: true }));
        this.hit(pad, 'head', rawVel, note, source, time);
        return;
      }
      const m = this.noteMap[note];
      this._raw.forEach((fn) => fn({ note, rawVel, pad: m ? m.pad : null, zone: m ? m.zone : null }));
      if (m) this.hit(m.pad, m.zone, rawVel, note, source, time);
    },

    // Fire a hit directly (used by MIDI, keyboard and the demo groove).
    // `time` is the MIDI event's own timestamp when there is one: more precise than "now" for the coach's timing.
    hit(padId, zone, rawVel, note = null, source = 'midi', time) {
      const pad = DV.PAD[padId];
      if (!pad) return;
      const v = U.clamp(Math.pow(U.clamp(rawVel / 127), this.curve) * this.sensitivity, 0.03, 1);
      const now = performance.now();
      const t = typeof time === 'number' && time > 0 && Math.abs(time - now) < 1000 ? time : now;
      const ev = { pad: padId, group: pad.group, zone: zone || 'head', vel: v, raw: rawVel, note, source, time: t };
      this._hit.forEach((fn) => fn(ev));
    },
  });
  input.loadMap();
})(window.DV);
