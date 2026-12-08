// Drum kit model: pads, their look, and the Roland TD-17 default MIDI note map.
(function (DV) {
  // x/y = where the pad sits on screen (drummer's-eye view, hi-hat left, ride right).
  // group = what kind of instrument it is; scenes mostly react per group.
  DV.PADS = [
    { id: 'kick',    name: 'Kick',     group: 'kick',   hue: 330, x: 0.50, y: 0.74 },
    { id: 'snare',   name: 'Snare',    group: 'snare',  hue: 188, x: 0.36, y: 0.60 },
    { id: 'tom1',    name: 'Tom 1',    group: 'tom',    hue: 40,  x: 0.43, y: 0.37 },
    { id: 'tom2',    name: 'Tom 2',    group: 'tom',    hue: 20,  x: 0.57, y: 0.37 },
    { id: 'tom3',    name: 'Floor Tom',group: 'tom',    hue: 0,   x: 0.66, y: 0.62 },
    { id: 'hihat',   name: 'Hi-Hat',   group: 'hat',    hue: 95,  x: 0.19, y: 0.45 },
    { id: 'hhpedal', name: 'HH Pedal', group: 'hat',    hue: 130, x: 0.21, y: 0.80 },
    { id: 'crash1',  name: 'Crash 1',  group: 'cymbal', hue: 275, x: 0.29, y: 0.19 },
    { id: 'crash2',  name: 'Crash 2',  group: 'cymbal', hue: 235, x: 0.72, y: 0.17 },
    { id: 'ride',    name: 'Ride',     group: 'ride',   hue: 52,  x: 0.82, y: 0.38 },
    { id: 'aux',     name: 'Aux',      group: 'perc',   hue: 160, x: 0.86, y: 0.66 },
  ];
  DV.PAD = {};
  DV.PADS.forEach((p) => (DV.PAD[p.id] = p));

  // TD-17 factory note assignments (SETUP > MIDI > NOTE). Extra GM notes are
  // included so other kits mostly work out of the box too.
  const TD17 = {
    36: ['kick', 'head'],
    38: ['snare', 'head'], 40: ['snare', 'rim'], 37: ['snare', 'xstick'],
    48: ['tom1', 'head'], 50: ['tom1', 'rim'],
    45: ['tom2', 'head'], 47: ['tom2', 'rim'],
    43: ['tom3', 'head'], 58: ['tom3', 'rim'],
    46: ['hihat', 'open'], 26: ['hihat', 'open-edge'],
    42: ['hihat', 'closed'], 22: ['hihat', 'closed-edge'],
    44: ['hhpedal', 'pedal'],
    49: ['crash1', 'bow'], 55: ['crash1', 'edge'],
    57: ['crash2', 'bow'], 52: ['crash2', 'edge'],
    51: ['ride', 'bow'], 59: ['ride', 'edge'], 53: ['ride', 'bell'],
    27: ['aux', 'head'], 28: ['aux', 'rim'],
    // General MIDI extras
    35: ['kick', 'head'], 41: ['tom3', 'head'], 39: ['snare', 'rim'],
  };

  DV.defaultNoteMap = () => {
    const m = {};
    for (const n in TD17) m[n] = { pad: TD17[n][0], zone: TD17[n][1] };
    return m;
  };
})(window.DV);
