const fs = require('fs'), vm = require('vm');
class AB {
  constructor(o) { this.numberOfChannels = o.numberOfChannels; this.length = o.length; this.sampleRate = o.sampleRate;
    this._ch = []; for (let i = 0; i < o.numberOfChannels; i++) this._ch.push(new Float32Array(o.length)); }
  getChannelData(i) { return this._ch[i]; }
  copyToChannel(d, i) { this._ch[i].set(d.subarray(0, this.length)); }
}
global.AudioBuffer = AB;
global.TB_MODULE = () => {};
global.window = global;
global.OfflineAudioContext = class { createBuffer(n, l, s) { return new AB({ numberOfChannels: n, length: l, sampleRate: s }); } };
global.AudioContext = class { constructor() { this.sampleRate = 44100; } decodeAudioData(_b, ok, ko) { (ko || (() => {}))(new Error('stub')); } };
const src = fs.readFileSync(process.argv[2], 'utf8');
vm.runInThisContext(src + '\n;globalThis.SMP = SMP;', { filename: 'module-echantillons.js' });
const buf = fs.readFileSync(process.argv[3]);
const files = [{ name: require('path').basename(process.argv[3]), get: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) }];
SMP.importFiles(files, { progress: () => {} }).then((list) => {
  console.log('BANQUES CREEES : ' + list.length);
  for (const b of list) console.log('  - ' + b.name + '  | cat=' + b.cat + ' | pack=' + b.pack + ' | origin=' + b.origin + ' | kind=' + b.kind + ' | zones=' + b.zones.length + ' | samples=' + b.samples.length + ' | root0=' + (b.zones[0].root) + ' | sr=' + b.samples[0].buf.sampleRate);
  const bad = list.filter((b) => !b.zones.length || !b.samples.length);
  console.log(bad.length ? 'ECHEC : ' + bad.length + ' banque(s) vide(s)' : 'OK : toutes les banques ont zones + sons');
}).catch((e) => { console.error('ECHEC', e && e.message || e); process.exitCode = 1; });

