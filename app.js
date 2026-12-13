(function () {
  var SRC = 'https://avode05.github.io/mynbaprediction/data.json', KEY = 'propboard-v1', PAGE = 150;
  var STATS = PB.STATS, POS = { G: 'Guardie', F: 'Ali', C: 'Centri' };
  var SHORT = { stocks: 'Rub+Stop', ftm: 'TL segnati', fta: 'TL tentati', fga: 'Tiri tentati', tov: 'Perse', fgm: 'Tiri segnati', fg3a: 'Triple tentate', dd: 'Doppia doppia', td: 'Tripla doppia' };
  var D = null, ROWS = [], SEASON = '';
  var st = { under: false, sort: 'l10', dir: -1, limit: PAGE,
    f: { game: '', team: '', stat: '', real: false, minG: 0, minL10: 0, q: '' } };
  var P = null; // player page state {pl, stat, line, range, sel}
  var main = document.getElementById('main');

  // ---------- storage ----------
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  var store = load(); store.fav = store.fav || [];
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* private mode: favorites last this session only */ } }
  function isFav(k) { return store.fav.indexOf(k) >= 0; }
  function toggleFav(k) { var i = store.fav.indexOf(k); if (i >= 0) store.fav.splice(i, 1); else store.fav.push(k); save(); favCount(); }
  function favCount() { document.getElementById('favCount').textContent = store.fav.length || ''; }

  // ---------- helpers ----------
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function pctTxt(p) { return p == null ? '–' : Math.round(p) + '%'; }
  function cls(p) { return p == null ? 'na' : p >= 60 ? 'good' : p <= 40 ? 'bad' : 'mid'; }
  function pctCell(h, extra) {
    var p = PB.side(h.pct, st.under);
    return '<td class="pct ' + cls(p) + '" title="' + (h.n ? (st.under ? h.n - h.over : h.over) + ' su ' + h.n : 'nessuna partita') + '">' + pctTxt(p) + (extra ? '<small>' + extra + '</small>' : '') + '</td>';
  }
  function num(v, d) { return v == null ? '–' : (+v).toFixed(d == null ? 1 : d).replace('.', ','); }
  function hhmm(iso) { return new Date(iso).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); }
  function ddmm(s) { return esc(String(s).slice(8, 10) + '/' + String(s).slice(5, 7)); }
  function vs(pl) { return pl.home ? 'vs' : '@'; }
  function rankCls(r) { if (r == null) return 'na'; var good = st.under ? r >= 21 : r <= 10, bad = st.under ? r <= 10 : r >= 21; return good ? 'good' : bad ? 'bad' : 'mid'; }
  function defOf(pl, stat) { var t = D.defense && D.defense.teams[pl.opp], p = t && t[pl.pos]; return p && p[stat] || null; }
  function oddsOf(pl, stat) {
    var o = pl.est && pl.est[stat] === false && pl.odds && pl.odds[stat];
    return o ? { over: +o.over, under: +o.under, books: +o.books || 0 } : null; // numbers only: they go into HTML
  }

  // ---------- data ----------
  function fetchData() {
    main.innerHTML = '<p class="msg">Caricamento dati…</p>';
    fetch(SRC, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        if (!d || !Array.isArray(d.players) || !Array.isArray(d.games)) throw new Error('formato dati inatteso');
        D = d; build(); route();
      })
      .catch(function (e) {
        main.innerHTML = '<div class="error"><b>Impossibile caricare i dati.</b><p>' + esc(e.message || e) +
          '</p><button type="button" id="retry" class="btn">Riprova</button></div>';
        document.getElementById('retry').onclick = fetchData;
      });
  }

  function build() {
    var up = D.updated ? new Date(D.updated) : null;
    document.getElementById('updated').textContent = up ? 'aggiornato ' + up.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    SEASON = PB.seasonStart((D.updated || new Date().toISOString()).slice(0, 10));
    ROWS = [];
    D.players.forEach(function (pl) {
      pl.logs = Array.isArray(pl.logs) ? pl.logs : [];
      Object.keys(STATS).forEach(function (s) {
        var line = pl.lines && pl.lines[s];
        if (typeof line !== 'number') return; // skip stats with no line
        var w = PB.windows(pl.logs, s, line, pl.opp, SEASON), d = defOf(pl, s);
        ROWS.push({ pl: pl, stat: s, line: line, w: w, odds: oddsOf(pl, s), rank: d ? +d[1] : null, key: pl.name + '|' + s });
      });
    });
  }

  // ---------- board ----------
  var COLS = [
    ['fav', '★', 0], ['name', 'Giocatore'], ['team', 'Partita'], ['stat', 'Stat'], ['line', 'Linea'],
    ['l5', 'L5'], ['l10', 'L10'], ['l20', 'L20'], ['season', 'Stag.'], ['h2h', 'H2H'], ['avg10', 'Media L10'], ['rank', 'Matchup']
  ];
  function sortVal(r, k) {
    if (k === 'name') return r.pl.name; if (k === 'team') return r.pl.team; if (k === 'stat') return STATS[r.stat][0];
    if (k === 'line') return r.line; if (k === 'avg10') return r.w.avg10; if (k === 'rank') return r.rank;
    if (k === 'fav') return isFav(r.key) ? 1 : 0;
    return PB.side(r.w[k].pct, st.under);
  }
  function sorted(rows) {
    var k = st.sort, dir = st.dir;
    return rows.slice().sort(function (a, b) {
      var x = sortVal(a, k), y = sortVal(b, k);
      if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; // empty last
      return (typeof x === 'string' ? x.localeCompare(y, 'it') : x - y) * dir;
    });
  }
  function filtered() {
    var f = st.f, q = f.q.trim().toLowerCase();
    return ROWS.filter(function (r) {
      var pl = r.pl;
      if (f.game && f.game.split('@').indexOf(pl.team) < 0) return false;
      if (f.team && pl.team !== f.team) return false;
      if (f.stat && r.stat !== f.stat) return false;
      if (f.real && !r.odds) return false;
      if (r.w.seasonGames < f.minG) return false;
      if (f.minL10 && !(PB.side(r.w.l10.pct, st.under) >= f.minL10)) return false;
      if (q && pl.name.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }

  function lineCell(r) {
    var o = r.odds, badge = o
      ? '<span class="badge real" title="linea reale da ' + o.books + ' bookmaker">reale ' + num(st.under ? o.under : o.over, 2) + ' · ' + o.books + ' book</span>'
      : '<span class="badge est">stimata</span>';
    return '<td class="line"><b>' + (st.under ? 'U ' : 'O ') + num(r.line) + '</b>' + badge + '</td>';
  }
  function rowHtml(r) {
    var pl = r.pl, w = r.w;
    return '<tr data-k="' + esc(r.key) + '">' +
      '<td class="star"><button type="button" class="fav' + (isFav(r.key) ? ' on' : '') + '" data-fav="' + esc(r.key) + '" aria-label="Preferito">★</button></td>' +
      '<td class="pl"><span class="nm">' + esc(pl.name) + '</span>' + (pl.doubt ? ' <span class="q" title="In dubbio">Q</span>' : '') + '<small>' + esc(pl.pos) + '<span class="m-only"> · ' + esc(pl.team) + ' ' + vs(pl) + ' ' + esc(pl.opp) + '</span></small></td>' +
      '<td class="tm"><span class="dot" style="background:' + esc(teamColor(pl.team)) + '"></span>' + esc(pl.team) + ' ' + vs(pl) + ' ' + esc(pl.opp) + '<small>' + hhmm(pl.time) + '</small></td>' +
      '<td title="' + STATS[r.stat][0] + '">' + (SHORT[r.stat] || STATS[r.stat][0]) + '</td>' + lineCell(r) +
      pctCell(w.l5) + pctCell(w.l10) + pctCell(w.l20) + pctCell(w.season, w.season.n) + pctCell(w.h2h, w.h2h.n) +
      '<td class="num">' + num(w.avg10) + '</td>' +
      '<td class="pct ' + rankCls(r.rank) + '">' + (r.rank == null ? '–' : '#' + r.rank) + '</td></tr>';
  }
  function teamColor(t) { var x = D.teams && D.teams[t]; return x && /^#[0-9a-f]{3,8}$/i.test(x.color) ? x.color : '#555'; }

  function opts(list, cur, all) {
    return '<option value="">' + all + '</option>' + list.map(function (o) {
      return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
    }).join('');
  }

  function renderBoard(favOnly) {
    var f = st.f, rows;
    var html = '';
    if (favOnly) {
      rows = ROWS.filter(function (r) { return isFav(r.key); });
      var keys = ROWS.map(function (r) { return r.key; }), away = store.fav.filter(function (k) { return keys.indexOf(k) < 0; });
      html += '<p class="note">' + (store.fav.length ? rows.length + ' preferiti in campo stasera' : 'Nessun preferito: tocca ★ su una riga per salvarla.') +
        (away.length ? ' · ' + away.length + ' non in programma stasera: <span class="muted">' + away.map(function (k) { return esc(k.replace('|', ' – ')); }).join(', ') + '</span>' : '') + '</p>';
    } else {
      var teams = []; D.players.forEach(function (p) { if (teams.indexOf(p.team) < 0) teams.push(p.team); }); teams.sort();
      html += '<form class="filters" id="filters" onsubmit="return false">' +
        '<input type="search" id="fq" placeholder="Cerca giocatore…" value="' + esc(f.q) + '" aria-label="Cerca giocatore">' +
        '<select id="fgame" aria-label="Partita">' + opts(D.games.map(function (g) { return [g.away + '@' + g.home, g.away + ' @ ' + g.home + ' · ' + hhmm(g.time)]; }), f.game, 'Tutte le partite') + '</select>' +
        '<select id="fteam" aria-label="Squadra">' + opts(teams.map(function (t) { return [t, t]; }), f.team, 'Tutte le squadre') + '</select>' +
        '<select id="fstat" aria-label="Statistica">' + opts(Object.keys(STATS).map(function (s) { return [s, STATS[s][0]]; }), f.stat, 'Tutte le stat') + '</select>' +
        '<label class="num-f">Partite min. <input type="number" id="fming" min="0" max="82" value="' + f.minG + '"></label>' +
        '<label class="num-f">L10 min. % <input type="number" id="fminl" min="0" max="100" step="10" value="' + f.minL10 + '"></label>' +
        '<label class="chk"><input type="checkbox" id="freal"' + (f.real ? ' checked' : '') + '> Solo linee reali</label>' +
        '</form>';
      rows = filtered();
    }
    rows = sorted(rows);
    html += '<p class="count-line">' + rows.length + ' prop · ' + (st.under ? 'Under' : 'Over') + '</p>';
    html += '<div class="tablewrap"><table class="board"><thead><tr>' + COLS.map(function (c) {
      var on = st.sort === c[0];
      return '<th' + (c[0] === 'name' ? ' class="pl"' : c[0] === 'fav' ? ' class="star"' : '') + (on ? ' aria-sort="' + (st.dir > 0 ? 'ascending' : 'descending') + '"' : '') +
        '><button type="button" data-sort="' + c[0] + '">' + c[1] + (on ? (st.dir > 0 ? ' ▲' : ' ▼') : '') + '</button></th>';
    }).join('') + '</tr></thead><tbody>' + rows.slice(0, st.limit).map(rowHtml).join('') +
      (rows.length ? '' : '<tr><td colspan="12" class="empty">Nessuna prop con questi filtri.</td></tr>') + '</tbody></table></div>';
    if (rows.length > st.limit) html += '<button type="button" class="btn more" id="more">Mostra altri (' + (rows.length - st.limit) + ')</button>';
    main.innerHTML = html;

    var form = document.getElementById('filters');
    if (form) {
      form.oninput = form.onchange = function (e) {
        var t = e.target;
        if (e.type === 'input' && t.tagName === 'SELECT') return;
        f.q = val('fq'); f.game = val('fgame'); f.team = val('fteam'); f.stat = val('fstat');
        f.minG = +val('fming') || 0; f.minL10 = +val('fminl') || 0; f.real = document.getElementById('freal').checked;
        st.limit = PAGE; keepFocus(t.id, function () { renderBoard(false); });
      };
    }
    var more = document.getElementById('more');
    if (more) more.onclick = function () { st.limit += PAGE; renderBoard(favOnly); };
  }
  function val(id) { return document.getElementById(id).value; }
  function keepFocus(id, fn) {
    var el = document.getElementById(id), pos = el && el.selectionStart;
    fn();
    el = document.getElementById(id);
    if (el) { el.focus(); try { if (pos != null) el.setSelectionRange(pos, pos); } catch (e) { /* number inputs */ } }
  }

  main.addEventListener('click', function (e) {
    var t = e.target.closest('button,tr[data-k],[data-bar]');
    if (!t) return;
    if (t.dataset.fav) { toggleFav(t.dataset.fav); t.classList.toggle('on'); if (location.hash === '#fav') route(); return; }
    if (t.dataset.sort) {
      // rank 1 favours the Over, so the best Under matchups are the highest ranks
      if (st.sort === t.dataset.sort) st.dir = -st.dir; else { st.sort = t.dataset.sort; st.dir = /name|team|stat/.test(st.sort) || (st.sort === 'rank' && !st.under) ? 1 : -1; }
      route(); return;
    }
    if (t.dataset.k) { location.hash = '#p/' + encodeURIComponent(t.dataset.k); return; }
    if (P) playerClick(t);
  });

  // ---------- player page ----------
  function openPlayer(key) {
    var i = key.lastIndexOf('|'), name = key.slice(0, i), stat = key.slice(i + 1);
    var pl = D.players.filter(function (p) { return p.name === name; })[0];
    if (!pl) { main.innerHTML = '<div class="error"><b>Giocatore non trovato tra le partite di stasera.</b><p><a href="#board">Torna alla bacheca</a></p></div>'; return; }
    if (!STATS[stat] || typeof pl.lines[stat] !== 'number') stat = Object.keys(STATS).filter(function (s) { return typeof pl.lines[s] === 'number'; })[0];
    if (!P || P.pl !== pl || P.stat !== stat) P = { pl: pl, stat: stat, line: pl.lines[stat], range: 10, sel: null };
    renderPlayer();
  }

  function renderPlayer() {
    var pl = P.pl, s = P.stat, line = P.line, under = st.under, key = pl.name + '|' + s;
    var stats = Object.keys(STATS).filter(function (k) { return typeof pl.lines[k] === 'number'; });
    var w = PB.windows(pl.logs, s, line, pl.opp, SEASON), sp = PB.splits(pl.logs, s, line, pl.opp);
    var played = PB.played(pl.logs), shown = P.range === 'all' ? played : played.slice(0, P.range);
    var big = function (lbl, h) { var p = PB.side(h.pct, under); return '<div class="hr ' + cls(p) + '"><span>' + lbl + '</span><b>' + pctTxt(p) + '</b><small>' + (h.n ? (under ? h.n - h.over : h.over) + '/' + h.n : '–') + '</small></div>'; };
    var html = '<section class="player">' +
      '<div class="phead"><a href="#board" class="back" aria-label="Indietro">‹</a><div><h1>' + esc(pl.name) + (pl.doubt ? ' <span class="q">In dubbio</span>' : '') + '</h1>' +
      '<p class="sub"><span class="dot" style="background:' + esc(teamColor(pl.team)) + '"></span>' + esc(pl.team) + ' ' + vs(pl) + ' ' + esc(pl.opp) + ' · ' + hhmm(pl.time) + ' · ' + esc(POS[pl.pos] || pl.pos) + '</p></div>' +
      '<button type="button" class="fav big' + (isFav(key) ? ' on' : '') + '" data-fav="' + esc(key) + '" aria-label="Preferito">★</button></div>' +
      '<div class="chips" role="tablist">' + stats.map(function (k) { return '<button type="button" data-stat="' + k + '" class="chip' + (k === s ? ' on' : '') + '">' + STATS[k][0] + '</button>'; }).join('') + '</div>' +
      '<div class="adjust"><button type="button" data-adj="-0.5" class="btn">−0,5</button><div><span>' + (under ? 'Under' : 'Over') + ' ' + STATS[s][0] + '</span><b>' + num(line) + '</b>' +
      (line !== pl.lines[s] ? '<button type="button" data-adj="reset" class="link">ripristina ' + num(pl.lines[s]) + '</button>' : '<small>' + (oddsOf(pl, s) ? 'linea reale' : 'linea stimata') + '</small>') +
      '</div><button type="button" data-adj="0.5" class="btn">+0,5</button></div>' +
      '<div class="hrs">' + big('L5', w.l5) + big('L10', w.l10) + big('L20', w.l20) + big('Stagione', w.season) + big('H2H ' + esc(pl.opp), w.h2h) + '</div>' +
      '<div class="card"><div class="ctitle"><h2>Ultime partite</h2><div class="seg">' + [5, 10, 20, 'all'].map(function (r) {
        return '<button type="button" data-range="' + r + '"' + (P.range === r ? ' class="on"' : '') + '>' + (r === 'all' ? 'Tutte' : 'L' + r) + '</button>'; }).join('') + '</div></div>' +
      '<div class="chartwrap" id="chartwrap">' + chart(shown, s, line) + '</div><div id="bardetail" class="bardetail">' + barDetail() + '</div>' +
      '<p class="muted small">Media: ' + num(PB.avg(shown, s)) + ' · Minuti attesi: ' + num(minAvg(played.slice(0, 10)), 0) + ' (media ultime 10) · Tocca una barra per i dettagli</p></div>' +
      '<div class="grid2">' + splitsCard(sp) + matchupCard() + '</div>' + oddsCard(w) + '</section>';
    main.innerHTML = html;
    var cw = document.getElementById('chartwrap'); if (cw) cw.scrollLeft = cw.scrollWidth;
  }

  function minAvg(logs) { return logs.length ? logs.reduce(function (a, l) { return a + +l[4]; }, 0) / logs.length : null; }

  // ---------- AI picks (from MyNbaPrediction, same 5 picks as its AI tab) ----------
  var AI_SRC = 'https://avode05.github.io/mynbaprediction/consigli-ai.json', AI = null;
  function renderAI() {
    if (!AI) {
      main.innerHTML = '<p class="msg">Caricamento Consigli AI…</p>';
      fetch(AI_SRC, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) { if (!j || !Array.isArray(j.picks)) throw new Error('formato inatteso'); AI = j; if (location.hash === '#ai') renderAI(); })
        .catch(function (e) {
          main.innerHTML = '<div class="error"><b>Consigli AI non disponibili.</b><p>' + esc(e.message || e) + '</p><button type="button" id="retry" class="btn">Riprova</button></div>';
          document.getElementById('retry').onclick = renderAI;
        });
      return;
    }
    var rows = AI.picks.map(function (x) {
      var pl = D.players.filter(function (p) { return p.name === x.name; })[0], lbl = STATS[x.s] ? STATS[x.s][0] : x.s;
      var l10 = pl ? PB.hit(PB.played(pl.logs).slice(0, 10), x.s, +x.X) : null, ev = +x.pr * +x.odd - 1;
      var name = pl && STATS[x.s] ? '<a href="#p/' + encodeURIComponent(x.name + '|' + x.s) + '">' + esc(x.name) + '</a>' : esc(x.name);
      return '<div class="card ai"><div class="ctitle"><h2>' + name + '</h2><b class="' + (ev >= 0 ? 'good' : 'bad') + '">' + (ev >= 0 ? '+' : '') + num(ev * 100) + '%</b></div>' +
        '<p>' + esc(x.team) + ' vs ' + esc(x.opp) + (x.iso ? ' · ' + hhmm(x.iso) : '') + '</p>' +
        '<p><b>Over ' + num(+x.X) + ' ' + esc(lbl) + '</b> @ ' + num(+x.odd, 2) + '</p>' +
        '<p class="muted small">Probabilità modello ' + num(+x.pr * 100, 0) + '% · implicita ' + num(PB.implied(+x.odd), 0) + '% · L10 ' + (l10 && l10.n ? l10.over + '/' + l10.n : '–') +
        ' · puntata consigliata ' + num(+x.pct, 0) + '% del bankroll</p></div>';
    });
    main.innerHTML = '<section class="aiwrap"><p class="muted small">Consigli AI di MyNbaPrediction per la giornata ' + esc(AI.giornata) +
      (AI.aggiornato ? ' (aggiornati ' + new Date(AI.aggiornato).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ')' : '') +
      '. Solo Over, quota ≥ 1,70, linea di almeno 3 bookmaker. Valore = probabilità × quota − 1.</p>' +
      (rows.length ? rows.join('') : '<p class="msg">Nessun consiglio per oggi.</p>') + '</section>';
  }

  function chart(logs, s, line) {
    var n = logs.length;
    if (!n) return '<p class="muted">Nessuna partita giocata.</p>';
    var avail = Math.min(main.clientWidth || 360, 920) - 34, gap = 6;
    var bw = Math.max(16, Math.min(46, (avail - gap) / n - gap)), W = Math.max(avail, n * (bw + gap) + gap);
    var H = 210, top = 22, base = 170, vals = logs.map(function (l) { return PB.val(l, s); });
    var max = Math.max.apply(null, vals.concat([line])) * 1.12 || 1, y = function (v) { return base - (base - top) * v / max; };
    var out = '<svg class="chart" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafico delle ultime ' + n + ' partite">';
    var ordered = logs.slice().reverse(); // oldest left, newest right
    ordered.forEach(function (l, j) {
      var v = PB.val(l, s), x = gap + j * (bw + gap), yy = y(v), h = Math.max(2, base - yy), over = v > line, idx = n - 1 - j;
      out += '<g data-bar="' + idx + '" class="bar' + (P.sel === idx ? ' sel' : '') + '"><rect x="' + x + '" y="0" width="' + bw + '" height="' + H + '" fill="transparent"/>' +
        '<rect x="' + x + '" y="' + (base - h) + '" width="' + bw + '" height="' + h + '" rx="3" fill="' + (over ? '#36d399' : '#ff6b6b') + '"/>' +
        '<text x="' + (x + bw / 2) + '" y="' + (base - h - 5) + '" class="bv">' + v + '</text>' +
        '<text x="' + (x + bw / 2) + '" y="' + (base + 16) + '" class="bd">' + ddmm(l[1]) + '</text>' +
        '<text x="' + (x + bw / 2) + '" y="' + (base + 30) + '" class="bo">' + (l[3] == 1 ? '' : '@') + esc(l[2]) + '</text></g>';
    });
    out += '<line x1="0" x2="' + W + '" y1="' + y(line) + '" y2="' + y(line) + '" class="lineb"/><text x="4" y="' + (y(line) - 5) + '" class="lt">' + num(line) + '</text></svg>';
    return out;
  }

  function barDetail() {
    var played = PB.played(P.pl.logs), l = P.sel != null && (P.range === 'all' ? played : played.slice(0, P.range))[P.sel];
    if (!l) return '';
    l = l.map(function (v, i) { return i === 1 || i === 2 ? v : +v; }); // numbers only: they go into HTML
    var m = l[14];
    return '<b>' + ddmm(l[1]) + ' ' + (l[3] == 1 ? 'vs ' : '@ ') + esc(l[2]) + '</b> · ' + (l[13] == 1 ? 'V' : 'S') + ' ' + (m > 0 ? '+' : '') + m + ' · <b>' + l[4] + ' min</b><br>' +
      l[5] + ' pt · ' + l[6] + ' rim · ' + l[7] + ' ast · ' + l[8] + ' triple · ' + l[10] + ' rub · ' + l[11] + ' stop · ' + l[12] + ' perse · TL ' + l[15] + '/' + l[16] + ' · ' + l[17] + ' tiri tentati';
  }

  function splitsCard(sp) {
    var row = function (lbl, x) { var p = PB.side(x.hit.pct, st.under); return '<tr><td>' + lbl + '</td><td class="pct ' + cls(p) + '">' + pctTxt(p) + '</td><td>' + x.hit.n + '</td><td>' + num(x.avg) + '</td></tr>'; };
    return '<div class="card"><h2>Split</h2><table class="splits"><thead><tr><th></th><th>' + (st.under ? 'Under' : 'Over') + '</th><th>Partite</th><th>Media</th></tr></thead><tbody>' +
      row('Casa', sp.home) + row('Trasferta', sp.away) + row('Vittorie', sp.win) + row('Sconfitte', sp.loss) +
      row('Back-to-back', sp.b2b) + row('Con riposo', sp.rest) + row('vs ' + esc(P.pl.opp), sp.opp) + '</tbody></table>' +
      '<p class="muted small">Tutte le partite giocate nei dati (anche stagione scorsa).</p></div>';
  }

  function matchupCard() {
    var pl = P.pl, d = defOf(pl, P.stat);
    if (!d) return '<div class="card"><h2>Matchup</h2><p class="muted">Nessun dato difensivo per questa stat.</p></div>';
    var rc = rankCls(d[1]);
    return '<div class="card"><h2>Matchup</h2><p><b>' + esc(pl.opp) + '</b> concede <b>' + num(d[0]) + '</b> ' + STATS[P.stat][0].toLowerCase() + ' a partita alle ' + esc((POS[pl.pos] || pl.pos).toLowerCase()) + '.</p>' +
      '<div class="mrank ' + rc + '"><b>#' + (+d[1]) + '</b><span>su 30 · 1 = più favorevole all\'Over</span></div>' +
      '<div class="meter"><span style="width:' + Math.max(0, Math.min(100, +d[2] || 0)) + '%"></span></div><p class="muted small">Indice matchup ' + Math.round(d[2]) + '/100 (alto = favorevole all\'Over)</p></div>';
  }

  function oddsCard(w) {
    var o = oddsOf(P.pl, P.stat);
    if (!o) return '<div class="card"><h2>Quote</h2><p class="muted">Linea stimata: nessuna quota reale dai bookmaker.</p></div>';
    var q = st.under ? o.under : o.over, hr = PB.side(w.l20.pct, st.under), v = PB.value(hr, q);
    return '<div class="card"><h2>Quote (' + o.books + ' bookmaker)</h2><div class="odds">' +
      '<div' + (st.under ? '' : ' class="on"') + '><span>Over ' + num(P.pl.lines[P.stat]) + '</span><b>' + num(o.over, 2) + '</b><small>' + pctTxt(PB.implied(o.over)) + ' implicita</small></div>' +
      '<div' + (st.under ? ' class="on"' : '') + '><span>Under ' + num(P.pl.lines[P.stat]) + '</span><b>' + num(o.under, 2) + '</b><small>' + pctTxt(PB.implied(o.under)) + ' implicita</small></div></div>' +
      '<p>Probabilità implicita <b>' + pctTxt(PB.implied(q)) + '</b> vs hit rate L20 <b class="' + cls(hr) + '">' + pctTxt(hr) + '</b> → valore <b class="' + (v == null ? '' : v > 0 ? 'good' : 'bad') + '">' + (v == null ? '–' : (v > 0 ? '+' : '') + Math.round(v * 100) + '%') + '</b></p>' +
      (P.line !== P.pl.lines[P.stat] ? '<p class="muted small">Attenzione: le quote valgono per la linea ' + num(P.pl.lines[P.stat]) + ', l\'hit rate usa la linea modificata ' + num(P.line) + '.</p>' : '') +
      '<p class="muted small">Valore = hit rate × quota − 1.</p></div>';
  }

  function playerClick(t) {
    var d = t.dataset;
    if (d.stat) { P.stat = d.stat; P.line = P.pl.lines[d.stat]; P.sel = null; history.replaceState(null, '', '#p/' + encodeURIComponent(P.pl.name + '|' + d.stat)); }
    else if (d.adj) P.line = d.adj === 'reset' ? P.pl.lines[P.stat] : Math.max(0, P.line + +d.adj);
    else if (d.range) { P.range = d.range === 'all' ? 'all' : +d.range; P.sel = null; }
    else if (d.bar != null) P.sel = P.sel === +d.bar ? null : +d.bar;
    else return;
    renderPlayer();
  }

  // ---------- routing ----------
  function route() {
    if (!D) return;
    var h = decodeURIComponent(location.hash.slice(1)), tab = h.indexOf('p/') === 0 ? 'player' : h === 'fav' ? 'fav' : h === 'ai' ? 'ai' : 'board';
    [].forEach.call(document.querySelectorAll('#tabs a'), function (a) { a.classList.toggle('on', a.dataset.tab === tab); });
    if (tab === 'player') openPlayer(h.slice(2)); else if (tab === 'ai') { P = null; renderAI(); } else { P = null; renderBoard(tab === 'fav'); }
  }
  window.addEventListener('hashchange', function () { route(); window.scrollTo(0, 0); });

  function setOU(u) {
    st.under = u;
    document.getElementById('ouOver').classList.toggle('on', !u);
    document.getElementById('ouUnder').classList.toggle('on', u);
    route();
  }
  document.getElementById('ouOver').onclick = function () { setOU(false); };
  document.getElementById('ouUnder').onclick = function () { setOU(true); };

  // ---------- scripted self-test (?selftest=1, used by main.py --self-test) ----------
  function selfTest() {
    var steps = [], add = function (step, passed, detail) { steps.push({ step: step, passed: !!passed, detail: detail }); };
    var safe = function (step, fn) { try { fn(); } catch (e) { add(step, false, 'errore: ' + e.message); } };
    safe('hud', function () {
      route();
      var rows = main.querySelectorAll('table.board tbody tr[data-k]'), pcts = main.querySelectorAll('td.pct'), upd = document.getElementById('updated').textContent;
      add('hud', rows.length > 0 && pcts.length > 0 && /aggiornato/.test(upd), rows.length + ' righe, ' + pcts.length + ' celle hit rate, "' + upd + '"');
    });
    safe('move', function () {
      var r = ROWS.filter(function (x) { return x.pl.logs.length >= 20; })[0] || ROWS[0];
      openPlayer(r.key);
      var other = main.querySelector('[data-stat]:not(.on)'); other.click();
      main.querySelector('[data-range="20"]').click();
      var bars = main.querySelectorAll('[data-bar]').length;
      add('move', P && P.stat === other.dataset.stat && bars === Math.min(20, PB.played(P.pl.logs).length), 'pagina di ' + P.pl.name + ', stat ' + P.stat + ', ' + bars + ' barre');
    });
    safe('act', function () {
      var before = P.line, exp = PB.windows(P.pl.logs, P.stat, before + 0.5, P.pl.opp, SEASON).l10;
      main.querySelector('[data-adj="0.5"]').click();
      var shown = main.querySelectorAll('.hr b')[1].textContent;
      main.querySelector('[data-bar]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
      var detail = document.getElementById('bardetail').textContent;
      add('act', P.line === before + 0.5 && shown === pctTxt(exp.pct) && /min/.test(detail), 'linea ' + before + ' → ' + P.line + ', L10 ' + shown + ', dettaglio barra: ' + detail.slice(0, 40));
    });
    safe('logic', function () { add('logic', true, window.PBselfTest()); });
    var out = document.createElement('pre'); out.id = 'pb-selftest'; out.hidden = true;
    out.textContent = JSON.stringify({ version: 1, steps: steps });
    document.body.appendChild(out);
  }
  if (/[?&]selftest=1/.test(location.search)) {
    var origBuild = build;
    build = function () { origBuild(); setTimeout(selfTest, 0); };
  }

  favCount();
  fetchData();
})();
