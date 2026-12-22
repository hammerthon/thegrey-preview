/* The Grey · Luca agent (window.LucaAgent): Luca walks anywhere on the page and does it for you.
 *
 * Contract: qa/ROUND-2.md "window.LucaAgent". Notes and integration: qa/r2/agent/NOTES.md. Lab: luca/lab/agent.html.
 * Load after grey-core (and luca-voice), before luca-tours and the shell. Vanilla ES5-style, no dependencies, no globals
 * besides window.LucaAgent (and window.__lucaTrace with ?trace=1). Safe to include twice. Never throws when GreyPage,
 * Grey, a body or even the DOM is missing (it also loads in Node, where parse() is tested).
 *
 * API
 *   register(body)                 the shell's body adapter (below); the last one registered wins
 *   find(query, opts)              -> {el, score, label, key, via} | null   best visible, enabled match outside Luca's UI
 *   candidates(query, opts)        -> [{el, score, label, key, via}]       opts: {within: Element | key | 'main'}
 *   describe(el)                   -> "the Vendors link in the header", "Apex Peptide Labs' card"
 *   canClick(el) / canType(el)     -> {ok, reason}   reasons: noclick external new-tab order attestation submit
 *                                     destructive personal accept luca-ui disabled missing
 *   parse(text)                    -> Command | null   pure (no DOM). Shopping questions return null: the brain answers them.
 *   run(steps, {signal, by})       -> Promise<{ok, done, blockedAt?, failedAt?, reason?, results}>   by: who owns the plan
 *                                     ('tour' for LucaTours; anything else, the default 'user', ends a running tour)
 *   go(route, params, opts)        -> Promise<{ok, how}>  VISUAL navigation. how: already | link | menu | search | parent |
 *                                     direct. Order: a link or card on screen (fixed header included) -> the list page you're
 *                                     on, scrolled -> the phone menu -> search (vendor/compound names) -> a link further down ->
 *                                     the footer -> the parent page, then its card -> GreyPage.go. Reduced motion: GreyPage.go.
 *                                     opts: {via: 'search'} tries the search box first, {direct: true} skips the walk, {by}.
 *   perform(command, opts)         -> Promise<{ok, say?, said?, route?, reason?}>   runs a parsed Command (helper for
 *                                     shells/brain). `say` is a line for the shell to show; `said: true` means the body already
 *                                     spoke. A command replaced by a newer one (or cancel()) answers {ok: false, reason:
 *                                     'cancelled'} with no `say`. opts.say: the brain's data-based line for 'explain'.
 *   cancel()                       stops the running plan; the body goes idle
 *   follow                         get/set bool, localStorage 'grey.v1.follow' = 'on'|'off', default on
 *   busy                           true while a plan runs (false the moment it is cancelled, even if the body is mid-step)
 *   on(evt, fn) -> unsubscribe, off(evt, fn)
 *       'agent:step' {i, step} · 'agent:done' {ok, done, reason?} · 'agent:blocked' {el, reason}
 *       'user:click' {el, label, target} · 'route' {route, params} · 'tip' {route, text} · 'hide' {} · 'register' {}
 *       'agent:start' {by} (a plan began; async, one microtask later)
 *   Extras: ring(el, {ms}) -> {remove()} · clearRings() · ripple(el | {x, y}) · config({fast, trace}) -> cfg
 *           log(kind, detail) (trace) · routeOf(el) -> {route, params} · beside(el) -> rect · lastPointed · body
 *   lastSelfAt                     Date.now() of the agent's last click, keystroke, submit or navigation (the director
 *                                  tells its own page changes from the visitor's Back button by it)
 *           destination(text) -> {route, params, key?, open?} | null   where a name or alias lives ("Apex" -> vendor page)
 *           preview(command) -> 'act' | 'navigate' | 'blocked' | 'missing'   what perform() is about to do, without doing
 *           it (the director keeps an upbeat acknowledgement off a control he will hand over or can't find)
 *   "this figure" / "this chart" mean the figure he last pointed at while any of it is on screen, else the one nearest
 *   the middle. Follow mode treats a tab, a sort or a filter on the same page (route + slug unchanged) as the same page.
 *   Round 2b: with window.LucaDirector loaded, the director owns page tips (once per route per session, spoken through
 *   its voice-bank line tip.<route>); follow mode here still walks Luca to the new page's heading.
 *
 * Queries (find, candidates and every Step.target)
 *   Element · a canonical key (BRIEF §5): nav:<route> vendor:<slug> compound:<slug> listing:<id> score:<slug> bid:<id>
 *   search bidlist cart heatmap bidboard signals rankings rising checkout  ('@slug' becomes GreyPage.params.slug)
 *   figure:<key> ([data-luca-figure]) · text:<label> (buttons, links, tabs by their label) · field:<label> (inputs)
 *   option:<text> (a <select> offering it) · see:<text> (smallest element showing that text, to point at copy)
 *   first:<prefix> (first visible [data-luca^="prefix:"] in main; listings prefer in-stock) · heading (main heading)
 *   this | it | that (the element Luca last pointed at) · free text: aliases ("vetted vendors", "the heat map",
 *   "COA library", "pricing"), vendor and compound names ("Apex", "reta"), then visible labels ("send to top 5").
 *   {q, within} scopes a query: within = Element | key | 'main'.
 *
 * Steps (run)
 *   {do: 'travel'|'tap'|'type'|'scroll'|'say'|'wait'|'point'|'highlight'|'hover'|'navigate', target, text, ms, route,
 *    params, until: 'route'|'click'|function, dir: 'up'|'down'|'top'|'bottom', submit, how, mood, optional, timeout,
 *    within, ring: 'keep'}
 *   tap: travel, the body's tap, then a ripple (.luca-ripple, z 9500) and el.click(). A <select> target with `text` picks
 *        that option. Unsafe targets are never clicked: Luca points and says "This one's yours to tap." (agent:blocked).
 *   type: focus, ~35 ms per character with input events, change, then Enter (keydown/keyup, or requestSubmit on safe
 *        forms) unless submit: false. A search button that opens a box (B's command bar, phone icons) is tapped first.
 *   hover: pointerover/pointermove/mouseover/mousemove at the point (a figure's hottest child when it has one).
 *
 * Body adapter (each shell implements it)
 *   travelTo(elOrRect, {how: 'auto'|'walk'|'fly'|'perch'|'hang', near?, why?}) -> Promise   the agent has already
 *       scrolled the target into view; respect avoid zones (FIX-ROUND C1). Follow mode passes a rect beside the element
 *       ({left, top, width, height, right, bottom, beside: el}) so Luca stands next to what was clicked, never on it.
 *   tap(el) -> Promise (resolves at the moment of contact) · point(el) · say(text, mood) -> Promise · idle()
 */
(function () {
  'use strict';
  var W = typeof window !== 'undefined' ? window : this;
  if (!W || W.LucaAgent) return;
  var D = W.document;
  var HAS_DOM = !!(D && typeof D.querySelectorAll === 'function' && typeof D.addEventListener === 'function' && W.HTMLElement);
  var VERSION = '1.0.0';
  var LOADED_AT = Date.now();

  var cfg = { fast: false, trace: false };
  try { cfg.trace = /[?&#]trace=1\b/.test(String(W.location && W.location.href)); } catch (e) { /* no location */ }

  /* ---------------- canonical names (BRIEF §5) ---------------- */
  var ROUTES = ['home', 'vendors', 'vendor', 'compounds', 'compound', 'bidding', 'bid', 'bids-won', 'intelligence', 'coas',
    'pricing', 'apply', 'cart', 'checkout', 'track', 'about', 'vendor-desk'];
  var KEYS = ['search', 'bidlist', 'cart', 'heatmap', 'bidboard', 'signals', 'rankings', 'rising', 'checkout',
    // round 3 (qa/r3/BRIEF.md): the 24-hour bid room, the checkout choice, Live bids and the Vendor desk
    'bid.timer', 'bid.skip24', 'bid.buyfull', 'bid.resubmit', 'checkout.bid', 'checkout.buy',
    'winsfeed', 'winsstats', 'winslive', 'winsdesign', 'winsfilter', 'winsstart',
    'desk.vendor', 'desk.lang', 'desk.stats', 'desk.inbox', 'desk.offer', 'desk.send'];
  var PKEY = { vendor: 'slug', compound: 'slug', bid: 'id', track: 'order' };
  var PARENT = { vendor: 'vendors', compound: 'compounds', bid: 'bidding', 'bids-won': 'bidding', 'vendor-desk': 'bidding', checkout: 'cart' };
  var SEARCHABLE = { vendor: 1, compound: 1 };
  var TITLES = { home: 'Home', vendors: 'Vendors', vendor: 'Vendor', compounds: 'Compounds', compound: 'Compound',
    bidding: 'Bidding', bid: 'Your bid room', 'bids-won': 'Live bids', intelligence: 'Intelligence', coas: 'COA library',
    pricing: 'Pricing', apply: 'Apply', cart: 'Cart', checkout: 'Checkout', track: 'Track an order', about: 'About', 'vendor-desk': 'Vendor desk' };
  function isKey(q) {
    if (KEYS.indexOf(q) >= 0) return true;
    var m = /^(nav|vendor|compound|listing|score|bid):(.+)$/.exec(q);
    return !!m && (m[1] !== 'nav' || ROUTES.indexOf(m[2]) >= 0);
  }

  /* aliases: what people call things -> canonical routes and keys */
  var ROUTE_ALIASES = {
    home: ['home', 'homepage', 'home page', 'front page', 'main page', 'start page', 'landing page', 'the start', 'beginning'],
    vendors: ['vendors', 'vendor list', 'vetted vendors', 'verified vendors', 'vetted vendor', 'verified vendor list',
      'vendor directory', 'directory', 'all vendors', 'vendor dossiers', 'dossiers', 'suppliers', 'sellers', 'vendor page'],
    compounds: ['compounds', 'catalog', 'catalogue', 'market board', 'the market', 'market', 'shop', 'store', 'products',
      'peptides', 'all compounds', 'browse', 'shop by compound', 'instruments', 'compound list'],
    bidding: ['bidding', 'how bidding works', 'auction', 'auctions', 'bid page', 'bids', 'post a bid', 'start a bid',
      'start an auction', 'bidding page'],
    'bids-won': ['live bids', 'live bid', 'the live bids', 'live board', 'the board', 'recent wins', 'bid feed', 'wins feed', 'live feed',
      'bids won', 'recent bids', 'recent bids won', 'winning bids', 'won bids', 'public ledger', 'ledger', 'live bids page'],
    'vendor-desk': ['vendor desk', 'the vendor desk', 'vendor side', 'the vendor side', 'what vendors see', 'vendor view',
      'vendor inbox', 'seller desk', 'supplier desk', 'vendor dashboard', 'desk'],
    intelligence: ['intelligence', 'market intelligence', 'insights', 'market data', 'analytics', 'stats', 'statistics',
      'market signals page', 'intel'],
    coas: ['coas', 'coa', 'coa library', 'coas library', 'lab reports', 'lab report library', 'lab report', 'reports',
      'certificates', 'certificates of analysis', 'test results', 'lab results', 'library', 'testing reports', 'c o a library'],
    pricing: ['pricing', 'vendor pricing', 'plans', 'vendor plans', 'vendor plan', 'membership', 'price plans', 'fees',
      'vendor fees', 'plan'],
    apply: ['apply', 'application', 'apply as vendor', 'apply as a vendor', 'vendor application', 'become a vendor', 'sell',
      'sell on the grey', 'join as a vendor', 'list my shop', 'apply to list'],
    cart: ['cart page', 'full cart', 'view cart'],
    checkout: ['checkout', 'check out', 'checkout page'],
    track: ['track', 'tracking', 'track order', 'track an order', 'track my order', 'order tracking', 'my orders', 'orders',
      'track a package', 'tracking page'],
    about: ['about', 'about us', 'about the grey', 'standards', 'compliance', 'how we verify', 'policies', 'mission']
  };
  var KEY_ALIASES = {
    heatmap: ['heat map', 'heatmap', 'the map', 'map', 'buyer map', 'activity map', 'buyer activity', 'world map', 'globe',
      'buyer heat map', 'heat'],
    signals: ['signals', 'market signals', 'signal'],
    rankings: ['rankings', 'vendor rankings', 'ranking', 'leaderboard', 'top vendors', 'league table'],
    rising: ['rising', 'fast rising', 'fast rising compounds', 'trending', 'trending compounds', 'rising compounds', 'risers'],
    bidlist: ['bid list', 'bidlist', 'my bid list', 'bid tray', 'my list', 'the list'],
    cart: ['cart', 'my cart', 'basket', 'shopping cart', 'bag', 'shopping bag'],
    search: ['search', 'search bar', 'search box', 'search field', 'searchbar', 'command bar', 'command k'],
    bidboard: ['bid board', 'bidboard', 'auction room', 'bids board', 'live bid board', 'offers board', 'my offers'],
    checkout: ['checkout button'],
    'bid.timer': ['timer', 'the timer', 'countdown', 'the countdown', 'bid timer', 'the clock', '24 hour timer', 'twenty four hour timer'],
    'bid.skip24': ['skip ahead', 'skip ahead 24 hours', 'skip 24 hours', 'skip button', 'demo control', 'skip ahead button'],
    'bid.buyfull': ['buy at full price', 'full price', 'full price button', 'buy at list price'],
    'bid.resubmit': ['send it out again', 'send out again', 'resubmit', 'resubmit button', 'send again'],
    'checkout.bid': ['send it out to bid', 'send out to bid', 'send to bid', 'bid instead', 'bid option', 'send it to bid'],
    'checkout.buy': ['buy now', 'buy now button', 'just check out', 'buy at listed prices', 'buy option'],
    winsfeed: ['wins feed', 'win feed', 'winning bids list', 'the feed'],
    winsstats: ['wins stats', 'win stats', 'savings stats', 'the stats'],
    winslive: ['live toggle', 'live switch', 'pause live'],
    winsdesign: ['design switch', 'feed design', 'layout switch', 'view switch'],
    winsfilter: ['wins filter', 'feed filter'],
    winsstart: ['start bidding button', 'start a bid button'],
    'desk.vendor': ['vendor picker', 'acting as', 'vendor switch', 'vendor selector'],
    'desk.lang': ['language switch', 'language toggle', 'language', 'chinese english switch'],
    'desk.stats': ['desk stats', 'vendor stats'],
    'desk.inbox': ['inbox', 'vendor requests', 'bid requests', 'request inbox'],
    'desk.offer': ['offer form', 'the offer form', 'offer box', 'your offer'],
    'desk.send': ['send offer', 'send offer button', 'send my offer']
  };
  var KEY_ROUTE = { heatmap: 'intelligence', signals: 'intelligence', rankings: 'intelligence', rising: 'intelligence',
    bidboard: 'bid', checkout: 'cart', 'bid.timer': 'bid', 'bid.skip24': 'bid', 'bid.buyfull': 'bid', 'bid.resubmit': 'bid',
    'checkout.bid': 'checkout', 'checkout.buy': 'checkout', winsfeed: 'bids-won', winsstats: 'bids-won', winslive: 'bids-won',
    winsdesign: 'bids-won', winsfilter: 'bids-won', winsstart: 'bids-won', 'desk.vendor': 'vendor-desk', 'desk.lang': 'vendor-desk',
    'desk.stats': 'vendor-desk', 'desk.inbox': 'vendor-desk', 'desk.offer': 'vendor-desk', 'desk.send': 'vendor-desk' };
  var OPENERS = { bidlist: 1, cart: 1, search: 1 };   // keys whose element opens something in place (tap, don't point)

  /* ---------------- small utilities ---------------- */
  function noop() {}
  var subs = {};
  function on(evt, fn) { if (typeof fn !== 'function') return noop; (subs[evt] = subs[evt] || []).push(fn); return function () { off(evt, fn); }; }
  function off(evt, fn) { if (subs[evt]) subs[evt] = subs[evt].filter(function (f) { return f !== fn; }); }
  function emit(evt, payload) {
    (subs[evt] || []).slice().forEach(function (f) { try { f(payload); } catch (e) { /* a listener's bug is not ours to surface */ } });
  }
  function trace(kind, detail) {
    if (!cfg.trace) return;
    try { var t = W.__lucaTrace || (W.__lucaTrace = []); t.push({ t: Date.now(), kind: kind, detail: detail || {} }); if (t.length > 1000) t.splice(0, t.length - 1000); } catch (e) { /* frozen window */ }
  }
  function ms(n) { return cfg.fast ? Math.max(0, Math.round(n / 4)) : n; }

  /* a cancellable plan: run() and go() own one; nested steps share it */
  function Ctl(ext) {
    var c = { aborted: false, reason: '', fns: [] };
    c.abort = function (r) { if (c.aborted) return; c.aborted = true; c.reason = r || 'cancelled'; c.fns.splice(0).forEach(function (f) { try { f(); } catch (e) { /* ignore */ } }); };
    c.onAbort = function (f) { if (c.aborted) f(); else c.fns.push(f); };
    if (ext) {
      if (ext.aborted) c.abort('cancelled');
      else if (typeof ext.addEventListener === 'function') ext.addEventListener('abort', function () { c.abort('cancelled'); });
      else if (typeof ext.onAbort === 'function') ext.onAbort(function () { c.abort('cancelled'); });
    }
    return c;
  }
  function sleep(n, ctl) {
    return new Promise(function (res) { var t = setTimeout(res, Math.max(0, n)); if (ctl) ctl.onAbort(function () { clearTimeout(t); res(); }); });
  }
  function settle(p, n) { return Promise.race([Promise.resolve(p).then(null, noop), sleep(n)]); }
  /* resolves with the first truthy fn() value, or null after maxMs (or on abort) */
  function poll(fn, maxMs, every, ctl) {
    return new Promise(function (res) {
      var t0 = Date.now();
      (function tick() {
        if (ctl && ctl.aborted) return res(null);
        var v = null; try { v = fn(Date.now() - t0); } catch (e) { v = null; }
        if (v) return res(v);
        if (Date.now() - t0 >= maxMs) return res(null);
        setTimeout(tick, every || 80);
      })();
    });
  }
  function GP() { return W.GreyPage || null; }
  function G() { return W.Grey || null; }
  function reduced() { try { return !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function gateOpen() { try { return !!D && D.documentElement.getAttribute('data-gate') === 'open'; } catch (e) { return false; } }
  function curRoute() { var P = GP(); return { route: (P && P.route) || 'home', params: (P && P.params) || {} }; }
  function onRoute(route, params) {
    var c = curRoute(); if (c.route !== route) return false;
    var k = PKEY[route]; params = params || {};
    return !(k && params[k] != null && params[k] !== '' && String(c.params[k] || '') !== String(params[k]));
  }
  function slugParam() { var p = curRoute().params; return (p && (p.slug || p.id)) || ''; }

  /* ---------------- text ---------------- */
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/&/g, ' and ').replace(/[’'`]/g, '').replace(/\.(?!\d)/g, ' ')
      .replace(/[^a-z0-9+$%.]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  var STOP = { the: 1, a: 1, an: 1, my: 1, our: 1, your: 1, this: 1, that: 1, page: 1, button: 1, link: 1, tab: 1, section: 1,
    please: 1, on: 1, of: 1, for: 1, to: 1, and: 1, in: 1, icon: 1 };
  function stem(w) { return w.length > 3 && /s$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w; }
  function toks(s, keepStop) { return norm(s).split(' ').filter(function (w) { return w && (keepStop || !STOP[w]); }).map(stem); }
  /* 0..1: how well a visible label answers a query */
  function textScore(q, label) {
    var nq = norm(q), nl = norm(label);
    if (!nq || !nl) return 0;
    if (nl === nq) return 1;
    if (nl.length > 260) nl = nl.slice(0, 260);
    var pad = ' ' + nl + ' ';
    if (nl.indexOf(nq) === 0 && nq.length >= 3) return nl.length <= nq.length + 18 ? 0.92 : 0.86;
    if (pad.indexOf(' ' + nq + ' ') >= 0 && nq.length >= 3) return 0.84;
    var qt = toks(nq), lt = toks(nl);
    if (!qt.length || !lt.length) return 0;
    var hit = 0;
    qt.forEach(function (w) { if (lt.indexOf(w) >= 0 || (w.length >= 4 && lt.some(function (x) { return x.indexOf(w) === 0; }))) hit++; });
    if (hit === qt.length) return Math.min(0.8, 0.66 + 0.14 * (qt.length / lt.length)) * (lt.length > qt.length * 4 ? 0.85 : 1);
    var ratio = hit / qt.length;
    return ratio >= 0.6 ? 0.35 + 0.3 * ratio : 0;
  }
  function aliasHits(q) {   // -> {routes: [[route, score]], keys: [[key, score]]}
    var out = { routes: [], keys: [] };
    var nq = norm(q).replace(/^(the|my|our|your|this|that) /, '');
    var bare = nq.replace(/ (page|section|tab|area|screen|panel)$/, '');
    function scan(map, into) {
      Object.keys(map).forEach(function (k) {
        var best = 0;
        map[k].forEach(function (a) {
          var na = norm(a);
          if (na === nq || na === bare) best = Math.max(best, 0.95);
          else if (na.length >= 5 && na.indexOf(' ') > 0 && (' ' + nq + ' ').indexOf(' ' + na + ' ') >= 0) best = Math.max(best, 0.8);
        });
        if (best) into.push([k, best]);
      });
    }
    scan(ROUTE_ALIASES, out.routes); scan(KEY_ALIASES, out.keys);
    return out;
  }
  function isKeyAlias(q) { return aliasHits(q).keys.some(function (x) { return x[1] >= 0.95; }); }
  function isAlias(q) { var h = aliasHits(q); return h.routes.some(function (x) { return x[1] >= 0.95; }) || h.keys.some(function (x) { return x[1] >= 0.95; }); }
  function entityHits(q) {   // -> [[key, score]] for vendor and compound names in the query
    var out = [], g = G(); if (!g) return out;
    var nq = norm(q); if (!nq || nq.length < 2) return out;
    try {
      var want = /\b(score|breakdown|rating|grey score)\b/.test(nq), vs = [];
      var v0 = g.vendor(q); if (v0) vs.push(v0);
      (g.findVendors(q) || []).forEach(function (v) { if (vs.indexOf(v) < 0) vs.push(v); });
      if (!vs.length && nq.length >= 3) (g.vendors() || []).forEach(function (v) { if (norm(v.name).indexOf(nq.replace(/ (score|breakdown|rating|card|page)$/, '')) === 0) vs.push(v); });
      vs.slice(0, 3).forEach(function (v, i) {
        var s = 0.93 - i * 0.04; if (want) out.push(['score:' + v.slug, s + 0.03]); out.push(['vendor:' + v.slug, s]);
        out.push(['listing^' + v.slug + '|', s - 0.05]);   // the vendor's offer rows on a compound page
      });
      var cs = (g.findCompounds(q) || []).map(function (f) { return f.compound; });
      cs.slice(0, 3).forEach(function (c, i) { out.push(['compound:' + c.slug, 0.92 - i * 0.04]); });
    } catch (e) { /* data not ready */ }
    return out;
  }
  function vendorName(slug) { try { var v = G() && G().vendor(slug); return v ? v.name : String(slug || ''); } catch (e) { return String(slug || ''); } }
  function compoundName(slug) { try { var c = G() && G().compound(slug); return c ? c.name : String(slug || ''); } catch (e) { return String(slug || ''); } }
  function poss(name) { return /s$/i.test(name) ? name + '\u2019' : name + '\u2019s'; }

  /* ---------------- DOM helpers ---------------- */
  var UI_SEL = '[data-luca-ui],.l1-root,.l2-root,#l2-panel,[data-luca-agent]';
  var LAYER_SEL = '[role=dialog],[aria-modal="true"],dialog[open],.drawer,.ob-drawer,[data-luca-avoid]';
  var MENU_SEL = '[data-act=menu],.menu-btn,.hamburger,[data-menu-toggle],button[aria-label*="menu" i],[aria-controls*="menu" i],[aria-controls*="mnav" i]';
  var POOL = 'a[href],button,[role=button],[role=tab],[role=link],[role=option],[role=menuitem],[role=switch],[role=checkbox],' +
    'summary,input:not([type=hidden]),select,textarea,[data-luca],[data-luca-figure],[data-luca-ask],h1,h2,h3';
  var CLICKABLE = 'a[href],button,input,select,textarea,summary,label,[role=button],[role=tab],[role=link],[role=option],' +
    '[role=menuitem],[role=checkbox],[role=switch],[onclick],[data-act],[tabindex]:not([tabindex="-1"])';
  function isEl(x) { return !!(x && x.nodeType === 1 && typeof x.getBoundingClientRect === 'function'); }
  function qsa(sel, root) { try { return Array.prototype.slice.call((root || D).querySelectorAll(sel)); } catch (e) { return []; } }
  function cssEsc(s) { s = String(s); try { return W.CSS && W.CSS.escape ? W.CSS.escape(s) : s.replace(/["\\]/g, '\\$&'); } catch (e) { return s.replace(/["\\]/g, '\\$&'); } }
  function inUI(el) { try { return !!(el && el.closest && el.closest(UI_SEL)); } catch (e) { return false; } }
  function rectOf(el) { try { return el.getBoundingClientRect(); } catch (e) { return null; } }
  function vw() { return W.innerWidth || 1440; }
  function vh() { return W.innerHeight || 900; }
  function cs(el) { try { return W.getComputedStyle(el); } catch (e) { return null; } }
  function clipped(el, r) {
    var p = el.parentElement, n = 0;
    while (p && p !== D.body && n++ < 10) {
      var s = cs(p);
      if (s && (s.overflowX !== 'visible' || s.overflowY !== 'visible')) {
        var pr = p.getBoundingClientRect();
        if (r.bottom <= pr.top + 1 || r.top >= pr.bottom - 1 || r.right <= pr.left + 1 || r.left >= pr.right - 1) {
          var sy = /(auto|scroll)/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 2;
          var sx = /(auto|scroll)/.test(s.overflowX) && p.scrollWidth > p.clientWidth + 2;
          if (!sy && !sx) return true;   // hidden by a clipping box (a folded list), not just scrolled away
        }
      }
      p = p.parentElement;
    }
    return false;
  }
  function visible(el) {
    if (!isEl(el) || !el.isConnected) return false;
    try {
      if (el.closest('[hidden],[inert],[aria-hidden="true"]')) return false;
      var r = el.getBoundingClientRect(); if (r.width < 1 && r.height < 1) return false;
      if (r.right <= 0 || r.left >= vw()) return false;   // parked off-canvas (closed side menus)
      var s = cs(el); if (!s || s.visibility === 'hidden' || s.display === 'none') return false;
      return !clipped(el, r);
    } catch (e) { return false; }
  }
  function enabled(el) {
    try { return !(el.disabled || el.getAttribute('aria-disabled') === 'true' || el.closest('fieldset[disabled]')); } catch (e) { return true; }
  }
  function interactive(el) { try { return el.matches(CLICKABLE); } catch (e) { return false; } }
  function usable(el, mode) {
    if (!visible(el) || inUI(el)) return false;
    if (mode === 'see') return true;
    if (!enabled(el)) return false;
    if (interactive(el)) { var s = cs(el); if (s && s.pointerEvents === 'none') return false; }
    return true;
  }
  function inView(el) { var r = rectOf(el); return !!r && r.bottom > 0 && r.top < vh() && r.right > 0 && r.left < vw(); }
  function headerBottom() {
    var h = D.querySelector('header'); if (!h) return 0;
    var s = cs(h); if (!s || (s.position !== 'fixed' && s.position !== 'sticky')) return 0;
    var r = h.getBoundingClientRect(); return r.bottom > 0 && r.top < 40 ? Math.min(r.bottom, 160) : 0;
  }
  function comfortable(el) {   // in view, clear of the header and of Luca's floor band
    var r = rectOf(el); if (!r) return false;
    var top = headerBottom(), bot = vh() - 110, cy = r.top + Math.min(r.height, 140) / 2;
    return cy > top + 6 && cy < bot && r.left >= -2 && r.right <= vw() + 2;
  }
  function isFixed(el) {
    for (var p = el, n = 0; p && p !== D.body && n < 14; p = p.parentElement, n++) {
      var s = cs(p); if (s && s.position === 'fixed') return true;
      if (s && s.position === 'sticky') { var r = p.getBoundingClientRect(); if (r.top <= 2) return true; }
    }
    return false;
  }
  function mainEl() { return D.querySelector('main') || D.getElementById('main') || D.querySelector('[role=main]') || D.body; }
  function layerOf(el) { try { return el.closest(LAYER_SEL); } catch (e) { return null; } }
  function inFooter(el) { try { return !!el.closest('footer,[role=contentinfo]'); } catch (e) { return false; } }
  function inHeader(el) { try { return !!el.closest('header,[role=banner]'); } catch (e) { return false; } }
  function labelOf(el) {
    if (!isEl(el)) return '';
    var s = '';
    try {
      s = el.getAttribute('aria-label') || '';
      if (!s) { var lb = el.getAttribute('aria-labelledby'); if (lb) s = lb.split(/\s+/).map(function (id) { var n = D.getElementById(id); return n ? n.textContent : ''; }).join(' '); }
      if (!s && el.labels && el.labels.length) { var lt = el.labels[0].textContent || ''; s = el.labels[0].contains(el) ? lt.replace(el.textContent || '', ' ') : lt; }
      if (!s && el.tagName !== 'SELECT') s = el.textContent || '';
      if (!String(s).trim()) s = el.getAttribute('title') || el.getAttribute('placeholder') || el.getAttribute('alt') || el.getAttribute('name') || (el.tagName === 'SELECT' ? '' : el.value) || '';
    } catch (e) { s = ''; }
    return String(s).replace(/\s+/g, ' ').trim().slice(0, 200);
  }
  function spacedText(el) {   // text with a space between separate text nodes ("Apex Peptide Labs Canada", not "LabsCanada")
    var out = [], n = 0;
    try { var tw = D.createTreeWalker(el, 4, null), t; while ((t = tw.nextNode()) && n++ < 60) { var v = t.nodeValue.replace(/\s+/g, ' ').trim(); if (v) out.push(v); } } catch (e) { /* detached */ }
    return out.join(' ');
  }
  function shortText(el) { var t = spacedText(el); return t && t.length <= 32 ? t : labelOf(el).slice(0, 40); }
  function keyOf(el) { try { return el.getAttribute('data-luca') || null; } catch (e) { return null; } }
  function matchLabel(el) {   // what a query is matched against: entity names for keyed cards, labels otherwise
    var k = keyOf(el), m = k && /^(vendor|compound|score|listing):(.+)$/.exec(k);
    if (m) {
      if (m[1] === 'vendor' || m[1] === 'score') return vendorName(m[2]);
      if (m[1] === 'compound') return compoundName(m[2]);
    }
    var fig = el.getAttribute && el.getAttribute('data-luca-figure');
    if (fig) return (el.getAttribute('data-luca-label') || '') + ' ' + fig;
    var l = labelOf(el);
    return l.length > 160 ? '' : l;
  }

  /* where a link leads, as a canonical route */
  function parseHash(h) {
    h = String(h || ''); if (h === '#' || h === '') return null;
    h = h.replace(/^#!?/, '');
    var qi = h.indexOf('?'), path = qi >= 0 ? h.slice(0, qi) : h, qs = qi >= 0 ? h.slice(qi + 1) : '';
    if (path.charAt(0) !== '/' && path !== '') return null;   // in-page anchors (#main, #top)
    var parts = path.split('/').filter(Boolean).map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } });
    if (!parts.length) return { route: 'home', params: {} };
    if (ROUTES.indexOf(parts[0]) < 0) return null;
    var p = {}; if (parts[1] && PKEY[parts[0]]) p[PKEY[parts[0]]] = parts[1];
    qs.split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); try { p[decodeURIComponent(i < 0 ? kv : kv.slice(0, i))] = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1)); } catch (e) { /* bad escape */ } });
    return { route: parts[0], params: p };
  }
  function routeOf(el) {
    if (!isEl(el)) return null;
    try {
      var href = el.getAttribute('href') || el.getAttribute('data-href') || '';
      var dr = el.getAttribute('data-route');
      if (!href && dr != null) {
        if (ROUTES.indexOf(dr) < 0 && dr !== '') return null;
        var pp = {}; if (PKEY[dr] && el.getAttribute('data-slug')) pp[PKEY[dr]] = el.getAttribute('data-slug');
        return { route: dr || 'home', params: pp };
      }
      if (!href) return null;
      var i = href.indexOf('#'); if (i < 0) return null;
      if (i > 0) { var u = new URL(href, W.location.href); if (u.origin !== W.location.origin || u.pathname !== W.location.pathname) return null; }
      return parseHash(href.slice(i));
    } catch (e) { return null; }
  }
  function paramsMatch(route, got, want) {
    var k = PKEY[route]; if (!k || !want || want[k] == null || want[k] === '') return true;
    return !!got && String(got[k] || '') === String(want[k]);
  }
  /* the element to actually click inside a target (a card's own link to its page, or the target itself) */
  function actionable(el, route, params) {
    if (!isEl(el)) return el;
    try {
      if (el.matches(CLICKABLE)) return el;
      var k = keyOf(el), m = k && /^(vendor|compound):(.+)$/.exec(k);
      var want = route ? { route: route, params: params || {} } : m ? { route: m[1], params: { slug: m[2] } } : null;
      var links = qsa('a[href],[data-route],button,[role=button],[role=link]', el).filter(function (x) { return visible(x); });
      if (want) { var hit = links.filter(function (x) { var r = routeOf(x); return r && r.route === want.route && paramsMatch(want.route, r.params, want.params); })[0]; if (hit) return hit; }
      var anyLink = links.filter(function (x) { return routeOf(x); });
      if (anyLink.length === 1) return anyLink[0];
      var p = el.closest(CLICKABLE); if (p) return p;
    } catch (e) { /* fall through */ }
    return el;
  }
  function menuToggle() { var m = qsa(MENU_SEL).filter(function (e) { return usable(e); }); return m[0] || null; }
  function isMenuToggle(el) { try { return el.matches(MENU_SEL); } catch (e) { return false; } }
  function heading() {
    var m = mainEl(), hs = qsa('h1,[data-luca-heading]', m).filter(function (e) { return visible(e) && !inUI(e); });
    if (!hs.length) hs = qsa('h2', m).filter(function (e) { return visible(e) && !inUI(e); });
    return hs.filter(inView)[0] || hs[0] || null;
  }
  /* a spot beside el, for follow mode: Luca stands next to what was clicked, never on top of it */
  function beside(el) {
    var r = rectOf(el) || { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }, w = 96, gap = 14;
    var x, y = Math.max(headerBottom() + 8, Math.min(vh() - 140, r.top + r.height / 2 - 20));
    if (r.right + gap + w < vw() - 8) x = r.right + gap;
    else if (r.left - gap - w > 8) x = r.left - gap - w;
    else { x = Math.max(8, Math.min(vw() - w - 8, r.left)); y = r.bottom + gap < vh() - 120 ? r.bottom + gap : Math.max(8, r.top - gap - 90); }
    return { left: x, top: y, width: w, height: 1, right: x + w, bottom: y + 1, x: x, y: y, beside: el };
  }
  function centerOf(el) {
    var r = rectOf(el) || { left: 0, top: 0, width: 0, height: 0 };
    var l = Math.max(0, r.left), t = Math.max(0, r.top), rr = Math.min(vw(), r.left + r.width), b = Math.min(vh(), r.top + r.height);
    if (rr <= l || b <= t) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    return { x: (l + rr) / 2, y: t + Math.min(b - t, 120) / 2 };
  }
  function covered(el) {
    try {
      var c = centerOf(el); if (c.x < 0 || c.y < 0 || c.x > vw() || c.y > vh()) return false;
      var top = D.elementFromPoint(c.x, c.y); if (!top) return false;
      if (top === el || el.contains(top) || inUI(top)) return false;
      if (top.contains(el)) return false;
      return true;
    } catch (e) { return false; }
  }

  /* ---------------- describe ---------------- */
  function where(el) {
    try {
      if (inFooter(el)) return ' in the footer';
      if (el.closest('#mnav,.mnav,.mobile-nav,[class*="menu-panel"],[class*="drawer-nav"]') && !inHeader(el)) return ' in the menu';
      if (layerOf(el)) return ' in the open panel';
      if (inHeader(el) || (el.closest('nav') && !el.closest('main'))) return ' in the header';
    } catch (e) { /* detached */ }
    return '';
  }
  function cardWord(el) {
    try {
      if (/^(TR)$/.test(el.tagName) || el.getAttribute('role') === 'row') return 'row';
      if (/^H[1-3]$/.test(el.tagName)) return 'header';
      var r = el.getBoundingClientRect(); if (r.height < 64 && r.width > 360) return 'row';
    } catch (e) { /* ignore */ }
    return 'card';
  }
  function roleWord(el) {
    var t = el.tagName, type = (el.getAttribute('type') || '').toLowerCase(), role = el.getAttribute('role');
    if (role === 'tab') return 'tab';
    if (role === 'option' || role === 'menuitem') return 'option';
    if (t === 'SELECT') return 'menu';
    if (t === 'INPUT' && (type === 'checkbox' || type === 'radio')) return 'checkbox';
    if (t === 'INPUT' || t === 'TEXTAREA') return 'box';
    if (/^H[1-3]$/.test(t)) return 'heading';
    if (t === 'A' || role === 'link') return 'link';
    if (t === 'BUTTON' || role === 'button' || t === 'SUMMARY') return 'button';
    return 'section';
  }
  var KEY_WORDS = { heatmap: 'the buyer heat map', bidboard: 'the live bid board', signals: 'the market signals',
    rankings: 'the vendor rankings', rising: 'the fast-rising compounds' };
  function describe(el) {
    if (!isEl(el)) return '';
    try {
      var key = keyOf(el), m = key && /^(nav|vendor|compound|listing|score|bid):(.+)$/.exec(key);
      if (m) {
        if (m[1] === 'nav') return 'the ' + (shortText(el) || TITLES[m[2]] || m[2]) + ' link' + where(el);
        if (m[1] === 'vendor') return poss(vendorName(m[2])) + ' ' + cardWord(el);
        if (m[1] === 'compound') return 'the ' + compoundName(m[2]) + ' ' + cardWord(el);
        if (m[1] === 'score') return poss(vendorName(m[2])) + ' Grey Score breakdown';
        if (m[1] === 'listing') { var l = G() && G().listing(m[2]); return l ? poss(l.vendor) + ' ' + l.size + ' ' + l.compound + ' offer' : 'that offer'; }
        if (m[1] === 'bid') { var bv = bidVendor(m[2]); return bv ? poss(bv) + ' bid' : 'that bid'; }
      }
      if (key === 'search') return el.matches('input,textarea') ? 'the search box' : 'the search button';
      if (key === 'bidlist' || key === 'cart') return 'the ' + (key === 'cart' ? 'cart' : 'Bid List') + ' button';
      if (key === 'checkout') return el.matches('a,button') ? 'the checkout button' : 'checkout';
      if (KEY_WORDS[key]) return KEY_WORDS[key];
      var P = GP();
      if (P && P.target && !key) {   // an open drawer panel stands in for 'bidlist' / 'cart'
        try { if (P.target('bidlist') === el && !el.matches('[data-luca]')) return 'your Bid List'; if (P.target('cart') === el && !el.matches('[data-luca]')) return 'your cart'; } catch (e) { /* page busy */ }
      }
      var fig = el.getAttribute('data-luca-figure');
      if (fig) return el.getAttribute('data-luca-label') || ('the ' + fig.replace(/[-_]/g, ' ') + ' chart');
      if (isMenuToggle(el)) return 'the menu button';
      var ro = routeOf(el);
      if (ro && ro.route === 'vendor' && ro.params.slug) return 'the ' + vendorName(ro.params.slug) + ' link' + where(el);
      if (ro && ro.route === 'compound' && ro.params.slug) return 'the ' + compoundName(ro.params.slug) + ' link' + where(el);
      var lab = el.getAttribute('aria-label') || (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) ? labelOf(el) : spacedText(el) || labelOf(el));
      lab = String(lab).replace(/\s+/g, ' ').trim();
      if (lab.length > 48) lab = lab.slice(0, 46).replace(/\s+\S*$/, '') + '\u2026';
      var rw = roleWord(el);
      if (!lab) return 'this ' + rw;
      return 'the ' + lab + ' ' + rw + (rw === 'link' ? where(el) : '');
    } catch (e) { return 'that'; }
  }
  function bidVendor(bidId) {
    try { var all = G().bids.all() || []; for (var i = 0; i < all.length; i++) for (var j = 0; j < (all[i].bids || []).length; j++) if (all[i].bids[j].id === bidId) { var b = all[i].bids[j]; return b.vendorName || vendorName(b.vendor); } } catch (e) { /* no bids */ }
    return '';
  }

  /* ---------------- safety ---------------- */
  var RX = {
    order: /\b(place\b[\w\s-]{0,16}\border|confirm (and |& )?(pay|order|payment|purchase)|pay( now| \$[\d,.]+)?$|pay now|complete (the |my |this )?(order|purchase|payment)|submit (the |my )?(order|payment)|buy now|purchase now|confirm (the |my )?(order|purchase)|finish (order|checkout)|checkout now)\b/i,
    attest: /\b(i am 21|i'?m 21|i am over 21|21\s?\+|over 21|of legal age|age (gate|check)|attest\w*|i agree|i accept|i confirm|i understand|acknowledge\w*|accept (and|&) (enter|continue)|enter (the )?(store|site|shop|preview|storefront))\b/i,
    attestField: /\b(terms|research use|research purposes|human|veterinary|21|age|agree|confirm|acknowledge|attest|laboratory use)\b/i,
    submit: /\b(submit|send application|apply now|finish application|send my application)\b/i,
    advance: /^\s*(continue|next|review|finish|send|done|proceed|confirm)\b/i,
    autofill: /\b(fill|autofill|auto-fill|prefill|pre-fill)\b[\w\s-]{0,14}\b(details|form|fields|info|information|address)\b/i,
    destructive: /\b(delete|clear|remove|empty|discard|reset|erase|cancel (the |my |this )?(order|request|bid|auction))\b/i,
    accept: /^\s*(accept|award)\b|\baccept (this |the )?bid\b/i,
    personal: /\b(full ?name|first ?name|last ?name|given ?name|family ?name|surname|your name|name|e-?mail|address|street|city|town|post ?code|postal|zip|phone|tel|telephone|mobile|organi[sz]ation|company|institution|contact)\b/i
  };
  function no(reason) { return { ok: false, reason: reason }; }
  function isField(el) { return !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName); }
  function fieldLabel(el) {
    var s = [];
    try {
      s.push(el.getAttribute('aria-label') || '', el.getAttribute('placeholder') || '', el.getAttribute('name') || '', el.id || '', el.getAttribute('autocomplete') || '');
      if (el.labels) for (var i = 0; i < el.labels.length; i++) s.push(el.labels[i].textContent);
      var l = el.closest('label'); if (l) s.push(String(l.textContent || '').replace(el.textContent || '', ' '));
    } catch (e) { /* detached */ }
    return s.join(' ').replace(/\s+/g, ' ');
  }
  function isPersonal(el) {
    if (!isField(el)) return false;
    var type = (el.getAttribute('type') || '').toLowerCase();
    if (type === 'email' || type === 'tel' || type === 'password') return true;
    if (type === 'search' || type === 'number' || type === 'range' || type === 'checkbox' || type === 'radio') return false;
    if (el.getAttribute('data-luca') === 'search') return false;
    var ac = (el.getAttribute('autocomplete') || '').toLowerCase();
    if (/(^|\s)(name|given-name|family-name|email|tel|street-address|address-line\d|postal-code|organization|address-level\d)/.test(ac)) return true;
    return RX.personal.test(fieldLabel(el).replace(/\bsearch\b.*$/i, ''));
  }
  function isSearchForm(f) { try { return f.getAttribute('role') === 'search' || !!f.querySelector('input[type=search],[data-luca=search]'); } catch (e) { return false; } }
  function sensitiveForm(f) {
    if (!f) return false;
    try {
      if (isSearchForm(f)) return false;
      var r = curRoute().route; if (r === 'checkout' || r === 'apply') return true;
      return qsa('input,select,textarea', f).some(function (x) {
        var t = (x.getAttribute('type') || '').toLowerCase();
        return isPersonal(x) || ((t === 'checkbox' || t === 'radio') && RX.attestField.test(fieldLabel(x)));
      });
    } catch (e) { return true; }
  }
  function canClick(el) {
    if (!isEl(el)) return no('missing');
    try {
      if (inUI(el)) return no('luca-ui');
      var a = el.closest('a,button,input,select,textarea,label,summary,[role=button],[role=checkbox],[role=switch],[role=tab],[role=link],[role=option],[role=menuitem]') || el;
      if (el.closest('[data-luca-noclick]') || a.closest('[data-luca-noclick]')) return no('noclick');
      if (!enabled(a)) return no('disabled');
      var link = a.closest('a[href]');
      if (link) {
        var tg = (link.getAttribute('target') || '').toLowerCase();
        if (tg && tg !== '_self') return no('new-tab');
        var href = String(link.getAttribute('href') || '').trim();
        if (/^(javascript|mailto|tel|sms|data|blob):/i.test(href) || link.hasAttribute('download')) return no('external');
        try { if (new URL(href, W.location.href).origin !== W.location.origin) return no('external'); } catch (e) { /* relative */ }
      }
      if (gateOpen() && a.closest('[role=dialog],[aria-modal="true"],dialog')) return no('attestation');
      if (a.closest('[data-gate],#gate,.gate,.entry-gate')) return no('attestation');
      var tag = a.tagName, type = (a.getAttribute('type') || '').toLowerCase(), lab = labelOf(a);
      if (tag === 'LABEL') { var ctl = a.control || a.querySelector('input'); if (ctl && ctl !== a) return canClick(ctl); }
      if (tag === 'INPUT' && (type === 'checkbox' || type === 'radio') && (RX.attest.test(fieldLabel(a)) || RX.attestField.test(fieldLabel(a)))) return no('attestation');
      if (a.getAttribute('role') === 'checkbox' && RX.attestField.test(lab)) return no('attestation');
      if (isPersonal(a)) return no('personal');
      var words = lab + ' ' + (a.getAttribute('data-act') || '') + ' ' + (a.getAttribute('name') || '');
      if (RX.attest.test(lab)) return no('attestation');
      if (RX.order.test(words)) return no('order');
      if (RX.accept.test(lab) || /^accept/i.test(a.getAttribute('data-act') || '')) return no('accept');
      if (RX.destructive.test(words)) return no('destructive');
      if (RX.autofill.test(lab)) return no('personal');   // "Fill demo details" puts personal data into a form
      var form = a.form || a.closest('form');
      if (form && (type === 'submit' || (tag === 'BUTTON' && !type)) && sensitiveForm(form)) return no('submit');
      var rt = curRoute().route;   // multi-step forms (apply, checkout): moving the form on is the visitor's call
      if ((rt === 'apply' || rt === 'checkout') && RX.advance.test(lab) && (form || a.closest('main'))) return no('submit');
      if (RX.submit.test(lab) && !(form && isSearchForm(form))) return no('submit');
      return { ok: true, reason: '' };
    } catch (e) { return no('missing'); }
  }
  function canType(el) {
    if (!isEl(el)) return no('missing');
    if (inUI(el)) return no('luca-ui');
    if (el.closest && el.closest('[data-luca-noclick]')) return no('noclick');
    if (!enabled(el)) return no('disabled');
    if (isPersonal(el)) return no('personal');
    var type = (el.getAttribute('type') || '').toLowerCase();
    if (type === 'checkbox' || type === 'radio') return canClick(el);
    return { ok: true, reason: '' };
  }

  /* ---------------- find ---------------- */
  function scopeRoot(within) {
    if (!within) return null;
    if (isEl(within)) return within;
    if (within === 'main') return mainEl();
    var r = find(within); return r ? r.el : null;
  }
  function keyCands(key, base, out) {
    var P = GP(), t = null, all = qsa('[data-luca="' + cssEsc(key) + '"]');
    try { t = P && typeof P.target === 'function' ? P.target(key) : null; } catch (e) { t = null; }
    var navRoute = /^nav:(.+)$/.exec(key);
    if (isEl(t)) {
      if (keyOf(t) === key || key === 'bidlist' || key === 'cart') out.push([t, base]);
      else if (navRoute && isMenuToggle(t)) out.push([t, base * 0.6, 'menu']);
      else if (navRoute) { var rr = routeOf(t); if (rr && rr.route === navRoute[1]) out.push([t, base * 0.97]); }
      else out.push([t, base * 0.97]);   // the page's own pick: the visible card for a hidden child, an open drawer
    }
    all.forEach(function (e) { out.push([e, base * 0.98]); });
    if (navRoute && !all.some(function (e) { return visible(e); })) {
      // a page link to that route: near the screen beats the phone menu; one far down the page doesn't (no long scroll)
      var near = function (e) { var q = rectOf(e); return !!q && q.bottom > -vh() * 0.5 && q.top < vh() * 1.5; };
      qsa('a[href*="#"],[data-route]').forEach(function (e) { var r = routeOf(e); if (r && r.route === navRoute[1]) out.push([e, base * (inFooter(e) ? 0.5 : near(e) ? 0.88 : 0.58)]); });
      var mt = menuToggle(); if (mt) out.push([mt, base * 0.6, 'menu']);
    }
    return out;
  }
  function routeLinkCands(route, params, base, out) {
    qsa('a[href*="#"],[data-route],[data-href]').forEach(function (e) { var r = routeOf(e); if (r && r.route === route && paramsMatch(route, r.params, params)) out.push([e, base]); });
  }
  function textCands(q, root, onlyInteractive, base, out) {
    var pool = qsa(onlyInteractive ? POOL.replace(',h1,h2,h3', '') : POOL, root);
    pool.forEach(function (e) {
      var s = textScore(q, matchLabel(e)); if (s < 0.5) return;
      if (/^H[1-3]$/.test(e.tagName)) s *= 0.9;
      out.push([e, s * base]);
    });
  }
  function seeCands(text, root, out) {
    var want = norm(text); if (!want) return;
    var tw; try { tw = D.createTreeWalker(root || mainEl(), 4 /* SHOW_TEXT */, null); } catch (e) { return; }
    var n, seen = 0;
    while ((n = tw.nextNode()) && seen++ < 4000) {
      var v = norm(n.nodeValue); if (!v || v.indexOf(want) < 0) continue;
      var el = n.parentElement; if (!el) continue;
      out.push([el, v === want ? 0.92 : 0.82, null, 'see']);
    }
  }
  function fieldCands(q, root, out) {
    qsa('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),textarea,select', root).forEach(function (e) {
      var s = Math.max(textScore(q, fieldLabel(e)), textScore(q, e.getAttribute('placeholder') || ''));
      if (s >= 0.5) out.push([e, s]);
    });
  }
  function optionCands(q, root, out) {
    qsa('select', root).forEach(function (sel) {
      for (var i = 0; i < sel.options.length; i++) {
        var o = sel.options[i], s = Math.max(textScore(q, o.text), textScore(q, o.value));
        if (s >= 0.8) { out.push([sel, s, null, null, o.text]); return; }
      }
    });
  }
  function firstCands(prefix, root, out) {
    var list = qsa('[data-luca^="' + cssEsc(prefix.indexOf(':') > 0 ? prefix : prefix + ':') + '"]', root || mainEl()).filter(function (e) { return visible(e) && !inUI(e); });
    if (prefix.indexOf('listing') === 0) {
      var g = G(), stocked = list.filter(function (e) { try { var l = g.listing(keyOf(e).slice(8)); return !l || l.in_stock !== false; } catch (er) { return true; } });
      if (stocked.length) list = stocked;
    }
    list.slice(0, 6).forEach(function (e, i) { out.push([e, 1 - i * 0.01]); });
  }
  function candidates(query, opts) {
    if (!HAS_DOM) return [];
    opts = opts || {};
    var q = query, within = opts.within;
    if (q && typeof q === 'object' && !isEl(q)) { within = q.within || within; q = q.q != null ? q.q : (q.query != null ? q.query : q.target); }
    var root = scopeRoot(within); if (within && !root) return [];
    if (isEl(q)) return usable(q) || visible(q) ? [mk(q, 1)] : [];
    q = String(q == null ? '' : q).trim(); if (!q) return [];
    q = q.replace(/@slug\b/g, slugParam());
    var raw = [], mode = null, m;
    try {
      if (/^(this|it|that|there|here|this one|that one)$/i.test(q)) { if (lastPointed && visible(lastPointed)) raw.push([lastPointed, 1]); }
      else if (q === 'heading') { var h = heading(); if (h) raw.push([h, 1]); mode = 'see'; }
      else if (/^(the )?(footer|page footer|bottom of the page)$/i.test(q)) { qsa('footer,[role=contentinfo]').forEach(function (e) { raw.push([e, 1]); }); mode = 'see'; }
      else if ((m = /^(text|see|field|option|first|figure):(.*)$/i.exec(q))) {
        var kind = m[1].toLowerCase(), arg = m[2].trim();
        if (kind === 'text') textCands(arg, root, true, 1, raw);
        else if (kind === 'see') { seeCands(arg, root, raw); mode = 'see'; }
        else if (kind === 'field') fieldCands(arg, root || mainEl(), raw);
        else if (kind === 'option') optionCands(arg, root, raw);
        else if (kind === 'first') firstCands(arg, root, raw);
        else if (kind === 'figure') { qsa('[data-luca-figure="' + cssEsc(arg) + '"]', root).forEach(function (e) { raw.push([e, 1]); }); if (isKey(arg)) keyCands(arg, 0.98, raw); mode = 'see'; }
      } else if (isKey(q)) {
        keyCands(q, 1, raw);
      } else {
        if (/^[a-z0-9:_@.-]+$/i.test(q)) qsa('[data-luca="' + cssEsc(q) + '"]').forEach(function (e) { raw.push([e, 1]); });   // page-specific keys
        var ah = aliasHits(q);
        ah.keys.forEach(function (k) { keyCands(k[0], k[1], raw); });
        ah.routes.forEach(function (r) { if (ah.keys.some(function (k) { return k[0] === r[0] && k[1] >= r[1]; })) return; keyCands('nav:' + r[0], r[1], raw); routeLinkCands(r[0], {}, r[1] * 0.9, raw); });
        entityHits(q).forEach(function (k) {
          if (k[0].indexOf('listing^') === 0) { qsa('[data-luca^="listing:' + cssEsc(k[0].slice(8)) + '"]').forEach(function (e) { raw.push([e, k[1]]); }); return; }
          keyCands(k[0], k[1], raw);
          var em = /^(vendor|compound):(.+)$/.exec(k[0]); if (em) routeLinkCands(em[1], { slug: em[2] }, k[1] * 0.92, raw);
        });
        qsa('[data-luca-figure]', root).forEach(function (e) { var s = Math.max(textScore(q, e.getAttribute('data-luca-figure')), textScore(q, e.getAttribute('data-luca-label') || '')); if (s >= 0.6) raw.push([e, s * 0.97]); });
        textCands(q, root, false, 0.97, raw);
      }
    } catch (e) { /* page mid-render */ }
    // dedupe, scope, filter, nudge, sort
    var best = [], seen = [];
    raw.forEach(function (c) {
      var el = c[0]; if (!isEl(el)) return;
      if (root && !(root === el || root.contains(el))) return;
      var i = seen.indexOf(el);
      if (i >= 0) { if (c[1] > best[i][1]) best[i] = c; return; }
      seen.push(el); best.push(c);
    });
    var out = [];
    best.forEach(function (c) {
      var el = c[0], m2 = c[3] || mode;
      if (c[2] === 'menu' ? !usable(el) : !usable(el, m2)) return;
      var s = c[1];
      if (inView(el)) s += 0.03;
      if (layerOf(el)) s += 0.05;
      if (inFooter(el)) s -= 0.06;
      out.push({ el: el, score: Math.round(s * 1000) / 1000, raw: c[1], via: c[2] || null, option: c[4] || null });
    });
    if (mode === 'see' || (m && m[1] === 'see')) {   // prefer the innermost element that shows the text
      out = out.filter(function (o) { return !out.some(function (p) { return p !== o && o.el.contains(p.el) && p.raw >= o.raw - 0.001; }); });
    }
    out.sort(function (a, b) { return b.score - a.score; });
    return out.slice(0, 12).map(function (o) { return mk(o.el, o.score, o.via, o.option); });
  }
  function mk(el, score, via, option) {
    var r = { el: el, score: score == null ? 1 : score, label: via === 'menu' ? 'the menu button' : describe(el), key: keyOf(el), via: via || null };
    if (option) r.option = option;
    return r;
  }
  function find(query, opts) { var c = candidates(query, opts); return c.length ? c[0] : null; }

  /* ---------------- CSS for the ripple and the ring ---------------- */
  var cssDone = false;
  function injectCss() {
    if (cssDone || !HAS_DOM) return; cssDone = true;
    if (D.getElementById('luca-agent-css')) return;
    var st = D.createElement('style'); st.id = 'luca-agent-css';
    st.textContent =
      '.luca-ripple{position:fixed;z-index:9500;left:0;top:0;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;pointer-events:none;' +
      'background:radial-gradient(circle,rgba(255,255,255,.95) 0,rgba(150,220,255,.85) 45%,rgba(90,190,255,.25) 70%,transparent 72%);' +
      'box-shadow:0 0 18px 6px rgba(110,200,255,.45);animation:luca-rip .6s cubic-bezier(.2,.7,.3,1) forwards}' +
      '.luca-ripple:after{content:"";position:absolute;left:-3px;top:-3px;right:-3px;bottom:-3px;border-radius:50%;border:2px solid rgba(120,205,255,.95);' +
      'box-shadow:0 0 0 1px rgba(255,255,255,.7);animation:luca-rip-ring .75s cubic-bezier(.15,.6,.3,1) forwards}' +
      '@keyframes luca-rip{0%{transform:scale(.3);opacity:1}55%{opacity:.95}100%{transform:scale(1.15);opacity:0}}' +
      '@keyframes luca-rip-ring{0%{transform:scale(.8);opacity:1}100%{transform:scale(4.6);opacity:0}}' +
      '.luca-ring{position:fixed;z-index:9400;left:0;top:0;pointer-events:none;border-radius:12px;' +
      'box-shadow:0 0 0 2px rgba(255,255,255,.9),0 0 0 4px rgba(96,196,255,.95),0 0 26px 6px rgba(96,196,255,.38);' +
      'transition:opacity .2s;animation:luca-ring 1.5s ease-in-out infinite}' +
      '@keyframes luca-ring{0%,100%{box-shadow:0 0 0 2px rgba(255,255,255,.9),0 0 0 4px rgba(96,196,255,.95),0 0 22px 4px rgba(96,196,255,.32)}' +
      '50%{box-shadow:0 0 0 2px rgba(255,255,255,.9),0 0 0 7px rgba(96,196,255,.55),0 0 34px 10px rgba(96,196,255,.42)}}' +
      '@media (prefers-reduced-motion:reduce){.luca-ripple,.luca-ripple:after{animation-duration:.35s}.luca-ring{animation:none}}';
    (D.head || D.documentElement).appendChild(st);
  }
  function ripple(target) {
    if (!HAS_DOM || !D.body) return;
    injectCss();
    var p = isEl(target) ? centerOf(target) : (target || { x: 0, y: 0 });
    var d = D.createElement('div'); d.className = 'luca-ripple'; d.setAttribute('data-luca-agent', 'ripple'); d.setAttribute('aria-hidden', 'true');
    d.style.left = Math.round(p.x) + 'px'; d.style.top = Math.round(p.y) + 'px';
    D.body.appendChild(d);
    setTimeout(function () { try { d.parentNode && d.parentNode.removeChild(d); } catch (e) { /* gone */ } }, 900);
  }
  var rings = [];
  function ring(el, opts) {
    opts = opts || {};
    var dead = { el: el, remove: noop };
    if (!HAS_DOM || !isEl(el) || !D.body) return dead;
    injectCss();
    var d = D.createElement('div'); d.className = 'luca-ring'; d.setAttribute('data-luca-agent', 'ring'); d.setAttribute('aria-hidden', 'true');
    d.style.opacity = '0';   // fades in once we know the target isn't under a drawer (no flash over a scrim)
    D.body.appendChild(d);
    var alive = true, raf = 0, lastCheck = 0, rad = '12px';
    try { var br = parseFloat(cs(el).borderTopLeftRadius) || 0; rad = Math.min(28, br + 6) + 'px'; } catch (e) { /* default */ }
    d.style.borderRadius = rad;
    var h = {
      el: el,
      remove: function () { if (!alive) return; alive = false; try { (W.cancelAnimationFrame || clearTimeout)(raf); } catch (e) { /* ignore */ } try { d.parentNode && d.parentNode.removeChild(d); } catch (e) { /* gone */ } rings = rings.filter(function (x) { return x !== h; }); }
    };
    function place() {
      if (!alive) return;
      if (!el.isConnected) return h.remove();
      var r = el.getBoundingClientRect(), pad = 6, t = Date.now();
      if (t - lastCheck > 250) { lastCheck = t; d.style.opacity = covered(el) || !visible(el) ? '0' : '1'; }   // C1: never ring over a drawer
      d.style.transform = 'translate(' + Math.round(r.left - pad) + 'px,' + Math.round(r.top - pad) + 'px)';
      d.style.width = Math.round(r.width + pad * 2) + 'px'; d.style.height = Math.round(r.height + pad * 2) + 'px';
      raf = (W.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(place);
    }
    rings.push(h); place();
    if (opts.ms) setTimeout(h.remove, opts.ms);
    return h;
  }
  function clearRings() { rings.slice().forEach(function (h) { h.remove(); }); }

  /* ---------------- the body ---------------- */
  var body = null, lastPointed = null, lastPointedAt = 0;
  // what he last pointed at, travelled to, tapped or hovered, and when ("this figure" / "click it" mean that one)
  function setPointed(el) { lastPointed = el; lastPointedAt = Date.now(); }
  function register(b) {
    if (!b || typeof b !== 'object') return false;
    body = b; trace('register', {}); emit('register', {});
    return true;
  }
  /* a body call, capped in time; with a plan's ctl it also lets go the moment the plan is cancelled (the body may finish
     its gesture, but run() answers at once: Next, Stop or a new command never wait out a long line or a long walk) */
  function bodyDo(name, args, maxMs, ctl) {
    var b = body; if (!b || typeof b[name] !== 'function') return Promise.resolve();
    var p; try { p = settle(b[name].apply(b, args || []), maxMs || 6000); } catch (e) { return Promise.resolve(); }
    return ctl ? Promise.race([p, new Promise(function (res) { ctl.onAbort(res); })]) : p;
  }
  function travel(el, opts, ctl) {
    if (ctl && ctl.aborted) return Promise.resolve();
    trace('travel', { label: isEl(el) ? describe(el) : 'spot', how: (opts && opts.how) || 'auto' });
    return bodyDo('travelTo', [el, opts || { how: 'auto' }], 8000, ctl);
  }
  function bodyPoint(el) { if (body && typeof body.point === 'function') { try { body.point(el); } catch (e) { /* body bug */ } } }
  function bodyIdle() { if (body && typeof body.idle === 'function') { try { body.idle(); } catch (e) { /* body bug */ } } }
  function say(text, mood, ctl) {
    text = String(text == null ? '' : text).trim(); if (!text) return Promise.resolve();
    if (ctl && ctl.aborted) return Promise.resolve();
    trace('say', { text: text });
    if (body && typeof body.say === 'function') return bodyDo('say', [text, mood || 'neutral'], 30000, ctl);
    return Promise.resolve();
  }

  /* ---------------- moving the page ---------------- */
  function scrollSettle(el, ctl) {
    var last = '', same = 0;
    return poll(function () {
      var r = el ? rectOf(el) : null, k = Math.round(W.scrollY || 0) + ':' + (r ? Math.round(r.top) : 0);
      if (k === last) same++; else { same = 0; last = k; }
      return same >= 3;
    }, 1800, 50, ctl).then(noop);
  }
  function reveal(el, ctl) {
    if (!HAS_DOM || !isEl(el) || (ctl && ctl.aborted)) return Promise.resolve();
    if (isFixed(el) || comfortable(el)) return Promise.resolve();
    try { el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reduced() || cfg.fast ? 'auto' : 'smooth' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) { /* detached */ } }
    trace('scroll', { to: describe(el) });
    return scrollSettle(el, ctl);
  }
  function closeLayers(field) {
    var init = { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true };
    try { (field && field.isConnected ? field : (D.activeElement || D.body)).dispatchEvent(new KeyboardEvent('keydown', init)); } catch (e) { /* old browser */ }
    try { D.dispatchEvent(new KeyboardEvent('keydown', init)); } catch (e) { /* old browser */ }
  }
  function uncover(el, ctl) {   // a drawer or dialog over the target: close it first (Escape), as a person would
    if (!covered(el)) return Promise.resolve();
    var c = centerOf(el), top = null; try { top = D.elementFromPoint(c.x, c.y); } catch (e) { top = null; }
    var layer = top && top.closest(LAYER_SEL + ',.scrim,.backdrop,.overlay,[class*="backdrop"],[class*="scrim"]');
    if (!layer || layer.contains(el)) return Promise.resolve();
    trace('uncover', { label: describe(el) });
    closeLayers();
    return sleep(ms(380), ctl);
  }

  /* ---------------- clicks, typing, hovering ---------------- */
  var selfClick = 0, lastSelfAt = 0;
  // when the agent last clicked, typed, submitted or navigated: a page change long after that was the visitor's (Back)
  function touched() { lastSelfAt = Date.now(); }
  function agentClick(el) {
    selfClick++; touched();
    try {
      if (isField(el)) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
      if (typeof el.click === 'function') el.click();
      else el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: W }));
    } catch (e) { /* the page's handler threw; not ours */ } finally { selfClick--; touched(); }
  }
  function chooseOption(sel, text) {
    var want = norm(text), pick = null;
    for (var i = 0; i < sel.options.length && !pick; i++) if (norm(sel.options[i].text) === want || norm(sel.options[i].value) === want) pick = sel.options[i];
    for (var j = 0; j < sel.options.length && !pick; j++) if (textScore(text, sel.options[j].text) >= 0.8) pick = sel.options[j];
    if (!pick) return false;
    sel.value = pick.value;
    try { sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) { /* old browser */ }
    trace('type', { text: pick.text, label: describe(sel) });
    return true;
  }
  function blocked(el, reason, ctl, step) {
    trace('blocked', { label: describe(el), reason: reason });
    return reveal(el, ctl).then(function () { return travel(el, { how: 'auto', why: 'point' }, ctl); }).then(function () {
      bodyPoint(el); ring(el, { ms: 2600 }); setPointed(el);
      emit('agent:blocked', { el: el, reason: reason });
      if (step && step.quiet) return;
      return say(YOURS, 'neutral', ctl);
    }).then(function () { return { ok: false, blocked: true, reason: reason }; });
  }
  var YOURS = 'This one\u2019s yours to tap.';
  function tapStep(el, step, ctl) {
    step = step || {};
    var act = actionable(el, step.route, step.params);
    var chk = canClick(act);
    if (!chk.ok) return blocked(el, chk.reason, ctl, step);
    return reveal(el, ctl).then(function () { return uncover(act, ctl); })
      .then(function () { return travel(el, { how: step.how || 'auto', why: 'tap' }, ctl); })
      .then(function () { if (!ctl.aborted) return bodyDo('tap', [act], 3500, ctl); })
      .then(function () {
        if (ctl.aborted) return { ok: false, reason: 'cancelled' };
        if (!act.isConnected) return { ok: false, reason: 'gone' };
        ripple(act); trace('tap', { label: describe(el), key: keyOf(el) });
        setPointed(el);
        if (act.tagName === 'SELECT' && (step.text || step.option)) chooseOption(act, step.text || step.option);
        else { agentClick(act); trace('click', { label: describe(act), key: keyOf(act) || keyOf(el) }); }
        return sleep(ms(160), ctl).then(function () { return { ok: true, el: act }; });
      });
  }
  function tapViaMenu(res, step, ctl) {   // phone: open the menu, then tap the real link inside it
    var q = step.target;
    return tapStep(res.el, {}, ctl).then(function (r) {
      if (!r.ok) return r;
      return poll(function () { var f = find(q, { within: step.within }); return f && f.via !== 'menu' ? f : null; }, 1600, 90, ctl).then(function (f) {
        if (!f) { closeLayers(); return { ok: false, reason: 'not-found' }; }
        return tapStep(f.el, step, ctl);
      });
    });
  }
  function asField(el) {
    if (!isEl(el)) return null;
    if (el.matches('textarea,select,[contenteditable="true"]')) return el;
    if (el.tagName === 'INPUT' && !/^(button|submit|reset|checkbox|radio|image|file|hidden)$/i.test(el.type || '')) return el;
    if (el.matches('button,a,[role=button]')) return null;
    var inner = qsa('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]),textarea', el).filter(function (x) { return visible(x); });
    return inner.length === 1 ? inner[0] : null;
  }
  function openedField(opener) {
    var a = D.activeElement;
    if (a && a !== opener && asField(a) && visible(a) && !inUI(a)) return a;
    var c = qsa('[role=dialog] input,[aria-modal="true"] input,input[type=search],[data-luca=search]').filter(function (x) { return asField(x) && visible(x) && !inUI(x) && x !== opener; });
    return c.filter(inView)[0] || null;
  }
  function setVal(input, v) {
    try {
      var proto = input.tagName === 'TEXTAREA' ? W.HTMLTextAreaElement.prototype : W.HTMLInputElement.prototype;
      var d = Object.getOwnPropertyDescriptor(proto, 'value');
      if (d && d.set) d.set.call(input, v); else input.value = v;
    } catch (e) { try { input.value = v; } catch (e2) { /* read-only */ } }
  }
  function fireInput(input, ch) {
    touched();
    try { input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: ch == null ? 'deleteContentBackward' : 'insertText', data: ch == null ? null : ch })); }
    catch (e) { try { input.dispatchEvent(new Event('input', { bubbles: true })); } catch (e2) { /* old browser */ } }
  }
  function pressEnter(input) {
    var init = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
    var go = true; touched();
    try { go = input.dispatchEvent(new KeyboardEvent('keydown', init)); } catch (e) { /* old browser */ }
    try { input.dispatchEvent(new KeyboardEvent('keypress', init)); } catch (e) { /* old browser */ }
    var f = input.form;
    if (go && f && !sensitiveForm(f) && input.isConnected) {
      // a real Enter submits the form; guard against a full page load if the page doesn't handle it
      var guard = function (ev) { if (!ev.defaultPrevented) ev.preventDefault(); };
      W.addEventListener('submit', guard, false);
      try { if (typeof f.requestSubmit === 'function') f.requestSubmit(); else f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); } catch (e) { /* invalid form */ }
      W.removeEventListener('submit', guard, false);
    }
    try { input.dispatchEvent(new KeyboardEvent('keyup', init)); } catch (e) { /* old browser */ }
    touched();
  }
  function typeStep(el, step, ctl) {
    var text = String(step.text == null ? '' : step.text);
    var input = asField(el), pre = Promise.resolve();
    if (!input) {   // a search button that opens a box (B's command bar, phone search icons): open it, then type there
      pre = tapStep(el, { how: step.how, quiet: step.quiet }, ctl).then(function (r) {
        if (!r.ok) return r;
        return poll(function () { return openedField(el); }, 1600, 80, ctl).then(function (f) { input = f; });
      });
    }
    return pre.then(function (r0) {
      if (r0 && r0.ok === false) return r0;
      if (ctl.aborted) return { ok: false, reason: 'cancelled' };
      if (!input) return { ok: false, reason: 'no-field' };
      var chk = canType(input); if (!chk.ok) return blocked(input, chk.reason, ctl, step);
      return reveal(input, ctl).then(function () { return travel(input, { how: step.how || 'auto', why: 'type' }, ctl); })
        .then(function () { if (!ctl.aborted) return bodyDo('tap', [input], 3000, ctl); })
        .then(function () {
          if (ctl.aborted) return { ok: false, reason: 'cancelled' };
          ripple(input); setPointed(input);
          try { input.focus({ preventScroll: true }); } catch (e) { try { input.focus(); } catch (e2) { /* detached */ } }
          if (input.tagName === 'SELECT') return { ok: chooseOption(input, text), field: input };
          if (step.clear !== false && input.value) { setVal(input, ''); fireInput(input, null); }
          var i = 0, per = cfg.fast ? 4 : 35;
          var next = function () {
            if (ctl.aborted) return { ok: false, reason: 'cancelled' };
            if (i >= text.length) {
              try { input.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) { /* old browser */ }
              trace('type', { text: text, label: describe(input) });
              if (step.submit !== false) { pressEnter(input); trace('type', { text: '\u23ce', label: describe(input) }); }
              return { ok: true, field: input };
            }
            var ch = text.charAt(i++);
            setVal(input, (input.value || '') + ch); fireInput(input, ch);
            return sleep(per, ctl).then(next);
          };
          return next();
        });
    });
  }
  var hovered = null;
  function fire(target, type, x, y, bubbles) {
    var o = { bubbles: bubbles !== false, cancelable: true, clientX: x, clientY: y, view: W, pointerType: 'mouse', isPrimary: true, pointerId: 1 };
    try { target.dispatchEvent(/^pointer/.test(type) && W.PointerEvent ? new PointerEvent(type, o) : new MouseEvent(type.replace(/^pointer/, 'mouse'), o)); } catch (e) { /* old browser */ }
  }
  function unhover() {
    if (!hovered) return;
    var h = hovered; hovered = null;
    ['pointerout', 'mouseout'].forEach(function (t) { fire(h.el, t, h.x, h.y); });
    ['pointerleave', 'mouseleave'].forEach(function (t) { fire(h.el, t, h.x, h.y, false); });
    try { if (D.activeElement === h.el && h.focused) h.el.blur(); } catch (e) { /* detached */ }
  }
  function hoverPoint(el, at) {
    var r = rectOf(el) || { left: 0, top: 0, width: 0, height: 0 };
    if (at && at.length === 2) return { el: el, x: r.left + r.width * at[0], y: r.top + r.height * at[1] };
    var hot = null;
    try {   // the page's marked hotspot, else its first hot/active spot, else the biggest dot
      hot = ['[data-luca-hot]', '.hot,[data-hi="0"],.is-hot,.active', '[data-code],[data-country],circle,button,[tabindex="0"]'].reduce(function (got, sel) {
        if (got) return got;
        var list = qsa(sel, el).filter(function (x) { return visible(x) && inView(x); }).slice(0, 400);
        if (!list.length) return null;
        if (sel.charAt(1) !== 'd' || sel === '[data-code],[data-country],circle,button,[tabindex="0"]') {
          var area = function (x) { var r = rectOf(x); return r ? r.width * r.height : 0; };
          return sel.indexOf('circle') >= 0 ? list.reduce(function (a, b) { return area(b) > area(a) ? b : a; }) : list[0];
        }
        return list[0];
      }, null);
    } catch (e) { hot = null; }
    var t = hot || el, c = centerOf(t);
    return { el: t, x: c.x, y: c.y };
  }
  function hoverStep(el, step, ctl) {
    return reveal(el, ctl).then(function () { return travel(el, { how: step.how || 'auto', why: 'hover' }, ctl); }).then(function () {
      if (ctl.aborted) return { ok: false, reason: 'cancelled' };
      unhover();
      var p = hoverPoint(el, step.at), t = null;
      try { t = D.elementFromPoint(p.x, p.y); } catch (e) { t = null; }
      if (!t || inUI(t) || !(p.el === t || p.el.contains(t))) t = p.el;
      ['pointerover', 'pointermove', 'mouseover', 'mousemove'].forEach(function (ty) { fire(t, ty, p.x, p.y); });
      ['pointerenter', 'mouseenter'].forEach(function (ty) { fire(t, ty, p.x, p.y, false); });
      var focused = false;
      try { if (t.matches('button,[tabindex],a[href]') && D.activeElement !== t) { t.focus({ preventScroll: true }); focused = true; } } catch (e) { /* not focusable */ }
      hovered = { el: t, x: p.x, y: p.y, focused: focused };
      bodyPoint(el); setPointed(el);
      trace('hover', { label: describe(el) });
      return sleep(ms(step.ms || 900), ctl).then(function () { return { ok: true }; });
    });
  }
  function pointStep(el, step, ctl, walk) {
    return reveal(el, ctl).then(function () { return walk ? travel(el, { how: step.how || 'auto', why: 'point' }, ctl) : null; }).then(function () {
      if (ctl.aborted) return { ok: false, reason: 'cancelled' };
      bodyPoint(el); setPointed(el);
      if (step.ring !== false) ring(el, step.ring === 'keep' ? {} : { ms: step.ms || 2400 });
      trace('point', { label: describe(el) });
      return sleep(ms(step.dwell == null ? 200 : step.dwell), ctl).then(function () { return { ok: true }; });
    });
  }
  function scrollStep(step, ctl) {
    if (step.target) {
      return resolve(step.target, step, ctl).then(function (res) {
        if (!res) return { ok: false, reason: 'not-found' };
        var el = res.el;
        try { el.scrollIntoView({ block: 'center', behavior: reduced() || cfg.fast ? 'auto' : 'smooth' }); } catch (e) { /* detached */ }
        trace('scroll', { to: describe(el) });
        return scrollSettle(el, ctl).then(function () { bodyPoint(el); setPointed(el); return { ok: true }; });
      });
    }
    var dir = step.dir || 'down', se = D.scrollingElement || D.documentElement, y0 = W.scrollY || 0;
    var y = dir === 'top' ? 0 : dir === 'bottom' ? se.scrollHeight : y0 + (dir === 'up' ? -1 : 1) * Math.round(vh() * 0.7);
    try { W.scrollTo({ top: y, behavior: reduced() || cfg.fast ? 'auto' : 'smooth' }); } catch (e) { W.scrollTo(0, y); }
    trace('scroll', { dir: dir });
    return scrollSettle(null, ctl).then(function () { return { ok: true, moved: Math.round((W.scrollY || 0) - y0) }; });
  }

  /* ---------------- plans ---------------- */
  var current = null, busyN = 0;
  /* busy = a plan is live. A cancelled plan may take a moment to unwind (a body call in flight), but it is no longer
     "running": busy turns false at once, follow mode answers clicks again, and a new plan can start. */
  function isBusy() { return !!current && !current.aborted; }
  function begin(signal, by) {
    if (current) current.abort('cancelled');
    var c = Ctl(signal); c.by = by || 'user'; current = c; busyN++;
    // LucaTours ends a tour when anyone else starts a plan (the visitor took over). Emitted a microtask later, so a
    // listener that starts its own plan can't re-enter begin() and cancel the one starting now.
    Promise.resolve().then(function () { emit('agent:start', { by: c.by }); });
    return c;
  }
  function end(ctl, r) {
    busyN = Math.max(0, busyN - 1);
    if (current === ctl) current = null;
    trace('done', { ok: !!(r && r.ok), reason: r && r.reason });
    emit('agent:done', { ok: !!(r && r.ok), done: r && r.done, reason: r && r.reason, blockedAt: r && r.blockedAt });
    return r;
  }
  function cancel() {
    var had = !!current;
    if (current) current.abort('cancelled');
    unhover(); clearRings();
    if (had) bodyIdle();
    trace('cancel', {});
  }
  function waitGate(ctl) { return gateOpen() ? poll(function () { return !gateOpen(); }, 180000, 250, ctl).then(noop) : Promise.resolve(); }
  function resolve(target, step, ctl) {
    if (isEl(target)) return Promise.resolve({ el: target });
    if (typeof target === 'function') { var el = null; try { el = target(); } catch (e) { el = null; } return Promise.resolve(isEl(el) ? { el: el } : null); }
    if (target == null || target === '') return Promise.resolve(null);
    return poll(function () { return find(target, { within: step && step.within }); }, step && step.timeout != null ? step.timeout : 1500, 100, ctl);
  }
  var STEP_ALIAS = { click: 'tap', press: 'tap', go: 'navigate', goto: 'navigate', move: 'travel', walk: 'travel', speak: 'say', pause: 'wait', show: 'point' };
  function normStep(s) {
    if (typeof s === 'string') return { do: 'say', text: s };
    s = s || {};
    var o = {}; for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) o[k] = s[k];
    o.do = STEP_ALIAS[o.do] || o.do || (o.text && !o.target ? 'say' : 'travel');
    return o;
  }
  function stepInfo(s) {
    var o = {}; for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) o[k] = isEl(s[k]) ? describe(s[k]) : s[k];
    return o;
  }
  function waitStep(s, ctl) {
    if (s.until === 'route') {
      var from = JSON.stringify(curRoute());
      return poll(function () { return s.route ? onRoute(s.route, s.params) : JSON.stringify(curRoute()) !== from; }, s.ms || 4000, 60, ctl).then(function (v) { return { ok: !!v }; });
    }
    if (s.until === 'click') {
      return resolve(s.target, s, ctl).then(function (res) {
        if (!res) return { ok: false, reason: 'not-found' };
        return new Promise(function (done) {
          var un = on('user:click', function (e) { if (e && (res.el.contains(e.target) || res.el === e.el)) { un(); done({ ok: true }); } });
          sleep(s.ms || 120000, ctl).then(function () { un(); done({ ok: false, reason: ctl.aborted ? 'cancelled' : 'timeout' }); });
        });
      });
    }
    if (typeof s.until === 'function') return poll(s.until, s.ms || 8000, 100, ctl).then(function (v) { return { ok: !!v }; });
    return sleep(ms(s.ms == null ? 400 : s.ms), ctl).then(function () { return { ok: true }; });
  }
  function doStep(s, ctl) {
    if (s.do === 'say') return say(s.text, s.mood, ctl).then(function () { return { ok: !ctl.aborted, reason: ctl.aborted ? 'cancelled' : undefined }; });
    if (s.do === 'wait') return waitStep(s, ctl);
    if (s.do === 'scroll') return scrollStep(s, ctl);
    if (s.do === 'navigate') return goInner(s.route, s.params || {}, { via: s.via, direct: s.direct }, ctl);
    var tgt = s.target != null ? s.target : (s.do === 'type' ? 'search' : null);
    return resolve(tgt, s, ctl).then(function (res) {
      if (ctl.aborted) return { ok: false, reason: 'cancelled' };
      if (!res) { trace('miss', { target: isEl(tgt) ? describe(tgt) : String(tgt) }); return { ok: false, reason: 'not-found' }; }
      var el = res.el;
      if (s.do === 'travel') return reveal(el, ctl).then(function () { return travel(el, { how: s.how || 'auto', why: 'travel' }, ctl); }).then(function () { setPointed(el); return { ok: true }; });
      if (s.do === 'tap') { if (res.via === 'menu') return tapViaMenu(res, s, ctl); if (res.option && !s.text) s.option = res.option; return tapStep(el, s, ctl); }
      if (s.do === 'type') return typeStep(el, s, ctl);
      if (s.do === 'point') return pointStep(el, s, ctl, true);
      if (s.do === 'highlight') return pointStep(el, s, ctl, false);
      if (s.do === 'hover') return hoverStep(el, s, ctl);
      return { ok: false, reason: 'unknown-step' };
    });
  }
  function run(steps, opts) {
    opts = opts || {};
    steps = Array.isArray(steps) ? steps.slice() : (steps ? [steps] : []);
    var ctl = begin(opts.signal, opts.by), i = 0, results = [];
    function step() {
      if (ctl.aborted) return { ok: false, done: i, reason: ctl.reason || 'cancelled', results: results };
      if (i >= steps.length) return { ok: true, done: i, results: results };
      var s = normStep(steps[i]);
      emit('agent:step', { i: i, step: stepInfo(s) });
      trace('step', { i: i, do: s.do, target: isEl(s.target) ? describe(s.target) : (typeof s.target === 'object' && s.target ? s.target.q : s.target) });
      return doStep(s, ctl).then(function (r) {
        r = r || { ok: true }; results.push(r);
        if (ctl.aborted) return { ok: false, done: i, reason: ctl.reason || 'cancelled', results: results };
        if (r.blocked) return { ok: false, done: i, blockedAt: i, reason: r.reason, results: results };
        if (!r.ok && !s.optional) return { ok: false, done: i, failedAt: i, reason: r.reason || 'failed', results: results };
        i++; return step();
      }, function () { return { ok: false, done: i, failedAt: i, reason: 'error', results: results }; });
    }
    return waitGate(ctl).then(step).then(function (r) { return end(ctl, r); }, function () { return end(ctl, { ok: false, done: i, reason: 'error' }); });
  }

  /* ---------------- visual navigation ---------------- */
  function waitRoute(route, params, maxMs, ctl) { return poll(function () { return onRoute(route, params); }, maxMs, 60, ctl).then(function (v) { return !!v; }); }
  function linkFor(route, params, allowFooter, onScreen) {
    var key = route === 'vendor' ? 'vendor:' + params.slug : route === 'compound' ? 'compound:' + params.slug : 'nav:' + route;
    var list = [];
    function add(e) { if (list.indexOf(e) < 0 && usable(e) && (allowFooter || !inFooter(e)) && (!onScreen || inView(e))) list.push(e); }
    var P = GP(), t = null;
    try { t = P && P.target ? P.target(key) : null; } catch (e) { t = null; }
    if (isEl(t) && !isMenuToggle(t)) { var rt = routeOf(actionable(t, route, params)); if ((rt && rt.route === route && paramsMatch(route, rt.params, params)) || keyOf(t) === key) add(t); }
    qsa('[data-luca="' + cssEsc(key) + '"]').forEach(function (e) {
      var r = routeOf(actionable(e, route, params));
      if (!r || (r.route === route && paramsMatch(route, r.params, params))) add(e);
    });
    qsa('a[href*="#"],[data-route]').forEach(function (e) { var r = routeOf(e); if (r && r.route === route && paramsMatch(route, r.params, params)) add(e); });
    if (route === 'home') qsa('a.brand,[class*="brand"] a,a[aria-label*="home" i]').forEach(function (e) { var r = routeOf(e); if (r && r.route === 'home') add(e); });
    var names = route === 'vendor' ? [vendorName(params.slug)] : route === 'compound' ? [compoundName(params.slug)] : [TITLES[route]].concat(ROUTE_ALIASES[route] || []);
    function named(e) { var l = labelOf(e); return names.some(function (n) { return textScore(n, l) >= 0.8; }) ? 1 : 0; }
    list.sort(function (a, b) {
      return (inView(b) - inView(a)) || (inFooter(a) - inFooter(b)) || (!!layerOf(b) - !!layerOf(a)) || (keyOf(b) === key) - (keyOf(a) === key) || named(b) - named(a);
    });
    return list[0] || null;
  }
  function viaLink(route, params, ctl, allowFooter, onScreen) {
    var el = linkFor(route, params, allowFooter, onScreen);
    if (!el) return Promise.resolve({ ok: false });
    return tapStep(el, { route: route, params: params, quiet: true }, ctl).then(function (r) {
      if (!r.ok) return { ok: false, reason: r.reason };
      return waitRoute(route, params, 2000, ctl).then(function (ok) { return { ok: ok, how: 'link' }; });
    });
  }
  function viaMenu(route, params, ctl) {
    if (route === 'vendor' || route === 'compound' || route === 'bid') return Promise.resolve({ ok: false });
    var hidden = qsa('[data-luca="nav:' + route + '"]').filter(function (e) { return !visible(e) && !inUI(e); });
    var mt = menuToggle();
    if (!hidden.length || !mt) return Promise.resolve({ ok: false });
    return tapStep(mt, { quiet: true }, ctl).then(function (r) {
      if (!r.ok) return { ok: false };
      return poll(function () { var e = linkFor(route, params, false); return e && inView(e) ? e : null; }, 1600, 80, ctl).then(function (el) {
        if (!el) { closeLayers(); return { ok: false }; }
        return tapStep(el, { route: route, params: params, quiet: true }, ctl).then(function (r2) {
          if (!r2.ok) return { ok: false };
          return waitRoute(route, params, 2000, ctl).then(function (ok) { return { ok: ok, how: 'menu' }; });
        });
      });
    });
  }
  function searchTarget() {
    var P = GP(), t = null, list = [];
    try { t = P && P.target ? P.target('search') : null; } catch (e) { t = null; }
    if (isEl(t)) list.push(t);
    qsa('[data-luca=search]').forEach(function (e) { if (list.indexOf(e) < 0) list.push(e); });
    list = list.filter(function (e) { return usable(e) && canType(asField(e) || e).ok; });
    list.sort(function (a, b) { return (inView(b) - inView(a)) || (!!asField(b) - !!asField(a)); });
    return list[0] || null;
  }
  function resultFor(route, params, field, name) {
    var near = field && field.closest ? field.closest('[role=dialog],[role=search],[role=combobox],form,header,[class*="search"],[class*="cmdk"]') : null;
    var links = [];
    qsa('a[href*="#"],[data-route],[data-luca]').forEach(function (e) {
      if (e === field || !usable(e) || !inView(e)) return;
      var r = routeOf(actionable(e, route, params)), k = keyOf(e);
      var hit = (r && r.route === route && paramsMatch(route, r.params, params)) || k === (route + ':' + params.slug);
      if (hit) links.push(e);
    });
    if (!links.length && name) {
      qsa('[role=option],[role=listbox] *,[role=dialog] button,[role=dialog] a,[class*="result"] a,[class*="result"] button,[class*="sugg"] a,[class*="sugg"] button,[class*="cmdk"] button,[class*="cmdk"] [role=option]').forEach(function (e) {
        if (e === field || !usable(e) || !inView(e)) return;
        if (textScore(name, labelOf(e)) >= 0.84) links.push(e);
      });
    }
    links.sort(function (a, b) { return (near ? (near.contains(b) - near.contains(a)) : 0) || (rectOf(a).top - rectOf(b).top); });
    return links[0] || null;
  }
  function viaSearch(route, params, ctl) {
    var name = route === 'vendor' ? vendorName(params.slug) : compoundName(params.slug);
    var s = searchTarget();
    if (!name || !s) return Promise.resolve({ ok: false });
    return typeStep(s, { text: name, submit: false, quiet: true }, ctl).then(function (r) {
      if (!r.ok) return { ok: false };
      var field = r.field;
      return poll(function () { return onRoute(route, params) ? 'arrived' : resultFor(route, params, field, name); }, 1500, 100, ctl).then(function (el) {
        if (el === 'arrived') return { ok: true, how: 'search' };
        if (el) return tapStep(el, { route: route, params: params, quiet: true }, ctl).then(function (r2) { return r2.ok ? waitRoute(route, params, 2000, ctl) : false; }).then(function (ok) { return ok ? { ok: true, how: 'search' } : null; });
        return null;
      }).then(function (res) {
        if (res) return res;
        if (ctl.aborted) return { ok: false };
        if (field && field.isConnected) { pressEnter(field); trace('type', { text: '\u23ce', label: describe(field) }); }
        return waitRoute(route, params, 1600, ctl).then(function (ok) {
          if (ok) return { ok: true, how: 'search' };
          return viaLink(route, params, ctl, false).then(function (r3) {
            if (r3.ok) return { ok: true, how: 'search' };
            if (field && field.isConnected && visible(field) && layerOf(field)) closeLayers(field);
            return { ok: false };
          });
        });
      });
    });
  }
  function viaParent(route, params, ctl) {
    var parent = PARENT[route];
    return goInner(parent, {}, { noParent: true }, ctl).then(function (r) {
      if (!r.ok || ctl.aborted) return { ok: false };
      return sleep(ms(300), ctl).then(function () { return viaLink(route, params, ctl, true); }).then(function (r2) {
        if (r2.ok || !SEARCHABLE[route] || ctl.aborted) return r2;
        return viaSearch(route, params, ctl);
      }).then(function (r3) { if (r3.ok) r3.how = 'parent'; return r3; });
    });
  }
  function direct(route, params, ctl) {
    var P = GP(); if (!P || typeof P.go !== 'function') return Promise.resolve({ ok: false, reason: 'no-page' });
    touched();
    try { P.go(route, params); } catch (e) { return Promise.resolve({ ok: false, reason: 'error' }); }
    touched();
    trace('navigate', { route: route, how: 'direct' });
    return waitRoute(route, params, 2500, ctl).then(function (ok) { return { ok: ok, how: 'direct' }; });
  }
  function goInner(route, params, opts, ctl) {
    opts = opts || {}; params = params || {};
    var P = GP();
    if (!P) return Promise.resolve({ ok: false, reason: 'no-page' });
    if (ROUTES.indexOf(route) < 0) return Promise.resolve({ ok: false, reason: 'unknown-route' });
    return waitGate(ctl).then(function () {
      if (onRoute(route, params)) return { ok: true, how: 'already' };
      trace('navigate', { route: route, params: params });
      if (reduced() || opts.direct || !HAS_DOM) return direct(route, params, ctl);
      var chain = Promise.resolve({ ok: false });
      function then(fn) { chain = chain.then(function (r) { return r.ok || ctl.aborted ? r : fn(); }); }
      // ROUND-2 order: a link or card on screen (a fixed header counts) -> the list page you're on, scrolled -> the phone
      // menu -> search (vendor and compound names) -> a link further down the page -> the footer -> the parent page -> GreyPage.go
      if (opts.via === 'search' && SEARCHABLE[route]) then(function () { return viaSearch(route, params, ctl); });
      then(function () { return viaLink(route, params, ctl, false, true); });
      if (PARENT[route] && onRoute(PARENT[route], {})) then(function () { return viaLink(route, params, ctl, false); });
      then(function () { return viaMenu(route, params, ctl); });
      if (SEARCHABLE[route] && opts.via !== 'search') then(function () { return viaSearch(route, params, ctl); });
      then(function () { return viaLink(route, params, ctl, false); });
      then(function () { return viaLink(route, params, ctl, true); });
      if (PARENT[route] && !opts.noParent) then(function () { return viaParent(route, params, ctl); });
      then(function () { return direct(route, params, ctl); });
      return chain.then(function (r) { return ctl.aborted ? { ok: false, reason: 'cancelled' } : r; });
    });
  }
  function go(route, params, opts) {
    opts = opts || {};
    var ctl = begin(opts.signal, opts.by);
    return goInner(route, params || {}, opts, ctl).then(function (r) { return end(ctl, r); }, function () { return end(ctl, { ok: false, reason: 'error' }); });
  }

  /* ---------------- parse: spoken or typed UI commands ---------------- */
  var WAKE = /^(?:(?:hey|hi|hello|ok|okay|yo|oi|ay)[\s,]+)?(?:luca|luka|lucca|luke a|lukas|lucas|louka)\b[\s,!.:;-]*/i;
  function cleanCmd(text) {
    var s = String(text == null ? '' : text).replace(/[“”"]/g, '').replace(/[‘’`]/g, "'").replace(/\s+/g, ' ').trim();
    s = s.replace(WAKE, '');
    var prev;
    do {
      prev = s;
      s = s.replace(/[\s.!?,;:…]+$/, '').replace(/^[\s,.:;-]+/, '');
      s = s.replace(/[\s,]+(?:please|pls|plz|for me|thanks|thank you|thx|now|right now|real quick|quickly|luca|luka|lucca|again|ok|okay|if you can|would you|will you|can you)$/i, '');
      s = s.replace(/^(?:please|pls|plz|kindly|just|now|ok|okay|alright|all right|so|and|then|um+|uh+|hmm+|yeah|yes|hey)[\s,]+/i, '');
      s = s.replace(/^(?:can you|could you|would you|will you|can u|could u|would u|i want you to|i'd like you to|id like you to|i need you to|i would like you to|go ahead and|try to|help me|you can|you could|why don't you|why dont you)\s+/i, '');
      s = s.replace(/^(?:i (?:want|wanna|need|would like|'d like|d like|wish) to|i'd like to|id like to|let's|lets|let us|can we|could we|can i|could i|may i|shall we|i gotta|i got to|i have to)\s+/i, '');
    } while (s !== prev);
    return s;
  }
  function tgt(x) {
    var t = String(x == null ? '' : x).trim(), prev;
    do {
      prev = t;
      t = t.replace(/^(?:the|my|our|your|this|that|a|an|on|at|onto|into|over to)\s+/i, '');
      t = t.replace(/\s+(?:button|link|tab|icon|please|for me|now|again|real quick|for a sec|thing)$/i, '');
      var stripped = t.replace(/\s+(?:page|section|area|screen|panel)$/i, '');
      if (stripped !== t && stripped && !/^(front|main|landing|start|home)$/i.test(stripped)) t = stripped;
    } while (t !== prev && t);
    if (/^(it|this|that|there|here|this one|that one|them|those)$/i.test(t)) return 'this';
    return t || String(x || '').trim();
  }
  var SHOP = /(\b(cheap\w*|lowest|highest|most|least|biggest|hottest|busiest|fastest|popular|demand|best|better|top (?:\d+|three|five|ten)|price[sd]?|cost\w*|how much|under|below|less than|more than|per (?:mg|milligram|vial)|legit|safe|trust\w*|scam\w*|reliable|recommend\w*|compar\w*|vs|versus|which|who|ship|ships|shipping to|deliver\w*|in stock|stock|availab\w*|purity|purest|tested for|testing for|coas? for|lab reports? for|reviews? (?:of|for)|ratings? (?:of|for)|add|buy|order|orders|purchase|bid on|bids? for|send|accept|decline|vials?|located|based|near me|close to|for my|from (?:the )?(?:us|usa|uk|eu|canada|china|india|europe))\b|\$|\d+\s?(?:mg|mcg|ml|x|vials?)\b|\b(?:in|to|from|near) (?:canada|the us|usa|us|america|the uk|uk|england|europe|the eu|eu|germany|france|australia|china|india|singapore|mexico|brazil|japan|asia|spain|italy|netherlands|sweden)\b)/i;
  var FIG = /\b(chart|graph|map|heat ?map|figure|table|board|score|breakdown|rankings?|signals?|numbers?|bars?|sparklines?|radar|ladder|order book|dots?|colou?rs?|lines?|page|section|data|card|ticker|globe|leaderboard|rising|trending|stats?|meter|ring|gauge)\b/i;
  var NOT_UI = /^(?:(?:walk|guide|talk|take) me through|give me (?:a|the) tour|take me on a tour|(?:a |the )?(?:quick |site )?tour|show me (?:around|how|the ropes)|how\b|what\b|why\b|who\b|when\b|which\b|is\b|are\b|does\b|do\b|did\b|can i\b|should\b|tell me\b|teach me\b|help$|hi$|hello\b|hey$|thanks|thank you|yes$|no$|yep$|nope$|sure$|cool$|nice$|great$|awesome$|ok$|okay$|next$|repeat$)/i;
  function cmd(kind, extra, conf) {
    var c = { kind: kind };
    if (extra) for (var k in extra) if (extra[k] != null && extra[k] !== '') c[k] = extra[k];
    c.confidence = Math.max(0, Math.min(1, Math.round(conf * 100) / 100));
    return c;
  }
  function known(t) { return isAlias(t) || entityHits(t).length > 0 || t === 'this'; }
  function goTarget(x, conf) {
    var t = tgt(x);
    if (!t || /^(?:how|why|what|when|where|which|who|around|a (?:quick )?tour|the tour|me|you|us|more|some)\b/i.test(t)) return null;
    if (!isAlias(t) && SHOP.test(t)) return null;
    return cmd('go', { target: t }, known(t) ? conf + 0.07 : conf - 0.1);
  }
  // Two-part commands: "go to vetted vendors and click on it", "take me to the heat map and explain it".
  var THEN = /^(.+?)[\s,]+(?:and then|and|then)\s+(?:(click|tap|press|hit|open|select|choose)(?:\s+on)?|(explain|describe|read|tell me about|tell me what|show me what|walk me through))\s+(?:it|that|this|them|those|the (?:link|button|card|one|chart|map))(?:\s+(?:means|is|does|shows|says))?(?:\s+to me)?$/i;
  function parse(text) {
    var s = cleanCmd(text), t = s && THEN.exec(s);
    if (t) {
      var first = parseOne(t[1]);
      if (first && first.target && first.target !== 'this' && /^(?:go|point|scroll|click)$/.test(first.kind)) {
        var c2 = Math.min(first.confidence, 0.88);
        if (t[3]) return cmd('explain', { target: first.target }, c2);
        if (/^search(?: box| bar| field)?$/i.test(first.target)) return cmd('click', { target: 'search' }, c2);
        return cmd(first.kind === 'go' ? 'go' : 'click', { target: first.target }, c2);   // go already taps the link or card
      }
    }
    return parseOne(text);
  }
  function parseOne(text) {
    var s = cleanCmd(text), l = s.toLowerCase(), m;
    if (!l) return null;
    // voice toggles and chit-chat belong to the brain ('voice' / 'listen' actions)
    if (/^(?:be quiet|quiet|shh+|hush|shut up|stop talking|stop speaking|no talking|mute|mute yourself|unmute|talk to me|speak up|speak|voice (?:on|off)|turn (?:on|off) (?:the |your )?voice|turn (?:the |your )?voice (?:on|off)|sound (?:on|off)|louder|softer|listen|start listening|stop listening)$/.test(l)) return null;
    if (/^(?:stop|stop it|stop that|cancel|cancel (?:that|it)|never ?mind|nvm|hold on|hold up|wait|wait up|pause|enough|that'?s enough|quit|abort|halt|forget it|stop stop)$/.test(l)) return cmd('stop', {}, 0.95);
    if (/^(?:stop following(?: me)?|don'?t follow(?: me)?|do not follow(?: me)?|quit following(?: me)?|unfollow(?: me)?|stay|stay (?:there|here|put|where you are)|wait (?:there|here)|follow (?:mode )?off|turn off follow(?: mode)?|turn follow(?: mode)? off|no more following|you can stop following(?: me)?)$/.test(l)) return cmd('stay', {}, 0.95);
    if (/^(?:follow(?: me)?|follow along|follow (?:mode )?on|turn on follow(?: mode)?|turn follow(?: mode)? on|come (?:here|back|over|over here|with me|to me|along)|keep up|stick with me|stay with me|start following(?: me)?|tag along)$/.test(l)) return cmd('follow', {}, 0.95);
    if (/^(?:go away|hide|hide yourself|go hide|get out of (?:the|my) way|out of (?:the|my) way|move(?: aside| over| out of the way)?|step aside|you'?re in (?:the|my) way|minimi[sz]e(?: yourself)?|leave me alone|disappear|scram|shoo|give me (?:some )?space|take a break|dismiss|go to sleep)$/.test(l)) return cmd('hide', {}, 0.92);
    if (/^(?:where am i|where are we|what page (?:is this|am i on|are we on)|which page (?:is this|am i on|are we on)|what(?:'s| is) this page(?: called)?|what page)$/.test(l)) return cmd('where', {}, 0.95);
    // scrolling
    if (/^(?:(?:scroll|go|jump|take me|bring me|head|move|get|skip|zip|back)\s+)?(?:(?:all the way|right|straight|back|way)\s+)*(?:up\s+)?(?:to\s+)?(?:the\s+)?(?:very\s+)?top(?:\s+of\s+(?:the|this)\s+page)?$/.test(l)) return cmd('scroll', { dir: 'top' }, 0.92);
    if (/^(?:(?:scroll|go|jump|take me|bring me|head|move|get|skip|zip)\s+)?(?:(?:all the way|right|straight|way)\s+)*(?:down\s+)?(?:to\s+)?(?:the\s+)?(?:very\s+)?(?:bottom|end|footer)(?:\s+of\s+(?:the|this)\s+page)?$/.test(l)) return cmd('scroll', { dir: 'bottom' }, 0.9);
    if ((m = /^(?:(?:scroll|page|swipe|move|go)\s+)?(down|up)(?:\s+(?:a\s+)?(?:bit|little|little bit|touch|tad|some|more|lot|further|again|the page|one page|a page))*$/.exec(l))) return cmd('scroll', { dir: m[1] }, /^(down|up)$/.test(l) ? 0.72 : 0.92);
    if (/^(?:scroll|keep scrolling|scroll more|scroll some more|scroll again|scroll a bit|scroll on)$/.test(l)) return cmd('scroll', { dir: 'down' }, 0.82);
    if ((m = /^scroll(?:\s+(?:down|up|over|back))?\s+(?:to|until|till|toward|towards)\s+(.+)$/i.exec(s))) return cmd('scroll', { target: tgt(m[1]) }, 0.9);
    // history
    if (/^(?:(?:go|take me|bring me|navigate|head|step|jump|hop)\s+back(?:\s+(?:a|one)\s+(?:page|step))?|back|back (?:a|one) page|previous page|(?:go to (?:the )?)?(?:previous|last) page|page back|back up|return|take me back to where i was)$/.test(l)) return cmd('back', {}, 0.92);
    if (/^(?:(?:go|move|step|navigate)\s+forward(?:\s+(?:a|one)\s+page)?|forward|next page|page forward|go to the next page)$/.test(l)) return cmd('forward', {}, 0.9);
    if (/^(?:(?:go|head|navigate|get|take me|bring me|send me|carry me)\s+)?(?:back\s+)?home$/.test(l)) return cmd('go', { target: 'home' }, 0.93);
    if ((m = /^(?:back|return|go back|head back|take me back|bring me back) to (.+)$/i.exec(s))) return goTarget(m[1], 0.86);
    // explain what's on screen
    if ((m = /^(?:explain|describe|break down|decode|interpret)\s+(?:this|that|it|these|those|what i'?m (?:looking at|seeing)|what i see|what'?s here)(?:\s+(.+))?$/i.exec(s))) return cmd('explain', { target: m[1] ? tgt(m[1]) : 'this' }, 0.88);
    if ((m = /^(?:explain|describe|break down|decode|interpret)\s+(?:the\s+|my\s+|your\s+)?(.+)$/i.exec(s)) && (FIG.test(m[1]) || isKeyAlias(m[1]))) return cmd('explain', { target: tgt(m[1]) }, 0.86);
    if (/^what (?:am i|are we|am i even) (?:looking at|seeing)(?: here)?$/.test(l)) return cmd('explain', { target: 'this' }, 0.9);
    if ((m = /^what(?:'s| is| are)\s+(?:this|that|these|those|here|going on here|on (?:this|the) (?:page|screen))(?:\s+(.+))?$/i.exec(s))) return cmd('explain', { target: m[1] && FIG.test(m[1]) ? tgt(m[1]) : 'this' }, 0.84);
    if ((m = /^what (?:does|do)\s+(?:this|that|these|those|the)\s+(.+?)\s+(?:show|mean|say|tell (?:me|us)|represent|measure)$/i.exec(s))) return cmd('explain', { target: tgt(m[1]) }, 0.86);
    if ((m = /^(?:tell me about|help me (?:understand|read)|understand|read)\s+(?:this|that|the)\s+(.+)$/i.exec(s)) && FIG.test(m[1])) return cmd('explain', { target: tgt(m[1]) }, 0.82);
    // typing and search
    if (/^(?:open|use|focus|go to|click|tap|show)?\s*(?:the\s+)?search(?:\s+(?:box|bar|field))?$/.test(l)) return cmd('click', { target: 'search' }, 0.9);
    if ((m = /^type\s+(?:in\s+|out\s+)?(.+?)(?:\s+(?:in|into|on)\s+(?:the\s+)?(.+?))?$/i.exec(s))) {
      var into = m[2] ? tgt(m[2]) : 'search';
      return cmd('type', { target: /^search(?: box| bar| field)?$/i.test(into) ? 'search' : into, text: m[1].trim() }, 0.9);
    }
    if ((m = /^(?:search|search for|search up|look up|lookup|look for|search the (?:site|page|store|market|exchange) for)\s+(.+?)(?:\s+(?:in|on|using|with)\s+(?:the\s+)?search(?:\s+(?:box|bar|field))?)?$/i.exec(s))) {
      if (SHOP.test(m[1])) return null;
      return cmd('type', { target: 'search', text: m[1].replace(/^(?:for|the)\s+/i, '').trim() }, 0.9);
    }
    if ((m = /^(?:enter|put|write|fill in|paste)\s+(.+?)\s+(?:in|into)\s+(?:the\s+)?(.+)$/i.exec(s))) {
      var into2 = tgt(m[2]);
      return cmd('type', { target: /^search(?: box| bar| field)?$/i.test(into2) ? 'search' : into2, text: m[1].trim() }, 0.88);
    }
    // clicks
    if ((m = /^(?:click|tap|press|hit|push|smash|double[- ]click|double[- ]tap)\s+(?:on\s+)?(.+)$/i.exec(s))) return cmd('click', { target: tgt(m[1]) }, 0.92);
    // going somewhere
    if ((m = /^(?:go|take me|bring me|get me|send me|navigate|head|jump|move|switch|hop|skip|lead me|walk me|carry me|zip|fly me|direct me|how do i get)(?:\s+(?:over|back|straight|right|on|ahead))?\s+(?:to|into|toward|towards|over to|on to|onto|back to)\s+(.+)$/i.exec(s))) return goTarget(m[1], 0.86);
    if (/^check ?out$/.test(l)) return cmd('go', { target: 'checkout' }, 0.85);
    if ((m = /^(?:open(?:\s+up)?|pull up|bring up|load|launch|display|visit|view|see|check out|show(?:\s+me)?|let me see|lemme see|take a look at|have a look at|look at|go see|go check|jump into)\s+(?!(?:me\s+)?where\b)(.+)$/i.exec(s))) return goTarget(m[1], 0.84);
    if ((m = /^find\s+(.+?)\s+on\s+(?:the|this)\s+(?:page|screen)$/i.exec(s))) return cmd('point', { target: tgt(m[1]) }, 0.88);
    if ((m = /^find\s+(.+)$/i.exec(s))) return goTarget(m[1], 0.8);
    if ((m = /^(?:select|choose|pick|check|tick|toggle|activate|use|switch on|enable)\s+(.+)$/i.exec(s))) {
      var ct = tgt(m[1]);
      if (SHOP.test(ct) && !isAlias(ct) && !/\b(best tested|best price|grey score|fastest|newest)\b/i.test(ct)) return null;
      return cmd('click', { target: ct }, 0.85);
    }
    // pointing
    if ((m = /^(?:where(?:'s| is| are|'re|s)|where can i find|where do i find|where would i find|point (?:to|at|out)|point me to|show me where|which one is|highlight|spotlight|locate)\s+(.+?)(?:\s+(?:is|are|at))?(?:\s+on\s+(?:the|this)\s+(?:page|screen))?$/i.exec(s))) {
      var pt = tgt(m[1]);
      if (!isAlias(pt) && (SHOP.test(pt) || /\b(located|based|from|ship|ships|made|my order)\b/i.test(l))) return null;
      return cmd('point', { target: pt }, known(pt) ? 0.9 : 0.8);
    }
    // a bare page name ("vendors", "the pricing page") counts as go, softly; questions never do
    if (NOT_UI.test(l)) return null;
    if (isAlias(l) || isAlias(tgt(l))) return cmd('go', { target: tgt(l) }, 0.7);
    return null;
  }

  /* ---------------- perform: a parsed Command, end to end ---------------- */
  function routeTitle(r, p) {
    r = r || curRoute().route; p = p || curRoute().params || {};
    if (r === 'vendor' && p.slug) return poss(vendorName(p.slug)) + ' page';
    if (r === 'compound' && p.slug) return 'the ' + compoundName(p.slug) + ' page';
    if (r === 'home') return 'the home page';
    if (r === 'bid') return 'your live bid';
    return 'the ' + (TITLES[r] || r) + ' page';
  }
  function destination(t) {
    var h = aliasHits(t), d = null;
    var k = h.keys.filter(function (x) { return x[1] >= 0.95; })[0], r = h.routes.filter(function (x) { return x[1] >= 0.95; })[0];
    if (k && (!r || k[0] === 'cart' || k[0] === 'bidlist' || k[0] === 'search')) d = { key: k[0], route: KEY_ROUTE[k[0]] || null, open: !!OPENERS[k[0]] };
    else if (r) d = { route: r[0], params: {} };
    if (!d) {
      var e = entityHits(t)[0], em = e && /^(vendor|compound|score):(.+)$/.exec(e[0]);
      if (em) d = em[1] === 'score' ? { key: e[0], route: 'vendor', params: { slug: em[2] } } : { route: em[1], params: { slug: em[2] } };
    }
    if (!d) { k = h.keys[0]; r = h.routes[0]; if (k) d = { key: k[0], route: KEY_ROUTE[k[0]] || null, open: !!OPENERS[k[0]] }; else if (r) d = { route: r[0], params: {} }; }
    return d;
  }
  function navigable(el) { var a = actionable(el); return !!(a && (routeOf(a) || (a.matches && a.matches('button,[role=button],[role=tab],summary')))); }
  /* a plan that a newer command or cancel() replaced says nothing: the visitor already moved on */
  function quiet(r) { return !!r && (r.reason === 'cancelled' || r.blockedAt != null || r.reason === 'noclick'); }
  function result(r, okSay, failSay) { return { ok: !!r.ok, say: r.ok ? okSay : (quiet(r) ? null : failSay), said: r.blockedAt != null, reason: r.reason }; }
  function explainText(el) {
    if (!isEl(el)) return '';
    var lab = el.getAttribute('data-luca-label'); if (lab) return lab;
    var k = keyOf(el) || '', m = /^(vendor|compound|score):(.+)$/.exec(k), g = G();
    try {
      if (k === 'heatmap') return 'The heat map shows where buyers are most active. Brighter means busier. Values are illustrative.';
      if (k === 'signals') return 'Market signals: what moved in the last 30 days, from searches to fresh COAs.';
      if (k === 'rankings') return 'Vendor rankings by Grey Score, 0 to 10. Higher means stronger testing evidence.';
      if (k === 'rising') return 'Fast-rising compounds: the biggest jumps in buyer interest this month.';
      if (k === 'bidboard') return 'Live bids. Compare total, price per milligram, Grey Score and lead time.';
      if (m && g) {
        if (m[1] === 'compound') { var c = g.compound(m[2]); if (c) return c.name + ': from ' + g.fmt.usd(c.min_price_mg) + ' per milligram across ' + c.vendor_count + ' vendors.'; }
        var v = g.vendor(m[2]);
        if (v && m[1] === 'score') return v.grey_score.toFixed(1) + ' out of 10 for ' + v.name + ', from 6 weighted checks. Testing counts most. Breakdown is illustrative.';
        if (v) return v.grey_score.toFixed(1) + ' out of 10: ' + v.name + ', ' + v.listing_count + ' listings, ships in ' + v.avg_shipping.toLowerCase() + '.';
      }
    } catch (e) { /* data shape changed */ }
    if (!k && (el.matches('svg,canvas,figure') || el.querySelector('svg,canvas'))) { var cap = captionOf(el); if (cap) return cap; }
    if (el.matches('h1,[data-luca-heading]')) return pageSummary() || 'You\u2019re on ' + routeTitle() + '.';
    return 'This is ' + describe(el) + '.';
  }
  /* what "this" is: for "explain this", what Luca just pointed at (if it's still in view), else the figure nearest the
     middle of the screen; for "explain this chart" (chartWord), a figure first: marked ones, then any drawn chart (a
     big svg or canvas) in its card */
  function textOutside(card, chart, max) {   // the card's own words (heading, caption), not the chart's tick labels
    var out = [], n = 0;
    try {
      var tw = D.createTreeWalker(card, 4, null), t;
      while ((t = tw.nextNode()) && n++ < 200) {
        var pe = t.parentElement; if (!pe || chart.contains(pe) || pe.closest('button,select,a,[role=button],script,style,[role=tooltip],[class*="tip"],[hidden],[aria-hidden="true"]')) continue;
        var v = t.nodeValue.replace(/\s+/g, ' ').trim(); if (v.length > 1) out.push(v);
        if (out.length >= (max || 6)) break;
      }
    } catch (e) { /* detached */ }
    return out;
  }
  function chartCard(el) {   // the smallest box around a chart that also carries its own heading or caption
    for (var p = el.parentElement, n = 0; p && p !== D.body && n < 7; p = p.parentElement, n++) {
      if (p === mainEl()) break;
      var r = rectOf(p); if (!r || r.height > vh() * 1.6) break;
      if (textOutside(p, el, 2).join(' ').length >= 10) return p;
    }
    return el;
  }
  function drawnCharts(onlyInView) {   // unmarked charts: a canvas, or an svg with many marks (not an illustration)
    return qsa('svg,canvas', mainEl()).filter(function (e) {
      var r = rectOf(e); if (!r || r.width < 160 || r.height < 90 || !visible(e) || inUI(e) || e.closest('a,button')) return false;
      if (onlyInView && !inView(e)) return false;
      var cls = String((e.className && e.className.baseVal != null) ? e.className.baseVal : e.className || '');
      if (e.getAttribute('role') === 'img' || e.getAttribute('aria-hidden') === 'true' || /vial|logo|icon|illus|hero|photo|brand|deco|globe|bg|backdrop/i.test(cls + ' ' + String(e.parentElement && e.parentElement.className))) return false;
      if (e.tagName.toLowerCase() === 'svg') {
        if (e.querySelectorAll('circle,rect,path,line,polyline').length < 12) return false;
      }
      return true;
    }).map(chartCard);
  }
  function spacedText(el) {   // the author's text and case (not CSS caps), with a space wherever a <br> or a block breaks it
    var out = '';
    (function walk(n) {
      for (var c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) out += c.nodeValue;
        else if (c.nodeType === 1 && !/^(SCRIPT|STYLE|SVG)$/i.test(c.tagName) && c.getAttribute('aria-hidden') !== 'true') {
          if (c.tagName === 'BR') { out += ' '; continue; }
          var blk = (cs(c) || {}).display; blk = blk && blk !== 'inline';
          if (blk) out += ' '; walk(c); if (blk) out += ' ';
        }
      }
    })(el);
    return out.replace(/\s+/g, ' ').trim();
  }
  function sentenceCase(t) { return t.toLowerCase().replace(/(^|[.!?]\s+)([a-z])/g, function (m, p, c) { return p + c.toUpperCase(); }); }
  function pageSummary() {   // "read it to me": the page's own headline and the first real sentence under it
    try {
      var h = heading(), root = mainEl() || D.body; if (!h) return '';
      var head = spacedText(h), cap = '';
      qsa('p', root).some(function (p) { if (!visible(p) || inUI(p) || inFooter(p) || (h.compareDocumentPosition(p) & 4) === 0) return false; var v = (p.textContent || '').replace(/\s+/g, ' ').trim(); if (v.length >= 40) { cap = v; return true; } return false; });
      if (!head) return cap;
      if (/[A-Z]{3,}\s+[A-Z]{3,}/.test(head) && head === head.toUpperCase()) head = sentenceCase(head);   // a typed-in-caps headline reads as shouting
      var out = cap ? head.replace(/[.:!]$/, '') + ': ' + cap : '';
      if (out.length > 180) { var cut = out.slice(0, 180), dot = cut.lastIndexOf('. '); out = dot > 60 ? cut.slice(0, dot + 1) : cut.slice(0, 177).replace(/\s+\S*$/, '') + '\u2026'; }
      return out;
    } catch (e) { return ''; }
  }
  var FIGWORD = /^(?:this |that |the )?(?:chart|graph|figure|plot|diagram|visual|visuali[sz]ation|infographic)$/i;
  function focusFigure(chartWord) {
    var MARKED = '[data-luca-figure],[data-luca=heatmap],[data-luca=signals],[data-luca=rankings],[data-luca=rising],[data-luca=bidboard],[data-luca^="score:"]';
    var cy = vh() / 2;
    function near(list) { return list.sort(function (a, b) { var ra = rectOf(a), rb = rectOf(b); return Math.abs(ra.top + ra.height / 2 - cy) - Math.abs(rb.top + rb.height / 2 - cy); })[0] || null; }
    var marked = qsa(MARKED).filter(function (e) { return visible(e) && !inUI(e); });
    var inview = near(marked.filter(inView)) || near(drawnCharts(true));
    var lp = lastPointed && visible(lastPointed) && inView(lastPointed) ? lastPointed : null;
    if (!chartWord) return lp || inview || heading();
    // "this chart" / "go to this figure" right after he showed one: that figure, while any of it is still on screen (or
    // for 90 s when nothing else is in view). The nearest-the-middle rule picked the KPI cards above a tall heat map.
    var lpFig = pointedFigure(MARKED);
    if (lpFig && (inView(lpFig) || (!inview && Date.now() - lastPointedAt < 90000))) return lpFig;
    // else the one in view, else the first one further down the page (Luca scrolls to it), never a button
    return inview || marked[0] || drawnCharts(false)[0] || (lp && (lp.hasAttribute('data-luca-figure') || lp.querySelector('svg,canvas')) ? lp : null) || heading();
  }
  function pointedFigure(marked) {   // the figure he last pointed at (the figure itself, or the one around a part of it)
    var lp = lastPointed;
    if (!isEl(lp) || !lp.isConnected || !visible(lp) || inUI(lp)) return null;
    try {
      var f = lp.closest(marked); if (f && visible(f)) return f;
      if (!keyOf(lp) && !interactive(lp) && lp.querySelector('svg,canvas')) return lp;   // an unmarked chart card
    } catch (e) { /* detached */ }
    return null;
  }
  function captionOf(el) {   // an unmarked chart: its card's heading and caption, as the page wrote them
    try {
      var chart = el.matches('svg,canvas') ? el : (el.querySelector('svg,canvas') || el), card = el === chart ? chartCard(chart) : el;
      var words = textOutside(card, chart, 8), head = '', cap = '';
      words.forEach(function (w) { if (!head && w.length <= 60) head = w; else if (!cap && w.length >= 24 && w !== head) cap = w; });
      if (!head && !cap) return '';
      if (head && /[A-Z]{3,}\s+[A-Z]{3,}/.test(head) && head === head.toUpperCase()) head = sentenceCase(head);
      var out = head && cap ? head.replace(/[.:]$/, '') + ': ' + cap : (cap || head + '.');
      if (out.length > 180) { var cut = out.slice(0, 180), dot = cut.lastIndexOf('. '); out = dot > 80 ? cut.slice(0, dot + 1) : cut.slice(0, 177).replace(/\s+\S*$/, '') + '\u2026'; }
      return out;
    } catch (e) { return ''; }
  }

  var lastPointer = null;
  function perform(c, opts) {
    opts = opts || {};
    if (typeof c === 'string') c = parse(c);
    if (!c || !c.kind) return Promise.resolve({ ok: false, reason: 'no-command' });
    var t = c.target;
    trace('perform', { kind: c.kind, target: t || '', text: c.text || '' });
    try {
      switch (c.kind) {
        case 'stop':
          cancel();
          try { if (W.LucaTours && W.LucaTours.active) W.LucaTours.stop(); } catch (e) { /* tours busy */ }
          try { if (W.LucaVoice) W.LucaVoice.stop(); } catch (e) { /* no voice */ }
          return Promise.resolve({ ok: true, say: 'Stopped.' });
        case 'follow':
          setFollow(true);
          if (body && lastPointer && HAS_DOM) bodyDo('travelTo', [{ left: lastPointer.x + 24, top: lastPointer.y, width: 1, height: 1, right: lastPointer.x + 25, bottom: lastPointer.y + 1, x: lastPointer.x + 24, y: lastPointer.y }, { how: 'auto', why: 'follow' }], 6000);
          return Promise.resolve({ ok: true, say: 'Right behind you.' });
        case 'stay': setFollow(false); return Promise.resolve({ ok: true, say: 'I\u2019ll stay put.' });
        case 'hide': cancel(); bodyIdle(); emit('hide', {}); return Promise.resolve({ ok: true, say: 'I\u2019ll keep out of your way. Tap me when you need me.' });
        case 'where': return Promise.resolve({ ok: true, say: 'You\u2019re on ' + routeTitle() + '.' });
        case 'back':
        case 'forward':
          var before = JSON.stringify(curRoute());
          touched();
          try { if (c.kind === 'back') W.history.back(); else W.history.forward(); } catch (e) { /* sandboxed */ }
          trace('navigate', { how: c.kind });
          return poll(function () { return JSON.stringify(curRoute()) !== before; }, 1500, 60).then(function (v) { return { ok: !!v, say: v ? null : 'There\u2019s no page to go ' + c.kind + ' to.' }; });
        case 'scroll': return run([{ do: 'scroll', dir: c.dir, target: t }]).then(function (r) { return result(r, null, 'I can\u2019t find that on this page.'); });
        case 'type': return run([{ do: 'type', target: t || 'search', text: c.text || '', submit: true }]).then(function (r) { return result(r, null, 'I can\u2019t find a box for that here.'); });
        case 'click': return clickCmd(t);
        case 'go': return goCmd(t);
        case 'point': return pointCmd(t);
        case 'explain':
          // "explain this chart": a generic word means the figure in front of the visitor, not an element labelled "chart"
          var generic = !t || /^(this|chart|graph|figure|table|data|page|section|card|numbers?|stats?|one|thing|plot|diagram|screen|view|part|bit|here)$/i.test(t);
          // "take me to the heat map and explain it", "explain pricing" from another page: go there first, then explain
          var dx = generic ? null : destination(t);
          if (dx && dx.route && !onRoute(dx.route, dx.params) && !(dx.key && find(dx.key))) {
            return go(dx.route, dx.params || {}).then(function (r) {
              if (!r.ok) return result(r, null, 'I couldn\u2019t get there.');
              return poll(function () { return dx.key ? find(dx.key) : heading(); }, 2500, 80).then(function () {
                return perform({ kind: 'explain', target: dx.key || 'page' }, opts);
              });
            });
          }
          var f = generic ? null : find(t), el = f ? f.el : /^(page|screen)$/i.test(t || '') ? heading() : focusFigure(!!t && !/^(this|here|view)$/i.test(t));
          if (!el) return Promise.resolve({ ok: false, say: 'Point me at a chart and I\u2019ll explain it.' });
          var isFig = el.hasAttribute('data-luca-figure') || /^(heatmap|signals|rankings|rising|bidboard)$/.test(keyOf(el) || '') ||
            (!keyOf(el) && !interactive(el) && !!el.querySelector('svg,canvas') && !inUI(el));   // an unmarked chart card: hover a dot so its tooltip shows
          return run([{ do: isFig ? 'hover' : 'point', target: el }, { do: 'say', text: opts.say || explainText(el) }]).then(function (r) { return { ok: r.ok, said: r.ok || quiet(r), reason: r.reason, say: r.ok || quiet(r) ? null : (opts.say || explainText(el)) }; });
      }
    } catch (e) { return Promise.resolve({ ok: false, reason: 'error' }); }
    return Promise.resolve({ ok: false, reason: 'unknown-command' });
  }
  function clickCmd(t) {
    var f = find(t);
    if (f) return run([{ do: 'tap', target: t === 'this' ? f.el : t }]).then(function (r) { return result(r, null, 'That didn\u2019t work. Want to try it yourself?'); });
    var d = destination(t);
    if (d) return goCmd(t);
    return Promise.resolve({ ok: false, reason: 'not-found', say: notFound(t, ' on this page') });
  }
  /* what perform(cmd) is about to do, without doing it: 'act' (he taps, types, hovers or points on this page),
     'navigate' (he heads to another page), 'blocked' (the control is the visitor's: he will point and say "This one's
     yours to tap.") or 'missing' (nothing to act on: he will say so). The director reads it so a cheerful "You got it!"
     never comes before a control he is about to hand over, or one that isn't there. Mirrors clickCmd / goCmd / typeStep. */
  function preview(c) {
    if (typeof c === 'string') c = parse(c);
    if (!c || !c.kind || !HAS_DOM) return 'act';
    var t = c.target, f = null;
    function tapOk(el) { return canClick(actionable(el)).ok; }
    try {
      if (c.kind === 'click') {
        f = find(t);
        if (f) return tapOk(f.el) ? 'act' : 'blocked';
        return destination(t) ? 'navigate' : 'missing';
      }
      if (c.kind === 'go') {
        if (t && FIGWORD.test(t)) { var fig = focusFigure(true); return fig && !fig.matches('h1,[data-luca-heading]') ? 'act' : 'missing'; }
        var d = destination(t);
        if (d && d.key) { var here = find(d.key); if (here) return d.open && !tapOk(here.el) ? 'blocked' : 'act'; return d.route ? 'navigate' : 'missing'; }
        if (d && d.route) return onRoute(d.route, d.params) ? 'act' : 'navigate';
        f = t ? find(t) : null;
        if (f) return navigable(f.el) && !tapOk(f.el) ? 'blocked' : 'act';
        return 'missing';
      }
      if (c.kind === 'type') {
        f = find(t || 'search');
        var fld = f && asField(f.el);
        if (fld && !canType(fld).ok) return 'blocked';
        if (f && !fld && !tapOk(f.el)) return 'blocked';
        return 'act';
      }
    } catch (e) { return 'act'; }
    return 'act';
  }
  /* "I can't find "Apex" here." names a short target; a long one ("both boxes and enter the storefront") is not read
     back to the visitor word for word: "I can't find that on this page." */
  function notFound(t, where) {
    var s = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
    if (!s || s.length > 28 || s.split(' ').length > 3) return 'I can\u2019t find that on this page.';
    return 'I can\u2019t find \u201c' + s + '\u201d' + where + '.';
  }
  function figureCmd(t) {   // "go to this figure", "show me the chart": the chart on screen (or the next one down), hovered
    var el = focusFigure(true);
    if (!el || el.matches('h1,[data-luca-heading]')) return Promise.resolve({ ok: false, say: 'There\u2019s no chart on this page.' });
    return run([{ do: 'hover', target: el }]).then(function (r) { return result(r, null, 'I couldn\u2019t get to it.'); });
  }
  function goCmd(t) {
    if (t && FIGWORD.test(t)) return figureCmd(t);
    var d = destination(t);
    if (d && d.key) {
      var here = find(d.key);
      if (here) return run([{ do: d.open ? 'tap' : 'point', target: d.key }]).then(function (r) { return result(r, null, 'I couldn\u2019t open that.'); });
      if (d.route) return go(d.route, d.params || {}).then(function (r) {
        if (!r.ok) return result(r, null, 'I couldn\u2019t get there.');
        return run([{ do: 'point', target: d.key, timeout: 2500 }]).then(function (r2) { return { ok: true, reason: r2.reason, say: r2.ok || quiet(r2) ? null : 'Here\u2019s ' + routeTitle(d.route) + '.' }; });
      });
    }
    if (d && d.route) return go(d.route, d.params || {}).then(function (r) { return { ok: !!r.ok, how: r.how, route: d.route, reason: r.reason, say: r.ok || quiet(r) ? null : 'I couldn\u2019t get there.' }; });
    var f = t ? find(t) : null;
    if (f) return run([{ do: navigable(f.el) ? 'tap' : 'point', target: f.el }]).then(function (r) { return result(r, null, 'I couldn\u2019t open that.'); });
    return Promise.resolve({ ok: false, reason: 'not-found', say: notFound(t, ' here') });
  }
  function pointCmd(t) {
    if (t && FIGWORD.test(t)) return figureCmd(t);
    var f = find(t);
    if (f) return run([{ do: 'point', target: f.el }]).then(function (r) { return { ok: r.ok, reason: r.reason, say: r.ok ? 'Right here: ' + f.label + '.' : null }; });
    var d = destination(t);
    if (d && d.route && !onRoute(d.route, d.params)) return Promise.resolve({ ok: false, route: d.route, params: d.params || {}, say: 'That\u2019s on ' + routeTitle(d.route, d.params) + '. Want me to take you?' });
    return Promise.resolve({ ok: false, say: 'I can\u2019t see that on this page.' });
  }

  /* ---------------- follow mode ---------------- */
  var FOLLOW_KEY = 'grey.v1.follow';
  function readFollow() { try { var v = W.localStorage.getItem(FOLLOW_KEY); return !(v === 'off' || v === 'false' || v === '0' || v === '"off"'); } catch (e) { return true; } }
  var followOn = readFollow();
  function setFollow(v) { followOn = !!v; try { W.localStorage.setItem(FOLLOW_KEY, followOn ? 'on' : 'off'); } catch (e) { /* private mode */ } trace('follow', { on: followOn }); }
  function toursActive() { try { return !!(W.LucaTours && W.LucaTours.active); } catch (e) { return false; } }
  var MEANINGFUL = 'a[href],button,[role=button],[role=tab],[role=link],[role=option],[role=menuitem],[role=switch],[role=checkbox],' +
    'summary,label,input,select,textarea,[data-luca],[data-luca-figure],[data-luca-ask],[onclick],[data-act],canvas,svg';
  var lastTrip = 0;
  function onDocClick(e) {
    if (selfClick) return;
    var t = e && e.target; if (!isEl(t)) t = t && t.parentElement; if (!isEl(t) || inUI(t)) return;
    var el = null; try { el = t.closest(MEANINGFUL); } catch (er) { el = null; }
    if (!el || el === D.body || el === D.documentElement) return;
    if (el.closest('.gsw')) return;   // the option switcher is chrome, not content
    var info = { el: el, label: describe(el), target: t };
    trace('user:click', { label: info.label, key: keyOf(el) });
    emit('user:click', info);
    if (!followOn || isBusy() || toursActive() || gateOpen() || !body) return;
    var now = Date.now(); if (now - lastTrip < 1200) return; lastTrip = now;
    var from = pageId(), twinOf = twinFinder(el);
    setTimeout(function () {
      // the click changed page: page:change handles it. A tab, a sort or a filter only changes the query (A keeps
      // ?tab=listings in GreyPage.params): same page, so he still walks over
      if (pageId() !== from || isBusy()) return;
      var at = el.isConnected && visible(el) ? el : twinOf();   // the page re-rendered it (a sort): its new copy
      if (!at) return;
      trace('follow', { to: info.label });
      bodyDo('travelTo', [beside(at), { how: 'auto', near: at, why: 'follow' }], 6000);
    }, 140);
  }
  // the page itself (route + its main id), not its query: tabs, sorts and filters keep the same page
  function pageId() { var c = curRoute(), p = c.params || {}; return c.route + ':' + (p.slug || p.id || p.order || ''); }
  // the same control after a re-render: by id, by its data-luca key, or by a field's name
  function twinFinder(el) {
    var id = el.id, key = keyOf(el), name = el.getAttribute && el.getAttribute('name'), tag = el.tagName;
    return function () {
      var c = null;
      try {
        if (id) c = D.getElementById(id);
        if (!c && key) c = qsa('[data-luca="' + cssEsc(key) + '"]').filter(function (e) { return visible(e) && !inUI(e); })[0] || null;
        if (!c && name && /^(SELECT|INPUT|TEXTAREA)$/.test(tag)) c = qsa(tag.toLowerCase() + '[name="' + cssEsc(name) + '"]').filter(visible)[0] || null;
      } catch (e) { c = null; }
      return c && visible(c) && !inUI(c) ? c : null;
    };
  }
  var TIP_KEY = 'grey.v1.tips', tipped = {};
  try { tipped = JSON.parse(W.sessionStorage.getItem(TIP_KEY) || '{}') || {}; } catch (e) { tipped = {}; }
  var pcToken = 0, lastPageId = '';
  function onPageChange(p) {
    var r = (p && p.route) || curRoute().route, params = (p && p.params) || {};
    emit('route', { route: r, params: params }); trace('route', { route: r, params: params });
    var was = lastPageId; lastPageId = r + ':' + (params.slug || params.id || params.order || '');
    if (Date.now() - LOADED_AT < 900) return;   // the page's first render, not a change
    // the same page re-rendered for a sort, a filter or a tab: he stays by what the visitor touched (no trip to the H1)
    if (was && was === lastPageId) return;
    if (!followOn || isBusy() || toursActive() || gateOpen() || !body || !HAS_DOM) return;
    var token = ++pcToken;
    setTimeout(function () {
      if (token !== pcToken || isBusy() || toursActive() || gateOpen()) return;
      var h = heading();
      if (h) { trace('follow', { to: 'heading' }); bodyDo('travelTo', [beside(h), { how: 'auto', near: h, why: 'page' }], 6000); }
      if (W.LucaDirector) return;   // round 2b: the director owns page tips (once per route per session, with their voice line)
      if (tipped[r]) return;
      var tip = null; try { tip = W.LucaTours && typeof W.LucaTours.tip === 'function' ? W.LucaTours.tip(r) : null; } catch (e) { tip = null; }
      if (!tip) return;
      tipped[r] = 1; try { W.sessionStorage.setItem(TIP_KEY, JSON.stringify(tipped)); } catch (e) { /* private mode */ }
      emit('tip', { route: r, text: tip }); trace('tip', { route: r, text: tip });
      say(tip, 'neutral');
    }, 520);
  }
  if (HAS_DOM) {
    try {
      D.addEventListener('click', onDocClick, true);
      W.addEventListener('pointerdown', function (e) { lastPointer = { x: e.clientX, y: e.clientY }; }, { passive: true, capture: true });
    } catch (e) { /* old browser */ }
    var hooked = false, tries = 0;
    (function hook() {
      if (hooked) return;
      var g = G();
      if (g && typeof g.on === 'function') { hooked = true; g.on('page:change', onPageChange); return; }
      if (++tries < 40) setTimeout(hook, 250);
    })();
  }

  var api = {
    version: VERSION,
    register: register, find: find, candidates: candidates, describe: describe, canClick: canClick, canType: canType,
    parse: parse, run: run, go: go, perform: perform, preview: preview, cancel: cancel, on: on, off: off,
    ring: ring, clearRings: clearRings, ripple: ripple, log: trace, routeOf: routeOf, beside: beside, destination: destination,
    config: function (o) { if (o) { if ('fast' in o) cfg.fast = !!o.fast; if ('trace' in o) { cfg.trace = !!o.trace; if (cfg.trace && !W.__lucaTrace) W.__lucaTrace = []; } } return { fast: cfg.fast, trace: cfg.trace }; },
    _aliases: { routes: ROUTE_ALIASES, keys: KEY_ALIASES }, _textScore: textScore, _clean: cleanCmd
  };
  Object.defineProperty(api, 'follow', { enumerable: true, get: function () { return followOn; }, set: function (v) { setFollow(v); } });
  Object.defineProperty(api, 'busy', { enumerable: true, get: isBusy });
  Object.defineProperty(api, 'body', { enumerable: true, get: function () { return body; } });
  Object.defineProperty(api, 'lastPointed', { enumerable: true, get: function () { return lastPointed; } });
  Object.defineProperty(api, 'lastSelfAt', { enumerable: true, get: function () { return lastSelfAt; } });
  if (cfg.trace && !W.__lucaTrace) { try { W.__lucaTrace = []; } catch (e) { /* frozen */ } }
  W.LucaAgent = api;
})();
