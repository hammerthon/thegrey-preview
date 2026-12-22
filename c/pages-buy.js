/* The Grey · Option C "Storefront": buying pages (bidding, bid room, live bids, vendor desk, cart, checkout, track). */
(function () {
  'use strict';
  var G = window.Grey, GS = window.GS, F = G.fmt, esc = F.esc, IC = GS.icon, $ = GS.$, $$ = GS.$$;
  var D = G.data;
  var LETTERS = 'ABCDEFGHIJKLMNOP';

  function orders() { return G.store.get('c.orders', {}); }
  function saveOrders(o) { G.store.set('c.orders', o); }
  function itemsLabel(items) { return items.map(function (i) { return i.qty + ' \u00d7 ' + i.compound + ' ' + GS.sizeLabel(i.size); }).join(', '); }

  /* ====================== BIDDING ====================== */
  function reqChip(r) {
    if (r.status === 'open') return '<span class="chip ok"><i class="dotlive"></i> Live · ' + G.bids.responded(r) + '/' + r.matched.length + ' answered · ' + F.left(G.bids.timeLeft(r)) + ' left</span>';
    if (r.status === 'accepted') { var w = r.bids.filter(function (b) { return b.id === r.acceptedBid; })[0]; return '<span class="chip ink">' + IC.check + ' Won' + (w ? ' by ' + esc(w.vendorName) : '') + '</span>'; }
    if (r.status === 'expired') return '<span class="chip warn">' + IC.clock + ' 24 hours up · no winner</span>';
    return '<span class="chip">Cancelled</span>';
  }
  GS.reqChip = reqChip;
  function bfaq(q, a) { return '<details><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>'; }
  var CK = IC.check.replace('<svg', '<svg style="width:18px;height:18px"');
  GS.route('bidding', {
    title: 'Bidding',
    events: ['bidlist:change', 'bid:request', 'bid:new', 'bid:accepted', 'bid:expired', 'bid:closed'],
    render: function () {
      var reqs = G.bids.all();
      var reqHtml = reqs.length ? '<div class="reqlist">' + reqs.slice(0, 8).map(function (r) {
        return '<a class="req" href="#/bid/' + esc(r.id) + '"><div style="min-width:0"><b>' + esc(r.id) + '</b>' + (r.source === 'checkout' ? ' <span class="tiny">· from checkout</span>' : r.source === 'resubmit' ? ' <span class="tiny">· sent again</span>' : '') + '<br><small>' + esc(itemsLabel(r.items)) + '</small></div><div style="display:grid;justify-items:end;gap:4px">' + reqChip(r) + '<small>' + GS.ago(r.createdAt) + '</small></div></a>';
      }).join('') + '</div>' : '<div class="empty" style="padding:24px"><b>No bid requests yet</b><p class="small">Send a Bid List, or choose “Send it out to bid” at checkout, and its bid room appears here.</p></div>';
      var st = G.wins.stats(G.BID_WINDOW_HOURS * 3600e3);
      return '<div class="wrap"><div class="page-h"><div class="kicker">Bidding</div><h1>Send it out. Vendors bid for it.</h1><p class="lead">Put what you need on one list, or bring your cart. It goes to every vendor who stocks all of it, and each one has 24 hours to send its own offer: a lower price, a percentage off, free shipping. You never name a price, and no offer is ever above that vendor\u2019s listed prices.</p>' +
          '<div class="formacts" style="margin-top:16px"><a class="btn ghost sm" href="#/bids-won"><i class="dotlive" aria-hidden="true"></i> Live bids' + (st.count ? ' · ' + st.count + ' won today' : '') + '</a><a class="btn quiet sm" href="#/vendor-desk" data-luca="bidding.desk">See what vendors see ' + IC.arrow + '</a></div></div>' +
        '<ol class="how how5" style="margin:6px 0 30px">' +
          '<li class="rv"><span class="n">1</span><b>Build your list</b><span>Compounds, vial sizes and quantities. Or bring your cart: checkout asks if you want to send it out to bid.</span></li>' +
          '<li class="rv"><span class="n">2</span><b>Every vendor who stocks it</b><span>Grey Score 5.0+ and in stock for every line. They see the list, never who you are.</span></li>' +
          '<li class="rv"><span class="n">3</span><b>24 hours to make an offer</b><span>Each vendor sets its own: a lower price, a % off, free shipping. Never above its listed prices.</span></li>' +
          '<li class="rv"><span class="n">4</span><b>Accept any time</b><span>Accept the moment an offer lands, or decline to ask that vendor for better. The rest are told it was won by another vendor.</span></li>' +
          '<li class="rv"><span class="n">5</span><b>Nobody won?</b><span>After 24 hours it comes back to you: buy it at full price, or send it out again.</span></li>' +
        '</ol>' +
        '<div class="two"><section class="panel" aria-labelledby="ybl-h" data-luca="bidlist"><div class="sec-h" style="margin-bottom:12px"><div><h2 id="ybl-h" style="font-size:22px">Your Bid List</h2><p class="small">' + (G.bidList.count() ? GS.plural(G.bidList.count(), 'item') + ' · ' + GS.plural(G.bidList.vials(), 'vial') : 'Start with any compound.') + '</p></div>' + (G.bidList.count() ? '<button type="button" class="btn quiet sm" data-act="bl-clear" data-luca-noclick>Clear list</button>' : '') + '</div><div style="display:grid;gap:14px">' + GS.bidListPanel() + '</div></section>' +
        '<aside style="display:grid;gap:14px;align-content:start"><section class="panel" aria-labelledby="yrq-h"><h2 id="yrq-h" style="margin-bottom:12px">Your bid requests</h2>' + reqHtml + '</section>' +
          '<section class="panel"><h3>The rules, in short</h3><ul class="rules">' +
            '<li>' + CK + '<span><b>You never name a price.</b> Vendors decide what they\u2019re comfortable with. Even the priciest one can come in under the cheapest listing.</span></li>' +
            '<li>' + CK + '<span><b>Grey Score on every offer.</b> Track record next to the price, and the vendor\u2019s listed total struck through.</span></li>' +
            '<li>' + CK + '<span><b>Your name stays off it.</b> Live bids shows the winning vendor, the items, the total and the savings. Never the buyer.</span></li></ul>' +
            '<div class="formacts" style="margin-top:14px"><a class="btn ghost sm" href="#/bids-won">Live bids</a><a class="btn quiet sm" href="#/vendor-desk">See what vendors see</a></div></section></aside></div>' +
        '<section class="blk"><h2 style="font-size:24px;margin-bottom:14px">Questions</h2><div class="faq">' +
          bfaq('What is a bid request?', 'One list of compounds, each with a vial size and quantity, sent to every vendor who stocks all of it, like a request for proposal. Each vendor answers with its own offer for the whole list: the total, shipping, lead time and the payment methods it accepts.') +
          bfaq('Do I name a price?', 'No. There\u2019s no target price and no minimum. Each vendor decides what it\u2019s comfortable with: a lower price, a percentage off the whole order, free shipping, or a price that beats the lowest listing on The Grey. Every offer is at or under that vendor\u2019s own listed prices, so either way you win.') +
          bfaq('How long do vendors have?', 'Twenty-four hours. Many vendors are in China, about 12 hours off, so the window gives everyone a full working day. In this demo offers land within seconds.') +
          bfaq('Can I accept an offer right away?', 'Yes. Accept any offer the moment it lands; you don\u2019t have to wait for the others. You confirm research use first, then the order goes to that vendor and every other vendor is told the bid was won by another vendor, never which one.') +
          bfaq('What does Decline do?', 'It goes back to that vendor and asks for a better offer. Each vendor can send one better offer, and you can still accept anyone else in the meantime.') +
          bfaq('What if nobody wins in 24 hours?', 'It comes back to you with two choices: buy it at full price (the items go to your cart at listed prices, from the best-value vendor), or send it out again for a fresh 24 hours.') +
          bfaq('Can I bid from checkout?', 'Yes. Checkout asks how you want to buy: check out at listed prices, or send the whole cart out to bid.') +
          bfaq('What do other people see?', 'Live bids shows each won bid: the winning vendor, the items, the total and what was saved. It never shows the buyer. Vendors see your list, never who you are or what the others offered.') +
          bfaq('How do I pay?', 'Directly to the vendor you accept, using a method they list (for example bank wire, USDT or BTC). The Grey never holds your money and this concept takes no payment.') +
        '</div></section></div>';
    }
  });

  /* ====================== BID ROOM (#/bid?id=) ====================== */
  var seen = {}, bsort = 'value', clockT = null;
  function bidMg(b) { var mg = b.lines.reduce(function (s, l) { return s + l.qty * (parseInt(l.size, 10) || 10); }, 0); return mg ? b.subtotal / mg : 0; }
  function replied(b) { return 'replied in ' + F.left(Math.max(1, b.respondedMin || 1) * 60000); }
  function bidCard(req, b, flags) {
    var v = G.vendor(b.vendor), cls = ['bidcard'];
    if (!seen[b.id]) { cls.push('arrive'); seen[b.id] = 1; }
    if (b.status !== 'open' && b.status !== 'accepted') cls.push(b.status);
    if (b.status === 'accepted') cls.push('accepted');
    if (flags.best && b.status === 'open') cls.push('best');
    var fl = [];
    if (b.status === 'accepted') fl.push('<span class="chip ok seal-anim">' + IC.check + ' Accepted</span>');
    if (b.status === 'open' && flags.best) fl.push('<span class="chip brass">' + IC.spark.replace('<svg', '<svg style="width:12px;height:12px"') + ' Best value</span>');
    if (b.status === 'open' && flags.cheapest) fl.push('<span class="chip line">Lowest total</span>');
    if (b.status === 'declined') {
      var hasRev = !b.revised && req.bids.some(function (x) { return x.revised && x.vendor === b.vendor; });
      fl.push('<span class="chip">Declined' + (b.revised ? '' : hasRev ? ' · better offer in' : req.status === 'open' ? ' · asked for a better offer' : '') + '</span>');
    }
    if (b.status === 'closed') fl.push('<span class="chip">' + (b.closedReason === 'won-by-another' ? 'Closed · told it was won by another vendor' : 'Closed') + '</span>');
    if (b.status === 'expired') fl.push('<span class="chip">Expired · the 24 hours ran out</span>');
    var kind = (b.offer && b.offer.kind) || 'price', label = String((b.offer && b.offer.label) || 'Offer');
    if (b.beatsLowest) label = label.replace(/\s*·\s*beats the lowest listed price$/i, '');
    var dupe = b.beatsLowest && /^beats the lowest listed price$/i.test(label);   // the label is the badge: show it once
    var tags = '<div class="otags">' + (dupe ? '' : '<span class="otag k-' + esc(kind) + '">' + esc(label) + '</span>') +
      (b.beatsLowest ? '<span class="chip ok beat">' + IC.down.replace('<svg', '<svg style="width:12px;height:12px"') + ' Beats the lowest listed price</span>' : '') +
      (b.fromDesk ? '<span class="chip line desk">' + IC.chat.replace('<svg', '<svg style="width:12px;height:12px"') + ' Answered on the Vendor Desk</span>' : '') + '</div>';
    var was = b.saved > 0.004 ? '<div class="was"><s class="tnum" aria-label="Listed total ' + F.usd(b.listTotal) + '">' + F.usd(b.listTotal) + '</s><span class="save">Saves ' + F.usd(b.saved) + ' (' + b.savedPct + '%)</span>' + (b.revised && b.savedVsFirst > 0 ? '<span class="tiny">' + F.usd(b.savedVsFirst) + ' under its first offer</span>' : '') + '</div>' : '<div class="was"><span class="tiny">At its listed prices</span></div>';
    var acts = '';
    if (b.status === 'open' && req.status === 'open') {
      acts = '<div class="acts" data-luca-avoid><button type="button" class="btn pri sm" data-bid-accept="' + esc(b.id) + '" data-luca-noclick aria-haspopup="dialog">Accept · ' + F.usd(b.total) + '</button>' +
        (b.revised ? '<button type="button" class="btn ghost sm" data-bid-decline="' + esc(b.id) + '">Decline</button>' : '<button type="button" class="btn ghost sm" data-bid-decline="' + esc(b.id) + '">Decline · ask for a better offer</button>') + '</div>';
    }
    return '<article class="' + cls.join(' ') + '" data-luca="bid:' + esc(b.id) + '" data-spot="' + esc(GS.spotTokens(b.id, v.slug, b.vendorName)) + '"' + (flags.hot ? ' data-luca-hot' : '') + ' aria-label="Offer from ' + esc(b.vendorName) + ', ' + F.usd(b.total) + (b.saved > 0.004 ? ', saves ' + F.usd(b.saved) : '') + '">' +
      '<div class="bc-h">' + GS.mono(v) + '<div style="min-width:0"><h3><a href="#/vendor/' + esc(v.slug) + '" data-luca="vendor:' + esc(v.slug) + '">' + esc(b.vendorName) + '</a></h3><small class="tiny">' + esc(v.region) + ' · ' + replied(b) + '</small></div><span style="margin-left:auto">' + GS.score(b.greyScore) + '</span></div>' +
      (fl.length ? '<div class="flags">' + fl.join('') + '</div>' : '') + tags +
      '<div class="amt"><b>' + F.usd(b.total) + '</b><span>total incl. shipping</span></div>' + was +
      (b.note ? '<p class="vnote"><span aria-hidden="true">\u201c</span>' + esc(b.note) + '<span aria-hidden="true">\u201d</span></p>' : '') +
      '<dl><div><dt>Avg price</dt><dd>' + F.mg(bidMg(b)) + '</dd></div><div><dt>Shipping</dt><dd>' + (b.shipping ? F.usd(b.shipping) : 'Free') + '</dd></div><div><dt>Delivery</dt><dd>about ' + b.leadDays[0] + '–' + b.leadDays[1] + ' days</dd></div><div><dt>Payment</dt><dd style="font-weight:550">' + esc(GS.pays(v).join(' · ')) + '</dd></div></dl>' +
      '<details><summary>' + GS.plural(b.lines.length, 'line') + ' · subtotal ' + F.usd(b.subtotal) + '</summary><table>' + b.lines.map(function (l) { return '<tr><td>' + l.qty + ' \u00d7 ' + esc(l.compound) + ' ' + esc(GS.sizeLabel(l.size)) + ' <span class="tiny">' + F.usd(l.unit) + ' each' + (l.list && l.list > l.unit + 0.004 ? ' · <s>' + F.usd(l.list) + '</s>' : '') + '</span></td><td>' + F.usd(l.subtotal) + '</td></tr>'; }).join('') + '</table></details>' +
      acts + '</article>';
  }
  function waitCard(req, slug) {
    var v = G.vendor(slug);
    return '<article class="bidcard wait" aria-label="Waiting for ' + esc(v.name) + '">' + GS.mono(v) + '<span class="sk"></span><span class="sk s"></span><span>Waiting on <b style="color:var(--ink-2)">' + esc(v.name) + '</b><br><span class="tiny">' + esc(v.region) + ' · has <span data-left>' + F.left(G.bids.timeLeft(req)) + '</span> to answer</span></span></article>';
  }
  function fullPrice(req) {   // what "Buy at full price" would put in the cart (Grey.bids.buyAtList's default vendor)
    var ms = G.bidList.match(req.items).vendors;
    return ms.filter(function (x) { return !x.belowFloor; })[0] || ms[0] || null;
  }
  function clockPanel(req) {
    var N = req.matched.length, n = G.bids.responded(req), left = G.bids.timeLeft(req);
    var lo = req.lowestListed ? '<p class="small muted lowline">Lowest listed price on The Grey: <b class="tnum" style="color:var(--ink)">' + F.usd(req.lowestListed) + '</b>' + (G.vendor(req.lowestVendor) ? ' at ' + esc(G.vendor(req.lowestVendor).name) : '') + ' incl. shipping. Offers under it get a badge.</p>' : '';
    var meter = '<div class="ans"><div class="ans-h"><b>' + n + ' of ' + N + ' vendors answered</b><span class="muted">' + (req.status === 'open' ? (n < N ? 'Offers are arriving' : 'Everyone has answered') : req.status === 'accepted' ? 'Request closed' : req.status === 'expired' ? 'Window closed' : 'Cancelled') + '</span></div><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="' + N + '" aria-valuenow="' + n + '" aria-label="Vendors who answered"><i style="width:' + Math.round(n / N * 100) + '%"></i></div></div>';
    if (req.status === 'open') {
      var frac = Math.max(0, Math.min(1, left / G.bids.WINDOW_MS));
      var closes = new Date(req.expiresAt).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
      return '<div class="clockpanel panel">' +
        '<div class="bclock" data-luca="bid.timer" data-luca-label="Vendors have ' + esc(F.left(left)) + ' left to answer this bid request." role="timer" aria-label="Vendors have ' + esc(F.left(left)) + ' to answer"><span class="k">Vendors have</span><b class="tnum" data-clock aria-hidden="true">' + F.clock(left) + '</b><span class="k">to answer · closes ' + esc(closes) + '</span><span class="wbar" aria-hidden="true"><i data-wbar style="transform:scaleX(' + frac.toFixed(4) + ')"></i></span></div>' +
        meter + lo +
        '<div class="formacts"><button type="button" class="btn ghost xs" data-luca-ask="Which offer should I accept on ' + esc(req.id) + '?">' + IC.chat.replace('<svg', '<svg style="width:15px;height:15px"') + ' Which should I accept?</button><a class="btn ghost xs" href="#/vendor-desk" data-luca="bid.desk" data-bid-desk>Answer as a vendor (demo)</a><button type="button" class="btn quiet xs" data-bid-cancel data-luca-noclick>Cancel request</button></div>' +
        '<div class="democtl"><span class="illus">Demo control</span><button type="button" class="btn quiet xs" data-bid-skip data-luca="bid.skip24">' + IC.clock.replace('<svg', '<svg style="width:15px;height:15px"') + ' Skip ahead 24 hours</button><span class="tiny">See what happens when the window closes.</span></div>' +
        '</div>';
    }
    var acc = req.status === 'accepted' ? req.bids.filter(function (b) { return b.id === req.acceptedBid; })[0] : null;
    var big = acc ? F.usd(acc.total) : req.status === 'expired' ? '00:00:00' : '—';
    var sub = acc ? 'won by ' + esc(acc.vendorName) + ' · accepted ' + GS.ago(req.acceptedAt) : req.status === 'expired' ? 'closed ' + GS.ago(req.expiredAt || req.expiresAt) : 'cancelled';
    return '<div class="clockpanel panel"><div class="bclock done' + (acc ? ' won' : '') + '"><span class="k">' + (acc ? 'Closed · offer accepted' : req.status === 'expired' ? 'The 24 hours are up' : 'Request cancelled') + '</span><b class="tnum">' + big + '</b><span class="k">' + sub + '</span></div>' + meter + lo + '</div>';
  }
  function expiredBox(req) {
    var offers = req.bids.filter(function (b) { return b.status === 'expired' || b.closedReason === 'window'; }).length, fp = fullPrice(req);
    var re = req.resubmittedAs ? G.bids.get(req.resubmittedAs) : null;
    var buy = req.fallback
      ? '<p class="small">In your cart at listed prices from <b>' + esc((G.vendor(req.fallback.vendor) || {}).name || '') + '</b>.</p><a class="btn pri sm" href="#/checkout" data-luca="bid.buyfull">Go to checkout ' + IC.arrow + '</a>'
      : fp ? '<p class="small">Listed prices from the best-value vendor that stocks all of it: <b>' + esc(fp.vendor.name) + '</b>, <b class="tnum">' + F.usd(fp.total) + '</b> before shipping.</p><button type="button" class="btn pri sm" data-bid-buyfull data-luca="bid.buyfull">Buy at full price · ' + F.usd(fp.total) + '</button>'
      : '<p class="small">No single vendor has every item in stock right now.</p>';
    var again = re
      ? '<p class="small">Sent out again ' + GS.ago(re.createdAt) + '. ' + (re.status === 'open' ? 'Offers are coming in.' : 'That request is ' + (re.status === 'accepted' ? 'won.' : 'closed too.')) + '</p><a class="btn brass sm" href="#/bid/' + esc(re.id) + '" data-luca="bid.resubmit">Open ' + esc(re.id) + ' ' + IC.arrow + '</a>'
      : '<p class="small">The same list to the same ' + GS.plural(req.matched.length, 'vendor') + ', with a fresh 24 hours to answer.</p><button type="button" class="btn brass sm" data-bid-resubmit data-luca="bid.resubmit">Send it out again</button>';
    return '<section class="expbox slide-in" aria-labelledby="exp-h" data-luca="bid.expired"><div class="exp-h"><span class="exp-ic" aria-hidden="true">' + IC.clock + '</span><div><div class="kicker">The 24 hours are up</div><h2 id="exp-h">No vendor took your bid</h2>' +
      '<p class="small muted">' + (offers ? GS.plural(offers, 'offer') + ' came in and none was accepted before the window closed.' : 'No vendor sent an offer in time.') + ' It\u2019s back with you: buy it at full price, or send it out again.</p></div></div>' +
      '<div class="exp-opts"><div class="opt"><b>Buy it at full price</b>' + buy + '</div><div class="opt"><b>Send it out again</b>' + again + '</div></div></section>';
  }
  GS.route('bid', {
    title: function (p) { return 'Bid request ' + (p.id || ''); },
    render: function (p) {
      var req = G.bids.get(p.id);
      if (!req) return '<div class="wrap"><div class="page-h"></div><div class="empty"><div class="ill">' + IC.gavel + '</div><b>That bid request isn\u2019t in this browser</b><p class="small">Bid requests in this concept live in your browser only. Start a Bid List and send it to see offers land live.</p><div class="formacts"><button type="button" class="btn pri sm" data-act="bidlist-open">Open my Bid List</button><a class="btn ghost sm" href="#/bidding">How bidding works</a></div></div></div>';
      var total = req.matched.length, firsts = G.bids.responded(req);
      var best = G.bids.best(req), cheap = G.bids.cheapest(req);
      var bids = req.bids.slice();
      var live = function (b) { return b.status === 'open' ? 1 : 0; };
      var order = { value: function (a, b) { return live(b) - live(a) || (best && b.id === best.id) - (best && a.id === best.id) || a.total - b.total; }, total: function (a, b) { return live(b) - live(a) || a.total - b.total; }, score: function (a, b) { return live(b) - live(a) || b.greyScore - a.greyScore; } }[bsort];
      bids.sort(function (a, b) { if (a.status === 'accepted') return -1; if (b.status === 'accepted') return 1; return order(a, b); });
      var waiting = req.status === 'open' ? req.matched.filter(function (s) { return !req.bids.some(function (b) { return b.vendor === s && !b.revised; }); }) : [];
      var acc = req.status === 'accepted' ? req.bids.filter(function (b) { return b.id === req.acceptedBid; })[0] : null;
      var hotBid = acc || (req.status === 'open' ? best : null);
      var boardSays = 'The offers on bid request ' + req.id + ': ' + firsts + ' of ' + total + ' vendors answered. ' +
        (acc ? acc.vendorName + ' won it at ' + F.usd(acc.total) + '; the other vendors were told it was won by another vendor.' : req.status === 'expired' ? 'The 24 hours ran out with no offer accepted.' : req.status !== 'open' ? 'This request was cancelled.' : best ? 'Best value so far is ' + best.vendorName + ' at ' + F.usd(best.total) + (best.saved > 0 ? ', ' + best.savedPct + '% under its listed prices' : '') + (cheap && cheap.id !== best.id ? '; the lowest total is ' + cheap.vendorName + ' at ' + F.usd(cheap.total) : '') + '. Accepting is your call: you tap Accept.' : 'Offers are on their way.');
      var won = '';
      if (acc) {
        var av = G.vendor(acc.vendor), att = GS.bidAtt(req.id), others = total - 1;
        won = '<section class="won slide-in' + (att ? '' : ' hold') + '" aria-labelledby="won-h" data-luca="bid.won"><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span class="chip ok seal-anim" style="font-size:13px;padding:5px 11px">' + IC.check + ' Offer accepted</span>' + (att ? '<span class="chip line">' + IC.shield.replace('<svg', '<svg style="width:13px;height:13px"') + ' Research use attested</span>' : '<span class="chip warn">' + IC.alert.replace('<svg', '<svg style="width:13px;height:13px"') + ' Attestation needed</span>') + '<span class="tiny">' + GS.ago(req.acceptedAt) + '</span></div>' +
          '<h2 id="won-h">' + esc(acc.vendorName) + ' won this request at ' + F.usd(acc.total) + '</h2>' +
          (acc.saved > 0.004 ? '<p class="wonsave">You saved <b>' + F.usd(acc.saved) + ' (' + acc.savedPct + '%)</b> against ' + esc(acc.vendorName) + (/s$/i.test(acc.vendorName) ? '\u2019' : '\u2019s') + ' listed prices.</p>' : '') +
          (others > 0 ? '<p class="closednote">' + IC.check.replace('<svg', '<svg style="width:15px;height:15px"') + '<span>The other ' + GS.plural(others, 'vendor') + ' ' + (others === 1 ? 'was' : 'were') + ' told it was won by another vendor. They don\u2019t learn which one, or the price.</span></p>' : '') +
          '<div class="ids"><div>Order<b>' + esc(req.order.id) + '</b></div><div>Tracking<b>' + (att ? esc(req.order.tracking) : 'After attestation') + '</b></div><div>Delivery<b>about ' + acc.leadDays[0] + '–' + acc.leadDays[1] + ' days</b></div></div>' +
          (att ? '<p class="small muted">Research buyer details and attestation for ' + esc(att.buyer.org) + ' are saved with this order. Payment is arranged directly with ' + esc(acc.vendorName) + ' using a method they accept (' + esc(GS.pays(av).join(', ')) + '). The Grey takes no payment and this concept places no real order.</p>' +
            '<div class="formacts"><a class="btn pri sm" href="#/track/' + esc(req.order.id) + '">Track this order</a><a class="btn ghost sm" href="#/bids-won">See it on Live bids</a></div>'
          : '<p class="small muted">This offer was accepted without research buyer details. ' + esc(acc.vendorName) + ' can\u2019t confirm or ship the order until you complete the same research-use attestation as checkout.</p>' +
            '<div class="formacts" data-luca-avoid><button type="button" class="btn brass sm" data-att-open="' + esc(req.id) + '" aria-haspopup="dialog">Confirm research use</button><a class="btn ghost sm" href="#/track/' + esc(req.order.id) + '">Order status</a></div>') +
          '</section>';
      }
      var status = req.status === 'open' ? '<span class="chip ok"><i class="dotlive"></i> Live</span>' : req.status === 'accepted' ? '<span class="chip ink">' + IC.check + ' Closed · accepted</span>' : req.status === 'expired' ? '<span class="chip warn">' + IC.clock + ' 24 hours up</span>' : '<span class="chip">Cancelled</span>';
      var src = req.source === 'checkout' ? '<span class="chip line">Sent from checkout</span>' : req.source === 'luca' ? '<span class="chip line">Sent by Luca for you</span>' : '';
      var srcLink = req.resubmitOf ? '<span class="tiny">Sent again from <a href="#/bid/' + esc(req.resubmitOf) + '">' + esc(req.resubmitOf) + '</a></span>' : '';
      return '<div class="wrap">' +
        '<nav class="crumbs" aria-label="Breadcrumb"><a href="#/bidding">Bidding</a><span>/</span><span aria-current="page">' + esc(req.id) + '</span></nav>' +
        '<div class="bidhead"><div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' + status + src + '<span class="tiny">Sent ' + GS.ago(req.createdAt) + ' to every vendor who stocks all of it (' + total + ')</span>' + srcLink + '</div>' +
          '<h1 style="margin-top:10px">Bid request ' + esc(req.id) + '</h1><div class="chips" style="margin-top:12px">' + req.items.map(function (i) { var c = G.compound(i.compound); return '<a class="chip line" href="#/compound/' + esc(c ? c.slug : '') + '" style="text-decoration:none">' + i.qty + ' \u00d7 ' + esc(i.compound) + ' ' + esc(GS.sizeLabel(i.size)) + '</a>'; }).join('') + '</div>' +
          '<p class="small muted" style="margin-top:12px;max-width:36em">You never name a price. Each vendor sends its own offer, at or under its listed prices. Accept one the moment you like it, or decline to ask that vendor for a better one.</p></div>' +
          clockPanel(req) + '</div>' +
        won + (req.status === 'expired' ? expiredBox(req) : '') +
        '<section aria-labelledby="board-h" style="margin-top:22px"><div class="offers-h" style="margin-top:0"><h2 id="board-h">Offers' + (req.bids.length ? ' · ' + req.bids.length : '') + '</h2><div class="seg" role="group" aria-label="Sort offers">' + [['value', 'Best value'], ['total', 'Lowest total'], ['score', 'Grey Score']].map(function (s) { return '<button type="button" data-bsort="' + s[0] + '" aria-pressed="' + (bsort === s[0]) + '">' + s[1] + '</button>'; }).join('') + '</div></div>' +
          '<div class="board" data-luca="bidboard" data-luca-figure="bidboard" data-luca-label="' + esc(boardSays) + '" aria-live="polite" aria-relevant="additions">' +
            bids.map(function (b) { return bidCard(req, b, { best: best && best.id === b.id, cheapest: cheap && cheap.id === b.id && bids.filter(live).length > 1, hot: hotBid && hotBid.id === b.id }); }).join('') + waiting.map(function (s) { return waitCard(req, s); }).join('') +
            (!req.bids.length && !waiting.length ? '<div class="empty" style="grid-column:1/-1"><b>No offers came in</b><p class="small">None of the vendors answered in time.</p></div>' : '') +
          '</div>' +
          '<p class="tiny" style="margin-top:12px">Demo speed: offers arrive in seconds here; on the live marketplace vendors have the full 24 hours. Decline an offer and that vendor may send one better offer.</p>' +
        '</section></div>';
    },
    mount: function (root, p) {
      var req = G.bids.get(p.id);
      root.addEventListener('click', function (e) {
        var d = e.target.closest('[data-bid-decline]');
        if (d) {
          var f = (G.bids.get(p.id) || { bids: [] }).bids.filter(function (b) { return b.id === d.getAttribute('data-bid-decline'); })[0];
          var r = G.bids.decline(d.getAttribute('data-bid-decline'));
          if (r.ok && f) G.toast(f.revised ? 'Declined ' + f.vendorName + '\u2019s better offer.' : 'Declined. We\u2019ve asked ' + f.vendorName + ' for a better offer.', 'ok');
          return;
        }
        var a = e.target.closest('[data-bid-accept]');
        if (a) {   // opens the research-use sheet; the order is created only when the visitor confirms there
          var res = G.bids.accept(a.getAttribute('data-bid-accept'));
          if (!res.ok && !res.needsAttestation) G.toast(res.error, 'warn');
          return;
        }
        var ao = e.target.closest('[data-att-open]'); if (ao) { GS.attestSheet(ao.getAttribute('data-att-open')); return; }
        var s = e.target.closest('[data-bsort]'); if (s) { bsort = s.getAttribute('data-bsort'); GS.refresh(); return; }
        if (e.target.closest('[data-bid-cancel]')) { G.bids.cancel(p.id); G.toast('Request cancelled. Vendors are notified.'); return; }
        var dk = e.target.closest('[data-bid-desk]');
        if (dk) {   // pick an invited vendor (China first), reserve the request so the visitor types that vendor's offer, then open it on the desk
          e.preventDefault();
          if (G.desk && G.desk.answer) { try { G.desk.answer(p.id); } catch (er) { console.error(er); } }
          GS.deskSelect = p.id; GS.go('vendor-desk');
          return;
        }
        if (e.target.closest('[data-bid-skip]')) { var x = G.bids.expire(p.id); if (x.ok) { GS.announce('Skipped ahead. The 24 hours are up.'); var eb = $('.expbox'); if (eb) { try { eb.scrollIntoView({ block: 'start', behavior: GS.reduced ? 'auto' : 'smooth' }); } catch (er) { eb.scrollIntoView(); } } } return; }
        if (e.target.closest('[data-bid-buyfull]')) {
          var bf = G.bids.buyAtList(p.id);
          if (!bf.ok) { G.toast(bf.error, 'warn'); return; }
          G.toast('In your cart at listed prices: ' + bf.vendor.name + ' · ' + F.usd(bf.total) + '.', 'ok');
          GS.checkoutAt(1); GS.go('checkout');
          return;
        }
        if (e.target.closest('[data-bid-resubmit]')) {
          var rs = G.bids.resubmit(p.id);
          if (!rs.ok) { G.toast(rs.error, 'warn'); return; }
          G.toast('Sent out again as ' + rs.request.id + ' to ' + GS.plural(rs.request.matched.length, 'vendor') + '. A fresh 24 hours.', 'ok');
          GS.go('bid', { id: rs.request.id });
        }
      });
      clearInterval(clockT); clockT = null;
      if (req && req.status === 'open') {
        clockT = setInterval(function () {
          var r = G.bids.get(p.id); if (!r || r.status !== 'open') { clearInterval(clockT); clockT = null; return; }
          var left = G.bids.timeLeft(r), c = $('[data-clock]', root), w = $('[data-wbar]', root), t = $('[data-luca="bid.timer"]', root);
          if (c) c.textContent = F.clock(left);
          if (w) w.style.transform = 'scaleX(' + Math.max(0, Math.min(1, left / G.bids.WINDOW_MS)).toFixed(4) + ')';
          if (t) { t.setAttribute('aria-label', 'Vendors have ' + F.left(left) + ' to answer'); t.setAttribute('data-luca-label', 'Vendors have ' + F.left(left) + ' left to answer this bid request.'); }
          $$('[data-left]', root).forEach(function (el) { el.textContent = F.left(left); });
        }, 1000);
      }
    },
    unmount: function () { clearInterval(clockT); clockT = null; },
    onEvent: function (evt, payload) {
      if (!/^bid:/.test(evt)) return;
      var id = GS.current().params.id, rid = payload && (payload.request ? payload.request.id : payload.id);
      if (rid !== id) return;
      if (evt === 'bid:new') GS.announce('New offer from ' + payload.bid.vendorName + ': ' + F.usd(payload.bid.total) + (payload.bid.saved > 0 ? ', saves ' + F.usd(payload.bid.saved) : ''));
      if (evt === 'bid:revised') { GS.announce(payload.bid.vendorName + ' sent a better offer: ' + F.usd(payload.bid.total)); G.toast(payload.bid.vendorName + ' came back with a better offer: ' + F.usd(payload.bid.total) + '.', 'ok'); }
      if (evt === 'bid:accepted') GS.announce('Offer accepted. Order ' + payload.request.order.id + '. The other vendors were told it was won by another vendor.');
      if (evt === 'bid:expired') GS.announce('The 24 hours are up. No vendor took your bid.');
      GS.refresh();
    }
  });

  /* ====================== LIVE BIDS (#/bids-won) and VENDOR DESK (#/vendor-desk): shared modules ====================== */
  function moduleRoute(name, def) {
    var inst = null;
    GS.route(name, {
      title: def.title,
      render: function () { return '<div class="wrap modpage ' + def.cls + '"><div class="modhost" data-modhost' + (def.style ? ' style="' + def.style + '"' : '') + '></div></div>'; },
      mount: function (root) {
        var host = $('[data-modhost]', root), M = window[def.global];
        if (M && M.mount) {
          try {
            inst = M.mount(host, { theme: 'c' });
            if (def.global === 'GreyVendorDesk' && GS.deskSelect && inst && inst.select) { var sel = GS.deskSelect; GS.deskSelect = null; try { inst.select(sel); } catch (er) { console.error(er); } }
            return;
          } catch (e) { console.error(e); }
        }
        host.innerHTML = '<div class="page-h"><div class="kicker">' + esc(def.kicker) + '</div><h1>' + esc(def.title) + '</h1><p class="lead">' + esc(def.lead) + '</p></div><div class="empty"><div class="ill">' + IC.gavel + '</div><b>This board is still being wired into the preview</b><p class="small">Placeholder: the shared ' + esc(def.global) + ' module isn\u2019t loaded in this build.</p></div>';
      },
      unmount: function () { if (inst && inst.destroy) { try { inst.destroy(); } catch (e) { console.error(e); } } inst = null; }
    });
  }
  moduleRoute('bids-won', { title: 'Live bids', global: 'GreyBidFloor', cls: 'floorpage', style: '--gbf-pad:0;--gbf-pad-top:18px', kicker: 'Bidding', lead: 'Every bid won on The Grey: the winning vendor, the items, the total and what the buyer saved. Never the buyer.' });
  moduleRoute('vendor-desk', { title: 'Vendor desk', global: 'GreyVendorDesk', cls: 'deskpage', kicker: 'For vendors', lead: 'What a vendor sees when a buyer sends a bid request, and where it answers.' });

  /* ====================== CART ====================== */
  GS.route('cart', {
    title: 'Cart',
    events: ['cart:change'],
    render: function () {
      var groups = G.cart.byVendor(), n = G.cart.count();
      if (!n) {
        var sugg = G.compounds().slice().sort(function (a, b) { return b.listing_count - a.listing_count; }).slice(0, 4);
        return '<div class="wrap"><div class="page-h"><h1>Your cart</h1></div><div class="empty"><div class="ill">' + IC.cart + '</div><b>Your cart is empty</b><p class="small" style="max-width:32em">One cart can hold offers from several vendors. Checkout splits it into one order per vendor, each paid directly to that vendor.</p><a class="btn pri" href="#/compounds">Shop by compound</a></div>' +
          '<section class="blk"><div class="sec-h"><h2>Most compared</h2></div><div class="cgrid">' + sugg.map(function (c) { return GS.compoundCard(c); }).join('') + '</div></section></div>';
      }
      return '<div class="wrap"><div class="page-h"><h1>Your cart</h1><p class="lead">' + GS.plural(n, 'vial') + ' from ' + GS.plural(groups.length, 'vendor') + '. Checkout creates one order per vendor; each vendor arranges payment with you directly.</p></div>' +
        '<div class="two"><div>' + GS.cartGroups() + '</div>' +
        '<aside style="display:grid;gap:14px" class="sticky-col"><div class="sum"><h3>Summary</h3>' + groups.map(function (g) { return '<div class="r"><span>' + esc(g.vendor.name) + '</span><span>' + F.usd(g.subtotal) + '</span></div>'; }).join('') +
          '<div class="r"><span class="muted">Shipping</span><span class="muted">Quoted by each vendor</span></div><div class="r t"><span>Total</span><span>' + F.usd(G.cart.total()) + '</span></div>' +
          '<a class="btn pri block" href="#/checkout" data-luca="checkout">Research-use checkout</a><p class="tiny">No payment is taken on The Grey. This concept places no order.</p></div>' +
          '<div class="tobid"><h3>Or send it out to bid</h3><p>Every vendor who stocks all of it gets 24 hours to beat these prices. You never name a price.</p>' + GS.cartBidBox() + '<button type="button" class="btn quiet sm" data-act="ct-tolist" style="justify-self:start">Or move it to my Bid List</button></div>' +
        '</aside></div></div>';
    }
  });

  /* ====================== CHECKOUT ====================== */
  var ck = { step: 0, err: null };
  GS.checkoutAt = function (n) { ck.step = n; ck.err = null; };
  var DEMO = { org: 'Example Research Lab', name: 'Sam Rivera', email: 'lab@example.org', country: 'United States', focus: 'In-vitro assay development' };
  function buyer() { return G.store.get('c.buyer', {}); }
  function setBuyer(b) { G.store.set('c.buyer', b); }
  var STEPS = ['How you buy', 'Research buyer', 'Attestation', 'Review'];
  function stepsBar() {
    return '<div class="steps" aria-label="Checkout steps">' + STEPS.map(function (t, i) { return '<span class="' + (i < ck.step ? 'done' : i === ck.step ? 'on' : '') + '"' + (i === ck.step ? ' aria-current="step"' : '') + '>' + (i + 1) + ' · ' + t + '</span>'; }).join('') + '</div>';
  }
  /* step 0: "How do you want to buy?" listed prices (the research-use checkout below) or send the whole cart out to bid */
  function buyHow() {
    var groups = G.cart.byVendor(), items = GS.cartItemsAsBid(), m = G.bidList.match(items), ok = m.vendors.filter(function (x) { return !x.belowFloor; }), pool = ok.length ? ok : m.vendors;
    var lo = pool.slice().sort(function (a, b) { return a.total - b.total; })[0];
    var avs = pool.length ? '<div class="vavs">' + pool.slice(0, 4).map(function (x) { var h = GS.hue(x.vendor); return '<span><i style="background:hsl(' + h + ' 38% 90%);color:hsl(' + h + ' 42% 28%)">' + esc(x.vendor.initial) + '</i>' + esc(x.vendor.name) + '</span>'; }).join('') + (pool.length > 4 ? '<span style="padding-left:9px">+' + (pool.length - 4) + ' more</span>' : '') + '</div>' : '';
    var bid = pool.length
      ? '<div class="bh-amt"><b class="tnum">' + GS.plural(pool.length, 'vendor') + '</b><span>stock everything in your cart' + (lo ? ' · lowest listed total ' + F.usd(lo.total) : '') + '</span></div>' + avs +
        '<button type="button" class="btn brass" data-ck-bid data-luca="checkout.bid">' + IC.gavel + ' Send it out to bid</button>' +
        '<p class="tiny">Your cart moves into one bid request. Accept any offer the moment it lands. If nobody wins in 24 hours, buy at full price or send it again.</p>'
      : '<div class="match no" role="status" data-ck-why><b>This cart can\u2019t go out to bid yet</b><p>' + GS.blockingHtml(m.blocking, false) + '</p></div>' +
        '<button type="button" class="btn ghost" data-ck-bid data-luca="checkout.bid" aria-describedby="ck-why-t">' + IC.gavel + ' Send it out to bid</button><p class="tiny" id="ck-why-t">Checking out at listed prices still works.</p>';
    return '<div class="buyhow" role="group" aria-labelledby="bh-h"><h2 id="bh-h">How do you want to buy?</h2><p class="small muted">Two ways to buy the same cart. Either way, research use is confirmed before any order exists.</p>' +
      '<div class="bh-opts">' +
        '<section class="bh-opt" aria-labelledby="bh1-h"><div class="bh-k">Buy now</div><h3 id="bh1-h">Check out at listed prices</h3><p>The prices you see, one order per vendor, paid directly to each vendor.</p>' +
          '<div class="bh-amt"><b class="tnum">' + F.usd(G.cart.total()) + '</b><span>' + GS.plural(G.cart.count(), 'vial') + ' from ' + GS.plural(groups.length, 'vendor') + ' · shipping quoted by each vendor</span></div>' +
          '<button type="button" class="btn pri" data-ck-list data-luca="checkout.buy">Check out at listed prices ' + IC.arrow + '</button></section>' +
        '<section class="bh-opt bid" aria-labelledby="bh2-h"><div class="bh-k">Let vendors compete</div><h3 id="bh2-h">Send it out to bid</h3><p>Every vendor who stocks all of it gets 24 hours to beat these prices. You never name a price.</p>' + bid + '</section>' +
      '</div></div>';
  }
  function ckSummary() {
    var groups = G.cart.byVendor();
    return '<aside class="sum sticky-col" aria-label="Order summary"><h3>Order summary</h3>' + groups.map(function (g) {
      return '<div style="display:grid;gap:4px;padding-bottom:8px;border-bottom:1px solid var(--line)"><div class="r"><b>' + esc(g.vendor.name) + '</b><b class="tnum">' + F.usd(g.subtotal) + '</b></div>' + g.items.map(function (it) { return '<div class="r small muted"><span>' + it.qty + ' \u00d7 ' + esc(it.listing.compound) + ' ' + esc(GS.sizeLabel(it.listing.size)) + '</span><span class="tnum">' + F.usd(it.subtotal) + '</span></div>'; }).join('') + '</div>';
    }).join('') + '<div class="r"><span class="muted">Shipping</span><span class="muted">Quoted by each vendor</span></div><div class="r t"><span>Total</span><span>' + F.usd(G.cart.total()) + '</span></div><p class="tiny">' + GS.plural(groups.length, 'order') + ', one per vendor.</p></aside>';
  }
  function field(id, label, type, hint, opts, req) {
    var b = buyer(), v = esc(b[id] || ''), inv = ck.err === id ? ' aria-invalid="true"' : '';
    if (opts) return '<div class="f"><label for="ck-' + id + '">' + label + '</label><select id="ck-' + id + '" data-ck="' + id + '" data-luca-noclick' + inv + '><option value="">Choose…</option>' + opts.map(function (o) { return '<option' + (b[id] === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' + (hint ? '<span class="hint">' + hint + '</span>' : '') + '</div>';
    return '<div class="f"><label for="ck-' + id + '">' + label + '</label><input id="ck-' + id + '" data-ck="' + id + '" data-luca-noclick type="' + (type || 'text') + '" value="' + v + '" autocomplete="' + ({ org: 'organization', name: 'name', email: 'email' }[id] || 'off') + '"' + inv + (req === false ? '' : ' required') + '>' + (hint ? '<span class="hint">' + hint + '</span>' : '') + '</div>';
  }
  /* ====================== RESEARCH-USE ATTESTATION FOR BIDS (C3) ======================
     Accepting a bid creates an order, so it asks for the same research buyer details and the same four attestations
     as checkout first. Grey.bids.accept is wrapped on this page: any accept (the bid board, Luca's "Accept now")
     opens the sheet and returns {ok:false, needsAttestation:true}; the order only exists once the visitor confirms.
     Bids accepted elsewhere (Options A/B share this browser's storage) show "attestation needed", never "saved". */
  var ATT_KEY = 'c.bidAttest', allowAccept = {};
  GS.bidAtt = function (reqId) { return (G.store.get(ATT_KEY, {}) || {})[reqId] || null; };
  function saveBidAtt(reqId, rec) { var all = G.store.get(ATT_KEY, {}) || {}; if (rec) all[reqId] = rec; else delete all[reqId]; G.store.set(ATT_KEY, all); }
  function findBid(bidId) { var hit = null; G.bids.all().forEach(function (r) { r.bids.forEach(function (b) { if (b.id === bidId) hit = { req: r, bid: b }; }); }); return hit; }
  var ATTESTS = [
    function (org) { return 'These materials are for laboratory research by <b>' + esc(org || 'my organisation') + '</b> only.'; },
    function () { return 'They will not be used in humans or animals, and not for diagnosis or treatment.'; },
    function () { return 'I am 21 or older and authorised to buy for this organisation.'; },
    function () { return 'I have read the <button type="button" class="rm" style="font-size:inherit;color:var(--ink)" data-att-policy>research-use terms</button> and the vendor\u2019s terms of sale.'; }
  ];
  GS.guardAccept = function () {
    var orig = G.bids.accept;
    if (!orig || orig.cGuard) return;
    var guarded = function (bidId) {
      var f = findBid(bidId);
      if (allowAccept[bidId] || !f || f.req.status !== 'open' || f.bid.status !== 'open') { delete allowAccept[bidId]; return orig.call(G.bids, bidId); }
      setPending(f.req.id, bidId);
      GS.whenOpen(function () { GS.attestSheet(f.req.id, bidId); });
      return { ok: false, needsAttestation: true, error: 'One step before the order: confirm the research-use details in the form on the page. The order is created when you confirm.' };
    };
    guarded.cGuard = true;
    G.bids.accept = guarded;
  };
  /* A bid the visitor started accepting whose research-use form isn't confirmed yet. No order exists until it is (C3),
     but "track my order" should know about it: GreyPage.pending() hands it to Luca and the track page offers the form
     again. It lasts for this page session; confirming, Cancel in the form, "Not now" on the track page, or the bid or
     request closing clears it. */
  var pend = null;
  function setPending(reqId, bidId) { var was = pend && pend.bidId; pend = { reqId: reqId, bidId: bidId, at: Date.now() }; if (was !== bidId) G.emit('c:pending', GS.pendingAccept()); }
  function dropPending() { if (!pend) return; pend = null; G.emit('c:pending', null); }
  GS.pendingAccept = function () {
    if (!pend) return null;
    var f = findBid(pend.bidId);
    if (!f || f.req.status !== 'open' || f.bid.status !== 'open') { pend = null; return null; }
    var form = document.querySelector('#modal-host [data-attform][data-bid="' + CSS.escape(pend.bidId) + '"]');
    return { kind: 'accept', reqId: f.req.id, bidId: f.bid.id, vendor: f.bid.vendor, vendorName: f.bid.vendorName, total: f.bid.total, items: itemsLabel(f.req.items),
      formOpen: !!form, form: form ? 'attest' : null, since: pend.at,
      say: 'Your order with ' + f.bid.vendorName + ' starts when you confirm research use' + (form ? ' in the form that’s open' : '') + '. No order exists until then.' };
  };
  function stageOf(o) { if (o.unattested) return 'Waiting for your research-use attestation'; return STAGES[Math.min(STAGES.length, reached(o.at)) - 1][0]; }
  GS.allOrders = function () {
    var out = [], all = orders();
    Object.keys(all).forEach(function (k) {
      var o = all[k];
      o.groups.forEach(function (g) { var v = G.vendor(g.vendor); out.push({ id: g.id, parent: o.id, kind: 'checkout', vendor: g.vendor, vendorName: v ? v.name : g.vendor, total: g.subtotal, at: o.at, attested: true, tracking: g.tracking, stage: stageOf(o), items: g.items.map(function (i) { return i.qty + ' \u00d7 ' + i.compound + ' ' + i.size; }).join(', ') }); });
    });
    G.bids.all().forEach(function (r) {
      if (!r.order) return;
      var f = findOrder(r.order.id); if (!f) return;
      var b = r.bids.filter(function (x) { return x.id === r.acceptedBid; })[0];
      out.push({ id: r.order.id, reqId: r.id, kind: 'bid', vendor: b ? b.vendor : '', vendorName: b ? b.vendorName : '', total: b ? b.total : null, at: r.acceptedAt, attested: !f.order.unattested, tracking: f.order.unattested ? null : r.order.tracking, stage: stageOf(f.order), items: itemsLabel(r.items) });
    });
    return out.sort(function (a, b) { return b.at - a.at; });
  };
  /* mode: accept (open bid) or attach (bid already accepted without an attestation) */
  GS.attestSheet = function (reqId, bidId) {
    var req = G.bids.get(reqId); if (!req) return;
    var bid = req.bids.filter(function (b) { return b.id === (bidId || req.acceptedBid); })[0]; if (!bid) return;
    var attach = req.status === 'accepted', v = G.vendor(bid.vendor), b = Object.assign({}, buyer());
    if (!attach) { if (bid.status !== 'open') return; setPending(req.id, bid.id); }
    var fld = function (id, label, type, hint, opts) {
      var val = esc(b[id] || '');
      var ctl = opts ? '<select id="at-' + id + '" data-atf="' + id + '" data-luca-noclick><option value="">Choose…</option>' + opts.map(function (o) { return '<option' + (b[id] === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>'
        : '<input id="at-' + id + '" data-atf="' + id + '" data-luca-noclick type="' + (type || 'text') + '" value="' + val + '" autocomplete="' + ({ org: 'organization', name: 'name', email: 'email' }[id] || 'off') + '" required>';
      return '<div class="f"><label for="at-' + id + '">' + label + '</label>' + ctl + (hint ? '<span class="hint">' + hint + '</span>' : '') + '</div>';
    };
    var html = '<form class="attest" data-attform data-luca="attest" data-req="' + esc(req.id) + '" data-bid="' + esc(bid.id) + '" aria-label="Research-use form" data-luca-label="' + esc(attach ? 'The research-use form for order ' + req.order.id + '. The vendor can confirm the order once you fill it in and tick the four statements yourself.' : 'The research-use form for ' + bid.vendorName + '\u2019s bid at ' + F.usd(bid.total) + '. The order is created only when you fill it in, tick the four statements and confirm, yourself.') + '" novalidate aria-describedby="att-d">' +
      '<div class="kicker">' + (attach ? 'Research-use attestation needed' : 'Before the order: research use') + '</div>' +
      '<h2 id="att-h">' + (attach ? 'Confirm research use for order ' + esc(req.order.id) : 'Accept ' + esc(bid.vendorName) + (/s$/i.test(bid.vendorName) ? '\u2019' : '\u2019s') + ' bid') + '</h2>' +
      '<p class="small muted" id="att-d">' + (attach ? 'This bid was accepted without research buyer details, so ' + esc(bid.vendorName) + ' can\u2019t confirm it yet.' : 'The same details checkout asks for. The order is created only when you confirm, and ' + esc(bid.vendorName) + ' sees them with it.') + ' <b style="color:var(--ink)">Demo: please don\u2019t enter real personal data.</b></p>' +
      '<div class="att-sum">' + GS.mono(v) + '<div><b>' + esc(bid.vendorName) + '</b><span>' + esc(itemsLabel(req.items)) + '</span><span>Delivery in about ' + bid.leadDays[0] + '–' + bid.leadDays[1] + ' days · pay the vendor via ' + esc(GS.pays(v).join(', ')) + '</span></div><b class="tnum">' + F.usd(bid.total) + '</b></div>' +
      '<div><button type="button" class="btn ghost xs" data-att-demo data-luca-noclick>Fill demo details</button></div>' +
      '<div class="f2">' + fld('org', 'Organisation or lab', 'text', 'University, company or independent laboratory') + fld('name', 'Your name') + '</div>' +
      '<div class="f2">' + fld('email', 'Work email', 'email', 'The vendor sends payment instructions here') + fld('country', 'Country', null, null, G.countries().concat(['Other'])) + '</div>' +
      '<fieldset class="atts"><legend class="sr">Research-use attestation</legend>' + ATTESTS.map(function (fn, i) { return '<label class="check" data-luca-noclick><input type="checkbox" data-att2="' + i + '" data-luca-noclick> <span data-att-t="' + i + '">' + fn(b.org) + '</span></label>'; }).join('') + '</fieldset>' +
      '<p class="tiny" data-att-why aria-live="polite"></p>' +
      '<div class="formacts" data-luca-avoid><button type="button" class="btn ghost" data-act="modal-close" data-att-cancel>Cancel</button><button class="btn ok" type="submit" data-att-go data-luca-noclick disabled>' + (attach ? 'Confirm research use' : 'Confirm and accept<span class="amt">· ' + F.usd(bid.total) + '</span>') + '</button></div>' +
      '</form>';
    var m = GS.modal(html, attach ? 'Research-use attestation' : 'Accept bid: research-use attestation'), form = $('[data-attform]', m);
    m.setAttribute('aria-labelledby', 'att-h'); m.removeAttribute('aria-label');
    var go = $('[data-att-go]', form), why = $('[data-att-why]', form);
    function read() { var o = {}; $$('[data-atf]', form).forEach(function (f) { o[f.getAttribute('data-atf')] = f.value.trim(); }); return o; }
    function check() {
      var o = read(), miss = ['org', 'name', 'email', 'country'].filter(function (k) { return !o[k]; });
      var emailBad = o.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email);
      var ticks = $$('[data-att2]', form).filter(function (x) { return x.checked; }).length;
      go.disabled = !!(miss.length || emailBad || ticks < ATTESTS.length);
      why.textContent = go.disabled ? (miss.length ? 'Fill in ' + miss.map(function (k) { return { org: 'organisation', name: 'name', email: 'work email', country: 'country' }[k]; }).join(', ') + '. ' : emailBad ? 'Check the email address. ' : '') + (ticks < ATTESTS.length ? 'Tick all ' + ATTESTS.length + ' statements.' : '') : 'Ready. Nothing is charged; payment is arranged with the vendor.';
      var t0 = $('[data-att-t="0"]', form); if (t0) t0.innerHTML = ATTESTS[0](o.org);
      return o;
    }
    form.addEventListener('input', check); form.addEventListener('change', check);
    form.addEventListener('click', function (e) {
      if (e.target.closest('[data-att-cancel]') && !attach) dropPending();
      if (e.target.closest('[data-att-demo]')) { $$('[data-atf]', form).forEach(function (f) { f.value = DEMO[f.getAttribute('data-atf')] || ''; }); check(); $('[data-att2="0"]', form).focus(); }
      if (e.target.closest('[data-att-policy]')) {   // a dialog can't open a second dialog: show the terms inline instead
        e.preventDefault();
        var pol = $('.att-policy', form);
        if (!pol) { pol = document.createElement('div'); pol.className = 'prose att-policy'; pol.tabIndex = -1; pol.setAttribute('aria-label', 'Research-use terms'); pol.innerHTML = GS.policy('research-use'); form.insertBefore(pol, $('[data-att-why]', form)); }
        pol.focus();
      }
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var o = check(); if (go.disabled) return;
      var nb = Object.assign(buyer(), { org: o.org, name: o.name, email: o.email, country: o.country }); setBuyer(nb);
      if (o.country && o.country !== 'Other') G.prefs.set('country', o.country);
      var rec = { at: Date.now(), bidId: bid.id, buyer: { org: o.org, name: o.name, email: o.email, country: o.country, focus: nb.focus || '' }, statements: ATTESTS.length, late: attach };
      if (attach) {
        saveBidAtt(req.id, rec); GS.closeModal();
        G.toast('Research use confirmed for ' + req.order.id + '. ' + bid.vendorName + ' can confirm the order now.', 'ok');
        if (GS.current().route === 'bid' || GS.current().route === 'track') GS.refresh();
        return;
      }
      saveBidAtt(req.id, rec);   // saved first: accept() fires bid:accepted, and the page re-renders from it
      allowAccept[bid.id] = true;
      var res = G.bids.accept(bid.id);
      if (!res.ok) { saveBidAtt(req.id, null); why.textContent = res.error; G.toast(res.error, 'warn'); return; }
      dropPending();
      GS.closeModal();
      G.toast('Accepted. Order ' + res.request.order.id + ' is with ' + res.bid.vendorName + ', with your research-use attestation.', 'ok');
      if (GS.current().route !== 'bid' || GS.current().params.id !== req.id) GS.go('bid', { id: req.id });
      else window.scrollTo({ top: 0, behavior: GS.reduced ? 'auto' : 'smooth' });
    });
    check();
    setTimeout(function () { var first = $$('[data-atf]', form).filter(function (f) { return !f.value; })[0] || $('[data-att2="0"]', form); if (first) first.focus(); }, 60);
  };
  GS.act('policy-modal', function (el) {
    GS.modal('<div class="cert"><div class="kicker">Plain-English policy</div><h2 style="margin:6px 0 14px">Research use and terms of sale</h2><div class="prose" style="font-size:15px">' + GS.policy('research-use') + '</div></div>', 'Research use and terms of sale');
  });
  GS.route('checkout', {
    title: 'Research-use checkout',
    render: function (p) {
      if (p.done) return confirmation(p.done);
      var groups = G.cart.byVendor();
      if (!groups.length) return '<div class="wrap"><div class="page-h"><h1>Research-use checkout</h1></div><div class="empty"><div class="ill">' + IC.cart + '</div><b>Your cart is empty</b><p class="small">Add offers from any vendor, then come back here.</p><a class="btn pri" href="#/compounds">Shop by compound</a></div></div>';
      var b = buyer(), body;
      if (ck.step === 0) body = buyHow();
      else if (ck.step === 1) {
        body = '<form class="form" data-ckform novalidate><p class="small muted">Every order is qualified as a research purchase. Use your organisation\u2019s details. <b style="color:var(--ink)">This is a demo: please don\u2019t enter real personal data.</b></p>' +
          '<div><button type="button" class="btn ghost xs" data-ck-demo data-luca-noclick>Fill demo details</button></div>' +
          '<div class="f2">' + field('org', 'Organisation or lab', 'text', 'University, company or independent laboratory') + field('name', 'Your name') + '</div>' +
          '<div class="f2">' + field('email', 'Work email', 'email', 'Each vendor sends confirmation and payment instructions here') + field('country', 'Country', null, 'Vendors check they can ship to you', G.countries().concat(['Other'])) + '</div>' +
          field('focus', 'Research focus (optional)', null, 'Shown to the vendor on the order', ['In-vitro assay development', 'Analytical reference standard', 'Method development and validation', 'Cell-culture research', 'Other laboratory research']) +
          '<div class="formacts" data-luca-avoid><button type="button" class="btn ghost" data-ck-back>Back</button><button class="btn pri" type="submit" data-luca-noclick>Continue to attestation ' + IC.arrow + '</button></div></form>';
      } else if (ck.step === 2) {
        body = '<form class="form" data-ckform><p class="small muted">Required on every order and saved with it. Vendors can see this attestation.</p>' +
          '<label class="check" data-luca-noclick><input type="checkbox" data-att data-luca-noclick> <span>These materials are for laboratory research by <b>' + esc(b.org || 'my organisation') + '</b> only.</span></label>' +
          '<label class="check" data-luca-noclick><input type="checkbox" data-att data-luca-noclick> <span>They will not be used in humans or animals, and not for diagnosis or treatment.</span></label>' +
          '<label class="check" data-luca-noclick><input type="checkbox" data-att data-luca-noclick> <span>I am 21 or older and authorised to buy for this organisation.</span></label>' +
          '<label class="check" data-luca-noclick><input type="checkbox" data-att data-luca-noclick> <span>I have read the <button type="button" class="rm" style="font-size:inherit;color:var(--ink)" data-act="policy-modal">research-use terms</button> and each vendor\u2019s terms of sale.</span></label>' +
          '<div class="formacts" data-luca-avoid><button type="button" class="btn ghost" data-ck-back>Back</button><button class="btn pri" type="submit" data-ck-next data-luca-noclick disabled>Continue to review ' + IC.arrow + '</button></div></form>';
      } else {
        body = '<div class="form"><div class="panel"><h2>Research buyer</h2><dl class="spec" style="margin-top:8px"><dt>Organisation</dt><dd>' + esc(b.org) + '</dd><dt>Name</dt><dd>' + esc(b.name) + '</dd><dt>Email</dt><dd>' + esc(b.email) + '</dd><dt>Country</dt><dd>' + esc(b.country) + '</dd>' + (b.focus ? '<dt>Research focus</dt><dd>' + esc(b.focus) + '</dd>' : '') + '<dt>Attestation</dt><dd style="color:var(--ok)">Signed for this order</dd></dl></div>' +
          groups.map(function (g, i) {
            var v = g.vendor;
            return '<div class="panel" data-luca="vendor:' + esc(v.slug) + '"><div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap"><div style="display:flex;gap:10px;align-items:center">' + GS.mono(v) + '<div><div class="tiny">Order ' + (i + 1) + ' of ' + groups.length + '</div><h3>' + esc(v.name) + '</h3></div></div><b class="tnum" style="font-size:18px">' + F.usd(g.subtotal) + '</b></div>' +
              '<div style="margin-top:10px;display:grid;gap:4px">' + g.items.map(function (it) { return '<div class="r small" style="display:flex;justify-content:space-between"><span>' + it.qty + ' \u00d7 ' + esc(it.listing.compound) + ' ' + esc(GS.sizeLabel(it.listing.size)) + '</span><span class="tnum">' + F.usd(it.subtotal) + '</span></div>'; }).join('') + '</div>' +
              '<div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line)"><div class="small"><b>Payment arranged with ' + esc(v.name) + '.</b> <span class="muted">After they confirm your research-use details, they send instructions for a method they accept:</span></div><div class="payrow">' + GS.pays(v).map(function (x) { return '<span class="chip line">' + esc(x) + '</span>'; }).join('') + '</div><div class="tiny" style="margin-top:8px">Ships from ' + esc(v.region) + ' · delivery in about ' + v.ship_days[0] + '–' + v.ship_days[1] + ' days · shipping quoted by the vendor</div></div></div>';
          }).join('') +
          '<div class="notice"><b>No payment is taken here.</b> The Grey never asks for card numbers and never holds your money. This concept places no real order: nothing is charged and nothing ships.</div>' +
          '<div class="formacts" data-luca-avoid><button type="button" class="btn ghost" data-ck-back>Back</button><button type="button" class="btn brass" data-ck-place data-luca-noclick>Place ' + GS.plural(groups.length, 'demo order') + '</button></div></div>';
      }
      return '<div class="wrap"><div class="page-h"><div class="kicker">Checkout</div><h1>Research-use checkout</h1><p class="lead">Demo: no payment is taken and nothing ships.</p></div>' + stepsBar() +
        '<div class="two" data-luca="checkout"><div>' + body + '</div>' + ckSummary() + '</div></div>';
    },
    mount: function (root, p) {
      if (p.done) return;
      root.addEventListener('input', function (e) { var f = e.target.closest('[data-ck]'); if (f) { var b = buyer(); b[f.getAttribute('data-ck')] = f.value; setBuyer(b); if (f.getAttribute('aria-invalid')) f.removeAttribute('aria-invalid'); } });
      root.addEventListener('change', function (e) {
        var f = e.target.closest('[data-ck]'); if (f) { var b = buyer(); b[f.getAttribute('data-ck')] = f.value; setBuyer(b); if (f.getAttribute('data-ck') === 'country' && f.value && f.value !== 'Other') G.prefs.set('country', f.value); }
        if (e.target.matches('[data-att]')) { var atts = $$('[data-att]', root); $('[data-ck-next]', root).disabled = !atts.every(function (x) { return x.checked; }); }
      });
      root.addEventListener('submit', function (e) {
        if (!e.target.matches('[data-ckform]')) return;
        e.preventDefault();
        if (ck.step === 1) {
          var b = buyer(), miss = ['org', 'name', 'email', 'country'].filter(function (k) { return !String(b[k] || '').trim(); });
          if (!miss.length && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email)) miss = ['email'];
          if (miss.length) { ck.err = miss[0]; GS.refresh(); var el = $('#ck-' + miss[0]); if (el) el.focus(); G.toast(miss[0] === 'email' && b.email ? 'Please check the email address' : 'Please fill in ' + ({ org: 'your organisation', name: 'your name', email: 'your work email', country: 'your country' })[miss[0]], 'warn'); return; }
          ck.err = null;
        }
        ck.step++; GS.refresh(); window.scrollTo(0, 0); var h = $('.steps'); if (h) h.setAttribute('tabindex', '-1');
      });
      root.addEventListener('click', function (e) {
        if (e.target.closest('[data-ck-demo]')) { setBuyer(Object.assign({}, DEMO)); ck.err = null; GS.refresh(); return; }
        if (e.target.closest('[data-ck-back]')) { ck.step = Math.max(0, ck.step - 1); GS.refresh(); return; }
        if (e.target.closest('[data-ck-list]')) { ck.step = 1; GS.refresh(); window.scrollTo(0, 0); return; }
        if (e.target.closest('[data-ck-bid]')) {
          var r = GS.bidFromCart();
          if (!r.ok) { var why = $('[data-ck-why]', root); if (why) { why.setAttribute('tabindex', '-1'); why.focus(); } }
          return;
        }
        if (e.target.closest('[data-ck-place]')) {
          var groups = G.cart.byVendor(), b = buyer(), base = 'TG-' + String(Date.now()).slice(-5), all = orders();
          var o = { id: base, at: Date.now(), buyer: { org: b.org, name: b.name, email: b.email, country: b.country, focus: b.focus || '' }, attested: Date.now(), total: G.cart.total(),
            groups: groups.map(function (g, i) { return { id: base + '-' + LETTERS[i], vendor: g.vendor.slug, subtotal: g.subtotal, tracking: 'GR' + String(Date.now() + i * 7919).slice(-9) + (g.vendor.country_code || 'XX'), items: g.items.map(function (it) { return { listingId: it.listing.id, compound: it.listing.compound, size: it.listing.size, qty: it.qty, unit: it.listing.price_vial, subtotal: it.subtotal }; }) }; }) };
          all[base] = o; saveOrders(all); G.store.set('c.lastOrder', base);
          ck.step = 0; G.cart.clear();
          GS.go('checkout', { done: base });
        }
      });
    },
    unmount: function () { }
  });
  function confirmation(id) {
    var o = orders()[id];
    if (!o) return '<div class="wrap"><div class="page-h"></div><div class="empty"><b>That demo order isn\u2019t in this browser</b><a class="btn pri sm" href="#/track">Track an order</a></div></div>';
    return '<div class="wrap"><div class="page-h"><div class="kicker">Checkout</div><h1>Research-use checkout</h1><p class="lead">Demo: no payment is taken and nothing ships.</p></div>' +
      '<div class="two"><div style="display:grid;gap:14px"><div class="won"><span class="chip ok seal-anim" style="justify-self:start;font-size:13px;padding:5px 11px">' + IC.check + ' Demo order placed</span><h2>' + GS.plural(o.groups.length, 'order') + ', one per vendor</h2><p class="small muted">Nothing was charged and nothing will ship. On the live marketplace each vendor confirms your research-use details, then emails payment instructions and tracking.</p></div>' +
        o.groups.map(function (g) {
          var v = G.vendor(g.vendor);
          return '<div class="ordercard" data-luca="vendor:' + esc(v.slug) + '"><div class="oc-h"><div><div class="tiny">' + esc(v.name) + '</div><div class="oid" style="font-size:22px">' + esc(g.id) + '</div></div><b class="tnum" style="font-size:18px">' + F.usd(g.subtotal) + '</b></div>' +
            '<div class="small muted">' + g.items.map(function (it) { return it.qty + ' \u00d7 ' + esc(it.compound) + ' ' + esc(GS.sizeLabel(it.size)); }).join(' · ') + '</div>' + timeline(o, g, 3) +
            '<div class="formacts"><a class="btn pri sm" href="#/track/' + esc(g.id) + '">Track ' + esc(g.id) + '</a><span class="tiny" style="align-self:center">Pay ' + esc(v.name) + ' via ' + esc(GS.pays(v).join(', ')) + '</span></div></div>';
        }).join('') + '</div>' +
        '<aside class="sum sticky-col"><h3>Receipt preview</h3><div class="r"><span class="muted">Parent order</span><span class="oid">' + esc(o.id) + '</span></div>' + o.groups.map(function (g) { return '<div class="r"><span>' + esc(G.vendor(g.vendor).name) + '</span><span>' + F.usd(g.subtotal) + '</span></div>'; }).join('') +
        '<div class="r t"><span>Total</span><span>' + F.usd(o.total) + '</span></div><p class="tiny">Organisation: ' + esc(o.buyer.org) + '<br>Research-use attestation signed ' + new Date(o.attested).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) + '</p><a class="btn ghost block" href="#/compounds">Back to the catalog</a></aside></div></div>';
  }

  /* ====================== TRACK ====================== */
  var STEP_MS = 45000, trackTimer = null;
  var STAGES = [
    ['Order placed', 'Research buyer details and attestation saved with the order.'],
    ['Vendor research-use check', 'The vendor confirms your organisation and research use.'],
    ['Payment arranged with the vendor', 'Instructions for a method the vendor accepts. Nothing is paid on The Grey.'],
    ['Packed with lot paperwork', 'Lot numbers on the vials match the lab report on the listing.'],
    ['Shipped', 'Tracking number added.'],
    ['Delivered', 'Confirm delivery and rate the vendor.']
  ];
  function reached(at) { return Math.min(STAGES.length, 1 + Math.floor((Date.now() - at) / STEP_MS)); }
  /* An illustrative sample order, so a cold demo of Track (and Luca's track tour) has a timeline to show. Built on the
     fly: never stored as an order, never in GreyPage.orders(), and its first step claims no research-use attestation
     (C3: the track page never says an attestation was saved when it wasn't). */
  var SAMPLE_ID = 'TG-SAMPLE';
  GS.SAMPLE_ORDER = SAMPLE_ID;
  function sampleOrder() {
    var items = [{ compound: 'BPC-157', size: '10mg', qty: 20 }, { compound: 'TB-500', size: '10mg', qty: 10 }];
    var m = G.bidList.match(items).vendors.filter(function (x) { return !x.belowFloor; })[0];
    var v = m ? m.vendor : G.rankedVendors('score')[0];
    var t0 = G.store.get('c.sample.t0', 0);
    if (!t0 || Date.now() - t0 > 3600000) { t0 = Date.now() - 100000; G.store.set('c.sample.t0', t0); }
    return { kind: 'sample', order: { id: SAMPLE_ID, at: t0, sample: true }, groups: [{ id: SAMPLE_ID, vendor: v.slug, subtotal: m ? m.total : 0, tracking: 'GR-SAMPLE-' + (v.country_code || 'US'), items: items }] };
  }
  var SAMPLE_FIRST = ['Order placed', 'On a real order, this is where your research buyer details and attestation are saved.'];
  function timeline(o, g, limit, tracking) {
    var n = limit || STAGES.length;
    if (o.unattested) {   // a bid accepted without the research-use attestation: nothing moves until it is given
      var tm = function (t) { return new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
      var rows = [['done', 'Bid accepted', 'Research buyer details and attestation are not on file yet.', o.acceptedAt],
        ['now', 'Your research-use attestation', 'Needed before the vendor can confirm the order. Same details and statements as checkout.', null, '<button type="button" class="btn brass xs" data-att-open="' + esc(o.reqId) + '" aria-haspopup="dialog">Confirm research use</button>']]
        .concat(STAGES.slice(1).map(function (s) { return ['', s[0], s[1]]; })).slice(0, n);
      return '<ol class="tl" style="margin-top:4px">' + rows.map(function (x) {
        return '<li class="' + x[0] + '"><i class="dot">' + (x[0] === 'done' ? IC.check : '') + '</i><div><b>' + x[1] + '</b><span>' + x[2] + '</span>' + (x[3] ? '<em>' + tm(x[3]) + '</em>' : '') + (x[4] ? '<div style="margin-top:8px">' + x[4] + '</div>' : '') + '</div></li>';
      }).join('') + '</ol>';
    }
    var r = reached(o.at), S = o.sample ? [SAMPLE_FIRST].concat(STAGES.slice(1)) : STAGES;
    return '<ol class="tl" style="margin-top:4px">' + S.slice(0, n).map(function (s, i) {
      var cls = i < r ? 'done' : i === r ? 'now' : '';
      var extra = i === 4 && i < r && tracking ? ' <em>Tracking ' + esc(tracking) + '</em>' : '';
      return '<li class="' + cls + '"><i class="dot">' + (i < r ? IC.check : '') + '</i><div><b>' + s[0] + '</b><span>' + s[1] + extra + '</span>' + (i < r ? '<em>' + new Date(o.at + i * STEP_MS).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + '</em>' : '') + '</div></li>';
    }).join('') + '</ol>';
  }
  function findOrder(q) {
    q = String(q || '').trim().toUpperCase(); if (!q) return null;
    if (q === SAMPLE_ID) return sampleOrder();
    var all = orders();
    if (all[q]) return { kind: 'parent', order: all[q], groups: all[q].groups };
    var hit = null;
    Object.keys(all).forEach(function (k) { all[k].groups.forEach(function (g) { if (g.id === q) hit = { kind: 'vendor', order: all[k], groups: [g] }; }); });
    if (hit) return hit;
    var req = G.bids.all().filter(function (r) { return r.order && r.order.id.toUpperCase() === q; })[0];
    if (req) {
      var b = req.bids.filter(function (x) { return x.id === req.acceptedBid; })[0], att = GS.bidAtt(req.id);
      return { kind: 'bid', order: { id: req.order.id, at: att ? Math.max(req.acceptedAt, att.late ? att.at : 0) : req.acceptedAt, unattested: !att, reqId: req.id, acceptedAt: req.acceptedAt }, request: req, groups: [{ id: req.order.id, vendor: b.vendor, subtotal: b.total, tracking: req.order.tracking, items: b.lines.map(function (l) { return { compound: l.compound, size: l.size, qty: l.qty }; }) }] };
    }
    return null;
  }
  function pendingCard(pa) {
    var v = G.vendor(pa.vendor), poss = /s$/i.test(pa.vendorName) ? '\u2019' : '\u2019s';
    return '<section class="pendcard slide-in" data-luca="pending" data-luca-label="' + esc(pa.say) + '" aria-label="Pending bid acceptance" aria-labelledby="pend-h">' + GS.mono(v) +
      '<div class="pc-b"><div class="kicker">One step before the order</div><h2 id="pend-h">Confirm research use to accept ' + esc(pa.vendorName) + poss + ' bid</h2>' +
      '<p class="small muted">' + esc(pa.items) + ' · <b class="tnum" style="color:var(--ink)">' + F.usd(pa.total) + '</b> · request ' + esc(pa.reqId) + '. There\u2019s no order to track yet: it\u2019s created the moment you confirm the research-use form, and tracking starts then.</p>' +
      '<div class="formacts"><button type="button" class="btn brass sm" data-pend-resume aria-haspopup="dialog">' + IC.shield.replace('<svg', '<svg style="width:15px;height:15px"') + ' Confirm research use</button><a class="btn ghost sm" href="#/bid/' + esc(pa.reqId) + '">See all bids</a><button type="button" class="btn quiet sm" data-pend-drop>Not now</button></div></div></section>';
  }
  GS.route('track', {
    title: 'Track an order',
    events: ['ticket:new', 'c:pending', 'bid:accepted', 'bid:closed'],
    render: function (p) {
      var q = p.order || '', hit = q ? findOrder(q) : null, pa = hit ? null : GS.pendingAccept();
      var mine = []; var all = orders(); Object.keys(all).forEach(function (k) { all[k].groups.forEach(function (g) { mine.push({ id: g.id, vendor: g.vendor, at: all[k].at }); }); });
      G.bids.all().forEach(function (r) { if (r.order) { var b = r.bids.filter(function (x) { return x.id === r.acceptedBid; })[0]; mine.push({ id: r.order.id, vendor: b ? b.vendor : r.matched[0], at: r.acceptedAt, bid: true }); } });
      mine.sort(function (a, b) { return b.at - a.at; });
      var out = '', sampleBtn = '<a class="btn ghost sm" href="#/track/' + SAMPLE_ID + '">' + IC.box.replace('<svg', '<svg style="width:15px;height:15px"') + ' View a sample order</a>';
      if (q && !hit) out = '<div class="empty" style="margin-top:18px"><div class="ill">' + IC.box + '</div><b>No order ' + esc(q.toUpperCase()) + ' in this browser</b><p class="small">Demo orders live in this browser only. Place one from the cart, or accept a bid, to see tracking.</p>' + (mine.length ? '' : '<div class="formacts" style="justify-content:center">' + sampleBtn + '</div>') + '</div>';
      if (hit) {
        var sample = hit.kind === 'sample';
        out = (sample ? '<div class="notice samplenote" style="margin-top:18px">' + IC.info + '<span><b>Sample order · illustrative.</b> This is what tracking looks like once you check out, or accept a bid and confirm research use. Nothing was ordered.</span></div>' : '') +
          hit.groups.map(function (g) {
          var v = G.vendor(g.vendor), tk = G.tickets.all().filter(function (t) { return t.order === g.id; });
          return '<section class="ordercard' + (sample ? ' sample' : '') + '" style="margin-top:18px" data-luca="vendor:' + esc(v.slug) + '" aria-label="' + (sample ? 'Sample order' : 'Order ' + esc(g.id)) + '"><div class="oc-h"><div><div class="tiny">' + (hit.kind === 'bid' ? 'Accepted bid · ' : sample ? 'Sample · ' : '') + esc(v.name) + '</div><h2 class="oid" style="font-size:26px">' + esc(g.id) + '</h2><div class="small muted" style="margin-top:4px">' + g.items.map(function (it) { return it.qty + ' \u00d7 ' + esc(it.compound) + ' ' + esc(GS.sizeLabel(it.size)); }).join(' · ') + '</div></div><div class="oc-amt"><b class="tnum" style="font-size:20px">' + F.usd(g.subtotal) + '</b><div class="tiny">' + esc(GS.pays(v).join(' · ')) + '</div></div></div>' +
            '<div class="two even" style="gap:22px"><div>' + timeline(hit.order, g, null, g.tracking) + '<p class="tiny">' + (hit.order.unattested ? 'The timeline starts once research use is confirmed.' : 'Demo timeline: it moves one step every 45 seconds so you can watch it.') + '</p></div>' +
            (sample ? '<div style="display:grid;gap:12px;align-content:start"><div class="panel" style="background:var(--surface-2);border:0"><h3 style="font-size:16px">Try it for real</h3><p class="small muted" style="margin:4px 0 12px">Check out from your cart, or send a Bid List and accept the best bid. Your own order, with its own number and tracking, shows up here.</p><div class="formacts"><button type="button" class="btn pri sm" data-act="bidlist-open">Start a Bid List</button><a class="btn ghost sm" href="#/compounds">Shop by compound</a></div></div></div></div></section>' :
            '<div style="display:grid;gap:12px;align-content:start"><div class="panel" style="background:var(--surface-2);border:0"><h3 style="font-size:16px">Something wrong with this order?</h3><p class="small muted" style="margin:4px 0 10px">The Grey mediates between you and the vendor. Disputes open within 14 days of delivery.</p>' +
              '<form class="form" data-ticket="' + esc(g.id) + '" data-vendor="' + esc(v.slug) + '" style="gap:10px"><div class="f"><label for="tk-' + esc(g.id) + '">What happened?</label><select id="tk-' + esc(g.id) + '" name="topic"><option>Late delivery</option><option>Damaged or missing vial</option><option>Lot doesn\u2019t match the lab report</option><option>Payment instructions</option><option>Something else</option></select></div>' +
              '<div class="f"><label for="tkd-' + esc(g.id) + '">Details (optional)</label><textarea id="tkd-' + esc(g.id) + '" name="summary" placeholder="A sentence or two is plenty"></textarea></div><button class="btn pri sm" type="submit" style="justify-self:start">Open a support ticket</button></form>' +
              (tk.length ? '<div style="margin-top:12px;display:grid;gap:8px">' + tk.map(function (t) { return '<div class="small" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="chip ' + (t.priority === 'high' ? 'warn' : 'ok') + '">' + esc(t.id) + '</span>' + esc(t.topic) + ' · reply ' + esc(t.eta) + '</div>'; }).join('') + '</div>' : '') +
              '</div><button type="button" class="btn ghost sm" style="justify-self:start" data-luca-ask="Where is my order ' + esc(g.id) + '?">' + IC.chat + ' Ask Luca about this order</button></div></div></section>');
        }).join('');
      }
      return '<div class="wrap"><div class="page-h"><div class="kicker">Orders</div><h1>Track an order</h1><p class="lead">Enter the order number from your confirmation. Each vendor\u2019s order has its own number and tracking.</p>' +
        '<form class="trackform" data-trackform role="search"><label class="sr" for="trk">Order number</label><input id="trk" name="o" value="' + esc(q.toUpperCase()) + '" placeholder="TG-12345-A" autocomplete="off"><button class="btn pri" type="submit">Track</button></form>' +
        (mine.length && !hit ? '<div class="chips" style="margin-top:14px"><span class="tiny" style="align-self:center;margin-right:4px">In this browser:</span>' + mine.slice(0, 8).map(function (m) { return '<a class="chip line" style="text-decoration:none" href="#/track/' + esc(m.id) + '">' + esc(m.id) + ' · ' + esc(G.vendor(m.vendor).name) + '</a>'; }).join('') + '</div>' : '') +
        '</div>' + (pa ? pendingCard(pa) : '') + out + (!q && !mine.length && !pa ? '<div class="empty" style="margin-top:12px"><div class="ill">' + IC.box + '</div><b>No orders in this browser yet</b><p class="small">Place a demo order from your cart, or accept a bid, and it shows up here. Or open a sample order to see the timeline.</p><div class="formacts" style="justify-content:center">' + sampleBtn + '<a class="btn pri sm" href="#/compounds">Shop by compound</a></div></div>' : '') + '</div>';
    },
    mount: function (root, p) {
      root.addEventListener('click', function (e) {
        var ao = e.target.closest('[data-att-open]'); if (ao) { GS.attestSheet(ao.getAttribute('data-att-open')); return; }
        var pa = GS.pendingAccept();
        if (e.target.closest('[data-pend-resume]')) { if (pa) GS.attestSheet(pa.reqId, pa.bidId); else GS.refresh(); return; }
        if (e.target.closest('[data-pend-drop]')) { dropPending(); GS.announce('Okay. The bid stays open on the bid page.'); }
      });
      root.addEventListener('submit', function (e) {
        if (e.target.matches('[data-trackform]')) { e.preventDefault(); var v = e.target.elements.o.value.trim().toUpperCase(); GS.go('track', v ? { order: v } : {}); return; }
        var f = e.target.closest('[data-ticket]');
        if (f) {
          e.preventDefault();
          var topic = f.elements.topic.value, sum = f.elements.summary.value.trim();
          var t = G.tickets.create({ topic: topic, summary: sum || topic + ' on order ' + f.getAttribute('data-ticket'), vendor: f.getAttribute('data-vendor'), order: f.getAttribute('data-ticket'), priority: /Damaged|match/.test(topic) ? 'high' : 'normal' });
          G.toast('Ticket ' + t.id + ' opened. A reply comes ' + t.eta + '.', 'ok');
        }
      });
      if (p.order) trackTimer = setInterval(function () { if (!document.hidden && !document.activeElement.closest('form')) GS.refresh(); }, 15000);
    },
    unmount: function () { clearInterval(trackTimer); trackTimer = null; }
  });
})();
