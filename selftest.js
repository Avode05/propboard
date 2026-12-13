// Self-check: `node selftest.js` or, in the browser console, `PBselfTest()`.
(function (root) {
  function run(PB) {
    var ok = 0;
    function eq(a, b, msg) {
      if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('FAIL ' + msg + ': ' + JSON.stringify(a) + ' != ' + JSON.stringify(b));
      ok++;
    }
    // [id, date, opp, home, min, pts, reb, ast, fg3, teamId, stl, blk, tov, win, margin, ftm, fta, fga]
    var L = function (date, opp, home, min, pts, reb, ast, win) {
      return ['x', date, opp, home, min, pts, reb, ast, 2, '1', 1, 2, 3, win, 0, 4, 5, 15, 7, 6, 4];
    };
    var logs = [
      L('2026-12-10', 'BOS', 1, 30, 25, 5, 5, 1), // b2b with the 9th
      L('2026-12-09', 'NY', 0, 32, 20, 10, 2, 0),
      L('2026-12-06', 'BOS', 0, 0, 0, 0, 0, 0),   // DNP: ignored
      L('2026-12-04', 'MIA', 1, 28, 10, 3, 1, 1),
      L('2026-03-01', 'BOS', 1, 35, 30, 8, 9, 1)  // last season
    ];
    // combos are sums of columns
    eq(PB.val(logs[0], 'pra'), 35, 'pra');
    eq(PB.val(logs[0], 'stocks'), 3, 'stocks');
    eq(PB.val(logs[0], 'ra'), 10, 'ra');
    eq(PB.val(logs[0], 'fga'), 15, 'fga');
    // hit rate: strictly over, minutes > 0 only
    var w = PB.windows(logs, 'pts', 20, 'BOS', PB.seasonStart('2026-12-12'));
    eq(w.l5.n, 4, 'DNP excluded');
    eq(w.l5.over, 2, 'strictly over (20 is not over 20)');
    eq(w.l5.pct, 50, 'L5 %');
    eq(w.season.n, 3, 'season excludes last season');
    eq(Math.round(w.season.pct), 33, 'season %');
    eq(w.h2h.n, 2, 'h2h vs BOS, played only');
    eq(w.h2h.pct, 100, 'h2h %');
    eq(Math.round(w.avg10 * 100) / 100, 21.25, 'avg L10');
    eq(PB.hit([], 'pts', 1).pct, null, 'empty -> null');
    // under = 100 - over
    eq(PB.side(w.l5.pct, true), 50, 'under');
    eq(PB.side(75, true), 25, 'under 25');
    eq(PB.side(null, true), null, 'under null');
    // back-to-back from dates (newest first)
    eq(PB.restDays(logs).slice(0, 3), [1, 3, 2], 'rest days');
    eq(PB.restDays(['2026-03-01', '2026-02-28'].map(function (d) { return L(d, 'A', 1, 1, 1, 1, 1, 1); }))[0], 1, 'b2b across month');
    eq(PB.seasonStart('2026-03-01'), '2025-08-01', 'season start spring');
    // splits
    var s = PB.splits(logs, 'pts', 20, 'BOS');
    eq([s.home.hit.n, s.away.hit.n], [3, 1], 'home/away');
    eq([s.win.hit.over, s.loss.hit.over], [2, 0], 'win/loss');
    eq([s.b2b.hit.n, s.rest.hit.n], [1, 3], 'b2b/rest');
    eq(s.opp.hit.n, 2, 'vs opp');
    // value and implied probability
    eq(Math.round(PB.value(60, 2) * 100), 20, 'value');
    eq(Math.round(PB.implied(2)), 50, 'implied');
    // fantasy, double-double, triple-double (stl 1, blk 2, tov 3 from L)
    eq(PB.val(L('2026-01-01', 'A', 1, 30, 20, 10, 5, 1), 'fant'), 20 + 12 + 7.5 + 3 + 6 - 3, 'fantasy');
    eq(PB.val(L('2026-01-01', 'A', 1, 30, 20, 10, 5, 1), 'dd'), 1, 'doppia doppia');
    eq([PB.val(L('2026-01-01', 'A', 1, 30, 20, 10, 5, 1), 'fgm'), PB.val(L('2026-01-01', 'A', 1, 30, 20, 10, 5, 1), 'fg3a'), PB.val(L('2026-01-01', 'A', 1, 30, 20, 10, 5, 1), 'pf')], [7, 6, 4], 'segnati, triple tentate, falli');
    eq(PB.val(L('2026-01-01', 'A', 1, 30, 20, 9, 5, 1), 'dd'), 0, 'niente doppia doppia');
    eq(PB.val(L('2026-01-01', 'A', 1, 30, 20, 10, 11, 1), 'td'), 1, 'tripla doppia');
    eq(PB.hit([L('a', 'A', 1, 30, 20, 10, 5, 1), L('b', 'A', 1, 30, 9, 10, 5, 1)], 'dd', 0.5).over, 1, 'hit rate doppia doppia');
    return ok + ' controlli superati';
  }
  if (typeof module !== 'undefined' && module.exports) {
    console.log(run(require('./logic.js')));
  } else {
    root.PBselfTest = function () { var r = run(root.PB); console.log('PropBoard self-check: ' + r); return r; };
  }
})(this);
