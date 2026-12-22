/* The Grey · Option C "Storefront": intelligence (signals, heat map, rankings, rising), vendor pricing, vendor
   application (demo), about + plain-English policies, not-found. Boots the app at the end. */
(function () {
  'use strict';
  var G = window.Grey, GS = window.GS, F = G.fmt, esc = F.esc, IC = GS.icon, $ = GS.$, $$ = GS.$$;
  var D = G.data;

  /* ====================== INTELLIGENCE ====================== */
  function heatColor(a) {
    var stops = [[0, [243, 227, 194]], [0.35, [217, 168, 79]], [0.7, [180, 102, 30]], [1, [142, 47, 31]]];
    for (var i = 1; i < stops.length; i++) if (a <= stops[i][0]) {
      var t = (a - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]), A = stops[i - 1][1], B = stops[i][1];
      return 'rgb(' + A.map(function (x, k) { return Math.round(x + (B[k] - x) * t); }).join(',') + ')';
    }
    return 'rgb(142,47,31)';
  }
  function landPath() {
    var L = window.GS_LAND; if (!L) return '';
    var d = '', r = 2.7;
    L.rows.forEach(function (row, ri) {
      for (var ci = 0; ci < row.length; ci++) {
        var v = parseInt(row.charAt(ci), 16);
        for (var k = 0; k < 4; k++) if (v & (8 >> k)) { var x = (ci * 4 + k) * 10 + 5, y = ri * 10 + 5; d += 'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0'; }
      }
    });
    return d;
  }
  var LANDD = null;
  var ALIAS = { US: ['usa', 'america', 'the us', 'united states of america', 'the states'], GB: ['uk', 'britain', 'great britain', 'england'], AE: ['uae', 'emirates', 'dubai'], KR: ['korea'], NL: ['holland'] };
  function heatTokens(h) { return GS.spotTokens.apply(null, [h.code, h.country].concat(ALIAS[h.code] || [])); }
  function heatMap() {
    LANDD = LANDD || landPath();
    var H = D.heat.slice().sort(function (a, b) { return a.activity - b.activity; });
    var list = D.heat.slice().sort(function (a, b) { return b.activity - a.activity; }), top = list[0];
    var dots = H.map(function (h, i) {
      var x = (h.lng + 180) / 360 * 1440, y = (82.5 - h.lat) * 4, r = 7 + h.activity * 22, c = heatColor(h.activity);
      var rank = D.heat.slice().sort(function (a, b) { return b.activity - a.activity; }).indexOf(h);
      return '<g class="hot" tabindex="0" role="button" data-hc="' + esc(h.code) + '" data-spot="' + esc(heatTokens(h)) + '"' + (h === top ? ' data-luca-hot' : '') + ' aria-label="' + esc(h.country) + ': activity index ' + Math.round(h.activity * 100) + ', ' + h.vendors + ' vendors based here, ' + h.bids_won + ' bids won">' +
        (rank < 4 ? '<circle class="pulse" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + c + '" opacity=".5"/>' : '') +
        '<circle class="halo" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (r * 1.9).toFixed(1) + '" fill="' + c + '" opacity=".16"/>' +
        '<circle class="core" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + c + '" stroke="#fff" stroke-width="1.5"/></g>';
    }).join('');
    var says = 'Buyer activity by country over the last 30 days: bigger, darker bubbles mean busier. ' + list[0].country + ' leads, then ' + list[1].country + ' and ' + list[2].country + '. The values are illustrative.';
    return '<section class="heat" data-luca="heatmap" data-luca-figure="heatmap" data-luca-label="' + esc(says) + '" aria-labelledby="heat-h"><div class="sec-h" style="margin-bottom:10px"><div><h2 id="heat-h" style="font-size:24px">Buyer activity by country</h2><p>Searches, compares and bid requests over the last 30 days. Bubble size and colour show the activity index.</p></div><span class="illus">Illustrative values</span></div>' +
      '<div class="heat-wrap"><div><div class="map" data-map><svg viewBox="0 0 1440 560" role="group" aria-label="Dotted world map of buyer activity"><path class="land" d="' + LANDD + '"/>' + dots + '</svg><div class="maptip" data-tip role="status"></div></div>' +
      '<div class="legend"><span>Lower</span><span class="grad"></span><span>Higher activity</span><span style="margin-left:auto" class="tiny">Hover or tab through the bubbles</span></div></div>' +
      '<div class="hlist" role="list">' + list.map(function (h, i) {
        return '<button type="button" role="listitem" data-hc="' + esc(h.code) + '" data-spot="' + esc(heatTokens(h)) + '"' + (i === 0 ? ' data-luca-hot' : '') + '><span class="rk">' + (i + 1) + '</span><span><b>' + esc(h.country) + '</b></span><small>' + Math.round(h.activity * 100) + ' · ' + h.bids_won + ' won</small><span class="bar"><i style="width:' + Math.round(h.activity * 100) + '%"></i></span></button>';
      }).join('') + '</div></div></section>';
  }
  var RSORT = { score: ['Grey Score', function (a, b) { return b.grey_score - a.grey_score; }], price: ['Lowest $/mg', function (a, b) { return (a.min_price_mg || 99) - (b.min_price_mg || 99); }], purity: ['Avg purity', function (a, b) { return (b.avg_purity || 0) - (a.avg_purity || 0); }], ontime: ['On time', function (a, b) { return b.on_time_pct - a.on_time_pct || b.grey_score - a.grey_score; }] };
  var rsort = 'score';
  function rankSays() {
    var v = G.vendors().slice().sort(RSORT[rsort][1])[0];
    var lead = { score: v.name + ' leads with a Grey Score of ' + F.score(v.grey_score) + ' out of 10', price: v.name + ' is first, from ' + F.mg(v.min_price_mg), purity: v.name + ' is first, averaging ' + (v.avg_purity ? F.pct(v.avg_purity) : 'n/a') + ' purity', ontime: v.name + ' is first, ' + v.on_time_pct + '% on time' }[rsort];
    return 'The top 12 vendors, ranked by ' + RSORT[rsort][0].replace(/^Lowest \$\/mg$/, 'lowest price per milligram').replace(/^Avg purity$/, 'average purity').replace(/^On time$/, 'on-time dispatch') + '. ' + lead + '. Tap a column to re-rank.';
  }
  function rankTable() {
    var list = G.vendors().slice().sort(RSORT[rsort][1]).slice(0, 12);
    var th = function (k, label, cls) { return '<th scope="col"' + (cls ? ' class="' + cls + '"' : '') + '><button type="button" data-rsort="' + k + '" aria-pressed="' + (rsort === k) + '">' + label + (rsort === k ? ' \u2193' : '') + '</button></th>'; };
    return '<table class="rank"><thead><tr><th scope="col">#</th><th scope="col">Vendor</th>' + th('score', 'Score') + th('price', 'From $/mg', 'hide-s') + th('purity', 'Avg purity', 'hide-s') + th('ontime', 'On time') + '</tr></thead><tbody>' +
      list.map(function (v, i) {
        return '<tr data-luca="vendor:' + esc(v.slug) + '" data-spot="' + esc(GS.spotTokens(v.slug, v.name)) + '"' + (i === 0 ? ' data-luca-hot' : '') + '><td class="tiny">' + (i + 1) + '</td><td><a href="#/vendor/' + esc(v.slug) + '">' + esc(v.name) + '</a><div class="tiny">' + esc(v.region) + '</div></td><td>' + GS.score(v.grey_score, false) + '</td><td class="hide-s">' + F.mg(v.min_price_mg) + '</td><td class="hide-s">' + (v.avg_purity ? F.pct(v.avg_purity) : '—') + '</td><td>' + v.on_time_pct + '%</td></tr>';
      }).join('') + '</tbody></table>';
  }
  GS.route('intelligence', {
    title: 'Market intelligence',
    render: function () {
      var bigSig = D.signals.reduce(function (a, b) { return b.value > a.value ? b : a; });
      var sig = D.signals.map(function (s, i) {
        var up = s.dir === 'up';
        return '<div class="signal rv" data-spot="' + esc(GS.spotTokens('signal ' + i, String(i), s.label, s.label.split(' ')[0])) + '"' + (s === bigSig ? ' data-luca-hot' : '') + '><div class="v ' + s.dir + '">' + (up ? IC.up : IC.down) + '<span data-count-to="' + s.value + '" data-suf="%">' + s.value + '%</span></div><b>' + esc(s.label) + '</b><span>' + esc(s.sub.replace('Fresh lab results published', 'Fresh lab reports published')) + '</span></div>';
      }).join('');
      var sigSays = 'Market signals from the last 30 days. ' + D.signals.map(function (s) { return s.label + ' ' + (s.dir === 'up' ? 'up' : 'down') + ' ' + s.value + '%'; }).join(', ') + '. Shorter shipping is the good kind of down.';
      var trends = (D.trends || []).slice().sort(function (a, b) { return b.trend - a.trend; });
      var riseSays = trends.length ? 'Compounds rising fastest in buyer interest over the last 30 days. ' + trends[0].compound + ' leads, up ' + trends[0].trend + '%' + (trends[1] ? ', then ' + trends[1].compound + ', up ' + trends[1].trend + '%' : '') + '.' : 'Compounds rising fastest in buyer interest.';
      var rising = trends.map(function (t, i) {
        var c = G.compound(t.compound), s = GS.cstats(c);
        return '<a class="rise rv" href="#/compound/' + esc(c.slug) + '" data-luca="compound:' + esc(c.slug) + '" data-spot="' + esc(GS.spotTokens(c.slug, c.name)) + '"' + (i === 0 ? ' data-luca-hot' : '') + '><span class="th">' + GS.vial(c, '10mg', { label: '' }).replace('role="img"', 'aria-hidden="true"') + '</span><span><b>' + esc(c.name) + '</b><small>' + esc(c.category) + ' · from ' + F.mg(s.min) + ' · ' + GS.plural(s.vendors, 'vendor') + '</small></span><span class="up">+' + t.trend + '%</span></a>';
      }).join('');
      var cs = G.compounds().slice().sort(function (a, b) { return a.avg_price_mg - b.avg_price_mg; });
      var maxP = Math.max.apply(null, cs.map(function (c) { return c.max_price_mg; }));
      var wide = cs.reduce(function (a, b) { return (b.max_price_mg - b.min_price_mg) > (a.max_price_mg - a.min_price_mg) ? b : a; });
      // unmarked by a key, so Luca uses this both as its name ("Right here: …") and as its explanation: a noun phrase
      var spreadSays = 'the price spread per milligram, each bar running from a compound\u2019s lowest to highest listing with the average ticked; ' + wide.name + ' has the widest range, ' + F.mg(wide.min_price_mg).replace('/mg', '') + ' to ' + F.mg(wide.max_price_mg).replace('/mg', ' per milligram') + ', so comparing vendors pays most there';
      var spread = cs.map(function (c) {
        var l = c.min_price_mg / maxP * 100, w = (c.max_price_mg - c.min_price_mg) / maxP * 100, a = c.avg_price_mg / maxP * 100;
        return '<a href="#/compound/' + esc(c.slug) + '" data-luca="compound:' + esc(c.slug) + '" data-spot="' + esc(GS.spotTokens(c.slug, c.name)) + '"' + (c === wide ? ' data-luca-hot' : '') + ' aria-label="' + esc(c.name) + ': ' + F.mg(c.min_price_mg) + ' to ' + F.mg(c.max_price_mg) + ', average ' + F.mg(c.avg_price_mg) + '"><b>' + esc(c.name) + '</b><span class="rail"><span class="rng" style="left:' + l.toFixed(1) + '%;width:' + Math.max(1.2, w).toFixed(1) + '%"></span><span class="avg" style="left:' + a.toFixed(1) + '%"></span></span><small>' + F.usd(c.min_price_mg) + '–' + F.usd(c.max_price_mg) + '</small></a>';
      }).join('');
      return '<div class="wrap"><div class="page-h"><div class="kicker">Intelligence</div><h1>What the market is doing</h1><p class="lead">Signals, vendor rankings, rising compounds and where buyers are active. Built from listings, lab reports and bids on The Grey.</p></div>' +
        '<div class="signals" data-luca="signals" data-luca-figure="signals" data-luca-label="' + esc(sigSays) + '">' + sig + '</div>' +
        '<section class="blk">' + heatMap() + '</section>' +
        '<div class="two"><section aria-labelledby="rk-h" data-luca="rankings" data-luca-figure="rankings" data-luca-label="' + esc(rankSays()) + '"><div class="sec-h"><div><h2 id="rk-h" style="font-size:24px">Vendor rankings</h2><p>Top 12. Tap a column to re-rank.</p></div><a class="more" href="#/vendors">All vendors</a></div><div data-rank>' + rankTable() + '</div></section>' +
          '<section aria-labelledby="rs-h"><div class="sec-h"><div><h2 id="rs-h" style="font-size:24px">Rising compounds</h2><p>Search and profile views, last 30 days.</p></div></div><div class="rising" data-luca="rising" data-luca-figure="rising" data-luca-label="' + esc(riseSays) + '">' + rising + '</div>' +
          '<div class="panel" style="margin-top:14px"><h3 style="font-size:16px">Ask about the market</h3><div class="chips" style="margin-top:10px">' + ['Why is Retatrutide rising?', 'Top vendors by Grey Score', 'Cheapest Cagrilintide with a verified COA'].map(function (q) { return '<button type="button" class="pill" data-luca-ask="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + '</div></div></section></div>' +
        '<section class="blk"><div class="sec-h"><div><h2 style="font-size:24px">Price spread per mg</h2><p>Lowest to highest listing price for each compound; the dark tick is the average.</p></div></div><div class="panel" data-luca-figure="spread" data-luca-label="' + esc(spreadSays) + '"><div class="spread">' + spread + '</div></div></section></div>';
    },
    mount: function (root) {
      var map = $('[data-map]', root), tip = $('[data-tip]', root);
      function show(code) {
        var h = D.heat.filter(function (x) { return x.code === code; })[0]; if (!h) return;
        var g = map.querySelector('.hot[data-hc="' + code + '"]'), c = g.querySelector('.core'), mr = map.getBoundingClientRect(), cr = c.getBoundingClientRect();
        tip.innerHTML = '<b>' + esc(h.country) + '</b>Activity index ' + Math.round(h.activity * 100) + ' · ' + GS.plural(h.vendors, 'vendor') + ' based here<br>' + GS.plural(h.bids_won, 'bid') + ' won, last 30 days';
        // keep the tip on the map (it was clipped at the edges on phones, and on a phone it covered the card's own
        // heading): clamp sideways, flip below a dot near the top of the map
        var x = cr.left - mr.left + cr.width / 2, y = cr.top - mr.top, tw = tip.offsetWidth, th = tip.offsetHeight, mw = map.clientWidth;
        x = Math.max(tw / 2 + 4, Math.min(mw - tw / 2 - 4, x));
        var below = y - th - 14 < 0;
        tip.classList.toggle('below', below);
        tip.style.left = x + 'px'; tip.style.top = (below ? y + cr.height : y) + 'px';
        tip.classList.add('on');
        $$('[data-hc]', root).forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-hc') === code); });
      }
      function hide() { tip.classList.remove('on'); $$('[data-hc]', root).forEach(function (x) { x.classList.remove('on'); }); }
      // GreyPage.spotlight('heatmap', 'India'): the dot's tooltip opens and its row lights; it stays until cleared
      var spotCode = null;
      GS.spot('heatmap', { on: function (id, els) { var g = els.filter(function (e) { return e.hasAttribute('data-hc'); })[0]; spotCode = g ? g.getAttribute('data-hc') : null; if (spotCode) show(spotCode); }, off: function () { spotCode = null; hide(); } });
      var settle = function () { if (spotCode) show(spotCode); else hide(); };
      root.addEventListener('mouseover', function (e) { var g = e.target.closest('[data-hc]'); if (g) show(g.getAttribute('data-hc')); });
      root.addEventListener('mouseout', function (e) { var g = e.target.closest('[data-hc]'); if (g && !g.contains(e.relatedTarget)) settle(); });
      root.addEventListener('focusin', function (e) { var g = e.target.closest('[data-hc]'); if (g) show(g.getAttribute('data-hc')); });
      root.addEventListener('focusout', function (e) { if (e.target.closest('[data-hc]')) settle(); });
      root.addEventListener('click', function (e) {
        var g = e.target.closest('[data-hc]'); if (g) show(g.getAttribute('data-hc'));
        var s = e.target.closest('[data-rsort]'); if (s) { rsort = s.getAttribute('data-rsort'); GS.unspot('rankings'); $('[data-rank]', root).innerHTML = rankTable(); $('[data-luca="rankings"]', root).setAttribute('data-luca-label', rankSays()); var nb = $('[data-rsort="' + rsort + '"]', root); if (nb) nb.focus(); }
      });
      root.addEventListener('keydown', function (e) { var g = e.target.closest('.hot'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); show(g.getAttribute('data-hc')); } });
    },
    unmount: function () { GS.spot('heatmap', null); }
  });

  /* ====================== PRICING ====================== */
  var plan = D.meta.vendor_plan || { monthly: 2000, commission_pct: 15 };
  GS.route('pricing', {
    title: 'Vendor pricing',
    render: function () {
      var inc = ['Your storefront with unlimited listings and COAs', 'Grey Score, vendor badge and verified-COA marks', 'Every matching bid request, no placement auctions', 'Analytics: views, compares, bid win rate, price position', 'Luca recommends you when you are the honest best option', 'Disputes mediated by The Grey'];
      return '<div class="wrap"><div class="page-h"><div class="kicker">For vendors</div><h1>One plan. You pay more only when you win.</h1><p class="lead">' + F.usd0(plan.monthly) + ' a month for everything, plus ' + plan.commission_pct + '% commission on closed bids. No tiers, no paid placement: rankings come from evidence.</p></div>' +
        '<div class="two even" style="margin-top:8px"><div class="plan"><div class="kicker" style="color:#E2C27F">The Grey vendor plan</div><div class="price"><b>' + F.usd0(plan.monthly) + '</b><span>/ month</span></div><div class="plus">+ ' + plan.commission_pct + '% on closed bids</div>' +
          '<ul>' + inc.map(function (t) { return '<li>' + IC.check + '<span>' + esc(t) + '</span></li>'; }).join('') + '</ul>' +
          '<div class="formacts"><a class="btn light" href="#/apply" style="background:#fff;color:var(--ink)">Apply as a vendor ' + IC.arrow + '</a></div>' +
          '<p class="small" style="color:#9A958A">Proposed pricing shown for this concept. Today\u2019s staging site lists three tiers ($499, $1,500 and $3,000+ a month).</p></div>' +
        '<div class="panel calc" aria-labelledby="calc-h"><h2 id="calc-h">What would you pay?</h2>' +
          '<label for="cb-n"><span>Closed bids per month <output data-o="n">12</output></span><input type="range" id="cb-n" min="0" max="80" step="1" value="12" data-calc="n"></label>' +
          '<label for="cb-v"><span>Average closed bid <output data-o="v">$1,800</output></span><input type="range" id="cb-v" min="200" max="10000" step="100" value="1800" data-calc="v"></label>' +
          '<div class="out"><div><b data-o="com">$3,240</b><span>Commission (' + plan.commission_pct + '%)</span></div><div><b data-o="tot">$5,240</b><span>Total this month</span></div><div><b data-o="gmv">$21,600</b><span>Closed-bid sales</span></div><div><b data-o="eff">24.3%</b><span>Effective rate</span></div></div>' +
          '<p class="tiny">Commission applies to accepted bids only. Direct cart orders and listings are covered by the plan.</p></div></div>' +
        '<section class="blk"><h2 style="font-size:24px;margin-bottom:14px">Questions vendors ask</h2><div class="faq">' +
          faq('What counts as a closed bid?', 'A bid the buyer accepts. Declined, expired and cancelled bids cost nothing.') +
          faq('How do bid requests reach me?', 'Every request for a list you stock in full lands on your Vendor Desk. You have 24 hours to send your own offer: a lower price, a % off or free shipping, never above your listed prices. If the buyer declines, you get one chance at a better offer. If another vendor wins, you\u2019re told it was won by another vendor.') +
          faq('Can I pay for a better position?', 'No. Placement follows the Grey Score and the buyer\u2019s filters. Paid placement would undermine the reason buyers trust the rankings.') +
          faq('Do you take payments for me?', 'No. Buyers pay you directly using methods you accept. The Grey invoices your plan and commission monthly.') +
          faq('What do you need to approve a vendor?', 'Company details, a sample of current third-party COAs, fulfilment details and agreement to research-use listing standards: no human-use claims, no usage instructions and no brand-name medicines.') +
        '</div></section></div>';
      function faq(q, a) { return '<details><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>'; }
    },
    mount: function (root) {
      function calc() {
        var n = +$('[data-calc=n]', root).value, v = +$('[data-calc=v]', root).value, gmv = n * v, com = gmv * plan.commission_pct / 100, tot = plan.monthly + com;
        var o = function (k, t) { $('[data-o=' + k + ']', root).textContent = t; };
        o('n', n); o('v', F.usd0(v)); o('com', F.usd0(com)); o('tot', F.usd0(tot)); o('gmv', F.usd0(gmv)); o('eff', gmv ? (tot / gmv * 100).toFixed(1) + '%' : '—');
      }
      root.addEventListener('input', function (e) { if (e.target.matches('[data-calc]')) calc(); });
      calc();
    }
  });

  /* ====================== APPLY (demo) ====================== */
  var ap = { step: 1, done: null };
  function apd() { return G.store.get('c.apply', {}); }
  function setApd(d) { G.store.set('c.apply', d); }
  var LABS = ['Janoshik Analytical', 'Chromate Labs', 'MZ Biolabs', 'Peptide Test Labs', 'Vanguard Analytics', 'Colmaric Analyticals'];
  var PAYS = ['Bank wire', 'USDT', 'USDC', 'BTC'];
  GS.route('apply', {
    title: 'Apply as a vendor',
    render: function () {
      var d = apd();
      var bar = '<div class="steps">' + ['Company', 'Catalogue and testing', 'Fulfilment', 'Standards and submit'].map(function (s, i) { var n = i + 1; return '<span class="' + (ap.step > n ? 'done' : ap.step === n ? 'on' : '') + '"' + (ap.step === n ? ' aria-current="step"' : '') + '>' + n + ' · ' + s + '</span>'; }).join('') + '</div>';
      var inp = function (k, label, type, hint) { return '<div class="f"><label for="ap-' + k + '">' + label + '</label><input id="ap-' + k + '" data-ap="' + k + '" data-luca-noclick type="' + (type || 'text') + '" value="' + esc(d[k] || '') + '">' + (hint ? '<span class="hint">' + hint + '</span>' : '') + '</div>'; };
      var sel = function (k, label, opts) { return '<div class="f"><label for="ap-' + k + '">' + label + '</label><select id="ap-' + k + '" data-ap="' + k + '"' + (k === 'country' ? ' data-luca-noclick' : '') + '><option value="">Choose…</option>' + opts.map(function (o) { return '<option' + (d[k] === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></div>'; };
      var chk = function (k, v, label) { var on = (d[k] || []).indexOf(v) >= 0; return '<label class="check" style="padding:11px 12px"><input type="checkbox" data-apm="' + k + '" value="' + esc(v) + '"' + (on ? ' checked' : '') + '> <span>' + esc(label || v) + '</span></label>'; };
      var body;
      if (ap.done) {
        return '<div class="wrap"><div class="page-h"><div class="kicker">For vendors</div><h1>Application received</h1></div><div class="won" style="max-width:720px"><span class="chip ok seal-anim" style="justify-self:start">' + IC.check + ' Demo application ' + esc(ap.done) + '</span><h2>Thanks, ' + esc(d.company || 'vendor') + '.</h2><p class="small muted">Nothing was sent: this concept keeps your answers in this browser only. On the live site, The Grey reviews applications in 3 to 5 business days, books a short vetting call, checks a sample of your COAs with the issuing labs, and then switches on your storefront.</p><ol class="tl" style="margin-top:6px"><li class="done"><i class="dot">' + IC.check + '</i><div><b>Application received</b><span>Company, catalogue, fulfilment and standards on file.</span></div></li><li class="now"><i class="dot"></i><div><b>Document review</b><span>COAs checked with the issuing labs.</span></div></li><li><i class="dot"></i><div><b>Vetting call</b><span>20 minutes with The Grey\u2019s vendor team.</span></div></li><li><i class="dot"></i><div><b>Storefront live</b><span>Your listings, lab reports and Grey Score go public.</span></div></li></ol><div class="formacts"><a class="btn pri sm" href="#/pricing">Back to pricing</a><button type="button" class="btn ghost sm" data-ap-reset data-luca-noclick>Start another</button></div></div></div>';
      }
      if (ap.step === 1) body = '<div class="f2">' + inp('company', 'Company name') + inp('website', 'Website (optional)', 'url') + '</div><div class="f2">' + sel('country', 'Country of operation', G.countries()) + inp('contact', 'Contact name') + '</div>' + inp('email', 'Work email', 'email', 'Demo only: please don\u2019t enter real details.');
      else if (ap.step === 2) body = sel('catalogue', 'How many compounds will you list?', ['1 to 10', '11 to 25', '26 to 50', 'More than 50']) + '<div class="f"><label>Testing labs you use</label><div class="grid-2">' + LABS.map(function (l) { return chk('labs', l); }).join('') + chk('labs', 'Other', 'Another accredited lab') + '</div></div>' +
        '<label class="check" data-luca-noclick><input type="checkbox" data-apb="coaEvery" data-luca-noclick' + (d.coaEvery ? ' checked' : '') + '> <span>Every lot I list will have a current third-party COA, and I will post a new one when the lot changes.</span></label><div class="notice">You upload COAs after approval. This demo uploads nothing.</div>';
      else if (ap.step === 3) body = sel('dispatch', 'Typical dispatch time', ['Same day', '1 to 2 days', '3 to 5 days', '5 to 10 days']) + '<label class="toggle" style="padding:6px 0"><input type="checkbox" data-apb="worldwide"' + (d.worldwide ? ' checked' : '') + '> I ship worldwide</label>' +
        '<div class="f"><label>Payment methods you accept</label><div class="grid-2">' + PAYS.map(function (p) { return chk('pays', p); }).join('') + '</div><span class="hint">Shown on your storefront as \u201cAccepts\u201d. Buyers pay you directly.</span></div>';
      else body = '<p class="small muted">The Grey only lists research materials. Every vendor agrees to these standards.</p>' +
        '<label class="check" data-luca-noclick><input type="checkbox" data-apb="s1" data-luca-noclick' + (d.s1 ? ' checked' : '') + '> <span>My listings are for laboratory research only, with no human-use claims or usage instructions.</span></label>' +
        '<label class="check" data-luca-noclick><input type="checkbox" data-apb="s2" data-luca-noclick' + (d.s2 ? ' checked' : '') + '> <span>I will not list or reference FDA-approved brand-name medicines.</span></label>' +
        '<label class="check" data-luca-noclick><input type="checkbox" data-apb="s3" data-luca-noclick' + (d.s3 ? ' checked' : '') + '> <span>I accept the plan: ' + F.usd0(plan.monthly) + ' a month plus ' + plan.commission_pct + '% on closed bids.</span></label>' +
        '<div class="panel"><h3 style="font-size:16px">Summary</h3><dl class="spec" style="margin-top:8px"><dt>Company</dt><dd>' + esc(d.company || '—') + ' · ' + esc(d.country || '—') + '</dd><dt>Catalogue</dt><dd>' + esc(d.catalogue || '—') + '</dd><dt>Labs</dt><dd>' + esc((d.labs || []).join(', ') || '—') + '</dd><dt>Accepts</dt><dd>' + esc((d.pays || []).join(', ') || '—') + '</dd><dt>Dispatch</dt><dd>' + esc(d.dispatch || '—') + (d.worldwide ? ' · worldwide' : '') + '</dd></dl></div>';
      return '<div class="wrap"><div class="page-h"><div class="kicker">For vendors</div><h1>Apply to sell on The Grey</h1><p class="lead">Four short steps. Approval takes 3 to 5 business days on the live site. This demo sends nothing.</p></div>' + bar +
        '<div class="two"><form class="form panel" data-apform novalidate style="padding:20px">' + body +
        '<div class="formacts" data-luca-avoid>' + (ap.step > 1 ? '<button type="button" class="btn ghost" data-ap-back>Back</button>' : '') + '<button class="btn ' + (ap.step === 4 ? 'brass' : 'pri') + '" type="submit" data-luca-noclick>' + (ap.step === 4 ? 'Submit demo application' : 'Continue ' + IC.arrow) + '</button>' + (ap.step === 1 ? '<button type="button" class="btn quiet" data-ap-demo data-luca-noclick>Fill demo details</button>' : '') + '</div></form>' +
        '<aside class="sum sticky-col"><h3>What you get</h3><div class="r"><span>Plan</span><b>' + F.usd0(plan.monthly) + '/mo</b></div><div class="r"><span>Commission</span><b>' + plan.commission_pct + '% of closed bids</b></div><p class="small muted">Storefront, unlimited listings and COAs, Grey Score, every matching bid request and analytics.</p><a class="btn ghost sm" href="#/pricing">See pricing details</a></aside></div></div>';
    },
    mount: function (root) {
      root.addEventListener('input', function (e) { var f = e.target.closest('[data-ap]'); if (f) { var d = apd(); d[f.getAttribute('data-ap')] = f.value; setApd(d); } });
      root.addEventListener('change', function (e) {
        var t = e.target, d = apd();
        if (t.matches('[data-ap]')) { d[t.getAttribute('data-ap')] = t.value; }
        if (t.matches('[data-apb]')) { d[t.getAttribute('data-apb')] = t.checked; }
        if (t.matches('[data-apm]')) { var k = t.getAttribute('data-apm'), arr = d[k] || []; arr = arr.filter(function (x) { return x !== t.value; }); if (t.checked) arr.push(t.value); d[k] = arr; }
        setApd(d);
      });
      root.addEventListener('submit', function (e) {
        if (!e.target.matches('[data-apform]')) return; e.preventDefault();
        var d = apd(), need = { 1: [['company', 'your company name'], ['country', 'your country'], ['contact', 'a contact name'], ['email', 'a work email']], 2: [['catalogue', 'your catalogue size']], 3: [['dispatch', 'a dispatch time']] }[ap.step] || [];
        var miss = need.filter(function (n) { return !String(d[n[0]] || '').trim(); })[0];
        if (miss) { var el = $('#ap-' + miss[0], root); if (el) { el.focus(); el.setAttribute('aria-invalid', 'true'); } G.toast('Please add ' + miss[1], 'warn'); return; }
        if (ap.step === 2 && !(d.labs || []).length) { G.toast('Pick at least one testing lab', 'warn'); return; }
        if (ap.step === 2 && !d.coaEvery) { G.toast('Every listed lot needs a current COA', 'warn'); return; }
        if (ap.step === 3 && !(d.pays || []).length) { G.toast('Pick at least one payment method you accept', 'warn'); return; }
        if (ap.step === 4) { if (!(d.s1 && d.s2 && d.s3)) { G.toast('Please accept all three standards', 'warn'); return; } ap.done = 'APP-' + String(Date.now()).slice(-5); GS.refresh(); window.scrollTo(0, 0); return; }
        ap.step++; GS.refresh(); window.scrollTo(0, 0);
      });
      root.addEventListener('click', function (e) {
        if (e.target.closest('[data-ap-back]')) { ap.step = Math.max(1, ap.step - 1); GS.refresh(); }
        if (e.target.closest('[data-ap-demo]')) { setApd(Object.assign(apd(), { company: 'Example Peptide Co', country: 'Canada', contact: 'Alex Morgan', email: 'vendors@example.com', website: 'https://example.com' })); GS.refresh(); }
        if (e.target.closest('[data-ap-reset]')) { ap = { step: 1, done: null }; setApd({}); GS.refresh(); }
      });
    }
  });

  /* ====================== ABOUT + POLICIES ====================== */
  var POL = {
    about: ['About The Grey', '<div class="tldr"><b>In short:</b> The Grey is a marketplace and intelligence layer for research-peptide vendors. We verify vendors, check their lab reports and show you the evidence next to every price.</div>' +
      '<p>We built The Grey because trust in this market was broken. Pricing was opaque, COAs were inconsistent, and vendor reputation lived in scattered forums. We bring it into one place, backed by evidence instead of assumptions.</p>' +
      '<h2>What you can do here</h2><ul><li><b>Shop by compound.</b> Every vendor\u2019s offer on one page, priced per mg, with the lab report in each row.</li><li><b>Check the evidence.</b> Third-party HPLC reports, the testing lab, lot and month, and whether The Grey has verified it.</li><li><b>Buy from several vendors at once.</b> One cart, one research-use checkout, one order per vendor.</li><li><b>Let vendors compete.</b> Send a Bid List, or your cart at checkout, to every vendor who stocks all of it. Each has 24 hours to send its own offer; you never name a price.</li></ul>' +
      '<h2>What we don\u2019t do</h2><p>We don\u2019t sell compounds ourselves, we don\u2019t take payments, and we don\u2019t give advice about using any product. Everything listed is for laboratory research only.</p>'],
    score: ['How the Grey Score works', '<div class="tldr"><b>In short:</b> a 0 to 10 score from six weighted dimensions, recalculated as new lab reports, orders and replies come in.</div>' +
      '<table class="rank" style="margin-top:4px"><thead><tr><th>Dimension</th><th>Weight</th><th class="hide-s">What it measures</th></tr></thead><tbody>' +
      [['Testing and purity', 30, 'Verified third-party HPLC purity across listings'], ['COA freshness', 20, 'How recent each listing\u2019s report is'], ['Lab diversity', 10, 'Reports from more than one independent lab'], ['Price transparency', 15, 'Public, consistent per-mg pricing'], ['Fulfilment and shipping', 15, 'On-time dispatch and delivery'], ['Responsiveness', 10, 'How fast the vendor replies']].map(function (r) { return '<tr><td><b style="color:var(--ink)">' + r[0] + '</b></td><td>' + r[1] + '%</td><td class="hide-s">' + r[2] + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<p>Bands: 8 and up Excellent, 6.5 Strong, 5 Fair, 3.5 Watch, below 3.5 High risk. The demo vendors on staging score between 2.8 and 6.9. Score breakdowns in this concept are illustrative.</p>'],
    shipping: ['Shipping', '<div class="tldr"><b>In short:</b> each vendor ships its own order with tracking. Check the vendor page for where they ship from and how fast.</div>' +
      '<h2>Who ships</h2><p>Vendors ship their own orders. If your cart spans three vendors, you get three parcels and three tracking numbers.</p>' +
      '<h2>Where and how fast</h2><p>Every vendor page shows its location, whether it ships worldwide, and typical dispatch times. Live order timelines are on the <a href="#/track">tracking page</a>.</p>' +
      '<h2>Import rules</h2><p>Research compounds are regulated differently in each country. It is your responsibility to check that your organisation can import what it orders. Vendors must follow the import rules of every country they ship to.</p>'],
    returns: ['Returns and disputes', '<div class="tldr"><b>In short:</b> opened vials can\u2019t be returned. If something is wrong, open a dispute within 14 days and The Grey mediates.</div>' +
      '<h2>What you can dispute</h2><ul><li>A parcel that is late beyond the vendor\u2019s stated window</li><li>A damaged or missing vial</li><li>A lot number that doesn\u2019t match the lab report on the listing</li></ul>' +
      '<h2>How it works</h2><p>Open a ticket from the order\u2019s tracking page. We ask the vendor for the lot paperwork and a response within two business days. If the vendor doesn\u2019t resolve it, the outcome counts against their Grey Score.</p>' +
      '<h2>Refunds</h2><p>Because you pay vendors directly, refunds come from the vendor, using the method you paid with.</p>'],
    'research-use': ['Research use', '<div class="tldr"><b>In short:</b> everything on The Grey is for laboratory research only. Not for human or veterinary use, and not for diagnosis or treatment.</div>' +
      '<h2>Who can buy</h2><p>Researchers aged 21 or older, buying for an organisation or laboratory. Every order carries a research-use attestation that the vendor can see.</p>' +
      '<h2>What the attestation says</h2><ul><li>The materials are for laboratory research by the named organisation only.</li><li>They will not be used in humans or animals, and not for diagnosis or treatment.</li><li>The buyer is 21 or older and authorised to buy for the organisation.</li></ul>' +
      '<h2>What we won\u2019t do</h2><p>We don\u2019t give usage advice of any kind, and we don\u2019t list brand-name medicines. Products listed have not been approved by the FDA. Each COA covers one lot.</p>'],
    privacy: ['Privacy', '<div class="tldr"><b>In short:</b> we share your order details only with the vendor you order from. Your name never appears on a bid.</div>' +
      '<h2>What we keep</h2><p>Your organisation, name, email, country, attestation and order history. We never collect card numbers.</p>' +
      '<h2>Who sees it</h2><p>Only the vendor you order from, and only for that order. Bid requests show vendors what you asked for, never who you are, who else was invited or what they offered. Live bids shows each won bid publicly: the winning vendor, the items, the total and the savings. It never shows the buyer.</p>' +
      '<h2>This concept</h2><p>This preview stores everything in your own browser (local storage). Nothing is sent anywhere.</p>']
  };
  GS.policy = function (k) { return (POL[k] || POL.about)[1]; };
  GS.route('about', {
    title: function (p) { return (POL[p.section] || POL.about)[0]; },
    render: function (p) {
      var k = POL[p.section] ? p.section : 'about';
      var tabs = [['about', 'About'], ['score', 'Grey Score'], ['shipping', 'Shipping'], ['returns', 'Returns and disputes'], ['research-use', 'Research use'], ['privacy', 'Privacy']];
      return '<div class="wrap"><div class="page-h"><div class="kicker">' + (k === 'about' ? 'About' : 'Plain-English policies') + '</div><h1>' + esc(POL[k][0]) + '</h1>' + (k === 'about' ? '<p class="lead">Trust isn\u2019t given. It\u2019s verified.</p>' : '') + '</div>' +
        '<nav class="tabs" aria-label="Policies">' + tabs.map(function (t) { return '<a href="' + (t[0] === 'about' ? '#/about' : '#/about/' + t[0]) + '"' + (t[0] === k ? ' aria-current="page"' : '') + '>' + t[1] + '</a>'; }).join('') + '</nav>' +
        '<div class="two"><article class="prose">' + POL[k][1] + '</article><aside class="panel sticky-col" style="display:grid;gap:10px"><h3>Questions?</h3><p class="small muted">Luca answers questions about policies, orders and vendors, and hands anything tricky to a person.</p><button type="button" class="btn ghost sm" data-luca-ask="' + esc(k === 'returns' ? 'How do I open a dispute?' : k === 'shipping' ? 'Which vendors ship to my country?' : 'What does research use only mean?') + '">' + IC.chat + ' Ask Luca</button><a class="btn quiet sm" href="#/track">Track an order</a></aside></div></div>';
    }
  });

  GS.route('notfound', {
    title: 'Page not found',
    render: function () { return GS.notFound('That page isn\u2019t part of this storefront', 'Try the catalog, the vendor directory or the lab-report library.'); }
  });

  GS.boot();
})();
