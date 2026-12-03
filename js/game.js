/* 전기 2048 – 게임 규칙
 * 화면과 분리된 순수 로직입니다. 판(4×4), 이동, 합치기, 새 블록 생성,
 * 오염 블록, 점수, 끝 판정만 다룹니다. 화면은 ui.js가 그립니다.
 */
(function (root) {
  'use strict';

  var SIZE = 4;
  var POLLUTION = 'P';

  function Game(config, rng) {
    this.cfg = config;
    this.rng = rng || Math.random;
    this.nextId = 1;
    this.reset();
  }

  Game.SIZE = SIZE;
  Game.POLLUTION = POLLUTION;

  Game.prototype.reset = function () {
    this.grid = [];
    for (var r = 0; r < SIZE; r++) {
      this.grid.push([null, null, null, null]);
    }
    this.score = 0;
    this.carbon = 0;
    this.maxValue = 0;
    this.moves = 0;
    this.over = false;
    this.won = false;
  };

  /* 새 게임: 장작(2) 두 개로 시작 */
  Game.prototype.start = function () {
    this.reset();
    return [this.spawn(2), this.spawn(2)];
  };

  Game.prototype.tiles = function () {
    var out = [];
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (this.grid[r][c]) out.push(this.grid[r][c]);
      }
    }
    return out;
  };

  Game.prototype.empties = function () {
    var out = [];
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (!this.grid[r][c]) out.push({ r: r, c: c });
      }
    }
    return out;
  };

  Game.prototype.pollutionTiles = function () {
    return this.tiles().filter(function (t) { return t.v === POLLUTION; });
  };

  /* 다음에 나올 블록의 숫자를 고릅니다.
   * classic: 원작처럼 2가 90%, 4가 10%.
   * exhibit: 가장 큰 블록이 커질수록 새 블록도 커져서 짧은 시간에 끝까지 갈 수 있습니다.
   *          작은 블록이 외톨이로 남으면 짝이 되는 숫자를 자주 내보냅니다. */
  Game.prototype.spawnValue = function () {
    var cfg = this.cfg;
    var max = this.maxValue || 2;
    if (cfg.mode === 'classic') {
      return (max >= 4 && this.rng() < 0.1) ? 4 : 2;
    }
    var floor = Math.max(2, max / cfg.floorDiv);
    var min = Infinity;
    this.tiles().forEach(function (t) {
      if (typeof t.v === 'number' && t.v < min) min = t.v;
    });
    if (min < floor && this.rng() < cfg.helpChance) return min;
    var v = this.rng() < cfg.doubleChance ? floor * 2 : floor;
    if (v > 2 && v >= max) v = floor;
    return v;
  };

  Game.prototype.spawn = function (value) {
    var cells = this.empties();
    if (!cells.length) return null;
    var cell = cells[Math.floor(this.rng() * cells.length)];
    var v = value === undefined ? this.spawnValue() : value;
    var tile = { id: this.nextId++, v: v, r: cell.r, c: cell.c };
    this.grid[cell.r][cell.c] = tile;
    if (typeof v === 'number' && v > this.maxValue) this.maxValue = v;
    return tile;
  };

  function cellFor(dir, i, j) {
    /* j = 0 이 블록이 밀려가는 쪽 벽에 붙은 칸 */
    if (dir === 'left') return { r: i, c: j };
    if (dir === 'right') return { r: i, c: SIZE - 1 - j };
    if (dir === 'up') return { r: j, c: i };
    return { r: SIZE - 1 - j, c: i };
  }

  Game.prototype.canMerge = function (a, b) {
    return typeof a.v === 'number' && a.v === b.v && a.v < this.cfg.goal;
  };

  Game.prototype.isFossil = function (v) {
    return this.cfg.fossil.indexOf(v) !== -1;
  };

  /* 한 번 밀기. 결과에는 화면이 애니메이션에 쓸 정보가 담깁니다.
   *  consumed : 합쳐져 사라지는 블록과 그 블록이 도착할 칸
   *  merges   : 새로 생긴(합쳐진) 블록
   *  spawned  : 새로 나온 블록
   *  cleaned  : 발견 보너스로 정리된 작은 블록
   *  pollutionAdded / pollutionRemoved : 오염 블록 변화 */
  Game.prototype.move = function (dir) {
    var res = {
      moved: false, merges: [], consumed: [], spawned: [], gained: 0,
      pollutionAdded: null, pollutionRemoved: [], fossilMerges: 0, cleanMerges: 0,
      won: false, over: false
    };
    if (this.over) return res;
    var cfg = this.cfg;
    var next = [];
    var r, i, j;
    for (r = 0; r < SIZE; r++) next.push([null, null, null, null]);

    for (i = 0; i < SIZE; i++) {
      var out = [];
      var mergedFlag = [];
      for (j = 0; j < SIZE; j++) {
        var from = cellFor(dir, i, j);
        var t = this.grid[from.r][from.c];
        if (!t) continue;
        var k = out.length - 1;
        if (k >= 0 && !mergedFlag[k] && this.canMerge(out[k], t)) {
          var a = out[k];
          var dest = cellFor(dir, i, k);
          var nt = { id: this.nextId++, v: a.v * 2, r: dest.r, c: dest.c, from: [a.id, t.id] };
          res.consumed.push({ id: a.id, r: dest.r, c: dest.c });
          res.consumed.push({ id: t.id, r: dest.r, c: dest.c });
          res.merges.push(nt);
          res.gained += nt.v;
          if (this.isFossil(a.v)) res.fossilMerges++;
          if (a.v >= cfg.cleanFrom) res.cleanMerges++;
          out[k] = nt;
          mergedFlag[k] = true;
          res.moved = true;
        } else {
          out.push(t);
        }
      }
      for (j = 0; j < out.length; j++) {
        var to = cellFor(dir, i, j);
        var tile = out[j];
        if (tile.r !== to.r || tile.c !== to.c) res.moved = true;
        tile.r = to.r;
        tile.c = to.c;
        next[to.r][to.c] = tile;
      }
    }

    if (!res.moved) return res;

    var before = this.maxValue;
    this.grid = next;
    this.moves++;
    this.score += res.gained;
    for (i = 0; i < res.merges.length; i++) {
      if (res.merges[i].v > this.maxValue) this.maxValue = res.merges[i].v;
      if (res.merges[i].v >= cfg.goal) { this.won = true; res.won = true; }
    }

    /* 발견 보너스: 가장 큰 블록이 커져서 새로 나오는 블록의 숫자가 올라가면,
       그보다 작은 블록은 짝을 만날 수 없으므로 판에서 정리합니다 */
    res.cleaned = [];
    if (cfg.mode !== 'classic' && cfg.cleanup && this.maxValue > before) {
      var floor = Math.max(2, this.maxValue / cfg.floorDiv);
      var self = this;
      this.tiles().forEach(function (t) {
        if (typeof t.v === 'number' && t.v < floor) {
          self.grid[t.r][t.c] = null;
          res.cleaned.push(t);
        }
      });
    }

    /* 깨끗한 에너지를 합치면 오염 블록을 하나씩 치웁니다 */
    if (cfg.pollution) {
      for (i = 0; i < res.cleanMerges; i++) {
        var ps = this.pollutionTiles();
        if (!ps.length) break;
        var gone = ps[Math.floor(this.rng() * ps.length)];
        this.grid[gone.r][gone.c] = null;
        res.pollutionRemoved.push(gone);
      }
    }

    /* 대결 모드: 오염 블록 바로 옆(위·아래·왼쪽·오른쪽)에서 블록을 합치면 그 오염이 사라집니다 */
    if (cfg.clearAdjacent) {
      var near = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (i = 0; i < res.merges.length; i++) {
        var m = res.merges[i];
        if (this.grid[m.r][m.c] !== m) continue;
        for (j = 0; j < near.length; j++) {
          var row = this.grid[m.r + near[j][0]];
          var nb = row ? row[m.c + near[j][1]] : null;
          if (nb && nb.v === POLLUTION) {
            this.grid[nb.r][nb.c] = null;
            res.pollutionRemoved.push(nb);
          }
        }
      }
    }

    var s = this.spawn();
    if (s) res.spawned.push(s);

    /* 화석연료를 합칠 때마다 탄소가 쌓이고, 가득 차면 오염 블록이 생깁니다.
       치울 방법(깨끗한 에너지)이 생긴 뒤부터 시작합니다 */
    if (cfg.pollution && res.fossilMerges && this.maxValue >= cfg.pollutionFrom) {
      this.carbon = Math.min(cfg.carbonMax, this.carbon + res.fossilMerges);
      if (this.carbon >= cfg.carbonMax &&
          this.pollutionTiles().length < cfg.pollutionCap &&
          this.empties().length >= cfg.pollutionMinEmpty) {
        res.pollutionAdded = this.spawn(POLLUTION);
        this.carbon = 0;
      }
    }

    this.over = !this.canMove();
    res.over = this.over;
    return res;
  };

  /* 대결 모드: 상대가 보낸 오염 블록을 빈칸에 놓습니다. 빈칸이 모자라면 놓은 만큼만 돌려줍니다 */
  Game.prototype.addPollution = function (n) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var t = this.spawn(POLLUTION);
      if (!t) break;
      out.push(t);
    }
    this.over = !this.canMove();
    return out;
  };

  Game.prototype.canMove = function () {
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var t = this.grid[r][c];
        if (!t) return true;
        if (c + 1 < SIZE && this.grid[r][c + 1] && this.canMerge(t, this.grid[r][c + 1])) return true;
        if (r + 1 < SIZE && this.grid[r + 1][c] && this.canMerge(t, this.grid[r + 1][c])) return true;
      }
    }
    return false;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Game;
  else root.Game = Game;
})(typeof window !== 'undefined' ? window : this);
