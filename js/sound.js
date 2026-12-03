/* 전기 2048: 소리 (배경 음악과 효과음)

   음원 파일 없이 Web Audio로 그 자리에서 만들어 냅니다. 그래서 index.html을 더블클릭해 열어도 동작합니다.
   브라우저는 사용자가 한 번 누르기 전에는 소리를 내지 않으므로, 첫 클릭이나 키 입력 때 켜집니다.

   - 효과음: FX 에 이름별로 들어 있습니다. Sound.play('이름') 으로 냅니다.
   - 배경 음악: LEAD(가락), PROG(화음 순서), MODES(화면별 빠르기)를 고치면 바뀝니다.
   - 크기와 처음 상태는 js/data.js 의 CONFIG.sound 에서 바꿉니다. */
(function () {
  'use strict';

  var AC = window.AudioContext || window.webkitAudioContext;
  var CFG = (window.CONFIG && window.CONFIG.sound) || {};
  var KEY = 'electric2048.sound';
  var on = { bgm: CFG.bgm !== false, sfx: CFG.sfx !== false };
  try {
    var saved = JSON.parse(localStorage.getItem(KEY));
    if (saved) { on.bgm = !!saved.bgm; on.sfx = !!saved.sfx; }
  } catch (e) { /* 저장소를 못 쓰면 기본값 */ }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(on)); } catch (e) { /* 무시 */ } }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }

  /* ───────── 소리 길 만들기 ───────── */
  /* 효과음 ─┐
     음악 → 줄임(duck) ─┴→ 전체 크기 → 누르개(갑자기 큰 소리 방지) → 스피커 */
  function makeRig(ctx) {
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 8;
    comp.attack.value = 0.003; comp.release.value = 0.2;
    var master = ctx.createGain(), sfx = ctx.createGain(), bgm = ctx.createGain(), duck = ctx.createGain(), track = ctx.createGain();
    master.gain.value = num(CFG.volume, 0.8);
    sfx.gain.value = num(CFG.sfxVolume, 1);
    bgm.gain.value = num(CFG.bgmVolume, 0.6);
    track.connect(bgm); bgm.connect(duck); duck.connect(master); sfx.connect(master);
    master.connect(comp); comp.connect(ctx.destination);
    var buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return { ctx: ctx, sfx: sfx, bgm: bgm, duck: duck, track: track, noise: buf };
  }

  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); } /* 건반 번호(60 = 가운데 도) → 진동수 */

  /* 한 음. f 진동수, to 끝날 때의 진동수(미끄러짐), d 길이(초), g 크기, type 파형, lp 높은 소리 깎기 */
  function tone(r, out, o) {
    var c = r.ctx, t = o.t, osc = c.createOscillator(), g = c.createGain(), last = g;
    osc.type = o.type || 'triangle';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.g, t + (o.a || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
    if (o.lp) {
      var f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = o.lp;
      g.connect(f); last = f;
    }
    osc.connect(g); last.connect(out);
    osc.start(t); osc.stop(t + o.d + 0.03);
  }

  /* 바람·연기·북 같은 소리에 쓰는 잡음. kind 는 걸러내는 방식 */
  function hiss(r, out, o) {
    var c = r.ctx, t = o.t, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = r.noise; src.loop = true;
    f.type = o.kind || 'lowpass'; f.Q.value = o.q || 0.7;
    f.frequency.setValueAtTime(o.f, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.g, t + (o.a || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t, Math.random() * 0.5); src.stop(t + o.d + 0.03);
  }

  /* ───────── 효과음 ───────── */
  /* 블록이 클수록 높은 음: 장작(2)부터 핵융합(2048)까지 5음 음계를 한 칸씩 올라감 */
  var SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  function tier(v) { return Math.max(0, Math.min(10, Math.round(Math.log(v || 2) / Math.LN2) - 1)); }
  function note(v) { return 60 + SCALE[tier(v)]; }
  function seq(r, out, t, notes, gap, o) {
    notes.forEach(function (n, k) {
      tone(r, out, { t: t + k * gap, f: hz(n), d: o.d, g: o.g, type: o.type, lp: o.lp });
    });
  }

  var FX = {
    /* 합쳐지지 않고 밀리기만 했을 때 */
    slide: function (r, out, t) {
      hiss(r, out, { t: t, kind: 'bandpass', f: 1100, to: 500, d: 0.07, g: 0.06 });
      tone(r, out, { t: t, f: 190, to: 150, d: 0.05, g: 0.05, type: 'sine' });
    },
    /* 합쳐졌을 때. arg = [가장 큰 결과, 두 번째 결과] */
    merge: function (r, out, t, vs) {
      (vs || [4]).slice(0, 2).forEach(function (v, k) {
        var n = note(v), s = t + k * 0.09, big = tier(v) >= 8;
        tone(r, out, { t: s, f: hz(n), d: 0.17, g: k ? 0.2 : 0.3 });
        tone(r, out, { t: s, f: hz(n), d: 0.09, g: 0.05, type: 'square', lp: 2400 });
        tone(r, out, { t: s + 0.07, f: hz(n + 7), d: 0.22, g: k ? 0.14 : 0.22 });
        if (big) tone(r, out, { t: s + 0.14, f: hz(n + 12), d: 0.3, g: 0.2 });
      });
    },
    /* 새 에너지 발견 알림창 */
    discover: function (r, out, t, v) {
      var n = note(v);
      seq(r, out, t, [n, n + 4, n + 7, n + 12], 0.075, { d: 0.26, g: 0.26 });
      tone(r, out, { t: t + 0.3, f: hz(n + 24), d: 0.6, g: 0.07, type: 'sine' });
      hiss(r, out, { t: t + 0.28, kind: 'highpass', f: 6000, d: 0.3, g: 0.025 });
    },
    /* 대결에서 최고 블록을 새로 만들었을 때 */
    levelup: function (r, out, t, v) {
      var n = note(v);
      seq(r, out, t + 0.12, [n + 7, n + 12, n + 19], 0.06, { d: 0.2, g: 0.16 });
    },
    /* 탄소 게이지가 한 칸 찼을 때: 낮은 '푹' */
    carbon: function (r, out, t) {
      tone(r, out, { t: t + 0.05, f: 135, to: 95, d: 0.14, g: 0.16, type: 'sine' });
      hiss(r, out, { t: t + 0.05, f: 600, to: 220, d: 0.2, g: 0.09 });
    },
    /* 오염 블록이 생겼을 때: 아래로 떨어지는 탁한 소리 */
    pollute: function (r, out, t) {
      tone(r, out, { t: t + 0.08, f: 196, to: 98, d: 0.4, g: 0.16, type: 'sawtooth', lp: 900 });
      tone(r, out, { t: t + 0.1, f: 147, to: 73, d: 0.4, g: 0.07, type: 'square', lp: 700 });
      hiss(r, out, { t: t + 0.08, f: 800, to: 250, d: 0.42, g: 0.11 });
    },
    /* 오염 블록을 없앴을 때: 위로 올라가는 맑은 소리 */
    clean: function (r, out, t) {
      tone(r, out, { t: t + 0.1, f: 660, to: 1320, d: 0.18, g: 0.11, type: 'sine' });
      seq(r, out, t + 0.2, [84, 88, 91], 0.07, { d: 0.16, g: 0.14 });
      hiss(r, out, { t: t + 0.1, kind: 'highpass', f: 5000, d: 0.3, g: 0.03 });
    },
    /* 움직일 수 없는 방향 */
    stuck: function (r, out, t) {
      tone(r, out, { t: t, f: 112, to: 92, d: 0.1, g: 0.1, type: 'square', lp: 600 });
    },
    /* 버튼 */
    click: function (r, out, t) {
      tone(r, out, { t: t, f: 880, d: 0.05, g: 0.09 });
      tone(r, out, { t: t + 0.035, f: 1320, d: 0.06, g: 0.06 });
    },
    /* 대결: 준비 완료 */
    ready: function (r, out, t) {
      seq(r, out, t, [72, 79], 0.08, { d: 0.16, g: 0.2 });
    },
    /* 대결: 3, 2, 1 */
    count: function (r, out, t) {
      tone(r, out, { t: t, f: hz(72), d: 0.16, g: 0.22 });
      tone(r, out, { t: t, f: hz(72), d: 0.12, g: 0.06, type: 'square', lp: 2000 });
    },
    /* 대결: 시작! */
    go: function (r, out, t) {
      tone(r, out, { t: t, f: hz(79), d: 0.5, g: 0.2 });
      tone(r, out, { t: t, f: hz(84), d: 0.5, g: 0.2 });
      tone(r, out, { t: t, f: hz(84), d: 0.3, g: 0.05, type: 'square', lp: 2600 });
    },
    /* 대결: 오염 블록 예고 (삑삑) */
    warn: function (r, out, t) {
      [0, 0.13].forEach(function (dt) {
        tone(r, out, { t: t + dt, f: 466, d: 0.09, g: 0.1, type: 'square', lp: 1800 });
        tone(r, out, { t: t + dt, f: 466, d: 0.09, g: 0.12 });
      });
    },
    /* 대결: 예고된 오염 블록이 떨어졌을 때 (쿵) */
    land: function (r, out, t) {
      tone(r, out, { t: t, f: 150, to: 45, d: 0.3, g: 0.5, type: 'sine' });
      tone(r, out, { t: t, f: 110, to: 55, d: 0.3, g: 0.08, type: 'sawtooth', lp: 500 });
      hiss(r, out, { t: t, f: 500, to: 150, d: 0.22, g: 0.16 });
    },
    /* 핵융합 성공, 대결 승리 */
    win: function (r, out, t) {
      seq(r, out, t, [72, 76, 79, 84], 0.12, { d: 0.3, g: 0.24 });
      [72, 76, 79, 84, 88].forEach(function (n) {
        tone(r, out, { t: t + 0.56, f: hz(n), d: 1.3, g: 0.13 });
      });
      tone(r, out, { t: t + 0.56, f: hz(96), d: 1.1, g: 0.05, type: 'sine' });
      hiss(r, out, { t: t + 0.56, kind: 'highpass', f: 6000, d: 0.8, g: 0.03 });
    },
    /* 더 움직일 수 없을 때, 대결에서 졌을 때 */
    over: function (r, out, t) {
      seq(r, out, t, [67, 64, 60], 0.22, { d: 0.34, g: 0.22 });
      tone(r, out, { t: t + 0.66, f: hz(55), to: hz(55) * 0.94, d: 0.9, g: 0.24 });
    },
    /* 숨은 단계가 나타났을 때 */
    secret: function (r, out, t) {
      tone(r, out, { t: t, f: 220, to: 1760, d: 0.5, g: 0.1, type: 'sine' });
      seq(r, out, t + 0.4, [84, 91, 96], 0.09, { d: 0.4, g: 0.14 });
    }
  };

  /* ───────── 배경 음악 ───────── */
  /* 한 마디 = 8칸(8분음표). 숫자는 건반 번호, 0 은 쉼, -1 은 앞 음을 이어서 냄.
     앞 여덟 마디(도 → 라단조 → 파 → 솔)를 두 번, 뒤 여덟 마디(라단조 → 파 → 도 → 솔)를 두 번 돌고 처음으로 */
  var CHORD = {
    C: { root: 48, tones: [60, 64, 67] },
    Am: { root: 45, tones: [57, 60, 64] },
    F: { root: 41, tones: [57, 60, 65] },
    G: { root: 43, tones: [59, 62, 67] }
  };
  var PROG = ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G'];
  var LEAD = [
    [76, 0, 79, 0, 84, -1, 83, 81],
    [79, -1, 76, 0, 72, 0, 76, 0],
    [77, 0, 81, 0, 84, -1, 81, 77],
    [79, -1, 74, 0, 79, 81, 83, 0],
    [84, 0, 79, 0, 76, -1, 79, 84],
    [81, -1, 76, 0, 81, 0, 79, 76],
    [77, 79, 81, 0, 84, -1, 81, 0],
    [79, 0, 83, 0, 86, -1, 0, 0],
    [69, 0, 72, 0, 76, -1, 72, 69],
    [77, -1, 72, 0, 69, 0, 72, 0],
    [76, 0, 79, 0, 84, -1, 79, 76],
    [74, -1, 79, 0, 83, 81, 79, 0],
    [81, 0, 76, 0, 72, -1, 76, 81],
    [84, -1, 81, 0, 77, 0, 81, 84],
    [79, 81, 84, 0, 88, -1, 84, 0],
    [86, 0, 83, 0, 79, -1, 0, 0]
  ];
  var BASS = [0, null, 12, null, 0, null, 12, 7]; /* 화음의 밑음에서 몇 칸 위인지. null 은 쉼 */
  var STEPS = LEAD.length * 8;

  /* 화면별 빠르기와 악기. tr 은 조옮김(반음 수) */
  var MODES = {
    title: { bpm: 96, lead: 'triangle', leadG: 0.17, kick: false, hat: false, snare: false, tr: 0 },
    game: { bpm: 112, lead: 'square', leadG: 0.075, kick: true, hat: true, snare: false, tr: 0 },
    versus: { bpm: 138, lead: 'square', leadG: 0.075, kick: true, hat: true, snare: true, tr: 2 }
  };

  function bgmStep(r, out, t, k, m) {
    var bar = Math.floor(k / 8) % LEAD.length, s = k % 8;
    var ch = CHORD[PROG[bar]], d8 = 30 / m.bpm, tr = m.tr;

    var n = LEAD[bar][s];
    if (n > 0) {
      var len = 1;
      while (s + len < 8 && LEAD[bar][s + len] === -1) len++;
      tone(r, out, { t: t, f: hz(n + tr), d: d8 * (len + 0.6), g: m.leadG, type: m.lead, lp: 2600, a: 0.012 });
    }
    if (BASS[s] !== null) tone(r, out, { t: t, f: hz(ch.root + BASS[s] + tr), d: d8 * 0.95, g: 0.24 });
    if (s === 2 || s === 6) {
      ch.tones.forEach(function (x) { tone(r, out, { t: t, f: hz(x + tr), d: d8 * 1.6, g: 0.05 }); });
    }
    if (m.kick && (s === 0 || s === 4)) tone(r, out, { t: t, f: 140, to: 46, d: 0.16, g: 0.24, type: 'sine' });
    if (m.hat) hiss(r, out, { t: t, kind: 'highpass', f: 7000, d: 0.04, g: s % 2 ? 0.04 : 0.022 });
    if (m.snare && (s === 2 || s === 6)) hiss(r, out, { t: t, kind: 'bandpass', f: 1800, d: 0.11, g: 0.1 });
  }

  /* ───────── 실제로 소리 내기 ───────── */
  var live = null;        /* 첫 입력 때 만들어짐 */
  var mode = null;        /* 지금 흐르는 음악 */
  var want = 'title';     /* 화면이 바란 음악 */
  var step = 0, nextT = 0, timer = null;

  function running() { return !!live && live.ctx.state === 'running'; }

  /* 조금 앞까지 미리 예약해 두면 화면이 잠깐 바빠도 박자가 흔들리지 않음 */
  function pump() {
    if (!running() || !on.bgm || !mode) return;
    var c = live.ctx, m = MODES[mode];
    if (nextT < c.currentTime) nextT = c.currentTime + 0.06;
    while (nextT < c.currentTime + 0.3) {
      bgmStep(live, live.track, nextT, step, m);
      nextT += 30 / m.bpm;
      step = (step + 1) % STEPS;
    }
  }

  /* 이미 예약된 음이 다음 음악과 겹치지 않도록, 지금 흐르던 길은 줄여서 닫고 새 길을 엶 */
  function cut() {
    if (!live) return;
    var c = live.ctx, old = live.track;
    old.gain.setValueAtTime(old.gain.value, c.currentTime);
    old.gain.linearRampToValueAtTime(0.0001, c.currentTime + 0.2);
    setTimeout(function () { try { old.disconnect(); } catch (e) { /* 이미 끊김 */ } }, 1200);
    live.track = c.createGain();
    live.track.connect(live.bgm);
  }

  function music(name) {
    want = MODES[name] ? name : null;
    if (!live) return;
    if (want === mode) return;
    cut();
    mode = want;
    step = 0;
    nextT = live.ctx.currentTime + 0.25;
    pump();
  }

  /* 큰 효과음이 나올 때 음악을 잠깐 줄임 */
  function duck(sec) {
    if (!live) return;
    var c = live.ctx, g = live.duck.gain;
    g.cancelScheduledValues(c.currentTime);
    g.setTargetAtTime(0.2, c.currentTime, 0.04);
    g.setTargetAtTime(1, c.currentTime + (sec || 2), 0.4);
  }

  function play(name, arg, opt) {
    if (!on.sfx || !running() || !FX[name]) return;
    opt = opt || {};
    var c = live.ctx, out = c.createGain(), last = out;
    out.gain.value = opt.vol == null ? 1 : opt.vol;
    if (opt.pan && c.createStereoPanner) {
      last = c.createStereoPanner();
      last.pan.value = opt.pan;
      out.connect(last);
    }
    last.connect(live.sfx);
    FX[name](live, out, c.currentTime + 0.005, arg);
    setTimeout(function () { try { last.disconnect(); } catch (e) { /* 이미 끊김 */ } }, 3000);
  }

  /* 한 번 민 결과(Game.move 가 돌려준 값)에 맞는 소리.
     opt.pan 왼쪽 -1 ~ 오른쪽 1, opt.vol 크기, opt.carbon 탄소 게이지가 찼는지 */
  function moved(res, opt) {
    if (!res || !res.moved) { play('stuck', null, opt); return; }
    if (res.merges.length) {
      play('merge', res.merges.map(function (m) { return m.v; }).sort(function (a, b) { return b - a; }), opt);
    } else {
      play('slide', null, opt);
    }
    if (res.pollutionAdded) play('pollute', null, opt);
    else if (opt && opt.carbon) play('carbon', null, opt);
    if (res.pollutionRemoved.length) play('clean', null, opt);
  }

  /* 브라우저 규칙: 사용자가 누른 뒤에야 소리를 낼 수 있음 */
  function unlock() {
    if (!AC) return;
    if (!live) {
      try { live = makeRig(new AC()); } catch (e) { AC = null; return; }
      live.ctx.onstatechange = function () { if (running() && on.bgm && want !== mode) music(want); };
      timer = setInterval(pump, 80);
    }
    if (live.ctx.state === 'suspended' && !document.hidden) live.ctx.resume();
    if (running() && on.bgm && want !== mode) music(want);
  }
  ['pointerdown', 'keydown', 'touchend'].forEach(function (type) { window.addEventListener(type, unlock, true); });

  /* 다른 창을 보고 있을 때는 멈춤 */
  document.addEventListener('visibilitychange', function () {
    if (!live) return;
    if (document.hidden) live.ctx.suspend();
    else live.ctx.resume();
  });

  /* ───────── 켜고 끄는 버튼 ───────── */
  var INK = '#0B1020';
  function svg(inner, off) {
    return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">' + inner +
      (off ? '<line x1="4" y1="4" x2="20" y2="20" stroke="' + INK + '" stroke-width="6" stroke-linecap="round"/><line x1="4" y1="4" x2="20" y2="20" stroke="#FF4D8D" stroke-width="2.6" stroke-linecap="round"/>' : '') + '</svg>';
  }
  var ICON = {
    bgm: '<path d="M9 18V6l10-2v12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.6" fill="currentColor"/><circle cx="16.5" cy="16" r="2.6" fill="currentColor"/>',
    sfx: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
  };
  var LABEL = { bgm: '배경 음악', sfx: '효과음' };
  var btn = {};

  function paint() {
    ['bgm', 'sfx'].forEach(function (k) {
      var b = btn[k];
      if (!b) return;
      b.innerHTML = svg(ICON[k], !on[k]);
      b.classList.toggle('off', !on[k]);
      b.setAttribute('aria-pressed', String(on[k]));
      b.setAttribute('aria-label', LABEL[k] + (on[k] ? ' 끄기' : ' 켜기'));
      b.title = LABEL[k] + (on[k] ? ' 끄기' : ' 켜기') + (k === 'bgm' ? ' (M 키: 전체 소리)' : '');
    });
  }

  function set(k, v) {
    if (on[k] === v) return;
    on[k] = v;
    persist();
    paint();
    if (k !== 'bgm' || !live) return;
    if (v) { mode = null; music(want); }
    else { cut(); mode = null; }
  }
  function toggle(k) { set(k, !on[k]); }
  /* M 키: 하나라도 켜져 있으면 모두 끄고, 모두 꺼져 있으면 모두 켬 */
  function toggleAll() {
    var v = !(on.bgm || on.sfx);
    set('bgm', v); set('sfx', v);
  }

  function build() {
    var stage = document.getElementById('stage');
    if (!stage || !AC) return;
    var bar = document.createElement('div');
    bar.id = 'soundBar';
    ['bgm', 'sfx'].forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'snd';
      b.dataset.quiet = '1';
      b.addEventListener('click', function () {
        toggle(k);
        b.blur(); /* 누른 뒤 Enter·Space 가 이 버튼으로 가지 않게 */
        if (k === 'sfx' && on.sfx) play('click');
      });
      btn[k] = b;
      bar.appendChild(b);
    });
    stage.appendChild(bar);
    paint();
  }
  build();

  /* 버튼을 누르면 '딸깍' (소리 버튼 자신은 제외) */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('button');
    if (b && !b.dataset.quiet) play('click');
  }, true);

  document.addEventListener('keydown', function (ev) {
    if (ev.code === 'KeyM' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) toggleAll();
  });

  window.Sound = {
    play: play, moved: moved, music: music, duck: duck,
    toggle: toggle, toggleAll: toggleAll,
    state: function () { return { bgm: on.bgm, sfx: on.sfx, mode: mode, want: want, running: running() }; },
    /* 테스트용: 소리를 파일처럼 미리 만들어 크기를 재 볼 때 씀 */
    _lab: { makeRig: makeRig, FX: FX, bgmStep: bgmStep, MODES: MODES, STEPS: STEPS }
  };
})();
