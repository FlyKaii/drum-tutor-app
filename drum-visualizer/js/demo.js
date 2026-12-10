// A built-in groove so you can preview scenes without the kit plugged in.
(function (DV) {
  const U = DV.util;
  DV.demo = {
    on: false,
    bpm: 108,
    t: 0, step: 0, nextAt: 0,
    toggle(force) {
      this.on = force === undefined ? !this.on : !!force;
      this.t = 0; this.step = 0; this.nextAt = 0;
      return this.on;
    },
    update(dt) {
      if (!this.on) return;
      this.t += dt;
      const stepDur = 60 / this.bpm / 4; // 16th notes
      while (this.t >= this.nextAt) {
        this.play(this.step++);
        this.nextAt += stepDur;
      }
    },
    play(s) {
      const hit = (pad, zone, v) =>
        DV.input.hit(pad, zone, Math.round(U.clamp(v + U.rand(-10, 10), 1, 127)), null, 'demo');
      const i = s % 16;
      const bar = Math.floor(s / 16) % 4;
      const section = Math.floor(s / 64) % 2; // alternate hats / ride every 4 bars

      if (i === 0 && bar === 0) {
        hit(section ? 'crash2' : 'crash1', s % 128 === 0 ? 'edge' : 'bow', 120);
        hit('kick', 'head', 120);
      }

      if (bar === 3 && i >= 8) {
        // Tom fill
        const fill = ['tom1', 'tom1', 'tom2', 'tom2', 'tom3', 'tom3', 'snare', 'snare'];
        hit(fill[i - 8], 'head', 80 + (i - 8) * 5);
        if (i === 8 || i === 12) hit('kick', 'head', 100);
        return;
      }

      // Kick
      if ((i === 0 && bar !== 0) || i === 8 || i === 10 || (bar % 2 === 1 && i === 6)) hit('kick', 'head', i === 0 ? 115 : 95);
      // Snare (with ghost notes)
      if (i === 4 || i === 12) hit('snare', bar === 2 && i === 12 ? 'rim' : 'head', 112);
      else if ((i === 7 || i === 15) && Math.random() < 0.6) hit('snare', 'head', 30);
      // Hats or ride
      if (section === 0) {
        if (i % 2 === 0) hit('hihat', bar === 1 && i === 14 ? 'open' : 'closed', i % 4 === 0 ? 95 : 60);
        if (bar === 2 && i === 2) hit('hhpedal', 'pedal', 60);
      } else {
        if (i % 2 === 0) hit('ride', i % 4 === 0 ? 'bell' : 'bow', i % 4 === 0 ? 90 : 65);
        if (i === 4 || i === 12) hit('hhpedal', 'pedal', 55);
      }
      if (bar === 2 && i === 14) hit('aux', 'head', 85);
    },
  };
})(window.DV);
