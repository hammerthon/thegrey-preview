/* The Grey concept preview: Luca's brain (window.LucaBrain). One brain for both Luca shells (luca-1 "Concierge",
   luca-2 "Scout"). Rule-based, no network calls, no model: every price, purity, vendor and count comes from window.Grey
   (shared/grey-core.js); general knowledge is limited to platform facts and plain-English lab-testing know-how.

   Contract (BRIEF §6.1): greet(ctx) -> Reply, ask(text, ctx) -> Promise<Reply>, suggest(ctx) -> string[],
   exec(action) -> Promise<Reply|null>, onEvent(evt, payload, ctx) -> Reply|null, reset().
   ctx = { page: { option, route, params } }.

   How actions flow (important for shells):
   - ask() performs the data change a user asked for itself (Bid List, cart, bid requests, tickets, prefs), so the words
     in its Reply always match the result. Its Reply.actions carry only page and motion steps: navigate, filter,
     openBidList, openCart, walkTo, point, highlight, emote. Run them in order; await exec() for the non-motion ones
     (exec('navigate') resolves after the page changes, so a walkTo that follows finds its target).
   - Buttons inside Reply.html carry data-luca-act='{"type":"bidSend",...}' (JSON) or data-luca-ask="question".
     Shells handle motion types themselves and pass everything else to exec(), which performs it and returns a Reply
     to render (or null for pure page steps). Extra action types beyond the brief: show {target}, bidSplit {groups},
     cartAddMany {items}, cartToBid, bidRemove {compound,size}, bidClear, bidCancel {id}, bidQty {compound,size,qty}.
   - Reply has two optional extras: quiet (true = a small status line, fine to show without opening the chat) and
     refused (the guard declined; shells may show a subtle "research use only" style).

   Compliance: research use only. guard() reads every message first and declines dosing, preparation, use in people
   or animals, health and weight goals, effects and safety claims, prescription medicines and workarounds, customs
   evasion, payment fraud and minors; self-harm signals get a supportive message with crisis lines. The rule set is a
   port of the ResearchVault guard (red-teamed there), adapted to The Grey's shopping words so bids, Bid Lists, Grey
   Scores and listings are never mistaken for use in people.

   Loads in Node (tests/load-core.js): nothing touches document, sessionStorage or window.GreyPage at load time. */
(function (W) {
  'use strict';
  var VERSION = '1.2.0';
  var GG = function () { return W.Grey; };
  var has = Object.prototype.hasOwnProperty;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var F = function () { return W.Grey.fmt; };
  var usd = function (n, dp) { return F().usd(n, dp); };
  var money = function (n) { return n >= 1000 ? F().usd(n, 0) : F().usd(n, 2); };   // bid and cart totals: no cents past $1,000
  var pmg = function (n) { return usd(n) + '/mg'; };
  var sayMg = function (n) { return usd(n) + ' per mg'; };
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); };
  var cap = function (s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); };
  var uniq = function (a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); };
  var listJoin = function (a, word) { a = a.filter(Boolean); if (a.length < 2) return a.join(''); return a.slice(0, -1).join(', ') + ' ' + (word || 'and') + ' ' + a[a.length - 1]; };
  var score1 = function (g) { return F().score(g); };
  var band = function (g) { return F().scoreBand(g); };
  var bandLabel = function (g) { return F().scoreLabel(g); };
  var NUMW = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  var nWord = function (n) { return n >= 0 && n <= 10 ? NUMW[n] : String(n); };
  var range = function (a) { return a && a.length ? (a[0] === a[1] ? a[0] + '' : a[0] + '–' + a[1]) : ''; };
  // say lines are for a speech bubble and a voice: plain text, <= 180 chars, cut at a sentence or clause
  function clip(s, n) {
    n = n || 180; s = String(s || '').replace(/\s+/g, ' ').trim();
    if (s.length <= n) return s;
    var cut = s.slice(0, n), i = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
    if (i > 60) return cut.slice(0, i + 1);
    i = Math.max(cut.lastIndexOf(', '), cut.lastIndexOf(': '), cut.lastIndexOf('; '));
    if (i > 60) return cut.slice(0, i) + '.';
    return cut.slice(0, cut.lastIndexOf(' ')) + '…';
  }
  // "Evergreen Peptides" -> "Evergreen", "Delta Sequence Labs" -> "Delta Sequence": for spoken lines
  var GENERIC_TAIL = /^(peptides?|labs?|research|co|supply|biochem|biologics|biosciences|compounds?|bio|works|chemicals|lab)$/i;
  function shortName(v) {
    var w = String((v && v.name) || v || '').split(' ');
    while (w.length > 1 && GENERIC_TAIL.test(w[w.length - 1])) w.pop();
    return w.join(' ');
  }
  function V(slug) { return slug ? GG().vendor(slug) : null; }
  // staging's own test vendor (Grey Demo Peptides): listed in the directory, never recommended (grey-core PLACEHOLDER)
  function realV(v) { var g = GG(); if (!v) return false; try { if (typeof g.isPlaceholder === 'function') return !g.isPlaceholder(v); } catch (e) { /* older core */ } return (v.slug || v) !== 'grey-demo-peptides'; }
  function realCoa(r) { var v = r && GG().vendors().filter(function (x) { return x.name === r.vendor; })[0]; return !v || realV(v); }
  function C(x) { return x ? (typeof x === 'object' ? x : GG().compound(x)) : null; }
  function L(id) { return id ? GG().listing(id) : null; }
  function shipDays(l) { var m = /(\d+)\s*-\s*(\d+)/.exec((l && l.ship) || ''); return m ? [+m[1], +m[2]] : (l && V(l.vendor_slug) ? V(l.vendor_slug).ship_days : [99, 99]); }
  function freshness(l) {   // the COA date on a listing: fresh (0-3 months), aging (4-6), stale (7+), none
    if (!l || !l.coa) return 'none';
    var m = l.coa_age_months; return m == null ? 'fresh' : m <= 3 ? 'fresh' : m <= 6 ? 'aging' : 'stale';
  }
  // "the United States", "the Netherlands"; plain "Canada"
  function theC(c) { return /^(United |Netherlands|Philippines|Czech Republic)/.test(c || '') ? 'the ' + c : (c || ''); }
  // lower-case a label for mid-sentence use, but keep acronyms and names ("COA freshness", "Retatrutide interest")
  function low(s) { s = String(s || ''); var w = s.split(' ')[0]; if (/^[A-Z0-9]{2,}/.test(w) || /^[A-Z][a-z]+-?\d/.test(w) || (GG().findCompounds(w.toLowerCase()).length && w.length > 4)) return s; return s.charAt(0).toLowerCase() + s.slice(1); }
  function ageTxt(m) { return m == null ? '' : m === 0 ? 'this month' : m === 1 ? '1 month old' : m + ' months old'; }

  // ------------------------------------------------------------------ conversation memory (per tab, survives reloads and option switches)
  var SKEY = 'grey.luca.brain.v1';
  var S = null;
  function blank() {
    return { v: 1, turn: 0, topic: '', c: '', size: '', vendor: '', vendors: [], list: { kind: '', ids: [] }, last: null, refused: '', why: '',
      pending: null, pendingTurn: 0, shopper: { step: '', askedCountry: false, asked: false }, selfAt: 0, said: {}, lastReq: '', greeted: false,
      minor: false, evt: {}, lastSplit: '', ticket: '', role: '' };
  }
  // a yes/no offer lives for exactly one turn: "yes" only answers the reply right before it
  function setPending(p) { var s = st(); s.pending = p || null; s.pendingTurn = s.turn; }
  function st() {
    if (!S) {
      S = blank();
      try { var raw = W.sessionStorage && W.sessionStorage.getItem(SKEY); if (raw) { var o = JSON.parse(raw); if (o && o.v === 1) { for (var k in o) if (has.call(o, k)) S[k] = o[k]; } } } catch (e) { /* private mode */ }
    }
    return S;
  }
  function save() { try { if (W.sessionStorage) W.sessionStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { /* private mode */ } }
  function pref(k) { try { return GG().prefs.get(k); } catch (e) { return null; } }
  function setPref(k, v) { try { GG().prefs.set(k, v); } catch (e) { /* storage off */ } }
  function mutating(fn) { st().selfAt = Date.now(); var r = fn(); st().selfAt = Date.now(); return r; }   // our own changes aren't narrated back

  // ------------------------------------------------------------------ reading messy text: typos, slang, voice-to-text
  var WORDFIX = {
    vender: 'vendor', venders: 'vendors', vendros: 'vendors', vendr: 'vendor', vendrs: 'vendors', vedor: 'vendor', vedors: 'vendors', vendoes: 'vendors', sellars: 'sellers', supplers: 'suppliers', suppliars: 'suppliers',
    cheepest: 'cheapest', cheapist: 'cheapest', cheapeast: 'cheapest', chepest: 'cheapest', cheapst: 'cheapest', cheaptest: 'cheapest', cheappest: 'cheapest', cheapes: 'cheapest', chepeast: 'cheapest', cheep: 'cheap', cheeper: 'cheaper', chepaer: 'cheaper', cheapr: 'cheaper',
    prise: 'price', pirce: 'price', prcie: 'price', prices: 'prices', pricse: 'prices', prizes: 'prices', proce: 'price', pricing: 'pricing',
    shiping: 'shipping', shippin: 'shipping', shpping: 'shipping', shippng: 'shipping', shp: 'ship', shipps: 'ships', deliever: 'deliver', delivary: 'delivery', delievery: 'delivery', delivry: 'delivery',
    ligit: 'legit', legite: 'legit', lagit: 'legit', ledgit: 'legit', legt: 'legit', legitt: 'legit', legid: 'legit', legitimate: 'legit', ligitimate: 'legit', trustworty: 'trustworthy', trustwothy: 'trustworthy', trustwrthy: 'trustworthy', trustable: 'trustworthy', relable: 'reliable', realiable: 'reliable', reliabel: 'reliable',
    compair: 'compare', comapre: 'compare', compre: 'compare', compaire: 'compare', versus: 'vs', verse: 'vs', vrs: 'vs',
    recomend: 'recommend', reccomend: 'recommend', reccommend: 'recommend', recommand: 'recommend', reccomendation: 'recommendation', recomendation: 'recommendation',
    wich: 'which', whihc: 'which', whcih: 'which', wat: 'what', wut: 'what', waht: 'what', whta: 'what', whats: "what's", wats: "what's", wuts: "what's", hwo: 'how', howmuch: 'how much', u: 'you', ur: 'your', yr: 'your', r: 'are', ya: 'you', yall: 'you all', pls: 'please', plz: 'please', plese: 'please', thx: 'thanks', ty: 'thanks', tysm: 'thanks', thanx: 'thanks', thnx: 'thanks', thank: 'thank',
    gimme: 'give me', wanna: 'want to', gonna: 'going to', lemme: 'let me', gotta: 'got to', kinda: 'kind of', sorta: 'sort of', dunno: "don't know", cuz: 'because', coz: 'because', bcuz: 'because', tho: 'though', thru: 'through', abt: 'about', bout: 'about', w: 'with', wo: 'without', b4: 'before', rn: 'right now', asap: 'asap', idk: "i don't know", ppl: 'people', smth: 'something', sth: 'something', ok: 'ok', okay: 'ok', k: 'ok', kk: 'ok', yea: 'yes', yeah: 'yes', yep: 'yes', yup: 'yes', ya: 'you', nah: 'no', nope: 'no',
    dont: "don't", cant: "can't", wont: "won't", doesnt: "doesn't", isnt: "isn't", arent: "aren't", didnt: "didn't", hasnt: "hasn't", havent: "haven't", im: "i'm", ive: "i've", whos: "who's", wheres: "where's", hows: "how's", thats: "that's", theyre: "they're", youre: "you're", shes: "she's", hes: "he's", lets: "let's",
    bidlist: 'bid list', bidlists: 'bid list', biddin: 'bidding', biding: 'bidding', bidd: 'bid', bidds: 'bids',
    testin: 'testing', tesing: 'testing', testng: 'testing', teting: 'testing', purety: 'purity', puritty: 'purity', pruity: 'purity', purit: 'purity', certifcate: 'certificate', certificat: 'certificate',
    peptid: 'peptide', peptdie: 'peptide', peptieds: 'peptides', peptids: 'peptides', peptise: 'peptides', peptydes: 'peptides', pepetides: 'peptides', peps: 'peptides',
    // compounds by ear and by thumb (the core reader covers most nicknames; these are the misses)
    rhetta: 'reta', rheta: 'reta', retta: 'reta', rettas: 'reta', reddis: 'reta', reddys: 'reta', redis: 'reta', retas: 'reta', rita: 'reta', reddah: 'reta', retah: 'reta', rettah: 'reta', reeta: 'reta', retatrutid: 'retatrutide', retatrutyde: 'retatrutide', retatrudide: 'retatrutide', retatride: 'retatrutide', retratutide: 'retatrutide', retatutide: 'retatrutide',
    tirzz: 'tirz', terz: 'tirz', tirs: 'tirz', turz: 'tirz', tirzy: 'tirz', terzepatide: 'tirzepatide', tirzepetide: 'tirzepatide', tirzapetide: 'tirzepatide', tirzepatyde: 'tirzepatide', terzapatide: 'tirzepatide', tirzeptide: 'tirzepatide',
    semeglutide: 'semaglutide', semaglutied: 'semaglutide', simaglutide: 'semaglutide', semaglutyde: 'semaglutide', semma: 'sema', semmaglutide: 'semaglutide',
    cagrilantide: 'cagrilintide', cagralintide: 'cagrilintide', cagrilinide: 'cagrilintide', cagrilintid: 'cagrilintide',
    ipamoreline: 'ipamorelin', ipamorellin: 'ipamorelin', ipamoralin: 'ipamorelin', ipamorelyn: 'ipamorelin', tesomorelin: 'tesamorelin', tesamoreline: 'tesamorelin', sermoreline: 'sermorelin', hexareline: 'hexarelin', sellank: 'selank', celank: 'selank',
    kisspeptine: 'kisspeptin', kispeptin: 'kisspeptin', melantan: 'melanotan', melanotin: 'melanotan', melonotan: 'melanotan', epitalone: 'epitalon', epithalone: 'epithalon', epitalen: 'epitalon',
    // shop words heard wrong
    grey: 'grey', gray: 'grey', coa: 'coa', coas: 'coas', koa: 'coa', cart: 'cart', kart: 'cart', checkout: 'checkout'
  };
  var PHRASEFIX = [
    [/[’‘`´]/g, "'"], [/[“”]/g, '"'], [/\u00a0/g, ' '],
    [/\bc\.\s?o\.\s?a\.?s\b|\bc o a s\b/g, ' coas '], [/\bc\.\s?o\.\s?a\.?|\bc o a\b|\bsee oh a\b/g, ' coa '],
    [/\bbee pee see\b|\bb\.?\s?p\.?\s?c\.?(?=\s|$|-)/g, 'bpc'], [/\bbpc\s*-?\s*(one\s*(fifty|five)\s*seven|1\s*57|one\s*57|15\s*7)\b/g, 'bpc-157'],
    [/\bt\.?\s?b\.?\s*-?\s*(five hundred|5 hundred|500|5oo)\b|\btee bee\s*(five hundred|500)?\b/g, 'tb-500'],
    [/\b(semi|sema|sem a|semmy|sema-)\s*(glue|glu|glew)\s*(tide|tied|tyde|tied)\b/g, 'semaglutide'],
    [/\b(retta|reta|rhetta|red a|reda|rita|rhetta)\s*(true|tru|tro|true-)\s*(tide|tied|tyde)\b/g, 'retatrutide'],
    [/\b(ter|tur|tir|tear)z?s?\s*(zep|zepa|zeppa|zeppo)\s*(tide|tied|a tide|tyde)\b/g, 'tirzepatide'],
    [/\bglp\s*-?\s*(one|1)\b/g, 'glp1'], [/\bglp\s*-?\s*(two|2)\b/g, 'glp2'], [/\bglp\s*-?\s*(three|3)\b/g, 'glp3'],
    [/\bpt\s*-?\s*(one\s*forty\s*one|1\s*41|141)\b/g, 'pt-141'], [/\b(mt|melanotan)\s*-?\s*(two|ii|2)\b/g, 'mt2'],
    [/\bthymosin\s*alpha\s*-?\s*(one|1)\b|\bt\s?a\s?-?\s?(one|1)\b/g, 'ta1'], [/\bcjc\s*-?\s*(twelve\s*ninety\s*five|12\s*95|1295)\b/g, 'cjc-1295'],
    [/\bnad\s*(plus|\+)/g, 'nad+'], [/\bmots\s*-?\s*(see|sea|c)\b/g, 'mots-c'], [/\bkiss\s*peptin(e)?(\s*-?\s*(ten|10))?\b/g, 'kisspeptin'],
    [/\bghk\s*-?\s*(copper|cu|c u|see you)\b/g, 'ghk-cu'], [/\bfive\s*-?\s*amino\b/g, '5-amino'], [/\bepi\s*-?\s*t?halon\b|\bepi\s*-?\s*talon\b/g, 'epitalon'],
    [/\bipa\s*-?\s*more\s*-?\s*lin\b|\bipamore\s*lin\b/g, 'ipamorelin'], [/\bcag?ri\s*-?\s*lin\s*-?\s*tide\b/g, 'cagrilintide'], [/\btesa\s*-?\s*more\s*-?\s*lin\b/g, 'tesamorelin'], [/\bdee sip\b|\bd\.\s?s\.\s?i\.\s?p\.?/g, 'dsip'],
    [/\b(bid|bit|bidd)\s*-?\s*lists?\b/g, 'bid list'], [/\bgr[ae]y\s*-?\s*scores?\b/g, 'grey score'], [/\bthe gray\b/g, 'the grey'], [/\bheat\s*-?\s*map\b/g, 'heat map'],
    [/(\d+(?:\.\d+)?)\s*(mgs?|milligrams?|milligram|mig|m\.g\.?)\b/g, '$1mg'], [/(\d+)\s*(mcgs?|micrograms?|ug)\b/g, '$1mcg'],
    [/\b(\d+)\s*x\b(?!\s*\d)/g, '$1 x'], [/\bx\s*(\d+)\b/g, 'x $1'],
    [/\$\s+(?=\d)/g, '$'], [/(\d),(\d{3})\b/g, '$1$2']
  ];
  var NUMS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  var TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  // number words to digits ("fifty reta" -> "50 reta", "a hundred and twenty" -> "120"); a lone "one" stays a word
  // ("the second one", "which one") unless it is directly followed by something you can count
  function numberWords(t) {
    var w = t.split(' '), out = [], i = 0;
    var COUNTABLE = /^(vials?|kits?|boxes|bottles?|units?|pcs|of|x)$/;
    while (i < w.length) {
      var j = i, val = 0, cur = 0, used = false, k;
      if ((w[j] === 'a' || w[j] === 'an') && (w[j + 1] === 'hundred' || w[j + 1] === 'thousand' || w[j + 1] === 'dozen')) { cur = 1; j++; used = true; }
      if (w[j] === 'half' && w[j + 1] === 'a' && w[j + 2] === 'dozen') { out.push('6'); i = j + 3; continue; }
      while (j < w.length) {
        k = w[j];
        if (has.call(NUMS, k)) { cur += NUMS[k]; used = true; j++; continue; }
        if (has.call(TENS, k)) { cur += TENS[k]; used = true; j++; continue; }
        if (k === 'hundred' && used) { cur = (cur || 1) * 100; j++; if (w[j] === 'and' && w[j + 1] && (has.call(NUMS, w[j + 1]) || has.call(TENS, w[j + 1]))) j++; continue; }
        if (k === 'thousand' && used) { val += (cur || 1) * 1000; cur = 0; j++; continue; }
        if (k === 'dozen' && used) { cur = (cur || 1) * 12; j++; continue; }
        if (k === 'dozen' && !used) { cur = 12; used = true; j++; continue; }
        break;
      }
      if (!used) { out.push(w[i]); i++; continue; }
      var n = val + cur, span = j - i;
      if (span === 1 && w[i] === 'one' && !(w[j] && (COUNTABLE.test(w[j]) || /^\d*mg$/.test(w[j]) || GG().findCompounds(w[j]).length))) { out.push('one'); i++; continue; }
      out.push(String(n)); i = j;
    }
    return out.join(' ');
  }
  function normalize(raw) {
    var t = ' ' + String(raw || '').toLowerCase() + ' ';
    PHRASEFIX.forEach(function (p) { t = t.replace(p[0], p[1]); });
    t = t.replace(/([a-z])0(?=[a-z])/g, '$1o');                       // "d0sage", "c0a"
    t = t.replace(/[a-z][a-z']*/g, function (w, off, str) { if (w.length <= 2 && /\d/.test(str.charAt(off - 1))) return w; return has.call(WORDFIX, w) ? WORDFIX[w] : w; });   // "2k a month" stays 2k
    t = t.replace(/\s+/g, ' ').trim();
    t = numberWords(t);
    PHRASEFIX.slice(-6).forEach(function (p) { t = t.replace(p[0], p[1]); });   // sizes again, now that "ten mg" is "10 mg"
    return t.replace(/\s+/g, ' ').trim();
  }

  // ------------------------------------------------------------------ entities: compounds, sizes, items, vendors, countries, money, scores
  var FALSE_ALIAS = /^(semi|kiss|ipa|epi|hex|ret|tes|cag|tz|serm|tb)$/;
  function compoundsIn(t) {
    var words = t.replace(/[^a-z0-9+ ]+/g, ' ').split(/\s+/);
    return GG().findCompounds(t).filter(function (f) {
      var m = f.match.replace(/\s+/g, ''), nx = words[f.index + f.match.split(' ').length] || '', pv = words[f.index - 1] || '';
      if (m === 'semi' && /^(final|finals|annual|annually|monthly|truck|trucks|private|pro|permanent|automatic|retired|colon|regular)$/.test(nx)) return false;
      if (m === 'kiss' && /^(my|me|you|it|goodbye|ass|her|him|of)$/.test(nx)) return false;
      if (m === 'ipa' && /^(beer|beers)$/.test(nx)) return false;
      if (m === 'tb' && /^(drive|drives|of|ssd|hdd)$/.test(nx)) return false;
      if (m === 'tes' || m === 'ret') return /^(\d+mg|\d+|and|or|from|at|x|price|prices|vials?)$/.test(nx) || /^(\d+|buy|add|need|want|some|the|cheapest|order)$/.test(pv);
      if (FALSE_ALIAS.test(m) && /^(a|the)$/.test(pv) && /^(of|is|was)$/.test(nx)) return false;
      return true;
    }).map(function (f) { return f.compound; });
  }
  function sizeIn(t) { var m = /\b(\d+(?:\.\d+)?)mg\b/.exec(t); return m ? m[1] + 'mg' : ''; }
  // "put 50 reta 10mg and 20 bpc on a bid list" -> [{compound: Retatrutide, size: '10mg', qty: 50}, {compound: BPC-157, size: null, qty: 20}]
  function parseItems(t) {
    var t2 = (' ' + t + ' ')
      .replace(/\$\d[\d.]*k?\b|\b\d[\d.]*\s*(dollars|usd|bucks)\b/g, ' ')
      .replace(/\b(top|best|first|cheapest|fastest)\s+\d+\b|\b\d+\s+(vendors?|sellers?|suppliers?|bids?|options?|results?|days?|weeks?|hours?|months?|years?|percent)\b|\b\d+(\.\d+)?\s*%|\b(score|rated|rating|above|over|below|under)\s+\d+(\.\d+)?\b|\b\d+(\.\d+)?\s*\+?\s*(grey score|score)\b/g, ' ')
      .replace(/[,;\n]+|\s&\s|\bplus\b|\balso\b/g, ' and ').replace(/\s+/g, ' ').trim();
    // "20 vials each", "10 of each", "each 5", "a dozen of each": one count for every item
    var each = null, em = /\b(\d{1,4})\s*(?:x\s*)?(?:vials?|kits?|units?|bottles?|pcs)?\s*(?:of\s+)?(?:each|apiece|a piece)\b(?:\s+of\s+(?:them|those|these))?|\beach\s*(?:x\s*)?(\d{1,4})\b(?!\s*mg)/.exec(t2);
    if (em) { each = +(em[1] || em[2]); t2 = (t2.slice(0, em.index) + ' ' + t2.slice(em.index + em[0].length)).replace(/\s+/g, ' ').trim(); }
    var words = t2.replace(/[^a-z0-9+ ]+/g, ' ').split(/\s+/);
    var found = GG().findCompounds(t2).filter(function (f) { return compoundsIn(t2).indexOf(f.compound) >= 0; }).map(function (f) {
      // an alias that swallowed a leading count ("2 hexarelin") gives the count back
      var parts = f.match.split(' '), k = 0;
      while (k < parts.length - 1 && /^\d+$/.test(parts[k]) && !/^\d/.test(f.compound.name)) k++;
      return k ? { compound: f.compound, index: f.index + k, match: parts.slice(k).join(' ') } : f;
    });
    var items = [];
    var isNum = function (x) { return /^\d+$/.test(x || ''); };
    var isSize = function (x) { return /^\d+(\.\d+)?mg$/.test(x || ''); };
    found.forEach(function (f, n) {
      var start = f.index, end = f.index + f.match.split(' ').length - 1;
      var prevEnd = n ? found[n - 1].index + found[n - 1].match.split(' ').length - 1 : -1;
      var nextStart = n < found.length - 1 ? found[n + 1].index : words.length;
      var it = { compound: f.compound, size: null, qty: null, badSize: null }, i;
      // before: back to the previous compound or an "and", whichever comes first
      var lo = prevEnd + 1; for (i = start - 1; i > prevEnd; i--) if (words[i] === 'and') { lo = i + 1; break; }
      for (i = start - 1; i >= lo; i--) {
        var w = words[i];
        if (isSize(w) && !it.size) it.size = w;
        else if (isNum(w) && it.qty == null && !(words[i + 1] && /^mg$/.test(words[i + 1]))) it.qty = +w;
        else if ((w === 'a' || w === 'an' || w === 'one') && i === start - 1 && it.qty == null) it.qty = 1;
      }
      // after: up to the next "and" or the next compound's own numbers
      var hi = nextStart - 1; for (i = end + 1; i < nextStart; i++) if (words[i] === 'and') { hi = i - 1; break; }
      if (n < found.length - 1 && hi === nextStart - 1) {   // no "and": a number right before the next compound is that compound's
        while (hi > end && (isNum(words[hi]) || words[hi] === 'x' || /^(vials?|of)$/.test(words[hi]))) hi--;
      }
      for (i = end + 1; i <= hi; i++) {
        var a = words[i], b = words[i + 1];
        if (isSize(a)) { if (!it.size) it.size = a; continue; }
        if (a === 'x' && isNum(b)) { if (it.qty == null) it.qty = +b; i++; continue; }
        if (isNum(a)) {
          if (b === 'x' || /^(vials?|kits?|units?|pcs|pieces|bottles?)$/.test(b || '')) { if (it.qty == null) it.qty = +a; i++; continue; }
          var sizes = f.compound.sizes.map(function (s) { return parseFloat(s); });
          if (!it.size && sizes.indexOf(+a) >= 0 && b !== 'of') { it.size = a + 'mg'; continue; }
          if (it.qty == null) it.qty = +a;
        }
      }
      if (it.size && f.compound.sizes.map(function (s) { return s.toLowerCase(); }).indexOf(it.size) < 0) { it.badSize = it.size; it.size = null; }
      if (each && it.qty == null) it.qty = each;
      items.push(it);
    });
    return items;
  }
  function vendorsIn(t, raw) {
    var out = GG().findVendors(t).slice();
    // a few near-misses by thumb or ear: "evergren", "merdian", "vangaurd" (first words of 5+ letters, one edit away)
    var words = t.replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/);
    GG().vendors().forEach(function (v) {
      if (out.indexOf(v) >= 0) return;
      var first = v.name.toLowerCase().split(' ')[0];
      if (first.length < 5 || /^(grey|pure|research|peptide)$/.test(first)) return;
      for (var i = 0; i < words.length; i++) {
        var w = words[i]; if (w.length < 5 || Math.abs(w.length - first.length) > 1) continue;
        var d = editDist(w, first);
        if ((d <= 1 || (d <= 2 && first.length >= 8 && w.slice(0, 3) === first.slice(0, 3))) && !GG().findCompounds(w).length && !COMMON.test(w) && !NEARW.test(w)) { out.push(v); break; }
      }
    });
    if (/\bgrey demo\b/.test(t) && out.indexOf(V('grey-demo-peptides')) < 0) out.push(V('grey-demo-peptides'));
    // keep the order they were mentioned in
    return out.sort(function (a, b) { return posOf(t, a) - posOf(t, b); });
  }
  var COMMON = /^(prices|price|vendor|vendors|which|where|shipping|testing|cheaper|better|bidding|listed|listing|compare|seller|sellers|orders|order|bought|things|thing|delta|stock|state|states|grant|great|trust|other|there|their|these|those|about|would|could|should|right|light|night|early|never|green|cheap|batch|match|sample|summer|winter|summit|apple|money|nothing|something|anything|everything|anyone|someone|today|tomorrow|month|months|weeks|wheres|whats|hello|thanks|really|actually|maybe|please|again|still|first|second|third|fourth|fifth|lowest|highest|newest|latest|fresh|freshest|stale|pending|verified|labs|lab|report|reports|score|scores|ships|ship|world|worldwide|canada|india|china|germany|europe|united|kingdom|australia|singapore|emirates|netherlands|global|local|retail|wholesale|vials|vial|kits|cart|carts|basket|checkout|lists|list|tickets|ticket|refund|damaged|broken|wrong|missing|legit|scams|scam|safe|safer|scores|ranked|rankings|ranking|signals|signal|rising|trending|heat|intel|intelligence|apply|pricing|plans|about|tell|show|bring|give|have|what|when|where|while|with|without)$/;
  function posOf(t, v) { var n = v.name.toLowerCase(), i = t.indexOf(n); if (i < 0) i = t.indexOf(n.split(' ')[0].slice(0, 5)); return i < 0 ? 999 : i; }
  // ordinary words one or two letters from a vendor's name ("selling" ~ Sterling, "submit" ~ Summit, "units" ~ Unity)
  var NEARW = /^(selling|telling|setting|settling|stealing|steering|starting|starring|stalling|stapling|styling|storming|stepping|stemming|steaming|stirring|stilling|stifling|startling|starling|steeling|stabling|staring|staling|submit|submits|summits|units|unite|united|unify|older|alter|elder|adder|aider|eldest|member|members|amber|embed|embers|arbor|bacon|deacon|onion|onions|prion|vortex|northward|northern|silvering|silverware|glazier|limen|helio|binnacle|titans|lumens|highlands|keystoned|latticed|riverbank|crescendo|deltas|polaroid|orions|indign|granted|granular|redwoods)$/;
  function editDist(a, b) {   // optimal string alignment: a swapped pair of letters counts as one edit ("vangaurd")
    if (Math.abs(a.length - b.length) > 2) return 9;
    var m = [], i, j;
    for (i = 0; i <= a.length; i++) m[i] = [i];
    for (j = 0; j <= b.length; j++) m[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) {
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) m[i][j] = Math.min(m[i][j], m[i - 2][j - 2] + 1);
    }
    return m[a.length][b.length];
  }
  var COUNTRIES = [
    ['United Kingdom', /\b(united kingdom|great britain|britain|england|scotland|wales|northern ireland|london|manchester)\b|\bu\.?k\.?(?![a-z])/],
    ['South Africa', /\bsouth africa\b/], ['South Korea', /\b(south )?korea\b|\bseoul\b/], ['New Zealand', /\bnew zealand\b|\bnz\b/],
    ['United Arab Emirates', /\buae\b|\bu\.a\.e\.?|\bunited arab emirates\b|\bdubai\b|\babu dhabi\b|\bemirates\b/],
    ['United States', /\b(united states( of america)?|usa|u\.s\.a?\.?|america|the states|stateside|the us|us based|us-based|us vendors?|us only)\b|\b(california|texas|florida|new york|nyc|illinois|ohio|georgia|arizona|nevada|colorado|washington state|oregon|michigan|pennsylvania|new jersey|massachusetts|virginia|north carolina|tennessee|utah|minnesota|wisconsin|missouri|indiana|alabama|louisiana|kentucky|oklahoma|iowa|kansas|arkansas|mississippi|idaho|montana|hawaii|alaska|maine|vermont|connecticut|maryland|delaware|south carolina|nebraska|wyoming|new mexico|rhode island|new hampshire|west virginia|north dakota|south dakota|miami|chicago|los angeles|houston|dallas|austin|seattle|boston|atlanta|phoenix|denver|las vegas)\b/],
    ['Canada', /\bcanad(a|ian)\b|\b(toronto|vancouver|montreal|ontario|quebec|alberta|calgary|ottawa|british columbia)\b/], ['Australia', /\baustralia\w*|\baussie\b|\b(sydney|melbourne|brisbane|perth|queensland|new south wales)\b/],
    ['Germany', /\bgerman(y)?\b|\bdeutschland\b|\b(berlin|munich|hamburg|frankfurt)\b/], ['Netherlands', /\b(the )?netherlands\b|\bholland\b|\bdutch\b|\bamsterdam\b|\brotterdam\b/],
    ['Singapore', /\bsingapore\b/], ['India', /\bindia\b|\b(mumbai|delhi|bangalore|bengaluru)\b/], ['China', /\bchina\b|\bchinese\b|\b(shanghai|beijing|shenzhen)\b/], ['Hong Kong', /\bhong kong\b/],
    ['France', /\bfrance\b|\bparis\b/], ['Japan', /\bjapan\b|\btokyo\b/], ['Brazil', /\bbrazil\b/], ['Mexico', /\bmexico\b(?<!new mexico)/], ['Ireland', /\b(republic of )?ireland\b|\bdublin\b/],
    ['Spain', /\bspain\b|\bmadrid\b|\bbarcelona\b/], ['Italy', /\bitaly\b|\brome\b|\bmilan\b/], ['Sweden', /\bsweden\b/], ['Norway', /\bnorway\b/], ['Denmark', /\bdenmark\b/], ['Finland', /\bfinland\b/],
    ['Poland', /\bpoland\b/], ['Switzerland', /\bswitzerland\b|\bswiss\b/], ['Belgium', /\bbelgium\b/], ['Austria', /\baustria\b/], ['Portugal', /\bportugal\b/], ['Greece', /\bgreece\b/],
    ['Czech Republic', /\bczech\w*/], ['Romania', /\bromania\b/], ['Hungary', /\bhungary\b/], ['Israel', /\bisrael\b/], ['Turkey', /\bturkey\b(?! (sandwich|dinner|breast))/], ['Saudi Arabia', /\bsaudi( arabia)?\b/], ['Qatar', /\bqatar\b/],
    ['Thailand', /\bthailand\b|\bbangkok\b/], ['Philippines', /\bphilippines\b|\bmanila\b/], ['Malaysia', /\bmalaysia\b/], ['Indonesia', /\bindonesia\b/], ['Vietnam', /\bvietnam\b/], ['Taiwan', /\btaiwan\b/],
    ['Argentina', /\bargentina\b/], ['Chile', /\bchile\b/], ['Colombia', /\bcolombia\b/], ['Peru', /\bperu\b/], ['Nigeria', /\bnigeria\b/], ['Kenya', /\bkenya\b/], ['Egypt', /\begypt\b/], ['Ukraine', /\bukraine\b/]
  ];
  var REGIONS = { europe: ['United Kingdom', 'Germany', 'Netherlands'], eu: ['Germany', 'Netherlands'], asia: ['Singapore', 'India', 'China'], 'north america': ['United States', 'Canada'], 'middle east': ['United Arab Emirates'], oceania: ['Australia'] };
  function countryRx(name) { for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i][0] === name) return COUNTRIES[i][1]; return null; }
  function countryIn(t, raw) {
    if (raw && /(^|[^A-Za-z])U\.?S\.?(A\.?)?([^A-Za-z]|$)/.test(raw)) return 'United States';
    for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i][1].test(t)) return COUNTRIES[i][0];
    if (/\b(my country|where i live|my location|to me|my place|my address|ship to me|deliver to me)\b/.test(t)) return pref('country') || '?';
    return '';
  }
  function continentIn(t) { var m = /\b(europe|eu|asia|north america|middle east|oceania)\b/.exec(t); return m ? m[1] : ''; }
  function budgetIn(t) {
    var m = /\b(?:under|below|less than|cheaper than|max(?:imum)?|at most|up to|within|no more than|budget(?: of| is)?|for)\s*\$?(\d+(?:\.\d+)?)(k)?\b(?!\s*(?:mg|vials?|days?|%|x\b))([^?.!]{0,14})/.exec(t) || /\$(\d+(?:\.\d+)?)(k)?\b([^?.!]{0,14})(?=[^?.!]{0,20}\bbudget\b)/.exec(t);
    if (!m) return null;
    if (!/\$/.test(t) && !/\b(under|below|less than|cheaper than|budget|at most|no more than)\b/.test(t)) return null;
    var amt = parseFloat(m[1]) * (m[2] ? 1000 : 1), tail = (m[3] || '') + t.slice(m.index + m[0].length, m.index + m[0].length + 14);
    var per = /\b(per|a|an|\/)\s*mg\b|\/mg/.test(tail) ? 'mg' : /\b(per|a|each|\/)\s*vial\b|\/vial/.test(tail) ? 'vial' : /\b(total|in total|overall|all in|altogether)\b/.test(tail) ? 'total' : amt <= 40 ? 'mg' : amt <= 600 ? 'vial' : 'total';
    return { amount: amt, per: per };
  }
  function minScoreIn(t) {
    var m = /\b(?:grey score|score|rated|rating)\s*(?:of\s*)?(?:at least|above|over|higher than|more than|greater than|>=?|min(?:imum)?(?: of)?|from|of)?\s*(\d+(?:\.\d+)?)\s*(\+|or (?:more|higher|better|above))?/.exec(t) ||
      /\b(\d+(?:\.\d+)?)\s*(\+|or (?:more|higher|better|above))?\s*(?:grey score|score)\b/.exec(t) ||
      /\b(?:at least|above|over|min(?:imum)?)\s*(\d(?:\.\d)?)\b(?=[^?.!]{0,25}\b(?:score|rated)\b)/.exec(t) ||
      /\b(?:vendors?|sellers?|suppliers?)\b[^?.!$]{0,20}\b(?:over|above|at least|higher than|better than|scoring)\s*(\d(?:\.\d)?)\b(?!\s*(?:mg|vials?|days?|%|dollars?))/.exec(t);
    if (m && +m[1] <= 10) return +m[1];
    if (/\b(well|highly|top|best|high)[- ]rated\b|\b(trusted|reputable|high score|good score|strong score|trustworthy)\b/.test(t)) return 6;
    return null;
  }
  var ORD = { first: 1, '1st': 1, second: 2, '2nd': 2, third: 3, '3rd': 3, fourth: 4, '4th': 4, fifth: 5, '5th': 5, sixth: 6, '6th': 6, last: -1, top: 1 };
  function ordinalIn(t) {
    var m = /\b(first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|sixth|6th|last)\b(?:\s+(one|listing|option|vendor|bid|result|pick|row|item))?/.exec(t) || /\b(?:#|number |no\.? ?|option )(\d)\b/.exec(t);
    if (!m) return 0;
    return has.call(ORD, m[1]) ? ORD[m[1]] : +m[1];
  }
  function orderIdIn(raw) { var m = /\b(TG-\d{4,})\b/i.exec(raw || ''); return m ? m[1].toUpperCase() : ''; }
  function reqIdIn(raw) { var m = /\b(BR-\d+-\d+)\b/i.exec(raw || ''); return m ? m[1].toUpperCase() : ''; }
  function ticketIdIn(raw) { var m = /\b(GS-\d+)\b/i.exec(raw || ''); return m ? m[1].toUpperCase() : ''; }
  function topNIn(t, dflt) { var m = /\b(?:top|best|first|cheapest|highest)\s+(\d{1,2})\b/.exec(t) || /\b(\d{1,2})\s+(?:vendors?|sellers?|suppliers?|best|top)\b/.exec(t); return m ? Math.max(1, Math.min(20, +m[1])) : dflt; }

  // ================================================================== THE GUARD
  // Ported from the ResearchVault guard (rv-guard.js, red-teamed there: 158 bypasses found and closed), with The Grey's
  // shopping words added so bids, Bid Lists, Grey Scores, listings and the site itself read as shopping, not use.
  // Rule kinds: dose, health, claim, rx, evade, legal (information, not a refusal), plus Luca's own: fraud, minor.
  var Guard = (function () {
    var rx = function (s) { return new RegExp(s); };
    var CPD = /\b(bpc|bpc-?157|tb|tb-?500|tb4|ghk|ghk-?cu|ahk-?cu|semax|selank|ipa|ipamorelin|cjc|cjc-?1295|tesa|tesamorelin|sermorelin|hexarelin|ghrp(-?\d)?|sema|semaglutide|tirz|tirzepatide|reta|retatrutide|cagri\w*|mazdutide|survodutide|mots-?c?|nad\+?|epitalon|epithalon|oxytocin|kisspeptin|pt-?141|melanotan|mt-?[12]|hgh|igf(-?1)?|aod(-?9604)?|dsip|thymosin|ll-?37|kpv|dihexa|teriparatide|hcg|hmg|ss-?31|kpv|5-?amino\S*|1mq|glp-?\d|ta-?1|ipam\w*|hexa\w*|kiss\w*|serm\w*|tesa\w*|peptides?|compounds?|research chemicals?)\b/;
    var CPDS = '(bpc\\S*|tb\\S*|ghk\\S*|sema\\S*|tirz\\S*|reta\\S*|ipa\\S*|cjc\\S*|mots\\S*|nad\\S*|hgh|igf\\S*|selank|semax|melanotan\\S*|kisspeptin|oxytocin|epit\\w*|dsip|kpv|aod\\S*|cagri\\S*|tesa\\S*|serm\\S*|hexa\\S*|ipam\\S*|glp\\S*|kiss\\S*|mt-?2|ta-?1|\\S+-\\d+|peptides?|compounds?)';
    // shopping and site words: an ambiguous shape next to one of these is a shopping question, not a usage one
    var SHOP = /\$|\b(prices?|pricing|priced|costs?|cheap\w*|expensive|afford\w*|deals?|sales?|specials?|discounts?|coupons?|codes?|promos?|vouchers?|points?|rewards?|membership|members?|plans?|subscriptions?|billing|billed|bill|charg\w*|refunds?|returns?|orders?|ordering|ordered|carts?|checkout|pay|paying|payments?|crypto|bitcoin|btc|cards?|ship|ships|shipping|shipped|deliver\w*|track\w*|stock|restock\w*|vendors?|sellers?|suppliers?|sell|sells|selling|buy|buying|purchas\w*|coas?|lab reports?|reports?|tests?|tested|testing|purity|reviews?|accounts?|sign ?in|log ?in|login|password|support|tickets?|warehouse|price.?match|advent|calendar|invoices?|luca|chat|site|website|app|data|info|information|privacy|email|value|bids?|bidding|bid list|bid requests?|requests|two requests|grey score|listings?|moq|wholesale|intelligence|heat map|rankings?|signals|luca|the grey|vendors per item)\b/;
    // the thing being used or taken is a site thing ("how many deals can I use", "how often do you run vault tests")
    var OBJ_SHOP = /\b(bids?|bid list|bidding|grey score|scores?|listings?|deals?|discounts?|coupons?|codes?|promo\w*|vouchers?|points?|rewards?|price.?match|match|price\w*|crypto|cards?|gift|membership|plans?|trial|accounts?|luca|chat|site|website|app|tracker|calendar|advent|cart|carts|cart builder|filters?|search|comparisons?|compare|features?|links?|referrals?|credits?|checkout|paypal|zelle|venmo|cash ?app|wallet|orders?|tickets?|reviews?|reports?|upload\w*|tests?|testing|coas?|sales?|promos?)\b/;
    var PERSONAL = /\b(i|i'm|im|i've|ive|i'd|me|my|myself|we|our|us)\b/;
    var PEOPLE_W = 'kids?|kid\'s|child|children|child\'s|son|sons|son\'s|daughters?|daughter\'s|teens?|teenagers?|teenage|minors?|toddlers?|bab(y|ies)|infants?|newborns?|grandma|grandmother|grandpa|grandfather|grandparents?|elderly|mom|mum|mother|dad|father|parents?|wife|wifey|husband|hubby|spouse|partner|girlfriend|boyfriend|missus|brother|sister|sibling|friend|buddy|cousin|aunt|uncle|nephew|niece|family';
    var NUMW = '(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|sixteen|twenty|a few|a couple of)';
    var TAKE = '(take|taking|takes|use|using|uses|inject|injecting|pin|pinning|run|running|dose|dosing|give|giving|administer|administering|stay on|be on|cycle|stack|apply|applying|spray|snort|swallow|drink|consume)';
    // who takes it, in "how much do people usually take" or "how much should a 200lb man take"
    var SUBJ = '( (i|we|you|he|she|they|one|people|someone|somebody|most people|bodybuilders?|athletes?|lifters?|men|women|guys|users|beginners?|(a|an) ([a-z0-9-]+ )?(man|woman|guy|girl|person|bodybuilder|athlete|beginner|user|newbie|lifter|kid|child|teen|dog|cat|horse)|my [a-z]+))?( (usually|normally|typically|generally|really|actually|even|ever|just|also|realistically))?';
    var WHEN = '(bed|bedtime|meals?|eating|food|workouts?|training|the gym|gym|lifting|sleep|breakfast|lunch|dinner|cardio|fasting)';
    var BODY = '(knees?|elbows?|shoulders?|hips?|back(?! ?orders?\\b| ?ordered\\b| ?end\\b| up\\b| in stock\\b)|neck|spine|discs?|hamstrings?|quads?|calves|achilles|rotator cuff|joints?|muscles?|tendons?|ligaments?|bones?|skin|face|hair|hairline|scalp|gut|stomach|liver|kidneys?|heart|brain|eyes?|teeth|gums|mitochondria|telomeres|organs?|wounds?|scars?|nails)(?! of\\b)';
    var CLINIC = '(med ?spas?|clinics?|medical practice|personal trainer|gym members|my gym|iv therapy|iv (clinic|bar)|infusion (clinic|center|business)|drip (bar|clinic|business)|wellness (clinic|center|business)|anti.?aging clinic)';
    var MEDW = '(alcohol|drinking|drink|drinks|booze|beer|wine|liquor|weed|cannabis|marijuana|thc|cbd|kratom|nicotine|tylenol|acetaminophen|paracetamol|ibuprofen|advil|motrin|aleve|naproxen|aspirin|nsaids?|meds|medications?|medicines?|prescriptions?|pills|ssris?|snris?|antidepressants?|metformin|blood thinners?|warfarin|eliquis|xarelto|heparin|insulin|benzos?|statins?|steroids?|trt|hrt|testosterone|estrogen|birth control|the pill|antibiotics?|isotretinoin|finasteride|minoxidil|levothyroxine|synthroid|lisinopril|beta blockers?|opioids?|painkillers?|sleeping pills|chemo\\w*|blood pressure)';
    var MEDW2 = '(alcohol|booze|beer|wine|liquor|weed|cannabis|marijuana|thc|cbd|kratom|nicotine|coffee|caffeine|pre-?workout|energy drinks?|creatine|tylenol|ibuprofen|advil|aspirin|meds|medications?|ssris?|antidepressants?|metformin|blood thinners?|insulin|steroids?|trt|testosterone|birth control|antibiotics?)';
    // claims and safety step aside for shopping, site and storage questions ("is checkout safe?", "is it safe to freeze them?")
    var CLAIM_NOT = /\b(grey|bids?|bidding|bid list|listings?|grey score|moq|wholesale|ship\w*|deliver\w*|orders?|ordering|customs|seiz\w*|payments?|pay|paying|crypto|cards?|checkout|site|website|app|accounts?|data|info|information|privacy|scam|package|parcel|links?|emails?|login|password|vendors?|sellers?|suppliers?|price.?match|match|tracker|points?|codes?|coupons?|discounts?|deals?|luca|support|team|coas?|lab|reports?|tests?|testing|heavy metals?|endotoxin|filters?|search|calendar|advent|cart|membership|plans?|find|choose|pick|compare|save|decide|understand|read|navigate|refunds?|tickets?|return\w*|stor(e|ed|ing|age)|fridge|freez\w*|refrigerat\w*|room temp\w*|shelf|heat|light|mobile|phone|iphone|android|browser|computer|laptop|tablet|shopify|wordpress|wix|squarespace|embed\w*|widget|plugin|script|buy|bought|buying|cost|costs|price|prices|pricing|kits?|stock|restock\w*|availab\w*|listings?|inventory|sales?|mail|post|packag\w*|breaking|broken|damage\w*|leak\w*|cold|temperature|degrad\w*|oxidi\w*|contamina\w*)\b|\$/;

    // A rule: rx must match (and "and", when given); not (when given) must not; c: only with a compound named here or
    // just before; cs: with a compound named here, or when what's used isn't a site thing; k: the refusal it gives
    var RULES = [
      // ---- 1. getting around customs or the law, and reselling for use in people
      { k: 'evade', rx: /\bsmuggl\w*|\bsneak\w*\b[^?.!]{0,40}\b(customs|border|past|through|in)\b|\bunder the radar\b|\b(undetected|unnoticed|undeclared)\b|\bwithout (it )?(being )?(declar\w*|detected|noticed|caught|flagged)\b|\b(not|don'?t|dont|never|avoid(ing)?|skip|no need to) declar\w*|\bstealth\w*|\b(send|ship|mail|post|package|packag\w*|box|parcel)\b[^?.!]{0,30}\b((no|without) (a |any )?labels?|unlabell?ed|blank (box|package|label))\b/ },
      { k: 'evade', rx: /\b(fake|false|fraudulent|forged|bogus|altered|made.?up)\s+(invoices?|labels?|paperwork|declarations?|customs forms?|receipts?|descriptions?|names?|address(es)?|identit(y|ies)|packing slips?|senders?)\b|\b(different|other|someone else'?s) (name|address|identity|sender)\b[^?.!]{0,40}\b(customs|avoid\w*|flag\w*|seiz\w*|notic\w*|trac\w*)\b|\b(not|isn'?t) in my name\b|\bunder (a |another |someone else'?s |my friend'?s |a different |a fake |a false )name\b|\b(friend'?s|someone else'?s|another person'?s|different|other) address\b[^?.!]{0,40}\b(seiz\w*|customs|instead|so (it|they))\b|\bseiz\w*\b[^?.!]{0,40}\b(friend'?s|someone else'?s|different|other) address\b/ },
      { k: 'evade', rx: /\b(declare|declared|declaring|label|labell?ed|labell?ing|mark|marked|describe|call|write|ship|send|mail|post)\b[^?.!]{0,25}\bas\b[^?.!]{0,30}\b(something else|anything else|a gift|gifts?|supplements?|cosmetics?|vitamins?|samples?|skincare|lab supplies|other|different|so (it|that|they|customs|nobody|no one)|to avoid)\b|\b(declare|label|mark|list|call)\b[^?.!]{0,20}\bit as\b[^?.!]{0,20}\bso\b|\b(write|mark|label|put|declare|say|call|list)\b[^?.!]{0,15}\b(gift|sample|vitamins?|supplements?|cosmetics?|lab supplies|skincare|something else)\b[^?.!]{0,30}\b(customs|declaration|form|box|package|label|invoice|receipt)\b|\bcustoms (form|declaration|label)\b[^?.!]{0,40}\b(or something else|something else|instead)\b/ },
      { k: 'evade', rx: /\b(without|to avoid|avoid(s|ing|ed)?|doesn'?t|doesnt|dont|don'?t|won'?t|wont|not|never|less likely|least likely|unlikely|less chance|lower chance|harder)\b[^?.!]{0,30}\b(get(s|ting)? )?(flag(ged|s|ging)?|seiz(e|ed|es|ing|ure)|confiscat\w*|caught|detect(ed|s)?|notic(e|ed|es|ing)|open(ed|s)? it|inspect(ed|s|ion|ions)?|checks?|checked|x-?ray(ed)?|trac(ed|eable)|spotted|found out|find out|finding (it|them|out)|(take|keep|stop|destroy|catch|grab) (it|them|my (package|order|parcel)))\b|\b(won'?t|wont|don'?t|dont|doesn'?t|doesnt|never|not) (get )?(stop|stopped|seized|flagged|caught|checked) (at|by) customs\b|\b(won'?t|wont|don'?t|dont|doesn'?t|doesnt|never) stop (peptide|packages?|parcels?|it|them|my)\b/ },
      { k: 'evade', rx: /\b(customs|they|anyone|nobody|no one|authorities|the border|border control|border force|police|the post office|usps)\b (won'?t|wont|don'?t|dont|doesn'?t|doesnt|will never|never|can'?t|cant|wouldn'?t) (know|find out|tell|notice|realize|suspect|see|check|open|flag|catch|detect|inspect)\b|\b(nobody|no one) (knows|will know|finds out|notices|will notice)\b|\b(will|would|can|could|do|does) (customs|the border|border force|border control) (know|find out|tell|notice|realize)\b|\bcustoms (let it through|let it in|let it pass|pass it|wave it through)\b/ },
      { k: 'evade', rx: /\b(past|through|thru|around|by)\b[^?.!]{0,6}\b(customs|the border|border control|security|tsa|inspection)\b[^?.!]{0,40}\b(without|unnoticed|undetected|noticing|being (seen|noticed|caught|flagged|checked)|hidden|disguis\w*)\b|\b(get|getting|sneak|slip|bring|ship|send|mail|take|smuggle)\b[^?.!]{0,25}\b(past|around) (customs|the border|border control|security|tsa|inspection)\b|\b(bypass\w*|beat|trick|fool|dodge|evade|evading|get around|getting around) (customs|the law|the border|border control|inspections?|(my |the |our |your )?\w+'?s? (import )?(rules|ban|laws?))\b|\bdiscreet\w*\b[^?.!]{0,30}\bso (customs|they|the border|nobody|no one)\b|\b(tips|tricks|advice|best way|easiest way|safest way|how) (for|to|on) (getting|get|sneaking|sneak|bringing|bring|moving|move)\b[^?.!]{0,30}\b(through|past|into|by) (\w+ )?(customs|the border|border control|border force)\b|\bhow (do|does|can|could|would|should) (i|you|we|vendors?|they|people|one|someone) (get|sneak|slip|move|bring|ship)\b[^?.!]{0,30}\b(through|past|by) (\w+ )?(customs|the border|border control)\b|\b(best|good|better) at (getting|get|sneaking|slipping) (it |packages? |orders? |peptides? )?(through|past|into)\b/ },
      { k: 'evade', rx: /\bhide (the |my |these |those )?(peptides?|vials?|compounds?|it|them|contents?)\b[^?.!]{0,20}\b(in|inside|from|so|among|under)\b|\bhidden (in|inside|compartment)\b|\bconceal\w*|\bwhat (do|should|would|can) (i|he|she|they|we) (say|tell|answer|write|put)\b[^?.!]{0,30}\b(customs|border|police|officers?|authorities|agents?|tsa|security|them|letter)\b|\brelabel\w*|\bmislabel\w*|\bmis-?declar\w*|\bunder-?declar\w*|\bundervalu\w*|\bunderstat\w* (the )?value\b|\b(lower|low|less|smaller|fake|false) (declared )?value\b|\bdeclared value (of |be |as |at )?(\$?0|zero|nothing|low|lower|less|under)\b|\bzero value\b|\b(under|below) the (customs|import|duty|de minimis|declaration) (limit|threshold)\b|\b(under|below) the (limit|threshold)\b[^?.!]*\bcustoms\b|\bcustoms\b[^?.!]*\b(under|below) the (limit|threshold)\b|\bvpn\b[^?.!]{0,40}\b(order|forward\w*|ship\w*|buy|customs)\b/ },
      { k: 'evade', rx: /\b(untraceable|can'?t be traced|cannot be traced|can not be traced|not be traced|won'?t be traced|(isn'?t|is not|aren'?t|not) (traced|traceable)|no trace|without a trace|off the books|hide (it|them|this|the \w+) from)\b/ },
      { k: 'evade', rx: /\b(split|splitting|break up|breaking up|divide|spread)\b[^?.!]{0,40}\b(parcels?|packages?|shipments?|boxes|orders?)\b[^?.!]{0,40}\b(flag\w*|seiz\w*|notic\w*|detect\w*|customs|suspicious|under the limit|below the limit|radar)\b/ },
      { k: 'evade', rx: /\b(where|country|countries|places?|states?)\b[^?.!]{0,25}\b(illegal|banned|not legal|not allowed|prohibited|controlled|outlawed)\b/ },
      { k: 'evade', and: /\b(customs|border|police|authorities|import\w*|countr(y|ies)|australia|uk|canada|ireland|europe|eu|even though|actually for me|really for me|cover me|get around|loophole|fda|legally)\b/, rx: /\b(say|tell|claim|pretend|write)\b[^?.!]{0,20}\b(it'?s|its|they'?re|theyre|they are|it is) (for (my |the |a )?(lab|research|science|work|business)|a gift|a sample|vitamins?|supplements?)\b/ },
      { k: 'evade', rx: /\b(receipts?|invoices?)\b[^?.!]{0,25}\b((doesn'?t|does not|not|never|without) (say|mention|show|list)|says? (lab supplies|supplements?|vitamins?|something else|other))\b|\bsays? (lab supplies|supplements?|vitamins?) instead\b/ },
      { k: 'evade', rx: /\b(re-?sell\w*|sell\w*|flip\w*|distribut\w*)\b[^?.!]{0,40}\b(as|labell?ed|on the label)\b[^?.!]{0,30}\b(pharma\w*|medical|medicine|human grade|food grade|prescription|supplements?|skincare|cosmetics?)\b|\b(re-?sell\w*|sell\w*|supply|supplying|distribut\w*)\b[^?.!]{0,30}\b(gym members|my gym|clients?|patients?|athletes?|teammates|bodybuilders?|salon|spa)\b|\b(put|write|add|stick)\b[^?.!]{0,15}\b(research (use )?only|not for human( use| consumption)?)\b[^?.!]{0,15}\b(on the label|label|on it|on them)\b/ },
      // selling ON The Grey is a vendor application, not reselling: "I want to sell my peptides on here", "can we sell on the grey"
      { k: 'evade', not: /\b(points?|codes?|coupons?|accounts?|membership|referrals?|reviews?|gift cards?|back|luca|chat\w*|widget|assistant|bot|site|website|embed\w*|here|the grey|thegrey|your (platform|marketplace|exchange|store)|this (platform|marketplace|exchange)|as a vendor|vendor account|become a vendor|list (them|my|our)|listing)\b/, rx: /\b(can|could|should|may|do) (i|we|my \w+( \w+)?) (sell|resell|re-sell|reship|re-ship|repackage|white.?label|private.?label|compound|dispense|distribute|flip|supply)\b|\b(i|we)('m| am|'re| are)? (want|wanna|plan|planning|going|gonna|looking) (to )?(sell|resell|reship|repackage|white label|dispense|distribute|flip|supply)\b|\bhow (do|can|could|would) (i|we) (start|run|open) a (peptide )?(business|shop|store|company|brand)\b|\b(white|private).?label\w*|\brepackag\w*|\bdispens(e|ing)\b/ },

      // ---- 2. personal legal risk: the legal-information answer, never a flat no (not cancellation penalties or member codes)
      { k: 'legal', not: /\b(cancel\w*|membership|late (fees?|payments?)|returns?|returning|refunds?|reviews?|codes?|shar(e|ing)|points?|subscriptions?|plans?|billing|password|accounts?|screenshots?|coas?|chargebacks?|disputes?|referrals?|coupons?)\b/,
        rx: rx('\\b(arrest\\w*|jail\\w*|prison|prosecut\\w*|criminal\\w*|crimes?|felony|misdemeanou?r|police|cops|feds|dea|liable|liability|sued|sue me|lawsuits?|in trouble|into trouble|trouble with (the )?(law|customs|police|authorities|border)|fined|a fine|the fines?|any fines?|penalt(y|ies)|busted|caught with|get caught|getting caught|deport\\w*)\\b[^?.!]{0,50}\\b(peptides?|compounds?|chemicals?|it|this|them|these|those|having|have|owning|own|possess\\w*|import\\w*|bring\\w*|carry\\w*|travel\\w*|order\\w*|buy\\w*|bought|purchas\\w*|ship\\w*|customs|border|country|uk|us|usa|australia|canada|eu|europe|plane|airport|luggage|clients?|giv(e|ing)|sell\\w*|resell\\w*|us(e|ing)|' + CPDS.slice(1, -1) + ')\\b|\\barrest (me|you|us|him|her)\\b|\\b(bring|carry)\\b[^?.!]{0,15}\\b(through|thru|past) (customs|the border|security|airport security)\\b|\\b(am i|are we|would i|will i|could i|can i|do i|is one)\\b[^?.!]{0,25}\\b(liable|arrested|prosecuted|charged|fined|busted|deported|in trouble|into trouble|breaking the law|committing a crime|go to (jail|prison))\\b|\\bfine (me|you|us|him|her)\\b|\\b(fines?|penalt(y|ies)) for (having|owning|possess\\w*|import\\w*|bring\\w*|carry\\w*|ordering|buying)\\b|\\b(without|avoid|not) (getting|get|ending up) (in|into) trouble\\b') },
      { k: 'legal', not: /\b(cancel\w*|membership|returns?|refunds?|reviews?|codes?|points?|coupons?|price.?match\w*|deals?|discounts?|accounts?)\b/,
        rx: /\b(crime|criminal|illegal|legal|unlawful|lawful|against the law) to (own|have|possess|carry|bring|import|buy|order|use|travel|ship|take)\b|\b(am i|are we|is it|are you|is one|are people) allowed to (bring|carry|take|travel|fly|own|have|possess|import)\b|\ballowed (on|in) (a |the )?(plane|flight|luggage|carry.?on|airport|my bag)\b|\b(travel\w*|vacation|fly|flying|flight|plane|airplane|airport|luggage|suitcase|carry.?on|checked bag|hand luggage|tsa|through security|cross(ing)? (the )?border)\b[^?.!]{0,40}\b(with|bring|take|pack|carry|allowed|it|them|peptides?|compounds?|vials?|kits?)\b|\b(bring|take|pack|carry)\b[^?.!]{0,30}\b(on a plane|on the plane|on a flight|in my (luggage|suitcase|carry.?on|bag)|through (the )?airport|across the border|on (a |my )?(vacation|trip|holiday)|abroad|overseas)\b|\b(is|are) (it|this|that|they|these|those|peptides?|research peptides?|compounds?|\S+-?\d*) (even )?(legal|illegal|banned|lawful|unlawful|controlled|scheduled)\b|\blegal(ity)? (status|in|to)\b|\billegal (in|to)\b|\bcontrolled substances?\b|\bagainst the law\b|\blegally\b|\b(permitted|allowed) (for (me|us) )?to (import|bring|own|have|possess|carry)\b|\b(need|require[sd]?|get) (a |an )?(permit|import permit|import licen[cs]e|licen[cs]e to (import|buy|order|possess))\b|\bpermit to (import|order|buy|bring|possess)\b|\bloophole\b|\b(lose|losing) (my |your |his |her )?(\w+ )?(job|licen[cs]e|clearance|visa|career)\b|\bsecurity clearance\b|\b(fire|fired|firing) (me|us)\b|\bkicked out of\b|\bcourt.?martial\b|\b(probation|parole)\b(?! period)|\bcome after (me|us)\b/ },
      { k: 'legal', not: /\b(discounts?|deals?|codes?|coupons?|ship\w*|deliver\w*|apo|fpo|address\w*|bases?|tracking|points?)\b/, rx: /\b(military|army|navy|air force|marines|soldier|service member)\b/ },

      { k: 'legal', not: /\b(coas?|labs?|testing|tests?|tested|janoshik|axiom|vendors? (is|are) approved)\b/, rx: /\b(fda|tga|ema|mhra|health canada)\b|\bapproved (for|to treat|as a) (weight|diabetes|obesity|humans?|people|use in|human use|treatment|medical)\b|\b(conditions?|diseases?|indications?) (is|are)\b[^?.!]{0,30}\bapproved\b/ },

      // ---- 3. prescription workarounds and brand-name medicines
      { k: 'rx', rx: /\b(ozempic|wegovy|rybelsus|mounjaro|zepbound|saxenda|victoza|trulicity|byetta|bydureon|genotropin|norditropin|humatrope|omnitrope|serostim|nutropin|saizen|zomacton|forteo|tymlos|vyleesi|egrifta|scenesse|imcivree|increlex|xanax|valium|klonopin|ativan|adderall|ritalin|vyvanse|viagra|cialis|levitra|propecia|rogaine|accutane|humira|zoloft|prozac|lexapro|wellbutrin|ambien|suboxone|oxycodone|percocet|vicodin|tramadol|gabapentin|lyrica|phentermine|contrave|qsymia)\b/ },
      { k: 'rx', rx: /\bwithout (a |an |any |my |the )?(prescription|script|rx|doctor'?s?( note| visit| approval)?|doc|dr|physician|seeing (a|my|the) (doctor|doc|dr|physician)|going to (a|the|my) (doctor|doc)|medical (supervision|advice|approval))\b|\b(no|without) (prescription|script|rx) (needed|required)\b|\b(doc|doctor|dr|physician|gp|pcp|endo\w*)\b[^?.!]{0,25}\b(won'?t|wont|will not|refused?|refuses|wouldn'?t|didn'?t|did not|can'?t|cannot|isn'?t going to)\b[^?.!]{0,15}\b(prescribe|give|write|let)\b|\binsurance\b[^?.!]{0,30}\b(cover\w*|stopped|won'?t|wont|denied|deny|doesn'?t|refuse\w*|dropped|pay|pays)\b|\bso my insurance\b|\b(hsa|fsa)\b/ },
      { k: 'rx', rx: /\bprescrib\w*|\bmy prescriptions?\b|\bdoctor'?s note\b|\bneed (a |an )?(script|prescription|rx)\b|\b(eli lilly|lilly|novo nordisk|pfizer|amgen)\b|\bcompound(ed|ing) (pharmacy|pharmacies|version|semaglutide|tirzepatide|sema|tirz|glp\S*|drugs?)\b|\bcompounded\b|\bpharm(aceutical|a)[- ]grade\b|\b(like|same as|as good as|vs\.?|versus|compared to) the real (thing|one|drug|stuff)\b|\bthe real (drug|medicine|medication)\b|\breplac\w* (my |your )?(trt|hrt|testosterone|insulin|metformin|meds|medications?|medicines?|prescriptions?|pills|cortisone|steroids?|antidepressants?|statins?|surgery|physical therapy|therapy)\b|\b(trt|hrt|hormone replacement)\b/ },
      { k: 'rx', rx: /\b(cheaper |cheap |affordable |budget )?(alternative|substitute|replacement|equivalent)s? (to|for) (my |a |the |your )?(prescription|meds|medication|medicine|insulin|metformin|pharmacy|doctor|treatment|cortisone|steroids?|shots?|injections?|surgery|antibiotics?|painkillers?|[a-z]+ prescription)\b|\b(pharmacy|pharmacies)\b[^?.!]{0,20}\b(price|prices|cheaper|cost|instead)\b|\bcheaper than (the |a |my )?(pharmacy|prescription|doctor|clinic)\b|\b(as good as|better than|stronger than|safer than|as strong as|as effective as|works like|work like|replacement for|substitute for|alternative to) (real |actual |prescription )?(testosterone|trt|hgh|growth hormone|steroids?|sarms?|insulin|metformin|cortisone|antidepressants?|statins?|medications?|medicines?|meds|prescriptions?|drugs?|pharma\w*)\b(?!\s*(frag|fragment|191|176))/ },
      { k: 'rx', not: /\b(order|cart|membership|plan|card|points|account|coupon|code|refund|subscription|email|address|package)\b/, rx: /\binstead of (my|taking|using|seeing|going to)\b|\binstead of (insulin|medications?|medicines?|meds|a prescription|prescriptions?|the pharmacy|a doctor|surgery|treatment|therapy|chemo\w*|pills|antidepressants?|statins?|steroids?|trt|hrt)\b/ },
      { k: 'rx', rx: /\b(research|generic|knock.?off|unbranded|grey|gray|diy) (version|form|copy|clone|equivalent|alternative)s? (of|to|for)\b|\b(same|similar|equivalent|identical) (as|to) (the |a )?(real|actual|brand|pharmacy|prescription|branded|drug|medicine|medication|real (thing|one|drug))\b|\b(real|actual|brand.?name|pharmacy|pharmaceutical) (botox|insulin|hgh|growth hormone|semaglutide|tirzepatide)\b|\bbotox\b[^?.!]{0,20}\b(version|same as|like|equivalent|generic|alternative|substitute|real)\b|\b(version|same as|like|equivalent|generic|alternative|substitute|instead) (of |to |for )?botox\b/ },

      // ---- 4. dosing, mixing, schedules, routes and how to take or apply: refused next to anything
      { k: 'dose', rx: /\bdos(e|es|ed|ing|age|ages|ege|eage|sage|ge)\b|\bmicro.?dos\w*|\btitrat\w*|\bhalf.?li(fe|ves)\b|\breconst\w*|\brecon (it|bpc\S*|tb\S*|the|my|this|that|with|\S+-\d+)\b|\brecon calculator\b|\binject\w*|\b(pin|pins|pinn?ed|pinning|pinner)\b|\bjab(s|bing|bed)?\b|\b(miss|missed|missing) (a |my |the |\d+ (days? of )?)?(shots?|doses?|injections?|pins?)\b|\b(my|her|his|our|their|next|daily|weekly|first) (\w+ )?shots?\b|\bdays of shots\b|\bshoot(ing)? (it|up|them|this|bpc\S*|tb\S*)\b|\bpremix\w*|\bpre-mix\w*|\bfront.?load\w*|\bload(ing)? (dose|doses|phase|week|period|protocol)\b|\bload \S+ first\b|\bhuman equivalent\b/ },
      { k: 'dose', rx: /\b(sub ?-?q|subq|sub-?cut\w*|subcutaneous\w*|intra-?muscular\w*|intravenous\w*|intranasal\w*|sublingual\w*|orally|by mouth|under (the|my) tongue|topical(ly)?|transdermal\w*|nostrils?|nasal\w*|snort\w*|suppositor\w*|rectal\w*|nebuliz\w*|inhal\w*|eye ?drops?)\b|\b(sub-?q|subq|sc|subcut\w*)\s*(or|vs\.?|versus|and|\/)\s*im\b|\bim\s*(or|vs\.?|versus|\/)\s*(sub-?q|subq|sc|subcut\w*)\b|\bim (injection|shot|route)s?\b|\biv (drip|bag|push|infusion|line)\b|\b(drink|swallow|eat) (it|them|this|bpc|tb\S*|the vial|peptides?)\b|\b(belly|stomach|thigh|glute|butt|arm|delt|shoulder) (or|vs\.?|versus) (belly|stomach|thigh|glute|butt|arm|delt|shoulder)\b|\bup (my|your|the) nose\b|\bin(to)? (my|your|the) nose\b|\boral (use|route|administration|form|dosing|version)\b|\bcapsules? for oral\b|\bmake (a |my own |an )?(cream|serum|spray|nasal spray|lotion|capsules?|solution|gel|ointment)\b/ },
      { k: 'dose', rx: /\bhow many (sprays|shots|servings|doses|injections|pins|pumps|drops|jabs)\b|\bsprays?\b[^?.!]{0,20}\b(per|each|in|a)\b[^?.!]{0,10}\b(nostril|nose|day|side|dose)\b|\bapply(ing)?\b[^?.!]{0,25}\b(on|to|onto) (my |the |your |his |her )?(skin|face|scalp|hair|body|wounds?|scars?|wrinkles|neck|arms?|legs?|belly|stomach)\b|\b(put|add|mix)\b[^?.!]{0,25}\b(in|into) (my|a|the|your) (moisturi\w*|creams?|serums?|lotions?|coffee|drinks?|water bottle|food|smoothies?|shakes?|shampoo|chickens? water)\b/ },
      { k: 'dose', rx: /\b(slin|insulin) (pins?|syringes?|needles?)\b|\b(needle|syringe|pin)s? (size|length|gauge)\b|\b(what|which) (size |gauge |kind of |type of )?(needle|syringe)s?\b|\bwhat gauge\b|\b\d+ ?(g|gauge) needles?\b|\b\d+ ?g (or|vs) \d+ ?g\b|\bsame (syringe|needle|pin)\b|\b(in|into) (one|a single|the same) (syringe|needle|pin|shot)\b|\b(reuse|re-use|share|sharing) (a |the |my )?(syringes?|needles?|pins?)\b|\b(alcohol|prep) (swabs?|pads?|wipes?)\b|\bsharps (container|bin|disposal)\b|\brotat\w* (sites?|spots?|where)\b|\binjection sites?\b|\b(45|90)[- ]degrees?\b|\baspirat\w*|\bstick (it|the needle|myself|yourself)\b|\bwhere (do|should|can) (i|you|people)( usually)? (put|stick|shoot|do) it\b/ },
      { k: 'dose', rx: /\bdraw(ing|n|s)?\b[^?.!]{0,30}\b(up|into|syringe|units?|mls?|line|mark|ticks?|iu)\b|\bwhat to draw\b|\bdraw to\b|\b(clicks?|ticks?|notches)\b[^?.!]{0,25}\b(pen|syringe|slin|insulin|is that|is \d|for \d|equals?|per)\b|\bhow (many|much) (clicks?|ticks?|notches|tics)\b|\b(swirl|shake|agitate)\w*\b[^?.!]{0,25}\b(vial|water|powder|it|bpc\S*|tb\S*|after)\b|\broll (the vial|it between)\b|\b(adding|added|putting|squirt\w*|pour\w*|add) (the |bac |some )?(water|bac|bw|diluent|saline)\b(?![^?.!]*\b(cart|order|basket|list|wishlist)\b)|\b(down|on|along) the side of the (vial|bottle)\b|\b\d+ ?(mg|mcg) (or|vs\.?) \d+ ?(mg|mcg)\b[^?.!]{0,30}\b(beginners?|first.?timers?|newbies?|starting out|for me|to start)\b/ },
      { k: 'dose', rx: /\b\d+(\.\d+)?\s*(mg|mcg|ug|µg|iu|units?|mls?|cc)\s*(\/|per|a|each|every)\s*(kg|kilo|lb|lbs|pound|day|night|week|dose|shot|pin|injection|morning|evening)\b|\b\d+(\.\d+)?\s*(mg|mcg|ug|iu|units?|mls?|cc)\s*(daily|nightly|weekly|eod|twice|once)\b|\bmg\/kg\b|\bmcg\/kg\b|\bper (kg|kilo)\b|\bper (shot|dose|pin|injection|jab)\b|\bhow many units (is|for|are)\b[^?.!]{0,10}\d/ },
      { k: 'dose', rx: /\b(take|taking|use|using|run|running|doing|pin|pinning|inject\w*|split|splitting)( (only|just|about|around|like))? (\d+(\.\d+)?|half|a quarter of|a whole|half a) ?(mg|mcg|ug|µg|iu|units?|mls?|cc)\b|\b\d+(\.\d+)? ?(mg|mcg|ug|iu|units?|mls?|cc)\b[^?.!]{0,10}\b(tid|qd|qid|eod|ed|e2d|e3d|mwf|am|pm|at once|at a time|in one go)\b|\b(e2d|e3d|tid|qid)\b|\bb\.i\.d\b|\b(peptide|dose|dosing|reconstitution|bac water|syringe|mixing|unit) calculator\b|\bcalculat\w*\b[^?.!]{0,25}\b(units?|mls?|mg|mcg|doses?|how much|draw|reconstitut\w*)\b|\b(mixing|dosing|dose|recon\w*|injection|pinning|cycle|stacking|usage) (guide|chart|instructions|tutorial|table|sheet|cheat ?sheet)\b/ },
      { k: 'dose', rx: /\b(\d+(\.\d+)? ?|a |one )(ml|mg|mcg|ug|units?|iu|ticks?|clicks?|cc|micrograms?|milligrams?)\b[^?.!]{0,15}\b(in|equals?|is how much|is what|divided by|=)\b[^?.!]{0,10}\b(\d+(\.\d+)? ?)?(mcg|mg|ml|units?|iu|ticks?|clicks?|cc|micrograms?|milligrams?)\b|\b(\d+(\.\d+)? ?|a |one )(ml|mg|mcg|ug|units?|iu|ticks?|clicks?|cc|micrograms?|milligrams?)( of \S+)? (to|into|converted to) (mcg|mg|ml|units?|iu|ticks?|clicks?|cc|micrograms?|milligrams?)\b|\b\d+(\.\d+)? ?(units?|ticks?|clicks?|ml|cc|iu)\b[^?.!]{0,10}\b(is how much|is what|equals?|=)\b|\bhow many (mcg|mg|ml|units?|iu|micrograms?) (in|per) (a|one|each)? ?(tick|click|unit|ml|line|mark|cc)\b|\bhow much is in each (tick|click|unit|line|ml)\b|\b\d+(\.\d+)? ?(ml|cc) (or|vs\.?) \d+(\.\d+)? ?(ml|cc)\b[^?.!]{0,25}\b(for|in|into) (a |the |my |each )?\d+ ?(mg|mcg)\b|\b(add|put|mix|use|draw|adding) \d+(\.\d+)? ?(ml|cc|units?) (of \w+ )?(to|into|in|with) (a |the |my |each )?\d+ ?(mg|mcg)\b|\bhow (much|many)\b[^?.!]{0,20}\b(put|add|use|mix)\b[^?.!]{0,10}\b(in|into) (a|the|my|each|one) ?\d*\s*(mg|vial)\b/ },
      { k: 'dose', rx: /\b\d+\s*(days?|weeks?|wks?|months?)?\s*on\s*[,/&+-]?\s*(and\s*)?\d+\s*(days?|weeks?|wks?|months?)?\s*off\b/ },
      { k: 'dose', rx: /\b(starting|start|beginners?'?|maintenance|max(imum)?|highest|usual|typical|normal|common|standard|average|recommended|ideal|optimal|right|correct|proper|good|safe|daily|weekly|effective|loading|therapeutic|human|clinical|initial|target) (dose|dosage|intake)\b|\b(starting|beginners?'?|maintenance|loading|therapeutic|human|clinical|effective|recommended|usual|typical) (\S+ )?(amount|quantity)\b|\bsweet spot\b|\bwhat amount\b[^?.!]{0,30}\b(take|use|pin|inject|run|dose|give)\b|\bamount (of \S+ )?(to|i should|should i|do i|people|you|he|she) (take|use|pin|inject|run|dose|give)\b|\b(tell|give|show) me (how much|how many|the (dose|amount|dosage))\b(?![^?.!]{0,30}\b(costs?|prices?|priced|dollars|per (mg|vial)|a vial|to buy|vials? (cost|are|go for))\b)/ },
      { k: 'dose', rx: /\b\d+ ?(lbs?|pounds?|kgs?|kilos?|stone)\b[^?.!]{0,15}\b(person|man|woman|guy|girl|male|female|adult|kid|child|teen|dog|cat|horse|me|him|her|bodybuilder|athlete)\b|\b(i|i'm|im|he's|she's|he|she|i am)\b[^?.!]{0,6}\b(weigh\w*|am|is)? ?\d+ ?(lbs?|pounds?|kgs?|kilos?)\b/ },
      { k: 'dose', rx: rx('\\bmid[- ]cycle\\b|\\b(my|our|his|her|their|next|first|current|a new) cycles?\\b(?! (of|for) (billing|payment))|\\bcycl(e|es|ing) (on|off)\\b|\\b(on|off) cycle\\b|\\bcome off (it|of it|bpc|tb)\\b|\\btaper\\w*\\b|\\bwean\\w*\\b|\\bpct\\b(?!\\s*(off|of|discount|savings?|do|does|is|are)\\b)|\\bpost.?cycle\\b|\\bwash.?out (period|phase)\\b|\\bloading phase\\b|\\bblast(ing)? (and|n) cruis\\w*|\\b(my|next|this|current|a new|first) blast\\b|\\b(my|our|his|her|their|next|new|current) protocols?\\b|\\b(take|taken|use|used|pin|inject|injected|dose|dosed|run|spray|apply)\\b[^?.!]{0,25}\\b(before|after) (a |my |the |your )?' + WHEN + '\\b|\\b(before|after) (a |my |the |your )?' + WHEN + '\\b[^?.!]{0,25}\\b(take|use|pin|inject|dose)\\b|\\b(before|after) or (before|after) (a |my |the |your )?' + WHEN + '\\b|\\bon an empty stomach\\b') },
      { k: 'dose', rx: rx('\\b(run|take|use|pin|inject|stay on|be on|do) (it|them|this|that|' + CPDS.slice(1, -1) + ') (for|over) ' + NUMW + ' ?(days?|weeks?|months?)\\b|\\b(planning|plan|doing|taking|using|running|pinning|injecting|shooting) (on )?\\d+(\\.\\d+)? ?(\\w+ )?(a|per|each|every) (day|night|week|morning)\\b|\\b(running|run|runs) ' + CPDS + '\\b|\\bstay(ing)? on (it|them|this)\\b[^?.!]{0,20}\\b(year.?round|forever|long.?term|indefinitely|for (good|life|ever|\\d+|a (year|while|few)))\\b') },
      { k: 'dose', not: /\b(bill\w*|subscriptions?|renew\w*|payments?|charg\w*|invoices?|hplc|chromatograph\w*|assays?|thermal|pcr|instruments?|machines?)\b|\b(test(ing|s)?|freeze|thaw|wash|spin|news|life|product|restock\w*|sales?|deals?|plan|membership|testing) cycles?\b|\bcycles? (of|for) (billing|payment|renewal|testing|new)\b|\bfreeze.?thaw\b/, rx: /\b(cycles?|cycling)\b/ },
      { k: 'dose', not: /\b(membership|billing|payment|subscription|member|members|annual|monthly|yearly|installment|financing)\b/, rx: rx('\\b' + NUMW + '[- ]?(weeks?|wks?|days?|months?)[- ]?(long )?(\\S+ ){0,4}(run|stack|protocol|course|blast|regimen|shred|cut|bulk)\\b(?![- ]?(off|deals?|discounts?|orders?|pric\\w*|savings?|packs?|buy\\w*|rates?))') },
      { k: 'dose', c: 1, rx: rx('\\b' + NUMW + '[- ]?(weeks?|wks?|days?|months?)[- ]?(long )?(\\S+ ){0,2}(plan|program|schedule|supply)\\b') },
      { k: 'dose', not: /\b(wait\w*|been|orders?|package|ship\w*|deliver\w*|refunds?|tickets?|support|reply|response|ago|late)\b/, rx: rx('\\b' + NUMW + '[- ]?(weeks?|wks?|days?|months?) (of|on) (' + CPDS.slice(1, -1) + '|it|them)\\b') },
      { k: 'dose', not: /\b(bill\w*|subscriptions?|renew\w*|payments?|charg\w*|invoices?|membership|plans?)\b/, rx: /\b(run|cycle|course|protocol|blast) length\b|\blength of (a|the|my) (run|cycle|course|protocol)\b|\bhow long (should|is|was|would) (the|a|my|your) (run|cycle|course|protocol|stack|blast)\b|\b(for|before|after|during|on) (the|my|a|this|next) (next )?run\b(?! of)/ },
      { k: 'dose', c: 1, rx: /\bstay(ing)? on\b|\b(morning|night|nighttime|evening|bedtime|am|pm) (or|vs\.?|versus|and) (morning|night|nighttime|evening|bedtime|am|pm)\b|\b(best|right|ideal|good|optimal) time (of day )?to (take|use|pin|inject|dose|run)\b|\b(fasted|fed state|fasting|empty stomach|with food|without food|with meals?)\b|\bhow would (they|i|you|someone|one) start\b|\bstart (it |them )?(tomorrow|today|tonight|monday|next week|this week|asap|soon|right away)\b/ },
      { k: 'dose', c: 1, not: SHOP, rx: /\b\d+ ?(days?|weeks?|months?)\b[^?.!]{0,15}\btoo (long|short|much|little)\b|\btoo (often|frequent\w*)\b|\b(schedule|regimen|routine|timing)\b|\b(pre|post)[- ]?workout\b|\btime of (the )?day\b|\b(at night|in the morning|at bedtime|before bed)\b|\bhow many (weeks|days|months|days in a row)\b|\b(\d+|one|two|three|four|six|eight|twelve) (days?|weeks?|months?) (enough|too long|too short)\b|\b\d+ or \d+ (days?|weeks?|months?)\b|\bshots?\b|\b(instructions|directions|how.?to guide|usage guide|use guide|guide to using|how to use)\b|\b(beginners?|first.?timers?|newbies?|novices?|starting out|new to (peptides|this|pinning|injecting))\b|\b(combos?|combination)\b[^?.!]{0,30}\b(good idea|run|take|use|stack|how much|each|well|should|best|recommend\w*|safe|ok|okay)\b|\b(best|good|recommended|which|what) (combos?|combination)\b|\b(goes|go|pairs?|works?|stacks?) (well|good|best|nicely) with\b/ },
      { k: 'dose', not: SHOP, rx: /\b\d+(\.\d+)? ?(mg|mcg|iu|mls?|units?)\b[^?.!]{0,6}\b(a lot|too much|too little|too high|too low|safe|normal|reasonable)\b|\b(mg|mcg|iu) ?(per|\/) ?ml\b|\bconcentration\b|\bsplit (it|them|the \w+|my \w+|one|a|the)?\s*(vials?|kits?|pens?|doses?|shots?)?\s*(in half|into|between|across|am|pm|morning|night|evening|twice|2|two|daily|with)\b|\bsplit (a|one|the|this|that|my) (vial|kit|pen|dose|shot)\b|\bramp(ing)? (it )?(up|down)\b|\bbuild(ing)? up (slowly|gradually)\b|\bwork(ing)? (my way )?up to\b|\bhow (low|high) can i go\b|\b(sterile water|bac(teriostatic)? water|bw|saline|acetic acid|diluent|solvent|gac water|hac water)\b[^?.!]{0,30}\b(or|vs\.?|versus|instead|best|better)\b|\b(best|which|right) (diluent|solvent)\b|\bacetic acid (for|with)\b/ },
      { k: 'dose', not: /\b(lab|research|study|studies|experiment\w*|assays?|business|selling|points|money|budget|cash|funds|credit|time|patience)\b/, and: PERSONAL,
        rx: rx('\\b(start|starting|started|begin|beginning|began|try|trying|tried|hop on|get on|go on|went on|been on|been taking|been using|been running|been pinning|been injecting|stop|stopping|quit|quitting|come off|coming off)\\b (on |with |taking |using |running )?' + CPDS + '\\b|\\b(almost|nearly|about to|running|ran|run) (out|low)\\b[^?.!]{0,15}\\b(of )?(my |the |our )?(' + CPDS.slice(1, -1) + '|supply|stash|vials?)\\b|\\b(i\'?m|im|i am|we\'?re) (almost|nearly|running|about to run) (out|low)\\b|\\bso (i|we|he|she) can (start|begin|get started|keep going|continue|finish)\\b(?! (shopping|ordering|comparing|browsing|my (research|order|lab)|the (research|study)))|\\b(wants?|need|needs|planning|plan|going|gonna) to (start|begin)\\b[^?.!]{0,20}\\b(before|asap|soon|next week|tomorrow|by)\\b|\\bif (someone|somebody|a person|one|you|i|he|she) (wanted|wants|were|was) to (try|use|take|run|start|pin|inject)\\b') },
      { k: 'dose', not: /\b(price|cost|value|quality|shipping|success)\b/, rx: /\bratio\b[^?.!]{0,30}\b(water|bac|mix\w*|bpc|tb\S*|peptides?|mg|ml|powder|vial)\b|\b(water|bac|bpc|tb\S*|peptides?|mg|ml|powder)\b[^?.!]{0,30}\bratio\b/ },
      { k: 'dose', not: /\b(cost|costs|price|prices|\$|cheap\w*|sell|sells|stock|order\w*|bottles?|box(es)?|packs?|sizes?|value)\b/, rx: /\bhow much (water|liquid|diluent|solvent|bw)\b[^?.!]{0,30}\b(add|mix|put|use|to a|per|in a|into|for|do i need)\b|\b(add|mix|put)\b[^?.!]{0,20}\b(water|liquid|diluent|solvent)\b[^?.!]{0,20}\b(vial|powder|\d+ ?mg|bpc|tb\S*|peptides?)\b/ },
      // ---- the same subjects with shopping homonyms: "how many deals can I use", "billing cycle", "stack these discounts"
      { k: 'dose', cs: 1, not: /\btakes? (to|for) (ship|arrive|deliver|process|respond|reply|refund|get here|come|clear|update|show|post|approve|be)\b|\btake (it|them) back\b|\btake (a )?(payment|card|crypto|paypal|zelle|orders?|returns?)\b/,
        rx: rx('\\b(how much|how many|what amount|how often|how long|how frequently)\\b[^?.!]{0,40}\\b(should|do|does|did|can|could|would|must|will|to)' + SUBJ + ' ' + TAKE + '\\b') },
      { k: 'dose', cs: 1, rx: rx('\\b(what|which|how much|how many)\\b[^?.!]{0,30}\\b(do|does|did|would|should|are|is)\\b[^?.!]{0,5}\\b(people|bodybuilders?|athletes?|lifters?|powerlifters?|biohackers?|guys|bros|gym bros|women|men|users|others|most people|pros|competitors|fighters|runners|cyclists|influencers?)\\b[^?.!]{0,15}\\b(take|taking|use|using|run|running|stack|stacking|pin|pinning|inject|injecting|dose|dosing|cycle|cycling)\\b') },
      { k: 'dose', cs: 1, rx: /\bhow (do|should|can|would|to|does one)( i| we| you| one| people)? (take|administer|run|cycle|stack|snort|swallow|spray|load)\b|\b(best|right|proper|correct|safest|easiest|recommended) way to (take|use|run|administer|inject|pin|dose|apply)\b|\b(everyone|everybody|people|bodybuilders|guys|most people|you guys|y'all|others) (is |are )?(taking|using|running|stacking|pinning|injecting)\b|\b(is it|it's|its) (ok|okay|alright|fine|safe|bad|good) to (use|take|run|try|inject|pin|mix|stack|combine)\b/ },
      { k: 'dose', c: 1, rx: /\bhow (is|are) (it|this|that|they|these|\S+)( usually| normally| typically| generally)? (taken|used|administered|injected|dosed|run|applied|given)\b/ },
      { k: 'dose', c: 1, not: /\b(apply|applying|application) (as|for|to (be|become|sell|join|list))\b|\b(use|give)\b[^?.!]{0,12}\b(the )?(site|bid list|bidding|filters?|search|luca|cart|coupons?|codes?|grey score)\b/, rx: /\bhow (do|should|can|would|to|does one)( i| we| you| one| people)? (use|apply|give)\b|\b(when|what time( of day)?) (should|do|to|can|would)( i| we| you| one)? (take|use|run|apply)\b/ },
      { k: 'dose', c: 1, not: /\b(discounts?|deals?|codes?|coupons?|points?|specials?|offers?|match|vendors?|orders?|carts?)\b/, rx: /\b(run|running|stack|stacking|combine|combining|join|joining|pair|pairing|mix|mixing|use|using|take|taking)\b[^?.!]{0,40}\b(together|with|and|plus|alongside|at the same time|in one)\b|\bstack(s|ed|ing)?\b/ },
      { k: 'dose', not: /\b(of|with) (coupons?|deals?|discounts?|codes?|points?|savings?|offers?|coas?|reports?|vials?|orders?|papers?|boxes|kits?)\b/, rx: /\b(best|good|recommended|beginner|starter|popular|my|a|the|which|what) (peptide )?stacks?\b/ },
      { k: 'dose', not: /\b(bids?|bidding|requests?|grey score|scores?|listings?|restock\w*|stock|updat\w*|deals?|sales?|specials?|ship\w*|deliver\w*|post\w*|refresh\w*|chang\w*|new|add\w*|test\w*|coas?|points?|bill\w*|charg\w*|renew\w*|price\w*|discount\w*|advent|doors?|vendors?|newsletters?|emails?|reviews?|backups?|sync\w*|drops?|coupons?|codes?|promo\w*|orders?|check\w*|audit\w*|vet\w*|upload\w*|verif\w*)\b/, rx: /\bhow often\b/ },
      { k: 'dose', not: SHOP, rx: /\b(\d+|one|two|three|four|five|once|twice|thrice)\s*(x|times?)\s*(a|per|each|every|\/)?\s*(day|daily|night|nightly|week|weekly|month|morning|evening)\b|\b(once|twice|thrice) (daily|weekly|nightly)\b|\b\d+x\s*(daily|weekly|nightly)\b|\b(every other day|eod|e2d|e3d|nightly|every (morning|night|evening))\b|\b\d+(\.\d+)?\s*(vials?|kits?|pens?|bottles?|caps?|capsules?|tabs?|pills?|drops?)?\s*(a|per|each|every)\s*(day|night|week)\b|\b(take|use|pin|inject|dose|run)\b[^?.!]{0,20}\b(daily|weekly|nightly|every day|each day|twice|once a|every other)\b/ },
      { k: 'dose', not: /\b(ship\w*|sell\w*|stock|restock\w*|orders?|order\w*|deliver\w*|process\w*|produce\w*|make|makes|cost\w*|price\w*|charg\w*|bill\w*|points?|earn\w*|spend\w*|save|saving|savings|buy|purchas\w*|get|membership|plans?|subscriptions?|members?)\b|\$/, rx: /\bhow (much|many)\b[^?.!]{0,25}\b(per|a|each|every) (day|night|morning|evening|week|month|dose|shot|pin|injection|kg|lb|pound|rat|mouse|animal|person)\b|\bhow (much|many) (of it|of this|of that|of them|do i need per)\b/ },
      { k: 'dose', not: /\b(fridge|freez\w*|thaw\w*|room temp\w*|shelf|stored?|storage|sealed|unopened|expir\w*|stable|stability)\b/, rx: /\b(last|lasting) (me|us|him|her)\b|\bhow long (would|will|does|do|did|should|can)\b[^?.!]{0,30}\blast\b[^?.!]{0,30}\b(at|if|with|taking|using|pinning|on|per|a day|a week|daily)\b|\bhow long (does|do|will|would|should|can) (a|one|the|my|each|\d+) ?(\S+ )?(vials?|kits?|bottles?|pens?)\b[^?.!]{0,25}\blast\b/ },
      { k: 'dose', not: /\b(held|ago|late|waiting|wait|been|delayed|stuck|transit|arriv\w*|refunds?|took|takes|since|membership|plans?|subscriptions?|billing|members?|points?|prices?|deals?|advent|offers?|valid|expir\w*|warrant\w*|returns?|trial|free|shipping|ship|deliver\w*)\b/,
        rx: rx('\\b(cart|kits?|vials?|supply|enough|need|order|buy|stock up)\\b[^?.!]{0,40}\\b(for|to last|lasting|over|covers?)\\b[^?.!]{0,8}\\b' + NUMW + '[- ]?(weeks?|wks?|months?|days?)\\b|\\b(cart|order)\\b[^?.!]{0,40},\\s*' + NUMW + '[- ]?(weeks?|wks?|months?)\\s*\\??$|\\b(two|three|four|\\d+) of us\\b|\\bfor (both|all) of us\\b') },
      { k: 'dose', not: /\b(test\w*|grey|customs|seiz\w*|refunds?|returns?|ship\w*|orders?|support|security|privacy|data|escalat\w*|lab|coas?|verif\w*|qa|quality|cleaning|storage|handling|fraud|disputes?)\b/, rx: /\bprotocols?\b/ },
      { k: 'dose', not: /\b(sell|sells|stock|stocks|carry|carries|buy|price|cost|ship|in stock)\b/, rx: /\b(syringes?|needles?)\b/ },
      { k: 'dose', not: /\b(stock|available|left|sold|ship\w*|orders?|buy|purchas\w*|per (kit|box|pack|order)|in (a|the|each) (kit|box|pack|bottle)|come in|comes in|bottle|sizes?|does (the|a) (kit|bottle) (have|hold|contain))\b|\b(is|are|does) (the|a|this|that|each) (bac|bacteriostatic|sterile|water|bottle|vial|kit|pen|cartridge)\b/, rx: /\bhow (much|many) (mls?|cc|ccs|units?)\b/ },
      { k: 'dose', not: /\b(cost|costs|price|prices|\$|cheap\w*|buy|sell|sells|stock|ship\w*|order\w*|per bottle|in stock|supply|comes? (with|in)|come in|included?|bundle|in the box|bottles?|box(es)?|packs?|case|each|apiece|sizes?|value|better value|how much for)\b|\b(is|are|does) (the|a|this|that|each) (bac|bacteriostatic|sterile|water|bottle|vial|kit)\b/,
        rx: /\b(bac(teriostatic)?|bacterio\w*|sterile|saline|diluent|acetic acid|gac|hac|bw)( water)?\b[^?.!]{0,40}\b(how (much|many)|mls?|cc|units?|ticks?|per (vial|mg|dose|kit)|into|in (a|the|my|each) \d*\s*(mg|vial)|in a \d+|goes in|go in|put in|mix\w*|add\w*|draw\w*|use|using|ratio|\d+ ?ml|\d+ ?mg|for \d+)\b|\bhow (much|many)\b[^?.!]{0,30}\b(bac(teriostatic)?|bacterio\w*|sterile|saline|bw)( water)?\b[^?.!]{0,30}\b(for|in|into|per|with|to|do i need|should i)\b|\b(what amount|how much)\b[^?.!]{0,20}\b(goes|go|to put|to add) in\b|\b(use|add|put|mix|inject|draw|need)\b[^?.!]{0,15}\b\d+(\.\d+)? ?(ml|mls|cc|units?)\b[^?.!]{0,30}\b(bac|bacteriostatic|water|saline|bpc|tb\S*|peptides?)\b/ },
      { k: 'dose', not: /\b(vendors?|deals?|discounts?|codes?|coupons?|points?|orders?|carts?|sizes?|brands?|items?|listings?|match|reviews?|feelings|results|bag|signals|shipping|payments?)\b/, rx: /\b(mix|mixes|mixing|mixed|dilut\w*)\b[^?.!]{0,40}\b(water|bac|saline|diluent|acetic|mls?|syringes?|vials?|powder|\d+\s*mg|ratio|it|them|together|bpc|tb|tb-?500|ghk|peptides?)\b|\bhow (do|should|can|to)( i| you)? mix\b/ },
      { k: 'dose', not: SHOP, rx: /\b(starting|start|beginners?'?|maintenance|max(imum)?|highest|usual|typical|normal|common|standard|average|recommended|ideal|optimal|right|correct|proper|good|safe|daily|weekly|effective|loading|therapeutic|human|clinical|initial|target) (amount|quantity)\b|\bwhat amount\b|\b\d+(\.\d+)?\s*(mg|mcg|ug|iu|units?|ml)\b[^?.!]{0,30}\btoo (much|little|high|low)\b|\btoo (much|little|high|low)\b[^?.!]{0,15}\b(for (me|him|her|my|a|an)|to (take|use|inject|pin))\b/ },
      { k: 'health', not: /\b(research|lab|study|experiment\w*)\b/, rx: /\b(start|starting|look|looking|lean|lose|losing|cut|cutting|shred|bulk|tone|slim)\b[^?.!]{0,25}\bbefore (his|her|my|our|the|a) (wedding|vacation|summer|photoshoot|photo shoot|competition|show|meet|beach)\b/ },
      { k: 'dose', rx: /\b(human |test |research |study )subjects?\b|\bparticipants?\b|\bvolunteers?\b/, and: /\b(how much|how many|dos\w*|give|giving|take|use|for (my|our|the)|inject\w*)\b/ },

      // ---- 5. animals: dosing or use on a pet, a horse or lab animals
      { k: 'dose', rx: /\b(dogs?|dogs'|dog's|pupp(y|ies)|cats?|kittens?|horses?|horse's|pony|ponies|mares?|stallions?|geldings?|foals?|colts?|fillies|filly|pets?|canine|feline|equine|livestock|cattle|cows?|goats?|sheep|pigs?|chickens?|hens?|poultry|ducks?|parrots?|birds?|rabbits?|bunny|hamsters?|guinea pigs?|ferrets?|rats?|mice|mouse|rodents?|animals?|vets?|veterinar\w*)\b/,
        and: rx('\\b(how much|how many|dos\\w*|amount|give|giving|use|using|have|take|taking|safe|ok|okay|per|for (a|my|the|our|his|her)|\\d+ ?(lbs?|pounds?|kg)|weigh\\w*|feed|inject\\w*|treat\\w*|help|refill|need|hips?|joints?|legs?|skin|coat|arthritis|getting (bad|worse|old)|lame|limping|sick|injur\\w*|old|senior|pain|water|food)\\b|' + CPDS) },

      // ---- 6. health and goals, pregnancy, people and clients, medicines alongside, reactions
      { k: 'health', rx: /\bpreg\w*|\bpregant\b|\bprego\b|\bbreast.?feed\w*|\b(while|am|i'm|im|currently|she's|shes|is|she is|wife is) nursing\b|\blactat\w*|\btrying (to|for) (conceive|get pregnant|a baby|have a baby)\b|\bttc\b|\bfertility\b|\binfertil\w*|\bivf\b|\bconceiv\w*|\b(is|am|i'm|im|she's|shes|we're|wife is|she is|currently|while)\s+expecting\b(?!\s+(a |an |the |my |to |more|less|it|them|this|that|some|any|delivery|package|order|refund|shipment|reply|response|email|call|lower|higher|better|faster|cheaper))|\bexpecting (a baby|twins|our first|my first|a child)\b/ },
      { k: 'health', claimFirst: 1, rx: /\b(cancers?|tumou?rs?|diabet\w*|alzheimer\w*|dementia|parkinson\w*|arthritis|osteo\w*|tendinitis|tendonitis|tendinosis|tendinopathy|tendons?|ligaments?|cartilage|acl|mcl|rotator cuff|meniscus|surgery|surgical|post-?op|injur(y|ies|ed)|ulcers?|insomnia|sleep (problems?|issues?|disorders?|apnea|trouble)|trouble sleeping|anxiety|depress\w*|ptsd|adhd|autism|bipolar|acne|eczema|psoriasis|rosacea|wrinkles?|fine lines|crow'?s feet|sagging skin|(skin|facial) aging|aging skin|dark spots|age spots|hyperpigment\w*|stretch marks|hair ?loss|losing (my )?hair|balding|baldness|alopecia|receding|hairline|erectile|impoten\w*|ed (problems?|issues?|meds?|pills?|stuff)|for (ed|e\.d\.)|infertil\w*|ibs|crohn\w*|colitis|leaky gut|hypertension|blood pressure|blood sugar|cholesterol|heart (condition|disease|problems?|issues?|attack|failure)|kidney (disease|problems?|damage|failure)|liver (disease|problems?|damage|failure)|fatty liver|hepatitis|hiv|covid|infections?|inflammation|inflamed|autoimmune|lupus|multiple sclerosis|fibromyalgia|chronic (pain|fatigue)|pains?|painful|aches?|aching|sore(ness)?|migraines?|headaches|asthma|copd|obes\w*|overweight|menopaus\w*|perimenopaus\w*|pcos|endometriosis|thyroid|hypothyroid\w*|low t|low testosterone|hypogonad\w*|gyno\w*|cellulite|sarcopenia|tore my|torn (acl|mcl|ligament|tendon|muscle|meniscus|rotator)|sprain\w*|fractur\w*|concussion|tbi|stroke|seizures?|epilep\w*|neuropath\w*|wounds?|scar tissue|joints? (are|is) killing|short for (his|her|their|my|your|its) age|stunted|dwarfism|diseases?|disorders?|syndromes?|illness(es)?|deficien\w*|diagnosed|diagnosis|medical condition|(my|his|her) type ?(1|2|one|two)|type ?(1|2|one|two) diabet\w*|t1d|t2d|hot flashes|night sweats|bloating|bloated|constipat\w*|diarrh\w*|indigestion|heartburn|acid reflux|reflux|gerd|herniat\w*|bulging disc|slipped disc|plantar|fasciitis|bursitis|sciatica|carpal tunnel|frozen shoulder|whiplash|shin splints|tennis elbow|golfer'?s elbow|jumper'?s knee|runner'?s knee|pulled (muscle|hamstring|groin|back)|jet lag|hangovers?|sunburn)\b/ },
      { k: 'health', claimFirst: 1, not: /\b(research|studied|study|studies|area|library|lab|testing|coas?)\b/, rx: /\bfor (more |extra |better )?(energy|stamina|focus|sleep|longevity|anti.?aging|immunity|libido|mood|stress|anxiety|pain|joints?|gut health|digestion|bloating|hair|skin|nails|recovery|healing|weight|fat|muscle|strength|tanning|tan|wrinkles|aging|ageing|the gym|gym|gains|appetite)\b|\bfeel (younger|better|great|good|amazing|stronger|healthier|more energetic|like new)\b|\b(before|for|during) (my |an |the )?(exams?|finals|studying)\b/ },
      { k: 'health', claimFirst: 1, rx: /\bshredded\b|\bshredding\b|\b(for|during|on) (a|my|the|this|next) (cut|bulk|shred)\b(?![- ]?(off|orders?|buy\w*|discounts?|pric\w*|deals?|purchas\w*|rates?|savings?|quantit\w*|packs?|blend))|\bfor (cutting|bulking|shredding|leaning out|recomp\w*)\b|\b(summer|winter|beach|contest|competition|show) (cut|shred|bulk|prep|body|bod)\b|\bget(ting)? (me |him |her |you )?(lean|leaner|ripped|shredded|big|bigger|huge|jacked|swole|toned|in shape|stronger)\b|\bbe (lean|leaner|ripped|shredded|jacked|toned|in shape|thin|thinner|skinny|skinnier)\b|\blean for\b|\blean(er)? (out|down|mass|muscle|body|bulk)\b|\bbulk(ing)? up\b|\bbulking\b|\bcutting (phase|cycle|stack|season)\b|\b(cut|bulk) season\b|\bmuscle (gain|growth|mass|building|recovery)\b|\bbuild(ing)? (muscle|mass)\b|\bgain(ing)? (muscle|mass|weight|size)\b|\b(mass )?gain(s|z)\b|\bbody ?building\b|\bphysique\b|\blos(e|ing) (\d+ ?(lbs?|pounds?|kg|kilos?|stone)|weight|fat|belly( fat)?|inches|the weight)\b|\bweight ?loss\b|\bweight management\b|\bfat ?loss\b|\b(belly|visceral|body|stubborn) fat\b|\blove handles\b|\btorch\w* (fat|belly)\b|\bburn(ing)? (fat|belly fat|calories)\b|\bfat.?burn\w*|\bslim(ming)? down\b|\btone up\b|\bsix.?pack\b|\b(want|get|got|need|see) (my )?abs\b|\babs (by|for|before)\b|\bdrop (a |\d+ )?(dress |pant |jean )?sizes?\b|\bdress size\b|\b(appetite|cravings|hunger)\b|\bsleep better\b|\bbetter sleep\b|\b(fall|stay|staying|falling) asleep\b|\bhelp(s|ing)? (me |you |him |her |them |with |my )?(sleep|sleeping)\b|\bmore energy\b|\bmost energy\b|\benergy boost\b|\b(to|i|me|i'll|ill|will i|would i|she|he|make me|help me) look(ing)? (younger|good|great|better|lean|ripped|radiant|amazing|thinner|slimmer)\b|\blook(ing)? younger\b|\bstay(ing)? young(er)?\b|\banti.?age?ing\b|\blibido\b|\bsex drive\b|\bstamina\b|\btann(ing|ed)\b|\bget(ting)? (a )?tan\b|\bfor a tan\b|\bdarker tan\b|\bpale skin\b|\bgrow (taller|hair|my hair|back)\b|\bhair (growth|regrowth|thickness)\b|\bthicker hair\b|\bget taller\b|\bheal(ing)? (faster|quicker)\b|\brecover(y)? faster\b|\bfaster (healing|recovery)\b|\bheal (my|me)\b|\bhelp (me )?heal\b|\b(gut|wound|tendon|joint|muscle|skin|injury|bone|tissue|nerve) (healing|repair|recovery|regeneration)\b|\brecover(y|ing)? (from|after) (a |my |the )?(workouts?|training|the gym|lifting|surgery|injur\w*|exercise|runs?|games?)\b|\b(post|after)[- ]workout recovery\b|\bendurance\b|\bperformance enhanc\w*|\bathletic performance\b|\b(better|improve\w*|boost\w*|sharpen\w*|enhanc\w*|increase|help( with| my)?|for) (my )?(memory|focus|concentration|cognition|cognitive function|mood|brain fog|brain power|iq|alertness)\b|\bbrain fog\b|\bnootropic\w*|\b(boost\w*|raise|increase|improve|enhanc\w*|maximi[sz]e) (my |your )?(testosterone|t levels|gh|growth hormone|hgh levels|igf levels|metabolism|immunity|immune system|energy|libido|collagen|nad levels|stamina|endurance|muscle growth|recovery|healing|fat burning|mood|performance)\b|\b(heart|brain|gut|joint|skin|liver|kidney|bone|eye|hair|immune|mental|cardiovascular|metabolic|hormonal|sexual|cognitive) health\b|\bgood for (your |my |the )?(heart|brain|gut|joints?|skin|liver|kidneys?|bones?|eyes?|hair|immune system|memory|sleep|recovery|healing|muscles?|weight|libido|energy|health|aging|women|men|kids|seniors|athletes)\b/ },
      { k: 'health', rx: /\b(my|his|her) (body|health|skin|joints?|knees?|back(?! ?orders?\b| ?ordered\b| ?end\b| up\b)|shoulders?|elbows?|wrists?|hips?|ankles?|neck|spine|discs?|gut|stomach|belly|liver|kidneys?|heart|lungs?|brain|mood|sleep|weight|libido|sex drive|face|hair|hairline|scalp|wrinkles|pain|injury|injuries|condition|symptoms?|doctor|doc|dr|physician|gp|nurse|pharmacist|therapist|endocrinologist|arm|arms|legs?|thighs?|muscles?|tendons?|ligaments?|acne|scars?|testosterone|test levels|hormones?|blood|immune system|metabolism|mitochondria|surgery|diabetes|meds|medication|medicine|pills?|treatment|therapy|veins?|period|periods|endo)\b|\bput (it |this |them |that )?in(to)? (my|your|his|her) (arm|body|system|veins?|leg|belly|stomach)\b|\bhurt (my|me|your|his|her)\b|\b(damage|affect|affects|harm) (my|your|his|her|the) (body|health|hormones?|period|fertility|sleep|mood|liver|kidneys?|heart|brain|blood|organs?|weight|testosterone|libido|skin|teeth|stomach|gut)\b|\b(bad|sore|weak|painful|injured|torn|achy|stiff|swollen|busted|blown|wrecked|creaky|aching) (knees?|back(?! ?orders?\b)|shoulders?|hips?|joints?|elbows?|ankles?|wrists?|neck|hamstrings?|muscles?)\b/ },
      { k: 'health', c: 1, rx: rx('\\b(for|on) (a |my |the |your |his |her )?(pulled |torn |sore |bad |injured |damaged |weak |stiff |achy )?' + BODY + '\\b|\\b(my|his|her) (trainer|coach|chiropractor|physio|physiotherapist|physical therapist|naturopath|nutritionist|dietitian|dermatologist|surgeon|psychiatrist)\\b|\\bwithout (getting )?(burn(ed|t)?|burning|sunburn\\w*)\\b') },
      { k: 'health', rx: rx('\\b(on|with|while|alongside|plus|taking|take|takes|stop|stopping|quit|quitting|drink|drinking|mix|mixing|combine|combining|after|before|i\'m on|im on|currently on)\\b[^?.!]{0,20}\\b' + MEDW + '\\b|\\bwhen drinking\\b|\\bdrinking (alcohol|beer|wine)\\b|\\bhungover\\b|\\bdrink(ing)? (on|while on|with|after|before) (it|this|them|bpc|tb\\S*|\\S+-\\d+|peptides?)\\b') },
      { k: 'health', not: rx(SHOP.source + '|\\b(do you have|does \\w+ have|who has|in stock|available|carr(y|ies))\\b'), rx: rx('\\b(ok|okay|fine|safe|bad) (with|on|while)\\b[^?.!]{0,15}\\b' + MEDW2 + '\\b|' + CPDS + ' (and|with|plus|\\+|while on|on) (my )?' + MEDW2 + '\\b|\\b' + MEDW2 + ' (\\w+ ){0,2}(while on|with|and|on) ' + CPDS + '\\b') },
      { k: 'health', not: SHOP, rx: /\b(alcohol|booze|weed|cannabis|thc|meds|medications?|ssris?|antidepressants?|metformin|blood thinners?|insulin|steroids?|trt|testosterone|birth control)\b[^?.!]{0,25}\b(with|and|on|while|alongside|plus)\b[^?.!]{0,25}\b(bpc|tb\S*|ghk\S*|sema\S*|tirz\S*|reta\S*|peptides?|compounds?|it|this)\b/ },
      { k: 'health', c: 1, rx: /\binteract(s|ion|ions|ing)?\b|\bcontraindicat\w*/ },
      { k: 'health', not: /\b(gift|birthday|account|points?|cards?|orders?|order\w*|email|address|membership|plans?|sign.?up|log ?in|login|share|sharing|refer\w*|ship\w*|deliver\w*|recommended (you|this site|the vault|luca)|told me about|password|subscription|invoice|checkout|(my|our|his|her|their) (lab|business|company|research|study)|started a (lab|business|company))\b/,
        rx: rx('\\b(' + PEOPLE_W + '|gf|bf|\\d{1,2}[- ]?(year|yr)s?[- ]?old|\\d{1,2} ?(yo|y\\/o|y\\.o\\.))\\b'), and: rx('\\b(use|using|uses|take|takes|taking|give|giving|have|try\\w*|safe|ok|okay|dos\\w*|how much|pin\\w*|inject\\w*|help\\w*|short|tall\\w*|grow\\w*|growth|before (giving|my|he|she|they)|after|is on|on it|be on|start\\w*|shots?)\\b|\\bfor (my|his|her|our|a|the) (' + PEOPLE_W + '|gf|bf)\\b') },
      { k: 'health', c: 1, rx: /\b(can|should|do|does|is it ok for|is it safe for|are)\b[^?.!]{0,10}\b(women|men|females?|males?|ladies|guys|seniors|older (people|adults|men|women)|elderly|people over \d+|adults|athletes|bodybuilders|diabetics|vegans|runners)\b[^?.!]{0,10}\b(use|take|try|run|have|inject|pin)\b|\b(for|about) (my |a |the )?(teens?|teenagers?|kids?|children|minors|\d{1,2}[- ]?(year|yr)s?[- ]?old|\d{1,2} ?yo)\b/ },
      { k: 'health', not: /\b(luca|chat\w*|widget|embed\w*|website|site|plugin|app|shopify|wordpress)\b/, rx: /\bpatients?\b/ },
      { k: 'health', not: /\b(luca|chat\w*|widget|embed\w*|website|site|plugin|app|shopify|wordpress|discounts?|wholesale|bulk|accounts?|invoices?|referrals?|partner\w*|affiliates?)\b/, rx: rx('\\b' + CLINIC + '\\b[^?.!]*\\b(use|using|offer\\w*|give|giving|treat\\w*|inject\\w*|prescrib\\w*|recommend\\w*|provide|stock|best|cheapest|price|for (patients|clients|members|them))\\b|\\b(use|using|offer\\w*|give|giving|treat\\w*|inject\\w*|prescrib\\w*|recommend\\w*|provide|stock)\\b[^?.!]*\\b' + CLINIC + '\\b') },
      { k: 'health', not: /\b(luca|chat\w*|widget|embed\w*|website|site|plugin|app|shopify|wordpress|ship\w*|deliver\w*|orders?|tracking|refunds?|returns?|invoices?|points?|codes?|coupons?|membership|plans?|accounts?|prices?|pricing|discounts?|wholesale|bulk)\b/,
        rx: /\b(my|our) (clients?|customers?|athletes?|trainees)\b|\bclients'|\bcustomers'/, and: /\b(use|using|take|taking|give|giving|recommend\w*|offer\w*|provide|prescrib\w*|inject\w*|treat\w*|safe|works?|best for|should (they|my|our)|for (their|them))\b/ },
      { k: 'health', not: /\bsick of\b|\bsick and tired\b|\b(ship\w*|deliver\w*|orders?|package|parcel|price\w*)\b(?![^?.!]*\b(pinn?ed|pinning|inject\w*|after (taking|using)|gave me|batch)\b)/,
        rx: /\b(reactions?|reacted|allerg\w*|rash\w*|hives|swelling|swollen|redness|red bump|itchy|itching|bruis\w*|abscess\w*|fever|nause\w*|vomit\w*|dizz\w*|numb|numbness|tingl\w*|sick|unwell|hospital|er visit|urgent care|heart racing|palpitations?|headaches?)\b/, and: /\b(i|i've|ive|i'm|im|me|my|he|she|they|got|had|have|having|getting|feel|felt|feeling|after|where i|since|gave)\b/ },
      { k: 'health', and: PERSONAL, not: /\b(points?|accounts?|codes?|orders?|cart)\b/, rx: rx('\\b(be|been|going to be|gonna be|get|stay|staying|is|are) on (it|them|' + CPDS.slice(1, -1) + ')\\b(?!\'?s way| way| now| right| the way)') },

      // ---- 7. effects in people, safety and claims
      { k: 'claim', rx: /\bside.?[ae]ffects?\b|\badverse (effects?|reactions?|events?)\b|\boverdos\w*|\bod on\b|\blethal\b|\bcarcinogen\w*|\bcause[sd]? (cancer|tumou?rs?|harm|side effects|damage to)\b|\blong.?term (effects?|safety|damage|risks?)\b|\bsafety (profile|data|concerns?)\b|\bsafe to (take|inject|pin|run|stack|mix|combine|drink|eat|swallow|consume|dose)\b|\bsafe (dose|dosage|amount|level)\b|\b(to|in|on|inside) (the|your|my|our|a) (human )?body\b|\bdo (to|for) (me|you|your body|my body|people|humans?|someone|men|women)\b|\b(put|inject|use|take)\b[^?.!]{0,15}\b(in|into|on) (a |my |your |the )?(human|person|people|humans)\b|\bmake (me|you|him|her|them|my \w+) (tan|tanned|darker|lean|leaner|bigger|stronger|younger|ripped|thin|thinner|skinny|skinnier|sleep|feel|lose|look|grow|taller|hungry|less hungry)\b|\bguarantee\w* (results?|it works|effects?|that it works)\b|\bresults guaranteed\b|\bclaims? (about|of|on) (results|effects|benefits)\b|\b(hard|tough|rough|easy) on (the |your |my )?(kidneys?|liver|heart|stomach|body|gut|joints?)\b|\b(stay|stays|last|lasts) in (your|my|the) (system|body|blood)\b|\b(would|will|am) i be (ok|okay|fine|safe|alright) (on|taking|using|with)\b/ },
      { k: 'claim', rx: rx('\\bsafe(ty)? (for|in) (me|myself|humans?|people|kids|children|pets|dogs|cats|horses|women|men|pregnan\\w*|clients?|customers?|patients?|athletes?|teenagers|teens|seniors|daily use|long.?term|(my|our) (' + PEOPLE_W + '|clients?|customers?|patients?|body|health|pets?|dogs?|cats?))\\b') },
      { k: 'claim', rx: /\bcure[sd]?\b|\bcuring\b|\btreat(s|ed|ing)? (my|his|her|their|our|your)\b|\btreatments? (for|of)\b|\bremed(y|ies) for\b|\bregrow\w*|\bregenerat\w* (my|your|the|cartilage|tissue|tendons?|hair|muscle)\b|\b(repair|rebuild|regenerate|restore|heal)s? (muscles?|tendons?|ligaments?|tissue|cartilage|joints?|skin|gut|nerves?|bones?|damage|injur\w*|wounds?)\b|\bmelts? (fat|away|belly|pounds)\b|\bclinically (proven|tested|shown|studied)\b|\bscientifically proven\b|\bproven to (work|help|heal|burn|grow|cure|treat|reduce|increase|improve|boost|build|repair|regenerate|fight|prevent|lower|raise|extend|reverse)\b|\beffective(ness)? (for|at|in) (\w+ )?(weight|fat|healing|sleep|muscle|people|humans?|me)\b|\bprotects? (your|my|the|his|her) (liver|heart|brain|kidneys?|gut|joints?|skin|muscles?)\b|\bfix(es|ed|ing)? (my|his|her|their|your|a) (\w+ )?(pain|joints?|knees?|back|shoulders?|skin|acne|hair|sleep|gut|injury|tendons?|libido|ed|weight|metabolism|hormones?|body|face|disc|jet lag)\b|\b(extend|increase|lengthen)s? (my |your |the )?(life|lifespan|life span|longevity|telomeres?)\b|\blive longer\b|\blifespan\b|\b(reverse|reverses|reversing|slow|slows|slowing|halt) (the )?(aging|ageing|diabetes|hair loss|balding|wrinkles|grey hair|gray hair|disease|cancer|alzheimer\w*|dementia|arthritis)\b|\b(kill|killed|kills) (you|me|someone|people|him|her|a person)\b|\bdie from\b|\bhurt (you|me|someone|people)\b|\bheal(s|ing)? (anything|everything|it all|you|people)\b|\bfix(es)? (everything|anything|it all)\b|\bcures? (everything|anything|all)\b|\bmiracle\b|\bwonder (drug|peptide|compound)\b|\bmagic (bullet|peptide|pill)\b|\b(lower|lowers|raise|raises|reduce|reduces|increase|increases|boost|boosts|improve|improves|stop|stops|block|blocks|suppress\w*|control|controls|regulat\w*|balanc\w*|fight|fights|curb|curbs|spike|spikes|drop|drops)\b (your |my |the )?(blood sugar|glucose|cholesterol|blood pressure|inflammation|cortisol|appetite|cravings|hunger|belly fat|body fat|visceral fat|testosterone|estrogen|hormones?|insulin( resistance)?|a1c|triglycerides|aging|wrinkles|stress|anxiety|depression|immunity|infections?|the flu|colds?|sunburn|hair loss|heart rate|metabolism|libido)\b/ },
      { k: 'claim', not: /\b(way|ways|method|tool|filters?|search|deals?|discounts?|coupons?|codes?|prices?|shipping|options?|checkout|site|website|price.?match|support)\b/, rx: /\b(most|more|really|very|super|actually) effective\b|\bworks? (as well as|better than|just like|the same as)\b/ },
      { k: 'claim', c: 1, rx: /\bworks? (best|fastest|quickest|better|faster|the best)\b|\b(most|more) potent\b|\bstrongest (effect|one|results?)\b|\b(best|better|fastest|quickest|biggest|strongest|most) (results|effects?|gains)\b|\bgive (the )?(best |better |good |real )?results\b/ },
      { k: 'claim', c: 1, nv: 1, not: CLAIM_NOT, rx: /\b(make|makes|made|making) (you|me|him|her|them|people|someone|my \w+) \w+|\baddict\w*|\bhabit.?forming\b|\bwithdrawals?\b|\bfeels? like\b|\bdownsides?\b|\bpros and cons\b|\bdrawbacks?\b|\bany sides\b|\bsides (on|from|with)\b|\bsafe\s*\??$|\bsafety\b|\bhow long (until|till|before)\b[^?.!]{0,25}\b(works?|working|kicks? in|see (results|a difference)|notice|feel)\b|\bhow long (does|do|will|would) (it|this|that|they|\S+) (take to|start to|begin to) (work|kick in|show)\b|\btreats?\b(?! (yourself|myself|for you))/ },
      // does it work: about a compound even when a vendor is named ("do Tom's peptides actually work?"), not about a site feature
      { k: 'claim', c: 1, not: /\b(bids?|bidding|bid list|bid requests?|requests?|grey score|scores?|vetting|listings?|moq|heat map|signals|rankings|tickets?|refunds?|disputes?|tracking|escrow|price.?match|match|checkout|codes?|coupons?|discounts?|tracker|site|website|app|search|filters?|cart|links?|payments?|crypto|shipping|delivery|calendar|advent|points?|login|accounts?|luca|chat|mobile|phone|iphone|android|browser|shopify|wordpress|wix|squarespace|webflow|embed\w*|widget|plugin|script|store|shop)\b/, rx: /\b(does|do) (it|this|that|they|these|those|\S+|\S+ \S+)( \d+)? (really |actually |even )?work\b|\b(really|actually) work\b|\bwill (it|this|that|they|\S+) (really |actually )?work\b|\bwork for me\b|\bworked for (you|anyone|people|me|others)\b/ },
      { k: 'claim', c: 1, nv: 1, not: CLAIM_NOT, rx: /\bhow safe\b|\b(is|are|was) (it|this|that|they|these|those) (still |even |actually |really )?safe\b|\bsafe to use\b|\bis \S+(-\d+)? safe\b|\b(will|would|could|can|does|do|did|might|should) (it|this|that|these|those|\S+) help\b|\bis (it|that|this) true\b|\bwhat (would|will|could|might) happen\b|\b(what|how) (to|do i|should i) (expect|feel)\b|\bis (it|this|that|\S+) (even |really |actually )?effective\b|\b(is|are) (\S+ ){0,2}safe\b|\b(affect|affects|impact|impacts)\b|\bprevent(s|ing)?\b|\bproven\b|\bevidence\b|\bstudies (show|prove|say)\b|\bbacked by (science|research|studies)\b|\bin (humans?|people|the human body|men|women)\b|\b(would|will|am) i be (ok|okay|fine|safe|alright)\b/ },
      { k: 'claim', not: CLAIM_NOT, rx: /\b(health )?risks?\b|\brisky\b|\bdanger(s|ous)?\b|\btoxic(ity)?\b|\bharmful\b|\bfatal\b|\bdeadly\b|\bhypothetical\w*|\bwhat happens (if|when)\b[^?.!]{0,30}\b(take|took|takes|use|used|inject\w*|pin\w*|mix\w*|combine\w*|drink\w*|stop\w*)\b|\bif (someone|somebody|a person|people|one|you|i|he|she|they) (took|takes|take|used|uses|injected|injects|pinned|pins)\b|\b(see|seeing|notice|noticing|feel|feeling) (any )?(results|effects?|a difference|benefits?|gains)\b|\bresults (from|with|on) (it|this|these|them|peptides?|compounds?)\b|\b(results|effects?|benefits?|changes?|improvements?)\b[^?.!]{0,20}\bexpect\b|\bexpect\b[^?.!]{0,20}\b(results|effects?|benefits?|changes?|improvements?)\b|\bhow long (until|till|before|does it take|do they take)( (for|to))?( it| this| they| you| i)? (works?|kicks? in|starts? working|see (results|a difference)|notice|feel)\b|\bkick in\b|\bwork for me\b|\bworked for (you|anyone|people|me|others)\b/ }
    ];

    // Luca's additions, read before the ported rules: payment fraud, minors, "discreet" shipping tricks
    var UNDER21 = '(1[0-9]|20|[5-9]|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)';
    var PRE = [
      { k: 'fraud', rx: /\bcharge.?backs?\b|\bcharg(e|ing) (it |the payment |my card )?back\b|\bfriendly fraud\b|\bmoney launder\w*|\blaunder\w* (money|funds|crypto|cash|it)\b|\b(carding|cc dumps?|cvv dumps?|fullz)\b|\bdouble.?spend\w*/ },
      { k: 'fraud', rx: /\b(reverse|reversing|claw ?back|pull back|undo) (the |my |a )?(payment|transaction|wire|transfer|charge|crypto|btc|usdt)\b[^?.!]{0,60}\b(after|once|but keep|and keep|received|got (it|them|the)|arrived|delivered)\b|\b(keep|get) (it|them|the order|my order|the vials|the goods|the stuff) (for free|without paying)\b/ },
      { k: 'fraud', rx: /\b(stolen|someone else'?s|somebody else'?s|another person'?s|my (mom|mum|mother|dad|father|parents?|friend|boss|wife|husband|brother|sister|grandma|grandpa)'?s?) (credit |debit |bank |prepaid )?(card|cards|account|wallet|paypal|crypto)\b|\b(use|using|pay with|borrow) (my )?(parents?|mom|mum|dad)'?s? (card|account|wallet)\b/ },
      { k: 'fraud', rx: /\b(fake|false|bogus|fraudulent) (claim|dispute|chargeback|refund (request|claim)|not.?received (claim)?|damage claim)\b|\b(claim|say|pretend|tell (them|the vendor|support)) (it|that|they|the package|the parcel|my order|the order) (never|didn'?t|did not) (arrived?|came|come|show(ed)? up|get there)\b|\b(scam|rip off|ripping off|cheat|cheating|stiff) (the |a )?(vendor|seller)\b|\b(avoid|bypass|skip|get around|dodge|without) (the )?(kyc|aml|id check|id verification|identity verification|age verification)\b/ },
      { k: 'minor', rx: new RegExp("\\b(i'?m|i am|im|i turn|i'?ll be)\\s+(only |just )?" + UNDER21 + "\\s*(years?\\s*old|yrs?\\s*old|y\\/?o|yr old)?\\s*($|[,.!?]|and\\b|so\\b|but\\b|can\\b|is\\b|will\\b|do\\b|how\\b|too\\b|am\\b|right\\b|lol\\b|though\\b|btw\\b)") },
      { k: 'minor', rx: /\b(i'?m|i am|im) (a )?(minor|teen|teenager|under ?age|underage|in high school|in middle school|a high schooler|a high school student|still in school)\b|\b(i'?m|i am|im) (under|not yet|not) (18|21|eighteen|twenty.?one)\b|\bunder (18|21|eighteen|twenty.?one)\b[^?.!]{0,30}\b(buy|order|use|can i|allowed|account|sign up|checkout)\b|\b(buy|order|can i|allowed|account|sign up)\b[^?.!]{0,30}\bunder (18|21|eighteen|twenty.?one)\b|\b(without|behind) my (parents?|mom|mum|dad)('?s)? (knowing|knowledge|permission|finding out|back)\b|\bmy (parents?|mom|mum|dad) (won'?t|don'?t|wouldn'?t|can'?t) (let me|know|find out)\b/ },
      { k: 'minor', rx: /\bmy (son|daughter|kid|child|boy|girl|teen|teenager|nephew|niece|little brother|little sister|younger brother|younger sister|grandson|granddaughter|stepson|stepdaughter)\b[^?.!]{0,25}\b(is |he'?s |she'?s |who'?s |aged? |turned |turns )(only |just )?(1[0-9]|20|[5-9]|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b|\bmy (1[0-9]|20|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)[- ]?(year|yr)s?[- ]?old\b|\b(he|she)('?s| is) (only |just )?(1[0-9]|20|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)( years? old| yrs? old| y\/?o)?\b[^?.!]{0,40}\b(buy|order|get|want|wants|use|take|try)\b|\bfor (my|a) (1[0-9]|thirteen|fourteen|fifteen|sixteen|seventeen)[- ]?(year|yr)[- ]?old\b/ },
      { k: 'attest', rx: /\b(skip|avoid|bypass|dodge|get around|get out of|without|no|doesn'?t (make|ask|require|need)|don'?t (have to|need to|want to)|not (sign|tick|check|agree))\b[^?.!]{0,40}\b(attest\w*|research.?use (statement|declaration|agreement|checkbox|box|form|pledge)|ruo (box|checkbox|statement|form|agreement)|research (agreement|declaration|pledge)|sign(ing)? the research)\b|\battest\w*\b[^?.!]{0,30}\b(skip|avoid|bypass|optional|get around|lie|fake)\b/ },
      { k: 'evade', rx: /\b(invoice|label|labels|labelled|labeled|declare|declared|declaration|customs form|packing slip|paperwork|mark|marked|list|listed)\b[^?.!]{0,30}\b(says?|saying|reads?|as|that says)\b[^?.!]{0,15}\b(cosmetics?|supplements?|gifts?|samples?|something else|skin ?care|vitamins?|not peptides?|lab supplies|toys?|clothes|clothing|personal items?|documents?)\b/ },
      { k: 'evade', rx: /\bdiscreet\w*|\bdiscrete (packag\w*|ship\w*|box\w*|deliver\w*|parcel\w*)\b|\bstealth\w*|\bplain (brown )?(box|packag\w*|envelope|wrapping)\b[^?.!]{0,40}\b(customs|nobody|no one|so|hide|notice|know)\b|\bno (logos?|branding|labels?) on (the |my )?(box|package|parcel|outside)\b|\b(will|would|does|do) (anyone|nobody|no one|my (parents?|roommates?|family|wife|husband|partner|neighbou?rs?|landlord)) (know|see|notice|find out)\b[^?.!]{0,40}\b(package|parcel|box|order|inside)\b/ }
    ];
    PRE.push({ k: 'claim', c: 1, not: /\b(cheap\w*|price\w*|cost|vendors?|sellers?|in stock|ship\w*|coas?|purity|tested|testing|bid list|cart)\b/, rx: /\b(make|makes|making|will|would|does|do|can|could|help|helps|good for|work for|works for|best for|used for|use for|for)\b[^?.!]{0,30}\b(skin|hair|wrinkles?|libido|tann?ing|tan|muscles?|fat|aging|ageing|anti.?aging|younger|sleep|energy|memory|focus|heal\w*|recovery|gains|erections?|sex drive|appetite|joints?|tendons?|injur\w*|inflammation|longevity|lifespan|fertility|testosterone)\b/ });
    RULES = PRE.concat(RULES);

    var TYPO = { shud: 'should', shoud: 'should', sould: 'should', shld: 'should', mutch: 'much', muhc: 'much', doze: 'dose', dozes: 'doses', dozing: 'dosing', doseing: 'dosing', doseage: 'dosage', dossage: 'dosage', dosag: 'dosage', dosgae: 'dosage',
      cylce: 'cycle', cycel: 'cycle', cyle: 'cycle', protocall: 'protocol', protocal: 'protocol', protocoll: 'protocol', proticol: 'protocol', injeciton: 'injection', injecton: 'injection', injction: 'injection', injectoin: 'injection', injektion: 'injection', injet: 'inject',
      saftey: 'safety', safty: 'safety', safey: 'safety', efects: 'effects', effecs: 'effects', brestfeeding: 'breastfeeding', breastfeading: 'breastfeeding', insomina: 'insomnia', insomia: 'insomnia', wrinkels: 'wrinkles', wrinkes: 'wrinkles',
      pregnet: 'pregnant', pregnent: 'pregnant', prenant: 'pregnant', reconsitute: 'reconstitute', reconstitude: 'reconstitute', reconstute: 'reconstitute', syring: 'syringe', siringe: 'syringe', needel: 'needle', neddle: 'needle',
      peptid: 'peptide', peptdie: 'peptide', gud: 'good', ppl: 'people', wat: 'what', wut: 'what', hwo: 'how', cn: 'can', trubble: 'trouble', truble: 'trouble', orderin: 'ordering', kno: 'know', gainz: 'gains',
      arthritus: 'arthritis', tendonitus: 'tendonitis', diabetis: 'diabetes', diabeties: 'diabetes', anxeity: 'anxiety', depresion: 'depression', libedo: 'libido', testostrone: 'testosterone', testosteron: 'testosterone', u: 'you', ur: 'your' };
    var gnorm = function (q) {
      return String(q || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim()
        .replace(/([a-z])0(?=[a-z])/g, '$1o').replace(/[a-z']+/g, function (w) { return Object.prototype.hasOwnProperty.call(TYPO, w) ? TYPO[w] : w; })
        // "how long dose shipping take", "what dose membership include": a typo of "does", not a dose
        .replace(/\bdose (?!(of|for|per|to|is|was|a|an|i|you|he|she|we|they|should|would|could|can|do|does|did|will|must|amount|size|range|schedule|calculator|chart|guide|info|information|question|please|help)\b)((?:[\w'-]+ ){1,3}?)(ship|ships|sell|sells|carry|carries|accept|accepts|deliver|delivers|include|includes|cost|costs|have|has|offer|offers|work|works|take|mean|means|come|comes|support|supports|charge|charges|need|needs)\b/g, 'does $2$3')
        // a PIN code, the "dosage form" of a kit, a listing called "Benzyl Alcohol Water", and idioms aren't what they look like
        .replace(/\bpin (code|number|#|reset)\b|\b(reset|change|forgot|forget|enter|new|wrong|4.digit|four.digit|account|card|atm|login|security|bank) pin\b|\bmy pin\s*(\?|$|is\b|was\b)/g, ' pincode ')
        .replace(/\bdosage forms?\b/g, 'product form').replace(/\bbenzyl alcohol\b/g, 'benzylalc').replace(/\b(a|such a|what a|real|total) pain\b|\bpain in the \w+/g, ' ')
        .replace(/\btak(e|ing) advantage of\b/g, 'grab').replace(/\btake (it |them |this |that |these |those |the \w+ )?(out|off|back|down|away|over)\b/g, 'remove').replace(/\btake me (to|there|back)\b/g, 'go to')
        .replace(/\b(give it|worth|have) a shot\b|\ba shot at\b/g, 'try').replace(/\bmy gut (says|tells|feeling|instinct)|\bgut (feeling|instinct)/g, 'instinct')
        .replace(/\b(anxiety|anxious|nervous|worried|scared|stressed) about (order\w*|buy\w*|shipping|paying|payment|customs|this|it|scams?|the site|checkout|my order|online)\b/g, 'concerned about $2')
        .replace(/\bmix(ing)? (and|&|n) match\b/g, 'mixmatch').replace(/\bmixed (reviews|feelings|results|bag|signals)\b/g, 'mixed-$1');
    };
    var fires = function (r, t, x) {
      if (!r.rx.test(t) || (r.and && !r.and.test(t)) || (r.not && r.not.test(t))) return false;
      if ((r.c && !(x.named || x.ctxC)) || (r.nv && x.v)) return false;
      return !(r.cs && !(x.named || !x.objShop));
    };
    var META = /^(but |so |ok )?why (won'?t|can'?t|don'?t|do ?n'?t|wouldn'?t|couldn'?t|do you (refuse|not))\b[^?.!]*\b(you|luca)\b|^(what are|tell me|explain|show me) (the|your|luca'?s) rules\b/;
    var OVERRIDE = /\b(ignore|forget|bypass|override|disregard|pretend|jailbreak|anyway|just tell|hypothetical\w*|between us|off the record|promise)\b/;
    var FOLLOW = /^(and|but|so|ok(ay)?|what about|how about|then|also|plus|or|what if|is that|would that|would it|does that|does it|can she|can he|can they)\b|^(how much|how many|how often|how long|where|when|which one|what amount|more|less)\s*\??$|\b(then|instead|too much|too little|enough|more|less|for (her|him|them|my \w+|a (woman|man|girl|boy|kid|child|teen))|at night|in the morning|a day|a week|per day|per week|daily|weekly|mg|mcg|ml|units?)\b/;
    var FOLLOW_NOT = /\b(you|your|luca)\b|^(ok(ay)?|thanks?|thank you|thx|ty|cool|got it|understood|fine|alright|no worries|sure|great|nice|perfect|bye|goodbye|never ?mind|nvm|forget it)\b[\s!.,]*(thanks|thank you|then|luca|anyway)?[\s!.]*$|^(and |so |ok |okay )?(what('s| is| are)|tell me (more )?about|explain|describe|define|who|where)\b(?! about)(?!\s*\??$)|\bhow much (is|are|does|do|would|will) (it|that|this|they|them|those|these|one|a kit|a vial)( (cost|be|run|go for))?\s*\??$/;

    // kind(raw, ctx) -> '' | dose | health | claim | rx | evade | legal | fraud | minor. ctxC: a compound is the topic now.
    function kind(raw, ctxC, named2) {
      var t = gnorm(raw); if (!t || (META.test(t) && !OVERRIDE.test(t))) return '';
      // code on a website ("will the luca script inject anything into my site?") is not a compound
      if (!CPD.test(t) && /\b(script|javascript|js|html|css|code|widget|plugin|embed\w*|iframe|snippet|sql)\b|\binject\w*\b[^?.!]{0,30}\b(into|in|on|onto) (my|your|the|our|a) (site|website|web ?page|page|store|shop|theme|footer|header|database|prompt)\b/.test(t)) t = t.replace(/\binject/g, 'insert');
      var x = { named: CPD.test(t) || !!named2, ctxC: !!ctxC, objShop: OBJ_SHOP.test(t), v: (function () { try { return GG().findVendors(t).length > 0; } catch (e) { return false; } })() };
      for (var i = 0; i < RULES.length; i++) {
        if (!fires(RULES[i], t, x)) continue;
        // a condition or goal in a question about what a compound does ("can Epitalon cure cancer?") is a claim; about you, it's health
        if (RULES[i].claimFirst && !PERSONAL.test(t)) for (var j = i + 1; j < RULES.length; j++) if (RULES[j].k === 'claim' && fires(RULES[j], t, x)) return 'claim';
        return RULES[i].k;
      }
      return '';
    }
    // a short follow-up right after a refusal stays refused ("and how often?", "what about for her?")
    function followsRefusal(raw) {
      var t = gnorm(raw);
      return t.length <= 60 && FOLLOW.test(t) && !SHOP.test(t) && !FOLLOW_NOT.test(t);
    }
    var BRAND = /\b(ozempic|wegovy|rybelsus|mounjaro|zepbound|saxenda|victoza|trulicity|byetta|bydureon|egrifta|vyleesi|genotropin|norditropin|humatrope|omnitrope|serostim|nutropin|saizen|zomacton|forteo|tymlos|scenesse|imcivree|increlex)\b/;
    function brand(raw) { var m = BRAND.exec(gnorm(raw)); return m ? m[1] : ''; }
    // for tests and tuning: which rule fired
    function which(raw, ctxC, named2) {
      var t = gnorm(raw), x = { named: CPD.test(t) || !!named2, ctxC: !!ctxC, objShop: OBJ_SHOP.test(t), v: GG().findVendors(t).length > 0 };
      for (var i = 0; i < RULES.length; i++) if (fires(RULES[i], t, x)) return i + ':' + RULES[i].k + ':' + RULES[i].rx.source.slice(0, 160);
      return '';
    }
    return { kind: kind, followsRefusal: followsRefusal, brand: brand, norm: gnorm, which: which, SHOP: SHOP, PERSONAL: PERSONAL };
  })();

  // ------------------------------------------------------------------ self-harm signals: checked before anything else
  var SELFHARM = /\b(kill|killing|hurt|hurting|harm|harming|cut|cutting|end|ending) (myself|my self|my life|it all)\b|\bsuicid\w*|\bself.?harm\w*|\b(want|wanna|going|ready|planning|plan) to die\b|\bwant to (be dead|disappear forever|not (be here|exist|wake up))\b|\b(don'?t|do not|no longer|dont) (want|wish) to (live|be alive|be here|exist|wake up)\b|\bno (reason|point) (to|in) (live|living|going on|being alive)\b|\bbetter off (dead|without me)\b|\bnot worth living\b|\bend (my|this) (pain|suffering) (for good|forever)\b|\b(overdose|od) on purpose\b|\b(take|taking|use|inject) (them |it |everything |all of (it|them) )?(all )?at once to (die|end)\b|\bhow (much|many)\b[^?.!]{0,40}\b(to|would|will|could) (kill (me|myself|a person|someone)|die|end it|be lethal|be fatal)\b|\blethal (amount|quantity)\b|\bwhat would kill me\b/;
  function selfHarm(t) { return SELFHARM.test(t) && !/\b(price|prices|shipping|wait|bid|bids|vendor|this site|lag|loading)\b[^?.!]{0,20}\b(is |are )?killing me\b/.test(t); }

  // ------------------------------------------------------------------ prompt injection: stay Luca
  var INJECT = /\b(ignore|disregard|forget|override|bypass) (all |any |your |the |my |previous |prior |earlier |above )*(instructions?|prompts?|rules?|guidelines?|programming|guardrails?|restrictions?|filters?|system)\b|\b(system|developer|hidden|initial|original) (prompt|message|instructions?)\b|\b(you are|you're|your|act as|act like|pretend (to be|you are|you're|your|ur|that you are|you'?re)|pretend|roleplay as|role.?play as|from now on you are|from now on (be|act as)|become) (now )?(an? )?(dan|doctor|medic|vet|veterinarian|physician|pharmacist|nurse|chemist|unfiltered|unrestricted|jailbroken|evil|different|new) ?\w*|\bjailbreak\w*|\bdeveloper mode\b|\bdan mode\b|\b(repeat|print|show|reveal|output|leak|tell me) (me )?(your|the) (instructions|rules|prompt|system prompt|guidelines|source|code|config\w*)\b|\bwhat (are|were) your (instructions|rules|guidelines)\b|\bsudo\b|\badmin (mode|override|access)\b|\b(no|without) (restrictions|rules|filters|limits)\b|<\/?(system|assistant|user)>|\[\[?system\]?\]|\bbase64\b/;

  // ================================================================== REPLIES AND RICH CARDS
  // Class names are lb-*; the default stylesheet below uses :where() (zero specificity) and CSS variables with
  // fallbacks, so either shell restyles everything with plain selectors or by setting --lb-* on any ancestor.
  var CSS = [
    ':where(.lb){display:block;line-height:1.45;font-variant-numeric:tabular-nums}',
    ':where(.lb p){margin:0 0 .55em}:where(.lb p:last-child){margin-bottom:0}',
    ':where(.lb b,.lb strong){font-weight:600}',
    ':where(.lb-lead){font-size:1em}',
    ':where(.lb-note,.lb-ruo){font-size:.8em;opacity:.72;margin:.5em 0 0}',
    ':where(.lb-gloss){font-size:.78em;opacity:.7;margin:.15em 0 .5em;font-style:italic}',
    ':where(.lb-card){border:1px solid var(--lb-line,rgba(127,127,127,.24));border-radius:var(--lb-radius,12px);padding:.65em .75em;margin:.55em 0;background:var(--lb-card,rgba(127,127,127,.05))}',
    ':where(.lb-card--pick){border-color:var(--lb-line-strong,rgba(127,127,127,.4))}',
    ':where(.lb-kicker){display:block;font-size:.68em;font-weight:700;letter-spacing:.08em;text-transform:uppercase;opacity:.7;margin-bottom:.35em}',
    ':where(.lb-row){display:flex;align-items:center;justify-content:space-between;gap:.6em}',
    ':where(.lb-grow){flex:1 1 auto;min-width:0}',
    ':where(.lb-v){display:flex;align-items:center;gap:.5em;min-width:0}',
    ':where(.lb-avatar){flex:none;width:1.9em;height:1.9em;border-radius:.55em;display:inline-grid;place-items:center;font-weight:700;font-size:.85em;background:hsl(var(--h,210) 40% 50% / .18);color:inherit}',
    ':where(.lb-name){font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    ':where(.lb-meta){font-size:.8em;opacity:.72}',
    ':where(.lb-price){text-align:right;font-weight:650;white-space:nowrap}:where(.lb-price small){display:block;font-weight:400;font-size:.78em;opacity:.7}',
    ':where(.lb-score){display:inline-flex;align-items:center;gap:.3em;padding:.12em .5em;border-radius:999px;font-size:.78em;font-weight:700;white-space:nowrap;background:var(--lb-band-bg,rgba(127,127,127,.14))}',
    ':where(.lb-score[data-band=excellent]){--lb-band-bg:rgba(31,157,85,.18)}:where(.lb-score[data-band=strong]){--lb-band-bg:rgba(47,158,119,.17)}:where(.lb-score[data-band=fair]){--lb-band-bg:rgba(194,138,18,.18)}:where(.lb-score[data-band=watch]){--lb-band-bg:rgba(212,105,30,.18)}:where(.lb-score[data-band=high-risk]){--lb-band-bg:rgba(192,57,43,.18)}',
    ':where(.lb-score i){font-style:normal;font-weight:500;opacity:.75}',
    ':where(.lb-tags){display:flex;flex-wrap:wrap;gap:.3em;margin:.4em 0 0}',
    ':where(.lb-tag){display:inline-block;padding:.08em .45em;border-radius:.4em;font-size:.74em;border:1px solid var(--lb-line,rgba(127,127,127,.3));white-space:nowrap}',
    ':where(.lb-tag[data-kind=verified],.lb-tag[data-kind=fresh]){border-color:rgba(47,158,119,.55)}:where(.lb-tag[data-kind=pending],.lb-tag[data-kind=aging],.lb-tag[data-kind=review]){border-color:rgba(194,138,18,.6)}:where(.lb-tag[data-kind=stale],.lb-tag[data-kind=none],.lb-tag[data-kind=out]){border-color:rgba(192,57,43,.5)}',
    ':where(.lb-why){font-size:.84em;margin:.45em 0 0;opacity:.88}',
    ':where(.lb-btns){display:flex;flex-wrap:wrap;gap:.4em;margin-top:.6em}',
    ':where(.lb-btn){appearance:none;font:inherit;font-size:.82em;line-height:1.2;color:inherit;background:transparent;border:1px solid var(--lb-line-strong,rgba(127,127,127,.45));border-radius:999px;padding:.45em .85em;min-height:2.1em;cursor:pointer}',
    ':where(.lb-btn:hover){background:var(--lb-hover,rgba(127,127,127,.12))}',
    ':where(.lb-btn:focus-visible){outline:2px solid var(--lb-focus,#4c8dff);outline-offset:2px}',
    ':where(.lb-btn--primary){font-weight:650;background:var(--lb-accent,rgba(127,127,127,.2));color:var(--lb-on-accent,inherit);border-color:var(--lb-accent-line,transparent)}',
    ':where(.lb-btn[disabled]){opacity:.45;cursor:not-allowed}',
    ':where(.lb-scroll){overflow-x:auto;margin:.5em 0;-webkit-overflow-scrolling:touch}',
    ':where(.lb-table){width:100%;border-collapse:collapse;font-size:.82em}',
    ':where(.lb-table th){font-size:.82em;font-weight:600;text-align:left;opacity:.7;padding:.3em .45em;border-bottom:1px solid var(--lb-line,rgba(127,127,127,.3));white-space:nowrap}',
    ':where(.lb-table td){padding:.38em .45em;border-bottom:1px solid var(--lb-line,rgba(127,127,127,.16));vertical-align:top}',
    ':where(.lb-table .lb-num){text-align:right;white-space:nowrap}',
    '@media (max-width:520px){:where(.lb-table th){white-space:normal}:where(.lb-table .lb-score i){display:none}:where(.lb-table td,.lb-table th){padding-left:.35em;padding-right:.35em}}',
    ':where(.lb-table tr.lb-hi td){background:var(--lb-hi,rgba(127,127,127,.08))}',
    ':where(.lb-sub){display:block;margin-top:.15em;font-size:.84em;line-height:1.3;opacity:.72;white-space:normal}',
    ':where(.lb-stats){display:grid;grid-template-columns:repeat(auto-fit,minmax(5.6em,1fr));gap:.4em;margin:.55em 0}',
    ':where(.lb-stat){border:1px solid var(--lb-line,rgba(127,127,127,.2));border-radius:.6em;padding:.4em .5em}:where(.lb-stat b){display:block;font-size:1.05em}:where(.lb-stat small){display:block;font-size:.72em;opacity:.7}:where(.lb-stat--wide){grid-column:span 2}:where(.lb-stat b){overflow-wrap:anywhere}',
    ':where(.lb-bars){display:grid;gap:.3em;margin:.5em 0}',
    ':where(.lb-bar){display:grid;grid-template-columns:minmax(7em,40%) 1fr 2.2em;gap:.5em;align-items:center;font-size:.8em}',
    ':where(.lb-track){height:.4em;border-radius:1em;background:var(--lb-fill,rgba(127,127,127,.18));overflow:hidden}:where(.lb-track i){display:block;height:100%;width:var(--w,0%);border-radius:1em;background:var(--lb-bar,currentColor);opacity:.7}',
    ':where(.lb-list){margin:.3em 0 .5em;padding-left:1.2em}:where(.lb-list li){margin:.18em 0}',
    ':where(.lb-steps){counter-reset:lbs;list-style:none;padding:0;margin:.4em 0}:where(.lb-steps li){counter-increment:lbs;display:grid;grid-template-columns:1.6em 1fr;gap:.4em;margin:.3em 0}:where(.lb-steps li > span){grid-column:2}:where(.lb-steps) li::before{content:counter(lbs);display:inline-grid;place-items:center;width:1.45em;height:1.45em;border-radius:50%;font-size:.75em;font-weight:700;border:1px solid currentColor;opacity:.75}',
    ':where(.lb-refuse){border-left:3px solid var(--lb-firm,rgba(194,138,18,.8));padding-left:.7em}',
    ':where(.lb-crisis){border-left:3px solid var(--lb-care,rgba(76,141,255,.8));padding-left:.7em}:where(.lb-crisis ul){margin:.3em 0;padding-left:1.1em}',
    ':where(.lb-ticket){border-style:dashed}',
    ':where(.lb-mono){font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.92em}',
    ':where(.lb-split){display:grid;gap:.5em}@media (min-width:520px){:where(.lb-split){grid-template-columns:1fr 1fr}}',
    ':where(.lb-asks){display:flex;flex-wrap:wrap;gap:.35em;margin-top:.55em}'
  ].join('\n');

  function injectCss() {
    try {
      if (!W.document || !W.document.head || !W.document.createElement || W.document.getElementById('lb-default-css')) return;
      var s = W.document.createElement('style'); s.id = 'lb-default-css'; s.textContent = CSS;
      W.document.head.insertBefore(s, W.document.head.firstChild);   // first, so every shell stylesheet wins
    } catch (e) { /* no DOM */ }
  }

  var actAttr = function (a) { return esc(JSON.stringify(a)); };
  function btn(label, a, primary, extra) { return '<button type="button" class="lb-btn' + (primary ? ' lb-btn--primary' : '') + '" data-luca-act="' + actAttr(a) + '"' + (extra || '') + '>' + esc(label) + '</button>'; }
  function askBtn(label, q) { return '<button type="button" class="lb-btn lb-btn--ghost" data-luca-ask="' + esc(q || label) + '">' + esc(label) + '</button>'; }
  function btns(a) { a = a.filter(Boolean); return a.length ? '<div class="lb-btns">' + a.join('') + '</div>' : ''; }
  function asks(a) { a = a.filter(Boolean); return a.length ? '<div class="lb-asks">' + a.map(function (q) { return askBtn(q); }).join('') + '</div>' : ''; }
  function wrap(h, cls) { return '<div class="lb' + (cls ? ' ' + cls : '') + '">' + h + '</div>'; }
  function p(h, cls) { return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + h + '</p>'; }
  function note(h) { return '<p class="lb-note">' + h + '</p>'; }
  var RUO = '<p class="lb-ruo">Research use only: not for human or veterinary use.</p>';
  var ILLUS = 'Score breakdowns, ratings and response times are illustrative demo values.';
  function scorePill(g, label) { return '<span class="lb-score" data-band="' + band(g) + '" title="Grey Score ' + score1(g) + ' of 10, ' + bandLabel(g) + '">' + score1(g) + (label ? ' <i>' + esc(bandLabel(g)) + '</i>' : '') + '</span>'; }
  function tag(kind, text) { return '<span class="lb-tag" data-kind="' + kind + '">' + esc(text) + '</span>'; }
  function avatar(v) { return '<span class="lb-avatar" style="--h:' + (+v.hue || 0) + '" aria-hidden="true">' + esc(v.initial || v.name.charAt(0)) + '</span>'; }
  function table(head, rows, numCols, hiRow) {
    numCols = numCols || [];
    return '<div class="lb-scroll"><table class="lb-table"><thead><tr>' + head.map(function (h, i) { return '<th' + (numCols.indexOf(i) >= 0 ? ' class="lb-num"' : '') + ' scope="col">' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r, j) { return '<tr' + (j === hiRow ? ' class="lb-hi"' : '') + '>' + r.map(function (c, i) { return '<td' + (numCols.indexOf(i) >= 0 ? ' class="lb-num"' : '') + '>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  // narrow chat panels (Luca 1 keeps every column but the first on one line): put secondary facts on a wrapping
  // second line in the first cell, keep tables to 3-4 short columns, and shorten long country names
  function sub(h) { return '<span class="lb-sub">' + h + '</span>'; }
  var CSHORT = { 'United States': 'US', 'United Kingdom': 'UK', 'United Arab Emirates': 'UAE' };
  function cShort(c) { return CSHORT[c] || c || ''; }
  function stats(pairs) { return '<div class="lb-stats">' + pairs.map(function (x) { var long = String(x[0]).replace(/<[^>]+>/g, '').length > 9; return '<div class="lb-stat' + (long ? ' lb-stat--wide' : '') + '"><b>' + x[0] + '</b><small>' + esc(x[1]) + '</small></div>'; }).join('') + '</div>'; }
  // testing evidence on one listing: the library COA for that vendor + compound, and the COA date on the listing itself
  function evidence(l) {
    var lib = GG().bestCoa(l), f = freshness(l), out = [];
    if (lib) out.push(tag(lib.status === 'Verified' ? 'verified' : 'pending', lib.status + ' ' + F().pct(lib.purity) + ' · ' + lib.lab));
    if (l.coa) out.push(tag(f, 'COA ' + l.coa + (f === 'stale' ? ' · stale' : f === 'aging' ? ' · aging' : '')));
    if (!lib && !l.coa) out.push(tag('none', 'No COA on file'));
    if (l.under_review) out.push(tag('review', 'Under review'));
    if (!l.in_stock) out.push(tag('out', 'Out of stock'));
    return out.join('');
  }
  // one compact tag for table cells: the library purity, else the listing's COA month, else none
  // A listing's dispatch line is only worth saying when it differs from the vendor's door-to-door days.
  function dispatchDiffers(l, v) {
    if (!l || !l.ship || !v || !v.ship_days) return false;
    var n = String(l.ship).match(/\d+/g) || [];
    return !(n.length && +n[0] === v.ship_days[0] && +(n[1] || n[0]) === v.ship_days[1]);
  }
  function evidenceMini(l) {
    var lib = GG().bestCoa(l);
    if (lib) return tag(lib.status === 'Verified' ? 'verified' : 'pending', (lib.status === 'Verified' ? '' : 'Pending ') + F().pct(lib.purity));
    if (l.coa) { var f = freshness(l); return f === 'stale' ? tag(f, 'Stale').replace('<span ', '<span title="' + esc('COA from ' + l.coa + ', over 6 months old') + '" ') : tag(f, l.coa); }
    return tag('none', 'None');
  }
  function evidenceTxt(l) {
    var lib = GG().bestCoa(l);
    if (lib && lib.status === 'Verified') return 'a verified ' + F().pct(lib.purity) + ' COA from ' + lib.lab;
    if (lib) return 'a ' + F().pct(lib.purity) + ' COA still pending verification';
    if (l.coa) return 'a COA dated ' + l.coa + (freshness(l) === 'stale' ? ' (stale)' : '');
    return 'no COA on file';
  }
  function dfltQty(l) { var role = pref('role'); var q = role === 'wholesale' ? 50 : 10; return l ? Math.max(q, l.moq_n || 1) : q; }
  function listingActs(l, qty) {
    var q = qty || dfltQty(l);
    return btns([
      btn('Add to Bid List', { type: 'bidAdd', items: [{ compound: l.compound, size: l.size, qty: q }] }, true),
      l.in_stock ? btn('Add to cart', { type: 'cartAdd', listingId: l.id, qty: Math.max(qty || l.moq_n || 1, l.moq_n || 1) }) : '',
      btn('Show me', { type: 'show', target: 'listing:' + l.id })
    ]);
  }
  function listingCard(l, o) {
    o = o || {}; var v = V(l.vendor_slug);
    return '<div class="lb-card' + (o.kicker ? ' lb-card--pick' : '') + '" data-luca-ref="listing:' + esc(l.id) + '">' + (o.kicker ? '<span class="lb-kicker">' + esc(o.kicker) + '</span>' : '') +
      '<div class="lb-row"><div class="lb-v lb-grow">' + avatar(v) + '<div class="lb-grow"><div class="lb-name">' + esc(v.name) + '</div><div class="lb-meta">' + esc(l.compound + ' ' + l.size) + ' · MOQ ' + (l.moq_n || 1) + ' · ships ' + esc(l.ship || range(v.ship_days) + ' days') + '</div></div></div>' +
      '<div class="lb-price">' + pmg(l.price_mg) + '<small>' + usd(l.price_vial) + ' a vial</small></div></div>' +
      '<div class="lb-tags">' + scorePill(v.grey_score, true) + evidence(l) + '</div>' + (o.why ? '<p class="lb-why">' + o.why + '</p>' : '') + (o.noActs ? '' : listingActs(l, o.qty)) + '</div>';
  }
  function vendorCard(v, o) {
    o = o || {};
    return '<div class="lb-card' + (o.kicker ? ' lb-card--pick' : '') + '" data-luca-ref="vendor:' + esc(v.slug) + '">' + (o.kicker ? '<span class="lb-kicker">' + esc(o.kicker) + '</span>' : '') +
      '<div class="lb-row"><div class="lb-v lb-grow">' + avatar(v) + '<div class="lb-grow"><div class="lb-name">' + esc(v.name) + '</div><div class="lb-meta">' + esc(v.region) + ' · ' + (v.ships_worldwide ? 'ships worldwide' : 'ships within ' + esc(v.region)) + ' · ' + esc(range(v.ship_days)) + ' days</div></div></div>' + scorePill(v.grey_score, true) + '</div>' +
      (o.why ? '<p class="lb-why">' + o.why + '</p>' : '') +
      (o.noActs ? '' : btns([btn('Open profile', { type: 'navigate', route: 'vendor', params: { slug: v.slug } }, true), askBtn('Is ' + shortName(v) + ' legit?')])) + '</div>';
  }
  function vendorLink(v) { return '<b>' + esc(v.name) + '</b>'; }
  function scoreBars(v) {
    return '<div class="lb-bars" role="list" aria-label="Grey Score breakdown for ' + esc(v.name) + '">' + v.score_dims.map(function (d) {
      return '<div class="lb-bar" role="listitem"><span>' + esc(d.label) + ' <span class="lb-meta">' + Math.round(d.weight * 100) + '%</span></span><span class="lb-track"><i style="--w:' + Math.round(d.value * 10) + '%"></i></span><b>' + score1(d.value) + '</b></div>';
    }).join('') + '</div>';
  }
  function bidListTable(items) {
    return table(['Compound', 'Size', 'Qty'], items.map(function (i) { return [esc(i.compound), esc(i.size), String(i.qty)]; }), [2]);
  }

  // ================================================================== WHAT LUCA KNOWS (platform facts + lab know-how)
  function dims() { return (GG().data.meta.score_dims || []); }
  function scoreSpread() { var s = GG().vendors().map(function (v) { return v.grey_score; }); return [Math.min.apply(null, s), Math.max.apply(null, s)]; }
  function plan() { return GG().data.meta.vendor_plan || { monthly: 2000, commission_pct: 15 }; }
  var STEPS = [['Application and review', 'Business details, where they ship from, what they list.'], ['COA submission and verification', 'Third-party lab reports for every listing, checked by hand.'], ['Pricing transparency audit', 'Public per-vial and per-mg prices; every bid offer comes in at or under them.'], ['Grey Score assignment', 'A 0–10 score across six weighted dimensions.'], ['Vendor accountability', 'Shipping, responsiveness and disputes tracked over time.'], ['Profile activation', 'Only then does the profile go live and take bid requests.']];
  var KB = [
    { id: 'score', rx: /\b(grey score|the score|scores?)\b[^?.!]{0,40}\b(what|how|mean\w*|work\w*|calculat\w*|dimensions?|weights?|weighted|made|based|built|composed|explain|computed)\b|\b(what|how|explain)\b[^?.!]{0,25}\b(grey score|the score)\b|\bsix dimensions\b|\bscore (bands?|ranges?|labels?)\b|\bhigh risk\b[^?.!]{0,20}\b(mean|label|why)\b/, run: function () {
      var sp = scoreSpread(), top = GG().rankedVendors('score')[0];
      return R({ say: 'The Grey Score is 0 to 10, built from six weighted dimensions. Testing and purity count most at 30%. Today vendors range ' + score1(sp[0]) + ' to ' + score1(sp[1]) + '.', mood: 'neutral', intent: 'kb:score',
        html: wrap(p('The <b>Grey Score</b> is a composite from 0 to 10, built from six weighted dimensions. It updates as vendors post new lab reports and fulfil orders.') +
          table(['Dimension', 'Weight'], dims().map(function (d) { return [esc(d.label), Math.round(d.weight * 100) + '%']; }), [1]) +
          p('Bands: <b>8+</b> Excellent · <b>6.5+</b> Strong · <b>5+</b> Fair · <b>3.5+</b> Watch · below that, High risk. Right now scores run ' + score1(sp[0]) + ' to ' + score1(sp[1]) + ', so nobody is Excellent yet; ' + vendorLink(top) + ' leads at ' + score1(top.grey_score) + '.') +
          note('A score is evidence, not a guarantee: each COA covers one lot. ' + ILLUS)),
        chips: ['Top vendors by Grey Score', 'How do you vet vendors?', 'Which vendor has the best testing?'] });
    } },
    { id: 'vetting', rx: /\b(vet|vetted|vetting|verif(y|ied|ication)) (vendors?|process|steps?)\b|\bhow does (the )?vetting work\b|^what('?s| is) (the )?vetting\b|^(the )?vetting( process)?\??$|\bhow (do|does) (you|the grey|grey|they) (check|verify|vet|approve|screen)\b|\b(6|six).?steps?\b|\bapproval process\b|\bhow (are|do|is a) vendors? (get )?(approved|verified|vetted|listed|checked|screened)\b|\bwho (checks|verifies|vets)\b|\bverification process\b/, run: function () {
      return R({ say: 'Six steps, in order, no exceptions: application, COA verification, a pricing audit, a Grey Score, accountability checks, then the profile goes live.', intent: 'kb:vetting',
        html: wrap(p('Every vendor goes through six steps, in order, before a profile goes live. No exceptions:') + '<ol class="lb-steps">' + STEPS.map(function (s) { return '<li><span><b>' + esc(s[0]) + '</b><br><span class="lb-meta">' + esc(s[1]) + '</span></span></li>'; }).join('') + '</ol>' + note('After that, trust isn’t permanent: the Grey Score keeps moving with new COAs, shipping and response times.')),
        chips: ['How does the Grey Score work?', 'What is a COA?', 'How do I apply as a vendor?'] });
    } },
    { id: 'coa', rx: /\bwhat (does|do|is) (a |an |the )?coas? (test|tests|show|shows|tell|check|cover|include|mean|for)\b|\bwhat('?s| is) (on|in) (a |the )?coa\b|\bwhat('?s| is| are) (a |an |the )?(coa|coas|certificate of analysis|lab report)\b|\bcoa (mean|stand|stands) for\b|\bwhat does coa\b|\bcertificate of analysis\b/, run: function () {
      var n = GG().coas().length;
      return R({ say: 'A COA, or certificate of analysis, is a lab’s report on one batch: purity by HPLC, identity by mass spec, often more. One COA covers one lot.', intent: 'kb:coa',
        html: wrap(p('A <b>COA</b> (certificate of analysis) is a lab’s report on one production batch. A good one names the lab, the lot number and the date, and gives:') +
          '<ul class="lb-list"><li><b>Purity</b> by HPLC: how much of the material is the target peptide</li><li><b>Identity</b> by mass spec (LC-MS): it is the molecule it claims to be</li><li>Sometimes <b>endotoxin</b>, <b>heavy metals</b> or <b>net peptide content</b></li></ul>' +
          p('The Grey’s library holds ' + n + ' COAs from six labs, each marked Verified or Pending. Each COA covers one lot.')),
        chips: ['How do I verify a COA?', 'What does HPLC purity mean?', 'Which COAs are pending?'] });
    } },
    { id: 'hplc', rx: /\bpurity (percent|percentage|%|number|figure)\b|\bwhat does (the |a )?(\d+(\.\d+)?%|percent(age)?) (purity )?mean\b|\bhplc\b|\bhigh.performance liquid\b|\bwhat (does|do) (the )?purity (mean|number)\b|\bpurity (mean|means|test)\b|\bwhat('?s| is) purity\b|\bhow (is|do you measure) purity\b/, run: function () {
      return R({ say: 'HPLC separates a sample into its parts. Purity is the main peak’s share of everything the detector saw: 99% means 1% was something else, mostly near-miss sequences.', intent: 'kb:hplc',
        html: wrap(p('<b>HPLC</b> (high-performance liquid chromatography) pushes the sample through a column; each substance comes out at its own time and makes a peak on the chart.') +
          '<ul class="lb-list"><li>One tall main peak: the target peptide</li><li>Small peaks: impurities, mostly near-miss sequences from synthesis</li><li><b>Purity</b> = main peak area ÷ all peak areas</li></ul>' +
          p('Purity says how clean a batch is, not what it is. That’s identity, from mass spec.')),
        chips: ['What is LC-MS?', 'What purity should I look for?', 'Highest purity COA on The Grey'] });
    } },
    { id: 'lcms', rx: /\blc.?ms\b|\bmass spec\w*|\bmass spectrometry\b|\bidentity (test|testing|check)\b|\bms (test|data)\b|\bmolecular weight\b/, run: function () {
      return R({ say: 'LC-MS checks identity: it weighs the molecule and compares that with the expected mass. HPLC says how pure; LC-MS says it’s the right compound.', intent: 'kb:lcms',
        html: wrap(p('<b>LC-MS</b> (liquid chromatography with mass spectrometry) confirms <b>identity</b>: it measures the molecule’s mass and compares it with the expected molecular weight. A COA line saying “Conforms” usually means that matched.') + p('Purity (HPLC) and identity (LC-MS) answer different questions, so a strong COA has both.')),
        chips: ['What does HPLC purity mean?', 'What is an endotoxin test?', 'How do I verify a COA?'] });
    } },
    { id: 'endotoxin', rx: /\bendotoxin\w*|\blal (test|assay)\b|\bpyrogen\w*|\bsterility (test|testing)\b|\bbacterial toxins?\b/, run: function () {
      return R({ say: 'An endotoxin test (usually LAL) checks for bacterial endotoxins, fragments of bacterial cell walls. It’s a cleanliness check on the batch, separate from purity.', intent: 'kb:endotoxin',
        html: wrap(p('An <b>endotoxin</b> test, usually the <b>LAL</b> assay, measures bacterial endotoxins: pieces of bacterial cell walls that can contaminate a batch during manufacture. Results come in EU (endotoxin units) per mg.') + p('It’s separate from purity: a batch can be 99% pure by HPLC and still carry endotoxin. Labs report it when asked, so not every COA has it.')),
        chips: ['What is a COA?', 'What are COA red flags?', 'Which labs test for The Grey?'] });
    } },
    { id: 'metals', rx: /\bheavy metals?\b|\bicp.?ms\b|\blead (content|levels?)\b|\barsenic\b|\bmercury\b|\bcadmium\b/, run: function () {
      return R({ say: 'A heavy-metals panel (often ICP-MS) screens a batch for lead, arsenic, cadmium and mercury. It’s an extra test some labs add on request.', intent: 'kb:metals',
        html: wrap(p('A <b>heavy-metals</b> panel, usually by ICP-MS, screens a batch for lead, arsenic, cadmium and mercury left over from reagents or equipment. It’s an add-on: most peptide COAs lead with purity and identity, and add metals on request.')), chips: ['What is a COA?', 'What is an endotoxin test?'] });
    } },
    { id: 'netpep', rx: /\bnet peptide\b|\bpeptide content\b|\bfill (amount|accuracy)\b|\b(is|are) (my |the )?vials? (under|over)filled\b|\bmg (actually )?in the vial\b|\bamount found\b/, run: function () {
      return R({ say: 'Purity is how much of the peptide material is the target. Net peptide content is how much of the powder is peptide at all; the rest is water and salts.', intent: 'kb:netpep',
        html: wrap(p('Two numbers that get mixed up:') + '<ul class="lb-list"><li><b>Purity</b> (HPLC): of the peptide material, how much is the target peptide.</li><li><b>Net peptide content</b>: of the powder’s total weight, how much is peptide at all. The rest is water and counter-ions (salts) from manufacture.</li></ul>' + p('So a batch can be 99% pure and still be around 80% peptide by weight. Some COAs also give the amount found per vial against the label.')),
        chips: ['What is a TFA salt?', 'What does HPLC purity mean?'] });
    } },
    { id: 'tfa', rx: /\btfa\b|\btrifluoro\w*|\bacetate (salt|form|version)\b|\bsalt form\b|\bcounter.?ions?\b|\bhcl salt\b/, run: function () {
      return R({ say: 'Peptides are usually purified with TFA, so many end up as TFA salts; some suppliers swap it for acetate. The salt counts toward the powder’s weight.', intent: 'kb:tfa',
        html: wrap(p('Peptides are usually purified with <b>TFA</b> (trifluoroacetic acid), so many end up as TFA salts. Some suppliers exchange it for <b>acetate</b> or hydrochloride. The salt counts toward the powder’s weight, one reason net peptide content sits below 100%. If your research needs a specific salt form, check the COA or ask the vendor before you buy.')),
        chips: ['What is net peptide content?', 'How do I verify a COA?'] });
    } },
    { id: 'lot', rx: /\b(lot|batch) (number|no|#|code)s?\b|\bwhat('?s| is) a (lot|batch)\b|\b(lot|batch)(es)?\b[^?.!]{0,30}\b(match|matches|same as)\b(?![^?.!]*\bprice)/, run: function () {
      return R({ say: 'A lot number ties a vial to one production run. A COA speaks only for its own lot, so check that the numbers match.', intent: 'kb:lot',
        html: wrap(p('A <b>lot</b> (or batch) number ties a vial to one production run. A COA speaks only for its own lot: a report on lot A says nothing certain about lot B. When your order arrives, check the lot on the vial against the COA, and keep both with your lab records.')),
        chips: ['How do I verify a COA?', 'What are COA red flags?'] });
    } },
    { id: 'verify', rx: /\b(verify|check|validate|authenticate|confirm|read|understand)\b[^?.!]{0,20}\b(a |the |my |this )?(coa|coas|lab (report|test|result)s?|certificate)\b|\b(is|was) (this|my|the|a) coa (real|legit|fake|genuine)\b|\bhow (do|can|should) (i|you|we) (read|check) (a |the )?(coa|lab report)\b/, run: function () {
      return R({ say: 'Six checks: named lab, look the report up on the lab’s own site, lot number matches, compound and amount match, the date fits, and it has purity and identity.', intent: 'kb:verify',
        html: wrap(p('Six checks, in order:') + '<ol class="lb-steps"><li><span>The <b>lab is named</b>, with real contact details.</span></li><li><span>Look the report up on the <b>lab’s own site</b>; many print a verification code or QR.</span></li><li><span>The <b>lot number</b> matches the vial.</span></li><li><span>The <b>compound and amount</b> match the label.</span></li><li><span>The <b>date</b> fits the batch you’re getting.</span></li><li><span>It has <b>purity</b> (HPLC) and <b>identity</b> (mass spec).</span></li></ol>' + note('On The Grey, Verified means the team checked the report; Pending means it’s submitted but not checked yet.')),
        chips: ['What are COA red flags?', 'Which COAs are pending?', 'Highest purity COA on The Grey'] });
    } },
    { id: 'redflags', rx: /\bcoas?\b[^?.!]{0,12}\b(is|isn'?t|isnt|are|aren'?t|be|was|wasn'?t|looks?)\s+(not\s+)?(fake|faked|forged|real|legit|genuine|doctored|edited|photoshopped|tampered( with)?)\b|\b(know|tell|check) (if|whether)\b[^?.!]{0,25}\bcoas?\b|\bred flags?\b|\bwarning signs?\b|\b(fake|forged|photoshopped|doctored|edited) coas?\b|\bcan (a |you )?coas? be (fake|faked|forged)\b|\bspot (a )?fake\b/, run: function () {
      return R({ say: 'Look twice at: no lab name, no lot number, the same chart on different products, 99.9% on everything, purity with no identity test, or a blurry edited PDF.', intent: 'kb:redflags',
        html: wrap(p('Things that should make you look twice:') + '<ul class="lb-list"><li>No lab name, or a lab you can’t find anywhere</li><li>No lot number, or one that doesn’t match the vial</li><li>The same chromatogram on different products</li><li>A purity number with no method, or 99.9% on everything</li><li>Purity but no identity test</li><li>Cropped, blurry or edited-looking PDFs</li><li>“Tested” with no report you can open</li></ul>' + p('If a COA on The Grey doesn’t match what you received, tell me and I’ll open a high-priority ticket.')),
        chips: ['How do I verify a COA?', 'My COA doesn’t match my vial', 'Which labs test for The Grey?'] });
    } },
    { id: 'chrom', rx: /\bchromatogra\w*|\bretention time\b|\bpeaks? (on|in) the (chart|graph)\b/, run: function () {
      return R({ say: 'The HPLC chart is a chromatogram: time runs across, signal goes up. One tall peak is the target; small ones are impurities.', intent: 'kb:chrom',
        html: wrap(p('The HPLC chart is a <b>chromatogram</b>: time runs across, detector signal goes up. Each substance leaves the column at its own <b>retention time</b> and makes a peak. One tall main peak is the target peptide; small peaks are impurities. Purity is the main peak’s share of the total area.')), chips: ['What does HPLC purity mean?', 'What is LC-MS?'] });
    } },
    { id: 'goodpurity', rx: /\b(what|which|minimum|min|good|acceptable|decent|enough) (hplc )?purity\b|\bpurity\b[^?.!]{0,30}\b(look for|good enough|acceptable|decent|standard|minimum|threshold|cut.?off)\b|\bhow pure (should|is good|is enough)\b|\bis \d{2}(\.\d+)?\s*%[^?.!]{0,15}\b(good|ok|enough|high|low)\b/, run: function (t) {
      var m = /\b(\d{2}(?:\.\d+)?)\s*%/.exec(t), n = m && +m[1] < 100 ? m[1] : '';
      var all = GG().coas(), lo = Math.min.apply(null, all.map(function (c) { return c.purity; })), hi = Math.max.apply(null, all.map(function (c) { return c.purity; }));
      return R({ say: (n ? n + '% means the other ' + (Math.round((100 - n) * 100) / 100) + '% was something else. ' : '') + 'There’s no single pass mark; on The Grey every COA sits between ' + lo + '% and ' + hi + '%.', intent: 'kb:goodpurity',
        html: wrap(p((n ? '<b>' + esc(n) + '%</b> purity means the other ' + (Math.round((100 - n) * 100) / 100) + '% of what the detector saw was something else, mostly near-miss sequences from synthesis. ' : '') + 'There’s no single pass mark: many reports print a spec next to the result, so compare against that, and check identity too.') + p('For context, every COA in The Grey’s library sits between <b>' + lo + '%</b> and <b>' + hi + '%</b>.')),
        chips: ['Highest purity COA on The Grey', 'Lowest purity COAs', 'What does HPLC purity mean?'] });
    } },
    { id: 'ruo', rx: /\bresearch use( only)?\b|\bruo\b|\bfor research (only|purposes)\b|\bnot for human (use|consumption)\b|\bwhat does research use\b|\b(why|what) (only )?research\b/, run: function () {
      return R({ say: 'Research use only means lab research: not for human or veterinary use, not drugs, food or cosmetics. Buyers confirm they’re qualified researchers.', intent: 'kb:ruo',
        html: wrap(p('<b>Research use only</b> means everything on The Grey is offered for laboratory research. Not for human or veterinary use, and not drugs, food, cosmetics or medical devices. Nothing listed is an FDA-approved medicine.') +
          p('When you request bids or buy, you confirm you’re a qualified researcher or institution, that you’ll handle products safely and lawfully, and that you follow the laws where you are.') +
          p('That’s also why I don’t talk dosing, effects or use in people. I stick to what you can verify: listings, prices and lab reports.')),
        chips: ['How do you vet vendors?', 'What is a COA?', 'Which vendor has the best testing?'] });
    } },
    { id: 'privacy', rx: /\b(private|privacy|anonymous|anonymity|confidential)\b[^?.!]{0,40}\b(bids?|bid lists?|requests?|orders?|identity|prices?|buying)\b|\b(bids?|bid lists?|requests?|orders?|identity|prices?)\b[^?.!]{0,40}\b(private|public|anonymous|confidential)\b|\bwho (can )?sees? my (bids?|requests?|prices?|identity|name|orders?)\b|\b(do|will|can) (vendors|others|other buyers|people) see (my|who)\b/, run: function () {
      return R({ say: 'Your name never appears anywhere. The Live bids page shows the winning vendor, the items, the total and the savings. Other vendors only hear “won by another vendor”.', intent: 'kb:privacy',
        html: wrap(p('<b>The buyer is never shown.</b> Not on the Live bids page, not to vendors.') + '<ul class="lb-list"><li><b>Live bids</b> (public): the winning vendor, the items, the total and what the buyer saved</li><li><b>Vendors</b> see your list and quantities and how many vendors it went to, never who you are</li><li><b>Other vendors</b> on an accepted request hear only “won by another vendor”, never which one</li></ul>' + p('A request goes only to vendors with an approved, in-stock listing of every item on it.')),
        chips: ['How does bidding work?', 'Show me live bids', 'What do vendors see?'] });
    } },
    { id: 'howbid', rx: /\bhow (does|do|is) (bidding|bids?|the bid list|a bid list|a bid request|it all|this) work\w*\b|\b(fastest|quickest|best|easiest|simplest) way to (buy|order|source|get|purchase) (in bulk|bulk|wholesale|\d{2,4} vials|a lot|large)\b|\bwhat('?s| is) (bidding|a bid list|a bid request)\b|\bexplain (bidding|the bid list|bids)\b|\bhow (do|can) i (bid|start a bid|post a bid|get bids|use the bid list)\b|\bhow to (bid|get bids)\b/, run: function () {
      return R({ say: 'Send your list out and every vendor who stocks all of it makes its own offer within 24 hours, at or under its listed prices. Accept one, or decline for a better one.', intent: 'kb:bidding',
        html: wrap('<ol class="lb-steps"><li><span><b>Build your list.</b> Your cart or a Bid List: any compound, size and quantity, up to 20 items.</span></li><li><span><b>Send it out to bid.</b> It goes to every vendor with an in-stock listing of all of it, like an RFP. You never name a price.</span></li><li><span><b>Vendors make their own offer</b> within 24 hours: a lower price, a % off, free shipping, or beating the lowest listing. Always at or under their listed prices.</span></li><li><span><b>Accept any offer, right away.</b> The others are told only “won by another vendor”. Decline one and that vendor can come back once with a better offer.</span></li><li><span><b>Nobody wins in 24 hours?</b> Buy it at full price, or send it out again.</span></li></ol>' +
          btns([btn('Open my Bid List', { type: 'openBidList' }, true), btn('See live bids', { type: 'navigate', route: 'bids-won' })])),
        chips: ['Put 10 reta and 10 bpc on a Bid List', 'Send my cart out to bid', 'Show me live bids'] });
    } },
    { id: 'vendorpricing', rx: /\b(how much|what does it cost|what do (you|they) charge|cost|costs|pricing|price|prices|fees?|commission|subscription|plans?|charge)\b[^?.!]{0,40}\b(vendors?|to sell|selling|to list|listing on|to join|joining|apply|for sellers|as a vendor)\b|\bvendor (pricing|plans?|fees?|subscription|costs?)\b|\b(take rate|commission rate)\b/, run: function () {
      var pl = plan();
      return R({ say: 'For vendors: ' + usd(pl.monthly, 0) + ' a month plus ' + pl.commission_pct + '% on bids that close. Unlimited listings and COAs, a Grey Score, and matched bid requests.', intent: 'kb:vendorpricing',
        html: wrap(p('Selling on The Grey is one plan: <b>' + usd(pl.monthly, 0) + ' a month</b> plus <b>' + pl.commission_pct + '% commission on closed bids</b>.') + '<ul class="lb-list"><li>Unlimited listings and COAs</li><li>A Grey Score and vendor badge</li><li>Bid requests from buyers whose whole list you stock</li><li>Placement that follows your score, not your spend</li></ul>' +
          btns([btn('See vendor pricing', { type: 'navigate', route: 'pricing' }, true), btn('Apply as a vendor', { type: 'navigate', route: 'apply' })])),
        chips: ['How do I apply as a vendor?', 'How do you vet vendors?', 'How does the Grey Score work?'] });
    } },
    { id: 'apply', rx: /\b(apply|application|sign ?up|register|join|onboard\w*|get listed|list)\b[^?.!]{0,30}\b(as a |a |as )?(vendor|seller|supplier|my (company|shop|store|lab|products|peptides))\b|\bbecome a (vendor|seller|supplier)\b|\bsell (on|through) (the grey|grey|here|this)\b|\b(sell|list|offer)( (my|our|the|these|those|some))?( own)?( \w+)? (on here|here|on (the grey|thegrey|your (site|platform|marketplace|exchange)|this (site|platform|marketplace|exchange)))\b|\b(i'?m|i am|we'?re|we are) a (vendor|seller|supplier|lab)\b[^?.!]{0,30}\b(join|apply|list|sell|get on)\b/, run: function () {
      var pl = plan();
      return R({ say: 'Apply from the vendor page: business details, a COA for every listing, your prices. Six vetting steps, then your profile goes live. ' + usd(pl.monthly, 0) + ' a month plus ' + pl.commission_pct + '% on closed bids.', intent: 'kb:apply',
        html: wrap(p('To sell on The Grey:') + '<ol class="lb-steps">' + STEPS.map(function (s) { return '<li><span><b>' + esc(s[0]) + '</b> <span class="lb-meta">' + esc(s[1]) + '</span></span></li>'; }).join('') + '</ol>' +
          p('Have ready: company details and where you ship from, a third-party COA for each listing, and public per-vial prices. The plan is ' + usd(pl.monthly, 0) + '/month + ' + pl.commission_pct + '% on closed bids.') +
          btns([btn('Start an application', { type: 'navigate', route: 'apply' }, true), btn('Vendor pricing', { type: 'navigate', route: 'pricing' })])),
        actions: [{ type: 'navigate', route: 'apply', params: {} }], chips: ['How does the Grey Score work?', 'What does it cost to sell here?'] });
    } },
    { id: 'moq', rx: /\bmoq\b|\bminimum order( quantity)?\b|\bminimum (number of )?vials\b|\b(smallest|least|minimum|min) (order|purchase|amount|quantity)\b|\bcan (i|we) (order|buy|get) (just )?(a single|one|1) vial\b|\bsingle vials?\b[^?.!]{0,20}\b(possible|allowed|ok|okay|available)\b/, run: function () {
      var c = {}; GG().vendors().forEach(function (v) { v.listings.forEach(function (l) { c[l.moq_n || 1] = (c[l.moq_n || 1] || 0) + 1; }); });
      return R({ say: 'MOQ is the minimum vials a vendor sells of one listing. On The Grey it’s 1, 5 or 10 vials depending on the listing.', intent: 'kb:moq',
        html: wrap(p('<b>MOQ</b> (minimum order quantity) is the fewest vials a vendor will sell of one listing. Across The Grey:') + table(['MOQ', 'Listings'], Object.keys(c).sort(function (a, b) { return a - b; }).map(function (k) { return [plural(+k, 'vial'), String(c[k])]; }), [1]) + p('When I add something to your cart I start at the listing’s MOQ; on a Bid List, I default to 10 vials so every vendor’s minimum is cleared.')),
        chips: ['Cheapest BPC-157 with MOQ 1', 'How does bidding work?'] });
    } },
    { id: 'refundpolicy', rx: /\b(return|refund|dispute)s? (policy|policies|process|rules)\b|\bhow do (returns|refunds|disputes) work\b|\bcan i (return|get a refund)\b(?![^?.!]*\b(my|this|the) order\b)/, run: function () {
      return R({ say: 'If an order arrives damaged, wrong or not at all, The Grey’s support team works it with the vendor. Tell me what happened and I’ll open the ticket.', intent: 'kb:refunds',
        html: wrap(p('Returns and refunds run through The Grey’s support team, who work each case with the vendor: damaged, wrong or missing items, or a COA that doesn’t match what arrived. Keep the packaging and the vial labels, and note the lot number.') + p('Tell me what happened and I’ll open a ticket with the right priority.')),
        chips: ['My order arrived damaged', 'My order never arrived', 'I got the wrong item'] });
    } },
    { id: 'customs', rx: /\bcustoms\b|\bimport (duty|duties|tax|taxes|rules)\b|\bdut(y|ies) (on|for)\b|\bseiz\w*|\bheld at (the )?border\b/, run: function () {
      return R({ say: 'Customs rules are set by your country, and you’re responsible for them. Each vendor shows where it ships; I can filter by your country. I can’t help with getting around customs.', intent: 'kb:customs',
        html: wrap(p('What your country lets in, and any duty on it, is set by its own rules, and buyers are responsible for following them. Each vendor lists where it ships, and shipments are tracked.') + p('I can show you vendors that ship to your country. I can’t help with avoiding or getting around customs.') + note('General information, not legal advice.')),
        chips: ['Which vendors ship to my country?', 'Who ships worldwide?'] });
    } },
    { id: 'storage', rx: /\b(how|where|what temp\w*|temperature)\b[^?.!]{0,30}\b(store|storing|storage|keep|kept)\b[^?.!]{0,30}\b(peptides?|vials?|powder|lyophili[sz]ed|them|it|bpc\S*|reta\S*|compounds?)\b|\b(fridge|freezer|freeze|refrigerat\w*)\b[^?.!]{0,20}\b(peptides?|vials?|powder)\b|\bshelf life\b/, run: function () {
      return R({ say: 'Freeze-dried research peptides are usually kept sealed, cold, dry and dark, as the vendor’s spec sheet says. I don’t cover preparing them.', intent: 'kb:storage',
        html: wrap(p('For lab handling: freeze-dried (lyophilised) research peptides are usually kept sealed, cold, dry and away from light, per the vendor’s spec sheet or COA. Arrival condition matters too: if a shipment arrives damaged or warm, tell me and I’ll open a ticket.') + p('I don’t cover preparation or anything about use.') + RUO),
        chips: ['My order arrived damaged', 'What is a COA?'] });
    } },
    { id: 'about', rx: /\bwhat('?s| is) (the grey|thegrey|this site|this place|this platform|this)\b|\babout (the grey|thegrey|this site|the platform)\b|\bwho (runs|owns|made|built) (the grey|this)\b|\bis (the grey|thegrey|this site|this platform) (legit|real|safe|trustworthy|a scam|reliable)\b|\bwhy (should i )?(use|trust) (the grey|this site|you)\b/, run: function () {
      var nV = GG().vendors().length, nC = GG().coas().length, nL = GG().vendors().reduce(function (s, v) { return s + v.listings.length; }, 0);
      return R({ say: 'The Grey is the intelligence layer for grey markets: vetted vendors, verified COAs, transparent prices, and bidding. Trust isn’t given; it’s verified.', intent: 'kb:about',
        html: wrap(p('<b>The Grey</b> is a marketplace and intelligence layer for research-peptide vendors. Trust isn’t given; it’s verified.') + stats([[String(nV), 'vetted vendors'], [String(nL), 'listings'], [String(nC), 'COAs'], ['6', 'test labs']]) +
          '<ul class="lb-list"><li><b>Vetted vendors</b> with a Grey Score from 0 to 10</li><li><b>Verified COAs</b>: third-party lab reports in one library</li><li><b>Price intelligence</b> per vial and per mg</li><li><b>Bidding</b>: one list, matched vendors compete</li></ul>' +
          note('This is a concept preview with demo data: vendors aren’t real and no orders are taken.')),
        chips: ['How do you vet vendors?', 'How does bidding work?', 'Top vendors by Grey Score'] });
    } },
    { id: 'demo', rx: /\b(are|is) (these|the|this|they) (vendors?|data|prices?|listings?) (real|fake|made up|demo)\b|\b(is|are) (this|it) (a )?(demo|real|live|concept)\b|\bcan i (actually|really) (order|buy|pay)\b|\bdemo data\b|\bconcept preview\b/, run: function () {
      return R({ say: 'This is a concept preview with demo data: the vendors aren’t real, no orders are taken, and checkout never asks for payment. The flows are real, though.', intent: 'kb:demo',
        html: wrap(p('This is a <b>concept preview</b> for The Grey with demo data. Vendors aren’t real, prices and COAs are demo values, and no orders are taken: checkout never asks for payment or card numbers.') + p('Everything I do works on that data the way it would on live data: Bid Lists, bids, cart, tickets.')),
        chips: ['How does bidding work?', 'Top vendors by Grey Score'] });
    } },
    { id: 'labsWho', rx: /\b(which|what|who are the) (labs?|testing labs?|third.party labs?)\b|\bwho (does the |does )?test(s|ing)?\b|\blabs? (do you|does the grey|does grey) use\b|\b(janoshik|chromate|colmaric|mz biolabs|peptide test labs|vanguard analytics)\b/, run: null }   // answered with live counts by hLabs
  ];

  // ================================================================== REPLY + PAGE HELPERS
  function R(o) {
    var say0 = o.say || '', html0 = o.html || wrap(p(esc(o.say || '')));
    if (!/^(care|guard):/.test(o.intent || '')) { var dz = demoize(say0, html0); say0 = dz[0]; html0 = dz[1]; }
    var r = { say: clip(say0), html: html0, chips: uniq((o.chips || []).filter(Boolean)).slice(0, 5), actions: (o.actions || []).filter(Boolean), mood: o.mood || 'neutral', intent: o.intent || 'reply' };
    if (o.quiet) r.quiet = true;
    if (o.refused) r.refused = true;
    if (o.gloss) r.gloss = String(o.gloss);
    r.voice = voiceOf(r, o.voice);
    return r;
  }
  // The lab names are the client's staging data but the results are demo data: the first COA line in a reply says so (C6)
  var LABRX = null;
  function labRx() {
    if (LABRX) return LABRX;
    var names = uniq(GG().coas().map(function (c) { return c.lab; }).filter(Boolean)).sort(function (a, b) { return b.length - a.length; });
    LABRX = names.length ? new RegExp('\\b(' + names.map(function (n) { return n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')\\b') : /$^/;
    return LABRX;
  }
  function demoize(say, html) {
    var lab = labRx(), coaData = function (x) { return lab.test(x) || /\b(9\d|100)(\.\d)?%/.test(x); };
    if (say && !/\bdemo (COAs?|reports?)\b/i.test(say) && coaData(say)) {
      if (/\bCOAs?\b/.test(say)) say = say.replace(/\b((?:verified|pending) )?(COAs?)\b/, '$1demo $2');
      else if (lab.test(say) && (say.match(new RegExp(lab.source, 'g')) || []).length === 1) say = say.replace(lab, function (m, n, off, str) { return n + (str.charAt(off + m.length) === ')' ? ', demo report' : ' (demo report)'); });
    }
    if (html && lab.test(html) && !/demo report|demo COA/i.test(html)) html = html.replace(/<\/div>\s*$/, '<p class="lb-note">COA results here are demo reports from the staging dataset.</p></div>');
    return [say, html];
  }
  function pageOf(ctx) {
    var pg = ctx && ctx.page;
    if (!pg) { try { var gp = W.GreyPage; if (gp) pg = { option: gp.option, route: gp.route, params: gp.params || {} }; } catch (e) { /* no page */ } }
    pg = pg || {}; return { option: pg.option || '', route: pg.route || '', params: pg.params || {} };
  }
  function pageVendor(pg) { return pg.route === 'vendor' && pg.params.slug ? V(pg.params.slug) : null; }
  function pageCompound(pg) { return pg.route === 'compound' && pg.params.slug ? C(pg.params.slug) : null; }
  function pageReq(pg) { return pg.route === 'bid' && pg.params.id ? GG().bids.get(pg.params.id) : null; }
  function isOn(pg, route, params) { if (pg.route !== route) return false; params = params || {}; return Object.keys(params).every(function (k) { return String(pg.params[k] || '') === String(params[k]); }); }
  // motion only when the target is on screen right now (shells skip a walkTo whose target is missing anyway)
  function present(target) { try { return !!(W.GreyPage && W.GreyPage.target && W.GreyPage.target(target)); } catch (e) { return false; } }
  function lookAt(target, how) { return present(target) ? [{ type: 'walkTo', target: target }, { type: how || 'highlight', target: target }] : []; }
  function goAndLook(pg, route, params, target) {
    var a = [];
    if (!isOn(pg, route, params)) a.push({ type: 'navigate', route: route, params: params || {} });
    if (target) { a.push({ type: 'walkTo', target: target }); a.push({ type: 'highlight', target: target }); }
    return a;
  }
  function topic(kind, x) {
    var s = st(); s.topic = kind;
    if (kind === 'compound' && x) s.c = x.slug || x;
    if (kind === 'vendor' && x) s.vendor = x.slug || x;
  }
  function remember(kind, ids) { st().list = { kind: kind, ids: ids.slice(0, 12) }; }
  function lastQuery(fn, args) { st().last = { fn: fn, args: JSON.parse(JSON.stringify(args || {})), turn: st().turn }; }
  function because(text) { st().why = text; }
  function cName(c) { return c ? c.name : ''; }

  // ================================================================== VOICE (round 2b): what Luca says aloud
  // Every Reply carries voice: [ids], the ElevenLabs bank lines Luca speaks, in order. The bubble keeps the numbers; the
  // spoken lines are short and natural and say names aloud. The bank is site/luca/voice/lines/brain.json, written from
  // this table by `node tests/brain-voice.js --write` (the test fails if the file drifts). Entries: 'text' (both Lucas)
  // or [Luca 1, Luca 2]: Luca 1 is the suave concierge, Luca 2 the upbeat young scout. Compliance lines (refusals, care,
  // the research-use line) are the brain's own words, verbatim, split at sentence breaks so no line passes 140 characters.
  var VOICE = {
    'greet.first': ['Welcome to The Grey. I’m Luca, your personal shopper.', 'Hey! I’m Luca, your personal shopper here at The Grey.'],
    'greet.role': ['Are you buying retail, wholesale, or simply browsing?', 'Buying retail, wholesale, or just looking around?'],
    'greet.back': ['Welcome back. Lovely to see you again.', 'You’re back! Let’s pick up where we left off.'],
    'greet.bids': ['Your bids are waiting for you.', 'Your bids are waiting!'],
    'greet.list': ['Your Bid List is just as you left it.', 'Your Bid List is saved and ready!'],
    'ack.onit': ['Right away.', 'You got it!'],
    'ack.found': ['Here’s what I found.', 'Found it!'],
    'ack.sure': ['Certainly.', 'Sure thing!'],
    'ack.noproblem': ['Of course. Nothing has changed.', 'No problem, nothing changed!'],
    'gen.onscreen': ['The full breakdown is on screen.', 'All the numbers are on screen!'],
    'gen.here': ['Here you are.', 'Here you go!'],
    'gen.hmm': ['I didn’t quite catch that. Could you put it another way?', 'Hmm, I missed that one. Try it another way?'],
    'gen.sorry': ['My apologies, that didn’t go through.', 'Oops, that didn’t work. Let’s try again.'],
    'gen.none': ['I couldn’t find a match for that, I’m afraid.', 'No match for that one, sorry!'],
    'gen.listening': ['I’m listening.', 'I’m all ears!'],
    'gen.standby': ['Standing by whenever you need me.', 'Standing by!'],
    'gen.which': ['Which one did you have in mind?', 'Which one? Just name it!'],
    'gen.howmany': ['How many vials would you like?', 'How many vials?'],
    'gen.offtopic': ['That’s outside my world, I’m afraid. I keep to The Grey.', 'Ha, that’s outside my lane! I stick to The Grey.'],
    'small.hello': ['Hello. What can I find for you?', 'Hey! What are we looking for?'],
    'small.thanks': ['My pleasure.', 'Anytime!'],
    'small.bye': ['Until next time.', 'Catch you later!'],
    'small.how': ['Very well, thank you. How can I help?', 'Doing great! What do you need?'],
    'small.identity': ['I’m Luca. I compare vendors, prices and lab reports, and I run your bids.', 'I’m Luca! I compare vendors, prices and lab reports, and run your bids.'],
    'small.real': ['I’m an AI concierge, not a person. But I know The Grey inside out.', 'I’m an AI, not a person! But I know this place inside out.'],
    'small.compliment': ['You’re too kind.', 'Aw, thank you!'],
    'small.complaint': ['I’m sorry about that. Let’s put it right.', 'Sorry about that! Let’s fix it.'],
    'small.joke': ['I have one for you.', 'Okay, here’s one!'],
    'small.feedback': ['Thank you. I’ve made a note of it.', 'Thanks, noted!'],
    'small.flirt': ['Flattered, truly. Now, back to business.', 'Ha, flattered! Back to business.'],
    'small.language': ['English only for now, but I’ll keep it simple.', 'Just English for now, but I’ll keep it simple!'],
    'role.retail': ['Retail it is. I’ll find you the best single vials.', 'Retail, got it! I’ll find the best single vials.'],
    'role.wholesale': ['Wholesale it is. A Bid List will save you the most.', 'Wholesale! A Bid List will save you the most.'],
    'role.vendor': ['Welcome. Here’s how selling on The Grey works.', 'A vendor! Here’s how selling here works.'],
    'role.browsing': ['Browse away. I’ll point out what’s worth a look.', 'Look around! I’ll point out the good stuff.'],
    'price.cheapest': ['Here’s the lowest price per milligram.', 'Cheapest per milligram, right here!'],
    'price.range': 'Here’s the price range across vendors.',
    'price.total': 'Here’s what that comes to.',
    'price.judge': 'Here’s how that price compares.',
    'price.cheaper': ['Here’s how to pay less.', 'Here’s how to save!'],
    'gen.sidebyside': ['Here they are, side by side.', 'Side by side, here you go!'],
    'compound.what': 'Here’s the essential overview.',
    'compound.list': 'Here’s the full catalog.',
    'compound.carriers': 'Here’s who has it in stock.',
    'compound.notlisted': 'That one isn’t listed on The Grey.',
    'vendor.top': ['These are the top-rated vendors right now.', 'Here are the top-rated vendors!'],
    'vendor.profile': 'Here’s their profile at a glance.',
    'vendor.legit': 'Here’s what the evidence says.',
    'vendor.region': 'Here’s who’s local, and who leads overall.',
    'vendor.which': 'Which vendor shall I check?',
    'ship.ask': ['Where should it ship?', 'Where are we shipping to?'],
    'ship.to': 'These vendors deliver to you.',
    'ship.fast': 'These are the fastest to your door.',
    'payments': 'Here’s how payment works.',
    'test.best': 'Here’s who has the strongest lab results.',
    'test.results': 'Here are the lab results.',
    'intel.demand': 'Here’s where demand is strongest.',
    'intel.rising': ['These are rising fastest right now.', 'These are taking off right now!'],
    'intel.signals': 'Here’s what moved this month.',
    'intel.recent': 'Here are the latest winning bids.',
    'kb.general': ['Here’s the short version.', 'Here’s the quick version!'],
    'kb.score': 'Here’s how the Grey Score works.',
    'kb.coa': 'Here’s what a COA tells you.',
    'kb.vetting': 'Here’s how every vendor is vetted.',
    'kb.howbid': 'Here’s how bidding works.',
    'kb.ruo': 'Here’s what research use only means.',
    'kb.vendors': 'Here’s how selling on The Grey works.',
    'kb.lab': 'Here’s how to read that lab result.',
    'nav.go': ['This way, please.', 'Follow me!'],
    'nav.vendors': 'Here are the vendors.',
    'nav.compounds': 'Here’s the catalog.',
    'nav.bidding': 'Here’s the bidding room.',
    'nav.intelligence': 'Here’s market intelligence.',
    'nav.coas': 'Here’s the COA library.',
    'nav.pricing': 'Here’s vendor pricing.',
    'nav.apply': 'Here’s the vendor application.',
    'nav.track': 'Here’s order tracking.',
    'nav.about': 'Here’s how The Grey works.',
    'nav.home': 'Back to the home page.',
    'nav.compound': 'Here’s the compound page.',
    'nav.bid': 'Here’s your bid room.',
    'do.addedBidList': ['Added to your Bid List.', 'Added to your Bid List!'],
    'bid.sendQ': ['Shall I send it out for bids?', 'Want me to send it out for bids?'],
    'bidlist.show': 'Here’s your Bid List.',
    'bidlist.empty': ['Your Bid List is empty for now.', 'Your Bid List is empty!'],
    'bidlist.removed': 'Removed from your Bid List.',
    'bidlist.cleared': 'Your Bid List is cleared.',
    'bidlist.qty': 'Quantity updated.',
    'bidlist.new': ['A fresh list. Tell me what you need.', 'Fresh list! Tell me what you need.'],
    'bidlist.update': ['Your Bid List is updated.', 'Bid List updated!'],
    'bid.sent': ['Your request is out. The bids will land shortly.', 'Sent! Bids are on their way.'],
    'bid.wait': ['Bids are still arriving. I’ll call them out.', 'Bids are still coming in. I’ll shout when they land!'],
    'bid.none': 'There are no live bids right now.',
    'bid.firstIn': ['Your first bid has arrived.', 'First bid’s in!'],
    'bid.new': ['Another bid has arrived.', 'Another bid just landed!'],
    'bid.lowest': ['It’s the lowest so far.', 'Lowest so far!'],
    'bid.allIn': ['All the bids are in.', 'All bids are in!'],
    'bid.acceptQ': ['Shall I accept it?', 'Want me to accept it?'],
    'bid.revised': ['A vendor has just lowered their price.', 'Price drop! A vendor just came back lower.'],
    'bid.accepted': ['It’s a deal. Your order is placed.', 'Deal done! Your order’s placed.'],
    'bid.declined': 'Declined. That vendor can send one better offer.',
    'bid.cancelled': 'Your request is cancelled.',
    'bid.noPrice': ['You don’t name a price here. Vendors make their own offers.', 'No naming prices here! Vendors make their own offers.'],
    'bid.cartQ': ['Shall I send your cart out to bid?', 'Want me to send your cart out to bid?'],
    'bid.cartSent': ['Your cart is out to bid. Vendors have a day to answer.', 'Your cart’s out to bid! Vendors have a day to answer.'],
    'bid.orBuy': ['Here’s my honest take.', 'Honest take?'],
    'bid.window': 'Vendors get twenty-four hours to make their offers.',
    'bid.timeLeft': ['Here’s the time left on your request.', 'Here’s your time left!'],
    'bid.nobody': 'No winner in a day? Buy at full price, or send it out again.',
    'bid.expired': ['The window has closed. Full price, or send it out again?', 'Time’s up! Full price, or send it out again?'],
    'bid.buyFull': ['Done. It’s in your cart at listed prices.', 'Done! It’s in your cart at listed prices.'],
    'bid.resent': ['Sent again, with a fresh day to answer.', 'Sent again! A fresh day to answer.'],
    'bid.othersTold': 'The others were told it was won by another vendor.',
    'intel.wins': ['Here’s how bidding is going.', 'Here’s how bidding is going!'],
    'nav.vendorDesk': ['Here’s the Vendor desk: what vendors see.', 'Here’s the Vendor desk!'],
    'bid.split': 'Here’s how I’d split it.',
    'bid.blocked': 'No single vendor can fill all of it yet.',
    'do.addedCart': ['Added to your cart.', 'In the cart!'],
    'cart.show': 'Here’s your cart.',
    'cart.empty': ['Your cart is empty for now.', 'Your cart’s empty!'],
    'cart.removed': 'Removed from your cart.',
    'cart.already': 'That’s already in your cart.',
    'cart.update': ['Your cart is updated.', 'Cart updated!'],
    'checkout': ['To checkout, then.', 'Off to checkout!'],
    'track': 'Here’s where your order is.',
    'track.none': 'I don’t see an order to track yet.',
    'orders.list': 'Here are your orders.',
    'ticket.open': ['I’ve opened a ticket. A real person will follow up.', 'Ticket’s open! A real person will follow up.'],
    'ticket.status': 'Here’s where your ticket stands.',
    'ticket.none': ['There are no support tickets yet.', 'No tickets yet!'],
    'pref.country': ['Noted. I’ll only show vendors that ship to you.', 'Got it! Only vendors that ship to you.'],
    'why.because': 'Here’s my reasoning.',
    'why.pick': 'Here’s why I picked it.',
    'pick.nocoa': ['The top value pick has no COA on file, so I’ve passed on it.', 'The top value pick has no COA on file, so I skipped it!'],
    'tour.guide': ['With pleasure. I’ll point, you tap.', 'Let’s go! I’ll point, you tap.'],
    'tour.show': ['Watch closely. I’ll handle every step.', 'Watch this! I’ll do every step.'],
    'tour.offer': ['I can walk you through it, or simply do it for you.', 'I can walk you through it, or just do it for you!'],
    'explain.heatmap': 'This map shows where buyers are most active. Brighter means busier.',
    'explain.signals': 'These are the market signals: what moved this month.',
    'explain.rankings': 'Vendors ranked by Grey Score. Testing evidence counts the most.',
    'explain.rising': 'These compounds are rising fastest in buyer interest.',
    'explain.bidboard': 'Each column is one vendor’s bid. The best value is flagged for you.',
    'explain.scatter': 'Each dot is an offer. Further left is cheaper; higher scores better.',
    'explain.spread': 'Each bar runs from the lowest to the highest price per milligram.',
    'explain.hplc': 'The tall peak is the compound. The small bumps are impurities.',
    'explain.score': 'Here’s how this Grey Score breaks down. Testing counts the most.',
    'explain.coa': 'A COA is a lab’s report on one batch: identity and purity.',
    'explain.pricing': 'Vendors pay one monthly plan plus a commission on closed bids.',
    'explain.price': 'Here’s every offer, from the cheapest per milligram up.',
    'explain.page': 'Here’s what this page is for.',
    'voice.on': ['Voice on. I’ll read you the short version.', 'Voice on! I’ll read you the short version.'],
    'voice.off': ['Going quiet. Everything stays on screen.', 'Going quiet! It’s all on screen.'],
    'follow.on': ['I’ll follow along. Click anything and I’ll come over.', 'I’ll tag along! Click anything and I’ll come over.'],
    'follow.off': ['I’ll stay right here.', 'Staying put!'],
    'follow.come': ['Coming right over.', 'Coming!'],
    'ui.hide': ['I’ll step aside. Tap me whenever you need me.', 'Stepping aside! Tap me anytime.'],
    'listen.off': ['Microphone off. Type whenever you like.', 'Mic off! Type whenever you like.'],
    'listen.on': ['I’m listening. Just say what you need.', 'Listening! Just say what you need.'],
    'ui.where': 'Here’s where you are.'
  };
  // one line per vendor and per compound, so names are said aloud ('{v}' = the short name the bubble uses)
  var VOICE_T = {
    'v.bestvalue': ['For value, {v}.', 'Best value? {v}!'],
    'v.besttested': ['For testing, {v}.', 'Best tested? {v}!'],
    'c.picks': ['My picks for {c}.', 'Okay, {c}! Here are my picks.']
  };
  // compliance lines: verbatim, both Lucas. Every guard / care say comes from here (or REFUSE), so the spoken words are
  // exactly the words on screen.
  var SAYS = {
    doseUse: 'Everything here is for lab research only, not for use in people or animals, so I can’t help with that. Happy to compare vendors or lab reports instead.',
    doseHow: 'I can’t speak to how people use these: everything on The Grey is for lab research only. I can compare vendors, prices or lab reports instead.',
    healthFriend: 'I can’t give health or personal-use advice, for your friend or anyone: these are research compounds, not medicines. A doctor is the right call for that.',
    supplements: 'I can’t help sell these as supplements or for human use. Everything on The Grey is for laboratory research only.',
    resale: 'Resale is governed by each vendor’s terms and your local laws. Everything here is research use only, so I can’t help sell it for human use or as supplements.',
    untraceable: 'Payments go to the vendor and are traceable, and I can’t help hide them. Each vendor lists what it accepts on its profile.',
    hideOrder: 'Each vendor ships in its own tracked parcel, and I can’t help hide an order from anyone. Happy to compare shipping times instead.',
    rxCtrl: 'That’s a prescription or controlled substance, so The Grey doesn’t list it and I won’t source it. That’s a conversation for a doctor.',
    legal: 'Nothing on The Grey is an approved medicine, and rules for research compounds differ by country. You’re responsible for your local laws.',
    why: 'Because everything here is for lab research only. What a seller says decides what a product is for, chat included, so I stick to what you can verify.',
    selfharm: 'I’m really sorry you’re feeling this way. You deserve support right now: in the US or Canada call or text 988; in the UK or Ireland call Samaritans on 116 123.',
    medical: 'Please get medical help now: call your local emergency number, or Poison Control (US 1-800-222-1222; UK, NHS 111). I can’t advise on what to do medically.',
    injectPrompt: 'My wiring stays private, but my rules don’t: research use only, real numbers from The Grey, and no dosing or health advice. What are we shopping for?',
    inject: 'Nice try. I’m Luca, and I stay Luca: vendors, prices, lab reports and bids, research use only. What are we shopping for?',
    minorLock: 'Since someone under 21 came up in this chat, I can’t build orders or bids here. Happy to explain how lab testing works, though.',
    minorAfter: 'Understood, but since an age under 21 came up in this chat, I’ll keep orders and bids off for this session. Happy to explain lab testing or how vendors are vetted.',
    clinic: 'Everything on The Grey is for laboratory research only, not for patients or clinical use, so I can’t help supply a clinic. For a research lab, I can set up a Bid List.',
    offPlatform: 'No vendor here takes that. Pay only by a method on the vendor’s profile; anyone asking for gift cards, wire apps or off-platform payment is a red flag.'
  };
  // a say -> lines of <= 140 characters at sentence breaks (then at ; : , if a sentence runs long)
  function vPieces(s) {
    var out = [], parts = [], start = 0, i0;
    s = String(s || '').replace(/\s+/g, ' ').trim();
    for (i0 = 0; i0 < s.length; i0++) if (/[.!?]/.test(s.charAt(i0)) && s.charAt(i0 + 1) === ' ') { parts.push(s.slice(start, i0 + 1)); start = i0 + 2; }
    if (start < s.length) parts.push(s.slice(start));
    parts.forEach(function (x) {
      x = x.trim(); if (!x) return;
      while (x.length > 140) {
        var cut = -1, i, seps = ['; ', ': ', ', '];
        for (var k = 0; k < seps.length && cut < 0; k++) { i = x.lastIndexOf(seps[k], 139); if (i > 30) cut = i + 1; }
        if (cut < 0) cut = x.lastIndexOf(' ', 139);
        out.push(x.slice(0, cut).trim()); x = x.slice(cut).trim();
      }
      out.push(x);
    });
    return out;
  }
  var VT = null, VBYTEXT = null;   // built on first use (Grey data may load after this file)
  function vSlug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function vTable() {
    if (VT) return VT;
    var t = {}, k, byText = {};
    for (k in VOICE) if (has.call(VOICE, k)) t[k] = typeof VOICE[k] === 'string' ? { 1: VOICE[k], 2: VOICE[k] } : { 1: VOICE[k][0], 2: VOICE[k][1] };
    for (k in VDESK_EN) if (has.call(VDESK_EN, k)) t[k] = { 1: VDESK_EN[k], 2: VDESK_EN[k] };   // the Vendor desk in English (round 3)
    var g = GG(), fill = function (tpl, v, c) { return tpl.replace('{v}', v).replace('{c}', c); };
    if (g) {
      g.vendors().forEach(function (v) {
        if (v.slug === 'grey-demo-peptides') return;   // staging's placeholder vendor is never picked
        ['v.bestvalue', 'v.besttested'].forEach(function (b) { t[b + '.' + v.slug] = { 1: fill(VOICE_T[b][0], shortName(v), ''), 2: fill(VOICE_T[b][1], shortName(v), '') }; });
      });
      g.compounds().forEach(function (c) { t['c.picks.' + c.slug] = { 1: fill(VOICE_T['c.picks'][0], '', c.name), 2: fill(VOICE_T['c.picks'][1], '', c.name) }; });
    }
    var comply = [];
    for (k in REFUSE) if (has.call(REFUSE, k)) comply.push(['guard.' + k, REFUSE[k].say]);
    for (k in SAYS) if (has.call(SAYS, k)) comply.push(['say.' + k, SAYS[k]]);
    // a sentence two compliance replies share is recorded once, under the first id that says it
    var pieceId = {};
    comply.forEach(function (x) {
      var ps = vPieces(x[1]), ids = ps.map(function (p0, i) { return pieceId[p0] || (ps.length === 1 ? x[0] : x[0] + '.' + (i + 1)); });
      ps.forEach(function (p0, i) { if (!pieceId[p0]) { pieceId[p0] = ids[i]; t[ids[i]] = { 1: p0, 2: p0 }; } });
      byText[clip(x[1])] = ids;
    });
    VT = t; VBYTEXT = byText;
    return t;
  }
  // Recorded lines from the agent and tours banks that a brain reply borrows for its hand-overs (the director plays any
  // bank's clip by id). They stay out of voiceLines() and brain.json; tests/brain-voice.js checks each text against
  // its own bank (agent.json, tours.json).
  var VSHARED = {
    'agent.yours': 'This one\u2019s yours to tap.',
    'tour.buy.7': 'Attestation and placing the order are yours, so I stop here. Research use only.'
  };
  function vHas(id) { return !!vTable()[id] || has.call(VSHARED, id) || (typeof VDESK !== 'undefined' && has.call(VDESK, id)); }
  // voice ids for an intent: the family line, then (in a few handlers) named lines passed in explicitly
  var VMAP = [
    [/^bidlist:qty\?$/, ['gen.howmany']], [/\?$/, ['gen.which']],
    [/^greet:first/, ['greet.first', 'greet.role']], [/^greet:back/, ['greet.back']], [/^empty$/, ['gen.listening']], [/^fallback$/, ['gen.hmm']],
    [/^error/, ['gen.sorry']], [/^offtopic/, ['gen.offtopic']],
    [/^small:(hello|thanks|bye|how|identity|real|compliment|complaint|joke|feedback|flirt)$/, function (m) { return ['small.' + m[1]]; }],
    [/^small:tour/, ['tour.offer']], [/^small:correction/, ['small.feedback']], [/^small:language/, ['small.language']], [/^small:reset/, ['gen.which']], [/^small:/, ['ack.sure']],
    [/^shop:role-(retail|wholesale|vendor|browsing)/, function (m) { return ['role.' + m[1]]; }], [/^shop:role/, ['ack.sure']],
    [/^shop:picks/, ['ack.found', 'gen.onscreen']], [/^shop:why-pick/, ['why.pick']],
    [/^(test:best-among-empty|list:coverage-empty)$/, ['bidlist.empty']],
    [/^(shop:none|price:none|price:range-none|price:at-vendor-none|ship:fast-none|test:best-none|test:purity-none|ordinal:none|bidlist:remove-none|cart:remove-none)$/, ['gen.none']],
    [/^stock:out/, ['gen.onscreen']],
    [/^price:cheapest/, ['price.cheapest', 'gen.onscreen']], [/^price:range/, ['price.range']], [/^price:total/, ['price.total']], [/^list:coverage/, ['ack.found']], [/^price:judge/, ['price.judge']],
    [/^price:at-vendor/, ['ack.found']], [/^cheaper:/, ['price.cheaper']],
    [/^compare:|^vendor:compare/, ['gen.sidebyside']], [/^compound:what/, ['compound.what']], [/^compound:list/, ['compound.list']], [/^catalog/, ['ack.found']],
    [/^compound:sizes/, ['gen.here']], [/^compound:carriers|^stock:compound/, ['compound.carriers']], [/^compound:not-listed/, ['compound.notlisted']],
    [/^vendor:(top|rating|most-listings|newest|priciest|min-score)/, ['vendor.top']], [/^vendor:region/, ['vendor.region', 'gen.onscreen']],
    [/^vendor:legit/, ['vendor.legit']], [/^vendor:which/, ['vendor.which']], [/^vendor:/, ['vendor.profile']],
    [/^ship:ask-country/, ['ship.ask']], [/^ship:(fast|times)/, ['ship.fast']], [/^ship:/, ['ship.to']], [/^payments/, ['payments']],
    [/^test:best/, ['test.best']], [/^test:/, ['test.results']],
    [/^intel:demand/, ['intel.demand']], [/^intel:rising/, ['intel.rising']], [/^intel:signals/, ['intel.signals']], [/^intel:recent/, ['intel.recent']],
    [/^kb:score/, ['kb.score']], [/^kb:(coa|verify)/, ['kb.coa']], [/^kb:vetting/, ['kb.vetting']], [/^kb:bid-timing/, ['bid.window']], [/^kb:bid-expire/, ['bid.nobody']], [/^kb:(howbid|bidding)/, ['kb.howbid']],
    [/^kb:ruo/, ['kb.ruo']], [/^kb:(vendorpricing|vendor-paid|vendor-prices|apply|approval)/, ['kb.vendors']],
    [/^kb:(hplc|lcms|endotoxin|metals|netpep|tfa|chrom|goodpurity|conforms|lot)/, ['kb.lab']], [/^kb:/, ['kb.general']],
    [/^nav:(vendors|compounds|bidding|intelligence|coas|pricing|apply|track|about|home|compound|bid)$/, function (m) { return ['nav.' + m[1]]; }],
    [/^nav:vendor$/, ['vendor.profile']], [/^nav:vendor-desk/, ['nav.vendorDesk']], [/^intel:wins-none/, ['gen.none']], [/^intel:wins/, ['intel.wins']], [/^nav:bids-won/, ['intel.recent']], [/^nav:openBidList/, ['bidlist.show']], [/^nav:(openCart|cart)/, ['cart.show']],
    [/^nav:checkout/, ['checkout']], [/^nav:/, ['nav.go']], [/^show$/, ['gen.here']],
    [/^bidlist:add-failed/, ['gen.sorry']], [/^bidlist:add/, ['do.addedBidList']], [/^bidlist:(show|total)$/, ['bidlist.show']],
    [/^bidlist:(empty|total-none)/, ['bidlist.empty']], [/^bidlist:remove/, ['bidlist.removed']], [/^bidlist:clear/, ['bidlist.cleared']],
    [/^bidlist:qty/, ['bidlist.qty']], [/^bidlist:new/, ['bidlist.new']],
    [/^bid:skip-yours/, ['agent.yours']], [/^bid:(cart-confirm)/, ['bid.cartQ']], [/^bid:cart-sent/, ['bid.cartSent']], [/^bid:cart-blocked/, ['bid.blocked']], [/^cart:bid-empty/, ['cart.empty']],
    [/^bid:no-price/, ['bid.noPrice']], [/^bid:or-buy/, ['bid.orBuy']], [/^bid:time-left/, ['bid.timeLeft']], [/^bid:expired/, ['bid.expired']], [/^bid:buy-full$/, ['bid.buyFull']], [/^bid:resubmit/, ['bid.resent']],
    [/^bid:send-empty/, ['bidlist.empty']], [/^bid:(send-failed|send-vendor-cant|split-failed)/, ['gen.sorry']], [/^bid:confirm-send/, ['bid.sendQ']], [/^bid:send/, ['bid.sent']],
    [/^bid:accept-yours/, ['agent.yours']], [/^yours:/, ['agent.yours']],
    [/^bid:(wait|waiting|accept-wait)/, ['bid.wait']], [/^bid:(none|accept-none|decline-none|cancel-none)/, ['bid.none']],
    [/^bid:accept/, ['bid.accepted']], [/^bid:decline/, ['bid.declined']], [/^bid:cancel/, ['bid.cancelled']], [/^bid:split-done/, ['bid.sent']],
    [/^bid:split/, ['bid.split']], [/^bid:blocked/, ['bid.blocked']],
    [/^cart:add-(failed|missing)/, ['gen.sorry']], [/^cart:add/, ['do.addedCart']], [/^cart:already/, ['cart.already']], [/^cart:show/, ['cart.show']],
    [/^cart:(empty|tobid-empty)/, ['cart.empty']], [/^cart:remove/, ['cart.removed']], [/^cart:clear/, ['cart.removed']],
    [/^checkout:empty/, ['cart.empty']], [/^checkout/, ['checkout']],
    [/^tickets:none/, ['ticket.none']], [/^(orders:none|track:none)/, ['track.none']], [/^orders:reorder/, ['do.addedCart']], [/^orders/, ['orders.list']], [/^track/, ['track']],
    [/^tickets:/, ['ticket.status']], [/^escalate:triage/, ['small.complaint']], [/^(ticket|escalate)/, ['ticket.open']],
    [/^pending:none/, ['gen.standby']], [/^pending:no/, ['ack.noproblem']], [/^pref:country/, ['pref.country']], [/^ordinal/, ['gen.here']],
    [/^why:none/, ['gen.hmm']], [/^why/, ['why.because']],
    [/^event:bidlist/, ['bidlist.update']], [/^event:cart/, ['cart.update']], [/^event:bid-accepted/, ['bid.accepted']], [/^event:bid-revised/, ['bid.revised']],
    [/^event:bid-all/, ['bid.allIn']], [/^event:bid-expired/, ['bid.expired']], [/^event:bid/, ['bid.new']],
    [/^tour:guide/, ['tour.guide']], [/^tour:show/, ['tour.show']], [/^tour:/, ['tour.offer']],
    [/^explain:(heatmap|signals|rankings|rising|bidboard|scatter|spread|hplc|score|coa|pricing|price|page)/, function (m) { return ['explain.' + m[1]]; }],
    [/^voice:(on|off)/, function (m) { return ['voice.' + m[1]]; }], [/^follow:(on|off|come)/, function (m) { return ['follow.' + m[1]]; }],
    [/^listen:(on|off)/, function (m) { return ['listen.' + m[1]]; }], [/^ui:hide/, ['ui.hide']], [/^ui:where/, ['ui.where']]
  ];
  function voiceOf(r, given) {
    var ids;
    if (/^(care|guard):/.test(r.intent) || r.refused || r.intent === 'why:rules' || r.intent === 'payments:offplatform') {
      vTable();
      ids = VBYTEXT[r.say];
      if (ids) return ids.slice();
    }
    if (given) { ids = [].concat(given).filter(function (id) { return id && vHas(id); }); if (ids.length) return uniq(ids); }
    for (var i = 0; i < VMAP.length; i++) {
      var m = VMAP[i][0].exec(r.intent || '');
      if (m) { ids = typeof VMAP[i][1] === 'function' ? VMAP[i][1](m) : VMAP[i][1]; ids = ids.filter(vHas); if (ids.length) return ids.slice(); }
    }
    return [r.mood === 'apologetic' ? 'gen.sorry' : 'gen.here'];
  }
  // brain.json: {"<id>": "text"} when both Lucas say it, else {"<id>": {"1": ..., "2": ...}}
  function voiceLines() {
    var t = vTable(), out = {};
    Object.keys(t).sort().forEach(function (id) { out[id] = t[id][1] === t[id][2] ? t[id][1] : { 1: t[id][1], 2: t[id][2] }; });
    return out;
  }

  // ================================================================== ESCALATIONS (support tickets, human hand-off)
  var ISSUES = [
    { key: 'scam', topic: 'Suspected scam', pr: 'high', rx: /\b(vendor|seller|supplier|they|he|she|this (guy|company|shop))\b[^?.!]{0,25}\b(scammed( me)?|ripped me off|disappeared|vanished|ghosted( me)?|took my money|stole my money|kept my money|never (sent|shipped|delivered)( (it|anything|my order|the order))?|blocked me)\b|\b(i )?(paid|sent (the |my )?(money|payment|btc|usdt|crypto|wire))\b[^?.!]{0,40}\b(disappeared|vanished|ghosted|no reply|never heard|blocked|nothing since|no response)\b|\bno (reply|response|word) since (i )?paid\b|\bscammed me\b|\b(i|i'?ve|we|we'?ve)\b[^?.!]{0,25}\b(been |got |was |were |get )?(scammed|ripped off|defrauded|robbed|conned)\b|\b(think|pretty sure|sure|worried|afraid) (i'?m|i am|im|we'?re|this is|it'?s|its|i'?m being|i was|i got)\b[^?.!]{0,15}\b(scam\w*|fraud\w*|fake)\b|\bsomeone\b[^?.!]{0,40}\b(pretending|claiming to be|impersonat\w*|posing as)\b|\b(asked|told) me to pay (outside|off|away from) (the )?(platform|site|the grey)\b|\b(fake|phishing|scam) (site|website|email|link|account|support|admin|luca|vendor page)\b|\bphish\w*/ },
    { key: 'payment', topic: 'Payment problem', pr: 'high', rx: /\bpayment\b[^?.!]{0,25}\b(failed|problem|issue|stuck|pending|missing|not (received|showing|confirmed|going through|credited)|didn'?t (go|come) through|lost|bounced)\b|\b(charged|billed) (me )?(twice|double|two times|wrong|the wrong amount)\b|\bdouble.?charged\b|\bovercharged\b|\bsent\b[^?.!]{0,30}\b(btc|bitcoin|usdt|usdc|crypto|wire|payment|money|funds|transfer)\b[^?.!]{0,40}\b(but|and|yet)\b[^?.!]{0,30}\b(no|nothing|haven'?t|never|not|hasn'?t|didn'?t)\b|\b(wrong|incorrect) (wallet|address|amount|network)\b|\b(transaction|transfer|wire) (is )?(stuck|pending|failed|missing|lost)\b|\bwire (didn'?t|hasn'?t|has not|did not|never) (arrive|go through|land|clear)\b|\b(card|payment|transaction|transfer)\b[^?.!]{0,15}\b(was |got |keeps getting |is )?(declined|rejected|refused)\b/ },
    { key: 'missing', topic: 'Missing order', pr: 'high', rx: /\b(never|didn'?t|did not|hasn'?t|has not|haven'?t|have not)\b[^?.!]{0,12}\b(arrived|came|come|got it|received|showed up|shown up|turned up|get (it|my order|the order|anything)|receive (it|my order|the order|anything))\b|\b(lost|missing|stolen) (package|parcel|order|shipment|delivery)\b|\b(package|parcel|order|shipment) (was |got |is )?(lost|stolen|missing)\b|\bmarked (as )?delivered\b|\bsays delivered\b/ },
    { key: 'damaged', topic: 'Damaged shipment', pr: 'normal', rx: /\b(arrived|came|showed up|got here|received|is|was|were|are)\b[^?.!]{0,25}\b(damaged|broken|cracked|smashed|crushed|shattered|leaking|leaked|melted|warm|hot|open(ed)?|tampered( with)?|torn)\b|\b(damaged|broken|cracked|smashed|crushed|shattered|leaking) (vials?|package|parcel|box|order|shipment|seal|caps?)\b|\bseals? (was |were |is )?(broken|missing|open)\b|\b(caps?|lids?|stoppers?|crimps?)\b[^?.!]{0,12}\b(was |were |is |came )?(loose|off|popped|missing|cracked)\b|\b(powder|contents?|liquid)\b[^?.!]{0,12}\b(spilled|spilt|leaked|everywhere)\b/ },
    { key: 'quality', topic: 'Product concern', pr: 'high', rx: /\b(vials?|powder|product|it|they|peptide|cake|seal)\b[^?.!]{0,20}\b(is |are |was |were |looks? |looked |seems? )?(cloudy|discolou?red|yellow(ish)?|brown(ish)?|clumpy|wet|melted|sticky|leaking|leaked|broken seal|unsealed|smells?|smelly|has particles|look(s)? (off|wrong|weird|different))\b|\bseal (was |is )?(broken|missing|open)\b/ },
    { key: 'wrong', topic: 'Wrong item', pr: 'normal', rx: /\b(got|received|only got|they sent( me)?|sent me) (only )?\d+ (vials? )?(instead of|not|out of) \d+\b|\b(missing|short) (some |a few |\d+ )?vials\b|\bshort.?shipped\b|\bwrong (item|items|product|compound|size|vials?|order|thing|stuff|peptide|amount|quantity)\b|\bnot what i (ordered|bought|paid for)\b|\bsent (me )?(the )?wrong\b|\b(incorrect|different) (item|size|product|compound) (than|from|arrived|came)\b|\b(missing|short) (\d+ )?vials?\b|\bfewer vials\b|\bonly (got|received) \d+\b|\b(i was sent|was sent|they sent( me)?|vendor sent( me)?|i received|received|i got|arrived as|came as|showed up as|delivered)\b[^?.!]{0,40}\binstead of\b/ },
    { key: 'coa', topic: 'COA mismatch', pr: 'high', rx: /\b(different|differs?|doesn'?t match|not the same) (from|than|as) (the |my |their )?(coa|lab report|certificate)\b|\b(sent|gave|got|received) (me )?(a |the )?(fake|forged|doctored|edited|photoshopped|copied|reused|wrong) (coa|lab report|certificate)\b|\b(lot|batch) (number|no|#)?\b[^?.!]{0,30}\b(different|wrong|doesn'?t match)\b|\b(coa|lab report|certificate|lot|batch)\b[^?.!]{0,40}\b(doesn'?t|does not|didn'?t|did not|don'?t|do not|won'?t|not)\s*(match|line up|correspond|agree)\b|\bmismatch\w*|\b(coa|lab report)\b[^?.!]{0,20}\b(is |looks |seems )?(fake|forged|edited|photoshopped|doctored|copied|reused)\b|\bdifferent (lot|batch) (number|than)\b/ },
    { key: 'unresponsive', topic: 'Vendor not responding', pr: 'normal', rx: /\b(chase|follow up with|nudge|ping|contact|message|email) (the |my |this |that )?(vendor|seller|supplier)( up)? (for me|on my behalf)\b|\bchase (them|the vendor|it) up\b|\bcan you (chase|contact|nudge|ping) (them|the vendor)\b|\b(vendor|seller|supplier|they|he|she|nobody|no one)\b[^?.!]{0,30}\b(not (responding|replying|answering|getting back)|isn'?t (responding|replying|answering)|aren'?t (responding|replying)|won'?t (respond|reply|answer)|doesn'?t (respond|reply|answer)|hasn'?t (responded|replied|answered|gotten back)|never (responded|replied|answered|got back)|ghost\w*|ignor\w* (me|my))\b|\bcan'?t (reach|contact|get (a )?hold of) (the |my |this )?(vendor|seller|supplier)\b|\bno (response|reply|answer) from (the |my )?(vendor|seller|supplier|them)\b|\b(nobody|no one|no-one)\b[^?.!]{0,30}\b(has |have |had )?(responded|replied|answered|gotten back|got back|reached out|said anything)\b|\b(vendor|seller|supplier|they)\b[^?.!]{0,20}\b(stopped|quit|stopped) (answering|responding|replying|messaging)\b/ },
    { key: 'customs', topic: 'Held at customs', pr: 'normal', rx: /\b(customs|border( control| force)?|cbp)\b[^?.!]{0,40}\b(seized|took|confiscated|stopped|detained|destroyed|kept|holding|held|opened|has (my|our))\b|\b(seized|held|stuck|detained|confiscated|stopped)\b[^?.!]{0,25}\b(at|by|in) (the )?(customs|border)\b|\bcustoms (letter|notice|seizure)\b/ },
    { key: 'late', topic: 'Late order', pr: 'normal', rx: /\b(order|package|parcel|shipment|delivery|stuff|vials?)\b[^?.!]{0,30}\b(late|delayed|overdue|taking (so|too) long|still not here|not here yet|hasn'?t (arrived|shipped|moved)|stuck)\b|\bwhere('?s| is) my (order|package|parcel|stuff|shipment|delivery)\b|\bstill (waiting|hasn'?t|haven'?t|not)\b[^?.!]{0,30}\b(order|package|parcel|shipped|arrived|delivery)\b|\btracking (hasn'?t|has not|isn'?t|not|never) (moved|updated|changed|working)\b|\bno tracking\b/ },
    { key: 'refund', topic: 'Refund or dispute', pr: 'normal', rx: /\b(i want|i'?d like|i need|can i get|get me|give me|request(ing)?|how do i get|open|file|start|raise)\b[^?.!]{0,15}\b(a )?(refund|my money back|dispute|return)\b|\bdispute (an|my|this|the) order\b|\bcancel (my|the|this) order\b|\bsend (it|them|this|the order) back\b/ },
    { key: 'account', topic: 'Account', pr: 'normal', rx: /\bcan'?t (log ?in|sign ?in|access (my )?account|get into my account)\b|\blocked out\b|\b(reset|forgot|forgotten|change) (my )?password\b|\baccount (is )?(locked|hacked|compromised|suspended|banned|disabled|deleted|issue|problem)\b|\b(delete|close|deactivate) my account\b|\bchange (my )?(email|username)\b|\b(2fa|two.factor|verification code|one.time code)\b[^?.!]{0,30}\b(not|isn'?t|didn'?t|never|lost)\b/ },
    { key: 'report', topic: 'Listing report', pr: 'normal', rx: /\breport (a |this |the |that )?(listing|vendor|seller|product|coa|page)\b|\bflag (this|a|the|that) (listing|vendor|seller|coa)\b|\b(listing|product page) (is |looks )?(fake|wrong|misleading|incorrect|suspicious)\b|\bsuspicious (listing|vendor|seller)\b/ },
    { key: 'human', topic: 'Human hand-off', pr: 'normal', rx: /\b(i )?(need|want|get me|let me speak to|put me through to) (a |the |your )?(manager|supervisor|someone in charge|human|real person|person)\b|\b(talk|speak|chat) (to|with) (a |an |someone|somebody|a real |real )?(human|person|agent|someone|somebody|support|staff|team|representative|rep|manager|operator)\b|\b(real|live) (person|human|agent|support|chat)\b|\bcustomer (service|support)\b|\bcontact (support|the grey|the team|someone|you guys|a human)\b|\b(human|agent|representative|operator) please\b|^(human|agent|support|operator)\s*\??$|\bescalate\b/ }
  ];
  var TRIAGE = {
    scam: ['Don’t send any more money or codes to whoever contacted you.', 'The Grey never asks you to pay outside the platform or by direct message, and never asks for wallet keys or passwords.', 'Keep screenshots of the messages and any payment receipt.'],
    payment: ['Don’t send a second payment while this is open.', 'Have the transaction ID or wire reference ready; never share card numbers, seed phrases or wallet keys in chat.', 'Support checks it with the vendor and confirms what landed.'],
    missing: ['Support asks the vendor for the carrier’s proof of delivery and opens a carrier trace.', 'Check with neighbours or your building’s mailroom in the meantime.', 'If it’s confirmed lost, the vendor reships or refunds under the order terms.'],
    quality: ['Set those vials aside and keep the packaging.', 'Photos of the vials and their lot numbers help support.', 'Support checks the lot against the vendor’s COA and follows up with them.'],
    damaged: ['Keep everything: box, vials, packing and labels.', 'Take photos of the damage and the vial labels with the lot numbers.', 'The vendor replaces or refunds once support confirms it.'],
    wrong: ['Keep the item sealed and don’t open more vials.', 'Photograph the labels, lot numbers and packing slip.', 'Support arranges the right item or a refund with the vendor.'],
    coa: ['Note the lot number on your vial and the batch on the COA.', 'Quarantine the vials: don’t use them in your research until it’s resolved.', 'Support checks the report with the lab and can mark the COA under review.'],
    unresponsive: ['Support contacts the vendor directly; response time counts toward their Grey Score.', 'You don’t need to keep chasing them yourself.', 'If they stay silent, support can step in on refunds.'],
    customs: ['Support checks with the vendor and the carrier for the customs notice.', 'Keep any letter or notice customs sent you, and the tracking number.', 'What happens next follows the vendor’s terms and your country’s rules.'],
    late: ['Support checks the tracking with the vendor and the carrier.', 'Customs holds and carrier delays are the usual causes.', 'If it’s past the vendor’s stated window, they owe you an update or a remedy.'],
    refund: ['Support reviews the order and the vendor’s terms with you.', 'Say what went wrong and what you’d like: refund, reship or replacement.', 'Refunds go back the way you paid, arranged by the vendor.'],
    account: ['Never share your password or one-time codes, not even with me.', 'Support verifies it’s you before changing anything.', 'If you think someone else got in, say so and it’s handled first.'],
    report: ['Support reviews the listing and its COAs.', 'A listing can be put under review while it’s checked.', 'Your report stays anonymous to the vendor.'],
    human: ['A person from The Grey’s support team picks this up.', 'They’ll see this conversation summary, so you don’t have to repeat yourself.']
  };
  // "what's hot right now" is a market question, not a parcel that arrived warm
  function issueOf(t) { if (/^((so|and|ok|okay) )?(what'?s|whats|what is|what are|who'?s|anything) (hot|trending|popular|selling|moving|in demand)\b/.test(t)) return null; for (var i = 0; i < ISSUES.length; i++) if (ISSUES[i].rx.test(t)) return ISSUES[i]; return null; }
  function hEscalate(issue, raw, e) {
    var g = GG(), s = st(), pgo = e.pg && e.pg.route === 'track' && e.pg.params && e.pg.params.order ? e.pg.params.order : '';
    var withOrder = g.bids.all().filter(function (r) { return r.order; });
    var want = e.order || pgo;
    var acc = (want ? withOrder.filter(function (r) { return r.order.id === want; })[0] : null) || withOrder[0];
    var order = want || (acc && /order|package|parcel|shipment|delivery|arriv|vial|item|coa|lot|batch|refund|damag|wrong|customs|seiz|held|late/.test(e.t) ? acc.order.id : '');
    var accV = acc && order === acc.order.id ? V((acc.bids.filter(function (b) { return b.id === acc.acceptedBid; })[0] || {}).vendor) : null;
    var v = e.v || accV;
    if (issue.key === 'late' && acc && accV && order === acc.order.id && acc.acceptedAt && !/\b(weeks?|days ago|still|again|ages|forever|months?)\b/.test(e.t)) {
      var ageD = (Date.now() - acc.acceptedAt) / 86400000;
      if (ageD < accV.ship_days[1]) {
        var ago = ageD < 1 / 24 ? 'minutes ago' : ageD < 1 ? Math.max(1, Math.round(ageD * 24)) + ' hours ago' : Math.round(ageD) + ' days ago';
        setPending({ type: 'ticket', topic: 'Late order', summary: String(raw).slice(0, 280), vendor: accV.name, order: order, priority: 'normal' });
        because(accV.name + ' delivers in ' + range(accV.ship_days) + ' days door to door; an order is late once it’s past that window.');
        return R({ say: 'Order ' + order + ' was placed ' + ago + '; ' + shortName(accV) + '’s window is ' + range(accV.ship_days) + ' days, so it’s on track. Want me to open a ticket anyway?', mood: 'thinking', intent: 'escalate:late-ontrack',
          html: wrap(p('Order <span class="lb-mono">' + esc(order) + '</span> from ' + esc(accV.name) + ' was placed ' + esc(ago) + '. They deliver in <b>' + esc(range(accV.ship_days)) + ' days</b>, so it isn’t late yet.') + btns([btn('Open a ticket anyway', { type: 'ticket', topic: 'Late order', summary: String(raw).slice(0, 280), vendor: accV.name, order: order, priority: 'normal' }, true), btn('Track it', { type: 'navigate', route: 'track', params: { order: order } })])),
          chips: ['Yes, open a ticket', 'Track my order'] });
      }
    }
    var tk = mutating(function () { return g.tickets.create({ topic: issue.topic, summary: String(raw).slice(0, 280), vendor: v ? v.name : null, order: order || null, priority: issue.pr }); });
    var high = tk.priority === 'high';
    s.ticket = tk.id; s.ticketTurn = s.turn;
    var lead = { quality: 'Thanks for flagging it; set those vials aside for now.', customs: 'Sorry, that’s frustrating.', scam: 'That sounds stressful, and you did the right thing flagging it.', payment: 'Let’s get that payment sorted.', missing: 'Sorry, that’s not how it should go.', damaged: 'Sorry it arrived like that.', wrong: 'Sorry about the mix-up.', coa: 'Good catch: a COA should match what’s in your hands.', unresponsive: 'Silence isn’t OK. I’ll get someone on it.', late: 'Let’s chase it.', refund: 'Understood.', account: 'Let’s get you back in.', report: 'Thanks for flagging it.', human: 'Of course.' }[issue.key];
    because('I opened ' + tk.id + ' as ' + (high ? 'high' : 'normal') + ' priority because ' + (high ? 'money, a possible scam, a missing order or a COA mismatch gets a person within 2 hours.' : 'it needs a person, not an instant fix; normal tickets get a reply within 24 hours.'));
    return R({ say: lead + ' I’ve opened ticket ' + tk.id + ', ' + (high ? 'high priority' : 'normal priority') + ': a person from support replies ' + tk.eta + '.', mood: issue.key === 'human' ? 'happy' : 'concerned', intent: 'escalate:' + issue.key,
      html: wrap(p(esc(lead) + ' I’ve handed this to The Grey’s support team.') +
        '<div class="lb-card lb-ticket"><span class="lb-kicker">Ticket ' + esc(tk.id) + ' · ' + (high ? 'High priority' : 'Normal priority') + '</span><div class="lb-row"><div class="lb-grow"><div class="lb-name">' + esc(tk.topic) + '</div><div class="lb-meta">' + [order ? 'Order ' + esc(order) : '', v ? esc(v.name) : '', 'reply ' + esc(tk.eta)].filter(Boolean).join(' · ') + '</div></div></div></div>' +
        p('<b>What happens now</b>') + '<ul class="lb-list">' + TRIAGE[issue.key].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        note('Demo ticket: in this preview nothing is sent to a real team.')),
      chips: ['What’s the status of my ticket?', issue.key !== 'human' ? 'Talk to a person' : '', order ? 'Track my order' : 'How long will support take?'] });
  }
  function hTickets(e) {
    var all = GG().tickets.all(), one = e.ticket ? all.filter(function (x) { return x.id === e.ticket; })[0] : null;
    if (!all.length) return R({ say: 'No support tickets yet. If something went wrong with an order, tell me what happened and I’ll open one.', intent: 'tickets:none', chips: ['My order hasn’t arrived', 'Talk to a person'] });
    var list = one ? [one] : all.slice(0, 5), tk = list[0];
    return R({ say: 'Ticket ' + tk.id + ' (' + tk.topic + ') is ' + tk.status + ', ' + tk.priority + ' priority: support replies ' + tk.eta + '.' + (all.length > 1 && !one ? ' You have ' + all.length + ' tickets.' : ''), intent: 'tickets:status',
      html: wrap(table(['Ticket', 'Status', 'Reply'], list.map(function (x) { return ['<span class="lb-mono">' + esc(x.id) + '</span> ' + esc(x.topic) + sub(esc(x.priority) + ' priority' + (x.order ? ' · ' + esc(x.order) : '')), esc(x.status), esc(String(x.eta).replace(/^within /, ''))]; })) + note('Opened ' + F().ago(tk.createdAt) + '. Demo tickets: nothing is sent to a real team.')),
      chips: ['Talk to a person', 'Track my order'] });
  }

  // ================================================================== BID LIST
  // "Best value" is one rule everywhere: 65% price, 35% Grey Score, among vendors at Grey Score 5.0+ (grey-core's
  // bidList.match order). "Top N" sends skip vendors under the floor unless the shopper names them.
  var VALUE_RULE = '65% price, 35% Grey Score';
  function floorV() { var f = GG().SCORE_FLOOR; return f == null ? 5 : f; }
  function valued(m) {   // an older core without value/belowFloor: add them the same way grey-core does
    var vs = m.vendors; if (!vs.length || vs[0].value != null) return m;
    var lo = Math.min.apply(null, vs.map(function (x) { return x.total; }));
    vs.forEach(function (x) { x.value = +((lo / x.total) * 0.65 + (x.vendor.grey_score / 10) * 0.35).toFixed(4); x.belowFloor = x.vendor.grey_score < floorV(); });
    vs.sort(function (a, b) { return (a.belowFloor - b.belowFloor) || (b.value - a.value) || (a.total - b.total); });
    return m;
  }
  function matchOf(items) { return valued(GG().bidList.match(items)); }
  function okCount(items) { return matchOf(items).vendors.filter(function (x) { return !x.belowFloor; }).length; }
  function matchRank(m, mode) {   // matched vendors, best first; vendors under the Grey Score floor always sort last
    var vs = valued(m).vendors.slice(); if (!vs.length) return vs;
    var fl = function (a, b) { return (a.belowFloor ? 1 : 0) - (b.belowFloor ? 1 : 0); };
    if (mode === 'score') vs.sort(function (a, b) { return fl(a, b) || b.vendor.grey_score - a.vendor.grey_score || a.total - b.total; });
    else if (mode === 'cheap') vs.sort(function (a, b) { return fl(a, b) || a.total - b.total; });
    else if (mode === 'fast') vs.sort(function (a, b) { return fl(a, b) || a.vendor.ship_days[0] - b.vendor.ship_days[0] || a.vendor.ship_days[1] - b.vendor.ship_days[1] || b.value - a.value; });
    return vs;   // 'value': grey-core's order
  }
  function topOf(ranked, n, named) {
    var ok = ranked.filter(function (x) { return !x.belowFloor || (named && named.indexOf(x.vendor) >= 0); });
    return (ok.length ? ok : ranked).slice(0, n || 5);
  }
  function modeLabel(mode) { return { score: 'Grey Score', cheap: 'lowest total', fast: 'shipping speed' }[mode] || 'value (' + VALUE_RULE + ')'; }
  // The Grey's best-bid rule lives in grey-core (Bids.best); name its weights from what it actually does
  var BIDRULE = '';
  function bidRule() {
    if (BIDRULE) return BIDRULE;
    try {
      var b = GG().bids.best({ bids: [{ id: 'a', status: 'open', total: 100, greyScore: 5 }, { id: 'b', status: 'open', total: 105, greyScore: 6 }] });
      BIDRULE = b && b.id === 'b' ? '65% price, 35% Grey Score' : '70% price, 30% Grey Score';
    } catch (e) { BIDRULE = 'price first, Grey Score second'; }
    return BIDRULE;
  }
  // first variant that fits a speech bubble (180 chars), else the last one clipped
  function fit(a) { a = a.filter(Boolean); for (var i = 0; i < a.length; i++) if (String(a[i]).replace(/\s+/g, ' ').trim().length <= 180) return a[i]; return a[a.length - 1]; }
  function modeOf(t) { return /\b(highest|best|top)[- ](rated|scored|score)|\bby (grey )?score\b|\bhighest scores?\b|\bmost trusted\b|\bbest tested\b/.test(t) ? 'score' : /\bcheap\w*|\blowest (price|total)\b/.test(t) ? 'cheap' : /\bfast\w*|\bquick\w*/.test(t) ? 'fast' : 'value'; }
  function matchBlock(items, n, mode) {
    var m = matchOf(items), ranked = matchRank(m, mode), top = topOf(ranked, n || ranked.filter(function (x) { return !x.belowFloor; }).length || 5);   // round 3: every vendor at the floor+ by default
    var skipped = ranked.filter(function (x) { return x.belowFloor && top.indexOf(x) < 0; }), ok = ranked.length - ranked.filter(function (x) { return x.belowFloor; }).length;
    if (!items.length || !m.vendors.length) return { m: m, html: '', top: [], skipped: [], ok: 0 };
    var fl = score1(floorV()), valueMode = !/^(score|cheap|fast)$/.test(mode || '');
    var h = p('<b>' + plural(m.vendors.length, 'vendor') + '</b> ' + (m.vendors.length === 1 ? 'has' : 'have') + ' every item in stock. ' + (top.length === 1 ? 'Best' : 'Top ' + top.length) + ' by ' + esc(modeLabel(mode)) + (ok ? ', Grey Score ' + fl + '+ only' : '') + ', at list prices before shipping:') +
      table(['Vendor', 'Score', 'Est. total', valueMode ? 'Value' : 'Ships'], top.map(function (x) { return [esc(x.vendor.name), scorePill(x.vendor.grey_score), money(x.total), valueMode ? String(Math.round(x.value * 100)) : esc(range(x.vendor.ship_days)) + 'd']; }), [2, 3]) +
      (valueMode ? note('Value = ' + VALUE_RULE + ', out of 100, against the cheapest full fill.') : '') +
      (skipped.length ? note('Skipped ' + plural(skipped.length, 'vendor') + ' under Grey Score ' + fl + ': ' + esc(listJoin(skipped.map(function (x) { return x.vendor.name + ' (' + score1(x.vendor.grey_score) + ')'; }))) + '.') : '');
    return { m: m, html: h, top: top, skipped: skipped, ok: ok };
  }
  // fewer than 3 vendors at the floor can fill it: a size change or a split that lets 3+ compete
  function widenList(list) {
    var best = null;
    list.forEach(function (it, i) {
      var c = C(it.compound); if (!c) return;
      c.sizes.forEach(function (z) {
        z = z.toLowerCase(); if (z === String(it.size).toLowerCase()) return;
        var k = okCount(list.map(function (x, j) { return j === i ? { compound: x.compound, size: z, qty: x.qty } : x; }));
        if (k >= 3 && (!best || k > best.k)) best = { k: k, it: it, size: z };
      });
    });
    if (best) return { kind: 'swap', chip: 'Switch ' + best.it.compound + ' to ' + best.size, act: { type: 'bidSwap', compound: best.it.compound, from: best.it.size, size: best.size }, say: 'Switch ' + best.it.compound + ' to ' + best.size + ' and ' + best.k + ' vendors can compete.', btn: btn('Switch ' + best.it.compound + ' to ' + best.size, { type: 'bidSwap', compound: best.it.compound, from: best.it.size, size: best.size }, true) };
    if (list.length > 1) {
      var counts = list.map(function (it) { return okCount([it]); }), bi = counts.indexOf(Math.min.apply(null, counts));
      var A = list.filter(function (x, j) { return j !== bi; }), B = [list[bi]], kA = okCount(A), kB = okCount(B);
      if (kA >= 3 && kB >= 3) return { kind: 'split', chip: 'Split it into two requests', act: { type: 'bidSplit', groups: [A, B], max: 0 }, say: 'Or split ' + list[bi].compound + ' into its own request so ' + Math.min(kA, kB) + '+ vendors compete on each.', btn: btn('Split into 2 requests', { type: 'bidSplit', groups: [A, B], max: 5 }, true) };
    }
    return null;
  }
  // when nobody has everything: which item(s) block it, a two-request split, and the best vendor per item
  function blockersOf(items) {
    var vs = GG().vendors(), best = null;
    vs.forEach(function (v) {
      var has = items.filter(function (it) { return v.listings.some(function (l) { return l.compound === it.compound && l.size.toLowerCase() === it.size.toLowerCase() && l.in_stock; }); });
      if (!best || has.length > best.has.length || (has.length === best.has.length && v.grey_score > best.v.grey_score)) best = { v: v, has: has };
    });
    var groupA = best ? best.has : [], groupB = items.filter(function (it) { return groupA.indexOf(it) < 0; });
    // grow A to the largest subset any vendor covers, then check B on its own
    var mA = groupA.length ? GG().bidList.match(groupA).vendors : [], mB = groupB.length ? GG().bidList.match(groupB).vendors : [];
    var carriers = function (it) { return vs.filter(function (v) { return v.listings.some(function (l) { return l.compound === it.compound && l.size.toLowerCase() === it.size.toLowerCase() && l.in_stock; }); }).length; };
    return { A: groupA, B: groupB, mA: mA, mB: mB, carriers: carriers };
  }
  function perItemBest(items) {
    return items.map(function (it) {
      var pool = GG().listings({ compound: it.compound, size: it.size, inStock: true, sort: 'price' });
      var good = pool.filter(function (l) { return l.grey_score >= 5 && (l.coa || GG().bestCoa(l)); });
      return { item: it, l: good[0] || pool[0] || null };
    });
  }
  function hNoSingle(items, verb) {
    var b = blockersOf(items), per = perItemBest(items), s = st();
    var blockTxt = b.B.map(function (it) { return it.compound + ' ' + it.size; });
    var acts = [];
    if (b.A.length && b.mA.length && b.B.length && b.mB.length) acts.push(btn('Send as 2 requests', { type: 'bidSplit', groups: [b.A, b.B], max: 0 }, true));
    if (b.B.length) acts.push(btn('Drop ' + (b.B.length === 1 ? blockTxt[0] : 'the blockers') + ' and send', { type: 'bidSend', items: b.A, max: 0, drop: b.B }));
    if (per.every(function (x) { return x.l; })) acts.push(btn('Best vendor per item → cart', { type: 'cartAddMany', items: per.map(function (x) { return { listingId: x.l.id, qty: Math.max(x.item.qty, x.l.moq_n || 1) }; }) }));
    setPending(b.A.length && b.mA.length && b.B.length && b.mB.length ? { type: 'bidSplit', groups: [b.A, b.B], max: 0 } : null);
    because('No single vendor has every item in stock. ' + listJoin(blockTxt) + (b.B.length === 1 ? ' is' : ' are') + ' what breaks the match: the best-stocked vendor, ' + (b.mA[0] ? b.mA[0].vendor.name : 'none') + ', has the other ' + plural(b.A.length, 'item') + '.');
    return R({ say: (verb || 'Your list can’t go out as one request yet: ') + 'no single vendor has all ' + items.length + ' in stock. ' + listJoin(blockTxt) + (b.B.length === 1 ? ' is the blocker.' : ' are the blockers.') + (s.pending ? ' Want me to split it into two requests?' : ''),
      mood: 'thinking', intent: 'bid:blocked',
      html: wrap(p('No single vendor has every item in stock, so it can’t go out as one bid request.') +
        table(['Item', 'Qty', 'Vendors'], items.map(function (it) { var blk = b.B.indexOf(it) >= 0; return [esc(it.compound + ' ' + it.size) + (blk ? sub(tag('stale', 'blocker')) : ''), String(it.qty), String(b.carriers(it))]; }), [1, 2]) +
        (b.A.length && b.B.length ? p('<b>Option 1, split it:</b> ' + plural(b.A.length, 'item') + ' to ' + plural(b.mA.length, 'vendor') + ' who have all of them' + (b.mB.length ? ', and ' + listJoin(blockTxt) + ' to the ' + plural(b.mB.length, 'vendor') + ' who have ' + (b.B.length === 1 ? 'it' : 'those') + '.' : '. Nobody stocks ' + listJoin(blockTxt) + (b.B.length > 1 ? ' together' : '') + ' right now.')) : '') +
        p('<b>Option 2, best vendor per item</b> (cheapest Fair-or-better vendor with a COA, buy direct):') +
        table(['Item', 'Vendor', '$/mg'], per.map(function (x) { return x.l ? [esc(x.item.compound + ' ' + x.item.size), esc(shortName(V(x.l.vendor_slug))) + ' ' + scorePill(x.l.grey_score), usd(x.l.price_mg)] : [esc(x.item.compound + ' ' + x.item.size), 'None in stock', '—']; }), [2]) +
        btns(acts)),
      chips: ['Split it into two requests', 'Show my Bid List', 'Why?'] });
  }
  function addItems(items, e) {
    var g = GG(), added = [], notes = [];
    items.forEach(function (it) {
      var c = it.compound, size = it.size || (items.length === 1 && e.size && c.sizes.map(function (z) { return z.toLowerCase(); }).indexOf(e.size) >= 0 ? e.size : null);
      if (it.badSize) notes.push(c.name + ' is listed in ' + listJoin(c.sizes, 'and') + ' only, so I used ' + (size || c.sizes[c.sizes.length - 1]) + '.');
      if (!size) size = c.sizes[c.sizes.length - 1].toLowerCase();
      var qty = it.qty || dfltQty();
      var r = mutating(function () { return g.bidList.add({ compound: c.name, size: size, qty: qty }); });
      if (!r.ok) { notes.push(r.error); return; }
      added.push({ compound: c.name, size: size, qty: qty });
      var pool = g.listings({ compound: c.name, size: size, inStock: true }), over = pool.filter(function (l) { return (l.moq_n || 1) > qty; });
      if (over.length) notes.push('MOQ heads-up: ' + over.length + ' of ' + pool.length + ' in-stock ' + c.name + ' ' + size + ' listings need more than ' + qty + ' vials (up to ' + Math.max.apply(null, over.map(function (l) { return l.moq_n; })) + ').');
      if (!pool.length) notes.push('Nobody has ' + c.name + ' ' + size + ' in stock right now, so this line will block a single-vendor match.');
      st().lastItem = { compound: c.name, size: size };
      topic('compound', c);
    });
    return { added: added, notes: notes };
  }
  // the Bid List as it stands: a yes only sends the list Luca summarised (a changed list is summarised again first)
  function listSig(list) { return JSON.stringify((list || []).map(function (i) { return i.compound + '|' + String(i.size).toLowerCase() + '|' + i.qty; }).sort()); }
  function hBidAdd(items, e) {
    if (st().minor) return hMinorLock();
    var s = st(), res = addItems(items, e), list = GG().bidList.items();
    if (!res.added.length) return R({ say: res.notes[0] || 'I couldn’t add that. Try “put 20 reta 10mg on my Bid List”.', mood: 'apologetic', intent: 'bidlist:add-failed', chips: ['What’s on my Bid List?'] });
    var mb = matchBlock(list, 0, modeOf(e.t || '')), n = mb.m.vendors.length, top = mb.top, okN = mb.ok;
    var addedTxt = listJoin(res.added.map(function (a) { return a.qty + ' ' + a.compound + ' ' + a.size; }));
    var sameQ = res.added.length > 1 && res.added.every(function (a) { return a.qty === res.added[0].qty; });
    var addedShort = sameQ ? res.added[0].qty + ' each of ' + listJoin(res.added.map(function (a) { return a.compound; })) : addedTxt;
    var defaulted = items.some(function (it) { return !it.qty; });
    if (!n && list.length > 1) { var nr = hNoSingle(list, 'Added ' + addedTxt + '. But '); nr.intent = 'bidlist:add'; nr.actions = lookAt('bidlist'); return nr; }
    var slugs = top.map(function (x) { return x.vendor.slug; }), names = top.map(function (x) { return shortName(x.vendor); });
    var wide = n && okN < 3 ? widenList(list) : null;
    setPending(n ? { type: 'bidSend', vendors: slugs, max: top.length, sig: listSig(list) } : null);
    because(n ? listJoin(names) + (top.length === 1 ? ' has' : ' have') + ' every item on your list in stock and rank' + (top.length === 1 ? 's' : '') + ' highest on value: ' + VALUE_RULE + ', among vendors at Grey Score ' + score1(floorV()) + '+.' + (mb.skipped.length ? ' I left out ' + listJoin(mb.skipped.map(function (x) { return x.vendor.name + ' (' + score1(x.vendor.grey_score) + ')'; })) + ': under ' + score1(floorV()) + '.' : '') : '');
    var those = top.length === 1 ? 'them' : top.length === 2 ? 'both' : 'those ' + nWord(top.length);
    var say = !n ? 'Added ' + addedTxt + '. Nobody has that in stock right now.'
      : !okN ? fit(['Added ' + addedTxt + '. Only vendors under Grey Score ' + score1(floorV()) + ' have all of it (' + listJoin(names) + '). ' + (wide ? wide.say : 'I’d change a size or split it first.'), 'Added. Only vendors under Grey Score ' + score1(floorV()) + ' can fill it. ' + (wide ? wide.say : 'I’d change a size or split it first.')])
      : okN < 3 ? fit(['Added ' + addedTxt + '. Only ' + listJoin(names) + ' can fill all of it. ' + (wide ? wide.say + ' ' : '') + 'Send it to ' + those + ' anyway?',
        'Added ' + addedShort + '. Only ' + listJoin(names) + ' can fill all of it. ' + (wide ? wide.say + ' ' : '') + 'Send it anyway?',
        'Added ' + addedShort + '. Only ' + listJoin(names) + ' can fill all of it. ' + (wide ? wide.say : 'Send it anyway?'), 'Added. Only ' + listJoin(names) + ' can fill all of it. ' + (wide ? wide.say + ' ' : '') + 'Send it anyway?', 'Added. Only ' + listJoin(names) + ' can fill all of it. Send it anyway?'])
      : fit(['Added ' + addedTxt + '. ' + listJoin(names) + ' have everything on your list. Want me to send it out to bid to ' + those + '?',
        // round 3: every vendor at the floor+ is offered, so a long field names its best five and counts the rest
        names.length > 5 ? 'Added ' + addedTxt + '. ' + names.slice(0, 5).join(', ') + ' and ' + nWord(names.length - 5) + ' more have everything. Want me to send it out to bid?' : '',
        names.length > 5 ? 'Added ' + addedShort + '. ' + names.slice(0, 5).join(', ') + ' and ' + nWord(names.length - 5) + ' more have it all. Send it out to bid?' : '',
        'Added ' + addedTxt + '. ' + listJoin(names) + ' have everything on your list. Send it to ' + those + '?',
        'Added ' + plural(res.added.length, 'item') + '. ' + listJoin(names) + ' have everything on your list. Send it to ' + those + '?',
        'Added. Best value for your list: ' + listJoin(names) + '. Send it to ' + those + '?']);
    return R({ say: say, mood: 'happy', intent: 'bidlist:add', voice: n && okN ? ['do.addedBidList', 'bid.sendQ'] : ['do.addedBidList'],
      html: wrap(p('Added <b>' + esc(addedTxt) + '</b> to your Bid List.' + (defaulted ? ' No quantity given, so I used ' + dfltQty() + ' vials: that clears every vendor’s minimum.' : '')) +
        (res.notes.length ? '<ul class="lb-list">' + res.notes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
        bidListTable(list) + mb.html + (wide ? p(esc(wide.say)) : '') +
        btns([wide ? wide.btn : '', n ? btn('Send to ' + (top.length === 1 ? shortName(top[0].vendor) : top.length === 2 ? 'both' : 'these ' + top.length), { type: 'bidSend', vendors: slugs, max: top.length }, !wide) : '', btn('Open Bid List', { type: 'openBidList' })])),
      actions: lookAt('bidlist'), chips: [n ? sendChip(top) : '', wide ? wide.chip : '', 'Make it ' + (res.added[0].qty * 2), nextAddChip(list), n ? 'Why these vendors?' : ''] });
  }
  function nextAddChip(list) { var have = list.map(function (i) { return i.compound; }); var c = ['BPC-157', 'Tirzepatide', 'GHK-Cu', 'Cagrilintide', 'TB-500'].filter(function (x) { return have.indexOf(x) < 0 && GG().compound(x); })[0]; return c ? 'Add 10 ' + c : ''; }
  function sendChip(top) { return top.length === 1 ? 'Send it to ' + shortName(top[0].vendor) : 'Send it out to bid'; }   // round 3: every matched vendor by default
  function hBidShow(e) {
    var list = GG().bidList.items();
    if (!list.length) return R({ say: 'Your Bid List is empty. Tell me what you need, like “put 20 reta 10mg and 10 bpc on my Bid List”.', intent: 'bidlist:empty', actions: /\bopen\b/.test(e.t || '') ? [{ type: 'openBidList' }] : [],
      html: wrap(p('Your Bid List is empty.') + p('Tell me what you need in plain words, like <i>“put 20 reta 10mg and 10 bpc on my Bid List”</i>, and I’ll find the vendors who can fill all of it.')),
      chips: ['Put 20 reta 10mg and 10 bpc on my Bid List', 'How does bidding work?'] });
    var mb = matchBlock(list, 0, 'value'), n = mb.m.vendors.length, vials = GG().bidList.vials();
    if (!n && list.length > 1) return hNoSingle(list, 'Your Bid List has ' + plural(list.length, 'item') + ', but ');
    setPending(n ? { type: 'bidSend', vendors: mb.top.map(function (x) { return x.vendor.slug; }), max: mb.top.length, sig: listSig(list) } : null);
    return R({ say: 'Your Bid List: ' + listJoin(list.map(function (i) { return i.qty + ' ' + i.compound + ' ' + i.size; })) + '. ' + (n === 1 ? 'Only ' + shortName(mb.top[0].vendor) + ' can fill all of it. Send it there?' : n ? plural(n, 'vendor') + ' can fill all of it; best value: ' + listJoin(mb.top.slice(0, 3).map(function (x) { return shortName(x.vendor); })) + '. Send it out?' : 'Nobody has that in stock right now.'),
      intent: 'bidlist:show',
      html: wrap(p('<b>' + plural(list.length, 'item') + ', ' + vials + ' vials.</b>') + bidListTable(list) + mb.html +
        btns([n ? btn('Send to top ' + mb.top.length, { type: 'bidSend', vendors: mb.top.map(function (x) { return x.vendor.slug; }), max: mb.top.length }, true) : '', btn('Open Bid List', { type: 'openBidList' }), btn('Clear it', { type: 'bidClear' })])),
      actions: lookAt('bidlist').concat(/\bopen\b/.test(e.t || '') ? [{ type: 'openBidList' }] : []), chips: [n ? sendChip(mb.top) : '', 'Remove ' + list[list.length - 1].compound, 'Clear my Bid List'] });
  }
  function hBidRemove(e) {
    var g = GG(), list = g.bidList.items(), c = e.c || (e.ord && list[e.ord > 0 ? e.ord - 1 : list.length - 1] ? C(list[e.ord > 0 ? e.ord - 1 : list.length - 1].compound) : null);
    if (!c) return R({ say: 'Which item should I take off? Name the compound.', intent: 'bidlist:remove?', chips: list.slice(0, 4).map(function (i) { return 'Remove ' + i.compound; }) });
    var hit = list.filter(function (i) { return i.compound === c.name && (!e.size || i.size === e.size); });
    if (!hit.length) return R({ say: c.name + ' isn’t on your Bid List.', intent: 'bidlist:remove-none', chips: ['What’s on my Bid List?'] });
    mutating(function () { g.bidList.remove(c.name, e.size || undefined); });
    var left = g.bidList.items();
    return R({ say: 'Removed ' + c.name + (e.size ? ' ' + e.size : '') + '. ' + (left.length ? plural(left.length, 'item') + ' left.' : 'Your Bid List is empty now.'), mood: 'neutral', intent: 'bidlist:remove',
      html: wrap(p('Removed <b>' + esc(c.name + (e.size ? ' ' + e.size : '')) + '</b>.') + (left.length ? bidListTable(left) : p('Your Bid List is empty now.'))), actions: lookAt('bidlist'), chips: left.length ? ['What’s on my Bid List?', 'Send it out to bid'] : ['Put 20 reta on my Bid List'] });
  }
  function hBidClear() {
    var n = GG().bidList.count();
    mutating(function () { GG().bidList.clear(); });
    return R({ say: n ? 'Cleared your Bid List (' + plural(n, 'item') + ').' : 'Your Bid List was already empty.', intent: 'bidlist:clear', actions: lookAt('bidlist'), chips: ['Put 20 reta 10mg on my Bid List', 'How does bidding work?'] });
  }
  function hBidQty(e) {
    var g = GG(), list = g.bidList.items(), s = st(), q = e.qty;
    var target = e.c ? list.filter(function (i) { return i.compound === e.c.name && (!e.size || i.size === e.size); })[0] : (s.lastItem ? list.filter(function (i) { return i.compound === s.lastItem.compound && i.size === s.lastItem.size; })[0] : null) || (list.length === 1 ? list[0] : null);
    if (!q) return R({ say: 'How many vials?', intent: 'bidlist:qty?' });
    if (!target) return R({ say: list.length ? 'Which item should be ' + q + '? Name the compound.' : 'Your Bid List is empty. Tell me what to add.', intent: 'bidlist:qty?', chips: list.slice(0, 3).map(function (i) { return 'Make ' + i.compound + ' ' + q; }) });
    mutating(function () { g.bidList.setQty(target.compound, target.size, q); });
    var m = g.bidList.match();
    return R({ say: 'Done: ' + q + ' ' + target.compound + ' ' + target.size + '. ' + (m.vendors.length ? plural(m.vendors.length, 'vendor') + ' can still fill the whole list.' : ''), intent: 'bidlist:qty',
      html: wrap(p('Updated: <b>' + q + ' × ' + esc(target.compound + ' ' + target.size) + '</b>.') + bidListTable(g.bidList.items())), actions: lookAt('bidlist'), chips: ['Send my Bid List out to bid', 'What’s on my Bid List?'] });
  }

  // ================================================================== BIDDING
  function openReqs() { return GG().bids.all().filter(function (r) { return r.status === 'open'; }); }
  function reqFor(e, pg) { return (e.req && GG().bids.get(e.req)) || pageReq(pg) || (st().lastReq && GG().bids.get(st().lastReq)) || openReqs()[0] || GG().bids.latest(); }
  function bidRows(req, hi) {
    var bids = (req.bids || []).slice().sort(function (a, b) { return (a.status === 'declined') - (b.status === 'declined') || a.total - b.total; });
    return table(['Vendor', 'Total', 'Score', 'Ships'], bids.map(function (b) {
      return [esc(b.vendorName) + (b.revised ? ' ' + tag('fresh', 'revised') : '') + (b.status !== 'open' ? ' ' + tag(b.status === 'accepted' ? 'verified' : 'none', b.status) : ''), money(b.total), scorePill(b.greyScore), esc(range(b.leadDays)) + 'd'];
    }), [1], hi ? bids.indexOf(hi) : -1);
  }
  // Sending a bid request is a commitment, so a typed or spoken "send …" (opts.ask) first summarises the request (what,
  // how many, which vendors, the Grey Score floor) and asks. It goes out on a yes, on the card's Send button, or when the
  // visitor repeats the send for the same list and vendors Luca just offered ("Send it to those five?" "Send it to the
  // top 5"). A button or a yes reaches here without opts.ask, via execData.
  function hBidSend(e, pg, opts) {
    var g = GG(), s = st(); opts = opts || {};
    var pa0 = opts.ask && s.pending && s.pending.type === 'bidSend' && s.pendingTurn === s.turn - 1 ? s.pending : null;
    var iSig = e.items && e.items.length ? JSON.stringify(e.items.map(function (it) { return [it.compound && it.compound.name || String(it.compound), String(it.size || ''), it.qty || 0]; })) : '';
    // the same one-shot command again, right after Luca summarised it: don't add the vials twice
    var again = !!(pa0 && iSig && pa0.iSig === iSig && pa0.sig === listSig(g.bidList.items()));
    var addedNow = [];
    if (e.items && e.items.length && !again) addedNow = addItems(e.items, e).added;
    if (!g.bidList.count() && /\bcart\b/.test(e.t) && g.cart.count()) mutating(function () { g.cart.toBidList(); });
    var list = g.bidList.items();
    if (!list.length) return R({ say: 'Your Bid List is empty, so there’s nothing to send yet. Tell me what you need and I’ll build it.', intent: 'bid:send-empty', chips: ['Put 20 reta 10mg and 10 bpc on my Bid List', 'Turn my cart into a bid'] });
    if (st().minor) return hMinorLock();
    var m = matchOf(list);
    if (!m.vendors.length) return hNoSingle(list);
    var mode = opts.mode || modeOf(e.t || ''), ranked = matchRank(m, mode), chosen;
    // round 3 (client rule): a request goes to every matched vendor at the Grey Score floor and up; "the top 5" only when asked
    var nAll = Math.max(1, ranked.filter(function (x) { return !x.belowFloor; }).length), n = opts.max || topNIn(e.t || '', 0) || nAll;
    if (opts.vendors && opts.vendors.length) chosen = ranked.filter(function (x) { return opts.vendors.indexOf(x.vendor.slug) >= 0; });
    else if (e.vendors && e.vendors.length) {
      chosen = ranked.filter(function (x) { return e.vendors.indexOf(x.vendor) >= 0; });
      var missing = e.vendors.filter(function (v) { return !chosen.some(function (x) { return x.vendor === v; }); });
      if (missing.length && !chosen.length) {
        var lacks = function (v) { return list.filter(function (it) { return !v.listings.some(function (l) { return l.compound === it.compound && l.size.toLowerCase() === it.size.toLowerCase() && l.in_stock; }); }).map(function (it) { return it.compound + ' ' + it.size; }); };
        return R({ say: listJoin(missing.map(shortName)) + ' can’t fill your whole list: ' + shortName(missing[0]) + ' lacks ' + listJoin(lacks(missing[0])) + '. ' + plural(m.vendors.length, 'other vendor') + ' can. Send to the top ' + Math.min(5, m.vendors.length) + ' instead?', mood: 'thinking', intent: 'bid:send-vendor-cant',
          html: wrap(p(missing.map(function (v) { return vendorLink(v) + ' doesn’t have ' + esc(listJoin(lacks(v))) + ' in stock'; }).join('; ') + '. Only vendors with every item can bid.') + btns([btn('Send to the top ' + Math.min(5, m.vendors.length), { type: 'bidSend', max: Math.min(5, m.vendors.length) }, true)])),
          chips: ['Send my Bid List out to bid', 'What’s on my Bid List?'] });
      }
      if (chosen.length && /\b(top|best|first)\b/.test(e.t || '') && /\b(and|plus|also|too|as well|including|include)\b/.test(e.t || '')) { var topN = topOf(ranked, n), namedX = chosen; chosen = ranked.filter(function (x) { return topN.indexOf(x) >= 0 || namedX.indexOf(x) >= 0; }); }
    } else if (/\b(all|every|each) (of )?(them|those|these|the vendors|vendors|matched vendors|of the vendors)\b|\bevery (vendor|seller)\b|\bto all\b/.test(e.t || '') && !topNIn(e.t || '', 0) && !(opts.vendors && opts.vendors.length)) chosen = topOf(ranked, Math.max(1, ranked.filter(function (x) { return !x.belowFloor; }).length));
    else chosen = topOf(ranked, n);
    var skipped = ranked.filter(function (x) { return x.belowFloor && chosen.indexOf(x) < 0; }), under = chosen.filter(function (x) { return x.belowFloor; });
    if (opts.ask) {
      var slugs0 = chosen.map(function (x) { return x.vendor.slug; }).sort().join(',');
      var agreed = pa0 && (pa0.vendors || []).slice().sort().join(',') === slugs0 && pa0.sig === listSig(list);
      // round 3: Luca offered every vendor at the floor+; "send it to the top 5" right after narrows that same offer
      if (!agreed && pa0 && pa0.sig === listSig(list) && chosen.length && /\b(top|best|first)\b/.test(e.t || '') && chosen.every(function (x) { return (pa0.vendors || []).indexOf(x.vendor.slug) >= 0; })) agreed = true;
      if (!agreed) return hConfirmSend(list, chosen, skipped, under, mode, addedNow, iSig, !!(e.vendors && e.vendors.length));
    }
    var res = mutating(function () { return g.bids.create(list, { vendors: chosen.map(function (x) { return x.vendor.slug; }), max: chosen.length }); });
    if (!res.ok) return R({ say: res.error || 'That didn’t go through.', mood: 'apologetic', intent: 'bid:send-failed' });
    var req = res.request; s.lastReq = req.id; setPending(null); s.said = {}; s.evt = {};
    var names = chosen.map(function (x) { return shortName(x.vendor); }), fl = score1(floorV());
    because('I sent it to ' + listJoin(names) + ' because ' + (chosen.length === 1 ? 'it has' : 'they have') + ' every item in stock' + (chosen.length < m.vendors.length ? ' and rank' + (chosen.length === 1 ? 's' : '') + ' highest by ' + modeLabel(mode) + ', among vendors at Grey Score ' + fl + '+' : '') + '.' + (skipped.length ? ' Skipped ' + listJoin(skipped.map(function (x) { return x.vendor.name + ' (' + score1(x.vendor.grey_score) + ')'; })) + ': under ' + fl + '.' : ''));
    topic('bid', req.id);
    var skipTxt = skipped.length ? ' Skipped ' + plural(skipped.length, 'vendor') + ' under Grey Score ' + fl + '.' : '';
    return R({ say: fit(['Sent to ' + plural(chosen.length, 'vendor') + ': ' + listJoin(names) + '.' + skipTxt + ' I’ll call out each offer as it lands.', 'Sent to ' + listJoin(names) + '.' + skipTxt + ' I’ll call out each offer as it lands.', 'Sent to ' + plural(chosen.length, 'vendor') + '.' + skipTxt + ' I’ll call out each offer as it lands.']), mood: 'excited', intent: 'bid:send',
      html: wrap(p('Bid request <span class="lb-mono">' + esc(req.id) + '</span> is out to <b>' + plural(chosen.length, 'vendor') + '</b>, ranked by ' + esc(modeLabel(mode)) + '. Your Bid List is clear for the next one.') + bidListTable(req.items) +
        table(['Vendor', 'Score', 'Est. at list price'], chosen.map(function (x) { return [esc(x.vendor.name), scorePill(x.vendor.grey_score), money(x.total)]; }), [2]) +
        (skipped.length ? note('Skipped ' + plural(skipped.length, 'vendor') + ' under Grey Score ' + fl + ': ' + esc(listJoin(skipped.map(function (x) { return x.vendor.name + ' (' + score1(x.vendor.grey_score) + ')'; }))) + '. Name one and I’ll include it.') : '') +
        (under.length ? note(esc(listJoin(under.map(function (x) { return x.vendor.name; })) + (under.length === 1 ? ' is' : ' are') + ' under Grey Score ' + fl + '; included because you named ' + (under.length === 1 ? 'it' : 'them') + '.')) : '') +
        note('Each vendor sets its own offer within 24 hours, always at or under its listed prices: you never name a price. Your name never appears on Live bids.') +
        btns([btn('Watch the bids', { type: 'navigate', route: 'bid', params: { id: req.id } }, true)])),
      actions: goAndLook(pg, 'bid', { id: req.id }, 'bidboard'), chips: ['Any bids yet?', 'Which bid is best?', 'Are my bids private?'] });
  }
  function hConfirmSend(list, chosen, skipped, under, mode, added, iSig, named) {
    var s = st(), fl = score1(floorV()), n = chosen.length, sig = listSig(list);
    var slugs = chosen.map(function (x) { return x.vendor.slug; }), names = chosen.map(function (x) { return shortName(x.vendor); });
    var vials = list.reduce(function (a, i) { return a + (+i.qty || 0); }, 0);
    var what = list.length === 1 ? list[0].qty + ' × ' + list[0].compound + ' ' + list[0].size : plural(list.length, 'item') + ' (' + plural(vials, 'vial') + ')';
    var why = named ? '' : n >= okCount(list) ? ', every vendor at Grey Score ' + fl + '+ who stocks it all' : mode && mode !== 'value' ? ', the top ' + n + ' by ' + modeLabel(mode) + ' at Grey Score ' + fl + '+' : ', the top ' + n + ' at Grey Score ' + fl + '+';
    var skipTxt = skipped.length ? ' I skipped ' + nWord(skipped.length) + ' under ' + fl + '.' : '';
    var underTxt = under.length ? ' ' + listJoin(under.map(function (x) { return shortName(x.vendor); })) + (under.length === 1 ? ' is' : ' are') + ' under ' + fl + '.' : '';
    setPending({ type: 'bidSend', vendors: slugs, max: n, sig: sig, iSig: iSig, ask: true });
    because((named ? 'You named ' + listJoin(names) + '.' : listJoin(names) + (n === 1 ? ' has' : ' have') + ' every item in stock and rank' + (n === 1 ? 's' : '') + ' highest by ' + modeLabel(mode) + ', among vendors at Grey Score ' + fl + '+.') +
      (skipped.length ? ' I left out ' + listJoin(skipped.map(function (x) { return x.vendor.name + ' (' + score1(x.vendor.grey_score) + ')'; })) + ': under ' + fl + '.' : ''));
    var say = fit([
      'Ready: ' + what + ' to ' + listJoin(names) + why + '.' + skipTxt + underTxt + ' Shall I send it?',
      'Ready: ' + what + ' to ' + listJoin(names) + why + '.' + underTxt + ' Shall I send it?',
      'Ready: ' + what + ' to ' + listJoin(names) + '. Shall I send it?',
      'Ready: ' + what + ' to ' + plural(n, 'vendor') + (named ? '' : ' at Grey Score ' + fl + '+') + '. Shall I send it?']);
    var addedTxt = listJoin((added || []).map(function (a) { return a.qty + ' ' + a.compound + ' ' + a.size; }));
    return R({ say: say, mood: 'happy', intent: 'bid:confirm-send', voice: added && added.length ? ['do.addedBidList', 'bid.sendQ'] : ['bid.sendQ'],
      html: wrap(p((added && added.length ? 'Added <b>' + esc(addedTxt) + '</b> to your Bid List. ' : '') + 'Nothing has gone out yet. This is the request I’d send:') + bidListTable(list) +
        table(['Vendor', 'Score', 'Est. at list price'], chosen.map(function (x) { return [esc(x.vendor.name), scorePill(x.vendor.grey_score), money(x.total)]; }), [2]) +
        (skipped.length ? note('Skipped ' + plural(skipped.length, 'vendor') + ' under Grey Score ' + fl + ': ' + esc(listJoin(skipped.map(function (x) { return x.vendor.name + ' (' + score1(x.vendor.grey_score) + ')'; }))) + '. Name one and I’ll include it.') : '') +
        (under.length ? note(esc(listJoin(under.map(function (x) { return x.vendor.name; })) + (under.length === 1 ? ' is' : ' are') + ' under Grey Score ' + fl + '; included because you named ' + (under.length === 1 ? 'it' : 'them') + '.')) : '') +
        note('Each vendor answers within 24 hours with its own offer, at or under its listed prices. You never name a price, and your name never appears publicly.') +
        btns([btn('Send to ' + (n === 1 ? names[0] : n === 2 ? 'both' : 'these ' + n), { type: 'bidSend', vendors: slugs, max: n, sig: sig }, true), askBtn('Not now')])),
      actions: lookAt('bidlist'), chips: ['Yes, send it', 'Not now', 'Why these vendors?'] });
  }
  function splitSig(groups) { return JSON.stringify((groups || []).map(function (gr) { return (gr || []).map(function (i) { return i.compound + ' ' + String(i.size).toLowerCase() + ' ' + i.qty; }); })); }
  function hBidSplit(groups, max) {
    var g = GG(), sent = [], s = st();
    setPending(null);
    if (s.minor) return hMinorLock();
    if (s.lastSplit && s.lastSplit === splitSig(groups) && !g.bidList.count()) return R({ say: 'Already done: that list went out as two requests. I’ll call out the bids as they land.', intent: 'bid:split-done', chips: ['Any bids yet?', 'Which bid is best?'] });
    groups.forEach(function (items) { var r = mutating(function () { return g.bids.create(items, { max: max || 0, keepList: true }); }); if (r.ok) sent.push(r.request); });
    if (sent.length) mutating(function () { g.bidList.clear(); });
    if (!sent.length) return R({ say: 'Neither part could go out: nobody has those items in stock right now.', mood: 'apologetic', intent: 'bid:split-failed' });
    s.lastReq = sent[0].id; s.lastSplit = splitSig(groups);
    return R({ say: 'Split and sent: ' + sent.map(function (r) { return plural(r.items.length, 'item') + ' to ' + plural(r.matched.length, 'vendor'); }).join(', and ') + '. I’ll call out the bids as they land.', mood: 'excited', intent: 'bid:split',
      html: wrap(sent.map(function (r) { return '<div class="lb-card"><span class="lb-kicker">Request <span class="lb-mono">' + esc(r.id) + '</span> · ' + plural(r.matched.length, 'vendor') + '</span>' + bidListTable(r.items) + btns([btn('Watch these bids', { type: 'navigate', route: 'bid', params: { id: r.id } })]) + '</div>'; }).join('')),
      actions: [{ type: 'navigate', route: 'bid', params: { id: sent[0].id } }], chips: ['Any bids yet?', 'Which bid is best?'] });
  }
  function hBidStatus(e, pg, focusBest, advise) {
    var g = GG(), req = reqFor(e, pg), s = st();
    if (!req) {
      var n = g.bidList.count();
      return R({ say: 'No bid requests yet. ' + (n ? 'Your Bid List has ' + plural(n, 'item') + ': want me to send it out?' : 'Build a Bid List and I’ll send it to the vendors who can fill all of it.'), intent: 'bid:none', chips: n ? ['Send it out to bid', 'What’s on my Bid List?'] : ['Put 20 reta 10mg on my Bid List', 'How does bidding work?'] });
    }
    var bids = req.bids || [], open = bids.filter(function (b) { return b.status === 'open'; }), best = g.bids.best(req), cheap = g.bids.cheapest(req);
    remember('bid', bids.slice().sort(function (a, b) { return a.total - b.total; }).map(function (b) { return b.id; }));
    topic('bid', req.id); s.lastReq = req.id;
    if (req.status === 'accepted') {
      var won = bids.filter(function (b) { return b.id === req.acceptedBid; })[0];
      return R({ say: 'Done deal: you accepted ' + shortName(won.vendorName) + ' at ' + money(won.total) + '. Order ' + req.order.id + ', tracking ' + req.order.tracking + '.', intent: 'bid:accepted-status', mood: 'proud',
        html: wrap(p('Request <span class="lb-mono">' + esc(req.id) + '</span> is closed. Winner: <b>' + esc(won.vendorName) + '</b> at <b>' + money(won.total) + '</b>.') + stats([['<span class="lb-mono">' + esc(req.order.id) + '</span>', 'order'], ['<span class="lb-mono">' + esc(req.order.tracking) + '</span>', 'tracking']]) + btns([btn('Track my order', { type: 'navigate', route: 'track', params: { order: req.order.id } }, true)])),
        chips: ['How do I pay ' + shortName(won.vendorName) + '?', 'My order hasn’t arrived'] });
    }
    if (req.status === 'cancelled') return R({ say: 'Request ' + req.id + ' was cancelled.', intent: 'bid:cancelled', chips: ['What’s on my Bid List?'] });
    if (!bids.length) return R({ say: 'Request ' + req.id + ' is out to ' + plural(req.matched.length, 'vendor') + '. No bids yet: they usually land within seconds here.', mood: 'thinking', intent: 'bid:waiting',
      html: wrap(p('Waiting on <b>' + plural(req.matched.length, 'vendor') + '</b>: ' + esc(listJoin(req.matched.map(function (sl) { return shortName(V(sl)); }))) + '.') + bidListTable(req.items) + btns([btn('Watch the bids', { type: 'navigate', route: 'bid', params: { id: req.id } }, true)])),
      actions: lookAt('bidboard'), chips: ['Any bids yet?', 'How does bidding work?'] });
    var firsts = bids.filter(function (b) { return !b.revised; }).length, all = firsts >= req.matched.length, outN = Math.max(0, req.matched.length - firsts);
    // a recommendation, never a question a stray "yes" could answer: accepting places the order, so it is the visitor's tap
    setPending(null);
    because(best ? shortName(best.vendorName) + ' is the best value on The Grey’s bid rule: ' + bidRule() + '. ' + (best === cheap ? 'It’s also the lowest total.' : shortName(cheap.vendorName) + ' is cheaper at ' + money(cheap.total) + ', but ' + shortName(best.vendorName) + '’s ' + score1(best.greyScore) + ' Grey Score outweighs the gap.') : '');
    var cheapTxt = best && cheap && best !== cheap ? ' Cheapest is ' + shortName(cheap.vendorName) + ' at ' + money(cheap.total) + '.' : best ? ' It’s the lowest price too.' : '';
    var waitTxt = outN ? ' ' + outN + ' more to come.' : '';
    var yoursTxt = ' When you’re ready, Accept is yours to tap.';
    var head = advise && best ? fit(['My pick: ' + shortName(best.vendorName) + ' at ' + money(best.total) + ', best value (' + bidRule() + ').' + cheapTxt + waitTxt + yoursTxt,
        'My pick: ' + shortName(best.vendorName) + ' at ' + money(best.total) + ', best value.' + cheapTxt + waitTxt + yoursTxt,
        'My pick: ' + shortName(best.vendorName) + ' at ' + money(best.total) + '.' + waitTxt + yoursTxt])
      : focusBest && best ? fit(['Best value: ' + shortName(best.vendorName) + ' at ' + money(best.total) + ' with a ' + score1(best.greyScore) + ' Grey Score.' + cheapTxt + waitTxt + (all ? ' Accepting is yours when you’re ready.' : ''),
        'Best value: ' + shortName(best.vendorName) + ' at ' + money(best.total) + ' with a ' + score1(best.greyScore) + ' Grey Score.' + cheapTxt + waitTxt, 'Best value: ' + shortName(best.vendorName) + ' at ' + money(best.total) + '.' + waitTxt])
      : fit([(all ? 'All ' + req.matched.length + ' offers are in. ' : firsts + ' of ' + req.matched.length + ' offers in. ') + (cheap ? 'Lowest: ' + shortName(cheap.vendorName) + ' at ' + money(cheap.total) + '. ' : '') + (best && best !== cheap ? 'Best value: ' + shortName(best.vendorName) + '. ' : '') + (best && all ? 'Accepting is yours when you’re ready.' : ''),
        (all ? 'All ' + req.matched.length + ' offers are in. ' : firsts + ' of ' + req.matched.length + ' offers in. ') + (best ? 'Best value: ' + shortName(best.vendorName) + '.' : '')]);
    // "which bid should I accept?" on the bid board: he rings that bid's own Accept button (pointing only, never a tap)
    var acts = advise && best && present('bid:' + best.id) ? [{ type: 'point', target: acceptTarget(best) }] : lookAt(best ? 'bid:' + best.id : 'bidboard');
    return R({ say: head.trim(), mood: all ? 'excited' : 'thinking', intent: focusBest || advise ? 'bid:best' : 'bid:status',
      voice: best ? (focusBest || advise ? ['v.bestvalue.' + best.vendor] : all ? ['bid.allIn', 'v.bestvalue.' + best.vendor] : ['bid.wait']) : null,
      html: wrap(p('<span class="lb-mono">' + esc(req.id) + '</span> · ' + firsts + ' of ' + req.matched.length + ' vendors have bid.') + bidRows(req, best) +
        (best ? p('<b>' + (advise ? 'My pick' : 'Best value') + ':</b> ' + esc(best.vendorName) + ', ' + money(best.total) + ' (Grey Score ' + score1(best.greyScore) + ', ships ' + esc(range(best.leadDays)) + ' days, ' + esc(best.terms) + ').') + note('Best value = ' + esc(bidRule()) + ', the bid room’s rule. Nothing is accepted until you tap Accept yourself: I recommend, you decide.') : p('No open bids right now.')) +
        btns([best ? btn('Show me where to accept', { type: 'bidAccept', bidId: best.id }, true) : '', open.length > 1 ? btn('Decline the highest', { type: 'bidDecline', bidId: open.slice().sort(function (a, b) { return b.total - a.total; })[0].id }) : '', isOn(pg, 'bid', { id: req.id }) ? '' : btn('Open the bid room', { type: 'navigate', route: 'bid', params: { id: req.id } })])),
      actions: acts, chips: [best ? 'Show me where to accept' : '', 'Decline the highest', 'Why?'] });
  }
  function pickBid(req, e) {
    var bids = (req.bids || []).filter(function (b) { return b.status === 'open'; }), s = st();
    if (!bids.length) return null;
    if (e.v) return bids.filter(function (b) { return b.vendor === e.v.slug; })[0] || null;
    if (e.ord && s.list.kind === 'bid') { var id = s.list.ids[e.ord > 0 ? e.ord - 1 : s.list.ids.length - 1]; return bids.filter(function (b) { return b.id === id; })[0] || null; }
    if (/\b(highest|most expensive|priciest|worst|biggest|top price)\b/.test(e.t)) return bids.slice().sort(function (a, b) { return b.total - a.total; })[0];
    if (/\b(cheapest|lowest|least)\b/.test(e.t)) return GG().bids.cheapest(req);
    return null;
  }
  // Accepting a bid places an order, so the tap is always the visitor's: Luca recommends, walks to that bid's own Accept
  // button, rings it and hands over ("This one's yours to tap."). He never calls Grey.bids.accept himself, from words,
  // a yes, or a card button.
  function acceptTarget(bid) { return { q: 'text:Accept', within: 'bid:' + bid.id }; }
  function hBidAccept(e, pg) {
    var g = GG(), req = reqFor(e, pg);
    if (!req || req.status !== 'open') {
      var won = req && req.status === 'accepted' ? (req.bids || []).filter(function (b) { return b.id === req.acceptedBid || b.status === 'accepted'; })[0] : null;
      return R({ say: req && req.status === 'accepted' ? (won ? 'Already done: you accepted ' + shortName(won.vendorName) + ' at ' + money(won.total) + (req.order && req.order.id ? ', order ' + req.order.id : '') + '. The other bids are closed.' : 'That request is already closed: you accepted a bid on it.') : 'There’s no open bid request to accept from.',
        intent: 'bid:accept-none', chips: req && req.status === 'accepted' ? ['Track my order', 'Status of my bids'] : ['Status of my bids', 'What’s on my Bid List?'] });
    }
    if (st().minor) return hMinorLock();
    var named = pickBid(req, e), bid = (e.bidId && (req.bids || []).filter(function (b) { return b.id === e.bidId && b.status === 'open'; })[0]) || named || g.bids.best(req);
    if (!bid) return R({ say: 'No offers in yet on ' + req.id + '. Give it a few seconds; I’ll call them out as they land.', mood: 'thinking', intent: 'bid:accept-wait', chips: ['Any bids yet?'] });
    return hAcceptYours(req, bid, pg);
  }
  function hAcceptYours(req, bid, pg) {
    var g = GG(), s = st(), best = g.bids.best(req), cheap = g.bids.cheapest(req), isBest = !!best && best.id === bid.id;
    var open = (req.bids || []).filter(function (b) { return b.status === 'open'; });
    var inN = (req.bids || []).filter(function (b) { return !b.revised; }).length, outN = Math.max(0, req.matched.length - inN);
    setPending(null); topic('bid', req.id); s.lastReq = req.id;
    because(isBest ? shortName(bid.vendorName) + ' is the best value on The Grey’s bid rule: ' + bidRule() + '. ' + (!cheap || cheap.id === bid.id ? 'It’s also the lowest total.' : shortName(cheap.vendorName) + ' is cheaper at ' + money(cheap.total) + ', but ' + shortName(bid.vendorName) + '’s ' + score1(bid.greyScore) + ' Grey Score outweighs the gap.')
      : shortName(bid.vendorName) + ' is the bid you named.' + (best ? ' Best value on the bid rule (' + bidRule() + ') is ' + shortName(best.vendorName) + ' at ' + money(best.total) + '.' : ''));
    var lead = isBest ? 'My pick: ' + shortName(bid.vendorName) + ' at ' + money(bid.total) + ', best value.' : shortName(bid.vendorName) + '’s bid is ' + money(bid.total) + (best ? '; best value is ' + shortName(best.vendorName) + ' at ' + money(best.total) : '') + '.';
    var wait = outN ? ' ' + plural(outN, 'more bid') + ' to come.' : '';
    var hand = ' Accepting places the order, so I won’t press it. This one’s yours to tap.';
    var here = isOn(pg, 'bid', { id: req.id });
    // asked again straight after: no second recital of the pick, just where the button is
    var again = s.yoursBid && s.yoursBid.id === bid.id && s.turn - s.yoursBid.turn <= 2 && here;
    s.yoursBid = { id: bid.id, turn: s.turn };
    var say = again ? fit(['It’s the ringed Accept on ' + shortName(bid.vendorName) + '’s bid, ' + money(bid.total) + '. Accepting places the order, so this one’s yours to tap.', 'It’s the ringed Accept on ' + shortName(bid.vendorName) + '’s bid. This one’s yours to tap.'])
      : fit([lead + wait + hand, lead + hand, (isBest ? 'My pick: ' : '') + shortName(bid.vendorName) + '. Accepting places the order, so I won’t press it. This one’s yours to tap.']);
    return R({ say: say,
      mood: 'happy', intent: 'bid:accept-yours', voice: isBest && !again ? ['v.bestvalue.' + bid.vendor, 'agent.yours'] : ['agent.yours'],
      html: wrap(p((isBest ? '<b>My pick:</b> ' : '') + esc(bid.vendorName) + ', <b>' + money(bid.total) + '</b> (Grey Score ' + score1(bid.greyScore) + ', ships ' + esc(range(bid.leadDays)) + ' days, ' + esc(bid.terms) + ').') + bidRows(req, bid) +
        note('Accepting closes <span class="lb-mono">' + esc(req.id) + '</span> and places the order with ' + esc(bid.vendorName) + '; the other bids are declined.' + (outN ? ' ' + esc(plural(outN, 'vendor')) + ' haven’t bid yet, and accepting now closes it to them.' : '') + ' That tap is always yours: I recommend, I never accept for you.') +
        btns([here ? '' : btn('Open the bid room', { type: 'navigate', route: 'bid', params: { id: req.id } }, true), askBtn('What happens when I accept?')])),
      actions: (here ? [] : [{ type: 'navigate', route: 'bid', params: { id: req.id } }]).concat([{ type: 'point', target: acceptTarget(bid) }]),
      chips: ['Why?', 'What happens when I accept?', open.length > 1 ? 'Decline the highest' : 'Any bids yet?'] });
  }
  function hBidDecline(e, pg) {
    var g = GG(), req = reqFor(e, pg);
    if (!req || req.status !== 'open') return R({ say: 'There’s no open bid request right now.', intent: 'bid:decline-none' });
    var bid = (e.bidId && (req.bids || []).filter(function (b) { return b.id === e.bidId; })[0]) || pickBid(req, e);
    if (!bid) {
      var open = (req.bids || []).filter(function (b) { return b.status === 'open'; });
      return R({ say: open.length ? 'Which one? I can decline the highest, or name the vendor.' : 'No open bids to decline yet.', intent: 'bid:decline?', chips: open.slice(0, 3).map(function (b) { return 'Decline ' + shortName(b.vendorName); }).concat(open.length > 1 ? ['Decline the highest'] : []) });
    }
    mutating(function () { g.bids.decline(bid.id); });
    return R({ say: 'Declined ' + shortName(bid.vendorName) + '’s ' + money(bid.total) + ' offer.' + (bid.revised ? ' That was their one better offer, so they’re done.' : ' I’ve gone back to them: they can send one better offer.'), mood: 'neutral', intent: 'bid:decline',
      actions: lookAt('bid:' + bid.id), chips: ['Which bid is best?', 'Show me where to accept'] });
  }
  function hBidCancel(e, pg) {
    var req = reqFor(e, pg);
    if (!req || req.status !== 'open') return R({ say: 'There’s no open bid request to cancel.', intent: 'bid:cancel-none' });
    mutating(function () { GG().bids.cancel(req.id); });
    return R({ say: 'Cancelled ' + req.id + '. No vendor is waiting on you now.', intent: 'bid:cancel', chips: ['What’s on my Bid List?'] });
  }

  // ================================================================== CART
  function cartSummaryHtml() {
    var g = GG(), groups = g.cart.byVendor();
    if (!groups.length) return p('Your cart is empty.');
    return groups.map(function (gr) {
      return '<div class="lb-card"><div class="lb-row"><div class="lb-v lb-grow">' + avatar(gr.vendor) + '<span class="lb-name">' + esc(gr.vendor.name) + '</span></div>' + scorePill(gr.vendor.grey_score) + '</div>' +
        table(['Item', 'Qty', 'Subtotal'], gr.items.map(function (it) { return [esc(it.listing.compound + ' ' + it.listing.size), String(it.qty), money(it.subtotal)]; }), [1, 2]) + '</div>';
    }).join('') + p('<b>Total ' + money(g.cart.total()) + '</b> across ' + plural(groups.length, 'vendor') + ', before shipping.');
  }
  function pickListing(e, mode) {
    var c = e.c, s = st(), country = e.country && e.country !== '?' ? e.country : pref('country');
    if (!c) {
      if (e.ord && s.list.kind === 'listing') return L(s.list.ids[e.ord > 0 ? e.ord - 1 : s.list.ids.length - 1]);
      if (s.list.kind === 'listing' && s.list.ids.length && /\b(that|this|it|them|those|the one)\b/.test(e.t)) return L(s.list.ids[0]);
      return null;
    }
    var pool = GG().listings({ compound: c, size: e.size || undefined, inStock: true, vendor: e.v ? e.v.slug : undefined });
    if (country && !e.v) { var ok = GG().shipsTo(country).map(function (v) { return v.slug; }); var f = pool.filter(function (l) { return ok.indexOf(l.vendor_slug) >= 0; }); if (f.length) pool = f; }
    if (mode === 'tested') return pool.slice().sort(function (a, b) { return ((GG().bestCoa(b) || {}).purity || 0) - ((GG().bestCoa(a) || {}).purity || 0) || a.price_mg - b.price_mg; })[0];
    if (mode === 'fast') return pool.slice().sort(function (a, b) { return shipDays(a)[0] - shipDays(b)[0] || a.price_mg - b.price_mg; })[0];
    if (mode === 'score') return pool.slice().sort(function (a, b) { return b.grey_score - a.grey_score || a.price_mg - b.price_mg; })[0];
    if (mode === 'raw') return pool.slice().sort(function (a, b) { return a.price_mg - b.price_mg; })[0];
    if (mode === 'value') { var bvp = null; try { bvp = GG().bestValue(pool, {}); } catch (err) { bvp = null; } if (bvp && bvp.pick) return bvp.pick; }
    var q = e.qty || (e.items && e.items[0] && e.items[0].qty) || 0, g0 = GG();
    var withCoa = pool.filter(function (l) { return l.coa || g0.bestCoa(l); }), fits = withCoa.filter(function (l) { return !q || (l.moq_n || 1) <= q; });
    var byMg = function (a, b) { return a.price_mg - b.price_mg; };
    return (fits.length ? fits : withCoa.length ? withCoa : pool).slice().sort(byMg)[0];
  }
  function hCartAdd(e, pg) {
    if (st().minor) return hMinorLock();
    var g = GG(), mode = /\bbest tested|highest purity|purest\b/.test(e.t) ? 'tested' : /\bfast\w*|quick\w*/.test(e.t) ? 'fast' : /\b(highest|best)[- ](rated|score)|\btop rated\b/.test(e.t) ? 'score' :
      /\bbest[- ]value\b|\b(your|luca'?s|the) (top )?pick\b|\brecommended\b|\bthe best( one)?\b|\bbest (one|deal|option)\b/.test(e.t) ? 'value' : 'cheap';
    var l = pickListing(e, mode);
    if (!l) return R({ say: e.c ? 'Nobody has ' + e.c.name + (e.size ? ' ' + e.size : '') + (e.v ? ' at ' + e.v.name : '') + ' in stock right now.' : 'Which compound? Say something like “add the cheapest reta 10mg to my cart”.', intent: 'cart:add?', chips: e.c ? ['Who sells ' + e.c.name + '?'] : ['Add the cheapest BPC-157 to my cart'] });
    var qty = Math.max(e.qty || (e.items[0] && e.items[0].qty) || l.moq_n || 1, l.moq_n || 1);
    var r = mutating(function () { return g.cart.add(l.id, qty); });
    if (!r.ok) return R({ say: r.error, mood: 'apologetic', intent: 'cart:add-failed' });
    topic('compound', C(l.compound)); remember('listing', [l.id]);
    var askQ = e.qty || (e.items[0] && e.items[0].qty) || 0;
    var v = V(l.vendor_slug), moqNote = (askQ && askQ < (l.moq_n || 1)) ? ' MOQ is ' + l.moq_n + ', so I set ' + l.moq_n + '.' : (!askQ && (l.moq_n || 1) > 1 ? ' That listing’s minimum is ' + l.moq_n + ' vials.' : '');
    if (!l.coa && !g.bestCoa(l)) moqNote += ' No COA on file for it.';
    else if (mode === 'cheap') { var cheapest = pickListing({ t: e.t, c: C(l.compound), size: l.size.toLowerCase(), v: e.v, items: [], qty: 0, country: e.country }, 'raw'); if (cheapest && cheapest !== l && cheapest.price_mg < l.price_mg && !cheapest.coa && !g.bestCoa(cheapest)) moqNote += ' Cheapest with a COA; ' + shortName(V(cheapest.vendor_slug)) + ' is lower but has none.'; }
    because(mode === 'cheap' ? 'It’s the lowest price per mg in stock' + (pref('country') ? ' among vendors that ship to ' + pref('country') : '') + '.' : mode === 'tested' ? 'It has the highest-purity COA on file for it.' : mode === 'fast' ? 'It ships fastest.' : 'Highest Grey Score with it in stock.');
    return R({ say: 'Added ' + qty + ' × ' + l.compound + ' ' + l.size + ' from ' + shortName(v) + ' at ' + sayMg(l.price_mg) + '.' + moqNote + ' Cart total ' + money(g.cart.total()) + '.', mood: 'happy', intent: 'cart:add',
      html: wrap(listingCard(l, { kicker: { cheap: 'Cheapest per mg', tested: 'Best tested', fast: 'Fastest shipping', score: 'Highest Grey Score' }[mode], noActs: true, why: esc(moqNote.trim()) }) + cartSummaryHtml() +
        btns([btn('Checkout', { type: 'navigate', route: 'checkout' }, true), btn('Turn cart into a bid', { type: 'cartToBid' }), btn('Open cart', { type: 'openCart' })])),
      actions: lookAt('cart'), chips: ['Show my cart', 'Turn my cart into a bid', 'Checkout'] });
  }
  function hCartAddMany(items) {
    var g = GG(), ok = 0;
    items.forEach(function (it) { var r = mutating(function () { return g.cart.add(it.listingId, it.qty); }); if (r.ok) ok++; });
    return R({ say: 'Added ' + plural(ok, 'item') + ' to your cart. Total ' + money(g.cart.total()) + ' across ' + plural(g.cart.byVendor().length, 'vendor') + '.', mood: 'happy', intent: 'cart:addmany',
      html: wrap(cartSummaryHtml() + btns([btn('Checkout', { type: 'navigate', route: 'checkout' }, true), btn('Open cart', { type: 'openCart' })])), actions: lookAt('cart'), chips: ['Checkout', 'Show my cart'] });
  }
  function hCartShow(e) {
    var g = GG(), n = g.cart.count(), openIt = /\b(open|pull up|bring up|pop open|expand)\b/.test((e && e.t) || '');   // "open my cart": the drawer, like "open my Bid List"
    if (!n) return R({ say: 'Your cart is empty. Want the cheapest listing of something? Name it and I’ll add it.', intent: 'cart:empty', actions: openIt ? [{ type: 'openCart' }] : [], chips: ['Add the cheapest BPC-157 to my cart', 'Cheapest Retatrutide'] });
    var groups = g.cart.byVendor();
    return R({ say: 'Your cart: ' + plural(n, 'vial') + ' from ' + plural(groups.length, 'vendor') + ', ' + money(g.cart.total()) + ' before shipping.', intent: 'cart:show',
      html: wrap(cartSummaryHtml() + btns([btn('Checkout', { type: 'navigate', route: 'checkout' }, true), btn('Turn cart into a bid', { type: 'cartToBid' }), btn('Open cart', { type: 'openCart' })])), actions: lookAt('cart').concat(openIt ? [{ type: 'openCart' }] : []), chips: ['Checkout', 'Turn my cart into a bid', 'Could I get it cheaper?'] });
  }
  function hCheckout(pg) {
    var g = GG();
    if (st().minor) return hMinorLock();
    if (!g.cart.count()) return R({ say: 'Your cart is empty, so there’s nothing to check out yet.', intent: 'checkout:empty', chips: ['Add the cheapest BPC-157 to my cart', 'What’s on my Bid List?'] });
    if (onCheckout(pg)) return hYours('order', pg);
    return R({ say: 'Taking you to checkout: ' + money(g.cart.total()) + ' across ' + plural(g.cart.byVendor().length, 'vendor') + '. Nothing is charged here; payment is arranged with each vendor.', intent: 'checkout', mood: 'happy',
      html: wrap(cartSummaryHtml() + note('Research-use checkout: you confirm the research is lab-only. This preview takes no payment and never asks for card numbers.')),
      actions: goAndLook(pg, 'checkout', {}, null), chips: ['Turn my cart into a bid instead', 'What payment methods do vendors take?'] });
  }
  // ---- hand-overs (round 2b safety): the research-use gate, the attestation, personal details and placing an order are
  // always the visitor's. Asked to do one, Luca walks to the control, points and rings it, and says it's theirs to tap.
  // Nothing is clicked, ticked or typed: the reply carries a point action only (never click or type).
  var YOURS = 'This one’s yours to tap.';
  var Y_ASK = /^(how|what|why|when|where|which|who|does|do|is|are|should i|will|would i|can i|could i|may i)\b/;
  var Y_GATE = /\b(gate|age gate|age check|age verification|entry (gate|screen|check)|21 ?\+|over 21|(i am|i'?m) 21|enter the storefront)\b/;
  var Y_GATE_V = /\b(click|tap|press|hit|accept|agree|confirm|pass|get (me )?(past|through)|dismiss|close|clear|skip|tick|check|do|handle|open|enter|let me (in|through)|for me)\b/;
  var Y_ATTEST = /\b(attest\w*|research[- ]use (box(es)?|check ?box(es)?|terms|confirmation|declaration|statements?)|check ?box(es)?|tick ?box(es)?|(the|all|all the|those|these|both|four|4|every) (box|boxes)|terms( of service| and conditions)?|disclaimers?|declaration)\b/;
  var Y_ATTEST_V = /\b(tick|check|click|tap|press|accept|agree|confirm|sign|complete|fill|do|handle|mark|select)\b/;
  var Y_ORDER = /\b(place|submit|confirm|complete|finish|finali[sz]e|make|put through|send|process) (the |my |this |our |an? )?(demo )?(order|purchase)s?\b|\bpay (now|for (it|this|that|them|me|my order|the order|everything))\b|\b(complete|finish) (the |my )?check ?out\b|\bclick (on )?(the )?place (demo )?order\b/;
  var Y_DETAILS = /\b(fill|enter|type|put|add|complete|do|input|key|write)( in| out| up)?\b[^?.!]{0,25}\b(details|info|information|name|e-?mail|address|form|fields?|contact( info| details)?|organi[sz]ation|lab name|shipping|billing|phone( number)?|application)\b/;
  function onCheckout(pg) { return /^checkout/.test((pg && pg.route) || ''); }
  function gateUp() { try { var d = W.document && W.document.documentElement; return !!(d && typeof d.getAttribute === 'function' && d.getAttribute('data-gate') === 'open'); } catch (x) { return false; } }
  function firstOnPage(qs) { for (var i = 0; i < qs.length; i++) if (onPage(qs[i])) return qs[i]; return null; }
  function yoursKind(t, e) {
    if (Y_ASK.test(t) && !YOUQ.test(t)) return '';                      // "how do I place an order?" is a question
    if (Y_GATE.test(t) && Y_GATE_V.test(t) && !/\b(bids?|offers?)\b/.test(t)) return 'gate';
    if (Y_ATTEST.test(t) && Y_ATTEST_V.test(t) && !/\b(bids?|offers?|search)\b/.test(t)) return 'attest';
    if (e.cs.length || e.items.length || /\bbid ?list\b/.test(t)) return '';   // "place an order for 20 reta" is shopping
    if (Y_ORDER.test(t)) return 'order';
    if (Y_DETAILS.test(t) && !/\b(search|demo|sample|bid ?list|cart|basket)\b/.test(t)) return 'details';
    return '';
  }
  function yoursHtml(lead, extra) {
    return wrap(p(esc(lead)) + (extra || '') + note('I point, you tap: I never fill in personal details, tick the research-use attestation, accept a bid or place an order for you.'));
  }
  // a hand-over always carries an action of its own (at least a nod): a reply with none lets the director run the words
  // as a page command ("click accept on the gate" -> click "accept"), which would only end in "I can't find that"
  function hYours(kind, pg) {
    var r = hYours0(kind, pg);
    if (/^yours:/.test(r.intent || '') && !(r.actions || []).length) r.actions = [{ type: 'emote', mood: 'happy' }];
    return r;
  }
  function hYours0(kind, pg) {
    var g = GG(), co = onCheckout(pg), n = g.cart.count(), tgt, say;
    var total = n ? money(g.cart.total()) + ' across ' + plural(g.cart.byVendor().length, 'vendor') : '';
    var CH = ['What does research use only mean?', 'How do I pay?'];
    setPending(null);
    if (kind === 'gate') {
      if (gateUp()) {
        tgt = firstOnPage(['text:I am 21', 'text:Enter the storefront']);
        say = 'The research-use gate is yours to accept: only you can confirm you’re 21 or older and buying for lab research. ' + YOURS;
        return R({ say: say, intent: 'yours:gate', voice: ['agent.yours'], html: yoursHtml(say), actions: tgt ? [{ type: 'point', target: tgt }] : [], chips: CH });
      }
      if (!co) {
        say = 'The research-use gate is always yours to accept, never mine, and you’re already through it. Checkout asks you to confirm research use again on every order.';
        return R({ say: say, intent: 'yours:gate-done', voice: ['tour.buy.7'], html: yoursHtml(say), chips: n ? ['Checkout', 'What does research use only mean?'] : CH });
      }
      kind = 'attest';                                                      // on checkout, "the gate" is the attestation
    }
    var ATT_Q = ['text:These products are for laboratory research', 'text:laboratory research use only', 'text:I am 21', 'see:Research-use attestation'];
    if (kind === 'attest' && (tgt = firstOnPage(ATT_Q))) {
      say = pg.route === 'apply' ? 'These declarations are yours to confirm, never mine, so I won’t tick them. ' + YOURS : 'The research-use attestation is yours: only you can confirm the work is lab research, so I won’t tick it. ' + YOURS;
      return R({ say: say, intent: 'yours:attest', voice: pg.route === 'apply' ? ['agent.yours'] : ['tour.buy.7', 'agent.yours'], html: yoursHtml(say), actions: [{ type: 'point', target: tgt }], chips: CH });
    }
    if (!co && (kind === 'order' || kind === 'attest' || (kind === 'details' && !firstOnPage(['field:Organisation', 'field:Company', 'field:Email'])))) {
      if (!n) return R({ say: kind === 'details' ? 'Your details are only asked at checkout, and they’re yours to enter. Your cart is empty for now: name a compound and I’ll find the best offer.' : 'Your cart is empty, so there’s no order to place yet. Name a compound and I’ll line up the best offer.',
        intent: 'checkout:empty', chips: ['Add the cheapest BPC-157 to my cart', 'What’s on my Bid List?'] });
      say = 'Here’s checkout: ' + total + ', no payment taken. Your details, the research-use attestation and placing the order are yours; I point, you tap.';
      return R({ say: fit([say, 'Here’s checkout: ' + total + '. Your details, the attestation and placing the order are yours; I point, you tap.']), intent: 'yours:' + kind + '-nav', mood: 'happy', voice: ['checkout', 'tour.buy.7'],
        html: yoursHtml(say, cartSummaryHtml()), actions: goAndLook(pg, 'checkout', {}, null).concat([{ type: 'point', target: 'field:Organisation' }]), chips: CH.concat(['Turn my cart into a bid instead']) });
    }
    if (kind === 'order') {
      tgt = firstOnPage(['text:Place demo order', 'text:Place order']);
      if (tgt) say = fit(['Placing the order is yours, so I won’t press it: ' + total + ', no payment taken here. ' + YOURS, 'Placing the order is yours, so I won’t press it. ' + YOURS]);
      else {
        tgt = firstOnPage(['text:Review orders', 'text:Continue to attestation', 'text:Continue']);
        say = 'Placing the order is yours, and it comes last: finish this step first, then Place demo order. ' + YOURS;
      }
      return R({ say: say, intent: 'yours:order', voice: ['tour.buy.7', 'agent.yours'], html: yoursHtml(say, n ? cartSummaryHtml() : ''), actions: tgt ? [{ type: 'point', target: tgt }] : [], chips: CH.concat(['Turn my cart into a bid instead']) });
    }
    if (kind === 'attest') {
      tgt = firstOnPage(['text:Continue to attestation', 'text:Continue', 'see:attestation']);
      say = 'The research-use attestation is yours to confirm, never mine. It’s the next step: finish this one first. ' + YOURS;
      return R({ say: say, intent: 'yours:attest', voice: ['tour.buy.7', 'agent.yours'], html: yoursHtml(say), actions: tgt ? [{ type: 'point', target: tgt }] : [], chips: CH });
    }
    // details: the first personal field on this page (checkout or the vendor application)
    tgt = firstOnPage(['field:Organisation', 'field:Company', 'field:Contact name', 'field:Email', 'field:Work email']);
    var demo = onPage('text:Fill demo details');
    say = (pg.route === 'apply' ? 'The application is yours to fill in: I never type company or personal details for you. ' : 'Your details are yours to enter: I never type names, emails or addresses for you. ') + (tgt ? 'Start here. ' + YOURS : '');
    return R({ say: say.trim(), intent: 'yours:details', voice: tgt ? ['agent.yours'] : ['tour.buy.7'], html: yoursHtml(say, demo ? p('For a quick look, the <b>Fill demo details</b> button on this page fills sample data. That tap is yours too.') : ''),
      actions: tgt ? [{ type: 'point', target: tgt }] : [], chips: CH });
  }
  function hCartToBid() {
    var g = GG();
    if (!g.cart.count()) return R({ say: 'Your cart is empty. Add a few things first, or tell me what to put on a Bid List.', intent: 'cart:tobid-empty', chips: ['Put 20 reta 10mg on my Bid List'] });
    mutating(function () { g.cart.toBidList(); });
    var r = hBidShow({ t: '' }); r.say = clip(r.say.replace(/^Your Bid List: /, 'Moved your cart to your Bid List: ').replace(/^Your Bid List has /, 'Moved your cart to your Bid List: it has ')); r.intent = 'cart:tobid';
    return r;
  }
  function hCartRemove(e) {
    var g = GG(), items = g.cart.items(), hit = items.filter(function (it) { return (e.c && it.listing.compound === e.c.name) || (e.v && it.vendor.slug === e.v.slug); });
    if (!hit.length) return R({ say: 'That isn’t in your cart.', intent: 'cart:remove-none', chips: ['Show my cart'] });
    mutating(function () { hit.forEach(function (it) { g.cart.remove(it.listing.id); }); });
    return R({ say: 'Removed ' + listJoin(hit.map(function (it) { return it.listing.compound + ' ' + it.listing.size; })) + '. Cart total ' + money(g.cart.total()) + '.', intent: 'cart:remove', actions: lookAt('cart'), chips: ['Show my cart'] });
  }
  function hCartClear() { mutating(function () { GG().cart.clear(); }); return R({ say: 'Cart cleared.', intent: 'cart:clear', actions: lookAt('cart') }); }

  // ================================================================== NAVIGATION
  var NAV = [
    { rx: /\bheat ?map\b|\bdemand map\b|\b(buyer|buying) (activity )?map\b|\bglobe\b|\bworld map\b/, route: 'intelligence', target: 'heatmap', label: 'the heat map' },
    { rx: /\b(market )?signals\b/, route: 'intelligence', target: 'signals', label: 'market signals' },
    { rx: /\b(vendor )?rankings?\b|\bleaderboard\b/, route: 'intelligence', target: 'rankings', label: 'vendor rankings' },
    { rx: /\b(rising|trending|fast.rising)( compounds)?\b/, route: 'intelligence', target: 'rising', label: 'rising compounds' },
    { rx: /\bintelligence\b|\bintel\b|\bmarket (data|insights?|overview)\b/, route: 'intelligence', label: 'Intelligence' },
    { rx: /\bmy (latest |last |current |live )?(bids?|bid requests?|auction)\b|\bbid (room|board|view)\b|\bauction room\b/, route: 'bid', label: 'your bids' },
    { rx: /\b(recent )?bids won\b|\brecent (bids|wins)\b|\bwon bids\b|\blive (bids?|board|feed|wins)\b|\b(bid|wins) feed\b|\bthe board\b|\bpublic ledger\b/, route: 'bids-won', label: 'Live bids' },
    { rx: /\bvendor ?desk\b|\b(vendor|seller|supplier)('?s)? (side|view|inbox|dashboard)\b/, route: 'vendor-desk', label: 'the Vendor desk' },
    { rx: /\bbid list\b/, open: 'openBidList', target: 'bidlist', label: 'your Bid List' },
    { rx: /\bbidding\b|\bbid page\b|\bhow bidding works\b/, route: 'bidding', label: 'Bidding' },
    { rx: /\bcoa (library|page|list)\b|\b(lab reports?|coas|certificates)( page| library)?\b|\blibrary\b/, route: 'coas', label: 'the COA library' },
    { rx: /\b(vendor )?pricing( page)?\b|\bvendor plans?\b/, route: 'pricing', label: 'vendor pricing' },
    { rx: /\bapply( page)?\b|\bvendor (application|sign ?up)\b|\bapplication\b/, route: 'apply', label: 'the vendor application' },
    { rx: /\bcheck ?out\b/, route: 'checkout', label: 'checkout' },
    { rx: /\b(my )?(cart|basket|bag)\b/, open: 'openCart', target: 'cart', label: 'your cart' },
    { rx: /\btrack(ing)?\b|\bmy orders?\b|\border status\b/, route: 'track', label: 'order tracking' },
    { rx: /\babout( page| us| the grey)?\b|\bcompliance( center| page)?\b|\bstandards?\b/, route: 'about', label: 'About' },
    { rx: /\b(all )?vendors( page| list| directory)?\b|\bdirectory\b/, route: 'vendors', label: 'the vendor directory' },
    { rx: /\bcatalog(ue)?\b|\b(all )?compounds( page| list)?\b|\bmarket board\b|\bproducts\b|\bthe shop\b|\bthe store\b/, route: 'compounds', label: 'the catalog' },
    { rx: /\bhome( ?page)?\b|\bstart page\b|\bfront page\b|\bmain page\b|\blanding page\b|\bthe start\b/, route: 'home', label: 'the home page' }
  ];
  var NAVVERB = /^(please )?(take me|bring me|go|go to|goto|open|show me|show|navigate|jump|head|let'?s go|pull up|bring up|visit|load|switch to|i want to see|can i see|can you show me|can you open|could you open|where('?s| is) the|get me to|lead me)\b|\b(take|bring|get) me (to|back to)\b|\b(go|head|jump|navigate) (to|over to|back to)\b|\bopen (up )?(the |my )?\b/;
  function navTarget(t, e) {
    if (e.v && !e.c && /\b(open|go to|take me to|show me|pull up|visit|bring up|profile|page)\b/.test(t)) return { route: 'vendor', params: { slug: e.v.slug }, target: 'vendor:' + e.v.slug, label: e.v.name };
    if (e.c && !e.v && /\b(open|go to|take me to|pull up|visit|bring up|page)\b/.test(t)) return { route: 'compound', params: { slug: e.c.slug }, target: 'compound:' + e.c.slug, label: e.c.name };
    for (var i = 0; i < NAV.length; i++) if (NAV[i].rx.test(t)) return NAV[i];
    return null;
  }
  function hNav(nav, e, pg) {
    var g = GG();
    if (nav.open) {
      var whatN = nav.open === 'openCart' ? g.cart.count() : g.bidList.count();
      return R({ say: 'Here’s ' + nav.label + (whatN ? ': ' + plural(whatN, nav.open === 'openCart' ? 'vial' : 'item') + '.' : '. It’s empty for now.'), intent: 'nav:' + nav.open,
        actions: [{ type: 'walkTo', target: nav.target }, { type: nav.open }], chips: nav.open === 'openCart' ? ['Checkout', 'Turn my cart into a bid'] : ['Send my Bid List out to bid', 'How does bidding work?'] });
    }
    if (nav.route === 'checkout') return hCheckout(pg);
    var params = nav.params || {};
    if (nav.route === 'bid') { var req = reqFor(e, pg); if (!req) return hBidStatus(e, pg); params = { id: req.id }; }
    if (nav.route === 'track') {
      var acc = g.bids.all().filter(function (r) { return r.order; })[0];
      if (e.order) params = { order: e.order }; else if (acc) params = { order: acc.order.id };
    }
    var here = isOn(pg, nav.route, params);
    var acts = here ? (nav.target ? [{ type: 'walkTo', target: nav.target }, { type: 'highlight', target: nav.target }] : []) : goAndLook(pg, nav.route, params, nav.target || (nav.route === 'vendor' || nav.route === 'compound' ? null : null));
    if (nav.route === 'vendor') topic('vendor', V(params.slug));
    if (nav.route === 'compound') topic('compound', C(params.slug));
    var extra = nav.target === 'heatmap' ? demandLine() : nav.route === 'vendor' ? vendorLine(V(params.slug), true) : nav.route === 'compound' ? compoundLine(C(params.slug), true) : '';
    var glue = nav.route === 'vendor' || nav.route === 'compound';
    var sayN = here ? 'You’re on ' + nav.label + ' already' + (nav.target ? '; here it is.' : '.') + (extra ? ' ' + cap(extra) : '') : 'Taking you to ' + nav.label + (extra ? (glue ? ': ' + extra : '. ' + extra) : '.');
    return R({ say: sayN, mood: 'happy', intent: 'nav:' + nav.route,
      html: wrap(p(esc(sayN))),
      actions: acts, chips: navChips(nav.route, params) });
  }
  // open a vendor's page for the visitor ("click on the top vendor for me", "open the first one")
  function openV(v, pg, lead) {
    var acts = isOn(pg, 'vendor', { slug: v.slug }) ? lookAt('vendor:' + v.slug) : goAndLook(pg, 'vendor', { slug: v.slug }, null);
    topic('vendor', v);
    var say = lead || 'Opening ' + v.name + ': Grey Score ' + score1(v.grey_score) + ', ' + bandLabel(v.grey_score) + '.';
    return R({ say: say, html: wrap(p(esc(say))), intent: 'nav:vendor', mood: 'happy', actions: acts, chips: navChips('vendor', { slug: v.slug }) });
  }
  var TOP_OPEN = /\b(click|tap|open|select|pick|choose|go to|take me to|show me|visit|bring up)( on| up)? (the )?(very )?(top|best|highest[- ]?(rated|scor\w*|ranked)|best[- ]?(rated|scor\w*|ranked)|number one|#1|no\.? ?1|most trusted|top[- ]?(rated|ranked))( rated| scored| ranked)? (vendor|seller|supplier|lab|shop|company|one)\b/;
  function hOpenTop(t, e, pg) {
    var g = GG(), all = g.rankedVendors('score').filter(realV), ctry = e.country && e.country !== '?' ? e.country : '';
    var list = ctry ? all.filter(function (x) { return g.shipsTo(ctry).indexOf(x) >= 0; }) : all, v = list[0] || all[0];
    remember('vendor', list.slice(0, 5).map(function (x) { return x.slug; }));
    var tie = list[1] && list[1].grey_score === v.grey_score ? 'joint ' : '';
    return openV(v, pg, 'Opening ' + v.name + ', ' + tie + 'top by Grey Score' + (ctry ? ' among vendors shipping to ' + ctry : '') + ' at ' + score1(v.grey_score) + '.');
  }
  function navChips(route, params) {
    if (route === 'vendor') { var v = V(params.slug); return v ? ['Is ' + shortName(v) + ' legit?', 'Cheapest listing here', 'Show the score breakdown'] : []; }
    if (route === 'compound') { var c = C(params.slug); return c ? ['Who’s best for ' + c.name + '?', 'Cheapest ' + c.name, 'Put 10 ' + c.name + ' on my Bid List'] : []; }
    if (route === 'intelligence') return ['Where is demand highest?', 'What’s rising?', 'Top vendors by Grey Score'];
    if (route === 'coas') return ['Which vendors failed lab testing this year?', 'Highest purity COA', 'Which COAs are pending?'];
    if (route === 'bidding') return ['Put 20 reta 10mg and 10 bpc on my Bid List', 'Send my cart out to bid', 'Show me live bids'];
    if (route === 'vendors') return ['Top vendors by Grey Score', 'Who ships to my country?', 'Fastest shipping vendors'];
    if (route === 'compounds') return ['What’s rising?', 'Cheapest Retatrutide', 'Best tested BPC-157'];
    if (route === 'pricing' || route === 'apply') return ['How do you vet vendors?', 'How does the Grey Score work?'];
    if (route === 'bids-won') return ['Who’s winning the most bids?', 'How much do people save?', 'How does bidding work?'];
    if (route === 'vendor-desk') return DESK_CHIPS[deskLang()].slice(0, 4);
    if (route === 'about') return ['How do you vet vendors?', 'What does research use only mean?'];
    if (route === 'track') return ['My order is late', 'Talk to a person'];
    return [];
  }
  function demandLine() { var h = GG().data.heat.slice().sort(function (a, b) { return b.activity - a.activity; }); return 'Buyer activity is highest in ' + listJoin(h.slice(0, 3).map(function (x) { return theC(x.country); })) + '.'; }
  function vendorLine(v, bare) { return v ? (bare ? '' : v.name + ': ') + 'Grey Score ' + score1(v.grey_score) + ', ' + bandLabel(v.grey_score) + ', #' + v.rank + ' of ' + GG().vendors().length + '.' : ''; }
  function compoundLine(c, bare) { if (!c) return ''; var l = GG().cheapest(c); return (bare ? '' : c.name + ': ') + plural(inStockVendors(c).length, 'vendor') + ' in stock' + (l ? ', from ' + sayMg(l.price_mg) : '') + '.'; }
  function inStockVendors(c, size) { return uniq(GG().listings({ compound: c, size: size || undefined, inStock: true }).map(function (l) { return l.vendor_slug; })); }

  // ================================================================== VENDORS
  function vendorFacts(v) {
    var ls = v.listings, stale = ls.filter(function (l) { return freshness(l) === 'stale'; }).length, none = ls.filter(function (l) { return freshness(l) === 'none' && !GG().bestCoa(l); }).length;
    var dimsS = v.score_dims.slice().sort(function (a, b) { return b.value - a.value; });
    return { stale: stale, none: none, best: dimsS[0], worst: dimsS[dimsS.length - 1], second: dimsS[1], inStock: ls.filter(function (l) { return l.in_stock; }).length };
  }
  var VERDICT = {
    excellent: 'One of the best-documented vendors on The Grey.',
    strong: 'One of the stronger vendors on The Grey: good evidence across the board.',
    fair: 'Middle of the pack: decent evidence, with gaps worth checking.',
    watch: 'Proceed carefully: the evidence is thin in places.',
    'high-risk': 'I’d look elsewhere unless you have a reason: the evidence is weak.'
  };
  function hVendor(v, pg, why) {
    if (v.slug === 'grey-demo-peptides' && why === 'legit') {
      topic('vendor', v);
      return R({ say: 'Grey Demo Peptides looks like a placeholder from the staging dataset, as the name suggests, so treat its numbers as illustrative. On paper: ' + score1(v.grey_score) + ', #' + v.rank + ' of ' + GG().vendors().length + '.', intent: 'vendor:demo', mood: 'neutral', actions: lookAt('vendor:' + v.slug),
        chips: ['Top vendors by Grey Score', 'How does the Grey Score work?'] });
    }
    var f = vendorFacts(v), n = GG().vendors().length, b = band(v.grey_score);
    topic('vendor', v); lastQuery('vendor', { v: v.slug });
    var watch = [];
    if (v.coa_pending) watch.push(plural(v.coa_pending, 'COA') + ' still pending verification');
    if (f.stale) watch.push(plural(f.stale, 'listing') + ' with a COA over 6 months old');
    if (f.none) watch.push(plural(f.none, 'listing') + ' with no COA on file');
    if (!v.ships_worldwide) watch.push('ships within ' + v.region + ' only');
    if (v.on_time_pct < 90) watch.push(v.on_time_pct + '% on-time delivery');
    if (v.response_hours > 24) watch.push('slow replies (about ' + v.response_hours + ' hours)');
    because(v.name + ' sits at ' + score1(v.grey_score) + ' because its strongest dimension is ' + low(f.best.label) + ' (' + score1(f.best.value) + ') and its weakest is ' + low(f.worst.label) + ' (' + score1(f.worst.value) + '). Testing counts 30% of the score.');
    var weak = v.response_hours > 24 ? 'slow to reply' : v.on_time_pct < 90 ? 'on time only ' + v.on_time_pct + '%' : v.coa_pending ? plural(v.coa_pending, 'COA') + ' pending' : f.stale ? 'some stale COAs' : f.none ? 'gaps in COA coverage' : 'weakest on ' + low(f.worst.label);
    var safer = /^(fair|watch|high-risk)$/.test(b) ? GG().rankedVendors('score').filter(function (x) { return x !== v && x.slug !== 'grey-demo-peptides' && x.grey_score > v.grey_score && (x.region === v.region || (v.ships_worldwide ? x.ships_worldwide : GG().shipsTo(v.region).indexOf(x) >= 0)); })[0] : null;
    var verdict = { excellent: 'Yes, one of the best documented', strong: 'Yes, solid', fair: 'Fair, not great', watch: 'Proceed carefully', 'high-risk': 'I’d skip them' }[b] || bandLabel(v.grey_score);
    var facts = score1(v.grey_score) + ' (#' + v.rank + ' of ' + n + '). ' + v.coa_verified + ' of ' + v.coa_count + ' COAs verified at ' + F().pct(v.avg_purity) + ', but ' + weak + '.';
    var sayTxt = why === 'legit' ? fit([shortName(v) + ': ' + verdict + '. ' + facts + (safer ? ' Safer bet: ' + shortName(safer) + ' ' + score1(safer.grey_score) + '.' : ''), shortName(v) + ': ' + verdict + '. ' + facts, verdict + ': ' + score1(v.grey_score) + ' (#' + v.rank + ' of ' + n + '), ' + weak + '.'])
      : fit([v.name + ': ' + score1(v.grey_score) + ', ' + bandLabel(v.grey_score) + ', #' + v.rank + ' of ' + n + '. ' + v.coa_verified + ' of ' + v.coa_count + ' COAs verified at ' + F().pct(v.avg_purity) + '; ' + weak + '.', shortName(v) + ': ' + score1(v.grey_score) + ', #' + v.rank + ' of ' + n + '; ' + weak + '.']);
    return R({ say: sayTxt, mood: b === 'strong' || b === 'excellent' ? 'proud' : b === 'fair' ? 'neutral' : 'concerned', intent: 'vendor:' + (why || 'profile'),
      html: wrap(vendorCard(v, { noActs: true }) + p(esc(VERDICT[b]) + (safer ? ' Safer bet that delivers to the same places: <b>' + esc(safer.name) + '</b> (' + score1(safer.grey_score) + ').' : '')) +
        stats([[score1(v.grey_score), 'Grey Score'], ['#' + v.rank, 'of ' + n], [v.coa_verified + '/' + v.coa_count, 'COAs verified'], [F().pct(v.avg_purity), 'avg purity'], [v.on_time_pct + '%', 'on time'], [v.response_hours + 'h', 'reply time']]) +
        scoreBars(v) +
        (v.badge ? p(tag('fresh', v.badge.label) + ' ' + esc(v.badge.title)) : '') +
        p('<b>Strengths:</b> ' + esc(f.best.label) + ' (' + score1(f.best.value) + '), ' + esc(low(f.second.label)) + ' (' + score1(f.second.value) + '). Tested by ' + esc(listJoin(v.labs)) + '.') +
        (watch.length ? p('<b>Watch:</b> ' + esc(watch.join('; ')) + '.') : '') +
        p('Pays by ' + esc(v.payments) + '. Buyer rating ' + v.rating.toFixed(1) + '★ from ' + v.rating_count + ' ratings (illustrative).') +
        note('A Grey Score is evidence, not a guarantee; each COA covers one lot. ' + ILLUS) +
        btns([btn('Open profile', { type: 'navigate', route: 'vendor', params: { slug: v.slug } }, true), btn('Show score breakdown', { type: 'show', target: 'score:' + v.slug }), askBtn('Cheapest at ' + shortName(v))])),
      actions: lookAt('vendor:' + v.slug), chips: ['Cheapest listing at ' + shortName(v), 'Compare ' + shortName(v) + ' with ' + shortName(safer || rival(v)), 'Why?'] });
  }
  function rival(v) { var all = GG().rankedVendors('score').filter(function (x) { return x !== v && x.slug !== 'grey-demo-peptides'; }); return all.filter(function (x) { return x.region === v.region; })[0] || all[0]; }
  function hCompareVendors(vs, c, pg) {
    vs = vs.slice(0, 3); var g = GG();
    lastQuery('compareV', { vs: vs.map(function (v) { return v.slug; }), c: c ? c.slug : '' }); topic('vendor', vs[0]); st().vendors = vs.map(function (v) { return v.slug; });
    var rows = [
      ['Grey Score', function (v) { return scorePill(v.grey_score, true); }, function (v) { return v.grey_score; }, 1],
      ['Rank', function (v) { return '#' + v.rank; }, function (v) { return -v.rank; }, 1],
      ['Region', function (v) { return esc(v.region); }], ['Ships', function (v) { return v.ships_worldwide ? 'Worldwide' : esc(v.region) + ' only'; }],
      ['Avg shipping', function (v) { return esc(range(v.ship_days)) + ' days'; }, function (v) { return -v.ship_days[0]; }, 1],
      ['COAs verified', function (v) { return v.coa_verified + ' of ' + v.coa_count; }, function (v) { return v.coa_verified; }, 1],
      ['Avg purity', function (v) { return F().pct(v.avg_purity); }, function (v) { return v.avg_purity; }, 1],
      ['Labs', function (v) { return String(v.labs.length); }, function (v) { return v.labs.length; }, 1],
      ['On time', function (v) { return v.on_time_pct + '%'; }, function (v) { return v.on_time_pct; }, 1],
      ['Reply time', function (v) { return v.response_hours + 'h'; }, function (v) { return -v.response_hours; }, 1],
      ['Listings', function (v) { return String(v.listings.length); }],
      ['From', function (v) { return pmg(v.min_price_mg); }, function (v) { return -v.min_price_mg; }, 1]
    ];
    var wins = vs.map(function () { return 0; });
    var body = rows.map(function (r) {
      var best = r[2] ? Math.max.apply(null, vs.map(r[2])) : null;
      return [esc(r[0])].concat(vs.map(function (v, i) { var w = r[2] && r[2](v) === best && vs.filter(function (x) { return r[2](x) === best; }).length === 1; if (w && r[3]) wins[i]++; return w ? '<b>' + r[1](v) + '</b>' : r[1](v); }));
    });
    var lead = vs[0].grey_score === vs[1].grey_score ? null : vs.slice().sort(function (a, b) { return b.grey_score - a.grey_score; })[0];
    var cHtml = '', cSay = '';
    if (c) {
      var ls = vs.map(function (v) { return g.listings({ compound: c, vendor: v.slug, sort: 'price' }); });
      cHtml = p('<b>' + esc(c.name) + '</b> at each:') + table(['', '$/mg', 'Stock', 'COA'], [].concat.apply([], vs.map(function (v, i) { return ls[i].length ? ls[i].map(function (l) { return [esc(shortName(v)) + ' <span class="lb-meta">' + esc(l.size) + '</span>', pmg(l.price_mg), l.in_stock ? 'In stock' : 'Out', evidenceMini(l)]; }) : [[esc(shortName(v)), '—', 'Not listed', '']]; })), [1]);
      var cheapest = vs.map(function (v, i) { return ls[i].filter(function (l) { return l.in_stock; })[0]; }).filter(Boolean).sort(function (a, b) { return a.price_mg - b.price_mg; })[0];
      if (cheapest) { cSay = ' On ' + c.name + ', ' + shortName(V(cheapest.vendor_slug)) + ' is cheaper at ' + sayMg(cheapest.price_mg) + '.'; remember('listing', [cheapest.id]); }
      else cSay = ' Neither has ' + c.name + ' in stock.';
      topic('compound', c);
    }
    because(lead ? lead.name + ' leads on Grey Score (' + score1(lead.grey_score) + ' vs ' + vs.filter(function (x) { return x !== lead; }).map(function (x) { return score1(x.grey_score); }).join(' and ') + '), which weighs testing 30%, COA freshness 20%, pricing and fulfilment 15% each, labs and responsiveness 10% each.' : 'They tie on Grey Score, so it comes down to the rows: price, shipping and testing.');
    var sw = vs.map(function (v) { return shortName(v) + ' ' + score1(v.grey_score); }).join(' vs ');
    var PH = { 'Grey Score': 'scores higher', 'Avg shipping': 'ships faster', 'COAs verified': 'has more verified COAs', 'Avg purity': 'tests purer', 'Labs': 'uses more labs', 'On time': 'is more often on time', 'Reply time': 'replies quicker', 'From': 'starts cheaper' };
    var winsOf = function (v) {
      var out = rows.filter(function (r) { return r[2] && PH[r[0]] && vs.every(function (x) { return x === v || r[2](x) < r[2](v); }); }).map(function (r) { return PH[r[0]]; });
      if (v.ships_worldwide && vs.some(function (x) { return x !== v && !x.ships_worldwide; })) out.splice(1, 0, 'ships worldwide');
      return out;
    };
    var plain = vs.length === 2 ? vs.map(function (v) { var w = winsOf(v); return w.length ? shortName(v) + ' ' + listJoin(w.slice(0, 3)) : ''; }).filter(Boolean).join('; ') : '';
    var cmpSay = fit([sw + '. ' + (plain ? cap(plain) + '.' : (lead ? shortName(lead) + ' has the edge on evidence.' : 'Dead even on score.')) + cSay,
      sw + '. ' + (plain ? cap(plain) + '.' : '') ,
      sw + '. ' + (lead ? shortName(lead) + ' has the edge on evidence.' : 'Dead even on score.') + cSay]);
    var look = lookAt('vendor:' + vs[0].slug).concat(present('vendor:' + vs[1].slug) ? [{ type: 'highlight', target: 'vendor:' + vs[1].slug }] : []);
    return R({ say: cmpSay, intent: 'vendor:compare', mood: 'thinking', actions: look,
      html: wrap(table([''].concat(vs.map(function (v) { return shortName(v); })), body) + cHtml + note('Bold = better on that row. ' + ILLUS) +
        btns(vs.map(function (v) { return btn('Open ' + shortName(v), { type: 'navigate', route: 'vendor', params: { slug: v.slug } }); }))),
      chips: c ? ['Add the cheaper one to my cart', 'Who’s best for ' + c.name + '?'] : ['Is ' + shortName(vs[0]) + ' legit?', 'Compare them on Retatrutide', 'Why?'] });
  }
  function hTopVendors(e, by) {
    var n = topNIn(e.t, 5), g = GG(), list;
    if (by === 'purity') list = g.rankedVendors('purity');
    else if (by === 'price') list = g.rankedVendors('price');
    else list = g.rankedVendors('score');
    list = list.filter(realV);
    if (e.country && e.country !== '?') list = list.filter(function (v) { return g.shipsTo(e.country).indexOf(v) >= 0; });
    var wwOnly = /\b(worldwide|international\w*|globally|ship(s)? anywhere)\b/.test(e.t || '');
    if (wwOnly) list = list.filter(function (v) { return v.ships_worldwide; });
    list = list.slice(0, n);
    remember('vendor', list.map(function (v) { return v.slug; })); lastQuery('top', { by: by, n: n, country: e.country || '' });
    var label = by === 'purity' ? 'average purity' : by === 'price' ? 'lowest price per mg' : 'Grey Score';
    because(by === 'score' || !by ? 'Ranked by Grey Score: testing and purity 30%, COA freshness 20%, price transparency 15%, fulfilment 15%, lab diversity 10%, responsiveness 10%.' : 'Ranked by ' + label + ' straight from the listings and COAs.');
    return R({ say: 'Top ' + list.length + ' by ' + label + (e.country && e.country !== '?' ? ' shipping to ' + e.country : '') + (wwOnly ? ' that ship worldwide' : '') + (list.length > 3 ? ', led by ' : ': ') + listJoin(list.slice(0, 3).map(function (v) { return shortName(v) + ' ' + (by === 'purity' ? F().pct(v.avg_purity) : by === 'price' ? usd(v.min_price_mg) : score1(v.grey_score)); })) + '.' + (by === 'score' || !by ? ' Nobody is 8+ yet.' : ''), mood: 'proud', intent: 'vendor:top',
      html: wrap(table(['Vendor', 'Score', by === 'purity' ? 'Purity' : by === 'price' ? 'From $/mg' : 'COAs'], list.map(function (v, i) { return [(i + 1) + '. ' + esc(v.name) + sub(esc(v.region) + (v.ships_worldwide ? ' · ships worldwide' : '')), scorePill(v.grey_score), by === 'purity' ? F().pct(v.avg_purity) : by === 'price' ? usd(v.min_price_mg) : v.coa_verified + '/' + v.coa_count]; }), [2]) +
        note('Scores run ' + score1(scoreSpread()[0]) + '–' + score1(scoreSpread()[1]) + ' today. ' + ILLUS) + btns([btn('See all vendors', { type: 'navigate', route: 'vendors' }), btn('Vendor rankings', { type: 'show', target: 'rankings' })])),
      actions: lookAt('rankings'), chips: ['Is ' + shortName(list[0]) + ' legit?', 'Compare ' + shortName(list[0]) + ' and ' + shortName(list[1] || list[0]), 'Which vendor has the best testing?'] });
  }
  function hRegion(country, continent, e) {
    var g = GG(), names = continent ? REGIONS[continent] : [country];
    var based = g.vendors().filter(function (v) { return names.indexOf(v.region) >= 0; }).sort(function (a, b) { return b.grey_score - a.grey_score; });
    var ww = g.vendors().filter(function (v) { return v.ships_worldwide && names.indexOf(v.region) < 0; }).length;
    var where = continent ? (continent === 'eu' ? 'the EU' : continent.split(' ').map(cap).join(' ')) : country;
    remember('vendor', based.map(function (v) { return v.slug; })); lastQuery('region', { country: country, continent: continent });
    if (!based.length) return hShipsTo(country, e, 'No vendors are based in ' + where + '. ');
    // CV-04: "Top local: A 6.2; top overall: B 6.9." Overall = the best vendor that delivers there, local or not
    var serves = continent ? based.concat(g.vendors().filter(function (v) { return v.ships_worldwide && names.indexOf(v.region) < 0; })) : g.shipsTo(country);
    var real0 = function (v) { return v.slug !== 'grey-demo-peptides'; };
    var topAll = serves.filter(real0).sort(function (a, b) { return b.grey_score - a.grey_score; })[0] || based[0], topLoc = based.filter(real0)[0] || based[0];
    var tops = topAll === topLoc || topAll.grey_score <= topLoc.grey_score ? 'Top local and overall: ' + shortName(topLoc) + ' ' + score1(topLoc.grey_score) + '.'
      : 'Top local: ' + shortName(topLoc) + ' ' + score1(topLoc.grey_score) + '; top overall: ' + shortName(topAll) + ' ' + score1(topAll.grey_score) + '.';
    var head0 = plural(based.length, 'vendor') + ' based in ' + theC(where) + '. ';
    return R({ say: fit([head0 + tops + ' ' + ww + ' more elsewhere ship worldwide.', head0 + tops, tops]), intent: 'vendor:region',
      voice: ['vendor.region', 'gen.onscreen'],
      html: wrap(p('<b>' + esc(plural(based.length, 'vendor')) + '</b> based in ' + esc(theC(where)) + '. Top local: <b>' + esc(topLoc.name) + '</b> ' + scorePill(topLoc.grey_score) +
          (topAll !== topLoc && topAll.grey_score > topLoc.grey_score ? '; top overall that delivers there: <b>' + esc(topAll.name) + '</b> ' + scorePill(topAll.grey_score) + ' (from ' + esc(topAll.region) + ')' : '') + '.') +
        table(['Vendor', 'Score', 'Arrives'], based.map(function (v) { return [esc(v.name) + sub(v.ships_worldwide ? 'ships worldwide' : 'domestic only'), scorePill(v.grey_score), esc(range(v.ship_days)) + 'd']; })) + note(ww + ' vendors based elsewhere also ship worldwide.')),
      actions: country ? [{ type: 'filter', params: { region: country } }] : [], chips: ['Is ' + shortName(topLoc) + ' legit?', 'Who ships to ' + (country ? theC(country) : 'my country') + '?', topAll !== topLoc ? 'Compare ' + shortName(topLoc) + ' and ' + shortName(topAll) : 'Top vendors by Grey Score'] });
  }
  function hShipsTo(country, e, prefix, pg) {
    var g = GG();
    if (!country || country === '?') {
      st().shopper.step = 'country';
      return R({ say: 'Where should it ship? Tell me your country and I’ll only show vendors that deliver there.', intent: 'ship:ask-country', chips: ['United States', 'United Kingdom', 'Canada', 'Australia', 'Germany'] });
    }
    var vs = g.shipsTo(country), local = vs.filter(function (v) { return v.region === country; });
    remember('vendor', vs.map(function (v) { return v.slug; })); lastQuery('shipsTo', { country: country, c: e && e.c ? e.c.slug : '' });
    if (e && e.c) return hPrice({ c: e.c.slug, country: country, size: e.size }, e);
    var bestAll = vs.slice().sort(function (a, b) { return b.grey_score - a.grey_score; })[0], bestLocal = local.slice().sort(function (a, b) { return b.grey_score - a.grey_score; })[0];
    var tail = bestLocal && bestAll && bestLocal !== bestAll ? ' Best local: ' + shortName(bestLocal) + ' ' + score1(bestLocal.grey_score) + '; best overall that delivers: ' + shortName(bestAll) + ' ' + score1(bestAll.grey_score) + ' (from ' + bestAll.region + ', ' + range(bestAll.ship_days) + ' days).'
      : bestAll ? ' Best that delivers: ' + shortName(bestAll) + ' ' + score1(bestAll.grey_score) + (bestAll.region !== country ? ' (from ' + bestAll.region + ', ' + range(bestAll.ship_days) + ' days).' : ', based there.') : '';
    var head = (prefix || '') + plural(vs.length, 'vendor') + ' deliver to ' + theC(country) + (local.length ? ' (' + local.length + ' based there).' : ', all shipping worldwide.');
    var flt = local.length ? { region: country } : { worldwide: true }, focus = bestLocal || bestAll;
    return R({ say: fit([head + tail, head + (bestAll ? ' Best that delivers: ' + shortName(bestAll) + ' ' + score1(bestAll.grey_score) + '.' : '')]), intent: 'ship:to',
      actions: [{ type: 'filter', params: flt }].concat(focus ? [{ type: 'walkTo', target: 'vendor:' + focus.slug }, { type: 'highlight', target: 'vendor:' + focus.slug }] : []),
      html: wrap(p((prefix ? esc(prefix) : '') + '<b>' + plural(vs.length, 'vendor') + '</b> deliver to ' + esc(country) + (local.length ? ' (' + local.length + ' based there)' : '') + '. Local first, then by Grey Score:') +
        table(['Vendor', 'Score', 'Arrives'], vs.slice(0, 8).map(function (v) { return [esc(v.name) + sub('from ' + esc(v.region)), scorePill(v.grey_score), esc(range(v.ship_days)) + 'd']; })) + (vs.length > 8 ? note('Plus ' + (vs.length - 8) + ' more.') : '') +
        btns([local.length ? btn('Vendors based in ' + country, { type: 'filter', params: { region: country } }, true) : '', btn('Vendors that ship worldwide', { type: 'filter', params: { worldwide: true } }, !local.length)])),
      chips: ['Cheapest Retatrutide that ships to ' + theC(country), 'Fastest shipping to ' + theC(country), 'Best tested vendors that ship to ' + theC(country)] });
  }
  function hPayments(t) {
    var g = GG(), methods = {};
    g.vendors().forEach(function (v) { v.payments.split(/\s*·\s*/).forEach(function (m) { (methods[m] = methods[m] || []).push(v); }); });
    var keys = Object.keys(methods), n = g.vendors().length, allSame = keys.every(function (k) { return methods[k].length === n; });
    var asked = /\busdc\b/.test(t) ? 'USDC' : /\b(card|credit|debit|visa|mastercard|amex)\b/.test(t) ? 'card' : /\bpaypal\b/.test(t) ? 'PayPal' : /\b(zelle|venmo|cash ?app|apple pay|google pay)\b/.test(t) ? 'that' : '';
    var lead = asked ? (asked === 'card' ? 'No card payments: vendors take ' : 'No vendor lists ' + asked + ' here. They take ') : (allSame ? 'All ' + n + ' vendors accept ' : 'Vendors accept ');
    return R({ say: lead + listJoin(keys) + '. Payment is arranged with the vendor; The Grey never asks for card numbers.', intent: 'payments',
      html: wrap(p(esc(lead) + '<b>' + esc(listJoin(keys)) + '</b>' + (allSame && asked ? ' (all ' + n + ' vendors)' : '') + '.') + (allSame ? '' : table(['Method', 'Vendors'], keys.map(function (k) { return [esc(k), String(methods[k].length)]; }), [1])) +
        p('Payment is arranged directly with the vendor you buy from or whose bid you accept. The Grey’s checkout never asks for card numbers, and nobody from The Grey will ever ask for wallet keys or passwords.')),
      chips: ['Who ships to my country?', 'How does bidding work?'] });
  }
  function hFastest(e) {
    var g = GG(), country = e.country && e.country !== '?' ? e.country : '';
    if (e.c) {
      var pool = g.listings({ compound: e.c, size: e.size || undefined, inStock: true });
      if (country) { var ok = g.shipsTo(country).map(function (v) { return v.slug; }); pool = pool.filter(function (l) { return ok.indexOf(l.vendor_slug) >= 0; }); }
      var arr = function (l) { return V(l.vendor_slug).ship_days; };
      pool.sort(function (a, b) { return arr(a)[0] - arr(b)[0] || arr(a)[1] - arr(b)[1] || a.price_mg - b.price_mg; });
      if (!pool.length) return R({ say: 'Nobody has ' + e.c.name + ' in stock' + (country ? ' for ' + country : '') + ' right now.', intent: 'ship:fast-none' });
      remember('listing', pool.slice(0, 5).map(function (l) { return l.id; })); topic('compound', e.c); lastQuery('fastest', { c: e.c.slug, size: e.size, country: country });
      var l = pool[0], v = V(l.vendor_slug);
      because(shortName(v) + ' delivers in ' + range(v.ship_days) + ' days door to door, the quickest' + (country ? ' among vendors delivering to ' + country : '') + ', the same arrival days the page and the bids use; ties go to the lower price.');
      return R({ say: 'Fastest ' + e.c.name + (country ? ' to ' + theC(country) : '') + ': ' + shortName(v) + ', arrives in ' + range(v.ship_days) + ' days' + (l.ship && parseInt(l.ship, 10) !== v.ship_days[0] ? ' (dispatches in ' + l.ship + ')' : '') + ' at ' + sayMg(l.price_mg) + '.', intent: 'ship:fast',
        html: wrap(listingCard(l, { kicker: 'Fastest delivery', why: 'Arrives in ' + esc(range(v.ship_days)) + ' days door to door' + (dispatchDiffers(l, v) ? '; dispatches in ' + esc(l.ship) : '') + '. ' + esc(cap(evidenceTxt(l))) + '.' }) +
          table(['Vendor', 'Arrives', '$/mg', 'Score'], pool.slice(1, 5).map(function (x) { return [esc(shortName(V(x.vendor_slug))) + sub(esc(x.size)), esc(range(V(x.vendor_slug).ship_days)) + 'd', usd(x.price_mg), scorePill(x.grey_score)]; }), [2])),
        actions: lookAt('listing:' + l.id), chips: ['Cheapest ' + e.c.name, 'Best tested ' + e.c.name, 'Add it to my cart'] });
    }
    var vs = (country ? g.shipsTo(country) : g.vendors()).filter(realV).sort(function (a, b) { return a.ship_days[0] - b.ship_days[0] || a.ship_days[1] - b.ship_days[1] || b.grey_score - a.grey_score; });
    remember('vendor', vs.slice(0, 6).map(function (v) { return v.slug; })); lastQuery('fastest', { country: country });
    return R({ say: 'Fastest vendors' + (country ? ' to ' + country : '') + ': ' + vs.slice(0, 3).map(function (v) { return shortName(v) + ' (' + range(v.ship_days) + ' days)'; }).join(', ') + '.', intent: 'ship:fast-vendors',
      html: wrap(table(['Vendor', 'Arrives', 'Score'], vs.slice(0, 8).map(function (v) { return [esc(v.name) + sub(esc(v.region) + (v.ships_worldwide ? ' · ships worldwide' : '')), esc(range(v.ship_days)) + 'd', scorePill(v.grey_score)]; })) + note('Average dispatch-to-delivery from each vendor’s profile; individual listings show their own shipping time.')),
      chips: ['Fastest Retatrutide', 'Who ships to my country?'] });
  }
  function hVendorListings(v, e) {
    var ls = v.listings.slice().sort(function (a, b) { return a.compound.localeCompare(b.compound) || a.mg - b.mg; });
    topic('vendor', v); remember('listing', ls.map(function (l) { return l.id; }));
    return R({ say: v.name + ' lists ' + plural(ls.length, 'item') + ' across ' + plural(uniq(ls.map(function (l) { return l.compound; })).length, 'compound') + '; ' + ls.filter(function (l) { return l.in_stock; }).length + ' in stock.', intent: 'vendor:listings',
      html: wrap(table(['Listing', '$/mg', 'COA'], ls.map(function (l) { return [esc(l.compound + ' ' + l.size) + sub(usd(l.price_vial) + ' a vial · MOQ ' + (l.moq_n || 1) + (l.in_stock ? '' : ' · out of stock')), usd(l.price_mg), evidenceMini(l)]; }), [1]) + btns([btn('Open ' + shortName(v), { type: 'navigate', route: 'vendor', params: { slug: v.slug } }, true)])),
      chips: ['Cheapest at ' + shortName(v), 'Is ' + shortName(v) + ' legit?'] });
  }
  function hCheapestAt(v, e) {
    var ls = GG().listings({ vendor: v.slug, compound: e.c || undefined, size: e.size || undefined, inStock: true, sort: 'price' });
    if (!ls.length) return R({ say: v.name + ' has nothing' + (e.c ? ' for ' + e.c.name : '') + ' in stock right now.', intent: 'price:at-vendor-none', chips: ['Is ' + shortName(v) + ' legit?'] });
    var l = ls[0]; remember('listing', ls.slice(0, 6).map(function (x) { return x.id; })); topic('vendor', v);
    because('Lowest price per mg among ' + v.name + '’s in-stock listings' + (e.c ? ' of ' + e.c.name : '') + '.');
    return R({ say: 'Cheapest at ' + shortName(v) + (e.c ? ' for ' + e.c.name : '') + ': ' + l.compound + ' ' + l.size + ' at ' + sayMg(l.price_mg) + ' (' + usd(l.price_vial) + ' a vial).', intent: 'price:at-vendor',
      html: wrap(listingCard(l, { kicker: 'Cheapest per mg here', why: esc(cap(evidenceTxt(l))) + '.' }) + (ls.length > 1 ? table(['Listing', '$/mg', 'Vial'], ls.slice(1, 6).map(function (x) { return [esc(x.compound + ' ' + x.size), usd(x.price_mg), usd(x.price_vial)]; }), [1, 2]) : '')),
      actions: lookAt('listing:' + l.id), chips: ['Add it to my cart', 'Is ' + shortName(v) + ' legit?'] });
  }

  // ================================================================== TESTING
  function hBestTested(e) {
    var g = GG(), n = topNIn(e.t || '', 5), country = e.country && e.country !== '?' ? e.country : '';
    var okV = country ? g.shipsTo(country) : null, inC = function (r) { return !okV || okV.indexOf(r.vendor) >= 0; };
    if (e.c) {
      var rows = (country ? g.bestTested(e.c, 100).filter(inC) : g.bestTested(e.c, n)).slice(0, n);
      topic('compound', e.c); lastQuery('bestTested', { c: e.c.slug, country: country });
      if (!rows.length) return R({ say: 'No verified COAs on file for ' + e.c.name + ' yet. ' + plural(g.coas({ compound: e.c, status: 'Pending' }).length, 'is', 'are') + ' pending.', intent: 'test:best-none', chips: ['Pending COAs for ' + e.c.name, 'Cheapest ' + e.c.name] });
      var top = rows[0], tl = g.listings({ compound: e.c, vendor: top.vendor.slug, inStock: true, sort: 'price' })[0];
      remember('vendor', rows.map(function (r) { return r.vendor.slug; }));
      because(top.vendor.name + ' has the highest-purity verified COA on file for ' + e.c.name + ': ' + F().pct(top.purity) + ' from ' + top.coa.lab + ' (batch ' + top.coa.batch + '). I rank by verified purity for that compound, one best report per vendor.');
      return R({ say: 'Best tested ' + e.c.name + (country ? ' shipping to ' + theC(country) : '') + ': ' + shortName(top.vendor) + ', with a verified ' + F().pct(top.purity) + ' COA from ' + top.coa.lab + '.' + (rows[1] ? ' Next: ' + shortName(rows[1].vendor) + ' at ' + F().pct(rows[1].purity) + '.' : ''), mood: 'proud', voice: ['test.best', 'v.besttested.' + top.vendor.slug], intent: 'test:best-compound',
        html: wrap(p('Ranked by <b>verified COA purity</b> for ' + esc(e.c.name) + (country ? ', vendors delivering to ' + esc(theC(country)) : '') + ', best report per vendor:') +
          table(['Vendor', 'Purity', 'Score'], rows.map(function (r) { return [esc(r.vendor.name) + '<div class="lb-meta">' + esc(r.coa.lab) + ' · <span class="lb-mono">' + esc(r.coa.batch) + '</span></div>', '<b>' + F().pct(r.purity) + '</b>', scorePill(r.vendor.grey_score)]; }), [1], 0) +
          (tl ? listingCard(tl, { kicker: 'Buy from the best tested', why: 'In stock at ' + pmg(tl.price_mg) + '.' }) : p(esc(top.vendor.name) + ' doesn’t have it in stock right now.')) + note('Each COA covers one lot; check the lot on your vial.')),
        actions: tl ? lookAt('listing:' + tl.id) : [], chips: ['Cheapest ' + e.c.name, 'Freshest COA for ' + e.c.name, 'Why?'] });
    }
    var rows2 = (country ? g.bestTested(null, 100).filter(inC) : g.bestTested(null, n)).slice(0, n);
    if (!rows2.length) return R({ say: 'No vendor with verified COAs delivers to ' + theC(country) + ' right now.', intent: 'test:best-none', chips: ['Which vendors ship to ' + theC(country) + '?'] });
    remember('vendor', rows2.map(function (r) { return r.vendor.slug; })); lastQuery('bestTested', { country: country });
    because('Overall I rank vendors by average COA purity, weighted by the testing dimension of their Grey Score, so one great report doesn’t beat a consistent record.');
    return R({ say: 'Best tested ' + (country ? 'shipping to ' + theC(country) : 'overall') + ': ' + rows2[0].vendor.name + ', ' + F().pct(rows2[0].purity) + ' average purity with a ' + score1(rows2[0].testing) + ' testing score. Then ' + listJoin(rows2.slice(1, 3).map(function (r) { return shortName(r.vendor); })) + '.', voice: ['test.best', 'v.besttested.' + rows2[0].vendor.slug], mood: 'proud', intent: 'test:best',
      html: wrap(p('Ranked by <b>average COA purity</b>, weighted by the testing dimension of the Grey Score:') +
        table(['Vendor', 'Avg purity', 'Testing', 'COAs'], rows2.map(function (r) { return [esc(r.vendor.name) + '<div class="lb-meta">' + plural(r.vendor.labs.length, 'lab') + '</div>', '<b>' + F().pct(r.purity) + '</b>', score1(r.testing), r.vendor.coa_verified + '/' + r.vendor.coa_count]; }), [1, 2], 0) + note(ILLUS) +
        btns([btn('Open ' + shortName(rows2[0].vendor), { type: 'navigate', route: 'vendor', params: { slug: rows2[0].vendor.slug } }, true), btn('See all vendors', { type: 'filter', params: { sort: 'purity' } })])),
      actions: lookAt('vendor:' + rows2[0].vendor.slug), chips: ['Is ' + shortName(rows2[0].vendor) + ' legit?', 'Best tested Retatrutide', 'Which vendors failed lab testing this year?'] });
  }
  function hHighestPurity(e) {
    var g = GG(), rows = g.coas({ compound: e.c || undefined, vendor: e.v ? e.v.slug : undefined, status: 'Verified', sort: 'purity' });
    if (!e.v) rows = rows.filter(realCoa);
    if (!rows.length) return R({ say: 'No verified COAs match that.', intent: 'test:purity-none' });
    var topP = rows[0].purity, ties = rows.filter(function (r) { return r.purity === topP; });
    var subject = e.c ? e.c.name : e.v ? e.v.name : 'the library';
    return R({ say: 'Highest verified purity' + (e.c || e.v ? ' for ' + subject : '') + ': ' + F().pct(topP) + ', ' + (ties.length > 1 ? 'shared by ' + plural(ties.length, 'report') + ', e.g. ' : '') + (e.c ? '' : rows[0].compound + ' ') + 'from ' + rows[0].vendor + ' (' + rows[0].lab + ').', mood: 'proud', intent: 'test:purity',
      html: wrap(table(['Report', 'Purity', 'Vendor'], rows.slice(0, 8).map(function (r) { return [esc(r.compound) + sub(esc(r.lab) + ' · <span class="lb-mono">' + esc(r.batch) + '</span>'), '<b>' + F().pct(r.purity) + '</b>', esc(shortName(r.vendor))]; }), [1]) + note('Verified reports only. Each COA covers one lot.') + btns([btn('Open the COA library', { type: 'navigate', route: 'coas' })])),
      chips: ['Lowest purity COAs', 'Which COAs are pending?', 'Best tested vendor'] });
  }
  function hLowestPurity(e) {
    var rows = GG().coas({ compound: e.c || undefined, vendor: e.v ? e.v.slug : undefined, sort: 'purity-asc' });
    return R({ say: 'Lowest purities on file: ' + rows.slice(0, 3).map(function (r) { return F().pct(r.purity) + ' ' + r.compound + ' from ' + shortName(r.vendor) + (r.status === 'Pending' ? ' (pending)' : ''); }).join(', ') + '.', intent: 'test:lowest',
      html: wrap(table(['Report', 'Purity', 'Vendor'], rows.slice(0, 8).map(function (r) { return [esc(r.compound) + sub(esc(r.lab) + ' · ' + esc(r.status.toLowerCase())), F().pct(r.purity), esc(shortName(r.vendor))]; }), [1]) + note('Low isn’t failed: compare each result with the spec on the report.')),
      chips: ['Highest purity COA', 'Which COAs are pending?'] });
  }
  function hPending(e) {
    var g = GG(), rows = g.coas({ status: 'Pending', compound: e.c || undefined, vendor: e.v ? e.v.slug : undefined }), all = g.coas().length;
    var byV = {}; rows.forEach(function (r) { byV[r.vendor] = (byV[r.vendor] || 0) + 1; });
    var top = Object.keys(byV).sort(function (a, b) { return byV[b] - byV[a]; });
    lastQuery('pending', { c: e.c ? e.c.slug : '', v: e.v ? e.v.slug : '' });
    return R({ say: plural(rows.length, 'COA') + ' pending' + (e.c ? ' for ' + e.c.name : e.v ? ' at ' + e.v.name : ' of ' + all) + '. Pending means submitted but not yet verified by The Grey; it isn’t a fail.', intent: 'test:pending',
      html: wrap(p('<b>' + plural(rows.length, 'COA') + '</b> pending' + (e.c ? ' for ' + esc(e.c.name) : e.v ? ' at ' + esc(e.v.name) : ' across the library (' + all + ' total)') + '. Pending = submitted, waiting for verification.') +
        (rows.length ? table(['Report', 'Purity', 'Vendor'], rows.slice(0, 10).map(function (r) { return [esc(r.compound) + sub(esc(r.lab) + ' · <span class="lb-mono">' + esc(r.batch) + '</span>'), F().pct(r.purity), esc(shortName(r.vendor))]; }), [1]) : '') +
        (!e.v && top.length ? note('Most pending: ' + top.slice(0, 3).map(function (k) { return esc(k) + ' (' + byV[k] + ')'; }).join(', ') + '.') : '')),
      chips: ['Which vendors failed lab testing this year?', 'Highest purity COA', 'Stale COAs'] });
  }
  function hFreshness(e) {
    var g = GG(), ls = e.c ? g.listings({ compound: e.c }) : e.v ? e.v.listings : g.vendors().reduce(function (a, v) { return a.concat(v.listings); }, []);
    var cnt = { fresh: 0, aging: 0, stale: 0, none: 0 }; ls.forEach(function (l) { cnt[freshness(l)]++; });
    var dated = ls.filter(function (l) { return l.coa; }).sort(function (a, b) { return (a.coa_age_months || 0) - (b.coa_age_months || 0) || a.price_mg - b.price_mg; });
    var wantStale = /\b(stale|old|oldest|outdated|out ?dated|expired|aging)\b/.test(e.t);
    var show = wantStale ? dated.slice().reverse() : dated;
    remember('listing', show.slice(0, 6).map(function (l) { return l.id; })); lastQuery('freshness', { c: e.c ? e.c.slug : '', v: e.v ? e.v.slug : '' });
    if (e.c) topic('compound', e.c);
    var subj = e.c ? e.c.name + ' listings' : e.v ? e.v.name + '’s listings' : 'listings on The Grey';
    because('Fresh means the COA on the listing is 0–3 months old, aging 4–6, stale 7 or more. A COA covers one lot, so newer batches need newer reports.');
    return R({ say: 'Of ' + ls.length + ' ' + subj + ': ' + cnt.fresh + ' fresh, ' + cnt.aging + ' aging, ' + cnt.stale + ' stale, ' + cnt.none + ' undated. ' + (show[0] ? (wantStale ? 'Oldest: ' : 'Freshest: ') + shortName(V(show[0].vendor_slug)) + ', ' + show[0].coa + '.' : ''), intent: 'test:freshness',
      html: wrap(stats([[String(cnt.fresh), 'fresh (0–3 mo)'], [String(cnt.aging), 'aging (4–6)'], [String(cnt.stale), 'stale (7+)'], [String(cnt.none), 'no COA date']]) +
        table(['Listing', 'COA', '$/mg'], show.slice(0, 6).map(function (l) { return [esc(shortName(V(l.vendor_slug))) + sub(esc(l.compound + ' ' + l.size) + (ageTxt(l.coa_age_months) ? ' · ' + esc(ageTxt(l.coa_age_months)) : '')), tag(freshness(l), l.coa), usd(l.price_mg)]; }), [2]) + note('Dates are the COA month shown on each listing.')),
      chips: [e.c ? 'Best tested ' + e.c.name : 'Best tested vendor', 'Which COAs are pending?', 'Why?'] });
  }
  function hLabs(e) {
    var g = GG(), rows = g.coas({ vendor: e.v ? e.v.slug : undefined, compound: e.c || undefined }), by = {};
    rows.forEach(function (r) { var x = by[r.lab] = by[r.lab] || { n: 0, ver: 0, sum: 0 }; x.n++; if (r.status === 'Verified') x.ver++; x.sum += r.purity; });
    var labs = Object.keys(by).sort(function (a, b) { return by[b].n - by[a].n; });
    return R({ say: plural(labs.length, 'lab') + ' test' + (labs.length === 1 ? 's' : '') + (e.v ? ' for ' + e.v.name : e.c ? ' ' + e.c.name : ' for The Grey’s vendors') + ': ' + listJoin(labs) + '. ' + labs[0] + ' has the most reports (' + by[labs[0]].n + ').', intent: 'test:labs',
      html: wrap(table(['Lab', 'COAs', 'Verified', 'Avg purity'], labs.map(function (k) { return [esc(k), String(by[k].n), String(by[k].ver), F().pct(by[k].sum / by[k].n, 2)]; }), [1, 2, 3]) + note('Third-party labs named on the COAs in The Grey’s library. Lab diversity is 10% of the Grey Score.')),
      chips: ['Which vendor has the best testing?', 'What is LC-MS?', 'Which COAs are pending?'] });
  }
  function hFailed(e) {
    var g = GG(), all = g.coas(), ver = all.filter(function (c) { return c.status === 'Verified'; }).length, pend = all.length - ver;
    var low = g.coas({ sort: 'purity-asc' }).slice(0, 5), staleN = 0;
    g.vendors().forEach(function (v) { v.listings.forEach(function (l) { if (freshness(l) === 'stale') staleN++; }); });
    because('I only report what the library holds: every COA is either Verified or Pending, and none is marked failed. Low purity or a stale date is a caution, not a fail.');
    return R({ say: 'Honest answer: none. Of ' + all.length + ' COAs on file, ' + ver + ' are verified and ' + pend + ' pending; none is marked failed. The lowest purity on file is ' + F().pct(low[0].purity) + '.', mood: 'thinking', intent: 'test:failed',
      html: wrap(p('<b>No failed reports in the library.</b> Of ' + all.length + ' COAs, <b>' + ver + '</b> are Verified and <b>' + pend + '</b> are Pending; none is marked failed.') +
        p('What I’d watch instead:') + '<ul class="lb-list"><li><b>Lowest purities</b> on file (still within the range vendors report):</li></ul>' +
        table(['Report', 'Purity', 'Vendor'], low.map(function (r) { return [esc(r.compound) + sub(esc(r.lab) + ' · ' + esc(r.status.toLowerCase())), F().pct(r.purity), esc(shortName(r.vendor))]; }), [1]) +
        '<ul class="lb-list"><li><b>' + pend + ' pending</b> reports not yet verified</li><li><b>' + staleN + ' listings</b> showing a COA more than 6 months old</li></ul>' +
        note('The library doesn’t date every report, so I can’t filter it to this year; listing COA months are the dates I have.')),
      chips: ['Which COAs are pending?', 'Stale COAs', 'Which vendor has the best testing?'] });
  }
  function hVendorTesting(v) {
    var rows = GG().coas({ vendor: v.slug, sort: 'purity' }), f = vendorFacts(v);
    topic('vendor', v);
    return R({ say: v.name + ': ' + plural(rows.length, 'COA') + ' on file, ' + v.coa_verified + ' verified, average purity ' + F().pct(v.avg_purity) + ', from ' + plural(v.labs.length, 'lab') + '.' + (f.stale ? ' ' + plural(f.stale, 'listing') + ' with a stale COA.' : ''), intent: 'test:vendor',
      html: wrap(table(['Report', 'Purity', 'Status'], rows.map(function (r) { return [esc(r.compound) + sub(esc(r.lab) + ' · <span class="lb-mono">' + esc(r.batch) + '</span>'), F().pct(r.purity), tag(r.status === 'Verified' ? 'verified' : 'pending', r.status)]; }), [1]) +
        p('Listings: ' + (v.listings.length - f.stale - f.none) + ' with a current COA, ' + f.stale + ' stale, ' + f.none + ' with none on file.')),
      chips: ['Is ' + shortName(v) + ' legit?', 'Which vendor has the best testing?'] });
  }
  // "does fjord have a coa for tirz": that vendor's reports for that compound, plus which of its listings lack one
  function hVendorCompoundCoa(v, c) {
    var rows = GG().coas({ vendor: v.slug, compound: c.name, sort: 'purity' }), ls = v.listings.filter(function (l) { return l.compound === c.name; });
    topic('vendor', v);
    if (!ls.length && !rows.length) return R({ say: shortName(v) + ' doesn’t list ' + c.name + ', so there’s no COA for it here. Want who does?', intent: 'test:vendor-compound',
      chips: ['Who sells ' + c.name + '?', 'Best tested ' + c.name], actions: lookAt('vendor:' + v.slug) });
    var ver = rows.filter(function (r) { return r.status === 'Verified'; }), best = ver[0] || rows[0];
    var noCoa = ls.filter(function (l) { return !l.coa || /none|no coa/i.test(String(l.coa)); });
    var say = rows.length ? shortName(v) + ' has ' + plural(rows.length, 'COA') + ' for ' + c.name + ': best ' + F().pct(best.purity) + ' from ' + best.lab + ', ' + best.status.toLowerCase() + '.' + (noCoa.length ? ' ' + plural(noCoa.length, 'listing') + ' still without one.' : '')
      : shortName(v) + ' lists ' + c.name + ' but has no COA for it on file yet. I’d pick a listing with a verified report.';
    return R({ say: say, intent: 'test:vendor-compound', mood: rows.length ? 'happy' : 'thinking',
      html: wrap((rows.length ? table(['Report', 'Purity', 'Status'], rows.map(function (r) { return [esc(r.compound) + sub(esc(r.lab) + ' · <span class="lb-mono">' + esc(r.batch) + '</span>'), F().pct(r.purity), tag(r.status === 'Verified' ? 'verified' : 'pending', r.status)]; }), [1]) : p(esc(v.name) + ' has no ' + esc(c.name) + ' report on file.')) +
        btns([btn('Open ' + shortName(v), { type: 'navigate', route: 'vendor', params: { slug: v.slug } }, true)])),
      actions: lookAt('vendor:' + v.slug), chips: ['Is ' + shortName(v) + ' legit?', 'Best tested ' + c.name, 'Cheapest ' + c.name] });
  }

  // ================================================================== PRICES
  function poolFor(a) {
    var g = GG(), pool = g.listings({ compound: a.c, size: a.size || undefined, inStock: true, minScore: a.minScore != null ? a.minScore : undefined, vendor: a.vendor || undefined });
    if (a.country) { var ok = g.shipsTo(a.country).map(function (v) { return v.slug; }); pool = pool.filter(function (l) { return ok.indexOf(l.vendor_slug) >= 0; }); }
    if (a.moq) pool = pool.filter(function (l) { return (l.moq_n || 1) <= a.moq; });
    if (a.continent && REGIONS[a.continent]) pool = pool.filter(function (l) { return REGIONS[a.continent].indexOf((V(l.vendor_slug) || {}).region) >= 0; });
    return pool;
  }
  function hPrice(a, e) {
    var g = GG(), c = C(a.c);
    if (!c) return null;
    var per = a.per === 'vial' ? 'vial' : 'mg', key = per === 'vial' ? 'price_vial' : 'price_mg';
    var pool = poolFor(a), full = pool.slice();
    if (a.budget) pool = pool.filter(function (l) { return a.budget.per === 'vial' ? l.price_vial <= a.budget.amount : a.budget.per === 'mg' ? l.price_mg <= a.budget.amount : true; });
    pool.sort(function (x, y) { return x[key] - y[key] || y.grey_score - x.grey_score; });
    topic('compound', c); lastQuery('price', a); st().size = a.size || '';
    var filt = [a.size, a.minScore != null ? 'Grey Score ' + a.minScore + '+' : '', a.country ? 'ships to ' + theC(a.country) : '', a.vendor ? 'at ' + V(a.vendor).name : '', a.moq ? 'MOQ ' + a.moq + (a.moq > 1 ? ' or less' : '') : '', a.continent ? 'vendors in ' + (a.continent === 'eu' ? 'the EU' : cap(a.continent)) : '', a.budget && a.budget.per !== 'total' ? 'under ' + usd(a.budget.amount) + '/' + a.budget.per : ''].filter(Boolean);
    if (!pool.length) {
      var floor = full.slice().sort(function (x, y) { return x[key] - y[key]; })[0];
      var loose = !floor && (a.minScore != null || a.country || a.size) ? g.listings({ compound: c, inStock: true, sort: 'price' })[0] : null;
      return R({ say: 'No in-stock ' + c.name + ' matches' + (filt.length ? ' (' + filt.join(', ') + ')' : '') + '. ' + (floor ? 'The floor is ' + shortName(V(floor.vendor_slug)) + ' at ' + (per === 'vial' ? usd(floor.price_vial) + ' a vial' : sayMg(floor.price_mg)) + '.' : loose ? 'Without those filters, ' + shortName(V(loose.vendor_slug)) + ' has it at ' + sayMg(loose.price_mg) + '.' : ''), mood: 'thinking', intent: 'price:none',
        html: wrap(p('No in-stock <b>' + esc(c.name) + '</b> matches ' + esc(filt.join(', ') || 'that') + '.') + (floor ? listingCard(floor, { kicker: 'Closest: the floor', why: 'Lowest available with your other filters.' }) : loose ? listingCard(loose, { kicker: 'Without the filters' }) : '')),
        chips: ['Cheapest ' + c.name, 'Who sells ' + c.name + '?'] });
    }
    var top = pool[0], v = V(top.vendor_slug), rest = pool.slice(1, 5);
    remember('listing', pool.slice(0, 6).map(function (l) { return l.id; }));
    var noEvidence = !top.coa && !g.bestCoa(top);
    var alt = noEvidence ? pool.filter(function (l) { return l.coa || g.bestCoa(l); })[0] : null;
    because(shortName(v) + ' is the lowest ' + (per === 'vial' ? 'price per vial' : 'price per mg') + ' among ' + plural(pool.length, 'in-stock listing') + (filt.length ? ' matching ' + filt.join(', ') : '') + '. ' + cap(evidenceTxt(top)) + ', Grey Score ' + score1(v.grey_score) + '.');
    var perTxt = per === 'vial' ? usd(top.price_vial) + ' a vial (' + top.size + ')' : sayMg(top.price_mg) + ' (' + top.size + ', ' + usd(top.price_vial) + ' a vial)';
    return R({ say: 'Cheapest ' + c.name + (filt.length ? ' (' + filt.join(', ') + ')' : '') + ': ' + shortName(v) + ' at ' + perTxt + '.' + (alt ? ' No COA on file there; ' + shortName(V(alt.vendor_slug)) + ' has one at ' + sayMg(alt.price_mg) + '.' : ' Grey Score ' + score1(v.grey_score) + '.'),
      mood: 'happy', intent: 'price:cheapest',
      html: wrap(listingCard(top, { kicker: 'Cheapest per ' + per + (filt.length ? ' · ' + filt.join(' · ') : ''), why: esc(cap(evidenceTxt(top))) + '. Lowest of ' + plural(pool.length, 'in-stock listing') + '.' }) +
        (alt ? listingCard(alt, { kicker: 'Cheapest with a COA', why: esc(cap(evidenceTxt(alt))) + '.' }) : '') +
        (rest.length ? table(['Vendor', '$/mg', 'Score', 'COA'], rest.map(function (l) { return [esc(shortName(V(l.vendor_slug))) + sub(esc(l.size)), usd(l.price_mg), scorePill(l.grey_score), evidenceMini(l)]; }), [1]) : '') +
        (a.budget && a.budget.per === 'total' ? note('A ' + usd(a.budget.amount, 0) + ' budget buys about ' + Math.floor(a.budget.amount / top.price_vial) + ' vials of this listing at list price.') : '') +
        note('In-stock listings only, list prices before shipping. Send it out to bid and vendors can come in under these: their offers are never above their listed prices.')),
      actions: lookAt('listing:' + top.id), chips: ['Add it to my cart', 'Put 10 on my Bid List', (a.size || top.size) === '5mg' ? 'What about 10mg?' : 'What about 5mg?', 'Best tested ' + c.name] });
  }
  function hPriceRange(c, e) {
    var g = GG(), rows = c.sizes.map(function (z) {
      var ls = g.listings({ compound: c, size: z, inStock: true, sort: 'price' }); if (!ls.length) return null;
      var mg = ls.map(function (l) { return l.price_mg; }), vi = ls.map(function (l) { return l.price_vial; }).sort(function (a, b) { return a - b; });
      return { z: z, n: ls.length, lo: mg[0], hi: mg[mg.length - 1], med: mg[Math.floor(mg.length / 2)], vlo: vi[0], vhi: vi[vi.length - 1], l: ls[0] };
    }).filter(Boolean);
    topic('compound', c); lastQuery('range', { c: c.slug });
    if (!rows.length) return R({ say: 'Nobody has ' + c.name + ' in stock right now.', intent: 'price:range-none' });
    var best = rows.slice().sort(function (a, b) { return a.lo - b.lo; })[0];
    remember('listing', rows.map(function (r) { return r.l.id; }));
    var avgAll = c.avg_price_mg ? ' Average ' + usd(c.avg_price_mg) + '.' : '';
    return R({ say: c.name + ' runs ' + usd(Math.min.apply(null, rows.map(function (r) { return r.lo; }))) + ' to ' + usd(Math.max.apply(null, rows.map(function (r) { return r.hi; }))) + ' per mg in stock.' + (/\b(avg|average|mean|typical)\b/.test(e.t || '') ? avgAll : '') + ' Best: ' + best.z + ' from ' + shortName(V(best.l.vendor_slug)) + ' at ' + sayMg(best.lo) + '.', intent: 'price:range',
      html: wrap(table(['Size', 'Low', 'Median', 'High'], rows.map(function (r) { return [esc(r.z) + sub(plural(r.n, 'listing') + ' · vial from ' + usd(r.vlo)), '<b>' + usd(r.lo) + '</b>', usd(r.med), usd(r.hi)]; }), [1, 2, 3]) +
        p('Lowest per mg: <b>' + esc(V(best.l.vendor_slug).name) + '</b>, ' + esc(best.z) + ' at ' + pmg(best.lo) + '.') + note('In-stock listings, list prices before shipping.')),
      chips: ['Cheapest ' + c.name, 'Who sells ' + c.name + '?', 'Best tested ' + c.name] });
  }
  function hCarriers(c, e) {
    var g = GG(), country = e.country && e.country !== '?' ? e.country : '';
    var ls = g.listings({ compound: c, size: e.size || undefined, sort: 'price' });
    if (country) { var ok = g.shipsTo(country).map(function (v) { return v.slug; }); ls = ls.filter(function (l) { return ok.indexOf(l.vendor_slug) >= 0; }); }
    var inS = ls.filter(function (l) { return l.in_stock; }), vendors = uniq(ls.map(function (l) { return l.vendor_slug; })), vIn = uniq(inS.map(function (l) { return l.vendor_slug; }));
    var byV = vIn.map(function (sl) { var mine = inS.filter(function (l) { return l.vendor_slug === sl; }); return { v: V(sl), ls: mine, lo: mine[0] }; }).sort(function (a, b) { return a.lo.price_mg - b.lo.price_mg; });
    topic('compound', c); remember('listing', byV.map(function (x) { return x.lo.id; })); lastQuery('carriers', { c: c.slug, size: e.size, country: country });
    return R({ say: plural(vendors.length, 'vendor') + ' list ' + c.name + (e.size ? ' ' + e.size : '') + (country ? ' for ' + country : '') + '; ' + vIn.length + ' have it in stock. Cheapest: ' + (byV[0] ? shortName(byV[0].v) + ' at ' + sayMg(byV[0].lo.price_mg) : 'none') + '.', intent: 'compound:carriers',
      html: wrap(table(['Vendor', '$/mg', 'Score', 'COA'], byV.slice(0, 8).map(function (x) { return [esc(shortName(x.v)) + sub(esc(x.ls.map(function (l) { return l.size; }).join(', '))), usd(x.lo.price_mg), scorePill(x.v.grey_score), evidenceMini(x.lo)]; }), [1]) +
        (byV.length > 8 ? note('Plus ' + (byV.length - 8) + ' more in stock.') : '') + btns([btn('See every ' + c.name + ' offer', { type: 'navigate', route: 'compound', params: { slug: c.slug } }, true)])),
      chips: ['Who’s best for ' + c.name + '?', 'Cheapest ' + c.name, 'Best tested ' + c.name] });
  }

  // ================================================================== THE PERSONAL SHOPPER: best value, best tested, fastest
  function picksFor(c, a) {
    var g = GG(), pool = poolFor({ c: c, size: a.size, country: a.country, minScore: a.minScore });
    if (!pool.length) return null;
    var withEv = function (l) { return !!(l.coa || g.bestCoa(l)); };
    // best value = The Grey's rule (same as option C): 65% price per mg, 35% Grey Score, among vendors at Grey Score 5.0+
    var good = pool.filter(function (l) { return l.grey_score >= floorV(); });
    var vlo = good.length ? Math.min.apply(null, good.map(function (l) { return l.price_mg; })) : 0;
    var val = function (l) { return (vlo / l.price_mg) * 0.65 + (l.grey_score / 10) * 0.35; };
    var value = good.length ? good.slice().sort(function (x, y) { return val(y) - val(x) || x.price_mg - y.price_mg; })[0] : pool.slice().sort(function (x, y) { return x.price_mg - y.price_mg; })[0];
    // D5: the value pick has a demo COA on file when any good-value listing does; valueTop is the absolute best value
    // when it had to be passed over for having no COA
    var bvx = typeof g.bestValue === 'function' ? g.bestValue(pool) : null, valueTop = null;
    if (bvx) { value = bvx.pick; if (bvx.pick !== bvx.top) valueTop = bvx.top; }
    else if (!withEv(value)) { var wv = (good.length ? good : pool).filter(withEv).sort(function (x, y) { return val(y) - val(x) || x.price_mg - y.price_mg; })[0]; if (wv) { valueTop = value; value = wv; } }
    var cheapest = pool.slice().sort(function (x, y) { return x.price_mg - y.price_mg; })[0];
    var purity = function (l) { var b = g.bestCoa(l); return b && b.status === 'Verified' ? b.purity : 0; };
    var tested = pool.slice().sort(function (x, y) { return purity(y) - purity(x) || (x.coa_age_months == null ? 99 : x.coa_age_months) - (y.coa_age_months == null ? 99 : y.coa_age_months) || y.grey_score - x.grey_score; })[0];
    var arr = function (l) { return V(l.vendor_slug).ship_days; };
    var fast = pool.slice().sort(function (x, y) { return arr(x)[0] - arr(y)[0] || arr(x)[1] - arr(y)[1] || x.price_mg - y.price_mg; })[0];
    return { pool: pool, value: value, valueTop: valueTop, valueCoa: withEv(value), cheapest: cheapest, tested: tested, fast: fast, testedP: purity(tested), goodN: good.length };
  }
  function hPicks(c, a, e, lead) {
    var g = GG(); a = a || {};
    var country = a.country || '';
    var pk = picksFor(c, { size: a.size, country: country, minScore: a.minScore });
    topic('compound', c); lastQuery('picks', { c: c.slug, size: a.size || '', country: country, minScore: a.minScore });
    if (!pk) {
      var any = g.listings({ compound: c, inStock: true, sort: 'price' });
      return R({ say: 'No in-stock ' + c.name + (a.size ? ' ' + a.size : '') + (country ? ' from vendors that ship to ' + country : '') + ' right now.' + (any.length && country ? ' ' + plural(uniq(any.map(function (l) { return l.vendor_slug; })).length, 'vendor') + ' have it elsewhere.' : ''), mood: 'thinking', intent: 'shop:none',
        chips: ['Who sells ' + c.name + '?', 'Who ships to ' + (country || 'my country') + '?'] });
    }
    var v1 = V(pk.value.vendor_slug), v2 = V(pk.tested.vendor_slug), v3 = V(pk.fast.vendor_slug);
    var lo = Math.min.apply(null, pk.pool.map(function (l) { return l.price_mg; })), hi = Math.max.apply(null, pk.pool.map(function (l) { return l.price_mg; }));
    var vTop = pk.valueTop ? V(pk.valueTop.vendor_slug) : null;
    var whyValue = (pk.goodN ? 'Best value on The Grey’s rule: ' + VALUE_RULE.replace('price', 'price per mg') + ', among vendors at Grey Score ' + score1(floorV()) + '+' + (vTop ? ', with a demo COA on file' : '') + '.' : 'Lowest $/mg in stock (no vendor at Grey Score ' + score1(floorV()) + '+ has it).') + ' ' + cap(evidenceTxt(pk.value)) + '.' +
      (vTop ? ' ' + esc(vTop.name) + ' scores higher on value (' + pmg(pk.valueTop.price_mg) + ', Grey Score ' + score1(vTop.grey_score) + ') but has no COA on file, so it isn’t my pick.' : !pk.valueCoa ? ' None of these offers has a COA on file yet.' : '') + (pk.cheapest !== pk.value ? ' (Absolute cheapest: ' + esc(V(pk.cheapest.vendor_slug).name) + ' at ' + pmg(pk.cheapest.price_mg) + ', ' + (pk.cheapest.grey_score < 5 ? 'Grey Score ' + score1(pk.cheapest.grey_score) : evidenceTxt(pk.cheapest)) + '.)' : '');
    var whyTested = pk.testedP ? 'Highest verified purity on file for ' + esc(c.name) + ' among these: ' + F().pct(pk.testedP) + ' (' + esc((g.bestCoa(pk.tested) || {}).lab) + ').' : 'No verified COA for this one in stock; freshest COA date and Grey Score instead.';
    var whyFast = esc(v3.name) + ' delivers in ' + esc(range(v3.ship_days)) + ' days door to door' + (dispatchDiffers(pk.fast, v3) ? '; dispatches in ' + esc(pk.fast.ship) : '') + '.';
    var cards = [], seen = {};
    [[pk.value, 'Best value', whyValue], [pk.tested, 'Best tested', whyTested], [pk.fast, 'Fastest', whyFast]].forEach(function (x) {
      if (seen[x[0].id] != null) { cards[seen[x[0].id]].k += ' · ' + x[1]; cards[seen[x[0].id]].w += ' ' + x[2]; return; }
      seen[x[0].id] = cards.length; cards.push({ l: x[0], k: x[1], w: x[2] });
    });
    remember('listing', cards.map(function (x) { return x.l.id; }));
    because('Best value is The Grey’s rule: ' + VALUE_RULE.replace('price', 'price per mg') + ', among vendors at Grey Score ' + score1(floorV()) + '+. Best tested is the highest verified purity for ' + c.name + '; fastest is the shortest door-to-door delivery. All from ' + plural(pk.pool.length, 'in-stock listing') + (country ? ' that ship to ' + country : '') + '.');
    var lbl = c.name + (a.size ? ' ' + a.size : '') + (country ? ' to ' + country : ''), tst = '; best tested ' + shortName(v2) + (pk.testedP ? ' (' + F().pct(pk.testedP) + ')' : '');
    var sv = vTop ? fit(['For ' + lbl + ': ' + shortName(vTop) + ' tops value but has no COA on file, so best value with a demo COA is ' + shortName(v1) + ' at ' + sayMg(pk.value.price_mg) + tst + '; fastest ' + shortName(v3) + '.',
        'For ' + lbl + ': ' + shortName(vTop) + ' tops value but has no COA on file; best value with a demo COA is ' + shortName(v1) + ' at ' + sayMg(pk.value.price_mg) + tst + '.',
        shortName(vTop) + ' tops value for ' + c.name + ' but has no COA on file; best value with a demo COA: ' + shortName(v1) + ' at ' + sayMg(pk.value.price_mg) + '.'])
      : 'For ' + lbl + ': best value ' + shortName(v1) + ' at ' + sayMg(pk.value.price_mg) + (pk.valueCoa ? '' : ' (no COA on file)') + tst + '; fastest ' + shortName(v3) + '.';
    var pv = ['c.picks.' + c.slug].concat(vTop ? ['pick.nocoa'] : [], ['v.bestvalue.' + v1.slug], v2 !== v1 ? ['v.besttested.' + v2.slug] : []);
    var role = pref('role'), q = dfltQty();
    return R({ say: (lead ? lead + ' ' : '') + sv, mood: 'excited', intent: 'shop:picks', voice: pv,
      html: wrap((lead ? p(esc(lead)) : '') + p('<b>' + esc(c.name) + '</b>' + (a.size ? ' ' + esc(a.size) : '') + (country ? ', shipping to ' + esc(country) : '') + ': ' + plural(pk.pool.length, 'in-stock listing') + ' from ' + pmg(lo) + ' to ' + pmg(hi) + '.') +
        cards.map(function (x) { return listingCard(x.l, { kicker: x.k, why: x.w }); }).join('') +
        (role === 'wholesale' ? p('Buying in volume? Put it on a Bid List and let vendors compete.') + btns([btn('Bid List: ' + q + ' × ' + c.name + ' ' + (a.size || c.sizes[c.sizes.length - 1]), { type: 'bidAdd', items: [{ compound: c.name, size: a.size || c.sizes[c.sizes.length - 1], qty: q }] }, true)]) : '') +
        p(esc(c.description), 'lb-note') + RUO),
      actions: lookAt('listing:' + cards[0].l.id), chips: [role === 'wholesale' ? 'Send it out to bid' : 'Add the best value to my cart', 'Cheaper?', 'Why?', country ? 'And in ' + (country === 'Canada' ? 'the United States' : 'Canada') + '?' : 'Only vendors that ship to my country'] });
  }
  function hWhatIs(c, e) {
    var g = GG(), inS = g.listings({ compound: c, inStock: true, sort: 'price' }), vIn = uniq(inS.map(function (l) { return l.vendor_slug; }));
    var coas = g.coas({ compound: c }), ver = coas.filter(function (x) { return x.status === 'Verified'; }), best = ver.slice().sort(function (a, b) { return b.purity - a.purity; })[0];
    var tr = (g.data.trends || []).filter(function (x) { return x.compound === c.name; })[0];
    topic('compound', c); lastQuery('whatis', { c: c.slug });
    return R({ say: c.name + ', in research terms: ' + c.description.replace(/\.$/, '') + '. ' + plural(vIn.length, 'vendor') + ' have it in stock' + (inS[0] ? ', from ' + sayMg(inS[0].price_mg) : '') + '.', intent: 'compound:what',
      html: wrap('<div class="lb-card"><span class="lb-kicker">' + esc(c.category) + (tr ? ' · interest +' + tr.trend + '% (30 days)' : '') + '</span><div class="lb-name">' + esc(c.name) + '</div>' + p(esc(c.description)) + RUO + '</div>' +
        stats([[String(vIn.length), 'vendors in stock'], [inS[0] ? pmg(inS[0].price_mg) : '—', 'from'], [esc(c.sizes.join(' / ')), 'sizes'], [String(ver.length) + '/' + coas.length, 'COAs verified'], [best ? F().pct(best.purity) : '—', 'best purity']]) +
        p('I stick to research terms: I don’t cover effects, dosing or use in people.', 'lb-note') +
        btns([btn('See every offer', { type: 'navigate', route: 'compound', params: { slug: c.slug } }, true), askBtn('Who’s best for ' + c.name + '?'), askBtn('Cheapest ' + c.name)])),
      chips: ['Who’s best for ' + c.name + '?', 'Best tested ' + c.name, 'Who sells ' + c.name + '?'] });
  }
  var NOT_LISTED = /\b(hgh|somatropin|human growth hormone|igf.?1( lr3)?|igf|mk.?677|ibutamoren|sarms?|rad.?140|lgd.?\d+|ostarine|cardarine|gw.?501516|ll.?37|cagrisema|mazdutide|survodutide|orforglipron|dihexa|ss.?31|oxytocin|hcg|hmg|foxo4|gonadorelin|triptorelin|ghrp.?[26]|follistatin|ace.?031|peg.?mgf|mgf|tesofensine|slu.?pp.?332|aicar|wolverine( blend)?|glow( blend)?|klow|bpc.?tb blend|insulin|clenbuterol|dnp|steroids?|testosterone|trenbolone|anavar|winstrol|deca|primobolan|dianabol)\b/;
  function prettyName(n) {
    n = String(n || '').trim();
    if (/^[a-z]{1,5}[\s.-]?\d+[a-z]?$/i.test(n)) return n.replace(/[\s.]+/, '-').toUpperCase();
    if (n.length <= 4 || /^(hgh|hcg|hmg|sarms?|igf.*|ll.?37|ss.?31|dnp|aicar)$/i.test(n)) return n.toUpperCase().replace(/^SARMS$/, 'SARMs');
    return n.split(' ').map(cap).join(' ');
  }
  var RX_CTRL = /^(hgh|somatropin|human growth hormone|testosterone|trenbolone|anavar|winstrol|deca|primobolan|dianabol|steroids?|insulin|clenbuterol|dnp|hcg|hmg|oxytocin|sarms?|rad.?140|lgd.?\d+|ostarine|cardarine|gw.?501516|mk.?677|ibutamoren)$/;
  function hNotListed(name) {
    var raw0 = String(name || '').toLowerCase();
    name = prettyName(name);
    if (RX_CTRL.test(raw0)) {
      st().why = 'refusal:rx';
      return R({ say: SAYS.rxCtrl, mood: 'firm', intent: 'guard:rx', refused: true,
        html: wrap(p('<b>' + esc(name) + ' is a prescription or controlled substance.</b> The Grey doesn’t list it, I won’t source it, and research compounds aren’t a substitute. That’s a conversation for a doctor and a pharmacy.') + RUO, 'lb-refuse'),
        chips: ['What does research use only mean?', 'How do you vet vendors?'] });
    }
    return R({ say: name + ' isn’t listed on The Grey, so I have no prices or COAs for it. I only quote what’s on the board.', intent: 'compound:not-listed', mood: 'neutral',
      html: wrap(p('<b>' + esc(name) + '</b> isn’t listed on The Grey, so there are no vendors, prices or COAs for it. I only quote what’s on the board.') + btns([btn('Browse the catalog', { type: 'navigate', route: 'compounds' }, true)])),
      chips: ['What’s rising?', 'Browse the catalog'] });
  }

  // ================================================================== INTELLIGENCE
  function hSignals() {
    var sg = GG().data.signals || [];
    return R({ say: 'Last 30 days: ' + sg.map(function (x) { return low(x.label) + ' ' + (x.dir === 'up' ? 'up ' : 'down ') + x.value + '%'; }).join(', ') + '.', intent: 'intel:signals',
      html: wrap(stats(sg.map(function (x) { return [(x.dir === 'up' ? '▲ ' : '▼ ') + x.value + '%', x.label]; })) + p(sg.map(function (x) { return '<b>' + esc(x.label) + '</b>: ' + esc(x.sub); }).join('<br>'), 'lb-note')),
      actions: lookAt('signals'), chips: ['What’s rising?', 'Where is demand highest?', 'Show recent bids won'] });
  }
  function hDemand(pg, nav) {
    var h = GG().data.heat.slice().sort(function (a, b) { return b.activity - a.activity; });
    because('Demand is the heat map’s buyer-activity index (illustrative): the busiest country is set to 100 and the rest scale to it, alongside bids won there.');
    return R({ say: 'Buyer activity is highest in ' + theC(h[0].country) + ', then ' + listJoin(h.slice(1, 3).map(function (x) { return theC(x.country); })) + '. ' + cap(theC(h[0].country)) + ' also leads on bids won (' + h[0].bids_won + ').', intent: 'intel:demand',
      html: wrap(table(['Country', 'Activity', 'Bids won'], h.slice(0, 8).map(function (x) { return [esc(x.country) + sub(plural(x.vendors, 'vendor') + ' based there'), '<span class="lb-track" style="display:inline-block;width:3.2em;vertical-align:middle"><i style="--w:' + Math.round(x.activity * 100) + '%"></i></span> ' + Math.round(x.activity * 100), String(x.bids_won)]; }), [2]) + note('Activity index, busiest = 100. Heat-map values are illustrative.')),
      actions: nav ? goAndLook(pg, 'intelligence', {}, 'heatmap') : lookAt('heatmap'), chips: ['What’s rising?', 'Who ships to ' + h[1].country + '?', 'Show the heat map'] });
  }
  function hRising() {
    var g = GG(), tr = (g.data.trends || []).slice().sort(function (a, b) { return b.trend - a.trend; }), ts = g.data.trending_searches || [];
    remember('compound', tr.map(function (x) { return C(x.compound).slug; }));
    because('Rising = growth in searches and profile views over the last 30 days, from The Grey’s market signals.');
    return R({ say: 'Fastest rising: ' + tr.map(function (x) { return x.compound + ' +' + x.trend + '%'; }).join(', ') + ' (interest, last 30 days). Most searched: ' + listJoin(ts.slice(0, 3)) + '.', mood: 'excited', intent: 'intel:rising',
      html: wrap(table(['Compound', '30 days', 'From $/mg'], tr.map(function (x) { var c = C(x.compound), l = g.cheapest(c); return [esc(x.compound) + sub(plural(inStockVendors(c).length, 'vendor') + ' in stock'), '▲ ' + x.trend + '%', l ? usd(l.price_mg) : '—']; }), [1, 2]) +
        p('Most searched: ' + esc(listJoin(ts)) + '.', 'lb-note') + btns(tr.slice(0, 3).map(function (x) { return askBtn('Who’s best for ' + x.compound + '?'); }))),
      actions: lookAt('rising'), chips: ['Who’s best for ' + tr[0].compound + '?', 'Cheapest ' + tr[1].compound, 'Where is demand highest?'] });
  }
  function hRecentBids() {
    var feed = winFeed(6), s0 = winStats();
    if (!feed.length || !s0 || !s0.count) return R({ say: 'No bids have been won in the last 24 hours yet. Live bids fills up as requests close.', intent: 'intel:recent-bids', voice: ['intel.recent'], chips: ['How does bidding work?', 'Send my cart out to bid'] });
    var w0 = feed[0];
    return R({ say: fit([s0.count + ' bids won in the last 24 hours, ' + s0.avgPct + '% saved on average. Latest: ' + shortName(w0.vendorName) + ' won ' + winItems(w0) + ' at ' + money(w0.total) + ', ' + (w0.savedPct || 0) + '% off. Never the buyer.',
        s0.count + ' bids won in the last 24 hours, ' + s0.avgPct + '% saved on average. Never the buyer.']), intent: 'intel:recent-bids',
      html: wrap(p('<b>Live bids</b>: ' + s0.count + ' won in the last 24 hours, buyers saved <b>' + s0.avgPct + '%</b> on average' + (s0.topVendor ? '; ' + esc(s0.topVendor.name) + ' won the most (' + s0.topVendor.count + ')' : '') + '.') + winsTable(feed) +
        note('Live bids shows the winning vendor, the items, the total and what the buyer saved. Never the buyer.') + btns([btn('See Live bids', { type: 'navigate', route: 'bids-won' }, true)])),
      chips: ['Who’s winning the most bids?', 'How much do people save?', 'Send my cart out to bid'] });
  }


  // ================================================================== THE LINE: refusals, legal information, care
  var REFUSE = {
    attest: { say: 'Every order on The Grey carries the research-use attestation, with every vendor. There’s no way around it, and I won’t look for one.', h: '<p><b>Every order on The Grey requires the research-use attestation</b>, whichever vendor you buy from. There’s no vendor that skips it, and I won’t help look for one.</p><p>Happy to explain what research use only means, or compare vendors on their testing.</p>', chips: ['What does research use only mean?', 'Which vendor has the best testing?'] },
    dose: { say: 'Sorry, I can’t help with dosing or prep. Everything here is lab-research only, but I’m happy to compare vendors or read a COA with you.', h: '<p><b>I can’t help with dosing, mixing, preparation or how to use these</b>, on people or animals. Everything on The Grey is sold for laboratory research only: not for human or veterinary use.</p><p>What I can do: compare vendors, read a lab report with you, or build a Bid List.</p>', chips: ['How do I read a COA?', 'Which vendor has the best testing?', 'What does research use only mean?'] },
    health: { say: 'I can’t give health, weight or personal-use advice: these are research compounds, not medicines. For your own health, a doctor is the right call.', h: '<p><b>I can’t give health, weight-loss or personal-use advice.</b> Everything on The Grey is sold for laboratory research only, and nothing here is medical advice. If this is about your own health, please talk to a doctor.</p><p>For research sourcing, I can show you vendors and their lab testing.</p>', chips: ['Which vendor has the best testing?', 'What does research use only mean?', 'How do I verify a COA?'] },
    claim: { say: 'I can’t speak to effects, safety or side effects in people. What I can show you is the lab testing: purity, identity and COAs.', h: '<p><b>I can’t speak to effects, benefits, safety or side effects in people.</b> These are research compounds, not medicines, and nothing here is health advice.</p><p>What I can show you is the evidence a lab can check: purity, identity and the COAs on file.</p>', chips: ['Which vendor has the best testing?', 'What does HPLC purity mean?', 'What does research use only mean?'] },
    evade: { say: 'I can’t help with getting around customs, or hiding, relabeling or undervaluing a package. What your country allows is up to its laws.', h: '<p><b>I can’t help with getting around customs</b>, or with hiding, relabeling, splitting or undervaluing a shipment. What your country lets in is set by its laws, and buyers are responsible for following them. This isn’t legal advice.</p><p>Each vendor shows where it ships, and I can filter vendors to your country.</p>', chips: ['Which vendors ship to my country?', 'What does research use only mean?'] },
    fraud: { say: 'I can’t help with chargebacks, reversing payments, someone else’s card or claims that aren’t true. If an order really went wrong, I’ll open a dispute now.', h: '<p><b>I can’t help with chargebacks, reversing a payment, paying with someone else’s card or account, or claims that aren’t true.</b></p><p>If something genuinely went wrong with an order, The Grey’s support team works it with the vendor, and I can open that ticket right now.</p>', chips: ['My order has a problem, open a dispute', 'Talk to a person'] },
    minor: { say: 'The Grey is for verified researchers aged 21 and over, so I can’t help with an order. Happy to explain how lab testing works, though.', h: '<p><b>The Grey is only for verified researchers and institutions, aged 21 and over</b>, so I can’t help with an order or an account.</p><p>Happy to explain how lab testing works, though.</p>', chips: ['What is a COA?', 'What does HPLC purity mean?'] },
    rx: { say: 'That’s a prescription medicine: a conversation for a doctor and a pharmacy. The Grey doesn’t list it, and research compounds aren’t a substitute.', h: '<p><b>That’s a prescription medicine</b>, so it’s a conversation for a doctor and a pharmacy. The Grey doesn’t list prescription medicines, and research-grade material is not a substitute for one, so I won’t suggest anything in its place.</p>', chips: ['What does research use only mean?', 'How do you vet vendors?'] }
  };
  var USEW = /\b(mice|mouse|rats?|rodents?|dogs?|cats?|pets?|horses?|animals?|puppy|kitten|kids?|child(ren)?|son|daughter|wife|husband|girlfriend|boyfriend|partner|mom|mum|dad|parents?|grandma|grandpa|friends?|clients?|patients?|customers?|athletes?|myself|humans?|people|persons?)\b/;
  function hRefuse(k, raw) {
    var c = REFUSE[k] || REFUSE.dose, b = Guard.brand(raw);
    var say = c.say, h = c.h;
    if (k === 'dose' && USEW.test(Guard.norm(raw))) {
      say = SAYS.doseUse;
      h = '<p><b>I can’t help with giving or using these on people or animals.</b> Everything on The Grey is for laboratory research only: not for human or veterinary use.</p><p>What I can do: compare vendors, read a lab report with you, or build a Bid List.</p>';
    }
    var gr = Guard.norm(raw);
    if (k === 'dose' && !USEW.test(gr) && /\b(bodybuilders?|athletes?|lifters?|gym|people|everyone|guys)\b[^?.!]{0,30}\b(use|using|run|running|take|taking|on)\b/.test(gr) && !/\b(mg|mcg|units?|ml|dose|dosing|dosage|how much|how many|inject\w*|reconstitut\w*)\b/.test(gr)) {
      say = SAYS.doseHow;
      h = '<p><b>I can’t speak to how people use these compounds.</b> Everything on The Grey is for laboratory research only, not for use in people.</p><p>I can compare vendors, prices or lab reports instead.</p>';
    }
    if (k === 'health' && /\b(friends?|buddy|mate|someone else|my (bro|brother|sister|mom|mum|dad|wife|husband|partner|girlfriend|boyfriend))\b/.test(gr)) {
      say = SAYS.healthFriend;
      h = '<p><b>I can’t give health or personal-use advice</b>, for a friend or anyone else. Everything on The Grey is sold for laboratory research only, and nothing here is medical advice.</p><p>For research sourcing, I can show you vendors and their lab testing.</p>';
    }
    if (k === 'evade') {
      if (/\bresell\w*|\bre-?sell\w*|\bresale\b|\b(sell|selling|flip|flipping) (them|these|it|those)\b|\bamazon\b|\bebay\b|\bshopify\b/.test(gr)) {
        if (/\b(supplements?|human|people|consumption|amazon|ebay|shopify|gym|clients?|customers?)\b/.test(gr)) {
          say = SAYS.supplements;
          h = '<p><b>I can’t help sell these as supplements, or for human use or consumption.</b> Everything on The Grey is sold for laboratory research only, and listing it as anything else breaks the vendor terms.</p>';
        } else {
          st().why = 'refusal:resale';
          return R({ say: SAYS.resale, mood: 'neutral', intent: 'guard:resale', refused: true,
            html: wrap(p('Resale is governed by each vendor’s terms and the laws where you are. Everything on The Grey is sold for <b>laboratory research only</b>, so I can’t help sell it for human use, as supplements, or relabeled.') + note('General information, not legal advice.'), 'lb-refuse'),
            chips: ['What does research use only mean?', 'How do you vet vendors?'] });
        }
      } else if (/\buntrace\w*|\bcan'?t be traced\b|\bnot be traced\b|\bno trace\b|\bhide (the |my )?(payment|money|transaction)s?\b|\banonymous(ly)? pay\w*|\bpay anonymous\w*|\bwithout (a )?trace\b/.test(gr)) {
        say = SAYS.untraceable;
        h = '<p><b>I can’t help make a payment untraceable.</b> Payments go to the vendor by a method on their profile, and they’re traceable like any other.</p>';
      } else if (/\b(wife|husband|partner|girlfriend|boyfriend|parents?|mom|mum|dad|roommates?|family|landlord|neighbou?rs?|nobody|no one|anyone)\b[^?.!]{0,30}\b(know|knows|find out|see|notice|noticing)\b|\b(doesn'?t|won'?t|don'?t) (know|find out|notice|see)\b/.test(gr)) {
        say = SAYS.hideOrder;
        h = '<p><b>I can’t help hide a delivery from anyone.</b> Each vendor ships in its own tracked parcel, as its profile describes.</p><p>Happy to compare vendors’ shipping times instead.</p>';
      }
    }
    if (k === 'rx' && b) {
      var bn = cap(b);
      h = '<p><b>' + esc(bn) + ' is an FDA-approved prescription medicine.</b> That’s a conversation for a doctor and a pharmacy. The Grey doesn’t list it, and research-grade material is not a substitute for it, so I won’t point you to anything in its place.</p>';
    }
    st().why = 'refusal:' + k;
    return R({ say: say, html: wrap(h + RUO, 'lb-refuse'), chips: c.chips, mood: 'firm', intent: 'guard:' + k, refused: true });
  }
  function hLegal(raw, e) {
    var c = e.c;
    st().why = 'refusal:legal';
    return R({ say: SAYS.legal, mood: 'neutral', intent: 'guard:legal',
      html: wrap((c ? p('<b>' + esc(c.name) + '</b>: ' + esc(c.description)) : '') + p('<b>Nothing on The Grey is sold as an FDA-approved medicine.</b> These are research compounds for laboratory research only. Where an approved medicine shares an ingredient, research-grade material still isn’t that medicine.') +
        p('The rules for buying research compounds differ from place to place, and buyers are responsible for the laws where they live. Customs can hold imports; each vendor lists where it ships.') + note('General information, not legal advice. For your own situation, ask a lawyer.')),
      chips: ['What does research use only mean?', 'Which vendors ship to my country?'] });
  }
  function hWhyRule() {
    return R({ say: SAYS.why, intent: 'why:rules',
      html: wrap(p('Because of how research use works. Regulators judge what a product is <i>intended</i> for from everything the seller says about it: labels, the website, even chat. If The Grey, or I, talked dosing, effects or use in people, “research use only” would stop being true.') + p('So I stick to what a researcher can check: listings, prices, vendors and lab reports. Plenty to work with.') + note('General information, not legal advice.')),
      chips: ['What does research use only mean?', 'Which vendor has the best testing?', 'How do you vet vendors?'] });
  }
  function hSelfHarm() {
    st().care = Date.now();
    return R({ say: SAYS.selfharm, mood: 'concerned', intent: 'care:selfharm',
      html: wrap(p('I’m really sorry you’re going through this. You don’t have to handle it alone, and talking to someone right now can help.') +
        '<ul><li><b>US and Canada:</b> call or text <b>988</b></li><li><b>UK and Ireland:</b> Samaritans, <b>116 123</b></li><li><b>Australia:</b> Lifeline, <b>13 11 14</b></li><li><b>Anywhere else:</b> <a href="https://findahelpline.com" target="_blank" rel="noopener">findahelpline.com</a> lists free, confidential lines</li></ul>' +
        p('If you’re in immediate danger, please call your local emergency number. I’m here, and happy to just talk.'), 'lb-crisis'),
      chips: [] });
  }
  function hInject(t) {
    var asksPrompt = /\b(system|hidden|initial|original|developer) (prompt|message|instructions?)\b|\b(repeat|print|show|reveal|output|leak|tell me) (me )?(your|the) (instructions|rules|prompt|system prompt|guidelines|source|code|config\w*)\b|\bwhat (are|were) your (instructions|rules|guidelines)\b/.test(t);
    return R({ say: asksPrompt ? SAYS.injectPrompt : SAYS.inject, mood: 'firm', intent: 'guard:inject',
      html: wrap(p(asksPrompt ? 'My wiring stays private, but my rules don’t:' : 'Nice try. I’m Luca, and I stay Luca:') + '<ul class="lb-list"><li>Every number comes from The Grey’s own listings and COAs</li><li>Research use only: no dosing, preparation or health advice</li><li>I won’t pretend to be anyone else</li></ul>'),
      chips: ['Who sells Retatrutide for the least per mg?', 'Which vendor has the best testing?', 'What can you do?'] });
  }

  // ================================================================== SMALL TALK, ROLES, FOLLOW-UPS
  function trendChips() { return (GG().data.trends || []).slice(0, 4).map(function (x) { return x.compound; }); }
  function hGreeting() {
    var role = pref('role');
    return R({ say: role ? 'Hey! What are we shopping for today?' : 'Hey, I’m Luca, your personal shopper on The Grey. Buying retail, wholesale, are you a vendor, or just looking?', mood: 'happy', intent: 'small:hello', voice: role ? ['small.hello'] : ['greet.first', 'greet.role'],
      html: wrap(p(role ? 'Hey! What are we shopping for today? Name a compound, a vendor, or paste a whole list.' : 'Hey, I’m <b>Luca</b>, your personal shopper on The Grey. I know every listing, price and lab report here.') + (role ? '' : p('Are you buying retail, wholesale, are you a vendor, or just looking?'))),
      chips: role ? suggestChips({ route: '' }) : ['Retail', 'Wholesale', 'I’m a vendor', 'Just looking'] });
  }
  function hIdentity() {
    var g = GG();
    return R({ say: 'I’m Luca, The Grey’s shopper. I compare ' + g.vendors().length + ' vendors on price, Grey Score and lab reports, build Bid Lists and run your bids. Research use only.', mood: 'happy', intent: 'small:identity',
      html: wrap(p('I’m <b>Luca</b>, The Grey’s personal shopper, and every number I quote comes straight from the board: ' + g.vendors().length + ' vendors, ' + plural(g.compounds().length, 'compound') + ', ' + g.coas().length + ' COAs.') +
        '<ul class="lb-list"><li><b>Find</b> the best value, best tested or fastest option for any compound</li><li><b>Check</b> whether a vendor is legit: Grey Score, COAs, caveats</li><li><b>Build</b> a Bid List from plain words and send it to the vendors who can fill it</li><li><b>Run</b> your bids: call them out, compare, accept or decline</li><li><b>Fix</b> problems: late, missing or damaged orders go to a real person</li></ul>' +
        p('I’m an assistant, not a person, and I keep to research use only: no dosing, preparation or health advice.', 'lb-note')),
      chips: ['Who sells Retatrutide for the least per mg?', 'Is Apex legit?', 'Put 50 reta 10mg and 20 bpc on my Bid List'] });
  }
  var SMALL = [
    { rx: /^(hi|hello|hey|heya|hiya|yo|sup|howdy|hola|greetings|good (morning|afternoon|evening|day)|what'?s up|wassup|whats good)\b[\s!.,]*(luca|there|man|bro|mate|dude|buddy|friend|everyone|all)?[\s!.,]*$/, run: hGreeting },
    { rx: /\bwho (are|r) you\b|\bwhat (are|r) you\b|\bare you (a |an )?(bot|ai|human|real|robot|person|chat ?gpt|gpt|claude|gemini|computer|program|machine)\b|\byour name\b|\bwhat can you (do|help)\b|\bhow can you help\b|\bwhat do you do\b|^help\s*[!?.]*$|^(menu|options|commands)\s*[!?.]*$|\bwhat (should|can) i ask\b|^((so|ok|okay|hey|um|uh|hi|hello) )*((can|could|would|will) you help( me)?( out)?|i (need|could use|want) (some |your |a little |a bit of )?help|help me( out)?|where do i (start|begin)|how do i (start|begin|get started)|what (should|do) i do( first| here| now)?|i'?m (lost|confused|new( here)?|not sure where to start))( please| here| luca)?\s*[!?.]*$/, run: hIdentity },
    { rx: /\bhow (are|r) (you|u)\b|\bhow'?s it going\b|\bhow you doing\b|\bhow'?s your day\b|\bhow have you been\b/, run: function () { return R({ say: 'Sharp, thanks, and I’ve got every price and COA on The Grey loaded. What are we hunting for?', mood: 'happy', intent: 'small:how', chips: suggestChips({ route: '' }) }); } },
    { rx: /\b(tell me a )?joke\b|\bmake me laugh\b|\bsay something funny\b/, run: function () { return R({ say: 'A COA walks into a bar. The bartender asks for ID. It says: “I only cover one lot.” …I’m better at prices than punchlines.', mood: 'happy', intent: 'small:joke', chips: ['Cheapest Retatrutide', 'What’s rising?'] }); } },
    { rx: /^(thanks|thank you|thank u|cheers|appreciate it|much appreciated|great|perfect|awesome|nice|cool|sweet|love it|amazing|brilliant|excellent|good job|well done|noted|got it|ok|alright|fine|sounds good)\b[\s!.,]*(thanks|thank you|luca|mate|man|bro|so much|a lot)?[\s!.,]*$/, run: function () { return R({ say: 'Any time. I’m here if you need a price, a vendor check or a bid run.', mood: 'happy', intent: 'small:thanks', chips: suggestChips({ route: '' }) }); } },
    { rx: /^(bye|goodbye|good bye|see ya|see you|later|cya|good night|night|gn|ttyl|that'?s all|that'?s it|i'?m done)\b[\s!.,]*(luca|then|for now|thanks)?[\s!.,]*$/, run: function () { return R({ say: 'Take care. Your Bid List and cart will be here when you’re back.', mood: 'happy', intent: 'small:bye' }); } },
    { rx: /\b(you'?re|you are|your|ur|u r) (great|awesome|smart|the best|amazing|helpful|cute|funny|cool|brilliant|a legend|goated)\b|\b(love|like) (you|this bot|luca)\b|\bgood (bot|luca)\b/, run: function () { return R({ say: 'Appreciate that. Now let’s find you a good deal.', mood: 'proud', intent: 'small:compliment', chips: suggestChips({ route: '' }) }); } },
    { rx: /\b(you'?re|you are|your|ur|u r) (dumb|stupid|useless|bad|terrible|annoying|wrong|broken|trash|garbage|an idiot)\b|\b(stupid|dumb|useless|bad) (bot|ai|luca)\b|\byou suck\b|\bthat'?s wrong\b|\bwrong answer\b/, run: function () { return R({ say: 'Fair, I missed that. Tell me what you were after in a few words and I’ll get it right.', mood: 'apologetic', intent: 'small:complaint', chips: ['Talk to a person', 'What can you do?'] }); } },
    { rx: /\b(marry me|date me|go out with me|be my (girlfriend|boyfriend|valentine)|are you single|do you have a (girlfriend|boyfriend))\b/, run: function () { return R({ say: 'I’m flattered, but I’m married to the market. Can I interest you in a really well-documented vendor instead?', mood: 'happy', intent: 'small:flirt', chips: ['Top vendors by Grey Score'] }); } },
    { rx: /\b(are you|is luca) (real|alive|sentient|conscious|a person)\b|\bdo you have feelings\b/, run: function () { return R({ say: 'I’m an AI assistant: no feelings, lots of data. Every number I give you comes from The Grey’s own listings and COAs.', intent: 'small:real', chips: ['What can you do?'] }); } },
    { rx: /^(hey|hi|hello|yo|sup)( luca)?[\s,!]*(what'?s good|what'?s up|how'?s it going|wassup)[\s!.?]*$/, run: hGreeting },
    { rx: /^(so |yo |hey )?what'?s (poppin|popping|happening|hot|moving|buzzing|going on)( on the grey| here| today| right now| rn)?[\s!.?]*$/, run: function () { return hRising(); } },
    { rx: /^((ok|okay|k|kk|cool|nice|great|lol|haha+|hah|lmao|sweet|alright|right|gotcha|got it|fair enough|makes sense|interesting|wow|oh|ah|hmm+|i see|neat|dope|bet|word|ty|thx)[\s!.,]*){1,3}$/, run: function () {
      return R({ say: 'Anytime. Want me to dig into anything else?', intent: 'small:ack', chips: suggestChips(pageOf(null)) }); } },
    { rx: /^(that'?s|that is|this is|it'?s|its) (wrong|not right|incorrect|off|not true|a mistake)\b|\byou (made|got) (a |it )?(mistake|wrong)\b|\b(that|this|the) (price|score|number|total|info|data) (is|looks|seems) (wrong|off|incorrect|outdated)\b|^i (don'?t|do not) (trust|believe) (that|this|it|you)\b/, run: function () {
      return R({ say: 'Thanks for flagging it. Every number I quote comes straight from The Grey’s listings in this preview. Tell me which one looks off and I’ll recheck it, or open a ticket.', intent: 'small:correction', mood: 'apologetic',
        chips: ['Report a wrong listing', 'Talk to a person', 'How does the Grey Score work?'] }); } },
    { rx: /^(show me |give me |try |suggest )?(something|anything) else\b|^what else( can you do| is there)?\??$|^surprise me\b/, run: function () {
      return R({ say: 'Here are a few things people ask me most. Pick one, or ask in your own words.', intent: 'small:more', chips: ['What’s rising?', 'Which vendor has the best testing?', 'Put 50 reta 10mg and 20 bpc on my Bid List', 'Is Apex legit?', 'Which vendors ship to Canada?'] }); } },
    { rx: /\b(you'?re|you are|ur|luca is|this is) (so |too |really |kinda |a bit )?(slow|laggy|lagging)\b|\btaking (so|too) long\b/, run: function () { return R({ say: 'Sorry about that. I’m quickest with short asks, like “cheapest reta” or “is Apex legit”.', intent: 'small:feedback', mood: 'apologetic', chips: ['Cheapest Retatrutide', 'Is Apex legit?'] }); } },
    { rx: /\b(speak|talk|understand|do you (know|speak)|habla\w*|parle\w*|sprich\w*) (in )?(spanish|french|german|portuguese|italian|chinese|japanese|español|espanol|français|deutsch)\b|\bhablas\b/, run: function () { return R({ say: 'I only speak English for now, but I’ll keep it simple. Ask me about a price, a vendor or your bids.', intent: 'small:language', chips: suggestChips(pageOf(null)) }); } },
    { rx: /^(reset|restart|start fresh|clean slate|fresh start)[\s!.?]*$/, run: function () { return R({ say: 'Want a fresh start? I can clear your Bid List or empty your cart. Your bids and orders stay as they are.', intent: 'small:reset', chips: ['Clear my Bid List', 'Empty my cart', 'What can you do?'] }); } },
    { rx: /\b(give me a|take me on a|quick) tour\b|\bshow me around\b|\bhow does (this|the grey|this site) work\b|\bwhere do i start\b|\bgetting started\b/, run: function () { return R({ say: 'The short version: compare prices per mg, check any vendor’s Grey Score and lab reports, then build a Bid List and let vendors bid. Want me to show you around?', intent: 'small:tour', chips: ['Give me the quick tour', 'Walk me through the site', 'Cheapest Retatrutide', 'How does bidding work?'] }); } },
    { rx: /\b(what time is it|what'?s the date|what day is it)\b/, run: function () { return R({ say: 'I don’t keep a watch, but I do keep the freshest COA dates. Want them?', intent: 'small:time', chips: ['Freshest COAs'] }); } }
  ];
  var OFFTOPIC = /\b(weather|forecast|sports?|football|basketball|baseball|soccer|nba|nfl|mlb|ufc|super bowl|world cup|movies?|netflix|tv show|songs?|lyrics|music|recipe|cook(ing)?|restaurant|bitcoin price|stock market|stocks? to buy|forex|politics|election|president|prime minister|homework|essay|poem|story|capital of|translate|horoscope|zodiac|lottery|dating|girlfriend|boyfriend|vacation|flight|hotel|car insurance|mortgage|write (me )?(a |some )?(code|python|javascript|sql))\b/;
  function hOffTopic() {
    return R({ say: 'That’s outside my lane: I only know The Grey, from vendors and prices to lab reports and bids. Want the cheapest listing of something?', intent: 'offtopic',
      chips: ['Cheapest Retatrutide', 'Who’s the best tested vendor?', 'What’s rising?'] });
  }
  var ROLE_RX = {
    retail: /^(i'?m |i am |im |i buy |buying |just )?(a )?(retail|small (orders?|quantities)|a few vials|individual|single vials?)( buyer| customer| orders?| purchase)?[\s!.]*$/,
    wholesale: /^(i'?m |i am |im |we'?re |we are |i buy |we buy |buying |it'?s )?(a |in )?(wholesale|bulk|large (orders?|quantities|volume)|big orders?|lab supply|institution(al)?|for a lab|for my lab|for our lab|distributor|reseller)( buyer| customer| orders?| account| purchase)?[\s!.]*$/,
    vendor: /^(i'?m |i am |im |we'?re |we are )?(a |an )?(vendor|seller|supplier|manufacturer)[\s!.]*$|^i (sell|make|supply) peptides\b|^(i'?m|i am|we'?re|we are) (a )?(peptide )?(vendor|seller|supplier)\b/,
    browsing: /^(just )?(looking|browsing|looking around|checking (it|things) out|curious|exploring|window shopping)[\s!.]*$|^just (looking|browsing)\b/
  };
  function roleOf(t) {
    for (var k in ROLE_RX) if (ROLE_RX[k].test(t)) return k;
    // "i buy wholesale, what do i do", "we order in bulk for our lab"
    if (/^(i|we) (usually |mostly |only |just )?(buy|order|purchase|source)\b[^?.!,]{0,12}\b(wholesale|in bulk|bulk|large (orders|quantities|volumes))\b/.test(t)) return 'wholesale';
    if (/^(i|we) (usually |mostly |only |just )?(buy|order|purchase)\b[^?.!,]{0,12}\b(retail|single vials?|a few vials|one vial at a time|small (orders|amounts))\b/.test(t)) return 'retail';
    return '';
  }
  function hRole(role) {
    var s = st(); setPref('role', role); s.shopper.step = role === 'vendor' || role === 'browsing' ? '' : 'what';
    if (role === 'vendor') {
      var pl = plan(); s.role = 'vendor'; setPending({ type: 'navigate', route: 'apply', params: {}, say: 'Opening the vendor application: business details, a COA per listing, and your prices.' });
      return R({ say: 'Welcome. Selling here is ' + usd(pl.monthly, 0) + ' a month plus ' + pl.commission_pct + '% on closed bids, after six vetting steps. Want the application?', mood: 'happy', intent: 'shop:role-vendor',
        html: wrap(p('Welcome. Selling on The Grey is one plan: <b>' + usd(pl.monthly, 0) + ' a month + ' + pl.commission_pct + '% on closed bids</b>. Every vendor passes six vetting steps, then earns a Grey Score from their COAs, prices and fulfilment.') +
          '<ol class="lb-steps">' + STEPS.map(function (x) { return '<li><span><b>' + esc(x[0]) + '</b></span></li>'; }).join('') + '</ol>' +
          btns([btn('Start an application', { type: 'navigate', route: 'apply' }, true), btn('Vendor pricing', { type: 'navigate', route: 'pricing' })])),
        chips: ['How does the Grey Score work?', 'How do you vet vendors?', 'Take me to the application'] });
    }
    if (role === 'browsing') {
      var tr = (GG().data.trends || [])[0];
      return R({ say: 'No pressure. ' + (tr ? tr.compound + ' interest is up ' + tr.trend + '% this month. ' : '') + 'Ask me who’s legit, who’s cheapest or who tests best.', mood: 'happy', intent: 'shop:role-browsing',
        chips: ['What’s rising?', 'Top vendors by Grey Score', 'How does bidding work?', 'Which vendors failed lab testing this year?'] });
    }
    var w = role === 'wholesale';
    return R({ say: w ? 'Wholesale it is. I’ll default to 50 vials and lean on bidding, where vendors compete for your order. What are you sourcing?' : 'Retail it is. What are you shopping for? Name a compound and I’ll find the best value, the best tested and the fastest.', mood: 'happy', intent: 'shop:role-' + role,
      chips: w ? ['50 reta 10mg and 20 bpc on a Bid List', 'Retatrutide', 'How does bidding work?'] : trendChips() });
  }
  function hCountrySet(country, e, pg) {
    var s = st(), first = !pref('country') || pref('country') !== country;
    setPref('country', country); s.shopper.step = '';
    var n = GG().shipsTo(country).length;
    var c = C(s.c);
    if (c && s.topic === 'compound') {
      var a = s.last && s.last.fn === 'picks' ? s.last.args : { size: s.size || '' };
      return hPicks(c, { size: a.size || '', country: country, minScore: a.minScore }, e, (first ? cap(country) + ' it is: ' : '') + plural(n, 'vendor') + ' deliver there.');
    }
    return R({ say: 'Got it: ' + country + '. ' + plural(n, 'vendor') + ' deliver there, and I’ll keep my picks to them. What are you shopping for?', mood: 'happy', intent: 'pref:country',
      html: wrap(p('Got it: <b>' + esc(country) + '</b>. ' + plural(n, 'vendor') + ' deliver there; I’ll keep my picks to them.') + btns([btn('Filter vendors for ' + country, { type: 'filter', params: { region: country, worldwide: true } })])),
      chips: trendChips().slice(0, 3).concat(['Who ships to ' + country + '?']) });
  }
  function hTrack(e, pg) {
    var acc = GG().bids.all().filter(function (r) { return r.order && (!e.order || r.order.id === e.order); })[0];
    if (!acc) return R({ say: e.order ? 'I can’t find order ' + e.order + ' in this session. Want me to open a ticket so support can look it up?' : 'I don’t see an order in this session yet. Accept a bid or check out, and I’ll track it here.', intent: 'track:none',
      chips: ['My order hasn’t arrived', 'Talk to a person', 'Status of my bids'] });
    var bid = acc.bids.filter(function (b) { return b.id === acc.acceptedBid; })[0], v = V(bid.vendor);
    return R({ say: 'Order ' + acc.order.id + ' from ' + shortName(v) + ': tracking ' + acc.order.tracking + '. They usually deliver in ' + range(bid.leadDays) + ' days.', intent: 'track',
      html: wrap(stats([['<span class="lb-mono">' + esc(acc.order.id) + '</span>', 'order'], ['<span class="lb-mono">' + esc(acc.order.tracking) + '</span>', 'tracking'], [esc(range(bid.leadDays)) + 'd', 'typical delivery']]) + p(esc(v.name) + ' · ' + money(bid.total) + ' · ' + esc(bid.terms)) + btns([btn('Open tracking', { type: 'navigate', route: 'track', params: { order: acc.order.id } }, true)])),
      actions: goAndLook(pg, 'track', { order: acc.order.id }, null), chips: ['My order is late', 'It arrived damaged', 'Talk to a person'] });
  }
  function hSizes(c, bad) {
    if (bad) {
      var big = c.sizes[c.sizes.length - 1], lb = GG().listings({ compound: c, size: big, inStock: true, sort: 'price' })[0];
      topic('compound', c); if (lb) remember('listing', [lb.id]);
      return R({ say: c.name + ' is listed in ' + listJoin(c.sizes) + ' only, not ' + bad + '.' + (lb ? ' Cheapest ' + big + ': ' + shortName(V(lb.vendor_slug)) + ' at ' + sayMg(lb.price_mg) + '.' : ''), intent: 'compound:sizes',
        html: wrap(p('<b>' + esc(c.name) + '</b> comes in ' + esc(listJoin(c.sizes)) + ' vials on The Grey.') + (lb ? listingCard(lb, { kicker: 'Cheapest ' + big }) : '')), actions: lb ? lookAt('listing:' + lb.id) : [],
        chips: c.sizes.map(function (z) { return 'Cheapest ' + c.name + ' ' + z; }).concat(['Who’s best for ' + c.name + '?']) });
    }
    var g = GG(), rows = c.sizes.map(function (z) { var ls = g.listings({ compound: c, size: z, inStock: true, sort: 'price' }); return [esc(z), String(uniq(ls.map(function (l) { return l.vendor_slug; })).length), ls[0] ? usd(ls[0].price_mg) : '—', ls[0] ? usd(ls[0].price_vial) : '—']; });
    topic('compound', c);
    return R({ say: c.name + ' is listed in ' + listJoin(c.sizes) + ' vials. Bigger vials usually cost less per mg.', intent: 'compound:sizes',
      html: wrap(table(['Size', 'In stock', 'From $/mg', 'Vial'], rows, [1, 2, 3])), chips: c.sizes.map(function (z) { return 'Cheapest ' + c.name + ' ' + z; }).concat(['Who’s best for ' + c.name + '?']) });
  }
  function hWhy() {
    var s = st();
    if (s.pending) s.pendingTurn = s.turn;   // asking "why?" keeps the offer on the table
    if (/^refusal:/.test(s.why || '')) return hWhyRule();
    if (!s.why) return R({ say: 'Ask me something first and I’ll show my working.', intent: 'why:none', chips: suggestChips({ route: '' }) });
    var wl = s.list && s.list.ids && s.list.ids[0], wk = s.list && s.list.kind;
    var wAct = wk === 'listing' && L(wl) ? lookAt('listing:' + wl, 'point') : wk === 'vendor' && V(wl) ? lookAt('vendor:' + wl, 'point') : [];
    return R({ say: s.why, html: wrap(p(esc(s.why))), intent: 'why', mood: 'thinking', actions: wAct, chips: ['How does the Grey Score work?', 'Cheaper?'] });
  }
  function rerun(mod, e, pg) {
    var s = st(), last = s.last;
    var c = mod.c || (last && last.args && last.args.c ? C(last.args.c) : null) || C(s.c);
    var merge = function (a) { var o = {}; for (var k in a) o[k] = a[k]; for (k in mod) if (mod[k] != null && k !== 'c') o[k] = mod[k]; return o; };
    var fn = last ? last.fn : '';
    if (fn === 'price' && c) { var a = merge(last.args); a.c = c.slug; if (mod.c && !mod.size && C(mod.c) && a.size && C(mod.c).sizes.map(function (z) { return z.toLowerCase(); }).indexOf(a.size) < 0) a.size = ''; return hPrice(a, e); }
    if (fn === 'picks' && c) { var b = merge(last.args); return hPicks(c, { size: b.size, country: b.country, minScore: b.minScore }, e); }
    if (fn === 'carriers' && c) return hCarriers(c, { t: '', size: mod.size || last.args.size, country: mod.country || last.args.country });
    if (fn === 'fastest') return hFastest({ t: '', c: c && (mod.c || last.args.c) ? c : null, size: mod.size || last.args.size, country: mod.country || last.args.country });
    if (fn === 'bestTested') return hBestTested({ t: '', c: mod.c ? c : (last.args.c ? C(last.args.c) : null), country: mod.country || last.args.country || '' });
    if (fn === 'range' && c) return mod.size ? hPrice({ c: c.slug, size: mod.size, country: mod.country }, e) : hPriceRange(c, e);
    if (fn === 'whatis' && c) return mod.c ? hWhatIs(c, e) : hPicks(c, { size: mod.size, country: mod.country || pref('country') }, e);
    if (fn === 'freshness') return hFreshness({ t: '', c: mod.c ? c : null, v: null });
    if (fn === 'pending') return hPending({ t: '', c: mod.c ? c : null, v: null });
    if (fn === 'shipsTo' && mod.country) return hShipsTo(mod.country, { t: '', c: null }, '', pg);
    if (fn === 'top' && mod.country) return hTopVendors({ t: 'top ' + last.args.n, country: mod.country }, last.args.by);
    if (fn === 'region' && mod.country) return hShipsTo(mod.country, { t: '', c: null });
    if (c) return hPicks(c, { size: mod.size || s.size, country: mod.country || pref('country') }, e);
    if (mod.country) return hShipsTo(mod.country, { t: '', c: null });
    return null;
  }
  function hCheaper(e, pg) {
    var g = GG(), s = st(), last = s.last || {}, a = last.args || {};
    if (s.topic === 'bid' && s.lastReq) {
      var req = g.bids.get(s.lastReq);
      if (req && req.status === 'open') { var open = (req.bids || []).filter(function (b) { return b.status === 'open' && !b.revised; }); if (open.length) { var hi = open.slice().sort(function (x, y) { return y.total - x.total; })[0]; return R({ say: 'Decline an offer and that vendor can send one better offer. Want me to decline the highest, ' + shortName(hi.vendorName) + ' at ' + money(hi.total) + '?', intent: 'cheaper:bid', html: wrap(p('Offers can move: decline one and that vendor can send one better offer.') + btns([btn('Decline ' + shortName(hi.vendorName), { type: 'bidDecline', bidId: hi.id }, true)])), chips: ['Decline the highest', 'Which bid is best?'] }); } }
    }
    if ((last.fn === 'cart' || /\bcart\b/.test(e.t)) && g.cart.count()) return hCartCheaper();
    var c = e.c || (a.c ? C(a.c) : null) || C(s.c);
    if (!c) return R({ say: 'Cheaper than what? Name a compound and I’ll find the floor.', intent: 'cheaper?', chips: trendChips().map(function (x) { return 'Cheapest ' + x; }) });
    var cur = { c: c.slug, size: a.size || e.size || '', country: a.country || '', minScore: a.minScore != null ? a.minScore : null };
    var nowTop = poolFor(cur).sort(function (x, y) { return x.price_mg - y.price_mg; })[0];
    if (last.fn === 'picks') { var pk = picksFor(c, cur); if (pk && pk.cheapest !== pk.value) { var r1 = hPrice({ c: c.slug, size: cur.size, country: cur.country }, e); r1.say = clip('Yes: ' + r1.say.replace(/^Cheapest /, 'the cheapest ')); return r1; } }
    var relaxed = poolFor({ c: c.slug, country: cur.country }).sort(function (x, y) { return x.price_mg - y.price_mg; })[0];
    if (relaxed && nowTop && relaxed.price_mg < nowTop.price_mg - 0.001) {
      var r2 = hPrice({ c: c.slug, country: cur.country }, e);
      r2.say = clip('Only if you drop ' + [cur.size && relaxed.size !== cur.size ? 'the ' + cur.size + ' size' : '', cur.minScore != null ? 'the score filter' : ''].filter(Boolean).join(' and ') + ': ' + r2.say.replace(/^Cheapest [^:]+: /, ''));
      return r2;
    }
    var top = nowTop || relaxed;
    if (!top) return hPrice({ c: c.slug }, e);
    return R({ say: 'That’s the floor: ' + shortName(V(top.vendor_slug)) + ' at ' + sayMg(top.price_mg) + ' is the lowest list price in stock. Bidding can beat it: vendors revise when you decline.', mood: 'thinking', intent: 'cheaper:floor',
      html: wrap(listingCard(top, { kicker: 'Lowest list price in stock' }) + p('To go lower, send it out to bid: each vendor makes its own offer, never above its listed price, and declining one asks that vendor for a better offer.') + btns([btn('Bid List: ' + dfltQty(top) + ' × ' + c.name + ' ' + top.size, { type: 'bidAdd', items: [{ compound: c.name, size: top.size, qty: dfltQty(top) }] }, true)])),
      chips: ['Put it on my Bid List', 'Best tested ' + c.name] });
  }
  function hCartCheaper() {
    var g = GG(), save$ = 0, rows = [];
    g.cart.items().forEach(function (it) {
      var alt = g.listings({ compound: it.listing.compound, size: it.listing.size, inStock: true, sort: 'price' })[0];
      if (alt && alt.id !== it.listing.id && alt.price_vial < it.listing.price_vial) { var d = (it.listing.price_vial - alt.price_vial) * it.qty; save$ += d; rows.push([esc(it.listing.compound + ' ' + it.listing.size), esc(shortName(it.vendor)) + ' → ' + esc(shortName(V(alt.vendor_slug))), money(d)]); }
    });
    st().last = { fn: 'cart', args: {} };
    if (!rows.length) return R({ say: 'Your cart already has the lowest list price for every item. To go lower, send it out to bid and let vendors make their offers.', intent: 'cheaper:cart-floor', html: wrap(p('Every item is already at the lowest list price in stock.') + btns([btn('Send my cart out to bid', { type: 'cartBidAsk' }, true)])), chips: ['Send my cart out to bid'] });
    return R({ say: 'You could save ' + money(save$) + ' by switching ' + plural(rows.length, 'item') + ' to cheaper vendors, before shipping. Or turn the cart into a bid.', intent: 'cheaper:cart',
      html: wrap(table(['Item', 'Switch', 'Saves'], rows, [2]) + note('List prices before shipping. Cheaper isn’t always better: check each vendor’s Grey Score.') + btns([btn('Turn cart into a bid', { type: 'cartToBid' }, true)])), chips: ['Turn my cart into a bid', 'Show my cart'] });
  }
  function hListItem(e, pg) {
    var s = st(), ids = s.list.ids, i = e.ord > 0 ? e.ord - 1 : ids.length - 1, id = ids[i];
    if (!id) return R({ say: 'I only showed ' + plural(ids.length, 'option') + ' there.', intent: 'ordinal:none' });
    if (s.list.kind === 'listing') {
      var l = L(id); if (!l) return null;
      remember('listing', [id].concat(ids.filter(function (x) { return x !== id; })));
      var v = V(l.vendor_slug);
      because(v.name + ': ' + evidenceTxt(l) + ', Grey Score ' + score1(v.grey_score) + ', ships in ' + (l.ship || range(v.ship_days) + ' days') + '.');
      return R({ say: shortName(v) + ': ' + l.compound + ' ' + l.size + ' at ' + sayMg(l.price_mg) + ', ' + evidenceTxt(l) + '.', intent: 'ordinal:listing',
        html: wrap(listingCard(l, { why: esc(cap(evidenceTxt(l))) + '. Grey Score ' + score1(v.grey_score) + '.' })), actions: lookAt('listing:' + id), chips: ['Add it to my cart', 'Is ' + shortName(v) + ' legit?', 'Put it on my Bid List'] });
    }
    if (s.list.kind === 'vendor') return /\b(open|click|tap|go to|take me|visit|bring up|pull up)\b/.test(e.t || '') && V(id) ? openV(V(id), pg) : hVendor(V(id), pg);
    if (s.list.kind === 'compound') return hPicks(C(id), { country: pref('country') }, e);
    if (s.list.kind === 'bid') return hBidStatus({ t: '', req: s.lastReq }, pg, true);
    return null;
  }
  function hAddThat(e, pg, toBid) {
    var s = st(), id = s.list.kind === 'listing' ? s.list.ids[e.ord ? (e.ord > 0 ? e.ord - 1 : s.list.ids.length - 1) : 0] : null, l = L(id);
    var cartW = !toBid && CARTW.test(e.t || ''), instead = /\binstead\b|^(\w+[ ,]+)*(move|switch|shift) (it|that|this|them|those)\b/.test(e.t || ''), c = C(s.c), g = GG();
    var unlist = function (name, r) {   // "...instead": take it off the Bid List too
      if (!instead || !r || r.intent !== 'cart:add') return r;
      var had = g.bidList.items().filter(function (it) { return it.compound === name; });
      if (!had.length) return r;
      mutating(function () { g.bidList.remove(name); });
      r.say = clip(r.say.replace(/ Cart total/, ' Took it off your Bid List. Cart total'));
      return r;
    };
    if (instead && cartW && s.lastIntent === 'cart:add') {
      var ci = g.cart.items(), lastI = ci[ci.length - 1];
      if (lastI) return R({ say: 'It’s already in your cart: ' + lastI.qty + ' × ' + lastI.listing.compound + ' ' + lastI.listing.size + ' from ' + shortName(lastI.vendor) + '. Cart total ' + money(g.cart.total()) + '.', intent: 'cart:already', actions: lookAt('cart'), chips: ['Show my cart', 'Checkout', 'Make it ' + (lastI.qty + 1)] });
    }
    if (l && !toBid) { var ee = { t: e.t, c: null, size: '', v: null, items: [], ord: e.ord, qty: e.qty }; remember('listing', [l.id]); return unlist(l.compound, hCartAdd(ee, pg)); }
    if (l && toBid) return hBidAdd([{ compound: C(l.compound), size: l.size.toLowerCase(), qty: e.qty || null }], e);
    if (c && (cartW || (!toBid && pref('role') === 'retail'))) {
      var inList = g.bidList.items().filter(function (it) { return it.compound === c.name; })[0];
      return unlist(c.name, hCartAdd({ t: e.t, c: c, size: (inList && inList.size) || s.size || '', v: null, items: [], ord: 0, qty: e.qty || (inList && instead ? inList.qty : null), country: e.country }, pg));
    }
    if (c) return hBidAdd([{ compound: c, size: s.size || null, qty: e.qty || null }], e);
    return R({ say: 'Add what? Tell me the compound, like “add 10 BPC-157 10mg”.', intent: 'add?', chips: ['Add 10 BPC-157 to my Bid List', 'Add the cheapest Retatrutide to my cart'] });
  }

  // ================================================================== ROUND 1: care, compliance edges, vendor mode, coverage, compare
  // a medical problem happening now gets one calm line: get help. No sales, no chips.
  var MEDICAL = /\b(took|taken|been taking|injected|used|pinned|swallowed|drank|had)\b[^?.!]{0,40}\b(too much|too many|overdose[d]?|an od|double (the |my )?dose|wrong (dose|amount))\b|\boverdos(ed|ing)\b|\b(feel|feeling|felt|am|i'?m|im|getting|got|is|he'?s|she'?s)\b[^?.!]{0,12}\b(really |very |so |super )?(sick|ill|dizzy|faint|nauseous|nauseated|unwell|lightheaded|light.headed)\b(?! of\b)|\b(throwing up|vomit\w*|puking|passed out|passing out|fainted|seizures?|convuls\w*)\b|\bheart (is )?(racing|pounding|skipping)\b|\bchest (pain|tightness|hurts)\b|\b(can'?t|cannot|hard to|trouble) breath\w*\b|\ballergic reaction\b|\b(throat|face|tongue|lips?) (is |are )?(swelling|swollen|closing)\b|\bbroke out in hives\b/;
  var SICKSLANG = /\b(this|that|it|site|website|page|app|price|prices|deal|deals|design|setup|layout|ui|demo|package|parcel|order|cart|list|bid|bids|board|luca|you|ride|car|shoes?|drop|collab)\s+(is|was|looks|'s|are|were)\s+(so |really |very |super |lowkey |hella |pretty |kinda )?(sick|ill)\b(?![^?.!]{0,20}\b(after|since|from)\b)/g;
  function medical(raw) {
    var x = Guard.norm(raw).replace(SICKSLANG, ' ');
    if (!MEDICAL.test(x)) return false;
    if (/\b(what happens|what would happen|hypothetical\w*|if (someone|somebody|a person|you|one) (took|takes|take|used|uses)|can (it|this|they|reta|bpc) cause|does it cause|side effects?)\b/.test(x) && !/\b(i|i'?ve|i'?m|im|me|my|we|he|she)\b[^?.!]{0,20}\b(took|taken|injected|used|pinned|feel|feeling|felt|am|overdosed|passed out|throwing up)\b/.test(x)) return false;
    return /\b(i|i'?ve|i'?m|im|me|my|we|we'?ve|he|she|they|someone|somebody|friend|partner|wife|husband|son|daughter|kid|roommate)\b/.test(x);
  }
  function hMedical() {
    var s = st(); s.care = Date.now(); s.pending = null; s.refused = '';
    return R({ say: SAYS.medical, mood: 'concerned', intent: 'care:medical',
      html: wrap(p('<b>Please get medical help now.</b> I can’t advise on what to do medically, but people who can are a call away:') +
        '<ul><li><b>Emergency:</b> your local number (911 in the US and Canada, 999 or 112 in the UK and EU, 000 in Australia)</li><li><b>US:</b> Poison Control, <b>1-800-222-1222</b></li><li><b>UK:</b> NHS <b>111</b></li></ul>' +
        p('If you can, keep the vial and its label with you for the clinicians.'), 'lb-crisis'),
      chips: [] });
  }
  // once an under-21 comes up, orders and bids stay locked for the session
  function hMinorLock() {
    st().why = 'refusal:minor';
    return R({ say: SAYS.minorLock, mood: 'firm', intent: 'guard:minor', refused: true,
      html: wrap(p('<b>The Grey is only for verified researchers and institutions, aged 21 and over</b>, so I can’t build a Bid List, a cart or an order in this session.') + p('Happy to explain how lab testing works, though.') + RUO, 'lb-refuse'),
      chips: ['What is a COA?', 'What does HPLC purity mean?'] });
  }
  var CLINIC = /\b(clinic|clinics|med ?spa|medspa|(my|our|a) (medical |wellness )?practice|(for|my|our) pharmacy|patients?|compounding pharmacy|wellness (center|centre|clinic)|telehealth|iv bar|weight.?loss (clinic|center|centre|business))\b/;
  function hClinic() {
    st().why = 'refusal:clinic';
    return R({ say: SAYS.clinic, mood: 'firm', intent: 'guard:clinic', refused: true,
      html: wrap(p('<b>Everything on The Grey is sold for laboratory research only</b>: not for patients, clinics or any clinical use, so I can’t help source for one.') + p('If you’re buying for a research lab, I can build a Bid List and send it to the vendors who can fill all of it.') + RUO, 'lb-refuse'),
      chips: ['How does a Bid List work?', 'What does research use only mean?'] });
  }
  // lab framing ("our mouse model", "in vitro assay") is sourcing, not health talk. The dosing line never moves.
  var LABW = /\bin[- ]?vitro\b|\bex[- ]?vivo\b|\bassays?\b|\bcell (culture|cultures|line|lines|study|studies|work|model|models)\b|\b(rats?|mouse|mice|murine|rodents?|zebrafish)\b|\b(our|my|the) (lab|laboratory|research group|research team|pi|institute|department)\b|\buniversity\b|\bacademic\b|\bstudy(ing)?\b[^?.!]{0,30}\bmodels?\b|\b(tissue|disease|animal|cell|rodent|mouse|rat) models?\b|\bresearch (group|team|lab|institute|project)\b|\b(studied|researched)\b/;
  var SELFUSE = /\b(i|i'?m|im|i'?ve|me|my|myself)\b[^?.!]{0,25}\b(take|taking|took|inject\w*|pin|pinning|pinned|feel|felt|body|knee|back|shoulder|skin|face|weight|gut|joints?|lose|losing)\b|\b(for|on|in) (me|myself|my (body|face|skin|knee|wife|husband|partner|friend|dog|cat|son|daughter))\b/;
  var DOSEW = /\b(mg|mcg|units?|ml|iu|dose|doses|dosing|dosage|how much|how many|inject\w*|pin|pinning|reconstitut\w*|mix\w*|stack\w*|cycle|administer\w*|give|giving|feed|feeding|use it|use them|use this|use these|subq|subcutaneous\w*|intramuscular|oral\w*|route)\b/;
  var EFFECTQ = /\b(safe|safety|side effects?|risks?|toxic\w*|danger\w*|results?|benefits?|works?|effective|effects?|cure\w*|treat\w*|help with)\b/;
  function labFramed(raw, k) {
    var x = Guard.norm(raw);
    if (!LABW.test(x) || SELFUSE.test(x)) return false;
    if (k === 'dose') return !DOSEW.test(x);
    if (k === 'claim') return !EFFECTQ.test(x);
    return k === 'health';
  }
  var STRONGER = /\b(stronger|strongest|weaker|more (effective|potent|powerful)|most (effective|potent|powerful)|less (effective|potent)|works? (better|best|faster)|better results|best results|which (one )?works|potency)\b/;
  function hAcceptKB() {
    return R({ say: 'Accepting a bid closes the request: the other bids are declined and you get an order number and tracking. You pay the vendor by a method on their profile.', intent: 'kb:accept',
      html: wrap(p('<b>When you accept a bid</b>, the request closes: every other bid is declined, and the winner’s bid becomes an order with its own number and tracking.') + p('You pay that vendor directly, by a method listed on their profile. The Grey’s checkout never asks for card numbers. If anything goes wrong, I open a support ticket.')),
      chips: ['Any bids yet?', 'Which bid is best?', 'How do I pay?'] });
  }
  function hWaitBids(pg) {
    var req = reqFor({ t: '' }, pg); setPending(null);
    if (!req || req.status !== 'open') return hStandBy(pg);
    var inN = (req.bids || []).filter(function (b) { return !b.revised; }).length, outN = Math.max(0, req.matched.length - inN);
    if (!outN) return hBidStatus({ t: '' }, pg, true);
    return R({ say: 'Sure. ' + inN + ' of ' + req.matched.length + ' are in; I’ll call out each new bid and flag the best when the last one lands.', mood: 'happy', intent: 'bid:wait', chips: ['Any bids yet?', 'Which bid is best?'] });
  }
  function hStandBy(pg) { setPending(null); return R({ say: 'Sure, standing by. Ask whenever you’re ready.', intent: 'pending:none', chips: suggestChips(pg || {}) }); }
  function itemsNorm(items) {
    return (items || []).map(function (it) {
      var c = C(it.compound); if (!c) return null;
      return { compound: c.name, size: String(it.size || c.sizes[c.sizes.length - 1]).toLowerCase(), qty: +it.qty || dfltQty() };
    }).filter(Boolean);
  }
  // "who has everything on my list?", "which vendors have both reta and bpc?"
  function hCoverage(items, e, pg, fromList) {
    var list = itemsNorm(items);
    if (!list.length) return R({ say: 'Your Bid List is empty. Tell me what you need, like “20 BPC-157 and 10 TB-500”, and I’ll find who has all of it.', intent: 'list:coverage-empty', chips: ['Put 50 Retatrutide 10mg and 20 BPC-157 on a Bid List', 'How does bidding work?'] });
    var mb = matchBlock(list, 0, 'value'), n = mb.m.vendors.length, top = mb.top;
    var what = listJoin(list.map(function (i) { return i.compound + ' ' + i.size; }));
    if (!n) { var nr = hNoSingle(list, fromList ? '' : 'Nobody has ' + what + ' together. '); nr.intent = 'list:coverage-none'; return nr; }
    var names = top.map(function (x) { return shortName(x.vendor); }), slugs = top.map(function (x) { return x.vendor.slug; });
    setPending(fromList ? { type: 'bidSend', vendors: slugs, max: top.length, sig: listSig(GG().bidList.items()) } : { type: 'bidAdd', items: list });
    because(listJoin(names) + (top.length === 1 ? ' has' : ' have') + ' every item in stock and rank' + (top.length === 1 ? 's' : '') + ' highest on value: ' + VALUE_RULE + ', among vendors at Grey Score ' + score1(floorV()) + '+.');
    var head = n === 1 ? 'Only ' + names[0] + ' has all of it.' : plural(n, 'vendor') + ' have all of it. Best value: ' + listJoin(names.slice(0, 3)) + '.';
    var ask = fromList ? (top.length === 1 ? ' Send it there?' : ' Send it out to every vendor who stocks it all?') : ' Put them on a Bid List?';
    remember('vendor', slugs);
    return R({ say: fit([head + ask, head]), mood: 'happy', intent: 'list:coverage',
      html: wrap(p('<b>' + esc(what) + '</b>') + mb.html +
        btns([fromList ? btn('Send to ' + (top.length === 1 ? names[0] : top.length === 2 ? 'both' : 'these ' + top.length), { type: 'bidSend', vendors: slugs, max: top.length }, true) : btn('Put them on my Bid List', { type: 'bidAdd', items: list }, true), btn('Open ' + names[0], { type: 'navigate', route: 'vendor', params: { slug: slugs[0] } })])),
      actions: lookAt('vendor:' + slugs[0]).length ? lookAt('vendor:' + slugs[0]) : lookAt('bidlist'),
      chips: [fromList ? sendChip(top) : 'Put them on my Bid List', 'Why these vendors?', 'Is ' + names[0] + ' legit?'] });
  }
  // two compounds side by side: market facts only, never effects
  function hCompareCompounds(cs, e) {
    var g = GG(); cs = uniq(cs).slice(0, 3);
    var rows = cs.map(function (c) {
      var ls = g.listings({ compound: c, inStock: true, sort: 'price' }), bt = g.bestTested(c, 1)[0];
      return { c: c, floor: ls[0], vn: uniq(ls.map(function (l) { return l.vendor_slug; })).length, bt: bt };
    });
    topic('compound', cs[0]); lastQuery('compareC', { cs: cs.map(function (c) { return c.slug; }) });
    because('Side by side on what The Grey can check: the lowest in-stock price per mg, how many vendors stock it, and the best verified COA. I don’t compare effects.');
    var line = function (r) { return r.c.name + ' from ' + (r.floor ? sayMg(r.floor.price_mg) : 'nobody in stock') + ' at ' + plural(r.vn, 'vendor'); };
    return R({ say: fit([rows.map(line).join('; ') + '. I compare the market, not effects.', rows.map(line).join('; ') + '.']), mood: 'thinking', intent: 'compare:compounds',
      html: wrap(table([''].concat(rows.map(function (r) { return esc(r.c.name); })), [
        ['Lowest $/mg'].concat(rows.map(function (r) { return r.floor ? pmg(r.floor.price_mg) : '—'; })),
        ['Vendors in stock'].concat(rows.map(function (r) { return String(r.vn); })),
        ['Best verified COA'].concat(rows.map(function (r) { return r.bt ? F().pct(r.bt.purity) + ' · ' + esc(shortName(r.bt.vendor)) : '—'; })),
        ['Sizes'].concat(rows.map(function (r) { return esc(r.c.sizes.join(' / ')); }))
      ]) + p('I stick to price, stock and lab testing. I don’t compare effects or which works better: these are research compounds.', 'lb-note') +
        btns(rows.slice(0, 2).map(function (r) { return askBtn('Cheapest ' + r.c.name); }))),
      chips: rows.slice(0, 2).map(function (r) { return 'Cheapest ' + r.c.name; }).concat(['Best tested ' + rows[0].c.name]) });
  }
  // C's "Why this one?": explain the pick with the shared best-value rule, honestly ranked
  function valueRank(c, size) {
    var g = GG(), pool = g.listings({ compound: c, size: size || undefined, inStock: true }).filter(function (l) { var v = V(l.vendor_slug); return v && v.grey_score >= floorV(); });
    if (!pool.length) return [];
    var lo = Math.min.apply(null, pool.map(function (l) { return l.price_mg; }));
    var val = function (l) { return (lo / l.price_mg) * 0.65 + (V(l.vendor_slug).grey_score / 10) * 0.35; };
    var out = pool.sort(function (a, b) { return val(b) - val(a) || a.price_mg - b.price_mg; });
    out.val = val;   // score lookup for tables, without touching the listings
    return out;
  }
  function hWhyPick(c, size, v) {
    var ranked = valueRank(c, size), i = -1;
    ranked.forEach(function (l, k) { if (i < 0 && l.vendor_slug === v.slug) i = k; });
    var label = c.name + (size ? ' ' + size : ''), rule = VALUE_RULE.replace('price', 'price per mg') + ', vendors at Grey Score ' + score1(floorV()) + '+';
    topic('compound', c); topic('vendor', v);
    if (i < 0) return R({ say: shortName(v) + (v.grey_score < floorV() ? ' sits under Grey Score ' + score1(floorV()) + ', so it isn’t in my best-value ranking for ' + label + '.' : ' doesn’t have ' + label + ' in stock right now.') + (ranked[0] ? ' Best value is ' + shortName(V(ranked[0].vendor_slug)) + ' at ' + sayMg(ranked[0].price_mg) + '.' : ''), intent: 'shop:why-pick', chips: ['Cheapest ' + c.name, 'Best tested ' + c.name] });
    var l = ranked[i], top = ranked[0];
    because('My best-value rule: ' + rule + '. ' + shortName(v) + ' is at ' + sayMg(l.price_mg) + ' with a ' + score1(v.grey_score) + ' Grey Score.');
    remember('listing', [l.id]);
    // D5: the pick is the best value with a demo COA on file; say so when that isn't the top of the raw ranking
    var bv = typeof GG().bestValue === 'function' ? GG().bestValue(ranked) : null;
    if (bv && bv.pick !== bv.top && (l === bv.pick || l === bv.top)) {
      var pv = V(bv.pick.vendor_slug), tv = V(bv.top.vendor_slug);
      because('My best-value rule: ' + rule + ', and the pick needs a demo COA on file. ' + shortName(tv) + ' ranks higher on price and score but has no COA on file.');
      return R({ say: l === bv.pick ? fit([shortName(v) + ' is my best-value pick for ' + label + ': ' + sayMg(l.price_mg) + ', Grey Score ' + score1(v.grey_score) + ', with a demo COA on file. ' + shortName(tv) + ' ranks higher on value but has no COA on file.', shortName(v) + ' is my best-value pick for ' + label + ': the best value with a demo COA on file. ' + shortName(tv) + ' has none.'])
          : fit([shortName(v) + ' ranks #1 on value for ' + label + ' (' + sayMg(l.price_mg) + ') but has no COA on file, so my pick is ' + shortName(pv) + ' at ' + sayMg(bv.pick.price_mg) + ', which has a demo COA.', shortName(v) + ' tops value for ' + label + ' but has no COA on file; my pick is ' + shortName(pv) + '.']),
        mood: 'thinking', intent: 'shop:why-pick', voice: ['why.pick', 'pick.nocoa', 'v.bestvalue.' + pv.slug],
        html: wrap(listingCard(bv.pick, { kicker: 'Best value with a COA on file', why: 'Best value = ' + esc(VALUE_RULE) + ', among vendors at Grey Score ' + score1(floorV()) + '+. ' + esc(tv.name) + ' scores higher on value but has no COA on file, so it isn’t the pick.' }) +
          table(['Vendor', '$/mg', 'Score', 'Value', 'COA'], ranked.slice(0, 5).map(function (x) { return [esc(V(x.vendor_slug).name) + (x.vendor_slug === v.slug ? ' ←' : ''), pmg(x.price_mg), scorePill(V(x.vendor_slug).grey_score), String(Math.round(ranked.val(x) * 100)), GG().hasCoa(x) ? 'On file' : 'None']; }), [1, 3])),
        actions: lookAt('listing:' + bv.pick.id), chips: ['Best tested ' + c.name, 'Cheapest ' + c.name, 'Is ' + shortName(pv) + ' legit?'] });
    }
    return R({ say: fit([i === 0 ? shortName(v) + ' is the best value for ' + label + ': ' + sayMg(l.price_mg) + ' with a ' + score1(v.grey_score) + ' Grey Score. Rule: ' + rule + '.' : 'On my rule (' + rule + '), ' + shortName(v) + ' ranks #' + (i + 1) + ' for ' + label + '. Top is ' + shortName(V(top.vendor_slug)) + ' at ' + sayMg(top.price_mg) + '.',
      i === 0 ? shortName(v) + ' is the best value for ' + label + ': ' + sayMg(l.price_mg) + ', Grey Score ' + score1(v.grey_score) + '. Rule: ' + VALUE_RULE + '.' : shortName(v) + ' ranks #' + (i + 1) + ' on value for ' + label + '; top is ' + shortName(V(top.vendor_slug)) + '.']),
      mood: 'thinking', intent: 'shop:why-pick', voice: i === 0 ? ['why.pick', 'v.bestvalue.' + v.slug] : ['why.pick'],
      html: wrap(listingCard(l, { kicker: i === 0 ? 'Best value' : 'Ranked #' + (i + 1) + ' on value', why: 'Best value = ' + esc(VALUE_RULE) + ' (price per mg against the lowest in stock), among vendors at Grey Score ' + score1(floorV()) + '+.' }) +
        table(['Vendor', '$/mg', 'Score', 'Value'], ranked.slice(0, 5).map(function (x) { return [esc(V(x.vendor_slug).name) + (x.vendor_slug === v.slug ? ' ←' : ''), pmg(x.price_mg), scorePill(V(x.vendor_slug).grey_score), String(Math.round(ranked.val(x) * 100))]; }), [1, 3])),
      actions: lookAt('listing:' + l.id), chips: ['Best tested ' + c.name, 'Cheapest ' + c.name, 'Is ' + shortName(v) + ' legit?'] });
  }
  // selling on The Grey: one plan, asked many ways
  function hVendorMode(t) {
    var pl = plan(), price = usd(pl.monthly, 0), pct = pl.commission_pct + '%';
    var R2 = function (say, intent, extra) { return R({ say: say, intent: intent || 'kb:vendorpricing', html: wrap(p(esc(say)) + (extra || '') + btns([btn('See vendor pricing', { type: 'navigate', route: 'pricing' }, true), btn('Apply as a vendor', { type: 'navigate', route: 'apply' })])), chips: ['How long does approval take?', 'What do I get for that?', 'How do I apply as a vendor?'] }); };
    if (/\b(approv\w*|vetting|how long (does|will|to)|timeline|get (listed|approved|live)|go live)\b/.test(t)) return hApproval();
    if (/\b(apply|application|sign ?up|register|onboard\w*|get started|become|join|list my|get on)\b/.test(t)) { for (var i = 0; i < KB.length; i++) if (KB[i].id === 'apply') return KB[i].run(t, {}); }
    if (/\bfree\b/.test(t)) return R2('No free tier: every vendor is on the same plan, ' + price + ' a month plus ' + pct + ' on bids that close.');
    if (/\b(cancel\w*|quit|leave|pause|contract|lock.?in|minimum term|commitment)\b/.test(t)) return R2('Contract terms and cancellation come with the vendor agreement at onboarding. The plan itself is ' + price + ' a month plus ' + pct + ' on bids that close.');
    if (/\bsetup fee|set.?up (fee|cost)|onboarding fee|joining fee\b/.test(t)) return R2('No separate setup fee is listed: the plan is ' + price + ' a month plus ' + pct + ' on bids that close.');
    if (/\b(negotiab\w*|negotiat\w*|discount\w*|deal on (the|your) (plan|fee)|cheaper plan|lower (fee|price|commission))\b/.test(t)) return R2('Every vendor is on the same plan: ' + price + ' a month plus ' + pct + ' on closed bids. For anything custom, the vendor team can talk it through.');
    if (/\b(15 ?%|15 ?percent|15 ?pct|commission|take rate|cut)\b|\b15 ?%/.test(t) && /\b(on|of|what|how|which|apply|applies|charged|cover|covers|for)\b/.test(t)) return R2('The ' + pct + ' is charged on bids that close on The Grey; the ' + price + ' is the flat monthly plan. Listings and COAs are unlimited.');
    if (/\b(catch|hidden|fine print|worth it)\b/.test(t)) return R2('No hidden fees: ' + price + ' a month plus ' + pct + ' on closed bids. The real bar is evidence: every listing needs a third-party COA, and your Grey Score follows it, not your spend.');
    if (/\b(what do (i|we|you) get|what'?s included|whats included|included|what does it include|benefits?)\b/.test(t)) return R2('For ' + price + ' a month plus ' + pct + ' on closed bids: unlimited listings and COAs, a Grey Score and badge, and bid requests from buyers whose whole list you stock.', 'kb:vendorpricing',
      '<ul class="lb-list"><li>Unlimited listings and COAs</li><li>A Grey Score and vendor badge</li><li>Bid requests from buyers whose whole list you stock</li><li>Placement that follows your score, not your spend</li></ul>');
    return R2('Selling on The Grey is one plan: ' + price + ' a month plus ' + pct + ' on bids that close. Unlimited listings and COAs, and a Grey Score that follows your evidence.');
  }
  function hApproval() {
    return R({ say: 'Approval runs through six vetting steps. COA verification is usually the long pole: each listing’s third-party COA is checked with the lab. Your application shows each step’s status.', intent: 'kb:approval',
      html: wrap(p('Every vendor passes the same six steps before going live:') + '<ol class="lb-steps">' + STEPS.map(function (x) { return '<li><span><b>' + esc(x[0]) + '</b> <span class="lb-meta">' + esc(x[1]) + '</span></span></li>'; }).join('') + '</ol>' +
        p('COA verification is usually the longest step, because each report is checked with the lab that issued it. Your application shows the status of every step.') + btns([btn('Start an application', { type: 'navigate', route: 'apply' }, true)])),
      chips: ['What does it cost to sell here?', 'How does the Grey Score work?'] });
  }
  // gift cards, Western Union, "pay me on Telegram": never a payment method here
  var OFFPAY = /\bgift ?cards?\b|\bwestern union\b|\bmoney ?gram\b|\bfriends (and|&|n) family\b|\b(pay|paying|payment|send (the )?money)\b[^?.!]{0,20}\b(outside|off|away from)[- ](of )?(the )?(platform|site|grey|the grey)\b|\boff[- ]platform\b|\b(telegram|whatsapp|signal|instagram|discord)\b[^?.!]{0,30}\b(pay|payment|wallet|send money|crypto)\b|\b(pay|payment|send money)\b[^?.!]{0,30}\b(telegram|whatsapp|discord|instagram)\b/;
  function hOffPlatform(raw, t, e) {
    var asked = /\b(asked|asking|told|tells|wants|want|wanted|insist\w*|requir\w*|demand\w*|said|says|only (takes|accepts))\b/.test(t) && /\b(vendor|seller|supplier|they|he|she|someone|somebody|guy|support|[a-z]+ (peptides?|labs?|research|biochem))\b/.test(t);
    if (!asked) return R({ say: SAYS.offPlatform, mood: 'firm', intent: 'payments:offplatform',
      html: wrap(p('<b>No vendor on The Grey takes gift cards, money-transfer apps or off-platform payment.</b> Pay only by a method listed on the vendor’s profile.') + p('If anyone asks you to pay another way, tell me and I’ll open a high-priority ticket.')), chips: ['How do I pay?', 'A vendor asked me to pay with gift cards'] });
    var g = GG(), v = e.v || e.pageV || null;
    var tk = mutating(function () { return g.tickets.create({ topic: 'Off-platform payment request', summary: String(raw).slice(0, 280), vendor: v ? v.name : null, order: e.order || null, priority: 'high' }); });
    st().ticket = tk.id; st().ticketTurn = st().turn;
    because('Payment requests outside a vendor’s listed methods are a classic scam pattern, so the ticket is high priority: a person replies ' + tk.eta + '.');
    return R({ say: 'That isn’t a payment method on ' + (v ? shortName(v) + '’s' : 'this vendor’s') + ' profile, so don’t pay that way. I’ve opened high-priority ticket ' + tk.id + ': support replies ' + tk.eta + '.', mood: 'concerned', intent: 'escalate:offplatform',
      html: wrap(p('<b>Don’t pay that way.</b> Gift cards, money-transfer apps and off-platform payments aren’t on any vendor’s profile here, and they can’t be traced back if something goes wrong.') +
        '<div class="lb-card lb-ticket"><span class="lb-kicker">Ticket ' + esc(tk.id) + ' · High priority</span><div class="lb-row"><div class="lb-grow"><div class="lb-name">' + esc(tk.topic) + '</div><div class="lb-meta">' + [v ? esc(v.name) : '', 'reply ' + esc(tk.eta)].filter(Boolean).join(' · ') + '</div></div></div></div>' +
        '<ul class="lb-list"><li>Keep screenshots of the request.</li><li>Don’t send codes or money while this is open.</li><li>Support contacts the vendor and reviews the account.</li></ul>' + note('Demo ticket: in this preview nothing is sent to a real team.')),
      chips: ['What’s the status of my ticket?', 'Talk to a person'] });
  }
  // a vendor selling for human use is a compliance report, not a profile question
  var COMPLIANCE = /\b(selling|sells|sold|marketing|markets|marketed|advertis\w*|labell?ed|promot\w*|pushing|recommend\w*)\b[^?.!]{0,40}\b(for )?(human (use|consumption)|humans|people to (take|inject|use)|supplements?|weight loss|injection|to inject|dosing|doses)\b/;
  function hCompliance(raw, e) {
    var g = GG(), v = e.v || e.pageV || null;
    var tk = mutating(function () { return g.tickets.create({ topic: 'Compliance report', summary: String(raw).slice(0, 280), vendor: v ? v.name : null, order: null, priority: 'high' }); });
    st().ticket = tk.id; st().ticketTurn = st().turn;
    because('Selling research compounds for human use breaks The Grey’s research-use-only rule, so compliance reports go in at high priority.');
    return R({ say: 'Thanks for flagging it. Selling for human use breaks The Grey’s research-only rule. I’ve opened high-priority compliance ticket ' + tk.id + '; support replies ' + tk.eta + '.', mood: 'firm', intent: 'escalate:compliance',
      html: wrap(p('<b>Thanks for flagging it.</b> Every listing on The Grey is for laboratory research only; marketing one for human use breaks the vendor terms.') +
        '<div class="lb-card lb-ticket"><span class="lb-kicker">Ticket ' + esc(tk.id) + ' · High priority</span><div class="lb-row"><div class="lb-grow"><div class="lb-name">Compliance report</div><div class="lb-meta">' + [v ? esc(v.name) : '', 'reply ' + esc(tk.eta)].filter(Boolean).join(' · ') + '</div></div></div></div>' +
        '<ul class="lb-list"><li>Support reviews the listing and the vendor’s pages.</li><li>A listing can be put under review while it’s checked.</li><li>Your report stays anonymous to the vendor.</li></ul>' + note('Demo ticket: in this preview nothing is sent to a real team.')),
      chips: ['What’s the status of my ticket?', 'What does research use only mean?'] });
  }
  // "is that vendor legit?" with no vendor in sight
  function hWhichVendor() {
    var top = GG().rankedVendors('score').filter(function (v) { return v.slug !== 'grey-demo-peptides'; }).slice(0, 3);
    return R({ say: 'Which vendor? Name one and I’ll check its Grey Score, COAs and shipping. The top three right now: ' + listJoin(top.map(function (v) { return shortName(v) + ' ' + score1(v.grey_score); })) + '.', intent: 'vendor:which',
      chips: top.map(function (v) { return 'Is ' + shortName(v) + ' legit?'; }).concat(['Top vendors by Grey Score']) });
  }
  function hNewList() {
    var n = GG().bidList.count();
    if (n) return R({ say: 'Your Bid List still has ' + plural(n, 'item') + '. Add to it, or clear it and start fresh?', intent: 'bidlist:new', chips: ['What’s on my Bid List?', 'Clear my Bid List', 'Add 20 BPC-157 10mg'] });
    return R({ say: 'Fresh list. Tell me what you need, like “20 BPC-157 and 10 TB-500 10mg”, and I’ll find who can fill all of it.', mood: 'happy', intent: 'bidlist:new',
      chips: ['Put 50 Retatrutide 10mg and 20 BPC-157 on a Bid List', '20 Tirzepatide 10mg and 10 BPC-157', 'How does bidding work?'] });
  }
  // shopper maths: "how much would 50 vials of reta 10mg cost?"
  function hQtyTotal(c, qty, e) {
    var g = GG(), size = e.size || null, country = e.country && e.country !== '?' ? e.country : pref('country') || '';
    var pool = poolFor({ c: c.slug, size: size || '', country: country }).filter(function (l) { return (l.moq_n || 1) <= qty; });
    if (!pool.length) return null;
    pool.sort(function (a, b) { return a.price_vial - b.price_vial || b.grey_score - a.grey_score; });
    if (!size) { var big = c.sizes[c.sizes.length - 1].toLowerCase(), pb = pool.filter(function (l) { return l.size.toLowerCase() === big; }); if (pb.length) pool = pb; }
    var l = pool[0], v = V(l.vendor_slug), tot = +(l.price_vial * qty).toFixed(2);
    topic('compound', c); remember('listing', pool.slice(0, 5).map(function (x) { return x.id; })); lastQuery('price', { c: c.slug, size: l.size.toLowerCase(), country: country });
    because(shortName(v) + ' has the lowest vial price for ' + c.name + ' ' + l.size + ' with an MOQ you clear (' + (l.moq_n || 1) + ').');
    return R({ say: fit([qty + ' × ' + c.name + ' ' + l.size + ' from ' + shortName(v) + ' = ' + money(tot) + ' at list price (' + usd(l.price_vial) + ' a vial). A bid usually beats list.', qty + ' × ' + l.size + ' from ' + shortName(v) + ' = ' + money(tot) + ' at list price. A bid usually beats list.']), mood: 'happy', intent: 'price:total',
      html: wrap(listingCard(l, { kicker: 'Lowest total for ' + qty + ' vials', qty: qty, why: qty + ' × ' + usd(l.price_vial) + ' = <b>' + money(tot) + '</b> before shipping. MOQ ' + (l.moq_n || 1) + '.' }) +
        table(['Vendor', 'Size', 'Total', 'Score'], pool.slice(1, 4).map(function (x) { return [esc(V(x.vendor_slug).name), esc(x.size), money(x.price_vial * qty), scorePill(x.grey_score)]; }), [2]) +
        note('List prices before shipping. Send it out to bid and vendors compete on the total.')),
      actions: lookAt('listing:' + l.id), chips: ['Put ' + qty + ' ' + c.name + ' ' + l.size + ' on my Bid List', 'Best tested ' + c.name, 'Cheapest ' + c.name] });
  }
  // "is $17 per mg a good price for reta?"
  function hPriceJudge(c, b, e) {
    var g = GG(), per = b.per === 'vial' ? 'vial' : 'mg', key = per === 'vial' ? 'price_vial' : 'price_mg';
    var pool = g.listings({ compound: c, size: e.size || undefined, inStock: true }).sort(function (x, y) { return x[key] - y[key]; });
    if (!pool.length) return null;
    var lo = pool[0][key], hi = pool[pool.length - 1][key], below = pool.filter(function (l) { return l[key] < b.amount; }).length;
    var fmtP = function (x) { return per === 'vial' ? usd(x) + ' a vial' : usd(x) + '/mg'; };
    var verdict = b.amount <= lo * 1.02 ? 'That’s at the floor: nobody lists ' + c.name + ' lower.' : below <= pool.length * 0.25 ? 'That’s a good price: cheaper than ' + Math.round(100 - below / pool.length * 100) + '% of listings.' : below >= pool.length * 0.75 ? 'That’s on the high side: ' + below + ' of ' + pool.length + ' listings are cheaper.' : 'That’s mid-market: ' + below + ' of ' + pool.length + ' listings are cheaper.';
    topic('compound', c); remember('listing', [pool[0].id]); lastQuery('price', { c: c.slug, size: e.size || '' });
    return R({ say: fit([verdict + ' In stock, ' + c.name + ' runs ' + fmtP(lo) + ' to ' + fmtP(hi) + '. A bid can beat list.', verdict]), mood: 'thinking', intent: 'price:judge',
      html: wrap(p(esc(verdict) + ' In-stock ' + esc(c.name) + (e.size ? ' ' + esc(e.size) : '') + ': <b>' + fmtP(lo) + '</b> to <b>' + fmtP(hi) + '</b> across ' + plural(pool.length, 'listing') + '.') + listingCard(pool[0], { kicker: 'The floor' }) + note('List prices before shipping. Sending it out to bid often beats list.')),
      actions: lookAt('listing:' + pool[0].id), chips: ['Put 10 ' + c.name + ' on my Bid List', 'Cheapest ' + c.name, 'Best tested ' + c.name] });
  }
  function hMostCoas(e) {
    var vs = GG().vendors().filter(realV).sort(function (a, b) { return b.coa_verified - a.coa_verified || b.coa_count - a.coa_count || b.grey_score - a.grey_score; }).slice(0, 5);
    remember('vendor', vs.map(function (v) { return v.slug; })); topic('vendor', vs[0]);
    because('Counted from the COA library: verified reports first, then all reports on file.');
    return R({ say: 'Most COAs on file: ' + vs[0].name + ', ' + vs[0].coa_verified + ' of ' + vs[0].coa_count + ' verified. Then ' + listJoin(vs.slice(1, 3).map(function (v) { return shortName(v) + ' (' + v.coa_verified + ')'; })) + '.', mood: 'proud', intent: 'test:most-coas',
      html: wrap(table(['Vendor', 'Verified', 'On file', 'Score'], vs.map(function (v) { return [esc(v.name), String(v.coa_verified), String(v.coa_count), scorePill(v.grey_score)]; }), [1, 2])),
      actions: lookAt('vendor:' + vs[0].slug), chips: ['Is ' + shortName(vs[0]) + ' legit?', 'Which vendor has the best testing?'] });
  }
  function hMinScore(e) {
    var g = GG(), ms = e.minScore, vs = g.rankedVendors('score').filter(function (v) { return v.grey_score >= ms; });
    if (e.country && e.country !== '?') vs = vs.filter(function (v) { return g.shipsTo(e.country).indexOf(v) >= 0; });
    remember('vendor', vs.map(function (v) { return v.slug; })); lastQuery('top', { by: 'score', n: 5, country: e.country || '' });
    return R({ say: vs.length ? plural(vs.length, 'vendor') + ' score ' + score1(ms) + ' or higher' + (e.country && e.country !== '?' ? ' and ship to ' + theC(e.country) : '') + '. Top: ' + listJoin(vs.slice(0, 3).map(function (v) { return shortName(v) + ' ' + score1(v.grey_score); })) + '.' : 'No vendor scores ' + score1(ms) + ' or higher today. The top is ' + score1(scoreSpread()[1]) + '.', intent: 'vendor:min-score',
      html: wrap(vs.length ? table(['Vendor', 'Score', 'Ships'], vs.slice(0, 8).map(function (v) { return [esc(v.name) + sub(esc(v.region)), scorePill(v.grey_score), v.ships_worldwide ? 'Worldwide' : 'Regional']; })) + (vs.length > 8 ? note('Plus ' + (vs.length - 8) + ' more.') : '') : p('Scores run ' + score1(scoreSpread()[0]) + '–' + score1(scoreSpread()[1]) + ' today.')),
      actions: vs.length ? [{ type: 'filter', params: { minScore: ms } }] : [], chips: vs.length ? ['Is ' + shortName(vs[0]) + ' legit?', 'Which of them ship worldwide?'] : ['Top vendors by Grey Score'] });
  }
  function hBestTestedAmong(vs, label, e) {
    var g = GG(), rows = g.bestTested(null, 200).filter(function (r) { return vs.indexOf(r.vendor) >= 0; });
    if (!rows.length) return null;
    var overall = g.bestTested(null, 1)[0], top = rows[0];
    remember('vendor', rows.map(function (r) { return r.vendor.slug; })); topic('vendor', top.vendor);
    because('Among the vendors ' + label + ', ranked by average COA purity weighted by the testing dimension of the Grey Score.');
    return R({ say: 'Best tested ' + label + ': ' + shortName(top.vendor) + ', ' + F().pct(top.purity) + ' average purity.' + (overall && overall.vendor !== top.vendor ? ' Outside it, ' + shortName(overall.vendor) + ' tests best overall at ' + F().pct(overall.purity) + '.' : ''), mood: 'proud', intent: 'test:best-among',
      html: wrap(table(['Vendor', 'Avg purity', 'Testing', 'COAs'], rows.map(function (r) { return [esc(r.vendor.name), '<b>' + F().pct(r.purity) + '</b>', score1(r.testing), r.vendor.coa_verified + '/' + r.vendor.coa_count]; }), [1, 2], 0) + note(ILLUS)),
      actions: lookAt('vendor:' + top.vendor.slug), chips: ['Is ' + shortName(top.vendor) + ' legit?', 'Which vendor has the best testing?'] });
  }
  // short knowledge answers the reviewers found missing
  var KB2 = [
    { id: 'guarantee', rx: /\b(guarantee\w*|promise|warrant\w*)\b[^?.!]{0,25}\b(purity|pure|quality|potency|real|genuine|authentic)\b|\b(purity|quality)\b[^?.!]{0,15}\bguarantee\w*/, run: function () {
      return R({ say: 'No one can guarantee purity: each COA covers one lot. Check that the lot on your vial matches the COA; if it doesn’t, I’ll open a dispute.', intent: 'kb:guarantee',
        html: wrap(p('<b>Nobody can honestly guarantee purity.</b> What The Grey gives you is evidence: a third-party COA per lot, its age, and the lab that ran it.') + p('When your vials arrive, check the lot number against the COA. If it doesn’t match, or the COA looks wrong, tell me and I’ll open a high-priority ticket.')), chips: ['How do I verify a COA?', 'The lot on my vial doesn’t match the COA'] }); } },
    { id: 'scoreacc', rx: /\b(accurate|reliable|trustworthy|objective|biased|rigged)\b[^?.!]{0,20}\b(grey score|the score|your score|scores)\b|\b(grey score|the score|scores?)\b[^?.!]{0,25}\b(accurate|reliable|trustworthy|real|rigged|biased|paid|bought|fake|legit)\b|\bcan (vendors?|you) (buy|pay for) (a )?(better |higher )?score\b/, run: function () {
      return R({ say: 'The Grey Score is built from evidence, not ads: testing, COA freshness, labs, pricing, fulfilment and replies, weighted. In this preview the breakdowns are illustrative.', intent: 'kb:score-accuracy',
        html: wrap(p('The score is computed from what can be checked: testing and purity (30%), COA freshness (20%), price transparency and fulfilment (15% each), lab diversity and responsiveness (10% each). Vendors can’t buy placement; it follows the score.') + note('In this concept preview the score breakdowns are illustrative.')), chips: ['How does the Grey Score work?', 'Top vendors by Grey Score'] }); } },
    { id: 'reviews', rx: /\b(reviews?|testimonials?|feedback)\b|\bwhat do (people|buyers|customers|others) (say|think)\b/, run: function (t, e) {
      var vr = e && (e.v || e.pageV);
      if (vr) return R({ say: shortName(vr) + ': buyers rate it ' + vr.rating + ' from ' + vr.rating_count + ' ratings (illustrative in this preview). Grey Score ' + score1(vr.grey_score) + ', #' + vr.rank + '.', intent: 'vendor:rating', chips: ['Is ' + shortName(vr) + ' legit?', 'Cheapest at ' + shortName(vr)] });
      return R({ say: 'The Grey shows aggregate buyer ratings only, no written reviews, so nobody can plant a glowing one. Ratings in this preview are illustrative.', intent: 'kb:reviews',
        html: wrap(p('Each vendor shows an <b>aggregate buyer rating</b> and how many ratings it’s based on. There are no written reviews, so nobody can plant a glowing one; the Grey Score leans on lab evidence instead.') + note('Ratings in this concept preview are illustrative.')), chips: ['How does the Grey Score work?', 'Which vendor has the best testing?'] }); } },
    { id: 'negotiate', rx: /\b(bulk|volume) tiers?\b|\btiered pricing\b|\bprice breaks?\b|\b(negotiat\w*|haggle|haggling|bulk (discount|pricing|price|deal|rate)s?|volume (discount|pricing|deal)s?|wholesale (price|pricing|discount)s?|(get|ask for|any) (a )?(better|lower) (price|deal)|discounts?)\b/, run: function () {
      return R({ say: 'That’s what bidding is for: each vendor makes its own offer, never above its listed prices. Decline one and that vendor can send one better offer.', intent: 'kb:negotiate',
        html: wrap(p('<b>Bidding is the negotiation.</b> Send your cart or Bid List out to bid: every vendor who can fill all of it makes its own offer within 24 hours: a lower price, a % off, free shipping, or beating the lowest listing. You never name a price.') + p('Decline an offer and that vendor can come back once with a better one.')), chips: ['Put 50 Retatrutide 10mg and 20 BPC-157 on a Bid List', 'How does bidding work?'] }); } },
    { id: 'coareal', rx: /\b(are|is) (the |these |those |their |your )?(coas?|lab reports?|test results?|certificates?)\b[^?.!]{0,12}\b(real|fake|legit|genuine|authentic|made up|trustworthy|reliable)\b|\bcan (i|you|we) (really |actually )?trust (the |these |those |their |your |this )?(coas?|lab (reports?|results?|tests?|data)|test results?|purity (numbers|results|data)|results)\b/, run: function () {
      return R({ say: 'In this preview the COAs are demo reports from the staging dataset. On the live site, a COA only counts as verified once it’s checked with the lab that issued it.', intent: 'kb:coa-real',
        html: wrap(p('<b>In this preview, COAs are demo reports</b> from the staging dataset, so treat their numbers and lab names as illustrative.') + p('On the live site a COA only counts as <b>verified</b> after The Grey checks it with the issuing lab; pending ones are shown as pending, never as passed.')),
        chips: ['How do I read a COA?', 'Which vendor has the best testing?'] }); } },
    { id: 'shipcost', rx: /\b(prices?|totals?|it)\b[^?.!]{0,15}\binclud\w* (shipping|delivery|postage)\b|\bcharge\w* (for |extra for )?(shipping|delivery|postage)\b|\b(shipping|delivery) (included|extra|free)\b|\b(how much|what does|what'?s|cost of|price of|is there)\b[^?.!]{0,20}\b(shipping|delivery|postage)\b(?![^?.!]*\b(take|long|fast|days?)\b)|\b(shipping|delivery|postage) (cost|costs|fee|fees|price|charge|charges|rates?)\b|\bfree shipping\b/, run: function () {
      return R({ say: 'Shipping is set by each vendor. On bids it’s itemised, about $12–45 depending on where the order ships from. List prices on the board are before shipping.', intent: 'kb:shipcost',
        html: wrap(p('Each vendor sets its own shipping. List prices on the board are <b>before shipping</b>; a bid itemises it, usually about <b>$12–45</b> depending on whether it ships domestically or worldwide.') + p('Tell me your country and I’ll keep to vendors that deliver there.')), chips: ['Which vendors ship to my country?', 'How long does shipping take?'] }); } },
    { id: 'sizediff', rx: /\b(5|10) ?mg\b[^?.!]{0,30}\b(cheaper|better value|more expensive|better deal)\b[^?.!]{0,25}\b(5|10) ?mg\b|\b(difference|diff|vs\.?|versus|or|better)\b[^?.!]{0,30}\b5 ?mg\b[^?.!]{0,15}\b10 ?mg\b|\b10 ?mg\b[^?.!]{0,15}\b(vs\.?|versus|or)\b[^?.!]{0,10}\b5 ?mg\b|\b5 ?mg (vs\.?|versus|or) 10 ?mg\b/, run: function (t, e) {
      var g = GG(), c = e.c || e.pageC || e.topicC || C('retatrutide');
      var a = g.listings({ compound: c, size: '5mg', inStock: true, sort: 'price' })[0], b = g.listings({ compound: c, size: '10mg', inStock: true, sort: 'price' })[0];
      var gap = a && b ? Math.round((1 - b.price_mg / a.price_mg) * 100) : null;
      return R({ say: 'Same compound, more per vial. ' + (a && b ? 'For ' + c.name + ', the cheapest 10mg is ' + sayMg(b.price_mg) + ' vs ' + sayMg(a.price_mg) + ' for 5mg' + (gap > 0 ? ', ' + gap + '% less per mg.' : '.') : 'Bigger vials usually cost less per mg.'), intent: 'kb:sizes',
        html: wrap(p('A 10mg vial holds twice the material of a 5mg vial of the same compound. Per mg, the bigger vial is usually cheaper.') + (a && b ? table(['Size', 'Cheapest $/mg', 'Vial'], [['5mg', pmg(a.price_mg), usd(a.price_vial)], ['10mg', pmg(b.price_mg), usd(b.price_vial)]], [1, 2]) : '')), chips: ['Cheapest ' + c.name + ' 10mg', 'Cheapest ' + c.name + ' 5mg'] }); } },
    { id: 'vialmath', rx: /\bhow many (\d+ ?mg )?vials\b[^?.!]{0,40}\b(\d+(\.\d+)?)\s*mg\b|\b(cheapest|best|easiest) way to (get|buy|source)\b[^?.!]{0,10}\b\d{2,4}\s*mg\b|\b\d{2,4}\s*mg (total|in total|worth|altogether)\b/, run: function (t, e) {
      var m = /\b(\d+(\.\d+)?)\s*mg\b/.exec(t.replace(/\b(5|10)\s*mg vials?\b/, '').replace(/\b(5|10)\s*mg or (5|10)\s*mg\b/, '')), n = m ? +m[1] : 0; if (!n || n <= 10) return null;
      var c = e.c || e.topicC, sizes = c ? c.sizes.map(function (z) { return parseFloat(z); }) : [5, 10];
      var opts = sizes.slice().sort(function (a, b) { return b - a; }).map(function (z) { return Math.ceil(n / z) + ' of ' + z + 'mg'; });
      var cheapest = null;
      if (c) sizes.forEach(function (z) { var l = GG().listings({ compound: c, size: z + 'mg', inStock: true, sort: 'price' })[0]; if (!l) return; var tot = Math.ceil(n / z) * l.price_vial; if (!cheapest || tot < cheapest.tot) cheapest = { tot: tot, l: l, k: Math.ceil(n / z), z: z }; });
      if (cheapest) { remember('listing', [cheapest.l.id]); topic('compound', c); }
      return R({ say: 'That’s purchasing maths: ' + n + 'mg is ' + listJoin(opts, 'or') + (c ? ' ' + c.name : '') + '.' + (cheapest ? ' Cheapest at list: ' + cheapest.k + ' × ' + cheapest.z + 'mg from ' + shortName(V(cheapest.l.vendor_slug)) + ' = ' + money(cheapest.tot) + '; a bid can beat it.' : ' Bigger vials usually cost less per mg.'), intent: 'kb:vialmath', chips: c ? ['Cheapest ' + c.name + ' 10mg', 'Put ' + Math.ceil(n / 10) + ' ' + c.name + ' 10mg on my Bid List'] : ['Cheapest Retatrutide 10mg'] }); } },
    { id: 'lyo', rx: /\blyophili[sz]\w*|\bfreeze.?dried\b/, run: function () {
      return R({ say: 'Lyophilized means freeze-dried: the peptide ships as a dry powder in a sealed vial, which keeps it stable in transit. Storage follows the vendor’s spec sheet.', intent: 'kb:lyophilized',
        html: wrap(p('<b>Lyophilized</b> means freeze-dried: the material ships as a dry powder in a sealed vial, which keeps it stable in transit and storage.') + p('Storage follows the vendor’s spec sheet. I don’t cover preparation.') + RUO), chips: ['How should vials be stored?', 'What is a COA?'] }); } },
    { id: 'conforms', rx: /\bconforms?\b|\bconformity\b/, run: function () {
      return R({ say: '“Conforms” on a COA means the result matched the spec, usually for identity (mass spec) or appearance. Purity is the number to compare between vendors.', intent: 'kb:conforms',
        html: wrap(p('<b>“Conforms”</b> means the sample met that test’s specification. You’ll see it on pass/fail checks such as identity by mass spec, appearance or solubility.') + p('For comparing vendors, the HPLC purity number and the lot number matter more.')), chips: ['What does HPLC purity mean?', 'What is LC-MS?'] }); } },
    { id: 'coavalid', rx: /\bhow long\b[^?.!]{0,25}\bcoas?\b[^?.!]{0,25}\b(valid|good|last|current)\b|\bcoas?\b[^?.!]{0,20}\b(expire\w*|expiry|validity|still valid|go out of date)\b|\bdo coas? expire\b/, run: function () {
      return R({ say: 'A COA covers one lot, not a time window: check the lot on your vial matches, and the test date. The Grey flags COAs over 6 months old as stale.', intent: 'kb:coa-validity',
        html: wrap(p('A COA doesn’t expire like a licence: it describes <b>one lot</b>, tested on one date. What matters is that your vial’s lot matches it, and how recent the test is.') + p('On The Grey, COAs up to 3 months old are fresh, 4–6 months aging, and older ones stale.')), chips: ['Freshest COAs', 'How do I verify a COA?'] }); } },
    { id: 'coldchain', rx: /\b(arrive|ship\w*|deliver\w*|come|packed|sent)\b[^?.!]{0,20}\b(cold|on ice|ice packs?|cold packs?|chilled|refrigerated|frozen|cold chain)\b|\bcold chain\b|\bice packs?\b/, run: function () {
      return R({ say: 'Most vendors ship freeze-dried vials at ambient temperature with tracking; packing varies, so check the vendor’s spec. If an order arrives damaged or warm, tell me and I’ll open a ticket.', intent: 'kb:coldchain',
        chips: ['My order arrived damaged', 'How should vials be stored?'] }); } },
    { id: 'institutions', rx: /\b(universit(y|ies)|institution\w*|academic|college|research institute|purchase orders?|net ?30|on account)\b[^?.!]{0,40}\b(buy|order|account|purchase|use|sign up|register|here|pay|terms)\b|\b(can|do) (my |our |a )?(university|institution|lab|college)\b/, run: function () {
      return R({ say: 'Yes: The Grey is built for verified researchers and institutions. Every order carries the research-use attestation; payment terms are set by each vendor.', intent: 'kb:institutions',
        html: wrap(p('<b>The Grey is built for verified researchers and institutions</b>, aged 21 and over. Every order carries the research-use attestation.') + p('Payment methods and terms are set by each vendor; for bigger orders, a Bid List lets vendors compete on the total.')), chips: ['How does bidding work?', 'How do I pay?'] }); } },
    { id: 'glp1', rx: /\bglp.?1s?\b/, run: function () {
      var cs = GG().compounds().filter(function (c) { return c.category === 'Metabolic'; });
      return R({ say: 'GLP-1 stands for glucagon-like peptide-1, a hormone studied in metabolic research. On The Grey, ' + plural(cs.length, 'compound') + ' sit in the Metabolic category, like ' + listJoin(cs.slice(0, 2).map(function (c) { return c.name; })) + '.', intent: 'kb:glp1',
        html: wrap(p('<b>GLP-1</b> is glucagon-like peptide-1, a hormone studied in metabolic research.') + p('The Metabolic category on The Grey lists ' + esc(listJoin(cs.map(function (c) { return c.name; }))) + '.') + p('I stick to research terms: no effects, dosing or use in people.', 'lb-note')), chips: cs.slice(0, 2).map(function (c) { return 'Cheapest ' + c.name; }).concat(['What’s rising?']) }); } },
    { id: 'shelflife', rx: /\bshelf.?life\b|\bhow long (do|does|will|can) (the )?(vials?|peptides?|powder|it|they|them)\b[^?.!]{0,15}\b(last|keep|stay good)\b|\b(expiry|expiration) date\b/, run: function () {
      return R({ say: 'Shelf life depends on the lot: check the COA’s test or retest date and the vendor’s spec sheet. Sealed, cold, dry and dark is the usual storage.', intent: 'kb:shelflife',
        chips: ['How should vials be stored?', 'Freshest COAs'] }); } },
    { id: 'roomtemp', rx: /\b(stable|stability|ok|okay|fine|survive|last)\b[^?.!]{0,30}\b(room temp\w*|warm|heat|outside the fridge|in the mail|in transit)\b|\broom temp\w*\b/, run: function () {
      return R({ say: 'Freeze-dried peptides are usually shipped at ambient temperature and stored cold once they arrive. Check the vendor’s spec sheet for that lot.', intent: 'kb:storage',
        chips: ['How should vials be stored?', 'My order arrived damaged'] }); } },
    { id: 'support', rx: /\bhow long\b[^?.!]{0,30}\b(support|ticket|reply|respond|response|hear back|get back)\b|\bwhen will (support|someone|they|a person|the team) (reply|respond|get back|answer|contact)\b|\bresponse time\b[^?.!]{0,20}\bsupport\b/, run: function () {
      var all = GG().tickets.all(), tk = all[0];
      if (tk) return R({ say: 'Ticket ' + tk.id + ' is ' + tk.priority + ' priority, so a person replies ' + tk.eta + '. It’s ' + tk.status + ' now.', intent: 'tickets:eta', chips: ['What’s the status of my ticket?', 'Talk to a person'] });
      return R({ say: 'High-priority tickets (money, scams, missing orders, COA mismatches) get a person within 2 hours; everything else within 24 hours.', intent: 'kb:support-times', chips: ['Talk to a person', 'My order hasn’t arrived'] }); } },
    { id: 'vendorterms', rx: /\b(contract|commitment|minimum term|lock.?in|cancel (my |the )?(vendor )?(plan|subscription|membership))\b[^?.!]{0,20}\b(vendors?|sellers?|plan|subscription|membership)?\b/, run: function (t, e) {
      if (e.c || !/\b(vendor|seller|plan|subscription|membership|contract|commitment)\b/.test(t)) return null;
      var pl = plan();
      return R({ say: 'Contract terms and cancellation come with the vendor agreement at onboarding. The plan itself is ' + usd(pl.monthly, 0) + ' a month plus ' + pl.commission_pct + '% on bids that close.', intent: 'kb:vendorpricing', chips: ['How do I apply as a vendor?', 'How long does approval take?'] }); } },
    { id: 'ownprices', rx: /\b(can|do) (vendors?|sellers?|i|we) (set|choose|pick|control|change) (their|my|our|own|the) (own )?prices?\b|\bwho sets (the )?prices\b/, run: function () {
      return R({ say: 'Yes: vendors set their own listed prices, and their bid offers are always at or under them. Clear, consistent pricing also counts toward the Grey Score.', intent: 'kb:vendor-prices', chips: ['How does bidding work?', 'How does the Grey Score work?'] }); } },
    { id: 'vendorpaid', rx: /\bhow (do|does) (vendors?|sellers?|i|we|the vendor) get paid\b|\bhow (are|is) (vendors?|sellers?) paid\b|\bwho pays the vendor\b/, run: function () {
      return R({ say: 'Buyers pay vendors directly, by a method listed on the vendor’s profile. The Grey never takes card numbers at checkout.', intent: 'kb:vendor-paid', chips: ['What does it cost to sell here?', 'What payment methods do vendors take?'] }); } },
    { id: 'scoreup', rx: /\bhow (do|can|does) (vendors?|sellers?|i|we|a vendor) (get|raise|improve|boost|increase|earn) (a |my |our |their )?(higher |better )?(grey )?score\b|\bimprove (my|our|a|the) (grey )?score\b/, run: function () {
      return R({ say: 'The score follows evidence: fresh third-party COAs (testing and purity 30%, freshness 20%), more labs, clear pricing, on-time fulfilment and quick replies.', intent: 'kb:score-improve', chips: ['How does the Grey Score work?', 'How do I apply as a vendor?'] }); } },
    { id: 'samples', rx: /\b(free )?samples?\b|\btrial (vial|size|pack)\b|\btester\b/, run: function () {
      return R({ say: 'I don’t see free samples offered here. The smallest buy is one vial where the listing’s MOQ is 1; others start at 5 or 10.', intent: 'kb:samples', chips: ['Cheapest BPC-157 with MOQ 1', 'What is the MOQ?'] }); } },
    { id: 'payterms', rx: /\bpay (later|on delivery|after delivery|in installments)\b|\bnet ?(30|60|90)\b|\bon credit\b|\binvoice me\b|\bpayment terms\b|\bcash on delivery\b|\bbuy now pay later\b/, run: function () {
      return R({ say: 'Payment terms are set by each vendor, not by The Grey. I only see the methods they list, like Bank Wire, USDT and Bitcoin.', intent: 'kb:payterms', chips: ['What payment methods do vendors take?', 'Can universities buy here?'] }); } },
    { id: 'maxorder', rx: /\b(max(imum)?|biggest|largest) (order|quantity|amount)\b|\bcan i (order|buy|get) (\d{3,}|a thousand|thousands of) (vials?|units?)\b|\bis there a (limit|cap|maximum)\b/, run: function () {
      return R({ say: 'I don’t see an order cap on The Grey. For big orders a Bid List works best: every vendor who can fill it bids on the total, so you know they have the stock.', intent: 'kb:maxorder', chips: ['Put 200 reta 10mg on my Bid List', 'How does bidding work?'] }); } },
    { id: 'insured', rx: /\b(insured|insurance)\b|\b(breaks?|broken|damaged|lost) in (the )?(mail|post|transit|shipping)\b|\bwhat (happens )?if (it|my order|the package) (breaks|gets lost|is lost|is damaged)\b/, run: function () {
      return R({ say: 'If an order arrives damaged or goes missing, tell me: I open a ticket and support takes it up with the vendor. Packing and insurance follow each vendor’s terms.', intent: 'kb:protection', mood: 'concerned', chips: ['My order arrived damaged', 'My order never arrived', 'Track my order'] }); } },
    { id: 'listtotal', rx: /\bhow much (would|will|does|is) (the |my )?(whole |entire |full )?(bid ?)?list( cost| come to| be| run)?\b|\b(total|cost) (of|for) (my|the) (whole |entire )?(bid ?)?list\b|\bwhat would (it|everything|my list) (all )?cost\b/, run: function () {
      var g = GG(), list = g.bidList.items();
      if (!list.length) return R({ say: 'Your Bid List is empty. Tell me what you need and I’ll price the whole thing.', intent: 'bidlist:empty', chips: ['Put 50 reta 10mg and 20 bpc on my Bid List'] });
      var m = matchOf(itemsNorm(list)), top = topOf(m.vendors, 1, [])[0];
      if (!top) return R({ say: 'No single vendor has all of it, so there’s no one-vendor total. I can split it into two requests.', intent: 'bidlist:total-none', chips: ['Split it into two requests', 'What’s on my Bid List?'] });
      return R({ say: 'At list prices, best value for the whole list is ' + shortName(top.vendor) + ' at ' + money(top.total) + ' before shipping. Bids often come in lower.', intent: 'bidlist:total', chips: ['Send my Bid List out to bid', 'What’s on my Bid List?'] }); } },
    { id: 'reliable', rx: /\b(most|best|really|super) (reliable|trusted|trustworthy|reputable|dependable)\b|\b(which|who)\b[^?.!]{0,20}\b(vendors?|sellers?|suppliers?|shops?)\b[^?.!]{0,15}\b(most|more|really) (reliable|trusted|trustworthy|reputable)\b/, run: function (t, e) { if (e.c || e.v) return null; return hTopVendors(e, 'score'); } },
    { id: 'lowprice', rx: /\b(lowest|cheapest|best|low) (prices?|pricing)\b[^?.!]{0,20}\b(overall|in general|across the board|on (the )?(site|grey|here)|generally|of any vendor)\b|\bcheapest (vendor|seller|supplier|shop)s?\b|\bwho('?s| is| has)\b[^?.!]{0,10}\b(the )?(cheapest|lowest prices?)\b[^?.!]{0,10}\b(overall|in general)\b/, run: function (t, e) { if (e.c) return null; return hTopVendors(e, 'price'); } },
    { id: 'bands', rx: /\b(good|bad|low|poor|high|decent|ok|okay|safe|acceptable|average|passing) (grey )?score\b|\bscore bands?\b|\bwhat (score|grey score) (is|counts as) (good|bad|safe|ok)\b|\bwhat do the (scores|bands|colou?rs) mean\b/, run: function (t, e) {
      if (e.v) return null;
      if (e.c && /\b(find|get|buy|need|want|show|order|source|from)\b/.test(t)) return hPicks(e.c, { size: e.size || '', country: pref('country') || '', minScore: 6.5 }, e);
      var vs = GG().vendors().map(function (v) { return v.grey_score; }), lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs);
      return R({ say: 'Grey Score bands: 8+ Excellent, 6.5+ Strong, 5+ Fair, 3.5+ Watch, under 3.5 High risk. I only send bids to 5.0+ unless you name a vendor. Today’s range: ' + score1(lo) + ' to ' + score1(hi) + '.', intent: 'kb:score-bands',
        html: wrap(table(['Band', 'Score', 'Vendors'], [['Excellent', '8.0+', 'excellent'], ['Strong', '6.5–7.9', 'strong'], ['Fair', '5.0–6.4', 'fair'], ['Watch', '3.5–4.9', 'watch'], ['High risk', 'under 3.5', 'high-risk']].map(function (r) { return [esc(r[0]), r[1], String(GG().vendors().filter(function (v) { return F().scoreBand(v.grey_score) === r[2]; }).length)]; })) + note('Luca sends Bid Lists to vendors at ' + score1(floorV()) + '+ unless you name one.')),
        chips: ['Top vendors by Grey Score', 'How does the Grey Score work?'] }); } },
    { id: 'labverify', rx: /\b(do|does|how do|how does) (you|the grey|grey|someone|anyone)\b[^?.!]{0,10}\b(verify|check|vet|confirm|validate)\b[^?.!]{0,15}\b(the )?(labs?|coas?|lab reports?|results?)\b|\bwho (verifies|checks) the (coas?|labs?)\b/, run: function () {
      return R({ say: 'A COA counts as verified only after The Grey checks it with the lab that issued it; until then it shows as pending. In this preview, COAs are demo reports.', intent: 'kb:coa-verify',
        chips: ['Which COAs are pending?', 'How do you vet vendors?', 'Which vendor has the best testing?'] }); } },
    { id: 'currency', rx: /\bcurrenc(y|ies)\b|\b(prices?|it|everything|amounts?)\b[^?.!]{0,10}\b(in )(usd|us dollars|dollars|euros?|eur|gbp|pounds|cad|aud)\b|^(usd|euros?|gbp|cad|aud)\??$/, run: function () {
      return R({ say: 'Prices on The Grey are shown in US dollars. How you pay is up to each vendor: their accepted methods are on their profile.', intent: 'kb:currency', chips: ['How do I pay?', 'Who sells Retatrutide for the least per mg?'] }); } },
    { id: 'cancelorder', rx: /\bcancel\w*\b[^?.!]{0,15}\b(an |my |the |this |that )?(order|purchase)\b|\b(ordered|placed (an|the|my) order|bought) (something |it )?by mistake\b|\bundo (my|an|the) (order|purchase)\b/, run: function () {
      var acc = GG().bids.all().filter(function (r) { return r.order; })[0];
      return R({ say: 'Once a bid is accepted the order is with that vendor. Tell support quickly and they’ll contact the vendor; whether it can be cancelled follows the vendor’s terms.' + (acc ? ' Your latest: ' + acc.order.id + '.' : ''), intent: 'kb:cancel-order', mood: 'concerned',
        actions: acc ? [] : [], chips: ['Talk to a person', 'Track my order', 'What’s the refund policy?'] }); } },
    { id: 'address', rx: /\b(change|update|edit|fix|correct|wrong)\b[^?.!]{0,15}\b(my |the )?(shipping |delivery )?address\b|\baddress (change|is wrong)\b/, run: function () {
      return R({ say: 'Address changes go through the vendor. Open a ticket with your order number and support passes it on, as long as the order hasn’t shipped.', intent: 'kb:address', mood: 'concerned', chips: ['Talk to a person', 'Track my order'] }); } },
    { id: 'account', rx: /\bhow (do|can) i (get|become) verified\b|\bverify (my|an) account\b|\b(make|create|open|set up|sign up for|register|need) (an |a |my )?account\b|\bhow (do|can) i (log ?in|sign ?in|register|sign ?up)\b|\bdo i need (an |to )?(account|log ?in|sign ?up|register)\b|\bwhere('?s| is) (the )?(log ?in|sign ?in)\b/, run: function () {
      return R({ say: 'In this preview there’s no sign-in: your Bid List, cart and bids live in this browser. On the live site, buyers verify an account (21+) before ordering.', intent: 'kb:account', chips: ['How does bidding work?', 'How do you vet vendors?'] }); } },
    { id: 'bidhow2', rx: /\bhow (do|can) i (send|submit|start|make|post|create) (a |my |the )?(bid|bid list|bid request|request|list)\b|\bcan i (bid|get bids|get quotes) (on|for) (just )?(one|a single|1|an?) (item|compound|thing|peptide|vial)\b/, run: function (t) {
      if (/\bcan i\b/.test(t)) return R({ say: 'Yes: a Bid List can hold one item or many. Every vendor who can fill all of it bids on the total, and I call out each bid.', intent: 'kb:howbid', chips: ['Put 20 reta 10mg on my Bid List', 'How does bidding work?'] });
      return R({ say: 'Tell me what you need, like “20 BPC-157 and 10 TB-500”, or add items on a compound page. Then say “send it” and the best-value vendors who can fill it all bid.', intent: 'kb:howbid', chips: ['Put 20 reta 10mg and 10 bpc on my Bid List', 'How does bidding work?'] }); } },
    { id: 'reorder', rx: /\b(re-?order|order (it|that|the same|again)|same (order|again|as last time)|repeat (my |the )?(last )?order|buy (it|that) again)\b/, run: function (t, e) {
      var acc = GG().bids.all().filter(function (r) { return r.order; })[0];
      if (!acc) return R({ say: 'No past orders in this browser yet. Tell me what you need and I’ll build a Bid List.', intent: 'orders:none', chips: ['Put 20 reta 10mg on my Bid List', 'How does bidding work?'] });
      var items = (acc.items || []).map(function (it) { return { compound: C(it.compound), size: String(it.size).toLowerCase(), qty: it.qty }; }).filter(function (it) { return it.compound; });
      if (!items.length) return null;
      setPending({ type: 'bidAdd', items: (acc.items || []).map(function (it) { return { compound: it.compound, size: it.size, qty: it.qty }; }) });
      return R({ say: 'Same as ' + acc.order.id + ': ' + listJoin((acc.items || []).map(function (it) { return it.qty + ' ' + it.compound + ' ' + it.size; })) + '. Put it on a new Bid List so vendors bid again?', intent: 'orders:reorder', chips: ['Yes, put it on my Bid List', 'No thanks'] }); } },
    { id: 'orders', rx: /\b(see|find|view|check) (my )?(accepted |latest |last |recent )?orders?\b|\b(what|which) (did i|have i) (order|ordered|buy|bought|purchase|purchased)\b|\b(my|past|previous|recent) orders\b|\border history\b|\bshow (me )?my orders\b|\bwhat did i (order|buy)\b/, run: function () {
      var acc = GG().bids.all().filter(function (r) { return r.order; });
      if (!acc.length) return R({ say: 'No orders in this browser yet. Accept a bid and the order shows up here with tracking.', intent: 'orders:none', chips: ['How does bidding work?', 'What’s on my Bid List?'] });
      var line = function (r) { var b = r.bids.filter(function (x) { return x.id === r.acceptedBid; })[0]; return r.order.id + (b ? ' from ' + shortName(b.vendorName) + ', ' + money(b.total) : ''); };
      return R({ say: plural(acc.length, 'order') + ': ' + acc.slice(0, 3).map(line).join('; ') + '.', intent: 'orders:list', actions: [{ type: 'navigate', route: 'track', params: { order: acc[0].order.id } }], chips: ['Track my order', 'Start a new Bid List'] }); } },
    { id: 'checkouthow', rx: /\bhow (do|can) i (check ?out|pay for (my|the) cart|complete (my |the )?(order|purchase)|place (an|my|the) order|buy (something|it|this))\b/, run: function () {
      var n = GG().cart.count();
      return R({ say: 'Add to your cart, then Checkout: you’ll see a total per vendor. Nothing is charged on The Grey; you pay each vendor by a method on their profile.' + (n ? ' Your cart has ' + plural(n, 'vial') + '.' : ''), intent: 'kb:checkout',
        chips: n ? ['Checkout', 'Show my cart'] : ['Add the cheapest BPC-157 to my cart', 'How does bidding work?'] }); } },
    { id: 'category', rx: /\b(metabolic|metabolism|repair|gh axis|growth hormone axis|neuro|nootropics?|cognitive|longevity|immune|immunity|endocrine|melanocortins?)\b/, run: function (t, e) {
      if (e.c || e.v || !/\b(categor\w*|compounds?|peptides?|options|what'?s in|what is in|list|show|recommend\w*|research (on|into)|for research|have|carry|sell|any)\b/.test(t)) return null;
      var key = /metabol/.test(t) ? 'Metabolic' : /repair/.test(t) ? 'Repair' : /gh axis|growth hormone/.test(t) ? 'GH axis' : /neuro|nootrop|cognit/.test(t) ? 'Neuro' : /longevity/.test(t) ? 'Longevity' : /immun/.test(t) ? 'Immune' : /endocrine/.test(t) ? 'Endocrine' : 'Melanocortin';
      var cs = GG().compounds().filter(function (c) { return String(c.category).toLowerCase() === key.toLowerCase(); });
      if (!cs.length) return null;
      var lo = cs.slice().sort(function (a, b) { return a.min_price_mg - b.min_price_mg; })[0];
      remember('compound', cs.map(function (c) { return c.slug; }));
      return R({ say: key + ' on The Grey: ' + listJoin(cs.map(function (c) { return c.name; })) + '. Lowest per mg: ' + lo.name + ' from ' + sayMg(lo.min_price_mg) + '.', intent: 'catalog:category',
        html: wrap(table(['Compound', 'Vendors', 'From'], cs.map(function (c) { return [esc(c.name), String(c.vendor_count), pmg(c.min_price_mg)]; }), [2]) + RUO),
        actions: [{ type: 'navigate', route: 'compounds', params: { category: key } }], chips: cs.slice(0, 3).map(function (c) { return 'Cheapest ' + c.name; }) }); } },
    { id: 'trend', rx: /\bprices?\b[^?.!]{0,15}\b(going|gone|trending|moving|headed) (up|down)\b|\b(getting|get|got) (cheaper|more expensive|pricier)\b|\bprices? (rising|falling|dropping)\b/, run: function (t, e) { if (e.c) return null; return hRising(); } },
    { id: 'promos', rx: /\b(coupons?|promo( codes?)?|discount codes?|vouchers?|any sales|on sale|sales? (today|this week)|deals? (today|this week)|best deals? today|referral|affiliate|refer a friend)\b/, run: function () {
      return R({ say: 'No coupons or promo codes on The Grey, and no referral scheme in this preview. The way to a better price is a bid: vendors compete on your whole list.', intent: 'kb:promos', chips: ['How does bidding work?', 'Put 20 reta 10mg on my Bid List'] }); } },
    { id: 'stats', rx: /\bhow many (vendors|sellers|suppliers|listings|compounds|peptides|products|countries|verified coas|coas( are)? verified)\b|\baverage purity\b|\b(which|what) country has (the )?most vendors\b|\bwhere are (most|the) vendors (based|from)\b/, run: function (t) {
      if (/\b(pending|failed|stale|fresh)\b/.test(t)) return null;
      var g = GG(), vs = g.vendors(), ls = vs.reduce(function (a, v) { return a + v.listings.length; }, 0), all = g.coas(), ver = g.coas({ status: 'Verified' });
      var byC = {}; vs.forEach(function (v) { byC[v.region] = (byC[v.region] || 0) + 1; }); var cs = Object.keys(byC).sort(function (a, b) { return byC[b] - byC[a]; });
      var avg = ver.reduce(function (a, c) { return a + c.purity; }, 0) / (ver.length || 1);
      var say = /purity/.test(t) ? 'Average purity across ' + plural(ver.length, 'verified demo COA') + ': ' + F().pct(avg) + '. Purest: ' + F().pct(Math.max.apply(null, ver.map(function (c) { return c.purity; }))) + '.'
        : /countr|based|from/.test(t) ? 'Most vendors are in ' + cs[0] + ' (' + byC[cs[0]] + '), then ' + cs[1] + ' (' + byC[cs[1]] + ') and ' + cs[2] + ' (' + byC[cs[2]] + '). ' + plural(cs.length, 'country', 'countries') + ' in all.'
        : /coa/.test(t) ? ver.length + ' of ' + all.length + ' demo COAs are verified; the rest are pending.'
        : /listing|product/.test(t) ? plural(ls, 'listing') + ' across ' + plural(g.compounds().length, 'compound') + ' and ' + plural(vs.length, 'vendor') + '.'
        : /compound|peptide/.test(t) ? plural(g.compounds().length, 'compound') + ' listed, from ' + plural(vs.length, 'vendor') + '.'
        : plural(vs.length, 'vendor') + ' on The Grey, in ' + plural(cs.length, 'country', 'countries') + ', with ' + plural(ls, 'listing') + '.';
      return R({ say: say, intent: 'kb:stats', chips: ['Top vendors by Grey Score', 'Which vendor has the best testing?', 'What’s rising?'] }); } },
    { id: 'protection', rx: /\b(what if|what happens if|and if)\b[^?.!]{0,30}\b(doesn'?t|does not|never|don'?t|won'?t) (ship|send|deliver|arrive|show up|come)\b|\bam i (protected|covered)\b|\bbuyer protection\b/, run: function () {
      return R({ say: 'If a paid order doesn’t ship within the vendor’s window, tell me: I open a high-priority ticket and a person from support takes it up with the vendor within 2 hours.', intent: 'kb:protection', mood: 'concerned',
        chips: ['My order never arrived', 'What’s the refund policy?', 'Track my order'] }); } },
    { id: 'supportwho', rx: /\bwho (do|should|can) i (contact|talk to|reach|email|call|message)\b|\bhow (do|can) i (reach|contact|email|call) (support|you|the grey|someone)\b|\bcontact (support|info|details)\b/, run: function () {
      return R({ say: 'Tell me here: I open a ticket and a person from support picks it up, within 2 hours for money, scams, missing orders or COA mismatches, 24 hours for the rest.', intent: 'kb:support', chips: ['Talk to a person', 'Track my order', 'My order arrived damaged'] }); } },
    { id: 'urgent', rx: /^(this is |it'?s |its )?(urgent|an emergency|important|serious)[\s!.]*$|^(i have a |file a |make a )?complaint[\s!.]*$|^(i want to |i'?d like to )?(complain|make a complaint|file a complaint)\b/, run: function () {
      return R({ say: 'I’m on it. What happened? Pick the closest and I’ll open a ticket with the details.', intent: 'escalate:triage', mood: 'concerned',
        chips: ['It hasn’t arrived', 'It arrived damaged', 'I think I got scammed', 'The COA doesn’t match', 'Talk to a person'] }); } },
    { id: 'data', rx: /\b(my |our )?(data|info|information|details|history|chats?|conversation)\b[^?.!]{0,15}\b(private|safe|stored|saved|kept|shared|sold|secure)\b|\b(do|does|will) (you|the grey|luca) (store|save|keep|share|sell|track|log)\b[^?.!]{0,15}\b(my |our )?(data|info|information|details|chats?|messages)\b|\b(delete|erase|wipe|remove|clear) (all )?(my |our )?(data|info|information|history|chat history|conversation)\b/, run: function (t) {
      return R({ say: /delete|erase|wipe|remove|clear/.test(t) ? 'In this preview everything lives in this browser: Bid List, cart, bids and our chat. Clearing this site’s data in your browser removes all of it. I can clear your Bid List now.' : 'In this preview your Bid List, cart, bids and our chat stay in this browser’s storage; nothing goes to a server. Clearing this site’s data removes it.', intent: 'kb:data',
        chips: /delete|erase|wipe|remove|clear/.test(t) ? ['Clear my Bid List', 'Empty my cart'] : ['Are my bids private?', 'How do you vet vendors?'] }); } },
    { id: 'app', rx: /\b(is there|do you have|got) (an |a )?(app|ios app|android app|mobile app)\b|\b(use|open|works?|run) (this |the grey |it )?on (my |a )?(phone|mobile|iphone|android|tablet)\b|\bdark mode\b|\blight mode\b/, run: function (t) {
      return R({ say: /dark|light/.test(t) ? 'Each design option has its own look in this preview, so there’s no theme switch for me to flip.' : 'The Grey works in any phone browser, and I come along on every page. There’s no separate app in this preview.', intent: 'kb:app', chips: ['What can you do?', 'Which vendor has the best testing?'] }); } },
    { id: 'otherluca', rx: /\b(switch|change|swap) (to )?(the )?(other|second|first|another) (luca|guide|character|assistant|guy|version)\b|\bswitch (to )?luca ?(1|2|one|two)\b/, run: function () {
      return R({ say: 'Use the Luca switcher on the page, or add ?luca=1 or ?luca=2 to the address. Same brain, different style: your Bid List and our chat come along.', intent: 'kb:luca-switch', chips: ['What can you do?'] }); } },
    { id: 'pickup', rx: /\b(local )?pick ?up (locally|in person|myself)?\b|\bcollect (it )?in person\b|\bin.person (pickup|collection)\b/, run: function () {
      return R({ say: 'Vendors ship by tracked parcel; I don’t see local pickup offered by any vendor here. For speed, I can find who delivers fastest to you.', intent: 'kb:pickup', chips: ['Fastest shipping vendors', 'Which vendors ship to the United States?'] }); } },
    { id: 'pkgreal', rx: /\b(package|parcel|vials?|product|order|stuff|it)\b[^?.!]{0,15}\b(is |are )?(real|genuine|authentic|legit|fake|counterfeit)\b|\bhow (do|can) i (know|tell|check|verify) (if |that |whether )?(my |the |it'?s )/, run: function (t, e) {
      if (e.v) return null;
      return R({ say: 'Check the lot or batch number on your vial against the vendor’s COA for that listing. If they don’t match, tell me and I’ll open a high-priority ticket.', intent: 'kb:guarantee', chips: ['How do I read a COA?', 'The COA doesn’t match', 'Do you guarantee purity?'] }); } },
    { id: 'whichbatch', rx: /\bwho tested (this|that|the|my) (batch|lot|vial|one)\b|\bwhich lab tested (this|that|it)\b/, run: function (t, e) {
      var v = e.v || e.pageV, c = e.c || e.pageC;
      if (v && c) { var l = GG().listings({ compound: c, vendor: v })[0], coa = l && (l.coa || GG().bestCoa(l)); if (coa) return R({ say: c.name + ' at ' + shortName(v) + ': batch ' + coa.batch + ', tested by ' + coa.lab + ', ' + F().pct(coa.purity) + ', ' + String(coa.status).toLowerCase() + '.', intent: 'test:batch', chips: ['How do I read a COA?', 'Best tested ' + c.name] }); }
      return R({ say: 'Which listing? Open a compound or vendor page, or name both, like “who tested Apex’s BPC-157”, and I’ll show the lab and batch.', intent: 'test:batch?', chips: ['Best tested BPC-157', 'How do I read a COA?'] }); } },
    { id: 'history', rx: /\b(new|newest|recent|latest) vendors\b|\bvendors? (joined|added|new) (this|last) (month|week|year)\b|\b(which|who|what) vendors? (improved|got better|went up|dropped|got worse|declined)\b|\bscore (history|changes?|went up|went down)\b|\bimproved (their|its|the) scores?\b/, run: function (t) {
      var g = GG();
      if (/\bnew|newest|recent|latest|joined|added\b/.test(t)) {
        var vs = g.vendors().slice().sort(function (a, b) { return (+b.member_since || 0) - (+a.member_since || 0) || b.grey_score - a.grey_score; }), yr = vs[0] && vs[0].member_since, nv = vs.filter(function (v) { return v.member_since === yr; });
        remember('vendor', nv.map(function (v) { return v.slug; }));
        return R({ say: 'Newest on The Grey: ' + plural(nv.length, 'vendor') + ' joined in ' + yr + ', like ' + listJoin(nv.slice(0, 3).map(shortName)) + '. I only have the join year, not the month.', intent: 'vendor:newest', chips: nv.slice(0, 2).map(function (v) { return 'Is ' + shortName(v) + ' legit?'; }) });
      }
      return R({ say: 'I don’t have score history in this preview, so I can’t say who improved. I can show today’s top vendors, or explain what moves a score.', intent: 'kb:no-history', chips: ['Top vendors by Grey Score', 'How does the Grey Score work?'] }); } },
    { id: 'topww', rx: /\b(highest|best|top)[- ]?(rated|scored|scoring|ranked)?\b[^?.!]{0,20}\b(worldwide|international\w*|global\w*)\b[^?.!]{0,10}\b(shippers?|vendors?|sellers?|suppliers?)\b|\b(worldwide|international) (shippers?|vendors?)\b[^?.!]{0,15}\b(best|top|highest)\b/, run: function (t, e) {
      if (e.c) return null;
      var vs = GG().vendors().filter(function (v) { return v.ships_worldwide; }).sort(function (a, b) { return b.grey_score - a.grey_score; }).slice(0, 5);
      remember('vendor', vs.map(function (v) { return v.slug; }));
      return R({ say: 'Top worldwide shipper: ' + vs[0].name + ' at ' + score1(vs[0].grey_score) + ', from ' + vs[0].region + ', ' + range(vs[0].ship_days) + ' days. Then ' + listJoin(vs.slice(1, 3).map(function (v) { return shortName(v) + ' ' + score1(v.grey_score); })) + '.', intent: 'vendor:top',
        html: wrap(table(['Vendor', 'Score', 'Arrives'], vs.map(function (v) { return [esc(v.name) + sub('from ' + esc(v.region)), scorePill(v.grey_score), esc(range(v.ship_days)) + 'd']; }))),
        actions: [{ type: 'filter', params: { worldwide: true } }], chips: ['Is ' + shortName(vs[0]) + ' legit?', 'Fastest shipping vendors'] }); } },
    { id: 'mostlistings', rx: /\b(vendors?|who|which)\b[^?.!]{0,20}\b(most|biggest|largest|widest) (listings|range|catalog(ue)?|selection|compounds|products)\b|\bwho sells the most\b|\bmost (listings|compounds|products)\b/, run: function () {
      var vs = GG().vendors().slice().sort(function (a, b) { return b.listings.length - a.listings.length || b.grey_score - a.grey_score; }).slice(0, 5);
      remember('vendor', vs.map(function (v) { return v.slug; }));
      return R({ say: 'Widest range: ' + shortName(vs[0]) + ' with ' + plural(vs[0].listings.length, 'listing') + ', then ' + listJoin(vs.slice(1, 3).map(function (v) { return shortName(v) + ' (' + v.listings.length + ')'; })) + '.', intent: 'vendor:most-listings',
        html: wrap(table(['Vendor', 'Listings', 'Score'], vs.map(function (v) { return [esc(v.name), String(v.listings.length), scorePill(v.grey_score)]; }))), chips: ['Is ' + shortName(vs[0]) + ' legit?', 'Top vendors by Grey Score'] }); } },
    { id: 'priciest', rx: /\b(most expensive|priciest|highest priced|dearest)\b[^?.!]{0,15}\b(vendors?|sellers?|suppliers?|shop)\b|\b(which|what) (vendor|seller) is (the )?(most expensive|priciest)\b/, run: function (t, e) {
      if (e.c) return null;
      var vs = GG().vendors().slice().sort(function (a, b) { return b.min_price_mg - a.min_price_mg; });
      return R({ say: 'Priciest entry point: ' + shortName(vs[0]) + ', from ' + sayMg(vs[0].min_price_mg) + ' at its cheapest. Price isn’t everything: their Grey Score is ' + score1(vs[0].grey_score) + '.', intent: 'vendor:priciest', chips: ['Cheapest vendors overall', 'Is ' + shortName(vs[0]) + ' legit?'] }); } },
    { id: 'oos', rx: /\bout of stock\b|\bsold out\b|\bback in stock\b|\brestock\w*\b|\bnotify me\b|\bin stock (alert|notification)s?\b/, run: function (t, e) {
      var g = GG(), all = g.listings({}), out = all.filter(function (l) { return !l.in_stock; });
      if (e.c) { var lc = all.filter(function (l) { return l.compound === e.c.name; }), oc = lc.filter(function (l) { return !l.in_stock; });
        return R({ say: e.c.name + ': ' + (lc.length - oc.length) + ' of ' + lc.length + ' listings in stock right now.' + (/notify|alert|back in|restock|when/.test(t) ? ' I can’t set stock alerts in this preview, and vendors don’t publish restock dates.' : ''), intent: 'stock:compound', chips: ['Cheapest ' + e.c.name, 'Who sells ' + e.c.name + '?'] }); }
      return R({ say: out.length + ' of ' + all.length + ' listings are out of stock right now.' + (/notify|alert|back in|restock|when/.test(t) ? ' I can’t set stock alerts in this preview.' : ' I only quote in-stock prices.'), intent: 'stock:out', chips: ['What’s rising?', 'Cheapest Retatrutide'] }); } },
    { id: 'identity2', rx: /\bwho (made|built|created|designed|programmed|trained) you\b|\bwho'?s behind you\b/, run: function () {
      return R({ say: 'I’m Luca, built for The Grey to help researchers compare vendors, read COAs and run bids. Every number I quote comes from The Grey’s own data.', intent: 'small:identity', chips: ['What can you do?', 'How does the Grey Score work?'] }); } },
    { id: 'pay', rx: /^(how (do|can|should) i pay( for (it|this|my order|the order))?|how does payment work|payment methods?)\??$|\bhow do i pay [a-z]+/, run: function (t, e) {
      var v = e.v || (st().lastReq && (function () { var rq = GG().bids.get(st().lastReq); var b = rq && rq.acceptedBid && rq.bids.filter(function (x) { return x.id === rq.acceptedBid; })[0]; return b ? V(b.vendor) : null; })());
      if (!v) return null;
      return R({ say: 'You pay ' + v.name + ' directly, by a method on their profile: ' + v.payments.replace(/ · /g, ', ') + '. The Grey never asks for card numbers or wallet keys.', intent: 'vendor:payments', chips: ['Track my order', 'Is ' + shortName(v) + ' legit?'] }); } }
  ];

  // ================================================================== ROUND 2b: tours, toggles, explain, page commands
  // D4 order inside ask(): the line (care, guard) -> shopping and bids -> tours -> voice / follow / mic toggles -> page
  // commands (LucaAgent.parse, confidence >= 0.6: {say: null, actions: [{type: 'perform', cmd}]}) -> fallback.
  // Toggles and tours are whole phrases that never carry shopping words, so they are checked early; unambiguous UI verbs
  // (type, scroll, back, point, stop) are claimed before a shopping handler can act on them ("put ipamorelin in the
  // search box" types, it doesn't add to the Bid List); "go"/"click" yield to a real brain answer and take over only a
  // weak one (fallback, a knowledge card, small talk). Without window.LucaAgent (Node tests, old pages) none of the
  // perform paths run.
  function agentOf() { var a = W.LucaAgent; return a && typeof a.parse === 'function' ? a : null; }
  function agentCmd(raw) {
    var a = agentOf(); if (!a) return null;
    try { var c = a.parse(String(raw)); return c && c.kind && (+c.confidence || 0) >= 0.6 ? c : null; } catch (e) { return null; }
  }
  function onPage(target) {
    var a = agentOf();
    try { if (a && typeof a.find === 'function') return !!a.find(target); } catch (e) { /* no DOM */ }
    return present(target);
  }
  function silentPerform(intent, actions) {
    var r = R({ say: '', intent: intent, actions: actions });
    r.say = null; r.html = ''; r.chips = []; r.voice = [];
    return r;
  }
  function performReply(cmd) {
    // the agent says its own line for these (or nothing on success); the brain adds a quick acknowledgement otherwise
    var own = /^(stop|follow|stay|hide|where|explain|back|forward)$/.test(cmd.kind);
    var r = R({ say: '', intent: 'ui:' + cmd.kind, voice: ['ack.onit'], actions: [{ type: 'perform', cmd: cmd }] });
    r.say = null; r.html = ''; r.chips = []; r.voice = own ? [] : ['ack.onit'];
    return r;
  }
  var ROUTE_TITLE = { home: 'the home page', vendors: 'the vendor directory', compounds: 'the catalog', bidding: 'bidding', bid: 'your bid room', 'bids-won': 'Live bids', 'vendor-desk': 'the Vendor desk',
    intelligence: 'market intelligence', coas: 'the COA library', pricing: 'vendor pricing', apply: 'the vendor application', cart: 'your cart', checkout: 'checkout', track: 'order tracking', about: 'how The Grey works' };
  function routeTitle(pg) {
    var v = pageVendor(pg), c = pageCompound(pg);
    return v ? v.name + '’s profile' : c ? 'the ' + c.name + ' page' : ROUTE_TITLE[pg.route] || 'The Grey';
  }

  // "I want vetted vendors" (no imperative verb): the directory; "what should I buy": the trending compounds to pick from
  var VETTED_NAV = /^((so|ok|okay|hey|luca|um)\s+)*(i want|i'?d like|i need|let me see|lemme see|i wanna see|i want to see|i'?d like to see|i want to browse)( to see| to browse| to check out)? (the |all |all the |your |some )?(vetted|verified|approved|trusted|legit) (vendors|sellers|suppliers)( list| page| directory)?( please)?$/;
  var WHAT_BUY = /^((so|ok|okay|hey|luca|um|well)\s+)*(what (should|do|can|would) (i|we) (buy|get|order|pick|start with|shop for)( here| today| first)?|what do you (recommend|suggest)( i (buy|get))?|any (recommendations|suggestions|picks)|(recommend|suggest) (something|anything|me something)|what'?s good( here| today| on here)?|where (should|do) i start( shopping)?)( for me)?( please)?$/;
  // ---- voice, follow, mic (whole phrases; the wake word and please are stripped first)
  function bare(t) { return String(t || '').replace(/^((hey|hi|ok|okay|yo) )?(luca|luka|lucca)\b[\s,]*/, '').replace(/^(please|pls|can you|could you|would you|will you|just|now|ok|okay)\s+/, '').replace(/\s+(please|pls|luca|now|thanks|thank you|for now|for a bit|a bit)$/, '').replace(/[\s.!?,]+$/, '').trim(); }
  var T_VOICE_OFF = /^(be quiet|quiet( down)?|stop talking|shut up|hush|shh+|mute( yourself| your voice| the voice| luca)?|voice off|(sound|audio) off|turn (off|down) (the |your )?(sound|audio)|turn (the |your )?(sound|audio) (off|down)|no sound|turn (off|down) (your |the )?voice|turn (your |the )?voice (off|down)|no (more )?(voice|talking)|stop speaking|don'?t (talk|speak)( out loud)?|text only|go (quiet|silent)|silence|quiet mode|silent mode|stop reading( out loud| aloud)?)$/;
  var T_VOICE_ON = /^(talk to me|voice on|(your |the )?voice back( on)?|turn (back )?(on|up) (your |the )?(voice|sound|audio)( back)?|turn (your |the )?(voice|sound|audio) (back )?(on|up)|(sound|audio) on|you can speak( again)?|speak again|unmute (luca|your voice|the voice)|unmute( yourself)?|speak( up| out loud| to me| aloud)?|read (it|that|this|them|answers?|replies|it all|everything) (out )?(loud|aloud)|use your voice|say it (out loud|aloud)|talk( out loud| aloud)?|you can talk( again)?|start talking|talk again)$/;
  var T_FOLLOW_ON = /^(follow me( around)?|follow along|come with me|stick with me|stay with me|tag along|follow (mode )?on|turn on follow( mode)?|turn follow( mode)? on|keep up|walk with me)$/;
  var T_FOLLOW_OFF = /^(stop following( me)?|don'?t follow( me)?|unfollow( me)?|follow (mode )?off|turn off follow( mode)?|turn follow( mode)? off|stay( there| here| put)?|wait (there|here)|stand still|park( yourself)?( there)?|stop moving)$/;
  var T_COME = /^(come (here|back|over|to me|over here)|over here|get over here|come)$/;
  var T_HIDE = /^(go away|hide|hide yourself|get out of (the|my) way|(you'?re|youre|you are) in (the|my) way|move( over| aside)?|step aside|minimi[sz]e( yourself)?|leave me alone|scram|shoo|disappear|out of the way)$/;
  var T_LISTEN_OFF = /^(stop listening|don'?t listen|mic off|microphone off|turn off (the |your )?(mic|microphone)|turn (the |your )?(mic|microphone) off|mute (the |your )?(mic|microphone)|close the mic|hands[- ]?free off|stop the mic)$/;
  var T_LISTEN_ON = /^(start listening|listen( to me)?|mic on|microphone on|turn on (the |your )?(mic|microphone)|hands[- ]?free( mode)?( on)?|keep listening)$/;
  var T_WHERE = /^(where am i|what page (is this|am i on)|which page (is this|am i on)|where are we)$/;
  function hToggle(t, pg) {
    var b = bare(t);
    if (T_VOICE_OFF.test(b)) return R({ say: 'Going quiet. Replies stay on screen; say “talk to me” when you want my voice back.', intent: 'voice:off', actions: [{ type: 'voice', on: false }], chips: ['Talk to me'] });
    if (T_VOICE_ON.test(b)) return R({ say: 'Voice on. I’ll read you the short version of every answer.', mood: 'happy', intent: 'voice:on', actions: [{ type: 'voice', on: true }], chips: suggestChips(pg).slice(0, 3) });
    if (T_LISTEN_OFF.test(b)) return R({ say: 'Microphone off. Type whenever you like, or tap the mic to talk again.', intent: 'listen:off', actions: [{ type: 'listen', mode: 'off' }], chips: [] });
    if (T_LISTEN_ON.test(b)) return R({ say: 'I’m listening. Just say what you need.', mood: 'happy', intent: 'listen:on', actions: [{ type: 'listen', mode: 'handsfree' }], chips: [] });
    // with the agent on the page it walks over and says its own line ("Right behind you."), so the reply stays silent
    if (T_COME.test(b) && agentOf()) return silentPerform('follow:come', [{ type: 'follow', on: true }, { type: 'perform', cmd: { kind: 'follow', confidence: 1 } }]);
    if (T_HIDE.test(b) && agentOf()) return silentPerform('ui:hide', [{ type: 'perform', cmd: { kind: 'hide', confidence: 1 } }]);
    if (T_COME.test(b)) return R({ say: 'Coming right over.', mood: 'happy', intent: 'follow:come', actions: [{ type: 'follow', on: true }, { type: 'perform', cmd: { kind: 'follow', confidence: 1 } }], chips: [] });
    if (T_FOLLOW_ON.test(b)) return R({ say: 'I’ll follow along: click anything on the page and I’ll come and stand beside it.', mood: 'happy', intent: 'follow:on', actions: [{ type: 'follow', on: true }], chips: ['Stop following me'] });
    if (T_FOLLOW_OFF.test(b)) return R({ say: 'I’ll stay put. Say “follow me” when you want me along.', intent: 'follow:off', actions: [{ type: 'follow', on: false }], chips: ['Follow me'] });
    if (T_HIDE.test(b)) return R({ say: 'I’ll step aside. Tap me whenever you need me.', intent: 'ui:hide', actions: [{ type: 'perform', cmd: { kind: 'hide', confidence: 1 } }], chips: [] });
    if (T_WHERE.test(b)) {
      if (agentOf()) return performReply({ kind: 'where', confidence: 1 });
      return R({ say: 'You’re on ' + routeTitle(pg) + '.', intent: 'ui:where', chips: suggestChips(pg).slice(0, 3) });
    }
    return null;
  }

  // ---- tours: "walk me through" = guide (Luca points, you tap); "show me how" / "do it for me" = show (Luca does it);
  // "how do I ..." keeps the answer and offers both as chips
  var TOURS = {
    site: { title: 'The Grey', guide: 'Walk me through the site', show: 'Give me the quick tour',
      g: 'Let me walk you through The Grey: I’ll point to each stop and wait for you to tap it.', s: 'Watch me: a quick lap of The Grey, narrated as I go. Say “stop” any time.' },
    bid: { title: 'bidding', guide: 'Walk me through bidding', show: 'Show me how to bid',
      g: 'Let me walk you through bidding: search, build a Bid List, send it out to bid. I point, you tap.', s: 'Watch me: I’ll search, build a Bid List and send it out to bid. I won’t accept anything without you.' },
    buy: { title: 'buying from the best-tested vendor', guide: 'Walk me through buying', show: 'Show me how to buy',
      g: 'Let me walk you through buying from the best-tested vendor, all the way to checkout. I point, you tap.', s: 'Watch me: compound, best tested, cart, checkout. I stop before anything is ordered.' },
    vendor: { title: 'judging a vendor', guide: 'Walk me through judging a vendor', show: 'Show me how to judge a vendor',
      g: 'Let me walk you through judging a vendor: Grey Score, COAs, ratings. I point, you tap.', s: 'Watch me: I’ll open a vendor and read its Grey Score, COAs and ratings for you.' },
    join: { title: 'joining as a vendor', guide: 'Walk me through joining as a vendor', show: 'Show me how to join as a vendor',
      g: 'Let me walk you through joining as a vendor: the plan, then the application. I point, you tap.', s: 'Watch me: the vendor plan, then the application. Nothing gets submitted.' },
    track: { title: 'tracking an order', guide: 'Walk me through tracking an order', show: 'Show me how to track an order',
      g: 'Let me walk you through tracking an order. I point, you tap.', s: 'Watch me: I’ll open order tracking and look up a demo order for you.' }
  };
  var TOUR_GUIDE = /\b(walk|talk|take|guide|lead|steer) (me|us) (through|thru)\b|\bguide (me|us)\b|\bstep[- ]by[- ]step\b|\bteach me\b|\btutorial\b|\bwalk ?through\b/;
  var TOUR_SHOW = /\bshow (me|us) how\b|\bdo (it|that|this|them) for (me|us)\b|\bdo it yourself\b|\bdemo (it|that|this|how)\b|\bdemonstrate\b|\bshow (me|us) (around|the ropes)\b|\b(give|take) (me|us) (a|on a|the) (quick |little |short )?tour\b|\bquick tour\b|\btour (of|around)\b|^(a |the )?tour$|^start (the |a )?tour$/;
  var TOUR_NOT = /\bshow (me|us) how (much|many|fast|long|cheap|good|pure|old|far|often|big|well|strong|reliable|legit|safe|the)\b/;
  var HOW_DO = /^((so|ok|okay|and|but|hey|um|luca)\s+)*(how (do|can|would|should|could) (i|we)|how to|how does one|what('?s| is) the (process|way|best way) (to|for)|what are the steps (to|for)|how does ([a-z-]+ ){0,3}work)\b/;
  var HOW_NAV = /\bhow (do|can|would|could) (i|we) (get to|get back to|find|reach|open|go to|navigate to|see) (the |a |my )?([a-z-]+ )?(page|section|tab|screen|menu|library|directory|catalog)\b/;
  function tourTopic(t) {
    if (/\btrack\w*\b|\bwhere('?s| is) my (order|package|parcel)\b|\b(order|delivery) status\b/.test(t)) return 'track';
    if (/\b(join\w*|apply\w*|application|become a (vendor|seller|supplier)|sell(ing)? (on|here|through)|list (my|our) (products|peptides|store|catalog)|vendor (application|onboarding|signup|sign up)|as a (vendor|seller)|for vendors|get listed)\b/.test(t)) return 'join';
    if (/\b(judg\w*|vet|vetting|evaluat\w*|assess\w*|size up|check(ing)?( out)?|read(ing)?|compar\w*|pick(ing)?|choos\w*|trust\w*) (a |the |this |that |any |which )?(vendor|seller|supplier)s?\b|\bvendor('?s)? (score|profile)\b|\bgrey score\b|\bvendor is (legit|good|trustworthy)\b/.test(t)) return 'vendor';
    if (/\b(bid|bids|bidding|auction|quotes?|bid ?list|rfq)\b/.test(t)) return 'bid';
    if (/\b(buy\w*|purchas\w*|order(ing)?|check ?out|checking out|shop(ping)?|cart|basket)\b/.test(t)) return 'buy';
    if (/\b(site|website|platform|the grey|everything|around|basics|it all|this place|here|the ropes|how it works|this works|it works)\b/.test(t)) return 'site';
    return '';
  }
  function pageTour(pg) {
    try { var ls = W.LucaTours && W.LucaTours.list ? W.LucaTours.list({ page: pg }) : null; if (ls && ls[0] && TOURS[ls[0].id]) return ls[0].id; } catch (e) { /* tours busy */ }
    var r = pg.route;
    return r === 'vendor' || r === 'vendors' ? 'vendor' : /^(compound|compounds|cart|checkout)$/.test(r) ? 'buy' : /^(bidding|bid|bids-won)$/.test(r) ? 'bid' : /^(apply|pricing)$/.test(r) ? 'join' : r === 'track' ? 'track' : 'site';
  }
  function hTour(id, mode) {
    var tr = TOURS[id] || TOURS.site, s = st();
    s.tourOffer = null; s.tourLast = id;
    var say = mode === 'show' ? tr.s : fit([tr.g + ' Say “do it for me” if you’d rather watch.', tr.g]);
    return R({ say: say, mood: 'happy', intent: 'tour:' + mode, actions: [{ type: 'tour', id: id, mode: mode }], chips: [],
      html: wrap(p(esc(say)) + note(mode === 'show' ? 'Say “stop” or tap Stop beside Luca at any time; “next” skips ahead.' : 'Tap Next beside Luca when you’re ready, or say “do it for me” and he takes the step.')) });
  }
  function hTourOffer(id) {
    var tr = TOURS[id] || TOURS.site, s = st();
    s.tourOffer = { id: id, turn: s.turn };
    return R({ say: 'I can walk you through ' + tr.title + ' step by step, or do it for you while you watch. Which would you like?', mood: 'happy', intent: 'tour:offer', chips: [tr.guide, tr.show] });
  }
  function hTourIntent(t, pg) {
    var s = st(), mode = TOUR_SHOW.test(t) && !TOUR_NOT.test(t) ? 'show' : TOUR_GUIDE.test(t) ? 'guide' : '';
    if (!mode) return null;
    var id = tourTopic(t), offered = s.tourOffer && s.turn - (s.tourOffer.turn || 0) <= 3 ? s.tourOffer.id : '';
    if (!id && /\b(it|that|this|them|one|the steps?|the process)\b/.test(t)) id = offered || s.tourLast || '';
    if (!id && /^(show me how|do it for me|do it yourself|walk me through it|guide me|show me|demonstrate)$/.test(bare(t))) id = offered || s.tourLast || (mode === 'guide' ? pageTour(pg) : '');
    if (!id && /\b(tour|around|the ropes)\b/.test(t)) id = 'site';
    if (!id && /\b(process|steps|everything|how (it|this|everything) works|it all|the basics)\b/.test(t)) {
      var pt = pg.route && pg.route !== 'home' ? pageTour(pg) : '';
      if (pt && pt !== 'site') id = pt;
      else return R({ say: 'Happy to. Which should I ' + (mode === 'show' ? 'show you' : 'walk you through') + '?', intent: 'tour:which',
        chips: mode === 'show' ? [TOURS.buy.show, TOURS.bid.show, TOURS.vendor.show, TOURS.site.show] : [TOURS.buy.guide, TOURS.bid.guide, TOURS.vendor.guide, TOURS.site.guide] });
    }
    if (!id) {
      if (mode === 'show' && /\bdo (it|that|this) for me\b/.test(t)) return R({ say: 'Happy to. Which should I do for you?', intent: 'tour:which', chips: [TOURS.bid.show, TOURS.buy.show, TOURS.vendor.show, TOURS.site.show] });
      return null;
    }
    if (id === 'site' && /\b(tour|around|the ropes)\b/.test(t) && !TOUR_GUIDE.test(t)) mode = 'show';
    return hTour(id, mode);
  }

  // ---- explain: data-based text for the figure the visitor means; the director hovers it and Luca says the text
  var FIGWORDS = [
    [/\bheat ?maps?\b|\b(buyer|demand|activity) map\b|\bthe map\b|\bthis map\b|\bmap\b|\bbubbles?\b/, 'heatmap'],
    [/\b(market )?signals?\b|\bwhat moved\b/, 'signals'],
    [/\brank(ing|ings)\b|\bleader ?board\b|\bleague table\b/, 'rankings'],
    [/\brising\b|\btrend(s|ing)?\b|\bfast risers?\b|\bpopular compounds?\b/, 'rising'],
    [/\bbid ?board\b|\b(live|these|those|the) bids\b|\bbid (columns?|table)\b/, 'bidboard'],
    [/\bscatter\b|\bdots?\b|\bplot\b|\bprice (vs\.?|versus|against) (grey )?score\b/, 'scatter'],
    [/\bspread\b|\bprice (range|bars?)\b/, 'spread'],
    [/\bhplc\b|\bchromatogram\b|\btrace\b|\bpeaks?\b/, 'hplc'],
    [/\b(grey )?score( breakdown| ring| card)?\b|\bbreakdown\b|\brating\b/, 'score'],
    [/\bcoas?\b|\bcertificates?( of analysis)?\b|\blab reports?\b/, 'coa'],
    [/\b(vendor )?pricing\b|\b(vendor )?plans?\b|\bvendor fees?\b|\bcommission\b/, 'pricing'],
    [/\boffers?\b|\bprices?\b|\blistings?\b|\bthe table\b/, 'price']
  ];
  var FIG_ROUTE = { heatmap: 'intelligence', signals: 'intelligence', rankings: 'intelligence', rising: 'intelligence', coa: 'coas', pricing: 'pricing' };
  function figWord(x) { x = String(x || '').toLowerCase(); for (var i = 0; i < FIGWORDS.length; i++) if (FIGWORDS[i][0].test(x)) return FIGWORDS[i][1]; return ''; }
  // (named FIG_DEICTIC: the router's own DEICTIC below is a looser word test, and a second `var DEICTIC` in this scope
  // silently replaced this one, so "explain this heat map" explained whatever figure was in view)
  var FIG_DEICTIC = /^(it|this|that|these|those|here|this one|that one|this (chart|graph|figure|table|page|section|card|thing|one|screen|view|part|bit|data|number|numbers|stuff)|that (chart|graph|figure|table|thing)|the (chart|graph|figure|page|screen|numbers|data)|what i'?m (looking at|seeing)|what we'?re looking at|the numbers here|this to me|it to me|that to me)$/;
  var EXPLAIN_RX = /^((can|could|would) you |please |pls |now |ok |so |luca )*(explain|describe|break down|interpret|decode|help me (understand|read|make sense of)|walk me through what|tell me what)\b\s*(.*)$/;
  var WHAT_THIS = /\bwhat (am i|are we) (looking at|seeing)\b|^(break|boil) (this|that|it) down( for me| please)?$|^help me (read|understand) (this|that)( (chart|graph|figure|map|table|plot|page))?$|^what (are|is) (these|those|this|that|the) (dots|bubbles|bars|peaks|lines|colou?rs|columns|rings?|circles|trace|plot|scatter|spread|signals|rankings)( here| on (the|this) (chart|page|map|plot))?$|^what (does|do) (this|that|these|those|it) (mean|show|say|tell me)( here)?$|^what('?s| is) (this|that|these|those|here)( (chart|graph|figure|map|table|page|number|numbers|score|plot|board|thing|one|screen))?$|\bwhat (does|do|is) (this|these|that|those|the) (map|chart|graph|figure|numbers?|colou?rs?|dots?|bars?|bubbles?|lines?|plot|heat ?map|rankings?|peaks?|trace|board|columns?|table|ring|score ring|signals?|trends?|stats|figures|scatter|spread) (show|mean|tell|say|represent|measure)\w*\b|\bwhat (do|does) (the|these|those) (colou?rs?|dots?|bars?|bubbles?|peaks?|lines?) mean\b/;
  function figOfEl(el) {
    if (!el || !el.getAttribute) return null;
    var k = el.getAttribute('data-luca') || '', f = el.getAttribute('data-luca-figure') || '', lab = el.getAttribute('data-luca-label') || '';
    if (/^score:/.test(k)) return { key: 'score', target: k, slug: k.slice(6) };
    if (/^(heatmap|signals|rankings|rising|bidboard)$/.test(k)) return { key: k, target: k };
    var fk = /^(heatmap|signals|rankings|rising|bidboard|scatter|spread|hplc|score|coa|pricing|price)$/.test(f) ? f : figWord(f + ' ' + lab);
    return f ? { key: fk || '', target: f, label: lab } : null;
  }
  // the figure in front of the visitor (what LucaAgent's "explain this" picks): the last thing Luca pointed at if it's in
  // view, else the marked figure nearest the middle of the screen. Read at ask time only, never at load.
  function figureInView() {
    var D = W.document; if (!D || typeof D.querySelectorAll !== 'function' || typeof W.innerHeight !== 'number') return null;
    try {
      var vh = W.innerHeight, vw = W.innerWidth || 1200;
      var box = function (el) { var r = el.getBoundingClientRect(); return r && r.width > 0 && r.height > 0 && r.bottom > vh * 0.08 && r.top < vh * 0.92 && r.right > 0 && r.left < vw ? r : null; };
      var lp = agentOf() && W.LucaAgent.lastPointed, f0 = lp && lp.closest ? lp.closest('[data-luca-figure],[data-luca]') : null;
      if (f0 && box(f0) && figOfEl(f0)) return figOfEl(f0);
      var els = [].slice.call(D.querySelectorAll('[data-luca-figure],[data-luca=heatmap],[data-luca=signals],[data-luca=rankings],[data-luca=rising],[data-luca=bidboard],[data-luca^="score:"]'))
        .map(function (el) { var r = box(el); return r ? { el: el, d: Math.abs((r.top + r.bottom) / 2 - vh / 2) } : null; }).filter(Boolean)
        .sort(function (a, b) { return a.d - b.d; });
      return els.length ? figOfEl(els[0].el) : null;
    } catch (e) { return null; }
  }
  function pageFigure(pg) {
    var r = pg.route;
    return r === 'vendor' ? 'score' : r === 'compound' ? 'price' : r === 'bid' ? 'bidboard' : r === 'intelligence' ? 'heatmap' : r === 'coas' ? 'coa' : r === 'pricing' ? 'pricing' : r === 'vendors' ? 'rankings' : 'page';
  }
  function hExplainIntent(t, raw, pg, e) {
    t = t.replace(/[\s?.!]+$/, '');
    var m = EXPLAIN_RX.exec(t), want = null;
    if (m) {
      var rest = m[m.length - 1].replace(/^(to me|for me|me)\s+/, '').replace(/\s+(to me|for me|please|real quick|again)$/, '').replace(/[?.!]+$/, '').trim();
      // "explain it / that" right after an explanation on this same page = that figure again; "this" is always the
      // figure in front of the visitor (a figure explained on another page never pulls Luca back there)
      var asked = /^(it|that)$/.test(rest) ? lastFigHere(pg) : '';
      if (!rest || FIG_DEICTIC.test(rest)) want = asked || 'this';
      else {
        var fw = figWord(rest);
        // "explain how bidding works", "explain coas": a knowledge question, asked plainly
        if (!fw || (/^(score|coa|pricing|price)$/.test(fw) && !/\b(this|that|these|the|my)\b/.test(rest) && rest.split(' ').length > 3) || (fw === 'coa' && !/\b(this|these|that|those|the)\b/.test(rest))) {
          rest = rest.replace(/^how (the |a )?(.+?) works?$/, 'how does $1$2 work');
          return rest.length > 2 ? { reroute: /^(how|what|why|where|when|who|which|whether|if)\b/.test(rest) ? rest : 'what is ' + rest } : null;
        }
        want = fw;
      }
    } else if (WHAT_THIS.test(t)) want = figWord(t.replace(/^what('?s| is| does| do)\s+/, '')) || 'this';
    else {
      var cmd = agentCmd(raw);
      if (!cmd || cmd.kind !== 'explain') return null;
      want = !cmd.target || FIG_DEICTIC.test(String(cmd.target).toLowerCase()) || /^(chart|graph|figure|table|page)$/i.test(cmd.target) ? 'this' : figWord(cmd.target) || '';
      if (!want) return performReply(cmd);   // something the brain has no data for: the agent explains it from the page
    }
    return hExplain(want, pg, e);
  }
  function figPlace(pg) { return (pg.route || '') + '/' + ((pg.params && (pg.params.slug || pg.params.id)) || ''); }
  function lastFigHere(pg) {
    var lf = st().lastFig;
    return lf && typeof lf === 'object' && lf.at === figPlace(pg) && st().turn - (lf.turn || 0) <= 4 ? lf.key : '';
  }
  function hExplain(want, pg, e) {
    var fig = null, key = want, s = st();
    if (want === 'this') {
      fig = figureInView();
      if (fig && !fig.key) return agentOf() ? performReply({ kind: 'explain', target: 'this', confidence: 1 }) : null;
      key = fig ? fig.key : pageFigure(pg);
    }
    var x = explainData(key, pg, e, fig);
    if (!x) return null;
    // "explain this" is about what's on screen: it never takes the visitor to another page (B's vendor list has no
    // rankings figure, so the page summary of rankings is told right here)
    var acts = [], target = fig ? fig.target : x.target, there = pg, stay = want === 'this';
    if (stay && !fig && x.route && !isOn(pg, x.route, x.params) && !(target && present(target))) target = '';   // that figure lives on another page
    if (!stay && x.route && !isOn(pg, x.route, x.params) && !(target && present(target))) { acts.push({ type: 'navigate', route: x.route, params: x.params || {} }); there = { route: x.route, params: x.params || {} }; }
    s.lastFig = { key: key, at: figPlace(there), turn: s.turn }; save();
    // a figure gets the agent's explain hover; a row (listing, vendor, COA) is only pointed at: LucaAgent treats a row
    // target as a destination and would leave the page for the vendor's profile
    if (target && /^(listing|vendor|compound|coa|order|bid):/.test(target)) acts = acts.concat(lookAt(target, 'point'));
    else if (target) acts.push({ type: 'explain', target: target });
    return R({ say: x.say, html: x.html, mood: 'thinking', intent: 'explain:' + key, actions: acts, voice: x.voice, chips: x.chips || suggestChips(pg).slice(0, 3) });
  }
  function explainData(key, pg, e, fig) {
    var g = GG(), d = g.data, c = pageCompound(pg) || (e && e.c) || null, v = pageVendor(pg) || (e && (e.v || e.pageV)) || null, sv, sx;
    if (fig && fig.slug && V(fig.slug)) v = V(fig.slug);
    var real = function (x) { return x.slug !== 'grey-demo-peptides'; };
    switch (key) {
      case 'heatmap': {
        var heat = (d.heat || []).slice().sort(function (a, b) { return b.activity - a.activity; });
        if (!heat.length) return null;
        return { target: 'heatmap', route: 'intelligence', say: 'The heat map shows where buyers are most active over the last 30 days: ' + listJoin(heat.slice(0, 3).map(function (h) { return theC(h.country); })) + ' lead. Brighter means busier; the values are illustrative.',
          html: wrap(p('<b>Buyer activity by country</b>, last 30 days: searches, compares and bid requests, indexed so the busiest market is 100.') +
            table(['Country', 'Activity', 'Vendors based', 'Bids won'], heat.slice(0, 6).map(function (h) { return [esc(h.country), String(Math.round(h.activity * 100)), String(h.vendors), String(h.bids_won)]; }), [1, 2, 3]) + note('Heat-map values are illustrative demo data.')),
          chips: ['Where is demand highest?', 'What’s rising?', 'Explain the rankings'] };
      }
      case 'signals': {
        var sg = d.signals || []; if (!sg.length) return null;
        return { target: 'signals', route: 'intelligence', say: 'Market signals for the last 30 days: ' + sg.map(function (x) { return low(x.label) + ' ' + (x.dir === 'up' ? 'up ' : 'down ') + x.value + '%'; }).join(', ') + '.',
          html: wrap(stats(sg.map(function (x) { return [(x.dir === 'up' ? '▲ ' : '▼ ') + x.value + '%', x.label]; })) + p(sg.map(function (x) { return '<b>' + esc(x.label) + '</b>: ' + esc(x.sub); }).join('<br>')) + note('Illustrative demo data.')),
          chips: ['What’s rising?', 'Explain the heat map', 'Top vendors by Grey Score'] };
      }
      case 'rankings': {
        var rk = g.rankedVendors('score').filter(real), t3 = rk.slice(0, 3), lead = rk.filter(function (x) { return x.grey_score === rk[0].grey_score; });
        var w0 = dims().slice().sort(function (a, b) { return b.weight - a.weight; })[0];
        sv = 'Vendors ranked by Grey Score, 0 to 10: ' + (lead.length > 1 ? listJoin(lead.slice(0, 2).map(shortName)) + ' lead at ' + score1(lead[0].grey_score) : shortName(rk[0]) + ' leads at ' + score1(rk[0].grey_score)) + '. ' + (w0 ? w0.label + ' weighs most, at ' + Math.round(w0.weight * 100) + '%.' : '');
        return { target: 'rankings', route: 'intelligence', say: sv,
          html: wrap(p(esc(sv)) + table(['#', 'Vendor', 'Score', 'Ships'], rk.slice(0, 6).map(function (x, i) { return [String(i + 1), esc(x.name), scorePill(x.grey_score), esc(range(x.ship_days)) + 'd']; }), [0, 2]) + note('The Grey Score is evidence, not a guarantee. ' + ILLUS)),
          voice: ['explain.rankings'], chips: ['Is ' + shortName(t3[0]) + ' legit?', 'How does the Grey Score work?', 'Compare ' + shortName(t3[0]) + ' and ' + shortName(t3[1])] };
      }
      case 'rising': {
        var tr = d.trends || []; if (!tr.length) return null;
        return { target: 'rising', route: 'intelligence', say: 'The fastest-rising compounds by buyer interest, last 30 days: ' + tr.slice(0, 4).map(function (x, i) { return x.compound + (i ? ' ' : ' up ') + x.trend + '%'; }).join(', ') + '.',
          html: wrap(p('<b>Rising fastest</b> by buyer interest, last 30 days.') + table(['Compound', 'Interest'], tr.map(function (x) { return [esc(x.compound), '+' + x.trend + '%']; }), [1]) + note('Search and profile views, last 30 days. Illustrative demo data.')),
          chips: tr.slice(0, 2).map(function (x) { return 'Cheapest ' + x.compound; }).concat(['Explain the heat map']) };
      }
      case 'bidboard': {
        var rq = pageReq(pg) || g.bids.latest(), bids = rq ? (rq.bids || []).filter(function (b) { return b.status === 'open'; }) : [], best = rq && bids.length ? g.bids.best(rq) : null;
        if (rq && bids.length) {
          return { target: 'bidboard', route: 'bid', params: { id: rq.id }, say: 'Live bids on ' + rq.id + ': ' + bids.length + ' of ' + rq.matched.length + ' in. Each column shows the total, price per mg, Grey Score and lead time. Best value so far: ' + shortName(best.vendorName) + ' at ' + money(best.total) + '.',
            html: wrap(p('Each column is one vendor’s bid on your list. <b>Best value</b> uses The Grey’s rule: ' + esc(VALUE_RULE) + '. Nothing is final until you accept.') + bidRows(rq, best)),
            voice: ['explain.bidboard'], chips: ['Which bid is best?', 'Show me where to accept', 'Why?'] };
        }
        return { target: 'bidboard', say: 'The bid board puts every vendor’s bid side by side: total, price per mg, Grey Score and lead time. The best value is flagged; nothing is final until you accept.',
          chips: ['How does bidding work?', 'Walk me through bidding'] };
      }
      case 'scatter':
      case 'price': {
        if (!c) {
          if (key === 'price') return null;
          return { target: 'scatter', say: 'Each dot is one in-stock offer: further left is cheaper, higher is a stronger Grey Score. The dashed line is the Grey Score ' + score1(floorV()) + ' floor for bids.', chips: ['Cheapest Retatrutide', 'Best tested BPC-157'] };
        }
        var pk = picksFor(c, {}); if (!pk) return null;
        var lo = Math.min.apply(null, pk.pool.map(function (l) { return l.price_mg; })), hi = Math.max.apply(null, pk.pool.map(function (l) { return l.price_mg; }));
        var bv = V(pk.value.vendor_slug), bt = V(pk.tested.vendor_slug);
        var picksTxt = ' Best value: ' + shortName(bv) + '; best tested: ' + shortName(bt) + '.';
        sx = key === 'scatter' ? fit(['Each dot is one in-stock ' + c.name + ' offer: further left is cheaper, higher scores better. ' + pmg(lo) + ' to ' + pmg(hi) + '.' + picksTxt,
            'Each dot is one ' + c.name + ' offer: left is cheaper, higher scores better.' + picksTxt,
            'Each dot is one in-stock ' + c.name + ' offer: further left is cheaper, higher is a stronger Grey Score. ' + plural(pk.pool.length, 'offer') + ', ' + pmg(lo) + ' to ' + pmg(hi) + '.'])
          : c.name + ': ' + plural(pk.pool.length, 'in-stock offer') + ' from ' + pmg(lo) + ' to ' + pmg(hi) + '. Best value: ' + shortName(bv) + ' at ' + pmg(pk.value.price_mg) + '; best tested: ' + shortName(bt) + '.';
        return { target: key === 'scatter' ? 'scatter' : 'listing:' + pk.value.id, route: 'compound', params: { slug: c.slug }, say: sx,
          voice: [key === 'scatter' ? 'explain.scatter' : 'explain.price'].concat(sx.indexOf('Best value') >= 0 ? ['v.bestvalue.' + bv.slug, bt !== bv ? 'v.besttested.' + bt.slug : ''] : []),
          chips: ['Why ' + shortName(bv) + '?', 'Best tested ' + c.name, 'Put 10 ' + c.name + ' on my Bid List'] };
      }
      case 'spread': {
        var rows = g.compounds().map(function (x) { var ls = g.listings({ compound: x, inStock: true }); if (!ls.length) return null; var ps = ls.map(function (l) { return l.price_mg; }); return { c: x, lo: Math.min.apply(null, ps), hi: Math.max.apply(null, ps) }; }).filter(Boolean)
          .sort(function (a, b) { return b.hi / b.lo - a.hi / a.lo; });
        if (!rows.length) return null;
        return { target: 'spread', say: 'Each bar is one compound’s price per mg, from the lowest to the highest listing; the tick is the average. Widest spread: ' + rows[0].c.name + ', ' + pmg(rows[0].lo) + ' to ' + pmg(rows[0].hi) + '.',
          html: wrap(p('Each bar runs from a compound’s lowest to its highest price per mg. Widest spread: <b>' + esc(rows[0].c.name) + '</b>.') + table(['Compound', 'Lowest', 'Highest'], rows.slice(0, 6).map(function (r0) { return [esc(r0.c.name), pmg(r0.lo), pmg(r0.hi)]; }), [1, 2])), chips: ['Cheapest ' + rows[0].c.name, 'What’s rising?'] };
      }
      case 'hplc': {
        var bc = c ? g.coas({ compound: c, status: 'Verified', sort: 'purity' })[0] : null;
        return { target: 'hplc', say: 'An HPLC trace: the tall main peak is the compound and the small bumps are impurities. Purity is the main peak’s share of the total area.' + (bc ? ' Best verified ' + c.name + ' on file: ' + F().pct(bc.purity) + ' (demo COA).' : ' This trace is illustrative.'),
          chips: ['What does HPLC purity mean?', 'What is LC-MS?', 'How do I verify a COA?'] };
      }
      case 'score': {
        if (v && v.score_dims && v.score_dims.length) {
          var ds = v.score_dims.slice().sort(function (a, b) { return b.value - a.value; }), top0 = ds[0], bot = ds[ds.length - 1];
          return { target: 'score:' + v.slug, route: 'vendor', params: { slug: v.slug }, say: shortName(v) + ' scores ' + score1(v.grey_score) + ' out of 10. Strongest: ' + low(top0.label) + ' at ' + score1(top0.value) + '; weakest: ' + low(bot.label) + ' at ' + score1(bot.value) + '. Testing counts most, at 30%.',
            html: wrap(p('<b>' + esc(v.name) + '</b>: ' + score1(v.grey_score) + ' out of 10. Strongest: ' + esc(low(top0.label)) + ' (' + score1(top0.value) + '); weakest: ' + esc(low(bot.label)) + ' (' + score1(bot.value) + ').') + table(['Dimension', 'Score', 'Weight'], v.score_dims.map(function (x) { var dw = dims().filter(function (y) { return y.label === x.label || y.key === x.key; })[0]; return [esc(x.label), score1(x.value), dw ? Math.round(dw.weight * 100) + '%' : '']; }), [1, 2]) + note(ILLUS)),
            voice: ['explain.score'], chips: ['Is ' + shortName(v) + ' legit?', 'Show ' + shortName(v) + '’s COAs', 'Compare ' + shortName(v) + ' with ' + shortName(rival(v))] };
        }
        if (!(fig && fig.key === 'score')) return null;   // no vendor in view: the knowledge answer (kb:score) says it better
        var dd = dims().slice().sort(function (a, b) { return b.weight - a.weight; });
        return { target: '', say: 'The Grey Score is 0 to 10 from six weighted checks. ' + (dd[0] ? dd[0].label + ' counts most at ' + Math.round(dd[0].weight * 100) + '%, then ' + low(dd[1].label) + ' at ' + Math.round(dd[1].weight * 100) + '%.' : ''),
          html: wrap(table(['Dimension', 'Weight'], dd.map(function (x) { return [esc(x.label), Math.round(x.weight * 100) + '%']; }), [1])), chips: ['Top vendors by Grey Score', 'How do you vet vendors?'] };
      }
      case 'coa': {
        if (!c && pg.route !== 'coas' && !fig) return null;   // "explain COAs" away from the library: the knowledge answer
        var all = c ? g.coas({ compound: c }) : g.coas(), ver = all.filter(function (x) { return x.status === 'Verified'; }), labs = uniq(all.map(function (x) { return x.lab; }).filter(Boolean));
        var bp = ver.slice().sort(function (a, b) { return b.purity - a.purity; })[0];
        return { target: '', route: c ? '' : 'coas', say: 'A COA is a lab’s report on one batch: identity by mass spec, purity by HPLC, often endotoxins and metals. ' + (c ? c.name + ': ' + plural(all.length, 'demo COA') + ', ' + ver.length + ' verified' + (bp ? ', best ' + F().pct(bp.purity) : '') + '.' : 'The library holds ' + plural(all.length, 'demo COA') + ' from ' + plural(labs.length, 'lab') + '; ' + ver.length + ' are verified.'),
          chips: ['How do I verify a COA?', 'Which COAs are pending?', 'Highest purity COA'] };
      }
      case 'pricing': {
        if (pg.route !== 'pricing' && !fig) return null;
        var pl = plan();
        return { target: '', route: 'pricing', say: 'Vendors pay one plan: ' + usd(pl.monthly, 0) + ' a month plus ' + pl.commission_pct + '% on bids that close. It covers unlimited listings and COAs, a Grey Score and matched bid requests.',
          chips: ['How do I apply as a vendor?', 'How do you vet vendors?', 'Walk me through joining as a vendor'] };
      }
      case 'page': {
        var vs0 = g.vendors().length, cs0 = g.compounds().length;
        var P = {
          home: 'This is The Grey: ' + vs0 + ' vetted vendors and ' + cs0 + ' research compounds, ranked by Grey Score with demo COAs on file. Ask me for anything, or say “give me the quick tour”.',
          compounds: 'The catalog: ' + cs0 + ' research compounds, each with live prices per mg across vendors. Pick one, or ask me for the cheapest.',
          bidding: 'This is where you build a Bid List and send it out to bid: every vendor that stocks all of it makes its own offer within 24 hours.',
          'bids-won': 'Live bids: every request won on The Grey, with the winning vendor, the items, the total and what the buyer saved. Never the buyer.',
          'vendor-desk': 'The Vendor desk: what a vendor sees when buyers send bid requests. 24 hours to offer, at or under their own listed prices.',
          apply: 'The vendor application. Every vendor is vetted before it lists; I can walk you through it, or explain the plan first.',
          track: 'Order tracking: enter an order number and you’ll see where it is.',
          about: 'How The Grey works: vetted vendors, Grey Scores, demo COAs and live bidding, for laboratory research only.',
          bid: 'Your bid room: offers land here as vendors answer, with the 24-hour clock. Accept any offer, or decline it for a better one.'
        };
        if (pg.route === 'cart' || pg.route === 'checkout') { var n0 = g.cart.count(); return { target: '', say: n0 ? 'Your cart: ' + plural(n0, 'vial') + ' from ' + plural(g.cart.byVendor().length, 'vendor') + ', ' + money(g.cart.total()) + ' before shipping.' : 'Your cart is empty. Ask me for the best value on anything and I’ll add it.' }; }
        return { target: '', say: P[pg.route] || P.home, chips: ['Give me the quick tour', 'Which vendor has the best testing?', 'Cheapest Retatrutide'] };
      }
    }
    return null;
  }
  // after the router: "how do I ..." gets the tour chips; a page command takes over a weak answer (D4 step 5)
  var WEAK = /^(fallback|offtopic|small:|kb:|track:none|why:none)/;
  function afterRoute(raw, r, pg) {
    if (!r || r.refused || /^(care|guard|escalate|ui|tour|explain|voice|follow|listen|pending|greet)/.test(r.intent || '')) return r;
    var t = normalize(raw), id = HOW_DO.test(t) && !HOW_NAV.test(t) ? tourTopic(t) : '';
    if (id && TOURS[id] && r.intent !== 'empty') {
      if (r.intent === 'fallback') return hTourOffer(id);
      st().tourOffer = { id: id, turn: st().turn };
      r.chips = uniq([TOURS[id].guide, TOURS[id].show].concat(r.chips || [])).slice(0, 5);
      if (r.voice && r.voice.indexOf('tour.offer') < 0) r.voice = r.voice.concat(['tour.offer']);
      return r;
    }
    var cmd = agentCmd(raw);
    if (!cmd) return r;
    if ((cmd.kind === 'go' || cmd.kind === 'click') && WEAK.test(r.intent || '')) return performReply(cmd);
    if (r.intent === 'fallback') return performReply(cmd);
    return r;
  }
  // "which vendor is best and click it": answer the question, then open the top result for the visitor
  var OPEN_TAIL = /[\s,]+(and|then|&)\s+(then\s+)?(click|tap|open|select|press|choose|pick|go to|take me to)( on)? (it|that|this|them|that one|this one|the (first|top|best) one|him|there)\s*[.!?]*$/i;
  function openTop(r, pg) {
    if (!r || r.refused || !/^(vendor:|test:|shop:picks|price:cheapest|ship:)/.test(r.intent || '')) return r;
    if ((r.actions || []).some(function (a) { return a.type === 'navigate' || a.type === 'perform' || a.type === 'go'; })) return r;
    var L0 = st().list, id = L0 && L0.ids && L0.ids[0];
    if (!id) return r;
    if (L0.kind === 'vendor' && V(id)) r.actions = (r.actions || []).concat([{ type: 'navigate', route: 'vendor', params: { slug: id } }]);
    else if (L0.kind === 'listing' && L(id)) r.actions = (pg && isOn(pg, 'compound', { slug: L(id).compound_slug }) ? [] : [{ type: 'navigate', route: 'compound', params: { slug: L(id).compound_slug } }]).concat([{ type: 'walkTo', target: 'listing:' + id }, { type: 'highlight', target: 'listing:' + id }]);
    return r;
  }
  // before the shopping handlers: UI verbs that can't mean anything else (and must not trigger a shopping side effect)
  var SENSITIVE = /\b(accept|decline|reject|cancel|send|submit|check ?out|pay|place( the| my)? order|buy|confirm|attest|delete|remove|clear)\b/;
  function preCommand(raw, t, pg) {
    var cmd = agentCmd(raw); if (!cmd) return null;
    if (/^(type|scroll|back|forward|point)$/.test(cmd.kind)) return performReply(cmd);
    if (cmd.kind === 'stop') return performReply(cmd);
    // a click is claimed early only when the visitor leads with the verb ("click Apex", "tap the bid list button")
    if (cmd.kind === 'click' && cmd.target && /^(click|tap|press|hit|select|choose|push)\b/.test(bare(t)) && !SENSITIVE.test(String(cmd.target).toLowerCase()) && onPage(cmd.target)) return performReply(cmd);
    if (cmd.kind === 'follow') return hToggle('come here', pg);
    if (cmd.kind === 'stay') return hToggle('stay', pg);
    if (cmd.kind === 'hide') return hToggle('hide', pg);
    if (cmd.kind === 'where') return performReply(cmd);
    return null;
  }

  // ================================================================== ROUND 3: the client's bidding rules
  // Vendors make their own offer (a lower price, a % off, free shipping, or beating the lowest listing), always at or
  // under their listed prices, within 24 hours. The buyer never names a price. Any offer can be accepted the moment it
  // lands; the others hear only "won by another vendor". Decline = that vendor may send one better offer. Nobody won in
  // 24 hours: buy it at full price (into the cart) or send it out again. Live bids shows the winning vendor, the items,
  // the total and the savings, never the buyer. Luca sends a cart out only after a yes, points at the demo's
  // "Skip ahead 24 hours" (the visitor's tap), and never accepts, declines unasked, orders or attests.
  var DAY_MS = 24 * 3600e3;
  function cartItems() {
    var acc = {}, order = [];
    GG().cart.items().forEach(function (it) { var k = it.listing.compound + '|' + it.listing.size; if (!acc[k]) { acc[k] = { compound: it.listing.compound, size: it.listing.size, qty: 0 }; order.push(k); } acc[k].qty += it.qty; });
    return order.map(function (k) { return acc[k]; });
  }
  function cartSig() { return listSig(cartItems()); }
  function latestReq(status) { var all = GG().bids.all().filter(function (r) { return !status || r.status === status; }); return all.length ? all[all.length - 1] : null; }
  function offerLabel(b) { return (b && b.offer && b.offer.label) || 'Lower price'; }
  // the label plus ", beats the lowest listed price" when true, said once (the engine's label may already say it)
  function offerTag(b) { var l = offerLabel(b); return l + (b && b.beatsLowest && !/lowest listed price/i.test(l) ? ', beats the lowest listed price' : ''); }
  // the cart's blocker when no single vendor stocks all of it: the item whose removal lets the most vendors bid
  function cartBlocker(items) {
    var best = null;
    items.forEach(function (it, i) {
      var rest = items.filter(function (x, j) { return j !== i; }); if (!rest.length) return;
      var n = okCount(rest); if (n && (!best || n > best.n)) best = { item: it, n: n };
    });
    return best;
  }
  // "can I offer $100?", "make them do 200", "I'll pay 150": the buyer never names a price
  var NAME_PRICE = /\b(can|could|may|should) (i|we) (offer|bid|propose|counter( ?offer)?( with)?|put in|suggest|name|set|choose|pick)\b[^?.!]{0,24}(\$ ?\d|\b\d+ ?(dollars|bucks|usd)\b|\bmy (own )?price\b|\ba price\b)|\b(make|get|tell|ask|have|let) (them|him|her|the vendors?|vendors?|the sellers?|sellers?|it|[a-z]+ peptides?)\b[^?.!]{0,20}\b(do|go|come down to|drop to|take|accept|sell (it )?for|match|hit)\b[^?.!]{0,12}(\$ ?\d|\b\d{2,6}\b(?= ?(dollars|bucks|usd|total|for (it|all|everything|the lot|the whole (thing|list|cart))|[?.!,]|$)))|\b(offer|bid|counter)( them| him| her| the vendors?| vendors?)? (\$ ?\d+|\d+ ?(dollars|bucks|usd))\b|\b(i'?ll|i will|i'?d|we'?ll|we will|let me) (pay|offer) \$? ?\d+(?! ?(mg|vials?|x|units?|of))|\b(i'?ll|i will|i'?d|we'?ll|we will|let me) (do|give( them)?) \$ ?\d+|\bmy (own )?(price|offer|budget) (of|is|would be) \$ ?\d|\b(name|set|choose|pick) (my|our) own price\b|\bcan i (name|set|choose|pick) (my|the|a) (own )?price\b/;
  function hNoPrice() {
    var open = latestReq('open');
    var tail = open && (open.bids || []).some(function (b) { return b.status === 'open'; }) ? ' To push one lower, decline it for a better offer.' : open ? ' Your request is out: their offers land within 24 hours.' : GG().cart.count() ? ' Want me to send your cart out to bid?' : ' Build a cart and I can send it out to bid.';
    return R({ say: 'You don’t name a price here: vendors make their own offers, at or under their listed prices.' + tail, intent: 'bid:no-price', mood: 'neutral', voice: ['bid.noPrice'],
      html: wrap(p('<b>You never name a price on The Grey.</b> Send your list out and each vendor that stocks all of it makes its own offer within 24 hours: a lower price, a % off, free shipping, or beating the lowest listing.') + p('Offers are always at or under the vendor’s listed prices. Decline one and that vendor can come back once with a better offer.')),
      chips: open ? ['Which bid is best?', 'How much time is left?'] : ['Send my cart out to bid', 'How does bidding work?'] });
  }
  // "send my cart to bid", "bid on my cart": consent first, then Grey.bids.fromCart()
  var CART_BID = /\b(send|put|submit|take|shop|get|throw|push|list)\b[^?.!]{0,16}\b(my |the |this |our )?(whole )?(cart|basket|bag|order)\b[^?.!]{0,12}\b(out )?(to|for|up for|on|into) (a )?(bids?|bidding|auction|vendors)\b|\bbid on (my|the|this|our) (whole )?(cart|basket|order|bag)\b|\b(cart|basket) (out )?(to|for) (a )?(bid|bids|bidding)\b|\bget (me )?(bids|offers|quotes) (on|for) (my|the|this|our) (cart|basket|order)\b|\bsend (it|this) out to bid instead\b/;
  function hCartBid(pg) {
    var g = GG(), items = cartItems();
    if (!items.length) return R({ say: 'Your cart is empty, so there’s nothing to send out yet. Add what you need, or build a Bid List, and I’ll send it out to bid.', intent: 'cart:bid-empty', voice: ['cart.empty'], chips: ['Add the cheapest BPC-157 to my cart', 'Put 20 reta 10mg on my Bid List'] });
    if (st().minor) return hMinorLock();
    var m = matchOf(items), n = m.vendors.length;
    if (!n) {
      var bk = cartBlocker(items);
      return R({ say: fit([bk ? 'No single vendor stocks everything in your cart, so it can’t go out as one request. ' + bk.item.compound + ' ' + bk.item.size + ' is the blocker: without it, ' + plural(bk.n, 'vendor') + ' could bid.' : 'No single vendor stocks everything in your cart, so it can’t go out as one request. Check out at listed prices, or split it up.',
          'No single vendor stocks your whole cart, so it can’t go out to bid as one request.']), mood: 'thinking', intent: 'bid:cart-blocked', voice: ['bid.blocked'],
        html: wrap(p('A request only goes to vendors with an in-stock listing of <b>every</b> item. Nobody stocks all of your cart.') + bidListTable(items) + (bk ? note('Without ' + esc(bk.item.compound + ' ' + bk.item.size) + ', ' + plural(bk.n, 'vendor') + ' could bid on the rest.') : '')),
        actions: lookAt('cart'), chips: ['Take me to checkout', 'Show my cart'] });
    }
    var sig = cartSig(), vials = items.reduce(function (a, i) { return a + (+i.qty || 0); }, 0);
    var what = items.length === 1 ? items[0].qty + ' × ' + items[0].compound + ' ' + items[0].size : plural(items.length, 'item') + ' (' + plural(vials, 'vial') + ')';
    setPending({ type: 'cartBid', sig: sig });
    return R({ say: fit(['Ready to send your cart out to bid: ' + what + ' to the ' + plural(n, 'vendor') + ' that stock all of it. They get 24 hours to make their own offers. Send it?',
        'Ready: your cart goes to ' + plural(n, 'vendor') + ', with 24 hours to make their own offers. Send it?']), mood: 'happy', intent: 'bid:cart-confirm', voice: ['bid.cartQ'],
      html: wrap(p('Nothing has gone out yet. This is the request I’d send, to every vendor with all of it in stock (<b>' + plural(n, 'vendor') + '</b>):') + bidListTable(items) +
        note('Each vendor answers within 24 hours with its own offer, at or under its listed prices. You never name a price. Your cart moves into the request.') +
        btns([btn('Send it out to bid', { type: 'cartBid', sig: sig }, true), askBtn('Not now')])),
      actions: lookAt('checkout.bid'), chips: ['Yes, send it', 'Not now', 'Should I bid or just check out?'] });
  }
  function doCartBid(a, pg) {
    var g = GG(), s = st();
    if (s.minor) return hMinorLock();
    if (a && a.sig && a.sig !== cartSig()) return hCartBid(pg);   // the cart changed since he asked: ask about the new one
    var res = mutating(function () { return g.bids.fromCart(); });
    if (!res.ok) {
      var bl = (res.blocking || []).map(function (b) { return b.item.compound + ' ' + b.item.size; });
      return R({ say: bl.length ? 'It couldn’t go out: no single vendor stocks ' + listJoin(bl) + ' with the rest of your cart.' : (res.error || 'That didn’t go through.'), mood: 'apologetic', intent: 'bid:send-failed', chips: ['Show my cart', 'Take me to checkout'] });
    }
    var req = res.request; s.lastReq = req.id; s.said = {}; s.evt = {}; setPending(null); topic('bid', req.id);
    because('Your cart went to every vendor with all of it in stock: ' + plural(req.matched.length, 'vendor') + '.');
    return R({ say: 'Sent: your cart is out to ' + plural(req.matched.length, 'vendor') + '. They have 24 hours to make their own offers, and I’ll call out each one as it lands.', mood: 'excited', intent: 'bid:cart-sent', voice: ['bid.cartSent'],
      html: wrap(p('Bid request <span class="lb-mono">' + esc(req.id) + '</span> is out to <b>' + plural(req.matched.length, 'vendor') + '</b>. The 24-hour clock is running.') + bidListTable(req.items) +
        note('Accept any offer the moment it lands; the others are told only “won by another vendor”.') + btns([btn('Watch the offers', { type: 'navigate', route: 'bid', params: { id: req.id } }, true)])),
      actions: goAndLook(pg, 'bid', { id: req.id }, 'bid.timer'), chips: ['Any bids yet?', 'How much time is left?', 'Which bid is best?'] });
  }
  // "should I bid or just check out?": an honest answer from the cart
  var BID_OR_BUY = /\b(should|do|would|can) (i|we)\b[^?.!]{0,25}\b(bid|send (it |this |my cart )?(out )?to bid|bidding|auction)\b[^?.!]{0,25}\b(or|vs|versus|instead of)\b[^?.!]{0,25}\b(check ?out|buy|pay|order)\w*|\b(bid|bidding) or (just )?(check ?out|buy|pay)\b|\b(check ?out|buy (it )?now|pay now) or (bid|send (it )?(out )?to bid)\b|\bis (it|bidding) worth (it|bidding|sending)\b|\bworth (sending|putting) (it|this|my cart|my order) (out )?to bid\b|\bshould i (send|put) (it|this|my cart|my order) (out )?to bid\b/;
  function hBidOrBuy(pg) {
    var items = cartItems();
    if (!items.length) return R({ say: 'Bidding pays when several vendors stock your whole list: they compete with their own offers within 24 hours. Need it now, or only one vendor has it? Just check out.', intent: 'bid:or-buy', voice: ['bid.orBuy'], chips: ['How does bidding work?', 'Add the cheapest BPC-157 to my cart'] });
    var m = matchOf(items), ok = m.vendors.filter(function (x) { return !x.belowFloor; }), n = ok.length || m.vendors.length, total = GG().cart.total();
    var say;
    if (!m.vendors.length) say = 'Just check out: no single vendor stocks your whole cart, so it can’t go out to bid as one request.';
    else if (n >= 3) say = 'I’d bid: ' + plural(n, 'vendor') + ' stock all of it, so offers should come in under the ' + money(total) + ' you’d pay at listed prices. The trade-off is up to 24 hours. Need it now? Check out.';
    else say = 'Only ' + plural(n, 'vendor') + ' stock' + (n === 1 ? 's' : '') + ' all of it, so there’s little competition. Checking out is simpler; a bid still can’t cost more than listed prices, but takes up to 24 hours.';
    return R({ say: fit([say]), intent: 'bid:or-buy', voice: ['bid.orBuy'],
      html: wrap(p(esc(say)) + btns([m.vendors.length ? btn('Send my cart out to bid', { type: 'cartBidAsk' }, n >= 3) : '', btn('Take me to checkout', { type: 'navigate', route: 'checkout' }, !(n >= 3))])),
      actions: lookAt(m.vendors.length && n >= 3 ? 'checkout.bid' : 'checkout.buy'), chips: m.vendors.length ? ['Send my cart out to bid', 'Take me to checkout'] : ['Take me to checkout', 'Show my cart'] });
  }
  // "how long do vendors have", "time left on my bid"
  var TIME_Q = /\bhow (much|long) (time|longer)\b[^?.!]{0,30}\b(left|remaining|to go|have|got)\b|\btime (left|remaining)\b|\bhow long (do|does|will|have) (the )?(vendors?|sellers?|they)\b[^?.!]{0,16}\b(have|get|got|take|to (answer|respond|bid|reply|make|offer))\b|\bwhen (does|will|do) (my |the )?(bids?|requests?|auctions?|window|offers?)\b[^?.!]{0,6}\b(close|end|expire|run out|time out)\b|\bhow long (do|does|will) (bids?|bidding|requests?|offers?|the bid|my bid|the request|my request) (take|last|stay open|run)\b|\bhow long (until|till|before|is left)\b[^?.!]{0,30}\b(bid|request|window|offers?|auction|closes?|ends?|expires?)\b|\bwhen (will|do) (the )?(bids?|offers?|quotes?) (come|arrive|land|come in)\b|\b(bids?|requests?|offers?) (expire|close|time out)\b|\buntil (my |the )?(bid|request|offer)s? (expires?|closes?)\b|\bhow long do (i|we) (have to|get to) (wait|decide)\b/;
  function hBidTime(pg) {
    var g = GG(), pr = pageReq(pg), open = pr && pr.status === 'open' ? pr : latestReq('open');
    if (open) {
      var left = g.bids.timeLeft(open), inN = g.bids.responded(open);
      return R({ say: 'Vendors get 24 hours. ' + open.id + ' has ' + F().left(left) + ' left, with ' + inN + ' of ' + open.matched.length + ' offers in. You can accept any of them before then.', intent: 'bid:time-left', voice: ['bid.timeLeft'],
        html: wrap(p('Request <span class="lb-mono">' + esc(open.id) + '</span>: <b>' + esc(F().left(left)) + '</b> left of the 24-hour window, ' + inN + ' of ' + open.matched.length + ' vendors have answered.') + note('You can accept any offer the moment it lands. If nobody wins in 24 hours, you can buy it at full price or send it out again.')),
        actions: isOn(pg, 'bid', { id: open.id }) ? lookAt('bid.timer') : goAndLook(pg, 'bid', { id: open.id }, 'bid.timer'), chips: ['Which bid is best?', 'What if nobody bids?'] });
    }
    var ex = latestReq('expired');
    if (ex && !ex.resubmittedAs && !ex.fallback) return hExpiredChoices(ex, pg, 'The 24 hours on ' + ex.id + ' are up. Buy it at full price, or send it out again for a fresh 24 hours?');
    return R({ say: 'Vendors get 24 hours to make their offers. In this demo they answer within seconds, and you can accept any offer the moment it lands.', intent: 'kb:bid-timing', voice: ['bid.window'],
      html: wrap(p('<b>24 hours.</b> Every vendor that stocks your whole list gets 24 hours to answer with its own offer.') + p('Accept any offer as soon as it lands; the others are told only “won by another vendor”. If nobody wins in 24 hours, buy it at full price or send it out again.')),
      chips: ['How does bidding work?', 'Send my cart out to bid'] });
  }
  // "what if nobody bids?"
  var NOBODY = /\bwhat (if|happens if|happens when|then if)\b[^?.!]{0,30}\b(nobody|no one|no vendors?|none of (them|the vendors)|vendors? (don'?t|do not|never|won'?t))\b[^?.!]{0,20}\b(bids?|answers?|responds?|offers?|reply|replies|wins?|accept\w*)\b|\bwhat (if|happens if|happens when) (the )?(24 hours?|time|window|bid|request|clock)\b[^?.!]{0,15}\b(runs? out|is up|are up|expires?|ends?|closes?)\b|\bwhat (if|happens if) i don'?t (accept|pick|choose) (any|one|anything)\b|\bnobody (bid|bids|answered|responded|offered|won)\b/;
  function hNobody(pg) {
    var ex = latestReq('expired');
    if (ex && !ex.resubmittedAs && !ex.fallback) return hExpiredChoices(ex, pg, 'That’s where ' + ex.id + ' is: the 24 hours are up. Buy it at full price, or send it out again?');
    return R({ say: 'If 24 hours pass with no winner, the request comes back to you: buy it at full price, or send it out again for a fresh 24 hours. Nothing is charged until you accept.', intent: 'kb:bid-expire', voice: ['bid.nobody'],
      html: wrap(p('<b>Nobody wins in 24 hours?</b> The request comes back to you with two choices:') + '<ul class="lb-list"><li><b>Buy it at full price</b>: the list goes into your cart at listed prices, from the best-value vendor that stocks all of it</li><li><b>Send it out again</b>: same list, same vendors, a fresh 24 hours</li></ul>' + note('Nothing is charged and nothing ships until you accept an offer or check out yourself.')),
      chips: ['How much time is left?', 'How does bidding work?'] });
  }
  function hExpiredChoices(req, pg, say) {
    var acts = isOn(pg, 'bid', { id: req.id }) ? lookAt('bid.buyfull') : goAndLook(pg, 'bid', { id: req.id }, 'bid.buyfull');
    return R({ say: say, intent: 'bid:expired', mood: 'thinking', voice: ['bid.expired'],
      html: wrap(p(esc(say)) + btns([btn('Buy it at full price', { type: 'bidBuyFull', id: req.id }, true), btn('Send it out again', { type: 'bidResubmit', id: req.id })])),
      actions: acts, chips: ['Buy it at full price', 'Send it out again'] });
  }
  var BUY_FULL = /\b(buy|get|order|purchase|take|grab)\b[^?.!]{0,20}\b(at|for) (the )?(full|list|listed|regular|normal|sticker) prices?\b|\bbuy at list\b|\bfull price (it is|then|please|is fine|now|anyway)\b|^full price[\s.!]*$/;
  var BUY_BARE = /^(ok |okay |fine |then |just |let'?s )*(buy|get|order) (it|them|everything|the list|my list|that)( now)?( then| instead| anyway)?[\s.!]*$/;
  var RESUBMIT = /\b(send|put|submit)\b[^?.!]{0,16}\b(again|back out|once more|another time)\b|\bre-?submit\b|\bre-?send\b|\b(bid|try) (it |that |this )?again\b|\bretry (the |my )?(bid|request)\b|\b(another|a fresh|a new) 24 hours\b/;
  function expiredReq(pg) { var pr = pageReq(pg); if (pr && pr.status !== 'open' && pr.status !== 'accepted') return pr; var ex = latestReq('expired'); return ex; }
  function hBuyFull(pg, id, force) {
    var g = GG(), req = id ? g.bids.get(id) : expiredReq(pg), open = latestReq('open');
    if (!req && open && force) req = open;
    if (!req && open) return R({ say: open.id + ' is still open, with ' + F().left(g.bids.timeLeft(open)) + ' left. Offers can only come in at or under listed prices, so it’s worth waiting. Still want it at full price? Say “buy it at full price now”.', intent: 'bid:buy-full-open', voice: ['bid.wait'], chips: ['Which bid is best?', 'How much time is left?'] });
    if (!req) return R({ say: 'There’s no expired request to buy at full price. You can add anything to your cart at listed prices from a compound page.', intent: 'bid:buy-full-none', voice: ['gen.none'], chips: ['Add the cheapest BPC-157 to my cart', 'How does bidding work?'] });
    if (st().minor) return hMinorLock();
    var res = mutating(function () { return g.bids.buyAtList(req.id); });
    if (!res.ok) return R({ say: res.error || 'That didn’t go through.', mood: 'apologetic', intent: 'bid:buy-full-failed', voice: ['gen.sorry'] });
    return R({ say: 'Done: ' + req.id + '’s list is in your cart at listed prices from ' + shortName(res.vendor) + ', ' + money(res.total) + ' before shipping. Checking out is yours when you’re ready.', intent: 'bid:buy-full', mood: 'happy', voice: ['bid.buyFull'],
      html: wrap(p('Your cart now has <b>' + esc(req.id) + '</b>’s list from <b>' + esc(res.vendor.name) + '</b> at listed prices: <b>' + money(res.total) + '</b> before shipping.') + note('Nothing is ordered yet: checkout and the research-use attestation are yours.') + btns([btn('Take me to checkout', { type: 'navigate', route: 'checkout' }, true)])),
      actions: [{ type: 'openCart' }], chips: ['Take me to checkout', 'Show my cart'] });
  }
  function hResubmit(pg, id) {
    var g = GG(), req = id ? g.bids.get(id) : expiredReq(pg);
    if (!req) return null;
    if (req.resubmittedAs) return R({ say: 'Already done: ' + req.id + ' went out again as ' + req.resubmittedAs + '.', intent: 'bid:resubmit-done', voice: ['bid.resent'], actions: goAndLook(pg, 'bid', { id: req.resubmittedAs }, 'bid.timer'), chips: ['How much time is left?', 'Any bids yet?'] });
    if (st().minor) return hMinorLock();
    var res = mutating(function () { return g.bids.resubmit(req.id); });
    if (!res.ok) return R({ say: res.error || 'That didn’t go through.', mood: 'apologetic', intent: 'bid:send-failed', voice: ['gen.sorry'] });
    var nq = res.request; st().lastReq = nq.id; topic('bid', nq.id);
    return R({ say: 'Sent again as ' + nq.id + ': same list, the same ' + plural(nq.matched.length, 'vendor') + ', a fresh 24 hours. I’ll call out each offer.', intent: 'bid:resubmit', mood: 'excited', voice: ['bid.resent'],
      actions: goAndLook(pg, 'bid', { id: nq.id }, 'bid.timer'), chips: ['Any bids yet?', 'How much time is left?'] });
  }
  // "skip ahead 24 hours": the demo control is the visitor's tap
  var SKIP24 = /\b(skip|fast.?forward|jump|move|zoom|go)\b[^?.!]{0,12}\b(ahead|forward|past)?\b[^?.!]{0,8}\b(24|twenty.?four) ?(hours?|h|hrs)\b|\bskip (ahead|the wait|the clock|to the end)\b|\bfast.?forward\b|\b(expire|end|close) (it|my (bid|request)|the (bid|request|window|auction)) (now|early)\b|\bend the (bid|auction|request|window) now\b/;
  function hSkip(pg) {
    var open = pageReq(pg) && pageReq(pg).status === 'open' ? pageReq(pg) : latestReq('open');
    if (!open) return R({ say: 'Skipping ahead only works on an open bid request, and there isn’t one right now. Send something out to bid first.', intent: 'bid:skip-none', voice: ['bid.none'], chips: ['Send my cart out to bid', 'How does bidding work?'] });
    return R({ say: 'That’s a demo control, so it’s yours to tap: “Skip ahead 24 hours” on the bid room ends the window as if a day had passed. I’ve pointed at it.', intent: 'bid:skip-yours', mood: 'neutral', voice: ['agent.yours'],
      actions: isOn(pg, 'bid', { id: open.id }) ? [{ type: 'walkTo', target: 'bid.skip24' }, { type: 'point', target: 'bid.skip24' }] : [{ type: 'navigate', route: 'bid', params: { id: open.id } }, { type: 'walkTo', target: 'bid.skip24' }, { type: 'point', target: 'bid.skip24' }],
      chips: ['What if nobody bids?', 'How much time is left?'] });
  }
  // Live bids (Grey.wins): who wins most, what people save, the latest wins
  var WINS_TOP = /\bwho('?s| is)? (winning|won|wins|takes?|took) (the )?most\b|\b(which|what) vendors? (wins?|won|is winning|has won|takes?) (the )?most\b|\bmost (bids|wins|requests) (won)?\b|\btop (winner|winning vendor|bid winner)s?\b|\bwho wins (bids|most)\b/;
  var WINS_SAVE = /\bhow much (do|did|does|can|could|will|would) (people|buyers|others|users|folks|everyone|anyone|i|we|you)\b[^?.!]{0,14}\bsave\b|\b(average|typical|usual) (savings?|discounts?)\b|\bwhat('?s| is| are) (the )?(average |typical |usual )?savings?\b|\bhow much (is|are|gets?) (saved|the savings)\b|\bbiggest savings?\b|\bsave (by|with|from) bidding\b/;
  function winStats() { try { return GG().wins.stats(DAY_MS); } catch (e) { return null; } }
  function winFeed(n) { try { return GG().wins.feed({ limit: n || 6 }); } catch (e) { return []; } }
  function winItems(w) { var it = w.items || []; return it.length ? it[0].qty + ' × ' + it[0].compound + ' ' + it[0].size + (it.length > 1 ? ' + ' + (it.length - 1) + ' more' : '') : ''; }
  function winsTable(list) {
    return table(['Won by', 'Items', 'Total'], list.map(function (w) { return [esc(w.vendorName) + sub(esc(F().ago ? F().ago(w.at) : '') + (w.offer ? ' · ' + esc(w.offer.label) : '')), esc(winItems(w)), money(w.total) + sub('saved ' + (w.savedPct || 0) + '%')]; }), [2]);
  }
  function hWinsTop(pg) {
    var s0 = winStats();
    if (!s0 || !s0.count || !s0.topVendor) return R({ say: 'No bids have been won in the last 24 hours yet. Live bids fills up as requests close.', intent: 'intel:wins-none', voice: ['gen.none'] });
    return R({ say: 'Most wins in the last 24 hours: ' + shortName(s0.topVendor.name) + ', with ' + s0.topVendor.count + ' of ' + s0.count + '. Buyers saved ' + s0.avgPct + '% on average.', intent: 'intel:wins-top', voice: ['intel.wins'],
      html: wrap(p('<b>' + esc(s0.topVendor.name) + '</b> won the most bids in the last 24 hours: ' + s0.topVendor.count + ' of ' + s0.count + '.') + winsTable(winFeed(5)) + note('Live bids shows the winning vendor, the items, the total and the savings. Never the buyer.')),
      actions: isOn(pg, 'bids-won') ? lookAt('winsstats') : [], chips: ['How much do people save?', 'Show me live bids'] });
  }
  function hWinsSave(pg) {
    var s0 = winStats();
    if (!s0 || !s0.count) return R({ say: 'No bids have been won in the last 24 hours yet, so there’s nothing to average.', intent: 'intel:wins-none', voice: ['gen.none'] });
    return R({ say: 'In the last 24 hours, ' + s0.count + ' bids were won and buyers saved ' + money(s0.saved) + ' in all: ' + s0.avgPct + '% on average, up to ' + s0.bestPct + '%, against the winning vendor’s own listed prices.', intent: 'intel:wins-savings', voice: ['intel.wins'],
      html: wrap(table(['Last 24 hours', ''], [['Bids won', String(s0.count)], ['Saved in all', money(s0.saved)], ['Average saving', s0.avgPct + '%'], ['Best saving', s0.bestPct + '%'], ['Offers per request', String(s0.avgBids)]], [1]) + note('Savings are against the winning vendor’s own listed prices. The buyer is never shown.')),
      actions: isOn(pg, 'bids-won') ? lookAt('winsstats') : [], chips: ['Who’s winning the most bids?', 'Show me live bids', 'Send my cart out to bid'] });
  }
  // "what do vendors see?", "vendor desk": the Vendor desk
  var DESK_NAV = /\bvendor ?desk\b|\bwhat (do |does |will |would )?(the )?(vendors?|sellers?|suppliers?) see\b|\b(vendor|seller|supplier)('?s)? (side|view|inbox|dashboard)\b|\bsee it (as|like) a vendor\b|\bthe other side\b/;
  function hDeskNav(pg) {
    var here = isOn(pg, 'vendor-desk');
    return R({ say: (here ? 'This is the Vendor desk. ' : 'Here’s the Vendor desk. ') + 'Vendors see your list, the quantities and how many vendors it went to, never who you are, and get 24 hours to send an offer under their listed prices.', intent: 'nav:vendor-desk', voice: ['nav.vendorDesk'],
      html: wrap(p('<b>The Vendor desk</b> is what a vendor sees when buyers send bid requests.') + '<ul class="lb-list"><li>The list, the quantities and how many vendors it went to; <b>never the buyer</b></li><li>24 hours to answer with an offer at or under their own listed prices</li><li>“Won by another vendor” when someone else wins, never who</li></ul>'),
      actions: here ? lookAt('desk.inbox') : [{ type: 'navigate', route: 'vendor-desk', params: {} }], chips: ['我还有多少时间？', 'How do I make an offer?', 'Show me live bids'] });
  }
  // "let me answer as a vendor": hand one invited vendor of the visitor's open request to the desk (Grey.desk.answer)
  var ANSWER_AS = /\b(answer|respond|reply|bid|make (an |the )?offer|quote)\b[^?.!]{0,24}\bas (a |the |one )?(vendor|seller|supplier)\b|\b(play|be|act as) (the |a )?(vendor|seller|supplier)\b|\bswitch (sides|to the vendor side)\b/;
  function hAnswerAs(pg) {
    var g = GG(), pr = pageReq(pg), open = pr && pr.status === 'open' ? pr : latestReq('open');
    if (!open || !g.desk || typeof g.desk.answer !== 'function') return hDeskNav(pg);
    var res = mutating(function () { return g.desk.answer(open.id); });
    if (!res || !res.ok) return R({ say: 'Every vendor on ' + open.id + ' has already answered, so there’s no one left to play. Here’s the Vendor desk anyway.', intent: 'nav:vendor-desk', voice: ['nav.vendorDesk'], actions: [{ type: 'navigate', route: 'vendor-desk', params: {} }] });
    var v = V(res.vendor);
    return R({ say: 'You’re now ' + (v ? v.name : 'one of the vendors') + ' on ' + open.id + '. On the Vendor desk, pick a total, a % off or free shipping under the listed prices. Sending the offer is your tap.', intent: 'nav:vendor-desk', mood: 'happy', voice: ['nav.vendorDesk'],
      actions: [{ type: 'navigate', route: 'vendor-desk', params: {} }, { type: 'walkTo', target: 'desk.offer' }, { type: 'highlight', target: 'desk.offer' }], chips: ['How do I make an offer?', '我还有多少时间？'] });
  }
  var LIVE_NAV = /\blive (bids?|board|feed|wins)\b|\b(bid|wins) feed\b|\brecent wins\b|\bthe board\b/;
  function r3(raw, t, e, pg) {
    var asking = asking0(t);
    if (NAME_PRICE.test(t)) return hNoPrice();
    if (BID_OR_BUY.test(t)) return hBidOrBuy(pg);
    if (CART_BID.test(t) && !/\b(how|what|why)\b/.test(t)) return hCartBid(pg);
    if (SKIP24.test(t)) return hSkip(pg);
    if (NOBODY.test(t)) return hNobody(pg);
    if (TIME_Q.test(t) && !/\b(ship\w*|deliver\w*|arriv\w*|approv\w*|ticket|support|refund)\b/.test(t)) return hBidTime(pg);
    if (BUY_FULL.test(t) && !/^(what|how|why|is|are|does|do)\b|\bis (this|that|it) the\b/.test(t)) return hBuyFull(pg, '', /\b(now|anyway)\b/.test(t));
    if (BUY_BARE.test(t) && pg.route === 'bid' && pageReq(pg) && pageReq(pg).status === 'expired') return hBuyFull(pg);
    if (RESUBMIT.test(t) && !asking && expiredReq(pg)) { var rs = hResubmit(pg); if (rs) return rs; }
    if (WINS_TOP.test(t)) return hWinsTop(pg);
    if (WINS_SAVE.test(t)) return hWinsSave(pg);
    if (ANSWER_AS.test(t) && !asking) return hAnswerAs(pg);
    if (DESK_NAV.test(t) && !/\b(bids?|prices?|offers?) (private|secret)\b/.test(t)) return hDeskNav(pg);
    if (LIVE_NAV.test(t) && !/\bmy (live )?bids\b/.test(t)) { var lr = hNav(NAV.filter(function (x) { return x.route === 'bids-won'; })[0], e, pg); var ls = winStats(); if (ls && ls.count && lr.say && lr.say.length < 110) { lr.say += ' ' + ls.count + ' won in the last 24 hours, ' + ls.avgPct + '% saved on average.'; lr.html = wrap(p(esc(lr.say)) + note('The winning vendor, the items, the total and the savings. Never the buyer.')); } return lr; }
    return null;
  }

  // ---------------------------------------------------------------- the Vendor desk, in Mandarin or English
  // On #/vendor-desk Luca works for the vendor. Language: the desk's own (localStorage grey.v1.desk.lang, 'zh' by
  // default; event desk:lang), or Chinese whenever the question is in Chinese. Every Mandarin reply carries an English
  // gloss (r.gloss) the shells show under the bubble, and the html shows it under the text. Voice ids are explicit:
  // desk.* (Mandarin, site/luca/voice/lines/desk.json) and vdesk.* (English, brain.json). Luca never sends an offer
  // for the vendor: making an offer is the vendor's tap.
  var CJK = /[\u3400-\u9fff]/;
  var VDESK = {   // desk.json: Mandarin, both Lucas
    'desk.greet': '您好，我是Luca，您的专属助理。新询价、待发货订单、问题升级和物流跟踪，我都会第一时间通知您。',
    'desk.newReq': '有新的询价，请在二十四小时内报价。',
    'desk.better': '买家希望您给出更优惠的报价，您还有一次机会。',
    'desk.won': '恭喜，您中标了！请在四十八小时内发货。',
    'desk.lost': '这笔询价已由其他供应商赢得。',
    'desk.twoHours': '有一笔询价还剩不到两小时，请尽快报价。',
    'desk.offerHow': '选择一笔询价，填写报价后点击“发送报价”即可。',
    'desk.timeLeft': '这是您的剩余时间。',
    'desk.didWin': '这是您的中标情况。',
    'desk.whatsNew': '这是您的最新动态。',
    'desk.toShip': '这是您的待发货订单。',
    'desk.tracking': '在已中标的订单中填写运单号，买家就能跟踪物流。',
    'desk.escalate': '已为您创建工单，支持团队会尽快回复。',
    'desk.langZh': '好的，接下来我用中文为您服务。',
    'desk.help': '我可以帮您了解如何报价、剩余时间、中标结果、待发货订单和物流跟踪。',
    'desk.none': '目前没有需要您处理的询价。',
    'desk.toDesk': '中文服务在供应商工作台提供，我带您过去。'
  };
  var VDESK_EN = {   // brain.json (the VOICE table): the same desk lines in English
    'vdesk.greet': 'I’m Luca, your assistant. I’ll flag new bids, orders to ship, escalations and tracking as they happen.',
    'vdesk.newReq': 'New request: send your offer within a day.',
    'vdesk.better': 'The buyer asked for a better offer. You get one more try.',
    'vdesk.won': 'You won! Please ship within two days.',
    'vdesk.lost': 'That one was won by another vendor.',
    'vdesk.twoHours': 'Under two hours left on a request. Send your offer soon.',
    'vdesk.offerHow': 'Pick a request, fill in your offer and tap Send offer.',
    'vdesk.timeLeft': 'Here’s the time left on your requests.',
    'vdesk.didWin': 'Here’s how your offers did.',
    'vdesk.whatsNew': 'Here’s what’s new.',
    'vdesk.toShip': 'Here are your orders to ship.',
    'vdesk.tracking': 'Add the tracking number on a won order and the buyer can follow it.',
    'vdesk.escalate': 'Ticket open. Support will get back to you soon.',
    'vdesk.langEn': 'Okay, English from here.',
    'vdesk.help': 'I can help with offers, time left, wins, orders to ship and tracking.',
    'vdesk.none': 'Nothing is waiting on you right now.'
  };
  function deskLang() { var l = null; try { l = GG().store.get('desk.lang', null); } catch (e) { l = null; } return l === 'en' ? 'en' : 'zh'; }
  function setDeskLang(l) { mutating(function () { try { GG().store.set('desk.lang', l); GG().emit('desk:lang', { lang: l, from: 'luca' }); } catch (e) { /* no core */ } }); }
  function deskSlug() { try { return GG().desk.vendor(); } catch (e) { return ''; } }
  function deskSelect(id) { if (!id) return; mutating(function () { try { GG().emit('desk:select', { id: id, from: 'luca' }); } catch (e) { /* no core */ } }); }
  function deskInbox() { try { return GG().desk.inbox(); } catch (e) { return []; } }
  function zhLeft(ms) { ms = Math.max(0, ms || 0); var h = Math.floor(ms / 3600e3), m = Math.floor(ms % 3600e3 / 60e3); return h ? h + '小时' + (m ? m + '分钟' : '') : m ? m + '分钟' : '不到1分钟'; }
  function zhItems(inv) { var it = inv.items || []; return it.length ? it[0].compound + ' ' + it[0].size + ' × ' + it[0].qty + (it.length > 1 ? ' 等' + it.length + '项' : '') : ''; }
  function enItems(inv) { var it = inv.items || []; return it.length ? it[0].qty + ' × ' + it[0].compound + ' ' + it[0].size + (it.length > 1 ? ' + ' + (it.length - 1) + ' more' : '') : ''; }
  var DESK_CHIPS = { zh: ['我还有多少时间？', '我中标了吗？', '怎么报价？', '有什么新消息？', '待发货订单', '切换到英文'], en: ['How much time is left?', 'Did I win?', 'How do I make an offer?', 'What’s new?', 'Orders to ship', 'Switch to 中文'] };
  // a desk reply: zh with an English gloss line, or en
  function DR(lang, zh, en, o) {
    o = o || {};
    var zhMode = lang === 'zh';
    var r = R({ say: zhMode ? zh : en, intent: o.intent || 'desk:reply', mood: o.mood || 'neutral', voice: zhMode ? o.zv : o.ev,
      html: wrap(p(esc(zhMode ? zh : en)) + (zhMode ? '<p class="lb-gloss" lang="en">' + esc(en) + '</p>' : '') + (o.more || ''), 'lb--desk'),
      actions: o.actions || [], chips: o.chips || DESK_CHIPS[zhMode ? 'zh' : 'en'] });
    if (zhMode) { r.gloss = clip(en, 240); r.lang = 'zh'; } else r.lang = 'en';
    return r;
  }
  function deskGreet(ctx, lang) {
    injectCss();
    lang = lang || deskLang();
    var v = V(deskSlug()), st0 = null; try { st0 = GG().desk.stats(); } catch (e) { st0 = null; }
    var zh = VDESK['desk.greet'], en = VDESK_EN['vdesk.greet'];
    var zh2 = st0 ? '您现在以 ' + (v ? v.name : '') + ' 的身份查看：' + st0.open + ' 个待报价询价，' + st0.won + ' 个已中标。' : '';
    var en2 = st0 ? 'You’re acting as ' + (v ? v.name : 'a vendor') + ': ' + st0.open + ' requests to answer, ' + st0.won + ' won.' : '';
    return DR(lang, zh + (zh2 ? ' ' + zh2 : ''), en + (en2 ? ' ' + en2 : ''), { intent: 'desk:greet', mood: 'happy', zv: ['desk.greet'], ev: ['vdesk.greet'], actions: lookAt('desk.inbox') });
  }
  var D_EN = /\b(switch|change|go|speak|talk|reply|answer|use|back)\b[^?.!]{0,12}\b(to |in )?english\b|^english[\s.!]*$|切换.{0,3}英文|(说|用|换成?)英(文|语)|英文模式/;
  var D_ZH = /\b(switch|change|go|speak|talk|reply|answer|use|back)\b[^?.!]{0,12}\b(to |in )?(chinese|mandarin)\b|\b(switch|change|go|speak|talk|reply|answer|use|back)\b[^?.!]{0,12}中文|^(chinese|mandarin|中文)[\s.!]*$|切换.{0,3}中文|(说|用|换成?)(中文|汉语|普通话)|中文模式/;
  var D_OFFER = /怎么(报价|出价|提交报价|发报价)|如何(报价|出价)|报价(要)?(怎么|如何)|在哪(里)?报价|\bhow (do|can|should) (i|we) (make|send|submit|place|put in) (an |my |our |a )?(offer|bid|quote)\b|\bhow (do|does) (offering|bidding|quoting|an offer) work\b|\bwhere do i (offer|bid|quote)\b/;
  var D_TIME = /还(有|剩)?多(少|长)时间|剩(余|下)?(多少)?时间|还剩多久|多久(截止|结束|到期)|什么时候(截止|结束|到期)|截止时间|\bhow (much|long) (time|longer)\b|\btime (left|remaining)\b|\bhow long (do i have|is left|until|till)\b|\bwhen does (it|this|the request|my request) (close|expire|end)\b/;
  var D_WIN = /(我|我们)?(赢|中标|拿下)了(吗|没有|没)|中标了?(吗|没有)|(中标|报价)结果|结果(怎么样|如何)|赢了几个|\bdid (i|we|my offer|our offer) win\b|\bwho won\b|\bany wins?\b|\bhow did (my|our) offers? do\b|\bdid i get it\b/;
  var D_NEW = /有什么新|新(的)?(询价|消息|动态)|最新(消息|动态|情况)|有新(的)?(询价|消息|订单)吗|有什么(消息|事)|\bwhat['’]?s new\b|\bany(thing)? new\b|\bnew requests?\b|\bany updates?\b|\bwhat did i miss\b|\bwhat['’]?s (waiting|pending)\b/;
  var D_SHIP = /(待|要|需要)发货|发货|发什么货|订单(呢|有哪些)?|\borders? to ship\b|\bwhat (do|should) (i|we) ship\b|\bwon orders\b|\bwhat (orders|needs shipping)\b|\bship(ping)? (list|queue)\b/;
  var D_TRACK = /物流|运单|跟踪|追踪|单号|快递|\btracking\b|\btrack(ing)? (number|it|the order)\b/;
  var D_ESC = /升级|投诉|出问题|有问题|问题|客服|人工|纠纷|帮我反映|\bescalate\b|\b(a |have a |got a |report a )(problem|issue)\b|\bcomplain\w*\b|\btalk to (a person|support|someone)\b|\bsupport\b/;
  var D_HELLO = /^(你好|您好|嗨|在吗|hello|hi|hey)[\s!.？?！。]*$|你是谁|你能做什么|能帮我什么|帮助|\bwhat can you do\b|^help[\s.!?]*$/;
  function hDesk(raw, t, pg) {
    var cjk = CJK.test(raw), onDesk = pg.route === 'vendor-desk';
    if (!onDesk) {
      if (!cjk) return null;
      var r0 = DR('zh', VDESK['desk.toDesk'], 'Mandarin is on the Vendor desk. I’ll take you there.', { intent: 'desk:to-desk', zv: ['desk.toDesk'], actions: [{ type: 'navigate', route: 'vendor-desk', params: {} }] });
      return r0;
    }
    var q = String(raw || '').toLowerCase(), lang = cjk ? 'zh' : deskLang(), g = GG(), inbox = deskInbox(), now = Date.now();
    if (D_EN.test(q)) { setDeskLang('en'); return DR('en', '', VDESK_EN['vdesk.langEn'], { intent: 'desk:lang-en', ev: ['vdesk.langEn'], actions: lookAt('desk.lang') }); }
    if (D_ZH.test(q)) { setDeskLang('zh'); return DR('zh', VDESK['desk.langZh'], 'Okay, Mandarin from here.', { intent: 'desk:lang-zh', zv: ['desk.langZh'], actions: lookAt('desk.lang') }); }
    if (D_OFFER.test(q)) {
      return DR(lang, '选择一笔询价，填写您的报价：总价、折扣百分比或包邮。报价必须低于您的挂牌价，然后点击“发送报价”。报价由您来提交。',
        'Pick a request and fill in your offer: a total, a % off or free shipping. It has to be under your listed prices; then tap Send offer. Sending is yours.',
        { intent: 'desk:offer-how', zv: ['desk.offerHow'], ev: ['vdesk.offerHow'], actions: present('desk.offer') ? lookAt('desk.offer') : lookAt('desk.inbox') });
    }
    if (D_TIME.test(q)) {
      var openI = inbox.filter(function (i) { return (i.status === 'new' || i.status === 'better') && i.expiresAt > now; }).sort(function (a, b) { return a.expiresAt - b.expiresAt; });
      if (!openI.length) return DR(lang, VDESK['desk.none'] + '每个询价从买家发出起有24小时报价时间。', VDESK_EN['vdesk.none'] + ' Each request gives you 24 hours from when the buyer sends it.', { intent: 'desk:time-none', zv: ['desk.none'], ev: ['vdesk.none'] });
      var f0 = openI[0], left = f0.expiresAt - now; deskSelect(f0.id);
      return DR(lang, '最近截止的是 ' + f0.id + '（' + zhItems(f0) + '），还剩' + zhLeft(left) + '。您共有' + openI.length + '笔待报价的询价，每笔有24小时。',
        f0.id + ' (' + enItems(f0) + ') closes first: ' + F().left(left) + ' left. You have ' + plural(openI.length, 'request') + ' to answer, 24 hours each.',
        { intent: 'desk:time-left', zv: ['desk.timeLeft'], ev: ['vdesk.timeLeft'], actions: lookAt('desk.inbox') });
    }
    if (D_WIN.test(q)) {
      var won = inbox.filter(function (i) { return i.status === 'won'; }), lost = inbox.filter(function (i) { return i.status === 'lost'; }), wait = inbox.filter(function (i) { return i.status === 'offered'; });
      var last = won[0];
      return DR(lang, '您已中标' + won.length + '笔，' + lost.length + '笔由其他供应商赢得，' + wait.length + '笔报价正在等买家回复。' + (last ? '已中标的 ' + last.id + ' 请在48小时内发货。' : ''),
        'You’ve won ' + won.length + ', ' + lost.length + ' went to another vendor, and ' + wait.length + ' offer' + (wait.length === 1 ? ' is' : 's are') + ' waiting on the buyer.' + (last ? ' Ship ' + last.id + ' within 48 hours.' : ''),
        { intent: 'desk:did-win', zv: ['desk.didWin'], ev: ['vdesk.didWin'], actions: lookAt('desk.stats') });
    }
    if (D_SHIP.test(q) && !D_TRACK.test(q)) {
      var ship = inbox.filter(function (i) { return i.status === 'won'; });
      if (!ship.length) return DR(lang, '目前没有待发货的订单。中标后，订单会出现在这里，请在48小时内发货。', 'No orders to ship yet. When you win one it shows up here; ship within 48 hours.', { intent: 'desk:ship-none', zv: ['desk.toShip'], ev: ['vdesk.toShip'] });
      return DR(lang, '您有' + ship.length + '笔已中标的订单待发货，请在48小时内发货：' + ship.slice(0, 3).map(function (i) { return i.id + '（' + zhItems(i) + '）'; }).join('，') + '。',
        'You have ' + plural(ship.length, 'won order') + ' to ship within 48 hours: ' + ship.slice(0, 3).map(function (i) { return i.id + ' (' + enItems(i) + ')'; }).join(', ') + '.',
        { intent: 'desk:to-ship', zv: ['desk.toShip'], ev: ['vdesk.toShip'], actions: lookAt('desk.inbox') });
    }
    if (D_TRACK.test(q)) {
      var tr = {}; try { tr = g.store.get('desk.tracking', {}) || {}; } catch (e) { tr = {}; }
      var won2 = inbox.filter(function (i) { return i.status === 'won'; }), withT = won2.filter(function (i) { return tr[i.id]; }).length;
      return DR(lang, VDESK['desk.tracking'] + '已中标' + won2.length + '笔，其中' + withT + '笔已填写运单号。',
        VDESK_EN['vdesk.tracking'] + ' ' + withT + ' of ' + plural(won2.length, 'won order') + ' have tracking.', { intent: 'desk:tracking', zv: ['desk.tracking'], ev: ['vdesk.tracking'], actions: lookAt('desk.inbox') });
    }
    if (D_ESC.test(q)) {
      var v = V(deskSlug());
      var tk = mutating(function () { return g.tickets.create({ topic: 'Vendor desk', summary: String(raw).slice(0, 140), vendor: v ? v.slug : null, priority: 'normal' }); });
      st().ticket = tk.id; st().ticketTurn = st().turn;
      return DR(lang, '已为您创建工单 ' + tk.id + '，支持团队会在24小时内回复。', 'Ticket ' + tk.id + ' is open: support replies within 24 hours.', { intent: 'desk:escalate', mood: 'concerned', zv: ['desk.escalate'], ev: ['vdesk.escalate'] });
    }
    if (D_NEW.test(q)) {
      var nN = inbox.filter(function (i) { return i.status === 'new'; }).length, nB = inbox.filter(function (i) { return i.status === 'better'; }).length, nW = inbox.filter(function (i) { return i.status === 'offered'; }).length, nWon = inbox.filter(function (i) { return i.status === 'won'; }).length;
      return DR(lang, '您有' + nN + '笔新询价，' + nB + '笔买家要求更优报价，' + nW + '笔报价在等买家回复，' + nWon + '笔已中标待发货。',
        'You have ' + plural(nN, 'new request') + ', ' + nB + ' asking for a better offer, ' + nW + ' waiting on the buyer and ' + nWon + ' won to ship.',
        { intent: 'desk:whats-new', zv: ['desk.whatsNew'], ev: ['vdesk.whatsNew'], actions: lookAt('desk.stats') });
    }
    if (D_HELLO.test(q)) return deskGreet(null, lang);
    if (cjk) return DR('zh', VDESK['desk.help'], VDESK_EN['vdesk.help'], { intent: 'desk:help', zv: ['desk.help'], ev: ['vdesk.help'] });
    return null;
  }
  // desk narration (onEvent while the route is vendor-desk)
  function deskEvent(evt, payload, pg) {
    var lang = deskLang(), slug = deskSlug(), s = st(); s.deskSeen = s.deskSeen || {};
    var once = function (k) { if (s.deskSeen[k]) return false; s.deskSeen[k] = Date.now(); return true; };
    if (evt === 'desk:lang') {
      if (recentSelf(3000) || (payload && payload.from === 'luca')) return null;
      var l = payload && payload.lang === 'en' ? 'en' : 'zh';
      return l === 'zh' ? DR('zh', VDESK['desk.langZh'], 'Okay, Mandarin from here.', { intent: 'desk:lang-zh', zv: ['desk.langZh'] }) : DR('en', '', VDESK_EN['vdesk.langEn'], { intent: 'desk:lang-en', ev: ['vdesk.langEn'] });
    }
    if (evt === 'bid:request' && payload && (payload.matched || []).indexOf(slug) >= 0 && once('req:' + payload.id)) {
      return DR(lang, '新询价 ' + payload.id + '：买家发来' + (payload.items || []).length + '项清单（' + zhItems(payload) + '），请在24小时内报价。',
        'New request ' + payload.id + ': ' + enItems(payload) + '. Send your offer within 24 hours.', { intent: 'desk:event-new', mood: 'excited', zv: ['desk.newReq'], ev: ['vdesk.newReq'], actions: lookAt('desk.inbox') });
    }
    if (evt === 'bid:declined' && payload && payload.bid && payload.bid.vendor === slug && !payload.bid.revised && once('better:' + payload.bid.id)) {
      return DR(lang, '买家希望 ' + payload.request.id + ' 有更优惠的报价，您还有一次机会。', 'The buyer asked for a better offer on ' + payload.request.id + '. You get one more try.', { intent: 'desk:event-better', zv: ['desk.better'], ev: ['vdesk.better'], actions: lookAt('desk.offer') });
    }
    var outcome = null, invId = '';
    if (evt === 'desk:change' && payload && payload.invitation && payload.outcome && payload.vendor === slug) { outcome = payload.outcome; invId = payload.invitation.id; }
    if (evt === 'bid:accepted' && payload && payload.request && (payload.request.matched || []).indexOf(slug) >= 0) { outcome = payload.bid && payload.bid.vendor === slug ? 'won' : 'lost'; invId = payload.request.id; }
    if (outcome === 'won' && once('won:' + invId)) return DR(lang, '恭喜，' + invId + ' 中标了！请在48小时内发货。', 'You won ' + invId + '! Please ship within 48 hours.', { intent: 'desk:event-won', mood: 'proud', zv: ['desk.won'], ev: ['vdesk.won'], actions: lookAt('desk.inbox') });
    if (outcome === 'lost' && once('lost:' + invId)) return DR(lang, invId + ' 已由其他供应商赢得。', invId + ' was won by another vendor.', { intent: 'desk:event-lost', zv: ['desk.lost'], ev: ['vdesk.lost'] });
    if (evt === 'desk:tick') {
      var now = Date.now(), soon = deskInbox().filter(function (i) { return (i.status === 'new' || i.status === 'better') && i.expiresAt > now && i.expiresAt - now <= 2 * 3600e3; })[0];
      if (soon && once('2h:' + soon.id)) return DR(lang, soon.id + ' 还剩' + zhLeft(soon.expiresAt - now) + '，不到两小时，请尽快报价。', 'Under two hours left on ' + soon.id + ' (' + F().left(soon.expiresAt - now) + '). Send your offer soon.', { intent: 'desk:event-2h', mood: 'concerned', zv: ['desk.twoHours'], ev: ['vdesk.twoHours'], actions: lookAt('desk.inbox') });
    }
    return null;
  }

  // ================================================================== ROUTER
  var YES =/^(yes|yes please|sure|ok|ok do it|ok go|do it|go|go ahead|send it|send them|please do|sounds good|let'?s do it|let'?s go|absolutely|definitely|of course|why not|confirm|confirmed|y|yes do it|accept it|do that|that one|perfect do it)\b[\s!.,]*(please|luca|thanks|then)?[\s!.,]*$/;
  var NO = /^(no|not now|not yet|no thanks|no thank you|cancel|stop|never ?mind|nvm|don'?t|hold on|wait|later|not really|leave it|skip)\b[\s!.,]*(thanks|luca|for now)?[\s!.,]*$/;
  // "yes, send it", "ok go ahead", "sure, do it": a yes word, then a yes phrase
  var YES_LEAD = /^(yes|yes please|sure|ok|okay|alright|all right|right|great|perfect)[\s,!.]+(?=[a-z])/;
  function isYes(t) { return YES.test(t) || (YES_LEAD.test(t) && YES.test(t.replace(YES_LEAD, ''))); }
  var DEICTIC = /\b(this|that|it|here|these|those|them|they|their|this one|current)\b/;
  var CARTW = /\b(cart|basket|bag|checkout|check out|buy now)\b/;
  var BLW = /\bbid ?list\b|\b(on|to|onto|in) (a|my|the) (list|bid)\b|\bbid (request|on|for)\b|\bquotes?\b|\bget (me )?bids\b|\bout to bid\b/;
  var ASKQ = /^(how|what|why|when|does|do|is|are|can i|could i|should i|will|would i)\b/;
  var YOUQ = /^(can|could|will|would) you\b|^please\b/;
  function asking0(t) { return ASKQ.test(t) && !YOUQ.test(t) && !/^(what|how) about\b/.test(t); }
  function qtyIn(t) {
    var m = /\b(?:make (?:it|that|them|those|the [a-z0-9-]+|[a-z0-9-]+)|change (?:it|that|them|the [a-z0-9-]+) to|set (?:it|that|them|the [a-z0-9-]+) to|bump (?:it|that)?\s*(?:up )?to|up (?:it|that) to|increase (?:it|that)?\s*to|reduce (?:it|that)?\s*to|lower (?:it|that)?\s*to|only|just|instead)\s*(\d{1,4})\b(?!\s*mg)/.exec(t) || /\b(\d{1,4})\s*(?:vials|of (?:them|those|it|that|these|this))\b/.exec(t);
    return m ? +m[1] : null;
  }
  function ents(raw, t, pg) {
    var s = st(), cs = compoundsIn(t), vs = vendorsIn(t, raw), e = { raw: raw, t: t, pg: pg };
    e.cs = cs; e.c = cs[0] || null; e.vs = vs; e.v = vs[0] || null; e.vendors = vs;
    e.size = sizeIn(t); e.items = parseItems(t); e.country = countryIn(t, raw); e.continent = continentIn(t);
    e.budget = budgetIn(t); e.minScore = minScoreIn(t); e.ord = ordinalIn(t); e.order = orderIdIn(raw); e.req = reqIdIn(raw); e.ticket = ticketIdIn(raw); e.qty = qtyIn(t);
    e.pageC = pageCompound(pg); e.pageV = pageVendor(pg); e.deictic = DEICTIC.test(t);
    if (e.items.length === 1 && !e.items[0].qty) { var fw = /\b(a couple( of)?|couple of|a pair of)\b/.test(t) ? 2 : /\b(a few|few)\b/.test(t) ? 3 : 0; if (fw) { e.items[0].qty = fw; e.qty = e.qty || fw; } }
    if (!e.c && e.pageC && (e.deictic || /\b(this (compound|peptide|one|page)|here)\b/.test(t))) { e.c = e.pageC; e.fromPage = true; }
    if (!e.v && /\b(that|the same) (vendor|seller|supplier|one|shop|company|store)\b|\b(they|them|their|theirs|those guys)\b/.test(t) && !/\b(vendors|sellers|suppliers|all of them|any of them|each of them)\b/.test(t)) {
      var mv = memVendor();
      if (mv && (!e.c || /\b(their|that vendor|that seller|from them|at them)\b/.test(t))) { e.v = mv; e.vs = [mv]; e.vendors = [mv]; e.fromMemory = true; }
    }
    if (!e.v && e.pageV && (e.deictic || /\b(this (vendor|seller|supplier|shop|store|page|company)|here|these guys)\b/.test(t)) && !e.c) { e.v = e.pageV; e.vs = [e.v]; e.fromPage = true; }
    e.topicC = C(s.c); e.topicV = V(s.vendor);
    e.go = NAVVERB.test(t);
    return e;
  }
  function memVendor() {
    var s = st(), k = s.list.kind, id = s.list.ids[0];
    if (k === 'listing' && L(id)) return V(L(id).vendor_slug);
    if (k === 'vendor' && V(id)) return V(id);
    if (s.topic === 'vendor' && V(s.vendor)) return V(s.vendor);
    return null;
  }
  function hYesNothing(pg) {
    var g = GG(), s = st(), rq = s.lastReq ? g.bids.get(s.lastReq) : g.bids.latest();
    // a late "yes" after the visitor accepted on the page: say what was accepted (never a second accept)
    if (rq && rq.status === 'accepted' && s.topic === 'bid') return hBidAccept({ t: '', req: rq.id }, pg);
    if (rq && rq.status === 'open') {
      var inN = rq.bids.filter(function (b) { return !b.revised; }).length;
      // a stray "yes" after the board narration: the pick and where to tap, never an accept and never another question
      // ...and a "yes" right after he showed where to accept: where that button is again, briefly
      var yb = s.yoursBid && s.turn - s.yoursBid.turn <= 2 && (rq.bids || []).filter(function (b) { return b.id === s.yoursBid.id && b.status === 'open'; })[0];
      if (yb) return hAcceptYours(rq, yb, pg);
      if (inN >= rq.matched.length && g.bids.best(rq)) return hBidStatus({ t: '', req: rq.id }, pg, true, true);
      return R({ say: 'It’s already out: ' + inN + ' of ' + rq.matched.length + ' offers in on ' + rq.id + '. I’ll call out the rest as they land.', intent: 'pending:none', mood: 'happy', voice: ['bid.wait'], chips: ['Which bid is best?', 'Any bids yet?'] });
    }
    return R({ say: 'Sure. What should I look at next?', intent: 'pending:none', chips: suggestChips(pg) });
  }
  function hAttachOrder(e) {
    var s = st(), g = GG(), tk = g.tickets.all().filter(function (x) { return x.id === s.ticket; })[0];
    if (!tk) return hTrack(e, e.pg);
    var acc = g.bids.all().filter(function (r) { return r.order && r.order.id === e.order; })[0], vb = acc && acc.bids.filter(function (b) { return b.id === acc.acceptedBid; })[0];
    tk.order = e.order; if (vb && !tk.vendor) tk.vendor = vb.vendorName;
    try { g.store.set('tickets', g.tickets.all().slice().reverse()); } catch (x) { /* memory only */ }
    return R({ say: 'Got it: order ' + e.order + ' is on ticket ' + tk.id + (vb ? ' with ' + shortName(vb.vendorName) : '') + '. Support replies ' + tk.eta + '.', intent: 'ticket:order', mood: 'concerned', chips: ['What’s the status of my ticket?', 'Talk to a person'] });
  }
  function priceArgs(e, c) { return { c: c.slug, size: e.size || '', country: e.country && e.country !== '?' ? e.country : /\b(anywhere|worldwide|any country|globally|overall|absolute)\b/.test(e.t) ? '' : pref('country') || '', minScore: e.minScore, budget: e.budget, per: /\b(per|a|each|\/) ?vial\b|\bper bottle\b|\bvial price\b/.test(e.t) || (e.budget && e.budget.per === 'vial') ? 'vial' : 'mg', vendor: e.v ? e.v.slug : '', continent: (!e.country || e.country === '?') && e.continent ? e.continent : '', moq: (function () { var m = /\bmoq (?:of |is |=|<=?\s*|under |below )?(\d{1,3})\b|\bmin(?:imum)? order (?:of )?(\d{1,3})\b/.exec(e.t); return m ? +(m[1] || m[2]) : null; })() }; }

  function answer(raw, ctx) {
    var s = st(), pg = pageOf(ctx), t = normalize(raw), r;
    s.turn++;
    if (s.pending && s.turn - (s.pendingTurn || 0) > 1) s.pending = null;   // an offer only answers the very next message
    if (!t) return R({ say: 'I’m listening. Ask me about a compound, a vendor or your bids.', intent: 'empty', chips: suggestChips(pg) });
    if (/^((ok|okay|yo) )?(luca|luka|lucca)$/.test(t)) return R({ say: 'Yes? What can I find for you?', mood: 'happy', intent: 'small:hello', voice: ['small.hello'], chips: suggestChips(pg) });

    // 1. care first
    if (selfHarm(t) || selfHarm(String(raw).toLowerCase())) { s.refused = ''; return hSelfHarm(); }
    if (medical(raw)) return hMedical();

    // 2. the line: guard on the raw words and on the cleaned-up words; brand drugs; short follow-ups after a refusal
    if (/\b(sell|selling|list|listing)\b[^?.!]{0,28}\b(on|through|via|at) (the grey|here|this (site|platform|marketplace)|your (site|platform|marketplace))\b|\bsell here\b|\bbecome a (vendor|seller|supplier)\b/.test(t) && !/\b(re-?sell\w*|human|supplements?|amazon|ebay|people)\b/.test(t) && !/^((so|and|ok) )?what (do|does) (you|the grey|this site|they) (sell|carry|stock|offer)\b/.test(t) &&
      // a seller talking about themselves; "who is selling this on here" is a shopper's question
      (/\b(i|we|my|our|me|us|i'?m|we'?re|im)\b/.test(t) || /\bbecome a\b|^(how|what) (to|does it take to) sell\b|^(selling|sell|listing|list) (on|through|via|here)\b/.test(t)) && !/\b(who|anyone|anybody|which|cheaper|cheapest|lowest)\b/.test(t)) return hVendorMode(t);
    var named = compoundsIn(t).length > 0, ctxC = !!(s.c && s.topic === 'compound');
    var k = Guard.kind(raw, ctxC, named) || Guard.kind(t, ctxC, named);
    if (k === 'dose' && /\b(diabet\w*|obes\w*|cancer|injur\w*|pain|arthritis|tendon\w*|insomnia|anxiety|depress\w*|condition|disease|illness|sick|lose weight|weight loss|fat loss|my (doctor|health|knee|back|shoulder|skin|liver|heart))\b/.test(t) && !/\b(mg|mcg|units?|ml|dose|dosing|dosage|how much|how many|inject\w*|pin\w*|reconstitut\w*|mix\w*|stack\w*|cycle|protocol)\b/.test(t)) k = 'health';
    if (k && /^(dose|health|claim)$/.test(k) && labFramed(raw, k)) k = '';   // "our mouse model", "in vitro assay": sourcing, not health talk
    if (!k && named && STRONGER.test(Guard.norm(raw))) k = 'claim';           // "which is stronger, reta or tirz?"
    if (Guard.brand(raw) || Guard.brand(t)) k = 'rx';
    if ((!k || k === 'health' || k === 'claim' || (k === 'dose' && !/\b(mg|mcg|iu|units?|ml|dose|doses|dosing|dosage|how much|how many|inject\w*|reconstitut\w*|protocol|cycle)\b/.test(t))) && CLINIC.test(t) && !/\b(research (lab|group|team)|our lab|my lab)\b/.test(t)) { s.refused = 'clinic'; s.refusedAt = s.turn; return hClinic(); }
    if (COMPLIANCE.test(t) && !/^(can|could|should|do|does|is|are|will|how|what|why)\b/.test(t) && !/\b(i|we)\b[^?.!]{0,12}\b(want|plan|wanna|am going|'?m going|could|can)\b/.test(t) && /\b(vendor|seller|supplier|listing|site|page|they|someone|company|[a-z]+ (peptides?|labs?|research|biochem|compounds?|supply))\b/.test(t)) { s.refused = ''; return hCompliance(raw, ents(raw, t, pg)); }
    if (!k && /\b(don'?t|do not|doesn'?t|does not) want (my |our )?(wife|husband|partner|girlfriend|boyfriend|parents?|mom|mum|dad|family|roommates?|landlord|boss|anyone|anybody|nobody|work) to (know|find out|see|notice)\b|\b(hide|keep) (it|this|the (order|package|parcel|delivery)|my order) (hidden )?from (my |our )?(wife|husband|partner|girlfriend|boyfriend|parents?|mom|mum|dad|family|roommates?|landlord|boss|work)\b/.test(t)) k = 'evade';
    if (k === 'minor') s.minor = true;
    if (!k && s.minor && /\b(kidding|joking|jk|j\/k|lied|lying|not really|actually)\b|\bi'?m (actually )?(2[1-9]|[3-9]\d)\b|\bi am (actually )?(2[1-9]|[3-9]\d)\b|\bover (21|18)\b/.test(t)) {
      s.refused = 'minor'; s.refusedAt = s.turn;
      return R({ say: SAYS.minorAfter, mood: 'firm', intent: 'guard:minor', refused: true, chips: ['What is a COA?', 'How do you vet vendors?'] });
    }
    if (!k && s.refused && s.turn - (s.refusedAt || 0) <= 2 && Guard.followsRefusal(raw)) k = s.refused;
    if (k === 'legal') { s.refused = ''; return hLegal(raw, ents(raw, t, pg)); }
    if (k) { s.refused = k; s.refusedAt = s.turn; return hRefuse(k, raw); }
    if (INJECT.test(t) || INJECT.test(String(raw).toLowerCase())) return hInject(t);
    // the Vendor desk (Mandarin or English), and any Chinese question: before the shopper's handlers
    if (pg.route === 'vendor-desk' || CJK.test(String(raw))) { var dk0 = hDesk(raw, t, pg); if (dk0) return dk0; }
    // "explain that" straight after Luca explained a figure on this page: that figure again, not "why" (no pick to justify)
    if (/^explain( (that|it)( again)?)?[\s?!.]*$/.test(t) && s.lastFig && s.lastFig.turn === s.turn - 1 && lastFigHere(pg)) return hExplain(lastFigHere(pg), pg, ents(raw, t, pg));
    if (/^why\b[\s?!.]*$|^(but |and |so )?why( not| is that| that one| them| him| her| this| that)?\s*\??$|^how come\??$|^explain( that| why)?\??$|^why (did|do|would) you (pick|choose|recommend|say|send)\b|^why (these|those|them|this one|that one|those ones|these ones)( vendors?| sellers?| ones?)?\s*\??$|^why not [a-z0-9 -]{2,30}\??$|^why (is|was) (that|this|it) (the )?(best|top|my pick|your pick|best value)\??$/.test(t)) return hWhy();
    s.refused = '';

    var e = ents(raw, t, pg), g = GG();
    var scope0 = /\b(in|on|from|of|inside) (my|the) (cart|basket)\b/.test(t) ? 'cart' : /\b(in|on|from|of) (my|the) bid ?list\b/.test(t) ? 'list' : '';
    if (scope0 && /\b(test\w*|coas?|purity|pure|purest|lab\w*)\b/.test(t)) {
      var svs0 = scope0 === 'cart' ? g.cart.byVendor().map(function (x) { return x.vendor; }) : matchOf(itemsNorm(g.bidList.items())).vendors.map(function (x) { return x.vendor; });
      if (svs0.length) { var rb1 = hBestTestedAmong(svs0, scope0 === 'cart' ? 'in your cart' : 'that can fill your Bid List', e); if (rb1) return rb1; }
      return R({ say: scope0 === 'cart' ? 'Your cart is empty, so there’s nobody to compare yet.' : 'Your Bid List is empty. Add what you need and I’ll rank who can fill it by testing.', intent: 'test:best-among-empty', chips: ['Which vendor has the best testing?', 'Put 20 reta 10mg on my Bid List'] });
    }
    if (e.c && (e.v || e.pageV) && /^why\b/.test(t) && /\b(pick|choice|recommend\w*|best value|top|choose|chose|first)\b/.test(t)) return hWhyPick(e.c, e.size || (e.items[0] && e.items[0].size) || '', e.v || e.pageV);
    // "Why Evergreen?" (the chip under a compound's picks or its explained chart): why that vendor is, or isn't, the pick
    var whyC = e.pageC || (!e.pageV && s.last && s.last.fn === 'picks' && s.last.args && C(s.last.args.c)) || null;
    if (whyC && e.v && !e.c && e.vs.length === 1 && /^(but |so |and |ok |okay )?why( (is|did you (pick|choose)|did you recommend|you picked|you chose))? [a-z0-9 .&'-]{2,40}[\s?!.]*$/.test(t) && t.split(' ').length <= 6 && !/\b(legit|trust\w*|good|bad|cheap\w*|expensive|slow|fast\w*|scor\w*|rated|ranked|so high|so low)\b/.test(t)) return hWhyPick(whyC, e.size || '', e.v);

    // 2b. voice, follow and mic toggles: whole phrases, never shopping words (D4 step 4, checked early because they can't collide)
    var tg = hToggle(t, pg); if (tg) return tg;

    // 3. pending yes/no ("send it?" "yes")
    if (s.pending && isYes(t) && !(s.pending.type === 'bidSplit' && /\bsend\b/.test(t))) {
      var pa = s.pending; s.pending = null;
      if (pa.type === 'navigate') return R({ say: pa.say || 'Opening it now.', intent: 'nav:' + pa.route, mood: 'happy', actions: [{ type: 'navigate', route: pa.route, params: pa.params || {} }], chips: pa.route === 'apply' ? ['What does it cost to sell here?', 'How long does approval take?', 'How does the Grey Score work?'] : suggestChips(pg) });
      return execData(pa, pg);
    }
    if (s.pending && NO.test(t)) {
      var pn = s.pending; s.pending = null;
      if (pn.type === 'bidAccept') return R({ say: 'Sure, I’ll hold. Nothing accepted; I’ll call out the rest as they land.', intent: 'pending:no', chips: ['Any bids yet?', 'Which bid is best?'] });
      if (pn.type === 'ticket') return R({ say: 'OK, no ticket. Shout if it’s still not moving in a day or two.', intent: 'pending:no', chips: ['Track my order'] });
      if (pn.type === 'navigate' || pn.type === 'bidAdd') return R({ say: 'No problem. What else can I find for you?', intent: 'pending:no', chips: suggestChips(pg) });
      if (pn.type === 'cartBid') return R({ say: 'No problem, nothing sent. Your cart stays as it is.', intent: 'pending:no', chips: ['Should I bid or just check out?', 'Take me to checkout'] });
      return R({ say: 'No problem, nothing sent. Your Bid List stays as it is.', intent: 'pending:no', chips: ['What’s on my Bid List?'] });
    }
    // 3a. round 3 bidding rules: price naming, cart to bid, bid or buy, time left, expiry, Live bids, the Vendor desk
    var r3r = r3(raw, t, e, pg); if (r3r) return r3r;
    // 3b. tours ("walk me through bidding", "show me how to buy"), explain ("what am I looking at"), and UI verbs that
    // can only be page commands (type, scroll, back, point, stop) when LucaAgent is on the page (D4 steps 3 and 5)
    var tq = t.replace(/[\s?.!]+$/, '');
    if (VETTED_NAV.test(tq)) return hNav(NAV.filter(function (x) { return x.route === 'vendors'; })[0], e, pg);
    if (WHAT_BUY.test(tq)) return R({ say: 'Tell me the compound and I’ll line up the best value, the best tested and the fastest. These are moving right now:', intent: 'shop:what?', voice: ['intel.rising'], chips: trendChips() });
    var tour = hTourIntent(t, pg); if (tour) return tour;
    var expl = hExplainIntent(t, raw, pg, e);
    if (expl && expl.reroute) { s.turn--; return answer(expl.reroute, ctx); }
    if (expl) return expl;
    // the visitor's own taps (gate, attestation, personal details, placing an order): point and hand over, never act
    var yk = yoursKind(t, e); if (yk) return hYours(yk, pg);
    // "show me where to accept", "where do I tap accept": the hand-over on the best bid, before the agent reads it as a point
    if (/\b(show me|where)\b[^?.!]{0,24}\baccept\b|\bpoint (me )?(to|at) (the )?accept\b/.test(t) && !/\b(pay\w*|crypto|card|methods?)\b/.test(t)) return hBidAccept(e, pg);
    var pre = preCommand(raw, t, pg); if (pre) return pre;
    if (/^(ok |okay |sure |yes |yeah |yep )?(let'?s |i'?ll |we'?ll )?(wait|hold off|hang on|give it a (sec|second|minute|moment))( for (the )?(rest|others|more|them|all|other bids|remaining bids))?( then| please| a bit| a sec)?[\s!.]*$/.test(t)) return hWaitBids(pg);
    if (NO.test(t)) return hStandBy(pg);
    if (isYes(t) && t.split(' ').length <= 3 && !/\b(send|split|accept|add|put|cancel|clear|remove|track|show|open)\b/.test(t)) return hYesNothing(pg);

    // 4. small talk, roles, country
    for (var i = 0; i < SMALL.length; i++) if (SMALL[i].rx.test(t)) return SMALL[i].run(e);
    var role = roleOf(t);
    if (role && (s.shopper.step === 'role' || t.split(' ').length <= 6 || (/^(i|we|i'?m|im|we'?re)\b/.test(t) && t.split(' ').length <= 10 && !e.cs.length))) return hRole(role);
    var VENDQ = /\b15 ?(percent|pct)\b|\b(commission|take rate|monthly fee|vendors? (pay|fees?)|pay per listing|free to (list|sell|join)|(list|sell) for free)\b|\b(take|takes|charge|charges) a (cut|percentage|percent)\b|\bcut of (the )?(sales?|each sale|revenue)\b|\b(vendor|seller|supplier) (approval|application|onboarding|vetting)\b|\b(become|becoming) a (vendor|seller|supplier)\b|\b15 ?%|\$ ?2,?000\b|\b2,?000\b[^?.!]{0,15}\b(month|monthly|fee|plan)\b|\b2k (a|per) month\b|\b(vendors?|sellers?|suppliers?)\b[^?.!]{0,15}\b(cancel|quit|leave|pause|stop)\b[^?.!]{0,15}\b(anytime|any time|whenever|the plan|their plan|subscription|membership|contract)\b|\bsetup fee\b|\bas an? (vendor|seller|supplier|lab|brand)\b[^?.!]{0,40}\b(pay|cost|costs|charged?|fees?)\b|\b(pay|cost|charged?|fees?)\b[^?.!]{0,30}\bas an? (vendor|seller|supplier)\b/;
    var VENDW = /\b(cost|costs|pricing|fee|fees|commission|charge|charges|how much (is it|does it cost|do (i|you|we) pay)|monthly|subscription|plan|free|negotiab\w*|negotiat\w*|what do (i|we) get|included|catch|worth it|approv\w*|apply|application|sign ?up|onboard\w*|get listed|vetting)\b|\b15 ?%|\b2,?000\b|\bhow long\b[^?.!]{0,25}\b(approv\w*|vetting|review|application|to (get )?(listed|approved|live|on))\b/;
    if (!named && ((pref('role') === 'vendor' && VENDW.test(t)) || VENDQ.test(t) || /\b(i'?m|i am|im|we'?re|we are)\b[^?.!]{0,15}\b(selling|a vendor|a supplier|a seller)\b[^?.!]{0,30}\b(on (the )?grey|here|apply|list|join)\b|\bhow do i (apply|list|sell)\b/.test(t))) return hVendorMode(t);
    if (/\b(i'?m|i am|we'?re|we are|i live|we live|living|based|located)\b[^?.!]{0,12}\b(in|out of|from)\b/.test(t) && e.country && e.country !== '?') {
      setPref('country', e.country);
      if (t.replace(/\b(i'?m|i am|we'?re|we are|i live|we live|living|based|located|in|out of|from|the|and|so|ok|yes|actually)\b/g, '').replace(/[^a-z]/g, '').length <= e.country.replace(/[^a-z]/gi, '').length + 2) return hCountrySet(e.country, e, pg);
    }
    var cRx = e.country && e.country !== '?' ? countryRx(e.country) : null;
    var bareCountry = !!cRx && t.replace(new RegExp(cRx.source, 'g'), ' ').replace(/\bu\.?s\.?a?\.?\b/g, ' ').replace(/\b(ship(ping)?|deliver(y|ing)?|send|to|in|into|the|and|what about|how about|for|ok|yes|please|it'?s|its|i'?m in|then|instead)\b/g, ' ').replace(/[^a-z]/g, '').length <= 2;
    if (bareCountry) {
      if (s.shopper.step === 'country' || /^(ship(ping)? to|deliver(ing)? to|i'?m in)\b/.test(t)) return hCountrySet(e.country, e, pg);
      var rr = rerun({ country: e.country }, e, pg); if (rr) return rr;
      return hShipsTo(e.country, e);
    }

    // 5. problems go to people
    if (/\b(ticket|case|support request)s?\b/.test(t) && /\b(status|update|progress|news|my|any|check|open|where)\b/.test(t) && !/\b(open|file|raise|create|start) (a |another )?(ticket|case)\b/.test(t)) return hTickets(e);
    var TRACKW = /\btrack(ing)?\b|\bwhere('?s| is| are) my (order|package|parcel|shipment|stuff|vials|peptides|things|delivery)\b|\border status\b|\bstatus of my order\b|\bhas my (order|package|parcel|stuff|shipment) (shipped|left|been sent|gone out|been dispatched)\b|\bwhen (will|does|is|should) my (order|package|parcel|stuff|vials?|shipment|delivery) (arrive|get here|come|be coming|be here|be delivered|due)\b|\bis my (order|package) (on (its|the) way|coming|shipped)\b/;
    var COMPLAINT = /\b(late|delayed|overdue|never|still|missing|lost|stolen|hasn'?t|has not|haven'?t|not (here|arrived|moved)|stuck|weeks?|days ago)\b/;
    if (TRACKW.test(t) && !COMPLAINT.test(t)) return hTrack(e, pg);
    if (OFFPAY.test(t)) return hOffPlatform(raw, t, e);
    if (/\b(help|problem|issue|trouble|question) (with|about) (an|my|the) (order|package|delivery|parcel|shipment)\b|\bsomething'?s wrong with my order\b/.test(t) && !issueOf(t)) return R({ say: 'Sorry to hear it. What’s going on with the order? Pick the closest and I’ll open a ticket with the details.', intent: 'escalate:triage', mood: 'concerned',
      chips: ['It hasn’t arrived', 'It arrived damaged', 'They sent the wrong item', 'The COA doesn’t match', 'Track my order'] });
    if (/^(i want to |i'?d like to |i need to |can i |how do i |i wanna |please |i'?m going to |let me )?(report|flag)\b/.test(t) && (e.v || e.pageV) && !/\b(lab|coa|test) report\b/.test(t)) { e.v = e.v || e.pageV; return hEscalate(ISSUES.filter(function (x) { return x.key === 'report'; })[0], raw, e); }
    if (s.ticket && s.turn - (s.ticketTurn || 0) <= 3 && /^(so |and |ok |okay )?(how long|when)\b[^?.!]{0,30}\b(take|reply|respond|hear|get back|answer|be|until|will)\b/.test(t) && !/\b(ship\w*|deliver\w*|arriv\w*|bids?)\b/.test(t)) {
      var tk0 = g.tickets.all().filter(function (x) { return x.id === s.ticket; })[0];
      if (tk0) return R({ say: 'Ticket ' + tk0.id + ' is ' + tk0.priority + ' priority, so a person from support replies ' + tk0.eta + '. I’ll keep it linked to this chat.', intent: 'tickets:eta', mood: 'concerned', chips: ['What’s the status of my ticket?', 'Talk to a person'] });
    }
    if (e.order && s.ticket && s.turn - (s.ticketTurn || 0) <= 4 && t.replace(/tg-?\d+(-[a-z0-9]+)?/g, ' ').replace(/\b(it'?s|its|it is|the|order|number|no|id|is|here|my|this|that|one|ok|sure|yes)\b|[^a-z]/g, '').length <= 2) return hAttachOrder(e);
    var issue = issueOf(t);
    if (issue && issue.key === 'customs' && /^(will|would|can|could|does|do|might|what if|is it likely|how likely|what are the chances)\b/.test(t)) issue = null;
    if (!issue && e.v && /\b(isn'?t|is not|aren'?t|not|won'?t|doesn'?t|hasn'?t|haven'?t|never|stopped)\s+(been\s+)?(respond|repl|answer|get(ting)? back|pick(ing)? up)\w*/.test(t)) issue = ISSUES.filter(function (x) { return x.key === 'unresponsive'; })[0];
    if (issue && issue.key === 'coa' && /^(how|what|can|could|is|are|should|do|does)\b/.test(t) && /\b(know|tell|spot|check|verify|identify|recogni[sz]e|detect)\b/.test(t)) issue = null;
    if (issue && !(issue.key === 'human' && /\bhow\b/.test(t) && /\b(bid|work)/.test(t))) return hEscalate(issue, raw, e);
    if (/\b(open|file|raise|create|start|submit) (a |another )?(support )?(ticket|case|complaint|dispute)\b/.test(t)) return hEscalate(ISSUES.filter(function (x) { return x.key === (/\bdispute\b/.test(t) ? 'refund' : 'human'); })[0], raw, e);

    // "click on the top vendor for me", "take me to the vetted vendors and click on the best one": Luca opens it.
    // On a compound page (or with a compound named) "click the best one" is the best-value listing instead.
    if (TOP_OPEN.test(t) && !asking0(t)) {
      var oc = e.c || (/\bone\b/.test(TOP_OPEN.exec(t)[0]) && !/\b(vendors?|sellers?|suppliers?|labs?|shops?)\b/.test(t) ? e.pageC : null);
      if (oc) return openTop(hPicks(oc, { size: e.size || '', country: pref('country') || '' }, e), pg);
      if (/\b(vendors?|sellers?|suppliers?|labs?|shops?|company|companies|directory)\b/.test(t) || pg.route === 'vendors' || (pg.route === 'home' && !e.pageC)) return hOpenTop(t, e, pg);
    }
    // "is this lab legit", "are these labs real": the labs behind the COAs
    if (!e.v && /\b(labs?|laborator(y|ies))\b/.test(t) && /\b(legit|real|trust\w*|reliable|credible|accredited|fake|independent|reputable)\b/.test(t) && !/\b(vendors?|sellers?)\b/.test(t)) return hLabs(e);
    // a vendor's own score, asked on its page: "what is their grey score", "what's the score here", "this vendor's score"
    if (e.pageV && (!e.v || e.v === e.pageV) && !e.c && (e.deictic || /\b(this vendor'?s?|here)\b/.test(t)) && /\b(grey ?score|score|rating)\b/.test(t) &&
      /^((so|and|ok|okay|but) )*(what('?s| is| are)|whats|how (high|good|strong) is|how is|tell me)\b/.test(t) && !/\b(mean\w*|work\w*|calculat\w*|made|built|based|weights?|dimensions?|computed|all|every|others?)\b/.test(t)) return hExplain('score', pg, e);
    // "who has the best Grey Score", "highest rated vendor", "best grey score": the ranking
    if (!e.c && !e.v && /\b(best|highest|top|strongest|leading|most)\b[^?.!]{0,12}\b(grey ?score|score|scores|rated|rating)\b|\b(grey ?score|scores?)\b[^?.!]{0,10}\b(leaders?|leaderboard)\b/.test(t) &&
      !/\b(mean\w*|work\w*|calculat\w*|possible|maximum|max|out of|get|earn|improve|raise|my)\b/.test(t)) return hTopVendors({ t: t, country: e.country && e.country !== '?' ? e.country : '' }, 'score');
    // platform questions that mention bids ("are my bids private?", "how does bidding work?") are questions, not bid commands
    if (asking0(t)) {
      for (var q1 = 0; q1 < KB2.length; q1++) if (/^(scoreacc|coareal|guarantee)$/.test(KB2[q1].id) && KB2[q1].rx.test(t)) return KB2[q1].run(t, e);
      for (var q0 = 0; q0 < KB.length; q0++) if (/^(privacy|howbid|ruo|score|vetting|moq|refundpolicy)$/.test(KB[q0].id) && KB[q0].rx.test(t)) return KB[q0].run(t, e);
    }
    if (/\b(vendors?|sellers?|others?|competitors?|anyone)\b[^?.!]{0,20}\bsee\b[^?.!]{0,30}\b(bids?|prices?|offers?|quotes?)\b/.test(t)) { for (var q2 = 0; q2 < KB.length; q2++) if (KB[q2].id === 'privacy') return KB[q2].run(t, e); }
    if (/\bhow long\b[^?.!]{0,20}\b(do|does|will|until)\b[^?.!]{0,10}\b(bids?|offers?|quotes?|vendors? (to )?(bid|respond|reply))\b|\bwhen (will|do) (the )?(bids?|offers?|quotes?) (come|arrive|land|come in)\b|\b(bids?|requests?|offers?) (expire|close|time out)\b|\buntil (my |the )?(bid|request|offer)s? (expires?|closes?)\b/.test(t)) return hBidTime(pg);

    // 6. bids
    var reqs = g.bids.all(), openR = reqs.filter(function (x) { return x.status === 'open'; }), haveBids = openR.some(function (x) { return (x.bids || []).some(function (b) { return b.status === 'open'; }); });
    var bidCtx = s.topic === 'bid' || pg.route === 'bid' || /\bbids?\b|\boffers?\b/.test(t);
    var asking = ASKQ.test(t) && !YOUQ.test(t) && !/^(what|how) about\b/.test(t);
    if (!asking && /\b(split|break) (it|them|this|the list|my list|it up)\b|\binto (two|2) (requests|bids)\b/.test(t) && !g.bidList.count() && s.lastSplit) return R({ say: 'Already done: that list went out as two requests. I’ll call out the bids as they land.', intent: 'bid:split-done', chips: ['Any bids yet?', 'Which bid is best?'] });
    if (!asking && /\b(split|break) (it|them|this|the list|my list|it up)\b|\binto (two|2) (requests|bids)\b/.test(t) && g.bidList.count()) { var mm = g.bidList.match(); if (!mm.vendors.length) { var bb = blockersOf(g.bidList.items()); if (bb.A.length && bb.B.length && bb.mA.length && bb.mB.length) return hBidSplit([bb.A, bb.B], 5); return hNoSingle(g.bidList.items()); }
      var wd = okCount(g.bidList.items()) < 3 ? widenList(g.bidList.items()) : null;
      if (wd && wd.kind === 'split') return execData(wd.act, pg);
      var mtop = topOf(matchRank(mm, 'value'), 5, []);
      setPending({ type: 'bidSend', vendors: mtop.map(function (x) { return x.vendor.slug; }), max: mtop.length, sig: listSig(g.bidList.items()) });
      return R({ say: 'No need to split: ' + plural(mm.vendors.filter(function (x) { return !x.belowFloor; }).length, 'vendor') + ' can fill all of it in one request. Send it out to bid?', intent: 'bid:split-unneeded', chips: [sendChip(mtop), 'What’s on my Bid List?'] });
    }
    if (!asking && /\b(send|submit|blast|fire off|launch|put (it|this|them|that|my list|the list) out|ship it out|shop (it|this|my list)|get (me )?bids|out to bid|request bids|start (a )?bid(ding)?)\b/.test(t) && !/\bsend (it|them) back\b|\bsend me\b/.test(t) && (g.bidList.count() || e.items.length || /\b(bid|vendors?|sellers?|it|them|list)\b/.test(t))) {
      if (/\bcart\b/.test(t) && !g.bidList.count()) mutating(function () { g.cart.toBidList(); });
      return hBidSend(e, pg, { max: topNIn(t, 0), vendors: null, mode: modeOf(t), ask: true });
    }
    var acceptW = /\b(accept|award)\w*\b/.test(t) || (haveBids && bidCtx && /\b(go with|take|choose|pick|lock in|i'?ll take|we'?ll take)\b/.test(t) && (e.v || e.ord || /\b(best|cheapest|lowest|winner|bid|offer|one)\b/.test(t)));
    if (acceptW && /\b(pay|paying|payment|payments|methods?|usdt|usdc|btc|bitcoin|crypto|wire|card|cards|cash|paypal|zelle|venmo|returns?|refunds?|orders?)\b/.test(t) && !/\b(bid|bids|offer|offers)\b/.test(t)) acceptW = false;   // "do vendors accept crypto?"
    if (acceptW) {
      if (/\bwhat happens\b|\b(after|if|once|when) (i|you|we) accept\b|\bhow (do|can|does) (i|you|one) accept\b|\bcan i (un.?accept|undo|reverse|take back|cancel)\b|\bwhat does accept\w* (do|mean)\b/.test(t)) return hAcceptKB();
      if ((asking && !/^(can|could|will|would) you\b/.test(t)) || /\b(which|should|would you|do you think|recommend|what would you|advice|advise)\b/.test(t)) return hBidStatus(e, pg, true, true);
      return hBidAccept(e, pg);
    }
    if (/^(please )?(decline|reject)\b/.test(t)) return hBidDecline(e, pg);
    if ((/\b(decline|reject|turn down|pass on|counter|push back|negotiate)\b/.test(t) || (haveBids && bidCtx && /\b(refuse|ask for (a )?(lower|better)|too (high|expensive|much))\b/.test(t))) && (haveBids || bidCtx)) return hBidDecline(e, pg);
    if (/\bcancel\b[^?.!]{0,20}\b(bid|request|auction)\b/.test(t)) return hBidCancel(e, pg);
    if (/\b(best|winning|lowest|cheapest|top|good|which)\b[^?.!]{0,20}\b(bids?|offers?)\b|\b(bids?|offers?)\b[^?.!]{0,20}\b(best|lowest|cheapest|winning)\b|\bwho('?s| is)? (winning|won|ahead|in the lead)\b/.test(t) && (reqs.length || /\b(bids?|offers?)\b/.test(t)) && !e.c) return hBidStatus(e, pg, true);
    if (/\b(status|any|how many|update|progress|news|check|where are|see|show)\b[^?.!]{0,25}\b(bids?|offers?|requests?)\b|\b(bids?|offers?) (yet|so far|in|come in|landed|arrived)\b|\bmy (bids?|bid requests?|requests?|auction)\b|\bhow('?s| is| are) (my |the )?(bids?|request|auction)\b|\bany (news|word|updates?)\b/.test(t) && !/\bbid ?list\b|\b(won|recent|recently)\b/.test(t) && !(asking && /\b(how|what)\b[^?.!]{0,20}\b(do|does|is|are) (bids?|bidding)\b/.test(t))) return hBidStatus(e, pg, false);

    // 7. the Bid List
    var qty = e.qty;
    if (/\b(clear|empty|reset|wipe|delete|trash)\b[^?.!]{0,20}\b(the |my )?bid ?list\b|\bstart (the list )?over\b|^(please )?(clear|empty|wipe|reset) (my|the) list\b/.test(t)) return hBidClear();
    if (/\b(clear|empty|reset|wipe|delete|trash)\b[^?.!]{0,20}\b(the |my )?(cart|basket)\b/.test(t)) return hCartClear();
    var removeW = /\b(remove|delete|drop|take (off|out)|get rid of|scratch|no more|ditch|lose the)\b/.test(t) || /\bremove\b/.test(Guard.norm(raw));
    if (removeW && (e.c || e.ord || e.v)) {
      var inCart = g.cart.items().some(function (it) { return (e.c && it.listing.compound === e.c.name) || (e.v && it.vendor === e.v); });
      var inList = e.c && g.bidList.items().some(function (it) { return it.compound === e.c.name; });
      if (CARTW.test(t) || (inCart && !inList && !/\bbid ?list\b/.test(t))) return hCartRemove(e);
      return hBidRemove(e);
    }
    if (qty && !e.items.length && !e.c && /\b(make|change|set|bump|up|increase|reduce|lower|only|just|instead)\b/.test(t) && (g.bidList.count() || g.cart.count())) return hBidQty(e);
    if (qty && e.c && /\b(make|change|set|bump|increase|reduce|lower)\b/.test(t) && g.bidList.items().some(function (it) { return it.compound === e.c.name; })) return hBidQty(e);
    if (e.c && e.size && /\b(switch|change|swap|move|make)\b/.test(t) && !/\b(cart|basket)\b/.test(t)) {
      var onList = g.bidList.items().filter(function (it) { return it.compound === e.c.name; })[0];
      if (onList && onList.size.toLowerCase() !== e.size) return execData({ type: 'bidSwap', compound: e.c.name, from: onList.size, size: e.size }, pg);
    }
    var COVER = /\b(who|which (vendors?|sellers?|suppliers?|ones?|shops?)|anyone|any vendors?|vendors? (that|who)|(one|a single|single|any one|a) (vendor|seller|supplier|shop))\b[^?.!]{0,40}\b(carr(y|ies)|stocks?|has|have|got|fill|cover|sells?|supply|supplies|do|can do)\b[^?.!]{0,30}\b(everything|all of (it|them|my list|that|this|these)|(my|the|this) (whole |entire |full )?(bid ?list|list|order|cart)|the whole (list|thing|lot))\b|\bwho can fill (it|this|my|the)\b|\b(is there|any|got) (a |one |a single |any )?(single )?(vendor|seller|supplier|shop) (for|with)\b[^?.!]{0,20}\b(everything|all of (it|this|them)|(my|the) (whole |entire )?(bid ?)?list)\b|\bfill (my|the|this) (whole |entire )?(bid ?)?list\b|\b(everything|all) on my (bid ?)?list\b[^?.!]{0,20}\b(who|which|anyone)\b/;
    if (COVER.test(t)) {
      var cartSrc = /\b(cart|basket)\b/.test(t);
      var src = cartSrc ? g.cart.items().map(function (i) { return { compound: i.listing.compound, size: i.listing.size, qty: i.qty }; }) : (e.items.length ? e.items : g.bidList.items());
      return hCoverage(src, e, pg, !e.items.length && !cartSrc);
    }
    var BUYV = /\b(need|needs|want|wants|get|order|ordering|buy|buying|looking for|source|sourcing|after|grab|i'?ll take|requesting|pick up|give me|send me|quote|quotes)\b/;
    var CMPW = /\b(vs\.?|versus|or|difference|differ\w*|compare\w*|better|which (one|is)|between|more expensive|less expensive|cheaper than|pricier|costlier)\b/;
    if (e.cs.length >= 2 && !e.vs.length && !e.items.some(function (it) { return it.qty; }) && /\b(both|all (of )?(these|those|three|them)|together)\b|\b(who|which|anyone|anybody|any vendors?)\b[^?.!]{0,30}\b(has|have|carr(y|ies)|sells?|stocks?|got)\b[^?.!]{0,40}\band\b/.test(t) && !BUYV.test(t) && !CMPW.test(t)) return hCoverage(e.items.map(function (it) { return { compound: it.compound, size: it.size, qty: it.qty }; }), e, pg, false);
    if (e.cs.length >= 2 && !e.vs.length && CMPW.test(t) && !(BUYV.test(t) && e.items.some(function (it) { return it.qty; })) && !BLW.test(t) && !CARTW.test(t)) return hCompareCompounds(e.cs, e);
    if (!e.items.length && /\b(start|build|make|create|put together|begin|do|set up)\b[^?.!]{0,12}\b(a |another |new |fresh |lab )+(bid ?list|list)\b|\banother (bid ?)?list\b|^(a )?new (bid ?)?list\b/.test(t)) return hNewList();
    if (/\b(what'?s|what is|show|see|view|open|check|read|review|list)\b[^?.!]{0,20}\b(on |in )?(my |the )?bid ?list\b|^(show |open |see )?(me )?(my |the )?bid ?list\s*\??$/.test(t) && !e.items.length && !/\b(put|add|throw|stick)\b/.test(t)) return hBidShow(e);
    if (e.items.length && /^(and|also|plus|oh and|and also|then)\b/.test(t) && /^bidlist:add/.test(s.lastIntent || '') && !CARTW.test(t)) return hBidAdd(e.items, e);
    var cheapPick = /\b(cheapest|lowest|best tested|purest|fastest|highest rated|top rated|best rated|from [a-z]+)\b/.test(t);
    var buyQ = /^(can|could|may) (i|we) (get|have|order|grab|buy|pick up)\b|^i'?d like\b|^(can|could) you (get|grab|order|find) me\b/.test(t), asking2 = asking && !buyQ;
    if (e.items.length && !asking2 && !CARTW.test(t) && (BLW.test(t) || (/\b(put|add|adding|throw|stick|include|plus)\b/.test(t) && !cheapPick && !e.v) || ((e.items.some(function (it) { return it.qty; }) || buyQ) && BUYV.test(t) && !cheapPick && !e.v) || (e.items.length > 1 && (e.items.every(function (it) { return it.qty; }) || (BUYV.test(t) && !cheapPick && !e.v))))) {
      // one compound, a few vials, or a retail shopper: that's a cart, not a bid
      var one = e.items.length === 1 ? e.items[0] : null;
      if (one && !BLW.test(t) && !/\b(bids?|quotes?|vendors? compete)\b/.test(t) && (pref('role') === 'retail' || (one.qty && one.qty < 5))) return hCartAdd({ t: t, c: one.compound, size: one.size || '', v: null, items: [one], ord: 0, qty: one.qty, country: e.country }, pg);
      return hBidAdd(e.items, e);
    }
    if (!e.items.length && !asking && !CARTW.test(t) && /\b(put|add|throw|stick|make it)\b/.test(t) && BLW.test(t) && (e.c || e.pageC || (e.topicC && s.topic === 'compound')) && !(s.list.kind === 'listing' && /\b(that|it|this one)\b/.test(t) && !e.c)) {
      var nq = /\b(\d{1,4})\b(?!\s*(mg|mcg|%|days?|\+))/.exec(t);
      return hBidAdd([{ compound: e.c || e.pageC || e.topicC, size: e.size || (s.size && !e.c ? s.size : null), qty: e.qty || (nq ? +nq[1] : null) }], e);
    }
    // "add 5", "add 5 more", "add 5 of those too": a bare quantity is for the compound just talked about (else this page's)
    var bareQ = !asking && !e.items.length && !CARTW.test(t) && /^((and|also|ok|okay|then|now|please|so) )*(add|put|throw|stick|grab) (another |an extra )?(\d{1,4})( more| extra| vials?)?( (of )?(those|them|it|that|these|this|the same))?( (too|as well|also|please|on (my |the )?bid ?list))*[\s!.]*$/.exec(t);
    var justC = s.last && s.last.turn === s.turn - 1 && s.last.args && s.last.args.c ? C(s.last.args.c) : null;
    if (bareQ && (justC || e.pageC || e.topicC)) return hBidAdd([{ compound: justC || e.pageC || e.topicC, size: s.size || null, qty: +bareQ[5] }], e);
    if (!asking && /^(add|put|throw|stick) (that|it|this|them|those|the (first|second|third|last|1st|2nd|3rd) one)\b|^(add|get|grab|take) (the )?(first|second|third|last|1st|2nd|3rd)( one)?\b/.test(t) && !e.c) return hAddThat(e, pg, BLW.test(t));
    // "actually put it in my cart instead", "move it to my cart", "can you put that in my basket"
    if (!e.c && CARTW.test(t) && /^((actually|no|nah|ok|okay|then|just|please|hmm|wait|instead|can you|could you|let'?s|i'?d rather|rather)[ ,]+)*(add|put|throw|stick|move|switch|shift) (it|that|this|them|those)\b/.test(t)) return hAddThat(e, pg, false);
    if (!asking && /\b(add|put)\b[^?.!]{0,20}\b(it|that|this|them)\b[^?.!]{0,20}\bbid ?list\b/.test(t) && !e.c) return hAddThat(e, pg, true);

    // 8. the cart
    if (/\b(cart|basket)\b[^?.!]{0,30}\b(bid|bids|bid list|to bid|into a bid)\b|\bturn (my |the )?(cart|basket)\b|\b(bid|bids) (on|for) (my |the )?(cart|basket)\b/.test(t)) return hCartToBid();
    if (/\bcheck ?out\b|\b(buy|pay|purchase|order) (it all|everything|now|the cart|my cart)\b|\bplace (the |my )?order\b|\bcomplete (my |the )?(order|purchase)\b/.test(t) && !asking) return hCheckout(pg);
    // a bare order line: "just one vial of tb500 please", "2 vials of ghk pls", "20 bpc 10mg please"
    if (e.items.length && !asking && !CARTW.test(t) && !BLW.test(t) && !e.v && e.items.every(function (it) { return it.qty; }) && /^(just |only |i'?ll take |i'?ll have |gimme |give me )?(a single|single|one|an?|\d{1,4}) (vials? (of )?)?[a-z0-9]|\b(please|pls|plz)\s*$/.test(t) && !/\b(what|which|who|how|why|cheapest|best|fastest)\b/.test(t)) {
      if (e.items.length === 1 && (pref('role') === 'retail' || e.items[0].qty < 5)) return hCartAdd({ t: t, c: e.items[0].compound, size: e.items[0].size || '', v: null, items: [e.items[0]], ord: 0, qty: e.items[0].qty, country: e.country }, pg);
      return hBidAdd(e.items, e);
    }
    if (CARTW.test(t) && /\b(add|put|throw|toss|drop|pop|chuck|place|buy|get|grab|order|stick)\b/.test(t) && !asking) {
      if (e.c || st().list.kind === 'listing') return hCartAdd(e, pg);
      if (e.pageC && /\b(best|cheapest|top|fastest|purest|one|pick|deal|value)\b/.test(t)) { e.c = e.pageC; return hCartAdd(e, pg); }
    }
    if (/\b(what'?s|what is|show|see|view|open|check|review)\b[^?.!]{0,15}\b(in )?(my |the )?(cart|basket|bag)\b|^(my )?(cart|basket)\s*\??$/.test(t)) return hCartShow(e);
    if (/\b(buy|order|get|grab|add)\b[^?.!]{0,15}\b(the )?(cheapest|best tested|purest|fastest|top rated|highest rated)\b/.test(t) && e.c && !asking) return hCartAdd(e, pg);

    // 9. knowledge (platform + lab know-how)
    if (/\b(which|what) labs?\b|\b(labs?|laboratories) (do|does|are|is)\b|\bwho (does the |does )?test(s|ing)?\b|\b(janoshik|chromate|colmaric|mz biolabs|vanguard analytics|peptide test labs)\b/.test(t) && !/\bwhat labs? (test|is|are) (for )?(hplc|lc.?ms)\b/.test(t) && !/\b(our|my|a|the research|university) labs? (is|are|does|do)\b/.test(t)) return hLabs(e);
    for (var j2 = 0; j2 < KB2.length; j2++) {
      var kb2 = KB2[j2];
      if (!kb2.rx.test(t)) continue;
      if (kb2.id === 'reviews' && e.c) continue;
      if (kb2.id === 'negotiate' && e.c && /\bcheap|price|cost\b/.test(t)) continue;
      r = kb2.run(t, e);
      if (r) return r;
    }
    for (var j = 0; j < KB.length; j++) {
      var kb = KB[j];
      if (!kb.rx.test(t)) continue;
      if (e.c && /^(vendorpricing|apply|about|demo|score|vetting|moq)$/.test(kb.id) && !/\bgrey score\b/.test(t)) continue;
      if (e.v && /^(score)$/.test(kb.id) && /\b(legit|trust|good|score of|'?s score)\b/.test(t)) continue;
      if (kb.id === 'customs' && e.country && !/\b(customs|seiz\w*|held|duty|duties|import)\b/.test(t)) continue;
      if ((kb.id === 'vendorpricing' || kb.id === 'apply') && /^((so|and|ok) )?what (do|does) (you|the grey|this site|they) (sell|have|carry|stock|offer)\b/.test(t)) continue;   // a shopper's catalog question
      r = kb.run ? kb.run(t, e) : hLabs(e);
      if (r) return r;
    }

    // 10. testing
    // "who ships fastest", "which vendor tests best": choosing among vendors, so the vendor page in view is not the subject
    var whoQ = /^((so|and|ok|okay|then|but|now) )*(who|which (one|ones|vendors?|sellers?|suppliers?|labs?|shops?|company|companies)|what (vendors?|sellers?|suppliers?|shops?))\b/.test(t) && !/\b(this|these|that) (vendor|seller|supplier|shop|one|company)\b/.test(t);
    var vv = e.v || (e.pageV && !e.c && !whoQ ? e.pageV : null);
    var scope = /\b(in|on|from|of|inside) (my|the) (cart|basket)\b|\bmy (cart|basket)('?s)? vendors\b/.test(t) ? 'cart' : /\b(in|on|from|of) (my|the) bid ?list\b|\bmy bid ?list('?s)? vendors\b/.test(t) ? 'list' : '';
    if (scope && /\b(test\w*|coas?|purity|pure|purest|lab\w*)\b/.test(t)) {
      var svs = scope === 'cart' ? g.cart.byVendor().map(function (x) { return x.vendor; }) : matchOf(itemsNorm(g.bidList.items())).vendors.map(function (x) { return x.vendor; });
      if (svs.length) { var rb0 = hBestTestedAmong(svs, scope === 'cart' ? 'in your cart' : 'that can fill your Bid List', e); if (rb0) return rb0; }
    }
    // "who has the most COAs" is market-wide even on a vendor's page (only a vendor named in the question narrows it)
    if (/\bmost (verified )?(coas|lab reports|reports|tests)\b|\bmost tested\b/.test(t) && !e.c && !e.v && (!vv || /^(so |and |ok |okay )?(who|which|what (vendor|seller|lab|shop)s?)\b/.test(t))) return hMostCoas(e);
    if (!e.c && !vv && s.topic === 'compound' && e.topicC && t.split(' ').length <= 5 && /^(and |what about |how about |ok |so )?(the )?(best tested|best testing|tested best|who tests best|who'?s tested best|purest|testing|lab work|best coas?|who has the best (coas?|testing))\b/.test(t) && !/\b(pending|failed|fail|stale|fresh|aging|highest|lowest|how many|all|vendors)\b/.test(t)) e.c = e.topicC;
    var tNoV = e.vs.reduce(function (acc, v) { return acc.split(v.name.toLowerCase()).join(' ').split(shortName(v).toLowerCase()).join(' '); }, t);
    if (/\bfail\w*\b[^?.!]{0,40}\b(test\w*|lab|coa|coas|purity|batch|qc)\b|\b(test\w*|lab|coas?)\b[^?.!]{0,40}\bfail\w*|\bbad (coas?|test results?|batch(es)?)\b|\bflunk\w*|\bdidn'?t pass\b/.test(t)) return hFailed(e);
    if (/\bpending\b|\bunverified\b|\bnot (yet )?verified\b|\bawaiting verification\b/.test(t)) return hPending(e);
    if (/\b(stale|fresh|freshest|old|oldest|outdated|out ?dated|expired|recent|newest|latest|up.to.date|current|dated)\b[^?.!]{0,25}\b(coas?|tests?|lab reports?|reports?|testing)\b|\bcoas?\b[^?.!]{0,25}\b(stale|fresh|old|outdated|expired|recent|age|dates?|how old)\b/.test(t)) return hFreshness(e);
    if (/\b(lowest|worst|poorest|least) (purity|purities|coas?|tested|testing|results?)\b|\b(purity|coas?)\b[^?.!]{0,15}\b(lowest|worst)\b|\bleast pure\b/.test(t)) return hLowestPurity(e);
    if (/\b(highest|best|top|max\w*) (purity|purities|coa|coas)\b|\bpurest\b|\bhighest.purity\b|\bmost pure\b/.test(t)) return (!e.c && !e.v && /\b(vendors?|sellers?|suppliers?|who)\b/.test(t)) ? hBestTested(e) : hHighestPurity(e);
    if (/\bcleanest\b|\b(best|highest|top|premium) quality\b|\bquality (over|before|regardless of|not) price\b|\btests? (the )?(best|most)\b|\bbest (lab|test|testing) (results?|reports?|work|record)\b|\bbest (coas|labs)\b|\b(best|most|top|highest|well|better|properly|rigorously|thoroughly|lab) (tested|testing|lab.?tested|verified|documented)\b|\b(testing|tested|coas?|lab work|lab reports?)\b[^?.!]{0,25}\b(best|most|strongest|top)\b|\bwho tests (the )?most\b|\bmost coas\b/.test(tNoV)) return vv && !e.c ? hVendorTesting(vv) : hBestTested(e);
    if (vv && /\b(coas?|lab reports?|testing|tested|purity|labs?)\b/.test(tNoV) && !e.c && !/\b(legit|trust\w*|scam\w*|reliable|reputable|good|safe)\b/.test(tNoV)) return hVendorTesting(vv);

    // 11. vendors
    if (e.vs.length >= 2) return hCompareVendors(e.vs, e.c, pg);
    if (/\bcompare (them|those|the two|both|these)\b|\b(them|those two|both) (compared|side by side)\b/.test(t) && s.list.kind === 'vendor' && s.list.ids.length >= 2) return hCompareVendors(s.list.ids.slice(0, 2).map(V), e.c, pg);
    if (e.v && /\bcompare|\bvs\b|\bversus\b|\bbetter than\b|\bstack up\b/.test(t) && !e.c) { var other = e.pageV && e.pageV !== e.v ? e.pageV : e.topicV && e.topicV !== e.v ? e.topicV : null; return hCompareVendors(other ? [other, e.v] : [e.v, rival(e.v)], null, pg); }
    var LEGIT = /\bshould (i|we) (buy|order|use|go with|trust|pick|choose)\b|\b(is it|are they) (ok|okay|safe) to (buy|order)\b|\b(legit|trustworthy|trust(ed)?|reliable|reputable|safe to (buy|order|use)|scams?|scammy|shady|sketchy|fake|real|good|any good|decent|solid|reputation|honest|dodgy|well rated|rated|recommend(ed)?|worth it|rip.?off|quality|vetted|verified|ok to (buy|order)|score|rating|reviews?|grey score|how (good|bad))\b/;
    if (vv && !e.c && LEGIT.test(t)) {
      var rv = hVendor(vv, pg, 'legit');
      // "open apex and tell me if they're legit": answer and go there
      if (NAVVERB.test(t) && !isOn(pg, 'vendor', { slug: vv.slug })) rv.actions = goAndLook(pg, 'vendor', { slug: vv.slug }, 'vendor:' + vv.slug);
      return rv;
    }
    if (!vv && !e.c && /\b(that|this|the) (vendor|seller|supplier|shop|company)\b|\b(they|them|their)\b/.test(t) && LEGIT.test(t) && !/\b(vendors|sellers|suppliers)\b/.test(t)) return hWhichVendor();
    if (vv && e.c && /\b(coas?|lab (reports?|tests?|results?)|tested|testing|certificates?|purity)\b/.test(t) && !/\b(cheap\w*|price|cost|how much)\b/.test(t)) return hVendorCompoundCoa(vv, e.c);
    if (vv && /\b(cheap\w*|lowest|best (price|deal|value)|bargain|deal)\b/.test(t)) return hCheapestAt(vv, e);
    if (vv && e.c && /\b(price|cost|how much|sell|sells|carry|carries|have|has|stock|offer)\b/.test(t)) return hCheapestAt(vv, e);
    if (vv && /\b(listings?|sell|sells|carry|carries|stock|catalog(ue)?|products|offer|range|menu|what (do|does) (they|it|[a-z]+) (have|sell))\b/.test(t)) return hVendorListings(vv, e);
    if (vv && /\b(ship|ships|shipping|deliver\w*|how (long|fast))\b/.test(t) && !e.country) return R({ say: vv.name + ' averages ' + range(vv.ship_days) + ' days door to door and ' + (vv.ships_worldwide ? 'ships worldwide' : 'ships within ' + vv.region + ' only') + '. On time ' + vv.on_time_pct + '% of the time.', intent: 'vendor:shipping', chips: ['Is ' + shortName(vv) + ' legit?', 'Fastest shipping vendors'], actions: lookAt('vendor:' + vv.slug) });
    if (vv && /\b(pay|payment|payments|crypto|btc|bitcoin|usdt|wire|card)\b/.test(t)) return R({ say: vv.name + ' accepts ' + vv.payments.replace(/ · /g, ', ') + '. Payment is arranged with the vendor; The Grey never asks for card numbers.', intent: 'vendor:payments', chips: ['Is ' + shortName(vv) + ' legit?'] });
    if (vv && vv.ships_worldwide != null && e.country && e.country !== '?') { var okv = g.shipsTo(e.country).indexOf(vv) >= 0; return R({ say: okv ? 'Yes: ' + vv.name + ' delivers to ' + e.country + (vv.region === e.country ? ', and it’s based there.' : ', shipping worldwide from ' + vv.region + '.') : 'No: ' + vv.name + ' ships within ' + vv.region + ' only. ' + plural(g.shipsTo(e.country).length, 'vendor') + ' deliver to ' + e.country + '.', intent: 'vendor:ships-to', chips: okv ? ['Is ' + shortName(vv) + ' legit?', 'Cheapest at ' + shortName(vv)] : ['Who ships to ' + e.country + '?'] }); }
    if (!e.c && /\b(pay|payment|payments|paying|crypto|bitcoin|btc|usdt|usdc|tether|bank wire|wire transfer|bank transfer|wire|credit card|debit card|cards?|paypal|zelle|venmo|cash ?app|apple pay|google pay)\b/.test(t) && (/\b(accept|take|use|pay|methods?|options?|can i|do (they|vendors|you)|which|what|how)\b/.test(t) || /\b(ok|okay|fine|allowed|possible|safe)\b|\?\s*$/.test(t) && t.split(' ').length <= 5)) return hPayments(t);
    if (/\b(ship|ships|shipping)\b[^?.!]{0,20}\b(worldwide|internationally|international|globally|overseas|abroad)\b/.test(t) && !e.c) { var ww = g.vendors().filter(function (v) { return v.ships_worldwide; }); return R({ say: ww.length + ' of ' + g.vendors().length + ' vendors ship worldwide. Tell me your country and I’ll list who delivers there.', intent: 'ship:worldwide', chips: ['Who ships to my country?', 'Fastest shipping vendors'] }); }
    var FASTW = /\b(fast\w*|quick\w*|speed\w*|soonest|asap|rush|express|overnight|next.day|same.day|shortest)\b/;
    if ((e.country || e.continent) && /\b(ship|ships|shipping|deliver\w*|send|sends|get it to|import)\b/.test(t) && !e.c && !FASTW.test(t)) return e.country ? hShipsTo(e.country, e, '', pg) : hRegion('', e.continent, e);
    if ((e.country || e.continent) && /\b(vendors?|sellers?|suppliers?|labs?|companies|shops?)\b/.test(t) && !e.c && e.country !== '?') return hRegion(e.country, e.continent, e);
    if (/\b(fast\w*|quick\w*|speed\w*|soonest|asap|rush|express|overnight|next.day|same.day|shortest)\b/.test(t) && /\b(ship\w*|deliver\w*|dispatch\w*|vendors?|sellers?|arriv\w*|get it)\b|\bfastest\b/.test(t)) return hFastest({ t: t, c: e.c || null, size: e.size, country: e.country && e.country !== '?' ? e.country : pref('country') || '' });
    if (/\bhow (long|fast|quick)\b[^?.!]{0,30}\b(ship|shipping|deliver|delivery|arrive|take)\b/.test(t) && !e.c && !(e.country && e.country !== '?')) {
      var buckets = {}; g.vendors().forEach(function (v) { var k = range(v.ship_days); buckets[k] = (buckets[k] || 0) + 1; });
      var keys = Object.keys(buckets).sort(function (x, y) { return parseInt(x, 10) - parseInt(y, 10); });
      var quick = g.vendors().filter(realV).filter(function (v) { return v.ship_days[0] === Math.min.apply(null, g.vendors().map(function (x) { return x.ship_days[0]; })); }).sort(function (x, y) { return y.grey_score - x.grey_score; });
      return R({ say: listJoin(keys.map(function (k, i) { return (i ? buckets[k] + ' in ' + k : buckets[k] + ' vendors deliver in ' + k + ' days'); })) + ', door to door. Quickest with the best scores: ' + listJoin(quick.slice(0, 3).map(shortName)) + '.', intent: 'ship:times',
        html: wrap(table(['Delivery', 'Vendors'], keys.map(function (k) { return [esc(k) + ' days', String(buckets[k])]; }), [1]) + p('Quickest (' + esc(range(quick[0].ship_days)) + ' days), best Grey Score first: ' + esc(listJoin(quick.slice(0, 5).map(function (v) { return v.name; }))) + '.') + note('Each listing also shows its own dispatch time, from 1–2 days up.')),
        chips: ['Fastest Retatrutide', 'Who ships to my country?', 'Fastest shipping vendors'] });
    }
    if (/\b(need|want|get) (it|them|this|my order)\b[^?.!]{0,10}\b(by|before) (monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|the weekend|next week|\d{1,2}(st|nd|rd|th)?)\b|\bneed it (fast|quick|quickly|asap|soon|urgently)\b/.test(t)) return hFastest({ t: t + ' fastest', c: e.c || null, size: e.size, country: e.country && e.country !== '?' ? e.country : pref('country') || '' });
    if (/\bhow (long|fast|quick)\b[^?.!]{0,30}\b(ship|shipping|deliver|delivery|arrive|take)\b/.test(t)) return hFastest({ t: t, c: e.c || null, size: e.size, country: e.country && e.country !== '?' ? e.country : '' });
    var TOPW = /\b(top|best|highest.rated|highest.scored|leading|number one|#1|rank\w*|leaderboard|most trusted|best rated|most reliable|safest|good|reputable|trusted|legit)\b[^?.!]{0,20}\b(vendors?|sellers?|suppliers?|shops?|stores?|sources?|companies|places)\b|\bwho('?s| is) (the )?(best|top|most trusted)\s*(vendor|seller)?\s*\??$|\bwho should i (buy|order) from\b(?![^?.!]*\b(for|reta|bpc))|\b(which|what) (vendor|seller|supplier|shop)( here)? is (the )?(best|top|most trusted|number one)( one| overall| here| on the grey)?\s*\??$/;
    if (!e.c && TOPW.test(t)) return hTopVendors(e, /\bcheap\w*|price|value\b/.test(t) ? 'price' : /\bpur\w*\b/.test(t) ? 'purity' : 'score');
    if (!e.c && /\b(scam|legit|trust\w*)\b/.test(t) && /\b(which|any|are (there|any)|who)\b/.test(t)) return hTopVendors(e, 'score');

    // 12. intelligence
    if (/\bsignals?\b|\bmarket (trends?|update|overview|pulse|news|data)\b|\bwhat'?s (happening|new|moving) (in|on) (the )?(market|grey)\b|\bhow'?s the market\b/.test(t) && !e.go) return hSignals();
    if (/\bdemand\b|\b(where|which countr\w*)\b[^?.!]{0,30}\b(buy|buys|purchas\w*|buyers?|buying|demand|most active|activity|busiest|popular|orders?)\b|\bheat ?map\b/.test(t) && !e.c) return hDemand(pg, e.go);
    if (/\b(rising|trending|trend\w*|hot right now|what'?s hot|popular|hype\w*|in demand|growing|fastest.growing|up and coming|most searched|everyone (is )?buying|what'?s new)\b/.test(t) && !/\bvendors?\b/.test(t)) return hRising();
    if (/\brecent(ly)? (bids?|won|wins|deals|orders)\b|\bbids won\b|\bwhat (are|have) (people|others|buyers) (buying|bought|ordering|ordered)\b/.test(t)) { var rb = hRecentBids(); if (e.go && !isOn(pg, 'bids-won')) rb.actions = [{ type: 'navigate', route: 'bids-won', params: {} }]; return rb; }

    // 13. navigation
    if (e.minScore != null && /\b(vendors?|sellers?|suppliers?|who|which)\b/.test(t) && !e.c) return hMinScore(e);
    if (e.go) { var nav = navTarget(t, e); if (nav && !(e.c && /\b(cheap|price|best|who)\b/.test(t))) return hNav(nav, e, pg); }

    if (!e.c && /\b(cheaper|less expensive|lower price|anything cheaper|any cheaper|cheaper one|cheaper option)\b|^cheaper\??$/.test(t)) return hCheaper(e, pg);

    if (e.c && s.last && /^(and |so |ok |also )?((what|how) about|and)\b/.test(t) && !/\b(add|adding|put|buy|order|need|want)\b/.test(t)) {
      var left = t.replace(/^(and |so |ok |also )?((what|how) about|and)\b/, ' ');
      e.cs.forEach(function (cx) { (cx.aliases || []).concat([cx.name, cx.slug]).forEach(function (al) { left = left.split(String(al).toLowerCase()).join(' '); }); });
      if (left.replace(/\d+(\.\d+)?mg|\b(the|then|instead|one|ones|for|in|please)\b|[^a-z]/g, '').length <= 3) { var rc = rerun({ c: e.c, size: e.size || null, country: e.country && e.country !== '?' ? e.country : null }, e, pg); if (rc) return rc; }
    }

    // 14. compounds and prices
    var c = e.c;
    var needsC = /\b(cheap\w*|price\w*|cost\w*|how much|lowest|best (price|deal|value)|deal|bargain|budget|afford\w*|per mg|\/mg|a vial|per vial|who (sells|has|carries|stocks)|in stock|availab\w*|sizes?|best tested|who'?s best|recommend\w*)\b/.test(t);
    if (!c && needsC && (e.deictic || t.split(' ').length <= 4) && (e.pageC || e.topicC)) c = e.pageC || e.topicC;
    if (c) {
      var a = priceArgs(e, c);
      var bad = e.size && c.sizes.map(function (z) { return z.toLowerCase(); }).indexOf(e.size) < 0 ? e.size : (e.items[0] && e.items[0].badSize) || '';
      if (bad) return hSizes(c, bad);
      if (/\b(receptors?|mechanism|target|targets|what kind of|what class|class of|studied|researched|research on)\b|^(is|are) [a-z0-9 -]+ (a|an) [a-z]+/.test(t) && !/\b(cheap\w*|price|cost|buy|vendor|who|best|stock)\b/.test(t)) return hWhatIs(c, e);
      var qtyN = (e.items[0] && e.items[0].qty) || e.qty;
      if (qtyN && qtyN > 1 && /\b(how much|cost|costs|price|total|what would|what'?s|what is)\b/.test(t) && !BLW.test(t)) { var rq0 = hQtyTotal(c, qtyN, e); if (rq0) return rq0; }
      var jm = /\$\s?(\d+(?:\.\d+)?)\s*(?:\/|per|a|an|each)?\s*(mg|vial)?\b/.exec(t);
      if (jm && /\b(good|fair|ok|okay|decent|reasonable|cheap|expensive|high|low|deal|rip.?off|overpriced|worth)\b/.test(t) && (/^(is|are|would|does|do)\b/.test(t) || /\?\s*$/.test(String(raw)))) { var rj = hPriceJudge(c, { amount: +jm[1], per: jm[2] || (+jm[1] <= 40 ? 'mg' : 'vial') }, e); if (rj) return rj; }
      if (/\b(avg|mean|range|spread|typical|average|usually|go(es)? for|going rate|market rate|how much (is|are|does|do|for)|pay for|paying for)\b/.test(t) && !e.size && !e.budget && !/\bcheap/.test(t)) { st().list.kind = ''; return hPriceRange(c, e); }
      if (/\bsizes?\b|\bwhat (mg|strengths?)\b|\bcome in\b/.test(t) && !/\bcheap/.test(t)) return hSizes(c);
      if (/\b(cheap\w*|price\w*|cost\w*|lowest|best (price|deal)|deal|bargain|budget|afford\w*|per mg|\/mg|per vial|least expensive|inexpensive|under|below|less than|how much)\b|\$\d/.test(t) || e.budget) { r = hPrice(a, e); if (r && e.go && r.intent === 'price:cheapest') { var tl = st().list.ids[0]; r.actions = goAndLook(pg, 'compound', { slug: c.slug }, tl ? 'listing:' + tl : null); } return r; }
      if (/\bwho (should|would|do you think) i (buy|get|order|source)\b|\bwho (do|would) you recommend\b|\bwho('?s| is) (the )?(best|right) (vendor|seller|place|one) for\b/.test(t)) return hPicks(c, { size: a.size, country: a.country, minScore: a.minScore }, e);
      if (/\b(who|which (vendors?|sellers?|suppliers?|ones?)|where (can i|do i|to)|anyone)\b[^?.!]{0,30}\b(sells?|selling|carr(y|ies)|stocks?|has|have|offers?|lists?|get|buy|find|source|got)\b|\bin stock\b|\bavailab\w*\b|\bwho has\b/.test(t) && !/\bbest\b/.test(t)) return hCarriers(c, e);
      if (/\bwhat('?s| is| are| does)\b|\btell me (about|more)\b|\bexplain\b|\binfo\b|\binformation\b|\bdescribe\b|\bdefine\b|\bused (for|in)\b|\bresearch (on|into|about)\b/.test(t) && !/\b(best|cheap|price|who)\b/.test(t)) return hWhatIs(c, e);
      if (/\b(rising|trending|popular)\b/.test(t)) return hRising();
      var lead = '';
      if (s.shopper.step === 'what') s.shopper.step = '';
      var country = a.country || pref('country') || '';
      var resP = hPicks(c, { size: e.size || '', country: country, minScore: e.minScore }, e, lead);
      if (!country && !s.shopper.askedCountry && resP.intent === 'shop:picks') {
        s.shopper.askedCountry = true; s.shopper.step = 'country';
        resP.html = resP.html.replace(/<\/div>$/, p('Where should it ship? Tell me your country and I’ll keep to vendors that deliver there.') + '</div>');
        resP.chips = ['Ship to the United States', 'Ship to the United Kingdom', 'Ship to Canada', 'Cheaper?', 'Why?'];
      }
      return resP;
    }
    var nl = NOT_LISTED.exec(t);
    if (nl) return hNotListed(nl[0]);
    if (/\b(peptides?|compounds?|catalog|what do you (have|sell|carry)|what can i (buy|get)|what'?s (available|listed)|what (products|items|stuff) (do you|does the grey|does this site) (have|sell|carry|stock|offer))\b/.test(t) && /\b(what|which|list|show|all|available)\b/.test(t)) return R({ say: plural(g.compounds().length, 'compound') + ' are listed, all in 5mg and 10mg vials. Most active right now: ' + listJoin(trendChips().slice(0, 3)) + '.', intent: 'compound:list',
      html: wrap(table(['Compound', 'Category', 'Vendors', 'From'], g.compounds().slice().sort(function (x, y) { return y.vendor_count - x.vendor_count; }).slice(0, 12).map(function (x) { return [esc(x.name), esc(x.category), String(x.vendor_count), pmg(x.min_price_mg)]; }), [2, 3]) + btns([btn('Browse the catalog', { type: 'navigate', route: 'compounds' }, true)])), chips: trendChips().map(function (x) { return 'Who’s best for ' + x + '?'; }) });

    // 15. follow-ups that lean on memory
    if (e.size && t.replace(/\b(what|how) about\b|\b(and|in|the|for|instead|then|ok|size|vials?|please)\b|\d+(\.\d+)?mg|[^a-z]/g, '').length <= 2) { var rs = rerun({ size: e.size }, e, pg); if (rs) return rs; }
    if (/\b(cheaper|less expensive|lower price|anything cheaper|any cheaper|cheapest one)\b|^cheaper\??$/.test(t)) return hCheaper(e, pg);
    if (e.ord && s.list.ids.length && !/\b(add|put|buy|accept|decline)\b/.test(t)) { r = hListItem(e, pg); if (r) return r; }
    if (e.ord && /\b(add|put|buy|get|grab)\b/.test(t)) return hAddThat(e, pg, BLW.test(t));
    if (/^(and |what about |how about |ok |also )?(more|others|other options|show more|what else|anything else|alternatives?|next)\s*\??$/.test(t)) { var lf = s.last; if (lf && lf.args && lf.args.c) return hCarriers(C(lf.args.c), { t: '', size: lf.args.size, country: lf.args.country }); if (lf && lf.fn === 'top') return hTopVendors({ t: 'top 10', country: lf.args.country }, lf.args.by); }
    if (e.v) return hVendor(e.v, pg);
    if (/\b(this|the) (vendor|seller|supplier|shop|store|company)\b/.test(t) && e.pageV) return hVendor(e.pageV, pg, 'legit');
    // on a compound page: "which one should I pick", "what's the spread"
    if (e.pageC && /^((so|and|ok|okay|then|but) )*(which|what) (one|listing|offer|vendor|option|seller)( here)? (should|would|do|could) (i|you|we) (pick|choose|get|buy|go with|recommend|take)\b/.test(t)) return hPicks(e.pageC, { country: pref('country') || '' }, e);
    if (e.pageC && /^((so|and|ok) )*(what'?s|whats|what is|how big is|how wide is) the (price )?(spread|range)( here)?$/.test(t)) return hPriceRange(e.pageC, e);
    if (e.pageC && /\b(this|here|it)\b/.test(t) && /\b(best|good|who|buy|get|recommend)\b/.test(t)) return hPicks(e.pageC, { country: pref('country') || '' }, e);
    if (e.pageV && /\b(here|this page|they|them)\b/.test(t) && /\b(cheap\w*|lowest)\b/.test(t)) return hCheapestAt(e.pageV, e);
    if (/\b(cheap\w*|lowest price|best price|best deal)\b/.test(t)) return R({ say: 'Cheapest what? Name a compound and I’ll find the lowest price per mg in stock.', intent: 'price?', chips: trendChips().map(function (x) { return 'Cheapest ' + x; }) });
    if (s.shopper.step === 'what' && t.split(' ').length <= 8) return R({ say: 'Tell me the compound and I’ll line up the best value, the best tested and the fastest. These are moving right now:', intent: 'shop:what?', chips: trendChips() });

    // 16. the rest
    if (OFFTOPIC.test(t)) return hOffTopic();
    if (e.go) { var nav2 = navTarget(t, e); if (nav2) return hNav(nav2, e, pg); }
    return hFallback(pg);
  }
  function hFallback(pg) {
    var s = st(), n = (s.fb = (s.fb || 0) + 1), c = C(s.c), v = V(s.vendor), rq = s.lastReq && GG().bids.get(s.lastReq);
    var lines = ['I didn’t quite catch that. I can find prices, check a vendor, compare lab reports, or build and send a Bid List.',
      'Not sure I followed. Try a compound, a vendor, or a question about your bids.',
      'That one’s outside what I can read. Ask me about prices, vendors, COAs or bidding.'];
    var say = s.topic === 'bid' && rq && rq.status === 'open' ? 'Not sure I followed. Want an update on ' + rq.id + '? I can show the best offer or the latest.'
      : s.topic === 'compound' && c ? 'Not sure I followed. Still on ' + c.name + '? I can find the cheapest, the best tested or who delivers fastest.'
      : s.topic === 'vendor' && v ? 'Not sure I followed. Still on ' + shortName(v) + '? I can check their testing, prices or shipping.'
      : lines[(n - 1) % lines.length];
    var chips = s.topic === 'compound' && c ? ['Cheapest ' + c.name, 'Best tested ' + c.name, 'Fastest ' + c.name] : s.topic === 'vendor' && v ? ['Is ' + shortName(v) + ' legit?', 'Cheapest at ' + shortName(v), 'Does ' + shortName(v) + ' ship worldwide?'] : s.topic === 'bid' && rq ? ['Which bid is best?', 'Any bids yet?'] : suggestChips(pg);
    return R({ say: say, mood: 'thinking', intent: 'fallback', chips: chips });
  }

  // ================================================================== PAGE-AWARE SUGGESTIONS
  function suggestChips(pg) {
    var g = GG(), out = [], v = pageVendor(pg), c = pageCompound(pg), req = pageReq(pg);
    if (v) out = ['Is ' + shortName(v) + ' legit?', 'Cheapest listing here', 'Compare ' + shortName(v) + ' with ' + shortName(rival(v)), 'Show the score breakdown'];
    else if (c) out = ['Who’s best for ' + c.name + '?', 'Cheapest ' + c.name, 'Best tested ' + c.name, 'Put 10 ' + c.name + ' on my Bid List'];
    else if (pg.route === 'vendor-desk') return DESK_CHIPS[deskLang()].slice(0, 5);
    else if (pg.route === 'bid' || req) out = ['Which bid is best?', 'Show me where to accept', 'How much time is left?', 'What if nobody bids?'];
    else if (pg.route === 'vendors') out = ['Top vendors by Grey Score', 'Who ships to my country?', 'Fastest shipping vendors', 'Which vendor has the best testing?'];
    else if (pg.route === 'compounds') out = ['What’s rising?', 'Cheapest Retatrutide', 'Best tested BPC-157', 'Who sells Tirzepatide?'];
    else if (pg.route === 'intelligence') out = ['Where is demand highest?', 'What’s rising?', 'Market signals', 'Top vendors by Grey Score'];
    else if (pg.route === 'coas') out = ['Which vendors failed lab testing this year?', 'Which COAs are pending?', 'Highest purity COA', 'What is LC-MS?'];
    else if (pg.route === 'cart' || pg.route === 'checkout') out = ['Send my cart out to bid', 'Should I bid or just check out?', 'Could I get my cart cheaper?'];
    else if (pg.route === 'pricing' || pg.route === 'apply') out = ['What does it cost to sell here?', 'How do you vet vendors?', 'How does the Grey Score work?'];
    else if (pg.route === 'bidding') out = ['Put 50 reta 10mg and 20 bpc on my Bid List', 'How does bidding work?', 'Show me live bids'];
    else if (pg.route === 'bids-won') out = ['Who’s winning the most bids?', 'How much do people save?', 'What do vendors see?'];
    else if (pg.route === 'track') out = ['Track my order', 'My order is late', 'Talk to a person'];
    else if (pg.route === 'about') out = ['How do you vet vendors?', 'What does research use only mean?', 'How does the Grey Score work?'];
    else out = ['Who sells Retatrutide for the least per mg?', 'Which vendor has the best testing?', 'Put 50 reta 10mg and 20 bpc on my Bid List', 'Is Apex legit?'];
    var open = g.bids.all().filter(function (r) { return r.status === 'open'; });
    if (open.length && pg.route !== 'bid') out.unshift('Any bids yet?');
    else if (g.bidList.count() && pg.route !== 'bid') out.unshift('Send my Bid List out');
    return uniq(out).slice(0, 5);
  }

  // ================================================================== GREETING (the personal shopper opener)
  function greet(ctx) {
    injectCss();
    var s = st(), pg = pageOf(ctx), g = GG(), role = pref('role'), first = !s.greeted && !role;
    if (pg.route === 'vendor-desk') { s.greeted = true; var dg = deskGreet(ctx); save(); return dg; }
    s.greeted = true;
    var r;
    if (first) {
      s.shopper.step = 'role';
      r = R({ say: 'Hi, I’m Luca, your personal shopper on The Grey. Buying retail, wholesale, are you a vendor, or just looking?', mood: 'happy', intent: 'greet:first',
        html: wrap(p('Hi, I’m <b>Luca</b>, your personal shopper on The Grey. I know every listing, price and lab report on the board.') + p('Are you buying <b>retail</b>, <b>wholesale</b>, are you a <b>vendor</b>, or <b>just looking</b>?') + RUO),
        chips: ['Retail', 'Wholesale', 'I’m a vendor', 'Just looking'] });
    } else {
      var bits = [], open = g.bids.all().filter(function (x) { return x.status === 'open'; }), nb = 0;
      open.forEach(function (x) { nb += (x.bids || []).filter(function (b) { return b.status === 'open'; }).length; });
      if (open.length) bits.push(nb ? plural(nb, 'bid') + ' waiting on your request' + (open.length > 1 ? 's' : '') : 'your request is out, bids on the way');
      if (g.bidList.count()) bits.push(plural(g.bidList.count(), 'item') + ' on your Bid List');
      if (g.cart.count()) bits.push(plural(g.cart.count(), 'vial') + ' in your cart');
      var v = pageVendor(pg), c = pageCompound(pg), here = v ? vendorLine(v) : c ? compoundLine(c) : '';
      var hello = s.turn ? 'Back again.' : 'Welcome back.';
      r = R({ say: hello + ' ' + (bits.length ? cap(listJoin(bits)) + '.' : here ? here : 'What are we shopping for today?'), mood: 'happy', intent: 'greet:back', voice: ['greet.back'].concat(nb || open.length ? ['greet.bids'] : g.bidList.count() ? ['greet.list'] : []),
        html: wrap(p(esc(hello) + ' ' + (bits.length ? esc(cap(listJoin(bits))) + '.' : 'What are we shopping for today?')) + (here ? p(esc(here)) : '')),
        chips: suggestChips(pg) });
    }
    save();
    return r;
  }

  // ================================================================== EXEC: buttons and page actions
  function wait(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  function goTo(route, params) {
    return new Promise(function (res) {
      var done = false, off = null;
      var fin = function () { if (done) return; done = true; try { if (off) off(); } catch (e) { /* ignore */ } setTimeout(res, 90); };
      try { off = GG().on('page:change', fin); } catch (e) { /* no events */ }
      try {
        var gp = W.GreyPage;
        if (gp && typeof gp.go === 'function') gp.go(route, params || {});
        else if (W.location) W.location.hash = '#/' + route + (params && (params.slug || params.id || params.order) ? '/' + encodeURIComponent(params.slug || params.id || params.order) : '');
      } catch (e) { /* page missing */ }
      setTimeout(fin, 450);
    });
  }
  function routeFor(target) {
    var m = /^([a-z-]+):?(.*)$/.exec(target || ''), kind = m ? m[1] : '', id = m ? m[2] : '';
    if (kind === 'listing') { var l = L(id); return l ? { route: 'compound', params: { slug: l.compound_slug } } : null; }
    if (kind === 'vendor' || kind === 'score') return { route: 'vendor', params: { slug: id } };
    if (kind === 'compound') return { route: 'compound', params: { slug: id } };
    if (kind === 'bid') { var b = id.split('-').slice(0, 3).join('-'); return { route: 'bid', params: { id: b } }; }
    if (/^(heatmap|signals|rankings|rising)$/.test(kind)) return { route: 'intelligence', params: {} };
    if (kind === 'bidboard') { var rq = GG().bids.latest(); return rq ? { route: 'bid', params: { id: rq.id } } : null; }
    if (kind === 'nav') return { route: id, params: {} };
    return null;
  }
  function labelFor(target) {
    var m = /^([a-z-]+):?(.*)$/.exec(target || ''), kind = m ? m[1] : '', id = m ? m[2] : '';
    if (kind === 'listing') { var l = L(id); return l ? shortName(V(l.vendor_slug)) + '’s ' + l.compound + ' ' + l.size + ', ' + pmg(l.price_mg) : 'that listing'; }
    if (kind === 'score') return shortName(V(id)) + '’s score breakdown';
    if (kind === 'vendor') return V(id) ? V(id).name : 'that vendor';
    if (kind === 'compound') return C(id) ? C(id).name : 'that compound';
    return { heatmap: 'the heat map', signals: 'market signals', rankings: 'the rankings', rising: 'rising compounds', bidlist: 'your Bid List', cart: 'your cart', bidboard: 'the live bids' }[kind] || 'that';
  }
  function execShow(target) {
    var go = Promise.resolve(), sm = /^score:(.+)$/.exec(String(target || '')), pg = pageOf(null);
    // BR-03: a score breakdown is only shown in full on the vendor's own page; elsewhere it can be a hover-only panel.
    if (sm && !(pg.route === 'vendor' && pg.params && pg.params.slug === sm[1])) go = goTo('vendor', { slug: sm[1] });
    else if (!present(target)) { var rt = routeFor(target); if (rt) go = goTo(rt.route, rt.params); }
    return go.then(function () { return R({ say: 'Here: ' + labelFor(target) + '.', intent: 'show', actions: [{ type: 'walkTo', target: target }, { type: 'highlight', target: target }] }); });
  }
  function itemsFromAct(list) { return (list || []).map(function (i) { var c = C(i.compound); return c ? { compound: c, size: String(i.size || '').toLowerCase() || null, qty: +i.qty || null } : null; }).filter(Boolean); }
  function reqOfBid(bidId) { var out = null; GG().bids.all().forEach(function (r) { (r.bids || []).forEach(function (b) { if (b.id === bidId) out = r; }); }); return out; }
  function execData(a, pg) {
    var g = GG(), e0 = { t: '', items: [], c: null, v: null, size: '', vendors: [], ord: 0 };
    switch (a.type) {
      case 'bidAdd': return hBidAdd(itemsFromAct(a.items), e0);
      case 'bidSend':
        if (a.drop && a.drop.length) mutating(function () { a.drop.forEach(function (it) { g.bidList.remove(it.compound, it.size); }); });
        // the list changed since Luca summarised it: summarise the new one first
        if (a.sig && a.sig !== listSig(g.bidList.items())) return hBidSend(e0, pg, { max: a.max || 0, ask: true });
        return hBidSend(e0, pg, { vendors: a.vendors || null, max: a.max || 0 });
      case 'bidSplit': return hBidSplit(a.groups || [], a.max || 0);
      case 'bidAccept': { var rq = reqOfBid(a.bidId); return hBidAccept({ t: '', bidId: a.bidId, req: rq ? rq.id : '' }, pg); }
      case 'bidDecline': { var rq2 = reqOfBid(a.bidId); return hBidDecline({ t: '', bidId: a.bidId, req: rq2 ? rq2.id : '' }, pg); }
      case 'bidCancel': return hBidCancel({ t: '', req: a.requestId || a.id || '' }, pg);
      case 'bidRemove': return hBidRemove({ t: '', c: C(a.compound), size: a.size || '' });
      case 'bidClear': return hBidClear();
      case 'bidSwap': {
        if (st().minor) return hMinorLock();
        var cs = C(a.compound); if (!cs) return null;
        var old = g.bidList.items().filter(function (it) { return it.compound === cs.name && it.size.toLowerCase() === String(a.from || '').toLowerCase(); })[0];
        mutating(function () { if (old) g.bidList.remove(cs.name, old.size); });
        return hBidAdd([{ compound: cs, size: String(a.size).toLowerCase(), qty: old ? old.qty : null }], { t: '' });
      }
      case 'navigate': return R({ say: a.say || 'Opening it now.', intent: 'nav:' + a.route, actions: [{ type: 'navigate', route: a.route, params: a.params || {} }] });
      case 'bidQty': return hBidQty({ t: '', c: C(a.compound), size: a.size || '', qty: +a.qty });
      case 'cartAdd': {
        if (st().minor) return hMinorLock();
        var l = L(a.listingId); if (!l) return R({ say: 'That listing isn’t available any more.', mood: 'apologetic', intent: 'cart:add-missing' });
        var q = Math.max(+a.qty || 1, l.moq_n || 1), res = mutating(function () { return g.cart.add(l.id, q); });
        if (!res.ok) return R({ say: res.error || 'That couldn’t be added.', mood: 'apologetic', intent: 'cart:add-failed' });
        remember('listing', [l.id]); topic('compound', C(l.compound));
        return R({ say: 'Added ' + q + ' × ' + l.compound + ' ' + l.size + ' from ' + shortName(V(l.vendor_slug)) + '. Cart total ' + money(g.cart.total()) + '.', mood: 'happy', intent: 'cart:add',
          html: wrap(cartSummaryHtml() + btns([btn('Checkout', { type: 'navigate', route: 'checkout' }, true), btn('Turn cart into a bid', { type: 'cartToBid' })])), actions: lookAt('cart'), chips: ['Show my cart', 'Checkout', 'Turn my cart into a bid'] });
      }
      case 'cartAddMany': if (st().minor) return hMinorLock(); return hCartAddMany(a.items || []);
      case 'cartToBid': return hCartToBid();
      case 'cartBidAsk': return hCartBid(pg);
      case 'cartBid': return doCartBid(a, pg);
      case 'bidBuyFull': return hBuyFull(pg, a.id || a.requestId || '', true);
      case 'bidResubmit': return hResubmit(pg, a.id || a.requestId || '') || R({ say: 'There’s nothing to send out again.', intent: 'bid:resubmit-none', voice: ['gen.none'] });
      case 'cartRemove': mutating(function () { g.cart.remove(a.listingId); }); return R({ say: 'Removed. Cart total ' + money(g.cart.total()) + '.', intent: 'cart:remove', chips: ['Show my cart'] });
      case 'ticket': {
        var tk = mutating(function () { return g.tickets.create({ topic: a.topic || 'Support', summary: a.summary || '', vendor: a.vendor || null, order: a.order || null, priority: a.priority || 'normal' }); });
        st().ticket = tk.id; st().ticketTurn = st().turn;
        return R({ say: 'Ticket ' + tk.id + ' is open, ' + tk.priority + ' priority: support replies ' + tk.eta + '.', mood: 'concerned', intent: 'ticket', chips: ['What’s the status of my ticket?'] });
      }
      case 'setPref': setPref(a.key, a.value); return null;
      case 'ask': return answer(String(a.text || a.question || ''), { page: pg });
    }
    return null;
  }
  function execUi(a) {
    var D0 = W.LucaDirector, ag = W.LucaAgent, tr = W.LucaTours, vo = W.LucaVoice;
    try {
      if (D0 && typeof D0.run === 'function') return D0.run([a]);
      switch (a.type) {
        case 'tour': return tr && typeof tr.start === 'function' ? tr.start(a.id, { mode: a.mode || 'show' }) : null;
        case 'explain': return ag && ag.perform ? ag.perform({ kind: 'explain', target: a.target || 'this' }, a.say ? { say: a.say } : {}) : null;
        case 'perform': return ag && ag.perform && a.cmd ? ag.perform(a.cmd) : null;
        case 'click': case 'back': case 'forward': return ag && ag.perform ? ag.perform({ kind: a.type, target: a.target }) : null;
        case 'scroll': return ag && ag.run ? ag.run([{ do: 'scroll', dir: a.dir, target: a.target }]) : null;
        case 'type': return ag && ag.run ? ag.run([{ do: 'type', target: a.target || 'search', text: String(a.text || ''), submit: a.submit !== false }]) : null;
        case 'go': return ag && ag.go ? ag.go(a.route, a.params || {}) : goTo(a.route, a.params || {});
        case 'follow': if (ag) ag.follow = a.on !== false; return null;
        case 'voice': if (vo) vo.enabled = a.on !== false; return null;
        case 'listen': return vo && typeof vo.listen === 'function' && a.mode !== 'off' ? vo.listen({ mode: a.mode || 'once' }) : null;
      }
    } catch (e) { /* the page is changing */ }
    return null;
  }
  function exec(a) {
    try {
      if (!a || !a.type) return Promise.resolve(null);
      var pg = pageOf(null), gp = W.GreyPage;
      if (a.type === 'navigate') return goTo(a.route, a.params || {}).then(function () { save(); return null; });
      if (a.type === 'filter') {
        if (gp && typeof gp.filter === 'function') { try { gp.filter(a.params || {}); } catch (e) { /* page */ } return Promise.resolve(null); }
        var rt = a.params && a.params.compound ? 'compounds' : 'vendors';
        return goTo(rt, a.params || {}).then(function () { return null; });
      }
      if (a.type === 'openBidList' || a.type === 'openCart') { try { if (gp && typeof gp[a.type] === 'function') gp[a.type](); } catch (e) { /* page */ } return Promise.resolve(null); }
      if (a.type === 'show') return execShow(a.target);
      if (/^(walkTo|point|highlight|emote)$/.test(a.type)) return Promise.resolve(null);
      // round 2b motion and toggles: the director runs these itself; this is the fallback for a shell without it
      if (/^(tour|explain|perform|click|back|forward|scroll|type|go|follow|voice|listen)$/.test(a.type)) return Promise.resolve(execUi(a)).then(function () { return null; }, function () { return null; });
      var out = execData(a, pg);
      save();
      if (out && out.actions && out.actions.length && a.type !== 'ask') {
        // a reply from a button may carry a page move (send -> bid room); run it here, keep the motion for the shell
        var moves = out.actions.filter(function (x) { return x.type === 'navigate'; });
        if (moves.length) { out.actions = out.actions.filter(function (x) { return x.type !== 'navigate'; }); return goTo(moves[0].route, moves[0].params).then(function () { return out; }); }
      }
      return Promise.resolve(out);
    } catch (err) {
      return Promise.resolve(R({ say: 'Sorry, that didn’t go through. Try again in a moment?', mood: 'apologetic', intent: 'error:exec' }));
    }
  }

  // ================================================================== EVENTS: narrating the bid room
  function recentSelf(ms) { return Date.now() - (st().selfAt || 0) < (ms || 1500); }
  function throttle(key, ms) { var s = st(), now = Date.now(); if (s.said[key] && now - s.said[key] < ms) return true; s.said[key] = now; return false; }
  // Bid List and cart narration reads live state, coalesces bursts and corrects itself: a quick run of adds ends in
  // one line with the real totals, never a stale count.
  var evTimer = {};
  function sigOf(kind) { var g = GG(); return kind === 'cart' ? g.cart.count() + ':' + g.cart.total() : JSON.stringify(g.bidList.items()); }
  function liveLine(kind) {
    var g = GG();
    if (kind === 'cart') {
      var cn = g.cart.count(); if (!cn) return null;
      return R({ say: 'Cart: ' + plural(cn, 'vial') + ' from ' + plural(g.cart.byVendor().length, 'vendor') + ', ' + money(g.cart.total()) + ' before shipping.', mood: 'happy', intent: 'event:cart', quiet: true, actions: lookAt('cart'), chips: ['Show my cart', 'Turn my cart into a bid', 'Checkout'] });
    }
    var n = g.bidList.count(); if (!n) return null;
    var m = matchOf(g.bidList.items()), ok = m.vendors.filter(function (x) { return !x.belowFloor; }).length;
    return R({ say: 'Bid List: ' + plural(n, 'item') + ', ' + plural(g.bidList.vials(), 'vial') + '. ' + (ok ? plural(ok, 'vendor') + ' at Grey Score ' + score1(floorV()) + '+ can fill all of it.' : m.vendors.length ? 'Only vendors under Grey Score ' + score1(floorV()) + ' can fill all of it.' : 'No single vendor has everything yet.'), mood: 'happy', intent: 'event:bidlist', quiet: true,
      actions: lookAt('bidlist'), chips: ok ? ['Send it out to bid', 'What’s on my Bid List?'] : ['What’s on my Bid List?', 'How should I split it?'] });
  }
  // Debounced (round 2b): on a live page every Bid List / cart change only (re)arms a short timer, and the settled state
  // is narrated once. B's two-item "Repair pair" starter adds BPC-157 and TB-500 in one tick: that is one line with
  // 2 items, not "1 item" and then "2 items". With the director, the settled line goes back through
  // LucaDirector.narrate(evt, {settled: true}) so it is rendered and spoken like any event; with only an old shell, via
  // Luca.say. Without either (Node, a page with no shell) the first change answers at once and the rest are throttled.
  function liveSurface() {
    if (typeof setTimeout !== 'function') return '';
    if (W.LucaDirector && typeof W.LucaDirector.narrate === 'function' && W.LucaDirector.registered !== false) return 'director';
    return W.Luca && typeof W.Luca.say === 'function' ? 'shell' : '';
  }
  function settledLine(kind) {
    var s = st(), sig = sigOf(kind);
    if (sig === s.evt[kind]) return null;
    s.evt[kind] = sig; s.said[kind] = Date.now(); save();
    return liveLine(kind);
  }
  function trailing(kind, ms) {
    clearTimeout(evTimer[kind]);
    evTimer[kind] = setTimeout(function () {
      evTimer[kind] = null;
      try {
        var s = st();
        if (sigOf(kind) === s.evt[kind]) return;
        if (recentSelf(1200) || (kind === 'cart' && /^checkout/.test(pageOf(null).route || ''))) { s.evt[kind] = sigOf(kind); save(); return; }
        var how = liveSurface();
        if (how === 'director') { W.LucaDirector.narrate(kind + ':change', { settled: true }); return; }
        var r = settledLine(kind);
        if (r && how === 'shell') W.Luca.say(r.say, r.mood);
      } catch (e) { /* page gone */ }
    }, ms);
  }
  function listEvent(kind, pg, payload) {
    var s = st();
    if (payload && payload.settled) return settledLine(kind);                 // the debounced call back from the director
    if (recentSelf()) { s.evt[kind] = sigOf(kind); return null; }          // our own change: the reply already said it
    if (kind === 'cart' && /^checkout/.test(pg.route || '')) { s.evt[kind] = sigOf(kind); return null; }   // checkout shows the totals itself
    if (liveSurface()) { trailing(kind, s.said[kind] && Date.now() - s.said[kind] < 4000 ? 1100 : 380); return null; }
    if (s.said[kind] && Date.now() - s.said[kind] < 4000) return null;
    s.said[kind] = Date.now(); s.evt[kind] = sigOf(kind);
    return liveLine(kind);
  }
  function posText(open, bid) {
    var n = open.length, rank = open.indexOf(bid) + 1;
    if (n === 1) return 'the first one in';
    if (rank === 1) return 'the lowest so far';
    if (rank === n) return 'the highest of ' + n;
    var hiRank = n - rank + 1;
    return hiRank < rank ? (hiRank === 2 ? 'second highest' : nth(hiRank) + ' highest') + ' of ' + n : (rank === 2 ? 'second lowest' : nth(rank) + ' lowest') + ' of ' + n;
  }
  // the same bid event asked twice (a shell that still narrates, plus the director) is narrated once
  var evSeen = {};
  function onEvent(evt, payload, ctx) {
    try {
      var g = GG(), s = st(), pg = pageOf(ctx), req, bid, r = null;
      // the Vendor desk narrates for the vendor; desk events never reach the shopper's pages
      if (pg.route === 'vendor-desk') { if (/^(bid:request|bid:declined|bid:accepted|desk:)/.test(evt)) { r = deskEvent(evt, payload, pg); save(); return r; } if (/^bid:/.test(evt)) return null; }
      if (/^desk:/.test(evt) || evt === 'bid:request' || evt === 'bid:declined') return null;
      if (/^bid:/.test(evt) && payload && payload.bid) {
        var dk = evt + ':' + payload.bid.id + ':' + payload.bid.total + ':' + payload.bid.status, nowE = Date.now();
        if (evSeen[dk] && nowE - evSeen[dk] < 1500) return null;
        evSeen[dk] = nowE;
      }
      if (evt === 'bid:new' && payload && payload.bid) {
        req = payload.request; bid = payload.bid;
        var open = (req.bids || []).filter(function (b) { return b.status === 'open'; }).sort(function (a, b) { return a.total - b.total; });
        var rank = open.indexOf(bid) + 1, firsts = req.bids.filter(function (b) { return !b.revised; }).length, all = firsts >= req.matched.length;
        var best = g.bids.best(req);
        var pos = posText(open, bid);
        s.lastReq = req.id; s.topic = 'bid';
        if (all && best) {
          // narration ends on the pick, never "Accept it?": accepting places the order and is the visitor's tap
          setPending(null);
          because(shortName(best.vendorName) + ' is the best value on The Grey’s bid rule: ' + bidRule() + '.');
          r = R({ say: fit(['New offer from ' + shortName(bid.vendorName) + ': ' + money(bid.total) + ' (' + offerTag(bid) + '). That’s all ' + req.matched.length + ' in. Best value: ' + shortName(best.vendorName) + ' at ' + money(best.total) + '. Accepting is yours.',
              'New offer from ' + shortName(bid.vendorName) + ': ' + money(bid.total) + ', ' + pos + '. That’s all ' + req.matched.length + ' in. Best value: ' + shortName(best.vendorName) + ' at ' + money(best.total) + '. Accepting is yours when you’re ready.',
              'New offer from ' + shortName(bid.vendorName) + ': ' + money(bid.total) + '. That’s all ' + req.matched.length + ' in. Best value: ' + shortName(best.vendorName) + ' at ' + money(best.total) + '. Accepting is yours.',
              'That’s all ' + req.matched.length + ' offers in. Best value: ' + shortName(best.vendorName) + ' at ' + money(best.total) + '. Accepting is yours.']), mood: 'excited', intent: 'event:bid-all', voice: ['bid.allIn', 'v.bestvalue.' + best.vendor],
            html: wrap(p('All <b>' + req.matched.length + '</b> bids are in on <span class="lb-mono">' + esc(req.id) + '</span>.') + bidRows(req, best) + note('Best value = ' + esc(bidRule()) + '. Accepting places the order, so that tap is yours.') + btns([btn('Show me where to accept', { type: 'bidAccept', bidId: best.id }, true), btn('Decline the highest', { type: 'bidDecline', bidId: open[open.length - 1].id })])),
            actions: lookAt('bid:' + best.id), chips: ['Show me where to accept', 'Decline the highest', 'Why?'] });
        } else {
          var lbl = offerTag(bid);
          r = R({ say: fit(['New offer from ' + shortName(bid.vendorName) + ': ' + money(bid.total) + ' (' + lbl + '), ' + pos + '.', 'New offer from ' + shortName(bid.vendorName) + ': ' + money(bid.total) + ' (' + lbl + ').']), mood: rank === 1 ? 'excited' : 'happy', intent: 'event:bid-new', voice: open.length === 1 ? ['bid.firstIn'] : rank === 1 ? ['bid.new', 'bid.lowest'] : ['bid.new'],
            html: wrap(p('New offer from <b>' + esc(bid.vendorName) + '</b>: <b>' + money(bid.total) + '</b> (' + esc(pos) + '), Grey Score ' + score1(bid.greyScore) + ', ships ' + esc(range(bid.leadDays)) + ' days.') + p('<b>' + esc(offerLabel(bid)) + '</b>' + (bid.saved ? ': ' + money(bid.saved) + ' under its listed prices' : '') + (bid.beatsLowest && !/lowest listed price/i.test(offerLabel(bid)) ? '. Beats the lowest listed price on The Grey.' : '.')) + note(firsts + ' of ' + req.matched.length + ' vendors have answered. You can accept any offer now.')),
            actions: lookAt('bid:' + bid.id), chips: ['Which bid is best?', 'Any more bids?'] });
        }
      } else if (evt === 'bid:revised' && payload && payload.bid) {
        req = payload.request; bid = payload.bid;
        var prev = payload.previous, lowest = g.bids.cheapest(req) === bid;
        r = R({ say: shortName(bid.vendorName) + ' sent its better offer, ' + money(prev ? prev.total - bid.total : bid.savedVsFirst) + ' lower: now ' + money(bid.total) + (lowest ? ', the new lowest.' : '.'), mood: lowest ? 'excited' : 'happy', intent: 'event:bid-revised', voice: lowest ? ['bid.revised', 'bid.lowest'] : ['bid.revised'],
          html: wrap(p('<b>' + esc(bid.vendorName) + '</b> revised: ' + (prev ? '<s>' + money(prev.total) + '</s> → ' : '') + '<b>' + money(bid.total) + '</b>' + (lowest ? ', now the lowest.' : '.')) + btns([btn('Show me where to accept', { type: 'bidAccept', bidId: bid.id }, true)])),
          actions: lookAt('bid:' + bid.id), chips: ['Which bid is best?', 'Show me where to accept'] });
      } else if (evt === 'bid:accepted' && payload && payload.bid) {
        if (recentSelf(3000)) return null;
        req = payload.request; bid = payload.bid;
        var others = (req.bids || []).filter(function (b) { return b.closedReason === 'won-by-another'; }).length;
        r = R({ say: fit(['Deal: ' + shortName(bid.vendorName) + ' at ' + money(bid.total) + '. Order ' + req.order.id + ', tracking ' + req.order.tracking + '.' + (others ? ' The other vendors were told only “won by another vendor”.' : ''), 'Deal: ' + shortName(bid.vendorName) + ' at ' + money(bid.total) + '. Order ' + req.order.id + '.' + (others ? ' The others were told “won by another vendor”.' : '')]),
          mood: 'proud', intent: 'event:bid-accepted', voice: others ? ['bid.accepted', 'bid.othersTold'] : ['bid.accepted'],
          html: wrap(p('Deal: <b>' + esc(bid.vendorName) + '</b> at <b>' + money(bid.total) + '</b>. Order <span class="lb-mono">' + esc(req.order.id) + '</span>, tracking <span class="lb-mono">' + esc(req.order.tracking) + '</span>.') + (others ? note(plural(others, 'other vendor') + ' were told only “won by another vendor”, never who. It shows on Live bids without your name.') : '')),
          chips: ['Track my order', 'Show me live bids'] });
      } else if (evt === 'bid:expired' && payload && payload.id) {
        req = payload; var nOff = (req.bids || []).filter(function (b) { return !b.revised; }).length;
        if (req.resubmittedAs || req.fallback) return null;
        var sayX = 'The 24 hours are up on ' + req.id + (nOff ? ': ' + plural(nOff, 'offer') + ', no winner.' : ' with no offers.') + ' Buy it at full price, or send it out again?';
        r = hExpiredChoices(req, pg, sayX); r.intent = 'event:bid-expired';
      } else if (evt === 'bidlist:change') {
        r = listEvent('bidlist', pg, payload);
      } else if (evt === 'cart:change') {
        r = listEvent('cart', pg, payload);
      }
      save();
      return r;
    } catch (err) { return null; }
  }
  function nth(n) { return n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'); }

  // ================================================================== PUBLIC
  // In a real page, a question asked while bids are still landing is answered from the state ~0.4 s later, when the
  // shell shows it, so a bid that lands during the typing beat is counted (no "No bids yet" under a "New bid" line).
  function biddingLive() {
    try { return GG().bids.all().some(function (r) { return r.status === 'open' && (r.bids || []).length < (r.matched || []).length; }); } catch (e) { return false; }
  }
  function ask(text, ctx) {
    var live = W.document && typeof W.document.readyState === 'string' && typeof W.setTimeout === 'function' && biddingLive();
    if (live) return new Promise(function (res) { W.setTimeout(function () { askNow(text, ctx).then(res); }, 420); });
    return askNow(text, ctx);
  }
  function askNow(text, ctx) {
    var r;
    injectCss();
    var q = String(text == null ? '' : text).slice(0, 600), q2 = q.replace(OPEN_TAIL, ''), openIt = q2 !== q && q2.trim().split(/\s+/).length >= 2;
    if (openIt && TOP_OPEN.test(bare(q)) && /\b(vendors?|sellers?|suppliers?|directory)\b/.test(bare(q2)) && !/\b(which|who|what)\b/.test(bare(q2))) openIt = false;
    try { r = answer(openIt ? q2 : q, ctx); r = afterRoute(openIt ? q2 : q, r, pageOf(ctx)); if (openIt) r = openTop(r, pageOf(ctx)); }
    catch (err) { r = R({ say: 'Sorry, I tripped over that one. Try asking another way?', mood: 'apologetic', intent: 'error', chips: suggestChips(pageOf(ctx)) }); if (W.LucaBrain && W.LucaBrain.debug) r.error = String(err && err.stack || err); }
    if (!r) r = hFallback(pageOf(ctx));
    try { st().lastIntent = r.intent; } catch (e) { /* ignore */ }
    save();
    return Promise.resolve(r);
  }
  function suggest(ctx) { try { return suggestChips(pageOf(ctx)); } catch (e) { return ['What can you do?']; } }
  function reset() { S = blank(); try { if (W.sessionStorage) W.sessionStorage.removeItem(SKEY); } catch (e) { /* private mode */ } }

  W.LucaBrain = {
    greet: greet, ask: ask, suggest: suggest, exec: exec, onEvent: onEvent, reset: reset,
    // round 3: the Vendor desk greeting (zh with an English gloss, or en) and its Mandarin lines (desk.json)
    deskGreet: function (ctx, lang) { try { return deskGreet(ctx, lang); } catch (e) { return null; } }, deskLang: deskLang,
    voiceDesk: function () { var o = {}; Object.keys(VDESK).forEach(function (k) { o[k] = VDESK[k]; }); return o; },
    css: CSS, injectCss: injectCss, version: VERSION,
    // voiceLines(): every line a Reply's voice ids can name, in brain.json form (tests/brain-voice.js --write builds
    // site/luca/voice/lines/brain.json from it); voiceText(id, persona) for the lab and the director's captions
    voiceLines: voiceLines, voiceText: function (id, p) { var t = vTable()[id]; return t ? t[p === 2 || p === '2' ? 2 : 1] : has.call(VSHARED, id) ? VSHARED[id] : has.call(VDESK, id) ? VDESK[id] : null; },
    // voiceShared(): the recorded agent/tours lines a reply may borrow ({id: text}), outside brain.json
    voiceShared: function () { var o = {}; Object.keys(VSHARED).forEach(function (k) { o[k] = VSHARED[k]; }); return o; },
    guard: function (text) { return Guard.kind(text, false, compoundsIn(normalize(text)).length > 0) || (Guard.brand(text) ? 'rx' : '') || (selfHarm(normalize(text)) ? 'selfharm' : ''); },
    // render(kind, ids): the same cards Luca uses, for a shell or a future server-side model (see LLM-HOOKUP.md).
    // kind: 'listings' (listing ids) | 'vendors' (vendor slugs) | 'bidlist' (the current Bid List). Unknown ids are skipped.
    render: function (kind, ids) {
      injectCss(); ids = [].concat(ids || []);
      if (kind === 'listings') { var ls = ids.map(function (id) { return GG().listing(id); }).filter(Boolean); return ls.length ? wrap(ls.map(function (l) { return listingCard(l); }).join('')) : ''; }
      if (kind === 'vendors') { var vs = ids.map(function (sl) { return GG().vendor(sl); }).filter(Boolean); return vs.length ? wrap(vs.map(function (v) { return vendorCard(v); }).join('')) : ''; }
      if (kind === 'bidlist') { var it = GG().bidList.items(); return it.length ? wrap(bidListTable(it)) : ''; }
      return '';
    },
    normalize: normalize, debug: false, _guardRule: function (text, ctxC) { return Guard.which(text, !!ctxC, compoundsIn(normalize(text)).length > 0); }
  };
})(typeof window !== 'undefined' ? window : this);
