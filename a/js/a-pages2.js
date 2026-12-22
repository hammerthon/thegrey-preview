/* The Grey · Option A: pages (bidding, bid room, live bids, vendor desk, intelligence, pricing, apply, cart, checkout, track, about). */
(function () {
  'use strict';
  var G = window.Grey, A = window.GA, F = G.fmt, esc = F.esc, I = A.icon;
  var P = A.pages;

  function hero(eyebrow, title, side, extra) {
    return '<section class="page-hero"><div class="wrap"><div class="page-hero__row"><div><span class="eyebrow" data-rv>' + eyebrow + '</span><h1 class="d-l" style="margin-top:16px" data-rv>' + title + '</h1>' + (extra || '') + '</div>' + (side ? '<p class="page-hero__side" data-rv>' + side + '</p>' : '') + '</div></div></section>';
  }
  function itemsLabel(items) { return items.map(function (i) { return i.compound + ' ' + i.size + ' × ' + i.qty; }).join(' · '); }
  var HOUR = 3600e3, DAY = 24 * HOUR;
  function pct(n) { n = Math.round((+n || 0) * 10) / 10; return (n % 1 ? n.toFixed(1) : String(n)) + '%'; }
  A.pct = pct;
  /* one public win: who won it, the items, the total and what the buyer saved. Never the buyer. */
  function winCard(w, i, fresh) {
    var v = G.vendor(w.vendor);
    return '<article class="wincard' + (fresh ? ' is-new' : '') + (w.mine ? ' is-mine' : '') + '" data-key="' + esc(w.id) + '" data-rv style="--i:' + (i % 3) + '">' +
      '<div class="wincard__h"><span class="chip chip--green">' + I('checkc', 'i--sm') + (w.mine ? 'Yours · won' : 'Won') + '</span><time>' + esc(A.when(w.at)) + '</time></div>' +
      '<p class="wincard__by">' + (v ? A.ring(v.grey_score, 'xs') : '') + '<span>Won by<b>' + esc(w.vendorName) + '</b></span></p>' +
      '<h3>' + esc(itemsLabel(w.items)) + '</h3>' +
      '<div class="wincard__tot"><b>' + F.usd(w.total) + '</b>' + (w.listTotal > w.total ? '<s>' + F.usd(w.listTotal) + '</s>' : '') + '</div>' +
      '<div class="wincard__f"><span class="save">Saved ' + F.usd(w.saved) + ' · ' + pct(w.savedPct) + '</span><span>' + esc(w.beatsLowest ? 'Beat the lowest listing' : (w.offer && w.offer.label) || '') + '</span></div></article>';
  }
  A.winCard = winCard;

  /* =================== BIDDING =================== */
  var STEPS = [
    ['Build your list', 'Search a compound and see every vendor that has it, cheapest to highest. Add what you need to your Bid List, or to your cart.'],
    ['Send it out', 'One request goes to every vendor who stocks all of it, like an RFP. You never name a price: no target, no minimum.'],
    ['Vendors make offers', 'Each vendor decides what it’s comfortable with: a lower price, a % off, free shipping. Always at or under its listed prices. They have 24 hours.'],
    ['Accept or decline', 'Accept any offer the moment it lands; the others are told it was won by another vendor. Decline to ask that vendor for a better offer.']
  ];
  A.BID_RULES = [
    ['clock', '24 hours to answer', 'Vendors in other time zones get a full day.'],
    ['refresh', 'Nobody wins? It’s your call', 'Buy at full price, or send it out again.'],
    ['eye', 'Public wins, private buyers', 'Live bids shows the vendor, items, total and savings. Never the buyer.']
  ];
  P.bidding = {
    title: 'Bidding',
    render: function () {
      var s = G.wins.stats(DAY);
      return '<section class="page-hero" style="overflow:hidden"><img src="img/home-banner-back-shape2.webp" alt="" aria-hidden="true" style="position:absolute;right:4%;top:10px;width:180px;mix-blend-mode:multiply;opacity:.9" data-depth=".6">' +
        '<div class="wrap"><span class="eyebrow" data-rv>' + I('gavel', 'i--sm') + 'Bidding on The Grey</span><h1 class="d-xl" style="margin-top:18px;max-width:14ch" data-rv>Send it out. Vendors compete.</h1>' +
        '<p class="lede" data-rv>Put what you need on one list and send it out. Every vendor who stocks all of it has 24 hours to send its own offer, always at or under its listed prices. You never name a price; accept the one you like, any time.</p>' +
        '<div class="hero__cta" data-rv><a class="btn btn--dark" href="#/bidding" data-act="scroll" data-to="build">Build your Bid List ' + I('arrow', 'i--go') + '</a><a class="btn btn--line" href="#/bids-won"><span class="livedot" aria-hidden="true"></span>Watch live bids</a></div></div></section>' +
        '<section class="sec--tight"><div class="wrap">' + A.secHead('How bidding<br>works', '<span>From “I need this” to a tracked delivery, without ever naming a price.</span>') +
        '<div class="steps">' + STEPS.map(function (x, i) { return '<div class="step" data-n="0' + (i + 1) + '" data-rv style="--i:' + i + '"><span class="step__n">' + (i + 1) + '</span><h3>' + x[0] + '</h3><p>' + x[1] + '</p></div>'; }).join('') + '</div>' +
        '<div class="rulestrip" data-rv>' + A.BID_RULES.map(function (x) { return '<div><span class="ico">' + I(x[0], 'i--sm') + '</span><span><b>' + x[1] + '</b><small>' + x[2] + '</small></span></div>'; }).join('') +
        '<a class="linkbtn" href="#/vendor-desk" data-luca="nav:vendor-desk">See what vendors see ' + I('arrow', 'i--sm') + '</a></div></div></section>' +

        '<section class="sec" id="build" data-luca="bidlist"><div class="wrap">' + A.secHead('Your Bid List', '<span>Matching updates live as you edit. Vendors set their own offers, at or under their listed prices.</span>', { cls: 'd-m' }) +
        '<div class="bidbuild"><div class="panel" style="background:#fff"><form class="composer" id="composer" onsubmit="return false" aria-label="Add a compound to your Bid List">' +
        '<label class="field"><span>Compound</span><select class="sel" name="compound">' + G.compounds().slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (c) { return '<option value="' + c.slug + '">' + esc(c.name) + '</option>'; }).join('') + '</select></label>' +
        '<label class="field"><span>Size</span><select class="sel" name="size"><option>10mg</option><option>5mg</option></select></label>' +
        '<div class="field"><span>Qty</span>' + A.qty(10) + '</div>' +
        '<button type="submit" class="btn btn--dark" style="--bh:48px">' + I('plus', 'i--sm') + 'Add</button></form>' +
        '<div id="blitems"></div></div>' +
        '<div class="panel-dark match" id="blmatch" aria-live="polite"></div></div>' +
        '<div id="myreqs" style="margin-top:40px"></div>' +
        '</div></section>' +

        '<section class="sec dark"><div class="wrap">' + A.secHead('<span style="color:#fff">Why bid on<br>The Grey</span>', '<span style="color:var(--on-dark-2)">Competition between vetted vendors, with the evidence next to every offer.</span>') +
        '<div class="whybid">' + [['shield', 'Verified vendors', 'Every vendor is vetted before it can list, let alone bid.'], ['gavel', 'You never name a price', 'Vendors set their own offer, always at or under their listed prices. Often under the lowest on The Grey.'], ['clock', 'Accept any time', 'No waiting for the others: take an offer the moment it lands, or decline and ask for better.'], ['eye', 'Public wins, private buyers', 'Live bids shows who won, the items, the total and the saving. Never who bought.']].map(function (x, i) { return '<div data-rv style="--i:' + i + '"><span class="ico">' + I(x[0]) + '</span><h3>' + x[1] + '</h3><p>' + x[2] + '</p></div>'; }).join('') + '</div></div></section>' +

        '<section class="sec"><div class="wrap">' + A.secHead('Won<br>right now', '<span>The latest bids to close: the vendor who won, the items, the total and what the buyer saved. Never the buyer.</span><a class="btn btn--soft btn--sm" href="#/bids-won" data-luca="nav:bids-won"><span class="livedot" aria-hidden="true"></span>See live bids ' + I('arrow', 'i--go') + '</a>') +
        '<div class="kpis">' + kpi(s.count, 'Bids won', 'Last 24 hours') + kpi(F.usd0(s.saved), 'Saved by buyers', 'Last 24 hours') + kpi(pct(s.avgPct), 'Average saving', 'Against listed prices') + kpi(s.topVendor ? esc(s.topVendor.name) : '—', 'Most wins today', s.topVendor ? F.plural(s.topVendor.count, 'win') : '', 'kpi--name') + '</div>' +
        '<div class="grid g-3 winstrip" id="winstrip" aria-live="polite" aria-relevant="additions"></div></div></section>' +

        '<section class="sec sec--top0"><div class="wrap qa"><h2 class="d-m" data-rv>Questions</h2><div class="faq" data-rv>' +
        faq('What is a bid request?', 'One list of compounds (vial size and quantity each) sent out at once. Every vendor who stocks all of it answers with its own offer for the whole list: total, shipping, lead time and payment terms.', true) +
        faq('Who receives it?', 'Every vendor with an approved, in-stock listing of every item, at Grey Score ' + F.score(G.SCORE_FLOOR) + ' and up. You can also send it to just the five best-value matches.') +
        faq('Do I name a price?', 'Never. There’s no target or minimum to fill in. Each vendor decides what it’s comfortable with: a lower price, a % off the whole order, free shipping. An offer is always at or under that vendor’s listed prices, and the most expensive vendor can still come in under the cheapest listing.') +
        faq('How long do vendors have?', 'Twenty-four hours from when you send it. Many vendors are in Asia, twelve hours off, so a full day gives everyone a fair shot. (This preview runs at demo speed: offers land in seconds.)') +
        faq('Do I have to wait for every vendor?', 'No. Accept any offer the moment it lands and the request closes. Every other vendor is told it was won by another vendor, never which one.') +
        faq('What happens when I decline?', 'We go back to that vendor and ask for a better offer. It can send one more, lower offer.') +
        faq('What if nobody wins in 24 hours?', 'It comes back to you. Buy the list at full listed price, or send it out again for another 24 hours.') +
        faq('What does Live bids show?', 'Every bid that closes: the winning vendor, the items, the total and what the buyer saved against listed prices. Never the buyer’s name.') +
        faq('I am a vendor. How do I receive bid requests?', 'Apply to list on The Grey. Once verified, requests that match your in-stock listings land on your Vendor Desk; send your offer from there. <a class="ulink" href="#/vendor-desk">See what vendors see</a>.') +
        '</div></div></section>' +
        '<section class="sec sec--top0"><div class="wrap"><div class="panel-dark bidpromo" style="grid-template-columns:1fr auto" data-rv><div><h2 class="d-m">Ready to send it out?</h2><p class="lede" style="color:var(--on-dark-2);margin-top:12px">Find a compound, add it to your Bid List and let verified vendors compete for it.</p></div><div class="bidpromo__cta" style="margin:0"><a class="btn btn--light" href="#/compounds">Browse compounds</a><button type="button" class="btn btn--ghost-dark" data-act="open-bidlist">Open Bid List</button></div></div></div></section>';
      function kpi(n, l, s2, cls) { return '<div class="kpi' + (cls ? ' ' + cls : '') + '" data-rv><b>' + n + '</b><span>' + l + '</span><small>' + s2 + '</small></div>'; }
      function faq(q, a, open) { return '<details' + (open ? ' open' : '') + '><summary>' + q + '<span class="pm" aria-hidden="true"></span></summary><p>' + a + '</p></details>'; }
    },
    mount: function (el) {
      var comp = el.querySelector('#composer');
      comp.addEventListener('submit', function () {
        var qty = comp.querySelector('[data-qty] input').value;
        A.blAdd({ compound: comp.elements.compound.value, size: comp.elements.size.value, qty: qty });
      });
      function draw() {
        var items = G.bidList.items(), box = el.querySelector('#blitems');
        box.innerHTML = items.length ? '<div class="bl-items">' + items.map(blRow).join('') + '</div><div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px;font-size:13px" class="muted"><span>' + F.plural(items.length, 'item') + ' · ' + A.vials(G.bidList.vials()) + '</span><button type="button" class="clearall" data-act="bl-clear" data-luca-noclick>Clear list</button></div>' :
          '<div class="dempty" style="padding:34px 10px 10px"><h3>Your Bid List is empty</h3><p>Add compounds above, or tap “Bid List” on any listing. Wholesale or retail, one list does it.</p><div class="chipset" style="justify-content:center">' + ['BPC-157', 'Retatrutide', 'TB-500', 'GHK-Cu'].map(function (n) { var c = G.compound(n); return '<button type="button" class="pick" data-act="bl-quick" data-compound="' + c.slug + '">' + I('plus', 'i--sm') + esc(n) + ' 10mg × 10</button>'; }).join('') + '</div></div>';
        el.querySelector('#blmatch').innerHTML = A.matchPanel(items, 'page');
        A.observe(el.querySelector('#blmatch'));
        var reqs = G.bids.all();
        el.querySelector('#myreqs').innerHTML = reqs.length ? '<div class="panel__h"><h2 style="font:600 20px/1.1 var(--display);text-transform:uppercase;letter-spacing:-.02em">Your bid requests</h2><span class="micro">' + reqs.length + ' sent</span></div><div class="reqs">' + reqs.slice(0, 6).map(reqRow).join('') + '</div>' : '';
      }
      var strip = el.querySelector('#winstrip'), shown = {};
      function drawWins(freshId) {
        var ws = G.wins.feed({ limit: 6 });
        strip.innerHTML = ws.map(function (w, i) { return winCard(w, i, w.id === freshId); }).join('');
        ws.forEach(function (w) { shown[w.id] = 1; });
        A.observe(strip);
      }
      draw(); drawWins();
      G.wins.startLive();
      var reqT = setInterval(function () { if (!el.isConnected) return; if (G.bids.all().some(function (r) { return r.status === 'open'; })) draw(); }, 30000);
      return {
        on: { 'bidlist:change': draw, 'bid:request': draw, 'bid:new': draw, 'bid:accepted': draw, 'bid:expired': draw, 'wins:new': function (pl) { drawWins(pl && pl.win && pl.win.id); } },
        destroy: function () { G.wins.stopLive(); clearInterval(reqT); }
      };
    }
  };
  function blRow(it) {
    var c = G.compound(it.compound), carriers = G.listings({ compound: it.compound, size: it.size, inStock: true }).length;
    return '<div class="bl-item" data-luca="compound:' + (c ? c.slug : '') + '"><div><b>' + esc(it.compound) + ' <span class="muted" style="font-weight:500">' + esc(it.size) + '</span></b><small>' + carriers + ' vendors have it in stock</small></div>' +
      '<span class="qty qty--sm" data-qty data-bl-compound="' + esc(it.compound) + '" data-bl-size="' + esc(it.size) + '"><button type="button" data-act="qty-dec" aria-label="Decrease">' + I('minus', 'i--sm') + '</button><input type="number" min="1" max="9999" value="' + it.qty + '" aria-label="Quantity of ' + esc(it.compound + ' ' + it.size) + '"><button type="button" data-act="qty-inc" aria-label="Increase">' + I('plus', 'i--sm') + '</button></span>' +
      '<button type="button" class="xbtn" data-act="bl-remove" data-compound="' + esc(it.compound) + '" data-size="' + esc(it.size) + '" aria-label="Remove ' + esc(it.compound + ' ' + it.size) + '">' + I('close', 'i--sm') + '</button></div>';
  }
  A.blRow = blRow;
  function reqRow(r) {
    var st = r.status === 'open' ? '<span class="status status--open">' + G.bids.responded(r) + '/' + r.matched.length + ' answered · ' + F.left(G.bids.timeLeft(r)) + ' left</span>' :
      r.status === 'accepted' ? '<span class="status status--acc">Won · ' + esc(r.order ? r.order.id : '') + '</span>' :
      r.status === 'expired' ? '<span class="status status--amber">24 hours up' + (r.resubmittedAs ? ' · sent again' : r.fallback ? ' · bought at list' : '') + '</span>' : '<span class="status status--closed">' + esc(r.status) + '</span>';
    return '<div class="req"><div><b><a class="cover" href="#/bid/' + esc(r.id) + '">' + esc(r.id) + '</a></b><small>' + esc(itemsLabel(r.items)) + ' · ' + A.when(r.createdAt) + '</small></div>' + st + I('chevR') + '</div>';
  }
  A.reqRow = reqRow;
  /* match panel: shared by bidding page and the Bid List drawer */
  A.matchPanel = function (items, where) {
    if (!items.length) return '<span class="eyebrow" style="color:var(--on-dark-2)">' + I('target', 'i--sm') + 'Matching</span><p class="match__n" style="margin-top:18px">0</p><p style="margin-top:10px;color:var(--on-dark-2)">Add a compound and we’ll show which verified vendors can fill your whole list.</p>';
    var m = G.bidList.match(items), vs = m.vendors;
    if (!vs.length) {
      return '<span class="eyebrow" style="color:#F1C67A">' + I('info', 'i--sm') + 'No full match yet</span><p style="margin-top:14px;color:#fff;font-size:18px;line-height:1.35">No single vendor has every item in stock.</p><p style="margin-top:8px;color:var(--on-dark-2);font-size:14px">Remove or swap the item with the fewest carriers:</p>' +
        '<div class="blocking">' + m.blocking.slice().sort(function (a, b) { return a.carriedBy - b.carriedBy; }).map(function (b) { return '<div><span>' + esc(b.item.compound + ' ' + b.item.size) + '</span><span style="color:#fff">' + b.carriedBy + ' carry it</span></div>'; }).join('') + '</div>' +
        '<div class="match__acts"><button type="button" class="btn btn--light btn--sm" data-luca-ask="My Bid List has no full match. What should I change?">' + I('sparkle', 'i--sm') + 'Ask Luca to fix it</button></div>';
    }
    var top = vs.slice(0, 5), n = vs.length, sb = A.sendBasis(m), fl = F.score(G.SCORE_FLOOR);
    void where;
    return '<span class="eyebrow" style="color:var(--on-dark-2)">' + I('target', 'i--sm') + 'Matched vendors · best value first</span>' +
      '<div style="display:flex;align-items:baseline;gap:14px;margin-top:14px"><span class="match__n" style="color:#fff">' + n + '</span><span style="color:var(--on-dark-2);font-size:14px;line-height:1.35">verified ' + (n === 1 ? 'vendor has' : 'vendors have') + '<br>everything on your list</span></div>' +
      '<ul>' + top.map(function (x) { return '<li data-luca="vendor:' + x.vendor.slug + '"' + (x.belowFloor ? ' class="is-low"' : '') + '>' + A.ring(x.vendor.grey_score, 'xs') + '<b>' + esc(x.vendor.name) + (x.belowFloor && sb.skipped ? '<small>under ' + fl + ' · not sent</small>' : '') + '</b><span class="num">' + F.usd(x.total) + '</span></li>'; }).join('') + '</ul>' +
      '<p style="font-size:12px;color:var(--on-dark-2);margin-top:8px">Listed totals, before shipping. Offers can only come in at or under these; you never name a price. ' + esc(sb.note) + '</p>' +
      '<div class="match__acts" data-luca-avoid><button type="button" class="btn btn--green" data-act="bl-send" data-max="0">' + I('send', 'i--sm') + esc(sb.label) + '</button>' +
      (sb.eligible > 5 ? '<button type="button" class="btn btn--ghost-dark btn--sm" data-act="bl-send" data-max="5">Only the top 5</button>' : '') + '</div>';
  };
  /* Client rule: a request goes to every vendor who stocks all of it (at Grey Score 5.0 and up). "Top 5" stays as an
     option: the 5 best-value vendors (price and Grey Score, ranked by the core). Label + plain-English note. */
  A.sendBasis = function (m) {
    var n = m.vendors.length, low = m.belowFloor || 0, elig = n - low, fl = F.score(G.SCORE_FLOOR);
    if (!elig) return { eligible: n, skipped: 0, label: n === 1 ? 'Send it to the matched vendor' : 'Send it to all ' + n + ' matched vendors', note: 'Every vendor that can fill this list scores under Grey Score ' + fl + '. Read their lab reports before you accept.' };
    return {
      eligible: elig, skipped: low,
      label: elig === 1 ? 'Send it to the matched vendor' : 'Send it to all ' + elig + ' matched vendors',
      note: 'Goes to every vendor who stocks all of it at Grey Score ' + fl + ' and up; each has 24 hours to send its own offer.' + (low ? ' Skips ' + F.plural(low, 'vendor') + ' under ' + fl + '.' : '')
    };
  };

  /* =================== BID ROOM =================== */
  P.bid = {
    title: function (p) { return 'Bid ' + (p.id || ''); },
    render: function (p) {
      var r = p.id === 'latest' ? G.bids.latest() : G.bids.get(p.id);
      if (!r) return '<section class="notfound"><div class="wrap">' + A.empty('Bid request not found', 'That request isn’t in this browser. Start one from your Bid List or at checkout; offers land in seconds in this preview.', '<a class="btn btn--dark btn--sm" href="#/bidding">Go to bidding</a>') + '</div></section>';
      return '<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a class="back" href="#/bidding">' + I('arrowL', 'i--sm') + 'Bidding</a><ol><li><a href="#/">Home</a></li><li><a href="#/bidding">Bidding</a></li><li aria-current="page">' + esc(r.id) + '</li></ol></nav></div>' +
        '<section style="padding:clamp(36px,5vw,64px) 0 clamp(72px,9vw,120px)"><div class="wrap">' +
        '<div class="bbhead"><div><span class="eyebrow" id="bbstatus"></span><h1 class="d-l" style="margin-top:14px">Your bid room</h1>' +
        '<p class="bbhead__lede">You never name a price. Every vendor who stocks all of it sends its own offer, always at or under its listed prices. Accept one the moment you like it.</p>' +
        '<div class="bbhead__items">' + r.items.map(function (i) { var c = G.compound(i.compound); return '<a class="chip chip--line" href="#/compound/' + (c ? c.slug : '') + '">' + I('box', 'i--sm') + esc(i.compound + ' ' + i.size) + ' <b>× ' + i.qty + '</b></a>'; }).join('') + '</div><div id="bbfrom"></div></div>' +
        '<div class="bbtimer" id="bbtimer" data-luca="bid.timer" data-luca-avoid></div></div>' +
        '<div id="bborder"></div>' +
        '<div class="board-tools"><div class="seg" role="group" aria-label="Sort offers" id="bbsort"><button type="button" data-sort="value" aria-pressed="true">Best value</button><button type="button" data-sort="total" aria-pressed="false">Lowest total</button><button type="button" data-sort="score" aria-pressed="false">Grey Score</button><button type="button" data-sort="lead" aria-pressed="false">Fastest</button></div>' +
        '<div class="seg" role="group" aria-label="View" id="bbview"><button type="button" data-view="cards" aria-pressed="true">' + I('grid', 'i--sm') + 'Cards</button><button type="button" data-view="table" aria-pressed="false">' + I('rows', 'i--sm') + 'Compare</button></div></div>' +
        '<div class="bidboard" id="bidboard" data-luca="bidboard" aria-live="polite" aria-relevant="additions"></div>' +
        '<div id="bbtable" hidden></div>' +
        '<div class="bbfoot"><p class="note">' + I('info') + '<span>Demo speed: in this preview offers land within seconds (on The Grey vendors have the full 24 hours). Payment is arranged directly with the vendor you accept, using the methods it lists.</span></p>' +
        '<div class="bbfoot__links"><span id="bbdesklink"></span><a class="linkbtn" href="#/bids-won" data-luca="nav:bids-won">Live bids ' + I('arrow', 'i--sm') + '</a></div></div>' +
        '</div></section>';
    },
    mount: function (el, p) {
      var id = p.id === 'latest' ? (G.bids.latest() || {}).id : p.id;
      var req = G.bids.get(id); if (!req) return;
      var board = el.querySelector('#bidboard'), table = el.querySelector('#bbtable'), sort = 'value', view = 'cards', seen = {}, tick, clockT;
      req.bids.forEach(function (b) { seen[b.id] = 1; });
      function fresh() { req = G.bids.get(req.id) || req; }
      function current(slug) {
        var bs = req.bids.filter(function (b) { return b.vendor === slug; });
        var rev = bs.filter(function (b) { return b.revised; })[0], orig = bs.filter(function (b) { return !b.revised; })[0];
        if (rev) return { bid: rev, prev: orig };
        return orig ? { bid: orig } : null;
      }
      function valueOf(b, lo) { return (lo / b.total) * 0.65 + (b.greyScore / 10) * 0.35; }
      function entries() {
        var list = req.matched.map(function (slug) { var c = current(slug); return { slug: slug, v: G.vendor(slug), cur: c }; });
        var lo = Math.min.apply(null, list.filter(function (x) { return x.cur; }).map(function (x) { return x.cur.bid.total; }).concat([Infinity]));
        var rank = function (x) {
          if (!x.cur) return 1e9;
          var b = x.cur.bid, pen = b.status === 'accepted' ? -1e6 : (b.status === 'open' ? 0 : 1e6);
          if (sort === 'total') return pen + b.total;
          if (sort === 'score') return pen - b.greyScore * 1000 + b.total / 1e5;
          if (sort === 'lead') return pen + b.leadDays[0] * 1000 + b.total / 1e5;
          return pen - valueOf(b, lo) * 1000;
        };
        return list.sort(function (a, b) { return rank(a) - rank(b); });
      }
      function others() { return Math.max(0, req.matched.length - 1); }
      function card(x) {
        var v = x.v, c = x.cur;
        if (!c) {
          var desk = req.reserved && req.reserved[x.slug];
          var wait = req.status === 'open' ? '<span class="wait-dots" aria-hidden="true"><i></i><i></i><i></i></span>' + (desk ? 'Answering on the Vendor Desk…' : 'Preparing an offer…') :
            req.status === 'accepted' ? I('close', 'i--sm') + 'Told: won by another vendor' : req.status === 'expired' ? I('clock', 'i--sm') + 'Didn’t answer within 24 hours' : 'Did not answer';
          return '<article class="bcard bcard--wait' + (req.status !== 'open' ? ' is-closed' : '') + '" data-key="' + x.slug + '" data-luca="vendor:' + x.slug + '"><div class="bcard__h">' + A.ring(v.grey_score, 'xs') + '<div><b>' + esc(v.name) + '</b><small>' + esc(v.region) + ' · ' + A.shipDays(v) + '</small></div></div>' +
            (req.status === 'open' ? '<div class="skel" style="height:44px;width:64%;margin-top:28px"></div><div class="skel" style="height:12px;width:40%;margin-top:12px"></div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:22px"><div class="skel" style="height:52px"></div><div class="skel" style="height:52px"></div><div class="skel" style="height:52px"></div></div>' : '') +
            '<div class="bcard__state">' + wait + '</div></article>';
        }
        var b = c.bid, open = b.status === 'open' && req.status === 'open', best = open && Bbest && Bbest.id === b.id, cheap = open && Bcheap && Bcheap.id === b.id;
        var avgMg = b.lines.reduce(function (s, l) { return s + l.price_mg * l.qty; }, 0) / b.lines.reduce(function (s, l) { return s + l.qty; }, 0);
        var cls = 'bcard' + (b.status === 'declined' ? ' is-declined' : b.status === 'closed' || b.status === 'expired' ? ' is-closed' : b.status === 'accepted' ? ' is-accepted' : '') + (best ? ' is-best' : '') + (!seen[b.id] ? ' is-new' : '');
        seen[b.id] = 1;
        var kind = b.offer && b.offer.kind;
        var flags = (b.beatsLowest ? '<span class="flag flag--beat">' + I('trendDn', 'i--sm') + 'Beats the lowest listed price</span>' : '') +
          (b.offer && b.offer.label && kind !== 'beat' && kind !== 'better' && !(b.beatsLowest && /lowest listed/i.test(b.offer.label)) ? '<span class="otag">' + esc(b.offer.label) + '</span>' : '') +
          (b.revised ? '<span class="flag flag--amber">Better offer' + (b.savedVsFirst > 0 ? ' · −' + F.usd(b.savedVsFirst) : '') + '</span>' : '');
        var rib = (best ? '<span class="flag">' + I('star', 'i--sm') + 'Best value</span>' : '') + (cheap ? '<span class="flag flag--dark">Lowest total</span>' : '');
        var acts;
        if (open) {
          acts = '<div class="bcard__acts bcard__acts--stack" data-luca-avoid><button type="button" class="btn btn--dark btn--sm" data-act="bid-accept" data-bid="' + esc(b.id) + '" data-luca-noclick>' + I('check', 'i--sm') + 'Accept</button>' +
            (b.revised ? '<button type="button" class="btn btn--soft btn--sm" data-act="bid-decline" data-bid="' + esc(b.id) + '">Decline</button>' : '<button type="button" class="btn btn--soft btn--sm" data-act="bid-decline" data-bid="' + esc(b.id) + '">Decline · ask for a better offer</button>') + '</div>';
        } else if (b.status === 'declined') {
          acts = '<div class="bcard__state">' + (!b.revised && req.status === 'open' ? '<span class="wait-dots" aria-hidden="true"><i></i><i></i><i></i></span>Declined · asked ' + esc(v.name) + ' for a better offer' : I('close', 'i--sm') + 'Declined') + '</div>';
        } else if (b.status === 'accepted') {
          acts = '<div class="bcard__state" style="color:var(--ink)">' + I('checkc', 'i--sm') + '<b>Accepted</b> · order ' + esc(req.order ? req.order.id : '') + '</div>';
        } else if (b.status === 'expired') {
          acts = '<div class="bcard__state">' + I('clock', 'i--sm') + 'Expired · the 24 hours ran out</div>';
        } else acts = '<div class="bcard__state">' + I('close', 'i--sm') + (b.closedReason === 'won-by-another' ? 'Told: won by another vendor' : 'Closed') + '</div>';
        var replied = b.respondedMin ? 'replied in ' + F.left(b.respondedMin * 60000) : 'replied ' + A.when(b.at);
        return '<article class="' + cls + '" data-key="' + x.slug + '" data-luca="bid:' + esc(b.id) + '">' + (b.status === 'accepted' ? '<span class="seal">' + I('check', 'i--sm') + 'Accepted</span>' : rib ? '<div class="bcard__rib">' + rib + '</div>' : '') +
          '<div class="bcard__h">' + A.ring(b.greyScore, 'xs') + '<div><b><a href="#/vendor/' + v.slug + '" data-luca="vendor:' + v.slug + '">' + esc(v.name) + '</a></b><small>' + esc(v.region) + ' · ' + replied + '</small></div></div>' +
          '<div class="bcard__flags">' + flags + '</div>' +
          '<div class="bcard__tot">' + F.usd(b.total) + '<small>total</small></div>' +
          (b.listTotal > b.total ? '<div class="bcard__save"><s>' + F.usd(b.listTotal) + '</s><span>Saves ' + F.usd(b.saved) + ' (' + pct(b.savedPct) + ')</span></div>' : '<div class="bcard__save"><span class="muted">At its listed prices</span></div>') +
          '<div class="bcard__sub">' + F.usd(b.subtotal) + ' + ' + (b.shipping ? F.usd(b.shipping) + ' shipping' : 'free shipping') + (c.prev ? ' · first offer ' + F.usd(c.prev.total) : '') + '</div>' +
          (b.note ? '<p class="bcard__note">“' + esc(b.note) + '”</p>' : '') +
          (b.fromDesk ? '<p class="bcard__desk">' + I('user', 'i--sm') + 'Answered on the Vendor Desk</p>' : '') +
          '<div class="bcard__m"><div><small>Avg $/mg</small><b>' + F.usd(avgMg) + '</b></div><div><small>Lead time</small><b>' + b.leadDays[0] + '–' + b.leadDays[1] + ' days</b></div><div><small>Score</small><b style="color:' + A.scoreColor(b.greyScore) + '">' + F.score(b.greyScore) + '</b></div></div>' +
          '<details><summary>' + b.lines.length + ' line ' + (b.lines.length === 1 ? 'item' : 'items') + '<span class="sum-ph"> · terms</span>' + I('chev') + '</summary><div class="lines">' + b.lines.map(function (l) { return '<div><span>' + esc(l.compound + ' ' + l.size) + ' <small>× ' + l.qty + ' @ ' + F.usd(l.unit) + (l.list && l.list > l.unit ? ' <s>' + F.usd(l.list) + '</s>' : '') + '</small></span><span>' + F.usd(l.subtotal) + '<br><small>' + F.mg(l.price_mg) + '</small></span></div>'; }).join('') + '<p class="lines__terms">' + I('card') + 'Accepts ' + esc(A.payShort(v)) + '</p></div></details>' +
          acts + '</article>';
      }
      var Bbest = null, Bcheap = null;
      function header() {
        var n = req.matched.length, got = G.bids.responded(req), stEl = el.querySelector('#bbstatus'), tm = el.querySelector('#bbtimer');
        stEl.innerHTML = esc(req.id) + ' · ' + (req.status === 'open' ? '<span class="status status--open">Taking offers</span>' : req.status === 'accepted' ? '<span class="status status--acc">Won</span>' : req.status === 'expired' ? '<span class="status status--amber">24 hours up</span>' : '<span class="status status--closed">' + esc(req.status) + '</span>');
        var from = el.querySelector('#bbfrom');
        from.innerHTML = req.resubmitOf ? '<p class="bbfrom">' + I('refresh', 'i--sm') + 'Sent out again from <a href="#/bid/' + esc(req.resubmitOf) + '">' + esc(req.resubmitOf) + '</a></p>' : req.source === 'checkout' ? '<p class="bbfrom">' + I('bag', 'i--sm') + 'Sent out from your cart at checkout</p>' : '';
        el.querySelector('#bbdesklink').innerHTML = req.status === 'open' ? '<a class="linkbtn" href="#/vendor-desk?id=' + esc(req.id) + '" data-act="bid-desk">Answer as a vendor (demo) ' + I('arrow', 'i--sm') + '</a>' : '';
        var lowL = req.lowestListed ? '<span>Lowest listed on The Grey <b>' + F.usd(req.lowestListed) + '</b> incl. shipping</span>' : '';
        if (req.status === 'open') {
          var left = G.bids.timeLeft(req);
          tm.className = 'bbtimer';
          tm.innerHTML = '<div class="bbtimer__top"><span class="micro">' + I('clock', 'i--sm') + '24-hour window</span><button type="button" class="bbskip" data-act="bid-skip" data-luca="bid.skip24"><span class="demo">Demo</span>Skip ahead 24 hours</button></div>' +
            '<p class="bbtimer__line">Vendors have <b class="clock" id="bbclock">' + F.clock(left) + '</b> to answer</p>' +
            '<div class="meter"><i id="bbmeter" style="--w:' + (left / G.bids.WINDOW_MS * 100).toFixed(2) + '%"></i></div>' +
            '<div class="bbtimer__stats"><span><b>' + got + ' of ' + n + '</b> vendors answered</span>' + lowL + '</div>' +
            '<a class="bbtimer__desk" href="#/vendor-desk?id=' + esc(req.id) + '" data-act="bid-desk" data-luca="nav:vendor-desk">' + I('user', 'i--sm') + 'Answer as a vendor (demo)' + I('arrow', 'i--sm') + '</a>';
        } else if (req.status === 'accepted') {
          var ab = req.bids.filter(function (b) { return b.id === req.acceptedBid; })[0] || {};
          tm.className = 'bbtimer is-won';
          tm.innerHTML = '<div class="bbtimer__top"><span class="micro">' + I('checkc', 'i--sm') + 'Closed · you accepted</span></div><p class="bbtimer__line">Won by <b>' + esc(ab.vendorName || '') + '</b></p><p class="bbtimer__big">' + F.usd(ab.total) + (ab.saved ? '<small>saved ' + F.usd(ab.saved) + ' · ' + pct(ab.savedPct) + '</small>' : '') + '</p><div class="bbtimer__stats"><span><b>' + got + ' of ' + n + '</b> vendors answered</span><span>Closed after ' + F.left(Math.max(60000, (req.acceptedAt || Date.now()) - req.createdAt)) + '</span></div>';
        } else {
          tm.className = 'bbtimer is-over';
          tm.innerHTML = '<div class="bbtimer__top"><span class="micro">' + I('clock', 'i--sm') + '24-hour window</span></div><p class="bbtimer__line">The 24 hours are up</p><p class="bbtimer__big">00:00:00</p><div class="bbtimer__stats"><span><b>' + got + ' of ' + n + '</b> vendors answered</span>' + lowL + '</div>';
        }
      }
      function clock() {
        if (req.status !== 'open') return;
        var c = el.querySelector('#bbclock'), m = el.querySelector('#bbmeter'), left = G.bids.timeLeft(req);
        if (c) c.textContent = F.clock(left);
        if (m) m.style.setProperty('--w', (left / G.bids.WINDOW_MS * 100).toFixed(2) + '%');
      }
      function fullPrice() {   // the "buy at full price" option: the best-value vendor that stocks all of it, at listed prices
        var ms = G.bidList.match(req.items).vendors;
        return ms.filter(function (x) { return !x.belowFloor; })[0] || ms[0] || null;
      }
      function orderPanel() {
        var box = el.querySelector('#bborder');
        if (req.status === 'expired') { box.innerHTML = expiredPanel(); A.observe(box); return; }
        if (req.status !== 'accepted' || !req.order) { box.innerHTML = ''; return; }
        var bid = req.bids.filter(function (b) { return b.id === req.acceptedBid; })[0], v = G.vendor(bid.vendor), o = A.orders.find(req.order.id), stage = o ? A.stageOf(o) : 0;
        box.innerHTML = '<div class="panel-dark order" style="margin-top:30px"><div><span class="eyebrow" style="color:#8BE0AA">' + I('checkc', 'i--sm') + 'Offer accepted</span><h2 class="d-m" style="margin-top:14px">' + (stage >= 1 ? 'Order confirmed by ' + esc(v.name) : 'Order placed with ' + esc(v.name)) + '</h2>' + (stage < 1 ? '<p class="order__wait"><span class="wait-dots" aria-hidden="true"><i></i><i></i><i></i></span>Awaiting vendor confirmation</p>' : '') +
          '<p style="margin-top:12px;color:var(--on-dark-2)">' + F.usd(bid.total) + ' total' + (bid.saved ? ', ' + F.usd(bid.saved) + ' under its listed prices' : '') + ' · ' + bid.leadDays[0] + '–' + bid.leadDays[1] + ' day delivery. Payment is arranged directly with the vendor (' + esc(A.payShort(v)) + '). This preview takes no payment.</p>' +
          (others() ? '<p class="order__told">' + I('mail', 'i--sm') + '<span>The other ' + F.plural(others(), 'vendor') + ' ' + (others() === 1 ? 'was' : 'were') + ' told it was won by another vendor.</span></p>' : '') +
          '<div class="order__ids"><div><small>Order</small><b>' + esc(req.order.id) + '</b></div><div><small>Tracking</small><b>' + esc(req.order.tracking) + '</b></div></div>' +
          '<div class="bidpromo__cta"><a class="btn btn--light btn--sm" href="#/track/' + esc(req.order.id) + '">Track order ' + I('arrow', 'i--go') + '</a><a class="btn btn--ghost-dark btn--sm" href="#/bids-won">See it on Live bids</a></div></div>' +
          '<div class="timeline">' + A.STAGES.map(function (s, i) { return '<div class="tl-step' + A.tlState(i, stage) + '"><span class="tl-dot">' + I('check') + '</span><span><b>' + s[0] + '</b><small>' + s[1] + '</small></span><time>' + (i <= stage ? 'done' : i === stage + 1 ? 'in progress' : '') + '</time></div>'; }).join('') + '</div></div>';
      }
      function expiredPanel() {
        var offers = req.bids.filter(function (b) { return !b.revised; }).length, fp = fullPrice(), fb = req.fallback, fv = fb && G.vendor(fb.vendor);
        var title = offers ? 'The 24 hours are up' : 'No vendor took your bid';
        var lede = offers ? F.plural(offers, 'offer') + ' came in, but none was accepted in time, so ' + (offers === 1 ? 'it has' : 'they have') + ' expired. It’s back with you.' : 'None of the ' + F.plural(req.matched.length, 'vendor') + ' sent an offer within 24 hours. It’s back with you.';
        return '<div class="panel-dark expired" style="margin-top:30px" data-rv><div><span class="eyebrow" style="color:#F1C67A">' + I('clock', 'i--sm') + 'No one won this bid</span><h2 class="d-m" style="margin-top:14px">' + title + '</h2><p class="lede" style="margin-top:12px;color:var(--on-dark-2)">' + lede + ' Buy it at full price, or send it out again.</p></div>' +
          '<div class="expired__opts">' +
          '<div class="xopt"><span class="xopt__n">1</span><h3>Buy at full price</h3><p>' + (fp ? esc(fp.vendor.name) + ' stocks all of it: <b>' + F.usd(fp.total) + '</b> at its listed prices, before shipping.' : 'No single vendor stocks all of it right now.') + '</p>' +
          (fb ? '<p class="xopt__done">' + I('check', 'i--sm') + 'Added to your cart from ' + esc(fv ? fv.name : '') + '</p><a class="btn btn--light btn--sm" href="#/checkout" data-luca="bid.buyfull">Go to checkout ' + I('arrow', 'i--go') + '</a>' :
            '<button type="button" class="btn btn--light btn--sm" data-act="bid-buyfull" data-luca="bid.buyfull"' + (fp ? '' : ' disabled') + '>' + I('bag', 'i--sm') + 'Buy at full price</button>') + '</div>' +
          '<div class="xopt"><span class="xopt__n">2</span><h3>Send it out again</h3><p>The same list to the same ' + F.plural(req.matched.length, 'vendor') + ', with a fresh 24 hours. You still never name a price.</p>' +
          (req.resubmittedAs ? '<p class="xopt__done">' + I('check', 'i--sm') + 'Sent again as ' + esc(req.resubmittedAs) + '</p><a class="btn btn--green btn--sm" href="#/bid/' + esc(req.resubmittedAs) + '" data-luca="bid.resubmit">Open its bid room ' + I('arrow', 'i--go') + '</a>' :
            '<button type="button" class="btn btn--green btn--sm" data-act="bid-resubmit" data-luca="bid.resubmit">' + I('send', 'i--sm') + 'Send it out again</button>') + '</div>' +
          '</div></div>';
      }
      function tableView() {
        var xs = entries().filter(function (x) { return x.cur; });
        if (!xs.length) { table.innerHTML = '<p class="muted" style="padding:30px 0">Offers will appear here as they land.</p>'; return; }
        var usd = function (v) { return F.usd(v); }, sc = function (v) { return F.score(v); };
        var rows = [
          ['Offer total', function (b) { return b.total; }, usd, 'min'],
          ['Listed total', function (b) { return b.listTotal; }, usd, 'min'],
          ['Saves', function (b) { return b.saved; }, function (v, b) { return F.usd(v) + ' · ' + pct(b.savedPct); }, 'max'],
          ['Shipping', function (b) { return b.shipping; }, function (v) { return v ? F.usd(v) : 'Free'; }, 'min'],
          ['Lead time', function (b) { return b.leadDays[0]; }, function (v, b) { return b.leadDays[0] + '–' + b.leadDays[1] + ' d'; }, 'min'],
          ['Grey Score', function (b) { return b.greyScore; }, sc, 'max']
        ];
        req.items.forEach(function (it, k) { rows.push([it.compound + ' ' + it.size + ' $/mg', function (b) { return b.lines[k] ? b.lines[k].price_mg : null; }, usd, 'min']); });
        var live = xs.filter(function (x) { return x.cur.bid.status === 'open' || x.cur.bid.status === 'accepted'; });
        table.innerHTML = '<div class="cmp-wrap"><table class="cmp"><thead><tr><th scope="col">Compare</th>' + xs.map(function (x) { return '<th scope="col">' + esc(x.v.name) + (x.cur.bid.status !== 'open' ? '<br><small class="muted" style="font-weight:500;text-transform:none">' + esc(x.cur.bid.status) + '</small>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
          rows.map(function (r) {
            var vals = live.map(function (x) { return r[1](x.cur.bid); }).filter(function (v) { return v != null; });
            var best = vals.length ? (r[3] === 'min' ? Math.min.apply(null, vals) : Math.max.apply(null, vals)) : null;
            return '<tr><th scope="row">' + esc(r[0]) + '</th>' + xs.map(function (x) { var b = x.cur.bid, v = r[1](b); return '<td' + (v === best && (b.status === 'open' || b.status === 'accepted') ? ' class="best"' : '') + '>' + (v == null ? '—' : r[2](v, b)) + '</td>'; }).join('') + '</tr>';
          }).join('') +
          '<tr><th scope="row">Offer</th>' + xs.map(function (x) { var b = x.cur.bid; return '<td style="white-space:normal;min-width:150px">' + esc(b.beatsLowest ? 'Beats the lowest listed price' : (b.offer && b.offer.label) || '') + '</td>'; }).join('') + '</tr>' +
          '<tr><th scope="row">Terms</th>' + xs.map(function (x) { return '<td style="white-space:normal;min-width:150px">' + esc(A.payShort(x.v)) + '</td>'; }).join('') + '</tr>' +
          (req.status === 'open' ? '<tr class="cmp-acts" data-luca-avoid><th scope="row"></th>' + xs.map(function (x) { var b = x.cur.bid; return '<td>' + (b.status === 'open' ? '<button type="button" class="btn btn--dark btn--xs" data-act="bid-accept" data-bid="' + esc(b.id) + '" data-luca-noclick>Accept</button>' : '') + '</td>'; }).join('') + '</tr>' : '') +
          '</tbody></table></div>';
      }
      function draw() {
        fresh();
        Bbest = G.bids.best(req); Bcheap = G.bids.cheapest(req);
        header(); orderPanel();
        var es = entries();
        A.flip(board, function () {
          var existing = {};
          Array.prototype.slice.call(board.children).forEach(function (k) { existing[k.dataset.key] = k; });
          es.forEach(function (x) {
            var html = card(x), tmp = document.createElement('div'); tmp.innerHTML = html; var node = tmp.firstChild;
            var old = existing[x.slug];
            if (old) { if (old.outerHTML !== node.outerHTML) { var keepOpen = old.querySelector('details[open]'); old.replaceWith(node); if (keepOpen && node.querySelector('details')) node.querySelector('details').open = true; } else node = old; }
            board.appendChild(node);
          });
        });
        A.observe(board);
        if (view === 'table') tableView();
      }
      el.querySelector('#bbsort').addEventListener('click', function (e) { var b = e.target.closest('[data-sort]'); if (!b) return; sort = b.dataset.sort; el.querySelectorAll('#bbsort button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); draw(); });
      el.querySelector('#bbview').addEventListener('click', function (e) { var b = e.target.closest('[data-view]'); if (!b) return; view = b.dataset.view; el.querySelectorAll('#bbview button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); board.hidden = view !== 'cards'; table.hidden = view === 'cards'; draw(); });
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-act="bid-desk"]')) {   // step into an invited vendor's seat (China first) to type its offer by hand
          e.preventDefault();
          var ans = G.desk.answer(req.id);
          if (!ans.ok) { G.toast('Every vendor has answered this one. Decline an offer to ask for a better one.'); return; }
          var dv = G.vendor(ans.vendor);
          G.toast('You’re answering as ' + (dv ? dv.name : 'a vendor') + ' · demo');
          A.go('vendor-desk', { id: req.id }); return;
        }
        if (e.target.closest('[data-act="bid-skip"]')) { G.bids.expire(req.id); A.live('Skipped ahead 24 hours. The window has closed.'); return; }
        if (e.target.closest('[data-act="bid-buyfull"]')) {
          var r = G.bids.buyAtList(req.id);
          if (!r.ok) { G.toast(r.error, 'error'); return; }
          G.toast('In your cart at full price · ' + r.vendor.name + ' · ' + F.usd(r.total));
          A.go('checkout'); return;
        }
        if (e.target.closest('[data-act="bid-resubmit"]')) {
          var rs = G.bids.resubmit(req.id);
          if (!rs.ok) { G.toast(rs.error, 'error'); return; }
          G.toast('Sent out again · ' + F.plural(rs.request.matched.length, 'vendor') + ' have a fresh 24 hours');
          A.go('bid', { id: rs.request.id }); return;
        }
      });
      draw();
      clockT = setInterval(function () { if (!board.isConnected) return clearInterval(clockT); clock(); }, 1000);
      tick = setInterval(function () { if (!board.isConnected) return clearInterval(tick); header(); if (req.status === 'accepted') orderPanel(); }, 15000);
      function mine(pl) { var r = pl && (pl.request || pl); return r && r.id === req.id; }
      return {
        on: {
          'bid:new': function (pl) { if (!mine(pl)) return; draw(); A.live(pl.bid.vendorName + ' sent an offer: ' + F.usd(pl.bid.total) + ' total' + (pl.bid.saved ? ', ' + F.usd(pl.bid.saved) + ' under its listed prices.' : '.')); },
          'bid:revised': function (pl) { if (!mine(pl)) return; draw(); A.live(pl.bid.vendorName + ' sent a better offer: ' + F.usd(pl.bid.total) + (pl.bid.savedVsFirst > 0 ? ', ' + F.usd(pl.bid.savedVsFirst) + ' lower.' : '.')); },
          'bid:declined': function (pl) { if (!mine(pl)) return; draw(); },
          'bid:accepted': function (pl) { if (!mine(pl)) return; draw(); var o = el.querySelector('#bborder'); if (o) o.scrollIntoView({ behavior: A.reduced ? 'auto' : 'smooth', block: 'start' }); A.live('Offer accepted. Order ' + (req.order || {}).id + ' created. The other vendors were told it was won by another vendor.'); },
          'bid:expired': function (pl) { if (!mine(pl)) return; draw(); var o = el.querySelector('#bborder'); if (o) o.scrollIntoView({ behavior: A.reduced ? 'auto' : 'smooth', block: 'start' }); A.live('The 24 hours are up. Buy at full price, or send it out again.'); },
          'bid:closed': function (pl) { if (mine(pl)) draw(); },
          'bid:fallback': function (pl) { if (mine(pl)) draw(); },
          'desk:change': function () { draw(); }
        },
        destroy: function () { clearInterval(tick); clearInterval(clockT); }
      };
    }
  };

  /* =================== LIVE BIDS (shared GreyBidFloor) =================== */
  function floorFallback(host) {   // only if site/shared/bid-floor.js failed to load: a plain feed of recent wins
    function draw() { host.innerHTML = '<p class="note" style="margin-bottom:20px">' + I('info') + '<span>Live board module not loaded; showing the latest wins.</span></p><div class="grid g-3">' + G.wins.feed({ limit: 12 }).map(function (w, i) { return winCard(w, i); }).join('') + '</div>'; A.observe(host); }
    draw(); G.wins.startLive();
    var off = G.on('wins:new', function () { if (host.isConnected) draw(); });
    return { destroy: function () { G.wins.stopLive(); if (typeof off === 'function') off(); } };
  }
  P['bids-won'] = {
    title: 'Live bids',
    render: function () {
      return hero('<span class="livedot" aria-hidden="true"></span>Live bids', 'Won<br>right now', 'Every bid that closes on The Grey: the vendor who won it, the items, the total and what the buyer saved. Never the buyer.') +
        '<section style="padding-bottom:clamp(72px,9vw,136px)"><div class="wrap">' +
        '<div class="floorhost" id="floorhost"></div>' +
        '<div class="panel-dark bidpromo" style="grid-template-columns:1fr auto;margin-top:56px" data-rv><div><h2 class="d-m">Your turn.</h2><p class="lede" style="color:var(--on-dark-2);margin-top:12px">Send your list out. Every vendor who stocks all of it has 24 hours to beat the listed prices; you never name one.</p></div><div class="bidpromo__cta" style="margin:0"><a class="btn btn--light" href="#/bidding">Start a bid</a><a class="btn btn--ghost-dark" href="#/vendor-desk" data-luca="nav:vendor-desk">See what vendors see</a></div></div>' +
        '</div></section>';
    },
    mount: function (el) {
      var host = el.querySelector('#floorhost'), inst = null;
      try { inst = window.GreyBidFloor && GreyBidFloor.mount ? GreyBidFloor.mount(host, { theme: 'a', head: false }) : floorFallback(host); } catch (e) { console.error(e); inst = floorFallback(host); }
      return { destroy: function () { if (inst && inst.destroy) inst.destroy(); } };
    }
  };

  /* =================== VENDOR DESK (shared GreyVendorDesk) =================== */
  P['vendor-desk'] = {
    title: 'Vendor desk',
    render: function () {
      return hero('Vendor desk · demo', 'What vendors<br>see', 'Step into a verified vendor’s seat. Buyers’ bid requests land here; answer with your own offer, at or under your listed prices. What you send lands in the buyer’s bid room.') +
        '<section style="padding-bottom:clamp(72px,9vw,136px)"><div class="wrap"><div class="deskhost" id="deskhost"></div>' +
        '<div class="deskfoot"><a class="linkbtn" href="#/bidding">' + I('arrowL', 'i--sm') + 'Back to the buyer’s side</a><a class="linkbtn" href="#/bids-won" data-luca="nav:bids-won">Live bids ' + I('arrow', 'i--sm') + '</a></div></div></section>';
    },
    mount: function (el, p) {
      var host = el.querySelector('#deskhost'), inst = null;
      try {
        if (window.GreyVendorDesk && GreyVendorDesk.mount) { inst = GreyVendorDesk.mount(host, { theme: 'a' }); if (p && p.id && inst && inst.select) inst.select(p.id); }
        else host.innerHTML = A.empty('The Vendor Desk is on its way', 'This part of the preview hasn’t loaded. Reload the page in a moment.', '<a class="btn btn--dark btn--sm" href="#/bidding">Go to bidding</a>');
      } catch (e) { console.error(e); }
      return { destroy: function () { if (inst && inst.destroy) inst.destroy(); } };
    }
  };

  /* =================== INTELLIGENCE =================== */
  P.intelligence = {
    title: 'Intelligence',
    render: function () {
      var sig = G.data.signals || [];
      var trends = G.data.trends || [];
      var sigHot = sig.reduce(function (m, x, i) { return Math.abs(x.value) > Math.abs(sig[m].value) ? i : m; }, 0);
      var riseHot = trends.reduce(function (m, x, i) { return x.trend > trends[m].trend ? i : m; }, 0);
      return hero('Intelligence · last 30 days', 'The market<br>signals', 'Demand, supply and testing activity across The Grey, with vendor rankings, fast-rising compounds and where buyers are concentrating.') +
        '<section style="padding-bottom:clamp(64px,8vw,120px)"><div class="wrap"><div class="grid g-4" data-luca="signals" data-luca-figure="signals" data-luca-label="' + esc(FIG_SAYS.signals) + '">' + sig.map(function (s, i) {
          var good = s.dir === 'up' || /shipping/i.test(s.label);
          var col = good ? 'var(--green-2)' : 'var(--red)';
          var vals = A.series(s.label, 16, 50, s.dir === 'up' ? 50 * (1 + s.value / 100) : 50 * (1 - s.value / 100), 5);
          return '<article class="sig" data-rv style="--i:' + i + '" data-spot="' + esc(A.spotTokens(i, s.label)) + '"' + (i === sigHot ? ' data-luca-hot' : '') + '><span class="sig__v" style="color:' + (good ? 'var(--green)' : 'var(--red)') + '">' + I(s.dir === 'up' ? 'up' : 'down') + s.value + '%' + (/shipping/i.test(s.label) ? ' <span class="muted" style="font-weight:500;font-size:12.5px">faster</span>' : '') + '</span>' + A.spark(vals, { color: col, label: s.label + ' trend' }) + '<h3>' + esc(s.label) + '</h3><p>' + esc(s.sub) + '</p></article>';
        }).join('') + '</div><p class="micro" style="margin-top:14px;text-transform:none;letter-spacing:.02em">Trend lines are illustrative shapes ending at the published change.</p></div></section>' +

        '<section style="padding-bottom:clamp(64px,8vw,120px)"><div class="wrap" data-luca="rankings" data-luca-figure="rankings" data-luca-label="' + esc(FIG_SAYS.rankings.score) + '">' + A.secHead('Vendor<br>rankings', '<span>The strongest vendors right now. Switch the lens to see who leads on purity, price or paperwork.</span><a class="btn btn--soft btn--sm" href="#/vendors">View all vendors ' + I('arrow', 'i--go') + '</a>') +
        '<div class="rank-tools"><div class="seg" role="group" aria-label="Rank by" id="rkby"><button type="button" data-by="score" aria-pressed="true">Grey Score</button><button type="button" data-by="purity" aria-pressed="false">Purity</button><button type="button" data-by="price" aria-pressed="false">Lowest $/mg</button><button type="button" data-by="coas" aria-pressed="false">Most COAs</button></div><span class="micro">Top 10 of ' + G.vendors().length + '</span></div>' +
        '<div class="ranks" id="ranks"></div></div></section>' +

        '<section style="padding-bottom:clamp(64px,8vw,120px)"><div class="wrap" data-luca="rising" data-luca-figure="rising" data-luca-label="' + esc(FIG_SAYS.rising) + '">' + A.secHead('Fast rising<br>compounds', '<span>Where buyer interest is climbing fastest this month.</span>') +
        '<div class="grid g-4">' + trends.map(function (t, i) {
          var c = G.compound(t.compound), s = A.cstats(c);
          return '<article class="rise" data-luca="compound:' + c.slug + '" data-rv style="--i:' + i + '" data-spot="' + esc(A.spotTokens(c.slug, c.name)) + '"' + (i === riseHot ? ' data-luca-hot' : '') + '><span class="sig__v" style="color:var(--green)">' + I('up') + t.trend + '%</span><span class="micro" style="margin-top:8px">Trend score</span><h3><a href="#/compound/' + c.slug + '">' + esc(c.name) + '</a></h3><p>' + esc(c.description) + '</p>' +
            A.spark(A.series(c.slug, 14, 40, 40 * (1 + t.trend / 100), 3), { color: 'var(--green-2)', label: c.name + ' interest trend' }) +
            '<div class="rise__f"><span>from <b>' + F.mg(s.min) + '</b></span><span class="muted">' + s.vendors + ' vendors</span></div></article>';
        }).join('') + '</div></div></section>' +

        '<section style="padding-bottom:clamp(72px,9vw,136px)"><div class="wrap">' + A.secHead('Market<br>heat map', '<span>Where buyer activity is concentrating right now, mapped by region. Hover or tap a hotspot.</span><div class="seg" role="group" aria-label="Map metric" id="hmetric"><button type="button" data-m="activity" aria-pressed="true">Activity</button><button type="button" data-m="bids" aria-pressed="false">Bids won</button><button type="button" data-m="vendors" aria-pressed="false">Vendors</button></div>') +
        '<div class="heat"><div><div class="map" id="map" data-luca="heatmap" data-luca-figure="heatmap" data-luca-label="' + esc(FIG_SAYS.heatmap.activity) + '" data-rv></div><div id="csel" class="csel" aria-live="polite"></div></div><div class="clist" id="clist" role="list" aria-label="Regions ranked"></div></div>' +
        '</div></section>';
    },
    mount: function (el) {
      var by = 'score';
      function ranks() {
        var vs = G.vendors().slice();
        if (by === 'score') vs = G.rankedVendors('score');
        if (by === 'purity') vs.sort(function (a, b) { return (b.avg_purity || 0) - (a.avg_purity || 0); });
        if (by === 'price') vs.sort(function (a, b) { return (a.min_price_mg || 99) - (b.min_price_mg || 99); });
        if (by === 'coas') vs.sort(function (a, b) { return b.coa_count - a.coa_count || b.grey_score - a.grey_score; });
        var box = el.querySelector('#ranks');
        A.flip(box, function () {
          var old = {}; Array.prototype.slice.call(box.children).forEach(function (k) { old[k.dataset.key] = k; });
          box.innerHTML = '';
          vs.slice(0, 10).forEach(function (v, i) {
            var m = by === 'purity' ? ['Avg purity', F.pct(v.avg_purity, 2)] : by === 'price' ? ['Lowest $/mg', F.usd(v.min_price_mg)] : by === 'coas' ? ['COAs', v.coa_count] : ['On time', v.on_time_pct + '%'];
            var d = document.createElement('article'); d.className = 'rk'; d.dataset.key = v.slug; d.setAttribute('data-luca', 'vendor:' + v.slug);
            d.setAttribute('data-spot', A.spotTokens(v.slug, v.name)); if (i === 0) d.setAttribute('data-luca-hot', '');
            d.innerHTML = '<span class="rk__n">#' + String(i + 1).padStart(2, '0') + '</span><div class="rk__top">' + A.avatar(v) + A.ring(v.grey_score, 'sm') + '</div><h3><a href="#/vendor/' + v.slug + '">' + esc(v.name) + '</a></h3><p>' + esc(v.region) + (v.ships_worldwide ? ' · worldwide' : '') + '</p>' +
              '<div class="rk__m"><div><small>' + m[0] + '</small><b>' + m[1] + '</b></div><div style="text-align:right"><small>Score</small><b>' + F.score(v.grey_score) + '</b></div></div>';
            box.appendChild(d);
          });
        });
        A.observe(box);
        var rw = el.querySelector('[data-luca="rankings"]'); if (rw) rw.setAttribute('data-luca-label', FIG_SAYS.rankings[by] || FIG_SAYS.rankings.score);
      }
      el.querySelector('#rkby').addEventListener('click', function (e) { var b = e.target.closest('[data-by]'); if (!b) return; by = b.dataset.by; el.querySelectorAll('#rkby button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); ranks(); });
      ranks();
      // heat map
      var heat = (G.data.heat || []).slice(), metric = 'activity';
      var map = A.map(el.querySelector('#map'), { metric: metric, onSelect: function (h, pinned) { mark(h && h.code); if (pinned) detail(h); } });
      function list() {
        var M = map.metrics[metric], mx = Math.max.apply(null, heat.map(M.get));
        var rows = heat.slice().sort(function (a, b) { return M.get(b) - M.get(a); });
        el.querySelector('#clist').innerHTML = '<span class="micro" style="padding:4px 10px 8px">' + esc(M.label) + '</span>' + rows.map(function (h, i) { return '<button type="button" role="listitem" data-code="' + h.code + '"><span class="n">' + String(i + 1).padStart(2, '0') + '</span><span class="nm">' + esc(h.country) + '</span><span class="b"><i style="--w:' + Math.round(M.get(h) / mx * 100) + '%"></i></span><span class="v">' + M.fmt(h).replace(' / 100', '') + '</span></button>'; }).join('');
      }
      function mark(code) { el.querySelectorAll('#clist button').forEach(function (b) { b.classList.toggle('is-on', b.dataset.code === code); }); }
      function detail(h) {
        var box = el.querySelector('#csel'); if (!h) { box.innerHTML = ''; return; }
        var vs = G.vendors().filter(function (v) { return v.region === h.country; });
        var ship = G.shipsTo(h.country).length;
        var asks = (G.data.recent_bids || []).filter(function (b) { return b.buyer_country === h.country; });
        box.innerHTML = '<div class="csel__in"><div class="csel__h"><span class="micro">Selected region · illustrative</span><h3>' + esc(h.country) + '</h3></div>' +
          '<dl class="csel__m"><div><dt>Activity</dt><dd>' + Math.round(h.activity * 100) + '<small>/100</small></dd></div><div><dt>Bids won · 30d</dt><dd>' + h.bids_won + '</dd></div><div><dt>Vendors based here</dt><dd>' + vs.length + '</dd></div><div><dt>Vendors shipping here</dt><dd>' + ship + '</dd></div></dl>' +
          '<div class="csel__f"><span class="muted">' + (asks.length ? 'Recently requested: ' + esc(asks.slice(0, 2).map(function (b) { return b.title; }).join(', ')) : 'No public bid requests from here this month') + '</span><span class="chipset">' + (vs.length ? '<a class="btn btn--dark btn--xs" href="#/vendors?region=' + encodeURIComponent(h.country) + '">Vendors in ' + esc(h.country) + '</a>' : '') + '<button type="button" class="btn btn--soft btn--xs" data-luca-ask="Which vendors ship to ' + esc(h.country) + '?">' + I('sparkle', 'i--sm') + 'Who ships here?</button></span></div></div>';
      }
      el.querySelector('#clist').addEventListener('pointerover', function (e) { var b = e.target.closest('[data-code]'); if (b) map.hover(b.dataset.code); });
      el.querySelector('#clist').addEventListener('pointerleave', function () { map.hover(null); });
      el.querySelector('#clist').addEventListener('click', function (e) { var b = e.target.closest('[data-code]'); if (b) { map.select(b.dataset.code); detail(heat.filter(function (h) { return h.code === b.dataset.code; })[0]); } });
      el.querySelector('#hmetric').addEventListener('click', function (e) { var b = e.target.closest('[data-m]'); if (!b) return; metric = b.dataset.m; el.querySelectorAll('#hmetric button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); map.setMetric(metric); list(); el.querySelector('#map').setAttribute('data-luca-label', FIG_SAYS.heatmap[metric]); });
      list(); detail(heat.slice().sort(function (a, b) { return b.activity - a.activity; })[0]); mark((heat.slice().sort(function (a, b) { return b.activity - a.activity; })[0] || {}).code);
      return {
        destroy: function () { map.destroy(); },
        /* GreyPage.spotlight hook: a lit region pins its tooltip, its row in the list and its detail card */
        spotlight: function (key, id, els) {
          if (key !== 'heatmap') return null;
          var code = els[0] && els[0].getAttribute('data-code'); if (!code) return null;
          map.select(code); detail(heat.filter(function (h) { return h.code === code; })[0]);
          return function () { map.select(null); };
        }
      };
    }
  };
  /* what Luca says when he explains each Intelligence figure (data-luca-label); short, fixed lines so they can be voiced */
  var FIG_SAYS = {
    signals: 'Market signals: what moved in the last 30 days, from searches to fresh COAs.',
    rising: 'Fast-rising compounds: the biggest jumps in buyer interest this month.',
    rankings: {
      score: 'Vendor rankings by Grey Score, 0 to 10. Higher means stronger testing evidence.',
      purity: 'Vendor rankings by average COA purity. Higher is purer.',
      price: 'Vendor rankings by lowest price per milligram, cheapest first.',
      coas: 'Vendor rankings by lab reports on file. More COAs, more evidence.'
    },
    heatmap: {
      activity: 'The heat map shows where buyers are most active. Darker means busier. Values are illustrative.',
      bids: 'The heat map shows where bids were won in the last 30 days. Darker means more. Values are illustrative.',
      vendors: 'The heat map shows where vendors are based. Darker means more vendors. Values are illustrative.'
    }
  };

  /* =================== PRICING =================== */
  P.pricing = {
    title: 'Vendor pricing',
    render: function () {
      var plan = (G.data.meta && G.data.meta.vendor_plan) || { monthly: 2000, commission_pct: 15 };
      return '<section class="page-hero"><div class="wrap"><div class="page-hero__row"><div><span class="eyebrow" data-rv>For vendors</span><h1 class="d-xl" style="margin-top:16px" data-rv>Grow your<br>vendor presence</h1></div>' +
        '<p class="page-hero__side" style="font-size:16px" data-rv>One plan. A flat monthly fee for a verified presence, and a commission only when a buyer accepts your bid.</p></div></div></section>' +
        '<section style="padding-bottom:clamp(64px,8vw,110px)"><div class="wrap"><div class="plan">' +
        '<div class="plancard panel-dark" data-rv><img class="plancard__img" src="img/missing-standard-img.webp" alt="" aria-hidden="true" data-depth=".3">' +
        '<div class="plancard__name">' + I('shield') + 'The Grey Vendor plan</div><p style="color:var(--on-dark-2);margin-top:6px">For verified research-peptide vendors of every size</p>' +
        '<div class="price"><b>$' + plan.monthly.toLocaleString('en-US') + '</b><span>per month</span></div>' +
        '<div class="plus"><b>+' + plan.commission_pct + '%</b><span>commission on closed bids only.<br>No listing fees, no per-COA fees, no setup fee.</span></div>' +
        '<ul class="feats">' + ['Verified profile and Grey Score', 'Unlimited listings and COAs', 'Bid requests matched to your stock', 'Side-by-side placement on every compound', 'Buyer-demand heat map and signals', 'Priority COA review', 'Dedicated vendor support'].map(function (f) { return '<li>' + I('checkc') + f + '</li>'; }).join('') + '</ul>' +
        '<p class="plancard__neutral">' + I('shield', 'i--sm') + '<span><b>Luca stays neutral.</b> He ranks vendors on evidence. No vendor can pay for his recommendation.</span></p>' +
        '<div class="bidpromo__cta"><a class="btn btn--light" href="#/apply">Apply as vendor ' + I('arrow', 'i--go') + '</a><a class="btn btn--ghost-dark" href="#/about?s=verify">How we verify</a></div></div>' +
        '<div class="calc" data-rv style="--i:1"><span class="eyebrow">' + I('chart', 'i--sm') + 'Cost calculator</span><h2 class="d-s" style="margin-top:14px">What you’d pay</h2><p class="muted" style="font-size:14px;margin-top:8px">Drag to your expected monthly value of accepted bids.</p>' +
        '<div class="calc__v"><span class="micro">Closed bids / month</span><b id="cv">$20,000</b></div><input class="range" id="cr" type="range" min="0" max="150000" step="2500" value="20000" aria-label="Closed bids per month in US dollars">' +
        '<div class="calc__out"><div><small>Monthly fee</small><b>$' + plan.monthly.toLocaleString('en-US') + '</b></div><div><small>Commission</small><b id="cc">$3,000</b></div><div><small>Total</small><b id="ct">$5,000</b></div></div>' +
        '<div class="calc__presets" role="group" aria-label="Example volumes">' + [[10000, 'Starter'], [40000, 'Growing'], [100000, 'Scale']].map(function (x) { return '<button type="button" class="pick" data-preset="' + x[0] + '">' + x[1] + ' · ' + F.usd0(x[0]) + '</button>'; }).join('') + '</div>' +
        '<div class="calc__bar" aria-hidden="true"><i class="b1" id="cb1"></i><i class="b2" id="cb2"></i></div><div class="calc__key"><span><i style="background:var(--ink)"></i>Plan</span><span><i style="background:var(--green-2)"></i>Commission</span><span id="ceff" style="margin-left:auto"></span></div>' +
        '<p class="note" style="margin-top:auto">' + I('info') + '<span>Illustrative. Commission applies only to bids a buyer accepts on The Grey; direct listing orders and declined bids carry none.</span></p></div>' +
        '</div></div></section>' +
        '<section style="padding-bottom:clamp(64px,8vw,110px)"><div class="wrap">' + A.secHead('What vendors<br>get', '<span>Everything you need to be found, trusted and chosen.</span>') +
        '<div class="gets">' + [['target', 'Matched demand', 'Bid requests arrive only when you stock every item on the list. No tyre-kickers.'], ['shield', 'Trust you can show', 'A Grey Score built from your COAs, freshness, lab diversity and fulfilment.'], ['chart', 'Market intelligence', 'See which compounds are rising and where buyers are concentrating.'], ['coa', 'COA library', 'Every lot report on your profile and on each listing, searchable by buyers.'], ['sparkle', 'Luca ranks on evidence', 'Our AI shopper recommends vendors on testing, price and fulfilment. No vendor can pay for his recommendation; better testing wins more.'], ['globe', 'Global reach', 'Buyers from ' + G.data.heat.length + ' countries, with shipping filters that route the right buyers to you.']].map(function (x, i) { return '<div data-rv style="--i:' + (i % 3) + '"><span class="ico">' + I(x[0]) + '</span><h3>' + x[1] + '</h3><p>' + x[2] + '</p></div>'; }).join('') + '</div></div></section>' +
        '<section style="padding-bottom:clamp(72px,9vw,136px)"><div class="wrap qa"><h2 class="d-m" data-rv>Vendor<br>questions</h2><div class="faq" data-rv>' +
        '<details open><summary>What counts as a closed bid?<span class="pm"></span></summary><p>A bid you submitted that the buyer accepts on The Grey. The 15% commission is calculated on that bid’s total.</p></details>' +
        '<details><summary>Is there a contract term?<span class="pm"></span></summary><p>Monthly. Your profile, listings and COA history stay on file if you pause.</p></details>' +
        '<details><summary>What do I need to apply?<span class="pm"></span></summary><p>Company details, the compounds you list, the labs you test with, and a commitment to post a COA for every lot. All products must be sold for laboratory research use only.</p></details>' +
        '<details><summary>How long does verification take?<span class="pm"></span></summary><p>Typically a few business days after we receive your documents and first COAs.</p></details>' +
        '</div></div></section>';
    },
    mount: function (el) {
      var r = el.querySelector('#cr'), plan = (G.data.meta && G.data.meta.vendor_plan) || { monthly: 2000, commission_pct: 15 };
      function upd() {
        var v = +r.value, c = v * plan.commission_pct / 100, t = plan.monthly + c;
        r.style.setProperty('--p', (v / +r.max * 100) + '%');
        el.querySelector('#cv').textContent = F.usd0(v); el.querySelector('#cc').textContent = F.usd0(c); el.querySelector('#ct').textContent = F.usd0(t);
        el.querySelector('#cb1').style.width = (plan.monthly / t * 100) + '%'; el.querySelector('#cb2').style.width = (c / t * 100) + '%';
        el.querySelector('#ceff').textContent = v ? 'Effective rate ' + (t / v * 100).toFixed(1) + '% of closed bids' : 'Plan fee only';
        el.querySelectorAll('[data-preset]').forEach(function (p) { p.setAttribute('aria-pressed', +p.dataset.preset === v ? 'true' : 'false'); });
      }
      r.addEventListener('input', upd);
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-preset]'); if (!b) return;
        var from = +r.value, to = +b.dataset.preset, t0 = performance.now();
        if (A.reduced) { r.value = to; upd(); return; }
        (function step(t) { var k = Math.min(1, (t - t0) / 500), e2 = 1 - Math.pow(1 - k, 3); r.value = Math.round((from + (to - from) * e2) / 2500) * 2500; upd(); if (k < 1) requestAnimationFrame(step); else { r.value = to; upd(); } })(t0);
      });
      upd();
    }
  };

  /* =================== APPLY (demo, sends nothing) =================== */
  P.apply = {
    title: 'Apply as vendor',
    render: function () {
      return hero('Vendor application · demo', 'Apply as<br>a vendor', 'Four short steps. In this preview nothing is sent or stored; it shows the flow a vendor would go through.') +
        '<section style="padding-bottom:clamp(72px,9vw,136px)"><div class="wrap"><div class="apply"><nav class="stepper" id="stepper" aria-label="Application steps"></nav><div class="formcard" id="appform"></div></div></div></section>';
    },
    mount: function (el) {
      var steps = [['Company', 'Who you are'], ['Catalog', 'What you list'], ['Testing', 'COAs and standards'], ['Review', 'Plan and submit']];
      var s = 0, done = false, d = { company: '', website: '', region: '', founded: '', contact: '', email: '', compounds: [], skus: '', sizes: ['10mg'], labs: [], coaEvery: 'yes', att: {} };
      var regions = G.countries();
      var labs = G.data.coas.map(function (c) { return c.lab; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort();
      var ATT = [['ruo', 'We sell for laboratory research use only.'], ['label', 'Products are labelled “not for human or veterinary use”.'], ['lot', 'We will post a third-party COA for every lot we list.'], ['std', 'We accept The Grey’s vendor standards and verification.']];
      var stepper = el.querySelector('#stepper'), form = el.querySelector('#appform');
      function nav() { stepper.innerHTML = steps.map(function (x, i) { return '<button type="button" data-step="' + i + '" data-luca-noclick' + (i === s && !done ? ' aria-current="step"' : '') + ' class="' + (i < s || done ? 'is-done' : '') + '"' + (i > s && !done ? ' disabled' : '') + '><span class="n">' + (i < s || done ? I('check', 'i--sm') : i + 1) + '</span><span><b>' + x[0] + '</b><small>' + x[1] + '</small></span></button>'; }).join(''); }
      function f(name, label, type, attrs, full) { return '<label class="field' + (full ? ' full' : '') + '"><span>' + label + '</span><input class="inp" name="' + name + '" type="' + (type || 'text') + '" value="' + esc(d[name] || '') + '" ' + (attrs || '') + ' data-luca-noclick></label>'; }
      function body() {
        if (done) return '<div class="success"><div class="success__mark">' + I('check') + '</div><h2 class="d-m">Application ready</h2><p class="lede" style="margin:16px auto 0;text-align:center">In the live product this goes to The Grey’s verification team. In this preview <b>nothing was sent or stored</b>.</p><div class="hero__cta" style="justify-content:center"><a class="btn btn--dark" href="#/pricing">Back to pricing</a><a class="btn btn--line" href="#/about?s=verify">How we verify</a></div></div>';
        if (s === 0) return '<span class="micro">Step 1 of 4</span><h2 class="d-s" style="margin-top:8px">Company details</h2><div class="formgrid">' + f('company', 'Company name *', 'text', 'autocomplete="organization" required', true) + f('website', 'Website', 'url', 'placeholder="https://" autocomplete="url"') +
          '<label class="field"><span>Ships from *</span><select class="sel" name="region" required><option value="">Choose a region</option>' + regions.map(function (r) { return '<option' + (d.region === r ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select></label>' +
          f('contact', 'Contact name *', 'text', 'autocomplete="name" required') + f('email', 'Work email *', 'email', 'autocomplete="email" required') + '</div><div class="err" id="err" role="alert" style="margin-top:12px"></div>';
        if (s === 1) return '<span class="micro">Step 2 of 4</span><h2 class="d-s" style="margin-top:8px">Your catalog</h2><p class="muted" style="margin-top:8px;font-size:14px">Pick the compounds you list today. You can add more after verification.</p>' +
          '<div class="picks" style="margin-top:18px" role="group" aria-label="Compounds you list">' + G.compounds().map(function (c) { return '<button type="button" class="pick" data-pick="compounds" data-v="' + esc(c.name) + '" aria-pressed="' + (d.compounds.indexOf(c.name) >= 0) + '">' + esc(c.name) + '</button>'; }).join('') + '</div>' +
          '<div class="formgrid"><label class="field"><span>Number of SKUs</span><select class="sel" name="skus">' + ['', '1–10', '11–30', '31–60', '60+'].map(function (o) { return '<option value="' + o + '"' + (d.skus === o ? ' selected' : '') + '>' + (o || 'Choose') + '</option>'; }).join('') + '</select></label>' +
          '<div class="field"><span>Vial sizes</span><div class="picks">' + ['5mg', '10mg'].map(function (z) { return '<button type="button" class="pick" data-pick="sizes" data-v="' + z + '" aria-pressed="' + (d.sizes.indexOf(z) >= 0) + '">' + z + '</button>'; }).join('') + '</div></div></div><div class="err" id="err" role="alert" style="margin-top:12px"></div>';
        if (s === 2) return '<span class="micro">Step 3 of 4</span><h2 class="d-s" style="margin-top:8px">Testing &amp; standards</h2>' +
          '<div class="field" style="margin-top:20px"><span>Labs you test with</span><div class="picks">' + labs.map(function (l) { return '<button type="button" class="pick" data-pick="labs" data-v="' + esc(l) + '" aria-pressed="' + (d.labs.indexOf(l) >= 0) + '">' + I('flask', 'i--sm') + esc(l) + '</button>'; }).join('') + '</div></div>' +
          '<div class="attest" style="margin-top:24px" data-luca-noclick>' + ATT.map(function (a) { return '<label class="check"><input type="checkbox" data-att="' + a[0] + '"' + (d.att[a[0]] ? ' checked' : '') + '><span>' + a[1] + '</span></label>'; }).join('') + '</div><div class="err" id="err" role="alert" style="margin-top:12px"></div>';
        var plan = (G.data.meta && G.data.meta.vendor_plan) || { monthly: 2000, commission_pct: 15 };
        return '<span class="micro">Step 4 of 4</span><h2 class="d-s" style="margin-top:8px">Review &amp; plan</h2>' +
          '<div class="note" style="margin-top:18px">' + I('shield') + '<span><b>The Grey Vendor plan:</b> $' + plan.monthly.toLocaleString('en-US') + '/month + ' + plan.commission_pct + '% commission on closed bids. Billing starts only after verification.</span></div>' +
          '<dl class="review">' + [['Company', d.company], ['Website', d.website || '—'], ['Ships from', d.region], ['Contact', d.contact + ' · ' + d.email], ['Compounds', d.compounds.join(', ')], ['SKUs · sizes', (d.skus || '—') + ' · ' + d.sizes.join(', ')], ['Labs', d.labs.join(', ') || '—'], ['Standards', 'All four accepted']].map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>';
      }
      function draw() {
        nav();
        form.innerHTML = body() + (done ? '' : '<div class="formnav" data-luca-avoid><button type="button" class="btn btn--soft btn--sm" data-nav="back" aria-label="Back"' + (s === 0 ? ' disabled' : '') + '>' + I('arrowL', 'i--sm') + '<span class="formnav__t">Back</span></button><button type="button" class="btn btn--dark btn--sm" data-nav="next" data-luca-noclick' + (s === 3 ? ' aria-label="Submit application (demo)"><span>Submit<span class="formnav__x"> application</span> (demo)</span>' : '>Continue') + I('arrow', 'i--go') + '</button></div>');
        form.classList.remove('view-anim'); void form.offsetWidth; form.classList.add('view-anim');
      }
      function collect() { form.querySelectorAll('[name]').forEach(function (i) { d[i.name] = i.value.trim(); }); form.querySelectorAll('[data-att]').forEach(function (c) { d.att[c.dataset.att] = c.checked; }); }
      function valid() {
        var err = form.querySelector('#err'), bad = [];
        form.querySelectorAll('.is-bad').forEach(function (x) { x.classList.remove('is-bad'); });
        if (s === 0) { ['company', 'region', 'contact'].forEach(function (k) { if (!d[k]) bad.push(k); }); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) bad.push('email'); }
        if (s === 1 && !d.compounds.length) { err.textContent = 'Pick at least one compound.'; return false; }
        if (s === 2 && ATT.some(function (a) { return !d.att[a[0]]; })) { err.textContent = 'All four standards are required to list on The Grey.'; return false; }
        if (bad.length) { bad.forEach(function (k) { var i = form.querySelector('[name="' + k + '"]'); if (i) i.classList.add('is-bad'); }); err.textContent = 'Please complete the highlighted fields.'; var first = form.querySelector('.is-bad'); if (first) first.focus(); return false; }
        return true;
      }
      el.addEventListener('click', function (e) {
        var pk = e.target.closest('[data-pick]');
        if (pk) { var arr = d[pk.dataset.pick], v = pk.dataset.v, i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); pk.setAttribute('aria-pressed', i < 0); return; }
        var n = e.target.closest('[data-nav]');
        if (n) { collect(); if (n.dataset.nav === 'back') { s = Math.max(0, s - 1); draw(); return; } if (!valid()) return; if (s === 3) { done = true; G.toast('Demo application complete. Nothing was sent.'); } else s++; draw(); form.scrollIntoView({ behavior: A.reduced ? 'auto' : 'smooth', block: 'start' }); return; }
        var st = e.target.closest('[data-step]');
        if (st && !st.disabled && !done) { collect(); s = +st.dataset.step; draw(); }
      });
      draw();
    }
  };

  /* =================== CART =================== */
  P.cart = {
    title: 'Cart',
    render: function () { return hero('Multi-vendor cart', 'Your cart', 'Grouped by vendor. Each vendor ships and invoices separately. Or send the whole cart out to bid: every vendor who stocks all of it gets 24 hours to beat these prices.') + '<section style="padding-bottom:clamp(72px,9vw,136px)"><div class="wrap" id="cartbox"></div></section>'; },
    mount: function (el) {
      function draw() {
        var groups = G.cart.byVendor(), box = el.querySelector('#cartbox');
        if (!groups.length) { box.innerHTML = A.empty('Your cart is empty', 'Add listings from any vendor or compound page. Buying wholesale? Build a Bid List and let vendors compete.', '<a class="btn btn--dark btn--sm" href="#/compounds">Browse compounds</a><a class="btn btn--soft btn--sm" href="#/bidding">Start a Bid List</a>'); A.observe(box); return; }
        box.innerHTML = '<div class="cartpage"><div>' + groups.map(A.cartGroup).join('') + '</div>' + A.cartSummary(true) + '</div>';
        A.observe(box);
      }
      draw();
      return { on: { 'cart:change': draw } };
    }
  };
  A.cartGroup = function (g) {
    var v = g.vendor;
    return '<div class="vgroup" data-luca="vendor:' + v.slug + '"><div class="vgroup__h">' + A.avatar(v) + '<div><b><a href="#/vendor/' + v.slug + '">' + esc(v.name) + '</a></b><small>' + esc(v.region) + ' · ' + A.shipDays(v) + ' · accepts ' + esc(A.payShort(v)) + '</small></div>' + A.ring(v.grey_score, 'xs') + '</div>' +
      g.items.map(function (it) {
        var l = it.listing;
        return '<div class="citem" data-luca="listing:' + esc(l.id) + '"><div><b>' + esc(l.compound) + ' <span class="muted" style="font-weight:500">' + esc(l.size) + '</span></b><small>' + F.usd(l.price_vial) + ' / vial · ' + F.mg(l.price_mg) + (l.moq_n > 1 ? ' · MOQ ' + l.moq_n : '') + '</small></div>' +
          '<span class="qty qty--sm" data-qty data-cart="' + esc(l.id) + '"><button type="button" data-act="qty-dec" aria-label="Decrease">' + I('minus', 'i--sm') + '</button><input type="number" min="1" max="9999" value="' + it.qty + '" aria-label="Quantity of ' + esc(l.compound + ' ' + l.size) + '"><button type="button" data-act="qty-inc" aria-label="Increase">' + I('plus', 'i--sm') + '</button></span>' +
          '<span class="sub">' + F.usd(it.subtotal) + '</span><button type="button" class="xbtn" data-act="cart-remove" data-listing="' + esc(l.id) + '" aria-label="Remove ' + esc(l.compound + ' ' + l.size) + '">' + I('close', 'i--sm') + '</button></div>';
      }).join('') +
      '<div class="vgroup__f"><span>Shipping quoted by ' + esc(v.name) + '</span><span>Subtotal <b>' + F.usd(g.subtotal) + '</b></span></div></div>';
  };
  A.cartSummary = function (page) {
    var n = G.cart.count(), groups = G.cart.byVendor().length;
    return '<aside class="panel-dark summary" data-luca="checkout"><span class="eyebrow" style="color:var(--on-dark-2)">Order summary</span><dl><div><dt>Items</dt><dd>' + A.vials(n) + '</dd></div><div><dt>Vendors</dt><dd>' + groups + '</dd></div><div><dt>Shipping</dt><dd>Quoted per vendor</dd></div><div class="tot"><dt>Subtotal</dt><dd>' + F.usd(G.cart.total()) + '</dd></div></dl>' +
      '<div class="summary__acts">' + (page ? '<a class="btn btn--light" href="#/checkout">Continue to checkout ' + I('arrow', 'i--go') + '</a>' : '') + '<button type="button" class="btn btn--ghost-dark btn--sm" data-act="cart-to-bid">' + I('gavel', 'i--sm') + 'Send it out to bid</button>' + (page ? '<button type="button" class="clearall" style="color:var(--on-dark-2);justify-self:center;margin-top:4px" data-act="cart-clear" data-luca-noclick>Empty cart</button>' : '') + '</div>' +
      '<p style="font-size:12px;color:var(--on-dark-2);margin-top:16px;line-height:1.5">No payment is taken in this preview. Payment is arranged with each vendor using the methods they accept.</p></aside>';
  };

  /* =================== CHECKOUT =================== */
  P.checkout = {
    title: 'Checkout',
    render: function () { return hero('Research-use checkout', 'Checkout', 'Buy at listed prices, or send your cart out to bid first. No card details, no payment: this preview places no real order.') + '<section style="padding-bottom:clamp(72px,9vw,136px)"><div class="wrap" id="cobox"></div></section>'; },
    mount: function (el) {
      var d = { org: '', name: '', email: '', country: G.prefs.get('country') || '' , att: {} }, placed = null;
      var ATT = [['lab', 'These products are for laboratory research use only.'], ['human', 'They are not for human or veterinary use, or for diagnostic or therapeutic use.'], ['age', 'I am 21 or older and authorised to purchase for my organisation.'], ['terms', 'I accept the Terms of Service and the Research Use Policy.']];
      function draw() {
        var box = el.querySelector('#cobox');
        if (placed) {
          box.innerHTML = '<div class="formcard success" data-rv><div class="success__mark">' + I('check') + '</div><h2 class="d-m">Demo order placed</h2><p class="lede" style="margin:14px auto 0;text-align:center">One order per vendor. Each vendor confirms payment terms with you directly. Nothing was charged.</p>' +
            '<div class="orders" style="max-width:640px;margin:30px auto 0;text-align:left">' + placed.map(function (o) { return '<div class="ordcard"><div><b>' + esc(o.id) + ' · ' + esc(o.vendorName) + '</b><small>' + o.lines.length + ' ' + (o.lines.length === 1 ? 'line' : 'lines') + ' · ' + F.usd(o.total) + ' · tracking ' + esc(o.tracking) + '</small></div><a class="btn btn--dark btn--xs" href="#/track/' + esc(o.id) + '">Track</a></div>'; }).join('') + '</div>' +
            '<div class="hero__cta" style="justify-content:center"><a class="btn btn--line btn--sm" href="#/compounds">Keep browsing</a></div></div>';
          A.observe(box); return;
        }
        var groups = G.cart.byVendor(), blocked = groups.filter(function (g) { return !ships(g.vendor); });
        if (!groups.length) { box.setAttribute('data-luca', 'checkout'); box.innerHTML = A.empty('Nothing to check out', 'Your cart is empty. Add listings, or post a Bid List to get vendors bidding.', '<a class="btn btn--dark btn--sm" href="#/compounds">Browse compounds</a><a class="btn btn--soft btn--sm" href="#/track">Track an order</a>'); A.observe(box); return; }
        var countries = G.countries();
        box.innerHTML = howBuy(groups) + '<div class="co" id="cobuy"><form class="formcard" id="coform" novalidate onsubmit="return false">' +
          '<div class="co__sec"><h2><span class="n">1</span>Who the research is for</h2><div class="formgrid">' +
          '<label class="field full"><span>Organisation / lab *</span><input class="inp" name="org" autocomplete="organization" value="' + esc(d.org) + '" data-luca-noclick></label>' +
          '<label class="field"><span>Contact name *</span><input class="inp" name="name" autocomplete="name" value="' + esc(d.name) + '" data-luca-noclick></label>' +
          '<label class="field"><span>Email *</span><input class="inp" name="email" type="email" autocomplete="email" value="' + esc(d.email) + '" data-luca-noclick></label>' +
          '<label class="field full"><span>Ship-to country *</span><select class="sel" name="country" data-luca-noclick><option value="">Choose a country</option>' + countries.map(function (c) { return '<option' + (d.country === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '<option' + (d.country === 'Other' ? ' selected' : '') + '>Other</option></select></label></div></div>' +
          '<div class="co__sec"><h2><span class="n">2</span>Research-use attestation</h2><div class="attest" data-luca-noclick>' + ATT.map(function (a) { return '<label class="check"><input type="checkbox" data-att="' + a[0] + '"' + (d.att[a[0]] ? ' checked' : '') + '><span>' + a[1] + '</span></label>'; }).join('') + '</div></div>' +
          '<div class="co__sec"><h2><span class="n">3</span>Review</h2><div style="margin-top:18px">' + groups.map(function (g) {
            var v = g.vendor, ok = ships(v);
            return '<div class="vgroup' + (ok ? '' : ' is-blocked') + '" style="box-shadow:none" data-luca="vendor:' + v.slug + '"><div class="vgroup__h">' + A.avatar(v) + '<div><b>' + esc(v.name) + '</b><small>' + g.items.length + ' ' + (g.items.length === 1 ? 'line' : 'lines') + ' · ' + A.shipDays(v) + ' · ships ' + (v.ships_worldwide ? 'worldwide' : 'within ' + esc(v.region)) + '</small></div><b class="num">' + F.usd(g.subtotal) + '</b></div>' +
              g.items.map(function (it) { return '<div class="citem" style="grid-template-columns:minmax(0,1fr) auto"><div><b>' + esc(it.listing.compound + ' ' + it.listing.size) + '</b><small>× ' + it.qty + ' @ ' + F.usd(it.listing.price_vial) + '</small></div><span class="sub">' + F.usd(it.subtotal) + '</span></div>'; }).join('') +
              (ok ? '' : blockHTML(g)) +
              '<div class="vgroup__f"><span>' + I('card', 'i--sm') + ' Payment arranged with vendor: ' + esc(A.payShort(v)) + '</span></div></div>';
          }).join('') + '</div></div>' +
          '<p class="note" style="margin-top:22px">' + I('lock') + '<span>This preview never asks for card numbers and takes no payment. On The Grey, each vendor confirms payment terms with you after the order.</span></p>' +
          '<div class="err" id="coerr" role="alert" style="margin-top:14px"></div></form>' +
          '<aside class="panel-dark summary" data-luca="checkout"><span class="eyebrow" style="color:var(--on-dark-2)">Order summary</span><dl><div><dt>Items</dt><dd>' + A.vials(G.cart.count()) + '</dd></div><div><dt>Vendors</dt><dd>' + groups.length + ' (' + F.plural(groups.length, 'order') + ')</dd></div><div><dt>Shipping</dt><dd>Quoted per vendor</dd></div><div class="tot"><dt>Subtotal</dt><dd>' + F.usd(G.cart.total()) + '</dd></div></dl>' +
          (blocked.length ? '<p class="summary__block" role="status">' + I('info', 'i--sm') + '<span>' + (blocked.length === 1 ? esc(blocked[0].vendor.name) + ' can’t ship' : blocked.length + ' vendors can’t ship') + ' to ' + esc(shipLabel()) + '. Swap, remove or bid it out to place the order.</span></p>' : '') +
          '<div class="summary__acts" data-luca-avoid><button type="button" class="btn btn--green" data-act="place-order" data-luca-noclick' + (blocked.length ? ' aria-disabled="true" disabled' : '') + '>' + I('check', 'i--sm') + 'Place demo order</button><a class="btn btn--ghost-dark btn--sm" href="#/cart">Edit cart</a></div><p style="font-size:12px;color:var(--on-dark-2);margin-top:16px;line-height:1.5">For laboratory research use only. Products listed have not been approved by the FDA.</p></aside></div>';
        A.observe(box);
        var form = box.querySelector('#coform');
        form.addEventListener('input', function (e) { if (e.target.name) { d[e.target.name] = e.target.value.trim(); e.target.classList.remove('is-bad'); } if (e.target.dataset.att) d.att[e.target.dataset.att] = e.target.checked; });
        form.addEventListener('change', function (e) { if (e.target.name === 'country') { d.country = e.target.value; if (d.country && d.country !== 'Other') G.prefs.set('country', d.country); draw(); } });
      }
      /* Client rule: at checkout the buyer chooses: check out at listed prices, or send it out to bid (Grey.bids.fromCart) */
      var bidErr = null;
      function cartItems() {
        var acc = {}, order = [];
        G.cart.items().forEach(function (it) { var k = it.listing.compound + '|' + it.listing.size; if (!acc[k]) { acc[k] = { compound: it.listing.compound, size: it.listing.size, qty: 0 }; order.push(k); } acc[k].qty += it.qty; });
        return order.map(function (k) { return acc[k]; });
      }
      function blockList(bl) { return '<ul class="hb-block">' + bl.slice().sort(function (a, b) { return a.carriedBy - b.carriedBy; }).map(function (b) { return '<li><span>' + esc(b.item.compound + ' ' + b.item.size) + '</span><span>' + (b.carriedBy ? b.carriedBy + ' carry it' : 'nobody has it in stock') + '</span></li>'; }).join('') + '</ul>'; }
      function howBuy(groups) {
        var m = G.bidList.match(cartItems()), elig = m.vendors.filter(function (x) { return !x.belowFloor; }).length || m.vendors.length;
        var lo = m.vendors.length ? Math.min.apply(null, m.vendors.map(function (x) { return x.total; })) : 0;
        var bl = bidErr || (!m.vendors.length ? m.blocking : null);
        return '<div class="howbuy" data-rv><div class="howbuy__h"><h2 class="d-s">How do you want to buy?</h2><p class="muted">Two ways to finish. Either way, nothing is charged in this preview.</p></div><div class="howbuy__opts">' +
          '<div class="hbopt"><span class="hbopt__n">1</span><h3>Check out at listed prices</h3><p>Buy now from the vendors in your cart: ' + F.plural(groups.length, 'order') + ', one per vendor.</p>' +
          '<div class="hbopt__tot"><b>' + F.usd(G.cart.total()) + '</b><small>listed subtotal · shipping quoted per vendor</small></div>' +
          '<button type="button" class="btn btn--dark btn--sm" data-co="buy" data-luca="checkout.buy" data-luca-avoid>Check out at listed prices ' + I('down', 'i--go') + '</button></div>' +
          '<div class="hbopt hbopt--bid"><span class="hbopt__n">2</span><h3>Send it out to bid</h3><p>Every vendor who stocks all of it gets 24 hours to beat these prices. You never name a price; accept any offer the moment it lands.</p>' +
          (bl ? '<div class="hbopt__warn" role="alert"><b>No single vendor stocks all of it.</b> Swap or remove the item with the fewest carriers, or check out at listed prices.' + blockList(bl) + '</div>' :
            '<div class="hbopt__tot"><b>' + F.plural(elig, 'vendor') + '</b><small>stock all of it · lowest listed ' + F.usd(lo) + ' before shipping</small></div>') +
          '<button type="button" class="btn btn--green btn--sm" data-co="bid" data-luca="checkout.bid" data-luca-avoid' + (bl ? ' aria-disabled="true"' : '') + '>' + I('gavel', 'i--sm') + 'Send it out to bid</button></div>' +
          '</div></div>';
      }
      /* A-01: a vendor group must ship to the chosen country before the order can be placed */
      function ships(v) { if (!d.country) return true; if (d.country === 'Other') return !!v.ships_worldwide; return !!v.ships_worldwide || v.region === d.country; }
      function shipLabel() { return d.country === 'Other' ? 'your country' : d.country; }
      function altFor(l) {
        return G.listings({ compound: l.compound, size: l.size, inStock: true, sort: 'price' }).filter(function (x) { var xv = G.vendor(x.vendor_slug); return xv && x.vendor_slug !== l.vendor_slug && ships(xv) && xv.grey_score >= G.SCORE_FLOOR; })[0] || null;
      }
      function blockHTML(g) {
        var v = g.vendor, c0 = G.compound(g.items[0].listing.compound);
        var alts = g.items.map(function (it) { var a = altFor(it.listing); return a ? '<div class="shipblock__alt"><span><b>' + esc(it.listing.compound + ' ' + it.listing.size) + '</b> · ' + esc(a.vendor) + ' ships to ' + esc(shipLabel()) + ' at ' + F.mg(a.price_mg) + ' <span class="muted">(' + F.usd(a.price_vial) + '/vial' + (a.moq_n > 1 ? ' · min ' + a.moq_n : '') + ')</span></span><button type="button" class="btn btn--dark btn--xs" data-swap="' + esc(it.listing.id) + '" data-to="' + esc(a.id) + '">Swap</button></div>' : ''; }).join('');
        return '<div class="shipblock" role="alert"><p class="shipblock__msg">' + I('info', 'i--sm') + '<span><b>' + esc(v.name) + ' ships within ' + esc(v.region) + ' only.</b> It can’t deliver to ' + esc(shipLabel()) + ', so this part of the order can’t be placed.</span></p>' + alts +
          '<div class="shipblock__acts">' + (c0 && d.country !== 'Other' ? '<a class="btn btn--soft btn--xs" href="#/compound/' + c0.slug + '?to=' + encodeURIComponent(d.country) + '">' + I('globe', 'i--sm') + 'Find a vendor that ships to ' + esc(d.country) + '</a>' : '') +
          '<button type="button" class="btn btn--soft btn--xs" data-tobid="' + esc(v.slug) + '">' + I('gavel', 'i--sm') + 'Turn into a bid</button><button type="button" class="btn btn--soft btn--xs" data-rmgroup="' + esc(v.slug) + '">' + I('close', 'i--sm') + 'Remove</button></div></div>';
      }
      el.addEventListener('click', function (e) {
        var co = e.target.closest('[data-co]');
        if (co && co.dataset.co === 'buy') { var f = el.querySelector('#cobuy'); if (f) f.scrollIntoView({ behavior: A.reduced ? 'auto' : 'smooth', block: 'start' }); var o = el.querySelector('#coform [name="org"]'); if (o) setTimeout(function () { try { o.focus({ preventScroll: true }); } catch (x) { /* old browsers */ } }, A.reduced ? 0 : 500); return; }
        if (co && co.dataset.co === 'bid') { var r = A.cartToBid({ quiet: true }); if (!r.ok) { bidErr = r.blocking || []; draw(); var w = el.querySelector('.hbopt__warn'); if (w) w.scrollIntoView({ behavior: A.reduced ? 'auto' : 'smooth', block: 'center' }); } return; }
        var sw = e.target.closest('[data-swap]');
        if (sw) {
          var from = G.cart.items().filter(function (it) { return it.listing.id === sw.dataset.swap; })[0], to = G.listing(sw.dataset.to);
          if (from && to) { G.cart.remove(from.listing.id); G.cart.add(to.id, from.qty); G.toast('Swapped to ' + to.vendor + ' · ships to ' + shipLabel()); }
          return;
        }
        var rg = e.target.closest('[data-rmgroup]');
        if (rg) { var gone = G.cart.items().filter(function (it) { return it.vendor.slug === rg.dataset.rmgroup; }); gone.forEach(function (it) { G.cart.remove(it.listing.id); }); G.toast('Removed ' + F.plural(gone.length, 'line') + ' from your cart'); return; }
        var tb = e.target.closest('[data-tobid]');
        if (tb) {
          var mv = G.cart.items().filter(function (it) { return it.vendor.slug === tb.dataset.tobid; });
          mv.forEach(function (it) { G.bidList.add({ compound: it.listing.compound, size: it.listing.size, qty: it.qty }); });
          mv.forEach(function (it) { G.cart.remove(it.listing.id); });
          G.toast('Moved to your Bid List · ' + F.plural(G.bidList.count(), 'item')); if (window.GreyPage) window.GreyPage.openBidList(); return;
        }
        if (!e.target.closest('[data-act="place-order"]')) return;
        var form = el.querySelector('#coform'), err = el.querySelector('#coerr'), bad = [];
        form.querySelectorAll('[name]').forEach(function (i) { d[i.name] = i.value.trim(); });
        form.querySelectorAll('[data-att]').forEach(function (c) { d.att[c.dataset.att] = c.checked; });
        ['org', 'name', 'country'].forEach(function (k) { if (!d[k]) bad.push(k); });
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) bad.push('email');
        bad.forEach(function (k) { var i = form.querySelector('[name="' + k + '"]'); if (i) i.classList.add('is-bad'); });
        var missingAtt = ATT.filter(function (a) { return !d.att[a[0]]; }).length;
        if (bad.length || missingAtt) { err.textContent = bad.length ? 'Please complete the highlighted fields' + (missingAtt ? ' and confirm all four research-use statements.' : '.') : 'Please confirm all four research-use statements.'; var f = form.querySelector('.is-bad') || form.querySelector('[data-att]:not(:checked)'); if (f) f.focus(); return; }
        var stuck = G.cart.byVendor().filter(function (g) { return !ships(g.vendor); });
        if (stuck.length) { err.textContent = 'Resolve the vendor' + (stuck.length === 1 ? '' : 's') + ' that can’t ship to ' + shipLabel() + ' first.'; var sb2 = form.querySelector('.shipblock'); if (sb2) sb2.scrollIntoView({ behavior: A.reduced ? 'auto' : 'smooth', block: 'center' }); return; }
        var now = Date.now();
        placed = A.orders.add(G.cart.byVendor().map(function (g, k) {
          var id = 'TG-' + String(now + k * 17).slice(-6);
          return { id: id, tracking: 'GR' + String(now + k * 31).slice(-9) + (g.vendor.country_code || 'US'), vendor: g.vendor.slug, vendorName: g.vendor.name, total: g.subtotal, lines: g.items.map(function (it) { return { compound: it.listing.compound, size: it.listing.size, qty: it.qty }; }), createdAt: now, source: 'checkout', country: d.country };
        }));
        G.cart.clear(); G.toast('Demo order placed. Nothing was charged.');
        draw(); window.scrollTo({ top: 0, behavior: A.reduced ? 'auto' : 'smooth' });
      });
      draw();
      return { on: { 'cart:change': function () { bidErr = null; if (!placed && el.isConnected) draw(); } } };
    }
  };

  /* =================== TRACK =================== */
  P.track = {
    title: 'Track an order',
    render: function (p) {
      return hero('Order tracking', 'Track<br>an order', 'Enter an order number (TG-…) or a tracking number. Orders from accepted bids and demo checkouts in this browser are listed below.') +
        '<section style="padding-bottom:clamp(72px,9vw,136px)"><div class="wrap"><form class="trackform" id="tf" role="search" onsubmit="return false"><label class="sr-only" for="tq">Order or tracking number</label><input class="inp" id="tq" placeholder="TG-123456 or GR…" value="' + esc(p.order || '') + '" autocomplete="off"><button class="btn btn--dark" type="submit">Track</button></form><div id="tres" style="margin-top:32px"></div></div></section>';
    },
    mount: function (el, p) {
      var cur = p.order || '';
      function draw() {
        var box = el.querySelector('#tres'), o = cur ? A.orders.find(cur) : null, all = A.orders.every();
        var listHTML = all.length ? '<div class="panel__h" style="margin-top:40px"><h2 style="font:600 20px/1.1 var(--display);text-transform:uppercase;letter-spacing:-.02em">Your orders</h2><span class="micro">' + all.length + '</span></div><div class="orders">' + all.map(function (x) { var st = A.STAGES[A.stageOf(x)][0]; return '<div class="ordcard"><div><b>' + esc(x.id) + ' · ' + esc(x.vendorName || '') + '</b><small>' + esc(st) + ' · ' + (x.source === 'bid' ? 'from accepted bid' : 'demo checkout') + ' · ' + A.when(x.createdAt) + '</small></div><a class="btn btn--soft btn--xs" href="#/track/' + esc(x.id) + '">View</a></div>'; }).join('') + '</div>' : '';
        var sampleBtn = '<a class="btn btn--soft btn--sm" href="#/track/' + A.SAMPLE_ID + '">' + I('eye', 'i--sm') + 'View a sample order</a>';
        if (!cur) { box.innerHTML = (all.length ? '' : A.empty('No orders yet', 'Accept a bid or place a demo checkout and its tracking appears here. Or open a sample order to see the timeline.', sampleBtn + '<a class="btn btn--dark btn--sm" href="#/bidding">Start a bid</a>')) + listHTML; A.observe(box); return; }
        if (!o) { box.innerHTML = A.empty('We couldn’t find ' + esc(cur), all.length ? 'Check the number, or pick one of your orders below. In this preview, orders live in this browser only.' : 'Check the number. There are no orders in this browser yet; in this preview orders live in the browser that placed them.', (all.length ? '' : sampleBtn) + '<button type="button" class="btn btn--soft btn--sm" data-luca-ask="Help me find order ' + esc(cur) + '">' + I('sparkle', 'i--sm') + 'Ask Luca</button>') + listHTML; A.observe(box); return; }
        var stage = A.stageOf(o), v = G.vendor(o.vendor);
        box.innerHTML = (o.sample ? '<p class="note" style="margin-bottom:18px">' + I('info') + '<span><b>Sample order · illustrative.</b> This is what tracking looks like after you accept a bid or check out. Nothing was ordered.</span></p>' : '') +
          '<div class="trackgrid"><div class="formcard"><div class="panel__h"><div><span class="micro">' + (o.sample ? 'Sample order' : 'Order') + '</span><h2 class="d-m" style="margin-top:6px">' + esc(o.id) + '</h2></div><span class="status ' + (stage >= 5 ? 'status--acc' : 'status--open') + '">' + esc(A.STAGES[stage][0]) + '</span></div>' +
          '<div class="timeline" style="margin-top:12px">' + A.STAGES.map(function (s, i) { return '<div class="tl-step' + A.tlState(i, stage) + '"><span class="tl-dot">' + I('check') + '</span><span><b>' + s[0] + '</b><small>' + s[1] + '</small></span><time>' + (i <= stage ? new Date(o.createdAt + i * 40000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : i === stage + 1 ? 'in progress' : '') + '</time></div>'; }).join('') + '</div>' +
          (stage < 5 ? '<button type="button" class="btn btn--soft btn--sm" data-adv="1">' + I('refresh', 'i--sm') + 'Advance (demo)</button>' : '') + '</div>' +
          '<div style="display:grid;gap:16px;align-content:start"><div class="panel" style="background:#fff"><dl class="kv"><div><dt>Vendor</dt><dd>' + (v ? '<a href="#/vendor/' + v.slug + '">' + esc(v.name) + '</a>' : esc(o.vendorName || '')) + '</dd></div><div><dt>Tracking</dt><dd class="num">' + esc(o.tracking) + '</dd></div><div><dt>Total</dt><dd>' + F.usd(o.total) + '</dd></div><div><dt>Source</dt><dd>' + (o.source === 'bid' ? '<a href="#/bid/' + esc(o.request) + '">Accepted bid</a>' : o.sample ? 'Illustrative sample' : 'Demo checkout') + '</dd></div></dl>' +
          '<div style="margin-top:14px">' + (o.lines || []).map(function (l) { return '<span class="chip" style="margin:0 6px 6px 0">' + esc(l.compound + ' ' + l.size) + ' × ' + l.qty + '</span>'; }).join('') + '</div></div>' +
          (o.sample ? '<div class="panel" style="padding:22px"><span class="micro">Try it for real</span><p style="margin-top:10px;font-size:14px">Add compounds to a Bid List, send it out, accept a bid: your own order and its tracking appear here.</p><div class="chipset" style="margin-top:14px"><a class="btn btn--dark btn--xs" href="#/bidding">Start a Bid List</a><a class="btn btn--soft btn--xs" href="#/compounds">Browse compounds</a></div></div>' :
          '<div class="panel-dark" style="padding:22px;border-radius:24px"><span class="eyebrow" style="color:var(--on-dark-2)">' + I('info', 'i--sm') + 'Need help?</span><p style="margin-top:10px;font-size:14px;color:var(--on-dark)">Luca can chase the vendor or open a support ticket for you.</p><div class="chipset" style="margin-top:14px"><button type="button" class="btn btn--light btn--xs" data-luca-ask="Where is my order ' + esc(o.id) + '?">' + I('sparkle', 'i--sm') + 'Ask Luca</button><button type="button" class="btn btn--ghost-dark btn--xs" data-ticket="1">Open a ticket</button></div></div>') + '</div></div>' + listHTML;
        A.observe(box);
      }
      el.querySelector('#tf').addEventListener('submit', function () { cur = el.querySelector('#tq').value.trim(); A.replaceParams('track', cur ? { order: cur } : {}); draw(); });
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-adv]')) { var o = A.orders.find(cur); if (o) { G.store.set('a.skip.' + o.id, G.store.get('a.skip.' + o.id, 0) + 1); draw(); } }
        if (e.target.closest('[data-ticket]')) { var o2 = A.orders.find(cur); var t = G.tickets.create({ topic: 'Order', summary: 'Buyer asked for an update on ' + cur, order: cur, vendor: o2 && o2.vendor, priority: 'normal' }); G.toast('Ticket ' + t.id + ' opened · reply ' + t.eta); }
      });
      draw();
      var iv = setInterval(function () { if (!el.isConnected) return clearInterval(iv); if (cur) draw(); }, 20000);
      return { destroy: function () { clearInterval(iv); } };
    }
  };

  /* =================== ABOUT (+ compliance) =================== */
  P.about = {
    title: 'About',
    render: function () {
      var statement = 'We are committed to bringing clarity to markets built on uncertainty. Through evidence, not assumptions.';
      var dims = (G.data.meta && G.data.meta.score_dims) || [];
      var cols = ['#232323', '#2FA866', '#7A9A3A', '#C28A2C', '#5E6BB0', '#A9A8A2'];
      var C = 2 * Math.PI * 100, acc = 0;
      var segs = dims.map(function (d, i) { var len = d.weight * C, s = '<circle cx="140" cy="140" r="100" stroke="' + cols[i] + '" stroke-dasharray="' + (len - 3).toFixed(1) + ' ' + (C - len + 3).toFixed(1) + '" stroke-dashoffset="' + (-acc).toFixed(1) + '" data-i="' + i + '"/>'; acc += len; return s; }).join('');
      return '<section class="page-hero" style="overflow:hidden"><img src="img/home-banner-back-shape1.webp" alt="" aria-hidden="true" style="position:absolute;right:-40px;top:40px;width:clamp(260px,30vw,460px);mix-blend-mode:multiply;opacity:.9" data-depth="-.3">' +
        '<div class="wrap" style="padding-left:clamp(0px,8vw,140px)"><span class="eyebrow" data-rv>Why The Grey exists</span><h1 class="d-l" style="margin-top:18px;max-width:16ch" data-rv>The intelligence layer for grey markets.</h1>' +
        '<p class="lede" data-rv>We built The Grey because trust in grey markets was broken. Pricing was opaque, COAs were inconsistent, and vendor reputation lived in scattered forums. We created the infrastructure to fix that.</p></div></section>' +
        '<section class="sec--tight"><div class="wrap"><div class="pillars">' + [['shield', 'Vetted vendors', 'Every vendor is vetted for legitimacy and reliability.'], ['coa', 'Verified COAs', 'Real test results and documentation, one lot per report.'], ['chart', 'Price intelligence', 'Compare pricing across trusted vendors.'], ['globe', 'Shipping insights', 'Real shipping times and fulfilment reliability.']].map(function (x, i) { return '<div class="pillar" data-rv style="--i:' + i + '"><span class="pillar__ico">' + I(x[0]) + '</span><h3>' + x[1] + '</h3><p>' + x[2] + '</p></div>'; }).join('') + '</div></div></section>' +
        '<section class="statement" id="statement"><img class="statement__img" src="img/bringing-markets-img.webp" alt="" aria-hidden="true" loading="lazy" data-depth=".2" data-scroll="-.05"><div class="wrap"><h2 class="d-m" id="stmt">' + statement.split(' ').map(function (w) { return '<span class="w">' + esc(w) + '</span>'; }).join(' ') + '</h2></div></section>' +
        '<section class="sec dark" style="overflow:hidden"><div class="wrap">' + A.secHead('<span style="color:#fff">The missing<br>standard.</span>', '<span style="color:var(--on-dark-2)">What went wrong before The Grey.</span>') +
        '<div class="missing"><div class="missing__col">' + miss(1, 'Claims without evidence', 'Marketing often replaced documentation. Listings relied on reputation rather than verifiable records.') + miss(2, 'Inconsistent verification', 'Standards varied from vendor to vendor, making meaningful comparison impossible.') + '</div>' +
        '<div class="missing__art" data-depth=".35" data-rot="3"><img src="img/missing-standard-img.webp" alt="" loading="lazy"></div>' +
        '<div class="missing__col">' + miss(3, 'Selective transparency', 'Only favourable information surfaced, while outdated or incomplete records stayed hidden.') + miss(4, 'Static trust', 'Trust was treated as permanent, even when documentation changed over time.') + '</div></div></div></section>' +
        '<section class="sec" id="verify"><div class="wrap">' + A.secHead('How we verify<br>vendors', '<span>Verification is sequential. Every step must be complete before a vendor profile goes live. There are no exceptions.</span>') +
        '<div class="verify"><div class="verify__col">' + vstep(1, 'Application & review', 'Company, ownership and catalog checked by hand.') + vstep(2, 'COA submission', 'Third-party reports matched to listed lots.') + vstep(3, 'Pricing audit', 'Listed prices checked for clarity, per vial and per mg.') + '</div>' +
        '<div class="verify__art" data-depth=".25" data-rot="3" data-rv="scale"><img src="img/compliances-verified-vendor-img.webp" alt="" loading="lazy"></div>' +
        '<div class="verify__col">' + vstep(4, 'Grey Score assignment', 'Six weighted dimensions from current testing data.') + vstep(5, 'Vendor accountability', 'Disputes, delays and stale COAs move the score.') + vstep(6, 'Profile activation', 'Live only when every step above is complete.') + '</div></div></div></section>' +
        '<section class="sec sec--top0" id="score"><div class="wrap">' + A.secHead('How the Grey<br>Score works', '<span>A composite rating from 0–10 across six weighted dimensions. It updates as vendors submit new data.</span>') +
        '<div class="weights"><div class="donut" id="donut"><svg viewBox="0 0 280 280" aria-hidden="true">' + segs + '</svg><div class="donut__c"><div><b id="dw">100%</b><small id="dl">Six weighted dimensions</small></div></div></div>' +
        '<div class="wlist" id="wlist">' + dims.map(function (d, i) { return '<button type="button" data-i="' + i + '"><i style="background:' + cols[i] + '"></i><span><b>' + esc(d.label) + '</b><small>' + ({ testing: 'Purity results from third-party labs', freshness: 'How recent the COAs are', labs: 'How many independent labs test the catalog', pricing: 'Clear prices per vial and per mg', fulfilment: 'Dispatch speed and on-time delivery', response: 'How quickly the vendor replies' }[d.key] || '') + '</small></span><span class="pct">' + Math.round(d.weight * 100) + '%</span></button>'; }).join('') + '</div></div></div></section>' +
        '<section class="sec sec--top0" id="standard"><div class="wrap"><h2 class="d-l" style="text-align:center;margin-bottom:clamp(32px,4vw,56px)" data-rv>The standard<br>The Grey is built around.</h2>' +
        '<div class="grid g-4 stdcards">' + [['Evidence first', 'Every listing begins with documentation, not reputation.'], ['Verify thoroughly', 'All records and documents are reviewed before publication.'], ['Maintain consistency', 'The same standards apply to everyone on the platform.'], ['Continuous monitor', 'Trust requires information that stays current and updated.']].map(function (x, i) { return '<div class="card card--pad" data-rv style="--i:' + i + '"><div class="top"><span class="ico">' + I('checkc', 'i--sm') + '</span><span class="big">0' + (i + 1) + '</span></div><h3>' + x[0] + '</h3><p>' + x[1] + '</p></div>'; }).join('') + '</div>' +
        '<div class="note" style="margin-top:28px" data-rv>' + I('flask') + '<span><b>Research use only.</b> Every product on The Grey is sold for laboratory research use only. Not for human or veterinary use, and not for diagnostic or therapeutic use. Products listed have not been approved by the FDA. Each COA covers one lot.</span></div></div></section>' +
        '<section class="sec sec--top0"><div class="wrap"><div class="panel-dark bidpromo" style="grid-template-columns:1fr auto" data-rv><div><h2 class="d-m">Trust isn’t given.<br>It’s verified.</h2></div><div class="bidpromo__cta" style="margin:0"><a class="btn btn--light" href="#/vendors">Explore vendors</a><a class="btn btn--ghost-dark" href="#/apply">Apply as vendor</a></div></div></div></section>';
      function miss(n, h, p) { return '<div class="missing__item" data-rv><span class="n">' + n + '</span><h3>' + h + '</h3><p>' + p + '</p></div>'; }
      function vstep(n, h, p) { return '<div class="verify__item" data-rv><span class="n">' + n + '</span><h3>' + h + '</h3><p>' + p + '</p></div>'; }
    },
    mount: function (el, p) {
      // statement words light up as you scroll
      var words = el.querySelectorAll('#stmt .w'), sec = el.querySelector('#statement');
      function lit() {
        if (!sec.isConnected) return window.removeEventListener('scroll', lit);
        var r = sec.getBoundingClientRect(), prog = A.reduced ? 1 : Math.max(0, Math.min(1, (innerHeight * 0.85 - r.top) / (r.height * 0.7)));
        var n = Math.round(prog * words.length); words.forEach(function (w, i) { w.classList.toggle('is-lit', i < n); });
      }
      window.addEventListener('scroll', lit, { passive: true }); lit();
      // donut interaction
      var dims = (G.data.meta && G.data.meta.score_dims) || [], donut = el.querySelector('#donut');
      function on(i) {
        donut.classList.toggle('has-on', i != null);
        donut.querySelectorAll('circle').forEach(function (c) { c.classList.toggle('is-on', +c.dataset.i === i); });
        el.querySelectorAll('#wlist button').forEach(function (b) { b.classList.toggle('is-on', +b.dataset.i === i); });
        el.querySelector('#dw').textContent = i == null ? '100%' : Math.round(dims[i].weight * 100) + '%';
        el.querySelector('#dl').textContent = i == null ? 'Six weighted dimensions' : dims[i].label;
      }
      el.querySelector('#wlist').addEventListener('pointerover', function (e) { var b = e.target.closest('[data-i]'); if (b) on(+b.dataset.i); });
      el.querySelector('#wlist').addEventListener('focusin', function (e) { var b = e.target.closest('[data-i]'); if (b) on(+b.dataset.i); });
      el.querySelector('#wlist').addEventListener('pointerleave', function () { on(null); });
      donut.addEventListener('pointerover', function (e) { var c = e.target.closest('circle'); if (c) on(+c.dataset.i); });
      donut.addEventListener('pointerleave', function () { on(null); });
      if (p.s) setTimeout(function () { var t = el.querySelector('#' + p.s); if (t) t.scrollIntoView({ behavior: A.reduced ? 'auto' : 'smooth', block: 'start' }); }, 250);
      return { destroy: function () { window.removeEventListener('scroll', lit); } };
    }
  };
})();
