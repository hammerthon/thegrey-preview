/* The Grey · Luca voice (window.LucaVoice)
 *
 * One voice for both Luca shells. Luca speaks pre-recorded ElevenLabs clips (the bank, one voice per Luca), played
 * through Web Audio so the mouth follows the real sound (an AnalyserNode drives speak:level). Without a clip he is silent
 * but alive: the mouth mimes for the reading time and the shell shows the caption. The device voice (speechSynthesis)
 * is off everywhere (round 2b, D1); ?devicevoice=1 turns it back on for lab use. Speech in goes through
 * SpeechRecognition: push-to-talk, hands-free with the wake word "Luca", echo control and barge-in.
 * Spec: qa/ROUND-2.md "window.LucaVoice" + "Round 2b contract". Notes: qa/r2/voice/NOTES.md, qa/r2b/voice/NOTES.md.
 * Lab: luca/lab/voice.html (?bank=test loads the tone bank in luca/lab/test-bank/).
 *
 * API
 *   supported                       {tts, stt, clips}
 *   config() -> {deviceVoice, ...}  deviceVoice: false unless the page URL has ?devicevoice=1 (D1). config({k: v})
 *                                   tunes timings (cps, gapMs, levelHz, ...); deviceVoice can't be set from code.
 *                                   config.<k> is the same live tuning (tests set config.cps etc. directly).
 *   bank                            window.LUCA_VOICE_BANK (luca/voice/manifest.js; the placeholder has no clips):
 *                                   {version, base?, test?, personas: {1: {voice, ext, ids: {id: {text, ms, v?}}}, 2: ...}}
 *                                   (v: the clip's content hash, sent as ?v= so a re-recorded line is never stale)
 *   has(id, persona)                a clip for that id and Luca exists (persona omitted: either Luca)
 *   lineOf(text, persona) -> id     the bank id whose normalised text matches exactly (toSpeech, case and punctuation
 *                                   ignored), or null
 *   linesOf(text, persona) -> [ids] the ids that say the text whole, in order: [lineOf] or, for a line recorded in
 *                                   pieces (guard.dose.1 + guard.dose.2), one id per run of sentences; else null.
 *                                   speak() and estimate() use it, so a split line plays (and times) as its clips
 *   play(ids, {persona, interrupt: true, mime: true, text}) -> Promise<reason>
 *                                   plays bank clips in order with ~120 ms between them. Missing ids are skipped
 *                                   ('bank:missing'); none left: plays `text` through speak() when given, else 'missing'.
 *                                   Before unlock(), voice off or no audio: mimes for the clips' length ('locked' |
 *                                   'off' | 'unsupported'). Web Audio: source -> AnalyserNode -> GainNode -> destination,
 *                                   gain 0 under __LUCA_SILENT / headless (the analyser still reads real levels); an
 *                                   <audio> element when Web Audio can't load the clip. One engine: play and speak share
 *                                   one queue, so either interrupts (or, interrupt:false, queues behind) the other.
 *   preload(ids, persona)           fetch (and, once unlocked, decode) clips ahead of time
 *   loadBank('test' | url)          inject a bank manifest at runtime -> Promise<bool> ('bank' event when it lands)
 *   engine()                        what plays right now: {kind, context, analyser, gain, silent, deviceVoice, rms,
 *                                   audioSession, ...}. iPhone: while an audible clip plays (mic off) Safari's
 *                                   navigator.audioSession.type is 'playback', so the ring switch doesn't mute Luca,
 *                                   as with a video; restored after (config.playbackSession: false turns this off)
 *   missing                         [{id, persona}] ids asked for this page that the bank doesn't have
 *   enabled                         get/set. localStorage 'grey.v1.voice' = 'on'|'off', default 'on'. Off stops speech.
 *   unlocked                        true once unlock() ran inside a user gesture (after a reload in the same session:
 *                                   as soon as the visitor touches the page again)
 *   unlock()                        call from the click/tap on Luca or the mic. Starts the AudioContext inside the
 *                                   gesture (and primes speechSynthesis when the device voice is on). -> bool
 *                                   After that, a context the browser suspends (iPhone: a call, Siri) resumes on the
 *                                   visitor's next tap or key anywhere on the page.
 *   speak(text, {persona: 1|2, mood, interrupt: true, mime}) -> Promise<reason>, never rejects.
 *                                   A bank line (linesOf: one clip, or the clips of a line recorded in pieces) plays
 *                                   its clips. Otherwise the device voice if deviceVoice is
 *                                   on. Otherwise Luca mimes the line silently and resolves 'silent' (mime:false: at
 *                                   once, no events). reason: 'done' | 'silent' | 'stopped' | 'interrupted' |
 *                                   'barge-in' | 'off' | 'locked' | 'unsupported' | 'error' | 'empty' | 'missing'.
 *                                   interrupt:false queues behind current speech. Clips mime by default when they can't
 *                                   play; the device voice keeps its old rule (mime only with mime:true).
 *   stop()                          stops speech and clears the queue
 *   speaking                        bool
 *   voiceName(persona)              the voice Luca speaks with: the device voice's name with ?devicevoice=1, else the
 *                                   bank's voice for that Luca, else null
 *   toSpeech(text) -> string        the speech normaliser (units, acronyms, compound codes, ids, symbols, markdown)
 *   chunk(text, max = 200)          sentences of <= max characters (Chrome cuts long utterances off)
 *   utterances(text, persona)       what speak() sends the engine: those sentences packed up to 200 chars (160 network)
 *   estimate(text | ids, persona)   ms: a bank line's clips (linesOf) plus gaps, ids' clips plus gaps, else the mouth's
 *                                   timing model
 *   listen({mode: 'once'|'handsfree', bargeIn}) -> {stop()}
 *                                   'once' = push-to-talk, ends on silence. 'handsfree' = continuous, restarts itself.
 *   listening                       'off' | 'once' | 'handsfree'
 *   attentive                       get/set. Set true while Luca's quick menu or panel is open: hands-free then hears
 *                                   everything, not only "Luca, ...". Also true while window.Luca.isOpen() says so.
 *   simulate(text, {interim})       test hook: acts exactly like a recognition result. -> listen:final payload or null
 *   parseWake(text) -> {wake, command}
 *   useClips({1: {"exact line": "url.mp3"}, 2: {...}})   extra text -> clip lines on top of the bank; nothing is fetched
 *                                   until a matching line is spoken
 *   voices(persona)                 ranked device voices: [{name, lang, score, local, chosen}]
 *   choose(persona, name | null)    pin a device voice by name (persisted 'grey.v1.voice.pick'); null = automatic
 *   rankVoices(list, persona), pickVoice(list, persona)   pure ranking, used by the tests
 *   on(evt, fn) -> unsubscribe, off(evt, fn)
 *
 * Events
 *   speak:start {text, speech, persona, voice, silent, kind: 'clips'|'tts'|'mime', ids?}
 *   speak:end {reason, text, persona, ids?}
 *   speak:word {charIndex, length, word, estimated?}      engine boundaries (device voice), or estimated from the text
 *                                                         timed to the clip (clips, silent mime); charIndex into `speech`
 *   speak:level {v: 0..1, src: 'analyser'|'text'}         ~15/s while speaking, then a final {v: 0}
 *   speak:clip {id, index, count, ms, persona, engine, src, text, charIndex}   a clip starts sounding (play / bank
 *                                                         lines): per-clip captions, highlights; charIndex into `speech`
 *   listen:state {state: 'idle'|'listening'|'hearing'|'error', mode, error?}
 *   listen:interim {text}    listen:final {text, wake, command}    listen:ignored {text} (hands-free, not addressed)
 *   voice:change {enabled, unlocked}                      voices {count, 1: name|null, 2: name|null}
 *   bank {version, test, personas: {1: n, 2: n}}          a bank manifest landed (loadBank, ?bank=test)
 *   bank:missing {ids, persona}                           play() skipped ids the bank doesn't have
 *
 * Behaviour worth knowing
 *   - Voice ranking: Edge "Microsoft Andrew / Brian / Guy / Christopher / Eric Online (Natural)" > Apple Evan / Nathan /
 *     Tom / Aaron / Daniel / Arthur (Enhanced|Premium), only present when downloaded, on-device, with word timings >
 *     Chrome "Google UK English Male" > the Apple names plain > any English male > "Google US English" (a female voice,
 *     so below the male ones) > any English voice. A network voice that never starts (offline) is skipped for the
 *     session after config.netStartMs and the line is spoken by the next voice.
 *     Novelty voices (Fred, Albert, Bad News, Bells, Boing, Bubbles, Cellos, Jester, Organ, Superstar, Trinoids,
 *     Whisper, Wobble, Zarvox, Bahh, Good News, ...) are never picked. Luca 2 prefers a different voice in the same tier
 *     when there is one (Edge: Brian; Apple: Nathan), so the two Lucas don't sound alike.
 *     Luca 1 (concierge): rate 1.0, pitch 0.98. Luca 2 (scout): rate 1.07, pitch 1.12. Moods nudge both a little.
 *   - Echo: while Luca speaks, hands-free recognition never acts on what it hears. On phones it is paused outright (the
 *     mic would also reroute the audio); on desktops it keeps a guard running that only listens for barge-in: the wake
 *     word, a stop word ("stop / wait / quiet") he is not saying himself, or, while his menu or panel is open, clearly
 *     different words (room chatter with the menu closed never cuts him off). Barge-in stops Luca at once. "Luca,
 *     take me to..." said over him keeps that recognition session, so the whole command arrives as one listen:final
 *     {bargeIn: true} with his echo cut off; otherwise recognition restarts fresh after speak:end. listen() while Luca
 *     speaks (a mic tap) stops him too.
 *   - Hands-free restarts a session that ended on its own (Chrome ends quiet ones after ~8 s) within ~250 ms, so it
 *     never goes deaf in a quiet room; only sessions that die straight away back off (up to 4 s).
 *   - Phone numbers are read digit by digit ("call or text 9 8 8", "1, 8 0 0, 2 2 2, 1 2 2 2"): the brain's care lines.
 *   - A bare "Luca" opens an 8 s window in which the next utterance counts without the wake word. While a tour is
 *     active (window.LucaTours.active), short tour words ("next", "stop", "do it", "repeat", "back") count too.
 *   - speak() during a push-to-talk session waits (up to config.holdMs) until the visitor has finished talking.
 *   - ?trace=1 pushes {t, kind: 'speak'|'hear'|'clip', detail} to window.__lucaTrace.
 *   - Clips: the mouth reads the AnalyserNode (RMS in dB, -50..-14 dBFS -> 0..1), so it opens on the real syllables and
 *     closes in the pauses and the ~120 ms gaps. An <audio> fallback without Web Audio times the text envelope to the
 *     clip instead. Decoded clips are cached (config.bufferCache). A clip that fails to load is skipped; if none plays,
 *     the line is mimed ('error'), or spoken by the device voice when that is on.
 *   - With the bank loading (?bank=test, or voice/manifest.js injected because the page didn't load it), speak() and
 *     play() wait for it (up to config.bankWaitMs) so the first line isn't lost.
 *
 * Vanilla ES5, no dependencies, no globals besides window.LucaVoice. Fetches only bank clips that exist in the manifest
 * (and voice/manifest.js itself when the page didn't load it). Safe to include twice. Loads in Node.
 */
(function (W) {
  'use strict';
  if (!W || W.LucaVoice) return;

  var VERSION = '2.1.0';
  var KEY = 'grey.v1.voice', KEY_PICK = 'grey.v1.voice.pick', SKEY_UNLOCK = 'grey.v1.voice.unlocked';
  var D = W.document || null, NAV = W.navigator || {}, UA = String(NAV.userAgent || '');
  var synth = null; try { synth = W.speechSynthesis || null; } catch (e) { synth = null; }
  var Utter = W.SpeechSynthesisUtterance || null;
  var Rec = W.SpeechRecognition || W.webkitSpeechRecognition || null;
  var AC = W.AudioContext || W.webkitAudioContext || null;
  var supported = { tts: !!(synth && Utter && typeof synth.speak === 'function'), stt: typeof Rec === 'function', clips: !!(AC || W.Audio) };
  // Headless test browsers still speak through the Mac's speakers; keep them silent (timing and events still run).
  // tools/cdp.py sets window.__LUCA_SILENT before any script runs; it is also read again at every clip (gain 0).
  var SILENT_ENV = /HeadlessChrome/.test(UA) || NAV.webdriver === true || !!W.__LUCA_SILENT;
  var MOBILE = /iPhone|iPad|iPod|Android/i.test(UA) || (/Macintosh/.test(UA) && (NAV.maxTouchPoints || 0) > 1);
  var HREF = (function () { try { return String(W.location && W.location.href || ''); } catch (e) { return ''; } })();
  // D1: Luca speaks recorded clips only. The device voice is a lab tool: ?devicevoice=1, nothing else turns it on.
  var DEVICE_VOICE = /[?&#]devicevoice=(?:1|on|true)(?=$|[&#])/i.test(HREF);
  var BANK_PARAM = ((/[?&#]bank=([a-z0-9_-]+)/i.exec(HREF) || [])[1] || '').toLowerCase();

  // live tuning: config.<k> (tests and the lab set these directly); config() reads a snapshot with deviceVoice
  var TUNE = { cps: 16, digitW: 3, moneyW: 5, pointW: 4, letterW: 3, commaPause: 0.16, stopPause: 0.32, levelHz: 15, wakeWindowMs: 8000, holdMs: 8000, startTimeoutMs: 4000, netStartMs: 2500, endGraceMs: 3000, chunkMax: 200, netChunkMax: 160, voiceWaitMs: 700, quietSessionMs: 3000, bargeMs: 7000, startGuessMs: 2500,
    gapMs: 120, floorDb: -50, ceilDb: -14, bufferCache: 48, bankWaitMs: 2500, stuckMs: 700, playbackSession: true };
  function config(o) {
    var k;
    if (o && typeof o === 'object') for (k in o) if (own(o, k) && own(TUNE, k) && typeof o[k] === typeof TUNE[k]) config[k] = o[k];
    var out = {}; for (k in TUNE) if (own(TUNE, k)) out[k] = config[k];
    out.deviceVoice = DEVICE_VOICE;
    return out;
  }
  (function () { for (var k in TUNE) if (own(TUNE, k)) config[k] = TUNE[k]; })();

  // ------------------------------------------------------------------ small helpers
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function now() { return Date.now(); }
  function later(fn, ms) { return setTimeout(fn, ms || 0); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function pn(p) { return +p === 2 ? 2 : 1; }
  function store(kind) { try { return W[kind] || null; } catch (e) { return null; } }
  function sget(kind, k) { var s = store(kind); try { return s ? s.getItem(k) : null; } catch (e) { return null; } }
  function sset(kind, k, v) { var s = store(kind); try { if (s) s.setItem(k, v); } catch (e) { /* private mode */ } }
  var TRACE = /[?&#]trace=1\b/.test(HREF);
  function trace(kind, detail) { if (!TRACE) return; try { (W.__lucaTrace = W.__lucaTrace || []).push({ t: now(), kind: kind, detail: detail }); } catch (e) { /* ignore */ } }

  // ------------------------------------------------------------------ events
  var subs = {};
  function on(evt, fn) { if (typeof fn === 'function') (subs[evt] = subs[evt] || []).push(fn); return function () { off(evt, fn); }; }
  function off(evt, fn) { var a = subs[evt]; if (!a) return; var i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }
  function emit(evt, d) {
    var a = (subs[evt] || []).slice(), b = (subs['*'] || []).slice(), i;
    for (i = 0; i < a.length; i++) try { a[i](d); } catch (e) { report(e); }
    for (i = 0; i < b.length; i++) try { b[i](evt, d); } catch (e) { report(e); }
  }
  function report(e) { try { W.console && W.console.error(e); } catch (x) { /* no console */ } }

  // ================================================================== 1. speech text
  var ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  var TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  function w99(n) { n = +n; if (n < 20) return ONES[n]; var o = n % 10; return TENS[Math.floor(n / 10)] + (o ? '-' + ONES[o] : ''); }
  function digits(s) { return String(s).split('').join(' '); }
  function spell(s) { return String(s).toUpperCase().split('').join(' '); }
  // model-number reading: 157 "one fifty-seven", 500 "five hundred", 1295 "twelve ninety-five", 9604 "ninety-six oh four"
  function codeNumber(s) {
    s = String(s);
    if (!/^\d+$/.test(s)) return s;
    if (s.length > 1 && s.charAt(0) === '0') return digits(s);
    var d = function (i) { return +s.charAt(i); };
    if (s.length <= 2) return w99(s);
    if (s.length === 3) {
      if (s.slice(1) === '00') return ONES[d(0)] + ' hundred';
      return ONES[d(0)] + (s.charAt(1) === '0' ? ' oh ' + ONES[d(2)] : ' ' + w99(s.slice(1)));
    }
    if (s.length === 4) {
      if (s.slice(1) === '000') return ONES[d(0)] + ' thousand';
      var hi = s.slice(0, 2), lo = s.slice(2);
      if (lo === '00') return w99(hi) + ' hundred';
      return w99(hi) + (lo.charAt(0) === '0' ? ' oh ' + ONES[d(3)] : ' ' + w99(lo));
    }
    return digits(s);
  }
  var UNIT = {
    mg: ['milligram', 'milligrams'], mcg: ['microgram', 'micrograms'], '\u00b5g': ['microgram', 'micrograms'], '\u03bcg': ['microgram', 'micrograms'], ug: ['microgram', 'micrograms'],
    ml: ['milliliter', 'milliliters'], iu: ['I U', 'I U'], h: ['hour', 'hours'], hr: ['hour', 'hours'], hrs: ['hour', 'hours'],
    min: ['minute', 'minutes'], mins: ['minute', 'minutes'], sec: ['second', 'seconds'], secs: ['second', 'seconds'],
    wk: ['week', 'weeks'], wks: ['week', 'weeks'], mo: ['month', 'months'], mos: ['month', 'months'], yr: ['year', 'years'], yrs: ['year', 'years'],
    d: ['day', 'days'], k: ['thousand', 'thousand']
  };
  var PER = { mg: 'milligram', mcg: 'microgram', '\u00b5g': 'microgram', '\u03bcg': 'microgram', ug: 'microgram', ml: 'milliliter', vial: 'vial', vials: 'vial', kit: 'kit', mo: 'month', month: 'month', yr: 'year', year: 'year', wk: 'week', week: 'week', day: 'day', hr: 'hour', hour: 'hour', unit: 'unit', order: 'order', bid: 'bid' };
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAY = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
  var ACRONYMS = [
    [/\bRUO(?:\s+only\b)?/gi, 'research use only'], [/\bCOAs\b/gi, 'C O A\'s'], [/\bCOA['\u2019]s\b/gi, 'C O A\'s'], [/\bCOA\b/gi, 'C O A'],
    [/\bHPLC\b/g, 'H P L C'], [/\bLC[-\s]?MS\b/g, 'L C M S'], [/\bGHRH\b/g, 'G H R H'], [/\bFDA\b/g, 'F D A'], [/\bMOQ\b/g, 'minimum order'],
    [/\bUSDT\b/g, 'U S D T'], [/\bUSDC\b/g, 'U S D C'], [/\bBTC\b/g, 'B T C'], [/\bKPV\b/gi, 'K P V'], [/\bDSIP\b/gi, 'D S I P'],
    [/\bBPC\b/gi, 'B P C'], [/\bCJC\b/gi, 'C J C'], [/\bAOD\b/gi, 'A O D'], [/\bGLP\b/gi, 'G L P'], [/\bGHK\b/gi, 'G H K'],
    [/\bETA\b/g, 'E T A'], [/\bSKU\b/g, 'S K U'], [/\bAPI\b/g, 'A P I'], [/\bPDF\b/g, 'P D F'], [/\bQ\s*&\s*A\b/g, 'Q and A'],
    // letters the engines may read as a word: lab methods, hormones and places from the data and the brain's lines
    [/\bICP[-\s]?MS\b/g, 'I C P M S'], [/\bICP\b/g, 'I C P'], [/\bGIP\b/g, 'G I P'], [/\bMSH\b/g, 'M S H'], [/\bHGH\b/g, 'H G H'], [/\bGH\b/g, 'G H'],
    [/\bIGF\b/g, 'I G F'], [/\bLAL\b/g, 'L A L'], [/\bNNMT\b/g, 'N N M T'], [/\bACTH\b/g, 'A C T H'], [/\bMZ\b/g, 'M Z'], [/\bNHS\b/g, 'N H S'],
    [/\bUSA\b/g, 'U S A'], [/\bUS\b/g, 'U S'], [/\bUK\b/g, 'U K'], [/\bEU\b/g, 'E U'], [/\bUAE\b/g, 'U A E'], [/\bQR\b/g, 'Q R'], [/\bID\b/g, 'I D'], [/\bAI\b/g, 'A I']
  ];

  function toSpeech(input) {
    var s = String(input == null ? '' : input);
    if (!s) return '';
    // markup: tags, entities, markdown, links
    s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n').replace(/<\/?[a-z][^<>]*>/gi, ' ');
    s = s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
      .replace(/&#0?39;|&apos;/g, '\'').replace(/&middot;/g, '\u00b7').replace(/&times;/g, '\u00d7').replace(/&rarr;/g, '\u2192')
      .replace(/&mdash;/g, '\u2014').replace(/&ndash;/g, '\u2013').replace(/&hellip;/g, '\u2026')
      .replace(/&#(\d{2,5});/g, function (m, n) { return String.fromCharCode(+n); });
    s = s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/(\*\*|__)([^\n]+?)\1/g, '$2').replace(/(^|[\s(])[*_]([^*_\n]+)[*_](?=[\s).,!?;:]|$)/g, '$1$2').replace(/`+([^`]*)`+/g, '$1')
      .replace(/^[ \t]*#{1,6}[ \t]+/gm, '').replace(/^[ \t]*>[ \t]?/gm, '').replace(/^[ \t]*[-*+\u2022\u00b7\u25aa\u25e6\u2023][ \t]+/gm, '');
    s = s.replace(/\bhttps?:\/\/[^\s)]+/gi, 'the link').replace(/\bthegrey\.io\b/gi, 'the grey dot I O');
    s = s.replace(/([^.!?:;,\s])[ \t]*\n+/g, '$1. ').replace(/\s*\n+\s*/g, ' ');
    s = s.replace(/[\u201c\u201d\u201e\u00ab\u00bb"]/g, '').replace(/[\u2018\u2019\u201a]/g, '\'');

    // ids: orders, bid requests, tracking numbers, tickets
    s = s.replace(/\b(?:(your|the|this|my)\s+)?(order\s*(?:#|no\.?|number)?\s*)?#?\bTG-?(\d{3,})\b/gi, function (m, det, ord, num) {
      return (det ? det + ' order' : ord && ord.charAt(0) === 'O' ? 'Order' : 'order') + ' ending ' + digits(num.slice(-3));
    });
    s = s.replace(/\b(?:(your|the|this|that|my)\s+)?(?:bid\s+request|request|bid)\s+#?BR-[\w-]*\w/gi, function (m, det) { return (det || 'your') + ' bid request'; })
      .replace(/\b(your|the|this|that|my)\s+#?BR-[\w-]*\w/gi, '$1 bid request').replace(/#?\bBR-[\w-]*\w/g, 'your bid request');
    s = s.replace(/\b(?:(tracking)(?:\s+number|\s+no\.?|\s*#)?\s*)?\bGR\d{3,}(\d{3})[A-Z]{0,2}\b/gi, function (m, tr, last) { return (tr ? tr + ' number' : 'tracking number') + ' ending ' + digits(last); });
    s = s.replace(/\b(?:(ticket)\s*#?\s*)?\bGS-(\d+)\b/gi, function (m, tk, num) { return (tk || 'ticket') + ' ' + digits(num); });
    s = s.replace(/\b(20\d\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/g, function (m, y, mo, d) { return MONTHS[+mo - 1] + ' ' + (+d) + ', ' + y; });
    // phone numbers digit by digit (the brain's care lines carry crisis and poison-control numbers): "1-800-222-1222",
    // "call or text 988", "Samaritans on 116 123", "NHS 111", "911", "999 or 112", "000 in Australia"
    s = s.replace(/(\+?\b1[-.\s])?\(?\b(\d{3})\)?[-.\s](\d{3})[-.\s](\d{4})\b/g, function (m, one, a, b, c) { return (one ? '1, ' : '') + digits(a) + ', ' + digits(b) + ', ' + digits(c); })
      .replace(/\b(call|text|dial|ring)((?:\s+or\s+(?:call|text|dial|ring))?\s+)(\d{3})\b(?![.,]\d)/gi, function (m, v, mid, n) { return v + mid + digits(n); })
      .replace(/\bNHS\s+(\d{3})\b/g, function (m, n) { return 'N H S ' + digits(n); })
      .replace(/\bon\s+(\d{3})\s(\d{3})\b/g, function (m, a, b) { return 'on ' + digits(a) + ', ' + digits(b); })
      .replace(/\b(911|988)\b(?![.,]\d)/g, function (m, n, at, all) { return all.charAt(at - 1) === '$' ? m : digits(n); })
      .replace(/\b(999|112|000)(?=\s+(?:or|in)\s)/g, function (m, n, at, all) { return all.charAt(at - 1) === '$' ? m : digits(n); });
    // slashes that are not units or ratios: "N/A", and lists "GIP/GLP-1/glucagon" -> "GIP, GLP-1 and glucagon"
    s = s.replace(/\bN\/A\b/g, 'not available')
      .replace(/\b([A-Za-z][\w+-]*)\/([A-Za-z][\w+-]*)\/([A-Za-z][\w+-]*)\b/g, '$1, $2 and $3');

    // compound names that need a hand, then compound codes in general
    s = s.replace(/\bGHK[-\s]?Cu\b/gi, 'G H K copper').replace(/\bNAD\s*\+/gi, 'N A D plus').replace(/\bNAD\b/g, 'N A D')
      .replace(/\bMOTS[-\s]?c\b/gi, 'mots C').replace(/\b5-?Amino-?1-?MQ\b/gi, 'five amino one M Q')
      .replace(/\b(Melanotan)[-\s]?(?:II|2)\b/gi, '$1 two').replace(/\bMT-?(?:II|2)\b/g, 'M T two');
    s = s.replace(/\b(bpc|tb|cjc|pt|aod|glp|ta|mt|kpv)[-\u2010\u2011\s]?(\d{1,4})\b/gi, function (m, l, n) { return spell(l) + ' ' + codeNumber(n); })
      .replace(/\b([A-Z]{2,5})[-\u2010\u2011]?(\d{1,4})\b/g, function (m, l, n) { return spell(l) + ' ' + codeNumber(n); })
      .replace(/\b([A-Za-z][a-z]{2,})[-\u2010\u2011](\d{1,4})\b/g, function (m, w, n) { return w + ' ' + codeNumber(n); });

    // abbreviations
    s = s.replace(/\bvs\.?(?=\s|$)/gi, 'versus').replace(/\be\.g\.,?/gi, 'for example,').replace(/\bi\.e\.,?/gi, 'that is,')
      .replace(/\betc\./gi, 'and so on.').replace(/\bapprox\.?(?=\s)/gi, 'about').replace(/\bw\/o\b/gi, 'without').replace(/\bw\/(?=\s)/gi, 'with')
      .replace(/\b24\s*\/\s*7\b/g, 'around the clock');

    // symbols and units
    s = s.replace(/\$\s*\/\s*mg\b/gi, 'price per milligram')
      .replace(/(\d)\s*[\u2605\u2b50]/g, '$1 stars')
      .replace(/(\d(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\b/g, '$1 out of $2')
      .replace(/\s*\/\s*(mg|mcg|\u00b5g|\u03bcg|ug|ml|vials?|kit|mo|month|yr|year|wk|week|day|hr|hour|unit|order|bid)\b/gi, function (m, u) { return ' per ' + (PER[u.toLowerCase()] || u); })
      .replace(/\bper\s+(mg|mcg|ml)\b/gi, function (m, u) { return 'per ' + PER[u.toLowerCase()]; })
      .replace(/([A-Za-z])\s*\/\s*([A-Za-z])/g, '$1 or $2');
    s = s.replace(/(\d)\s*\u00d7\s*/g, '$1 times ').replace(/\u00d7/g, ' times ').replace(/(\d)\s?[xX]\s?(?=\d)/g, '$1 times ').replace(/\b(\d+)x\b/g, '$1 times').replace(/\s[xX]\s?(?=\d)/g, ' times ');
    s = s.replace(/(\d+(?:[.,]\d+)*)\s?(mcg|mg|\u00b5g|\u03bcg|ug|ml|iu|hrs|hr|h|mins|min|secs|sec|wks|wk|mos|mo|yrs|yr|d|k)\b/gi, function (m, n, u, at, all) {
      var k = u.toLowerCase();
      if (u === 'D' || u === 'H') return m;   // "3D", "4H": not units
      if (u === 'K' && / [A-Z]\b/.test(all.substr(at + m.length, 3))) return m;   // "5 K P V": spelled letters, not thousands
      var w = UNIT[k]; if (!w) return m;
      return n + ' ' + (n === '1' ? w[0] : w[1]);
    });
    s = s.replace(/(\d+)\s(s)\b(?!')/g, function (m, n) { return n + (n === '1' ? ' second' : ' seconds'); })
      .replace(/\bmg\b/g, 'milligrams').replace(/\bmcg\b/g, 'micrograms');
    s = s.replace(/(\d)\s?%/g, '$1 percent').replace(/%/g, ' percent')
      .replace(/(\d)\s?\+(?=\s|$|[.,;:!?)])/g, '$1 plus').replace(/(^|\s)\+\s?(?=\$?\d)/g, '$1plus ').replace(/\s\+\s/g, ' plus ')
      .replace(/[~\u2248]\s?/g, 'about ').replace(/\s?(?:\u2265|>=)\s?/g, ' at least ').replace(/\s?(?:\u2264|<=)\s?/g, ' at most ')
      .replace(/(^|\s)>\s?(?=\$?\d)/g, '$1more than ').replace(/(^|\s)<\s?(?=\$?\d)/g, '$1under ')
      .replace(/#\s?(\d)/g, 'number $1').replace(/\s*&\s*/g, ' and ').replace(/\s@\s/g, ' at ');
    s = s.replace(/(\$?\d+(?:[.,]\d+)*(?:\s?(?:am|pm))?)\s?[\u2013\u2014-]\s?(?=\$?\d)/gi, '$1 to ')
      .replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\.?\s?[\u2013\u2014-]\s?(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\.?(?=\s|$|[,;])/g, function (m, a, b) { return DAY[a] + ' to ' + DAY[b]; });
    // acronyms, spelled out after the units so "5 KPV" never reads as "5 thousand"
    for (var i = 0; i < ACRONYMS.length; i++) s = s.replace(ACRONYMS[i][0], ACRONYMS[i][1]);

    // punctuation that reads badly: dashes, separators, brackets, arrows, emoji
    s = s.replace(/\s*[\u2014\u2013]\s*/g, ', ').replace(/\s+-\s+/g, ', ').replace(/\s*[\u00b7\u2022|\u25aa\u25e6\u2023]\s*/g, ', ')
      .replace(/\u2026|\.{3,}/g, ', ').replace(/\s*[(\[{]\s*/g, ', ').replace(/\s*[)\]}]/g, ',')
      .replace(/\s*[\u2190-\u21ff\u27f0-\u27ff\u2900-\u297f]\s*/g, ', ')
      .replace(/[\ud800-\udbff][\udc00-\udfff]/g, '').replace(/[\u2300-\u23ff\u25a0-\u25ff\u2600-\u27bf\u2b00-\u2bff\ufe00-\ufe0f\u200d\u20e3\u2122\u00ae\u00a9*_`^]/g, '');
    s = s.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/([,;:])(?:\s*[,;:])+/g, '$1').replace(/[,;:]+\s*([.!?])/g, '$1')
      .replace(/([.!?])\s*[,;:]+/g, '$1').replace(/([,;:!?])(?=[A-Za-z$])/g, '$1 ').replace(/\.(?=[A-Z][a-z])/g, '. ')
      .replace(/^[\s,;:.!?]+/, '').replace(/[\s,;:]+$/, '')
      .replace(/(^|[.!?]\s+)([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });
    return s.trim();
  }

  // sentences of <= max characters: split at . ! ? (not decimals or abbreviations), then commas, then words
  var ABBR = /(?:^|\s)(?:Mr|Mrs|Ms|Dr|St|Inc|Ltd|Co|Jr|Sr|vs|approx|e\.g|i\.e|U\.S)\.$/i;
  function sentences(s) {
    var out = [], start = 0, n = s.length, i, c, piece;
    for (i = 0; i < n; i++) {
      c = s.charAt(i);
      if (c !== '.' && c !== '!' && c !== '?') continue;
      while (i + 1 < n && /[.!?'")\]]/.test(s.charAt(i + 1))) i++;
      if (i + 1 < n && !/\s/.test(s.charAt(i + 1))) continue;
      piece = s.slice(start, i + 1).trim();
      if (!piece || (c === '.' && ABBR.test(piece))) continue;
      out.push(piece); start = i + 1;
    }
    piece = s.slice(start).trim(); if (piece) out.push(piece);
    return out;
  }
  function pack(parts, max, sep) {
    var out = [], cur = '';
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i]; if (!p) continue;
      if (!cur) cur = p;
      else if ((cur + sep + p).length <= max) cur += sep + p;
      else { out.push(cur); cur = p; }
    }
    if (cur) out.push(cur);
    return out;
  }
  function splitLong(s, max) {
    if (s.length <= max) return [s];
    var out = [], parts = pack(s.replace(/([,;:])\s+/g, '$1\u0001').split('\u0001'), max, ' ');
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].length <= max) { out.push(parts[i]); continue; }
      var words = pack(parts[i].split(/\s+/), max, ' ');
      for (var j = 0; j < words.length; j++) {
        var w = words[j];
        while (w.length > max) { out.push(w.slice(0, max)); w = w.slice(max); }
        if (w) out.push(w);
      }
    }
    return out;
  }
  function chunk(text, max) {
    max = Math.max(20, +max || config.chunkMax);
    var s = String(text == null ? '' : text).replace(/\s+/g, ' ').trim(), out = [];
    if (!s) return out;
    var ss = sentences(s);
    for (var i = 0; i < ss.length; i++) out = out.concat(splitLong(ss[i], max));
    return out;
  }

  // ================================================================== 2. voices
  var NOVELTY = /^(?:albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|fred|good news|hysterical|jester|junior|kathy|organ|pipe organ|princess|ralph|superstar|trinoids|whisper|wobble|zarvox)\b/i;
  var ELOQUENCE = /^(?:eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;
  var MALE = ' andrew brian guy christopher eric roger steffan davis tony jason ryan thomas liam william connor elliot prabhat luke mitchell alfie ethan oliver arthur daniel evan nathan tom aaron alex gordon lee rishi david mark george james richard sean ravi matthew joey justin russell geraint ';
  var FEMALE = ' samantha victoria karen moira tessa fiona zira susan serena kate allison ava joanna salli kimberly ivy emma amy olivia aria jenny sonia libby natasha clara martha catherine nicky isha veena sara michelle ana jane nancy hazel heera linda zoe noelle joelle sienna kendra ruth agnes vicki female ';
  var ANDROID_MALE = /\ben-(?:us|gb|au|in)-x-(?:iol|iom|tpd|gbb|gbd|rjs|aub|aud|ene|end)\b/i;
  var ANDROID_FEMALE = /\ben-(?:us|gb|au|in)-x-(?:sfg|iob|iog|tpc|tpf|gba|gbc|gbg|aua|auc|ena|enc)\b/i;
  var PREFS = {
    1: { edge: ['andrew', 'brian', 'guy', 'christopher', 'eric'], apple: ['evan', 'nathan', 'tom', 'aaron', 'daniel', 'arthur'] },
    2: { edge: ['brian', 'andrew', 'christopher', 'eric', 'guy'], apple: ['nathan', 'evan', 'aaron', 'tom', 'daniel', 'arthur'] }
  };
  var LANG_BONUS = { 'en-us': 4, 'en-gb': 3, 'en-au': 1, 'en-ca': 1, 'en-ie': 1, 'en-nz': 1 };
  function baseName(name) { return String(name || '').replace(/^(?:microsoft|google|apple)\s+/i, '').trim(); }
  function firstName(name) { var m = /^([A-Za-z]+)/.exec(baseName(name)); return m ? m[1].toLowerCase().replace(/multilingual$/, '') : ''; }
  function langOf(v) { return String(v && v.lang || '').replace(/_/g, '-').toLowerCase(); }
  function scoreVoice(v, persona) {
    if (!v) return -1;
    var name = String(v.name || ''), uri = String(v.voiceURI || ''), lang = langOf(v), nm = name.toLowerCase(), base = baseName(name);
    if (!/^en(-|$)/.test(lang)) return -1;                         // English only
    if (NOVELTY.test(base)) return -1;                              // never Zarvox
    var first = firstName(name), p = PREFS[persona === 2 ? 2 : 1], i, s;
    var male = MALE.indexOf(' ' + first + ' ') >= 0 || /\bmale\b|#male/.test(nm) || ANDROID_MALE.test(nm + ' ' + uri);
    var female = !male && (FEMALE.indexOf(' ' + first + ' ') >= 0 || /\bfemale\b/.test(nm) || ANDROID_FEMALE.test(nm + ' ' + uri));
    if (/online\s*\(natural\)/i.test(name)) {
      i = p.edge.indexOf(first);
      s = i >= 0 ? 1000 - i * 5 : male ? 950 : 520;
      if (/multilingual/i.test(name)) s -= 3;
    } else if (/google uk english male/i.test(name)) s = 900;
    else if (/\((?:enhanced|premium)\)/i.test(name) || /\.(?:enhanced|premium)\./i.test(uri)) {
      i = p.apple.indexOf(first);
      s = i >= 0 ? 930 - i * 5 : male ? 880 : 420;   // downloaded on purpose, on-device, word timings: above Google's network voice
      if (/premium/i.test(name + uri)) s += 2;
    } else if ((i = p.apple.indexOf(first)) >= 0) s = 700 - i * 5;
    else if (first === 'alex') s = 660;
    else if (/google us english/i.test(name)) s = 500;
    else if (ELOQUENCE.test(base)) s = male || /^(?:eddy|grandpa|reed|rocko)\b/i.test(base) ? 160 : 140;
    else if (male) s = 600 + (/-network\b/i.test(nm + uri) ? 5 : 0);
    else s = female ? 300 : 350;                                     // unknown gender may be male: a little above known female
    s += LANG_BONUS[lang] || 0;
    if (v['default']) s += 1;
    return s;
  }
  function rankVoices(list, persona) {
    var out = [], arr = list ? Array.prototype.slice.call(list) : [];
    for (var i = 0; i < arr.length; i++) {
      var sc = scoreVoice(arr[i], persona);
      if (sc >= 0) out.push({ voice: arr[i], name: String(arr[i].name || ''), lang: String(arr[i].lang || ''), score: sc, local: arr[i].localService !== false, i: i });
    }
    out.sort(function (a, b) { return b.score - a.score || a.i - b.i; });
    return out;
  }
  function pickVoice(list, persona) { var r = rankVoices(list, persona); return r.length ? r[0].voice : null; }

  var voiceList = [], chosen = { 1: null, 2: null }, pinned = (function () { try { return JSON.parse(sget('localStorage', KEY_PICK) || '{}') || {}; } catch (e) { return {}; } })();
  var voicesSeen = false, voiceWaiters = [], voiceWaitDone = false, lastCount = 0, dead = {};
  function refreshVoices() {
    if (!synth) return;
    var vs = []; try { vs = synth.getVoices() || []; } catch (e) { vs = []; }
    voiceList = Array.prototype.slice.call(vs);
    var before = [nameOf(chosen[1]), nameOf(chosen[2]), lastCount];
    [1, 2].forEach(function (p) {
      var pin = pinned[p] ? voiceList.filter(function (v) { return v.name === pinned[p]; })[0] : null;
      chosen[p] = pin && !dead[pin.name] ? pin : pickVoice(voiceList.filter(function (x) { return !dead[x.name]; }), p);
    });
    if (voiceList.length) { voicesSeen = true; var ws = voiceWaiters.splice(0); for (var i = 0; i < ws.length; i++) ws[i](); }
    lastCount = voiceList.length;
    if (before[0] !== nameOf(chosen[1]) || before[1] !== nameOf(chosen[2]) || before[2] !== lastCount) emit('voices', { count: lastCount, 1: nameOf(chosen[1]), 2: nameOf(chosen[2]), unreachable: Object.keys(dead) });
  }
  function nameOf(v) { return v && v.name ? String(v.name) : null; }
  function voiceFor(persona) { if (!voiceList.length) refreshVoices(); return chosen[persona === 2 ? 2 : 1] || null; }
  function choose(persona, name) {
    var p = persona === 2 ? 2 : 1;
    if (name) pinned[p] = String(name); else delete pinned[p];
    sset('localStorage', KEY_PICK, JSON.stringify(pinned));
    refreshVoices();
    return nameOf(chosen[p]);
  }

  // ================================================================== 3. speaking
  var PERSONA = { 1: { rate: 1.0, pitch: 0.98 }, 2: { rate: 1.07, pitch: 1.12 } };
  var MOOD = { excited: [0.04, 0.05], happy: [0.02, 0.03], proud: [0, 0.02], thinking: [-0.04, -0.01], concerned: [-0.05, -0.04], apologetic: [-0.05, -0.03], firm: [-0.03, -0.04] };
  function prosody(persona, mood) {
    var b = PERSONA[persona === 2 ? 2 : 1], m = MOOD[mood] || [0, 0];
    return { rate: Math.round((b.rate + m[0]) * 100) / 100, pitch: Math.round((b.pitch + m[1]) * 100) / 100 };
  }

  var enabledFlag = sget('localStorage', KEY) !== 'off';
  var explicitUnlock = false;
  function activation() { var a = NAV.userActivation; return a ? { known: true, active: !!a.isActive, been: !!a.hasBeenActive } : { known: false, active: false, been: false }; }
  function isUnlocked() { return explicitUnlock || (sget('sessionStorage', SKEY_UNLOCK) === '1' && activation().been); }
  function blockReason() { return !supported.tts ? 'unsupported' : !enabledFlag ? 'off' : !isUnlocked() ? 'locked' : null; }      // device voice
  function clipBlock() { return !supported.clips ? 'unsupported' : !enabledFlag ? 'off' : !isUnlocked() ? 'locked' : null; }     // bank clips
  function silentNow() { return SILENT_ENV || !!W.__LUCA_SILENT; }

  // ================================================================== 3a. the bank (recorded ElevenLabs lines, D1)
  // where this file lives: bank paths are relative to the luca/ folder (voice/1/<id>.mp3, lab/test-bank/1/<id>.wav)
  var LUCA_DIR = (function () {
    if (!D) return '';
    var s = null, src = '';
    try { s = D.currentScript; src = s && s.src ? String(s.src) : ''; } catch (e) { src = ''; }
    if (!src && D.getElementsByTagName) try { var all = D.getElementsByTagName('script'); for (var i = all.length - 1; i >= 0; i--) if (/luca-voice\.js(?:[?#]|$)/.test(all[i].src || '')) { src = String(all[i].src); break; } } catch (e) { src = ''; }
    return src ? src.replace(/[^\/]*(?:[?#].*)?$/, '') : '';
  })();
  function bankObj() { var b = W.LUCA_VOICE_BANK; return b && typeof b === 'object' ? b : null; }
  function personaBank(p) { var b = bankObj(), ps = b && b.personas, x = ps && (ps[p] || ps[String(p)]); return x && typeof x === 'object' ? x : null; }
  function bankIds(p) {
    var x = personaBank(p), ids = x && x.ids;
    if (!ids || typeof ids !== 'object') return null;
    if (ids.length >= 0 && typeof ids.slice === 'function') {   // the older shape, ids: ['greet.first', ...]: texts unknown
      var o = {}; for (var i = 0; i < ids.length; i++) if (ids[i]) o[String(ids[i])] = {}; x.ids = o; return o;
    }
    return ids;
  }
  function has(id, persona) {
    if (id == null || id === '') return false;
    if (persona == null) return has(id, 1) || has(id, 2);
    var ids = bankIds(pn(persona)); return !!(ids && own(ids, String(id)));
  }
  function absUrl(path) { return /^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(path) ? path : LUCA_DIR + path; }
  function clipUrl(p, id) {
    var b = bankObj(), x = personaBank(p), base = b && typeof b.base === 'string' ? b.base : 'voice/';
    if (base && base.charAt(base.length - 1) !== '/') base += '/';
    return absUrl(base + p + '/' + id + '.' + String((x && x.ext) || (b && b.ext) || 'mp3').replace(/^\./, ''));
  }
  function itemFor(id, p) {
    var ids = bankIds(p); id = String(id);
    if (!ids || !own(ids, id)) return null;
    var e = ids[id], text = typeof e === 'string' ? e : e && e.text ? String(e.text) : '';
    // v: the clip's content hash (build_voice.py), so a re-recorded line is never served stale from a cache or CDN
    var v = e && typeof e === 'object' && e.v != null && /^[A-Za-z0-9_-]{1,40}$/.test(String(e.v)) ? '?v=' + e.v : '';
    return { id: id, url: clipUrl(p, id) + v, text: text, ms: e && +e.ms > 0 ? Math.round(+e.ms) : 0 };
  }
  function bankVoice(p) { var x = personaBank(pn(p)); return x && x.voice ? String(x.voice) : null; }
  function bankInfo() {
    var b = bankObj(), n1 = bankIds(1), n2 = bankIds(2);
    return { version: b ? b.version : null, test: !!(b && b.test), personas: { 1: n1 ? Object.keys(n1).length : 0, 2: n2 ? Object.keys(n2).length : 0 } };
  }
  // text -> id, per Luca, rebuilt when the bank object, its version or its size changes
  var lineIdx = { ref: null };
  function lineOf(text, persona) {
    var p = pn(persona), b = bankObj(), ids = bankIds(p);
    if (!b || !ids || text == null) return null;
    var n = Object.keys(ids).length;
    if (lineIdx.ref !== b || lineIdx.ver !== b.version) lineIdx = { ref: b, ver: b.version };
    var idx = lineIdx[p];
    if (!idx || idx.n !== n) {
      idx = lineIdx[p] = { n: n, map: {} };
      for (var id in ids) if (own(ids, id)) {
        var e = ids[id], t = typeof e === 'string' ? e : e && e.text;
        var k = t ? clipKey(t) : ''; if (k && !own(idx.map, k)) idx.map[k] = id;
      }
    }
    var key = clipKey(text);
    return key && own(idx.map, key) ? idx.map[key] : null;
  }
  // a line recorded in pieces ("Sorry, I can't help with dosing or prep." + "Everything here is lab-research only, ..."
  // = guard.dose.1 + guard.dose.2): the ids that say it in order, sentence by sentence, longest run first. Only when
  // every sentence is covered: a reply is never half spoken, half silent.
  function linesOf(text, persona) {
    var p = pn(persona);
    if (text == null || !bankIds(p)) return null;
    var one = lineOf(text, p); if (one) return [one];
    var ss = sentences(String(text).replace(/\s+/g, ' ').trim());
    if (ss.length < 2 || ss.length > 12) return null;
    var out = [], i = 0, j, id;
    while (i < ss.length) {
      for (j = ss.length, id = null; j > i; j--) if ((id = lineOf(ss.slice(i, j).join(' '), p))) break;
      if (!id) return null;
      out.push(id); i = j;
    }
    return out;
  }
  // useClips(): extra exact lines on top of the bank (the round-2 hook)
  var clips = { 1: {}, 2: {} };
  // keeps Chinese (\u3400-\u9fff) like tools/build_voice.py norm(): the Mandarin desk lines (desk.json) match by text too
  function clipKey(s) { return toSpeech(s).toLowerCase().replace(/[^a-z0-9 \u3400-\u9fff]+/g, '').replace(/\s+/g, ' ').trim(); }
  function useClips(map) {
    clips = { 1: {}, 2: {} };
    [1, 2].forEach(function (p) { var m = map && (map[p] || map[String(p)]); if (m) for (var k in m) if (own(m, k) && m[k]) clips[p][clipKey(k)] = String(m[k]); });
    return { 1: Object.keys(clips[1]).length, 2: Object.keys(clips[2]).length };
  }
  // the clips for a spoken line: its bank id (or the ids that say it in pieces), else a useClips line, else null
  function itemsForText(text, p) {
    var ids = linesOf(text, p), items = [];
    for (var i = 0; ids && i < ids.length; i++) { var it = itemFor(ids[i], p); if (it) items.push(it); }
    if (ids && items.length === ids.length) return items;
    var m = clips[p];
    for (var k in m) { var url = m[clipKey(text)]; return url ? [{ id: null, url: url, text: String(text), ms: 0 }] : null; }   // empty map: no lookup
    return null;
  }
  var missing = [], missingSeen = {};
  function noteMissing(ids, p) {
    for (var i = 0; i < ids.length; i++) { var k = p + ':' + ids[i]; if (missingSeen[k]) continue; missingSeen[k] = 1; if (missing.length < 400) missing.push({ id: ids[i], persona: p }); }
    emit('bank:missing', { ids: ids.slice(), persona: p });
    trace('clip', { missing: ids.slice(), persona: p });
  }

  // loading a manifest at runtime (?bank=test, the lab, or voice/manifest.js when the page didn't load it). speak() and
  // play() wait for it, in call order, so the first line of the page isn't lost.
  var bankLoad = null, bankHeld = [];
  function loadBank(which) {
    var src = which === 'test' ? LUCA_DIR + 'lab/test-bank/manifest.js' : !which || which === 'voice' ? LUCA_DIR + 'voice/manifest.js' : absUrl(String(which));
    var p = new Promise(function (resolve) {
      if (!D || !D.createElement || (!LUCA_DIR && !/^(?:[a-z]+:|\/)/i.test(src))) return resolve(false);
      var s, fin = function (ok) { if (s.__done) return; s.__done = 1; resolve(ok); };
      try {
        s = D.createElement('script'); s.src = src; s.async = false;
        s.onload = function () { fin(true); }; s.onerror = function () { fin(false); };
        (D.head || D.documentElement || D.body).appendChild(s);
      } catch (e) { resolve(false); }
    });
    holdForBank(p);
    return p;
  }
  function holdForBank(p) {
    var t = 0;
    bankLoad = p;
    var release = function () {
      if (bankLoad !== p) return;
      clearTimeout(t); bankLoad = null; lineIdx = { ref: null };
      emit('bank', bankInfo());
      var held = bankHeld.splice(0); for (var i = 0; i < held.length; i++) held[i]();
    };
    p.then(release, release);
    t = setTimeout(release, config.bankWaitMs);
  }
  function afterBank(fn) { return new Promise(function (resolve) { bankHeld.push(function () { fn().then(resolve); }); }); }
  if (BANK_PARAM === 'test') loadBank('test');
  else if (W.LUCA_VOICE_BANK === undefined && LUCA_DIR) loadBank('voice');   // the file always exists (placeholder)

  // ================================================================== 3b. the audio engine (Web Audio, <audio> fallback)
  // one graph for every clip: source -> analyser -> gain -> speakers. The analyser sits before the gain, so the mouth
  // reads the real sound even when the gain is 0 (tests, __LUCA_SILENT).
  var actx = null, anal = null, gainNode = null, tdBuf = null, lastRms = 0, fadeUntil = 0;
  var elDirect = null, elGraph = null, elGraphSrc = null;
  function graph(create) {
    if (actx || !AC || !create) return actx;
    try { actx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { actx = new AC(); } catch (x) { actx = null; return null; } }
    try {
      anal = actx.createAnalyser(); anal.fftSize = 2048; anal.smoothingTimeConstant = 0;
      gainNode = actx.createGain(); gainNode.gain.value = silentNow() ? 0 : 1;
      anal.connect(gainNode); gainNode.connect(actx.destination);
    } catch (e) { actx = anal = gainNode = null; }
    if (actx) watchWake();
    return actx;
  }
  // A context that isn't running (iPhone after a call, Siri or the app switcher; a browser that started it suspended)
  // only resumes inside a gesture. Once the visitor has opted in (unlock), any later tap or key anywhere on the page
  // wakes it, so Luca isn't stuck miming until the next tap on Luca himself.
  var wakeOn = false;
  function watchWake() {
    if (wakeOn || !D || !D.addEventListener) return;
    wakeOn = true;
    var wake = function (e) {
      if (!actx || actx.state === 'running' || actx.state === 'closed' || !isUnlocked()) return;
      if (e && e.type === 'pointerdown' && e.pointerType && e.pointerType !== 'mouse') return;   // a finger activates on lift
      resumeCtx();
    };
    ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(function (t) { D.addEventListener(t, wake, true); });
  }
  function ctxRunning() { return !!(actx && actx.state === 'running'); }
  function resumeCtx() { if (actx && actx.state !== 'running' && actx.state !== 'closed' && actx.resume) try { var r = actx.resume(); if (r && r.then) r.then(null, function () { /* still blocked */ }); } catch (e) { /* old engines */ } }
  function setGain(at) {
    if (!gainNode) return;
    var g = gainNode.gain, v = silentNow() ? 0 : 1;
    try { if (actx && g.setValueAtTime) { at = Math.max(at || 0, actx.currentTime, fadeUntil); if (g.cancelScheduledValues) g.cancelScheduledValues(at); g.setValueAtTime(v, at); } else g.value = v; } catch (e) { try { g.value = v; } catch (x) { /* ignore */ } }
  }
  // a cut-off clip fades out over 40 ms instead of clicking
  function fadeStop(src) {
    try {
      if (gainNode && actx && gainNode.gain.linearRampToValueAtTime && !silentNow()) {
        var g = gainNode.gain, t = actx.currentTime;
        if (g.cancelScheduledValues) g.cancelScheduledValues(t);
        g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 0.04);
        fadeUntil = t + 0.045; src.stop(fadeUntil);
      } else src.stop();
    } catch (e) { try { src.stop(); } catch (x) { /* already stopped */ } }
  }
  // the iPhone needs a sound started inside the gesture before Web Audio plays later
  function primeAudio() {
    if (!graph(true)) return;
    resumeCtx();
    try { var b = actx.createBuffer(1, 1, actx.sampleRate || 22050), s = actx.createBufferSource(); s.buffer = b; s.connect(gainNode || actx.destination); s.start(0); } catch (e) { /* not needed everywhere */ }
    setGain();
  }
  function analyserLevel() {
    if (!anal) return 0;
    var n = anal.fftSize || 2048, sum = 0, i;
    try {
      if (anal.getFloatTimeDomainData) {
        if (!tdBuf || tdBuf.length !== n) tdBuf = new Float32Array(n);
        anal.getFloatTimeDomainData(tdBuf);
        for (i = 0; i < n; i++) sum += tdBuf[i] * tdBuf[i];
      } else {
        var bb = new Uint8Array(n); anal.getByteTimeDomainData(bb);
        for (i = 0; i < n; i++) { var x = (bb[i] - 128) / 128; sum += x * x; }
      }
    } catch (e) { return 0; }
    var rms = Math.sqrt(sum / n); lastRms = rms;
    if (!(rms > 1e-5)) return 0;
    return clamp((20 * Math.log(rms) / Math.LN10 - config.floorDb) / (config.ceilDb - config.floorDb), 0, 1);
  }
  // decoded clips, shared by both Lucas; the bytes can be fetched before unlock() and decoded after
  var bufs = {}, bytes = {}, bufKeys = [];
  function fetchBytes(url) {
    if (own(bytes, url)) return bytes[url];
    var p = new Promise(function (resolve, reject) {
      if (typeof W.fetch === 'function') {
        W.fetch(url, { credentials: 'same-origin' }).then(function (r) { if (!r || !r.ok) throw new Error('HTTP ' + (r && r.status)); return r.arrayBuffer(); }).then(resolve, reject);
      } else if (typeof W.XMLHttpRequest === 'function') {
        var x = new W.XMLHttpRequest();
        x.open('GET', url, true); x.responseType = 'arraybuffer';
        x.onload = function () { if ((x.status === 200 || x.status === 0) && x.response) resolve(x.response); else reject(new Error('HTTP ' + x.status)); };
        x.onerror = function () { reject(new Error('network')); };
        try { x.send(); } catch (e) { reject(e); }
      } else reject(new Error('no fetch'));
    });
    bytes[url] = p;
    p.then(null, function () { if (bytes[url] === p) delete bytes[url]; });
    return p;
  }
  function decode(ab) {
    return new Promise(function (resolve, reject) {
      if (!actx) return reject(new Error('no audio context'));
      try { var r = actx.decodeAudioData(ab, resolve, reject); if (r && r.then) r.then(resolve, reject); } catch (e) { reject(e); }
    });
  }
  function loadBuffer(url) {
    if (own(bufs, url)) return bufs[url];
    var p = fetchBytes(url).then(function (ab) { delete bytes[url]; return decode(ab); });   // decoding detaches the bytes
    bufs[url] = p; bufKeys.push(url);
    while (bufKeys.length > config.bufferCache) { var old = bufKeys.shift(); delete bufs[old]; delete bytes[old]; }
    p.then(null, function () { if (bufs[url] === p) { delete bufs[url]; delete bytes[url]; } });
    return p;
  }
  function canFetch() { return typeof W.fetch === 'function' || typeof W.XMLHttpRequest === 'function'; }
  function preload(ids, persona) {
    var p = pn(persona), list = [].concat(ids == null ? [] : ids), n = 0;
    for (var i = 0; i < list.length; i++) {
      var it = itemFor(list[i], p); if (!it || !canFetch()) continue;
      var pr = actx ? loadBuffer(it.url) : fetchBytes(it.url); pr.then(null, function () { /* plays through <audio> later */ });
      n++;
    }
    return n;
  }
  function element(routed) {
    if (!W.Audio) return null;
    if (routed) {
      if (!elGraph && actx && actx.createMediaElementSource) {
        try { elGraph = new W.Audio(); elGraph.preload = 'auto'; elGraphSrc = actx.createMediaElementSource(elGraph); elGraphSrc.connect(anal); } catch (e) { elGraph = elGraphSrc = null; }
      }
      return elGraph;
    }
    if (!elDirect) try { elDirect = new W.Audio(); elDirect.preload = 'auto'; } catch (e) { elDirect = null; }
    return elDirect;
  }

  function unlock(force) {
    var a = activation();
    if (!force && a.known && !a.active && !a.been) return false;   // outside any gesture the browser would block sound anyway
    var was = isUnlocked();
    explicitUnlock = true; sset('sessionStorage', SKEY_UNLOCK, '1');
    if (DEVICE_VOICE && supported.tts) {   // D1: the device voice is never touched unless ?devicevoice=1
      try {
        if (synth.paused) synth.resume();
        if (!synth.speaking && !synth.pending && !cur) { var u = new Utter(' '); u.volume = 0; u.lang = 'en-US'; keep(u); synth.speak(u); }
      } catch (e) { /* engines that refuse a blank line */ }
      refreshVoices();
    }
    primeAudio();
    if (!was) emit('voice:change', { enabled: enabledFlag, unlocked: true });
    return true;
  }
  // the visitor opted into voice earlier this session (before a reload or an option switch): prime on their next touch
  if (D && D.addEventListener && sget('sessionStorage', SKEY_UNLOCK) === '1') {
    // only an activation-triggering event unlocks (a finger counts on lift, not on touch-down); until one comes, keep waiting
    var AUTO_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
    var autoUnlock = function (e) {
      if (e && e.type === 'pointerdown' && e.pointerType && e.pointerType !== 'mouse') return;
      if (!unlock() && !explicitUnlock) return;
      AUTO_EVENTS.forEach(function (t) { D.removeEventListener(t, autoUnlock, true); });
    };
    AUTO_EVENTS.forEach(function (t) { D.addEventListener(t, autoUnlock, true); });
  }

  var keepRefs = [];   // Chrome drops events of utterances that were garbage-collected mid-speech
  var wordVoices = {};  // voices seen sending word boundaries this page: their mouth starts on the first word
  function keep(u) { keepRefs.push(u); if (keepRefs.length > 8) keepRefs.shift(); }

  // ================================================================== 3c. one queue for clips, the device voice and mime
  var queue = [], cur = null, jobSeq = 0, lastCancel = 0, levelTimer = 0;
  function newJob(text, persona, opts, resolve) {
    return { id: ++jobSeq, text: String(text == null ? '' : text), persona: persona, mood: opts.mood || 'neutral', mime: !!opts.mime, resolve: resolve, done: false, started: false, timers: [] };
  }
  function speak(text, opts) {
    opts = opts || {};
    if (bankLoad) return afterBank(function () { return speak(text, opts); });
    var persona = pn(opts.persona);
    return new Promise(function (resolve) {
      var job = newJob(text, persona, opts, resolve);
      job.speech = toSpeech(job.text);
      if (!job.speech) return settle(job, 'empty');
      var items = itemsForText(job.text, persona);
      if (opts.interrupt !== false) stopAll('interrupted');
      if (items) return queueClips(job, items, opts);
      if (DEVICE_VOICE) {                        // lab only: the device voice, with its round-2 rules
        var why = blockReason();
        if (why && !job.mime) return settle(job, why);
        job.kind = 'tts'; job.why = why; job.silent = !!why;
        queue.push(job); return pump();
      }
      // D1: no clip for this line and no device voice: silent, but the mouth still moves for the reading time
      job.kind = 'mime'; job.why = 'silent'; job.silent = true; job.estWords = true;
      if (opts.mime === false) return settle(job, 'silent');
      queue.push(job); pump();
    });
  }
  function play(ids, opts) {
    opts = opts || {};
    if (bankLoad) return afterBank(function () { return play(ids, opts); });
    var persona = pn(opts.persona), list = [].concat(ids == null ? [] : ids), items = [], gone = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] == null || list[i] === '') continue;
      var it = itemFor(list[i], persona);
      if (it) items.push(it); else gone.push(String(list[i]));
    }
    if (gone.length) noteMissing(gone, persona);
    if (!items.length) return opts.text ? speak(opts.text, opts) : Promise.resolve('missing');
    return new Promise(function (resolve) {
      var spoken = items.map(function (x) { return x.text; }).join(' ').trim();
      var job = newJob(opts.text || spoken, persona, opts, resolve);
      job.speech = toSpeech(spoken || job.text);
      if (opts.interrupt !== false) stopAll('interrupted');
      queueClips(job, items, opts);
    });
  }
  function queueClips(job, items, opts) {
    job.kind = 'clips'; job.items = items; job.ids = []; job.estWords = true;
    var at = 0;
    for (var i = 0; i < items.length; i++) {
      var it = items[i]; it.speech = toSpeech(it.text || (items.length === 1 ? job.text : ''));
      if (it.id) job.ids.push(it.id);
      var k = it.speech ? job.speech.indexOf(it.speech, at) : -1; it.off = k >= 0 ? k : at; at = it.off + it.speech.length;
    }
    job.mime = opts.mime !== false;            // D1: a clip that can't play yet still moves the mouth
    var why = clipBlock();
    if (why) { if (!job.mime) return settle(job, why); job.why = why; job.silent = true; }
    queue.push(job); pump();
  }
  function settle(job, reason) { if (job.done) return; job.done = true; try { job.resolve(reason); } catch (e) { report(e); } }
  function later2(job, fn, ms) { var t = setTimeout(function () { if (!job.done && cur === job) fn(); }, ms); job.timers.push(t); return t; }
  function alive(job) { return !job.done && cur === job; }

  function pump() {
    if (cur || !queue.length) return;
    var job = queue[0];
    // the visitor holds the floor in a push-to-talk session: wait until they finish (bounded)
    if (!job.silent && recMode === 'once') {
      job.holdUntil = job.holdUntil || now() + config.holdMs;
      if (now() < job.holdUntil) { if (!job.holdTimer) job.holdTimer = setTimeout(function () { job.holdTimer = 0; pump(); }, 200); return; }
    }
    // first device-voice line of the page: voices may still be loading (Chrome fills the list a moment later)
    if (job.kind === 'tts' && !job.silent && supported.tts && !voicesSeen && !voiceWaitDone) {
      voiceWaitDone = true;
      var go = function () { if (!job.done && !cur && queue[0] === job) pump(); };
      voiceWaiters.push(go); setTimeout(go, config.voiceWaitMs); refreshVoices();
      return;
    }
    queue.shift(); cur = job;
    job.i = 0; job.started = true; job.lv = 0; job.seed = Math.random() * 6;
    if (job.kind === 'tts') prepTTS(job);
    if (!job.silent) pauseForSpeech(job);
    var d = { text: job.text, speech: job.speech, persona: job.persona, voice: job.kind === 'tts' ? nameOf(job.voice) : job.kind === 'clips' ? bankVoice(job.persona) : null, silent: !!job.silent, kind: job.kind };
    if (job.ids) d.ids = job.ids.slice();
    if (job.silent) d.reason = job.why;
    emit('speak:start', d);
    trace(job.kind === 'clips' ? 'clip' : 'speak', { text: job.text, ids: job.ids, voice: d.voice, persona: job.persona, silent: job.silent, why: job.why });
    startLevels();
    if (job.silent) return mime(job);
    if (job.kind === 'clips') return playClips(job);
    speakChunk(job);
  }
  function prepTTS(job) {
    var v = job.silent ? null : voiceFor(job.persona);
    job.voice = v; job.local = !v || v.localService !== false;
    job.chunks = plan(job.speech, job.local);
    job.offsets = []; for (var i = 0, at = 0; i < job.chunks.length; i++) { at = job.speech.indexOf(job.chunks[i], at); job.offsets.push(Math.max(0, at)); at += job.chunks[i].length; }
  }

  // silent speech: the mouth follows the text envelope for the reading time (or for the clips' length when known)
  function mime(job, text, ms) {
    if (text == null && job.kind === 'clips') {
      var rest = job.items.slice(job.k || 0), all = true, sum = 0;
      text = rest.map(function (x) { if (!x.ms) all = false; sum += x.ms; return x.speech; }).join(' ').trim() || job.speech;
      ms = all ? sum + config.gapMs * (rest.length - 1) : 0;
      job.wordOff = rest.length ? rest[0].off : 0;
    }
    var env = envelope(text != null ? text : job.speech, cpsFor(job));
    if (ms > 0 && env.dur > 0) env = scaleEnv(env, ms / 1000 / env.dur);
    job.env = env; job.t0 = now() + 60; job.shift = 0; job.k2 = 0; job.playing = true; job.levelSrc = 'text';
    if (job.estWords) { job.words = wordsOf(env.text); job.wordI = 0; if (job.kind !== 'clips') job.wordOff = 0; }
    later2(job, function () { endJob(job, job.why || 'error'); }, Math.round(env.dur * 1000) + 160);
  }
  // the utterances the engine gets: whole sentences packed up to 200 characters (160 for network voices: Chrome cuts
  // network speech off at about 15 seconds)
  function plan(speech, local) { var max = local ? config.chunkMax : config.netChunkMax; return pack(chunk(speech, max), max, ' '); }
  function utterances(text, persona) { var v = voiceFor(pn(persona)); return plan(toSpeech(text), !v || v.localService !== false); }
  function cpsFor(job) { return config.cps * prosody(job.persona, job.mood).rate; }

  // ---- clips
  // iPhone: Web Audio follows the ring/silent switch (Safari's 'auto' session is ambient) while a video does not. While
  // an audible clip plays and the mic is off, Safari 16.4+'s navigator.audioSession goes to 'playback' like a video,
  // and back once Luca is done. A listening mic already runs play-and-record, so it is never touched then.
  var asPrev = null, asTimer = 0;
  function audioSession(on) {
    var s = null; try { s = W.navigator && W.navigator.audioSession; } catch (e) { s = null; }
    if (!s || typeof s.type !== 'string') return;
    clearTimeout(asTimer);
    try {
      if (on) { if (!config.playbackSession || silentNow() || recMode !== 'off') return; if (asPrev === null) asPrev = s.type; if (s.type !== 'playback') s.type = 'playback'; }
      else if (asPrev !== null) { if (s.type === 'playback') s.type = asPrev; asPrev = null; }
    } catch (e) { asPrev = null; /* read-only here */ }
  }
  function playClips(job) {
    job.k = 0; job.played = 0; job.failed = 0; job.nextAt = 0;
    audioSession(true);
    if (!actx && AC && isUnlocked()) graph(true);   // unlocked earlier this session: sticky activation lets it start
    resumeCtx();
    job.engine = actx && anal && canFetch() ? 'webaudio' : 'element';
    if (job.engine === 'webaudio') for (var i = 0; i < job.items.length; i++) job.items[i].buf = loadBuffer(job.items[i].url);
    clipStep(job, 0);
  }
  function clipStep(job, i) {
    if (!alive(job)) return;
    if (i >= job.items.length) return finishClips(job);
    job.k = i;
    var it = job.items[i], token = {}; job.token = token;
    var live = function () { return alive(job) && job.token === token; };
    if (job.engine !== 'webaudio' || !it.buf) return playElement(job, i, token);
    it.buf.then(function (buf) {
      if (!live()) return;
      var src;
      try { src = actx.createBufferSource(); src.buffer = buf; src.connect(anal); } catch (e) { return playElement(job, i, token); }
      var when = Math.max(actx.currentTime + 0.01, job.nextAt || 0, fadeUntil), ct0 = actx.currentTime;
      setGain(when);
      src.onended = function () {
        if (!live() || job.src !== src) return;
        job.src = null; job.playing = false; job.played++;
        job.nextAt = actx.currentTime + config.gapMs / 1000;   // ~120 ms between clips, scheduled on the audio clock
        clipStep(job, i + 1);
      };
      try { src.start(when); } catch (e) { return playElement(job, i, token); }
      job.src = src;
      startItem(job, i, buf.duration, Math.max(0, (when - ct0) * 1000), 'analyser');
      // a context that never runs (no gesture yet on this page): try the element, which reports NotAllowedError
      later2(job, function () {
        if (!live() || job.src !== src || actx.currentTime > ct0 + 0.02) return;
        try { src.onended = null; src.stop(); } catch (e) { /* never started */ }
        job.src = null; job.playing = false; job.noGraph = true; job.engine = 'element';
        playElement(job, i, token);
      }, config.stuckMs);
      later2(job, function () { if (live() && job.src === src && src.onended) src.onended(); }, Math.round((buf.duration + Math.max(0, when - ct0)) * 1000) + config.endGraceMs);
    }, function () { if (live()) playElement(job, i, token); });   // fetch or decode failed: try the element
  }
  function playElement(job, i, token) {
    var it = job.items[i], routed = ctxRunning() && !job.noGraph, a = element(routed);
    if (!a && routed) { routed = false; a = element(false); }
    if (!a) return failItem(job, i, token);
    var live = function () { return alive(job) && job.token === token; }, began = false;
    job.el = a; job.engine = routed ? 'element+analyser' : 'element';
    a.onplaying = function () {
      if (!live() || began) return;
      began = true;
      var d = isFinite(a.duration) && a.duration > 0 ? a.duration : it.ms / 1000;
      startItem(job, i, d, 0, routed ? 'analyser' : 'text');
    };
    a.onended = function () { if (!live()) return; job.el = null; job.playing = false; job.played++; later2(job, function () { if (job.token === token) clipStep(job, i + 1); }, config.gapMs); };
    a.onerror = function () { if (live()) failItem(job, i, token); };
    try { var mute = !routed && silentNow(); a.muted = mute; a.volume = mute ? 0 : 1; } catch (e) { /* read-only */ }
    if (routed) setGain();
    try {
      a.src = it.url;
      var pr = a.play();
      if (pr && pr.then) pr.then(null, function (e) { if (!live()) return; if (e && e.name === 'NotAllowedError') blocked(job); else failItem(job, i, token); });
    } catch (e) { return failItem(job, i, token); }
    later2(job, function () { if (live() && !began) failItem(job, i, token); }, config.startTimeoutMs);
  }
  // one clip of the line is playing: the text envelope timed to it gives estimated words (and the mouth, without Web Audio)
  function startItem(job, i, durSec, delayMs, src) {
    var it = job.items[i], env = envelope(it.speech || job.speech, cpsFor(job));
    if (durSec > 0 && env.dur > 0) env = scaleEnv(env, durSec / env.dur);
    job.env = env; job.t0 = now() + (delayMs || 0); job.shift = 0; job.k2 = 0; job.playing = true; job.levelSrc = src;
    job.words = wordsOf(env.text); job.wordI = 0; job.wordOff = it.off || 0;
    trace('clip', { id: it.id, url: it.url, ms: Math.round(durSec * 1000), engine: job.engine, persona: job.persona });
    // speak:clip when the clip actually sounds (a Web Audio clip is scheduled ~gapMs ahead on the audio clock)
    var info = { id: it.id || null, index: i, count: job.items.length, ms: Math.round(durSec * 1000), persona: job.persona, engine: job.engine, src: src,
      text: it.text || '', charIndex: it.off || 0 }, tok = job.token;
    if (delayMs > 15) later2(job, function () { if (job.token === tok) emit('speak:clip', info); }, Math.round(delayMs));
    else emit('speak:clip', info);
  }
  function failItem(job, i, token) {
    if (!alive(job) || job.token !== token) return;
    job.token = null; job.failed++; job.playing = false; cleanupClip(job, false);
    trace('clip', { failed: job.items[i].id || job.items[i].url, persona: job.persona });
    clipStep(job, i + 1);
  }
  function blocked(job) {   // the browser refused to play (no gesture on this page yet): mime the rest
    job.token = null; cleanupClip(job, false);
    job.why = 'locked'; job.silent = true; resumeAfterSpeech(); mime(job);
  }
  function finishClips(job) {
    if (job.played) return endJob(job, 'done');
    // nothing could play: the device voice when it's on (lab), else the mouth mimes the line
    if (DEVICE_VOICE && !blockReason()) { job.kind = 'tts'; job.k = 0; job.words = null; job.estWords = false; job.levelSrc = 'text'; prepTTS(job); job.i = 0; return speakChunk(job); }
    job.k = 0;
    if (!job.mime) return endJob(job, 'error');
    job.why = 'error'; job.silent = true; resumeAfterSpeech(); mime(job);
  }
  function cleanupClip(job, fade) {
    var s = job.src; job.src = null;
    if (s) {
      try { s.onended = null; } catch (e) { /* ignore */ }
      if (fade) fadeStop(s); else try { s.stop(); } catch (e) { /* not started */ }
      later(function () { try { s.disconnect(); } catch (e) { /* gone */ } }, 120);
    }
    var a = job.el; job.el = null;
    if (a) try { a.onplaying = a.onended = a.onerror = null; a.pause(); } catch (e) { /* ignore */ }
  }

  // ---- the device voice (?devicevoice=1)
  function speakChunk(job) {
    var wait = Math.max(0, 80 - (now() - lastCancel));   // Safari drops an utterance spoken right after cancel()
    if (wait) { later2(job, function () { speakChunk(job); }, wait); return; }
    var text = job.chunks[job.i], u, token = {}, pr = prosody(job.persona, job.mood);
    try { u = new Utter(text); } catch (e) { return failJob(job, 'error'); }
    if (job.voice) { try { u.voice = job.voice; } catch (e) { /* read-only in some engines */ } u.lang = job.voice.lang || 'en-US'; } else u.lang = 'en-US';
    u.rate = pr.rate; u.pitch = pr.pitch; u.volume = silentNow() ? 0 : 1;
    job.token = token; job.utter = u; job.playing = false; job.engineOn = false; job.env = envelope(text, cpsFor(job)); job.k2 = 0; job.shift = 0; job.levelSrc = 'text';
    var live = function () { return !job.done && cur === job && job.token === token; };
    var begin = function () { if (!live() || job.playing) return; job.playing = true; job.t0 = now(); };
    var vkey = job.voice ? String(job.voice.name) : '';
    // onstart can come ~0.4 s before the first sound while a voice loads; a voice known to send word timings starts the
    // mouth on its first word instead (or 0.7 s after onstart at the latest)
    u.onstart = function () { if (!live()) return; job.engineOn = true; if (wordVoices[vkey]) later2(job, begin, 700); else begin(); };
    u.onboundary = function (e) {
      if (!live() || (e && e.name && e.name !== 'word')) return;
      job.engineOn = true; wordVoices[vkey] = 1;
      begin();
      var ci = e && typeof e.charIndex === 'number' ? e.charIndex : -1; if (ci < 0 || ci >= text.length) return;
      var len = e.charLength > 0 ? e.charLength : (/^\S+/.exec(text.slice(ci)) || [''])[0].length;
      if (job.env.T[ci] != null) job.shift = (now() - job.t0) / 1000 - job.env.T[ci];   // resync the mouth to the engine
      emit('speak:word', { charIndex: job.offsets[job.i] + ci, length: len, word: text.substr(ci, len) });
    };
    u.onend = function () { if (live()) nextChunk(job); };
    u.onerror = function (e) {
      if (!live()) return;
      var err = e && e.error || 'error';
      if (err === 'interrupted' || err === 'canceled') return endJob(job, 'stopped');   // another page or the OS cut in
      if (err === 'not-allowed') { explicitUnlock = false; sset('sessionStorage', SKEY_UNLOCK, ''); }
      failJob(job, err === 'not-allowed' ? 'locked' : 'error');
    };
    keep(u);
    try { if (synth.paused) synth.resume(); synth.speak(u); } catch (e) { return failJob(job, 'error'); }
    // watchdogs: engines that never fire onstart, never fire onend, or silently drop the line. A network voice that
    // can't reach its server (offline, blocked) sits in speaking=true forever without a sound: it must really start,
    // and if it doesn't, it is skipped for the session and the line goes to the best on-device voice instead.
    // an engine that never fires onstart: assume it started. Not sooner: a downloaded voice's first line of the page takes
    // ~2 s to load (Evan Enhanced: first word at 2.07 s), and the mouth must not move before the sound
    later2(job, function () { if (live() && !job.playing && job.local && (synth.speaking || synth.pending)) begin(); }, Math.min(config.startGuessMs, config.startTimeoutMs - 100));
    later2(job, function () {
      if (!live() || job.playing || job.engineOn) return;
      if (!job.local && job.voice) {
        dead[job.voice.name] = 1; job.token = null;
        try { synth.cancel(); lastCancel = now(); } catch (e) { /* ignore */ }
        refreshVoices();
        var alt = voiceFor(job.persona);
        if (alt !== job.voice) { job.voice = alt; job.local = !alt || alt.localService !== false; return speakChunk(job); }
      } else if (!job.retried) {                // Chrome sometimes drops a line spoken right after cancel(): one retry
        job.retried = true; job.token = null;
        try { synth.cancel(); lastCancel = now(); } catch (e) { /* ignore */ }
        return speakChunk(job);
      }
      failJob(job, 'error');
    }, job.local ? config.startTimeoutMs : config.netStartMs);
    later2(job, function () { if (live()) nextChunk(job); }, Math.round(job.env.dur * 2000) + config.startTimeoutMs + config.endGraceMs);
  }
  function nextChunk(job) {
    job.token = null; job.playing = false;
    if (++job.i < job.chunks.length) speakChunk(job); else endJob(job, 'done');
  }
  // the engine failed: with mime the mouth finishes the line silently, otherwise end now
  function failJob(job, reason) {
    job.token = null;
    if (job.mime) { job.why = reason; job.silent = true; resumeAfterSpeech(); return mime(job, job.chunks.slice(job.i).join(' ')); }
    endJob(job, reason);
  }

  function endJob(job, reason) {
    if (job.done) return;
    for (var i = 0; i < job.timers.length; i++) clearTimeout(job.timers[i]);
    if (job.kind === 'clips') {
      cleanupClip(job, reason !== 'done');
      if (asPrev !== null) { clearTimeout(asTimer); asTimer = later(function () { if (!cur || cur.kind !== 'clips' || cur.silent) audioSession(false); }, 600); }
    }
    job.token = null; job.playing = false;
    if (cur === job) cur = null;
    if (!cur && !queue.length) stopLevels();
    var d = { reason: reason, text: job.text, persona: job.persona }; if (job.ids) d.ids = job.ids.slice();
    emit('speak:end', d);
    settle(job, reason);
    if (!cur && queue.length) pump();
    if (!cur) resumeAfterSpeech();
  }
  function stopAll(reason) {
    var q = queue.splice(0);
    for (var i = 0; i < q.length; i++) { if (q[i].holdTimer) clearTimeout(q[i].holdTimer); settle(q[i], reason); }
    if (cur) {
      var c = cur; c.token = null;
      if (synth && c.kind === 'tts') try { synth.cancel(); lastCancel = now(); } catch (e) { /* ignore */ }
      endJob(c, reason);
    }
  }
  function stop() { stopAll('stopped'); }

  // ---- the mouth: real levels from the analyser for clips; for the device voice and mime, a loudness envelope built
  // from the text, resynced by word boundaries when there are any
  function openness(c) {
    if (/[aeiouyAEIOUY]/.test(c)) return 0.95;
    if (/[mbpMBP]/.test(c)) return 0.08;
    if (/[fvFV]/.test(c)) return 0.3;
    if (/[a-zA-Z]/.test(c)) return 0.5;
    if (/\d/.test(c)) return 0.7;
    if (/[\u3400-\u9fff]/.test(c)) return 0.75;   // a Chinese character is a syllable: the mouth opens (Mandarin desk lines)
    if (c === ' ' || c === '\'' || c === '-') return 0.22;
    return 0;   // punctuation: a pause
  }
  // how long each character takes to say, in plain-letter units: digits, money and spelled letters are slower to say
  // than they are to write ("$3.62" is "three dollars and sixty-two cents"; "B P C" is three syllables)
  function weight(text, i) {
    var c = text.charAt(i), a = text.charAt(i - 1), b = text.charAt(i + 1), digitAround = /\d/.test(a) && /\d/.test(b);
    if (/\d/.test(c)) return config.digitW;
    if (/[\u3400-\u9fff]/.test(c)) return 3;   // one Chinese character is one syllable, about three letters' time
    if (c === '$') return config.moneyW;
    if (c === '.' && digitAround) return config.pointW;
    if (c === ',' && digitAround) return 0.5;
    if (/[A-Z]/.test(c) && (!a || a === ' ') && (!b || /[\s,.!?;:']/.test(b))) return config.letterW;
    return 1;
  }
  function envelope(text, cps) {
    var n = text.length, T = new Array(n + 1), t = 0, step = 1 / Math.max(4, cps || config.cps), c, nx;
    for (var i = 0; i < n; i++) {
      T[i] = t; c = text.charAt(i); nx = text.charAt(i + 1); t += step * weight(text, i);
      if (/[,;:]/.test(c) && !/\d/.test(nx)) t += config.commaPause;
      else if (/[.!?]/.test(c) && (!nx || /\s/.test(nx))) t += config.stopPause;
      else if (/[\uff0c\uff1b\uff1a\u3001]/.test(c)) t += config.commaPause;   // Chinese ，；：、
      else if (/[\u3002\uff01\uff1f]/.test(c)) t += config.stopPause;            // Chinese 。！？
    }
    T[n] = t;
    return { T: T, dur: t, text: text };
  }
  function scaleEnv(env, f) { var T = env.T.slice(); for (var i = 0; i < T.length; i++) T[i] *= f; return { T: T, dur: env.dur * f, text: env.text }; }
  function levelAt(job, t) {
    var env = job.env, T = env.T, txt = env.text, n = txt.length;
    if (!n || t < 0) return 0;
    if (t >= env.dur) return job.silent || job.kind !== 'tts' ? 0 : (t - env.dur < 2.5 ? 0.18 + 0.24 * Math.abs(Math.sin(t * 9.3 + job.seed)) : 0.12);   // the engine runs long: keep talking
    var k = job.k2 || 0; if (T[k] > t) k = 0;
    while (k < n - 1 && T[k + 1] <= t) k++;
    job.k2 = k;
    var o = openness(txt.charAt(k));
    if (!o) return 0;
    var base = o * 0.55 + openness(txt.charAt(Math.min(n - 1, k + 1))) * 0.3 + openness(txt.charAt(Math.max(0, k - 1))) * 0.15;
    var syll = 0.68 + 0.32 * Math.abs(Math.sin(t * Math.PI * 4.4 + job.seed));
    return clamp(base * syll + (Math.random() - 0.5) * 0.08, 0, 1);
  }
  // words said so far, for captions that follow the voice: estimated from the envelope (clips and silent mime only)
  function wordsOf(text) { var out = [], re = /\S+/g, m; while ((m = re.exec(text))) { var w = m[0].replace(/[,.;:!?]+$/, ''); if (w) out.push([m.index, w.length]); } return out; }
  function estWords(job) {
    var w = job.words, env = job.env, t = (now() - job.t0) / 1000;
    while (job.wordI < w.length && env.T[w[job.wordI][0]] <= t) {
      var x = w[job.wordI++];
      emit('speak:word', { charIndex: (job.wordOff || 0) + x[0], length: x[1], word: env.text.substr(x[0], x[1]), estimated: true });
    }
  }
  function tick() {
    var job = cur;
    if (!job && !queue.length) return stopLevels();
    if (!job) return;
    var target, src = 'text';
    if (job.kind === 'clips' && !job.silent && job.levelSrc === 'analyser') { target = analyserLevel(); src = 'analyser'; }
    else if (!job.playing || !job.env) { job.lv = 0; emit('speak:level', { v: 0, src: src }); return; }
    else target = levelAt(job, (now() - job.t0) / 1000 - (job.shift || 0));
    if (job.playing && job.words && job.env) estWords(job);
    job.lv += (target - job.lv) * (target > job.lv ? 0.7 : 0.45);
    emit('speak:level', { v: Math.round(clamp(job.lv, 0, 1) * 100) / 100, src: src });
  }
  function startLevels() { if (!levelTimer) levelTimer = setInterval(tick, Math.round(1000 / config.levelHz)); }
  function stopLevels() { if (levelTimer) { clearInterval(levelTimer); levelTimer = 0; emit('speak:level', { v: 0 }); } }

  // ms: ids -> their clips plus the gaps; a bank line -> its clip; else the mouth's timing model
  function estimate(text, persona) {
    var p = pn(persona), i, it;
    if (text && typeof text === 'object' && typeof text.length === 'number') {
      var ms = 0, n = 0;
      for (i = 0; i < text.length; i++) { it = itemFor(text[i], p); if (!it) continue; ms += it.ms || estimate(it.text, p); n++; }
      return n ? Math.round(ms + config.gapMs * (n - 1)) : 0;
    }
    var ids = linesOf(text, p);   // a bank line, or bank lines in a row: their clips plus the gaps
    if (ids) { for (i = 0; i < ids.length; i++) { it = itemFor(ids[i], p); if (!it || !it.ms) break; } if (i === ids.length) return estimate(ids, p); }
    var s = toSpeech(text); if (!s) return 0;
    var cps = config.cps * prosody(p).rate, parts = chunk(s, config.chunkMax), out = 0;
    for (i = 0; i < parts.length; i++) out += envelope(parts[i], cps).dur * 1000;
    return Math.round(out + (parts.length - 1) * 150);
  }
  function engineInfo() {
    var c = cur, kind = !c ? 'idle' : c.silent ? 'mime' : c.kind === 'clips' ? c.engine || 'webaudio' : c.kind;
    var g = null; try { g = gainNode ? Math.round(gainNode.gain.value * 1000) / 1000 : null; } catch (e) { g = null; }
    return { kind: kind, context: actx ? actx.state : AC ? 'not started' : 'none', sampleRate: actx ? actx.sampleRate : null, analyser: !!anal, gain: g, silent: silentNow(),
      deviceVoice: DEVICE_VOICE, levelSrc: c ? c.levelSrc || null : null, rms: Math.round(lastRms * 10000) / 10000, level: c ? Math.round((c.lv || 0) * 100) / 100 : 0,
      graph: anal ? 'source -> analyser -> gain -> destination' : null, cached: bufKeys.length, base: LUCA_DIR,
      audioSession: (function () { try { return W.navigator && W.navigator.audioSession ? W.navigator.audioSession.type : null; } catch (e) { return null; } })() };
  }

  // ================================================================== 4. listening
  var W_CORE = '(?:luca|luka|lucca|lukka|louca|louka|lucah|lukah|looka|luga|luca\'s|luka\'s|lu ca|lou ca|lou ka|lu ka)';
  var W_LEAD = '(?:(?:hey|hi|hello|ok|okay|yo|oi|so|um|uh|and|right)[,\\s]+)*';
  var RE_START = new RegExp('^\\s*' + W_LEAD + '(?:' + W_CORE + '|lucas|lukas|luke(?:\\s+(?:a|ah|uh))?)(?=$|[\\s,.!?:;-])[\\s,.!?:;-]*', 'i');
  var RE_END = new RegExp('[\\s,]+(?:(?:hey|thanks|thank you)[,\\s]+)?(?:' + W_CORE + '|luke\\s+(?:a|ah|uh))[\\s.!?]*$', 'i');
  var RE_MID = new RegExp('(^|[\\s,.!?])' + W_CORE + '(?=$|[\\s,.!?])[\\s,.!?]*', 'i');
  var TOUR_WORDS = /^(?:next|continue|go on|keep going|stop|skip|do it(?: for me)?|repeat(?: that)?|say (?:it|that) again|again|back|go back|previous|done|i did it|finished|pause|resume)\b/i;
  var STOP_G = /\b(?:stop|quiet|shush|hush|wait|hold on|pause|enough|cancel|shut up)\b/gi;
  var STOP_ONLY = /^(?:(?:please|just|ok|okay|no)[,\s]+)?(?:stop|quiet|shush|hush|wait|hold on|pause|enough|cancel|shut up|be quiet|stop talking)(?:[,\s]+(?:please|now|a (?:sec|second|minute)))?[.!]*$/i;
  // the last wake word in a line (a barge-in line starts with Luca's own echo, then "Luca, ...")
  var RE_ANY = new RegExp('(^|[\\s,.!?])((?:(?:hey|hi|ok|okay)[,\\s]+)?(?:' + W_CORE + '|lucas|lukas|luke(?:\\s+(?:a|ah|uh))?))(?=$|[\\s,.!?:;-])', 'gi');
  function lastWake(s) { var m, at = -1; RE_ANY.lastIndex = 0; while ((m = RE_ANY.exec(s))) { at = m.index + m[1].length; if (!m[0].length) RE_ANY.lastIndex++; } return at; }
  function stopsIn(s) { var out = {}, m; STOP_G.lastIndex = 0; while ((m = STOP_G.exec(String(s || '')))) out[m[0].toLowerCase()] = 1; return out; }
  function tidy(s) { return String(s || '').replace(/^[\s,.:;!?-]+/, '').replace(/[\s,;:-]+$/, '').replace(/\s+/g, ' ').trim(); }
  // spoken forms back to page words: "C.O.A." -> "COA", "G H K copper" -> "GHK-Cu", "N A D plus" -> "NAD+"
  function fromSpeech(s) {
    return String(s || '').replace(/\b((?:[A-Za-z]\.){2,})/g, function (m) { return m.replace(/\./g, ''); })
      .replace(/\b([A-Z])((?: [A-Z]\b){1,4})/g, function (m) { return m.replace(/ /g, ''); })
      .replace(/\bg\s?h\s?k[\s-]+(?:copper|cu)\b/gi, 'GHK-Cu').replace(/\bn\s?a\s?d\s?(?:plus|\+)/gi, 'NAD+');
  }
  function parseWake(text) {
    var s = String(text == null ? '' : text).replace(/\s+/g, ' ').trim(), m;
    if ((m = RE_START.exec(s))) return { wake: true, command: fromSpeech(tidy(s.slice(m[0].length))) };
    if ((m = RE_END.exec(s))) return { wake: true, command: fromSpeech(tidy(s.slice(0, m.index))) };
    if ((m = RE_MID.exec(s))) return { wake: true, command: fromSpeech(tidy(s.slice(0, m.index) + m[1] + ' ' + s.slice(m.index + m[0].length))) };
    return { wake: false, command: fromSpeech(tidy(s)) };
  }

  var rec = null, recMode = 'off', recState = 'idle', listenSeq = 0, recRestart = 0, onceTimer = 0, backoff = 300, netFails = 0;
  var fatal = null, pausedForSpeech = false, pausedHidden = false, guardText = '', guardOn = false, bargeOpt = null;
  var attentiveFlag = false, lastWakeAt = 0, heardThisSession = false;
  var recStartedAt = 0, seenFinal = {}, barge = null, bargeTimer = 0;
  function setState(state, extra) {
    if (state === recState && !extra) return;
    recState = state;
    var d = { state: state, mode: recMode }; if (extra) for (var k in extra) d[k] = extra[k];
    emit('listen:state', d);
  }
  function lucaOpen() { try { return !!(W.Luca && typeof W.Luca.isOpen === 'function' && W.Luca.isOpen()); } catch (e) { return false; } }
  function tourActive() { try { return !!(W.LucaTours && W.LucaTours.active); } catch (e) { return false; } }
  function isAttentive() { return attentiveFlag || lucaOpen(); }
  function audible() { return !!(cur && !cur.silent); }
  function useGuard() { return bargeOpt == null ? !MOBILE : !!bargeOpt; }

  function listen(o) {
    o = o || {};
    audioSession(false);   // the mic sets its own session
    var mode = o.mode === 'handsfree' ? 'handsfree' : 'once', sid = ++listenSeq;
    var handle = { mode: mode, stop: function () { if (sid === listenSeq && recMode !== 'off') stopListening(); } };
    if (!supported.stt) {
      later(function () { if (sid === listenSeq) { setState('error', { error: 'unsupported' }); setState('idle'); } });
      return handle;
    }
    if (cur) stopAll('barge-in');            // the visitor is about to talk: Luca stops
    killRec();
    clearTimeout(recRestart); clearTimeout(onceTimer);
    bargeOpt = o.bargeIn == null ? null : !!o.bargeIn;
    barge = null; clearTimeout(bargeTimer);
    recMode = mode; fatal = null; netFails = 0; backoff = 300; pausedForSpeech = false; guardOn = false; heardThisSession = false;
    emit('listen:state', { state: 'listening', mode: mode, starting: true }); recState = 'listening';
    startRec();
    return handle;
  }
  function stopListening() {
    var was = recMode;
    recMode = 'off'; clearTimeout(recRestart); clearTimeout(onceTimer); pausedForSpeech = false; guardOn = false;
    barge = null; clearTimeout(bargeTimer);
    killRec();
    if (was !== 'off' || recState !== 'idle') { recState = ''; setState('idle'); }
    if (queue.length && !cur) pump();         // speech held for push-to-talk can go now
  }
  function killRec() { var r = rec; rec = null; if (r) try { r.abort(); } catch (e) { /* already ended */ } }
  function startRec() {
    clearTimeout(recRestart);
    if (recMode === 'off' || rec || pausedHidden) return;
    if (audible() && recMode === 'handsfree' && !useGuard()) { pausedForSpeech = true; return; }
    var r;
    try { r = new Rec(); } catch (e) { return giveUp('unsupported'); }
    rec = r; guardOn = recMode === 'handsfree' && audible();
    try { r.lang = 'en-US'; r.interimResults = true; r.continuous = recMode === 'handsfree'; r.maxAlternatives = 3; } catch (e) { /* read-only props */ }
    r.onstart = function () { if (rec === r && !guardOn) setState('listening'); };
    r.onspeechstart = function () { if (rec === r && !guardOn && recMode === 'once') setState('hearing'); };
    r.onresult = function (e) { if (rec === r) onResult(e); };
    r.onerror = function (e) { if (rec === r) onError(e && e.error || 'error'); };
    r.onend = function () { if (rec === r) { rec = null; onEnd(); } };
    try { r.start(); } catch (e) { rec = null; return giveUp('start-failed'); }
    recStartedAt = now(); seenFinal = {};
    if (recMode === 'once') {
      clearTimeout(onceTimer);
      onceTimer = setTimeout(function () { if (rec === r && !heardThisSession) { try { r.stop(); } catch (x) { /* ignore */ } } }, 8000);
    }
  }
  function onResult(e) {
    var interim = '', finals = [], res = e && e.results ? e.results : [], i, j;
    for (i = e && e.resultIndex || 0; i < res.length; i++) {
      var r = res[i]; if (!r || !r[0]) continue;
      var t = String(r[0].transcript || '');
      if (r.isFinal) {
        if (seenFinal[i]) continue;              // Safari can send a finished result again: act on each one once
        seenFinal[i] = 1;
        // hands-free and not addressed: an alternative may carry the wake word the top guess lost
        if (recMode === 'handsfree' && !parseWake(t).wake) for (j = 1; j < r.length; j++) if (r[j] && parseWake(r[j].transcript).wake) { t = String(r[j].transcript); break; }
        finals.push(t);
      } else interim += t;
    }
    if (guardOn) return checkBarge(interim + ' ' + finals.join(' '), finals.length > 0);
    backoff = 300; netFails = 0;
    if (barge) interim = cutBarge(interim);     // this session still holds Luca's echo: keep the visitor's part
    var it = tidy(interim);
    if (it) {
      heardThisSession = true;
      // hands-free with Luca closed: the room's chatter stays private; only lines addressed to Luca show
      if (recMode === 'once' || isAttentive() || parseWake(it).wake || now() - lastWakeAt < config.wakeWindowMs) {
        setState('hearing'); emit('listen:interim', { text: it });
      }
    }
    for (i = 0; i < finals.length; i++) {
      heardThisSession = true;
      if (!barge) { handleFinal(finals[i]); continue; }
      var f = cutBarge(finals[i]); if (!tidy(f)) continue;   // only Luca's own words: wait for the visitor's
      endBarge(true);
      handleFinal(f, false, { bargeIn: true });
    }
    if (recMode === 'handsfree' && !it && recState === 'hearing') setState('listening');
  }
  function onError(err) {
    if (err === 'aborted') return;
    if (err === 'no-speech') { if (recMode === 'once') { setState('error', { error: 'no-speech' }); } return; }
    if (err === 'network' && recMode === 'handsfree' && ++netFails < 3) { backoff = Math.min(4000, backoff * 2); return; }
    fatal = err;
    setState('error', { error: err });
  }
  function onEnd() {
    clearTimeout(onceTimer);
    if (fatal) { fatal = null; recMode = 'off'; guardOn = false; recState = ''; setState('idle'); if (queue.length && !cur) pump(); return; }
    if (recMode === 'handsfree') {
      if (barge) endBarge(true);
      if (pausedForSpeech || pausedHidden) return;
      // a session that ran its course (Chrome ends quiet ones after ~8 s) restarts at once, so hands-free never goes deaf
      // in a quiet room; only sessions that die straight away (a broken mic, the service refusing) back off
      var ran = now() - recStartedAt, wait;
      if (guardOn) wait = 120;
      else if (heardThisSession || ran >= config.quietSessionMs) { wait = 250; backoff = 300; }
      else { wait = backoff; backoff = Math.min(4000, backoff * 1.6); }
      heardThisSession = false;
      recRestart = setTimeout(startRec, wait);
      return;
    }
    if (recMode === 'once') { recMode = 'off'; recState = ''; setState('idle'); if (queue.length && !cur) pump(); }
  }
  function giveUp(err) { recMode = 'off'; rec = null; setState('error', { error: err }); recState = ''; setState('idle'); }

  // a final utterance, real or simulated
  function handleFinal(text, sim, extra) {
    var t = tidy(text); if (!t) return null;
    var p = parseWake(t), n = now(), hands = recMode === 'handsfree';
    var counts = !hands || p.wake || isAttentive() || n - lastWakeAt < config.wakeWindowMs || (tourActive() && TOUR_WORDS.test(p.command));
    if (!counts) { emit('listen:ignored', { text: t }); return null; }
    if (audible()) stopAll('barge-in');
    lastWakeAt = p.wake && !p.command ? n : 0;    // a bare "Luca" opens the window; a command closes it
    var d = { text: t, wake: p.wake, command: p.command };
    if (sim) d.simulated = true;
    if (extra && extra.bargeIn) d.bargeIn = true;
    emit('listen:final', d);
    trace('hear', d);
    return d;
  }
  function simulate(text, o) {
    if (o && o.interim) { var it = tidy(text); if (it) emit('listen:interim', { text: it }); return null; }
    var d = handleFinal(text, true);
    if (recMode === 'once') stopListening();     // a real push-to-talk session ends with its final result
    return d;
  }

  // echo control: while Luca talks, hands-free never acts on what it hears
  function pauseForSpeech(job) {
    if (recMode !== 'handsfree') return;
    if (barge) endBarge(true);                   // he is talking again: the session goes back to guarding
    guardText = job.speech;
    if (useGuard()) { guardOn = true; if (!rec) startRec(); return; }
    pausedForSpeech = true; killRec();
  }
  function resumeAfterSpeech() {
    guardText = '';
    if (recMode !== 'handsfree') { guardOn = false; return; }
    var wasGuard = guardOn; guardOn = false;
    // the visitor cut in mid-sentence: keep this session, it holds the rest of what they are saying
    if (barge && rec) { clearTimeout(bargeTimer); bargeTimer = setTimeout(function () { endBarge(false); }, config.bargeMs); setState('hearing'); return; }
    barge = null;
    if (wasGuard) killRec();                     // drop a session full of Luca's own words, start clean
    if (pausedForSpeech || wasGuard || !rec) { pausedForSpeech = false; clearTimeout(recRestart); recRestart = setTimeout(startRec, 250); }
  }
  // barge-in that keeps the session: set before stopAll() so resumeAfterSpeech() keeps listening
  function startBarge(echo, byWake) { barge = { echo: echo || '' }; if (byWake) lastWakeAt = now(); }
  function endBarge(handled) {
    clearTimeout(bargeTimer);
    var was = barge; barge = null;
    // no line came within config.bargeMs: drop the echo-filled session and start clean
    if (was && !handled && rec && recMode === 'handsfree') { killRec(); clearTimeout(recRestart); recRestart = setTimeout(startRec, 250); setState('listening'); }
  }
  // from a barge-in session's text, the visitor's part: from the wake word on, or what follows Luca's echo
  function cutBarge(s) {
    s = String(s || ''); if (!barge) return s;
    var at = lastWake(s); if (at >= 0) return s.slice(at);
    var spoken = bag(barge.echo), w = s.split(/\s+/), k = 0;
    while (k < w.length) {
      var keys = Object.keys(bag(w[k])), echo = true;
      for (var i = 0; i < keys.length; i++) if (!spoken[keys[i]] && !/\d/.test(keys[i])) echo = false;
      if (!echo) break;
      k++;
    }
    return w.slice(k).join(' ');
  }
  function bag(s) {
    var out = {}, w = fromSpeech(String(s || '')).toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/);
    for (var i = 0; i < w.length; i++) if (w[i]) out[w[i]] = 1;
    return out;
  }
  // while Luca talks (desktop guard session): is the visitor cutting in? Only for his name, a stop word he did not say
  // himself, or (while his menu or panel is open) a line that is clearly not his own words. Room chatter with the menu
  // closed never cuts him off, the same rule hands-free uses for commands.
  function checkBarge(heard, isFinal) {
    var h = tidy(heard); if (!h || !audible()) return;
    var p = parseWake(h), mine = guardText, spoken = bag(mine), words = Object.keys(bag(h)).filter(function (w) { return !/\d/.test(w); });
    var wakeNew = p.wake && !parseWake(mine).wake;
    var mineStops = stopsIn(mine), newStops = Object.keys(stopsIn(h)).filter(function (w) { return !mineStops[w]; });
    var novel = words.filter(function (w) { return !spoken[w]; }).length;
    var offScript = isAttentive() && words.length >= 4 && novel / words.length > 0.6;
    if (!wakeNew && !newStops.length && !offScript) return;
    var d;
    if (wakeNew) {
      var cmd = parseWake(h.slice(Math.max(0, lastWake(h)))).command;
      if (isFinal || (cmd && STOP_ONLY.test(cmd))) {   // a whole line, or "Luca, stop": act on it now
        stopAll('barge-in');
        lastWakeAt = cmd ? 0 : now();
        d = { text: h, wake: true, command: cmd, bargeIn: true };
        emit('listen:final', d); trace('hear', d);
        return;
      }
      startBarge(mine, true); stopAll('barge-in');   // "Luca, take me..." mid-sentence: stop him, keep listening
      var it = tidy(cutBarge(h)); if (it) emit('listen:interim', { text: it });
      return;
    }
    if (newStops.length) {                             // "stop", "wait", "quiet"
      stopAll('barge-in');
      d = { text: h, wake: false, command: newStops[0], bargeIn: true };
      emit('listen:final', d); trace('hear', d);
      return;
    }
    if (isFinal) { var t = cutBargeOnce(h, mine); stopAll('barge-in'); if (t) handleFinal(t, false, { bargeIn: true }); return; }
    startBarge(mine, false); stopAll('barge-in');
  }
  function cutBargeOnce(s, echo) { var keep = barge; barge = { echo: echo }; var out = cutBarge(s); barge = keep; return out; }

  // ------------------------------------------------------------------ page lifecycle
  if (D && D.addEventListener) {
    D.addEventListener('visibilitychange', function () {
      if (D.visibilityState === 'hidden') { if (recMode === 'handsfree') { pausedHidden = true; if (barge) endBarge(true); killRec(); } }
      else if (pausedHidden) { pausedHidden = false; if (recMode === 'handsfree') { clearTimeout(recRestart); recRestart = setTimeout(startRec, 200); } }
    });
  }
  if (W.addEventListener) W.addEventListener('pagehide', function () { stopAll('stopped'); if (recMode !== 'off') stopListening(); });   // Chrome keeps talking across reloads otherwise

  if (synth) {
    refreshVoices();
    try { if (synth.addEventListener) synth.addEventListener('voiceschanged', refreshVoices); else if (!synth.onvoiceschanged) synth.onvoiceschanged = refreshVoices; } catch (e) { /* old engines */ }
    [250, 1000, 3000].forEach(function (ms) { setTimeout(function () { if (!voicesSeen) refreshVoices(); }, ms); });   // Safari fires voiceschanged late or never
  }

  // ------------------------------------------------------------------ public object
  var api = {
    version: VERSION, supported: supported, config: config,
    unlock: unlock, speak: speak, play: play, stop: stop, has: has, lineOf: lineOf, linesOf: linesOf, preload: preload, loadBank: loadBank, engine: engineInfo,
    voiceName: function (persona) { var p = pn(persona); return DEVICE_VOICE ? nameOf(voiceFor(p)) : bankVoice(p); },
    toSpeech: toSpeech, chunk: chunk, utterances: utterances, estimate: estimate, prosody: prosody,
    listen: listen, simulate: simulate, parseWake: parseWake, useClips: useClips,
    voices: function (persona) { var p = +persona === 2 ? 2 : 1, c = voiceFor(p); return rankVoices(voiceList, p).map(function (r) { return { name: r.name, lang: r.lang, score: r.score, local: r.local, chosen: r.voice === c }; }); },
    choose: choose, rankVoices: function (list, persona) { return rankVoices(list, +persona === 2 ? 2 : 1).map(function (r) { return { name: r.name, lang: r.lang, score: r.score, voice: r.voice }; }); },
    pickVoice: function (list, persona) { return pickVoice(list, +persona === 2 ? 2 : 1); },
    on: on, off: off
  };
  Object.defineProperty(api, 'enabled', {
    enumerable: true,
    get: function () { return enabledFlag; },
    set: function (v) { v = !!v; if (v === enabledFlag) return; enabledFlag = v; sset('localStorage', KEY, v ? 'on' : 'off'); if (!v) stopAll('off'); emit('voice:change', { enabled: v, unlocked: isUnlocked() }); }
  });
  Object.defineProperty(api, 'unlocked', { enumerable: true, get: isUnlocked });
  Object.defineProperty(api, 'bank', { enumerable: true, get: function () { return bankObj(); } });
  Object.defineProperty(api, 'missing', { enumerable: true, get: function () { return missing.slice(); } });
  Object.defineProperty(api, 'speaking', { enumerable: true, get: function () { return !!cur; } });
  Object.defineProperty(api, 'listening', { enumerable: true, get: function () { return recMode; } });
  Object.defineProperty(api, 'attentive', { enumerable: true, get: isAttentive, set: function (v) { attentiveFlag = !!v; if (!v) lastWakeAt = 0; } });
  W.LucaVoice = api;
})(typeof window !== 'undefined' ? window : this);
