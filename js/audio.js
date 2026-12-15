/*
  AUDIO KOSAN 7
  - Suara dibuat dengan Web Audio (lapisan noise, nada, dan reverb ruangan).
  - Kalau kamu menaruh file di assets/audio/ (footstep.mp3, creak.mp3, heartbeat.mp3,
    whisper.mp3, scare.mp3, ambient.mp3), file itu yang dipakai. Kalau tidak ada, pakai suara sintetis.
*/
(function () {
  "use strict";

  const FILES = {
    footstep: "assets/audio/footstep.mp3",
    creak: "assets/audio/creak.mp3",
    heartbeat: "assets/audio/heartbeat.mp3",
    whisper: "assets/audio/whisper.mp3",
    scare: "assets/audio/scare.mp3",
    ambient: "assets/audio/ambient.mp3"
  };

  let ac = null, master = null, sfx = null, amb = null, verb = null, noiseBuf = null;
  const buffers = {};
  let muted = false;
  let vol = { sfx: 0.9, amb: 0.5 };
  const now = () => ac.currentTime;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function makeImpulse(seconds, decay) {
    const len = Math.floor(ac.sampleRate * seconds);
    const buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  function makeNoise(seconds) {
    const len = Math.floor(ac.sampleRate * seconds);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function init() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(ac.destination);

    sfx = ac.createGain(); sfx.gain.value = vol.sfx; sfx.connect(master);
    amb = ac.createGain(); amb.gain.value = vol.amb; amb.connect(master);

    verb = ac.createConvolver();
    verb.buffer = makeImpulse(2.8, 3.2);
    const vg = ac.createGain(); vg.gain.value = 0.32;
    sfx.connect(verb); verb.connect(vg); vg.connect(master);

    noiseBuf = makeNoise(2);
    startDrone();
    loadFiles();
  }

  function loadFiles() {
    Object.entries(FILES).forEach(([key, url]) => {
      fetch(url)
        .then((r) => { if (!r.ok) throw new Error("tidak ada"); return r.arrayBuffer(); })
        .then((b) => ac.decodeAudioData(b))
        .then((d) => { buffers[key] = d; })
        .catch(() => { /* pakai suara sintetis */ });
    });
  }

  function playFile(key, vol, rate) {
    if (!buffers[key]) return false;
    const src = ac.createBufferSource();
    src.buffer = buffers[key];
    src.playbackRate.value = rate || 1;
    const g = ac.createGain();
    g.gain.value = vol;
    src.connect(g); g.connect(sfx);
    src.start();
    return true;
  }

  function noise(t, dur, vol, type, f1, f2, q) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const flt = ac.createBiquadFilter();
    flt.type = type; flt.frequency.setValueAtTime(f1, t); flt.Q.value = q || 1;
    if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(sfx);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }

  function tone(t, f1, dur, vol, type, f2, bus) {
    const o = ac.createOscillator();
    o.type = type || "sine";
    o.frequency.setValueAtTime(f1, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function startDrone() {
    if (buffers.ambient) return;
    [45, 46.6, 68].forEach((f, i) => {
      const o = ac.createOscillator();
      o.type = i === 2 ? "triangle" : "sawtooth";
      o.frequency.value = f;
      const lp = ac.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 160; lp.Q.value = 4;
      const g = ac.createGain(); g.gain.value = i === 2 ? 0.02 : 0.025;
      const lfo = ac.createOscillator(); lfo.frequency.value = 0.05 + i * 0.03;
      const lg = ac.createGain(); lg.gain.value = 60;
      lfo.connect(lg); lg.connect(lp.frequency);
      o.connect(lp); lp.connect(g); g.connect(amb);
      o.start(); lfo.start();
    });
  }

  window.KosanAudio = {
    setVolumes(sfxV, ambV) {
      vol = { sfx: sfxV, amb: ambV };
      if (sfx) sfx.gain.value = sfxV;
      if (amb) amb.gain.value = ambV;
    },

    start() {
      if (!ac) {
        init();
        setTimeout(() => { if (buffers.ambient) return; }, 0);
      }
      if (ac.state === "suspended") ac.resume();
    },

    step() {
      if (!ac) return;
      if (playFile("footstep", 0.7, rnd(0.9, 1.1))) return;
      const t = now();
      noise(t, 0.09, 0.28, "bandpass", rnd(850, 1100), null, 1.4);
      tone(t, rnd(95, 120), 0.12, 0.22, "sine", 55);
    },

    creak() {
      if (!ac) return;
      if (playFile("creak", 0.55, rnd(0.9, 1.05))) return;
      const t = now();
      tone(t, rnd(80, 100), 1.3, 0.06, "sawtooth", rnd(140, 170));
      noise(t + 0.05, 1.2, 0.07, "bandpass", 700, 2100, 6);
    },

    heartbeat() {
      if (!ac) return;
      if (playFile("heartbeat", 0.8, 1)) return;
      const t = now();
      tone(t, 62, 0.18, 0.5, "sine", 38);
      tone(t + 0.2, 55, 0.16, 0.38, "sine", 34);
    },

    whisper() {
      if (!ac) return;
      if (playFile("whisper", 0.35, rnd(0.95, 1.05))) return;
      const t = now();
      [0, 0.3, 0.62].forEach((d) => noise(t + d, rnd(0.18, 0.28), 0.05, "bandpass", rnd(1300, 2300), null, 8));
    },

    scare() {
      if (!ac) return;
      if (playFile("scare", 1, 1)) return;
      const t = now();
      noise(t, 1.5, 0.95, "highpass", 1400, 400, 0.7);
      tone(t, 760, 0.9, 0.32, "sawtooth", 170);
      tone(t, 44, 1.4, 0.9, "sine", 26);
    },

    pickup() {
      if (!ac) return;
      const t = now();
      tone(t, 880, 0.35, 0.18, "sine");
      tone(t + 0.08, 1320, 0.45, 0.12, "sine");
    },

    charge() {
      if (!ac) return;
      const t = now();
      tone(t, 220, 1.2, 0.1, "sine", 660);
      for (let i = 0; i < 4; i++) noise(t + i * 0.28, 0.03, 0.12, "highpass", 3000, null, 1);
    },

    // Suara jauh sesekali: pintu dibanting, ketukan pipa
    ambientEvent() {
      if (!ac) return;
      const t = now();
      if (Math.random() < 0.5) {
        noise(t, 0.7, 0.35, "lowpass", 300, 120, 1);
        tone(t, 70, 0.6, 0.25, "sine", 40, amb);
      } else {
        tone(t, 240, 0.25, 0.08, "triangle", 180, amb);
        tone(t + 0.4, 240, 0.25, 0.06, "triangle", 180, amb);
      }
    },

    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.85;
      return muted;
    },

    isMuted() { return muted; }
  };
})();
