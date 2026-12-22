/* Obsidian views, part 3: bidding (auction room setup + live wins strip), bid (one request: 24-hour clock, vendors'
   own offers land and reorder, decline -> better offer, accept any time with a seal, expired -> buy at full price or
   send again), bids-won (shared live bids page), vendor-desk (shared Vendor Desk), cart, checkout (buy at listed
   prices or send it out to bid; research-use attestation, no payment), track, pricing, apply and about.
   Ends by calling OB.start(). */
(function () {
  'use strict';
  var OB = window.OB, G = window.Grey, F = G.fmt, esc = F.esc, href = OB.href, I = OB.icon;

  function mgOf(size) { return parseFloat(size) || 0; }
  function bidPerMg(b) { var mg = b.lines.reduce(function (s, l) { return s + l.qty * mgOf(l.size); }, 0); return mg ? b.subtotal / mg : null; }
  function itemsLine(items) { return items.map(function (i) { return i.qty + ' × ' + i.compound + ' ' + i.size; }).join(' · '); }
  function elapsed(ms) { var s = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(s / 60); return (m < 10 ? '0' : '') + m + ':' + String(s % 60).padStart(2, '0'); }
  var STARTERS = [
    /* each starter matches 6+ vendors at Grey Score 5.0+ (checked against Grey.bidList.match) so the room fills */
    { name: 'Repair pair', items: [['BPC-157', '10mg', 20], ['TB-500', '10mg', 20]] },
    { name: 'Metabolic pair', items: [['Retatrutide', '10mg', 10], ['Tirzepatide', '10mg', 10]] },
    { name: 'GH axis duo', items: [['CJC-1295', '10mg', 25], ['Ipamorelin', '10mg', 25]] }
  ];

  /* ======================= BIDDING ======================= */
  OB.views.bidding = function (p, ctx) {
    var comps = G.compounds();
    var faq = [
      ['What is a bid request?', 'Your list of compounds, each with a vial size and quantity, sent at once to every vendor who stocks all of it, like a request for proposal. You never name a price: each vendor decides what to offer.'],
      ['Who receives my request?', 'Only vendors with an approved, in-stock listing of every line. If no vendor carries all of it, we show which lines are blocking before anything is sent.'],
      ['How do vendors price their offer?', 'It is their call: a lower total, a percentage off, free shipping, or a price under the lowest listing on The Grey. An offer is always at or under that vendor\u2019s own listed prices, so even the most expensive vendor can come back cheapest. Either way, you win.'],
      ['How long do vendors have?', 'Twenty-four hours. Many vendors are in China, about 12 hours ahead, so a full day lets everyone answer. In this demo offers land within seconds.'],
      ['Do I have to wait the full 24 hours?', 'No. Accept any offer the moment you like it. The request closes and every other vendor is told it was won by another vendor, never which one. Decline an offer to go back to that vendor and ask for a better one.'],
      ['What if nobody wins?', 'When the 24 hours are up without an accepted offer, the request comes back to you: buy the same list at full listed price, or send it out again for a fresh 24 hours.'],
      ['What is public afterwards?', 'Live bids shows the winning vendor, the items, the total and what the buyer saved. Never the buyer.']
    ];
    var html = OB.pageHead({ eyebrow: 'The auction room', title: 'Send it out. <em>Let vendors beat the price.</em>',
      lede: 'Put everything you need on one Bid List and send it out. Every vendor who stocks all of it gets 24 hours to come back with an offer of their own. You never name a price: accept any offer, or decline it and ask for better.',
      extra: '<div class="ob-ph__links"><a class="ob-link ob-link--arrow" href="' + href('bids-won') + '">Live bids ' + I.arrow + '</a><a class="ob-link ob-link--arrow" href="' + href('vendor-desk') + '" data-luca="nav:vendor-desk">See what vendors see ' + I.arrow + '</a></div>' }) +
      '<section class="ob-wrap"><ol class="ob-steps ob-steps--row">' + [['Build', 'Add compounds, vial size and quantity. Up to 20 lines.'], ['Send', 'It goes to every vendor who stocks all of it. They get 24 hours.'], ['Vendors offer', 'Each sets their own offer, at or under their listed prices. You never name one.'], ['Accept', 'Take any offer at once, or decline to ask for better. No winner in 24 hours? Buy at full price or send it again.']].map(function (s, i) { return '<li class="rv" style="--d:' + i * 70 + 'ms"><span class="ob-num">0' + (i + 1) + '</span><b>' + s[0] + '</b><p>' + s[1] + '</p></li>'; }).join('') + '</ol></section>' +
      '<section class="ob-wrap ob-bidgrid">' +
        '<div class="ob-panel ob-blp" data-luca="bidlist"><div class="ob-panel__hd ob-panel__hd--row"><div><p class="ob-eyebrow">Your Bid List</p><h2 class="ob-h3" data-bl-title>Lines</h2></div><button type="button" class="ob-link" data-act="bl-clear" data-bl-clear data-luca-noclick>Clear</button></div>' +
          '<form class="ob-qadd" data-qadd><label class="ob-sel ob-sel--grow"><span class="ob-sel__k">Compound</span><select name="c">' + comps.map(function (c) { return '<option value="' + esc(c.slug) + '">' + esc(c.name) + '</option>'; }).join('') + '</select></label>' +
            '<fieldset class="ob-seg ob-seg--sm"><legend class="ob-sr">Size</legend><label><input type="radio" name="z" value="5mg"><span>5mg</span></label><label><input type="radio" name="z" value="10mg" checked><span>10mg</span></label></fieldset>' +
            OB.qtyHTML(10, 'Vials') + '<button type="submit" class="ob-btn ob-btn--line">' + I.plus + ' Add</button></form>' +
          '<div data-bl-items></div></div>' +
        '<div class="ob-panel ob-mp" data-mp></div>' +
      '</section>' +
      '<section class="ob-wrap ob-sec2" aria-labelledby="h-live"><div class="ob-livestrip" data-luca="winsstrip"><header class="ob-livestrip__hd"><div><p class="ob-eyebrow ob-eyebrow--live"><i class="ob-pulse" aria-hidden="true"></i>Live bids</p><h2 class="ob-h3" id="h-live">Just won, <em>right now.</em></h2></div>' +
        '<p class="ob-fine">Who won, the items, the total and what the buyer saved. Never the buyer.</p><a class="ob-btn ob-btn--line ob-btn--sm" href="' + href('bids-won') + '">All live bids ' + I.arrow + '</a></header><ol class="ob-wins" data-wins aria-live="off"></ol></div></section>' +
      '<section class="ob-wrap ob-sec2" aria-labelledby="h-reqs"><header class="ob-book__hd"><div><p class="ob-eyebrow">Your requests</p><h2 class="ob-h3" id="h-reqs">Bids you sent out.</h2></div><a class="ob-link ob-link--arrow" href="' + href('bids-won') + '">Live bids ' + I.arrow + '</a></header><div data-reqs></div></section>' +
      '<section class="ob-wrap ob-sec2 ob-pad-b ob-faq" aria-labelledby="h-faq"><header class="ob-book__hd"><div><p class="ob-eyebrow">Questions</p><h2 class="ob-h3" id="h-faq">How the room works.</h2></div></header>' +
        faq.map(function (f) { return '<details class="ob-qa rv"><summary>' + esc(f[0]) + '<i aria-hidden="true">' + I.plus + '</i></summary><p>' + esc(f[1]) + '</p></details>'; }).join('') + '</section>';
    return {
      title: 'Auction room', html: html,
      mount: function (root) {
        var itemsBox = root.querySelector('[data-bl-items]'), mp = root.querySelector('[data-mp]'), title = root.querySelector('[data-bl-title]'), reqs = root.querySelector('[data-reqs]'), wins = root.querySelector('[data-wins]');
        var chosen = null, showLow = false;   // vendor slugs ticked by the buyer; whether vendors under the floor are listed
        function draw() {
          var items = G.bidList.items();
          title.textContent = items.length ? F.plural(items.length, 'line') + ' · ' + F.plural(G.bidList.vials(), 'vial') : 'Start a list';
          root.querySelector('[data-bl-clear]').hidden = !items.length;
          itemsBox.innerHTML = items.length ? '<ul class="ob-dl">' + items.map(function (it, i) {
            var c = G.compound(it.compound), s = OB.cstats(c);
            return '<li class="ob-dl__i" data-bl-c="' + esc(it.compound) + '" data-bl-s="' + esc(it.size) + '"><div class="ob-dl__n"><span class="ob-sym">' + esc(s.sym) + '</span><div><a href="' + href('compound', { slug: c.slug }) + '">' + esc(it.compound) + '</a><small>' + esc(it.size) + ' · best ' + F.mg(c.min_price_mg) + '</small></div></div>' +
              '<div class="ob-dl__q">' + OB.qtyHTML(it.qty, 'Vials of ' + it.compound).replace('<input ', '<input data-act-change="bl-qty" ') + '<button type="button" class="ob-ib" data-act="bl-remove" data-luca-noclick aria-label="Remove ' + esc(it.compound) + '">' + I.trash + '</button></div></li>';
          }).join('') + '</ul>' :
            '<div class="ob-empty ob-empty--inline"><p class="ob-empty__t">Nothing on the list yet.</p><p>Add a line above, or start from a common list:</p><div class="ob-starters">' + STARTERS.map(function (s, i) { return '<button type="button" class="ob-starter" data-starter="' + i + '"><b>' + esc(s.name) + '</b><small>' + s.items.map(function (x) { return x[2] + ' × ' + x[0] + ' ' + x[1]; }).join(' · ') + '</small></button>'; }).join('') + '</div></div>';
          // match panel
          if (!items.length) {
            mp.innerHTML = '<div class="ob-panel__hd"><p class="ob-eyebrow">Who can fill it</p><h2 class="ob-h3">Matched vendors appear here.</h2></div><p class="ob-fine">As you add lines, we check every vendor\u2019s in-stock listings, cheapest to highest. Only vendors who carry the whole list receive it.</p><div class="ob-mp__ghost" aria-hidden="true">' + '<i></i><i></i><i></i><i></i>' + '</div>';
            return;
          }
          var m = G.bidList.match();
          if (!m.vendors.length) {
            mp.innerHTML = '<div class="ob-panel__hd"><p class="ob-eyebrow">Who can fill it</p><h2 class="ob-h3">No single vendor has it all.</h2></div><ul class="ob-block">' + m.blocking.map(function (b) { return '<li><b>' + esc(b.item.compound + ' ' + b.item.size) + '</b><span>' + F.plural(b.carriedBy, 'vendor') + ' in stock</span></li>'; }).join('') + '</ul><p class="ob-fine">Remove or resize a line to open the room. Ask Luca to split it into two requests.</p><button type="button" class="ob-btn ob-btn--line" data-luca-ask="No single vendor can fill my Bid List. How should I split it?">' + I.spark + ' Ask Luca</button>';
            return;
          }
          /* B-06: pre-select the 5 best-value vendors at Grey Score 5.0+. Vendors under the floor sit behind a toggle,
             carry their risk band, and are never ticked for the buyer. */
          var above = m.vendors.filter(function (x) { return !x.belowFloor; }), below = m.vendors.filter(function (x) { return x.belowFloor; });
          var slugs = m.vendors.map(function (x) { return x.vendor.slug; }), fl = F.score(OB.FLOOR);
          var lowT = Math.min.apply(null, m.vendors.map(function (x) { return x.total; }));
          if (!chosen) chosen = above.slice(0, 5).map(function (x) { return x.vendor.slug; });
          chosen = chosen.filter(function (s) { return slugs.indexOf(s) >= 0; });
          if (!above.length && below.length) showLow = true;
          if (chosen.some(function (s) { return below.some(function (x) { return x.vendor.slug === s; }); })) showLow = true;
          var row = function (x) {
            var on = chosen.indexOf(x.vendor.slug) >= 0, v = x.vendor;
            return '<li data-luca="vendor:' + esc(v.slug) + '"' + (x.belowFloor ? ' class="is-low"' : '') + '><label><input type="checkbox" value="' + esc(v.slug) + '"' + (on ? ' checked' : '') + '><span class="ob-cbx" aria-hidden="true">' + I.check + '</span>' +
              '<span class="ml-n"><b>' + esc(v.name) + '</b><small>' + esc(v.region) + ' · ships ' + v.ship_days[0] + '–' + v.ship_days[1] + 'd' + (x.total === lowT ? ' · <em class="ml-lo">lowest listed</em>' : '') + '</small>' +
              (x.belowFloor ? '<em class="ml-risk">Grey Score ' + F.score(v.grey_score) + ' · ' + esc(F.scoreLabel(v.grey_score)) + '</em>' : '') + '</span>' +
              OB.scoreChip(v.grey_score, { bare: true }) + '<span class="ob-num ml-t">' + F.usd(x.total) + '</span></label></li>';
          };
          mp.innerHTML = '<div class="ob-panel__hd ob-panel__hd--row"><div><p class="ob-eyebrow">Who can fill it</p><h2 class="ob-h3"><span class="ob-num">' + m.vendors.length + '</span> ' + (m.vendors.length === 1 ? 'vendor stocks' : 'vendors stock') + ' everything</h2></div><span class="ob-fine">Listed-price totals</span></div>' +
            '<p class="ob-fine ob-mp__rule">These are today\u2019s listed prices. Vendors answer with their own offer, at or under them. ' + (above.length ? 'The top ' + Math.min(5, above.length) + ' at Grey Score ' + fl + '+ (65% price, 35% Grey Score) are ticked for you.' : 'No vendor at Grey Score ' + fl + '+ stocks all of it.') + '</p>' +
            (above.length ? '<ul class="ob-mlist">' + above.map(row).join('') + '</ul>' : '') +
            (below.length ? '<div class="ob-mp__low"><label class="ob-tog"><input type="checkbox" data-showlow' + (showLow ? ' checked' : '') + '><span></span>Show ' + F.plural(below.length, 'vendor') + ' under Grey Score ' + fl + '</label>' +
              (showLow ? '<p class="ob-fine">High risk or on watch. Not invited unless you tick them. Read the dossier first.</p><ul class="ob-mlist ob-mlist--low">' + below.map(row).join('') + '</ul>' : '') + '</div>' : '') +
            '<div class="ob-mp__ft" data-luca-avoid><button type="button" class="ob-btn ob-btn--gold ob-btn--lg ob-btn--block" data-send' + (chosen.length ? '' : ' disabled') + '>' + sendLabel() + ' ' + I.arrow + '</button><p class="ob-fine">They get 24 hours to answer. You never name a price. Demo speed: offers land within seconds.</p></div>';
          OB.layout();
        }
        function sendLabel() { return chosen.length ? 'Send it out to ' + F.plural(chosen.length, 'vendor') : 'Tick at least one vendor'; }
        function drawReqs() {
          var all = G.bids.all();
          reqs.innerHTML = all.length ? '<ol class="ob-reqs">' + all.slice(0, 8).map(function (r) {
            var st = OB.reqStatus(r), acc = r.status === 'accepted' ? r.bids.filter(function (b) { return b.id === r.acceptedBid; })[0] : null, best = acc || G.bids.cheapest(r);
            var right = r.status === 'open' ? F.left(G.bids.timeLeft(r)) + ' left' : acc ? F.usd(acc.total) : best ? F.usd(best.total) : '—';
            return '<li><a href="' + href('bid', { id: r.id }) + '"><span class="ob-num rq-id">' + esc(r.id) + '</span><span class="rq-i">' + esc(itemsLine(r.items)) + '</span><span class="rq-b ob-num">' + G.bids.responded(r) + '/' + r.matched.length + ' answered</span>' +
              '<span class="ob-st ' + st.cls + '">' + esc(st.label) + '</span><span class="rq-t ob-num">' + right + '</span></a></li>';
          }).join('') + '</ol>' : '<p class="ob-fine">None yet. Your first request will appear here with its live status and the time left.</p>';
        }
        function drawWins() {
          var list = G.wins.feed({ limit: 5 });
          wins.innerHTML = list.length ? list.map(function (w, i) { return OB.winRow(w, { fresh: i === 0 && drawWins.fresh }); }).join('') : '<li class="ob-fine">The first wins of the day appear here.</li>';
          drawWins.fresh = false;
        }
        draw(); drawReqs(); drawWins();
        G.wins.startLive(); ctx.cleanups.push(function () { G.wins.stopLive(); });
        ctx.on('wins:new', function () { drawWins.fresh = true; drawWins(); });
        ctx.every(30000, function () { drawWins(); drawReqs(); });
        ctx.on('bidlist:change', function () { chosen = null; showLow = false; draw(); });
        ['bid:new', 'bid:accepted', 'bid:request', 'bid:closed', 'bid:expired'].forEach(function (e) { ctx.on(e, drawReqs); });
        ctx.listen(mp, 'change', function (e) {
          if (e.target.type !== 'checkbox') return;
          if (e.target.hasAttribute('data-showlow')) {
            showLow = e.target.checked;
            if (!showLow) { var low = Array.prototype.map.call(mp.querySelectorAll('.ob-mlist--low input'), function (x) { return x.value; }); chosen = chosen.filter(function (s) { return low.indexOf(s) < 0; }); }
            draw(); var t = mp.querySelector('[data-showlow]'); if (t) t.focus(); return;
          }
          chosen = Array.prototype.slice.call(mp.querySelectorAll('.ob-mlist input[type=checkbox]:checked')).map(function (x) { return x.value; });
          var b = mp.querySelector('[data-send]'); b.disabled = !chosen.length; b.innerHTML = sendLabel() + ' ' + I.arrow;
        });
        ctx.listen(mp, 'click', function (e) { if (e.target.closest('[data-send]')) OB.sendBid({ vendors: chosen, max: chosen.length }); });
        ctx.listen(itemsBox, 'click', function (e) {
          var s = e.target.closest('[data-starter]'); if (!s) return;
          STARTERS[+s.getAttribute('data-starter')].items.forEach(function (x) { G.bidList.add({ compound: x[0], size: x[1], qty: x[2] }); });
          OB.toast('Starter list added. Adjust quantities, then send.');
        });
        var qa = root.querySelector('[data-qadd]');
        ctx.listen(qa, 'submit', function (e) { e.preventDefault(); var c = G.compound(qa.c.value), z = (qa.querySelector('input[name=z]:checked') || {}).value; OB.addBid(c.name, z, OB.qtyOf(qa), { quiet: true }); OB.say(c.name + ' added'); });
      }
    };
  };
  /* ======================= BID (the auction room for one request) =======================
     Vendors get 24 hours (ticking clock); each answers with their own offer at or under their listed prices. Accept any
     time (the others are told "won by another vendor"); decline = ask that vendor for a better offer. If the 24 hours
     run out (or the demo skips ahead), the request comes back: buy at full price, or send it out again. */
  function repliedIn(min) { min = Math.max(1, Math.round(min || 0)); var h = Math.floor(min / 60), m = min % 60; return h ? h + 'h ' + (m < 10 ? '0' : '') + m + 'm' : m + 'm'; }
  OB.views.bid = function (p, ctx) {
    var req = p.id ? G.bids.get(p.id) : G.bids.latest();
    if (!req) {
      return { title: 'Auction', html: OB.pageHead({ eyebrow: 'The auction room', title: p.id ? 'No request with that number.' : 'No bid out. <em>Yet.</em>', lede: 'Build a Bid List and send it out; vendors\u2019 offers land here, with 24 hours on the clock.',
        extra: '<div class="ob-ph__cta"><a class="ob-btn ob-btn--gold" href="' + href('bidding') + '">Open the auction room ' + I.arrow + '</a></div>' }) + '<div class="ob-pad-b"></div>' };
    }
    G.bids.resume();   // brings older saved requests up to date (24-hour window, listed totals) before the first draw
    req = G.bids.get(req.id) || req;
    var lowV = req.lowestVendor ? G.vendor(req.lowestVendor) : null;
    var html =
      '<div class="ob-room">' +
      '<header class="ob-wrap ob-room__hd">' +
        '<nav class="ob-crumbs" aria-label="Breadcrumb"><a href="' + href('bidding') + '">Auction room</a><i aria-hidden="true">/</i><span aria-current="page">' + esc(req.id) + '</span></nav>' +
        '<div class="ob-room__top"><div><p class="ob-eyebrow" data-room-state></p><h1 class="ob-h1">Request <span class="ob-num">' + esc(req.id) + '</span></h1>' +
          '<ul class="ob-room__items">' + req.items.map(function (i) { var c = G.compound(i.compound); return '<li><span class="ob-sym">' + esc(OB.sym(c)) + '</span>' + i.qty + ' × ' + esc(i.compound) + ' <small>' + esc(i.size) + '</small></li>'; }).join('') + '</ul>' +
          (req.resubmitOf ? '<p class="ob-room__from">Sent again from <a href="' + href('bid', { id: req.resubmitOf }) + '" class="ob-num">' + esc(req.resubmitOf) + '</a></p>' : req.source === 'checkout' ? '<p class="ob-room__from">Sent from checkout instead of buying at listed prices</p>' : '') + '</div>' +
          '<dl class="ob-room__k"><div><dt>Answered</dt><dd class="ob-num" data-k="n">0</dd></div><div><dt>Lowest listed</dt><dd class="ob-num" data-k="low" title="' + esc(lowV ? 'Lowest listed total on The Grey, ' + lowV.name + ', shipping included' : '') + '">' + (req.lowestListed ? F.usd(req.lowestListed) : '—') + '</dd></div><div><dt data-kl="best">Best offer</dt><dd class="ob-num" data-k="best">—</dd></div><div><dt data-kl="t">Time left</dt><dd class="ob-num" data-k="t">—</dd></div></dl></div>' +
        '<div class="ob-timerrow"><div class="ob-timer" data-luca="bid.timer" data-timer></div>' +
          '<div class="ob-democtl" data-skipwrap title="Demo only: jump to the end of the 24-hour window"><span class="ob-democtl__k">Demo</span><button type="button" class="ob-btn ob-btn--sm ob-btn--ghost" data-skip data-luca="bid.skip24">Skip ahead 24 hours</button></div></div>' +
      '</header>' +
      '<div class="ob-wrap" data-sealed></div>' +
      '<section class="ob-wrap ob-room__grid">' +
        '<div class="ob-board-live" data-luca="bidboard" data-luca-figure="bidboard"><div class="ob-bl__hd"><h2 class="ob-h4" data-bl-h>Offers</h2><span class="ob-fine">Lowest total first, shipping included</span></div><ol class="ob-bl" aria-label="Offers, lowest first"></ol><div class="ob-bl__closed"></div></div>' +
        '<aside class="ob-room__side">' +
          '<div class="ob-panel" data-pick></div>' +
          '<div class="ob-panel"><div class="ob-panel__hd"><h2 class="ob-h4">Vendors invited</h2></div><ul class="ob-inv" data-inv></ul></div>' +
          '<div class="ob-panel ob-room__help"><p>Vendors set their own offer, at or under their listed prices; you never name one. Accept whenever you like and the others are told it was won by another vendor. Decline to ask that vendor for a better offer.</p>' +
            '<button type="button" class="ob-btn ob-btn--line ob-btn--block" data-luca-ask="Which offer should I accept on ' + esc(req.id) + '?">' + I.spark + ' Ask Luca which to accept</button>' +
            '<a class="ob-btn ob-btn--ghost ob-btn--block" href="' + href('vendor-desk', { select: req.id }) + '" data-luca="nav:vendor-desk" data-answer>' + I.gavel + ' Answer as a vendor (demo)</a>' +
            '<button type="button" class="ob-link" data-cancel data-luca-noclick>Cancel request</button></div>' +
        '</aside>' +
      '</section>' +
      '<div class="ob-sr" aria-live="polite" data-live></div></div>';
    return {
      title: 'Auction ' + req.id, html: html,
      mount: function (root) {
        var list = root.querySelector('.ob-bl'), closed = root.querySelector('.ob-bl__closed'), live = root.querySelector('[data-live]'), sealed = root.querySelector('[data-sealed]');
        var timer = root.querySelector('[data-timer]');
        var landing = {}, sealing = null, busy = false;
        function R() { return G.bids.get(req.id) || req; }
        function answered(r) { return G.bids.responded(r); }
        function state() {
          var r = R(), el = root.querySelector('[data-room-state]');
          el.className = 'ob-eyebrow' + (r.status === 'open' ? ' ob-eyebrow--live' : '');
          el.innerHTML = r.status === 'open' ? '<i class="ob-pulse" aria-hidden="true"></i>Live · vendors answering' : r.status === 'accepted' ? 'Won · ' + new Date(r.acceptedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : r.status === 'expired' ? 'Closed · the 24 hours are up' : 'Closed · ' + esc(r.status);
          root.querySelector('[data-cancel]').hidden = r.status !== 'open';
          root.querySelector('[data-skipwrap]').hidden = r.status !== 'open';
          root.querySelector('[data-answer]').hidden = r.status !== 'open';
        }
        function tick() {
          var r = R(), n = answered(r), N = r.matched.length;
          var tk = root.querySelector('[data-k=t]');
          if (r.status === 'open') {
            var left = G.bids.timeLeft(r);
            timer.className = 'ob-timer is-live';
            timer.innerHTML = '<span class="ob-timer__c"><i class="ob-pulse" aria-hidden="true"></i>Vendors have <b class="ob-num">' + F.clock(left) + '</b> to answer</span><span class="ob-timer__n"><b class="ob-num">' + n + ' of ' + N + '</b> vendors answered</span>' +
              '<span class="ob-timer__bar" aria-hidden="true"><i style="width:' + (100 - left / G.bids.WINDOW_MS * 100).toFixed(2) + '%"></i></span>';
            timer.setAttribute('data-luca-label', 'Vendors have ' + F.left(left) + ' left to answer; ' + n + ' of ' + N + ' have answered.');
            tk.textContent = F.clock(left);
          } else if (r.status === 'accepted') {
            var took = (r.acceptedAt || Date.now()) - r.createdAt;
            timer.className = 'ob-timer is-won';
            timer.innerHTML = '<span class="ob-timer__c">' + I.check + 'Accepted after <b class="ob-num">' + F.clock(took) + '</b></span><span class="ob-timer__n"><b class="ob-num">' + n + ' of ' + N + '</b> vendors answered · no need to wait the 24 hours</span>';
            timer.setAttribute('data-luca-label', 'You accepted an offer after ' + F.left(took) + '. The request is closed.');
            tk.textContent = F.clock(took);
          } else {
            timer.className = 'ob-timer is-out';
            timer.innerHTML = '<span class="ob-timer__c">' + (r.status === 'expired' ? 'Closed with no winner' : 'This request was cancelled') + '</span><span class="ob-timer__n"><b class="ob-num">' + n + ' of ' + N + '</b> vendors answered</span>';
            timer.setAttribute('data-luca-label', r.status === 'expired' ? 'The 24 hours are up. No offer was accepted.' : 'This request was cancelled.');
            tk.textContent = '00:00:00';
          }
          root.querySelector('[data-kl=t]').textContent = r.status === 'accepted' ? 'Won after' : 'Time left';
          root.querySelector('[data-k=n]').textContent = n + ' / ' + N;
        }
        function closedLabel(b) {
          if (b.status === 'closed' && b.closedReason === 'won-by-another') return 'Told it was won by another vendor';
          if (b.status === 'expired' || b.closedReason === 'window') return 'Ran out · 24 hours up';
          if (b.status === 'declined') return b.revised ? 'Declined' : 'Declined · asked for a better offer';
          return 'Closed';
        }
        function card(b, rank, best, lo) {
          var v = G.vendor(b.vendor), open = b.status === 'open', r = R(), live = open && r.status === 'open';
          var cls = 'ob-bid' + (b.status !== 'open' ? ' is-' + b.status : '') + (best && best.id === b.id && open ? ' is-best' : '') + (landing[b.id] ? ' is-landing' : '');
          var saved = b.saved != null ? b.saved : 0, list = b.listTotal || b.total;
          /* one tag for the vendor's own offer ("12% off the whole order", "Free shipping"...), and a separate gold badge
             when it beats the lowest listed price on The Grey (never both saying the same thing) */
          var BEAT = /beats the lowest listed price/i, label = (b.offer && b.offer.label ? b.offer.label : b.revised ? 'Better offer' : 'Offer').replace(/\s*·\s*beats the lowest listed price/i, '');
          if (BEAT.test(label)) label = b.beatsLowest ? '' : 'Lower price';
          return '<li class="' + cls + '" data-bid="' + esc(b.id) + '" data-luca="bid:' + esc(b.id) + '">' +
            '<span class="ob-bid__r ob-num" aria-label="Rank ' + rank + '">' + (rank ? String(rank).padStart(2, '0') : '—') + '</span>' +
            '<div class="ob-bid__v"><a href="' + href('vendor', { slug: b.vendor }) + '" data-luca="vendor:' + esc(b.vendor) + '">' + esc(b.vendorName) + '</a><small>' + esc(v ? v.region : '') + (b.respondedMin ? ' · replied in ' + repliedIn(b.respondedMin) : '') + '</small>' +
              '</div><div class="ob-bid__tags">' + (label ? '<span class="ob-tag ob-tag--offer">' + esc(label) + '</span>' : '') + (b.beatsLowest ? '<span class="ob-tag ob-tag--beat">' + I.check + 'Beats the lowest listed price</span>' : '') +
              (b.revised && b.savedVsFirst > 0 ? '<span class="ob-tag ob-tag--gold">−' + F.usd(b.savedVsFirst) + ' vs first offer</span>' : '') +
              (best && best.id === b.id && open ? '<span class="ob-tag">Best value</span>' : '') + (open && lo && b.total === lo && !(best && best.id === b.id) ? '<span class="ob-tag ob-tag--q">Lowest</span>' : '') +
              (b.fromDesk ? '<span class="ob-tag ob-tag--desk">Answered on the Vendor Desk</span>' : '') + OB.scoreChip(b.greyScore, { bare: true }) + '</div>' +
            '<div class="ob-bid__t">' + (saved > 0 ? '<s class="ob-num" aria-label="Listed total ' + F.usd(list) + '">' + F.usd(list) + '</s>' : '') + '<b class="ob-num">' + F.usd(b.total) + '</b>' +
              '<small class="ob-bid__sv">' + (saved > 0 ? 'Saves ' + F.usd(saved) + ' (' + F.pct(b.savedPct, 1) + ')' : 'At listed prices') + '</small></div>' +
            (b.note ? '<p class="ob-bid__note"><span aria-hidden="true">\u201c</span>' + esc(b.note) + '<span aria-hidden="true">\u201d</span></p>' : '') +
            '<dl class="ob-bid__d"><div><dt>Goods</dt><dd class="ob-num">' + F.usd(b.subtotal) + '</dd></div><div><dt>Shipping</dt><dd class="ob-num">' + (b.shipping ? F.usd(b.shipping) : 'Free') + '</dd></div><div><dt>Lead time</dt><dd class="ob-num">' + b.leadDays[0] + '–' + b.leadDays[1] + ' days</dd></div><div class="d-terms"><dt>Accepts</dt><dd>' + esc(String(b.terms).replace(/\s*\([^)]*\)/g, '')) + '</dd></div></dl>' +
            '<div class="ob-bid__a"' + (live ? ' data-luca-avoid' : '') + '>' + (live ? (b.revised ? '' : '<button type="button" class="ob-btn ob-btn--sm ob-btn--ghost" data-decline="' + esc(b.id) + '">Decline · ask for a better offer</button>') + '<button type="button" class="ob-btn ob-btn--sm ob-btn--gold" data-accept="' + esc(b.id) + '" data-luca-noclick>Accept</button>' :
              b.status === 'accepted' ? '<span class="ob-st is-ok">' + I.check + ' Accepted</span>' : '<span class="ob-st">' + esc(closedLabel(b)) + '</span>') + '</div>' +
            (b.status === 'accepted' ? '<div class="ob-bid__seal" aria-hidden="true">' + OB.viz.seal('Accepted', (R().order || {}).id || 'The Grey') + '</div>' : '') +
            '</li>';
        }
        function draw() {
          var r = R(), bids = r.bids.slice(), open = bids.filter(function (b) { return b.status === 'open' || b.status === 'accepted'; }).sort(function (a, b) { return a.total - b.total; });
          var gone = bids.filter(function (b) { return b.status === 'declined' || b.status === 'closed' || b.status === 'expired'; });
          var best = r.status === 'open' ? G.bids.best(r) : null, lo = open.length ? Math.min.apply(null, open.map(function (b) { return b.total; })) : null;
          var board = root.querySelector('[data-luca=bidboard]');   // what Luca says for "explain this" here, kept live
          if (board) board.setAttribute('data-luca-label', open.length ? 'The offers on this request, lowest total first with shipping. ' + F.plural(open.length, 'offer') + ' so far; the lowest is ' + F.usd(open[0].total) + ' from ' + open[0].vendorName + '.' + (best && best.id !== open[0].id ? ' Best value, blending price and Grey Score, is ' + best.vendorName + '.' : '') + ' Accepting is your call.' : 'The offers board. ' + (r.status === 'open' ? 'No offers yet; matched vendors have 24 hours to answer.' : 'This request is closed.'));
          root.querySelector('[data-bl-h]').textContent = r.status === 'expired' ? 'Offers that ran out' : 'Offers';
          var first = {}; Array.prototype.forEach.call(list.children, function (li) { first[li.getAttribute('data-bid')] = li.getBoundingClientRect().top; });
          var pending = r.status === 'open' ? r.matched.filter(function (s) { return !bids.some(function (b) { return b.vendor === s; }); }) : [];
          var shown = r.status === 'expired' ? gone.filter(function (b) { return b.status === 'expired'; }).sort(function (a, b) { return a.total - b.total; }) : open;
          list.innerHTML = shown.map(function (b, i) { return card(b, r.status === 'expired' ? 0 : i + 1, best, lo); }).join('') +
            pending.map(function (s) { var v = G.vendor(s); return '<li class="ob-bid ob-bid--wait" aria-label="Waiting for ' + esc(v.name) + '"><span class="ob-bid__r ob-num">··</span><div class="ob-bid__v"><b>' + esc(v.name) + '</b><small>' + esc(v.region) + ' · preparing an offer</small></div><div class="ob-bid__shim" aria-hidden="true"><i></i><i></i><i></i></div></li>'; }).join('');
          if (!shown.length && !pending.length) list.innerHTML = '<li class="ob-empty ob-empty--inline"><p class="ob-empty__t">' + (r.status === 'expired' ? 'No offers were left open.' : 'No open offers.') + '</p><p>' + (r.status === 'cancelled' ? 'This request was cancelled.' : r.status === 'expired' ? 'No vendor answered in time, or every offer was declined.' : 'Every offer was declined or closed.') + '</p></li>';
          var rest = r.status === 'expired' ? gone.filter(function (b) { return b.status !== 'expired'; }) : gone;
          closed.innerHTML = rest.length ? '<p class="ob-k">Declined &amp; closed</p><ol class="ob-bl ob-bl--gone">' + rest.map(function (b) { return card(b, 0, null, null); }).join('') + '</ol>' : '';
          if (!OB.reduced()) Array.prototype.forEach.call(list.children, function (li) {
            var k = li.getAttribute('data-bid'); if (!k || first[k] == null) return; var dy = first[k] - li.getBoundingClientRect().top; if (!dy) return;
            li.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.2,.8,.2,1)' });
          });
          landing = {};
          // stats
          if (r.status === 'accepted') {
            var acc = bids.filter(function (b) { return b.status === 'accepted'; })[0];
            root.querySelector('[data-kl=best]').textContent = 'Accepted';
            root.querySelector('[data-k=best]').textContent = acc ? F.usd(acc.total) : '—';
          } else {
            root.querySelector('[data-kl=best]').textContent = 'Best offer';
            var bo = (r.status === 'expired' ? shown : open)[0];
            root.querySelector('[data-k=best]').textContent = bo ? F.usd(bo.total) : '—';
          }
          // invited
          root.querySelector('[data-inv]').innerHTML = r.matched.map(function (s) {
            var v = G.vendor(s), bs = bids.filter(function (b) { return b.vendor === s; }), last = bs[bs.length - 1], cls = '';
            var label = !last ? (r.status === 'open' ? 'Preparing' : 'No answer') : last.status === 'accepted' ? 'Won' : last.status === 'declined' ? (last.revised ? 'Declined twice' : 'Asked for better') : last.status === 'closed' ? 'Won by another' : last.status === 'expired' ? 'Ran out' : last.revised ? 'Better offer in' : 'Offer in';
            cls = !last ? (r.status === 'open' ? 'is-live' : '') : last.status === 'accepted' ? 'is-ok' : last.status === 'open' ? 'is-in' : last.status === 'declined' && !last.revised && r.status === 'open' ? 'is-live' : '';
            return '<li><span>' + esc(v.name) + '<small>' + esc(v.region) + '</small></span><span class="ob-st ' + cls + '">' + label + '</span></li>';
          }).join('');
          // pick
          var pk = root.querySelector('[data-pick]');
          if (r.status === 'open' && best) {
            pk.setAttribute('data-luca-avoid', '');
            pk.innerHTML = '<p class="ob-eyebrow">Best value</p><p class="ob-pick__v">' + esc(best.vendorName) + '</p><p class="ob-pick__n"><b class="ob-num">' + F.usd(best.total) + '</b> ' + OB.scoreChip(best.greyScore) + '</p><p class="ob-fine">Blends price (65%) and Grey Score (35%).' + (best.saved > 0 ? ' Saves ' + F.usd(best.saved) + ' on their listed prices' + (r.lowestListed && best.total < r.lowestListed ? ', and ' + F.usd(r.lowestListed - best.total) + ' under the lowest listing on The Grey.' : '.') : '') + '</p><button type="button" class="ob-btn ob-btn--gold ob-btn--block" data-accept="' + esc(best.id) + '" data-luca-noclick>Accept this offer</button>';
            pk.hidden = false;
          } else if (r.status === 'open') { pk.removeAttribute('data-luca-avoid'); pk.innerHTML = '<p class="ob-eyebrow">Best value</p><p class="ob-fine">Waiting for the first offer. Vendors have 24 hours; in this demo they land within seconds.</p>'; pk.hidden = false; }
          else pk.hidden = true;
          state(); tick(); drawSealed(); OB.layout();
        }
        function drawSealed() {
          var r = R();
          if (r.status === 'accepted' && r.order) {
            var b = r.bids.filter(function (x) { return x.id === r.acceptedBid; })[0]; if (!b) { sealed.innerHTML = ''; return; }
            var others = Math.max(0, r.matched.length - 1);
            sealed.innerHTML = '<div class="ob-sealed' + (sealing ? ' is-fresh' : '') + '" role="status"><div class="ob-sealed__seal" aria-hidden="true">' + OB.viz.seal('Accepted', r.order.id) + '</div>' +
              '<div class="ob-sealed__t"><p class="ob-eyebrow">Won by ' + esc(b.vendorName) + '</p><h2 class="ob-h3">' + esc(b.vendorName) + ' · <span class="ob-num">' + F.usd(b.total) + '</span>' + (b.saved > 0 ? ' <em class="ob-sealed__sv">saved ' + F.usd(b.saved) + '</em>' : '') + '</h2>' +
              '<dl class="ob-sealed__k"><div><dt>Order</dt><dd class="ob-num">' + esc(r.order.id) + '</dd></div><div><dt>Tracking</dt><dd class="ob-num">' + esc(r.order.tracking) + '</dd></div><div><dt>Listed</dt><dd class="ob-num"><s>' + F.usd(b.listTotal || b.total) + '</s></dd></div><div><dt>Lead time</dt><dd class="ob-num">' + b.leadDays[0] + '–' + b.leadDays[1] + ' days</dd></div><div><dt>Payment</dt><dd>Arranged with the vendor</dd></div></dl>' +
              (others ? '<p class="ob-sealed__note">' + I.check + '<span>The other ' + F.plural(others, 'vendor') + ' ' + (others === 1 ? 'was' : 'were') + ' told it was won by another vendor. They never learn which one, or who you are.</span></p>' : '') + '</div>' +
              '<div class="ob-sealed__a" data-luca-avoid><a class="ob-btn ob-btn--gold" href="' + href('track', { order: r.order.id }) + '">Track order ' + I.arrow + '</a><a class="ob-btn ob-btn--line" href="' + href('bids-won') + '">See it on Live bids</a><a class="ob-link" href="' + href('bidding') + '">New request</a></div></div>';
            if (sealing) setTimeout(function () { var el = sealed.firstChild; if (el && el.getBoundingClientRect().top < 90) el.scrollIntoView({ behavior: OB.reduced() ? 'auto' : 'smooth', block: 'start' }); }, 60);
            return;
          }
          if (r.status === 'expired') {
            var ms = G.bidList.match(r.items).vendors, fb = ms.filter(function (x) { return !x.belowFloor; })[0] || ms[0];
            var n = answered(r), N = r.matched.length, nxt = r.resubmittedAs ? G.bids.get(r.resubmittedAs) : null, fbV = r.fallback ? G.vendor(r.fallback.vendor) : null;
            sealed.innerHTML = '<div class="ob-out" role="status"><div class="ob-out__t"><p class="ob-eyebrow">Back to you</p><h2 class="ob-h2">No vendor took <em>your bid.</em></h2>' +
              '<p>' + (n ? n + ' of ' + N + ' vendors answered, but no offer was accepted before the window closed.' : 'None of the ' + F.plural(N, 'vendor') + ' answered in time.') + ' It comes back to you: buy the same list at full price, or send it out again.</p></div>' +
              '<div class="ob-out__opts" data-luca-avoid>' +
                '<div class="ob-out__o"><p class="ob-k">Option 1</p><h3 class="ob-h4">Buy it at full price</h3>' +
                  (fbV ? '<p class="ob-fine">Added to your cart from ' + esc(fbV.name) + ' at listed prices.</p><a class="ob-btn ob-btn--line ob-btn--block" href="' + href('cart', { from: r.id }) + '">Open the cart ' + I.arrow + '</a>' :
                    fb ? '<p class="ob-out__v"><b>' + esc(fb.vendor.name) + '</b> <span class="ob-num">' + F.usd(fb.total) + '</span></p><p class="ob-fine">Best value at listed prices, plus their shipping. Goes into your cart; you still check out.</p><button type="button" class="ob-btn ob-btn--line ob-btn--block" data-buyfull data-luca="bid.buyfull">Buy at full price</button>' :
                    '<p class="ob-fine">No single vendor stocks every line right now.</p>') + '</div>' +
                '<div class="ob-out__o is-gold"><p class="ob-k">Option 2</p><h3 class="ob-h4">Send it out again</h3>' +
                  (nxt ? '<p class="ob-fine">Already sent again as <span class="ob-num">' + esc(nxt.id) + '</span> · ' + esc(OB.reqStatus(nxt).label) + '.</p><a class="ob-btn ob-btn--gold ob-btn--block" href="' + href('bid', { id: nxt.id }) + '" data-luca="bid.resubmit">Open ' + esc(nxt.id) + ' ' + I.arrow + '</a>' :
                    '<p class="ob-fine">Same list, the same ' + F.plural(N, 'vendor') + ', a fresh 24 hours.</p><button type="button" class="ob-btn ob-btn--gold ob-btn--block" data-resubmit data-luca="bid.resubmit">Send it out again ' + I.arrow + '</button>') + '</div>' +
              '</div></div>';
            return;
          }
          sealed.innerHTML = '';
        }
        draw();
        ctx.every(1000, tick);
        function mine(pl) { return pl && pl.request && pl.request.id === req.id; }
        ctx.on('bid:new', function (pl) { if (!mine(pl)) return; landing[pl.bid.id] = 1; draw(); live.textContent = 'New offer from ' + pl.bid.vendorName + ': ' + F.usd(pl.bid.total) + (pl.bid.saved > 0 ? ', ' + F.usd(pl.bid.saved) + ' under their listed prices' : ''); });
        ctx.on('bid:revised', function (pl) { if (!mine(pl)) return; landing[pl.bid.id] = 1; draw(); live.textContent = pl.bid.vendorName + ' came back with a better offer: ' + F.usd(pl.bid.total); OB.toast(pl.bid.vendorName + ' came back ' + F.usd(pl.bid.savedVsFirst) + ' lower'); });
        ctx.on('bid:declined', function (pl) { if (mine(pl)) draw(); });
        ctx.on('bid:accepted', function (pl) { if (mine(pl)) { sealing = pl.bid.id; draw(); live.textContent = 'Accepted ' + pl.bid.vendorName + '. Order ' + pl.request.order.id + '. The other vendors were told it was won by another vendor.'; setTimeout(function () { var s = root.querySelector('.ob-sealed'); if (s) s.scrollIntoView({ behavior: OB.reduced() ? 'auto' : 'smooth', block: 'center' }); }, 900); } });
        ctx.on('bid:expired', function (pl) { if (pl && pl.id === req.id) { draw(); live.textContent = 'The 24 hours are up. No vendor took your bid.'; } });
        ctx.on('bid:closed', function (pl) { if (pl && pl.id === req.id) draw(); });
        ctx.on('bid:fallback', function (pl) { if (pl && pl.request && pl.request.id === req.id) draw(); });
        ctx.listen(root, 'click', function (e) {
          var d = e.target.closest('[data-decline]'), a = e.target.closest('[data-accept]');
          if (d) { var r1 = G.bids.decline(d.getAttribute('data-decline')); if (r1.ok) { live.textContent = 'Declined. We asked that vendor for a better offer.'; OB.toast('Declined. Asking for a better offer\u2026'); } return; }
          if (a) {
            if (busy) return; busy = true;
            var id = a.getAttribute('data-accept'), li = list.querySelector('[data-bid="' + id + '"]');
            if (li && !OB.reduced()) { li.classList.add('is-stamping'); var st = document.createElement('div'); st.className = 'ob-stamp'; st.innerHTML = OB.viz.seal('Accepted', 'The Grey'); li.appendChild(st); }
            setTimeout(function () { busy = false; var r2 = G.bids.accept(id); if (!r2.ok) { OB.toast(r2.error, { kind: 'warn' }); draw(); } }, OB.reduced() ? 0 : 650);
            return;
          }
          if (e.target.closest('[data-answer]')) {
            /* the desk acts as one invited vendor (China first) and holds this request so the visitor types its offer */
            e.preventDefault();
            if (G.desk && G.desk.answer) { try { G.desk.answer(req.id); } catch (er) { console.error(er); } }
            window.GreyPage.go('vendor-desk', { select: req.id }); return;
          }
          if (e.target.closest('[data-skip]')) { G.bids.expire(req.id); OB.toast('Skipped ahead 24 hours (demo)'); return; }
          if (e.target.closest('[data-buyfull]')) {
            var rb = G.bids.buyAtList(req.id);
            if (!rb.ok) { OB.toast(rb.error, { kind: 'warn' }); return; }
            OB.toast('In your cart at full price: ' + rb.vendor.name + ', ' + F.usd(rb.total) + ' plus shipping', { ms: 5200 });
            window.GreyPage.go('cart', { from: req.id }); return;
          }
          if (e.target.closest('[data-resubmit]')) {
            var rs = G.bids.resubmit(req.id);
            if (!rs.ok) { OB.toast(rs.error, { kind: 'warn' }); return; }
            OB.toast('Sent again as ' + rs.request.id + ' · a fresh 24 hours');
            window.GreyPage.go('bid', { id: rs.request.id }); return;
          }
          if (e.target.closest('[data-cancel]')) { G.bids.cancel(req.id); OB.toast('Request ' + req.id + ' cancelled'); draw(); }
        });
      }
    };
  };
  /* ======================= LIVE BIDS (#/bids-won) =======================
     The shared live-bids page (site/shared/bid-floor.js) in Obsidian dress. If the module is missing, a plain live list
     from Grey.wins.feed() stands in so the route never breaks. */
  OB.views['bids-won'] = function (p, ctx) {
    /* the module brings its own heading ("Bids won, live."), design switch and "Start a bid" link; B only frames it */
    var html = '<div class="ob-floorpg"><div class="ob-floor" data-floor></div></div>';
    return {
      title: 'Live bids', html: html,
      mount: function (root) {
        var box = root.querySelector('[data-floor]');
        if (window.GreyBidFloor && GreyBidFloor.mount) {
          var inst = null;
          try { inst = GreyBidFloor.mount(box, { theme: 'b' }); } catch (e) { console.error(e); }
          ctx.cleanups.push(function () { try { if (inst && inst.destroy) inst.destroy(); } catch (e) { console.error(e); } });
          return;
        }
        /* placeholder: the shared module is not on the page */
        box.innerHTML = OB.pageHead({ eyebrow: 'Live bids', title: 'Won, <em>as it happens.</em>', lede: 'Every accepted bid: the winning vendor, the items, the total and what the buyer saved. Never the buyer.' }) + '<div class="ob-wrap ob-pad-b"><ol class="ob-wins ob-wins--full" data-luca="winsfeed"></ol></div>';
        var ol = box.querySelector('ol');
        function draw() { ol.innerHTML = G.wins.feed({ limit: 30 }).map(function (w) { return OB.winRow(w); }).join(''); }
        draw(); G.wins.startLive(); ctx.cleanups.push(function () { G.wins.stopLive(); });
        ctx.on('wins:new', draw); ctx.every(30000, draw);
      }
    };
  };

  /* ======================= VENDOR DESK (#/vendor-desk) =======================
     The shared Vendor Desk (site/shared/vendor-desk.js): the visitor answers bid requests as one vendor. */
  OB.views['vendor-desk'] = function (p, ctx) {
    var html = '<div class="ob-deskpg">' + OB.pageHead({ eyebrow: 'Vendor desk · demo', cls: 'ob-ph--desk', title: 'The other side <em>of the table.</em>',
        lede: 'What a vendor sees when a buyer sends a list out to bid: a short invitation, 24 hours, and their own offer to make, at or under their listed prices. Pick a vendor and answer a real request from your own bid room.',
        extra: '<div class="ob-ph__links"><a class="ob-link ob-link--arrow" href="' + href('bidding') + '">Back to the auction room ' + I.arrow + '</a><a class="ob-link ob-link--arrow" href="' + href('bids-won') + '">Live bids ' + I.arrow + '</a></div>' }) +
      '<section class="ob-wrap ob-pad-b"><div class="ob-desk" data-desk></div></section></div>';
    return {
      title: 'Vendor desk', html: html,
      mount: function (root) {
        var box = root.querySelector('[data-desk]');
        if (window.GreyVendorDesk && GreyVendorDesk.mount) {
          var inst = null;
          try { inst = GreyVendorDesk.mount(box, { theme: 'b' }); } catch (e) { console.error(e); }
          /* arriving from a bid room's "Answer as a vendor (demo)": open that request in the detail pane */
          if (inst && inst.select && p.select) {
            try { inst.select(p.select); } catch (e) { console.error(e); }
            ctx.after(320, function () {   // bring the request itself into view (below the hero on desktop, below the stats on phones)
              var t = box.querySelector('.gvd-detail') || box, hd = document.querySelector('.ob-hdr');
              var y = t.getBoundingClientRect().top + window.scrollY - (hd ? hd.offsetHeight : 72) - 20;
              window.scrollTo(0, Math.max(0, y));
            });
          }
          ctx.cleanups.push(function () { try { if (inst && inst.destroy) inst.destroy(); } catch (e) { console.error(e); } });
          return;
        }
        /* placeholder: the shared module is not on the page */
        function draw() {
          var v = G.vendor(G.desk.vendor()), inbox = G.desk.inbox();
          box.innerHTML = '<div class="ob-panel"><p class="ob-eyebrow">Signed in as</p><h2 class="ob-h3">' + esc(v ? v.name : '') + '</h2><ul class="ob-inv" data-luca="desk.inbox">' + inbox.slice(0, 8).map(function (i) {
            return '<li><span>' + esc(itemsLine(i.items)) + '<small>' + F.plural(i.invited, 'vendor') + ' invited · ' + F.left(Math.max(0, i.expiresAt - Date.now())) + ' left</small></span><span class="ob-st">' + esc(i.status) + '</span></li>';
          }).join('') + '</ul><p class="ob-fine">Placeholder: the full Vendor Desk loads from the shared module.</p></div>';
        }
        draw(); ctx.on('desk:change', draw);
      }
    };
  };
  /* ======================= CART ======================= */
  function fromNote(r) {   // the cart after "Buy it at full price" on an expired request
    var v = G.vendor(r.fallback.vendor);
    return '<div class="ob-wrap"><p class="ob-fromnote" role="status">' + I.check + '<span>From request <a class="ob-num" href="' + href('bid', { id: r.id }) + '">' + esc(r.id) + '</a>: no vendor took the bid, so the same list is in your cart at <b>' + esc(v ? v.name : 'the vendor') + '</b>’s listed prices. Nothing is charged until you check out.</span></p></div>';
  }
  OB.views.cart = function (p, ctx) {
    var html = OB.pageHead({ eyebrow: 'Cart · direct buy', title: 'Your cart.', lede: 'Buy at listed prices from any vendor. Orders are grouped by vendor; each vendor ships and invoices separately. Or send the whole cart out to bid: every vendor who stocks all of it gets 24 hours to beat these prices.' }) +
      (p.from && G.bids.get(p.from) && G.bids.get(p.from).fallback ? fromNote(G.bids.get(p.from)) : '') +
      '<section class="ob-wrap ob-pad-b ob-cartgrid"><div data-cart></div><aside class="ob-panel ob-sum" data-sum data-luca-avoid></aside></section>';
    return {
      title: 'Cart', html: html,
      mount: function (root) {
        var box = root.querySelector('[data-cart]'), sum = root.querySelector('[data-sum]');
        function draw() {
          var groups = G.cart.byVendor();
          if (!groups.length) {
            box.parentNode.classList.add('is-empty');
            box.innerHTML = '<div class="ob-empty"><div class="ob-empty__art" aria-hidden="true">' + I.bag + '</div><p class="ob-empty__t">Your cart is empty.</p><p>Pick an offer from any instrument\u2019s order book, or a vendor\u2019s dossier.</p><a class="ob-btn ob-btn--line" href="' + href('compounds') + '">Open the market board</a></div>';
            sum.hidden = true; OB.layout(); return;
          }
          sum.hidden = false; box.parentNode.classList.remove('is-empty');
          box.innerHTML = groups.map(function (g) {
            var v = g.vendor;
            return '<section class="ob-panel ob-cgp rv is-in" data-luca="vendor:' + esc(v.slug) + '"><header class="ob-cgp__hd"><div>' + OB.mono(v) + '<span><a href="' + href('vendor', { slug: v.slug }) + '">' + esc(v.name) + '</a><small>' + esc(v.region) + ' · ships ' + v.ship_days[0] + '–' + v.ship_days[1] + ' days · accepts ' + esc(OB.payList(v).map(function (x) { return x.replace(/\s*\(.*\)/, ''); }).join(', ')) + '</small></span></div>' + OB.scoreChip(v.grey_score) + '</header>' +
              g.items.map(function (it) {
                var l = it.listing;
                return '<div class="ob-cl ob-cl--lg" data-listing="' + esc(l.id) + '" data-luca="listing:' + esc(l.id) + '"><div class="ob-cl__n"><span class="ob-sym">' + esc(OB.sym(l.compound)) + '</span><span><a href="' + href('compound', { slug: l.compound_slug }) + '">' + esc(l.compound) + '</a><small>' + esc(l.size) + ' · ' + F.usd(l.price_vial) + '/vial · ' + F.mg(l.price_mg) + '</small></span></div>' +
                  '<div class="ob-cl__r">' + OB.qtyHTML(it.qty, 'Vials of ' + l.compound).replace('<input ', '<input data-act-change="cart-qty" ') + '<span class="ob-num ob-cl__s">' + F.usd(it.subtotal) + '</span><button type="button" class="ob-ib" data-act="cart-remove" data-luca-noclick aria-label="Remove ' + esc(l.compound) + '">' + I.trash + '</button></div></div>';
              }).join('') + '<p class="ob-cgp__ft"><span>Subtotal</span><b class="ob-num">' + F.usd(g.subtotal) + '</b></p></section>';
          }).join('');
          sum.innerHTML = '<p class="ob-eyebrow">Summary</p><dl class="ob-sum__dl"><div><dt>Vendors</dt><dd class="ob-num">' + groups.length + '</dd></div><div><dt>Vials</dt><dd class="ob-num">' + G.cart.count() + '</dd></div><div class="is-tot"><dt>Subtotal</dt><dd class="ob-num">' + F.usd(G.cart.total()) + '</dd></div></dl>' +
            '<p class="ob-fine">Shipping is added by each vendor. Payment is arranged with each vendor using the methods they accept. This preview takes no payment.</p>' +
            '<a class="ob-btn ob-btn--gold ob-btn--block ob-btn--lg" href="' + href('checkout') + '" data-luca="checkout">Research-use checkout ' + I.arrow + '</a>' +
            '<button type="button" class="ob-btn ob-btn--line ob-btn--block" data-act="cart-send-bid" data-luca="cart.bid">' + I.gavel + ' Send it out to bid</button>' +
            '<p class="ob-fine">Send to bid: every vendor who stocks all of it gets 24 hours to beat these prices. You never name a price. <button type="button" class="ob-link" data-act="cart-to-bid">Move to my Bid List instead</button></p>';
          OB.layout();
        }
        draw(); ctx.on('cart:change', draw);
      }
    };
  };

  /* ======================= CHECKOUT ======================= */
  var CO = { step: 0, f: {}, done: null };   // step 0: how do you want to buy? (listed prices, or send it out to bid)
  OB.views.checkout = function (p, ctx) {
    if (CO.done && !p.again) { /* keep the confirmation visible until they leave */ }
    var html = '<div class="ob-co" data-luca="checkout">' + OB.pageHead({ eyebrow: 'Research-use checkout', title: 'Buy now, <em>or send it to bid.</em>', lede: 'Check out at listed prices, or let every vendor who stocks all of it compete for 24 hours. Either way: confirm research use, review, and pay each vendor directly. This preview places no order.' }) +
      '<section class="ob-wrap ob-pad-b ob-cogrid"><div data-co></div><aside class="ob-panel ob-sum" data-cosum></aside></section></div>';
    return {
      title: 'Checkout', html: html,
      mount: function (root) {
        var box = root.querySelector('[data-co]'), sum = root.querySelector('[data-cosum]');
        function steps() {
          return '<ol class="ob-costeps">' + ['How to buy', 'Research details', 'Attestation', 'Review'].map(function (s, n) { return '<li class="' + (CO.step === n ? 'is-on' : CO.step > n ? 'is-done' : '') + '"' + (CO.step === n ? ' aria-current="step"' : '') + '><span class="ob-num">' + (CO.step > n ? '✓' : '0' + (n + 1)) + '</span>' + s + '</li>'; }).join('') + '</ol>';
        }
        function drawSum() {
          var groups = G.cart.byVendor();
          if (!groups.length) { sum.hidden = true; return; }
          sum.hidden = false;
          sum.innerHTML = '<p class="ob-eyebrow">Your order</p>' + groups.map(function (g) { return '<div class="ob-sum__g"><p><b>' + esc(g.vendor.name) + '</b><span class="ob-num">' + F.usd(g.subtotal) + '</span></p><small>' + g.items.map(function (i) { return i.qty + ' × ' + esc(i.listing.compound) + ' ' + esc(i.listing.size); }).join(' · ') + '</small></div>'; }).join('') +
            '<dl class="ob-sum__dl"><div class="is-tot"><dt>Subtotal</dt><dd class="ob-num">' + F.usd(G.cart.total()) + '</dd></div></dl><p class="ob-fine">Plus each vendor\u2019s shipping. No card details are ever requested here.</p>';
        }
        function draw() {
          var grid = box.parentNode, empty = !!CO.done || !G.cart.byVendor().length;
          grid.classList.toggle('is-empty', empty);   // one centred column when there is no order summary (as /cart, B-15)
          if (CO.done) {
            sum.hidden = true;
            box.innerHTML = '<div class="ob-panel ob-codone" role="status"><div class="ob-codone__seal" aria-hidden="true">' + OB.viz.seal('Demo order', CO.done[0].id) + '</div><p class="ob-eyebrow">Demo complete · nothing was charged or sent</p><h2 class="ob-h2">Orders <em>placed.</em></h2>' +
              '<p>In production each vendor would now confirm and send payment instructions using the methods they accept. One order per vendor:</p><ul class="ob-codone__l">' +
              CO.done.map(function (o) { return '<li><span class="ob-num">' + esc(o.id) + '</span><span>' + esc(o.vendorName) + '</span><span class="ob-num">' + F.usd(o.total) + '</span><a class="ob-link ob-link--arrow" href="' + href('track', { order: o.id }) + '">Track ' + I.arrow + '</a></li>'; }).join('') + '</ul>' +
              '<div class="ob-codone__a"><a class="ob-btn ob-btn--gold" href="' + href('track', { order: CO.done[0].id }) + '">Track the first order</a><button type="button" class="ob-btn ob-btn--line" data-new>Back to the market</button></div></div>';
            return;
          }
          drawSum();
          var groups = G.cart.byVendor();
          if (!groups.length) {
            box.innerHTML = '<div class="ob-empty"><div class="ob-empty__art" aria-hidden="true">' + I.bag + '</div><p class="ob-empty__t">Nothing to check out.</p><p>Add offers to your cart first, or send a Bid List out and accept an offer.</p><a class="ob-btn ob-btn--line" href="' + href('compounds') + '">Open the market board</a></div>';
            return;
          }
          var f = CO.f, h = steps();
          if (CO.step === 0) {
            /* the client's checkout choice: buy at listed prices, or send the whole cart out to bid */
            var acc = {}, items = [];
            G.cart.items().forEach(function (it) { var k = it.listing.compound + '|' + it.listing.size; if (!acc[k]) { acc[k] = { compound: it.listing.compound, size: it.listing.size, qty: 0 }; items.push(acc[k]); } acc[k].qty += it.qty; });
            var mt = G.bidList.match(items), nV = mt.vendors.filter(function (x) { return !x.belowFloor; }).length || mt.vendors.length;
            h += '<div class="ob-panel ob-form ob-howbuy"><h2 class="ob-h4">How do you want to buy?</h2><p class="ob-fine">Same list either way. You can still send it to bid after looking at the prices.</p><div class="ob-howbuy__g" data-luca-avoid>' +
              '<div class="ob-opt"><p class="ob-k">Option 1 · Buy now</p><h3 class="ob-h3">Check out at listed prices</h3><p class="ob-opt__p"><b class="ob-num">' + F.usd(G.cart.total()) + '</b><small>' + F.plural(groups.length, 'vendor') + ' · plus shipping</small></p>' +
                '<p class="ob-fine">One order per vendor, at the prices on their listings. Next: research details and the research-use attestation.</p>' +
                '<button type="button" class="ob-btn ob-btn--line ob-btn--lg ob-btn--block" data-buy data-luca="checkout.buy">Check out at listed prices ' + I.arrow + '</button></div>' +
              '<div class="ob-opt ob-opt--bid"><p class="ob-k">Option 2 · Let them compete</p><h3 class="ob-h3">Send it out <em>to bid</em></h3>' +
                '<p class="ob-opt__p">' + (mt.vendors.length ? '<b class="ob-num">' + nV + '</b><small>' + (nV === 1 ? 'vendor stocks' : 'vendors stock') + ' all of it · each can beat ' + F.usd(G.cart.total()) + '</small>' : '<small>No single vendor stocks every line yet</small>') + '</p>' +
                '<p class="ob-fine">Every vendor who stocks all of it gets 24 hours to beat these prices. You never name a price: accept any offer, or decline and ask for better.</p>' +
                '<button type="button" class="ob-btn ob-btn--gold ob-btn--lg ob-btn--block" data-bidco data-luca="checkout.bid">' + I.gavel + ' Send it out to bid</button><div class="ob-opt__msg" data-bidmsg role="alert"></div></div>' +
              '</div></div>';
          } else if (CO.step === 1) {
            h += '<form class="ob-panel ob-form" data-s1 novalidate><h2 class="ob-h4">Who is the research for?</h2>' +
              field('org', 'Organisation or lab', 'text', 'organization', true) + field('name', 'Your full name', 'text', 'name', true) + field('email', 'Work email', 'email', 'email', true) +
              '<label class="ob-fl"><span>Country</span><select name="country" required autocomplete="country-name" data-luca-noclick><option value="">Select a country</option>' + G.countries().map(function (c) { return '<option' + (f.country === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '<option' + (f.country === 'Other' ? ' selected' : '') + '>Other</option></select><em class="ob-err" hidden>Choose a country.</em></label>' +
              '<p class="ob-fine">Used only to route your order to each vendor. In this preview nothing leaves your browser.</p>' +
              '<div class="ob-form__a" data-luca-avoid><button type="button" class="ob-btn ob-btn--ghost" data-back>Back</button><button type="submit" class="ob-btn ob-btn--gold" data-luca-noclick>Continue ' + I.arrow + '</button></div></form>';
          } else if (CO.step === 2) {
            var A = [['ru', 'These products are purchased for laboratory research use only.'], ['nh', 'They are not for human or veterinary use, and not for diagnostic or therapeutic use.'], ['age', 'I am 21 or older and authorised to buy for the organisation named.'], ['terms', 'I agree to the Terms of Service and the Research Use Disclaimer.']];
            h += '<form class="ob-panel ob-form" data-s2 novalidate><h2 class="ob-h4">Research-use attestation</h2><p class="ob-fine">All four are required. Vendors receive this attestation with your order.</p>' +
              A.map(function (a) { return '<label class="ob-att"><input type="checkbox" name="' + a[0] + '"' + (f[a[0]] ? ' checked' : '') + ' required data-luca-noclick><span class="ob-cbx" aria-hidden="true">' + I.check + '</span><span>' + esc(a[1]) + '</span></label>'; }).join('') +
              '<em class="ob-err" hidden data-atterr>Please confirm all four statements.</em>' +
              '<div class="ob-form__a" data-luca-avoid><button type="button" class="ob-btn ob-btn--ghost" data-back>Back</button><button type="submit" class="ob-btn ob-btn--gold" data-luca-noclick>Review orders ' + I.arrow + '</button></div></form>';
          } else {
            h += '<div class="ob-panel ob-form"><h2 class="ob-h4">Review · one order per vendor</h2>' +
              groups.map(function (g) {
                return '<div class="ob-rev"><div class="ob-rev__hd"><b>' + esc(g.vendor.name) + '</b>' + OB.scoreChip(g.vendor.grey_score, { bare: true }) + '<span class="ob-num">' + F.usd(g.subtotal) + '</span></div><ul>' + g.items.map(function (i) { return '<li><span>' + i.qty + ' × ' + esc(i.listing.compound) + ' ' + esc(i.listing.size) + '</span><span class="ob-num">' + F.usd(i.subtotal) + '</span></li>'; }).join('') + '</ul>' +
                  '<p class="ob-fine">Ships in ' + g.vendor.ship_days[0] + '–' + g.vendor.ship_days[1] + ' days. Payment arranged with ' + esc(g.vendor.name) + ', who accepts ' + esc(OB.payList(g.vendor).join(', ')) + '.</p></div>';
              }).join('') +
              '<dl class="ob-rev__who"><div><dt>For</dt><dd>' + esc(f.org) + '</dd></div><div><dt>Contact</dt><dd>' + esc(f.name) + ' · ' + esc(f.email) + '</dd></div><div><dt>Country</dt><dd>' + esc(f.country) + '</dd></div><div><dt>Attestation</dt><dd>Research use only · confirmed</dd></div></dl>' +
              '<p class="ob-nopay">' + I.doc + '<span><b>This is a concept preview.</b> Placing the order below takes no payment, asks for no card details and sends nothing to any vendor.</span></p>' +
              '<div class="ob-form__a" data-luca-avoid><button type="button" class="ob-btn ob-btn--ghost" data-back>Back</button><button type="button" class="ob-btn ob-btn--gold ob-btn--lg" data-place data-luca-noclick>Place demo order</button></div></div>';
          }
          box.innerHTML = h; OB.layout();
          var first = box.querySelector('input, select'); if (first && CO.focus) { first.focus(); CO.focus = false; }
        }
        function field(n, l, type, ac, req) { return '<label class="ob-fl"><span>' + l + '</span><input name="' + n + '" type="' + type + '" autocomplete="' + ac + '" value="' + esc(CO.f[n] || '') + '"' + (req ? ' required' : '') + ' data-luca-noclick><em class="ob-err" hidden>' + (type === 'email' ? 'Enter a valid email.' : 'Required.') + '</em></label>'; }
        draw();
        ctx.on('cart:change', function () { if (!CO.done) draw(); });
        ctx.listen(box, 'submit', function (e) {
          e.preventDefault(); var fm = e.target, ok = true;
          if (fm.hasAttribute('data-s1')) {
            ['org', 'name', 'email', 'country'].forEach(function (k) {
              var el = fm.elements[k], v = (el.value || '').trim(), bad = !v || (k === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v));
              el.setAttribute('aria-invalid', bad); el.parentNode.querySelector('.ob-err').hidden = !bad; if (bad && ok) { el.focus(); ok = false; }
              CO.f[k] = v;
            });
            if (ok) { CO.step = 2; CO.focus = true; draw(); }
          } else if (fm.hasAttribute('data-s2')) {
            ['ru', 'nh', 'age', 'terms'].forEach(function (k) { CO.f[k] = fm.elements[k].checked; if (!CO.f[k]) ok = false; });
            fm.querySelector('[data-atterr]').hidden = ok;
            if (ok) { CO.step = 3; draw(); box.querySelector('h2').setAttribute('tabindex', '-1'); box.querySelector('h2').focus(); }
          }
        });
        ctx.listen(box, 'click', function (e) {
          if (e.target.closest('[data-back]')) { CO.step = Math.max(0, CO.step - 1); draw(); return; }
          if (e.target.closest('[data-buy]')) { CO.step = 1; CO.focus = true; draw(); return; }
          if (e.target.closest('[data-bidco]')) {
            var r = OB.sendFromCart({ quiet: true });
            if (!r.ok) {
              var msg = box.querySelector('[data-bidmsg]');
              if (msg) msg.innerHTML = r.blocking && r.blocking.length ? '<p><b>No single vendor stocks all of it yet.</b> Blocking: ' + r.blocking.map(function (b) { return esc(b.item.compound + ' ' + b.item.size) + ' (' + F.plural(b.carriedBy, 'vendor') + ' in stock)'; }).join(', ') + '. Remove or swap that line, or check out at listed prices: your cart is unchanged.</p>' : '<p>' + esc(r.error || 'Could not send it out.') + '</p>';
            }
            return;
          }
          if (e.target.closest('[data-new]')) { CO.done = null; CO.step = 0; window.GreyPage.go('compounds'); return; }
          if (e.target.closest('[data-place]')) {
            var groups = G.cart.byVendor(), now = Date.now(), list = OB.orders.all();
            CO.done = groups.map(function (g, i) {
              var o = { id: 'TG-' + String(now + i).slice(-6) + '-' + g.vendor.initial, tracking: 'GR' + String(now + i * 7).slice(-9) + 'US', vendor: g.vendor.slug, vendorName: g.vendor.name, total: g.subtotal,
                lines: g.items.map(function (it) { return { compound: it.listing.compound, size: it.listing.size, qty: it.qty, unit: it.listing.price_vial, subtotal: it.subtotal }; }), createdAt: now, source: 'cart', who: { org: CO.f.org, country: CO.f.country } };
              list.push(o); return o;
            });
            OB.orders.save(list); G.cart.clear(); CO.step = 0; draw();
            OB.toast('Demo order placed · ' + F.plural(CO.done.length, 'vendor'));
            var t = box.querySelector('h2'); if (t) { t.setAttribute('tabindex', '-1'); t.focus(); }
          }
        });
        ctx.cleanups.push(function () { if (CO.done) { CO.done = null; } });
      }
    };
  };


  /* ======================= TRACK ======================= */
  OB.views.track = function (p, ctx) {
    var o = p.order ? OB.orders.get(p.order) : null, all = OB.orders.list();
    var STAGES = ['Order confirmed', 'Vendor preparing', 'Dispatched', 'In transit', 'Delivered'];
    var stageOf = function (id) { return (G.store.get('b.track', {})[id]) || 1; };
    var html = OB.pageHead({ eyebrow: 'Track an order', title: o ? 'Order <span class="ob-num">' + esc(o.id) + '</span>' : 'Where is it <em>now?</em>', lede: o ? esc(o.vendorName) + ' · ' + F.usd(o.total) + ' · tracking <span class="ob-num">' + esc(o.tracking) + '</span>' : 'Enter an order number or tracking code, or pick one of your orders below.' }) +
      '<section class="ob-wrap ob-pad-b ob-trk">' +
        '<form class="ob-trk__f" data-tf role="search"><label class="ob-sr" for="ob-tq">Order number or tracking code</label><input id="ob-tq" type="text" placeholder="TG-123456 or GR…US" value="' + esc(p.order || '') + '" autocomplete="off"><button class="ob-btn ob-btn--gold" type="submit">Track</button></form>' +
        (p.order && !o ? '<p class="ob-err">No order found for \u201c' + esc(p.order) + '\u201d in this browser. Demo orders live only where they were placed.</p>' : '') +
        '<div data-tl></div>' +
        (all.length ? '<div class="ob-panel ob-trk__mine"><p class="ob-eyebrow">Your orders</p><ul>' + all.map(function (x) { return '<li><a href="' + href('track', { order: x.id }) + '"' + (o && o.id === x.id ? ' aria-current="true"' : '') + '><span class="ob-num">' + esc(x.id) + '</span><span>' + esc(x.vendorName) + '</span><span class="ob-num">' + F.usd(x.total) + '</span><span class="ob-st ' + (stageOf(x.id) >= 5 ? 'is-ok' : 'is-live') + '">' + STAGES[stageOf(x.id) - 1] + '</span></a></li>'; }).join('') + '</ul></div>' :
          '<div class="ob-empty"><div class="ob-empty__art" aria-hidden="true">' + I.globe + '</div><p class="ob-empty__t">No orders in this browser yet.</p><p>Accept an offer in the auction room or check out a cart, and the order appears here with its tracking.</p><a class="ob-btn ob-btn--line" href="' + href('bidding') + '">Start an auction</a></div>') +
      '</section>';
    return {
      title: o ? 'Track ' + o.id : 'Track an order', html: html,
      mount: function (root) {
        var f = root.querySelector('[data-tf]');
        ctx.listen(f, 'submit', function (e) { e.preventDefault(); var q = f.querySelector('input').value.trim(); if (q) window.GreyPage.go('track', { order: q }); });
        if (!o) return;
        var tl = root.querySelector('[data-tl]'), v = G.vendor(o.vendor);
        function draw() {
          var s = stageOf(o.id), day = 864e5, sd = v ? v.ship_days : [3, 7];
          var at = [o.createdAt, o.createdAt + day * 0.4, o.createdAt + day, o.createdAt + day * 2, o.createdAt + day * sd[1]];
          tl.innerHTML = '<div class="ob-panel ob-tl"><div class="ob-tl__hd"><div><p class="ob-eyebrow">' + (s >= 5 ? 'Delivered' : 'On its way') + '</p><h2 class="ob-h3">' + STAGES[s - 1] + '</h2></div><div class="ob-tl__a">' + (s < 5 ? '<button type="button" class="ob-btn ob-btn--line ob-btn--sm" data-adv>Simulate next scan</button>' : '') + '<button type="button" class="ob-btn ob-btn--ghost ob-btn--sm" data-issue>Report a problem</button></div></div>' +
            '<ol class="ob-tl__l" style="--p:' + ((s - 1) / 4 * 100) + '">' + STAGES.map(function (st, i) {
              var n = i + 1, d = new Date(at[i]).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
              return '<li class="' + (n < s ? 'is-done' : n === s ? 'is-on' : '') + '"><span class="tl-d" aria-hidden="true"></span><b>' + st + '</b><small class="ob-num">' + (n <= s ? d : 'est. ' + d) + '</small>' + (n === 3 ? '<small>Carrier code <span class="ob-num">' + esc(o.tracking) + '</span></small>' : '') + '</li>';
            }).join('') + '</ol>' +
            '<div class="ob-tl__lines"><p class="ob-k">In this order</p><ul>' + (o.lines || []).map(function (l) { return '<li><span>' + l.qty + ' × ' + esc(l.compound) + ' ' + esc(l.size) + '</span><span class="ob-num">' + F.usd(l.subtotal) + '</span></li>'; }).join('') + '</ul></div>' +
            '<p class="ob-fine">Demo timeline. Use \u201cSimulate next scan\u201d to move it along. Questions? <button type="button" class="ob-link" data-luca-ask="Where is my order ' + esc(o.id) + '?">Ask Luca</button></p></div>';
        }
        draw();
        ctx.listen(tl, 'click', function (e) {
          if (e.target.closest('[data-adv]')) { var m = G.store.get('b.track', {}); m[o.id] = Math.min(5, (m[o.id] || 1) + 1); G.store.set('b.track', m); draw(); OB.say(STAGES[m[o.id] - 1]); }
          if (e.target.closest('[data-issue]')) { var t = G.tickets.create({ topic: 'Order', summary: 'Problem reported on order ' + o.id + ' (' + o.vendorName + ')', vendor: o.vendor, order: o.id, priority: 'normal' }); OB.toast('Ticket ' + t.id + ' opened · reply ' + t.eta); }
        });
      }
    };
  };

  /* ======================= PRICING ======================= */
  OB.views.pricing = function (p, ctx) {
    var plan = G.data.meta.vendor_plan || { monthly: 2000, commission_pct: 15 };
    var feats = ['Unlimited listings and lab reports', 'A public Grey Score and dossier', 'Every Bid List that matches your stock', 'One better offer when a buyer declines yours', 'Intelligence: demand by country and compound', 'Verified badge after full vetting'];
    var html = OB.pageHead({ eyebrow: 'Vendor membership', title: 'One seat. <em>One price.</em>', lede: 'No tiers and no paid placement: the Grey Score does the ranking. A flat monthly seat, and a commission only when a buyer accepts your offer.' }) +
      '<section class="ob-wrap ob-pad-b ob-price">' +
        '<div class="ob-plan rv"><p class="ob-eyebrow">Exchange membership</p><p class="ob-plan__p"><span class="ob-num">$' + plan.monthly.toLocaleString('en-US') + '</span><small>per month</small></p>' +
          '<p class="ob-plan__c"><b class="ob-num">+ ' + plan.commission_pct + '%</b> commission on closed bids</p><p class="ob-fine">A closed bid is one a buyer accepts. Declined, expired and cancelled requests cost nothing.</p>' +
          '<ul class="ob-plan__f">' + feats.map(function (f) { return '<li>' + I.check + esc(f) + '</li>'; }).join('') + '</ul>' +
          '<a class="ob-btn ob-btn--gold ob-btn--lg ob-btn--block" href="' + href('apply') + '">Apply to list ' + I.arrow + '</a></div>' +
        '<div class="ob-calc rv"><p class="ob-eyebrow">What it costs you</p><h2 class="ob-h3">Move the slider.</h2>' +
          '<label class="ob-range"><span>Closed-bid volume per month</span><output class="ob-num" data-out>$40,000</output><input type="range" min="0" max="200000" step="2500" value="40000" data-vol aria-describedby="calc-note"></label>' +
          '<dl class="ob-calc__dl"><div><dt>Membership</dt><dd class="ob-num">' + F.usd0(plan.monthly) + '</dd></div><div><dt>Commission (' + plan.commission_pct + '%)</dt><dd class="ob-num" data-com>—</dd></div><div class="is-tot"><dt>Total per month</dt><dd class="ob-num" data-tot>—</dd></div><div><dt>Effective rate</dt><dd class="ob-num" data-eff>—</dd></div></dl>' +
          '<p class="ob-fine" id="calc-note">Illustrative calculator. Commission applies to the accepted bid total, before the vendor\u2019s own shipping.</p></div>' +
        '<div class="ob-faq ob-faq--2 rv">' + [['Is there a contract?', 'Month to month. Cancel before the next cycle and your dossier is archived; past ledger entries stay public.'], ['Do direct cart orders pay commission?', 'This plan charges commission on closed bids. Direct cart orders are billed under your membership.'], ['How do I rank higher?', 'Fresh lab reports, more labs, honest prices, fast dispatch and quick replies. That is the Grey Score.'], ['Who sees my prices?', 'Listing prices are public. Your bid offer is yours to set, at or under your listings. When you win, Live bids shows your name, the items, the total and the buyer\u2019s savings; never the buyer. Losing vendors are told only that it was won by another vendor.']].map(function (f) { return '<details class="ob-qa"><summary>' + esc(f[0]) + '<i aria-hidden="true">' + I.plus + '</i></summary><p>' + esc(f[1]) + '</p></details>'; }).join('') + '</div>' +
      '</section>';
    return {
      title: 'Vendor membership', html: html,
      mount: function (root) {
        var r = root.querySelector('[data-vol]');
        function calc() {
          var v = +r.value, com = v * plan.commission_pct / 100, tot = plan.monthly + com;
          root.querySelector('[data-out]').textContent = F.usd0(v);
          root.querySelector('[data-com]').textContent = F.usd0(com);
          root.querySelector('[data-tot]').textContent = F.usd0(tot);
          root.querySelector('[data-eff]').textContent = v ? (tot / v * 100).toFixed(1) + '% of volume' : '—';
          r.style.setProperty('--v', (v / 200000 * 100) + '%');
        }
        calc(); ctx.listen(r, 'input', calc);
      }
    };
  };

  /* ======================= APPLY (demo) ======================= */
  var AP = { step: 1, f: {}, done: false };
  OB.views.apply = function (p, ctx) {
    var labs = []; G.data.coas.forEach(function (c) { if (labs.indexOf(c.lab) < 0) labs.push(c.lab); });
    var html = OB.pageHead({ eyebrow: 'Apply to list', title: 'Earn a seat <em>on the exchange.</em>', lede: 'Four short steps. We vet every vendor before they can list, let alone bid. This is a demo form: nothing you type leaves your browser.' }) +
      '<section class="ob-wrap ob-pad-b ob-apply"><div data-ap></div><aside class="ob-panel ob-apside"><p class="ob-eyebrow">What we check</p><ul class="ob-plan__f">' + ['Business registration and contacts', 'Third-party lab reports for every listed compound', 'Research-use-only labelling and copy', 'Fulfilment track record'].map(function (x) { return '<li>' + I.check + esc(x) + '</li>'; }).join('') + '</ul><p class="ob-fine">Membership is $2,000/month + 15% on closed bids, billed only after approval. <a href="' + href('pricing') + '">Details</a></p></aside></section>';
    return {
      title: 'Apply as a vendor', html: html,
      mount: function (root) {
        var box = root.querySelector('[data-ap]');
        var STEPS = ['Company', 'Catalogue', 'Testing', 'Review'];
        function draw() {
          var f = AP.f;
          if (AP.done) {
            box.innerHTML = '<div class="ob-panel ob-codone" role="status"><div class="ob-codone__seal" aria-hidden="true">' + OB.viz.seal('Application', 'Demo') + '</div><p class="ob-eyebrow">Demo · nothing was sent</p><h2 class="ob-h2">Application <em>received.</em></h2><p>In production our vetting team would reply within two business days with document requests. ' + esc(f.company || 'Your company') + ' would then appear with a Grey Score once the first lab reports are verified.</p><div class="ob-codone__a"><button type="button" class="ob-btn ob-btn--line" data-restart data-luca-noclick>Start over</button><a class="ob-btn ob-btn--gold" href="' + href('vendors') + '">See live dossiers</a></div></div>';
            return;
          }
          var h = '<ol class="ob-costeps">' + STEPS.map(function (s, i) { var n = i + 1; return '<li class="' + (AP.step === n ? 'is-on' : AP.step > n ? 'is-done' : '') + '"' + (AP.step === n ? ' aria-current="step"' : '') + '><span class="ob-num">' + (AP.step > n ? '✓' : '0' + n) + '</span>' + s + '</li>'; }).join('') + '</ol><form class="ob-panel ob-form" novalidate data-apf>';
          if (AP.step === 1) {
            h += '<h2 class="ob-h4">The company</h2>' + fl('company', 'Company name', 'text', 'organization') + '<label class="ob-fl"><span>Country of operation</span><select name="country" required data-luca-noclick><option value="">Select</option>' + G.countries().map(function (c) { return '<option' + (f.country === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select><em class="ob-err" hidden>Required.</em></label>' +
              fl('site', 'Website', 'url', 'url', true) + fl('email', 'Contact email', 'email', 'email');
          } else if (AP.step === 2) {
            h += '<h2 class="ob-h4">What you list</h2><p class="ob-fine">Pick every compound you can keep in stock.</p><div class="ob-chips">' + G.compounds().map(function (c) { var on = (f.comps || []).indexOf(c.slug) >= 0; return '<label class="ob-chk"><input type="checkbox" name="comps" value="' + esc(c.slug) + '"' + (on ? ' checked' : '') + '><span>' + esc(c.name) + '</span></label>'; }).join('') + '</div><em class="ob-err" hidden data-cerr>Pick at least one compound.</em>' +
              '<label class="ob-fl"><span>Typical minimum order</span><select name="moq">' + ['1 vial', '5 vials', '10 vials', '25+ vials'].map(function (m) { return '<option' + (f.moq === m ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label>' +
              '<label class="ob-att"><input type="checkbox" name="ww"' + (f.ww ? ' checked' : '') + '><span class="ob-cbx" aria-hidden="true">' + I.check + '</span><span>We ship worldwide</span></label>';
          } else if (AP.step === 3) {
            h += '<h2 class="ob-h4">Testing and terms</h2><p class="ob-fine">Labs you already use for third-party COAs.</p><div class="ob-chips">' + labs.map(function (l) { var on = (f.labs || []).indexOf(l) >= 0; return '<label class="ob-chk"><input type="checkbox" name="labs" value="' + esc(l) + '"' + (on ? ' checked' : '') + '><span>' + esc(l) + '</span></label>'; }).join('') + '</div>' +
              '<label class="ob-fl"><span>How often you refresh COAs</span><select name="fresh">' + ['Every lot', 'Quarterly', 'Twice a year', 'Yearly'].map(function (m) { return '<option' + (f.fresh === m ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label>' +
              '<p class="ob-fine">Payment methods you accept (shown to buyers as-is):</p><div class="ob-chips">' + ['Bank wire', 'USDT', 'USDC', 'BTC'].map(function (m) { var on = (f.pay || []).indexOf(m) >= 0; return '<label class="ob-chk"><input type="checkbox" name="pay" value="' + m + '"' + (on ? ' checked' : '') + '><span>' + m + '</span></label>'; }).join('') + '</div>';
          } else {
            h += '<h2 class="ob-h4">Review</h2><dl class="ob-rev__who"><div><dt>Company</dt><dd>' + esc(f.company) + ' · ' + esc(f.country) + '</dd></div><div><dt>Contact</dt><dd>' + esc(f.email) + (f.site ? ' · ' + esc(f.site) : '') + '</dd></div><div><dt>Catalogue</dt><dd>' + F.plural((f.comps || []).length, 'compound') + ' · MOQ ' + esc(f.moq || '1 vial') + (f.ww ? ' · worldwide' : '') + '</dd></div><div><dt>Testing</dt><dd>' + esc((f.labs || []).join(', ') || 'No labs selected') + ' · ' + esc(f.fresh || 'Every lot') + '</dd></div><div><dt>Accepts</dt><dd>' + esc((f.pay || []).join(', ') || '—') + '</dd></div></dl>' +
              '<label class="ob-att"><input type="checkbox" name="ruo" required data-luca-noclick><span class="ob-cbx" aria-hidden="true">' + I.check + '</span><span>We sell for laboratory research use only, label products that way, and make no human-use claims.</span></label><em class="ob-err" hidden data-rerr>Please confirm research-use-only selling.</em>';
          }
          h += '<div class="ob-form__a" data-luca-avoid>' + (AP.step > 1 ? '<button type="button" class="ob-btn ob-btn--ghost" data-back>Back</button>' : '') + '<button type="submit" class="ob-btn ob-btn--gold" data-luca-noclick>' + (AP.step < 4 ? 'Continue ' + I.arrow : 'Submit demo application') + '</button></div></form>';
          box.innerHTML = h; OB.layout();
        }
        function fl(n, l, t, ac, opt) { return '<label class="ob-fl"><span>' + l + (opt ? ' <small>optional</small>' : '') + '</span><input name="' + n + '" type="' + t + '" autocomplete="' + ac + '" value="' + esc(AP.f[n] || '') + '"' + (opt ? '' : ' required') + ' data-luca-noclick><em class="ob-err" hidden>' + (t === 'email' ? 'Enter a valid email.' : 'Required.') + '</em></label>'; }
        draw();
        ctx.listen(box, 'submit', function (e) {
          e.preventDefault(); var fm = e.target, ok = true, f = AP.f;
          var vals = function (n) { return Array.prototype.slice.call(fm.querySelectorAll('input[name="' + n + '"]:checked')).map(function (x) { return x.value; }); };
          if (AP.step === 1) {
            ['company', 'country', 'site', 'email'].forEach(function (k) {
              var el = fm.elements[k], v = (el.value || '').trim(), bad = (k !== 'site' && !v) || (k === 'email' && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v));
              el.setAttribute('aria-invalid', bad); el.parentNode.querySelector('.ob-err').hidden = !bad; if (bad && ok) { el.focus(); ok = false; } f[k] = v;
            });
          } else if (AP.step === 2) { f.comps = vals('comps'); f.moq = fm.elements.moq.value; f.ww = fm.elements.ww.checked; ok = f.comps.length > 0; fm.querySelector('[data-cerr]').hidden = ok; }
          else if (AP.step === 3) { f.labs = vals('labs'); f.fresh = fm.elements.fresh.value; f.pay = vals('pay'); }
          else { ok = fm.elements.ruo.checked; fm.querySelector('[data-rerr]').hidden = ok; if (ok) { AP.done = true; draw(); OB.toast('Demo application received'); return; } }
          if (ok) { AP.step++; draw(); var h2 = box.querySelector('h2'); h2.setAttribute('tabindex', '-1'); h2.focus(); }
        });
        ctx.listen(box, 'click', function (e) {
          if (e.target.closest('[data-back]')) { AP.step--; draw(); }
          if (e.target.closest('[data-restart]')) { AP.step = 1; AP.f = {}; AP.done = false; draw(); }
        });
      }
    };
  };

  /* ======================= ABOUT ======================= */
  OB.views.about = function () {
    var dims = G.data.meta.score_dims, desc = { testing: 'Third-party purity results, how many lots are covered, and whether reports are verified against the lab.', freshness: 'How recent each listing\u2019s lab report is. Old reports decay.', labs: 'Results from more than one independent lab count for more.', pricing: 'Clear per-vial and per-mg prices, MOQ and stock that match reality.', fulfilment: 'Dispatch speed, on-time delivery and tracked shipping.', response: 'How fast the vendor answers buyers and bid requests.' };
    var bands = [['8.0+', 'Excellent'], ['6.5–7.9', 'Strong'], ['5.0–6.4', 'Fair'], ['3.5–4.9', 'Watch'], ['below 3.5', 'High risk']];
    var html = OB.pageHead({ eyebrow: 'Why The Grey exists', title: 'The intelligence layer <em>for grey markets.</em>', lede: 'Trust here was broken: opaque prices, inconsistent lab reports, reputations scattered across forums. We built the exchange to fix that, with evidence rather than assumptions.' }) +
      '<section class="ob-wrap ob-sec2"><div class="ob-about2"><div><p class="ob-eyebrow">The missing standard</p><h2 class="ob-h2">What was <em>broken.</em></h2></div><ol class="ob-num-list">' +
        [['Claims without evidence', 'Marketing replaced documentation; listings leaned on reputation instead of records.'], ['Inconsistent verification', 'Every vendor tested differently, so nothing could be compared.'], ['Selective transparency', 'Good results surfaced; stale or missing ones stayed hidden.'], ['Static trust', 'Trust was treated as permanent, even when the evidence aged.']].map(function (x, i) { return '<li class="rv"><span class="ob-num">0' + (i + 1) + '</span><b>' + x[0] + '</b><p>' + x[1] + '</p></li>'; }).join('') + '</ol></div></section>' +
      '<section class="ob-wrap ob-sec2"><div class="ob-about2"><div><p class="ob-eyebrow">The standard</p><h2 class="ob-h2">What we <em>hold to.</em></h2></div><ol class="ob-num-list">' +
        [['Evidence first', 'Every listing starts with documentation, not reputation.'], ['Verify thoroughly', 'Records and lab reports are reviewed before publication.'], ['One standard', 'The same rules apply to every vendor on the exchange.'], ['Continuous monitoring', 'Scores move as evidence changes. Nothing is permanent.']].map(function (x, i) { return '<li class="rv"><span class="ob-num">0' + (i + 1) + '</span><b>' + x[0] + '</b><p>' + x[1] + '</p></li>'; }).join('') + '</ol></div></section>' +
      '<section class="ob-wrap ob-sec2"><div class="ob-panel ob-method"><div class="ob-method__l"><p class="ob-eyebrow">Method</p><h2 class="ob-h2">How a Grey Score <em>is built.</em></h2><p>Six dimensions, each scored 0–10 and weighted. The weighted sum is the Grey Score. Bands, not just numbers, tell you where a vendor stands.</p>' +
        '<ul class="ob-bands">' + bands.map(function (b) { return '<li><span class="ob-num">' + b[0] + '</span>' + OB.scoreChip(b[1] === 'Excellent' ? 8.5 : b[1] === 'Strong' ? 7 : b[1] === 'Fair' ? 5.5 : b[1] === 'Watch' ? 4 : 2.5).replace(/<b>[^<]*<\/b>/, '') + '</li>'; }).join('') + '</ul></div>' +
        '<ul class="ob-method__d">' + dims.map(function (d) { return '<li class="rv"><span class="ob-num md-w">' + Math.round(d.weight * 100) + '%</span><b>' + esc(d.label) + '</b><span class="md-b"><i style="width:' + (d.weight / 0.3 * 100) + '%"></i></span><p>' + esc(desc[d.key] || '') + '</p></li>'; }).join('') + '</ul></div></section>' +
      '<section class="ob-wrap ob-sec2 ob-pad-b"><div class="ob-policy rv"><p class="ob-eyebrow">Research use only</p><h2 class="ob-h2">Plain rules. <em>No exceptions.</em></h2>' +
        '<div class="ob-policy__g"><div><h3 class="ob-h4">What the exchange is for</h3><p>' + OB.FOOT + '</p><p>Buyers confirm research use at checkout. Vendors confirm it when they apply and on every listing.</p></div>' +
        '<div><h3 class="ob-h4">What you will not find here</h3><ul class="ob-plan__f">' + ['Dosing, protocols or human-use instructions', 'Health claims or "results"', 'Branded medicines or "alternatives" to them', 'Advice on avoiding customs or labelling rules'].map(function (x) { return '<li>' + I.close + esc(x) + '</li>'; }).join('') + '</ul></div>' +
        '<div><h3 class="ob-h4">Questions</h3><p>Ask Luca, or open a ticket from any order. Escalations reach a person.</p><button type="button" class="ob-btn ob-btn--line" data-luca-ask="How does The Grey verify vendors?">' + I.spark + ' Ask Luca how vetting works</button></div></div></div></section>';
    return { title: 'About', html: html };
  };

  OB.start();
})();
