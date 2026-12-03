/* 전기 2048 – 화면과 조작
 * game.js(규칙)와 data.js(내용)를 읽어 화면을 그리고 입력을 처리합니다.
 */
(function () {
  'use strict';

  var CFG = window.CONFIG, ENERGY = window.ENERGY, POL = window.POLLUTION, TEXT = window.TEXT, KIND = window.KIND_COLOR;
  var Game = window.Game;
  var nop = function () {};
  var SND = window.Sound || { play: nop, moved: nop, music: nop, duck: nop }; /* sound.js 가 없어도 게임은 동작 */
  var INK = '#0B1020';
  var byV = {};
  ENERGY.forEach(function (e) { byV[e.v] = e; });
  var ORDER = ENERGY.map(function (e) { return e.v; });
  var $ = function (s, el) { return (el || document).querySelector(s); };

  /* ───────── 저장 (최고 점수, 도감) ───────── */
  var save = { best: 0, found: [], seen: [], pollutionSeen: false };
  try { Object.assign(save, JSON.parse(localStorage.getItem(CFG.storageKey)) || {}); } catch (e) { /* 저장소를 못 쓰면 이번 판만 기억 */ }
  function persist() { try { localStorage.setItem(CFG.storageKey, JSON.stringify(save)); } catch (e) { /* 무시 */ } }
  function isFound(v) { return save.found.indexOf(v) !== -1; }

  /* ───────── 아이콘 ───────── */
  function S(c, w) { return 'fill="none" stroke="' + c + '" stroke-width="' + (w || 2.4) + '" stroke-linecap="round" stroke-linejoin="round"'; }
  function F(inner) { return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">' + inner + '</svg>'; }
  function bookIcon(c) { return F('<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" ' + S(c) + '/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" ' + S(c) + '/>'); }
  var ICONS = {
    chev: F('<polyline points="15 18 9 12 15 6" ' + S('#FFFFFF', 3) + '/>'),
    bookWhite: bookIcon('#FFFFFF'),
    bookYellow: bookIcon('#FFD23F'),
    bookInk: bookIcon(INK),
    restart: F('<polyline points="23 4 23 10 17 10" ' + S(INK) + '/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" ' + S(INK) + '/>'),
    keysWasd: (function () {
      var out = '<svg viewBox="0 0 66 44" fill="none" aria-hidden="true">';
      [['W', 23, 1], ['A', 1, 23], ['S', 23, 23], ['D', 45, 23]].forEach(function (k) {
        out += '<rect x="' + k[1] + '" y="' + k[2] + '" width="20" height="20" rx="5" fill="#FFFFFF" stroke="#0B1020" stroke-width="2"/>' +
          '<text x="' + (k[1] + 10) + '" y="' + (k[2] + 14.5) + '" text-anchor="middle" font-family="Noto Sans KR, sans-serif" font-size="12" font-weight="900" fill="#0B1020">' + k[0] + '</text>';
      });
      return out + '</svg>';
    })(),
    keys: '<svg viewBox="0 0 66 44" fill="none" aria-hidden="true"><rect x="23" y="1" width="20" height="20" rx="5" fill="#FFFFFF" stroke="#0B1020" stroke-width="2"/><rect x="1" y="23" width="20" height="20" rx="5" fill="#FFFFFF" stroke="#0B1020" stroke-width="2"/><rect x="23" y="23" width="20" height="20" rx="5" fill="#FFFFFF" stroke="#0B1020" stroke-width="2"/><rect x="45" y="23" width="20" height="20" rx="5" fill="#FFFFFF" stroke="#0B1020" stroke-width="2"/><path d="M33 15 V7 M29.5 10.5 L33 7 L36.5 10.5 M33 29 V37 M29.5 33.5 L33 37 L36.5 33.5 M15 33 H7 M10.5 29.5 L7 33 L10.5 36.5 M51 33 H59 M55.5 29.5 L59 33 L55.5 36.5" ' + S(INK, 2) + '/></svg>',
    star: F('<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="#FFD23F" stroke="#0B1020" stroke-width="1.5" stroke-linejoin="round"/>'),
    check: F('<circle cx="12" cy="12" r="10" fill="#1FA34A"/><polyline points="17 8.5 10.5 15.5 7 12" ' + S('#FFFFFF', 2.6) + '/>'),
    alert: F('<circle cx="12" cy="12" r="10" fill="#E8590C"/><path d="M12 6.5 V13" ' + S('#FFFFFF', 2.8) + '/><circle cx="12" cy="17" r="1.6" fill="#FFFFFF"/>'),
    pin: F('<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" fill="#6D3FC4" stroke="#0B1020" stroke-width="1.5"/><circle cx="12" cy="10" r="3" fill="#FFFFFF"/>'),
    cloud: POL.icon,
    spark: '<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M20 2 L24 16 L38 20 L24 24 L20 38 L16 24 L2 20 L16 16 Z" fill="#FFD23F" stroke="#0B1020" stroke-width="3" stroke-linejoin="round"/></svg>',
    mascot: '<svg viewBox="0 0 110 140" fill="none" aria-hidden="true"><path d="M65 5 L10 80 H50 L40 135 L100 55 H60 Z" fill="#FFD23F" stroke="#0B1020" stroke-width="7" stroke-linejoin="round"/><circle cx="44" cy="64" r="10" fill="#FFFFFF" stroke="#0B1020" stroke-width="3"/><circle cx="70" cy="64" r="10" fill="#FFFFFF" stroke="#0B1020" stroke-width="3"/><circle cx="46" cy="65" r="4.5" fill="#0B1020"/><circle cx="72" cy="65" r="4.5" fill="#0B1020"/><path d="M50 84 Q58 93 68 83" stroke="#0B1020" stroke-width="4" stroke-linecap="round"/></svg>'
  };

  /* ───────── 배경 그림 ───────── */
  function rnd(seed) {
    var s = seed;
    return function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
  }
  function starsSvg(n, maxY, seed) {
    var r = rnd(seed), out = '';
    for (var i = 0; i < n; i++) {
      out += '<circle cx="' + Math.round(r() * 1280) + '" cy="' + Math.round(r() * maxY) + '" r="' + (r() > 0.8 ? 2.2 : 1.3) + '" fill="#FFFFFF" fill-opacity="' + (0.35 + r() * 0.5).toFixed(2) + '"/>';
    }
    return out;
  }
  function turbine(x, y, h, rot) {
    var top = y - h, L = h * 0.48, blades = '';
    for (var k = 0; k < 3; k++) {
      var a = (rot + k * 120) * Math.PI / 180;
      blades += '<line x1="0" y1="0" x2="' + (L * Math.cos(a)).toFixed(1) + '" y2="' + (L * Math.sin(a)).toFixed(1) + '" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round"/>';
    }
    return '<line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + top + '" stroke="#C7CBFF" stroke-width="4" stroke-linecap="round"/>' +
      '<g transform="translate(' + x + ' ' + top + ')"><g class="blades">' + blades + '</g><circle r="6" fill="#FFD23F"/></g>';
  }
  function buildScenes() {
    $('#sky').innerHTML = '<svg viewBox="0 0 1280 720" xmlns="http://www.w3.org/2000/svg">' +
      '<rect width="1280" height="720" fill="#12163F"/><rect y="150" width="1280" height="110" fill="#1A1F5A"/><rect y="260" width="1280" height="110" fill="#272A78"/><rect y="370" width="1280" height="350" fill="#3B338F"/>' +
      starsSvg(40, 330, 11) +
      '<path d="M0 560 Q200 490 420 540 T860 530 T1280 550 V720 H0 Z" fill="#2A2E7A"/><path d="M0 640 Q240 580 520 625 T1000 615 T1280 630 V720 H0 Z" fill="#191D54"/></svg>';
    var rays = '';
    for (var i = 0; i < 16; i += 2) {
      var a1 = i / 16 * Math.PI * 2, a2 = (i + 1) / 16 * Math.PI * 2;
      rays += '<polygon points="640,190 ' + Math.round(640 + 1100 * Math.cos(a1)) + ',' + Math.round(190 + 1100 * Math.sin(a1)) + ' ' + Math.round(640 + 1100 * Math.cos(a2)) + ',' + Math.round(190 + 1100 * Math.sin(a2)) + '" fill="#FFFFFF" fill-opacity="0.045"/>';
    }
    $('#title .scene').innerHTML = '<svg viewBox="0 0 1280 720" xmlns="http://www.w3.org/2000/svg">' + rays +
      '<circle cx="1120" cy="560" r="74" fill="#FF9A4D"/><circle cx="1120" cy="560" r="54" fill="#FFD23F"/>' +
      '<path d="M0 575 Q160 505 330 560 T640 550 T960 540 T1280 565 V720 H0 Z" fill="#2A2E7A"/>' +
      turbine(86, 566, 170, 20) + turbine(190, 560, 115, 75) + turbine(1200, 572, 150, 50) +
      '<path d="M0 632 Q200 572 420 618 T860 608 T1280 626 V720 H0 Z" fill="#191D54"/>' +
      '<rect y="700" width="1280" height="20" fill="#0B1020"/></svg>';
  }

  /* 로고: 노란 글자 + 남색 외곽선 + 분홍 그림자 */
  function buildLogos() {
    var ctx = document.createElement('canvas').getContext('2d');
    document.querySelectorAll('.logo[data-text]').forEach(function (el) {
      var text = el.dataset.text, size = +el.dataset.size;
      var sw = Math.round(size / 4), sh = Math.round(size / 9), pad = sw / 2 + 2;
      ctx.font = size + 'px "Black Han Sans"';
      var w = Math.ceil(ctx.measureText(text).width + pad * 2);
      var h = Math.ceil(size * 1.02 + pad * 2 + sh);
      var y = pad + size * 0.86;
      el.setAttribute('aria-label', text);
      el.innerHTML = '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
        '<text x="' + pad + '" y="' + (y + sh) + '" font-size="' + size + '" fill="#FF4D8D" stroke="#FF4D8D" stroke-width="' + sw + '">' + text + '</text>' +
        '<text x="' + pad + '" y="' + y + '" font-size="' + size + '" fill="#FFD23F" stroke="#0B1020" stroke-width="' + sw + '">' + text + '</text></svg>';
    });
  }

  /* ───────── 타일 그리기 ───────── */
  function tileInner(v, u) {
    var e = v === Game.POLLUTION ? POL : byV[v];
    var label = v === Game.POLLUTION ? 'CO<sub>2</sub>' : String(v);
    var cls = 'tile-in' + (v === CFG.goal ? ' glow' : '') + (v === Game.POLLUTION || String(v).length >= 4 ? ' small' : '');
    return '<div class="' + cls + '" style="background:' + e.bg + ';color:' + e.fg + (u ? ';--u:' + u : '') + '">' +
      '<span class="num">' + label + '</span><span class="ico">' + e.icon + '</span><span class="nm">' + e.name + '</span></div>';
  }
  function lockedInner(v, u) {
    return '<div class="tile-in locked"' + (u ? ' style="--u:' + u + '"' : '') + '><span class="num">' + v + '</span><span class="q">?</span><span class="nm">???</span></div>';
  }
  function chipHTML(v) {
    if (!isFound(v)) return '<span class="chip locked" aria-label="아직 발견하지 못한 에너지">?</span>';
    var e = byV[v];
    return '<button type="button" class="chip" data-v="' + v + '" style="background:' + e.bg + '" aria-label="' + e.name + ' 도감 보기">' + e.icon + '</button>';
  }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function srcText(list) {
    if (!list || !list.length) return '';
    return '출처: ' + list.map(function (s) { return s.label; }).join(', ');
  }

  /* ───────── 화면 전환 ───────── */
  var current = 'title';
  var showHooks = [], resetHooks = [];
  function show(name) {
    ['title', 'game', 'versus', 'book'].forEach(function (id) { $('#' + id).hidden = id !== name; });
    current = name;
    /* 음악: 게임 화면은 경쾌하게, 나머지는 잔잔하게. 도감은 흐르던 음악 그대로. 대결은 '시작!' 때 versus.js 가 바꿈 */
    if (name !== 'book') SND.music(name === 'game' ? 'game' : 'title');
    if (name === 'title') renderTitle();
    showHooks.forEach(function (fn) { fn(name); });
  }
  function renderTitle() {
    $('#titleChips').innerHTML = ORDER.map(chipHTML).join('');
    $('#titleCount').textContent = save.found.length + ' / ' + ORDER.length;
    var canContinue = !!(game && game.moves > 0 && !game.over && !game.won);
    $('#btnContinue').hidden = !canContinue;
    $('#btnStart').textContent = canContinue ? '1인 새 게임' : '1인 게임';
  }

  /* ───────── 판 그리기 (1인·2인 공용) ───────── */
  function BoardView(el) { this.el = el; this.map = {}; }
  BoardView.prototype.clear = function () { this.el.innerHTML = ''; this.map = {}; };
  BoardView.prototype.add = function (t, cls) {
    var el = document.createElement('div');
    el.className = 'tile' + (cls ? ' ' + cls : '');
    el.style.setProperty('--r', t.r);
    el.style.setProperty('--c', t.c);
    el.innerHTML = tileInner(t.v);
    this.el.appendChild(el);
    this.map[t.id] = el;
    return el;
  };
  BoardView.prototype.place = function (id, r, c) {
    var el = this.map[id];
    if (!el) return;
    el.style.setProperty('--r', r);
    el.style.setProperty('--c', c);
  };
  BoardView.prototype.drop = function (id, cls, ms) {
    var el = this.map[id];
    if (!el) return;
    delete this.map[id];
    el.classList.add(cls);
    setTimeout(function () { el.remove(); }, ms);
  };
  /* 한 번 민 결과(game.move의 반환값)를 화면에 옮깁니다 */
  BoardView.prototype.apply = function (g, res) {
    var v = this;
    res.consumed.forEach(function (c) { v.place(c.id, c.r, c.c); v.drop(c.id, 'consumed', 120); });
    g.tiles().forEach(function (t) { v.place(t.id, t.r, t.c); });
    res.merges.forEach(function (t) { v.add(t, 'merged'); });
    res.cleaned.forEach(function (t) { v.place(t.id, t.r, t.c); v.drop(t.id, 'gone', 480); });
    res.pollutionRemoved.forEach(function (t) { v.place(t.id, t.r, t.c); v.drop(t.id, 'puff', 560); });
    res.spawned.forEach(function (t) { v.add(t, 'new'); });
    if (res.pollutionAdded) v.add(res.pollutionAdded, 'pollution-in');
  };
  function bump(el) {
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }

  /* ───────── 1인 게임 ───────── */
  var game = null;
  var view = new BoardView($('#tiles'));
  var flags = {};

  function setTip(key) {
    var b = $('#bubble');
    var text = TEXT.tips[key];
    if (!text || b.textContent === text) return;
    b.textContent = text;
    b.classList.remove('pop');
    void b.offsetWidth;
    b.classList.add('pop');
  }

  function updateHUD() {
    var scoreEl = $('#score');
    var txt = fmt(game.score);
    if (scoreEl.textContent !== txt) {
      scoreEl.textContent = txt;
      scoreEl.classList.remove('tick');
      void scoreEl.offsetWidth;
      scoreEl.classList.add('tick');
    }
    if (game.score > save.best) { save.best = game.score; persist(); }
    $('#best').textContent = fmt(save.best);

    var mv = game.maxValue || 2;
    if (flags.shownMax !== mv) {
      flags.shownMax = mv;
      $('#bestTile').innerHTML = tileInner(mv);
      $('#bestName').textContent = byV[mv].name;
      $('#goal').textContent = mv >= CFG.goal ? '핵융합 완성!' : mv + ' 두 개를 합치면?';
    }
    $('#foundN').textContent = save.found.length + ' / ' + ORDER.length;
    var key = save.found.join(',');
    if (flags.chipsKey !== key) { flags.chipsKey = key; $('#chips').innerHTML = ORDER.map(chipHTML).join(''); }

    var carbonEl = $('#carbon');
    var active = CFG.pollution && game.maxValue >= CFG.pollutionFrom;
    carbonEl.hidden = !active;
    if (active) {
      var pips = '';
      for (var i = 0; i < CFG.carbonMax; i++) pips += '<i class="pip' + (i < game.carbon ? ' on' : '') + '"></i>';
      $('#pips').innerHTML = pips;
      carbonEl.classList.toggle('full', game.carbon >= CFG.carbonMax);
      carbonEl.setAttribute('aria-label', '탄소 게이지 ' + game.carbon + ' / ' + CFG.carbonMax);
    }
  }

  function newGame() {
    closeModal();
    game = new Game(CFG);
    view.clear();
    flags = {};
    game.start().forEach(function (t) { view.add(t, 'new'); });
    show('game');
    $('#bubble').textContent = '';
    setTip('start');
    var q = [];
    discover([2], q);
    updateHUD();
    if (q.length) {
      modalOpen = true;
      setTimeout(function () { modalOpen = false; runQueue(q); }, 450);
    }
  }

  /* 처음 만든 에너지를 도감에 넣고 알림창을 예약 */
  function discover(values, q) {
    values.slice().sort(function (a, b) { return a - b; }).forEach(function (v) {
      if (isFound(v)) return;
      save.found.push(v);
      save.found.sort(function (a, b) { return a - b; });
      persist();
      q.push(function (next) { showDiscovery(v, next); });
    });
  }
  function runQueue(q) {
    if (!q.length) return;
    var job = q.shift();
    job(function () { runQueue(q); });
  }

  function doMove(dir) {
    if (!game || modalOpen || current !== 'game' || game.over || game.won) return;
    var hadCarbon = CFG.pollution && game.maxValue >= CFG.pollutionFrom;
    var res = game.move(dir);
    if (!res.moved) {
      bump($('#board'));
      setTip('stuck');
      SND.moved(res);
      return;
    }

    view.apply(game, res);
    SND.moved(res, { carbon: CFG.pollution && res.fossilMerges > 0 && game.maxValue >= CFG.pollutionFrom });

    /* 번개 캐릭터의 한마디 */
    var tip = null;
    if (res.merges.length && !flags.firstMerge) { flags.firstMerge = true; tip = 'firstMerge'; }
    if (game.maxValue >= 512 && !flags.near) { flags.near = true; tip = 'near'; }
    if (!hadCarbon && CFG.pollution && game.maxValue >= CFG.pollutionFrom) tip = 'carbonOn';
    if (CFG.pollution && res.fossilMerges && game.carbon === CFG.carbonMax - 1) tip = 'carbonHigh';
    if (res.cleaned.length) tip = 'cleaned';
    if (res.pollutionRemoved.length) tip = 'cleared';
    if (res.pollutionAdded) tip = 'polluted';

    var q = [];
    discover(res.merges.map(function (m) { return m.v; }), q);
    updateHUD();
    if (tip) setTip(tip);

    if (res.pollutionAdded && !save.pollutionSeen) {
      save.pollutionSeen = true;
      persist();
      q.push(showPollution);
    }
    if (res.won) q.push(function () { showEnd('win'); });
    else if (res.over) q.push(function () { showEnd('over'); });
    if (q.length) {
      modalOpen = true; /* 알림창이 뜨기 전 짧은 틈에 입력이 끼어들지 않게 */
      setTimeout(function () { modalOpen = false; runQueue(q); }, res.won || res.over ? 520 : 340);
    }
  }

  /* ───────── 알림창 ───────── */
  var modalEl = $('#modal'), cardEl = $('#modalCard');
  var modalOpen = false, modalPrimary = null;

  function sparks(list) {
    return list.map(function (s, i) {
      return '<span class="spark" style="left:' + s[0] + 'px;top:' + s[1] + 'px;width:' + s[2] + 'px;height:' + s[2] + 'px;animation-delay:' + (i * 0.35) + 's">' + ICONS.spark + '</span>';
    }).join('');
  }
  function openModal(cls, html, handlers) {
    cardEl.className = 'card ' + cls;
    cardEl.innerHTML = html;
    modalEl.hidden = false;
    modalOpen = true;
    cardEl.style.animation = 'none';
    void cardEl.offsetWidth;
    cardEl.style.animation = '';
    cardEl.querySelectorAll('[data-act]').forEach(function (b) {
      b.addEventListener('click', function () {
        var fn = handlers[b.dataset.act];
        closeModal();
        if (fn) fn();
      });
    });
    modalPrimary = cardEl.querySelector('[data-primary]');
    if (modalPrimary) modalPrimary.focus({ preventScroll: true });
  }
  function closeModal() {
    modalEl.hidden = true;
    modalOpen = false;
    modalPrimary = null;
  }

  function nameHTML(e) { return e.name + (e.sub ? '<small>' + e.sub + '</small>' : ''); }
  function tagsHTML(e) {
    return '<div class="tags"><span class="tag" style="background:' + (KIND[e.kind] || '#E3E5FF') + '">' + e.kind + '</span><span class="tag" style="background:#E3E5FF">' + e.era + '</span></div>';
  }

  function showDiscovery(v, next) {
    var e = byV[v];
    var html = '<div class="ribbon">새로운 에너지 발견!</div>' +
      sparks([[-36, 44, 44], [768, -16, 36], [750, 300, 30], [-20, 250, 26]]) +
      '<div class="main"><div class="big-tile">' + tileInner(v, 1.5) + '</div>' +
      '<div class="txt">' + tagsHTML(e) + '<h2 class="name">' + nameHTML(e) + '</h2><p class="desc">' + e.short + '</p></div></div>' +
      '<div class="divider"></div>' +
      '<div class="foot"><div class="added"><span class="ic">' + ICONS.bookInk + '</span><span>도감에 추가됐어요 · ' + save.found.length + ' / ' + ORDER.length + '</span></div>' +
      '<div class="btns"><button type="button" class="btn kr sm" data-act="book">도감에서 보기</button><button type="button" class="btn yellow sm" data-act="ok" data-primary>계속하기</button></div></div>';
    SND.play('discover', v);
    openModal('discovery', html, {
      ok: next,
      book: function () { openBook(v, function () { show('game'); next(); }); }
    });
  }

  function showPollution(next) {
    var html = '<div class="ribbon">오염 블록 등장!</div>' +
      '<div class="main"><div class="big-tile">' + tileInner(Game.POLLUTION, 1.5) + '</div>' +
      '<div class="txt"><h2 class="h">' + POL.title + '</h2><p class="desc">' + POL.body + '</p></div></div>' +
      '<div class="fact tip"><b>없애는 방법</b>' + POL.tip + '</div>' +
      '<div class="fact"><b>실제로는?</b>' + POL.real + '</div>' +
      '<div class="btns" style="margin-top:22px;justify-content:flex-end"><button type="button" class="btn yellow sm" data-act="ok" data-primary>알겠어요</button></div>';
    openModal('pollution', html, { ok: next });
  }

  function showEnd(kind, quiet) {
    if (!quiet) { /* 도감을 보고 돌아왔을 때는 다시 울리지 않음 */
      SND.duck(kind === 'win' ? 3 : 2.5);
      SND.play(kind === 'win' ? 'win' : 'over');
    }
    var t = TEXT[kind];
    var e = byV[game.maxValue || 2];
    var body = t.body.replace('{name}', e.name);
    var html = '<div class="ribbon">' + t.ribbon + '</div>' +
      (kind === 'win' ? sparks([[-34, 40, 44], [706, -14, 36], [690, 360, 30], [-18, 300, 26]]) : '') +
      '<h2 class="h">' + t.title + '</h2><p class="desc">' + body + '</p>' +
      '<div class="stats"><div class="stat"><div class="lab">점수</div><div class="val">' + fmt(game.score) + '</div></div>' +
      '<div class="stat"><div class="lab">최고 에너지</div><div class="val">' + e.name + '</div></div>' +
      '<div class="stat"><div class="lab">도감</div><div class="val">' + save.found.length + ' / ' + ORDER.length + '</div></div></div>' +
      '<div class="fact' + (kind === 'over' ? ' tip' : '') + '"><b>' + t.realTitle + '</b>' + t.real + (t.source ? '<span class="src">' + srcText(t.source) + '</span>' : '') + '</div>' +
      '<div class="btns"><button type="button" class="btn kr sm" data-act="home">처음으로</button><button type="button" class="btn kr sm" data-act="book">도감 보기</button><button type="button" class="btn yellow sm" data-act="again" data-primary>다시 하기</button></div>';
    openModal('end ' + kind, html, {
      again: newGame,
      home: function () { show('title'); },
      book: function () { openBook(game.maxValue, function () { show('game'); showEnd(kind, true); }); }
    });
  }

  /* ───────── 도감 ───────── */
  var bookSel = 2, bookBack = null, bookNew = [], resetArmed = null;

  function openBook(sel, back) {
    bookBack = back || null;
    bookNew = save.found.filter(function (v) { return save.seen.indexOf(v) === -1; });
    var fallback = save.found.length ? save.found[save.found.length - 1] : 2;
    $('#bookBackLabel').textContent = back ? '게임으로' : '처음으로';
    show('book');
    selectBook(sel && byV[sel] ? sel : fallback);
  }
  function closeBook() {
    var back = bookBack;
    bookBack = null;
    save.seen = save.found.slice(); /* NEW 표시는 다음에 새로 발견한 것에만 붙음 */
    persist();
    if (back) back(); else show('title');
  }
  function selectBook(v) {
    bookSel = v;
    if (isFound(v) && save.seen.indexOf(v) === -1) { save.seen.push(v); persist(); }
    renderBook();
  }
  function renderBook() {
    $('#bookCount').textContent = save.found.length + ' / ' + ORDER.length;
    var all = save.found.length === ORDER.length;
    $('#bookGrid').innerHTML = ORDER.map(function (v) {
      var f = isFound(v);
      return '<button type="button" class="slot' + (v === bookSel ? ' sel' : '') + '" data-v="' + v + '" aria-label="' + (f ? byV[v].name : '아직 발견하지 못한 ' + v + ' 블록') + '">' +
        (f ? tileInner(v) : lockedInner(v)) + (bookNew.indexOf(v) !== -1 ? '<span class="new">NEW</span>' : '') + '</button>';
    }).join('') +
      '<div class="badge-cell' + (all ? ' done' : '') + '"><span class="ic">' + ICONS.star + '</span><span>' + (all ? '에너지 박사<br>배지 획득!' : '모두 모으면<br>배지 획득!') + '</span></div>';

    var e = byV[bookSel], d = $('#bookDetail');
    if (!isFound(bookSel)) {
      var prev = bookSel / 2;
      d.innerHTML = '<div class="d-locked"><div class="static-tile">' + lockedInner(bookSel) + '</div><h2>아직 발견하지 못했어요</h2>' +
        '<p>' + (isFound(prev) ? byV[prev].name + '(' + prev + ') 블록 두 개를 합치면 만날 수 있어요.' : prev + ' 블록 두 개를 합치면 만날 수 있어요.') + '<br>어떤 에너지일지 상상해 보세요!</p></div>';
      return;
    }
    var src = srcText(e.source);
    d.innerHTML = '<div class="d-top"><div class="static-tile">' + tileInner(e.v) + '</div><div>' + tagsHTML(e) + '<h2 class="d-name">' + nameHTML(e) + '</h2></div></div>' +
      '<div class="d-sec"><h3>어떤 에너지일까?</h3><p>' + e.what + '</p></div>' +
      '<div class="d-two"><div class="d-box good"><h3><span class="ic">' + ICONS.check + '</span>좋은 점</h3><p>' + e.good + '</p></div>' +
      '<div class="d-box think"><h3><span class="ic">' + ICONS.alert + '</span>생각할 점</h3><p>' + e.think + '</p></div></div>' +
      '<div class="d-local"><span class="ic">' + ICONS.pin + '</span><b>우리 주변에서는?</b><span>' + e.local + '</span></div>' +
      (src ? '<p class="d-src">' + src + '</p>' : '');
  }

  /* ───────── 입력 ───────── */
  /* 글자가 아니라 키 위치(code)로 판별해서 한글 입력 상태에서도 W A S D가 동작합니다 */
  var KEY = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down'
  };
  document.addEventListener('keydown', function (ev) {
    if (!modalEl.hidden) {
      if ((ev.key === 'Enter' || ev.key === ' ') && modalPrimary) { ev.preventDefault(); modalPrimary.click(); }
      return;
    }
    if (current === 'game' && KEY[ev.code]) { ev.preventDefault(); doMove(KEY[ev.code]); return; }
    if (current === 'book' && ev.key === 'Escape') closeBook();
    if (current === 'title' && ev.key === 'Enter' && document.activeElement === document.body) newGame();
  });

  var stage = $('#stage'), ptr = null;
  stage.addEventListener('pointerdown', function (ev) {
    if (ev.target.closest('button')) return;
    ptr = { x: ev.clientX, y: ev.clientY };
  });
  window.addEventListener('pointerup', function (ev) {
    if (!ptr) return;
    var dx = ev.clientX - ptr.x, dy = ev.clientY - ptr.y;
    ptr = null;
    var ax = Math.abs(dx), ay = Math.abs(dy);
    if (Math.max(ax, ay) < 28) return;
    doMove(ax > ay ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  });
  window.addEventListener('pointercancel', function () { ptr = null; });

  $('#btnStart').addEventListener('click', newGame);
  $('#btnContinue').addEventListener('click', function () { show('game'); });
  $('#btnVersus').addEventListener('click', function () { if (window.Versus) window.Versus.open(); });
  $('#btnTitleBook').addEventListener('click', function () { openBook(null, null); });
  $('#btnHome').addEventListener('click', function () { show('title'); });
  $('#btnRestart').addEventListener('click', newGame);
  $('#btnBook').addEventListener('click', function () { openBook(null, function () { show('game'); }); });
  $('#btnBookBack').addEventListener('click', closeBook);
  $('#bookGrid').addEventListener('click', function (ev) {
    var b = ev.target.closest('.slot');
    if (b) selectBook(+b.dataset.v);
  });
  function chipClick(back) {
    return function (ev) {
      var b = ev.target.closest('button.chip');
      if (b) openBook(+b.dataset.v, back);
    };
  }
  $('#chips').addEventListener('click', chipClick(function () { show('game'); }));
  $('#titleChips').addEventListener('click', chipClick(null));

  /* 기록 지우기: 실수로 누르지 않도록 두 번 눌러야 지워짐 */
  $('#btnReset').addEventListener('click', function () {
    var btn = this;
    if (!resetArmed) {
      btn.textContent = '한 번 더 누르면 도감과 최고 점수가 지워져요';
      resetArmed = setTimeout(function () { resetArmed = null; btn.textContent = '기록 지우기'; }, 3000);
      return;
    }
    clearTimeout(resetArmed);
    resetArmed = null;
    btn.textContent = '기록 지우기';
    resetAll();
    $('#bookBackLabel').textContent = '처음으로';
    selectBook(2);
  });

  function resetAll() {
    closeModal();
    save = { best: 0, found: [], seen: [], pollutionSeen: false };
    persist();
    game = null;
    bookBack = null;
    bookNew = [];
    resetHooks.forEach(function (fn) { fn(); });
  }

  /* 전시용: 일정 시간 아무도 만지지 않으면 기록을 지우고 시작 화면으로 (CONFIG.idleResetSec) */
  var idleTimer = null;
  function armIdle() {
    if (!CFG.idleResetSec) return;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () { resetAll(); show('title'); }, CFG.idleResetSec * 1000);
  }
  ['pointerdown', 'keydown'].forEach(function (type) { window.addEventListener(type, armIdle, true); });

  /* ───────── 시작 ───────── */
  function fit() {
    var s = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    stage.style.setProperty('--scale', s);
  }
  window.addEventListener('resize', fit);
  fit();

  document.querySelectorAll('[data-icon]').forEach(function (el) { el.innerHTML = ICONS[el.dataset.icon] || ''; });
  document.querySelectorAll('.mascot').forEach(function (el) { el.innerHTML = ICONS.mascot; });
  buildScenes();
  buildLogos();
  if (document.fonts && document.fonts.load) {
    document.fonts.load('64px "Black Han Sans"', '전기 2048 에너지 도감').then(buildLogos, function () {});
  }
  show('title');

  /* 다른 화면(2인 대결)이 함께 쓰는 기능 */
  window.E2048 = {
    byV: byV, order: ORDER, icons: ICONS,
    BoardView: BoardView, tileInner: tileInner, fmt: fmt, sparks: sparks, bump: bump,
    show: show, current: function () { return current; },
    onShow: function (fn) { showHooks.push(fn); },
    onReset: function (fn) { resetHooks.push(fn); },
    openModal: openModal, closeModal: closeModal, openBook: openBook,
    /* 알림창 없이 도감에만 기록하고, 새로 기록된 숫자를 돌려줍니다 */
    addFound: function (values) {
      var added = [];
      values.forEach(function (v) {
        if (!byV[v] || isFound(v)) return;
        save.found.push(v);
        added.push(v);
      });
      if (added.length) { save.found.sort(function (a, b) { return a - b; }); persist(); }
      return added;
    }
  };

  /* 테스트와 발표 시연용 */
  window.__e2048 = {
    game: function () { return game; },
    move: doMove,
    save: function () { return save; }
  };
})();
