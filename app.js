(function () {
  'use strict';
  var D = window.DATA, CAL = D.meta.calibration, RATES = D.meta.rates, COM = D.community;
  var NOW = { y: 2026, m: 12 };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var BED = { S: 'Studio', '1': '1-bed', '2': '2-bed', '3': '3-bed', '4': '4-bed', '5': '5-bed' };
  var AGENTS = [
    { name: 'Layla Haddad', agency: 'Meadow and Main Real Estate', reply: 'Usually replies within 2 hours' },
    { name: 'Arjun Menon', agency: 'Parkside Homes', reply: 'Usually replies within 1 hour' },
    { name: 'Sofia Marin', agency: 'Courtyard Property', reply: 'Usually replies within 3 hours' }
  ];
  var app = document.getElementById('app'), backBtn = document.getElementById('back');

  /* ---------- helpers ---------- */
  function aed(n) {
    if (n == null || isNaN(n)) return 'AED 0';
    var neg = n < 0 ? '-' : ''; n = Math.abs(n);
    if (n >= 1e6) return neg + 'AED ' + (n / 1e6).toFixed(2).replace(/0$/, '').replace(/\.$/, '') + 'M';
    return neg + 'AED ' + Math.round(n).toLocaleString('en-US');
  }
  function num(n) { return Math.round(n).toLocaleString('en-US'); }
  function pct(x, d) { return (x * 100).toFixed(d || 0) + '%'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function bld(id) { for (var i = 0; i < D.buildings.length; i++) if (D.buildings[i].id === id) return D.buildings[i]; return D.buildings[0]; }
  function kindWord(b) { return b.kind === 'th' ? 'townhouse' : 'flat'; }
  function homeLabel(b, beds) { return BED[beds] + ' ' + kindWord(b); }
  function key(b, beds) { return b.kind + '|' + beds; }
  function clamp(x, a, z) { return Math.max(a, Math.min(z, x)); }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return h; }
  function dateLabel(iso) { var p = iso.split('-'); return (+p[2]) + ' ' + MON[+p[1] - 1] + ' ' + p[0]; }
  function ymLabel(ym) { return MON[ym.m - 1] + ' ' + ym.y; }
  function addMonths(ym, k) { var t = ym.y * 12 + (ym.m - 1) + k; return { y: Math.floor(t / 12), m: (t % 12) + 1 }; }
  function monthsBetween(a, b) { return (b.y - a.y) * 12 + (b.m - a.m); }

  function rentFor(b, beds) {
    var r = b.rent[beds];
    if (r && r.n >= 3) return { all: r.all, nw: r.new || r.all, renew: r.renew || r.all, n: r.n, src: 'this building' };
    var c = COM.rent[key(b, beds)] || COM.rent['flat|2'];
    return { all: c.all, nw: c.new || c.all, renew: c.renew || c.all, n: c.n, src: 'Town Square' };
  }
  function psfFor(b, beds) {
    var p = b.psf[beds];
    if (p && p.n >= 3) return { med: p.med, q1: p.q1, q3: p.q3, n: p.n, src: 'building' };
    var c = COM.psf[key(b, beds)] || COM.psf['flat|2'];
    return { med: c.med, q1: c.q1, q3: c.q3, n: c.n, src: 'community' };
  }
  var READ = [
    [/sea view|lake|lagoon|pool view|park view|open view|skyline|burj|golf/i, 0.03, 'Open or special view', 'view'],
    [/corner|end unit|end of (the )?row/i, 0.01, 'Corner or end home', 'corner'],
    [/renovat|upgrad|new kitchen|new bath|new floor|refurb|remodel/i, 0.03, 'Upgraded or renovated', 'cond'],
    [/maid|study|extra room|store ?room|storage/i, 0.015, 'Extra room or storage', 'room'],
    [/garden|terrace|large balcony|big balcony|bigger balcony|huge balcony|backyard|courtyard/i, 0.025, 'Garden, terrace or large balcony', 'outdoor'],
    [/private pool|plunge pool/i, 0.04, 'Private pool', 'pool'],
    [/covered|two parking|2 parking|extra parking|bigger parking|big parking|wide parking|double parking|second parking|2 spaces|two spaces|side by side/i, 0.01, 'Extra or better parking', 'bigpark'],
    [/furnish/i, 0.01, 'Furnished', 'furn'],
    [/high floor|top floor|penthouse/i, 0.015, 'High floor', 'floorhi'],
    [/ground floor|low floor/i, -0.015, 'Low floor', 'floorlo'],
    [/nois|main road|highway|construction|blocked|faces a wall/i, -0.02, 'Noise or blocked outlook', 'noise'],
    [/needs work|repair|damp|leak|dated|old kitchen|poor condition/i, -0.03, 'Needs work', 'work'],
    [/tenant|rented out|leased/i, -0.02, 'A tenant lives there', 'tenant'],
    [/extension|extended|extra bedroom/i, 0.03, 'Extended', 'ext'],
    [/no parking|without parking/i, -0.015, 'No parking space', 'nopark'],
    [/vastu|east[- ]facing|north[- ]facing/i, 0, 'Vastu or facing', 'vastu'],
    [/school|metro|mosque|near (the )?park|walk to/i, 0, 'Close to amenities', 'near']
  ];
  function writtenText(adj) { var c = adj.c || {}; return [adj.parking === 'custom' ? c.parking : '', adj.balc === 'custom' ? c.balcony : '', adj.view === 'custom' ? c.view : '', adj.note].filter(Boolean).join('. '); }
  function readText(adj) {
    var txt = writtenText(adj), out = [], ex = adj.extras || {};
    if (!txt) return out;
    var have = { view: adj.view === 'open', cond: adj.cond === 'upgraded', outdoor: !!ex.outdoor, corner: !!ex.corner, room: !!ex.room, bigpark: !!ex.bigpark || +adj.parking >= 2, tenant: !!adj.tenant, floorhi: adj.floor === 'high', floorlo: adj.floor === 'low', nopark: +adj.parking === 0 };
    READ.forEach(function (r) { if (r[0].test(txt) && !have[r[3]]) out.push([r[1], r[2]]); });
    return out;
  }
  function adjList(b, adj) {
    var out = [];
    if (b.kind === 'flat') {
      if (adj.floor === 'high') out.push([0.015, 'High floor']);
      if (adj.floor === 'low') out.push([-0.015, 'Low floor']);
    }
    if (adj.view === 'open') out.push([0.03, 'Open or park view']);
    if (adj.view === 'blocked') out.push([-0.02, 'Blocked view']);
    if (+adj.parking >= 2) out.push([0.01, 'Two parking spaces']);
    if (+adj.parking === 0) out.push([-0.015, 'No parking space']);
    if (adj.cond === 'upgraded') out.push([0.03, 'Upgraded inside']);
    if (adj.tenant) out.push([-0.02, 'A tenant lives there']);
    var ex = adj.extras || {};
    if (ex.corner) out.push([0.01, 'Corner or end home']);
    if (ex.outdoor) out.push([0.025, 'Garden, terrace or large balcony']);
    if (ex.bigpark) out.push([0.01, 'Covered or extra-wide parking']);
    if (ex.room) out.push([0.015, "Maid's or study room"]);
    readText(adj).forEach(function (x) { if (x[0] !== 0) out.push([x[0], x[1], true]); });
    var ov = adj.over || {};
    out.forEach(function (x) { if (ov[x[1]] != null) { x[3] = x[0]; x[0] = ov[x[1]]; } });
    return out;
  }
  // Three methods, calibrated to DLD sale prices and combined by weight
  function valuation(b, beds, size, adj) {
    var k = key(b, beds), p = psfFor(b, beds), r = rentFor(b, beds);
    var m = [];
    m.push({ id: 'sales', label: 'What similar homes sold for', v: p.med * size, w: CAL.weights.sales });
    var mult = CAL.rentMultiple[k] || CAL.rentMultipleDefault[b.kind];
    m.push({ id: 'rent', label: 'What the rent supports', v: r.all * mult, w: CAL.weights.rent });
    if (COM.newPsf[k] && CAL.resaleToNew[k]) m.push({ id: 'new', label: 'What a new one costs', v: COM.newPsf[k] * size * CAL.resaleToNew[k], w: CAL.weights.new });
    var tw = 0, likely = 0;
    m.forEach(function (x) { tw += x.w; });
    m.forEach(function (x) { x.w = x.w / tw; likely += x.w * x.v; });
    var spread = (p.q3 - p.q1) / 2 * size;
    var adjs = adjList(b, adj || {}), a = 0;
    adjs.forEach(function (x) { a += x[0]; });
    var yours = likely * (1 + clamp(a, -0.15, 0.15));
    var half = Math.min(spread, yours * 0.0476);
    var low = yours - half, high = yours + half;
    var conf = p.src === 'building' ? (p.n >= 8 ? 'High' : 'Medium') : 'Low';
    var confWhy = p.src === 'building' ? p.n + ' sales of this home type in this building in the last six months'
      : 'Few recent sales in this building, so Town Square sales of this home type were used';
    return { methods: m, likely: likely, low: low, high: high, yours: yours, adjs: adjs, conf: conf, confWhy: confWhy, psf: p, rent: r };
  }
  function hist(b, beds) { return COM.history[key(b, beds)] || []; }
  function typicalPrice(b, beds, y, h) {
    var hh = hist(b, beds), tag = y + 'H' + h, i;
    for (i = 0; i < hh.length; i++) if (hh[i][0] === tag) return hh[i][1];
    return hh.length ? hh[hh.length - 1][1] : 1000000;
  }
  function pay(P, ratePct, n) { var r = ratePct / 1200; if (r === 0) return P / n; return P * r / (1 - Math.pow(1 + r, -n)); }
  function bal(P, ratePct, n, k) { var r = ratePct / 1200, p = pay(P, ratePct, n); if (k <= 0) return P; if (r === 0) return Math.max(0, P - p * k); return Math.max(0, P * Math.pow(1 + r, k) - p * (Math.pow(1 + r, k) - 1) / r); }
  function buyCosts(price) {
    var loan = 0.8 * price;
    var rows = [
      ['Deposit (20%)', 0.2 * price], ['Land Department fee (4%)', 0.04 * price + 580],
      ['Agent fee (2% plus VAT)', 0.021 * price], ['Transfer office fee', 4200],
      ['Loan registration (0.25% of the loan)', 0.0025 * loan + 290], ['Bank valuation', 3150]
    ];
    var t = 0; rows.forEach(function (r) { t += r[1]; });
    return { rows: rows, total: t };
  }
  function priceForCash(cash) { return Math.max(0, (cash - 580 - 4200 - 290 - 3150) / (0.2 + 0.04 + 0.021 + 0.002)); }

  /* ---------- state ---------- */
  var S;
  function fresh() {
    return { b: 'zahra-apartments', beds: '2', size: 968, unit: '', adj: { floor: 'middle', view: 'street', parking: 1, cond: 'original', tenant: false },
      own: null, rent: null, agentIdx: 0, sent: {}, safety: { drop: 0, rateUp: false }, ownName: '', ownPhone: '', post: null };
  }
  function load() { try { var s = JSON.parse(sessionStorage.getItem('pw') || 'null'); if (s && s.b) return s; } catch (e) {} return fresh(); }
  function save() { try { sessionStorage.setItem('pw', JSON.stringify(S)); } catch (e) {} }
  S = load();
  S.homes = S.homes || []; if (S.cur == null) S.cur = -1;
  var HOME_KEYS = ['b', 'beds', 'size', 'unit', 'adj', 'own'];
  function snap() { var o = {}; HOME_KEYS.forEach(function (k) { o[k] = JSON.parse(JSON.stringify(S[k])); }); return o; }
  function homeKey(h) { return [h.b, h.beds, h.size, h.unit || ''].join('|'); }
  function stash() {
    if (!S.own) return;
    var me = snap(), mk = homeKey(me), at = -1;
    S.homes.forEach(function (x, i) { if (at < 0 && homeKey(x) === mk) at = i; });
    if (at >= 0) { S.homes[at] = me; S.cur = at; }
    else if (S.cur >= 0 && S.cur < S.homes.length) S.homes[S.cur] = me;
    else if (S.homes.length < 3) { S.homes.push(me); S.cur = S.homes.length - 1; }
    else { S.cur = 2; S.homes[2] = snap(); }
  }
  function withHome(h, fn) {
    var keep = snap(), out;
    HOME_KEYS.forEach(function (k) { S[k] = h[k]; });
    try { out = fn(); } finally { HOME_KEYS.forEach(function (k) { S[k] = keep[k]; }); }
    return out;
  }

  function ensureOwn() {
    if (S.own) return S.own;
    var b = bld(S.b), price = typicalPrice(b, S.beds, 2022, 1);
    S.own = { y: 2022, h: 1, price: price, priceEdited: false, hasLoan: true, loan: Math.round(0.8 * price), loanEdited: false,
      rate: RATES.defaultRate, fixY: 2027, fixM: 4, lets: false, rentIn: rentFor(b, S.beds).renew };
    return S.own;
  }
  function ensureRent() {
    if (S.rent) return S.rent;
    var b = bld(S.b);
    S.rent = { rent: rentFor(b, S.beds).all, endY: 2027, endM: 8, savings: 150000, perMonth: 8000, agreed: null };
    return S.rent;
  }
  function setHome(id, beds, size) {
    S.b = id; S.beds = beds; S.size = size; S.own = null; S.post = null; S.sent = {}; S.safety = { drop: 0, rateUp: false };
    if (S.rent) { S.rent.rent = rentFor(bld(id), beds).all; S.rent.agreed = null; }
  }
  function val() { return valuation(bld(S.b), S.beds, S.size, S.adj); }

  /* ---------- shared pieces ---------- */
  function homeLine() {
    var b = bld(S.b);
    return esc(b.name) + ' · ' + BED[S.beds] + ' · ' + num(S.size) + ' sq ft' + (S.unit ? ' · Unit ' + esc(S.unit) : '');
  }
  function rangeBar(v, showPin) {
    var lo = v.low, hi = v.high;
    function pos(x) { return (x - lo) / (hi - lo) * 100; }
    var h = '<div class="range"><div class="track"></div><div class="band" style="left:0;width:100%"></div>';
    v.methods.forEach(function (m) { var q = pos(m.v); if (q >= 2 && q <= 98) h += '<div class="tick c-' + m.id + '" style="left:' + q + '%"></div>'; });
    if (showPin) h += '<div class="pin" style="left:' + clamp(pos(v.yours), 12, 88) + '%">Your home</div>';
    h += '<div class="ends"><span>' + aed(lo) + '</span><span>' + aed(hi) + '</span></div></div>';
    return h;
  }
  function legend(v) {
    var h = '<div class="legend">';
    v.methods.forEach(function (m) {
      h += '<div class="row"><span><i class="dot c-' + m.id + '"></i>' + m.label + '<br><span class="muted small">counts for ' + Math.round(m.w * 100) + '%</span></span><b>' + aed(m.v) + '</b></div>';
    });
    return h + '</div>';
  }
  function chips(group, value, opts) {
    return '<div class="chips">' + opts.map(function (o) {
      return '<button class="chip' + (String(value) === String(o[0]) ? ' on' : '') + '" data-act="adj" data-g="' + group + '" data-v="' + o[0] + '">' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function buyersCount(price) { return Math.round(clamp(64 - price / 45000, 6, 52)); }
  function agentFor(i) { return AGENTS[(hash(S.b) + (i || 0)) % AGENTS.length]; }
  function agentDeals(i) { return 6 + (hash(S.b) + (i || 0) * 3) % 7; }
  function agentCard(i) {
    var a = agentFor(i), ini = a.name.split(' ').map(function (w) { return w[0]; }).join('');
    return '<div class="agent"><div class="avatar">' + ini + '</div><div><b>' + a.name + '</b><br><span class="muted">' + a.agency + '</span></div></div>' +
      '<div class="row"><span>Deals closed in ' + esc(bld(S.b).name) + ', last 12 months</span><b>' + agentDeals(i) + '</b></div>' +
      '<div class="row"><span>' + a.reply + '</span><b></b></div>';
  }

  /* ---------- screens ---------- */
  var EXTRAS = [['corner', 'Corner or end home'], ['outdoor', 'Garden, terrace or large balcony'], ['bigpark', 'Covered or extra-wide parking'], ['room', "Maid's or study room"]];
  var TAGS = [['vastu', 'Vastu compliant'], ['east', 'Entrance faces east'], ['quiet', 'Quiet side'], ['school', 'Walk to school']];
  function multi(act, set, opts) {
    return '<div class="chips">' + opts.map(function (o) { return '<button class="chip' + (set && set[o[0]] ? ' on' : '') + '" data-act="' + act + '" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
  }
  function yesno(key, on, opts) {
    return '<div class="chips">' + opts.map(function (o) { return '<button class="chip' + (!!on === !!o[0] ? ' on' : '') + '" data-act="extraset" data-v="' + key + '" data-on="' + (o[0] ? 1 : 0) + '">' + o[1] + '</button>'; }).join('') + '</div>';
  }
  function customBox(key, ph) {
    var c = S.adj.c || {};
    return '<input type="text" class="custom" data-bind="adj.c.' + key + '" value="' + esc(c[key] || '') + '" placeholder="' + ph + '">';
  }
  function coreDetails(b) {
    var h = '';
    h += '<h3>Parking</h3>' + chips('parking', S.adj.parking, [[0, 'None'], [1, '1 space'], [2, '2 spaces'], ['custom', 'Custom']]);
    if (S.adj.parking === 'custom') h += customBox('parking', 'For example: 2 covered spaces side by side');
    h += '<h3>Balcony or terrace</h3>' + chips('balc', S.adj.balc || 'std', [['std', 'Standard'], ['large', 'Large'], ['custom', 'Custom']]);
    if (S.adj.balc === 'custom') h += customBox('balcony', 'For example: wraparound terrace with a garden');
    h += '<h3>View</h3>' + chips('view', S.adj.view, [['open', 'Open or park'], ['street', 'Street'], ['blocked', 'Blocked'], ['custom', 'Custom']]);
    if (S.adj.view === 'custom') h += customBox('view', 'For example: pool view from the living room');
    return h;
  }
  function elseBox() {
    return '<label class="f" style="margin-top:6px">Anything else about your home?<textarea data-bind="adj.note" rows="2" placeholder="For example: corner unit, kitchen renovated in 2025, next to a main road">' + esc(S.adj.note || '') + '</textarea></label>';
  }
  var HINTS = ['Corner unit', 'Renovated kitchen', 'Pool or park view', 'Private garden', 'Extra storage room', 'Furnished', 'Next to a main road', 'Needs some work'];
  function hintChips() {
    var cur = (S.adj.note || '').toLowerCase();
    return '<div class="chips hints">' + HINTS.map(function (t) { return '<button class="chip' + (cur.indexOf(t.toLowerCase()) >= 0 ? ' on' : '') + '" data-act="hint" data-v="' + t + '">' + t + '</button>'; }).join('') + '</div>';
  }
  function pctCtl(x) {
    var k = esc(x[1]);
    return '<span class="pc"><button data-act="pct" data-k="' + k + '" data-d="-0.5" aria-label="Lower">&#8722;</button><b class="' + (x[0] > 0 ? 'up' : x[0] < 0 ? 'down' : '') + '">' + (x[0] > 0 ? '+' : '') + (x[0] * 100).toFixed(1) + '%</b><button data-act="pct" data-k="' + k + '" data-d="0.5" aria-label="Raise">+</button></span>';
  }
  function readRows() {
    var txt = writtenText(S.adj), h = '';
    if (!txt) return '';
    var priced = adjList(bld(S.b), S.adj).filter(function (x) { return x[2]; }), noted = readText(S.adj).filter(function (x) { return x[0] === 0; });
    h += '<h3 style="margin-top:6px">What we read from your words</h3>';
    if (!priced.length && !noted.length) return h + '<p class="muted small">Nothing here changes the price on its own. It is kept with your home for the agent.</p>';
    priced.forEach(function (x) { h += '<div class="row"><span>' + x[1] + (x[3] != null && x[3] !== x[0] ? '<br><span class="muted small">Your figure. Ours was ' + (x[3] > 0 ? '+' : '') + (x[3] * 100).toFixed(1) + '%</span>' : '') + '</span>' + pctCtl(x) + '</div>'; });
    noted.forEach(function (x) { h += '<div class="row"><span>' + x[1] + '</span><b>Noted</b></div>'; });
    return h + '<p class="muted small" style="margin-top:6px">' + (priced.length ? 'Think a figure is off? Use &#8722; and + to set your own. ' : '') + (noted.length ? '"Noted" items do not change the value; they are shown to buyers who ask for them.' : '') + '</p>';
  }
  function detailsHtml(b) {
    var h = coreDetails(b);
    if (b.kind === 'flat') h += '<h3>Floor</h3>' + chips('floor', S.adj.floor, [['low', 'Low'], ['middle', 'Middle'], ['high', 'High']]);
    h += '<h3>Inside</h3>' + chips('cond', S.adj.cond, [['original', 'Original'], ['upgraded', 'Upgraded']]);
    return h;
  }
  function moreDetails(v) {
    var h = '<h3>Who lives there</h3>' + chips('tenant', S.adj.tenant ? 1 : 0, [[0, 'Empty or me'], [1, 'A tenant']]);
    h += '<h3>Also has</h3>' + multi('extra', S.adj.extras, EXTRAS.filter(function (x) { return x[0] !== 'outdoor'; }));
    h += '<h3>Matters to some buyers</h3>' + multi('tag', S.adj.tags, TAGS);
    h += '<label class="f">What do you think it is worth? <span class="h">Optional, in AED</span><input type="number" inputmode="numeric" data-bind="adj.think" value="' + (S.adj.think || '') + '" placeholder="For example ' + Math.round(v.likely / 10000) * 10000 + '"></label>';
    if (S.adj.think > 0) { var df = S.adj.think / v.yours - 1; h += '<div class="row"><span>Your figure against ours</span><b>' + (Math.abs(df) < 0.005 ? 'The same' : Math.abs(Math.round(df * 100)) + '% ' + (df > 0 ? 'higher' : 'lower')) + '</b></div>' + (S.adj.think > v.high ? '<p class="muted small">Above our range.</p>' : S.adj.think < v.low ? '<p class="muted small">Below our range.</p>' : ''); }
    h += '<label class="f" style="margin-top:12px">Unit number <span class="h">Optional. Only you see it.</span><input type="text" data-bind="unit" value="' + esc(S.unit) + '" placeholder="For example 304"></label>';
    return h;
  }
  function tagNames() { var t = S.adj.tags || {}; return TAGS.filter(function (x) { return t[x[0]]; }).map(function (x) { return x[1]; }); }
  function fold(id, title, right, body) {
    var open = S.ui && S.ui[id];
    return '<div class="card fold' + (open ? ' open' : '') + '"><button class="foldh" data-act="fold" data-v="' + id + '"><span>' + title + '</span>' + (right ? '<b>' + right + '</b>' : '') + '<i>' + (open ? '&#8722;' : '+') + '</i></button>' + (open ? '<div class="foldb">' + body + '</div>' : '') + '</div>';
  }
  function bhk(beds) { return beds === 'S' ? 'Studio' : beds + ' BHK'; }
  function hstate() { if (!S.h) S.h = { mode: 'own', b: null, beds: null, more: false }; return S.h; }
  function sugHtml(q) {
    q = (q || '').trim().toLowerCase();
    if (!q) return '';
    var list = D.buildings.filter(function (b) { return (b.name.toLowerCase() + ' town square nshama dubai al yelayiss').indexOf(q) >= 0; });
    if (!list.length) return '<p class="muted" style="padding:10px 4px">No building with that name in Town Square.</p>';
    return '<div class="sugbox">' + list.slice(0, 6).map(function (b) {
      return '<button data-act="hpick" data-v="' + b.id + '"><b>' + esc(b.name) + '</b><small>' + (b.kind === 'th' ? 'Townhouses' : 'Flats') + ' · Town Square, Dubai</small></button>';
    }).join('') + '</div>';
  }
  function face(bg, fg) {
    return '<svg class="face" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="' + bg + '"/><circle cx="24" cy="19" r="8" fill="' + fg + '"/><path d="M8 44c1-10 8-15 16-15s15 5 16 15z" fill="' + fg + '"/></svg>';
  }
  function proofHtml() {
    var z = bld('zahra-apartments'), v = valuation(z, '2', 968, {}), rr = rentFor(z, '2'), n = RATES.termYears * 12;
    var k = monthsBetween({ y: 2022, m: 4 }, NOW), balNow = bal(600000, RATES.defaultRate, n, k), left = n - k;
    var saving = pay(balNow, RATES.followOnRate, left) - pay(balNow, RATES.bestRate, left);
    var last = z.sales.filter(function (x) { return x[1] === '2'; })[0] || z.sales[0], lv = valuation(z, last[1], last[2], {});
    var inside = last[3] >= lv.low && last[3] <= lv.high;
    var loan = 0.8 * v.likely, p = pay(loan, RATES.defaultRate, n);
    var T = [
      ['Priya', 'Sold her 2 BHK in Zahra Apartments', 'Three brokers gave me three different prices. PropWorth gave me a range, and my flat sold for ' + aed(last[3]) + ', ' + (inside ? 'right inside it.' : 'very close to it.'), '#f6dbe6', '#b0527c'],
      ['Omar', 'Owner with a home loan, Town Square', 'My fixed rate was about to end and I had no idea. I switched banks in time and now pay ' + aed(saving) + ' less every month.', '#dbe7f6', '#4a6fa5'],
      ['Elena', 'Lets out a 2 BHK in Zahra Apartments', 'I kept renewing my tenant at the old rent. New leases in my own building were paying ' + aed(rr.nw - rr.renew) + ' a year more.', '#e1f0da', '#5d8a4a'],
      ['Rahul', 'Bought the flat he was renting', 'We were paying ' + aed(rr.all / 12) + ' a month in rent. Buying the same flat costs us ' + aed(p) + ', and part of that is ours now.', '#f6ecd9', '#a5813f']
    ];
    var h = '<div class="proof"><h3>What owners and renters say</h3><div class="car" id="car">';
    T.forEach(function (t) {
      h += '<div class="slide"><p class="quote">&ldquo;' + t[2] + '&rdquo;</p><div class="who">' + face(t[3], t[4]) + '<span><b>' + t[0] + '</b><small>' + t[1] + '</small></span></div></div>';
    });
    h += '</div><div class="dots" id="dots">' + T.map(function (t, i) { return '<i' + (i === 0 ? ' class="on"' : '') + '></i>'; }).join('') + '</div>';
    return h + '<p class="muted small" style="text-align:center">Illustrative stories, built on real Town Square sale and lease figures.</p></div>';
  }
  function soldLine(b) {
    var x = b.sales[0];
    return x ? '<p class="muted small" style="margin:10px 2px 0">' + b.n + ' homes sold here in 2026. Latest: ' + bhk(x[1]) + ', ' + aed(x[3]) + ', ' + dateLabel(x[0]) + '.</p>' : '';
  }
  function scrHome() { return homeTop() + proofHtml(); }
  function homeTop() {
    var st = hstate(), b = st.b ? bld(st.b) : null, rent = st.mode === 'rent';
    var h = '<div class="seg"><button class="' + (rent ? '' : 'on') + '" data-act="hmode" data-v="own">I own</button><button class="' + (rent ? 'on' : '') + '" data-act="hmode" data-v="rent">I rent</button></div>';
    h += '<h1>' + (rent ? 'Could you own the home you rent?' : 'What is your home worth?') + '</h1>';
    h += '<div class="search"><input type="search" id="q" value="' + (b ? esc(b.name) : '') + '" placeholder="Community or building" autocomplete="off" aria-label="Community or building"></div>';
    h += '<div id="sug"></div>';
    if (!b) return h + '<p class="muted small" style="margin-top:10px">Town Square, Dubai. Try "Zahra" or "Noor".</p>';
    h += soldLine(b);
    h += '<h3 style="margin-top:18px">Home type</h3><div class="chips">' + b.types.map(function (t) { return '<button class="chip' + (st.beds === t.beds ? ' on' : '') + '" data-act="hbeds" data-v="' + t.beds + '">' + bhk(t.beds) + '</button>'; }).join('') + '</div>';
    if (!st.beds) return h;
    var ht = b.types.filter(function (t) { return t.beds === st.beds; })[0] || b.types[0];
    h += '<h3>Size</h3><div class="chips">' + ht.sizes.map(function (z) { return '<button class="chip' + (st.size === z ? ' on' : '') + '" data-act="hsize" data-v="' + z + '">' + num(z) + ' sq ft</button>'; }).join('') + '<button class="chip' + (st.size === 'custom' ? ' on' : '') + '" data-act="hsize" data-v="custom">Custom</button></div>';
    if (st.size === 'custom') h += '<input type="number" inputmode="numeric" class="custom" data-bind="h.csize" value="' + (st.csize || '') + '" placeholder="Size in sq ft, as on your title deed">';
    if (!st.size || (st.size === 'custom' && !(st.csize >= 150))) return h;
    if (!rent) {
      var d = st.done || (st.done = {}), opt = ' <span class="opt">Optional</span>';
      h += '<h3>Parking' + opt + '</h3>' + chips('parking', d.parking ? S.adj.parking : '', [[0, 'None'], [1, '1 space'], [2, '2 spaces'], ['custom', 'Custom']]);
      if (d.parking && S.adj.parking === 'custom') h += customBox('parking', 'For example: 2 covered spaces side by side');
      if (d.parking) {
        h += '<h3>Balcony or terrace' + opt + '</h3>' + chips('balc', d.balc ? (S.adj.balc || 'std') : '', [['std', 'Standard'], ['large', 'Large'], ['custom', 'Custom']]);
        if (d.balc && S.adj.balc === 'custom') h += customBox('balcony', 'For example: wraparound terrace with a garden');
      }
      if (d.parking && d.balc) {
        h += '<h3>View' + opt + '</h3>' + chips('view', d.view ? S.adj.view : '', [['open', 'Open or park'], ['street', 'Street'], ['blocked', 'Blocked'], ['custom', 'Custom']]);
        if (d.view && S.adj.view === 'custom') h += customBox('view', 'For example: pool view from the living room');
      }
      if (d.parking && d.balc && d.view) h += elseBox();
    }
    h += '<button class="btn" data-act="hgo">' + (rent ? 'See if I could own it' : 'See my home\'s value') + '</button>';
    h += '<button class="btn ghost" data-act="hgo" data-to="' + (rent ? 'rentfind' : 'let') + '">' + (rent ? 'Find a home to rent' : 'Rent it out') + '</button>';
    return h;
  }
  function draftFor(b) {
    if (!S.draft || S.draft.b !== b.id) {
      var t = b.types.filter(function (x) { return x.beds === S.beds; })[0] || b.types[Math.min(1, b.types.length - 1)];
      S.draft = { b: b.id, beds: t.beds, size: t.sizes[Math.floor(t.sizes.length / 2)], other: '' };
    }
    return S.draft;
  }
  function scrBuilding(id) {
    var b = bld(id);
    if (S.b !== b.id || S.fromHome) {
      var t = b.types.filter(function (x) { return x.beds === '2'; })[0] || b.types[Math.min(1, b.types.length - 1)], sz = t.sizes[Math.floor(t.sizes.length / 2)];
      if (S.cur >= 0) { stash(); if (S.homes.length < 3) { S.cur = -1; S.unit = ''; } }
      setHome(b.id, t.beds, sz); S.ui = {};
    }
    S.fromHome = false;
    try { history.replaceState(null, '', location.pathname + location.search + '#/value'); } catch (e) {}
    return scrValue();
  }
  function scrValue() {
    var b = bld(S.b), v = val(), k = key(b, S.beds), hh = hist(b, S.beds), delta = v.yours - v.likely;
    var opts = '';
    b.types.forEach(function (t) { t.sizes.forEach(function (sz) { opts += '<option value="' + t.beds + '|' + sz + '"' + (t.beds === S.beds && sz === S.size ? ' selected' : '') + '>' + bhk(t.beds) + ' · ' + num(sz) + ' sq ft</option>'; }); });
    if (opts.indexOf(' selected') < 0) opts = '<option value="' + S.beds + '|' + S.size + '" selected>' + bhk(S.beds) + ' · ' + num(S.size) + ' sq ft (your size)</option>' + opts;
    var h = '<h1>' + esc(b.name) + '</h1><label class="f">Your home<select data-bind="rt">' + opts + '</select></label>';
    h += '<div class="card hero"><h3>Worth about</h3><div class="huge">' + aed(v.yours) + '</div>';
    h += '<p>Likely range <b>' + aed(v.low) + ' to ' + aed(v.high) + '</b></p>' + rangeBar(v, true);
    h += (v.conf === 'High' ? '<p style="margin-top:10px"><span class="badge High">High confidence</span> <span class="muted small">' + v.confWhy + '.</span></p>' : '<p class="muted small" style="margin-top:10px">Based on ' + (v.psf.src === 'building' ? 'recent sales of this home type in this building' : 'Town Square sales of this home type') + '.</p>') + '</div>';

    var rrA = rentFor(b, S.beds), lmA = D.meta.lastFullMonth || 11;
    var mmA = COM.monthly[k] && COM.monthly[k]['2025'][lmA - 1] >= 5 ? COM.monthly[k] : COM.monthly.all, yoyA = mmA['2026'][lmA - 1] / mmA['2025'][lmA - 1] - 1;
    var dirA = hh.length >= 2 ? hh[hh.length - 1][1] / hh[hh.length - 2][1] - 1 : 0, acts = [];
    acts.push(['#/yours', 'Check your home loan', Math.round(COM.loanShare * 100) + '% of buyers in Town Square borrow. See how much of this home is yours, and whether another bank would save you money.']);
    acts.push(['#/post', 'Sell it', 'Homes like yours are selling ' + Math.abs(Math.round(yoyA * 100)) + '% ' + (yoyA < 0 ? 'slower' : 'faster') + ' than a year ago, and prices are ' + (Math.abs(dirA) < 0.01 ? 'flat' : (dirA > 0 ? 'up ' : 'down ') + Math.abs(dirA * 100).toFixed(0) + '%') + ' since mid-year. See what you would walk away with.']);
    var actH = '<h3 style="margin-top:6px">What you can do now</h3><div class="list acts">' + acts.map(function (a) { return '<a href="' + a[0] + '"><span><b>' + a[1] + '</b><small>' + a[2] + '</small></span><i>&#8250;</i></a>'; }).join('') + '</div><p class="muted small" style="margin:-2px 2px 14px">From this month\'s sale and lease records. <a class="linkish" href="#/let">Or rent it out</a></p>';
    var sameS = b.sales.filter(function (x) { return x[1] === S.beds; }), listS = (sameS.length >= 3 ? sameS : b.sales).slice(0, 3);
    if (listS.length) {
      h += '<div class="card sold"><h3>Recently sold in this building</h3>';
      listS.forEach(function (x) { h += '<div class="sale"><span>' + bhk(x[1]) + ' · ' + num(x[2]) + ' sq ft</span><b>' + aed(x[3]) + '</b><small>' + dateLabel(x[0]) + '</small><small style="text-align:right">AED ' + num(x[3] / x[2]) + ' per sq ft</small></div>'; });
      h += '<p class="muted small" style="margin-top:8px">Registered with Dubai Land Department.</p></div>';
    }
    h += '<div class="card ask"><h2>Does your home have something special?</h2><p class="muted">Two homes in one building can differ by 10 to 15%. Tap what applies or describe it, and the value adjusts.</p>' + hintChips() + elseBox() + '<button class="btn ghost" data-act="reread">Update my value</button>' + readRows() + '</div>';
    var tot = 0, adj = detailsHtml(b);
    adj += '<div class="row"><span>Typical home like this</span><b>' + aed(v.likely) + '</b></div>';
    v.adjs.forEach(function (x) { tot += x[0]; adj += '<div class="row"><span class="muted">' + x[1] + (x[2] ? ' <span class="small">(from your words)</span>' : '') + '</span>' + pctCtl(x) + '</div>'; });
    var tn = tagNames();
    if (tn.length) adj += '<div class="row"><span class="muted">' + tn.join(', ') + '<br><span class="small">Does not change the value. Shown first to buyers who ask for it.</span></span><b>Noted</b></div>';
    adj += '<div class="row"><span>Your home</span><b>' + aed(v.yours) + '</b></div>';
    if (Math.abs(v.likely * (1 + tot) - v.yours) > 1) adj += '<p class="muted small">Details can move the value by up to 15%. Beyond that, an agent needs to see it.</p>';
    var moreOpen = S.ui && S.ui.more;
    adj += '<button class="morelink" data-act="fold" data-v="more">' + (moreOpen ? '&#8722; Fewer details' : '+ More details') + '</button>';
    if (moreOpen) adj += moreDetails(v);
    h += fold('adj', 'Adjust for my home', Math.abs(delta) > 500 ? (delta > 0 ? '+' : '- ') + aed(Math.abs(delta)) : 'View, parking, balcony', adj);

    var how = legend(v) + '<p class="muted small" style="margin-top:10px">Three ways of valuing a home, each weighted by how close it came to real sale prices in this community.</p>';
    var yrs = v.likely / v.rent.all, a1 = v.psf.q1 * S.size / v.rent.all, a2 = v.psf.q3 * S.size / v.rent.all;
    how += '<div class="row" style="margin-top:10px"><span>This home costs</span><b>' + yrs.toFixed(1) + ' years of its rent</b></div>';
    how += '<div class="row"><span>Similar homes cost</span><b>' + a1.toFixed(1) + ' to ' + a2.toFixed(1) + ' years</b></div>';
    if (hh.length >= 3) {
      var chg = hh[hh.length - 1][1] / hh[hh.length - 3][1] - 1;
      how += '<div class="row"><span>In 12 months, if the last 12 repeat<br><span class="muted small">' + homeLabel(b, S.beds) + 's here moved ' + (chg >= 0 ? '+' : '') + (chg * 100).toFixed(1) + '% in the last 12 months</span></span><b>' + aed(v.low * (1 + chg)) + ' to ' + aed(v.high * (1 + chg)) + '</b></div>';
    }
    how += '<p class="muted small" style="margin-top:10px">In the second half of 2026 this method landed within 10% of the real sale price for ' + CAL.accuracyWithin10 + '% of Town Square homes. The typical miss was ' + CAL.typicalMiss + '%.</p>';
    how += '<p class="muted small">An estimate, not an official valuation. Banks and government use accredited valuers.</p>';
    h += fold('how', 'How we worked it out', '', how);

    h += actH;
    h += '<a class="btn" href="#/yours">See what is yours</a>';
    return h;
  }
  function scrYours() {
    var o = ensureOwn(), b = bld(S.b), y, h;
    h = '<h1>What is yours?</h1><p class="muted">' + homeLine() + '</p><div class="card">';
    h += '<div class="two"><label class="f">Bought in<select data-bind="own.y">';
    for (y = 2021; y <= 2026; y++) h += '<option value="' + y + '"' + (o.y === y ? ' selected' : '') + '>' + y + '</option>';
    h += '</select></label><label class="f">&nbsp;<select data-bind="own.h"><option value="1"' + (o.h === 1 ? ' selected' : '') + '>First half</option><option value="2"' + (o.h === 2 ? ' selected' : '') + '>Second half</option></select></label></div>';
    h += '<label class="f">Price paid (AED)<span class="h">Typical for a ' + homeLabel(b, S.beds) + ' here at that time: ' + aed(typicalPrice(b, S.beds, o.y, o.h)) + '</span><input type="number" inputmode="numeric" data-bind="own.price" value="' + Math.round(o.price) + '"></label>';
    h += '<h3>Home loan</h3><div class="chips"><button class="chip' + (o.hasLoan ? ' on' : '') + '" data-act="loan" data-v="1">Yes</button><button class="chip' + (!o.hasLoan ? ' on' : '') + '" data-act="loan" data-v="0">No loan</button></div>';
    if (o.hasLoan) {
      h += '<label class="f">Loan taken (AED)<span class="h">Most buyers here borrow 80% of the price</span><input type="number" inputmode="numeric" data-bind="own.loan" value="' + Math.round(o.loan) + '"></label>';
      h += '<label class="f">Interest rate (% a year)<input type="number" step="0.01" inputmode="decimal" data-bind="own.rate" value="' + o.rate + '"></label>';
      h += '<div class="two"><label class="f">Rate fixed until<select data-bind="own.fixM">' + MON.map(function (m, i) { return '<option value="' + (i + 1) + '"' + (o.fixM === i + 1 ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label>';
      h += '<label class="f">&nbsp;<select data-bind="own.fixY">';
      for (y = 2026; y <= 2032; y++) h += '<option value="' + y + '"' + (o.fixY === y ? ' selected' : '') + '>' + y + '</option>';
      h += '</select></label></div>';
    }
    h += '<h3>Who lives there</h3><div class="chips"><button class="chip' + (!o.lets ? ' on' : '') + '" data-act="lets" data-v="0">I live there</button><button class="chip' + (o.lets ? ' on' : '') + '" data-act="lets" data-v="1">Someone else lives here and pays me rent</button></div>';
    if (o.lets) h += '<label class="f">Rent you receive (AED a year)<input type="number" inputmode="numeric" data-bind="own.rentIn" value="' + Math.round(o.rentIn) + '"></label>';
    h += '</div><a class="btn" href="#/statement">Show my statement</a>';
    return h;
  }
  function ownCalc() {
    var o = ensureOwn(), b = bld(S.b), v = val(), r = v.rent;
    var bought = { y: o.y, m: o.h === 1 ? 4 : 10 };
    var k = Math.max(0, monthsBetween(bought, NOW)), n = RATES.termYears * 12;
    var c = { o: o, b: b, v: v, r: r, value: v.yours, k: k, left: Math.max(1, n - k) };
    if (o.hasLoan && o.loan > 0) {
      c.payment = pay(o.loan, o.rate, n);
      var prev = bal(o.loan, o.rate, n, Math.max(0, k - 1));
      c.interest = prev * o.rate / 1200; c.principal = c.payment - c.interest;
      c.balance = bal(o.loan, o.rate, n, k);
    } else { c.payment = 0; c.interest = 0; c.principal = 0; c.balance = 0; }
    c.share = c.value - c.balance; c.sharePct = clamp(c.share / c.value, 0, 1);
    c.fixLeft = monthsBetween(NOW, { y: o.fixY, m: o.fixM });
    return c;
  }
  function backLabel(x) { return x === Infinity ? 'Never' : x < 1 ? 'Under 1 month' : Math.ceil(x) + ' months'; }
  // Every opportunity carries the same three figures: gap, cost to act, months to pay back
  function opportunities(c) {
    var o = c.o, n = c.left, list = [], rr = c.r, settle = c.balance > 0 ? Math.min(0.01 * c.balance, 10000) : 0;
    if (o.hasLoan && c.balance > 0) {
      var cost = settle + 3150 + 0.0025 * c.balance, soon = c.fixLeft >= 0 && c.fixLeft <= 6;
      var base = soon ? pay(c.balance, RATES.followOnRate, n) : c.payment, np = pay(c.balance, RATES.bestRate, n), saving = base - np;
      list.push({ id: 'switch', title: soon ? 'Switch your loan before the fixed rate ends' : 'Switch your loan',
        gap: saving, gapLabel: saving > 1 ? aed(saving) + ' a month' : 'No gain', cost: cost, back: saving > 1 ? cost / saving : Infinity,
        rows: soon ? [['Your fixed rate ends in', c.fixLeft === 0 ? 'This month' : c.fixLeft + (c.fixLeft === 1 ? ' month' : ' months')], ['Payment now', aed(c.payment)], ['Payment after, at a typical follow-on rate of ' + RATES.followOnRate + '%', aed(base)], ['Payment at a typical best rate of ' + RATES.bestRate + '%', aed(np)]]
          : [['Your rate', o.rate + '%'], ['A typical best rate today', RATES.bestRate + '%'], ['Payment now', aed(c.payment)], ['Payment after switching', aed(np)]],
        note: 'Rates shown are examples. The cost covers the bank\'s settlement fee, a new valuation and loan registration.', cta: ['Get a switch quote', '#/handoff/loan'] });
    }
    if (o.lets) {
      var below = (rr.all - o.rentIn) / rr.all, band = below <= 0.10 ? 0 : below <= 0.20 ? 5 : below <= 0.30 ? 10 : below <= 0.40 ? 15 : 20;
      var room = Math.max(0, Math.min(rr.nw - o.rentIn, o.rentIn * band / 100));
      list.push({ id: 'rent', title: 'Raise the rent at renewal', gap: room / 12, gapLabel: room > 0 ? aed(room) + ' a year' : 'No gain', cost: 220, back: room > 0 ? 220 / (room / 12) : Infinity,
        rows: [['You receive', aed(o.rentIn) + ' a year'], ['Typical rent for this home', aed(rr.all) + ' a year'], ['New leases pay', aed(rr.nw) + ' a year'], ['The rent rule allows', band === 0 ? 'No increase' : 'Up to ' + band + '% more']],
        note: band === 0 ? 'Your rent is within 10% of the typical rent, so the rule allows no increase.' : 'You must tell the tenant 90 days before the lease ends. The cost is the lease registration fee.', cta: null });
    }
    var sellCost = 0.021 * c.value + settle;
    if (c.b.kind === 'flat' && !o.lets && COM.medianPrice['th|3'] && COM.rent['th|3']) {
      var target = COM.medianPrice['th|3'], bc = buyCosts(target), gain = COM.rent['th|3'].all - rr.all;
      var fees = sellCost + bc.total - 0.2 * target, cash = c.share - sellCost, short = bc.total - cash;
      list.push({ id: 'next', title: 'Move up to a 3-bed townhouse', side: short <= 0 ? 'In reach' : aed(short) + ' short',
        gap: gain / 12, gapLabel: aed(gain) + ' a year', cost: fees, back: gain > 0 ? fees / (gain / 12) : Infinity,
        rows: [['Typical 3-bed townhouse here', aed(target)], ['It rents for', aed(COM.rent['th|3'].all) + ' a year'], ['Cash needed to buy it', aed(bc.total)], ['Your cash after selling this home', aed(cash)], [short <= 0 ? 'In reach, with to spare' : 'Still short by', aed(Math.abs(short))]],
        note: 'The gap is the extra home you would live in, measured by what it rents for. The cost is the fees on both deals, not the deposit.', cta: ['Plan the move with an agent', '#/handoff/moveup'] });
    }
    var gm = o.lets ? c.interest - o.rentIn / 12 : c.interest - rr.all / 12;
    list.push({ id: 'sell', title: 'Sell this home', gap: gm, gapLabel: gm > 1 ? aed(gm) + ' a month' : 'No gain', cost: sellCost, back: gm > 1 ? sellCost / gm : Infinity,
      rows: [['Cash you would take out', aed(c.share - sellCost)], o.lets ? ['Rent you would give up', aed(o.rentIn / 12) + ' a month'] : ['Renting the same home costs', aed(rr.all / 12) + ' a month'], ['Interest you would stop paying', aed(c.interest) + ' a month']],
      note: gm > 1 ? 'The cost is the agent fee and any loan settlement fee.' : (o.lets ? 'You would give up more rent than the interest you save.' : 'Owning costs you less each month than renting the same home.'), cta: ['Sell this home', '#/post'] });
    list.forEach(function (x) { x.worth = x.gap > 1 && x.back <= 24; });
    list.sort(function (a, z) { return (z.worth - a.worth) || (a.back - z.back); });
    return list;
  }
  function oppBody(x, withCta) {
    var h = '<div class="figs"><div><span>Gap</span><b>' + x.gapLabel + '</b></div><div><span>Cost to act</span><b>' + aed(x.cost) + '</b></div><div><span>Pays back in</span><b>' + backLabel(x.back) + '</b></div></div>';
    h += '<details class="sums"><summary>See the sums</summary>';
    x.rows.forEach(function (r) { h += '<div class="row"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; });
    h += '<p class="muted small" style="margin-top:8px">' + x.note + '</p></details>';
    if (withCta && x.cta) h += '<a class="btn" href="' + x.cta[1] + '">' + x.cta[0] + '</a>';
    return h;
  }
  function scrStatement() {
    var c = ownCalc(), o = c.o, b = c.b, k = key(b, S.beds), h, lm = D.meta.lastFullMonth;
    stash();
    h = '<h1>Your home, ' + MONTHS[NOW.m - 1] + ' ' + NOW.y + '</h1><p class="muted">' + homeLine() + '</p>';
    h += '<div class="card dark"><h3>This month</h3>';
    if (o.lets) {
      var got = o.rentIn / 12, mk = c.r.nw / 12;
      h += '<div class="big">' + aed(got) + ' rent received</div>';
      h += '<div class="row"><span>New leases in ' + (c.r.src === 'this building' ? 'your building' : 'Town Square') + ' pay</span><b>' + aed(mk) + ' a month</b></div>';
      h += '<div class="row"><span>Your yearly return on the home</span><b>' + (o.rentIn / c.value * 100).toFixed(1) + '%</b></div>';
      if (c.payment) h += '<div class="row"><span>Loan payment</span><b>' + aed(c.payment) + '</b></div><div class="row"><span>Left after the loan</span><b>' + aed(got - c.payment) + '</b></div>';
    } else if (c.payment) {
      h += '<div class="big">' + aed(c.principal) + ' became yours</div>';
      h += '<div class="row"><span>Your loan payment</span><b>' + aed(c.payment) + '</b></div>';
      h += '<div class="row"><span>Went to the bank as interest</span><b>' + aed(c.interest) + '</b></div>';
      h += '<div class="row"><span>A tenant would pay for this home</span><b>' + aed(c.r.all / 12) + ' a month</b></div>';
    } else {
      h += '<div class="big">Owning saved you about ' + aed(c.r.all / 12) + '</div><p class="muted">That is what a tenant pays each month for a home like yours.</p>';
    }
    h += '</div>';

    h += '<div class="card"><h3>What is yours</h3><div class="big">' + aed(c.share) + '</div>';
    h += '<div class="sharebar"><i style="width:' + (c.sharePct * 100).toFixed(1) + '%"></i></div>';
    h += '<div class="keyline"><span><b>Yours ' + pct(c.sharePct) + '</b></span><span class="muted">' + (c.balance > 0 ? 'Bank ' + aed(c.balance) : 'No loan') + '</span></div>';
    h += '<div class="row" style="margin-top:8px"><span>Home value<br><span class="muted small">Likely range ' + aed(c.v.low) + ' to ' + aed(c.v.high) + '</span></span><b>' + aed(c.value) + '</b></div>';
    h += '<div class="row"><span>You paid, in ' + (o.h === 1 ? 'early ' : 'late ') + o.y + '</span><b>' + aed(o.price) + '</b></div></div>';

    var ops = opportunities(c), best = ops[0] && ops[0].worth ? ops[0] : null, al = S.alert || (S.alert = { on: false, amt: 500 });
    h += '<div class="card tint"><h3>Worth doing this month</h3>';
    if (best) h += '<div class="mid">' + best.title + '</div>' + oppBody(best, true);
    else h += '<div class="mid">Nothing worth doing this month</div><p class="muted">None of these pays for itself within two years.</p>';
    ops.forEach(function (x) {
      if (x === best) return;
      h += '<details class="opp' + (x.worth ? '' : ' grey') + '"><summary><span>' + x.title + '</span><b>' + (x.side || (x.back === Infinity ? 'No gain' : 'Pays back in ' + backLabel(x.back))) + '</b></summary>' + oppBody(x, x.worth) + '</details>';
    });
    h += '<div class="alertrow"><span>Tell me when one of these is worth more than AED</span><input type="number" inputmode="numeric" data-bind="alert.amt" value="' + al.amt + '" aria-label="Amount a month"><span>a month</span><button class="chip' + (al.on ? ' on' : '') + '" data-act="alert">' + (al.on ? 'On' : 'Off') + '</button></div>';
    h += '</div>';

    var full = (COM.monthlyFull[k] || COM.monthlyFull.all)[lm - 1];
    var mm = COM.monthly[k] && COM.monthly[k]['2025'][lm - 1] >= 5 ? COM.monthly[k] : COM.monthly.all;
    var yoy = mm['2026'][lm - 1] / mm['2025'][lm - 1] - 1;
    var hh = hist(b, S.beds), dir = hh.length >= 2 ? hh[hh.length - 1][1] / hh[hh.length - 2][1] - 1 : 0;
    var hKeep = h; h = '';
    h += '<div class="row"><span>' + homeLabel(b, S.beds) + 's sold in ' + MONTHS[lm - 1] + '<br><span class="muted small">' + (mm === COM.monthly.all ? 'All Town Square homes' : 'Homes like yours') + ' against ' + MONTHS[lm - 1] + ' last year</span></span><b>' + full + ' <span class="' + (yoy >= 0 ? 'up' : 'down') + '">(' + (yoy >= 0 ? 'up ' : 'down ') + Math.abs(Math.round(yoy * 100)) + '%)</span></b></div>';
    h += '<div class="row"><span>Prices since mid-year</span><b class="' + (dir >= 0.01 ? 'up' : dir <= -0.01 ? 'down' : '') + '">' + (Math.abs(dir) < 0.01 ? 'Flat' : (dir > 0 ? 'Up ' : 'Down ') + Math.abs(dir * 100).toFixed(0) + '%') + '</b></div>';
    h += '<div class="row"><span>Rent on a new lease<br><span class="muted small">Renewals pay ' + aed(c.r.renew) + ' a year</span></span><b>' + aed(c.r.nw) + ' a year</b></div>';
    h += '<div class="row"><span>Buyers here who use a home loan</span><b>' + Math.round(COM.loanShare * 100) + '%</b></div>';
    h = hKeep + fold('town', 'Town Square now', (yoy >= 0 ? 'Sales up ' : 'Sales down ') + Math.abs(Math.round(yoy * 100)) + '%', h);

    var drop = S.safety.drop, up = S.safety.rateUp;
    var sv = c.value * (1 - drop / 100) - c.balance;
    var hKeep2 = h; h = '<p class="muted">See what a change would do.</p><div class="chips">';
    [[0, 'Prices as now'], [10, 'Prices down 10%'], [20, 'Prices down 20%']].forEach(function (x) { h += '<button class="chip' + (drop === x[0] ? ' on' : '') + '" data-act="drop" data-v="' + x[0] + '">' + x[1] + '</button>'; });
    if (c.payment) h += '<button class="chip' + (up ? ' on' : '') + '" data-act="rateup">Rate up 1 point</button>';
    h += '</div><div class="row"><span>Your share would be</span><b class="' + (sv < 0 ? 'down' : '') + '">' + aed(sv) + '</b></div>';
    if (c.payment) h += '<div class="row"><span>Your payment would be</span><b>' + aed(up ? pay(c.balance, o.rate + 1, c.left) : c.payment) + '</b></div>';
    if (sv < 0) h += '<p class="down small" style="margin-top:8px">You would owe more than the home is worth.</p>';
    h = hKeep2 + fold('safety', 'Safety check', 'If prices fall', h);

    h += '<div class="card"><h3>Buyers for your home</h3><div class="mid">' + buyersCount(c.value) + ' renters could afford a home like yours</div><p class="muted">They rent in Town Square and have the cash and income to buy at this price.</p><a class="btn ghost" href="#/post">Sell this home</a></div>';
    h += '<a class="btn ghost" href="#/let">Rent this home out</a>';
    h += '<a class="btn quiet" href="#/yours">Change my details</a>';
    return h;
  }
  function sharedList(kind) {
    var b = bld(S.b), v = val(), o, r, it = [], no = [];
    if (kind === 'loan') {
      var c = ownCalc(); o = c.o;
      it = ['Your home: ' + homeLine(), 'Likely value: ' + aed(v.low) + ' to ' + aed(v.high), 'Loan left: ' + aed(c.balance), 'Your rate: ' + o.rate + '%, fixed until ' + ymLabel({ y: o.fixY, m: o.fixM }), 'Your name and phone number'];
      no = ['What you paid for the home'];
    } else if (kind === 'let') {
      it = ['Your home: ' + homeLine(), 'Asking rent: ' + aed(S.letRent || rentFor(b, S.beds).nw) + ' a year', 'What you want: find a tenant', 'Your name and phone number'];
      no = ['Your loan', 'What you paid for the home'];
    } else if (kind === 'rentfind') {
      r = ensureRent();
      it = ['Looking for: a ' + bhk(S.beds) + ' to rent in Town Square', 'Budget: up to ' + aed(r.rent) + ' a year', 'Moving around: ' + ymLabel({ y: r.endY, m: r.endM }), 'Your name and phone number'];
      no = ['Your savings'];
    } else if (kind === 'preapprove' || kind === 'buy') {
      r = ensureRent();
      it = ['Looking for: a ' + homeLabel(b, S.beds) + ' in Town Square', 'Budget: up to ' + aed(Math.max(priceForCash(r.savings), v.likely)), 'Lease ends: ' + ymLabel({ y: r.endY, m: r.endM }), 'Your name and phone number'];
      if (kind === 'preapprove') it.splice(2, 0, 'Cash ready: ' + aed(r.savings));
      no = kind === 'buy' ? ['Your savings', 'The rent you pay'] : ['The rent you pay'];
    } else {
      it = ['Your home: ' + homeLine(), 'Likely value: ' + aed(v.low) + ' to ' + aed(v.high), kind === 'moveup' ? 'What you want: sell this home and buy a 3-bed townhouse' : 'What you want: sell this home', 'Your name and phone number'];
      no = ['Your loan', 'Your share of the home', 'What you paid'];
    }
    return '<h3>What will be shared</h3><ul class="plain">' + it.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul><h3>Not shared</h3><ul class="plain">' + no.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
  }
  function scrLet() {
    var b = bld(S.b), v = val(), rr = rentFor(b, S.beds);
    if (!S.letRent) S.letRent = Math.round(rr.nw / 1000) * 1000;
    var h = '<h1>Rent out your home</h1><p class="muted">' + homeLine() + '</p>';
    h += '<div class="card hero"><h3>Likely rent</h3><div class="huge">' + aed(rr.nw) + '</div><p>a year, about <b>' + aed(rr.nw / 12) + '</b> a month</p>';
    h += '<div class="row"><span>New leases in ' + rr.src + '</span><b>' + aed(rr.nw) + '</b></div><div class="row"><span>Renewals pay</span><b>' + aed(rr.renew) + '</b></div><div class="row"><span>Return on your home</span><b>' + (rr.nw / v.yours * 100).toFixed(1) + '% a year</b></div>';
    h += '<p class="muted small" style="margin-top:8px">From leases registered with Ejari. Before service charges.</p></div>';
    h += '<div class="card"><label class="f">Your asking rent <span class="h">AED a year</span><input type="number" inputmode="numeric" data-bind="letRent" value="' + S.letRent + '"></label>';
    var d = S.letRent / rr.nw - 1;
    h += '<p class="muted small">' + (Math.abs(d) < 0.03 ? 'In line with new leases here.' : d > 0 ? Math.round(d * 100) + '% above new leases here. It may take longer to let.' : Math.round(-d * 100) + '% below new leases here.') + '</p></div>';
    h += '<a class="btn" href="#/handoff/let">Find a tenant through an agent</a><a class="btn quiet" href="#/value">Back to my home</a>';
    return h;
  }
  function scrRentFind() {
    var b0 = bld(S.b), r = ensureRent(), list = [];
    D.buildings.forEach(function (b) {
      if (!b.types.some(function (t) { return t.beds === S.beds; })) return;
      var x = b.rent[S.beds]; if (!x || x.n < 3) return;
      list.push([b, x.new || x.all]);
    });
    list.sort(function (a, z) { return a[1] - z[1]; });
    var h = '<h1>Find a home to rent</h1><p class="muted">' + bhk(S.beds) + ' homes in Town Square, by what new leases pay.</p>';
    h += '<div class="card"><div class="row"><span>You pay now</span><b>' + aed(r.rent) + ' a year</b></div></div><div class="card">';
    if (!list.length) h += '<p class="muted">Not enough recent leases of this home type to compare.</p>';
    list.forEach(function (x) { var df = x[1] - r.rent; h += '<div class="sale"><span>' + esc(x[0].name) + (x[0].id === b0.id ? '<span class="tag">Yours</span>' : '') + '</span><b>' + aed(x[1]) + '</b><small>' + aed(x[1] / 12) + ' a month</small><small style="text-align:right">' + (Math.abs(df) < 1000 ? 'About the same' : df < 0 ? aed(-df) + ' less a year' : aed(df) + ' more a year') + '</small></div>'; });
    h += '<p class="muted small" style="margin-top:8px">From leases registered with Ejari in 2025 and 2026.</p></div>';
    h += '<a class="btn" href="#/handoff/rentfind">Ask an agent about homes to rent</a><a class="btn quiet" href="#/rent/result">Back</a>';
    return h;
  }
  function scrHandoff(kind) {
    var isLoan = kind === 'loan' || kind === 'preapprove', sent = S.sent[kind], h;
    var backTo = (kind === 'buy' || kind === 'preapprove') ? '#/rent/result' : kind === 'let' ? '#/let' : kind === 'rentfind' ? '#/rentfind' : '#/statement';
    if (isLoan) {
      h = '<h1>' + (kind === 'loan' ? 'Compare home loans' : 'Get approved for a loan') + '</h1>';
      if (sent) return h + '<div class="ok">Sent to Mortgage Finder. An adviser will call you within one working day.</div><a class="btn" href="' + backTo + '">Back</a>';
      h += '<div class="card"><div class="agent"><div class="avatar">MF</div><div><b>Mortgage Finder</b><br><span class="muted">Property Finder\'s home loan advisers</span></div></div>';
      h += '<div class="row"><span>Compares offers from UAE banks</span><b></b></div><div class="row"><span>Usually calls within one working day</span><b></b></div></div>';
      h += '<div class="card">' + sharedList(kind) + '</div>';
      h += '<button class="btn" data-act="send" data-k="' + kind + '">Send to Mortgage Finder</button><a class="btn quiet" href="' + backTo + '">Not now</a>';
      return h;
    }
    h = '<h1>' + (kind === 'buy' || kind === 'rentfind' ? 'An agent for your search' : 'An agent for your home') + '</h1>';
    if (sent) return h + '<div class="ok">Sent to ' + esc(sent) + '. They will contact you.</div><a class="btn" href="' + backTo + '">Back</a>';
    h += '<div class="card"><h3>We suggest</h3>' + agentCard(S.agentIdx) + '<p class="muted small" style="margin-top:8px">Chosen for deals closed in this building, not for advertising.</p></div>';
    h += '<div class="card">' + sharedList(kind) + '</div>';
    h += '<button class="btn" data-act="send" data-k="' + kind + '">Accept ' + agentFor(S.agentIdx).name.split(' ')[0] + '</button>';
    h += '<button class="btn ghost" data-act="nextagent">Choose another</button>';
    h += '<div class="card"><h3>Name your own agent</h3><label class="f">Agent name<input type="text" data-bind="ownName" value="' + esc(S.ownName) + '"></label><label class="f">Agent phone<input type="text" inputmode="tel" data-bind="ownPhone" value="' + esc(S.ownPhone) + '"></label><button class="btn quiet" data-act="sendown" data-k="' + kind + '">Send to my agent</button></div>';
    return h;
  }
  function monthLine(c) {
    if (c.o.lets) return aed(c.o.rentIn / 12) + ' rent received this month';
    if (c.payment) return aed(c.principal) + ' became yours this month';
    return 'Owning saved you about ' + aed(c.r.all / 12) + ' this month';
  }
  function demoHome(id, beds, own) {
    var b = bld(id), t = b.types.filter(function (x) { return x.beds === beds; })[0] || b.types[0];
    return { b: b.id, beds: t.beds, size: t.sizes[Math.floor(t.sizes.length / 2)], unit: '', adj: { floor: 'middle', view: 'street', parking: 1, cond: 'original', tenant: !!own.lets }, own: own };
  }
  function fillHomes() {
    var seen = {}, out = [];
    S.homes.forEach(function (x) { if (!seen[x.b]) { seen[x.b] = 1; out.push(x); } });
    S.homes = out; var ck = homeKey(S); S.cur = -1;
    if (S.own) S.homes.forEach(function (x, i) { if (homeKey(x) === ck) S.cur = i; });
    var have = {}; S.homes.forEach(function (x) { have[x.b] = 1; });
    var hb = bld('hayat-boulevard'), hr = rentFor(hb, '1');
    var D3 = [
      ['zahra-apartments', '2', { y: 2022, h: 1, price: 750000, priceEdited: true, hasLoan: true, loan: 600000, loanEdited: true, rate: RATES.defaultRate, fixY: 2027, fixM: 4, lets: false, rentIn: 72000 }],
      ['hayat-boulevard', '1', { y: 2023, h: 1, price: typicalPrice(hb, '1', 2023, 1), priceEdited: true, hasLoan: false, loan: 0, loanEdited: true, rate: RATES.defaultRate, fixY: 2028, fixM: 4, lets: true, rentIn: Math.round(hr.all * 0.8 / 1000) * 1000 }],
      ['noor-townhouses', '3', { y: 2021, h: 2, price: typicalPrice(bld('noor-townhouses'), '3', 2021, 2), priceEdited: true, hasLoan: false, loan: 0, loanEdited: true, rate: RATES.defaultRate, fixY: 2026, fixM: 10, lets: false, rentIn: 0 }]
    ];
    [D3[2], D3[1], D3[0]].forEach(function (d) { if (S.homes.length < 3 && !have[d[0]]) S.homes.push(demoHome(d[0], d[1], d[2])); });
  }
  function scrHomes() {
    stash(); fillHomes();
    var h = '<h1>My homes</h1>', cards = '', tShare = 0, tRent = 0, tPay = 0, tVal = 0, nAct = 0, acts = [], list = [], used = {}, tPaid = 0, holds = [];
    S.homes.forEach(function (hm, i) {
      withHome(hm, function () {
        var c = ownCalc(), ops = opportunities(c), open = ops[0] && ops[0].worth, one = '', pick = open ? ops[0] : null;
        if (pick && used[pick.id]) {
          var alt = ops.filter(function (x) { return x.id === 'rent' && !used.rent && x.worth; })[0];
          pick = alt || (!used.let && c.r && c.r.nw ? { id: 'let', title: 'Rent it out: new leases pay', gapLabel: aed(c.r.nw) + ' a year' } : (ops.filter(function (x) { return !used[x.id]; })[0] || pick));
        }
        if (pick) used[pick.id] = 1;
        var paid = +c.o.price || 0, gain = c.value - paid, sg = gain >= 0 ? '+' : '&minus;';
        tPaid += paid;
        var yrs = Math.max(0.5, 2026.95 - ((+c.o.y || 2026) + (c.o.h === 2 ? 0.75 : 0.25))), cagr = paid > 0 ? (Math.pow(c.value / paid, 1 / yrs) - 1) * 100 : 0;
        if (paid > 0) holds.push([paid, yrs]);
        tShare += c.share; tPay += c.payment; tVal += c.value; if (c.o.lets) tRent += c.o.rentIn / 12;
        if (open) { nAct++; acts.push([c.b.name, pick.title, pick.gapLabel]); }
        one += '<div class="card homecard' + (open ? ' act' : '') + '"><a class="hcmain" href="#/statement" data-act="openhome" data-i="' + i + '"><h2>' + esc(c.b.name) + '</h2>';
        one += '<p class="muted">' + bhk(S.beds) + ' · ' + num(S.size) + ' sq ft' + (S.unit ? ' · Unit ' + esc(S.unit) : '') + '</p>';
        one += '<div class="row"><span>Worth about</span><b>' + aed(c.value) + '</b></div>';
        one += '<div class="row"><span>Yours</span><b>' + (c.o.hasLoan ? aed(c.share) : 'All of it') + '</b></div>';
        if (paid > 0) one += '<div class="row"><span>Gain on ' + aed(paid) + ' paid' + (c.o.y ? ' in ' + c.o.y : '') + '</span><b class="' + (gain >= 0 ? 'up' : 'down') + '">' + sg + aed(Math.abs(gain)) + ' (' + sg + Math.abs(gain / paid * 100).toFixed(0) + '%)</b></div>';
        if (paid > 0) one += '<div class="row"><span>Return a year, compounded</span><b class="' + (cagr >= 0 ? 'up' : 'down') + '">' + (cagr >= 0 ? '+' : '&minus;') + Math.abs(cagr).toFixed(1) + '%</b></div>';
        one += '<div class="row"><span>' + (open ? '<span class="tag">Action</span> ' + pick.title : '<span class="tag none">No action</span> Nothing worth doing this month') + '</span><b>' + (open ? pick.gapLabel : '') + ' &#8250;</b></div></a><a class="btn ghost small hcsell" href="#/post" data-act="openhome" data-to="#/post" data-i="' + i + '">Sell this home</a></div>';
        list.push([open ? 0 : 1, one]);
      });
    });
    h += '<div class="card hero"><h3>All my homes</h3><div class="huge">' + aed(tVal) + '</div><p>' + S.homes.length + ' homes. <b>' + aed(tShare) + '</b> of it is yours.</p>';
    if (tPaid > 0) { var tg = tVal - tPaid, ts = tg >= 0 ? '+' : '&minus;'; h += '<div class="row"><span>Gain on the ' + aed(tPaid) + ' you paid</span><b>' + ts + aed(Math.abs(tg)) + ' (' + ts + Math.abs(tg / tPaid * 100).toFixed(0) + '%)</b></div>';
      var rl = -0.9, rh = 2; for (var it = 0; it < 40; it++) { var rm = (rl + rh) / 2, fv = 0; holds.forEach(function (x) { fv += x[0] * Math.pow(1 + rm, x[1]); }); if (fv < tVal) rl = rm; else rh = rm; }
      var tr = (rl + rh) / 2 * 100; h += '<div class="row"><span>Return a year, compounded</span><b>' + (tr >= 0 ? '+' : '&minus;') + Math.abs(tr).toFixed(1) + '%</b></div>'; }
    h += '<div class="row"><span>Actions open</span><b>' + nAct + ' of ' + S.homes.length + ' homes</b></div>';
    acts.forEach(function (x) { h += '<div class="row"><span>' + esc(x[0]) + ': ' + x[1] + '</span><b>' + x[2] + '</b></div>'; });
    h += '<div class="row"><span>Rent received each month</span><b>' + aed(tRent) + '</b></div><div class="row"><span>Loan payments each month</span><b>' + aed(tPay) + '</b></div></div>';
    list.sort(function (x, y) { return x[0] - y[0]; });
    h += list.map(function (x) { return x[1]; }).join('');
    if (S.homes.length < 3) h += '<button class="btn ghost" data-act="addhome">Add another home</button>';
    return h;
  }
  /* ---- post my home ---- */
  function ensurePost() { if (!S.post) S.post = { price: Math.round(val().yours / 1000) * 1000, how: null, done: null, m: 0, mc: 0 }; return S.post; }
  function postPrice(p) { var m = p.m === 'custom' ? (p.mc || 0) : (p.m || 0); return Math.round(val().yours * (1 + m / 100) / 1000) * 1000; }
  function priceWhere(p, v) {
    if (p < v.low) return 'Below the range by ' + ((v.low - p) / v.low * 100).toFixed(1) + '%';
    if (p > v.high) return 'Above the range by ' + ((p - v.high) / v.high * 100).toFixed(1) + '%';
    return 'Inside the range';
  }
  function walkAway(price) {
    var c = S.own ? ownCalc() : null, loan = c ? c.balance : 0, settle = loan > 0 ? Math.min(0.01 * loan, 10000) : 0;
    var agent = 0.021 * price, clear = 1000, net = price - agent - loan - settle - clear;
    var rows = [['Your price', aed(price)], ['Agent fee (2% plus VAT)', '- ' + aed(agent)]];
    if (loan > 0) { rows.push(['Loan you still owe', '- ' + aed(loan)]); rows.push(["Bank's settlement fee", '- ' + aed(settle)]); }
    rows.push(["Developer's clearance, about", '- ' + aed(clear)]);
    var h = '<div class="big">' + aed(net) + '</div>';
    rows.forEach(function (r) { h += '<div class="row"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; });
    h += '<p class="muted small">' + (S.own ? '' : 'Add your loan under "See what is yours" to take it off here. ') + 'Unpaid service charges and the final utility bill also come off.</p>';
    return h;
  }
  function scrPost() {
    var p = ensurePost(), v = val(), b = bld(S.b), lo = Math.round(v.low * 0.85 / 1000) * 1000, hi = Math.round(v.high * 1.2 / 1000) * 1000;
    var facts = [esc(b.name), BED[S.beds] + ', ' + num(S.size) + ' sq ft'];
    if (b.kind === 'flat') facts.push({ low: 'Low floor', middle: 'Middle floor', high: 'High floor' }[S.adj.floor]);
    var cc = S.adj.c || {};
    facts.push(S.adj.view === 'custom' ? esc(cc.view || 'View: as described to the agent') : { open: 'Open or park view', street: 'Street view', blocked: 'Blocked view' }[S.adj.view]);
    facts.push(S.adj.parking === 'custom' ? esc(cc.parking || 'Parking: as described to the agent') : ['No parking space', 'One parking space', 'Two parking spaces'][+S.adj.parking]);
    if (S.adj.balc === 'custom' && cc.balcony) facts.push(esc(cc.balcony));
    facts.push(S.adj.cond === 'upgraded' ? 'Upgraded inside' : 'Original inside');
    facts.push(S.adj.tenant ? 'A tenant lives there' : 'Empty on transfer');
    EXTRAS.forEach(function (x) { if ((S.adj.extras || {})[x[0]]) facts.push(x[1]); });
    tagNames().forEach(function (x) { facts.push(x); });
    if (S.adj.note) facts.push(esc(S.adj.note));
    var h = '<h1>Your price</h1><p class="muted">' + homeLine() + '</p><div class="card">';
    p.price = postPrice(p);
    h += '<h3>Asking price</h3><div class="big" id="pp">' + aed(p.price) + '</div><p><b id="pw">' + priceWhere(p.price, v) + '</b> <span class="muted">· our estimate ' + aed(v.yours) + ', likely range ' + aed(v.low) + ' to ' + aed(v.high) + '</span></p>';
    h += '<h3 style="margin-top:14px">Add a margin</h3><div class="chips">' + [[0, 'None'], [3, '+3%'], [5, '+5%'], [10, '+10%'], ['custom', 'Custom']].map(function (o) { return '<button class="chip' + (String(p.m || 0) === String(o[0]) ? ' on' : '') + '" data-act="margin" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
    if (p.m === 'custom') h += '<input type="number" inputmode="decimal" class="custom" data-bind="post.mc" value="' + (p.mc || '') + '" placeholder="Your margin in %, for example 7">';
    h += '<p class="muted small">Private to you. Buyers see the asking price, not your margin or our estimate of your home.</p></div>';
    var tk = key(b, S.beds), tlm = D.meta.lastFullMonth || 11;
    var tmm = COM.monthly[tk] && COM.monthly[tk]['2025'][tlm - 1] >= 5 ? COM.monthly[tk] : COM.monthly.all;
    var tyoy = tmm['2026'][tlm - 1] / tmm['2025'][tlm - 1] - 1, thh = hist(b, S.beds), tdir = thh.length >= 2 ? thh[thh.length - 1][1] / thh[thh.length - 2][1] - 1 : 0;
    var slow = tyoy < -0.15, family = b.kind === 'th' || S.beds === '3' || S.beds === '4' || +S.beds >= 3;
    h += '<div class="card"><h3>Is now a good time?</h3>';
    h += '<div class="row"><span>Homes like yours selling, against a year ago</span><b class="' + (tyoy >= 0 ? 'up' : 'down') + '">' + (tyoy >= 0 ? 'Up ' : 'Down ') + Math.abs(Math.round(tyoy * 100)) + '%</b></div>';
    h += '<div class="row"><span>Prices since mid-year</span><b class="' + (tdir >= 0.01 ? 'up' : tdir <= -0.01 ? 'down' : '') + '">' + (Math.abs(tdir) < 0.01 ? 'Flat' : (tdir > 0 ? 'Up ' : 'Down ') + Math.abs(tdir * 100).toFixed(0) + '%') + '</b></div>';
    h += '<p class="muted small">' + (slow ? 'Fewer buyers than last year. A price inside the range matters more than usual, and waiting is a fair choice if you are not in a hurry.' : 'Buyers are about as active as last year.') + (family ? ' Family homes in Dubai sell most from June to August.' : '') + '</p></div>';
    h += '<div class="card"><h3>What you would walk away with</h3><div id="wa">' + walkAway(p.price) + '</div></div>';
    facts.unshift('Asking price ' + aed(p.price));
    h += '<div class="card"><h3>What buyers will see</h3><ul class="plain">' + facts.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul><a class="linkish" href="#/value">Change these details</a></div>';
    return h + '<a class="btn" href="#/post/how">Next</a>';
  }
  function scrPostHow() {
    var p = ensurePost(), h = '<h1>How do you want to sell?</h1>';
    h += '<div class="card"><h2>Only show it to ready buyers</h2><p class="muted">Not public. ' + buyersCount(p.price) + ' renters in Town Square could afford it at ' + aed(p.price) + '.</p><button class="btn" data-act="post" data-how="ready">Show it to ready buyers</button></div>';
    h += '<div class="card"><h2>List it with the suggested agent</h2>' + agentCard(S.agentIdx) + '<div style="margin-top:10px">' + sharedList('sell') + '</div><button class="btn" data-act="post" data-how="agent">List with ' + agentFor(S.agentIdx).name.split(' ')[0] + '</button></div>';
    h += '<div class="card"><h2>List it with my own agent</h2><label class="f">Agent name<input type="text" data-bind="ownName" value="' + esc(S.ownName) + '"></label><label class="f">Agent phone<input type="text" inputmode="tel" data-bind="ownPhone" value="' + esc(S.ownPhone) + '"></label><button class="btn ghost" data-act="post" data-how="own">Send to my agent</button></div>';
    h += '<p class="muted small">Dubai allows up to three agents to advertise one home, each with your approval in the Dubai REST app.</p>';
    return h;
  }
  function scrPostDone() {
    var p = ensurePost(), msg = p.done || 'Posted. We will tell you when a buyer is ready.';
    return '<h1>Done</h1><div class="ok">' + esc(msg) + '</div>' + (p.how && p.how !== 'ready' ? '<p>Next: approve the agent\'s request in Dubai REST.</p>' : '') + '<div class="card"><div class="row"><span>Your price</span><b>' + aed(p.price) + '</b></div><div class="row"><span>Home</span><b>' + BED[S.beds] + ', ' + num(S.size) + ' sq ft</b></div></div><a class="btn" href="#/statement">Back to my statement</a>';
  }
  /* ---- renter ---- */
  function scrRent() {
    var r = ensureRent(), b = bld(S.b), h, y;
    h = '<h1>The home you rent</h1><div class="card">';
    h += '<label class="f">Building<select data-bind="rb">' + D.buildings.map(function (x) { return '<option value="' + x.id + '"' + (x.id === S.b ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>';
    h += '<label class="f">Home<select data-bind="rt">';
    b.types.forEach(function (t) { t.sizes.forEach(function (sz) { h += '<option value="' + t.beds + '|' + sz + '"' + (t.beds === S.beds && sz === S.size ? ' selected' : '') + '>' + BED[t.beds] + ', ' + num(sz) + ' sq ft</option>'; }); });
    h += '</select></label>';
    h += '<label class="f">Rent you pay (AED a year)<span class="h">Typical for this home: ' + aed(rentFor(b, S.beds).all) + '</span><input type="number" inputmode="numeric" data-bind="rent.rent" value="' + Math.round(r.rent) + '"></label>';
    h += '<div class="two"><label class="f">Lease ends<select data-bind="rent.endM">' + MON.map(function (m, i) { return '<option value="' + (i + 1) + '"' + (r.endM === i + 1 ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label><label class="f">&nbsp;<select data-bind="rent.endY">';
    for (y = 2027; y <= 2028; y++) h += '<option value="' + y + '"' + (r.endY === y ? ' selected' : '') + '>' + y + '</option>';
    h += '</select></label></div>';
    h += '<label class="f">Savings so far (AED)<input type="number" inputmode="numeric" data-bind="rent.savings" value="' + Math.round(r.savings) + '"></label>';
    h += '<label class="f">You save each month (AED)<input type="number" inputmode="numeric" data-bind="rent.perMonth" value="' + Math.round(r.perMonth) + '"></label>';
    return h + '</div><a class="btn" href="#/rent/result">See what I can do</a>';
  }
  function reachList(budget) {
    var rows = [];
    D.buildings.forEach(function (b) {
      b.sales.forEach(function (s) {
        if (s[3] <= budget) { var typ = b.psfYear && b.psfYear[s[1]]; rows.push({ b: b, s: s, below: typ ? (s[3] / s[2]) <= 0.9 * typ : false }); }
      });
    });
    rows.sort(function (a, z) { return (z.below - a.below) || (a.s[0] < z.s[0] ? 1 : -1); });
    return rows;
  }
  function lowestSale() { var m = null; D.buildings.forEach(function (b) { b.sales.forEach(function (s) { if (!m || s[3] < m) m = s[3]; }); }); return m; }
  function extraCashHtml(agreed, bank) {
    var extra = Math.max(0, agreed - bank);
    return extra > 0 ? 'The bank lends against ' + aed(bank) + ', so you would bring <b>' + aed(extra) + '</b> more in cash.' : 'At this price the bank valuation is likely to cover it. No extra cash.';
  }
  function scrRentResult() {
    var r = ensureRent(), b = bld(S.b), v = valuation(b, S.beds, S.size, {}), h;
    var price = v.likely, loan = 0.8 * price, n = RATES.termYears * 12, p = pay(loan, RATES.defaultRate, n), mine = p - loan * RATES.defaultRate / 1200;
    var cost = buyCosts(price), gap = cost.total - r.savings, months = gap > 0 ? (r.perMonth > 0 ? Math.ceil(gap / r.perMonth) : null) : 0;
    h = '<h1>Could you own it?</h1><p class="muted">' + homeLine() + '</p>';
    h += '<div class="card hero"><h3>The home you rent is worth about</h3><div class="huge">' + aed(v.likely) + '</div><p>Likely range <b>' + aed(v.low) + ' to ' + aed(v.high) + '</b></p>' + rangeBar(v, false) + '</div>';

    h += '<div class="card dark"><h3>Each month</h3><div class="row"><span>Rent you pay</span><b>' + aed(r.rent / 12) + '</b></div><div class="row"><span>Loan payment if you owned it<br><span class="muted small">80% loan at ' + RATES.defaultRate + '%, an example rate</span></span><b>' + aed(p) + '</b></div><div class="row"><span>Of that, would become yours</span><b>' + aed(mine) + '</b></div><p class="muted small" style="margin-top:8px">Owners also pay service charges, which renters do not.</p></div>';

    h += '<div class="card"><h3>Cash you need</h3><div class="big">' + aed(cost.total) + '</div>';
    cost.rows.forEach(function (x) { h += '<div class="row"><span>' + x[0] + '</span><b>' + aed(x[1]) + '</b></div>'; });
    h += '<div class="row"><span>You have</span><b>' + aed(r.savings) + '</b></div>';
    h += '<div class="row"><span><b>' + (gap > 0 ? 'Still to save' : 'You have enough') + '</b></span><b>' + (gap > 0 ? aed(gap) : '') + '</b></div>';
    if (gap > 0) h += '<p style="margin-top:8px">' + (months ? 'At ' + aed(r.perMonth) + ' a month you are <b>' + months + ' months</b> away, around ' + ymLabel(addMonths(NOW, months)) + '.' : 'Add a monthly saving to see when you get there.') + '</p>';
    h += '</div>';
    h += '<div class="card tint"><h3>First home in Dubai?</h3><p class="small" style="margin:0">You may qualify for the First-Time Home Buyer Programme (residents aged 18 or over who do not own a home here). Check with Dubai Land Department.</p></div>';

    var rr = rentFor(b, S.beds), below = (rr.all - r.rent) / rr.all, band = below <= 0.10 ? 0 : below <= 0.20 ? 5 : below <= 0.30 ? 10 : below <= 0.40 ? 15 : 20;
    h += '<div class="card"><h3>Is my renewal fair?</h3><div class="mid">' + (band === 0 ? 'Your landlord cannot raise the rent' : 'Your landlord can ask for up to ' + band + '% more') + '</div>';
    h += '<div class="row"><span>You pay</span><b>' + aed(r.rent) + ' a year</b></div><div class="row"><span>Typical for this home in ' + rr.src + '</span><b>' + aed(rr.all) + '</b></div><div class="row"><span>Renewals pay</span><b>' + aed(rr.renew) + '</b></div><div class="row"><span>New leases pay</span><b>' + aed(rr.nw) + '</b></div>';
    if (band > 0) h += '<div class="row"><span>Most they can ask for</span><b>' + aed(r.rent * (1 + band / 100)) + ' a year</b></div>';
    h += '<p class="muted small" style="margin-top:8px">Dubai\'s rent rule allows an increase only when rent is more than 10% below the typical rent, and they must tell you 90 days before the lease ends.</p></div>';

    var budget = priceForCash(r.savings), list = reachList(budget);
    var hk1 = h; h = '<div class="mid">Your savings buy up to ' + aed(budget) + '</div>';
    if (!list.length) h += '<p class="muted">Nothing sold in Town Square this year at that price. The lowest sale was ' + aed(lowestSale()) + '.</p>';
    else {
      h += '<p class="muted">' + list.length + ' homes sold in Town Square this year at or under that price.</p>';
      list.slice(0, 6).forEach(function (x) { h += '<div class="sale"><span>' + esc(x.b.name) + ' · ' + BED[x.s[1]] + (x.below ? '<span class="tag">Sold below typical</span>' : '') + '</span><b>' + aed(x.s[3]) + '</b><small>' + dateLabel(x.s[0]) + ' · ' + num(x.s[2]) + ' sq ft</small><small></small></div>'; });
    }
    h = hk1 + fold('reach', 'Homes in reach today', list.length + ' sold this year', h);

    var bank = v.methods[0].v, agreed = r.agreed || Math.round(bank * 1.07 / 10000) * 10000;
    h += fold('bank', 'Before you agree a price', 'Bank value ' + aed(bank), '<p>A bank is likely to value this home near <b>' + aed(bank) + '</b>, what similar homes sold for.</p><label class="f">If you agree (AED)<input type="number" inputmode="numeric" id="agreed" data-bank="' + Math.round(bank) + '" value="' + agreed + '"></label><p id="extra">' + extraCashHtml(agreed, bank) + '</p>');

    var end = { y: r.endY, m: r.endM };
    var steps = [[-6, 'Get approved for a loan, so you know your limit'], [-4, 'View homes and compare each price with its range'], [-3, 'Tell your landlord whether you will renew, and agree a price'], [-1, 'Transfer the home and collect the keys'], [0, 'Lease ends. Move in.']];
    h += fold('plan', 'A plan timed to your lease', 'Ends ' + ymLabel(end), '<ul class="steps">' + steps.map(function (s) { return '<li><b>' + ymLabel(addMonths(end, s[0])) + '</b><span>' + s[1] + '</span></li>'; }).join('') + '</ul>');

    h += '<a class="btn ghost" href="#/rentfind">Find another home to rent</a>';
    h += '<a class="btn" href="#/handoff/buy">Talk to an agent who knows Town Square</a><a class="btn ghost" href="#/handoff/preapprove">Get approved for a loan</a>';
    h += '<p style="text-align:center;margin-top:6px"><button class="linkish" data-act="bought">I have bought. Start my statement.</button></p>';
    return h;
  }

  /* ---------- router ---------- */
  function route() { var h = location.hash.replace(/^#\/?/, ''); return h.split('/').filter(Boolean); }
  function render(keepScroll) {
    var r = route(), y = window.scrollY, html;
    if (!r.length) html = scrHome();
    else if (r[0] === 'b') html = scrBuilding(r[1]);
    else if (r[0] === 'value') html = scrValue();
    else if (r[0] === 'yours') html = scrYours();
    else if (r[0] === 'statement') html = scrStatement();
    else if (r[0] === 'homes') html = scrHomes();
    else if (r[0] === 'handoff') html = scrHandoff(r[1] || 'sell');
    else if (r[0] === 'post') html = r[1] === 'how' ? scrPostHow() : r[1] === 'done' ? scrPostDone() : scrPost();
    else if (r[0] === 'rent') html = r[1] === 'result' ? scrRentResult() : scrRent();
    else if (r[0] === 'let') html = scrLet();
    else if (r[0] === 'rentfind') html = scrRentFind();
    else html = scrHome();
    app.innerHTML = html;
    backBtn.hidden = !r.length;
    var ml = document.getElementById('myhomes'), wl = document.getElementById('where');
    if (ml && ml.style) { ml.hidden = r[0] === 'homes'; if (wl) wl.hidden = !ml.hidden; }
    save();
    window.scrollTo(0, keepScroll ? y : 0);
  }
  function setPath(path, v) {
    var p = path.split('.'), o = S, i;
    for (i = 0; i < p.length - 1; i++) o = o[p[i]];
    o[p[p.length - 1]] = v;
  }

  app.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]'); if (!t) return;
    var a = t.getAttribute('data-act'), v = t.getAttribute('data-v'), o;
    if (a === 'pick') {
      var pb = t.getAttribute('data-b'), pbeds = t.getAttribute('data-beds'), psz = +t.getAttribute('data-size');
      if (S.cur >= 0 && (pb !== S.b || pbeds !== S.beds || psz !== S.size)) { stash(); if (S.homes.length < 3) { S.cur = -1; S.unit = ''; } }
      setHome(pb, pbeds, psz); save(); location.hash = '#/value'; return;
    }
    if (a === 'openhome') { e.preventDefault(); stash(); var hi = +t.getAttribute('data-i'), hm = S.homes[hi]; HOME_KEYS.forEach(function (k2) { S[k2] = JSON.parse(JSON.stringify(hm[k2])); }); S.cur = hi; S.post = null; S.sent = {}; save(); var to = t.getAttribute('data-to') || '#/statement'; if (location.hash === to) render(false); else location.hash = to; return; }
    if (a === 'addhome') { S.h = null; stash(); S.cur = -1; S.own = null; S.post = null; S.unit = ''; S.sent = {}; S.adj = { floor: 'middle', view: 'street', parking: 1, cond: 'original', tenant: false }; save(); location.hash = '#/'; return; }
    if (a === 'hmode') { hstate().mode = v; render(true); return; }
    if (a === 'hpick') { var hs = hstate(); hs.b = v; hs.beds = null; hs.size = null; hs.csize = 0; hs.done = {}; render(true); return; }
    if (a === 'hbeds') { var hb = hstate(), hbt = bld(hb.b).types.filter(function (x) { return x.beds === v; })[0]; hb.beds = v; hb.size = null; hb.csize = 0; render(true); return; }
    if (a === 'hsize') { hstate().size = v === 'custom' ? 'custom' : +v; render(true); return; }
    if (a === 'reread') { render(true); return; }
    if (a === 'hint') { var nt = S.adj.note || ''; if (nt.toLowerCase().indexOf(v.toLowerCase()) >= 0) { nt = nt.replace(new RegExp('(, )?' + v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').replace(/^, /, ''); } else { nt = nt ? nt + ', ' + v : v; } S.adj.note = nt; S.post = null; render(true); return; }
    if (a === 'pct') { var pk = t.getAttribute('data-k'), pcur = adjList(bld(S.b), S.adj).filter(function (x) { return x[1] === pk; })[0]; if (pcur) { S.adj.over = S.adj.over || {}; S.adj.over[pk] = Math.round(clamp(pcur[0] + (+t.getAttribute('data-d')) / 100, -0.10, 0.10) * 1000) / 1000; S.post = null; render(true); } return; }
    if (a === 'margin') { var mp = ensurePost(); mp.m = v === 'custom' ? 'custom' : +v; mp.price = postPrice(mp); render(true); return; }
    if (a === 'hmore') { hstate().more = !hstate().more; render(true); return; }
    if (a === 'extraset') { S.adj.extras = S.adj.extras || {}; S.adj.extras[v] = t.getAttribute('data-on') === '1'; S.post = null; render(true); return; }
    if (a === 'hgo') {
      var gs = hstate(), gb = bld(gs.b), gt = gb.types.filter(function (x) { return x.beds === gs.beds; })[0] || gb.types[0], gsz = gs.size === 'custom' ? (gs.csize >= 150 ? Math.round(gs.csize) : gt.sizes[Math.floor(gt.sizes.length / 2)]) : (gs.size || gt.sizes[Math.floor(gt.sizes.length / 2)]);
      var gto = t.getAttribute('data-to');
      if (gs.mode === 'rent') { setHome(gb.id, gt.beds, gsz); S.rent = null; save(); location.hash = gto === 'rentfind' ? '#/rentfind' : '#/rent'; return; }
      if (S.cur >= 0) { stash(); if (S.homes.length < 3) { S.cur = -1; S.unit = ''; } }
      setHome(gb.id, gt.beds, gsz); S.ui = {}; S.letRent = 0; save(); location.hash = gto === 'let' ? '#/let' : '#/value'; return;
    }
    if (a === 'fold') { S.ui = S.ui || {}; S.ui[v] = !S.ui[v]; render(true); return; }
    if (a === 'extra' || a === 'tag') { var bag = a === 'extra' ? 'extras' : 'tags'; S.adj[bag] = S.adj[bag] || {}; S.adj[bag][v] = !S.adj[bag][v]; S.post = null; render(true); return; }
    if (a === 'dbeds') { var db = bld(S.draft.b), dt = db.types.filter(function (x) { return x.beds === v; })[0]; S.draft.beds = v; S.draft.size = dt.sizes[Math.floor(dt.sizes.length / 2)]; S.draft.other = ''; render(true); return; }
    if (a === 'dsize') { S.draft.size = +v; S.draft.other = ''; render(true); return; }
    if (a === 'adj') { var g = t.getAttribute('data-g'); if (!route().length) { var hd = hstate(); hd.done = hd.done || {}; hd.done[g] = true; } S.adj[g] = g === 'parking' ? (v === 'custom' ? 'custom' : +v) : g === 'tenant' ? v === '1' : v; if (g === 'balc') { S.adj.extras = S.adj.extras || {}; S.adj.extras.outdoor = v === 'large'; } S.post = null; render(true); return; }
    if (a === 'loan') { o = ensureOwn(); o.hasLoan = v === '1'; render(true); return; }
    if (a === 'lets') { o = ensureOwn(); o.lets = v === '1'; render(true); return; }
    if (a === 'drop') { S.safety.drop = +v; render(true); return; }
    if (a === 'rateup') { S.safety.rateUp = !S.safety.rateUp; render(true); return; }
    if (a === 'alert') { S.alert = S.alert || { on: false, amt: 500 }; S.alert.on = !S.alert.on; render(true); return; }
    if (a === 'nextagent') { S.agentIdx = (S.agentIdx + 1) % AGENTS.length; render(true); return; }
    if (a === 'send') { var k = t.getAttribute('data-k'); S.sent[k] = (k === 'loan' || k === 'preapprove') ? 'Mortgage Finder' : agentFor(S.agentIdx).name; render(false); return; }
    if (a === 'sendown') { S.sent[t.getAttribute('data-k')] = S.ownName || 'your agent'; render(false); return; }
    if (a === 'post') {
      var how = t.getAttribute('data-how'), p = ensurePost(); p.how = how;
      p.done = how === 'ready' ? 'Posted. We will tell you when a buyer is ready.' : how === 'agent' ? 'Sent to ' + agentFor(S.agentIdx).name + '.' : 'Sent to ' + (S.ownName || 'your agent') + '.';
      save(); location.hash = '#/post/done'; return;
    }
    if (a === 'bought') {
      var r = ensureRent(), bank = valuation(bld(S.b), S.beds, S.size, {}).methods[0].v, price = r.agreed || Math.round(bank * 1.07 / 10000) * 10000;
      S.own = { y: 2026, h: 2, price: price, priceEdited: true, hasLoan: true, loan: Math.round(0.8 * Math.min(price, bank)), loanEdited: true, rate: RATES.defaultRate, fixY: 2029, fixM: 12, lets: false, rentIn: rentFor(bld(S.b), S.beds).renew };
      save(); location.hash = '#/yours'; return;
    }
  });
  app.addEventListener('change', function (e) {
    var t = e.target, path = t.getAttribute('data-bind'); if (!path) return;
    var raw = t.value, o;
    if (path === 'rb') { var nb = bld(raw), ty = nb.types[Math.min(1, nb.types.length - 1)]; ty = nb.types.filter(function (x) { return x.beds === S.beds; })[0] || ty; setHome(nb.id, ty.beds, ty.sizes[Math.floor(ty.sizes.length / 2)]); render(true); return; }
    if (path === 'rt') { var pp = raw.split('|'); setHome(S.b, pp[0], +pp[1]); render(true); return; }
    if (path === 'unit' || path === 'ownName' || path === 'ownPhone') { S[path] = raw; save(); return; }
    if (path === 'adj.note') { S.adj.note = raw; S.post = null; render(true); return; }
    if (path.indexOf('adj.c.') === 0) { S.adj.c = S.adj.c || {}; S.adj.c[path.slice(6)] = raw; S.post = null; render(true); return; }
    if (path === 'post.mc') { var pm = ensurePost(); pm.mc = clamp(parseFloat(raw) || 0, -20, 30); pm.price = postPrice(pm); render(true); return; }
    if (path === 'h.csize') { hstate().csize = parseFloat(raw) || 0; render(true); return; }
    if (path === 'draft.other') { var dv = parseFloat(raw) || 0; S.draft.other = dv > 0 ? dv : ''; if (dv >= 150) S.draft.size = Math.round(dv); render(true); return; }
    var v = parseFloat(raw); if (isNaN(v)) v = 0;
    if (path === 'alert.amt') { S.alert = S.alert || { on: false, amt: 500 }; S.alert.amt = v; save(); return; }
    setPath(path, v);
    if (path === 'own.y' || path === 'own.h') {
      o = S.own;
      if (!o.priceEdited) o.price = typicalPrice(bld(S.b), S.beds, o.y, o.h);
      if (!o.loanEdited) o.loan = Math.round(0.8 * o.price);
      o.fixY = Math.max(2026, o.y + 5); o.fixM = o.h === 1 ? 4 : 10;
    }
    if (path === 'own.price') { o = S.own; o.priceEdited = true; if (!o.loanEdited) o.loan = Math.round(0.8 * o.price); }
    if (path === 'own.loan') S.own.loanEdited = true;
    render(true);
  });
  app.addEventListener('input', function (e) {
    var t = e.target, v;
    if (t.id === 'q') {
      document.getElementById('sug').innerHTML = sugHtml(t.value);
    } else if (t.id === 'agreed') {
      v = parseFloat(t.value) || 0; ensureRent().agreed = v; save();
      document.getElementById('extra').innerHTML = extraCashHtml(v, +t.getAttribute('data-bank'));
    } else if (t.id === 'pr') {
      v = +t.value; ensurePost().price = v; save();
      document.getElementById('pp').textContent = aed(v);
      document.getElementById('pw').textContent = priceWhere(v, val());
      var wa = document.getElementById('wa'); if (wa) wa.innerHTML = walkAway(v);
    }
  });
  backBtn.addEventListener('click', function () { if (history.length > 1) history.back(); else location.hash = '#/'; });
  window.addEventListener('hashchange', function () { render(false); });
  var carI = 0, carHold = 0;
  document.addEventListener('touchstart', function (e) { if (e.target.closest && e.target.closest('#car')) carHold = Date.now(); }, { passive: true });
  document.addEventListener('mousedown', function (e) { if (e.target.closest && e.target.closest('#car')) carHold = Date.now(); });
  setInterval(function () {
    var c = document.getElementById('car'); if (!c || Date.now() - carHold < 6000) return;
    var n = c.children.length; carI = (carI + 1) % n;
    c.scrollTo({ left: c.children[carI].offsetLeft - c.offsetLeft, behavior: 'smooth' });
    var d = document.getElementById('dots'); if (d) [].forEach.call(d.children, function (x, i) { x.className = i === carI ? 'on' : ''; });
  }, 3500);
  render(false);
})();
