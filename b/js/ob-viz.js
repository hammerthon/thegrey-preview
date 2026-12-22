/* Obsidian (option B) visual pieces: the dotted globe hero (heat glows + buyer -> vendor arcs), the flat heat map,
   six-axis score radar, sparklines and the acceptance seal. Pure canvas/SVG, no dependencies.
   Land dots come from ob-land.js (window.OB_LAND). Everything pauses off screen and respects reduced motion. */
(function () {
  'use strict';
  var OB = window.OB = window.OB || {};
  var viz = OB.viz = {};
  var TAU = Math.PI * 2, D2R = Math.PI / 180;
  var GOLD = [213, 190, 146], INK = [236, 233, 226];
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a < 0 ? 0 : a > 1 ? 1 : a).toFixed(3) + ')'; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function reduced() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }
  viz.reduced = reduced;

  /* ---------- land points (unit vectors + lat/lng) ---------- */
  var LAND = null;
  function land() {
    if (LAND) return LAND;
    var bin = atob(window.OB_LAND || ''), n = (bin.length / 4) | 0, xyz = new Float32Array(n * 3), ll = new Float32Array(n * 2);
    var dv = new DataView(new ArrayBuffer(4));
    for (var i = 0; i < n; i++) {
      for (var k = 0; k < 4; k++) dv.setUint8(k, bin.charCodeAt(i * 4 + k));
      var la = dv.getInt16(0, true) / 100, lo = dv.getInt16(2, true) / 100;
      ll[i * 2] = la; ll[i * 2 + 1] = lo;
      var a = la * D2R, b = lo * D2R;
      xyz[i * 3] = Math.cos(a) * Math.sin(b); xyz[i * 3 + 1] = Math.sin(a); xyz[i * 3 + 2] = Math.cos(a) * Math.cos(b);
    }
    LAND = { n: n, xyz: xyz, ll: ll };
    return LAND;
  }
  function vec(lat, lng) { var a = lat * D2R, b = lng * D2R; return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]; }
  function slerp(p, q, t) {
    var d = clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1), w = Math.acos(d);
    if (w < 1e-4) return p.slice();
    var s = Math.sin(w), a = Math.sin((1 - t) * w) / s, b = Math.sin(t * w) / s;
    return [p[0] * a + q[0] * b, p[1] * a + q[1] * b, p[2] * a + q[2] * b];
  }

  /* ---------- the globe ----------
     viz.globe(canvas, {heat:[{country,lat,lng,activity}], hubs:[{country,lat,lng,vendors:[names]}], onArc(fn), tip(el), onDraw()})
     returns {destroy, spawn, focus(i, ms), pos(i)}
     focus(i) turns heat point i to face the viewer, shows its tooltip and holds the spin for ms (default 6s); focus(-1) lets go.
     pos(i) -> {x, y, front} in CSS px inside the canvas's parent (for hot spots that ride on the globe). */
  viz.globe = function (cv, opt) {
    opt = opt || {};
    var ctx = cv.getContext('2d'), L = land(), still = reduced();
    var heat = (opt.heat || []).map(function (h) { return { h: h, v: vec(h.lat, h.lng), x: 0, y: 0, z: 0 }; });
    var hubs = (opt.hubs || []).map(function (h) { return { h: h, v: vec(h.lat, h.lng) }; });
    var W = 1, H = 1, dpr = 1, R = 1, cx = 0, cy = 0, raf = 0, last = 0, onScreen = true, dead = false;
    var rot = -1.75, tilt = -0.38, vel = 0, drag = null, idleAt = -1e9, ptr = null, hover = -1;
    var arcs = [], nextArc = 600, seq = 0, aim = null, offX = 0, offY = 0;
    var tip = opt.tip || null;
    function size() {
      var r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr)); cv.width = W; cv.height = H;
      var pr = cv.parentNode && cv.parentNode.getBoundingClientRect ? cv.parentNode.getBoundingClientRect() : r;
      offX = r.left - pr.left; offY = r.top - pr.top;
    }
    function wrap(d) { return ((d + Math.PI) % TAU + TAU) % TAU - Math.PI; }
    function proj(v, alt) {   // -> [x, y, z, visible]
      var cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
      var x1 = v[0] * cr + v[2] * sr, z1 = -v[0] * sr + v[2] * cr;
      var y2 = v[1] * ct - z1 * st, z2 = v[1] * st + z1 * ct;
      var k = alt || 1, X = cx + x1 * R * k, Y = cy - y2 * R * k;
      var dd = Math.sqrt((X - cx) * (X - cx) + (Y - cy) * (Y - cy));
      return [X, Y, z2, z2 > 0 || dd > R * 1.002];
    }
    function pickWeighted(list, w) { var t = 0, i; for (i = 0; i < list.length; i++) t += w(list[i]); var r = Math.random() * t; for (i = 0; i < list.length; i++) { r -= w(list[i]); if (r <= 0) return list[i]; } return list[list.length - 1]; }
    function spawn(from, to) {
      if (!heat.length || !hubs.length) return null;
      var a = from || pickWeighted(heat, function (x) { return 0.15 + x.h.activity; });
      var b = to || pickWeighted(hubs, function (x) { return x.h.vendors.length; });
      if (a.h.country === b.h.country && hubs.length > 1 && !to) b = hubs[(hubs.indexOf(b) + 1) % hubs.length];
      var ang = Math.acos(clamp(a.v[0] * b.v[0] + a.v[1] * b.v[1] + a.v[2] * b.v[2], -1, 1));
      // lift scales with distance but is capped so the apex stays inside the round canvas (B-04)
      var arc = { a: a.v, b: b.v, from: a.h, to: b.h, t: 0, dur: 1500 + ang * 700, alt: 0.04 + Math.min(ang, 1.7) * 0.085, id: ++seq, landed: false, fade: 1 };
      arcs.push(arc); if (arcs.length > 14) arcs.shift();
      if (opt.onArc) { try { opt.onArc(arc); } catch (e) { console.error(e); } }
      return arc;
    }
    var edgeR = 1, edgeW = 1;
    function edge(x, y) {   // 1 well inside the round canvas, easing to 0 just before its clipped rim
      var d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      return clamp((edgeR - d) / edgeW, 0, 1);
    }
    function draw(t) {
      R = Math.min(W, H) * 0.43; cx = W / 2; cy = H / 2;
      edgeR = Math.min(W, H) / 2 - 6 * dpr; edgeW = 44 * dpr;
      ctx.clearRect(0, 0, W, H);
      // atmosphere (ends exactly at the canvas rim)
      var ga = Math.min(W, H) / 2 - dpr;
      var g = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, ga);
      g.addColorStop(0, rgba(GOLD, 0.10)); g.addColorStop(0.45, rgba(GOLD, 0.035)); g.addColorStop(1, rgba(GOLD, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, ga, 0, TAU); ctx.fill();
      // sphere body
      var sp = ctx.createRadialGradient(cx - R * 0.42, cy - R * 0.5, R * 0.05, cx, cy, R);
      sp.addColorStop(0, '#1d1d22'); sp.addColorStop(0.55, '#111114'); sp.addColorStop(1, '#09090a');
      ctx.fillStyle = sp; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
      // rim light
      var rim = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      rim.addColorStop(0, 'rgba(236,233,226,.22)'); rim.addColorStop(0.5, 'rgba(236,233,226,.04)'); rim.addColorStop(1, rgba(GOLD, 0.18));
      ctx.strokeStyle = rim; ctx.lineWidth = Math.max(1, dpr); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
      // graticule (faint latitude rings)
      ctx.strokeStyle = 'rgba(236,233,226,.035)'; ctx.lineWidth = 1;
      for (var la = -60; la <= 60; la += 30) {
        ctx.beginPath(); var first = true;
        for (var lo = -180; lo <= 180; lo += 6) {
          var p = proj(vec(la, lo)); if (p[2] < 0) { first = true; continue; }
          if (first) { ctx.moveTo(p[0], p[1]); first = false; } else ctx.lineTo(p[0], p[1]);
        }
        ctx.stroke();
      }
      // land dots
      var cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt), base = Math.max(1.1, R / 150), P = L.xyz;
      for (var i = 0; i < L.n; i++) {
        var x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        var x1 = x * cr + z * sr, z1 = -x * sr + z * cr, y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;
        if (z2 < -0.05) continue;
        var a = z2 >= 0 ? 0.16 + 0.62 * z2 : 0.05;
        var s = base * (z2 >= 0 ? 0.7 + 0.5 * z2 : 0.6);
        ctx.fillStyle = 'rgba(236,233,226,' + a.toFixed(3) + ')';
        ctx.fillRect(cx + x1 * R - s / 2, cy - y2 * R - s / 2, s, s);
      }
      // heat glows
      for (var h = 0; h < heat.length; h++) {
        var q = heat[h], pp = proj(q.v); q.x = pp[0]; q.y = pp[1]; q.z = pp[2];
        if (pp[2] < 0.02) continue;
        var f = clamp((pp[2] - 0.02) / 0.25, 0, 1), act = q.h.activity, gr = base * (9 + 26 * act) * (h === hover ? 1.15 : 1);
        var hg = ctx.createRadialGradient(pp[0], pp[1], 0, pp[0], pp[1], gr);
        hg.addColorStop(0, rgba(GOLD, (0.38 + 0.4 * act) * f)); hg.addColorStop(0.4, rgba(GOLD, 0.12 * f)); hg.addColorStop(1, rgba(GOLD, 0));
        ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(pp[0], pp[1], gr, 0, TAU); ctx.fill();
        if (!still) {
          var u = ((t / 2600) + h * 0.23) % 1;
          ctx.strokeStyle = rgba(GOLD, (1 - u) * 0.5 * f * (0.4 + act)); ctx.lineWidth = Math.max(1, dpr * 0.8);
          ctx.beginPath(); ctx.arc(pp[0], pp[1], base * (2 + 10 * u * (0.6 + act)), 0, TAU); ctx.stroke();
        }
        ctx.fillStyle = rgba([255, 244, 220], f); ctx.beginPath(); ctx.arc(pp[0], pp[1], base * (1.1 + act * 0.9), 0, TAU); ctx.fill();
      }
      // arcs
      for (var j = 0; j < arcs.length; j++) drawArc(arcs[j], base);
      // hub markers (vendor regions) as small diamonds
      for (var k2 = 0; k2 < hubs.length; k2++) {
        var hp = proj(hubs[k2].v); if (hp[2] < 0.05) continue;
        var fz = clamp(hp[2] / 0.3, 0, 1), d = base * 2.2;
        ctx.strokeStyle = rgba(INK, 0.55 * fz); ctx.lineWidth = Math.max(1, dpr * 0.8);
        ctx.beginPath(); ctx.moveTo(hp[0], hp[1] - d); ctx.lineTo(hp[0] + d, hp[1]); ctx.lineTo(hp[0], hp[1] + d); ctx.lineTo(hp[0] - d, hp[1]); ctx.closePath(); ctx.stroke();
      }
      // orbit ring
      ctx.strokeStyle = 'rgba(236,233,226,.06)'; ctx.lineWidth = Math.max(1, dpr * 0.8);
      ctx.beginPath(); ctx.ellipse(cx, cy, R * 1.12, R * 0.28, -0.32, 0, TAU); ctx.stroke();
      if (tip) placeTip();
      if (opt.onDraw) { try { opt.onDraw(); } catch (e) { /* a hot spot must never stop the globe */ } }
    }
    function drawArc(arc, base) {
      var head = still ? 1 : clamp(arc.t / arc.dur, 0, 1), tail = still ? 0 : clamp((arc.t - arc.dur * 0.55) / arc.dur, 0, 1);
      var e = function (u) { return 1 - Math.pow(1 - u, 2.2); };
      var h0 = e(tail), h1 = e(head), N = 48, prev = null;
      ctx.lineCap = 'round';
      for (var i = 0; i <= N; i++) {
        var u = h0 + (h1 - h0) * (i / N), v = slerp(arc.a, arc.b, u), alt = 1 + arc.alt * Math.sin(Math.PI * u);
        var p = proj(v, alt);
        if (prev && p[3] && prev[3]) {
          var k = i / N, a = (still ? 0.55 : (0.1 + 0.9 * k)) * arc.fade * edge(p[0], p[1]);
          ctx.strokeStyle = rgba(GOLD, a * 0.9); ctx.lineWidth = Math.max(1, dpr * (0.6 + 1.1 * k));
          ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
        }
        prev = p;
      }
      if (!still && head < 1 && prev && prev[3]) {   // comet head
        var hg = ctx.createRadialGradient(prev[0], prev[1], 0, prev[0], prev[1], base * 6);
        hg.addColorStop(0, rgba([255, 246, 226], 0.95 * arc.fade * edge(prev[0], prev[1]))); hg.addColorStop(1, rgba(GOLD, 0));
        ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(prev[0], prev[1], base * 6, 0, TAU); ctx.fill();
      }
      if (head >= 1) {   // landing ripple at the vendor
        var lp = proj(arc.b); if (lp[2] > 0) {
          var lu = still ? 0.6 : clamp((arc.t - arc.dur) / 900, 0, 1);
          ctx.strokeStyle = rgba(GOLD, (1 - lu) * 0.9 * arc.fade); ctx.lineWidth = Math.max(1, dpr);
          ctx.beginPath(); ctx.arc(lp[0], lp[1], base * (2 + 9 * lu), 0, TAU); ctx.stroke();
        }
      }
    }
    function step(dt) {
      var now = performance.now();
      if (aim && !drag) {   // a focused country glides to the front and holds there
        var k = 1 - Math.exp(-dt / 260);
        rot += wrap(aim.rot - rot) * k; tilt += (aim.tilt - tilt) * k; vel = 0; idleAt = now;
      } else if (!drag) {
        if (vel) { rot += vel * dt; vel *= Math.exp(-dt / 700); if (Math.abs(vel) < 1e-6) vel = 0; }
        if (hover >= 0) idleAt = now;   // hold the spin while a country's tooltip is being read
        if (!still && now - idleAt > 1800) rot += dt * 0.00009;
        tilt += (-0.38 - tilt) * (1 - Math.exp(-dt / 2200));
      }
      if (still) return;
      nextArc -= dt;
      if (nextArc <= 0) { spawn(); nextArc = 950 + Math.random() * 900; }
      for (var i = arcs.length - 1; i >= 0; i--) {
        var a = arcs[i]; a.t += dt;
        if (a.t > a.dur * 1.55 + 400) { a.fade -= dt / 500; if (a.fade <= 0) arcs.splice(i, 1); }
      }
    }
    function tick(t) {
      raf = 0; if (dead || !onScreen || document.hidden) { last = 0; return; }
      var dt = last ? Math.min(64, t - last) : 16; last = t;
      step(dt); draw(t);
      if (!still || drag) raf = requestAnimationFrame(tick);
    }
    function go() { if (!raf && !dead && onScreen && !document.hidden) raf = requestAnimationFrame(tick); }
    // hover tooltips on heat points
    function hit(x, y) {
      var best = -1, bd = 18 * dpr;
      for (var i = 0; i < heat.length; i++) { var q = heat[i]; if (q.z < 0.1) continue; var d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = i; } }
      return best;
    }
    var tipFor = -1, tipW = 0;
    function placeTip() {
      if (hover < 0 || !heat[hover] || heat[hover].z < 0.1) { tip.classList.remove('is-on'); tipFor = -1; return; }
      var q = heat[hover], r = cv.getBoundingClientRect(), pr = tip.offsetParent ? tip.offsetParent.getBoundingClientRect() : r;
      if (tipFor !== hover) {   // new country: new text, measured once
        tip.innerHTML = '<b>' + OB.esc(q.h.country) + '</b><span>Activity ' + Math.round(q.h.activity * 100) + ' · ' + q.h.bids_won + ' bids won</span>';
        tipFor = hover; tipW = tip.offsetWidth;
      }
      /* keep the tooltip on screen: on phones the globe is wider than the viewport */
      var vw = document.documentElement.clientWidth || window.innerWidth, x = r.left + q.x / dpr, half = tipW / 2 + 8;
      x = Math.max(half, Math.min(vw - half, x)) - pr.left;
      tip.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(r.top - pr.top + q.y / dpr - 14) + 'px) translate(-50%,-100%)';
      tip.classList.add('is-on');
    }
    function loc(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr }; }
    function onDown(e) {
      if (e.button > 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false }; vel = 0;
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      go();
    }
    function onMove(e) {
      if (!drag) { if (e.pointerType === 'mouse') { var p = loc(e), h = hit(p.x, p.y); if (h !== hover) { hover = h; cv.style.cursor = h >= 0 ? 'pointer' : ''; if (still) draw(performance.now()); else go(); } } return; }
      if (e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      drag.moved = true; cv.classList.add('is-grab'); if (aim) release();
      var rr = Math.max(60, R / dpr), now = performance.now();
      rot += dx / rr; tilt = clamp(tilt + dy / rr * 0.5, -0.8, 0.4);
      vel = (dx / rr) / Math.max(8, now - drag.t) * 0.7; drag.x = e.clientX; drag.y = e.clientY; drag.t = now; idleAt = now;
      if (still) draw(performance.now()); else go();
    }
    function onUp(e) {
      if (!drag) return; var d = drag; drag = null; cv.classList.remove('is-grab'); idleAt = performance.now(); if (still || performance.now() - d.t > 90) vel = 0; vel = clamp(vel, -0.004, 0.004);
      if (!d.moved && e && e.type === 'pointerup' && e.pointerType && e.pointerType !== 'mouse') {   // phones: a tap on a glow shows that country
        var p = loc(e), h = hit(p.x, p.y);
        if (h >= 0 && !(aim && aim.i === h)) focusOn(h, 5000); else release();
      }
      go();
    }
    function onLeave() { if (hover >= 0 && !(aim && aim.i === hover)) { hover = -1; if (still) draw(performance.now()); } }
    var aimT = 0;
    function focusOn(i, ms) {
      if (!heat[i]) { release(); return; }
      var h = heat[i].h;
      aim = { i: i, rot: -h.lng * D2R, tilt: clamp(h.lat * D2R * 0.85, -0.8, 0.4) };
      hover = i; vel = 0; clearTimeout(aimT); aimT = setTimeout(release, ms || 6000);
      if (still) { rot = aim.rot; tilt = aim.tilt; draw(performance.now()); } else go();
    }
    function release() {
      clearTimeout(aimT); if (!aim) return;
      var i = aim.i; aim = null; if (hover === i) hover = -1;
      if (still) draw(performance.now()); else go();
    }
    function onKey(e) {
      var s = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!s) return;
      e.preventDefault(); idleAt = performance.now(); rot += s * 0.22; if (still) draw(performance.now()); else go();
    }
    function onResize() { size(); draw(performance.now()); }
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp); cv.addEventListener('pointerleave', onLeave);
    cv.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { onScreen = es[es.length - 1].isIntersecting; if (onScreen) go(); }) : null;
    if (io) io.observe(cv);
    function vis() { if (!document.hidden) go(); }
    document.addEventListener('visibilitychange', vis);
    size();
    if (still) { // a composed still frame: a few arcs drawn whole
      size(); R = Math.min(W, H) * 0.44; cx = W / 2; cy = H / 2;
      var front = function (x) { return proj(x.v)[2] > 0.25; }, hf = heat.filter(front), bf = hubs.filter(front);
      for (var i = 0; i < 6 && hf.length && bf.length; i++) { var fa = hf[i % hf.length], fb = bf[(i * 3 + 1) % bf.length]; if (fa.h.country !== fb.h.country) spawn(fa, fb); }
    }
    draw(performance.now()); go();
    return {
      focus: function (i, ms) { if (i == null || i < 0) release(); else focusOn(i, ms); },
      pos: function (i) { var q = heat[i]; return q ? { x: offX + q.x / dpr, y: offY + q.y / dpr, front: q.z > 0.15, cx: offX + W / 2 / dpr, cy: offY + H / 2 / dpr } : null; },
      spawn: function (fromCountry, toCountry) {
        var a = heat.filter(function (x) { return x.h.country === fromCountry; })[0], b = hubs.filter(function (x) { return x.h.country === toCountry; })[0];
        var arc = spawn(a, b); if (still) draw(performance.now()); return arc;
      },
      destroy: function () {
        dead = true; if (raf) cancelAnimationFrame(raf); clearTimeout(aimT);
        window.removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', vis); if (io) io.disconnect();
      }
    };
  };

  /* ---------- flat heat map (intelligence) ----------
     viz.heatmap(canvas, {heat, onHover(i|-1, x, y), keep: el}) -> {destroy, focus(i), lit(), at(i) -> {x, y} as fractions}
     Mouse: hover shows a country. Touch: a tap pins that country's tooltip until the next tap on the map, a tap on the same
     country, or a tap outside the map and `keep` (the country list). focus(i) lights one country (list hover, Luca's
     spotlight); it stays lit as the resting state when the pointer leaves. */
  viz.heatmap = function (cv, opt) {
    var ctx = cv.getContext('2d'), L = land(), still = reduced(), heat = opt.heat || [];
    var W = 1, H = 1, dpr = 1, raf = 0, onScreen = true, dead = false, hover = -1, focusI = -1, pts = [], pinned = false, ptype = 'mouse';
    var LAT0 = 80, LAT1 = -58;
    function size() { var r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.width = Math.max(1, Math.round(r.width * dpr)); H = cv.height = Math.max(1, Math.round(r.height * dpr)); }
    function xy(la, lo) { return [(lo + 180) / 360 * W, (LAT0 - la) / (LAT0 - LAT1) * H]; }
    var dotsCanvas = null;
    function bake() {   // land dots never change, so draw them once to an offscreen canvas
      dotsCanvas = document.createElement('canvas'); dotsCanvas.width = W; dotsCanvas.height = H;
      var c2 = dotsCanvas.getContext('2d'), s = Math.max(1.2, W / 520);
      for (var i = 0; i < L.n; i++) {
        var la = L.ll[i * 2], lo = L.ll[i * 2 + 1]; if (la < LAT1) continue;
        var q = xy(la, lo); c2.fillStyle = 'rgba(236,233,226,.22)'; c2.fillRect(q[0] - s / 2, q[1] - s / 2, s, s);
      }
    }
    function draw(t) {
      ctx.clearRect(0, 0, W, H);
      if (dotsCanvas) ctx.drawImage(dotsCanvas, 0, 0);
      var s = Math.max(1.2, W / 520);
      pts = heat.map(function (h, i) {
        var q = xy(h.lat, h.lng), act = h.activity, on = i === hover || i === focusI, gr = s * (10 + 34 * act) * (on ? 1.25 : 1);
        var g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], gr);
        g.addColorStop(0, rgba(GOLD, 0.25 + 0.5 * act + (on ? 0.15 : 0))); g.addColorStop(0.45, rgba(GOLD, 0.1 + 0.1 * act)); g.addColorStop(1, rgba(GOLD, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], gr, 0, TAU); ctx.fill();
        if (!still) {
          var u = ((t / 3000) + i * 0.17) % 1;
          ctx.strokeStyle = rgba(GOLD, (1 - u) * 0.45 * (0.3 + act)); ctx.lineWidth = Math.max(1, dpr * 0.8);
          ctx.beginPath(); ctx.arc(q[0], q[1], s * (2 + 12 * u * (0.5 + act)), 0, TAU); ctx.stroke();
        }
        ctx.fillStyle = on ? '#fff6e2' : rgba([255, 244, 220], 0.9); ctx.beginPath(); ctx.arc(q[0], q[1], s * (1.2 + act), 0, TAU); ctx.fill();
        if (on) { ctx.strokeStyle = rgba(GOLD, 0.9); ctx.lineWidth = Math.max(1, dpr); ctx.beginPath(); ctx.arc(q[0], q[1], s * (4 + act * 3), 0, TAU); ctx.stroke(); }
        return { x: q[0], y: q[1] };
      });
    }
    function tick(t) { raf = 0; if (dead || !onScreen || document.hidden) return; draw(t); if (!still) raf = requestAnimationFrame(tick); }
    function go() { if (!raf && !dead && onScreen) raf = requestAnimationFrame(tick); }
    function hit(e) {
      var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * dpr, y = (e.clientY - r.top) * dpr, best = -1, bd = 22 * dpr;
      pts.forEach(function (p, i) { var d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = i; } });
      return best;
    }
    function report(i) { if (opt.onHover) { var p = pts[i]; opt.onHover(i, p ? p.x / dpr : 0, p ? p.y / dpr : 0); } }
    function rest() { report(focusI >= 0 ? focusI : -1); }
    function onDown(e) { ptype = e.pointerType || 'mouse'; }
    function onMove(e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;   // a finger sliding over the map is a scroll, not a hover
      var i = hit(e); if (i === hover) return;
      hover = i; pinned = false; cv.style.cursor = i >= 0 ? 'pointer' : '';
      if (i >= 0) report(i); else rest();
      if (still) draw(0);
    }
    function onLeave() { if (pinned || hover < 0) return; hover = -1; rest(); if (still) draw(0); }
    function onClick(e) {
      var i = hit(e), touch = ptype !== 'mouse';
      if (touch && pinned && i === hover) i = -1;   // tap the lit country again to put it away
      hover = i; pinned = touch && i >= 0;
      if (i >= 0) { focusI = -1; report(i); } else rest();
      if (still) draw(0);
    }
    function onDocDown(e) {   // touch: a tap anywhere else puts the pinned tooltip away
      if (!pinned || e.target === cv || (opt.keep && opt.keep.contains(e.target))) return;
      pinned = false; hover = -1; rest(); if (still) draw(0);
    }
    function onResize() { size(); bake(); draw(performance.now()); }
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerleave', onLeave); cv.addEventListener('click', onClick);
    document.addEventListener('pointerdown', onDocDown, true);
    window.addEventListener('resize', onResize);
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { onScreen = es[es.length - 1].isIntersecting; if (onScreen) go(); }) : null;
    if (io) io.observe(cv);
    size(); bake(); draw(performance.now()); go();
    return {
      focus: function (i) { focusI = i == null ? -1 : i; hover = -1; pinned = false; report(focusI); if (still) draw(0); },
      lit: function () { return hover >= 0 ? hover : focusI; },
      at: function (i) { var h = heat[i]; return h ? { x: (h.lng + 180) / 360, y: (LAT0 - h.lat) / (LAT0 - LAT1) } : { x: 0.5, y: 0.5 }; },   // fractions of the map box
      destroy: function () { dead = true; if (raf) cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); document.removeEventListener('pointerdown', onDocDown, true); if (io) io.disconnect(); }
    };
  };

  /* ---------- radar (six axes, 0-10) ---------- */
  viz.radar = function (dims, o) {
    o = o || {};
    var S = o.size || 260, c = S / 2, r = S / 2 - (o.labels ? 54 : 6), n = dims.length, id = 'rg' + Math.random().toString(36).slice(2, 8);
    function pt(i, v) { var a = -Math.PI / 2 + i * TAU / n, k = r * v / 10; return [c + Math.cos(a) * k, c + Math.sin(a) * k]; }
    var rings = '', axes = '', labels = '';
    [2, 4, 6, 8, 10].forEach(function (lv) {
      var p = dims.map(function (_, i) { return pt(i, lv).map(function (x) { return x.toFixed(1); }).join(','); }).join(' ');
      rings += '<polygon points="' + p + '" class="rd-ring' + (lv === 10 ? ' rd-ring--out' : '') + '"/>';
    });
    dims.forEach(function (d, i) {
      var e = pt(i, 10); axes += '<line x1="' + c + '" y1="' + c + '" x2="' + e[0].toFixed(1) + '" y2="' + e[1].toFixed(1) + '" class="rd-axis"/>';
      if (o.labels) {
        var lp = pt(i, 10 + (o.labelGap || 2.1)), anchor = Math.abs(lp[0] - c) < 6 ? 'middle' : lp[0] > c ? 'start' : 'end';
        var dy = lp[1] < c - r * 0.5 ? -4 : lp[1] > c + r * 0.5 ? 12 : 4;
        labels += '<text x="' + lp[0].toFixed(1) + '" y="' + (lp[1] + dy).toFixed(1) + '" text-anchor="' + anchor + '" class="rd-lbl">' + OB.esc(o.short ? d.short || d.label : d.label) +
          (o.values ? '<tspan class="rd-val" x="' + lp[0].toFixed(1) + '" dy="14">' + Number(d.value).toFixed(1) + '</tspan>' : '') + '</text>';
      }
    });
    var poly = dims.map(function (d, i) { return pt(i, clamp(d.value, 0, 10)).map(function (x) { return x.toFixed(1); }).join(','); }).join(' ');
    var dots = o.dots === false ? '' : dims.map(function (d, i) { var p = pt(i, clamp(d.value, 0, 10)); return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (S > 200 ? 3 : 1.8) + '" class="rd-dot"/>'; }).join('');
    var title = o.title || ('Score breakdown: ' + dims.map(function (d) { return d.label + ' ' + Number(d.value).toFixed(1); }).join(', '));
    return '<svg class="ob-radar' + (o.cls ? ' ' + o.cls : '') + '" viewBox="0 0 ' + S + ' ' + S + '" width="' + S + '" height="' + S + '" role="img" aria-label="' + OB.esc(title) + '">' +
      '<defs><radialGradient id="' + id + '" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#D5BE92" stop-opacity=".05"/><stop offset="1" stop-color="#D5BE92" stop-opacity=".34"/></radialGradient></defs>' +
      rings + axes + '<g class="rd-shape" style="transform-origin:' + c + 'px ' + c + 'px"><polygon points="' + poly + '" class="rd-poly" fill="url(#' + id + ')"/>' + dots + '</g>' + labels + '</svg>';
  };

  /* ---------- sparkline ---------- */
  viz.spark = function (series, o) {
    o = o || {};
    var w = o.w || 96, h = o.h || 28, p = 2, mn = Math.min.apply(null, series), mx = Math.max.apply(null, series), rg = mx - mn || 1;
    var pts = series.map(function (v, i) { return [p + i * (w - 2 * p) / (series.length - 1), h - p - (v - mn) / rg * (h - 2 * p)]; });
    var d = pts.map(function (q, i) { return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('');
    var area = d + 'L' + (w - p) + ' ' + h + 'L' + p + ' ' + h + 'Z', last = pts[pts.length - 1], up = series[series.length - 1] <= series[0];
    var id = 'sg' + Math.random().toString(36).slice(2, 8);
    return '<svg class="ob-spark' + (o.cls ? ' ' + o.cls : '') + '" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D5BE92" stop-opacity=".22"/><stop offset="1" stop-color="#D5BE92" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + area + '" fill="url(#' + id + ')"/><path d="' + d + '" class="sp-line' + (up ? '' : ' sp-line--dn') + '"/>' +
      '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2" class="sp-dot"/></svg>';
  };

  /* ---------- the acceptance seal ---------- */
  viz.seal = function (label, sub) {
    var id = 'sl' + Math.random().toString(36).slice(2, 8), teeth = '', N = 48, i;
    for (i = 0; i < N; i++) {
      var a0 = i * TAU / N, a1 = (i + 0.5) * TAU / N, r0 = 96, r1 = 90;
      teeth += (i ? 'L' : 'M') + (100 + Math.cos(a0) * r0).toFixed(1) + ' ' + (100 + Math.sin(a0) * r0).toFixed(1) + 'L' + (100 + Math.cos(a1) * r1).toFixed(1) + ' ' + (100 + Math.sin(a1) * r1).toFixed(1);
    }
    return '<svg class="ob-seal" viewBox="0 0 200 200" width="200" height="200" role="img" aria-label="' + OB.esc(label + (sub ? ', ' + sub : '')) + '">' +
      '<defs><radialGradient id="' + id + 'g" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#F3E6C8"/><stop offset=".45" stop-color="#D5BE92"/><stop offset="1" stop-color="#8E7748"/></radialGradient>' +
      '<path id="' + id + 'p" d="M100 100 m-66 0 a66 66 0 1 1 132 0 a66 66 0 1 1 -132 0"/></defs>' +
      '<path d="' + teeth + 'Z" fill="url(#' + id + 'g)"/>' +
      '<circle cx="100" cy="100" r="80" fill="none" stroke="rgba(20,16,8,.35)" stroke-width="1"/>' +
      '<circle cx="100" cy="100" r="50" fill="none" stroke="rgba(20,16,8,.35)" stroke-width="1"/>' +
      '<text class="sl-ring" fill="#2a2210"><textPath href="#' + id + 'p" startOffset="0">' + OB.esc((label + ' · ' + (sub || '') + ' · ').toUpperCase()) + OB.esc((label + ' · ' + (sub || '') + ' · ').toUpperCase()) + '</textPath></text>' +
      '<text x="100" y="114" text-anchor="middle" class="sl-g" fill="#2a2210">G</text></svg>';
  };
})();
