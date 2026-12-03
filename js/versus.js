/* 전기 2048 – 대결 (사람 대 사람, 사람 대 AI)
 * 한 화면에 판 두 개를 놓고 동시에 플레이합니다.
 *  - 사람 대 사람: 1P는 W A S D, 2P는 방향키. 터치 화면에서는 각자 자기 쪽 절반을 밉니다.
 *  - 사람 대 AI : 사람은 왼쪽 판(W A S D와 방향키 모두 가능), AI는 오른쪽 판.
 *
 * 규칙 (숫자는 data.js 의 CONFIG.versus)
 *  - 내가 블록을 합치면 상대의 탄소 게이지가 찹니다. 합친 결과가 클수록 많이 찹니다.
 *  - 게이지가 다 차면 오염 블록이 "예고"됩니다. 예고를 받은 쪽이 2번 움직인 뒤에 판에 떨어집니다.
 *  - 오염 블록 바로 옆에서 블록을 합치면 그 오염이 사라집니다.
 *  - 핵융합을 먼저 만들거나, 상대가 더 움직일 수 없게 되면 이깁니다.
 */
(function () {
  'use strict';

  var UI = window.E2048, Game = window.Game, AI = window.E2048AI, CFG = window.CONFIG, V = CFG.versus, T = window.TEXT.versus;
  var LEVELS = CFG.ai;
  var TOP = LEVELS.filter(function (l) { return !l.hidden; }).length - 1; /* 네 번 누르면 숨은 단계로 바뀌는 칸 */
  var HIDDEN = LEVELS.filter(function (l) { return l.hidden; })[0];
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var nop = function () {};
  var SND = window.Sound || { play: nop, moved: nop, music: nop, duck: nop };
  /* 소리가 나는 자리: 1P는 왼쪽, 2P·AI는 오른쪽 스피커. AI의 소리는 작게 */
  function at(i) { return { pan: i === 0 ? -0.55 : 0.55, vol: ai && i === 1 ? 0.45 : 1 }; }

  var BOT ='<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><line x1="24" y1="5" x2="24" y2="12" stroke="#0B1020" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="5" r="3.2" fill="#FFD23F" stroke="#0B1020" stroke-width="2.5"/><rect x="7" y="12" width="34" height="28" rx="8" fill="#FFFFFF" stroke="#0B1020" stroke-width="3"/><circle cx="17" cy="24" r="4" fill="#0B1020"/><circle cx="31" cy="24" r="4" fill="#0B1020"/><path d="M18 32 H30 M3.5 22 V31 M44.5 22 V31" stroke="#0B1020" stroke-width="3" stroke-linecap="round"/></svg>';

  var P = [];
  var ai = null;      /* AI 대결이면 그 단계(CONFIG.ai 의 항목), 사람끼리면 null */
  var phase = 'idle'; /* idle → menu → ready → count → play → end */
  var timers = [];

  function later(fn, ms) {
    var id = setTimeout(function () {
      var k = timers.indexOf(id);
      if (k !== -1) timers.splice(k, 1);
      fn();
    }, ms);
    timers.push(id);
    return id;
  }
  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    phase = 'idle';
    $('#vsCount').hidden = true;
  }
  function who(i) { return i === 1 && ai ? 'AI' : (i + 1) + 'P'; }

  /* ───────── 화면 ───────── */
  function sideHTML(i) {
    var cells = '';
    for (var k = 0; k < 16; k++) cells += '<i></i>';
    var tag = i === 1 && ai
      ? '<span class="vlevel" aria-label="' + ai.name + ' ' + ai.rank + '">' + ai.unit + '</span>'
      : '<span class="vkeys">' + UI.icons[i ? 'keys' : 'keysWasd'] + '</span>';
    return '<div class="vtop"><span class="pbadge">' + who(i) + '</span>' + tag +
      '<div class="incoming"><span class="ic">' + UI.icons.cloud + '</span><span class="pips"></span><span class="packets"></span></div></div>' +
      '<div class="vboard"><div class="cells" aria-hidden="true">' + cells + '</div><div class="tiles"></div><div class="vtoast" aria-live="polite"></div></div>' +
      '<div class="vbottom"><div class="vbest"><span class="cap">최고 에너지</span><span class="nm"></span></div><div class="minis" aria-hidden="true"></div></div>';
  }

  function render(p) {
    var mv = p.game.maxValue || 2;
    $('.vbest .nm', p.root).textContent = UI.byV[mv].name;
    $('.minis', p.root).innerHTML = UI.order.map(function (v) {
      return v <= mv ? '<i class="mini on" style="background:' + UI.byV[v].bg + '"></i>' : '<i class="mini"></i>';
    }).join('');

    var pips = '';
    for (var k = 0; k < V.gaugeMax; k++) pips += '<i class="pip' + (k < p.gauge ? ' on' : '') + '"></i>';
    $('.pips', p.root).innerHTML = pips;

    /* 예고된 오염: 남은 이동 횟수가 같은 것끼리 묶어서 보여 줌 */
    var groups = {};
    p.pending.forEach(function (k) { var left = Math.max(0, k.left); groups[left] = (groups[left] || 0) + k.n; });
    $('.packets', p.root).innerHTML = Object.keys(groups).map(Number).sort(function (a, b) { return a - b; }).map(function (left) {
      return '<span class="pk" role="img" aria-label="오염 블록 ' + groups[left] + '개, ' + (left ? left + '번 움직이면 도착' : '자리가 나면 도착') + '">' +
        '<i class="pc">' + UI.icons.cloud + '</i><span>×' + groups[left] + '</span><b>' + (left || '!') + '</b></span>';
    }).join('');
    var inc = $('.incoming', p.root);
    inc.classList.toggle('warn', p.pending.length > 0);
    inc.setAttribute('aria-label', '탄소 게이지 ' + p.gauge + ' / ' + V.gaugeMax);
  }

  function toast(p, text, cls) {
    var el = $('.vtoast', p.root);
    el.className = 'vtoast' + (cls ? ' ' + cls : '');
    el.textContent = text || '';
    if (!text) return;
    void el.offsetWidth;
    el.classList.add('show');
  }

  /* 새 판 두 개를 깔아 둠 */
  function setup() {
    stop();
    /* 1인용 탄소 규칙은 끄고, 오염은 상대가 보낸 것만 들어옴 */
    var cfg = Object.assign({}, CFG, { pollution: false, clearAdjacent: true });
    P = [0, 1].map(function (i) {
      var root = $('#vs' + i);
      root.innerHTML = sideHTML(i);
      var p = {
        i: i, root: root, game: new Game(cfg), view: new UI.BoardView($('.tiles', root)),
        gauge: 0, pending: [], best: 2, sent: 0, landed: 0, cleared: 0, ready: false,
        lastMove: 0, queued: null, qTimer: null
      };
      p.game.start().forEach(function (t) { p.view.add(t, 'new'); });
      render(p);
      return p;
    });
  }

  /* ───────── 1. 모드 고르기 ───────── */
  function open() {
    UI.show('versus');
    showMode();
  }

  function showMode() {
    ai = null;
    setup();
    phase = 'menu';
    var html = '<div class="ribbon">대결 모드</div>' +
      '<div class="choices">' +
      '<button type="button" class="choice pvp" data-act="pvp" data-primary><span class="art"><span class="k">' + UI.icons.keysWasd + '</span>VS<span class="k">' + UI.icons.keys + '</span></span>' +
      '<span class="t">사람 대 사람</span><span class="d">둘이서 한 화면에서 겨뤄요</span></button>' +
      '<button type="button" class="choice ai" data-act="ai"><span class="art"><span class="k">' + UI.icons.keysWasd + '</span>VS<span class="bot">' + BOT + '</span></span>' +
      '<span class="t">사람 대 AI</span><span class="d">혼자서 컴퓨터와 겨뤄요</span></button>' +
      '</div>' +
      '<div class="btns"><button type="button" class="btn kr sm" data-act="home">처음으로</button></div>';
    UI.openModal('vsmode', html, {
      pvp: function () { ai = null; setup(); showReady(); },
      ai: function () { showLevels(0, false); },
      home: function () { UI.show('title'); }
    });
  }

  /* ───────── 2. AI 상대 고르기 ───────── */
  /* 맨 오른쪽 칸을 네 번 누르면 숨은 단계로 바뀌고, 다시 네 번 누르면 돌아옴 */
  function showLevels(sel, god) {
    phase = 'menu';
    var topClicks = 0;
    function levelAt(k) { return k === TOP && god && HIDDEN ? HIDDEN : LEVELS[k]; }
    function levelsHTML(reveal) {
      var out = '';
      for (var k = 0; k <= TOP; k++) {
        var L = levelAt(k);
        out += '<button type="button" class="lv' + (k === sel ? ' sel' : '') + (L.hidden ? ' god' : '') + (reveal && k === TOP ? ' reveal' : '') + '" data-level="' + k + '" aria-pressed="' + (k === sel) + '" style="--lc:' + L.color + '">' +
          '<span class="u">' + L.unit + '</span><span class="n">' + L.name + '</span><span class="r">' + L.rank + '</span><span class="hint">' + L.hint + '</span></button>';
      }
      return out;
    }
    var html = '<div class="ribbon">상대 고르기</div>' +
      '<p class="lv-cap">AI의 세기는 전력의 단위로 나타냈어요. 오른쪽으로 갈수록 천 배씩 커져요.</p>' +
      '<div class="levels">' + levelsHTML(false) + '</div>' +
      '<div class="btns"><button type="button" class="btn kr sm" data-act="back">뒤로</button>' +
      '<button type="button" class="btn yellow sm" data-act="go" data-primary>대결 시작</button></div>';
    UI.openModal('vslevel', html, {
      back: showMode,
      go: function () { ai = levelAt(sel); setup(); showReady(); }
    });
    var box = $('#modalCard .levels');
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest('.lv');
      if (!b) return;
      var k = +b.dataset.level, reveal = false;
      sel = k;
      if (k === TOP && HIDDEN) {
        topClicks++;
        if (topClicks >= 4) { topClicks = 0; god = !god; reveal = true; }
      } else {
        topClicks = 0;
      }
      box.innerHTML = levelsHTML(reveal);
      if (reveal) SND.play('secret');
    });
  }

  /* ───────── 3. 규칙 확인과 준비 ───────── */
  function showReady() {
    phase = 'ready';
    if (ai) P[1].ready = true;
    var boxes = '<button type="button" class="rbox p0" data-ready="0"><span class="pb">1P</span><span class="k">' + UI.icons.keysWasd + '</span>' +
      '<span class="st">' + (ai ? 'W A S D나 방향키를 누르거나 여기를 누르세요' : 'W A S D 키를 누르거나 여기를 누르세요') + '</span></button>';
    boxes += ai
      ? '<div class="rbox p1 on"><span class="pb">AI</span><span class="lvchip">' + ai.unit + '</span><span class="st">' + ai.name + ' · ' + ai.rank + '<br>준비 완료!</span></div>'
      : '<button type="button" class="rbox p1" data-ready="1"><span class="pb">2P</span><span class="k">' + UI.icons.keys + '</span><span class="st">방향키를 누르거나 여기를 누르세요</span></button>';
    var html = '<div class="ribbon">' + (ai ? 'AI 대결!' : '2인 대결!') + '</div>' +
      '<ol class="vrules">' + T.rules.map(function (r, k) { return '<li><span class="no">' + (k + 1) + '</span><span>' + r + '</span></li>'; }).join('') + '</ol>' +
      '<div class="vready">' + boxes + '</div>' +
      '<div class="btns"><span class="wait">' + (ai ? '준비되면 3초 뒤에 시작해요' : '두 사람 모두 준비되면 시작해요') + '</span><button type="button" class="btn kr sm" data-act="back">뒤로</button></div>';
    var level = ai;
    UI.openModal('vsready', html, {
      back: function () { if (level) { var k = level.hidden ? TOP : LEVELS.indexOf(level); ai = null; setup(); showLevels(k, !!level.hidden); } else showMode(); }
    });
    document.querySelectorAll('#modalCard [data-ready]').forEach(function (b) {
      b.addEventListener('click', function () { setReady(+b.dataset.ready); });
    });
  }

  function setReady(i) {
    if (phase !== 'ready' || P[i].ready) return;
    P[i].ready = true;
    SND.play('ready', null, at(i));
    var box = $('#modalCard [data-ready="' + i + '"]');
    if (box) {
      box.classList.add('on');
      $('.st', box).textContent = '준비 완료!';
    }
    if (P[0].ready && P[1].ready) {
      phase = 'count';
      later(countdown, 500);
    }
  }

  function countdown() {
    UI.closeModal();
    var el = $('#vsCount');
    var seq = ['3', '2', '1', '시작!'];
    el.textContent = '';
    el.hidden = false;
    seq.forEach(function (s, k) {
      later(function () {
        el.textContent = s;
        el.classList.remove('pop');
        void el.offsetWidth;
        el.classList.add('pop');
        SND.play(k === seq.length - 1 ? 'go' : 'count');
        if (k === seq.length - 1) {
          phase = 'play';
          SND.music('versus');
          if (ai) later(aiTurn, ai.interval);
        }
      }, k * 650);
    });
    later(function () { el.hidden = true; }, seq.length * 650 + 100);
  }

  /* ───────── 한 번 밀기 ───────── */
  /* 합친 결과가 클수록 상대의 게이지를 많이 채움. 크기는 그 순간 내 최고 블록과 비교 */
  function damage(res, max) {
    var d = 0;
    res.merges.forEach(function (m) {
      if (m.v < V.minResult) return;
      if (m.v >= max) d += V.dmgTop;
      else if (m.v * 2 === max) d += V.dmgHalf;
      else if (m.v * 4 === max) d += V.dmgQuarter;
    });
    return d;
  }

  function move(i, dir) {
    if (phase !== 'play') return;
    var p = P[i], o = P[1 - i];
    var board = $('.vboard', p.root);
    var res = p.game.move(dir);
    if (!res.moved) { UI.bump(board); if (!(ai && i === 1)) SND.moved(res, at(i)); return; }
    p.lastMove = Date.now();
    p.view.apply(p.game, res);
    SND.moved(res, at(i));

    var msg = null, cls = 'good';
    if (res.pollutionRemoved.length) {
      p.cleared += res.pollutionRemoved.length;
      msg = '오염 ' + res.pollutionRemoved.length + '개 제거!';
    }
    var mv = p.game.maxValue;
    if (mv > p.best) {
      p.best = mv;
      if (!(ai && i === 1)) UI.addFound(res.merges.map(function (m) { return m.v; })); /* 사람이 만든 것만 도감에 조용히 기록 */
      msg = UI.byV[mv].name + ' 발견!';
      SND.play('levelup', mv, at(i));
    }
    if (res.won) {
      render(p);
      toast(p, msg, cls);
      finish(i, 'fusion');
      return;
    }

    /* 예고된 오염: 내가 움직일 때마다 1씩 줄고, 0이 되면 떨어짐 */
    var land = 0;
    p.pending.forEach(function (k) { k.left--; });
    p.pending = p.pending.filter(function (k) {
      if (k.left > 0) return true;
      land += k.n;
      return false;
    });
    if (land) {
      var got = p.game.addPollution(land);
      got.forEach(function (t) { p.view.add(t, 'pollution-in'); });
      p.landed += got.length;
      if (got.length < land) p.pending.push({ n: land - got.length, left: 0 }); /* 자리가 없으면 다음 이동 때 */
      if (got.length) {
        msg = '오염 ' + got.length + '개 도착!';
        cls = 'bad';
        UI.bump(board);
        SND.play('land', null, at(i));
      }
    }

    /* 상대에게 탄소 보내기 */
    var d = damage(res, mv);
    if (d) {
      o.gauge += d;
      var n = Math.floor(o.gauge / V.gaugeMax);
      if (n) {
        o.gauge -= n * V.gaugeMax;
        o.pending.push({ n: n, left: V.delayMoves });
        p.sent += n;
        toast(o, '오염 ' + n + '개 예고!', 'bad');
        SND.play('warn', null, at(1 - i));
      } else {
        SND.play('carbon', null, at(1 - i));
      }
      render(o);
      UI.bump($('.incoming', o.root));
    }

    render(p);
    if (msg) toast(p, msg, cls);
    if (p.game.over) finish(1 - i, 'stuck');
  }

  /* 사람의 입력. 연타만으로 이기지 못하도록 한 번 움직이면 잠깐(cooldownMs) 쉬고,
     그 사이에 누른 마지막 방향 하나는 기억했다가 이어서 실행 */
  function input(i, dir) {
    if (phase !== 'play') return;
    var p = P[i];
    var wait = p.lastMove + (V.cooldownMs || 0) - Date.now();
    if (wait <= 0) { move(i, dir); return; }
    p.queued = dir;
    if (p.qTimer) return;
    p.qTimer = later(function () {
      var d = p.queued;
      p.qTimer = null;
      p.queued = null;
      if (d) input(i, d);
    }, wait + 1);
  }

  /* AI 차례: 단계별 속도(interval)로 스스로 움직임 */
  function aiTurn() {
    if (phase !== 'play' || !ai) return;
    var p = P[1];
    var pending = p.pending.reduce(function (s, k) { return s + k.n; }, 0);
    var dir = AI.choose(p.game, ai, pending);
    if (dir) move(1, dir);
    if (phase === 'play') later(aiTurn, ai.interval * (0.75 + Math.random() * 0.5));
  }

  /* ───────── 결과 ───────── */
  function finish(winner, why) {
    phase = 'end';
    SND.duck(3);
    SND.play(ai && winner === 1 ? 'over' : 'win'); /* AI에게 졌을 때만 아쉬운 소리 */
    later(function () { SND.music('title'); showEnd(winner, why); }, 800);
  }

  function showEnd(w, why) {
    var title = why === 'fusion' ? T.endFusion : T.endStuck.replace('{loser}', who(1 - w));
    if (ai && ai.hidden && w === 0) title = T.endGod.replace('{name}', ai.name);
    var html = '<div class="ribbon">' + who(w) + ' 승리!</div>' +
      UI.sparks([[-34, 40, 44], [786, -14, 36], [770, 330, 30], [-18, 280, 26]]) +
      '<h2 class="h">' + title + '</h2>' +
      '<div class="stats">' + P.map(function (p) {
        return '<div class="stat' + (p.i === w ? ' win' : '') + '"><div class="lab">' + who(p.i) + (ai && p.i === 1 ? ' · ' + ai.name : '') + (p.i === w ? ' · 승리' : '') + '</div>' +
          '<div class="val">' + UI.byV[p.game.maxValue || 2].name + '</div>' +
          '<div class="sub">보낸 오염 ' + p.sent + '개 · 치운 오염 ' + p.cleared + '개</div></div>';
      }).join('') + '</div>' +
      '<div class="fact"><b>' + T.realTitle + '</b>' + T.real + '</div>' +
      '<div class="btns"><button type="button" class="btn kr sm" data-act="home">처음으로</button>' +
      '<button type="button" class="btn kr sm" data-act="book">도감 보기</button>' +
      '<button type="button" class="btn kr sm" data-act="mode">모드 바꾸기</button>' +
      '<button type="button" class="btn yellow sm" data-act="again" data-primary>다시 대결</button></div>';
    UI.openModal('end vs p' + w, html, {
      again: function () { setup(); showReady(); },
      mode: showMode,
      home: function () { UI.show('title'); },
      book: function () { UI.openBook(null, function () { UI.show('versus'); showEnd(w, why); }); }
    });
  }

  /* ───────── 입력 ───────── */
  /* 키 위치(code)로 판별해서 한글 입력 상태에서도 동작 */
  var K1 = { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down' };
  var K2 = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
  document.addEventListener('keydown', function (ev) {
    if (UI.current() !== 'versus') return;
    var a = K1[ev.code], b = K2[ev.code];
    if (!a && !b) return;
    if (phase === 'menu') return; /* 모드를 고르는 중에는 방향키가 버튼 사이를 옮겨 다니지 않도록 그대로 둠 */
    ev.preventDefault();
    if (ev.repeat) return; /* 키를 누르고 있어도 한 번만 */
    var i = ai ? 0 : (a ? 0 : 1); /* AI 대결에서는 두 가지 키 모두 사람(1P)의 것 */
    if (phase === 'ready') setReady(i);
    else input(i, a || b);
  });

  /* 터치: 화면 왼쪽 절반은 1P, 오른쪽 절반은 2P. 두 사람이 동시에 밀 수 있음 (AI 대결에서는 어디를 밀어도 1P) */
  var stage = $('#stage'), ptrs = {};
  $('#versus').addEventListener('pointerdown', function (ev) {
    if (ev.target.closest('button')) return;
    var r = stage.getBoundingClientRect();
    ptrs[ev.pointerId] = { x: ev.clientX, y: ev.clientY, side: ev.clientX < r.left + r.width / 2 ? 0 : 1 };
  });
  window.addEventListener('pointerup', function (ev) {
    var s = ptrs[ev.pointerId];
    if (!s) return;
    delete ptrs[ev.pointerId];
    if (UI.current() !== 'versus') return;
    var dx = ev.clientX - s.x, dy = ev.clientY - s.y, ax = Math.abs(dx), ay = Math.abs(dy);
    if (Math.max(ax, ay) < 28) return;
    input(ai ? 0 : s.side, ax > ay ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  });
  window.addEventListener('pointercancel', function (ev) { delete ptrs[ev.pointerId]; });

  $('#btnVsHome').addEventListener('click', function () { UI.show('title'); });

  /* 다른 화면으로 나가면 대결을 멈춤 (결과 화면에서 도감을 보러 갈 때는 유지) */
  UI.onShow(function (name) { if (name !== 'versus' && name !== 'book') stop(); });
  UI.onReset(stop);

  window.Versus = {
    open: open,
    /* 테스트와 발표 시연용 */
    phase: function () { return phase; },
    players: function () { return P; },
    level: function () { return ai; },
    move: move,
    input: input,
    ready: setReady
  };
})();
