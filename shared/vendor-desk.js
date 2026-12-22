/* The Grey concept preview: Vendor Desk (window.GreyVendorDesk).
   What a vendor sees when buyers send bid requests. The visitor acts as one vendor; many of The Grey's vendors are
   in China, so every visible string comes from one table in English and Simplified Chinese (default: Chinese).
   Vendor and compound names stay in Latin script.

   GreyVendorDesk.mount(el, {theme: 'a'|'b'|'c', lang?: 'zh'|'en'}) -> {destroy(), setLang(l), select(id), lang()}
     - language remembered in localStorage 'grey.v1.desk.lang' (via Grey.store; default 'zh')
     - emits Grey.emit('desk:lang', {lang}) on a language switch, Grey.emit('desk:select', {id}) on selection
     - listens: desk:change and bid:* (re-render), desk:lang / desk:select from others (Luca) to follow along
     - data-luca keys: desk.vendor, desk.lang, desk.stats, desk.inbox, desk.offer, desk.send
   GreyVendorDesk.t(key, lang, vars) gives any string from the table (for Luca). Plain ES5, classes prefixed gvd-.
   Uses only window.Grey (grey-core.js): Grey.desk, Grey.bids, Grey.fmt, Grey.vendors. No network, no fixed UI. */
(function () {
  'use strict';

  /* ---------- strings: one EN / ZH table ---------- */
  var S = {
    en: {
      eyebrow: 'Vendor desk', title: 'Bid requests from buyers',
      sub: 'Buyers send their list to every vendor who stocks it. You have 24 hours to send your best offer. The buyer never names a price: you decide.',
      actingAs: 'Acting as', langLabel: 'Language', demo: 'Demo', demoNote: 'Demo: you\u2019re acting as a vendor. Offers you send on your own requests land in your bid room.',
      score: 'Grey Score', worldwide: 'Ships worldwide',
      stNew: 'New requests', stWaiting: 'Waiting on the buyer', stWon: 'Won', stLost: 'Lost',
      inbox: 'Inbox', inboxCount: '{n} requests', empty: 'No bid requests yet. When a buyer sends a list you stock, it lands here.',
      chip_new: 'New', chip_better: 'Better offer requested', chip_offered: 'Offer sent', chip_won: 'Won', chip_lost: 'Won by another vendor', chip_expired: 'Expired', chip_passed: 'Buyer passed',
      sentTo: 'Sent to {n} vendors who stock it', closesIn: 'Closes in', yourList: 'Your listed total', yourOffer: 'Your offer', mineTag: 'Your request \u00b7 demo',
      more: '+{n} more', received: 'Received {ago}', closed: 'Closed',
      request: 'Request', back: 'All requests', selectOne: 'Select a request to see the buyer\u2019s list and send an offer.',
      message: 'This buyer sent their list to {n} vendors who stock it. Send your best offer to win it.',
      items: 'The buyer\u2019s list', yourPrice: 'your listed price', shipping: 'Shipping', free: 'Free', subtotal: 'Items',
      lowest: 'Lowest listed on The Grey: {x}', youLowest: 'You\u2019re the lowest listed', toBeat: 'to beat',
      offerTitle: 'Your offer', offerTitleBetter: 'Your better offer', sugUnderFirst: '3% under your first offer', sugUnderFirst6: '6% under your first offer', offerHelp: 'Offer whatever you\u2019re comfortable with: a lower total, a % off, or free shipping. It has to come in under your own listed prices.',
      kindLabel: 'Offer type', k_total: 'Total price ($)', k_pct: '% off', k_freeship: 'Free shipping',
      f_total: 'Order total, shipping included', f_pct: 'Percent off the whole order', f_extra: 'Plus % off (optional)',
      sugBeat: 'Beat the lowest listed', sugUnder: '5% under your list',
      qTotal: 'Buyer pays', qSaves: 'Buyer saves', qVsList: 'vs your listed price of {x}', qBeats: 'Beats the lowest listed price',
      qEmpty: 'Enter your offer to see what the buyer pays.',
      note: 'Note to the buyer (optional)', notePh: 'e.g. Fresh lot, COA dated this quarter. Ships within 48 hours.',
      send: 'Send offer', sendBetter: 'Send better offer', sendFine: 'Only this buyer sees your offer. Other vendors never do.',
      e_empty: 'Enter an amount first.', 'e_above-list': 'That isn\u2019t below your listed total of {x}. An offer has to beat your own listed prices.',
      'e_too-low': 'That\u2019s more than half off your listed total of {x}. The Grey doesn\u2019t accept fire-sale offers.',
      e_closed: 'This request is closed.', e_already: 'You already have an offer waiting with this buyer.', e_notinvited: 'You weren\u2019t invited to this request.',
      'e_not-better': 'A better offer has to come in under your first offer of {x}.',
      sentOk: 'Offer sent to the buyer.',
      w_offered: 'Waiting for the buyer', w_offeredSub: 'Your offer is in. The buyer can accept it any time before the request closes.',
      w_better: 'The buyer asked for a better offer', w_betterSub: 'They passed on your offer of {x}. You can send one better offer.',
      w_won: 'You won this order \u00b7 ship within 48 hours', w_wonSub: 'The buyer accepted your offer of {x}.', order: 'Order',
      trackLabel: 'Add tracking', trackPh: 'Tracking number', trackSave: 'Save', trackEdit: 'Edit', trackSaved: 'Tracking {n} saved. The buyer can follow it from their order (demo).',
      w_lost: 'This request was won by another vendor.', w_lostSub: 'The Grey never tells vendors who won or at what price.',
      w_expired: 'The 24 hours ran out.', w_expiredSub: 'The buyer didn\u2019t accept an offer in time. The request went back to them.', w_expiredNone: 'No offer was sent.',
      w_passed: 'The buyer passed on your better offer.', w_passedSub: 'One better offer per request. This one is closed for you.',
      prevOffer: 'Your first offer', yourNote: 'Your note', sentAt: 'Sent {ago}',
      bidRoom: 'See it in your bid room (demo)',
      a_selected: 'Request {id} selected.', a_won: 'You won {id}.', a_lost: '{id} was won by another vendor.', a_better: 'The buyer asked for a better offer on {id}.', a_expired: '{id} expired.',
      justNow: 'just now', minAgo: '{n} min ago', hAgo: '{n} h ago', dAgo: '{n} d ago',
      lbl_price: 'Lower price', lbl_pct: '{n}% off the whole order', lbl_free: 'Free shipping', lbl_freePct: 'Free shipping + {n}% off', lbl_beat: 'Beats the lowest listed price', lbl_better: 'Better offer', lbl_list: 'Listed prices'
    },
    zh: {
      eyebrow: '\u4f9b\u5e94\u5546\u5de5\u4f5c\u53f0', title: '\u4e70\u5bb6\u8be2\u4ef7',
      sub: '\u4e70\u5bb6\u4f1a\u628a\u91c7\u8d2d\u6e05\u5355\u53d1\u7ed9\u6240\u6709\u6709\u73b0\u8d27\u7684\u4f9b\u5e94\u5546\u3002\u60a8\u6709 24 \u5c0f\u65f6\u63d0\u4ea4\u6700\u4f18\u62a5\u4ef7\u3002\u4e70\u5bb6\u4e0d\u4f1a\u51fa\u4ef7\uff0c\u62a5\u4ef7\u7531\u60a8\u51b3\u5b9a\u3002',
      actingAs: '\u5f53\u524d\u8eab\u4efd', langLabel: '\u8bed\u8a00', demo: '\u6f14\u793a', demoNote: '\u6f14\u793a\u6a21\u5f0f\uff1a\u60a8\u6b63\u4ee5\u4f9b\u5e94\u5546\u8eab\u4efd\u64cd\u4f5c\u3002\u60a8\u5bf9\u81ea\u5df1\u53d1\u8d77\u7684\u8be2\u4ef7\u6240\u63d0\u4ea4\u7684\u62a5\u4ef7\uff0c\u4f1a\u51fa\u73b0\u5728\u60a8\u7684\u7ade\u4ef7\u5ba4\u4e2d\u3002',
      score: 'Grey Score', worldwide: '\u5168\u7403\u914d\u9001',
      stNew: '\u65b0\u8be2\u4ef7', stWaiting: '\u7b49\u5f85\u4e70\u5bb6\u56de\u590d', stWon: '\u5df2\u4e2d\u6807', stLost: '\u672a\u4e2d\u6807',
      inbox: '\u6536\u4ef6\u7bb1', inboxCount: '\u5171 {n} \u6761\u8be2\u4ef7', empty: '\u6682\u65e0\u8be2\u4ef7\u3002\u4e70\u5bb6\u53d1\u9001\u60a8\u6709\u73b0\u8d27\u7684\u6e05\u5355\u540e\uff0c\u4f1a\u663e\u793a\u5728\u8fd9\u91cc\u3002',
      chip_new: '\u65b0\u8be2\u4ef7', chip_better: '\u4e70\u5bb6\u8981\u6c42\u66f4\u4f18\u62a5\u4ef7', chip_offered: '\u5df2\u62a5\u4ef7', chip_won: '\u5df2\u4e2d\u6807', chip_lost: '\u5df2\u7531\u5176\u4ed6\u4f9b\u5e94\u5546\u4e2d\u6807', chip_expired: '\u5df2\u8fc7\u671f', chip_passed: '\u4e70\u5bb6\u672a\u63a5\u53d7',
      sentTo: '\u5df2\u53d1\u9001\u7ed9 {n} \u5bb6\u6709\u73b0\u8d27\u7684\u4f9b\u5e94\u5546', closesIn: '\u8ddd\u622a\u6b62', yourList: '\u60a8\u7684\u6807\u4ef7\u5408\u8ba1', yourOffer: '\u60a8\u7684\u62a5\u4ef7', mineTag: '\u60a8\u53d1\u8d77\u7684\u8be2\u4ef7 \u00b7 \u6f14\u793a',
      more: '\u53e6\u6709 {n} \u9879', received: '{ago}\u6536\u5230', closed: '\u5df2\u622a\u6b62',
      request: '\u8be2\u4ef7\u5355', back: '\u5168\u90e8\u8be2\u4ef7', selectOne: '\u8bf7\u9009\u62e9\u4e00\u6761\u8be2\u4ef7\uff0c\u67e5\u770b\u4e70\u5bb6\u6e05\u5355\u5e76\u63d0\u4ea4\u62a5\u4ef7\u3002',
      message: '\u8be5\u4e70\u5bb6\u5df2\u5c06\u91c7\u8d2d\u6e05\u5355\u53d1\u7ed9 {n} \u5bb6\u6709\u73b0\u8d27\u7684\u4f9b\u5e94\u5546\u3002\u63d0\u4ea4\u60a8\u7684\u6700\u4f18\u62a5\u4ef7\uff0c\u5373\u53ef\u8d62\u5f97\u8fd9\u7b14\u8ba2\u5355\u3002',
      items: '\u4e70\u5bb6\u91c7\u8d2d\u6e05\u5355', yourPrice: '\u60a8\u7684\u6807\u4ef7', shipping: '\u8fd0\u8d39', free: '\u5305\u90ae', subtotal: '\u8d27\u54c1\u5c0f\u8ba1',
      lowest: 'The Grey \u5e73\u53f0\u6700\u4f4e\u6807\u4ef7\uff1a{x}', youLowest: '\u60a8\u7684\u6807\u4ef7\u5df2\u662f\u5e73\u53f0\u6700\u4f4e', toBeat: '\u4e89\u53d6\u4f4e\u4e8e\u6b64\u4ef7',
      offerTitle: '\u60a8\u7684\u62a5\u4ef7', offerTitleBetter: '\u60a8\u7684\u66f4\u4f18\u62a5\u4ef7', sugUnderFirst: '\u6bd4\u9996\u6b21\u62a5\u4ef7\u4f4e 3%', sugUnderFirst6: '\u6bd4\u9996\u6b21\u62a5\u4ef7\u4f4e 6%', offerHelp: '\u62a5\u4ef7\u65b9\u5f0f\u7531\u60a8\u51b3\u5b9a\uff1a\u66f4\u4f4e\u603b\u4ef7\u3001\u6574\u5355\u6298\u6263\u6216\u5305\u90ae\u5747\u53ef\uff0c\u4f46\u987b\u4f4e\u4e8e\u60a8\u81ea\u5df1\u7684\u6807\u4ef7\u3002',
      kindLabel: '\u62a5\u4ef7\u65b9\u5f0f', k_total: '\u603b\u4ef7\uff08$\uff09', k_pct: '\u6298\u6263\uff08%\uff09', k_freeship: '\u5305\u90ae',
      f_total: '\u8ba2\u5355\u603b\u4ef7\uff08\u542b\u8fd0\u8d39\uff09', f_pct: '\u6574\u5355\u4f18\u60e0\u767e\u5206\u6bd4', f_extra: '\u53e6\u52a0\u4f18\u60e0 %\uff08\u53ef\u9009\uff09',
      sugBeat: '\u4f4e\u4e8e\u5e73\u53f0\u6700\u4f4e\u6807\u4ef7', sugUnder: '\u6bd4\u6807\u4ef7\u4f4e 5%',
      qTotal: '\u4e70\u5bb6\u5b9e\u4ed8', qSaves: '\u4e70\u5bb6\u8282\u7701', qVsList: '\u76f8\u5bf9\u60a8\u7684\u6807\u4ef7 {x}', qBeats: '\u4f4e\u4e8e\u5e73\u53f0\u6700\u4f4e\u6807\u4ef7',
      qEmpty: '\u586b\u5199\u62a5\u4ef7\u540e\uff0c\u8fd9\u91cc\u4f1a\u663e\u793a\u4e70\u5bb6\u5b9e\u4ed8\u91d1\u989d\u3002',
      note: '\u7ed9\u4e70\u5bb6\u7684\u7559\u8a00\uff08\u53ef\u9009\uff09', notePh: '\u4f8b\u5982\uff1a\u65b0\u6279\u6b21\uff0c\u9644\u672c\u5b63\u5ea6 COA\uff0c48 \u5c0f\u65f6\u5185\u53d1\u8d27\u3002',
      send: '\u63d0\u4ea4\u62a5\u4ef7', sendBetter: '\u63d0\u4ea4\u66f4\u4f18\u62a5\u4ef7', sendFine: '\u60a8\u7684\u62a5\u4ef7\u4ec5\u8be5\u4e70\u5bb6\u53ef\u89c1\uff0c\u5176\u4ed6\u4f9b\u5e94\u5546\u770b\u4e0d\u5230\u3002',
      e_empty: '\u8bf7\u5148\u586b\u5199\u91d1\u989d\u3002', 'e_above-list': '\u8be5\u62a5\u4ef7\u672a\u4f4e\u4e8e\u60a8\u7684\u6807\u4ef7\u5408\u8ba1 {x}\u3002\u62a5\u4ef7\u987b\u4f4e\u4e8e\u60a8\u81ea\u5df1\u7684\u6807\u4ef7\u3002',
      'e_too-low': '\u4f18\u60e0\u5df2\u8d85\u8fc7\u6807\u4ef7\u5408\u8ba1 {x} \u7684\u4e00\u534a\u3002The Grey \u4e0d\u63a5\u53d7\u8fc7\u4f4e\u7684\u62a5\u4ef7\u3002',
      e_closed: '\u8be5\u8be2\u4ef7\u5df2\u5173\u95ed\u3002', e_already: '\u60a8\u5df2\u6709\u4e00\u4efd\u62a5\u4ef7\u5728\u7b49\u5f85\u4e70\u5bb6\u56de\u590d\u3002', e_notinvited: '\u60a8\u4e0d\u5728\u672c\u6b21\u8be2\u4ef7\u7684\u53d7\u9080\u540d\u5355\u4e2d\u3002',
      'e_not-better': '\u66f4\u4f18\u62a5\u4ef7\u987b\u4f4e\u4e8e\u60a8\u9996\u6b21\u62a5\u4ef7 {x}\u3002',
      sentOk: '\u62a5\u4ef7\u5df2\u53d1\u9001\u7ed9\u4e70\u5bb6\u3002',
      w_offered: '\u7b49\u5f85\u4e70\u5bb6\u51b3\u5b9a', w_offeredSub: '\u60a8\u7684\u62a5\u4ef7\u5df2\u9001\u8fbe\u3002\u8be2\u4ef7\u622a\u6b62\u524d\uff0c\u4e70\u5bb6\u53ef\u968f\u65f6\u63a5\u53d7\u3002',
      w_better: '\u4e70\u5bb6\u5e0c\u671b\u60a8\u7ed9\u51fa\u66f4\u4f18\u62a5\u4ef7', w_betterSub: '\u4e70\u5bb6\u672a\u63a5\u53d7\u60a8 {x} \u7684\u62a5\u4ef7\u3002\u60a8\u8fd8\u53ef\u4ee5\u518d\u63d0\u4ea4\u4e00\u6b21\u66f4\u4f18\u62a5\u4ef7\u3002',
      w_won: '\u60a8\u5df2\u4e2d\u6807 \u00b7 \u8bf7\u4e8e 48 \u5c0f\u65f6\u5185\u53d1\u8d27', w_wonSub: '\u4e70\u5bb6\u5df2\u63a5\u53d7\u60a8 {x} \u7684\u62a5\u4ef7\u3002', order: '\u8ba2\u5355\u53f7',
      trackLabel: '\u6dfb\u52a0\u7269\u6d41\u5355\u53f7', trackPh: '\u7269\u6d41\u5355\u53f7', trackSave: '\u4fdd\u5b58', trackEdit: '\u4fee\u6539', trackSaved: '\u7269\u6d41\u5355\u53f7 {n} \u5df2\u4fdd\u5b58\uff0c\u4e70\u5bb6\u53ef\u5728\u8ba2\u5355\u4e2d\u67e5\u770b\uff08\u6f14\u793a\uff09\u3002',
      w_lost: '\u8be5\u8be2\u4ef7\u5df2\u7531\u5176\u4ed6\u4f9b\u5e94\u5546\u4e2d\u6807\u3002', w_lostSub: 'The Grey \u4e0d\u4f1a\u5411\u4f9b\u5e94\u5546\u900f\u9732\u4e2d\u6807\u65b9\u6216\u6210\u4ea4\u4ef7\u3002',
      w_expired: '24 \u5c0f\u65f6\u62a5\u4ef7\u671f\u5df2\u7ed3\u675f\u3002', w_expiredSub: '\u4e70\u5bb6\u672a\u5728\u65f6\u9650\u5185\u63a5\u53d7\u4efb\u4f55\u62a5\u4ef7\uff0c\u8be5\u8be2\u4ef7\u5df2\u9000\u56de\u7ed9\u4e70\u5bb6\u3002', w_expiredNone: '\u60a8\u672a\u63d0\u4ea4\u62a5\u4ef7\u3002',
      w_passed: '\u4e70\u5bb6\u672a\u63a5\u53d7\u60a8\u7684\u66f4\u4f18\u62a5\u4ef7\u3002', w_passedSub: '\u6bcf\u6761\u8be2\u4ef7\u4ec5\u53ef\u63d0\u4ea4\u4e00\u6b21\u66f4\u4f18\u62a5\u4ef7\uff0c\u672c\u6761\u5df2\u5bf9\u60a8\u5173\u95ed\u3002',
      prevOffer: '\u60a8\u7684\u9996\u6b21\u62a5\u4ef7', yourNote: '\u60a8\u7684\u7559\u8a00', sentAt: '{ago}\u63d0\u4ea4',
      bidRoom: '\u5728\u60a8\u7684\u7ade\u4ef7\u5ba4\u4e2d\u67e5\u770b\uff08\u6f14\u793a\uff09',
      a_selected: '\u5df2\u9009\u62e9\u8be2\u4ef7\u5355 {id}\u3002', a_won: '\u60a8\u5df2\u8d62\u5f97 {id}\u3002', a_lost: '{id} \u5df2\u7531\u5176\u4ed6\u4f9b\u5e94\u5546\u4e2d\u6807\u3002', a_better: '\u4e70\u5bb6\u5e0c\u671b\u60a8\u5bf9 {id} \u7ed9\u51fa\u66f4\u4f18\u62a5\u4ef7\u3002', a_expired: '{id} \u5df2\u8fc7\u671f\u3002',
      justNow: '\u521a\u521a', minAgo: '{n} \u5206\u949f\u524d', hAgo: '{n} \u5c0f\u65f6\u524d', dAgo: '{n} \u5929\u524d',
      lbl_price: '\u66f4\u4f4e\u603b\u4ef7', lbl_pct: '\u6574\u5355\u4f18\u60e0 {n}%', lbl_free: '\u5305\u90ae', lbl_freePct: '\u5305\u90ae + \u4f18\u60e0 {n}%', lbl_beat: '\u4f4e\u4e8e\u5e73\u53f0\u6700\u4f4e\u6807\u4ef7', lbl_better: '\u66f4\u4f18\u62a5\u4ef7', lbl_list: '\u6309\u6807\u4ef7'
    }
  };
  var REGION_ZH = { 'China': '\u4e2d\u56fd', 'United Kingdom': '\u82f1\u56fd', 'Canada': '\u52a0\u62ff\u5927', 'Australia': '\u6fb3\u5927\u5229\u4e9a', 'Germany': '\u5fb7\u56fd',
    'Netherlands': '\u8377\u5170', 'India': '\u5370\u5ea6', 'United States': '\u7f8e\u56fd', 'Singapore': '\u65b0\u52a0\u5761', 'United Arab Emirates': '\u963f\u8054\u914b' };

  function t(key, lang, vars) {
    var tbl = S[lang] || S.zh, s = tbl[key] != null ? tbl[key] : (S.en[key] != null ? S.en[key] : key);
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    return s;
  }

  var G = function () { return window.Grey; };
  function esc(s) { return G().fmt.esc(s); }
  function usd(n) { return G().fmt.usd(n); }
  function readLang() {
    var v = null; try { v = localStorage.getItem('grey.v1.desk.lang'); } catch (e) { /* private mode */ }
    if (v && v.charAt(0) === '"') { try { v = JSON.parse(v); } catch (e2) { v = null; } }
    return v === 'en' || v === 'zh' ? v : null;
  }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.]/g, '')); return isNaN(n) ? 0 : n; }
  function reduced() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  var uidN = 0;

  // labels from the core are English; show them in the desk language
  function offerLabel(b, lang) {
    if (!b) return '';
    var lbl = (b.offer && b.offer.label) || b.label || '', kind = b.offer && b.offer.kind, m;
    var beat = /beats the lowest listed price/i.test(lbl);
    if (kind === 'better' || /^Better offer/.test(lbl)) return t('lbl_better', lang);
    if ((m = /^Free shipping \+ (\d+)% off/.exec(lbl))) return t('lbl_freePct', lang, { n: m[1] }) + (beat ? ' \u00b7 ' + t('lbl_beat', lang) : '');
    if (/^Free shipping/.test(lbl)) return t('lbl_free', lang) + (beat ? ' \u00b7 ' + t('lbl_beat', lang) : '');
    if ((m = /^(\d+)% off/.exec(lbl))) return t('lbl_pct', lang, { n: m[1] });
    if (beat) return t('lbl_beat', lang);
    if (/^Listed/.test(lbl)) return t('lbl_list', lang);
    return t('lbl_price', lang);
  }
  function ago(ts, lang) {
    var s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return t('justNow', lang); var m = Math.round(s / 60); if (m < 60) return t('minAgo', lang, { n: m });
    var h = Math.round(m / 60); if (h < 48) return t('hAgo', lang, { n: h }); return t('dAgo', lang, { n: Math.round(h / 24) });
  }
  function region(r, lang) { return lang === 'zh' ? (REGION_ZH[r] || r) : r; }
  var OPEN = { 'new': 1, better: 1, offered: 1 };

  function ico(name) {
    var p = {
      back: '<path d="M15 18l-6-6 6-6"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
      send: '<path d="M4 12l15-7-5 15-3-6-7-2z"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4V8z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
      bolt: '<path d="M13 3L5 13h6l-1 8 8-10h-6l1-8z"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', mail: '<path d="M4 6h16v12H4z"/><path d="M4 7l8 6 8-6"/>',
      chev: '<path d="M7 10l5 5 5-5"/>', x: '<path d="M7 7l10 10M17 7L7 17"/>', star: '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z"/>'
    }[name] || '';
    return '<svg class="gvd-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + p + '</svg>';
  }

  /* ---------- mount ---------- */
  function mount(el, opts) {
    opts = opts || {};
    if (!el || !window.Grey || !window.Grey.desk) { if (window.console) console.error('GreyVendorDesk: load grey-data.js and grey-core.js first'); return { destroy: function () {}, setLang: function () {}, select: function () {}, lang: function () { return 'zh'; } }; }
    var Gy = window.Grey, Desk = Gy.desk, uid = 'gvd' + (++uidN);
    var theme = /^(a|b|c)$/.test(opts.theme) ? opts.theme : 'a';
    var st = { lang: opts.lang === 'en' || opts.lang === 'zh' ? opts.lang : (readLang() || 'zh'), sel: null, detail: false, forms: {}, sig: '', vendor: null, statuses: {}, flash: null };
    var tracking = Gy.store.get('desk.tracking', {}) || {};
    var unsubs = [], tick = null, pending = null, alive = true, liveQ = null, liveT = 0, liveTimer = null, selfEmit = false;

    el.innerHTML = '';
    el.classList.add('gvd', 'gvd--' + theme);
    el.innerHTML =
      '<header class="gvd-head"></header>' +
      '<div class="gvd-body"><section class="gvd-inbox" aria-labelledby="' + uid + '-ib"></section><section class="gvd-detail" aria-live="off" tabindex="-1"></section></div>' +
      '<p class="gvd-sr" role="status" aria-live="polite" aria-atomic="true"></p>';
    var head = el.querySelector('.gvd-head'), inboxEl = el.querySelector('.gvd-inbox'), detailEl = el.querySelector('.gvd-detail'), liveEl = el.querySelector('.gvd-sr');

    function L(k, v) { return t(k, st.lang, v); }
    function announce(msg) {   // throttled aria-live
      liveQ = msg; var now = Date.now(), wait = Math.max(0, 1400 - (now - liveT));
      if (liveTimer) return;
      liveTimer = setTimeout(function () { liveTimer = null; if (!alive) return; liveT = Date.now(); liveEl.textContent = ''; liveEl.textContent = liveQ; }, wait);
    }
    function narrow() { return el.getBoundingClientRect().width < 760; }

    /* ----- header: title, language switch, vendor picker, stats, demo note ----- */
    function renderHead() {
      var cur = Desk.vendor(), cv = Gy.vendor(cur) || {};
      var vs = Gy.vendors().filter(function (v) { return !Gy.isPlaceholder(v); });
      var groups = {}, order = [];
      vs.forEach(function (v) { if (!groups[v.region]) { groups[v.region] = []; order.push(v.region); } groups[v.region].push(v); });
      order.sort(function (a, b) { return (b === 'China') - (a === 'China') || a.localeCompare(b); });
      var sel = order.map(function (r) {
        return '<optgroup label="' + esc(region(r, st.lang)) + '">' + groups[r].sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (v) {
          return '<option value="' + esc(v.slug) + '"' + (v.slug === cur ? ' selected' : '') + '>' + esc(v.name) + ' \u00b7 ' + Gy.fmt.score(v.grey_score) + ' \u00b7 ' + esc(region(v.region, st.lang)) + '</option>';
        }).join('') + '</optgroup>';
      }).join('');
      var band = Gy.fmt.scoreBand(cv.grey_score || 0);
      head.innerHTML =
        '<div class="gvd-head__top">' +
          '<div class="gvd-head__titles"><p class="gvd-eyebrow"><span class="gvd-dot" aria-hidden="true"></span>' + esc(L('eyebrow')) + '</p>' +
          '<h2 class="gvd-title">' + esc(L('title')) + '</h2><p class="gvd-sub">' + esc(L('sub')) + '</p></div>' +
          '<div class="gvd-lang" role="group" aria-label="' + esc(L('langLabel')) + '" data-luca="desk.lang">' +
            '<button type="button" class="gvd-lang__b" data-gvd-lang="en" lang="en" aria-pressed="' + (st.lang === 'en') + '">EN</button>' +
            '<button type="button" class="gvd-lang__b" data-gvd-lang="zh" lang="zh-Hans" aria-pressed="' + (st.lang === 'zh') + '">\u4e2d\u6587</button>' +
          '</div>' +
        '</div>' +
        '<div class="gvd-head__row">' +
          '<div class="gvd-vendor" data-luca="desk.vendor">' +
            '<label class="gvd-label" for="' + uid + '-v">' + esc(L('actingAs')) + '</label>' +
            '<div class="gvd-vendor__pick"><span class="gvd-mono" aria-hidden="true" style="--h:' + (cv.hue || 40) + '">' + esc(cv.initial || (cv.name || '?').charAt(0)) + '</span>' +
              '<div class="gvd-select"><select id="' + uid + '-v" data-gvd-vendor>' + sel + '</select>' + ico('chev') + '</div></div>' +
            '<p class="gvd-vendor__meta"><span class="gvd-score gvd-score--' + band + '">' + esc(L('score')) + ' <b>' + Gy.fmt.score(cv.grey_score) + '</b></span>' +
              '<span>' + esc(region(cv.region || '', st.lang)) + '</span>' + (cv.ships_worldwide ? '<span>' + esc(L('worldwide')) + '</span>' : '') + '</p>' +
          '</div>' +
          '<dl class="gvd-stats" data-luca="desk.stats"></dl>' +
        '</div>' +
        '<p class="gvd-demo"><span class="gvd-demo__tag">' + esc(L('demo')) + '</span>' + esc(L('demoNote')) + '</p>';
      renderStats();
    }
    function renderStats() {
      var s = Desk.stats(), dl = head.querySelector('.gvd-stats'); if (!dl) return;
      var cells = [['stNew', s.open, 'new'], ['stWaiting', s.waiting, 'waiting'], ['stWon', s.won, 'won'], ['stLost', s.lost, 'lost']];
      dl.innerHTML = cells.map(function (c) { return '<div class="gvd-stat gvd-stat--' + c[2] + '"><dt>' + esc(L(c[0])) + '</dt><dd class="gvd-num">' + c[1] + '</dd></div>'; }).join('');
    }

    /* ----- inbox ----- */
    function itemsShort(items) {
      var first = items.slice(0, 2).map(function (i) { return '<span class="gvd-it"><b>' + esc(i.compound) + '</b> <span class="gvd-it__sz">' + esc(i.size) + '</span> <span class="gvd-it__q">\u00d7\u2009' + i.qty + '</span></span>'; }).join('');
      return first + (items.length > 2 ? '<span class="gvd-it gvd-it--more">' + esc(L('more', { n: items.length - 2 })) + '</span>' : '');
    }
    function chip(status) { return '<span class="gvd-chip gvd-chip--' + status + '">' + esc(L('chip_' + status)) + '</span>'; }
    function renderInbox() {
      var list = Desk.inbox(), focusId = document.activeElement && el.contains(document.activeElement) && document.activeElement.getAttribute('data-gvd-card');
      var html = '<header class="gvd-inbox__hd"><h3 class="gvd-h3" id="' + uid + '-ib">' + esc(L('inbox')) + '</h3><span class="gvd-inbox__n">' + esc(L('inboxCount', { n: list.length })) + '</span></header>';
      if (!list.length) html += '<p class="gvd-empty">' + esc(L('empty')) + '</p>';
      else html += '<ul class="gvd-cards" data-luca="desk.inbox">' + list.map(function (inv) {
        var open = OPEN[inv.status], mine = inv.myBid;
        return '<li><button type="button" class="gvd-card gvd-card--' + inv.status + (inv.id === st.sel ? ' is-sel' : '') + '" data-gvd-card="' + esc(inv.id) + '"' + (inv.id === st.sel ? ' aria-current="true"' : '') + '>' +
          '<span class="gvd-card__top">' + chip(inv.status) + (open ? '<span class="gvd-clock" title="' + esc(L('closesIn')) + '">' + ico('clock') + '<span data-gvd-exp="' + inv.expiresAt + '">' + Gy.fmt.clock(inv.expiresAt - Date.now()) + '</span></span>' : '<span class="gvd-card__when">' + esc(ago(inv.createdAt, st.lang)) + '</span>') + '</span>' +
          '<span class="gvd-card__items">' + itemsShort(inv.items) + '</span>' +
          '<span class="gvd-card__meta">' + esc(L('sentTo', { n: inv.invited })) + (inv.real ? '<span class="gvd-mine">' + esc(L('mineTag')) + '</span>' : '') + '</span>' +
          '<span class="gvd-card__foot"><span class="gvd-card__lbl">' + esc(mine && inv.status !== 'new' ? L('yourOffer') : L('yourList')) + '</span>' +
            '<span class="gvd-card__amt gvd-num">' + (mine && inv.status !== 'new' ? '<s>' + usd(inv.listTotal) + '</s> ' + usd(mine.total) : usd(inv.listTotal)) + '</span></span>' +
        '</button></li>';
      }).join('') + '</ul>';
      inboxEl.innerHTML = html;
      if (focusId) { var f = inboxEl.querySelector('[data-gvd-card="' + cssq(focusId) + '"]'); if (f) f.focus(); }
    }
    function cssq(s) { return String(s).replace(/["\\]/g, '\\$&'); }

    /* ----- detail ----- */
    function current() { return st.sel ? Desk.get(st.sel) : null; }
    function linesFor(inv) {
      var v = Gy.vendor(Desk.vendor()) || { listings: [] }, sub = 0;
      var lines = inv.items.map(function (it) {
        var l = v.listings.filter(function (x) { return x.compound === it.compound && String(x.size).toLowerCase() === String(it.size).toLowerCase(); })[0];
        var unit = l ? l.price_vial : 0, tot = +(unit * it.qty).toFixed(2); sub += tot;
        return { it: it, unit: unit, total: tot, mg: l ? l.price_mg : null };
      });
      sub = +sub.toFixed(2);
      return { lines: lines, sub: sub, ship: Math.max(0, +(inv.listTotal - sub).toFixed(2)) };
    }
    function sigOf(inv) { return inv ? [inv.id, inv.status, inv.myBid ? (inv.myBid.id || '') + ':' + inv.myBid.total : '', inv.order ? inv.order.id : '', Desk.vendor(), st.lang, tracking[inv.id] || ''].join('|') : 'none|' + st.lang + '|' + Desk.vendor(); }

    function renderDetail(force) {
      var inv = current(), sig = sigOf(inv);
      if (!force && sig === st.sig) { return; }
      st.sig = sig;
      if (!inv) { detailEl.innerHTML = '<div class="gvd-pick">' + ico('mail') + '<p>' + esc(L('selectOne')) + '</p></div>'; return; }
      var ln = linesFor(inv), open = OPEN[inv.status], lowestMine = inv.lowestListed != null && inv.listTotal <= inv.lowestListed + 0.005;
      var html =
        '<button type="button" class="gvd-back" data-gvd-back>' + ico('back') + esc(L('back')) + '</button>' +
        '<header class="gvd-d__hd">' +
          '<div><p class="gvd-d__id"><span>' + esc(L('request')) + '</span> <b class="gvd-num">' + esc(inv.id) + '</b></p>' +
          '<p class="gvd-d__when">' + esc(L('received', { ago: ago(inv.createdAt, st.lang) })) + (inv.real ? ' \u00b7 <span class="gvd-mine">' + esc(L('mineTag')) + '</span>' : '') + '</p></div>' +
          (open ? '<div class="gvd-d__clock"><span class="gvd-label">' + esc(L('closesIn')) + '</span><b class="gvd-num" data-gvd-exp="' + inv.expiresAt + '">' + Gy.fmt.clock(inv.expiresAt - Date.now()) + '</b></div>'
                : '<div class="gvd-d__clock is-closed">' + chip(inv.status) + '</div>') +
        '</header>' +
        (inv.status === 'new' || inv.status === 'better' ? '<p class="gvd-msg">' + ico('mail') + '<span>' + esc(L('message', { n: inv.invited })) + '</span></p>' : '<p class="gvd-msg gvd-msg--quiet">' + ico('mail') + '<span>' + esc(L('sentTo', { n: inv.invited })) + '</span></p>') +
        '<div class="gvd-list"><h3 class="gvd-h4">' + esc(L('items')) + '</h3><ul class="gvd-lines">' + ln.lines.map(function (x) {
          return '<li class="gvd-line"><span class="gvd-line__n"><b>' + esc(x.it.compound) + '</b> <span class="gvd-it__sz">' + esc(x.it.size) + '</span></span>' +
            '<span class="gvd-line__q gvd-num">' + x.it.qty + ' \u00d7 ' + usd(x.unit) + ' <small>' + esc(L('yourPrice')) + '</small></span><span class="gvd-line__t gvd-num">' + usd(x.total) + '</span></li>';
        }).join('') +
        '<li class="gvd-line gvd-line--sum"><span>' + esc(L('shipping')) + '</span><span></span><span class="gvd-num">' + usd(ln.ship) + '</span></li>' +
        '<li class="gvd-line gvd-line--total"><span>' + esc(L('yourList')) + '</span><span></span><span class="gvd-num">' + usd(inv.listTotal) + '</span></li></ul>' +
        (inv.lowestListed != null && open ? '<p class="gvd-lowest' + (lowestMine ? ' is-mine' : '') + '">' + ico(lowestMine ? 'star' : 'bolt') + '<span>' + esc(L('lowest', { x: usd(inv.lowestListed) })) + '</span>' +
          '<em>' + esc(lowestMine ? L('youLowest') : L('toBeat')) + '</em></p>' : '') +
        '</div>' +
        '<div class="gvd-slot"></div>';
      detailEl.innerHTML = html;
      renderSlot(inv);
    }

    function offerSummary(b, label) {
      if (!b) return '';
      return '<div class="gvd-sum"><div class="gvd-sum__row"><span class="gvd-label">' + esc(label || L('yourOffer')) + '</span><b class="gvd-num">' + usd(b.total) + '</b></div>' +
        '<p class="gvd-sum__meta"><span>' + esc(offerLabel(b, st.lang)) + '</span>' + (b.saved ? '<span class="gvd-num">\u2212' + usd(b.saved) + ' (' + Gy.fmt.pct(b.savedPct) + ')</span>' : '') +
        (b.at ? '<span>' + esc(L('sentAt', { ago: ago(b.at, st.lang) })) + '</span>' : '') + '</p>' +
        (b.note ? '<p class="gvd-sum__note"><span class="gvd-label">' + esc(L('yourNote')) + '</span>\u201c' + esc(b.note) + '\u201d</p>' : '') + '</div>';
    }
    function roomLink(inv) { return inv.real ? '<a class="gvd-link" href="#/bid?id=' + encodeURIComponent(inv.id) + '">' + esc(L('bidRoom')) + ico('arrow') + '</a>' : ''; }

    function renderSlot(inv) {
      var slot = detailEl.querySelector('.gvd-slot'); if (!slot) return;
      var s = inv.status, b = inv.myBid, h = '';
      if (s === 'new' || s === 'better') {
        h = (s === 'better' ? '<div class="gvd-state gvd-state--better">' + ico('bolt') + '<div><h3>' + esc(L('w_better')) + '</h3><p>' + esc(L('w_betterSub', { x: usd(b && b.total) })) + '</p></div></div>' + offerSummary(b, L('prevOffer')) : '') + formHtml(inv);
      } else if (s === 'offered') {
        h = '<div class="gvd-state gvd-state--offered">' + ico('clock') + '<div><h3>' + esc(L('w_offered')) + '</h3><p>' + esc(L('w_offeredSub')) + '</p></div></div>' + offerSummary(b) + roomLink(inv);
      } else if (s === 'won') {
        var trk = tracking[inv.id];
        h = '<div class="gvd-state gvd-state--won">' + ico('check') + '<div><h3>' + esc(L('w_won')).split(' \u00b7 ').map(function (x) { return '<span class="gvd-nw">' + x + '</span>'; }).join(' \u00b7 ') + '</h3><p>' + esc(L('w_wonSub', { x: usd(b && b.total) })) + '</p></div></div>' +
          '<div class="gvd-order"><p class="gvd-order__id"><span class="gvd-label">' + esc(L('order')) + '</span><b class="gvd-num">' + esc(inv.order ? inv.order.id : '\u2014') + '</b></p>' +
          (trk && !st.editTrack ? '<p class="gvd-ok">' + ico('check') + '<span>' + esc(L('trackSaved', { n: trk })) + '</span><button type="button" class="gvd-textbtn" data-gvd-trackedit>' + esc(L('trackEdit')) + '</button></p>'
            : '<form class="gvd-track" data-gvd-track novalidate><label class="gvd-label" for="' + uid + '-trk">' + esc(L('trackLabel')) + '</label><div class="gvd-track__row"><input id="' + uid + '-trk" class="gvd-input" name="trk" autocomplete="off" spellcheck="false" maxlength="40" placeholder="' + esc(L('trackPh')) + '" value="' + esc(trk || '') + '"><button type="submit" class="gvd-btn gvd-btn--line">' + ico('box') + esc(L('trackSave')) + '</button></div></form>') +
          '</div>' + offerSummary(b) + roomLink(inv);
      } else if (s === 'lost') {
        h = '<div class="gvd-state gvd-state--lost">' + ico('x') + '<div><h3>' + esc(L('w_lost')) + '</h3><p>' + esc(L('w_lostSub')) + '</p></div></div>' + offerSummary(b);
      } else if (s === 'passed') {
        h = '<div class="gvd-state gvd-state--lost">' + ico('x') + '<div><h3>' + esc(L('w_passed')) + '</h3><p>' + esc(L('w_passedSub')) + '</p></div></div>' + offerSummary(b);
      } else {
        h = '<div class="gvd-state gvd-state--expired">' + ico('clock') + '<div><h3>' + esc(L('w_expired')) + '</h3><p>' + esc(b ? L('w_expiredSub') : L('w_expiredNone')) + '</p></div></div>' + offerSummary(b);
      }
      slot.innerHTML = h;
      if (s === 'new' || s === 'better') updateQuote();
    }

    function form(id) { return st.forms[id] || (st.forms[id] = { kind: 'total', total: '', pct: '', extra: '', note: '' }); }
    function formHtml(inv) {
      var f = form(inv.id), name = uid + '-k', better = inv.status === 'better';
      var kinds = ['total', 'pct', 'freeship'].map(function (k) {
        return '<label class="gvd-seg__o"><input type="radio" name="' + name + '" value="' + k + '"' + (f.kind === k ? ' checked' : '') + ' data-gvd-kind><span>' + esc(L('k_' + k)) + '</span></label>';
      }).join('');
      var field, sug = suggestions(inv);
      if (f.kind === 'total') field = '<label class="gvd-label" for="' + uid + '-val">' + esc(L('f_total')) + '</label><div class="gvd-field"><span class="gvd-field__pre">$</span><input id="' + uid + '-val" class="gvd-input gvd-num" inputmode="decimal" autocomplete="off" data-gvd-val="total" value="' + esc(f.total) + '" placeholder="' + esc(Gy.fmt.usd(inv.listTotal).slice(1)) + '"></div>';
      else if (f.kind === 'pct') field = '<label class="gvd-label" for="' + uid + '-val">' + esc(L('f_pct')) + '</label><div class="gvd-field"><input id="' + uid + '-val" class="gvd-input gvd-num" inputmode="decimal" autocomplete="off" data-gvd-val="pct" value="' + esc(f.pct) + '" placeholder="10"><span class="gvd-field__post">%</span></div>';
      else field = '<label class="gvd-label" for="' + uid + '-val">' + esc(L('f_extra')) + '</label><div class="gvd-field"><input id="' + uid + '-val" class="gvd-input gvd-num" inputmode="decimal" autocomplete="off" data-gvd-val="extra" value="' + esc(f.extra) + '" placeholder="0"><span class="gvd-field__post">%</span></div>';
      return '<form class="gvd-form" data-luca="desk.offer" data-gvd-form novalidate>' +
        '<div class="gvd-form__hd"><h3 class="gvd-form__t">' + esc(better ? L('offerTitleBetter') : L('offerTitle')) + '</h3><p>' + esc(L('offerHelp')) + '</p></div>' +
        '<fieldset class="gvd-seg"><legend class="gvd-sr">' + esc(L('kindLabel')) + '</legend>' + kinds + '</fieldset>' +
        '<div class="gvd-form__grid"><div class="gvd-form__in">' + field +
          (sug.length ? '<div class="gvd-sugs">' + sug.map(function (x) { return '<button type="button" class="gvd-sug" data-gvd-sug="' + x.v + '">' + esc(x.label) + '</button>'; }).join('') + '</div>' : '') +
        '</div><div class="gvd-quote" aria-live="off"></div></div>' +
        '<label class="gvd-label" for="' + uid + '-note">' + esc(L('note')) + '</label>' +
        '<div class="gvd-note"><textarea id="' + uid + '-note" class="gvd-input" rows="2" maxlength="140" data-gvd-note placeholder="' + esc(L('notePh')) + '">' + esc(f.note) + '</textarea><span class="gvd-note__n gvd-num" data-gvd-count>' + f.note.length + '/140</span></div>' +
        '<p class="gvd-err" data-gvd-err role="alert" hidden></p>' +
        '<div class="gvd-form__ft"><button type="submit" class="gvd-btn gvd-btn--pri" data-luca="desk.send" data-gvd-send>' + ico('send') + '<span>' + esc(better ? L('sendBetter') : L('send')) + '</span></button>' +
        '<p class="gvd-fine">' + esc(L('sendFine')) + '</p></div>' +
      '</form>';
    }
    function suggestions(inv) {
      var f = form(inv.id), out = [];
      var cap = inv.status === 'better' && inv.myBid ? inv.myBid.total : null;
      if (f.kind === 'total' && cap) {
        [0.97, 0.94].forEach(function (k, i) { var v = Math.floor(cap * k), q = Desk.quote(inv.id, { kind: 'total', value: v }); if (q && q.ok) out.push({ v: v, label: L(i ? 'sugUnderFirst6' : 'sugUnderFirst') + ' \u00b7 ' + Gy.fmt.usd(v, 0) }); });
      } else if (f.kind === 'total') {
        if (inv.lowestListed != null && inv.lowestListed < inv.listTotal - 0.005) {
          var v = Math.floor(inv.lowestListed * 0.99);
          var q = Desk.quote(inv.id, { kind: 'total', value: v }); if (q && q.ok) out.push({ v: v, label: L('sugBeat') + ' \u00b7 ' + Gy.fmt.usd(v, 0) });
        }
        var u = Math.floor(inv.listTotal * 0.95); var q2 = Desk.quote(inv.id, { kind: 'total', value: u }); if (q2 && q2.ok) out.push({ v: u, label: L('sugUnder') + ' \u00b7 ' + Gy.fmt.usd(u, 0) });
      } else if (f.kind === 'pct') { [5, 8, 10, 12, 15].forEach(function (p) { out.push({ v: p, label: p + '%' }); }); }
      else { [0, 3, 5].forEach(function (p) { out.push({ v: p, label: p ? '+ ' + p + '%' : L('k_freeship') }); }); }
      return out;
    }
    function offerFrom(f) {
      if (f.kind === 'total') return { kind: 'total', value: num(f.total), note: f.note };
      if (f.kind === 'pct') return { kind: 'pct', value: num(f.pct), note: f.note };
      return { kind: 'freeship', value: num(f.extra), note: f.note };
    }
    function check(inv) {   // quote + the desk's own rule: a better offer must beat the first one
      var f = form(inv.id), o = offerFrom(f), q = Desk.quote(inv.id, o);
      if (q && q.ok && inv.status === 'better' && inv.myBid && q.total >= inv.myBid.total - 0.005) q = { ok: false, code: 'not-better', listTotal: q.listTotal };
      return q || { ok: false, code: 'not-invited' };
    }
    function errText(code, inv, q) {
      var x = usd((q && q.listTotal) || inv.listTotal);
      if (code === 'not-invited') return L('e_notinvited');
      if (code === 'not-better') return L('e_not-better', { x: usd(inv.myBid && inv.myBid.total) });
      return L('e_' + code, { x: x });
    }
    function updateQuote() {
      var inv = current(); if (!inv || !OPEN[inv.status]) return;
      var box = detailEl.querySelector('.gvd-quote'), send = detailEl.querySelector('[data-gvd-send]'), err = detailEl.querySelector('[data-gvd-err]'); if (!box) return;
      var f = form(inv.id), q = check(inv), blank = (f.kind === 'total' && !num(f.total)) || (f.kind === 'pct' && !num(f.pct));
      if (blank) {
        box.className = 'gvd-quote is-empty'; box.innerHTML = '<p>' + esc(L('qEmpty')) + '</p>';
      } else if (!q.ok) {
        box.className = 'gvd-quote is-err'; box.innerHTML = '<p>' + ico('x') + '<span>' + esc(errText(q.code, inv, q)) + '</span></p>';
      } else {
        box.className = 'gvd-quote is-ok';
        box.innerHTML = '<p class="gvd-label">' + esc(L('qTotal')) + '</p><p class="gvd-quote__t gvd-num">' + usd(q.total) + '</p>' +
          '<p class="gvd-quote__s"><span>' + esc(L('qSaves')) + ' <b class="gvd-num">' + usd(q.saved) + '</b> <span class="gvd-num">(' + Gy.fmt.pct(q.savedPct) + ')</span></span><span class="gvd-quote__vs">' + esc(L('qVsList', { x: usd(q.listTotal) })) + '</span></p>' +
          (q.beatsLowest ? '<p class="gvd-badge">' + ico('star') + esc(L('qBeats')) + '</p>' : '');
      }
      if (send) send.disabled = blank || !q.ok;
      if (err && !err.hidden && q.ok) err.hidden = true;
    }

    /* ----- whole render ----- */
    function ensureSel() {
      var list = Desk.inbox();
      if (st.sel && list.some(function (i) { return i.id === st.sel; })) return;
      var pick = list.filter(function (i) { return i.status === 'new' || i.status === 'better'; })[0] || list[0];
      st.sel = pick ? pick.id : null; st.detail = false;
      if (pick && !narrow()) openReal(pick);
    }
    function openReal(inv) { if (inv && inv.real && (inv.status === 'new' || inv.status === 'better')) Desk.open(inv.id); }
    function diffAnnounce() {
      var list = Desk.inbox(), prev = st.statuses, next = {};
      list.forEach(function (i) {
        next[i.id] = i.status;
        if (prev[i.id] && prev[i.id] !== i.status) {
          var k = { won: 'a_won', lost: 'a_lost', better: 'a_better', expired: 'a_expired' }[i.status];
          if (k) announce(L(k, { id: i.id }));
        }
      });
      st.statuses = next;
    }
    function render(all) {
      if (!alive) return;
      var v = Desk.vendor();
      if (v !== st.vendor) { st.vendor = v; st.sel = null; st.statuses = {}; all = true; }
      ensureSel();
      if (all) renderHead(); else renderStats();
      renderInbox();
      renderDetail(all);
      el.classList.toggle('is-detail', !!st.detail);
      diffAnnounce();
    }
    function schedule() { if (pending) return; pending = setTimeout(function () { pending = null; render(false); }, 30); }

    function select(id, fromOutside) {
      var inv = Desk.get(id); if (!inv) return false;
      st.sel = id; st.detail = true; st.editTrack = false;
      openReal(inv);
      renderInbox(); renderDetail(true); el.classList.add('is-detail');
      if (!fromOutside) { selfEmit = true; try { Gy.emit('desk:select', { id: id }); } finally { selfEmit = false; } }
      announce(L('a_selected', { id: id }));
      if (narrow()) {
        try { el.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) { /* old browsers */ }
        try { detailEl.focus({ preventScroll: true }); } catch (e2) { detailEl.focus(); }
      }
      return true;
    }
    function setLang(l, fromOutside) {
      if (l !== 'en' && l !== 'zh') return;
      var changed = l !== st.lang; st.lang = l;
      Gy.store.set('desk.lang', l);
      el.setAttribute('lang', l === 'zh' ? 'zh-Hans' : 'en'); el.classList.toggle('gvd--zh', l === 'zh');
      if (changed) {
        var hadFocus = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-gvd-lang');
        render(true);
        if (hadFocus) { var b = head.querySelector('[data-gvd-lang="' + l + '"]'); if (b) b.focus(); }
      }
      if (!fromOutside) { selfEmit = true; try { Gy.emit('desk:lang', { lang: l }); } finally { selfEmit = false; } }
    }

    /* ----- events (delegated) ----- */
    function onClick(e) {
      var tg = e.target, b;
      if ((b = tg.closest('[data-gvd-lang]'))) { setLang(b.getAttribute('data-gvd-lang')); return; }
      if ((b = tg.closest('[data-gvd-card]'))) { select(b.getAttribute('data-gvd-card')); return; }
      if ((b = tg.closest('[data-gvd-back]'))) {
        st.detail = false; el.classList.remove('is-detail');
        var c = inboxEl.querySelector('[data-gvd-card="' + cssq(st.sel) + '"]'); if (c) { try { c.focus({ preventScroll: true }); } catch (e1) { c.focus(); } }
        try { el.scrollIntoView({ block: 'start', behavior: 'auto' }); } catch (e2) { /* noop */ }
        return;
      }
      if ((b = tg.closest('[data-gvd-sug]'))) {
        var inv = current(); if (!inv) return; var f = form(inv.id), v = b.getAttribute('data-gvd-sug');
        if (f.kind === 'total') f.total = v; else if (f.kind === 'pct') f.pct = v; else f.extra = v === '0' ? '' : v;
        var inp = detailEl.querySelector('[data-gvd-val]'); if (inp) { inp.value = f.kind === 'total' ? f.total : f.kind === 'pct' ? f.pct : f.extra; inp.focus(); }
        updateQuote(); return;
      }
      if ((b = tg.closest('[data-gvd-trackedit]'))) { st.editTrack = true; var i2 = current(); if (i2) renderSlot(i2); var ti = detailEl.querySelector('#' + uid + '-trk'); if (ti) ti.focus(); return; }
    }
    function onInput(e) {
      var tg = e.target, inv = current(); if (!inv) return;
      var f = form(inv.id);
      if (tg.hasAttribute('data-gvd-val')) { var k = tg.getAttribute('data-gvd-val'); f[k] = tg.value; updateQuote(); }
      else if (tg.hasAttribute('data-gvd-note')) { f.note = tg.value.slice(0, 140); var c = detailEl.querySelector('[data-gvd-count]'); if (c) c.textContent = f.note.length + '/140'; }
    }
    function onChange(e) {
      var tg = e.target;
      if (tg.hasAttribute('data-gvd-vendor')) { Desk.setVendor(tg.value); return; }
      if (tg.hasAttribute('data-gvd-kind')) {
        var inv = current(); if (!inv) return; form(inv.id).kind = tg.value; renderSlot(inv);
        var r = detailEl.querySelector('[data-gvd-kind][value="' + tg.value + '"]'); if (r) r.focus();
      }
    }
    function onSubmit(e) {
      var fm = e.target;
      if (fm.hasAttribute('data-gvd-form')) {
        e.preventDefault();
        var inv = current(); if (!inv) return; var f = form(inv.id), q = check(inv), err = detailEl.querySelector('[data-gvd-err]');
        if (!q.ok) { if (err) { err.textContent = errText(q.code, inv, q); err.hidden = false; } return; }
        var res = Desk.offer(inv.id, offerFrom(f));
        if (!res || !res.ok) { if (err) { err.textContent = errText(res && res.code || 'closed', inv, res); err.hidden = false; } return; }
        delete st.forms[inv.id];
        announce(L('sentOk'));
        render(false); renderDetail(true);
        var ft = detailEl.querySelector('.gvd-state'); if (ft) { ft.classList.add('is-new'); }
        return;
      }
      if (fm.hasAttribute('data-gvd-track')) {
        e.preventDefault();
        var inv2 = current(), val = (fm.querySelector('input') || {}).value || ''; val = val.trim().slice(0, 40);
        if (!inv2 || !val) { var ii = fm.querySelector('input'); if (ii) ii.focus(); return; }
        tracking[inv2.id] = val; Gy.store.set('desk.tracking', tracking); st.editTrack = false;
        renderDetail(true); announce(L('trackSaved', { n: val }));
      }
    }
    el.addEventListener('click', onClick); el.addEventListener('input', onInput); el.addEventListener('change', onChange); el.addEventListener('submit', onSubmit);

    ['desk:change', 'bid:new', 'bid:revised', 'bid:declined', 'bid:accepted', 'bid:expired', 'bid:closed', 'bid:request', 'bid:fallback'].forEach(function (ev) { unsubs.push(Gy.on(ev, schedule)); });
    unsubs.push(Gy.on('desk:lang', function (p) { if (!selfEmit && p && p.lang && p.lang !== st.lang) setLang(p.lang, true); }));
    unsubs.push(Gy.on('desk:select', function (p) { if (!selfEmit && p && p.id && p.id !== st.sel) select(p.id, true); }));

    tick = setInterval(function () {
      if (!alive) return; var now = Date.now();
      var n = el.querySelectorAll('[data-gvd-exp]');
      for (var i = 0; i < n.length; i++) n[i].textContent = Gy.fmt.clock(+n[i].getAttribute('data-gvd-exp') - now);
    }, 1000);

    el.setAttribute('lang', st.lang === 'zh' ? 'zh-Hans' : 'en'); el.classList.toggle('gvd--zh', st.lang === 'zh');
    render(true);

    return {
      el: el,
      destroy: function () {
        alive = false; clearInterval(tick); if (pending) clearTimeout(pending); if (liveTimer) clearTimeout(liveTimer);
        unsubs.forEach(function (u) { try { u(); } catch (e) { /* noop */ } }); unsubs = [];
        el.removeEventListener('click', onClick); el.removeEventListener('input', onInput); el.removeEventListener('change', onChange); el.removeEventListener('submit', onSubmit);
        el.innerHTML = ''; el.classList.remove('gvd', 'gvd--' + theme, 'gvd--zh', 'is-detail'); el.removeAttribute('lang');
      },
      setLang: function (l) { setLang(l); },
      select: function (id) { return select(id); },
      lang: function () { return st.lang; }
    };
  }

  window.GreyVendorDesk = { mount: mount, t: function (key, lang, vars) { return t(key, lang || readLang() || 'zh', vars); }, strings: S, lang: function () { return readLang() || 'zh'; } };
})();
