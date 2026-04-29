/* ============================================================
   INTERIOR ARCHITECT: DREAM SPACE STUDIO — script.js
   Complete game logic, state management, all 10 stages
   ============================================================ */

'use strict';

/* ─────────────────────────────────────────────
   AUDIO ENGINE — Full BGM Sequencer + SFX
   Uses Web Audio API to play real melodic music
   ───────────────────────────────────────────── */
const Audio = (() => {
  let ctx = null, muted = false;
  let masterGain = null, bgGain = null, sfxGain = null;
  let bgmTimer = null, bgmStep = 0, currentMode = null;

  // ── Note frequencies (Hz) ──
  const NOTE = {
    C3:130.8, D3:146.8, E3:164.8, F3:174.6, G3:196.0, A3:220.0, B3:246.9,
    C4:261.6, D4:293.7, E4:329.6, F4:349.2, G4:392.0, A4:440.0, B4:493.9,
    C5:523.3, D5:587.3, E5:659.3, F5:698.5, G5:784.0, A5:880.0, B5:987.8,
    C6:1046.5, D6:1174.7, E6:1318.5,
    _:0 // rest
  };

  // ── BGM Sequences per mode ──
  // Each step: [melody_note, bass_note, beat(bool), duration_beats]
  const N = NOTE;
  const SEQUENCES = {
    // Calm ambient piano — main menu / design stages
    design: {
      bpm: 72, swing: 0.1,
      melody: [
        [N.E5,N.C3,0,1],[N.G5,N._,0,0.5],[N.A5,N._,0,0.5],
        [N.G5,N.G3,0,1],[N.E5,N._,0,1],
        [N.D5,N.F3,0,1],[N.F5,N._,0,0.5],[N.E5,N._,0,0.5],
        [N.C5,N.C3,1,2],
        [N.A4,N.A3,0,1],[N.C5,N._,0,0.5],[N.D5,N._,0,0.5],
        [N.E5,N.G3,0,1],[N.G5,N._,0,1],
        [N.F5,N.F3,0,1],[N.E5,N._,0,0.5],[N.D5,N._,0,0.5],
        [N.C5,N.C3,1,2],
      ]
    },
    // Soft dreamy piano — mood board
    moodboard: {
      bpm: 60, swing: 0.15,
      melody: [
        [N.C5,N.C3,0,1.5],[N.E5,N._,0,0.5],
        [N.G5,N.E3,0,1],[N.A5,N._,0,1],
        [N.G5,N.G3,0,1.5],[N.F5,N._,0,0.5],
        [N.E5,N.C3,1,2],
        [N.D5,N.D3,0,1.5],[N.F5,N._,0,0.5],
        [N.A5,N.F3,0,1],[N.G5,N._,0,1],
        [N.E5,N.E3,0,1.5],[N.D5,N._,0,0.5],
        [N.C5,N.C3,1,2],
      ]
    },
    // Uplifting reveal fanfare — loops with excitement
    reveal: {
      bpm: 96, swing: 0,
      melody: [
        [N.C5,N.C3,1,0.5],[N.E5,N._,0,0.5],[N.G5,N.G3,1,0.5],[N.C6,N._,0,0.5],
        [N.B5,N.F3,0,0.5],[N.A5,N._,0,0.5],[N.G5,N.E3,1,1],
        [N.F5,N.F3,0,0.5],[N.G5,N._,0,0.5],[N.A5,N.A3,1,0.5],[N.C6,N._,0,0.5],
        [N.B5,N.G3,0,0.5],[N.A5,N._,0,0.5],[N.G5,N.C3,1,1],
        [N.E5,N.C3,1,0.5],[N.G5,N._,0,0.5],[N.C6,N.E3,1,1],
        [N.D6,N.G3,0,0.5],[N.C6,N._,0,0.5],[N.B5,N.F3,0,0.5],[N.A5,N._,0,0.5],
        [N.G5,N.G3,1,1],[N.E5,N.E3,0,0.5],[N.C5,N.C3,1,1.5],
      ]
    }
  };

  function init() {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();

      masterGain = ctx.createGain();
      masterGain.gain.value = 0.82;
      masterGain.connect(ctx.destination);

      // Reverb-like effect via convolver approximation (delay+feedback)
      bgGain = ctx.createGain();
      bgGain.gain.value = 1.0;
      bgGain.connect(masterGain);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 1.0;
      sfxGain.connect(masterGain);

    } catch(e) { console.warn('Web Audio unavailable:', e); }
  }

  function resume() {
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  // ── Play a single musical note ──
  function playNote(freq, startTime, duration, vol=0.18, type='triangle', gainNode=null) {
    if (!ctx || muted || freq === 0) return;
    const osc = ctx.createOscillator();
    const g   = ctx.createGain();
    const dest = gainNode || bgGain;

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    // Slight vibrato for richness
    if (type === 'triangle' || type === 'sine') {
      const vib = ctx.createOscillator();
      const vibG = ctx.createGain();
      vib.frequency.value = 5.5;
      vibG.gain.value = freq * 0.008;
      vib.connect(vibG); vibG.connect(osc.frequency);
      vib.start(startTime); vib.stop(startTime + duration + 0.1);
    }

    // ADSR envelope
    const atk = 0.02, dec = 0.08, sus = 0.65, rel = 0.18;
    g.gain.setValueAtTime(0, startTime);
    g.gain.linearRampToValueAtTime(vol, startTime + atk);
    g.gain.linearRampToValueAtTime(vol * sus, startTime + atk + dec);
    g.gain.setValueAtTime(vol * sus, startTime + duration - rel);
    g.gain.linearRampToValueAtTime(0.0001, startTime + duration + 0.05);

    osc.connect(g); g.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.15);
  }

  // ── Play a bass note (lower, rounder) ──
  function playBass(freq, startTime, duration, vol=0.22) {
    if (!ctx || muted || freq === 0) return;
    const osc = ctx.createOscillator();
    const g   = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    g.gain.setValueAtTime(0, startTime);
    g.gain.linearRampToValueAtTime(vol, startTime + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration + 0.2);
    osc.connect(g); g.connect(bgGain);
    osc.start(startTime); osc.stop(startTime + duration + 0.3);
  }

  // ── Play a kick/beat ──
  function playBeat(startTime, vol=0.25) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g   = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, startTime);
    osc.frequency.exponentialRampToValueAtTime(40, startTime + 0.12);
    g.gain.setValueAtTime(vol, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.18);
    osc.connect(g); g.connect(bgGain);
    osc.start(startTime); osc.stop(startTime + 0.22);
  }

  // ── BGM Sequencer — schedules notes ahead of time ──
  let seqTimeoutId = null;
  let seqStepIdx = 0;
  let seqStartTime = 0;
  let seqMode = null;

  function startAmbient(mode = 'design') {
    if (mode === currentMode) return; // Don't restart same mode
    stopAmbient();
    if (!ctx || muted) { currentMode = mode; return; }
    resume();
    currentMode = mode;
    seqMode = mode;
    seqStepIdx = 0;
    seqStartTime = ctx.currentTime + 0.1;
    scheduleNextBar();
  }

  function scheduleNextBar() {
    if (!ctx || muted || seqMode !== currentMode) return;
    const seq = SEQUENCES[seqMode] || SEQUENCES.design;
    const beatDur = 60 / seq.bpm; // seconds per beat

    // Schedule one full loop of the melody
    let t = seqStartTime;
    seq.melody.forEach(([mel, bas, beat, dur]) => {
      const noteDur = dur * beatDur;
      playNote(mel, t, noteDur * 0.88, 0.20, 'triangle');
      if (bas) playBass(bas, t, noteDur * 1.2, 0.25);
      if (beat) playBeat(t, 0.20);
      t += noteDur;
    });

    // Add gentle harmonic pad underneath
    schedulePad(seqStartTime, t - seqStartTime, seqMode);

    // Schedule next loop
    const loopDuration = (t - seqStartTime) * 1000;
    seqStartTime = t;
    seqTimeoutId = setTimeout(() => {
      if (currentMode === seqMode) scheduleNextBar();
    }, Math.max(loopDuration - 300, 500)); // pre-schedule 300ms early
  }

  // ── Pad: slow chord swells underneath melody ──
  function schedulePad(startT, totalDur, mode) {
    if (!ctx || muted) return;
    const padChords = {
      design:    [[N.C3, N.E3, N.G3], [N.F3, N.A3, N.C4], [N.G3, N.B3, N.D4], [N.C3, N.E3, N.G3]],
      moodboard: [[N.C3, N.G3, N.E4], [N.A3, N.E4, N.C5], [N.F3, N.C4, N.A4], [N.G3, N.D4, N.B4]],
      reveal:    [[N.C3, N.G3, N.C4], [N.F3, N.C4, N.F4], [N.G3, N.D4, N.G4], [N.C3, N.G3, N.E4]],
    };
    const chords = padChords[mode] || padChords.design;
    const chordDur = totalDur / chords.length;
    chords.forEach((chord, i) => {
      chord.forEach(freq => {
        if (!ctx || muted || freq === 0) return;
        const osc = ctx.createOscillator();
        const g   = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t0 = startT + i * chordDur;
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(0.06, t0 + chordDur * 0.15);
        g.gain.setValueAtTime(0.06, t0 + chordDur * 0.75);
        g.gain.linearRampToValueAtTime(0, t0 + chordDur);
        osc.connect(g); g.connect(bgGain);
        osc.start(t0); osc.stop(t0 + chordDur + 0.1);
      });
    });
  }

  function stopAmbient() {
    currentMode = null;
    seqMode = null;
    if (seqTimeoutId) { clearTimeout(seqTimeoutId); seqTimeoutId = null; }
  }

  function toggleMute() {
    muted = !muted;
    if (masterGain) masterGain.gain.value = muted ? 0 : 0.82;
    if (!muted && currentMode) {
      // Restart music if unmuting
      const m = currentMode;
      currentMode = null;
      startAmbient(m);
    }
    return muted;
  }

  // ── SFX helpers ──
  function sfxTone(freq, type, dur, vol, delay=0) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g   = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    const t = ctx.currentTime + delay;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(sfxGain);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  function click()       { sfxTone(900,'square',0.06,0.14); }
  function place()       { sfxTone(523,'sine',0.12,0.18); sfxTone(659,'sine',0.1,0.14,0.06); sfxTone(784,'sine',0.08,0.12,0.12); }
  function error()       { sfxTone(220,'sawtooth',0.25,0.18); sfxTone(180,'sawtooth',0.2,0.14,0.1); }
  function lightSwitch() { sfxTone(1400,'square',0.06,0.16); sfxTone(700,'square',0.05,0.1,0.05); }
  function success()     { [523,659,784,1047].forEach((f,i)=>sfxTone(f,'sine',0.3,0.15,i*0.08)); }
  function levelUp()     { [523,587,659,698,784,880,988,1047].forEach((f,i)=>sfxTone(f,'triangle',0.3,0.16,i*0.07)); }
  function reveal()      {
    [261,329,392,523,659,784,1047].forEach((f,i)=>sfxTone(f,'sine',0.5,0.18,i*0.07));
    setTimeout(()=>[523,659,784,1047].forEach((f,i)=>sfxTone(f,'triangle',0.8,0.14,i*0.05)),600);
  }

  return { init, resume, click, place, error, success, levelUp, lightSwitch, reveal,
           startAmbient, stopAmbient, toggleMute };
})();

/* ─────────────────────────────────────────────
   GAME STATE
   ───────────────────────────────────────────── */
const State = {
  xp: 0, level: 1, projects: [],
  unlockedFurniture: new Set(['bed','sofa','table','chair','lamp','plant','desk','shelf']),
  unlockedClients: ['basic','medium'],
  currentProject: null,
  settings: { muted: false },

  save() {
    try {
      localStorage.setItem('das_state', JSON.stringify({
        xp: this.xp, level: this.level,
        projects: this.projects,
        unlockedFurniture: [...this.unlockedFurniture],
        unlockedClients: this.unlockedClients,
        settings: this.settings
      }));
    } catch(e){}
  },
  load() {
    try {
      const d = JSON.parse(localStorage.getItem('das_state') || 'null');
      if (!d) return;
      this.xp = d.xp || 0;
      this.level = d.level || 1;
      this.projects = d.projects || [];
      this.unlockedFurniture = new Set(d.unlockedFurniture || ['bed','sofa','table','chair','lamp','plant','desk','shelf']);
      this.unlockedClients = d.unlockedClients || ['basic'];
      this.settings = d.settings || { muted: false };
    } catch(e){}
  },
  newProject() {
    this.currentProject = {
      client: null,
      moodboard: { colors: [], materials: [], theme: null },
      layout: { items: [], budget_spent: 0 },
      lighting: { brightness: 70, warmth: 50, preset: 'natural', mode: 'day' },
      scores: { budget: 0, space: 0, aesthetic: 0, satisfaction: 0, total: 0 },
      ambience: 50,
      analysisChecked: 0,
      harmony: 0,
      clientMatch: 0
    };
  }
};

/* ─────────────────────────────────────────────
   DATA
   ───────────────────────────────────────────── */
const CLIENTS = [
  { name:'Sofia Reyes', avatar:'👩‍💼', type:'Luxury Client', personality:'High expectations, loves opulence and statement pieces.',
    quote:'I want something that makes guests gasp the moment they walk in.',
    room:'Living Room', budget:18000, style:'Luxury', size:'Large (45 m²)',
    requirements:['Statement lighting','Marble surfaces','Art display','No clutter'],
    conflict: null, difficulty:'Hard', tier:'medium',
    colors:['#c9b99a','#2c2c2c','#8b7355'],
    styleMatch:['Luxury','Art Deco'] },
  { name:'Ethan Park', avatar:'👨‍💻', type:'Tech Minimalist', personality:'Efficiency-focused, hates excess, loves clean lines.',
    quote:'Less is more. I need a space where I can actually think.',
    room:'Home Office', budget:7500, style:'Minimal', size:'Medium (20 m²)',
    requirements:['Ergonomic desk','Cable management','Plenty of natural light','Whiteboard'],
    conflict:'Wants minimal furniture but also a full workspace setup',
    difficulty:'Medium', tier:'basic',
    colors:['#f5f5f0','#2a2a2a','#4a90d9'],
    styleMatch:['Minimal','Modern'] },
  { name:'Luna Vasquez', avatar:'👩‍🎨', type:'Boho Creative', personality:'Free-spirited, loves color, texture and plants.',
    quote:'I want it to feel like a jungle sanctuary — wild but cozy.',
    room:'Studio Apartment', budget:9500, style:'Boho', size:'Medium (28 m²)',
    requirements:['Lots of plants','Layered textiles','Vintage pieces','Reading nook'],
    conflict: null, difficulty:'Easy', tier:'basic',
    colors:['#c8a87e','#6b8c5a','#d4724a'],
    styleMatch:['Boho','Eclectic'] },
  { name:'Marcus Chen', avatar:'👨‍🍳', type:'Café Owner', personality:'Practical business-minded, wants ambience that boosts sales.',
    quote:'Every seat needs to feel special — and Instagrammable.',
    room:'Café Space', budget:22000, style:'Modern', size:'Large (60 m²)',
    requirements:['Counter seating','Mood lighting','Storage solutions','Wireless charging spots'],
    conflict:'Limited budget for size of space and premium requirements',
    difficulty:'Hard', tier:'medium',
    colors:['#3c2415','#d4a849','#f5efe6'],
    styleMatch:['Modern','Industrial'] },
  { name:'Anya Patel', avatar:'👩‍👧', type:'Family Client', personality:'Practical and safety-conscious, three young kids.',
    quote:'Beautiful but kid-proof. Is that even possible?',
    room:'Bedroom', budget:6000, style:'Modern', size:'Small (15 m²)',
    requirements:['Storage','Kid-safe materials','Bunk beds','Blackout curtains'],
    conflict: null, difficulty:'Easy', tier:'basic',
    colors:['#f0c4a0','#6ab0c8','#f5f0e8'],
    styleMatch:['Modern','Scandinavian'] },
  { name:'James Whitmore', avatar:'👨‍🦳', type:'Premium Client', personality:'Refined taste, art collector, values craftsmanship.',
    quote:'I want a space that feels like a gallery you can live in.',
    room:'Master Suite', budget:28000, style:'Luxury', size:'XL (65 m²)',
    requirements:['Art lighting','Walk-in closet','Ensuite planning','Bespoke storage'],
    conflict:'Wants gallery feel but also full bedroom functionality',
    difficulty:'Hard', tier:'premium',
    colors:['#e8e0d5','#1c1c1c','#c0a060'],
    styleMatch:['Luxury','Minimalist'] }
];

const COLORS = [
  {hex:'#f5efe6',name:'Ivory'},{hex:'#2c2c2c',name:'Charcoal'},{hex:'#c9b99a',name:'Sand'},
  {hex:'#6b8c5a',name:'Sage'},{hex:'#3c5a7a',name:'Navy'},{hex:'#d4724a',name:'Terracotta'},
  {hex:'#8b7355',name:'Mocha'},{hex:'#4a90d9',name:'Azure'},{hex:'#c0a060',name:'Gold'},
  {hex:'#7a5c8a',name:'Plum'},{hex:'#5a8c7a',name:'Teal'},{hex:'#d4a849',name:'Amber'},
  {hex:'#e8d5c0',name:'Blush'},{hex:'#1c3a2c',name:'Forest'},{hex:'#c8c0b8',name:'Stone'},
  {hex:'#8c3a2a',name:'Burgundy'}
];

const MATERIALS = [
  {icon:'🪵',name:'Oak Wood',harmony:['Boho','Scandinavian','Modern']},
  {icon:'🗿',name:'Marble',harmony:['Luxury','Art Deco','Modern']},
  {icon:'⚙️',name:'Steel',harmony:['Industrial','Modern','Minimal']},
  {icon:'🧶',name:'Linen',harmony:['Boho','Scandinavian','Coastal']},
  {icon:'💎',name:'Glass',harmony:['Luxury','Modern','Minimal']},
  {icon:'🪨',name:'Concrete',harmony:['Industrial','Modern','Minimal']},
  {icon:'🌿',name:'Rattan',harmony:['Boho','Coastal','Tropical']},
  {icon:'🧱',name:'Brick',harmony:['Industrial','Rustic','Boho']}
];

const THEMES = [
  {name:'Minimal',desc:'Clean lines, negative space',color:'#f0ede8',bar:'linear-gradient(90deg,#f0ede8,#ccc)'},
  {name:'Luxury',desc:'Opulent, rich materials',color:'#c0a060',bar:'linear-gradient(90deg,#c0a060,#8b6914)'},
  {name:'Boho',desc:'Eclectic, warm, layered',color:'#c8a87e',bar:'linear-gradient(90deg,#c8a87e,#6b8c5a)'},
  {name:'Modern',desc:'Functional, clean, bold',color:'#4a90d9',bar:'linear-gradient(90deg,#4a90d9,#2c2c2c)'},
  {name:'Industrial',desc:'Raw, urban, mechanical',color:'#8c8c8c',bar:'linear-gradient(90deg,#8c8c8c,#3c3c3c)'},
  {name:'Scandinavian',desc:'Light, functional, natural',color:'#b8d4c8',bar:'linear-gradient(90deg,#b8d4c8,#f5f0e8)'}
];

const FURNITURE = [
  {id:'bed',icon:'🛏️',name:'King Bed',cost:2200,w:4,h:3,type:'sleeping',req:['bedroom','suite']},
  {id:'sofa',icon:'🛋️',name:'3-Seat Sofa',cost:1800,w:4,h:2,type:'seating',req:[]},
  {id:'desk',icon:'🖥️',name:'Work Desk',cost:950,w:3,h:2,type:'workspace',req:[]},
  {id:'table',icon:'🪑',name:'Dining Table',cost:1400,w:4,h:2,type:'dining',req:[]},
  {id:'chair',icon:'💺',name:'Armchair',cost:680,w:2,h:2,type:'seating',req:[]},
  {id:'lamp',icon:'💡',name:'Floor Lamp',cost:340,w:1,h:1,type:'lighting',req:[]},
  {id:'plant',icon:'🌿',name:'Large Plant',cost:180,w:1,h:1,type:'decor',req:[]},
  {id:'shelf',icon:'📚',name:'Bookshelf',cost:560,w:2,h:1,type:'storage',req:[]},
  {id:'wardrobe',icon:'🚪',name:'Wardrobe',cost:1600,w:3,h:1,type:'storage',req:[]},
  {id:'tv',icon:'📺',name:'TV Console',cost:1100,w:4,h:1,type:'entertainment',req:[]},
  {id:'coffeetable',icon:'🍵',name:'Coffee Table',cost:480,w:2,h:1,type:'surface',req:[]},
  {id:'rug',icon:'🟫',name:'Area Rug',cost:320,w:4,h:3,type:'decor',req:[]},
  {id:'counter',icon:'🏪',name:'Counter Unit',cost:2400,w:5,h:1,type:'workspace',req:[]},
  {id:'stool',icon:'🪑',name:'Bar Stool',cost:290,w:1,h:1,type:'seating',req:[]},
  {id:'artwork',icon:'🖼️',name:'Artwork',cost:850,w:1,h:1,type:'decor',req:[]},
  {id:'dresser',icon:'🗄️',name:'Dresser',cost:780,w:3,h:1,type:'storage',req:[]}
];

const RANDOM_EVENTS = [
  {icon:'📦',title:'Furniture Delay!',desc:'Your main furniture order is delayed by 2 weeks. Client is understanding — but budget gets a $500 discount.',effect:'budget_bonus',val:500},
  {icon:'💸',title:'Client Upgrade!',desc:'Your client loved your initial concepts so much they increased the budget!',effect:'budget_boost',val:3000},
  {icon:'⭐',title:'Featured Designer!',desc:'A design blog wants to feature your work. Bonus XP for this project!',effect:'xp_bonus',val:150},
  {icon:'🔨',title:'Structural Issue',desc:'A wall inspection revealed a load-bearing wall. Layout needs adjustment.',effect:'space_penalty',val:10},
  {icon:'🌟',title:'Premium Referral',desc:'A premium client saw your portfolio and pre-booked your services!',effect:'unlock_client',val:'premium'},
  {icon:'🏷️',title:'Flash Sale!',desc:'A furniture supplier is having a 20% off sale this week only!',effect:'discount',val:20}
];

const FEEDBACK_POSITIVE = [
  'The color palette is absolutely stunning!','I love how open the space feels!',
  'The lighting creates such a beautiful atmosphere.','This is exactly what I had in mind!',
  'The furniture arrangement is very practical.','I love the material choices!'
];
const FEEDBACK_NEGATIVE = [
  "It feels a bit cramped in the corners.",'The style doesn\'t quite match my vision.',
  'I\'m not sure about the color choices.','The lighting feels too harsh.',
  'Could we add more storage solutions?',"The furniture feels mismatched."
];
const FEEDBACK_NEUTRAL = [
  'It\'s a good start, but I\'d tweak a few things.','Overall I like it, some details to refine.',
  'The layout works but the aesthetic could be stronger.'
];

const ANALYSIS_CHECKS = [
  'Measure total floor area','Identify load-bearing walls',
  'Mark door swing clearance','Note natural light sources',
  'Check electrical outlet positions','Assess ventilation points'
];

/* ─────────────────────────────────────────────
   UTILITIES
   ───────────────────────────────────────────── */
function $(id) { return document.getElementById(id); }
function el(tag, cls, txt) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt !== undefined) e.textContent = txt;
  return e;
}
function fmt(n) { return '$' + Number(n).toLocaleString(); }
function clamp(v,min,max) { return Math.min(max, Math.max(min, v)); }
function rand(min,max) { return Math.floor(Math.random()*(max-min+1))+min; }
function randItem(arr) { return arr[Math.floor(Math.random()*arr.length)]; }
function lerp(a,b,t) { return a+(b-a)*t; }

function toast(msg, type='info', dur=3000) {
  const c = $('toastContainer');
  const t = el('div','toast ' + type);
  const icons = {success:'✅',error:'❌',warning:'⚠️',info:'ℹ️'};
  t.innerHTML = `<span>${icons[type]||'ℹ️'}</span><span>${msg}</span>`;
  c.appendChild(t);
  setTimeout(()=>{t.classList.add('fadeout'); setTimeout(()=>t.remove(),350);},dur);
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const s = $(id);
  if (s) s.classList.add('active');
  updateBreadcrumb(id);
}

function updateBreadcrumb(screenId) {
  const labels = {
    mainMenu:'Dashboard', stage1:'Client Briefing', stage2:'Space Analysis',
    stage3:'Mood Board', stage4:'Layout', stage6:'Lighting', stage7:'Feedback',
    stage8:'Reveal', stage9:'Score', portfolio:'Portfolio'
  };
  const el = $('stageBreadcrumb');
  if (!el) return;
  const lbl = labels[screenId] || '';
  el.innerHTML = lbl ? `<span class="crumb-active">${lbl}</span>` : '';
}

/* ─────────────────────────────────────────────
   LOADER
   ───────────────────────────────────────────── */
function runLoader() {
  const messages = [
    'Initializing studio...',
    'Loading design library...',
    'Setting up blueprint tools...',
    'Arranging furniture catalog...',
    'Preparing client files...',
    'Calibrating harmony engine...',
    'Welcome, Designer.'
  ];
  const fill = $('loaderFill');
  const status = $('loaderStatus');
  let i = 0;
  const total = messages.length;
  const step = () => {
    if (i >= total) {
      setTimeout(() => {
        $('loader').classList.add('fade-out');
        setTimeout(() => {
          $('loader').style.display = 'none';
          $('app').classList.remove('hidden');
          showScreen('mainMenu');
          Audio.startAmbient('design');
          checkFirstLaunch();
        }, 800);
      }, 400);
      return;
    }
    const pct = Math.round(((i+1)/total)*100);
    fill.style.width = pct + '%';
    status.textContent = messages[i];
    i++;
    setTimeout(step, rand(400, 800));
  };
  setTimeout(step, 600);
}

function checkFirstLaunch() {
  if (!localStorage.getItem('das_launched')) {
    localStorage.setItem('das_launched','1');
    setTimeout(() => openHelp(), 600);
  }
  checkRandomEvent();
}

/* ─────────────────────────────────────────────
   MAIN MENU
   ───────────────────────────────────────────── */
function updateMenuStats() {
  $('statProjects').textContent = State.projects.length;
  $('statLevel').textContent = State.level;
  $('statXP').textContent = State.xp;
  $('navXP').textContent = State.xp + ' XP';
}

function checkRandomEvent() {
  if (State.projects.length > 0 && Math.random() < 0.4) {
    const evt = randItem(RANDOM_EVENTS);
    const evtEl = $('menuEvent');
    evtEl.textContent = evt.icon + ' ' + evt.title + ': ' + evt.desc;
    evtEl.classList.add('visible');
  }
}

/* ─────────────────────────────────────────────
   STAGE 1 — CLIENT BRIEFING
   ───────────────────────────────────────────── */
let currentClientIdx = 0;
let clientPool = [];

function buildClientPool() {
  clientPool = [...CLIENTS].sort(()=>Math.random()-0.5);
  currentClientIdx = 0;
}

function showStage1() {
  if (!clientPool.length) buildClientPool();
  showScreen('stage1');
  Audio.startAmbient('design');
  renderClient(clientPool[currentClientIdx]);
}

function renderClient(client) {
  $('clientAvatar').textContent = client.avatar;
  $('clientAvatar').style.background = 'linear-gradient(135deg,rgba(212,169,74,0.15),rgba(126,184,201,0.1))';
  $('clientName').textContent = client.name;
  $('clientType').textContent = client.type;
  $('clientRoom').textContent = client.room;
  $('clientBudget').textContent = fmt(client.budget);
  $('clientStyle').textContent = client.style;
  $('clientSize').textContent = client.size;
  $('clientReqs').innerHTML = client.requirements.map(r=>`<span class="req-tag">${r}</span>`).join('');
  $('clientPersonality').textContent = '"'+client.personality+'"';
  $('clientQuote').textContent = client.quote;
  const diff = $('difficultyBadge');
  diff.textContent = '⚡ ' + client.difficulty;
  diff.className = 'difficulty-badge diff-'+client.difficulty.toLowerCase();
  const cw = $('conflictWarning');
  if (client.conflict) {
    cw.textContent = '⚠️ Conflicting requirement: ' + client.conflict;
    cw.classList.add('visible');
  } else {
    cw.classList.remove('visible');
  }
  $('navBudgetVal').textContent = fmt(client.budget);
  $('navBudget').style.display = 'flex';
  // Card entrance animation
  const card = $('clientCard');
  card.style.animation = 'none';
  void card.offsetWidth;
  card.style.animation = 'cardEnter 0.5s ease';
}

function nextClient() {
  currentClientIdx = (currentClientIdx + 1) % clientPool.length;
  renderClient(clientPool[currentClientIdx]);
  Audio.click();
}

function acceptProject() {
  State.newProject();
  State.currentProject.client = clientPool[currentClientIdx];
  Audio.place();
  toast('Project accepted! Let\'s analyze the space.', 'success');
  setTimeout(()=>showStage2(), 300);
}

/* ─────────────────────────────────────────────
   STAGE 2 — SPACE ANALYSIS
   Full Measure + Mark tool implementation
   ───────────────────────────────────────────── */
let analysisChecked = 0;
let analysisTool   = 'measure';

// Measure state
let measurePoints  = [];   // list of {x,y} clicks for chained measurements
let measureLines   = [];   // committed lines: {x1,y1,x2,y2,dist}
let mousePos       = null; // live mouse position for rubber-band line

// Mark state
let markPins       = [];   // {x,y, label, color}
const MARK_COLORS  = ['#ffd93d','#6bcb77','#ff6b6b','#7eb8c9','#c9a96e'];
const MARK_LABELS  = ['⚡ Outlet','💡 Light Source','🚪 Door Swing','🌬 Ventilation','📐 Constraint','⚠ Obstacle','🔲 Zone'];
let markLabelIdx   = 0;

// Room geometry cache (set on drawRoom)
let roomGeom = { px:0, py:0, rw:0, rh:0, W:0, H:0, realW:0, realH:0 };

function showStage2() {
  showScreen('stage2');
  analysisChecked = 0;
  measurePoints = []; measureLines = []; markPins = []; mousePos = null;
  drawRoom();
  buildChecklist();
  updateAnalysisProgress();
  $('stage2NextBtn').disabled = true;
  const client = State.currentProject.client;
  $('roomDimDisplay').textContent = client.size;
  setupCanvasInteraction();
  setToolHint();
}

/* ── Room drawing ── */
function drawRoom() {
  const canvas = $('roomCanvas');
  const c = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  c.clearRect(0,0,W,H);

  const client = State.currentProject.client;
  const isXL    = client.size.includes('XL');
  const isLarge = client.size.includes('Large') || isXL;
  const isMed   = client.size.includes('Medium');
  const px = isLarge?55:isMed?80:100;
  const py = isLarge?55:isMed?70:90;
  const rw = W - px*2, rh = H - py*2;

  // Real metres
  const realW = isXL?15:isLarge?12.5:isMed?8:5.5;
  const realH = isXL?10:isLarge?8.5: isMed?6:4.5;
  roomGeom = { px, py, rw, rh, W, H, realW, realH };

  // Background
  c.fillStyle = '#0d0a14';
  c.fillRect(0,0,W,H);

  // Grid dots
  c.fillStyle = 'rgba(255,255,255,0.04)';
  for(let x=0;x<=W;x+=40) for(let y=0;y<=H;y+=40) { c.beginPath(); c.arc(x,y,1,0,Math.PI*2); c.fill(); }

  // Floor
  c.fillStyle = 'rgba(30,22,45,0.95)';
  c.fillRect(px, py, rw, rh);

  // Subtle floor texture lines
  c.strokeStyle = 'rgba(255,255,255,0.025)'; c.lineWidth = 1;
  for(let y=py+40; y<py+rh; y+=40){
    c.beginPath(); c.moveTo(px+8,y); c.lineTo(px+rw-8,y); c.stroke();
  }

  // Walls (thick)
  c.strokeStyle = '#4a3f6b'; c.lineWidth = 10;
  c.strokeRect(px, py, rw, rh);
  // Inner wall edge highlight
  c.strokeStyle = 'rgba(120,100,180,0.25)'; c.lineWidth = 2;
  c.strokeRect(px+5, py+5, rw-10, rh-10);

  // ── Window (top wall) ──
  const winX = px + rw*0.3, winW = rw*0.25;
  c.clearRect(winX, py-4, winW, 12);
  c.strokeStyle = '#2a7fa0'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(winX,py); c.lineTo(winX+winW,py); c.stroke();
  // Window frame crossbar
  c.strokeStyle = 'rgba(80,160,200,0.5)'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(winX+winW/2,py); c.lineTo(winX+winW/2,py+8); c.stroke();
  // Sunlight cone
  const wGrad = c.createLinearGradient(winX,py, winX,py+80);
  wGrad.addColorStop(0,'rgba(120,200,255,0.15)'); wGrad.addColorStop(1,'rgba(120,200,255,0)');
  c.fillStyle = wGrad; c.fillRect(winX,py,winW,80);
  // Label
  c.fillStyle='rgba(80,160,200,0.7)'; c.font='bold 10px Space Mono';
  c.fillText('WINDOW', winX+winW/2-24, py-8);

  // ── Door (left wall) ──
  const doorY = py + rh*0.35, doorH = 60;
  c.clearRect(px-5, doorY, 12, doorH);
  c.strokeStyle = '#b08920'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(px,doorY); c.lineTo(px,doorY+doorH); c.stroke();
  // Door swing arc
  c.beginPath(); c.arc(px, doorY, doorH, 0, Math.PI/2);
  c.strokeStyle='rgba(180,140,30,0.5)'; c.lineWidth=1.5; c.setLineDash([4,4]); c.stroke();
  c.setLineDash([]);
  // Door fill hint
  c.fillStyle='rgba(139,105,20,0.08)';
  c.beginPath(); c.moveTo(px,doorY); c.arc(px,doorY,doorH,0,Math.PI/2); c.closePath(); c.fill();
  c.fillStyle='rgba(180,140,30,0.6)'; c.font='bold 10px Space Mono';
  c.fillText('DOOR', px+16, doorY+32);

  // ── Room label ──
  c.fillStyle='rgba(255,255,255,0.08)'; c.font='bold 14px Space Mono';
  c.textAlign='center';
  c.fillText(client.room.toUpperCase(), px+rw/2, py+rh/2+5);
  c.textAlign='left';

  // ── Dimension ticks ──
  drawDimensionLine(c, px, H-22, px+rw, H-22, realW+'m');
  drawDimensionLine(c, W-18, py, W-18, py+rh, realH+'m', true);

  // ── Draw committed measurements ──
  measureLines.forEach(ml => drawMeasureLine(c, ml, false));

  // ── Rubber-band preview line ──
  if (analysisTool==='measure' && measurePoints.length>0 && mousePos) {
    const last = measurePoints[measurePoints.length-1];
    drawRubberBand(c, last.x, last.y, mousePos.x, mousePos.y);
  }

  // ── Draw mark pins ──
  markPins.forEach(p => drawPin(c, p));

  // ── Measure start dot ──
  if (measurePoints.length > 0) {
    const sp = measurePoints[measurePoints.length-1];
    c.beginPath(); c.arc(sp.x, sp.y, 5, 0, Math.PI*2);
    c.fillStyle = '#ffd93d'; c.fill();
    c.strokeStyle='rgba(255,217,61,0.5)'; c.lineWidth=2;
    c.beginPath(); c.arc(sp.x, sp.y, 9, 0, Math.PI*2); c.stroke();
  }
}

function drawDimensionLine(c, x1, y1, x2, y2, label, vertical=false) {
  c.strokeStyle='rgba(212,169,74,0.35)'; c.lineWidth=1; c.setLineDash([4,4]);
  c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke();
  c.setLineDash([]);
  // End ticks
  const tx=vertical?4:0, ty=vertical?0:4;
  [[x1,y1],[x2,y2]].forEach(([x,y])=>{
    c.beginPath(); c.moveTo(x-tx,y-ty); c.lineTo(x+tx,y+ty); c.stroke();
  });
  c.fillStyle='rgba(212,169,74,0.7)'; c.font='10px Space Mono';
  if (vertical) { c.save(); c.translate(x1-4,(y1+y2)/2+20); c.rotate(-Math.PI/2); c.fillText('← '+label+' →',0,0); c.restore(); }
  else          { c.textAlign='center'; c.fillText('← '+label+' →',(x1+x2)/2, y1+14); c.textAlign='left'; }
}

/* ── Measure line rendering ── */
function drawMeasureLine(c, ml, preview=false) {
  const dx=ml.x2-ml.x1, dy=ml.y2-ml.y1;
  const angle = Math.atan2(dy,dx);
  const len   = Math.sqrt(dx*dx+dy*dy);
  if (len < 4) return;

  // Line
  c.strokeStyle = preview ? 'rgba(255,217,61,0.6)' : 'rgba(255,217,61,0.9)';
  c.lineWidth = preview ? 1.5 : 2;
  c.setLineDash(preview ? [6,4] : []);
  c.beginPath(); c.moveTo(ml.x1,ml.y1); c.lineTo(ml.x2,ml.y2); c.stroke();
  c.setLineDash([]);

  // End ticks perpendicular to line
  const tx = Math.sin(angle)*7, ty = -Math.cos(angle)*7;
  [[ml.x1,ml.y1],[ml.x2,ml.y2]].forEach(([x,y]) => {
    c.beginPath(); c.moveTo(x-tx,y-ty); c.lineTo(x+tx,y+ty);
    c.strokeStyle='rgba(255,217,61,0.8)'; c.lineWidth=2; c.stroke();
  });

  // Distance label pill
  const mx=(ml.x1+ml.x2)/2, my=(ml.y1+ml.y2)/2;
  const label = ml.dist.toFixed(2)+' m';
  c.font='bold 11px Space Mono';
  const tw = c.measureText(label).width;
  // Pill background
  c.save();
  c.translate(mx,my); c.rotate(Math.abs(angle)>Math.PI/2 ? angle+Math.PI : angle);
  const pad=6;
  c.fillStyle='rgba(30,20,50,0.92)';
  roundRect(c, -(tw/2+pad), -11, tw+pad*2, 16, 4); c.fill();
  c.strokeStyle='rgba(255,217,61,0.6)'; c.lineWidth=1;
  roundRect(c, -(tw/2+pad), -11, tw+pad*2, 16, 4); c.stroke();
  c.fillStyle='#ffd93d'; c.textAlign='center';
  c.fillText(label, 0, 2);
  c.restore();
  c.textAlign='left';

  // Start dot
  if (!preview) {
    c.beginPath(); c.arc(ml.x1,ml.y1,4,0,Math.PI*2);
    c.fillStyle='#ffd93d'; c.fill();
  }
}

function drawRubberBand(c, x1,y1,x2,y2) {
  const dx=x2-x1, dy=y2-y1;
  const dist = pxToMeters(Math.sqrt(dx*dx+dy*dy));
  drawMeasureLine(c, {x1,y1,x2,y2,dist}, true);
}

/* ── Pin rendering ── */
function drawPin(c, pin) {
  const x=pin.x, y=pin.y;
  // Shadow
  c.beginPath(); c.arc(x,y+2,10,0,Math.PI*2);
  c.fillStyle='rgba(0,0,0,0.3)'; c.fill();
  // Pin circle
  c.beginPath(); c.arc(x,y,10,0,Math.PI*2);
  c.fillStyle=pin.color; c.fill();
  c.strokeStyle='rgba(255,255,255,0.6)'; c.lineWidth=1.5; c.stroke();
  // Pin icon (emoji)
  c.font='11px serif'; c.textAlign='center';
  c.fillText(pin.icon, x, y+4);
  // Label bubble
  const label=pin.label;
  c.font='bold 10px Space Mono';
  const tw=c.measureText(label).width;
  const bx=x+14, by=y-22, bw=tw+12, bh=16;
  c.fillStyle='rgba(20,15,35,0.92)';
  roundRect(c,bx,by,bw,bh,4); c.fill();
  c.strokeStyle=pin.color+'cc'; c.lineWidth=1;
  roundRect(c,bx,by,bw,bh,4); c.stroke();
  c.fillStyle='#fff'; c.textAlign='left';
  c.fillText(label, bx+6, by+11);
  c.textAlign='left';
}

/* ── Utility: rounded rect path ── */
function roundRect(c,x,y,w,h,r) {
  c.beginPath();
  c.moveTo(x+r,y); c.lineTo(x+w-r,y); c.quadraticCurveTo(x+w,y,x+w,y+r);
  c.lineTo(x+w,y+h-r); c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  c.lineTo(x+r,y+h); c.quadraticCurveTo(x,y+h,x,y+h-r);
  c.lineTo(x,y+r); c.quadraticCurveTo(x,y,x+r,y); c.closePath();
}

/* ── Pixels → metres conversion ── */
function pxToMeters(px) {
  return parseFloat((px / roomGeom.rw * roomGeom.realW).toFixed(2));
}

/* ── Canvas interaction setup ── */
function setupCanvasInteraction() {
  const canvas = $('roomCanvas');
  // Remove old listeners by cloning
  const fresh = canvas.cloneNode(true);
  canvas.parentNode.replaceChild(fresh, canvas);
  fresh.id = 'roomCanvas';

  fresh.addEventListener('click', onCanvasClick);
  fresh.addEventListener('mousemove', onCanvasMouseMove);
  fresh.addEventListener('mouseleave', onCanvasMouseLeave);
  fresh.addEventListener('contextmenu', e => { e.preventDefault(); cancelMeasure(); });
}

function getCanvasPos(e) {
  const canvas = $('roomCanvas');
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width  / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top)  * scaleY
  };
}

function onCanvasMouseMove(e) {
  mousePos = getCanvasPos(e);
  const canvas = $('roomCanvas');

  if (analysisTool === 'measure') {
    canvas.style.cursor = measurePoints.length>0 ? 'crosshair' : 'crosshair';
    if (measurePoints.length > 0) {
      // Show live distance in display
      const last = measurePoints[measurePoints.length-1];
      const dx=mousePos.x-last.x, dy=mousePos.y-last.y;
      const dist = pxToMeters(Math.sqrt(dx*dx+dy*dy));
      $('roomDimDisplay').textContent = `📏 ${dist.toFixed(2)} m (click to mark)`;
      drawRoom(); // redraw with rubber-band
    }
  } else {
    canvas.style.cursor = 'cell';
  }
}

function onCanvasMouseLeave() {
  mousePos = null;
  if (analysisTool==='measure' && measurePoints.length>0) drawRoom();
}

function onCanvasClick(e) {
  const pos = getCanvasPos(e);
  if (analysisTool === 'measure') handleMeasureClick(pos);
  else                            handleMarkClick(pos);
}

/* ── Measure tool logic ── */
function handleMeasureClick(pos) {
  Audio.click();
  if (measurePoints.length === 0) {
    // First click — set start point
    measurePoints.push(pos);
    toast('📏 Start point set — click a second point to measure', 'info', 2000);
    drawRoom();
  } else {
    // Second click — commit line
    const start = measurePoints[measurePoints.length - 1];
    const dx = pos.x - start.x, dy = pos.y - start.y;
    const dist = pxToMeters(Math.sqrt(dx*dx+dy*dy));

    if (dist < 0.1) {
      toast('Points too close — try further apart', 'warning', 2000);
      return;
    }

    measureLines.push({ x1:start.x, y1:start.y, x2:pos.x, y2:pos.y, dist });
    measurePoints = [pos]; // chain: next line starts from this point

    // Update display
    $('roomDimDisplay').textContent = `📏 Last: ${dist.toFixed(2)} m — click to continue or Right-click to stop`;
    Audio.place();

    // Auto-tick first checklist item
    autoTickCheck(0, `Measured ${dist.toFixed(2)} m`);
    drawRoom();
  }
}

function cancelMeasure() {
  measurePoints = [];
  mousePos = null;
  drawRoom();
  $('roomDimDisplay').textContent = State.currentProject.client.size;
  toast('Measurement cancelled', 'info', 1500);
}

/* ── Mark tool logic ── */
function handleMarkClick(pos) {
  const icons  = ['⚡','💡','🚪','🌬','📐','⚠️','🔲'];
  const labels = ['Outlet','Light Src','Door Swing','Ventilation','Constraint','Obstacle','Zone'];
  const idx    = markLabelIdx % labels.length;
  const color  = MARK_COLORS[idx % MARK_COLORS.length];

  // Show label picker toast with a brief pulse
  const pin = { x:pos.x, y:pos.y, icon:icons[idx], label:labels[idx], color };
  markPins.push(pin);
  markLabelIdx++;

  Audio.place();
  toast(`🔖 Marked: ${icons[idx]} ${labels[idx]} — right-click to undo`, 'success', 2000);

  // Auto-tick relevant checklist items
  if (labels[idx]==='Door Swing') autoTickCheck(2);
  if (labels[idx]==='Light Src')  autoTickCheck(3);
  if (labels[idx]==='Outlet')     autoTickCheck(4);
  if (labels[idx]==='Ventilation')autoTickCheck(5);

  drawRoom();
}

// Remove last pin on right-click in mark mode
document.addEventListener('contextmenu', e => {
  if (e.target.id==='roomCanvas' && analysisTool==='mark' && markPins.length>0) {
    e.preventDefault();
    markPins.pop(); markLabelIdx = Math.max(0,markLabelIdx-1);
    drawRoom();
    toast('Last marker removed','info',1500);
  }
});

/* ── Auto-tick checklist when tools are used ── */
function autoTickCheck(idx, msg) {
  const items = $('analysisChecklist').querySelectorAll('.check-item');
  const item = items[idx];
  if (item && !item.classList.contains('checked')) {
    item.classList.add('checked');
    item.querySelector('.check-box').textContent = '✓';
    analysisChecked++;
    updateAnalysisProgress();
    if (msg) toast(`✅ Auto-checked: ${ANALYSIS_CHECKS[idx]}`, 'success', 2000);
  }
}

/* ── Tool hint updater ── */
function setToolHint() {
  const hints = {
    measure: '📏 MEASURE: Click to set start point → click again to measure distance → right-click to cancel chain',
    mark:    '🔖 MARK: Click anywhere to drop a labelled annotation pin → right-click to remove last pin'
  };
  $('roomDimDisplay').textContent = hints[analysisTool] || State.currentProject.client.size;
}

function buildChecklist() {
  const cl = $('analysisChecklist');
  cl.innerHTML = '';
  ANALYSIS_CHECKS.forEach((txt,i) => {
    const item = el('div','check-item');
    item.dataset.idx = i;
    const box = el('div','check-box');
    item.appendChild(box);
    item.appendChild(el('span','',txt));
    item.addEventListener('click',()=>toggleCheck(item,i));
    cl.appendChild(item);
  });
}

function toggleCheck(item, i) {
  if (item.classList.contains('checked')) {
    item.classList.remove('checked');
    item.querySelector('.check-box').textContent = '';
    analysisChecked--;
  } else {
    item.classList.add('checked');
    item.querySelector('.check-box').textContent = '✓';
    analysisChecked++;
    Audio.click();
  }
  updateAnalysisProgress();
}

function updateAnalysisProgress() {
  const pct = (analysisChecked / ANALYSIS_CHECKS.length) * 100;
  $('analysisProgress').style.width = pct + '%';
  State.currentProject.analysisChecked = analysisChecked;
  const btn = $('stage2NextBtn');
  btn.disabled = analysisChecked < 4;
  if (analysisChecked === ANALYSIS_CHECKS.length) {
    toast('🎉 Full analysis complete! +20 XP bonus', 'success');
    State.xp += 20;
  }
}

/* ─────────────────────────────────────────────
   STAGE 3 — MOOD BOARD
   ───────────────────────────────────────────── */
let selectedColors = [], selectedMaterials = [], selectedTheme = null;

function showStage3() {
  showScreen('stage3');
  Audio.startAmbient('moodboard');
  selectedColors = []; selectedMaterials = []; selectedTheme = null;
  buildColorGrid(); buildMaterialGrid(); buildThemeGrid();
  updateHarmony();
}

function buildColorGrid() {
  const g = $('colorGrid'); g.innerHTML = '';
  COLORS.forEach(c => {
    const sw = el('div','color-swatch');
    sw.style.background = c.hex;
    sw.title = c.name;
    sw.addEventListener('click', ()=>toggleColor(sw, c));
    g.appendChild(sw);
  });
}

function toggleColor(sw, c) {
  const idx = selectedColors.findIndex(x=>x.hex===c.hex);
  if (idx > -1) { selectedColors.splice(idx,1); sw.classList.remove('selected'); }
  else if (selectedColors.length < 4) { selectedColors.push(c); sw.classList.add('selected'); Audio.click(); }
  else { toast('Max 4 colors selected','warning'); return; }
  updateHarmony(); updatePreview();
}

function buildMaterialGrid() {
  const g = $('materialGrid'); g.innerHTML = '';
  MATERIALS.forEach(m => {
    const card = el('div','material-card');
    card.innerHTML = `<span class="material-icon">${m.icon}</span><span class="material-name">${m.name}</span>`;
    card.addEventListener('click', ()=>toggleMaterial(card, m));
    g.appendChild(card);
  });
}

function toggleMaterial(card, m) {
  const idx = selectedMaterials.findIndex(x=>x.name===m.name);
  if (idx > -1) { selectedMaterials.splice(idx,1); card.classList.remove('selected'); }
  else if (selectedMaterials.length < 3) { selectedMaterials.push(m); card.classList.add('selected'); Audio.click(); }
  else { toast('Max 3 materials selected','warning'); return; }
  updateHarmony();
}

function buildThemeGrid() {
  const g = $('themeGrid'); g.innerHTML = '';
  THEMES.forEach(t => {
    const card = el('div','theme-card');
    card.innerHTML = `<div class="theme-card-name" style="color:${t.color}">${t.name}</div>
      <div class="theme-card-desc">${t.desc}</div>
      <div class="theme-card-bar" style="background:${t.bar}"></div>`;
    card.addEventListener('click', ()=>selectTheme(card, t));
    g.appendChild(card);
  });
}

function selectTheme(card, t) {
  document.querySelectorAll('.theme-card').forEach(c=>c.classList.remove('selected'));
  card.classList.add('selected');
  selectedTheme = t;
  Audio.click();
  updateHarmony();
}

function updateHarmony() {
  let score = 0;
  const client = State.currentProject.client;

  // Color score (2+ colors = points)
  if (selectedColors.length >= 2) score += 20;
  if (selectedColors.length >= 3) score += 10;

  // Material harmony
  if (selectedMaterials.length >= 1) score += 15;
  if (selectedMaterials.length >= 2) score += 10;

  // Theme match
  if (selectedTheme) {
    score += 15;
    if (client.styleMatch && client.styleMatch.includes(selectedTheme.name)) score += 15;
  }

  // Material + theme harmony
  if (selectedTheme && selectedMaterials.length > 0) {
    const matching = selectedMaterials.filter(m => m.harmony.includes(selectedTheme.name));
    score += matching.length * 5;
  }

  score = clamp(score, 0, 100);
  State.currentProject.harmony = score;

  // Update ring
  const circumference = 314;
  const offset = circumference - (circumference * score / 100);
  $('harmonyCircle').style.strokeDashoffset = offset;
  $('harmonyVal').textContent = score + '%';

  const labels = {0:'Select items to score',25:'Poor harmony',50:'Decent match',75:'Good harmony',90:'Excellent!',100:'Perfect blend!'};
  let lbl = 'Poor harmony';
  for (const k of Object.keys(labels).map(Number).sort((a,b)=>a-b)) { if (score >= k) lbl = labels[k]; }
  $('harmonyLabel').textContent = lbl;

  // Client match
  let clientMatch = 0;
  if (selectedTheme && client.styleMatch) {
    if (client.styleMatch.includes(selectedTheme.name)) clientMatch += 50;
    else clientMatch += 15;
  }
  if (selectedColors.length >= 2) clientMatch += 25;
  if (selectedMaterials.length >= 1) clientMatch += 25;
  clientMatch = clamp(clientMatch, 0, 100);
  State.currentProject.clientMatch = clientMatch;
  $('clientMatchFill').style.width = clientMatch + '%';
  $('clientMatchPct').textContent = clientMatch + '%';

  // Enable next button
  const ready = selectedColors.length >= 2 && selectedMaterials.length >= 1 && selectedTheme;
  $('stage3NextBtn').disabled = !ready;
  if (ready && score < 40) toast('Low harmony — try matching materials to theme!','warning');

  // Store selections
  State.currentProject.moodboard = { colors: selectedColors, materials: selectedMaterials, theme: selectedTheme, harmony: score };
}

function updatePreview() {
  const sw = $('previewSwatch');
  if (selectedColors.length === 0) { sw.style.background = '#333'; return; }
  if (selectedColors.length === 1) { sw.style.background = selectedColors[0].hex; return; }
  const stops = selectedColors.map((c,i)=>`${c.hex} ${Math.round(i/(selectedColors.length-1)*100)}%`).join(', ');
  sw.style.background = `linear-gradient(135deg, ${stops})`;
}

/* ─────────────────────────────────────────────
   STAGE 4 — LAYOUT PLANNING
   ───────────────────────────────────────────── */
const CELL = 40;
let placedItems = [], selectedPlacedItem = null;
let dragging = null, dragOffX = 0, dragOffY = 0;
let isDraggingFromPalette = false;

function showStage4() {
  showScreen('stage4');
  placedItems = [];
  selectedPlacedItem = null;
  renderFurniturePalette();
  renderPlacedItems();
  updateBudgetDisplay();
  updateLayoutHint('Drag furniture from the left panel onto the canvas');
  setupDragDrop();
  Audio.startAmbient('design');
}

function renderFurniturePalette() {
  const list = $('furnitureList'); list.innerHTML = '';
  FURNITURE.forEach(f => {
    const locked = !State.unlockedFurniture.has(f.id);
    const item = el('div', 'furn-item' + (locked?' locked':''));
    item.innerHTML = `<span class="furn-icon">${f.icon}</span>
      <div class="furn-info"><div class="furn-name">${f.name}</div><div class="furn-cost">${fmt(f.cost)}</div></div>`;
    if (!locked) {
      item.draggable = true;
      item.dataset.furnId = f.id;
      item.addEventListener('dragstart', e => {
        isDraggingFromPalette = true;
        e.dataTransfer.setData('furnId', f.id);
        e.dataTransfer.effectAllowed = 'copy';
      });
      item.addEventListener('dragend', () => { isDraggingFromPalette = false; });
    } else {
      item.title = 'Unlock by leveling up!';
    }
    list.appendChild(item);
  });
}

function setupDragDrop() {
  const canvas = $('layoutCanvas');

  canvas.addEventListener('dragover', e => {
    e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
  });

  canvas.addEventListener('drop', e => {
    e.preventDefault();
    const furnId = e.dataTransfer.getData('furnId');
    if (!furnId) return;
    const furn = FURNITURE.find(f=>f.id===furnId);
    if (!furn) return;

    const rect = canvas.getBoundingClientRect();
    const x = Math.round((e.clientX - rect.left) / CELL) * CELL;
    const y = Math.round((e.clientY - rect.top) / CELL) * CELL;

    const budget = State.currentProject.client.budget;
    const spent = placedItems.reduce((s,i)=>s+i.cost,0);
    if (spent + furn.cost > budget * 1.15) {
      toast('Over budget! Remove items first.','error');
      Audio.error();
      return;
    }

    const newItem = {
      id: Date.now() + Math.random(),
      furnId: furn.id, icon: furn.icon, name: furn.name, cost: furn.cost,
      x, y, w: furn.w * CELL, h: furn.h * CELL, rotation: 0
    };

    if (!checkCollision(newItem)) {
      placedItems.push(newItem);
      renderPlacedItems();
      updateBudgetDisplay();
      updateSpaceMeter();
      Audio.place();
    } else {
      toast('Cannot place here — overlapping furniture!','error');
      Audio.error();
    }
  });
}

function checkCollision(item, exclude=null) {
  for (const placed of placedItems) {
    if (placed.id === (exclude && exclude.id)) continue;
    if (item.x < placed.x + placed.w && item.x + item.w > placed.x &&
        item.y < placed.y + placed.h && item.y + item.h > placed.y) {
      return true;
    }
  }
  return false;
}

function renderPlacedItems() {
  const container = $('placedItems'); container.innerHTML = '';
  placedItems.forEach(item => {
    const div = el('div','placed-item');
    div.style.cssText = `left:${item.x}px;top:${item.y}px;width:${item.w}px;height:${item.h}px;transform:rotate(${item.rotation}deg)`;
    div.innerHTML = `<span class="placed-item-icon">${item.icon}</span><span class="placed-item-label">${item.name}</span>`;
    if (selectedPlacedItem && selectedPlacedItem.id === item.id) div.classList.add('selected');
    if (checkCollision(item, item)) div.classList.add('collision');

    div.addEventListener('click', e => { e.stopPropagation(); selectPlacedItem(item, div); });
    div.addEventListener('mousedown', e => startDragPlaced(e, item));
    container.appendChild(div);
  });
  updatePlacedList();
}

function selectPlacedItem(item, div) {
  selectedPlacedItem = item;
  document.querySelectorAll('.placed-item').forEach(d=>d.classList.remove('selected'));
  div.classList.add('selected');
  Audio.click();
}

function startDragPlaced(e, item) {
  e.preventDefault();
  selectedPlacedItem = item;
  const canvas = $('layoutCanvas');
  const rect = canvas.getBoundingClientRect();
  dragOffX = e.clientX - rect.left - item.x;
  dragOffY = e.clientY - rect.top - item.y;

  function onMove(ev) {
    const r = canvas.getBoundingClientRect();
    const nx = Math.round((ev.clientX - r.left - dragOffX) / CELL) * CELL;
    const ny = Math.round((ev.clientY - r.top - dragOffY) / CELL) * CELL;
    const prev = {x:item.x, y:item.y};
    item.x = clamp(nx, 0, canvas.offsetWidth - item.w);
    item.y = clamp(ny, 0, canvas.offsetHeight - item.h);
    if (checkCollision(item, item)) { item.x = prev.x; item.y = prev.y; }
    renderPlacedItems();
  }
  function onUp() {
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
    updateSpaceMeter();
    Audio.place();
  }
  document.addEventListener('mousemove', onMove);
  document.addEventListener('mouseup', onUp);
}

function rotatePlaced() {
  if (!selectedPlacedItem) { toast('Select a furniture item first','warning'); return; }
  const item = selectedPlacedItem;
  // Swap w/h for rotation
  const tmp = item.w; item.w = item.h; item.h = tmp;
  item.rotation = (item.rotation + 90) % 360;
  if (!checkCollision(item, item)) {
    renderPlacedItems();
    Audio.click();
  } else {
    // Undo
    const tmp2 = item.w; item.w = item.h; item.h = tmp2;
    item.rotation = (item.rotation + 270) % 360;
    toast('Cannot rotate here — no space','warning');
  }
}

function deletePlaced() {
  if (!selectedPlacedItem) { toast('Select an item to remove','warning'); return; }
  placedItems = placedItems.filter(i=>i.id!==selectedPlacedItem.id);
  selectedPlacedItem = null;
  renderPlacedItems();
  updateBudgetDisplay();
  updateSpaceMeter();
  Audio.click();
}

function clearLayout() {
  if (!placedItems.length) return;
  placedItems = [];
  selectedPlacedItem = null;
  renderPlacedItems();
  updateBudgetDisplay();
  updateSpaceMeter();
  toast('Layout cleared','info');
}

function updateBudgetDisplay() {
  const budget = State.currentProject.client.budget;
  const spent = placedItems.reduce((s,i)=>s+i.cost,0);
  State.currentProject.layout.budget_spent = spent;
  const pct = Math.min(spent/budget, 1);
  const circ = 251;
  const offset = circ - circ * pct;
  const circle = $('budgetCircle');
  circle.style.strokeDashoffset = offset;
  circle.style.stroke = pct > 1 ? '#ff6b6b' : pct > 0.9 ? '#ffd93d' : '#6bcb77';
  $('budgetSpent').textContent = fmt(spent);
  $('budgetTotal').textContent = fmt(budget);
  $('navBudgetVal').textContent = fmt(budget - spent);
  const warn = $('budgetWarning');
  if (spent > budget) { warn.textContent='⚠️ Over budget!'; warn.className='budget-warning over'; }
  else if (spent < budget*0.5 && placedItems.length>0) { warn.textContent='💡 Underutilizing budget'; warn.className='budget-warning under'; }
  else { warn.className='budget-warning'; }
}

function updateSpaceMeter() {
  const canvas = $('layoutCanvas');
  const totalArea = canvas.offsetWidth * canvas.offsetHeight;
  const usedArea = placedItems.reduce((s,i)=>s+i.w*i.h,0);
  const pct = Math.round((1 - usedArea/totalArea)*100);
  $('spaceMeter').textContent = 'Space: ' + pct + '% free';
  $('spaceMeter').style.color = pct < 20 ? '#ff6b6b' : pct < 40 ? '#ffd93d' : '#6bcb77';
}

function updatePlacedList() {
  const list = $('placedList'); list.innerHTML = '';
  if (!placedItems.length) {
    list.innerHTML = '<div style="font-size:0.7rem;color:var(--text-muted);text-align:center;padding:12px;">No items placed yet</div>';
    return;
  }
  placedItems.forEach(i => {
    const row = el('div','placed-list-item');
    row.innerHTML = `<span>${i.icon} ${i.name}</span><span>${fmt(i.cost)}</span>`;
    list.appendChild(row);
  });
}

function updateLayoutHint(txt) {
  $('layoutHints').textContent = '💡 ' + txt;
}

/* ─────────────────────────────────────────────
   STAGE 6 — LIGHTING
   ───────────────────────────────────────────── */
let lightMode = 'day', lightPreset = 'natural';

function showStage6() {
  showScreen('stage6');
  lightMode = 'day'; lightPreset = 'natural';
  buildFurniturePreview();
  updateLighting();
}

function buildFurniturePreview() {
  const preview = $('rpFurniturePreview');
  const icons = placedItems.slice(0,4).map(i=>i.icon);
  if (!icons.length) icons.push('🛋️','🌿','💡');
  preview.innerHTML = icons.map(i=>`<span style="filter:drop-shadow(0 4px 8px rgba(0,0,0,0.5))">${i}</span>`).join('');
}

function updateLighting() {
  const brightness = parseInt($('brightnessSlider').value);
  const warmth = parseInt($('warmthSlider').value);
  $('brightnessVal').textContent = brightness + '%';

  const warmLabels = {0:'Very Cool',25:'Cool',50:'Neutral',75:'Warm',100:'Very Warm'};
  let wl = 'Neutral';
  for (const k of Object.keys(warmLabels).map(Number).sort((a,b)=>a-b)) { if (warmth>=k) wl=warmLabels[k]; }
  $('warmthVal').textContent = wl;

  // Update room preview
  const br = brightness/100;
  const wm = warmth/100;
  const wallLightness = Math.round(lerp(10,30,br));
  const floorLightness = Math.round(lerp(5,18,br));
  const warmR = Math.round(lerp(150,255,wm)), warmG = Math.round(lerp(180,220,wm*0.5)), warmB = Math.round(lerp(220,150,wm));

  $('rpWallBack').style.background = `linear-gradient(180deg, hsl(${lerp(270,35,wm)},${Math.round(lerp(30,20,wm))}%,${wallLightness}%), hsl(${lerp(270,35,wm)},25%,${wallLightness-5}%))`;
  $('rpFloor').style.background = `linear-gradient(180deg, hsl(${lerp(260,30,wm)},20%,${floorLightness}%), hsl(${lerp(260,30,wm)},15%,${floorLightness-3}%))`;

  const overlayAlpha = lerp(0.05, 0.25, wm) * br;
  $('rpLightOverlay').style.background = `rgba(${warmR},${warmG},${warmB},${overlayAlpha.toFixed(2)})`;

  // Window light
  if (lightMode === 'day') {
    $('rpWindowLight').style.opacity = (br * 0.8).toFixed(2);
    $('rpWindowLight').style.background = `linear-gradient(180deg, rgba(${200-warmth},220,255,0.4), rgba(${200-warmth},220,255,0.1))`;
  } else {
    $('rpWindowLight').style.opacity = '0.1';
  }

  // Night mode tweaks
  if (lightMode === 'night') {
    $('rpWallBack').style.background = 'linear-gradient(180deg,#0a0810,#080610)';
    $('rpFloor').style.background = 'linear-gradient(180deg,#060508,#040306)';
    const lampColor = `rgba(255,${Math.round(lerp(160,220,wm))},${Math.round(lerp(80,160,wm))},${(br*0.3).toFixed(2)})`;
    $('rpLightOverlay').style.background = lampColor;
  }

  // Ambience score
  const presetScores = {natural:80, dramatic:70, cozy:90, bright:65};
  let amb = (presetScores[lightPreset] || 70);
  amb = amb * (0.7 + br*0.3) * (0.8 + Math.abs(warmth-50)/50*0.2);
  amb = Math.round(clamp(amb, 0, 100));
  State.currentProject.ambience = amb;
  $('ambienceScoreFill').style.width = amb + '%';
  $('ambienceScoreVal').textContent = amb + ' / 100';

  State.currentProject.lighting = { brightness, warmth, preset: lightPreset, mode: lightMode };
}

function setDayMode() {
  lightMode = 'day';
  $('rpSun').style.opacity = '1';
  $('rpMoon').style.opacity = '0';
  $('rpWindow').style.border = '2px solid rgba(255,255,255,0.15)';
  $('dayBtn').classList.add('active'); $('nightBtn').classList.remove('active');
  Audio.lightSwitch();
  updateLighting();
}

function setNightMode() {
  lightMode = 'night';
  $('rpSun').style.opacity = '0';
  $('rpMoon').style.opacity = '1';
  $('rpWindow').style.border = '2px solid rgba(255,255,255,0.05)';
  $('nightBtn').classList.add('active'); $('dayBtn').classList.remove('active');
  Audio.lightSwitch();
  updateLighting();
}

/* ─────────────────────────────────────────────
   STAGE 7 — CLIENT FEEDBACK
   ───────────────────────────────────────────── */
function showStage7() {
  showScreen('stage7');
  const client = State.currentProject.client;
  $('feedbackAvatar').textContent = client.avatar;
  generateFeedback();
}

function generateFeedback() {
  const p = State.currentProject;
  const client = p.client;
  const spent = p.layout.budget_spent;
  const budget = client.budget;
  const harmony = p.harmony;
  const ambience = p.ambience;
  const itemCount = placedItems.length;

  // Calculate satisfaction
  let sat = 40;
  if (p.clientMatch >= 70) sat += 20;
  else if (p.clientMatch >= 40) sat += 10;
  if (harmony >= 70) sat += 15;
  if (ambience >= 70) sat += 10;
  if (itemCount >= 4) sat += 10;
  if (spent >= budget*0.6 && spent <= budget*1.05) sat += 10;
  else if (spent > budget) sat -= 10;
  sat = clamp(sat + rand(-5, 5), 20, 98);

  State.currentProject.scores.satisfaction = sat;

  // Build feedback messages
  const feedbacks = [];
  if (harmony >= 75) feedbacks.push({type:'positive', text: randItem(FEEDBACK_POSITIVE)});
  else feedbacks.push({type:'negative', text: "The design elements don't quite harmonize together."});
  if (p.clientMatch >= 70) feedbacks.push({type:'positive', text:"This really matches my style vision!"});
  else feedbacks.push({type:'neutral', text: randItem(FEEDBACK_NEUTRAL)});
  if (ambience >= 70) feedbacks.push({type:'positive', text:"The lighting atmosphere is perfect!"});
  if (spent > budget) feedbacks.push({type:'negative', text:"The budget has gone over — we need to talk."});
  if (itemCount < 3) feedbacks.push({type:'negative', text:"The space feels under-furnished."});
  feedbacks.push({type: sat>=70?'positive':'neutral', text: sat>=70?'I\'d definitely recommend you to my friends!': randItem(FEEDBACK_NEUTRAL)});

  // Render bubbles
  const bubblesEl = $('feedbackBubbles'); bubblesEl.innerHTML = '';
  feedbacks.slice(0,4).forEach((fb, i) => {
    setTimeout(()=>{
      const bubble = el('div',`fb-bubble fb-${fb.type}`, fb.text);
      bubblesEl.appendChild(bubble);
    }, i * 400);
  });

  // Feedback items in panel
  const itemsEl = $('feedbackItems'); itemsEl.innerHTML = '';
  const aspects = [
    {icon:'🎨', label:'Aesthetic', score: harmony, ok: harmony>=60},
    {icon:'💡', label:'Ambience', score: ambience, ok: ambience>=60},
    {icon:'💰', label:'Budget', score: spent<=budget?90:50, ok: spent<=budget},
    {icon:'🏠', label:'Space Use', score: itemCount>=4?85:itemCount>=2?65:40, ok: itemCount>=4}
  ];
  aspects.forEach(a => {
    const item = el('div','fb-item');
    item.innerHTML = `<span class="fb-item-icon">${a.icon}</span><span style="flex:1">${a.label}</span>
      <span style="font-family:var(--font-mono);font-size:0.75rem;color:${a.ok?'var(--accent-green)':'var(--accent-red)'}">${a.score}%</span>`;
    itemsEl.appendChild(item);
  });

  // Satisfaction bar
  setTimeout(()=>{
    $('satFill').style.width = sat + '%';
    $('satPct').textContent = sat + '%';
  }, 1000);
}

/* ─────────────────────────────────────────────
   STAGE 8 — FINAL REVEAL
   ───────────────────────────────────────────── */
function showStage8() {
  showScreen('stage8');
  Audio.startAmbient('reveal');
  Audio.reveal();
  const client = State.currentProject.client;

  // Before room - empty
  const before = $('beforeRoom');
  before.style.background = '#0d0a14';
  before.innerHTML = '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:2rem;opacity:0.2">🏚️</div>';

  // After room - styled
  const after = $('afterRoom');
  const mb = State.currentProject.moodboard;
  const colors = mb.colors.length ? mb.colors.map(c=>c.hex) : ['#1a1020','#0d1520'];
  const grad = `linear-gradient(135deg, ${colors[0]||'#1a1020'}, ${colors[1]||'#0d1520'})`;
  after.style.background = grad;
  const icons = placedItems.slice(0,5).map(i=>i.icon).join('');
  after.innerHTML = `<div class="after-glow"></div>
    <div style="position:absolute;bottom:20%;left:0;right:0;text-align:center;font-size:1.8rem;filter:drop-shadow(0 4px 12px rgba(0,0,0,0.5))">${icons||'🛋️💡🌿'}</div>`;

  // Stats
  const stats = $('revealStats');
  const spent = State.currentProject.layout.budget_spent;
  stats.innerHTML = `
    <div class="reveal-stat"><div class="reveal-stat-val">${fmt(spent)}</div><div class="reveal-stat-lbl">Spent</div></div>
    <div class="reveal-stat"><div class="reveal-stat-val">${placedItems.length}</div><div class="reveal-stat-lbl">Items</div></div>
    <div class="reveal-stat"><div class="reveal-stat-val">${State.currentProject.harmony}%</div><div class="reveal-stat-lbl">Harmony</div></div>
    <div class="reveal-stat"><div class="reveal-stat-val">${State.currentProject.ambience}</div><div class="reveal-stat-lbl">Ambience</div></div>
  `;

  // Animate reveal
  setTimeout(()=>{
    before.style.transition = 'filter 1.5s ease';
    after.style.transform = 'scale(1)';
  }, 300);
}

/* ─────────────────────────────────────────────
   STAGE 9 — SCORING
   ───────────────────────────────────────────── */
function showStage9() {
  showScreen('stage9');
  calculateFinalScore();
}

function calculateFinalScore() {
  const p = State.currentProject;
  const client = p.client;
  const spent = p.layout.budget_spent;
  const budget = client.budget;

  // Budget score (0-25)
  let budgetScore = 0;
  const ratio = spent / budget;
  if (ratio >= 0.8 && ratio <= 1.0) budgetScore = 25;
  else if (ratio >= 0.6 && ratio <= 1.1) budgetScore = 18;
  else if (ratio > 1.1) budgetScore = 5;
  else budgetScore = 10;

  // Space score (0-25)
  const canvas = $('layoutCanvas');
  const canvW = canvas.offsetWidth || 600;
  const canvH = canvas.offsetHeight || 400;
  const totalArea = canvW * canvH;
  const usedArea = placedItems.reduce((s,i)=>s+i.w*i.h,0);
  const usedRatio = usedArea / totalArea;
  let spaceScore = 0;
  if (usedRatio >= 0.25 && usedRatio <= 0.6) spaceScore = 25;
  else if (usedRatio >= 0.15) spaceScore = 15;
  else spaceScore = 8;

  // Aesthetic score (0-25)
  let aestheticScore = Math.round(p.harmony * 0.25);

  // Satisfaction score (0-25)
  let satScore = Math.round(p.scores.satisfaction * 0.25);

  const total = clamp(budgetScore + spaceScore + aestheticScore + satScore, 0, 100);

  p.scores = { budget: budgetScore*4, space: spaceScore*4, aesthetic: aestheticScore*4, satisfaction: satScore*4, total };

  // Animate score ring
  setTimeout(()=>{
    const circ = 534;
    const offset = circ - (circ * total/100);
    $('scoreCircle').style.strokeDashoffset = offset;
    $('scoreTotalNum').textContent = total;

    const grades = [[90,'S — Masterclass'],[80,'A — Outstanding'],[70,'B — Impressive'],[60,'C — Solid Work'],[0,'D — Needs Work']];
    const [,grade] = grades.find(([min])=>total>=min) || [0,'D'];
    $('scoreGrade').textContent = grade;

    const reviews = [
      [90,"Your design left the client speechless. Truly exceptional work!"],
      [80,"A beautifully executed project. Your client is thrilled!"],
      [70,"Strong design choices. Minor tweaks would make it perfect."],
      [60,"Competent work with some missed opportunities."],
      [0,"There's room to grow. Study client needs more carefully."]
    ];
    const [,review] = reviews.find(([min])=>total>=min)||[0,''];
    $('scoreReview').textContent = review;

    // Animate breakdown bars
    animateScoreBar('scoreBudgetFill', 'scoreBudgetVal', p.scores.budget);
    animateScoreBar('scoreSpaceFill', 'scoreSpaceVal', p.scores.space);
    animateScoreBar('scoreAestheticFill', 'scoreAestheticVal', p.scores.aesthetic);
    animateScoreBar('scoreSatFill', 'scoreSatVal', p.scores.satisfaction);

    // XP reward
    const xpEarned = Math.round(total * 2 + placedItems.length * 5);
    $('scoreXP').textContent = '+' + xpEarned + ' XP Earned!';
    State.xp += xpEarned;
    State.currentProject.xpEarned = xpEarned;

    // Unlocks
    const unlocks = [];
    if (total >= 70) {
      if (!State.unlockedFurniture.has('wardrobe')) { State.unlockedFurniture.add('wardrobe'); unlocks.push('🚪 Wardrobe unlocked!'); }
    }
    if (total >= 80) {
      if (!State.unlockedFurniture.has('tv')) { State.unlockedFurniture.add('tv'); unlocks.push('📺 TV Console unlocked!'); }
    }
    if (total >= 90) {
      if (!State.unlockedClients.includes('premium')) { State.unlockedClients.push('premium'); unlocks.push('⭐ Premium clients unlocked!'); }
    }
    const unlocksEl = $('scoreUnlocks'); unlocksEl.innerHTML = '';
    unlocks.forEach(u => {
      const badge = el('div','unlock-badge');
      badge.innerHTML = `🔓 ${u}`;
      unlocksEl.appendChild(badge);
      Audio.levelUp();
    });

    // Level up check
    const newLevel = Math.floor(State.xp / 500) + 1;
    if (newLevel > State.level) {
      State.level = newLevel;
      toast('🎉 Level Up! You\'re now Level ' + newLevel, 'success', 4000);
      Audio.levelUp();
    }
  }, 300);
}

function animateScoreBar(fillId, valId, score) {
  setTimeout(()=>{
    $(fillId).style.width = score + '%';
    $(valId).textContent = score;
  }, rand(200, 600));
}

function finishProject() {
  const p = State.currentProject;
  const client = p.client;
  const projectData = {
    id: Date.now(),
    clientName: client.name,
    clientAvatar: client.avatar,
    room: client.room,
    style: client.style,
    score: p.scores.total,
    satisfaction: p.scores.satisfaction,
    spent: p.layout.budget_spent,
    budget: client.budget,
    date: new Date().toLocaleDateString(),
    harmony: p.harmony,
    ambience: p.ambience,
    theme: p.moodboard.theme ? p.moodboard.theme.name : 'Mixed',
    colors: p.moodboard.colors.map(c=>c.hex)
  };
  State.projects.unshift(projectData);
  State.save();
  Audio.success();
  toast('Project saved to portfolio!','success');
  setTimeout(()=>showMainMenu(), 600);
}

/* ─────────────────────────────────────────────
   PORTFOLIO
   ───────────────────────────────────────────── */
function showPortfolio() {
  showScreen('portfolio');
  renderPortfolio();
}

function renderPortfolio() {
  const grid = $('portfolioGrid');
  const empty = $('portfolioEmpty');

  if (!State.projects.length) {
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  grid.innerHTML = '';
  grid.appendChild(empty);

  State.projects.forEach(proj => {
    const card = el('div','portfolio-card');
    const stars = Math.round(proj.score / 20);
    const starStr = '⭐'.repeat(clamp(stars,0,5));
    const glowColor = proj.colors && proj.colors[0] ? proj.colors[0] + '33' : 'rgba(212,169,74,0.2)';
    const mainColor = proj.colors && proj.colors[0] ? proj.colors[0] : '#c0a060';
    card.innerHTML = `
      <div class="pc-thumb" style="background:linear-gradient(135deg,${proj.colors&&proj.colors[0]||'#1a1020'},${proj.colors&&proj.colors[1]||'#0d1520'})">
        <div class="pc-thumb-glow" style="--glow-color:${glowColor}"></div>
        <span style="font-size:1.8rem;position:relative;z-index:1">${proj.clientAvatar}</span>
      </div>
      <div class="pc-info">
        <div class="pc-name">${proj.room}</div>
        <div class="pc-meta"><span>${proj.clientName}</span><span>${proj.date}</span></div>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div class="pc-stars">${starStr}</div>
          <div class="pc-score">${proj.score}/100</div>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });

  // Stats
  const avg = Math.round(State.projects.reduce((s,p)=>s+p.score,0)/State.projects.length);
  const earned = State.projects.reduce((s,p)=>s+p.spent,0);
  $('portTotalProjects').textContent = State.projects.length;
  $('portAvgScore').textContent = avg + '/100';
  $('portTotalEarned').textContent = fmt(earned);
  $('portLevel').textContent = State.level;

  // Achievements
  renderAchievements();
}

function renderAchievements() {
  const ACHIEVEMENTS = [
    {icon:'🏆',name:'First Project',desc:'Complete your first project',unlocked:()=>State.projects.length>=1},
    {icon:'💎',name:'Budget Master',desc:'Stay under budget 3 times',unlocked:()=>State.projects.filter(p=>p.spent<=p.budget).length>=3},
    {icon:'⭐',name:'5-Star Design',desc:'Score 90+ on a project',unlocked:()=>State.projects.some(p=>p.score>=90)},
    {icon:'🎨',name:'Harmony Seeker',desc:'Achieve 90%+ harmony',unlocked:()=>State.projects.some(p=>p.harmony>=90)},
    {icon:'🚀',name:'Studio Growth',desc:'Complete 5 projects',unlocked:()=>State.projects.length>=5},
    {icon:'👑',name:'Elite Designer',desc:'Reach Level 5',unlocked:()=>State.level>=5}
  ];
  const list = $('achievementList'); list.innerHTML = '';
  ACHIEVEMENTS.forEach(a => {
    const item = el('div','achievement-item' + (a.unlocked()?'':' ach-locked'));
    item.innerHTML = `<span class="ach-icon">${a.icon}</span><div><div style="font-size:0.75rem;font-weight:500">${a.name}</div><div style="font-size:0.65rem;color:var(--text-muted)">${a.desc}</div></div>`;
    list.appendChild(item);
  });
}

/* ─────────────────────────────────────────────
   HELP MODAL
   ───────────────────────────────────────────── */
function openHelp() {
  $('helpModal').classList.remove('hidden');
}
function closeHelp() {
  $('helpModal').classList.add('hidden');
}

/* ─────────────────────────────────────────────
   MAIN MENU
   ───────────────────────────────────────────── */
function showMainMenu() {
  showScreen('mainMenu');
  updateMenuStats();
  Audio.startAmbient('design');
}

/* ─────────────────────────────────────────────
   RANDOM EVENT MODAL
   ───────────────────────────────────────────── */
function showRandomEvent(inProject=false) {
  if (!inProject) return;
  if (Math.random() > 0.3) return;
  const evt = randItem(RANDOM_EVENTS);
  $('eventIcon').textContent = evt.icon;
  $('eventTitle').textContent = evt.title;
  $('eventDesc').textContent = evt.desc;
  $('eventModal').classList.remove('hidden');

  // Apply effect
  const p = State.currentProject;
  if (p) {
    if (evt.effect === 'budget_bonus' || evt.effect === 'budget_boost') {
      toast('+' + fmt(evt.val) + ' budget added!','success');
    }
    if (evt.effect === 'xp_bonus') {
      State.xp += evt.val;
      toast('+' + evt.val + ' XP bonus!','success');
    }
  }
}

/* ─────────────────────────────────────────────
   EVENT LISTENERS
   ───────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  State.load();
  Audio.init();
  runLoader();

  // NAV
  $('muteBtn').addEventListener('click', () => {
    Audio.resume();
    const m = Audio.toggleMute();
    $('muteBtn').textContent = m ? '🔇' : '🔊';
    $('bgmIndicator').classList.toggle('muted', m);
    State.settings.muted = m;
    State.save();
  });
  $('helpBtn').addEventListener('click', () => { Audio.click(); openHelp(); });

  // MAIN MENU
  $('newProjectBtn').addEventListener('click', () => { Audio.click(); Audio.resume(); buildClientPool(); showStage1(); });
  $('portfolioBtn').addEventListener('click', () => { Audio.click(); showPortfolio(); });
  $('menuHelpBtn').addEventListener('click', () => { Audio.click(); openHelp(); });

  // STAGE 1
  $('acceptProjectBtn').addEventListener('click', () => { Audio.resume(); acceptProject(); });
  $('skipClientBtn').addEventListener('click', () => nextClient());

  // STAGE 2
  $('stage2NextBtn').addEventListener('click', () => {
    Audio.click();
    showRandomEvent(true);
    setTimeout(()=>showStage3(), 400);
  });
  document.querySelectorAll('[data-tool]').forEach(btn => {
    btn.addEventListener('click', () => {
      analysisTool = btn.dataset.tool;
      document.querySelectorAll('[data-tool]').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      Audio.click();
      // Reset measure rubber-band when switching tools
      measurePoints = []; mousePos = null;
      setToolHint();
      drawRoom();
    });
  });

  // STAGE 3
  $('stage3NextBtn').addEventListener('click', () => { Audio.click(); showStage4(); });

  // STAGE 4
  $('rotateBtn').addEventListener('click', () => rotatePlaced());
  $('deleteItemBtn').addEventListener('click', () => deletePlaced());
  $('clearLayoutBtn').addEventListener('click', () => clearLayout());
  $('layoutCanvas').addEventListener('click', () => { selectedPlacedItem = null; document.querySelectorAll('.placed-item').forEach(d=>d.classList.remove('selected')); });
  $('stage4NextBtn').addEventListener('click', () => {
    if (!placedItems.length) { toast('Place at least one furniture item first!','warning'); return; }
    Audio.click();
    showRandomEvent(true);
    setTimeout(()=>showStage6(), 400);
  });

  // STAGE 6
  $('brightnessSlider').addEventListener('input', updateLighting);
  $('warmthSlider').addEventListener('input', updateLighting);
  $('dayBtn').addEventListener('click', setDayMode);
  $('nightBtn').addEventListener('click', setNightMode);
  document.querySelectorAll('.light-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      lightPreset = btn.dataset.preset;
      document.querySelectorAll('.light-preset').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      Audio.lightSwitch();
      // Apply preset values
      const presets = {natural:{b:70,w:50},dramatic:{b:40,w:75},cozy:{b:55,w:85},bright:{b:95,w:35}};
      const ps = presets[lightPreset]||presets.natural;
      $('brightnessSlider').value = ps.b;
      $('warmthSlider').value = ps.w;
      updateLighting();
    });
  });
  $('stage6NextBtn').addEventListener('click', () => { Audio.click(); showStage7(); });

  // STAGE 7
  $('redesignBtn').addEventListener('click', () => { Audio.click(); toast('Returning to layout — make your changes!','info'); showStage4(); });
  $('submitDesignBtn').addEventListener('click', () => { Audio.click(); showStage8(); });

  // STAGE 8
  $('seeScoreBtn').addEventListener('click', () => { Audio.click(); showStage9(); });

  // STAGE 9
  $('finishProjectBtn').addEventListener('click', () => finishProject());

  // PORTFOLIO
  $('portfolioBackBtn').addEventListener('click', () => { Audio.click(); showMainMenu(); });

  // HELP
  $('closeHelp').addEventListener('click', closeHelp);
  $('closeHelpBtn').addEventListener('click', closeHelp);
  $('helpModal').addEventListener('click', e => { if (e.target === $('helpModal')) closeHelp(); });

  // EVENT MODAL
  $('closeEvent').addEventListener('click', () => { $('eventModal').classList.add('hidden'); Audio.click(); });

  // Restore mute state
  if (State.settings.muted) {
    Audio.toggleMute();
    $('muteBtn').textContent = '🔇';
    $('bgmIndicator').classList.add('muted');
  }

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeHelp();
      $('eventModal').classList.add('hidden');
    }
    if (e.key === 'Delete' && selectedPlacedItem) deletePlaced();
    if (e.key === 'r' && selectedPlacedItem) rotatePlaced();
  });
});

/* Prevent context menu on canvas */
document.addEventListener('contextmenu', e => { if (e.target.id === 'layoutCanvas') e.preventDefault(); });