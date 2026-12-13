// PropBoard pure logic: shared by the browser (window.PB) and node (require).
(function (root) {
  // log columns: 0 id, 1 date, 2 opp, 3 home, 4 min, 5 pts, 6 reb, 7 ast, 8 fg3, 9 teamId,
  // 10 stl, 11 blk, 12 tov, 13 win, 14 margin, 15 ftm, 16 fta, 17 fga, 18 fgm, 19 fg3a, 20 pf (18-20 from 13/12/2026)
  var STATS = {
    pts: ['Punti', [5]], reb: ['Rimbalzi', [6]], ast: ['Assist', [7]], fg3: ['Triple', [8]],
    pra: ['P+R+A', [5, 6, 7]], pr: ['P+R', [5, 6]], pa: ['P+A', [5, 7]], ra: ['R+A', [6, 7]],
    stl: ['Rubate', [10]], blk: ['Stoppate', [11]], stocks: ['Rubate+Stoppate', [10, 11]],
    tov: ['Palle perse', [12]], ftm: ['Tiri liberi segnati', [15]], fta: ['Tiri liberi tentati', [16]],
    fga: ['Tiri dal campo tentati', [17]], fgm: ['Tiri dal campo segnati', [18]],
    fg3a: ['Triple tentate', [19]], pf: ['Falli', [20]],
    // same formulas as MyNbaPrediction (scripts/update-data.mjs), so its lines match
    fant: ['Fantasy', function (l) { return +l[5] + 1.2 * l[6] + 1.5 * l[7] + 3 * l[10] + 3 * l[11] - l[12]; }],
    dd: ['Doppia doppia', function (l) { return tens(l) >= 2 ? 1 : 0; }],
    td: ['Tripla doppia', function (l) { return tens(l) >= 3 ? 1 : 0; }]
  };
  function tens(l) { return [5, 6, 7, 10, 11].filter(function (c) { return +l[c] >= 10; }).length; }

  function val(log, stat) {
    var c = STATS[stat][1];
    if (typeof c === 'function') return Math.round(c(log) * 10) / 10;
    return c.reduce(function (s, c) { return s + (+log[c] || 0); }, 0);
  }
  function played(logs) { return logs.filter(function (l) { return l[4] > 0; }); }

  // share of games strictly over the line; null when there are no games
  function hit(logs, stat, line) {
    var n = logs.length, over = 0;
    logs.forEach(function (l) { if (val(l, stat) > line) over++; });
    return { n: n, over: over, pct: n ? over / n * 100 : null };
  }
  function side(pct, under) { return pct == null ? null : under ? 100 - pct : pct; }
  function avg(logs, stat) {
    return logs.length ? logs.reduce(function (s, l) { return s + val(l, stat); }, 0) / logs.length : null;
  }

  // NBA season starts in October: anything from Aug 1 of the season year on
  function seasonStart(dateStr) {
    var y = +dateStr.slice(0, 4), m = +dateStr.slice(5, 7);
    return (m >= 8 ? y : y - 1) + '-08-01';
  }
  function dayNum(s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5; }

  // logs newest first: game i is a back-to-back when the previous game (i+1) was the day before
  function restDays(logs) {
    return logs.map(function (l, i) { return logs[i + 1] ? dayNum(l[1]) - dayNum(logs[i + 1][1]) : null; });
  }

  // all hit-rate windows for one player+stat+line (logs = player's full log list)
  function windows(logs, stat, line, opp, season) {
    var p = played(logs);
    var s = p.filter(function (l) { return l[1] >= season; });
    return {
      l5: hit(p.slice(0, 5), stat, line), l10: hit(p.slice(0, 10), stat, line),
      l20: hit(p.slice(0, 20), stat, line), season: hit(s, stat, line),
      h2h: hit(p.filter(function (l) { return l[2] === opp; }), stat, line),
      avg10: avg(p.slice(0, 10), stat), seasonGames: s.length
    };
  }

  function splits(logs, stat, line, opp) {
    var rest = restDays(logs), b2b = [], rested = [];
    logs.forEach(function (l, i) { if (l[4] > 0) (rest[i] === 1 ? b2b : rested).push(l); });
    var p = played(logs), f = function (fn) { var g = p.filter(fn); return { hit: hit(g, stat, line), avg: avg(g, stat) }; };
    return {
      home: f(function (l) { return l[3] == 1; }), away: f(function (l) { return l[3] != 1; }),
      win: f(function (l) { return l[13] == 1; }), loss: f(function (l) { return l[13] != 1; }),
      b2b: { hit: hit(b2b, stat, line), avg: avg(b2b, stat) },
      rest: { hit: hit(rested, stat, line), avg: avg(rested, stat) },
      opp: f(function (l) { return l[2] === opp; })
    };
  }

  function implied(odds) { return odds ? 1 / odds * 100 : null; }
  function value(pct, odds) { return pct == null || !odds ? null : pct / 100 * odds - 1; }

  var PB = { STATS: STATS, val: val, played: played, hit: hit, side: side, avg: avg, seasonStart: seasonStart,
    restDays: restDays, windows: windows, splits: splits, implied: implied, value: value };
  if (typeof module !== 'undefined' && module.exports) module.exports = PB; else root.PB = PB;
})(this);
