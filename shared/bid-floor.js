/* The Grey concept preview: the "Live bids" page (GreyBidFloor).
   A public, eBay-style floor of recently won bids: which vendor won, the items, the total and what the buyer saved.
   Never the buyer. Two designs the client can pick between, switchable on the page:
     1 · Live feed   ticker, stats, filter, a feed of won-bid cards and a "Live now" column of open lots
     2 · The board   a split-flap exchange board, a rolling "saved today" counter, a vendor leaderboard, open lots
   GreyBidFloor.mount(el, {theme: 'a'|'b'|'c', design?: 1|2, head?: true}) -> {destroy(), setDesign(n), design()}
   Design is remembered in localStorage 'grey.v1.bidui' (via Grey.store) and can be forced with ?bidui=1|2.
   Reads window.Grey (grey-core.js): Grey.wins feed/stats/open/startLive/stopLive, Grey.fmt, Grey.on.
   Plain ES5, no dependencies, no network, no position: fixed. One 1 s ticker for countdowns, cleared on destroy. */
(function () {
  'use strict';
  var HOUR = 36e5, DAY = 864e5, WEEK = 7 * DAY;
  var WINDOWS = { hour: { ms: HOUR, label: 'Last hour', count: 'in the last hour' }, day: { ms: DAY, label: 'Today', count: 'today' }, week: { ms: WEEK, label: 'This week', count: 'this week' } };
  var PAGE = { 1: 8, 2: 12 };            // cards / board rows shown before "Show more"
  var LOTS_MAX = { 1: 6, 2: 8 };
  var COLS = [['TIME', 5], ['LOT', 26], ['WON BY', 22], ['TOTAL', 8], ['SAVED', 11], ['BIDS', 2]];   // board columns, in tiles
  var GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789$';
  var DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  var uid = 0;

  function reduced() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(ts) { var d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function qs(name) {
    var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(location.search) || new RegExp('[?&]' + name + '=([^&#]*)').exec(location.hash);
    return m ? decodeURIComponent(m[1]) : null;
  }
  function initials(name) {
    var w = String(name || '').replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
    return ((w[0] || '?').charAt(0) + (w[1] ? w[1].charAt(0) : (w[0] || '').charAt(1))).toUpperCase();
  }
  function lotNo(id) { var d = String(id || '').replace(/\D/g, ''); return d ? d.slice(-4) : '—'; }

  function mount(el, opts) {
    var G = window.Grey;
    if (!el) throw new Error('GreyBidFloor.mount: no element');
    if (el.__gbf) el.__gbf.destroy();
    if (!G || !G.wins) { el.innerHTML = '<p class="gbf-err">Live bids need shared/grey-core.js.</p>'; return { destroy: function () {}, setDesign: function () {}, design: function () { return 1; } }; }
    opts = opts || {};
    var F = G.fmt, esc = F.esc;
    var theme = /^[abc]$/.test(opts.theme) ? opts.theme : 'a';
    var id = 'gbf' + (++uid);
    var forced = +qs('bidui'), saved = +G.store.get('bidui', 0);
    function valid(n) { return n === 1 || n === 2; }
    var state = {   // design: ?bidui= wins, then the visitor's last pick, then opts.design, then 1
      design: valid(forced) ? forced : valid(saved) ? saved : valid(opts.design) ? opts.design : 1,
      filter: 'day', shown: 0, alive: true, tickN: 0, lastSay: 0, pendingTicker: false
    };
    var unsubs = [], timeouts = [], rafs = [], tickTimer = null, lotsTimer = null;
    var root, body, live;

    function later(fn, ms) { var t = setTimeout(function () { timeouts.splice(timeouts.indexOf(t), 1); if (state.alive) fn(); }, ms); timeouts.push(t); return t; }
    function motion() { return !reduced() && !document.hidden; }

    /* ---------- shared bits ---------- */
    function itemText(it) { return it.qty + ' \u00d7 ' + it.compound + ' ' + it.size; }
    function itemsShort(items) { return items.length ? itemText(items[0]) + (items.length > 1 ? ' +' + (items.length - 1) + ' more' : '') : ''; }
    function itemsHTML(items) {
      return items.map(function (it) { return '<li><b class="gbf-q">' + it.qty + ' \u00d7</b> <span class="gbf-cn">' + esc(it.compound) + '</span> <span class="gbf-sz">' + esc(it.size) + '</span></li>'; }).join('');
    }
    function took(min) { return F.left(Math.max(1, min || 1) * 60000); }
    function winSentence(w) {
      return w.vendorName + ' won ' + itemsShort(w.items) + ' for ' + F.usd(w.total) + ', saving the buyer ' + F.usd(w.saved) + ' (' + Math.round(w.savedPct) + '%).';
    }
    function say(msg) {   // throttled aria-live: at most one announcement every 15 s
      var now = Date.now(); if (!live || now - state.lastSay < 15000) return;
      state.lastSay = now; live.textContent = ''; later(function () { live.textContent = msg; }, 60);
    }
    function arrow() { return '<svg class="gbf-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'; }

    /* ---------- shell ---------- */
    function shell() {
      var head = opts.head === false ? '' :
        '<header class="gbf-head">' +
          '<div class="gbf-head__l">' +
            '<p class="gbf-eyebrow"><span class="gbf-dot" aria-hidden="true"></span>Live bids <span class="gbf-eyebrow__s">· demo pace</span></p>' +
            '<h1 class="gbf-title" id="' + id + '-h">Bids won, <em>live.</em></h1>' +
            '<p class="gbf-lede">Every bid that closes on The Grey: which vendor won it, what was in it, the total and what the buyer saved. Never the buyer.</p>' +
          '</div>' +
          '<div class="gbf-head__r">' + switchHTML() +
            '<a class="gbf-btn gbf-btn--pri" href="#/bidding" data-luca="winsstart">Start a bid ' + arrow() + '</a>' +
          '</div>' +
        '</header>';
      return '<section class="gbf gbf--' + theme + ' gbf--d' + state.design + '"' + (opts.head === false ? ' aria-label="Live bids"' : ' aria-labelledby="' + id + '-h"') + '>' +
        head +
        (opts.head === false ? '<div class="gbf-head gbf-head--bare"><div class="gbf-head__r">' + switchHTML() + '<a class="gbf-btn gbf-btn--pri" href="#/bidding" data-luca="winsstart">Start a bid ' + arrow() + '</a></div></div>' : '') +
        '<div class="gbf-body" data-gbf-body></div>' +
        rulesHTML() +
        '<p class="gbf-sr" aria-live="polite" aria-atomic="true" data-gbf-live></p>' +
      '</section>';
    }
    function switchHTML() {
      return '<div class="gbf-switch" role="group" aria-label="Choose a page design" data-luca="winsdesign">' +
        '<span class="gbf-switch__k">Two designs</span>' +
        '<span class="gbf-switch__opts">' +
          '<button type="button" class="gbf-switch__b" data-gbf-design="1" aria-pressed="' + (state.design === 1) + '"><b>Design 1</b><span> · Live feed</span></button>' +
          '<button type="button" class="gbf-switch__b" data-gbf-design="2" aria-pressed="' + (state.design === 2) + '"><b>Design 2</b><span> · The board</span></button>' +
        '</span></div>';
    }
    function rulesHTML() {
      var steps = [
        ['Vendors set the price', 'You never name one. No target, no minimum: each vendor decides what it can do.'],
        ['24 hours to answer', 'Your list goes to every vendor that stocks all of it. They have 24 hours.'],
        ['Accept any offer, right away', 'Pay when you like an offer. The others are told it was won by another vendor.'],
        ['Decline to ask for better', 'Declining goes back to that vendor for a better offer.'],
        ['No winner in 24 hours?', 'Buy it at full listed price, or send it out again.']
      ];
      return '<section class="gbf-rules" aria-labelledby="' + id + '-r">' +
        '<div class="gbf-rules__hd"><h2 class="gbf-rules__t" id="' + id + '-r">How bidding works</h2>' +
        '<a class="gbf-link" href="#/bidding">Start a bid ' + arrow() + '</a></div>' +
        '<ol class="gbf-rules__list">' + steps.map(function (s, i) {
          return '<li><span class="gbf-rules__n">' + pad2(i + 1) + '</span><b>' + s[0] + '</b><span>' + s[1] + '</span></li>';
        }).join('') + '</ol></section>';
    }
    function filterHTML() {
      return '<div class="gbf-seg" role="group" aria-label="Show wins from" data-luca="winsfilter">' +
        ['hour', 'day', 'week'].map(function (k) { return '<button type="button" data-gbf-filter="' + k + '" aria-pressed="' + (state.filter === k) + '">' + WINDOWS[k].label + '</button>'; }).join('') + '</div>';
    }

    /* ---------- data ---------- */
    function feed() { return G.wins.feed({ since: WINDOWS[state.filter].ms }); }
    function lots() { return G.wins.open().slice(0, LOTS_MAX[state.design]); }
    function leaders() {
      var by = {}, list = G.wins.feed({ since: DAY });
      list.forEach(function (w) {
        var v = by[w.vendor] || (by[w.vendor] = { slug: w.vendor, name: w.vendorName, region: w.region, score: w.greyScore, count: 0, saved: 0 });
        v.count++; v.saved += w.saved;
      });
      return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.count - a.count || b.saved - a.saved; }).slice(0, 5);
    }

    /* =================== DESIGN 1 · LIVE FEED =================== */
    function d1HTML() {
      return '<div class="gbf-d1">' +
        '<div class="gbf-ticker">' +
          '<span class="gbf-ticker__tag"><span class="gbf-dot" aria-hidden="true"></span>Just won</span>' +
          '<div class="gbf-ticker__now" data-gbf-tnow></div>' +
          '<div class="gbf-ticker__vp" aria-hidden="true"><div class="gbf-ticker__track" data-gbf-track></div></div>' +
        '</div>' +
        '<dl class="gbf-stats" data-luca="winsstats" data-gbf-stats></dl>' +
        '<div class="gbf-grid">' +
          '<div class="gbf-feedcol">' +
            '<div class="gbf-bar"><h2 class="gbf-h2">Recently won</h2>' + filterHTML() + '<p class="gbf-count" data-gbf-count></p></div>' +
            '<ol class="gbf-feed" data-luca="winsfeed" data-gbf-feed aria-label="Recently won bids"></ol>' +
            '<div class="gbf-more"><button type="button" class="gbf-btn gbf-btn--line" data-gbf-more>Show more</button></div>' +
          '</div>' +
          '<aside class="gbf-live" data-luca="winslive" aria-labelledby="' + id + '-l">' +
            '<div class="gbf-live__hd"><h2 class="gbf-h2" id="' + id + '-l"><span class="gbf-dot" aria-hidden="true"></span>Live now</h2><span class="gbf-live__n" data-gbf-lotn></span></div>' +
            '<p class="gbf-live__s">Lots taking offers. Each has 24 hours; it closes the moment the buyer accepts.</p>' +
            '<ol class="gbf-lots" data-gbf-lots></ol>' +
          '</aside>' +
        '</div>' +
      '</div>';
    }
    function cardHTML(w, fresh) {
      var tags = '<span class="gbf-tag gbf-tag--offer">' + esc(w.offer && w.offer.label || 'Lower price') + '</span>' +
        (w.beatsLowest && (!w.offer || w.offer.kind !== 'beat') ? '<span class="gbf-tag">Beats the lowest listed price</span>' : '') +
        (w.mine ? '<span class="gbf-tag gbf-tag--mine">Yours</span>' : '');
      return '<li class="gbf-card' + (w.mine ? ' is-mine' : '') + (fresh ? ' is-new' : '') + '" data-win="' + esc(w.id) + '">' +
        '<div class="gbf-card__who">' +
          '<span class="gbf-mono" aria-hidden="true">' + esc(initials(w.vendorName)) + '</span>' +
          '<div><span class="gbf-k">Won by</span><b class="gbf-card__v">' + esc(w.vendorName) + '</b>' +
          '<span class="gbf-card__m">Grey Score ' + F.score(w.greyScore) + ' · ' + esc(w.region || '') + '</span></div>' +
        '</div>' +
        '<ul class="gbf-card__items" aria-label="Items">' + itemsHTML(w.items) + '</ul>' +
        '<div class="gbf-card__price">' +
          '<span class="gbf-total">' + F.usd(w.total) + '</span>' +
          '<span class="gbf-list"><span class="gbf-sr">Listed total </span><s>' + F.usd(w.listTotal) + '</s></span>' +
          '<span class="gbf-saved">Saved ' + F.usd(w.saved) + ' (' + F.pct(w.savedPct, 0) + ')</span>' +
        '</div>' +
        '<div class="gbf-card__ft">' +
          '<div class="gbf-tags">' + tags + '</div>' +
          '<p class="gbf-card__meta">' + F.plural(w.bids, 'vendor') + ' bid · won in ' + took(w.tookMin) + ' · <time data-gbf-at="' + w.at + '" datetime="' + new Date(w.at).toISOString() + '">' + F.ago(w.at) + '</time>' +
          (w.mine ? ' · <a class="gbf-link" href="#/bid?id=' + esc(String(w.id).replace(/^W-/, '')) + '">Your bid room</a>' : '') + '</p>' +
        '</div>' +
      '</li>';
    }
    function emptyHTML() {
      return '<li class="gbf-empty"><b>No wins ' + WINDOWS[state.filter].count + ' yet.</b><span>At demo pace a lot closes every few seconds; keep this page open or widen the window.</span></li>';
    }
    function renderFeed() {
      var list = feed(), box = root.querySelector('[data-gbf-feed]'); if (!box) return;
      state.shown = Math.max(state.shown, PAGE[1]);
      box.innerHTML = list.length ? list.slice(0, state.shown).map(function (w) { return cardHTML(w); }).join('') : emptyHTML();
      moreBtn(list.length);
      countLabel(list.length);
    }
    function moreBtn(total) {
      var b = root.querySelector('[data-gbf-more]'); if (!b) return;
      var left = total - state.shown; b.parentNode.hidden = left <= 0;
      b.textContent = state.design === 1 ? 'Show more (' + left + ' more)' : 'Show more rows (' + left + ' more)';
    }
    function countLabel(n) {
      var c = root.querySelector('[data-gbf-count]'); if (c) c.textContent = F.plural(n, 'win') + ' ' + WINDOWS[state.filter].count;
    }
    function renderStats1() {
      var box = root.querySelector('[data-gbf-stats]'); if (!box) return;
      var h = G.wins.stats(HOUR), d = G.wins.stats(DAY), tv = d.topVendor;
      box.innerHTML =
        stat('Wins in the last hour', String(h.count), h.count ? F.usd0(h.volume) + ' in winning offers' : 'Lots close every few seconds') +
        stat('Saved today', F.usd0(d.saved), 'across ' + F.plural(d.count, 'win')) +
        stat('Average saving', F.pct(d.avgPct, 1), 'best today ' + F.pct(d.bestPct, 0)) +
        stat('Top vendor today', tv ? esc(tv.name) : '—', tv ? F.plural(tv.count, 'win') + ' · ' + d.avgBids + ' bids per lot' : '', true);
      function stat(k, v, s, txt) { return '<div class="gbf-stat"><dt>' + k + '</dt><dd class="gbf-stat__v' + (txt ? ' gbf-stat__v--t' : '') + '">' + v + '</dd><dd class="gbf-stat__s">' + s + '</dd></div>'; }
    }
    function tickerItem(w) {
      return '<span class="gbf-ti"><b>' + esc(w.vendorName) + '</b> won ' + esc(itemsShort(w.items)) + ' · ' + F.usd0(w.total) + ' · <em>saved ' + F.pct(w.savedPct, 0) + '</em></span>';
    }
    function renderTickerNow(w, flash) {
      var now = root.querySelector('[data-gbf-tnow]'); if (!now) return;
      now.innerHTML = w ? '<span class="gbf-tnow' + (flash ? ' is-flash' : '') + '"><b>' + esc(w.vendorName) + '</b> · ' + F.usd0(w.total) + ' · <em>saved ' + F.usd0(w.saved) + '</em></span>' : '';
    }
    function renderTrack() {
      var tr = root.querySelector('[data-gbf-track]'); if (!tr) return;
      var list = G.wins.feed({ since: DAY, limit: 14 }).slice(1);
      var html = list.map(tickerItem).join('<span class="gbf-ti__sep" aria-hidden="true">◆</span>') + '<span class="gbf-ti__sep" aria-hidden="true">◆</span>';
      tr.innerHTML = '<span class="gbf-ticker__run">' + html + '</span><span class="gbf-ticker__run">' + html + '</span>';
      var w = tr.firstChild ? tr.firstChild.offsetWidth : 0;
      tr.style.setProperty('--gbf-dur', Math.max(30, Math.round(w / 42)) + 's');
      state.pendingTicker = false;
    }

    /* ---------- lots (both designs) ---------- */
    function lotHTML(l, fresh) {
      var left = l.closesAt - Date.now();
      var label = l.mine ? 'Your request' : 'Lot ' + lotNo(l.id);
      var inner = state.design === 1 ?
        '<div class="gbf-lot__top"><span class="gbf-lot__id">' + label + '</span>' + (l.mine ? '<span class="gbf-tag gbf-tag--mine">Yours</span>' : '') +
          '<time class="gbf-cd" data-gbf-closes="' + l.closesAt + '" aria-label="Time left">' + F.clock(left) + '</time></div>' +
        '<p class="gbf-lot__items">' + esc(l.items.map(itemText).join(', ')) + '</p>' +
        '<div class="gbf-lot__ft"><span>Offers in: <b>' + l.offers + '</b> of ' + l.invited + '</span><span class="gbf-meter" aria-hidden="true"><i style="width:' + Math.round(l.offers / Math.max(1, l.invited) * 100) + '%"></i></span></div>'
        :
        '<div class="gbf-tk__top"><span class="gbf-lot__id">' + label + '</span><time class="gbf-cd" data-gbf-closes="' + l.closesAt + '" aria-label="Time left">' + F.clock(left) + '</time></div>' +
        '<p class="gbf-lot__items">' + esc(l.items.map(itemText).join(', ')) + '</p>' +
        '<div class="gbf-tk__ft"><span>Offers <b>' + l.offers + '/' + l.invited + '</b></span>' + (l.mine ? '<span class="gbf-tag gbf-tag--mine">Yours</span>' : '<span class="gbf-tk__st">Taking offers</span>') + '</div>';
      var tag = l.mine ? 'a' : 'div';
      return '<li class="' + (state.design === 1 ? 'gbf-lot' : 'gbf-tk') + (l.mine ? ' is-mine' : '') + (fresh ? ' is-in' : '') + '" data-lot="' + esc(l.id) + '">' +
        '<' + tag + ' class="gbf-lot__in"' + (l.mine ? ' href="#/bid?id=' + esc(l.id) + '"' : '') + '>' + inner + '</' + tag + '></li>';
    }
    function renderLots(diff) {
      var box = root.querySelector('[data-gbf-lots]'); if (!box) return;
      var list = lots(), n = root.querySelector('[data-gbf-lotn]');
      if (n) n.textContent = list.length + ' open';
      if (!diff || !box.children.length) { box.innerHTML = list.map(function (l) { return lotHTML(l); }).join(''); return; }
      var want = {}, have = {};
      list.forEach(function (l) { want[l.id] = l; });
      Array.prototype.forEach.call(box.children, function (li) {
        var k = li.getAttribute('data-lot'); have[k] = li;
        if (!want[k] && !li.classList.contains('is-won') && !li.classList.contains('is-out')) closeLot(li);
      });
      list.forEach(function (l, i) {
        if (have[l.id]) {   // refresh the offer count in place (the visitor's own requests change)
          if (l.mine) { var tmp = document.createElement('div'); tmp.innerHTML = lotHTML(l); have[l.id].innerHTML = tmp.firstChild.innerHTML; }
          return;
        }
        var tmp2 = document.createElement('div'); tmp2.innerHTML = lotHTML(l, motion());
        var li = tmp2.firstChild, before = null;
        for (var j = i + 1; j < list.length && !before; j++) before = have[list[j].id] || null;
        box.insertBefore(li, before);
        if (motion()) later(function () { li.classList.remove('is-in'); }, 700);
      });
    }
    function closeLot(li, win) {
      if (!li || li.classList.contains('is-out')) return;
      if (win) {
        li.classList.add('is-won');
        var inner = li.querySelector('.gbf-lot__in');
        var won = document.createElement('div'); won.className = 'gbf-lot__won';
        won.innerHTML = '<span class="gbf-k">Won by</span><b>' + esc(win.vendorName) + '</b><span>' + F.usd0(win.total) + ' · saved ' + F.pct(win.savedPct, 0) + '</span>';
        inner.appendChild(won);
      }
      if (!motion()) { li.remove(); return; }
      later(function () {
        li.style.height = li.offsetHeight + 'px'; li.style.width = li.offsetWidth + 'px';
        li.offsetHeight; // reflow
        li.classList.add('is-out');
        later(function () { li.remove(); }, 650);
      }, win ? 1700 : 0);
    }

    /* =================== DESIGN 2 · THE BOARD =================== */
    function d2HTML() {
      var head = COLS.map(function (c, i) { return '<span class="gbf-bc gbf-bc--' + i + '" style="--n:' + c[1] + '">' + c[0] + '</span>'; }).join('');
      return '<div class="gbf-d2">' +
        '<div class="gbf-d2__top">' +
          '<div class="gbf-hero" data-luca="winsstats">' +
            '<p class="gbf-k">Saved by buyers today</p>' +
            '<div class="gbf-odo" data-gbf-odo role="img" aria-label=""></div>' +
            '<p class="gbf-hero__s">Against each winning vendor\u2019s own listed prices, shipping included.</p>' +
            '<div class="gbf-spark" data-gbf-spark aria-hidden="true"></div>' +
            '<dl class="gbf-hero__kpis" data-gbf-kpis></dl>' +
          '</div>' +
          '<div class="gbf-lead"><div class="gbf-lead__hd"><h2 class="gbf-h2">Most wins today</h2><span class="gbf-k">Vendor leaderboard</span></div><ol class="gbf-lead__list" data-gbf-lead></ol></div>' +
        '</div>' +
        '<div class="gbf-board" data-luca="winsfeed">' +
          '<div class="gbf-board__hd">' +
            '<span class="gbf-board__brand"><span class="gbf-dot" aria-hidden="true"></span>The Grey <i>·</i> Bids won</span>' +
            filterHTML() +
            '<span class="gbf-board__clk"><span class="gbf-k">Local time</span><time data-gbf-clock>' + clock() + '</time></span>' +
          '</div>' +
          '<div class="gbf-board__cols" aria-hidden="true">' + head + '</div>' +
          '<ol class="gbf-board__rows" data-gbf-rows aria-label="Recently won bids"></ol>' +
          '<div class="gbf-board__ft"><p class="gbf-count" data-gbf-count></p><div class="gbf-more"><button type="button" class="gbf-btn gbf-btn--line" data-gbf-more>Show more rows</button></div></div>' +
        '</div>' +
        '<div class="gbf-strip" data-luca="winslive" aria-labelledby="' + id + '-o">' +
          '<div class="gbf-strip__hd"><h2 class="gbf-h2" id="' + id + '-o"><span class="gbf-dot" aria-hidden="true"></span>Open lots</h2><span class="gbf-k" data-gbf-lotn></span><span class="gbf-strip__s">Taking offers now. Each closes when the buyer accepts, or after 24 hours.</span></div>' +
          '<ol class="gbf-tks" data-gbf-lots></ol>' +
        '</div>' +
      '</div>';
    }
    function clock() { var d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()); }
    function fit(s, n, right) {
      s = String(s).toUpperCase();
      if (s.length > n) s = s.slice(0, n - 1).replace(/\s+$/, '') + '\u2026';
      while (s.length < n) s = right ? ' ' + s : s + ' ';
      return s;
    }
    function lotCell(items) {
      var it = items[0], extra = items.length > 1 ? ' +' + (items.length - 1) : '', n = COLS[1][1];
      var s = it.qty + '\u00d7 ' + it.compound + ' ' + it.size;
      if (s.length + extra.length > n) {
        var room = n - extra.length - (it.qty + '\u00d7 ').length - (' ' + it.size).length - 1;
        s = it.qty + '\u00d7 ' + it.compound.slice(0, Math.max(3, room)) + '\u2026 ' + it.size;
      }
      return fit(s + extra, n);
    }
    function cells(w) {
      var t = Date.now() - w.at < DAY ? hhmm(w.at) : DOW[new Date(w.at).getDay()];
      return [fit(t, 5), lotCell(w.items), fit(w.vendorName, COLS[2][1]), fit(F.usd0(w.total), 8, true),
        fit(F.usd0(w.saved) + ' ' + Math.round(w.savedPct) + '%', 11, true), fit(String(w.bids), 2, true)];
    }
    function rowHTML(w, fresh) {
      var cs = cells(w);
      var flap = cs.map(function (s, i) {
        var tiles = ''; for (var k = 0; k < s.length; k++) tiles += '<i class="gbf-t" data-c="' + esc(s.charAt(k)) + '">' + (fresh ? ' ' : esc(s.charAt(k))) + '</i>';
        return '<span class="gbf-fc gbf-fc--' + i + '" style="--n:' + COLS[i][1] + '">' + tiles + '</span>';
      }).join('');
      var plain = '<div class="gbf-row__plain">' +
        '<span class="gbf-row__t">' + (Date.now() - w.at < DAY ? hhmm(w.at) : DOW[new Date(w.at).getDay()].charAt(0) + DOW[new Date(w.at).getDay()].slice(1).toLowerCase() + ' ' + hhmm(w.at)) + '</span>' +
        '<span class="gbf-row__lot">' + esc(w.items.map(itemText).join(', ')) + '</span>' +
        '<span class="gbf-row__v"><span class="gbf-k">Won by</span> ' + esc(w.vendorName) + (w.mine ? ' <span class="gbf-tag gbf-tag--mine">Yours</span>' : '') + '</span>' +
        '<span class="gbf-row__tot">' + F.usd0(w.total) + '</span>' +
        '<span class="gbf-row__sv">Saved ' + F.usd0(w.saved) + ' (' + Math.round(w.savedPct) + '%)</span>' +
        '<span class="gbf-row__b">' + F.plural(w.bids, 'bid') + '</span>' +
      '</div>';
      return '<li class="gbf-row' + (w.mine ? ' is-mine' : '') + (fresh ? ' is-new' : '') + '" data-win="' + esc(w.id) + '">' +
        '<div class="gbf-row__flap" aria-hidden="true">' + flap + (w.mine ? '<span class="gbf-row__mine">Yours</span>' : '') + '</div>' + plain + '</li>';
    }
    function renderBoard(intro) {
      var box = root.querySelector('[data-gbf-rows]'); if (!box) return;
      var list = feed(); state.shown = Math.max(state.shown, PAGE[2]);
      var anim = intro && motion();
      box.innerHTML = list.length ? list.slice(0, state.shown).map(function (w) { return rowHTML(w, anim); }).join('') : '<li class="gbf-empty">' + emptyHTML().replace(/^<li class="gbf-empty">|<\/li>$/g, '') + '</li>';
      moreBtn(list.length); countLabel(list.length);
      if (anim) Array.prototype.forEach.call(box.children, function (r, i) { if (i < 14) flip(r, i * 70); else settleNow(r); });
    }
    function settleNow(row) { Array.prototype.forEach.call(row.querySelectorAll('.gbf-t'), function (t) { t.textContent = t.getAttribute('data-c'); }); }
    function flip(row, delay) {   // split-flap: every character cycles through glyphs, then lands, left to right
      if (!motion()) { settleNow(row); return; }
      var tiles = row.querySelectorAll('.gbf-t'), items = [], t0 = performance.now() + (delay || 0);
      for (var i = 0; i < tiles.length; i++) {
        var c = tiles[i].getAttribute('data-c');
        if (c === ' ') { tiles[i].textContent = ' '; continue; }
        items.push({ el: tiles[i], c: c, at: t0 + 160 + i * 16 + Math.random() * 220, last: 0 });
      }
      var raf;
      function step(now) {
        var busy = false;
        for (var k = 0; k < items.length; k++) {
          var it = items[k]; if (it.done) continue; busy = true;
          if (now >= it.at) { it.el.textContent = it.c; it.done = true; it.el.classList.add('is-flap'); continue; }
          if (now >= t0 && now - it.last > 55) { it.el.textContent = GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length)); it.last = now; }
        }
        rafs.splice(rafs.indexOf(raf), 1);
        if (busy && state.alive) { raf = requestAnimationFrame(step); rafs.push(raf); }
        else later(function () { Array.prototype.forEach.call(row.querySelectorAll('.is-flap'), function (t) { t.classList.remove('is-flap'); }); }, 400);
      }
      raf = requestAnimationFrame(step); rafs.push(raf);
    }
    function odoSet(value, animate) {
      var box = root.querySelector('[data-gbf-odo]'); if (!box) return;
      var str = F.usd0(value), shape = str.replace(/\d/g, '0');
      box.setAttribute('aria-label', str + ' saved today');
      if (box.getAttribute('data-shape') !== shape) {
        box.setAttribute('data-shape', shape);
        box.innerHTML = str.split('').map(function (ch) {
          if (!/\d/.test(ch)) return '<span class="gbf-odo__c' + (ch === '$' ? ' gbf-odo__cur' : '') + '">' + esc(ch) + '</span>';
          return '<span class="gbf-odo__d"><span class="gbf-odo__s">0<br>1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9</span></span>';
        }).join('');
        animate = animate && motion();
        if (animate) { box.offsetHeight; }
      }
      var ds = box.querySelectorAll('.gbf-odo__s'), digits = str.replace(/\D/g, '');
      var go = function () {
        for (var i = 0; i < ds.length; i++) {
          ds[i].style.transitionDelay = (animate ? (ds.length - i) * 70 : 0) + 'ms';
          ds[i].style.transform = 'translateY(-' + (+digits.charAt(i)) * 10 + '%)';
        }
      };
      if (animate && motion()) requestAnimationFrame(function () { requestAnimationFrame(go); }); else go();
    }
    function renderStats2(animate) {
      var d = G.wins.stats(DAY), h = G.wins.stats(HOUR);
      odoSet(d.saved, animate);
      var sp = root.querySelector('[data-gbf-spark]');
      if (sp) {   // saved, hour by hour, over the last 24 hours
        var now = Date.now(), b = [], i, mx = 1;
        for (i = 0; i < 24; i++) b.push(0);
        G.wins.feed({ since: DAY }).forEach(function (w) { var ix = 23 - Math.floor((now - w.at) / HOUR); if (ix >= 0 && ix < 24) b[ix] += w.saved; });
        b.forEach(function (v) { if (v > mx) mx = v; });
        sp.innerHTML = '<div class="gbf-spark__bars">' + b.map(function (v, j) { return '<i' + (j === 23 ? ' class="is-now"' : '') + ' style="height:' + Math.max(3, Math.round(v / mx * 100)) + '%"></i>'; }).join('') + '</div>' +
          '<div class="gbf-spark__ax"><span>24 hours ago</span><span>Saved, hour by hour</span><span>Now</span></div>';
      }
      var k = root.querySelector('[data-gbf-kpis]');
      if (k) k.innerHTML =
        '<div><dt>Wins today</dt><dd>' + d.count + '</dd></div>' +
        '<div><dt>Last hour</dt><dd>' + h.count + '</dd></div>' +
        '<div><dt>Average saving</dt><dd>' + F.pct(d.avgPct, 1) + '</dd></div>' +
        '<div><dt>Best saving</dt><dd>' + F.pct(d.bestPct, 0) + '</dd></div>';
    }
    function renderLead(hot) {
      var box = root.querySelector('[data-gbf-lead]'); if (!box) return;
      var list = leaders(), max = list.length ? list[0].count : 1;
      box.innerHTML = list.length ? list.map(function (v, i) {
        return '<li class="' + (hot === v.slug ? 'is-hot' : '') + '"><span class="gbf-lead__r">' + pad2(i + 1) + '</span>' +
          '<span class="gbf-lead__n"><b>' + esc(v.name) + '</b><small>Grey Score ' + F.score(v.score) + ' · ' + esc(v.region || '') + '</small></span>' +
          '<span class="gbf-lead__c"><b>' + v.count + '</b><small>' + (v.count === 1 ? 'win' : 'wins') + '</small></span>' +
          '<span class="gbf-lead__bar" aria-hidden="true"><i style="width:' + Math.round(v.count / max * 100) + '%"></i></span>' +
          '<span class="gbf-lead__s">' + F.usd0(v.saved) + ' saved</span></li>';
      }).join('') : '<li class="gbf-empty">No wins yet today.</li>';
    }

    /* ---------- render ---------- */
    function renderBody(intro) {
      root.className = 'gbf gbf--' + theme + ' gbf--d' + state.design;
      Array.prototype.forEach.call(root.querySelectorAll('[data-gbf-design]'), function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-gbf-design') === state.design)); });
      state.shown = 0;
      if (state.design === 1) {
        body.innerHTML = d1HTML();
        renderStats1(); renderFeed(); renderLots(false);
        renderTickerNow(G.wins.feed({ since: DAY, limit: 1 })[0]); renderTrack();
      } else {
        body.innerHTML = d2HTML();
        renderStats2(intro); renderLead(); renderBoard(intro); renderLots(false);
      }
    }
    function setFilter(k) {
      if (!WINDOWS[k] || k === state.filter) return;
      state.filter = k; state.shown = 0;
      Array.prototype.forEach.call(root.querySelectorAll('[data-gbf-filter]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-gbf-filter') === k)); });
      if (state.design === 1) renderFeed(); else renderBoard(true);
    }
    function setDesign(n) {
      n = +n; if (n !== 1 && n !== 2) return;
      G.store.set('bidui', n);
      if (n === state.design || !state.alive) return;
      state.design = n; renderBody(true);
    }

    /* ---------- live ---------- */
    function onWin(e) {
      if (!state.alive || !e || !e.win) return;
      var w = e.win;
      if (state.design === 1) {
        var box = root.querySelector('[data-gbf-feed]');
        if (box) {
          var empty = box.querySelector('.gbf-empty'); if (empty) empty.remove();
          var tmp = document.createElement('div'); tmp.innerHTML = cardHTML(w, motion());
          var li = tmp.firstChild; box.insertBefore(li, box.firstChild); state.shown++;
          if (motion()) later(function () { li.classList.remove('is-new'); }, 2600);
          countLabel(feed().length);
        }
        renderStats1(); pulse('[data-gbf-stats]');
        renderTickerNow(w, motion()); state.pendingTicker = true;
        if (reduced()) renderTrack();
      } else {
        var rows = root.querySelector('[data-gbf-rows]');
        if (rows) {
          var em = rows.querySelector('.gbf-empty'); if (em) em.remove();
          var t2 = document.createElement('div'); t2.innerHTML = rowHTML(w, motion());
          var row = t2.firstChild; rows.insertBefore(row, rows.firstChild); state.shown++;
          flip(row, 120);
          if (motion()) later(function () { row.classList.remove('is-new'); }, 3200);
          countLabel(feed().length);
        }
        renderStats2(true); renderLead(w.vendor);
      }
      if (e.lot) {
        var lb = root.querySelector('[data-gbf-lots]');
        var li2 = lb && lb.querySelector('[data-lot="' + (window.CSS && CSS.escape ? CSS.escape(e.lot.id) : e.lot.id) + '"]');
        if (li2) closeLot(li2, w);
      }
      say('New win. ' + winSentence(w));
    }
    function pulse(sel) {
      var n = root.querySelector(sel); if (!n || !motion()) return;
      n.classList.remove('is-pulse'); n.offsetWidth; n.classList.add('is-pulse');
    }
    function refreshLotsSoon() { if (lotsTimer) clearTimeout(lotsTimer); lotsTimer = setTimeout(function () { lotsTimer = null; if (state.alive) renderLots(true); }, 250); }
    function tick() {
      if (!state.alive || document.hidden) return;
      var now = Date.now(), expired = false;
      state.tickN++;
      Array.prototype.forEach.call(root.querySelectorAll('[data-gbf-closes]'), function (t) {
        var left = +t.getAttribute('data-gbf-closes') - now; t.textContent = F.clock(left);
        if (left <= 0) expired = true;
        var li = t.closest('[data-lot]'); if (li) li.classList.toggle('is-soon', left < HOUR);
      });
      var ck = root.querySelector('[data-gbf-clock]'); if (ck) ck.textContent = clock();
      if (expired) refreshLotsSoon();
      if (state.tickN % 15 === 0) Array.prototype.forEach.call(root.querySelectorAll('[data-gbf-at]'), function (t) { t.textContent = F.ago(+t.getAttribute('data-gbf-at')); });
    }

    /* ---------- events ---------- */
    function onClick(e) {
      var t = e.target.closest ? e.target.closest('[data-gbf-design],[data-gbf-filter],[data-gbf-more]') : null;
      if (!t || !root.contains(t)) return;
      if (t.hasAttribute('data-gbf-design')) { setDesign(+t.getAttribute('data-gbf-design')); var b = root.querySelector('[data-gbf-design="' + state.design + '"]'); if (b) b.focus(); }
      else if (t.hasAttribute('data-gbf-filter')) { setFilter(t.getAttribute('data-gbf-filter')); var f = root.querySelector('[data-gbf-filter="' + state.filter + '"]'); if (f) f.focus(); }
      else if (t.hasAttribute('data-gbf-more')) {
        var list = feed(), from = state.shown; state.shown += PAGE[state.design];
        var box = root.querySelector(state.design === 1 ? '[data-gbf-feed]' : '[data-gbf-rows]');
        var add = list.slice(from, state.shown).map(function (w) { return state.design === 1 ? cardHTML(w) : rowHTML(w); }).join('');
        box.insertAdjacentHTML('beforeend', add); moreBtn(list.length);
      }
    }
    function onAnimIter(e) { if (state.pendingTicker && e.target && e.target.hasAttribute && e.target.hasAttribute('data-gbf-track')) renderTrack(); }
    function onVis() { if (!document.hidden && state.pendingTicker) renderTrack(); }

    /* ---------- go ---------- */
    el.innerHTML = shell();
    root = el.querySelector('.gbf'); body = root.querySelector('[data-gbf-body]'); live = root.querySelector('[data-gbf-live]');
    renderBody(true);
    root.addEventListener('click', onClick);
    root.addEventListener('animationiteration', onAnimIter);
    document.addEventListener('visibilitychange', onVis);
    unsubs.push(G.on('wins:new', onWin));
    unsubs.push(G.on('wins:open', function () { if (state.alive) refreshLotsSoon(); }));
    unsubs.push(G.on('*', function (evt) { if (state.alive && typeof evt === 'string' && evt.indexOf('bid:') === 0) { refreshLotsSoon(); } }));
    G.wins.startLive();
    tickTimer = setInterval(tick, 1000);

    var api = {
      destroy: function () {
        if (!state.alive) return;
        state.alive = false;
        clearInterval(tickTimer); tickTimer = null;
        if (lotsTimer) clearTimeout(lotsTimer);
        timeouts.forEach(clearTimeout); timeouts = [];
        rafs.forEach(cancelAnimationFrame); rafs = [];
        unsubs.forEach(function (u) { try { u(); } catch (e) { /* */ } }); unsubs = [];
        G.wins.stopLive();
        root.removeEventListener('click', onClick); root.removeEventListener('animationiteration', onAnimIter);
        document.removeEventListener('visibilitychange', onVis);
        if (root.parentNode === el) el.removeChild(root);
        if (el.__gbf === api) el.__gbf = null;
      },
      setDesign: setDesign,
      design: function () { return state.design; },
      _state: state
    };
    el.__gbf = api;
    return api;
  }

  window.GreyBidFloor = { mount: mount, version: '1.0' };
})();
