// Web MIDI input from electronic drum kits (General MIDI drum map + common e-kit extras).
const MAP = {
  35: 'kick', 36: 'kick',
  37: 'snare', 38: 'snare', 40: 'snare', 39: 'snare',
  42: 'hihat', 44: 'hihat', 46: 'hihat', 22: 'hihat', 26: 'hihat',
  49: 'crash', 57: 'crash', 52: 'crash', 55: 'crash',
  51: 'ride', 59: 'ride', 53: 'ride',
  48: 'tom1', 50: 'tom1',
  45: 'tom2', 47: 'tom2',
  41: 'floor', 43: 'floor', 58: 'floor',
};

export async function connectMidi(onHit) {
  if (!navigator.requestMIDIAccess) throw new Error('Web MIDI is not supported in this browser (try Chrome or Edge).');
  const access = await navigator.requestMIDIAccess();
  const names = [];
  const bind = () => {
    names.length = 0;
    for (const input of access.inputs.values()) {
      names.push(input.name);
      input.onmidimessage = e => {
        const [st, note, vel] = e.data;
        if ((st & 0xf0) === 0x90 && vel > 0) {
          const inst = MAP[note];
          if (inst) onHit(inst, vel / 127, e.timeStamp);
        }
      };
    }
  };
  bind();
  access.onstatechange = bind;
  return names;
}
