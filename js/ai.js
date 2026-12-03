/* 전기 2048 – AI 상대
 * 판을 복사해 네 방향으로 미리 밀어 보고 가장 좋아 보이는 방향을 고릅니다.
 * 난이도별 숫자(속도, 실수 비율, 내다보는 깊이)는 data.js 의 CONFIG.ai 에 있습니다.
 */
(function (root) {
  'use strict';

  var Game = (typeof module !== 'undefined' && module.exports) ? require('./game.js') : root.Game;
  var DIRS = ['left', 'right', 'up', 'down'];

  function copy(g) {
    var c = new Game(g.cfg, Math.random);
    c.grid = g.grid.map(function (row) {
      return row.map(function (t) { return t ? { id: t.id, v: t.v, r: t.r, c: t.c } : null; });
    });
    c.maxValue = g.maxValue;
    c.nextId = g.nextId;
    return c;
  }

  /* 판이 얼마나 좋은 상태인지 점수로: 빈칸이 많고, 합칠 짝이 붙어 있고, 오염이 적을수록 높음.
     pending 은 곧 떨어질 오염 블록 수 (그만큼 빈칸이 줄어든다고 보고 대비) */
  function evaluate(g, pending) {
    var grid = g.grid, empties = 0, pol = 0, pairs = 0, r, c, t, n;
    for (r = 0; r < 4; r++) {
      for (c = 0; c < 4; c++) {
        t = grid[r][c];
        if (!t) { empties++; continue; }
        if (t.v === Game.POLLUTION) { pol++; continue; }
        n = c < 3 ? grid[r][c + 1] : null;
        if (n && n.v === t.v) pairs++;
        n = r < 3 ? grid[r + 1][c] : null;
        if (n && n.v === t.v) pairs++;
      }
    }
    var free = empties - (pending || 0);
    var s = free * 10 + pairs * 5 - pol * 6;
    if (free < 2) s -= (2 - free) * 30;
    return s;
  }

  /* depth 수 앞까지 내다봄. 새 블록이 어디에 나올지는 모르므로 samples 번 해 보고 평균 */
  function search(g, depth, L, pending) {
    var best = null, bestScore = -Infinity;
    for (var d = 0; d < DIRS.length; d++) {
      var total = 0, n = 0;
      for (var s = 0; s < L.samples; s++) {
        var c = copy(g);
        var res = c.move(DIRS[d]);
        if (!res.moved) break;
        var v = res.gained / Math.max(2, g.maxValue) * 8 + res.pollutionRemoved.length * L.aware;
        if (res.won) v += 1e6;
        else if (c.over) v -= 1e5;
        else if (depth > 1) v += 0.9 * search(c, depth - 1, L, pending).score;
        else v += evaluate(c, pending);
        total += v;
        n++;
      }
      if (!n) continue;
      var avg = total / n + Math.random() * 0.01;
      if (avg > bestScore) { bestScore = avg; best = DIRS[d]; }
    }
    return { dir: best, score: best ? bestScore : -1e5 };
  }

  /* 이번에 밀 방향을 고릅니다. 움직일 수 없으면 null */
  function choose(g, L, pending) {
    var valid = DIRS.filter(function (d) { return copy(g).move(d).moved; });
    if (!valid.length) return null;
    if (Math.random() < L.noise) return valid[Math.floor(Math.random() * valid.length)];
    return search(g, L.depth, L, pending || 0).dir || valid[0];
  }

  var api = { choose: choose, evaluate: evaluate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.E2048AI = api;
})(typeof window !== 'undefined' ? window : this);
