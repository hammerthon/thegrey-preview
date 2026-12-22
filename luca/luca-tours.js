/* The Grey · Luca tours (window.LucaTours): Luca walks you through the process, in "Show me" or "Guide me" mode.
 *
 * Contract: qa/ROUND-2.md "window.LucaTours". Needs window.LucaAgent (luca-agent.js) to move; loads without it (and
 * without a DOM: tests/tours.test.js reads the tour data in Node). Vanilla ES5-style, no globals besides LucaTours.
 *
 * API
 *   list(ctx)                 -> [{id, title, blurb}]  ordered by relevance to the current page (ctx: {page:{route}} | route)
 *   start(id, {mode})         -> Promise<{ok, completed}>   mode 'show' (Luca does every step, narrating) | 'guide'
 *                                (Luca points, you click; he waits and moves on when you do). A step that hangs (not
 *                                waiting for the visitor) is skipped after 40 s ({stepMax: ms} overrides, for tests).
 *   next()                    skip ahead (in guide mode: "I did it" / Next)
 *   doIt()                    guide mode: Luca performs the current step for you ("Do it for me")
 *   stop()                    ends the tour (tour:end {completed: false})
 *   active                    {id, i, total, mode, waitingForUser, title} | null
 *   tip(route)                -> short page tip (<= 12 words) for follow mode, or null
 *   on(evt, fn) -> unsubscribe, off(evt, fn)
 *       'tour:step' {id, i, total, title, say, target, el, mode, waitingForUser}   (again with waitingForUser: true when
 *                   guide mode starts waiting; shells show "2 / 6", Next, Do it for me, Stop)
 *       'tour:end' {id, completed}   ·   'tour:start' {id, mode, total}
 *   word(text) -> bool        a tour word ("next", "do it for me", "stop", "say that again", "back") while a tour runs:
 *                             performs it and returns true (the caller then drops the text). Call it before parse()/ask().
 *   Extras: repeat() (say the current step again) · back() (previous step) · steps(id) -> built steps (tests, lab page)
 *           lines() -> [{id, text}]: every spoken line with its voice-bank id (tour.<id>.<n>, <voice>.guide, tour.turn,
 *           tour.nowtap, tip.<route>); site/luca/voice/lines/tours.json is these, verbatim (tests/director.test.js checks)
 *   Voice (round 2b): every step has `voice` (its bank id) and 'tour:step' carries `voice`, the id of the line it shows
 *   (the guide prompt's id while waitingForUser). LucaDirector maps a spoken line to its clip with it.
 *   The visitor takes over: any LucaAgent plan that isn't the tour's own ({by: 'tour'}), e.g. a spoken command or the
 *   brain's go/click, ends the tour (tour:end {completed: false}). Next while Luca is still walking to a step skips it
 *   without acting it out. Shells: while LucaTours.active, show event narration in the bubble but don't run motion
 *   actions from it, or the tour ends.
 *
 * Tours: site (quick tour), bid (how bidding works), buy (buy from the best-tested vendor; stops before attestation and
 * placing the order), vendor (judge a vendor: Grey Score, COAs, ratings), join (vendor plan $2,000/month + 15%, then
 * apply; never submits), track (track an order).
 *
 * A step: {title, on, onParams, targets: [query, ...], act, text, go: {route, params, via}, expect, say, guide, optional}
 *   on        the canonical route the step happens on; the agent walks there first if you're elsewhere
 *   targets   canonical data-luca keys first (BRIEF §5), then text fallbacks (LucaAgent query syntax), so every tour runs
 *             on A, B and C. {q, within: 'main' | key | '$prev'} scopes a fallback ('$prev' = the previous step's element)
 *   act       tap | type | hover | point | open (tap a tab in place, else point) | go (visual navigation) | none
 *   expect    what is true after the act: {route, params} | {bidlist: 'grow'} | {cart: 'grow'} | {drawer: 'bidlist'|'cart'}
 *             | {bids: n}. Guide mode also advances as soon as it holds.
 *   say       narration (string or function(el, facts)); written for speech: short, warm, numbers first, research use only
 */
(function () {
  'use strict';
  var W = typeof window !== 'undefined' ? window : this;
  if (!W || W.LucaTours) return;

  function A() { return W.LucaAgent || null; }
  var BY = { by: 'tour' };   // the tour's own agent plans; a plan by anyone else means the visitor took over
  function G() { return W.Grey || null; }
  function P() { return W.GreyPage || null; }
  function noop() {}
  function log(kind, detail) { try { if (A() && A().log) A().log(kind, detail); } catch (e) { /* no agent */ } }

  var subs = {};
  function on(evt, fn) { if (typeof fn !== 'function') return noop; (subs[evt] = subs[evt] || []).push(fn); return function () { off(evt, fn); }; }
  function off(evt, fn) { if (subs[evt]) subs[evt] = subs[evt].filter(function (f) { return f !== fn; }); }
  function emit(evt, p) { (subs[evt] || []).slice().forEach(function (f) { try { f(p); } catch (e) { /* listener bug */ } }); }
  function sleep(n, s) { return new Promise(function (res) { var t = setTimeout(res, Math.max(0, n)); if (s) s.wake.push(function () { clearTimeout(t); res(); }); }); }
  function fast() { try { return !!(A() && A().config().fast); } catch (e) { return false; } }
  function poll(fn, maxMs, every, s) {
    return new Promise(function (res) {
      var t0 = Date.now();
      (function tick() {
        if (s && (s.stopped || s.skip)) return res(null);
        var v = null; try { v = fn(Date.now() - t0); } catch (e) { v = null; }
        if (v) return res(v);
        if (Date.now() - t0 >= maxMs) return res(null);
        setTimeout(tick, every || 120);
      })();
    });
  }

  /* ---------------- facts the narration uses (live data, with safe defaults) ---------------- */
  function usd0(n) { return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function facts() {
    var f = { vendors: 44, compounds: 25, coas: 213, monthly: 2000, pct: 15, floor: 5, testingPct: 30, top: null,
      compound: { slug: 'bpc-157', name: 'BPC-157' }, order: null, maxList: 20 };
    var g = G(); if (!g) return f;
    try {
      var d = g.data || {};
      f.vendors = g.vendors().length; f.compounds = g.compounds().length; f.coas = (d.coas || []).length || f.coas;
      var vp = d.meta && d.meta.vendor_plan; if (vp) { f.monthly = vp.monthly || f.monthly; f.pct = vp.commission_pct || f.pct; }
      f.floor = g.SCORE_FLOOR || f.floor;
      var dims = (d.meta && d.meta.score_dims) || [], t = dims.filter(function (x) { return x.key === 'testing'; })[0];
      if (t) f.testingPct = Math.round(t.weight * 100);
      f.top = g.rankedVendors('score')[0] || null;
      var c = g.compound('bpc-157'); if (c) f.compound = { slug: c.slug, name: c.name };
      var reqs = (g.bids && g.bids.all && g.bids.all()) || [];
      for (var i = 0; i < reqs.length; i++) if (reqs[i].order && reqs[i].order.id) { f.order = reqs[i].order.id; break; }   // newest first
    } catch (e) { /* data shape changed: keep defaults */ }
    return f;
  }
  /* vendor slug -> {i, purity}: Grey.bestTested order (verified COA purity for the compound) */
  function testedRank(slug) {
    var out = {};
    try { (G().bestTested(slug, 60) || []).forEach(function (r, i) { if (!out[r.vendor.slug]) out[r.vendor.slug] = { i: i, purity: r.purity }; }); } catch (e) { /* no core */ }
    return out;
  }
  /* the vendor file's lab-report spot: A's "COAs" tab, C's "Lab reports from ..." heading, B's "Lab reports" section */
  var COA_RX = /^\s*(COAs?|Lab reports?|Certificates of analysis)\b/i;
  function coaSpot() {
    var main = document.querySelector('main') || document.body, sets = ['[role=tab],button', 'h2,h3,h4', '[class*=eyebrow],[class*=kicker],[class*=overline]'];
    for (var i = 0; i < sets.length; i++) {
      var list = main.querySelectorAll(sets[i]);
      for (var k = 0; k < list.length; k++) {
        var el = list[k], t = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!COA_RX.test(t) || t.length > 48 || /^no\b|request/i.test(t) || (el.closest && el.closest('footer'))) continue;
        var r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
        if (i < 2) return el;
        var h = el.parentElement && el.parentElement.querySelector('h2,h3'); return h && h !== el ? h.parentElement : el;
      }
    }
    return null;
  }
  /* the best-tested in-stock offer row the page is showing (with its cart button), by data, not by DOM order */
  function bestRow(f) {
    var ag = A(), g = G(), rank = testedRank(f.compound.slug), best = null, bi = 1e9;
    var rows = document.querySelectorAll('main [data-luca^="listing:"], [data-luca^="listing:"]');
    for (var k = 0; k < rows.length; k++) {
      var el = rows[k], id = keyArg(el, 'listing'), l = null;
      try { l = g.listing(id); } catch (e) { l = null; }
      if (!l || l.compound_slug !== f.compound.slug || l.in_stock === false || !hasControl(el, /cart/i) || !ag.candidates(el).length) continue;
      var r = rank[l.vendor_slug] ? rank[l.vendor_slug].i : 999;
      if (r < bi) { bi = r; best = el; }
    }
    return best;
  }
  function keyArg(el, prefix) { try { var k = el && el.getAttribute('data-luca'); return k && k.indexOf(prefix + ':') === 0 ? k.slice(prefix.length + 1) : null; } catch (e) { return null; } }
  function routeSlug() { var p = P(); return (p && p.params && p.params.slug) || null; }
  function vendorOf(el, f) {
    var g = G(), slug = keyArg(el, 'vendor') || keyArg(el, 'score') || routeSlug() || (f.top && f.top.slug);
    try { return (g && g.vendor(slug)) || f.top; } catch (e) { return f.top; }
  }
  function band(v) { try { return G().fmt.scoreLabel(v.grey_score); } catch (e) { return ''; } }

  /* ---------------- the tours ---------------- */
  var TOURS = [
    { id: 'site', title: 'Quick tour', blurb: 'Six stops in about a minute.', steps: function (f) {
      return [
        { title: 'Welcome', on: 'home', targets: ['search', 'heading'], act: 'point',
          say: f.vendors + ' vetted vendors, ' + f.compounds + ' compounds, one search. Welcome to The Grey.' },
        { title: 'Vendors', targets: ['nav:vendors', 'text:Vendors'], act: 'tap', expect: { route: 'vendors' }, go: { route: 'vendors' },
          say: f.vendors + ' vendors, each with a Grey Score from 0 to 10, built from testing and fresh COAs.' },
        { title: 'Compounds', targets: ['nav:compounds', 'text:Compounds', 'text:Shop', 'text:Market'], act: 'tap', expect: { route: 'compounds' }, go: { route: 'compounds' },
          say: f.compounds + ' compounds, each priced per milligram across every vendor.' },
        { title: 'One compound', on: 'compounds', targets: ['compound:' + f.compound.slug, 'first:compound'], act: 'tap', expect: { route: 'compound' },
          go: { route: 'compound', params: { slug: f.compound.slug } },
          say: 'Open one: every offer side by side, and which ones have a lab report.' },
        { title: 'Bidding', targets: ['nav:bidding', 'text:Bidding', 'text:Auction'], act: 'tap', expect: { route: 'bidding' }, go: { route: 'bidding' },
          say: 'Bidding: post one Bid List, and verified vendors compete to fill it.' },
        { title: 'Intelligence', targets: ['nav:intelligence', 'text:Intelligence'], act: 'tap', expect: { route: 'intelligence' }, go: { route: 'intelligence' },
          say: 'Intelligence: market signals, vendor rankings and fast-rising compounds.' },
        { title: 'Heat map', on: 'intelligence', targets: ['heatmap', 'figure:heatmap'], act: 'hover',
          say: 'The heat map shows where buyers are most active. Values are illustrative.' },
        { title: 'COA library', targets: ['nav:coas', 'text:COAs', 'text:Lab reports'], act: 'tap', expect: { route: 'coas' }, go: { route: 'coas' },
          say: f.coas + ' demo lab reports in the COA library, all searchable.' },
        { title: 'Your turn', on: 'coas', targets: ['search', 'heading'], act: 'point',
          say: 'That\u2019s the tour. Tap me anytime and tell me where to go.' }
      ];
    } },
    { id: 'bid', title: 'How bidding works', blurb: 'Build a list, send it out, 24 hours of offers, Live bids.', steps: function (f) {
      var c = f.compound;
      return [
        { title: 'Search', targets: ['search'], act: 'go', go: { route: 'compound', params: { slug: c.slug }, via: 'search' },
          expect: { route: 'compound', params: { slug: c.slug } },
          say: 'Step 1: search. I\u2019ll find ' + c.name + '.',
          guide: 'Step 1: type ' + c.name + ' in the search, then pick it.' },
        { title: 'Add to Bid List', on: 'compound', onParams: { slug: c.slug }, targets: ['text:Add to Bid List', 'text:Add to bid', 'text:Bid List'], act: 'tap',
          confirm: ['text:Add to Bid List', 'text:Add'], expect: { bidlist: 'grow' }, say: 'Step 2: add it to your Bid List. Up to ' + f.maxList + ' compounds fit on one list.' },
        { title: 'Open the Bid List', targets: ['bidlist'], act: 'tap', expect: { drawer: 'bidlist' }, say: 'Step 3: open your Bid List.' },
        { title: 'Send it out', targets: [{ q: 'text:Send it to all', within: 'bidlist' }, { q: 'text:Send to top 5', within: 'bidlist' }, { q: 'text:Send to the 5 best', within: 'bidlist' }, { q: 'text:Send', within: 'bidlist' }, 'text:Send to top 5'],
          act: 'tap', expect: { route: 'bid' },
          say: 'Step 4: send it out. Every vendor at Grey Score ' + f.floor + ' and up who stocks it all gets it, or only the top 5.' },
        // round 3: the 24-hour window, the vendors' own offers, the checkout choice and Live bids
        { title: '24 hours', on: 'bid', targets: ['bid.timer', 'bidboard', 'heading'], act: 'point', expect: { bids: 1 },
          say: 'Vendors get 24 hours to make their own offers, always at or under their listed prices.' },
        { title: 'Compare', on: 'bid', targets: ['first:bid', 'bidboard'], act: 'point',
          say: 'Each offer is the vendor\u2019s own: a lower price, a % off or free shipping. Decline one to ask for a better offer.' },
        { title: 'You decide', on: 'bid', targets: ['text:Accept', 'bidboard'], act: 'point',
          say: 'Accept any offer the moment it lands; the others only hear it was won by another vendor. Accepting is yours.' },
        { title: 'From checkout', on: 'checkout', targets: ['checkout.bid', 'text:Send it out to bid', 'heading'], act: 'point', optional: true,
          say: 'Checkout offers the same choice: buy now at listed prices, or send your cart out to bid.' },
        { title: 'Live bids', on: 'bids-won', targets: ['winsfeed', 'heading'], act: 'point',
          say: 'Every win lands on Live bids: the vendor, the items, the total and the savings. Never the buyer.' }
      ];
    } },
    { id: 'buy', title: 'Buy from the best-tested vendor', blurb: 'Compound page to checkout in 6 steps.', steps: function (f) {
      var c = f.compound;
      return [
        { title: 'The compound', targets: ['compound:' + c.slug, 'nav:compounds'], act: 'go', go: { route: 'compound', params: { slug: c.slug } },
          expect: { route: 'compound', params: { slug: c.slug } }, say: 'Every offer for ' + c.name + '. Check which ones have a lab report.',
          guide: 'Open ' + c.name + '. Tap its card, or search for it.' },
        { title: 'Best tested', on: 'compound', onParams: { slug: c.slug }, targets: ['text:Best tested', 'option:Purity', 'option:Best tested'], act: 'tap', optional: true,
          say: 'Sort by best tested: verified purity and fresh lab reports come first.' },
        { title: 'The pick', on: 'compound', onParams: { slug: c.slug }, act: 'point',
          targets: [{ q: bestRow, label: 'listing:best-tested' }, { q: 'first:listing', has: /cart/i }],
          say: function (el) {
            var g = G(), id = keyArg(el, 'listing'), l = null, coa = null;
            try { l = id && g.listing(id); coa = l && g.bestCoa(l); } catch (e) { l = null; }
            if (!(coa && coa.status === 'Verified')) { var rk = l && testedRank(f.compound.slug)[l.vendor_slug]; coa = rk ? { purity: rk.purity } : null; }
            if (l && coa) return Number(coa.purity).toFixed(1) + '% purity on a verified demo COA: ' + l.vendor + ', ' + l.size + '. The best-tested offer on this list.';
            if (l) return l.vendor + ', ' + l.size + ': Grey Score ' + Number(l.grey_score).toFixed(1) + ', top of this list.';
            return 'The best-tested offer on this list.';
          } },
        { title: 'Add to cart', on: 'compound', onParams: { slug: c.slug }, targets: [{ q: 'text:Add to cart', within: '$prev' }, { q: 'text:cart', within: '$prev' }], act: 'tap',
          expect: { cart: 'grow' }, say: 'Add it to your cart.' },
        { title: 'Cart', targets: ['cart'], act: 'tap', expect: { drawer: 'cart' }, say: 'Your cart groups items by vendor. Each vendor ships its own part.' },
        { title: 'Checkout', targets: [{ q: 'checkout', within: 'cart' }, 'checkout', 'text:Checkout'], act: 'tap', expect: { route: 'checkout' }, go: { route: 'checkout' },
          say: 'Checkout takes 4 steps: first, listed prices or send it out to bid. No payment is taken in this preview.' },
        { title: 'Yours from here', on: 'checkout', targets: ['heading', 'checkout'], act: 'point',
          say: 'Attestation and placing the order are yours, so I stop here. Research use only.' }
      ];
    } },
    { id: 'vendor', title: 'Judge a vendor', blurb: 'Grey Score, COAs and ratings in 5 stops.', steps: function (f) {
      var top = f.top || { slug: 'ember-research-co' };
      return [
        { title: 'Vendors', targets: ['nav:vendors', 'text:Vendors'], act: 'tap', expect: { route: 'vendors' }, go: { route: 'vendors' },
          say: f.vendors + ' vendors. Each earns a Grey Score from 0 to 10.' },
        { title: 'A vendor card', on: 'vendors', targets: ['vendor:' + top.slug, 'first:vendor'], act: 'tap', expect: { route: 'vendor' },
          go: { route: 'vendor', params: { slug: top.slug } }, say: function (el) {
            var v = vendorOf(el, f); if (!v) return 'Let\u2019s open a vendor\u2019s file.';
            return v.grey_score.toFixed(1) + ' out of 10: ' + v.name + ', rated ' + band(v) + '. Let\u2019s open the file.';
          } },
        { title: 'Grey Score', on: 'vendor', targets: ['score:@slug', 'vendor:@slug'], act: 'point', say: function (el) {
          var v = vendorOf(el, f), t = null;
          try { t = v.score_dims.filter(function (d) { return d.key === 'testing'; })[0].value; } catch (e) { t = null; }
          return '6 weighted checks. Testing and purity count most, at ' + f.testingPct + '%.' + (v && t != null ? ' ' + v.name + ' scores ' + t.toFixed(1) + ' there, illustrative.' : '');
        } },
        { title: 'COAs', on: 'vendor', act: 'open',
          targets: [{ q: coaSpot, label: 'text:COAs' }, { q: 'text:COAs', within: 'main' }, { q: 'see:Lab reports', within: 'main' }, 'vendor:@slug'],
          say: function (el) {
            var v = vendorOf(el, f); if (!v) return 'Every COA on file, verified or pending.';
            return v.coa_count + ' COAs on file, ' + v.coa_verified + ' verified, averaging ' + Number(v.avg_purity).toFixed(1) + '% purity. Demo reports.';
          } },
        { title: 'Ratings', on: 'vendor', targets: [{ q: 'see:ratings', within: 'main' }, { q: 'see:rating', within: 'main' }, 'score:@slug'], act: 'point', say: function (el) {
          var v = vendorOf(el, f); if (!v || v.rating == null) return 'Buyer ratings sit here. Illustrative in this preview.';
          return v.rating.toFixed(1) + ' stars from ' + v.rating_count + ' buyer ratings. Illustrative in this preview.';
        } }
      ];
    } },
    { id: 'join', title: 'For vendors: join The Grey', blurb: usd0(2000) + ' a month plus 15%, then apply.', steps: function (f) {
      return [
        { title: 'Pricing', targets: ['nav:pricing', 'text:Vendor pricing', 'text:Pricing', 'text:Membership'], act: 'tap', expect: { route: 'pricing' }, go: { route: 'pricing' },
          say: usd0(f.monthly) + ' a month, plus ' + f.pct + '% commission on closed bids. One plan for every vendor.' },
        { title: 'The plan', on: 'pricing', targets: [{ q: 'see:' + usd0(f.monthly), within: 'main' }, 'heading'], act: 'point',
          say: 'You pay the ' + f.pct + '% only when a buyer accepts your bid.' },
        { title: 'Apply', on: 'pricing', targets: [{ q: 'text:Apply', within: 'main' }, 'nav:apply', 'text:Apply as a vendor'], act: 'tap', expect: { route: 'apply' }, go: { route: 'apply' },
          say: 'Ready? The application starts here.' },
        { title: 'Your application', on: 'apply', targets: ['heading'], act: 'point', say: 'A few short steps. Submitting stays with you.' }
      ];
    } },
    { id: 'track', title: 'Track an order', blurb: 'Find any order by its number.', steps: function (f) {
      var s = [
        { title: 'Track', targets: ['nav:track', 'text:Track order', 'text:Track an order', 'text:Track'], act: 'tap', expect: { route: 'track' }, go: { route: 'track' },
          voice: 'tour.track.1', say: 'Every order gets a number. Track it here, step by step.' }
      ];
      if (f.order) {
        s.push({ title: 'Your order', on: 'track', targets: [{ q: 'field:TG', within: 'main' }, { q: 'field:order', within: 'main' }, 'heading'], act: 'type', text: f.order,
          voice: 'tour.track.4', say: 'Here\u2019s your latest order. I\u2019ll look it up.', guide: 'Type your order number here, then press Track.' });
        s.push({ title: 'Timeline', on: 'track', targets: [{ q: 'see:Delivered', within: 'main' }, { q: 'see:Shipped', within: 'main' }, 'heading'], act: 'point',
          voice: 'tour.track.5', say: 'Each step shows here, from packed to delivered.' });
      } else {
        s.push({ title: 'Order number', on: 'track', targets: [{ q: 'field:TG', within: 'main' }, { q: 'field:order', within: 'main' }, 'heading'], act: 'point',
          voice: 'tour.track.2', say: 'Paste your order number here. You get one after checkout or an accepted bid.' });
        s.push({ title: 'Sample', on: 'track', targets: [{ q: 'text:View a sample order', within: 'main' }, { q: 'text:sample', within: 'main' }], act: 'tap', optional: true,
          voice: 'tour.track.3', say: 'Here\u2019s a sample order, step by step.' });
      }
      return s;
    } }
  ];
  var RELEVANCE = {
    home: ['site', 'bid', 'buy', 'vendor', 'track', 'join'], vendors: ['vendor', 'bid', 'buy'], vendor: ['vendor', 'buy', 'bid'],
    compounds: ['buy', 'bid', 'vendor'], compound: ['buy', 'bid', 'vendor'], bidding: ['bid', 'buy'], bid: ['bid', 'track'],
    'bids-won': ['bid', 'buy'], 'vendor-desk': ['bid', 'join'], intelligence: ['site', 'vendor'], coas: ['vendor', 'buy'], pricing: ['join'], apply: ['join'],
    cart: ['buy', 'bid', 'track'], checkout: ['buy', 'track'], track: ['track', 'buy'], about: ['site', 'vendor', 'join']
  };
  var TIPS = {
    home: 'Tap me and tell me where to go.',
    vendors: 'Sort by Grey Score to see the best-tested vendors first.',
    vendor: 'The Grey Score breakdown shows how this vendor earned it.',
    compounds: 'Every compound, priced per milligram. Tap one to compare offers.',
    compound: 'Compare price per milligram, and check which offers have a COA.',
    bidding: 'Build a Bid List, then send it out to bid.',
    bid: 'Vendors have 24 hours. Accept any offer you like.',
    'bids-won': 'Every win: the vendor, the items, the total, the savings.',
    'vendor-desk': 'What vendors see. Never the buyer\u2019s name.',
    intelligence: 'The heat map shows where buyers are most active.',
    coas: 'Search any compound to see every lab report on file.',
    pricing: null,   // filled from the vendor plan below
    apply: 'A few short steps. Submitting stays with you.',
    cart: 'Your cart is grouped by vendor. Want it sent out to bid?',
    checkout: '4 steps: first, listed prices or a bid. No payment is taken.',
    track: 'Enter an order number to see each step.',
    about: 'How The Grey verifies vendors, in plain English.'
  };
  function byId(id) { for (var i = 0; i < TOURS.length; i++) if (TOURS[i].id === id) return TOURS[i]; return null; }
  function tip(route) {
    if (route === 'pricing') { var f = facts(); return 'One plan: ' + usd0(f.monthly) + ' a month plus ' + f.pct + '% on closed bids.'; }
    return Object.prototype.hasOwnProperty.call(TIPS, route) ? TIPS[route] : null;
  }
  function list(ctx) {
    var route = typeof ctx === 'string' ? ctx : (ctx && ctx.page && ctx.page.route) || (ctx && ctx.route) || ((P() && P().route) || 'home');
    var pref = RELEVANCE[route] || RELEVANCE.home;
    var ids = pref.concat(TOURS.map(function (t) { return t.id; }).filter(function (id) { return pref.indexOf(id) < 0; }));
    return ids.map(function (id) { var t = byId(id), f = facts(); return { id: t.id, title: t.title, blurb: t.id === 'join' ? usd0(f.monthly) + ' a month plus ' + f.pct + '%, then apply.' : t.blurb }; });
  }
  /* every step carries its voice-bank id (D1 clip bank): tour.<id>.<n>, n = the step's place in the tour (1-based); a step
     that sets its own (track's two branches) keeps it, so an id always names the same words */
  function build(t, f) {
    var list = [];
    try { list = t.steps(f) || []; } catch (e) { list = []; }
    return list.map(function (st, k) { if (st && !st.voice) st.voice = 'tour.' + t.id + '.' + (k + 1); return st; });
  }
  function steps(id) { var t = byId(id); if (!t) return []; return build(t, facts()); }
  /* the spoken lines, for the voice bank (site/luca/voice/lines/tours.json) and the director's text -> id map:
     [{id, text}] for every tour step (both of track's branches), each guide line (<voice>.guide), the generic guide prompts
     (tour.turn "Your turn.", tour.nowtap) and every route's tip (tip.<route>). Dynamic lines are read with no element, so
     they use the data's defaults (the top vendor; the pick's generic line) */
  var TURN = 'Your turn.', NOWTAP = 'Now tap it.';
  var TIP_ROUTES = ['home', 'vendors', 'vendor', 'compounds', 'compound', 'bidding', 'bid', 'bids-won', 'intelligence', 'coas',
    'pricing', 'apply', 'cart', 'checkout', 'track', 'about', 'vendor-desk'];
  /* round 3: what Luca says about the new page parts (data-luca keys) when he points at them */
  var KEY_TIPS = {
    'bid.timer': 'Vendors have 24 hours to answer.', 'bid.skip24': 'A demo control. Tapping it is yours.',
    'bid.buyfull': 'Listed prices, straight into your cart.', 'bid.resubmit': 'Same list, a fresh 24 hours.',
    'checkout.bid': 'Send your cart out for offers instead.', 'checkout.buy': 'Buy now at listed prices.',
    winsfeed: 'Every win as it happens. Never the buyer.', winsstats: 'The last 24 hours of wins and savings.',
    winsdesign: 'Two looks for the same feed.', winslive: 'Pause or resume the live feed.', winsfilter: 'Filter the feed by compound.',
    winsstart: 'Start your own bid from here.', 'desk.offer': 'A total, a % off or free shipping.',
    'desk.inbox': 'Requests from buyers who never show their name.', 'desk.lang': 'Chinese or English.', 'desk.send': 'Sending the offer is the vendor\u2019s tap.',
    'desk.stats': 'New, waiting, won and lost.', 'desk.vendor': 'Pick which vendor you act as.'
  };
  function keyTip(k) { return Object.prototype.hasOwnProperty.call(KEY_TIPS, k) ? KEY_TIPS[k] : null; }
  function lines() {
    var out = [], seen = {};
    function add(id, text) { text = String(text || '').trim(); if (!id || !text || seen[id]) return; seen[id] = 1; out.push({ id: id, text: text }); }
    TOURS.forEach(function (t) {
      var f = facts(), variants = [f];
      if (t.id === 'track') { var f2 = facts(); f2.order = f.order ? null : 'TG-000000'; variants.push(f2); }
      variants.forEach(function (fv) {
        build(t, fv).forEach(function (st) { add(st.voice, sayText(st, null, { f: fv })); if (st.guide) add(st.voice + '.guide', st.guide); });
      });
    });
    add('tour.turn', TURN); add('tour.nowtap', NOWTAP);
    TIP_ROUTES.forEach(function (r) { add('tip.' + r, tip(r)); });
    Object.keys(KEY_TIPS).forEach(function (k) { add('tip.key.' + k, KEY_TIPS[k]); });
    return out;
  }

  /* ---------------- running a tour ---------------- */
  var sess = null;
  function onRoute(route, params) {
    var p = P(); if (!p || p.route !== route) return false;
    if (params && params.slug && p.params && p.params.slug && p.params.slug !== params.slug) return false;
    return true;
  }
  function counts() {   // vials, so adding more of something already listed still counts as growth
    var g = G(), c = { bidlist: 0, cart: 0 };
    try { c.bidlist = typeof g.bidList.vials === 'function' ? g.bidList.vials() : g.bidList.count(); c.cart = g.cart.count(); } catch (e) { /* no core */ }
    return c;
  }
  function drawerOpen(kind) {
    try { var t = P().target(kind); return !!t && !t.matches('[data-luca="' + kind + '"]') && t.getBoundingClientRect().width > 0; } catch (e) { return false; }
  }
  function latestBids() { try { var r = G().bids.latest(); return r && r.bids ? r.bids.length : 0; } catch (e) { return 0; } }
  function expectOk(s, ex) {
    if (!ex) return true;
    if (typeof ex === 'function') { try { return !!ex(); } catch (e) { return false; } }
    if (ex.route && !onRoute(ex.route, ex.params)) return false;
    var c = counts();
    if (ex.bidlist === 'grow' && !(c.bidlist > s.snap.bidlist)) return false;
    if (ex.cart === 'grow' && !(c.cart > s.snap.cart)) return false;
    if (ex.drawer && !drawerOpen(ex.drawer)) return false;
    if (ex.bids && latestBids() < ex.bids) return false;
    return true;
  }
  function sayText(st, el, s) {
    try { return typeof st.say === 'function' ? String(st.say(el, s.f) || '') : String(st.say || ''); } catch (e) { return ''; }
  }
  function alive(s) { return !!s && sess === s && !s.stopped; }
  function resolveTarget(s, st) {
    var ag = A(), list = (st.targets || []).map(function (t) { return typeof t === 'string' ? { q: t } : t; });
    if (!ag || !list.length) return Promise.resolve(null);
    return poll(function (elapsed) {
      for (var k = 0; k < list.length; k++) {
        var t = list[k], canon = k === 0 || !/^(text|see|field|option|first|figure|heading)\b/.test(String(t.q));
        if (!canon && elapsed < 700) break;   // give the leading canonical keys a moment to render; a key listed after text fallbacks is a last resort
        var within = t.within === '$prev' ? s.prevEl : t.within;
        if (t.within === '$prev' && !(s.prevEl && s.prevEl.isConnected)) continue;
        if (typeof t.q === 'function') {   // a live pick (the best-tested row on screen)
          var got = null; try { got = t.q(s.f); } catch (e) { got = null; }
          if (got && ag.candidates(got).length) return { el: got, q: t.label || 'pick', within: null };
          continue;
        }
        var cands = ag.candidates(within ? { q: t.q, within: within } : t.q);
        if (within === 'main') cands = cands.filter(function (c) { return !(c.el.closest && c.el.closest('footer')); });   // B renders its footer inside <main>
        if (t.has) cands = cands.filter(function (c) { return hasControl(c.el, t.has); });
        var r = cands[0];
        if (r) return { el: r.el, q: t.q, via: r.via, within: within, option: r.option };
      }
      return null;
    }, st.optional ? 1600 : 2600, 120, s);
  }
  function hasControl(el, rx) {   // the row carries a control whose label matches (a listing row with its cart button)
    try {
      var list = el.querySelectorAll('button,a[href],[role=button]');
      for (var i = 0; i < list.length; i++) if (rx.test((list[i].getAttribute('aria-label') || '') + ' ' + list[i].textContent)) return true;
    } catch (e) { /* detached */ }
    return false;
  }
  /* a two-step control (A's "Add to Bid List" opens a size picker with its own "Add to Bid List"): the second control */
  function confirmTarget(s, st) {
    var ag = A(), orig = s.cur && s.cur.hit && s.cur.hit.el, act = null;
    try { act = document.activeElement; } catch (e) { act = null; }
    for (var k = 0; k < (st.confirm || []).length; k++) {
      var c = ag.candidates(st.confirm[k]).filter(function (x) { return !orig || !(x.el === orig || orig.contains(x.el) || x.el.contains(orig)); });
      var f = c.filter(function (x) { return act && (x.el === act || x.el.contains(act)); })[0] || c[0];
      if (f) return f.el;
    }
    return null;
  }
  /* auto: the visitor pressed "Do it for me" on this step, so the second tap is his too (only the popover's own "Add to
     Bid List": confirm targets are never orders, attestation or personal data, and the agent still checks canClick) */
  function confirmStep(s, st, el, auto) {
    var ag = A();
    if (s.mode !== 'guide' || auto) return ag.run([{ do: 'tap', target: el }], BY);
    return ag.run([{ do: 'travel', target: el }, { do: 'point', target: el, ring: 'keep', dwell: 0 }, { do: 'say', text: 'Now tap ' + ag.describe(el) + '.' }], BY).then(function () {
      if (!alive(s) || s.skip) return;
      var p = payloadOf(s, st, { el: el, q: null }, 'Now tap ' + ag.describe(el) + '.', true, 'tour.nowtap'); s.waitingFor = p; emit('tour:step', p);
      return waitUser(s, { act: 'tap', expect: st.expect }, { el: el }).then(function (how) {
        s.waitingFor = null; ag.clearRings();
        if (how === 'doit') return ag.run([{ do: 'tap', target: el }], BY);
      });
    });
  }
  function opensInPlace(el) {
    try {
      if (el.getAttribute('role') === 'tab' || el.hasAttribute('aria-controls') || el.hasAttribute('aria-expanded')) return true;
      return el.matches('button,[role=button],summary') && !(A().routeOf(el));
    } catch (e) { return false; }
  }
  function actSteps(st, hit) {
    var act = st.act, el = hit && hit.el, target = hit ? (hit.via === 'menu' ? hit.q : el) : null;
    if (act === 'go') return [{ do: 'navigate', route: st.go.route, params: st.go.params || {}, via: st.go.via }];
    if (!el) return [];
    if (act === 'tap') return [{ do: 'tap', target: target, within: hit.within, text: hit.option || undefined }];
    if (act === 'type') return [{ do: 'type', target: el, text: st.text || '', submit: st.submit !== false }];
    if (act === 'hover') return [{ do: 'hover', target: el, ms: 1400 }];
    return [];
  }
  function needsUser(act) { return act === 'tap' || act === 'type' || act === 'go'; }
  function payloadOf(s, st, hit, text, waiting, voice) {
    return { id: s.id, i: s.i, total: s.steps.length, title: st.title, say: text, target: hit ? (typeof hit.q === 'string' ? hit.q : null) : null,
      el: hit ? hit.el : null, mode: s.mode, waitingForUser: !!waiting, voice: voice || st.voice || null };
  }
  /* the voice id of a guide-mode prompt: the step's own guide line, else the generic "Your turn." */
  function guideVoice(st) { return st.guide ? st.voice + '.guide' : 'tour.turn'; }
  function interrupted(s, r) { return r && r.ok === false && r.reason === 'cancelled' && alive(s) && !s.skip; }
  function afterAct(s, st, maxMs, auto) {
    if (!st.expect || !alive(s)) return Promise.resolve();
    var wait = st.expect.bids ? 12000 : (maxMs || 3500);
    function check(ms) { return poll(function () { return expectOk(s, st.expect); }, ms, 120, s); }
    return check(st.confirm ? 900 : wait).then(function (ok) {
      if (ok || !alive(s) || s.skip || !st.confirm) return ok;
      var el = confirmTarget(s, st);
      if (!el) return check(wait);
      log('tour', { id: s.id, i: s.i, event: 'confirm', title: st.title });
      return confirmStep(s, st, el, auto).then(function () { return alive(s) && !s.skip ? check(wait) : true; });
    }).then(function (ok) {
      if (ok || !alive(s) || s.skip) return;
      log('tour', { id: s.id, i: s.i, event: 'expect-miss', title: st.title });
      if (st.go && st.go.route) return A().go(st.go.route, st.go.params || {}, BY).then(noop);
    });
  }
  function showStep(s, st, hit, text) {
    var ag = A(), el = hit && hit.el, plan = [];
    plan.push(el ? { do: 'travel', target: el } : { do: 'travel', target: 'heading', optional: true });
    if (el) plan.push({ do: 'point', target: el, ring: 'keep', dwell: 0 });
    if (text) plan.push({ do: 'say', text: text });
    plan = plan.concat(actSteps(st, hit));
    if (st.act === 'point' || st.act === 'hover' || !st.act) plan.push({ do: 'wait', ms: 350 });
    return ag.run(plan, BY).then(function (r) {
      if (!alive(s)) return;   // stopped, taken over, or a step the watchdog already left behind: touch nothing
      ag.clearRings();
      if (interrupted(s, r)) return userTookOver(s);
      if (r && r.blockedAt != null) log('tour', { id: s.id, i: s.i, event: 'blocked', reason: r.reason });
      if (s.skip || !alive(s)) return;
      return afterAct(s, st);
    });
  }
  function turnLine(st, hit) {
    var ag = A(), el = hit && hit.el, d = el ? ag.describe(el) : '';
    if (st.act === 'type') return 'Your turn: type ' + (st.text || 'it') + ' here.';
    if (st.act === 'go') return 'Your turn.';
    if (hit && hit.via === 'menu') return 'Your turn: open the menu, then tap ' + (st.title || 'it') + '.';
    return d ? 'Your turn: tap ' + d + '.' : 'Your turn.';
  }
  function guideStep(s, st, hit, text, round) {
    var ag = A(), el = hit && hit.el;
    var line = st.guide || turnLine(st, hit);
    var plan = [];
    if (el) { plan.push({ do: 'travel', target: el }); plan.push({ do: 'point', target: el, ring: 'keep', dwell: 0 }); }
    if (text && !st.guide && !round) plan.push({ do: 'say', text: text });
    plan.push({ do: 'say', text: line });
    return ag.run(plan, BY).then(function (r) {
      if (!alive(s)) return;
      if (interrupted(s, r)) { ag.clearRings(); return userTookOver(s); }
      if (s.skip) { ag.clearRings(); return; }
      var p = payloadOf(s, st, hit, line, true, guideVoice(st)); s.waitingFor = p; emit('tour:step', p);
      log('tour', { id: s.id, i: s.i, event: 'waiting', title: st.title });
      return waitUser(s, st, hit).then(function (how) {
        s.waitingFor = null; if (!alive(s)) return;
        ag.clearRings();
        log('tour', { id: s.id, i: s.i, event: 'advance', how: how });
        if (how === 'doit') return ag.run(actSteps(st, hit), BY).then(function (r2) { if (interrupted(s, r2)) return userTookOver(s); return afterAct(s, st, null, true); });
        if (how === 'user' && hit && hit.via === 'menu' && !round) {
          // phone: the visitor opened the menu; now point at the real link inside it
          return sleep(fast() ? 120 : 350, s).then(function () { return alive(s) && !s.skip ? resolveTarget(s, st) : null; }).then(function (h2) {
            if (!alive(s) || s.skip) return;
            if (h2 && h2.via !== 'menu' && !(st.expect && expectOk(s, st.expect))) return guideStep(s, st, h2, text, 1);
            return afterAct(s, st, 2600);
          });
        }
        if (how === 'user') return afterAct(s, st, 2600);
      });
    });
  }
  function waitUser(s, st, hit) {
    var ag = A(), el = hit && hit.el;
    return new Promise(function (resolve) {
      var done = false, un = noop, t = null;
      function finish(how) { if (done) return; done = true; un(); clearTimeout(t); s.waitResolve = null; resolve(how); }
      s.waitResolve = finish;
      if (el && st.act === 'tap') {
        un = ag.on('user:click', function (e) {
          if (!e || !el) return;
          if (el === e.el || el.contains(e.target) || el.contains(e.el)) setTimeout(function () { finish('user'); }, 60);
        });
      }
      (function check() {
        if (done) return;
        if (!alive(s)) return finish('stop');
        if (st.expect && expectOk(s, st.expect)) return finish('user');
        if (st.act === 'type' && el && typeof el.value === 'string' && st.text && el.value.toLowerCase().indexOf(String(st.text).toLowerCase()) >= 0 && !st.expect) return finish('user');
        t = setTimeout(check, 200);
      })();
    });
  }
  function userTookOver(s) {
    log('tour', { id: s.id, i: s.i, event: 'interrupted' });
    endTour(s, false);
  }
  function runStep(s) {
    var st = s.steps[s.i], ag = A();
    s.skip = false; s.snap = counts();
    var pre = Promise.resolve();
    if (st.on && !onRoute(st.on, st.onParams)) pre = ag.go(st.on, st.onParams || {}, BY).then(function (r) { if (interrupted(s, r)) userTookOver(s); });
    return pre.then(function () {
      if (!alive(s) || s.skip) return;   // Next while he was still walking there: skip the step, don't act it out
      s.snap = counts();
      return resolveTarget(s, st).then(function (hit) {
        if (!alive(s) || s.skip) return;
        if (!hit && st.optional) { log('tour', { id: s.id, i: s.i, event: 'skip-optional', title: st.title }); return; }
        if (!hit && st.act !== 'go') log('tour', { id: s.id, i: s.i, event: 'no-target', title: st.title });
        if (st.act === 'open') {   // a tab opens in place (tap it); anything else is only pointed at
          var copy = {}; for (var k in st) if (Object.prototype.hasOwnProperty.call(st, k)) copy[k] = st[k];
          copy.act = hit && opensInPlace(hit.el) ? 'tap' : 'point'; st = copy;
        }
        var text = sayText(st, hit && hit.el, s);
        s.cur = { st: st, hit: hit, text: text };
        emit('tour:step', payloadOf(s, st, hit, text, false));
        log('tour', { id: s.id, i: s.i, total: s.steps.length, mode: s.mode, title: st.title, target: hit ? String(hit.q) : null });
        var guide = s.mode === 'guide' && needsUser(st.act) && (hit || st.act === 'go');
        return (guide ? guideStep(s, st, hit, text, 0) : showStep(s, st, hit, text)).then(function () {
          if (hit && hit.el) s.prevEl = hit.el;
        });
      });
    });
  }
  /* a watchdog: a step that is not waiting for the visitor never holds the tour for more than STEP_MAX (a stuck body,
     a page that never answers); it is skipped like Next, and the tour goes on in a fresh session object, so whatever the
     stuck step does when it finally returns is inert (alive() is false for the old one) */
  var STEP_MAX = 40000;
  function guarded(s, p) {
    var idx = s.i, finished = false, t = null;
    return Promise.race([p.then(function (v) { finished = true; clearTimeout(t); return v; }, function (e) { finished = true; clearTimeout(t); throw e; }),
      new Promise(function (res) {
        (function arm(ms) {
          t = setTimeout(function () {
            if (finished || !alive(s) || s.i !== idx) return;
            if (s.waitResolve) return arm(s.stepMax);   // the visitor's turn: no limit
            log('tour', { id: s.id, i: idx, event: 'step-timeout', title: (s.steps[idx] || {}).title });
            skipCurrent(s);
            res({ forked: fork(s) });
          }, ms);
        })(s.stepMax);
      })]);
  }
  function fork(s) {
    var n = {}; for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) n[k] = s[k];
    n.wake = []; n.skip = false; n.back = false; n.again = false; n.waitResolve = null; n.waitingFor = null; n.cur = null;
    s.stopped = true; s.ended = true;   // retired silently: no tour:end for the old object
    if (sess === s) sess = n;
    return n;
  }
  function loop(s) {
    if (!alive(s)) return Promise.resolve(endTour(s, false));
    if (s.i >= s.steps.length) return Promise.resolve(endTour(s, true));
    return guarded(s, runStep(s)).then(function (v) {
      if (v && v.forked) s = v.forked;
      if (!alive(s)) return endTour(s, false);
      if (s.back) { s.back = false; s.i = Math.max(0, s.i - 1); }
      else if (s.again) { s.again = false; }
      else s.i++;
      return sleep(fast() ? 60 : 260, s).then(function () { return loop(s); });
    }, function () { return endTour(s, false); });
  }
  function endTour(s, completed) {
    if (!s || s.ended) return { ok: true, completed: !!(s && s.completed) };
    s.ended = true; s.completed = !!completed; s.stopped = true;
    if (s.waitResolve) s.waitResolve('stop');
    s.wake.splice(0).forEach(function (f) { try { f(); } catch (e) { /* ignore */ } });
    if (sess === s) sess = null;
    try { A() && A().clearRings(); } catch (e) { /* no agent */ }
    log('tour', { id: s.id, event: 'end', completed: !!completed });
    emit('tour:end', { id: s.id, completed: !!completed });
    return { ok: true, completed: !!completed };
  }
  /* the visitor took over: any agent plan that isn't the tour's own (a spoken command, the brain's go/click, a chip)
     ends the tour, even when it starts between two of the tour's steps */
  var hooked = false;
  function hookAgent() {
    var ag = A(); if (hooked || !ag || typeof ag.on !== 'function') return;
    hooked = true;
    ag.on('agent:start', function (p) { var s = sess; if (s && !s.ended && !(p && p.by === 'tour')) userTookOver(s); });
  }
  function start(id, opts) {
    opts = opts || {};
    var t = byId(id);
    if (!t) return Promise.resolve({ ok: false, reason: 'unknown-tour' });
    if (!A()) return Promise.resolve({ ok: false, reason: 'no-agent' });
    hookAgent();
    if (sess) stop();
    var f = facts();
    var s = { id: t.id, title: t.title, mode: opts.mode === 'guide' ? 'guide' : 'show', f: f, steps: [], i: 0, wake: [],
      stopped: false, ended: false, skip: false, back: false, again: false, snap: counts(), prevEl: null, waitResolve: null, waitingFor: null,
      stepMax: opts.stepMax > 0 ? opts.stepMax : STEP_MAX };
    s.steps = build(t, f);
    sess = s;
    log('tour', { id: s.id, event: 'start', mode: s.mode, total: s.steps.length });
    emit('tour:start', { id: s.id, mode: s.mode, total: s.steps.length });
    return loop(s);
  }
  function stop() {
    var s = sess; if (!s) return false;
    s.stopped = true;
    try { A() && A().cancel(); } catch (e) { /* no agent */ }
    endTour(s, false);
    return true;
  }
  function skipCurrent(s) {
    s.skip = true;
    s.wake.splice(0).forEach(function (f) { try { f(); } catch (e) { /* ignore */ } });
    try { A().cancel(); } catch (e) { /* no agent */ }
    try { if (W.LucaVoice) W.LucaVoice.stop(); } catch (e) { /* no voice */ }
  }
  function next() {
    var s = sess; if (!s) return false;
    if (s.waitResolve) { s.waitResolve('next'); return true; }
    skipCurrent(s); return true;
  }
  function doIt() {
    var s = sess; if (!s) return false;
    if (s.waitResolve) { s.waitResolve('doit'); return true; }
    return false;
  }
  function repeat() { var s = sess; if (!s) return false; s.again = true; if (s.waitResolve) s.waitResolve('next'); else skipCurrent(s); return true; }
  function back() { var s = sess; if (!s) return false; s.back = true; if (s.waitResolve) s.waitResolve('next'); else skipCurrent(s); return true; }

  /* spoken or typed tour words while a tour runs ("next", "do it for me", "stop", "say that again", "back").
     Shells and the brain call word(text) first: true means the tour took it, so it must not go to parse() or the brain
     (parse would read "go back" as browser back and "stop" as cancel). LucaVoice already lets these words through
     without the wake word while LucaTours.active. */
  var WORDS = [
    [/^(?:do it(?: for me)?|you do it|show me|go ahead and do it)$/, doIt],
    [/^(?:next|next step|continue|go on|keep going|skip|skip it|done|i did it|i'?m done|finished|got it|ok(?:ay)?|right)$/, next],
    [/^(?:stop|stop the tour|end(?: the)? tour|exit|quit|cancel|that'?s enough|enough)$/, stop],
    [/^(?:repeat|repeat that|say (?:it|that) again|again|one more time|what did you say|pardon|sorry)$/, repeat],
    [/^(?:back|go back|previous|previous step|last step)$/, back]
  ];
  function word(text) {
    if (!sess || sess.ended) return false;
    var l = String(text == null ? '' : text).toLowerCase().replace(/^\s*(?:hey\s+|ok(?:ay)?\s+)?luca\b[\s,.:!]*/, '')
      .replace(/\b(?:please|luca)\b/g, ' ').replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!l || l.split(' ').length > 5) return false;
    for (var k = 0; k < WORDS.length; k++) if (WORDS[k][0].test(l)) { var r = WORDS[k][1](); return r !== false; }
    return false;
  }

  var api = { list: list, start: start, next: next, doIt: doIt, stop: stop, tip: tip, keyTip: keyTip, on: on, off: off, word: word,
    repeat: repeat, back: back, steps: steps, lines: lines, ids: function () { return TOURS.map(function (t) { return t.id; }); }, version: '1.1.0' };
  Object.defineProperty(api, 'active', { enumerable: true, get: function () {
    var s = sess; if (!s || s.ended) return null;
    var st = s.steps[s.i] || {};
    return { id: s.id, i: s.i, total: s.steps.length, mode: s.mode, waitingForUser: !!s.waitResolve, title: st.title || '' };
  } });
  W.LucaTours = api;
})();
