/* Luca 1 · "Concierge" — animation engine (window.LucaOneEngine).
   new Actor(svgEl, {scale}) drives one LucaOneArt rig. It knows nothing about the page: the host tells it where the
   floor is, moves its element to actor.x / actor.y (feet, viewport px) and calls actor.tick(dt) once per frame.

   Walk/run: world-locked feet. Each foot is pinned to the ground (heel strike -> flat -> toe-off around the ball)
   while the body moves, so nothing slides; the swing foot travels to the next landing spot. Cadence and stride come
   from the speed (stride = speed x stance fraction x period), the hip height is solved from leg reach (it dips at
   contact and rises at passing), arms counter-swing, the bag hangs from the hand like a pendulum. */
(function () {
  'use strict';
  var W = window, A = W.LucaOneArt;
  if (!A || W.LucaOneEngine) return;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { t = clamp(t, 0, 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function approach(v, t, d) { return v < t ? Math.min(t, v + d) : Math.max(t, v - d); }
  var TAU = Math.PI * 2, RAD = Math.PI / 180;

  // exact critically damped spring
  function Spring(v, k) { this.v = v; this.t = v; this.vel = 0; this.k = k || 14; }
  Spring.prototype.step = function (dt) {
    var k = this.k, x0 = this.v - this.t, v0 = this.vel, e = Math.exp(-k * dt);
    this.v = this.t + (x0 + (v0 + k * x0) * dt) * e; this.vel = (v0 - (v0 + k * x0) * k * dt) * e; return this.v;
  };
  // underdamped oscillator (dangling legs, bag swing)
  function Osc(w, z) { this.x = 0; this.v = 0; this.w = w; this.z = z; }
  Osc.prototype.step = function (dt, target, push) {
    var n = Math.max(1, Math.ceil(dt / .008)), h = dt / n;
    for (var i = 0; i < n; i++) { var a = -this.w * this.w * (this.x - target) - 2 * this.z * this.w * this.v + (push || 0); this.v += a * h; this.x += this.v * h; }
    return this.x;
  };

  // ---------------- gait (side view, facing +x, viewBox units) ----------------
  var L1 = 43, L2 = 41, LMAX = (L1 + L2) * .985, HIP0 = 222, ANK0 = 306, GROUND = 313;
  var BALL = [14, 7], HEEL = [-8, 7];
  function rx(p, r) { var c = Math.cos(r * RAD), s = Math.sin(r * RAD); return p[0] * c - p[1] * s; }
  function ry(p, r) { var c = Math.cos(r * RAD), s = Math.sin(r * RAD); return p[0] * s + p[1] * c; }

  function gaitParams(v) {
    v = Math.abs(v);
    var run = clamp((v - 220) / 380, 0, 1);
    var beta = lerp(.6, .36, run);
    var T = lerp(clamp(1 - v / 160 * .32, .62, 1), .4, run);
    var S = v * beta * T, SMAX = lerp(64, 104, run);
    if (S > SMAX) { S = SMAX; T = S / (v * beta); }
    return { beta: beta, T: T, S: S, run: run };
  }

  function Gait() { this.reset(); }
  Gait.prototype.reset = function () {
    this.phase = .12; this.bodyW = 0; this.run = 0; this.amp = 0;
    this.hip = new Spring(HIP0 + 2, 26);
    this.legs = [this.leg(0, 4), this.leg(.5, -4)];
  };
  Gait.prototype.leg = function (off, x) { return { off: off, stance: true, ballW: x + BALL[0], ax: x, ay: ANK0, r: 0, liftX: x, liftY: ANK0, liftR: 0 }; };
  // start from a standing pose: feet near the hip, the far foot (index 1) leads off first
  Gait.prototype.begin = function () {
    var g = this; g.bodyW = 0; g.phase = .62;   // near leg mid-swing-ready, far leg in stance
    g.legs.forEach(function (L) { L.stance = true; L.ballW = L.ax + BALL[0]; L.r = 0; });
  };
  Gait.prototype.step = function (dt, v, S) {
    var g = this, gp = gaitParams(v);
    g.run = lerp(g.run, gp.run, clamp(dt * 6, 0, 1));
    g.amp = approach(g.amp, v > 4 ? 1 : 0, dt * 5);
    if (v > .5) g.phase += dt / gp.T;
    g.bodyW += v * dt;
    var hipT = ANK0 - LMAX * .972, need = -1e9;
    g.legs.forEach(function (L) {
      var p = ((g.phase + L.off) % 1 + 1) % 1, st = p < gp.beta || v <= .5;
      if (st && !L.stance) {   // heel strike: pin the heel, remember where the ball will rest
        L.ballW = g.bodyW + L.ax + rx(HEEL, L.r) + 22;
      }
      if (!st && L.stance) { L.liftX = L.ax; L.liftY = L.ay; L.liftR = L.r; }
      L.stance = st;
      if (st) {
        var q = v <= .5 ? .4 : p / gp.beta;
        var r = q < .16 ? -10 * (1 - q / .16) : q > .6 ? (24 + 16 * g.run) * Math.pow((q - .6) / .4, 1.5) : 0;
        if (r <= 0) { var hw = L.ballW - 22; L.ax = hw - g.bodyW - rx(HEEL, r); L.ay = GROUND - ry(HEEL, r); }
        else { L.ax = L.ballW - g.bodyW - rx(BALL, r); L.ay = GROUND - ry(BALL, r); }
        L.r = r;
        var nd = L.ay - Math.sqrt(Math.max(0, LMAX * LMAX - L.ax * L.ax));
        if (nd > hipT) hipT = nd; if (nd > need) need = nd;
      } else {
        var s = (p - gp.beta) / (1 - gp.beta), land = gp.S / 2 + 1;
        var lift = lerp(9, 20, g.run) * Math.sin(Math.PI * s) + g.run * 16 * Math.sin(Math.PI * Math.min(1, s / .55));
        L.ax = lerp(L.liftX, land, easeInOut(s));
        L.ay = lerp(L.liftY, GROUND - ry(HEEL, -10), smooth(s)) - lift;
        L.r = lerp(L.liftR, -10, smooth(s)) + g.run * 30 * Math.sin(Math.PI * s) * (1 - s);
      }
    });
    // running: the body floats up through the flight phase
    if (g.run > .01) hipT -= g.run * 7 * Math.max(0, Math.sin(TAU * 2 * (g.phase - gp.beta / 2 + .25)));
    g.hip.t = hipT; var hipY = g.hip.step(dt);
    if (hipY < need) { hipY = g.hip.v = need; if (g.hip.vel < 0) g.hip.vel = 0; }   // never let a planted leg over-reach
    this.write(S, hipY);
  };
  // ease both feet back under the hip (used when arriving)
  Gait.prototype.settle = function (dt, S) {
    var g = this, rate = clamp(dt * 14, 0, 1), hipT = ANK0 - LMAX * .985;
    g.amp = approach(g.amp, 0, dt * 6);
    g.legs.forEach(function (L, i) {
      var tx = i ? -4 : 4, d = Math.abs(L.ax - tx);
      L.ax = lerp(L.ax, tx, rate); L.r = lerp(L.r, 0, rate);
      L.ay = lerp(L.ay, ANK0 - Math.min(5, d * .35), rate);
      L.stance = true; L.ballW = g.bodyW + L.ax + BALL[0];
    });
    g.hip.t = hipT; this.write(S, g.hip.step(dt));
  };
  Gait.prototype.write = function (S, hipY) {
    var g = this, run = g.run, amp = g.amp;
    S.hipX = 0; S.hipY = hipY - HIP0;
    g.legs.forEach(function (L, i) {
      var a = A.ik(100, hipY, 100 + L.ax, L.ay, L1, L2, 1);
      S.legs[i] = [a[0], a[1], L.r - a[0] - a[1]];
    });
    var pn = ((g.phase + g.legs[0].off) % 1 + 1) % 1, c = Math.cos(TAU * pn);
    var sw = lerp(19, 42, run) * amp, bendBase = lerp(12, 82, run), bendSw = lerp(22, 20, run);
    var ua = sw * c, fa = -(bendBase * Math.max(amp, .25) + bendSw * amp * Math.max(0, -c));
    var ua2 = -sw * c, fa2 = -(bendBase * Math.max(amp, .25) + bendSw * amp * Math.max(0, c));
    S.arms[0] = [ua, fa, 0]; S.arms[1] = [ua2, fa2, 0];
    S.lean = lerp(2.5, 12, run) * amp + 1;
    S.chestY = -1.2 * amp * Math.abs(Math.sin(TAU * pn));
    S.headRot = -S.lean * .55 + 1.4 * amp * Math.sin(TAU * 2 * g.phase);
    S.bagRot = -(ua + fa) * .94 - S.lean + 6 * amp * Math.sin(TAU * pn - 1.3);
  };

  // ---------------- front poses ----------------
  // free arm (viewer's left) shoulder 72,168; bag arm 128,168; upper 27, fore 26 (to wrist)
  var FS = [72, 168], BS = [128, 168], AL1 = 27, AL2 = 26;
  var FACES = {
    neutral: { mouth: 'smile', low: 0, lid: 0, bLy: 0, bLr: 0, bRy: 0, bRr: 0, blush: .85 },
    happy: { mouth: 'open', low: .36, lid: 0, bLy: -2.6, bLr: -3, bRy: -2.6, bRr: 3, blush: 1 },
    excited: { mouth: 'open', low: .18, lid: 0, bLy: -5.4, bLr: -4, bRy: -5.4, bRr: 4, blush: 1 },
    thinking: { mouth: 'hmm', low: .1, lid: .16, bLy: -4.4, bLr: -7, bRy: 1.2, bRr: -5, blush: .7, px: -2.4, py: -3 },
    proud: { mouth: 'smirk', low: .3, lid: .36, bLy: -3, bLr: -2, bRy: -1, bRr: 5, blush: .95 },
    concerned: { mouth: 'worry', low: 0, lid: .06, bLy: -2.4, bLr: -13, bRy: -2.4, bRr: 13, blush: .6 },
    apologetic: { mouth: 'ee', low: .44, lid: .3, bLy: -3, bLr: -12, bRy: -3, bRr: 12, blush: 1 },
    firm: { mouth: 'flat', low: .08, lid: .2, bLy: 2.2, bLr: 9, bRy: 2.2, bRr: -9, blush: .55 },
    surprised: { mouth: 'o', low: 0, lid: 0, bLy: -7.5, bLr: 0, bRy: -7.5, bRr: 0, blush: .8 },
    sleepy: { mouth: 'o', low: .1, lid: .55, bLy: 1, bLr: 0, bRy: 1, bRr: 0, blush: .8 }
  };
  // arm targets: [x, y, bend, hand, handRot]
  var REST_R = [66, 221, -1, 'relax', 0], REST_L = [134, 221, 1, 'grip', 0];
  var BODY = {
    neutral: {},
    happy: { R: [61, 214, -1, 'relax', 8] },
    excited: { R: [44, 124, 1, 'open', 0], L: [156, 124, -1, 'grip', 0], bounce: 1 },
    thinking: { R: [88, 161, -1, 'grip', -10], front: true, headRot: 7, lean: -1 },
    proud: { R: [91, 178, -1, 'grip', 0], front: true, headRot: -5, bodyY: -1.6, lean: -1.5 },
    concerned: { R: [90, 197, -1, 'open', -30], front: true, headRot: 6 },
    apologetic: { R: [49, 124, 1, 'relax', 0], headRot: -8, lean: 1.5 },
    firm: { R: [52, 150, 1, 'open', 150], front: true, headRot: 0, lean: -1.2 },
    surprised: { R: [56, 200, -1, 'open', 20], L: [146, 204, 1, 'grip', 0], bodyY: -2 }
  };

  // ---------------- Actor ----------------
  function Actor(svgEl, opts) {
    opts = opts || {};
    this.svg = svgEl; this.rig = A.rig(svgEl); this.P = A.basePose();
    this.scale = opts.scale || .47;            // px per viewBox unit
    this.x = opts.x || 0; this.y = opts.y || 0; // feet, viewport px
    this.mode = 'idle'; this.view = 'front'; this.turnT = 0; this.turnTo = 0; this.facing = 1; this.fFacing = 1;
    this.flipU = -1;
    this.gait = new Gait(); this.v = 0;
    this.sp = {}; this.dt = 1 / 60; this.t = 0;
    this.moodName = 'neutral'; this.moodUntil = 0; this.gest = null;
    this.look = null; this.lookAuto = { x: 0, y: 0 };
    this.blinkAt = 1.5; this.blinkT = -1;
    this.talkUntil = 0; this.mouthNext = 0; this.mouthCur = 'smile';
    this.legOsc = [new Osc(7, .22), new Osc(7.6, .2)]; this.bagOsc = new Osc(6.4, .16);
    this.reduced = !!opts.reduced;
    this.bagN = 0; this.bagCount = 0; this.bagPop = 0;
    this.onLand = null;
    // voice: the mouth follows the real amplitude (speak:level, 0..1) while lvAt is fresh
    this.lv = 0; this.lvS = 0; this.lvAt = -9; this.lvMouth = 'smile'; this.lvNext = 0; this.lvFlip = 0;
    // hanging from a ledge: a damped pendulum about the hands; reach/pull for a tap from the hang
    this.hangSwing = new Osc(4.1, .11); this.hangReachT = 0; this.hangReachXT = 0; this.hangPullT = 0;
  }
  var P_ = Actor.prototype;
  P_.sm = function (key, target, k) {
    var s = this.sp[key]; if (!s) s = this.sp[key] = new Spring(target, k || 14);
    s.t = target; if (k) s.k = k; return s.step(this.dt);
  };
  P_.hard = function (key, v) { var s = this.sp[key]; if (!s) s = this.sp[key] = new Spring(v); s.v = s.t = v; s.vel = 0; return v; };
  P_.setScale = function (s) { this.scale = s; };

  // ---- public controls ----
  P_.mood = function (m, secs) {
    if (!FACES[m]) m = 'neutral';
    this.moodName = m; this.moodUntil = this.t + (secs || (m === 'thinking' ? 30 : m === 'neutral' ? 0 : 5.5));
    if (m === 'excited' && this.mode === 'idle' && !this.reduced) this.gesture('cheer');
  };
  P_.gesture = function (name, o) { this.gest = { name: name, t0: this.t, o: o || {} }; this.lookAuto.forced = null; this.forceMouth = null; this.forceLid = null; return this; };
  P_.clearGesture = function (name) { if (this.gest && (!name || this.gest.name === name)) { this.gest = null; this.lookAuto.forced = null; this.forceMouth = null; this.forceLid = null; } };
  P_.talk = function (secs) { this.talkUntil = Math.max(this.talkUntil, this.t + secs); };
  P_.stopTalk = function () { this.talkUntil = 0; this.lvAt = -9; this.lv = 0; };
  // real speech: one amplitude sample (0..1, ~15/s). The mouth opens with it and closes between words.
  P_.voiceLevel = function (v) { this.lv = clamp(+v || 0, 0, 1); this.lvAt = this.t; this.talkUntil = 0; };
  P_.lookAt = function (x, y, secs) { this.look = { x: x, y: y, until: this.t + (secs || 1.2) }; };
  P_.setBag = function (count) {
    var n = count <= 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 3 : 4;
    if (count > this.bagCount) this.bagPop = 1;
    this.bagCount = count; this.bagN = n;
  };
  P_.face = function (dir) {   // turn to face the viewer; dir -1|1 chooses which side the free (pointing) arm is on
    if (dir) this.fFacing = dir < 0 ? 1 : -1;
    this.turnTo = 0;
  };
  P_.toSide = function (dir) { if (dir) this.facing = dir; this.turnTo = 1; };

  // walk to x (viewport px). Resolves true on arrival, false if interrupted.
  P_.walkTo = function (x, o) {
    o = o || {};
    var me = this;
    this.cancel();
    if (Math.abs(x - this.x) < 3) return Promise.resolve(true);
    var dir = x > this.x ? 1 : -1;
    return new Promise(function (res) {
      if (me.reduced) { me.x = x; me.facing = dir; res(true); return; }
      // A stroll, not a dash. Speeds are screen px/s for the 150px desktop figure (scaled for smaller figures):
      // short trips are a walk, mid trips a brisk walk/jog, and only trips over ~700px break into a run, which
      // eases in and out (gentle acceleration and a long braking phase) so the walk shows at both ends.
      var px = Math.abs(x - me.x), k = Math.sqrt(clamp(me.scale / .47, .4, 1.2));
      var cruisePx = o.speed ? o.speed : o.leisure ? clamp(px / 4, 34, 72) * k :
        px < 280 ? clamp(px / 2.4, 64, 104) * k : px < 700 ? clamp(px / 3.1, 104, 190) * k : clamp(px / 2.8, 260, 400) * k;
      var cruise = cruisePx / me.scale, fast = cruisePx > 220 * k;
      me.job = { kind: 'walk', x: x, dir: dir, cruise: cruise, res: res, faceEnd: o.faceEnd, settleT: 0, acc: fast ? 950 : 1900, dec: fast ? 820 : 1700 };
      if (me.view === 'side' && me.facing !== dir) { me.flipU = 0; me.flipTo = dir; }
      else { me.facing = dir; }
      if (me.mode !== 'walk') { me.gait.begin(); }
      me.mode = 'walk'; me.turnTo = 1; me.gest = null;
    });
  };
  // hop from where he stands to x, y (y may be a function returning the live landing y)
  P_.hopTo = function (x, y, o) {
    o = o || {};
    var me = this; this.cancel();
    return new Promise(function (res) {
      var gy = typeof y === 'function' ? y : function () { return y; };
      if (me.reduced) { me.x = x; me.y = gy(); res(true); return; }
      var dy = Math.abs(gy() - me.y), dx = Math.abs(x - me.x);
      me.job = { kind: 'hop', x0: me.x, y0: me.y, x: x, gy: gy, t: 0, crouch: .15, air: clamp(.38 + dy * .0006 + dx * .0004, .42, .95), land: .2, res: res, h: (o.h != null ? o.h : 26 * me.scale / .47 + Math.max(0, me.y - gy()) * .42) };
      if (dx > 4) { var d = x > me.x ? 1 : -1; if (me.view === 'side') { if (me.facing !== d) { me.flipU = 0; me.flipTo = d; } } else me.fFacing = d > 0 ? -1 : 1; }
      me.mode = 'hop'; me.gest = null;
    });
  };
  // a big leap that arrives at x, y with no vertical speed left (the top of the arc), e.g. up to the header's edge.
  // o.hang: catch the ledge there and hang (mode 'hang') instead of landing.
  P_.leapTo = function (x, y, o) {
    o = o || {};
    var me = this; this.cancel();
    return new Promise(function (res) {
      var gy = typeof y === 'function' ? y : function () { return y; };
      if (me.reduced) { me.x = x; me.y = gy(); if (o.hang) { me.mode = 'hang'; me.turnTo = 0; } res(true); return; }
      var dy = Math.abs(gy() - me.y), dx = Math.abs(x - me.x), k = me.scale / .47;
      me.job = { kind: 'leap', x0: me.x, y0: me.y, x: x, gy: gy, t: 0, crouch: .2, air: clamp(.36 + Math.sqrt(dy / k) * .018 + dx * .0003, .46, .82), res: res, hang: !!o.hang };
      if (dx > 4) me.fFacing = x > me.x ? -1 : 1;
      me.mode = 'leap'; me.turnTo = 0; me.gest = null;
    });
  };
  // let go of the ledge: drop to floorFn(x) with the swing's sideways speed
  P_.release = function (floorFn, o) {
    if (this.mode !== 'hang') return Promise.resolve(false);
    this.carryVy = 40; this.carryVx = this.hangSwing.v * 2.2 * this.scale / .47;
    this.hangReachT = this.hangReachXT = this.hangPullT = 0;
    this.mode = 'idle';
    return this.fall(floorFn, o);
  };
  P_.fall = function (floorFn, o) {   // gravity drop until floorFn(x) is reached; o.lo/o.hi keep a flung drop on screen
    var me = this; this.cancel(); o = o || {};
    return new Promise(function (res) {
      if (me.reduced) { if (o.lo != null) me.x = clamp(me.x, o.lo, o.hi); me.y = floorFn(me.x); res(true); return; }
      me.job = { kind: 'fall', vy: Math.min(me.carryVy || 0, 1400), vx: clamp((me.carryVx || 0) * .4, -700, 700), floor: floorFn, res: res, lo: o.lo, hi: o.hi };
      me.mode = 'fall'; me.turnTo = 0;
    });
  };
  P_.carry = function (x, y) {   // x,y = feet position while held
    if (this.mode !== 'carried') { this.cancel(); this.mode = 'carried'; this.turnTo = 0; this.carryVx = 0; this.carryVy = 0; this.carryAx = 0; this.mood('surprised', .7); }
    var dt = Math.max(this.dt, 1 / 120);
    var vx = (x - this.x) / dt, vy = (y - this.y) / dt;
    this.carryAx = (vx - this.carryVx) / dt;
    this.carryVx = lerp(this.carryVx, vx, .5); this.carryVy = lerp(this.carryVy, vy, .5);
    this.x = x; this.y = y;
  };
  P_.cancel = function () {
    if (this.job) { var j = this.job; this.job = null; if (j.res) j.res(false); }
    if (this.mode === 'walk' || this.mode === 'hop' || this.mode === 'fall' || this.mode === 'leap') { this.mode = 'settle'; this.settleT = 0; }
  };
  P_.busy = function () { return this.mode !== 'idle' || !!this.job; };

  // ---- per-frame ----
  P_.tick = function (dt) {
    dt = clamp(dt, 0, 1 / 20); this.dt = dt || 1 / 60; this.t += dt;
    var P = this.P, me = this;
    // turning (front <-> side) and flipping direction in side view
    this.turnT = approach(this.turnT, this.turnTo, dt / (this.reduced ? .01 : .2));
    this.view = this.turnT >= .5 ? 'side' : 'front';
    var flipS = 1;
    if (this.flipU >= 0) {
      this.flipU += dt / .22;
      if (this.flipU >= .5 && this.flipTo) { this.facing = this.flipTo; this.flipTo = 0; this.gait.begin(); }
      flipS = Math.max(.12, Math.abs(Math.cos(Math.PI * Math.min(1, this.flipU))));
      if (this.flipU >= 1) this.flipU = -1;
    }
    P.turn = this.turnT; P.facing = this.facing; P.fFacing = this.fFacing;
    // modes
    var sqx = 1, sqy = 1, tilt = 0, dy = 0, shadow = 1, shadowOp = 1;
    var S = P.s, j = this.job;
    if (this.mode === 'walk' && j) {
      var rem = (j.x - this.x) * j.dir / this.scale;
      var vT = Math.min(j.cruise, Math.sqrt(2 * (j.dec || 1900) * Math.max(0, rem)));
      if (this.flipU >= 0 && this.flipU < .5) vT = 0;
      this.v = approach(this.v, vT, (vT < this.v ? 2600 : (j.acc || 2600)) * dt);
      var step = this.v * this.scale * dt * j.dir;
      if ((j.x - (this.x + step)) * j.dir <= 0) { this.x = j.x; this.v = 0; }
      else this.x += step;
      if (this.view === 'side' || this.turnT > .2) this.gait.step(dt, this.v, S); else this.gait.settle(dt, S);
      if (this.x === j.x || rem < .4) { this.mode = 'settle'; this.settleT = 0; this.v = 0; }
    } else if (this.mode === 'settle') {
      this.gait.settle(dt, S); this.settleT += dt;
      if (this.settleT > .2) {
        this.mode = 'idle';
        if (j && j.kind === 'walk') { this.job = null; if (j.faceEnd !== false) this.face(j.faceEnd || 0); j.res(true); }
      }
    } else if (this.mode === 'hop' && j) {
      j.t += dt; var c = j.crouch, a = j.air;
      if (j.t < c) {   // anticipation
        var k = smooth(j.t / c); sqy = 1 - .13 * k; sqx = 1 + .07 * k; this.crouchK = k;
      } else if (j.t < c + a) {
        var u = (j.t - c) / a, ue = easeInOut(u), y1 = j.gy();
        this.x = lerp(j.x0, j.x, ue);
        this.y = lerp(j.y0, y1, u) - j.h * 4 * u * (1 - u);
        sqy = u < .5 ? 1.09 - .1 * u : .99; sqx = 2 - sqy; this.airU = u;
        shadow = .5; shadowOp = .3;
      } else if (j.t < c + a + j.land) {
        if (!j.landed) { j.landed = 1; this.x = j.x; this.y = j.gy(); if (this.onLand) this.onLand('hop'); }
        this.y = j.gy();
        var l = (j.t - c - a) / j.land; sqy = 1 - .15 * Math.sin(Math.PI * l); sqx = 1 + .08 * Math.sin(Math.PI * l);
      } else {
        this.y = j.gy(); this.mode = 'idle'; this.job = null; this.airU = -1; j.res(true);
      }
    } else if (this.mode === 'fall' && j) {
      var g = 2900 * this.scale / .47;
      j.vy += g * dt; j.vx *= Math.pow(.2, dt);
      this.x += j.vx * dt; this.y += j.vy * dt;
      if (j.lo != null && (this.x < j.lo || this.x > j.hi)) { this.x = clamp(this.x, j.lo, j.hi); j.vx *= -.25; }   // bump off the edge
      var fl = j.floor(this.x);
      if (this.y >= fl) {
        this.y = fl; this.mode = 'land'; this.landT = 0; this.job = null;
        if (this.onLand) this.onLand('fall', j.vy);
        j.res(true);
      }
      tilt = clamp(j.vx * .02, -12, 12); shadowOp = .4;
    } else if (this.mode === 'land') {
      this.landT += dt; var lt = this.landT / .26;
      sqy = 1 - .2 * Math.sin(Math.PI * clamp(lt, 0, 1)) * (1 - lt * .3); sqx = 1 + .1 * Math.sin(Math.PI * clamp(lt, 0, 1));
      if (lt >= 1) { this.mode = 'idle'; this.gesture('brushOff'); this.mood('happy', 2); }
    } else if (this.mode === 'carried') {
      tilt = this.sm('tilt', clamp(-this.carryVx * .016, -16, 16), 9);
      this.carryVx *= Math.pow(.02, dt);
      shadowOp = 0;
    } else if (this.mode === 'leap' && j) {
      j.t += dt; var lc = j.crouch, la = j.air;
      if (j.t < lc) {   // a deep crouch, arms swinging back
        var lk = smooth(j.t / lc); sqy = 1 - .17 * lk; sqx = 1 + .09 * lk; this.airU = 0;
      } else if (j.t < lc + la) {
        var lu = (j.t - lc) / la, ly1 = j.gy();
        this.x = lerp(j.x0, j.x, easeInOut(lu));
        this.y = j.y0 + (ly1 - j.y0) * (1 - Math.pow(1 - lu, 2.1));   // decelerates into the top of the arc
        sqy = 1.12 - .14 * lu; sqx = 2 - sqy; this.airU = lu;
        shadow = .4; shadowOp = clamp(.35 - lu, 0, .35);
      } else {
        this.x = j.x; this.y = j.gy(); this.job = null; this.airU = -1;
        if (j.hang) { this.mode = 'hang'; this.hangSwing.x = clamp((j.x - j.x0) * .02, -9, 9); this.hangSwing.v = 0; if (this.onLand) this.onLand('hang'); }
        else { this.mode = 'land'; this.landT = 0; if (this.onLand) this.onLand('fall', 900); }
        j.res(true);
      }
    }
    if (this.mode === 'hang') shadowOp = 0;
    if (this.mode !== 'carried') this.sm('tilt', 0, 10);
    P.sx = this.sm('sqx', sqx, 30) * flipS; P.sy = this.sm('sqy', sqy, 30); P.tilt = this.mode === 'carried' ? tilt : this.sp.tilt.v + tilt; P.dx = 0; P.dy = dy;
    // hanging: swing like a pendulum about the hands, which stay pinned to the ledge (vb y = 0)
    var pull = this.sm('hPull', this.mode === 'hang' ? this.hangPullT : 0, 18);
    P.hang = this.mode === 'hang' || (this.mode === 'leap' && this.airU > .38) ? 1 : 0;
    P.hangReach = this.sm('hReach', this.mode === 'hang' ? this.hangReachT : 0, 20);
    P.hangReachX = this.sm('hReachX', this.mode === 'hang' ? this.hangReachXT : 0, 20);
    P.hangPull = pull;
    if (this.mode === 'hang') {
      var sw = this.reduced ? 0 : this.hangSwing.step(dt, 0, 0), th = sw * RAD, Lh = 312;
      P.tilt = sw; P.dx = -Lh * Math.sin(th); P.dy = Lh * (Math.cos(th) - 1) - pull;
      P.sx = this.sm('sqx', 1, 30) * flipS; P.sy = this.sm('sqy', 1, 30);
    }
    P.shadow = this.sm('shadow', shadow, 12); P.shadowOp = this.sm('shadowOp', shadowOp, 12);
    if (this.mode === 'hop' && this.view === 'side') this.hopSide(S);
    if (this.mode === 'idle' && this.view === 'side' && this.turnT >= .5) this.gait.settle(dt, S);
    if (this.mode === 'fall' && this.view === 'side') this.hopSide(S);
    this.front(P);
    this.faceTick(P);
    P.bagN = this.bagN; P.bagCount = this.bagCount;
    this.rig.render(P);
  };

  // side-view pose while hopping (crouch -> tuck -> reach -> land)
  P_.hopSide = function (S) {
    var j = this.job || {}, t = j.t || 0, c = j.crouch || .1, a = j.air || .4;
    var phase = t < c ? 'crouch' : t < c + a ? 'air' : 'land';
    var u = phase === 'air' ? (t - c) / a : 0, k = phase === 'crouch' ? smooth(t / c) : 0;
    var tgt;
    if (phase === 'crouch') tgt = { hip: 10 * k, n: [-34 * k, 58 * k, -24 * k], f: [-26 * k, 50 * k, -24 * k], an: [32 * k, -20], af: [30 * k, -20], lean: 8 * k };
    else if (phase === 'air') {
      var tuck = Math.sin(Math.PI * Math.min(1, u * 1.15));
      tgt = { hip: -2, n: [-48 * tuck - 8, 86 * tuck + 10, -10], f: [-22 * tuck + 6, 64 * tuck + 8, -6], an: [-120 * (1 - u) - 20, -40], af: [-96 * (1 - u) - 10, -40], lean: 6 - 4 * u };
    } else tgt = { hip: 8, n: [-24, 44, -20], f: [-16, 36, -20], an: [-20, -30], af: [-10, -30], lean: 4 };
    var kk = 26;
    S.hipX = 0; S.hipY = this.sm('hs.hip', tgt.hip, kk);
    S.legs[0] = [this.sm('hs.n0', tgt.n[0], kk), this.sm('hs.n1', tgt.n[1], kk), this.sm('hs.n2', tgt.n[2], kk)];
    S.legs[1] = [this.sm('hs.f0', tgt.f[0], kk), this.sm('hs.f1', tgt.f[1], kk), this.sm('hs.f2', tgt.f[2], kk)];
    S.arms[0] = [this.sm('hs.a0', tgt.an[0], kk), this.sm('hs.a1', tgt.an[1], kk), 0];
    S.arms[1] = [this.sm('hs.b0', tgt.af[0], kk), this.sm('hs.b1', tgt.af[1], kk), 0];
    S.lean = this.sm('hs.lean', tgt.lean, kk); S.chestY = 0; S.headRot = -S.lean * .5;
    S.bagRot = -(S.arms[0][0] + S.arms[0][1]) - S.lean;
  };

  // front-view body: mood posture + gesture + idle life + carried dangle
  P_.front = function (P) {
    var F = P.f, t = this.t, me = this;
    var m = this.t < this.moodUntil || this.moodName === 'thinking' ? this.moodName : 'neutral';
    if (m !== this.moodName && this.t >= this.moodUntil) this.moodName = 'neutral';
    var B = BODY[m] || {}, R = B.R || REST_R, L = B.L || REST_L;
    var headRot = B.headRot || 0, lean = B.lean || 0, bodyY = B.bodyY || 0, armFront = !!B.front;
    var legR = [0, 0], legL = [0, 0], legsY = 0, headX = 0, headY = 0, bodyX = 0;
    var foreOsc = 0;
    // breathing
    var br = this.reduced ? 0 : Math.sin(t * TAU / 3.8);
    bodyY += br * .9; headRot += br * .5;
    if (B.bounce && !this.reduced) bodyY -= Math.abs(Math.sin(t * 7)) * 3;
    // gesture overrides
    var G = this.gest;
    if (G) {
      var gt = t - G.t0, o = G.o, done = false;
      switch (G.name) {
        case 'wave': R = [44 + 5 * Math.sin(gt * 11), 126, 1, 'open', 8 * Math.sin(gt * 11)]; headRot += 4; done = gt > (o.dur || 2); break;
        case 'pointUp': R = [57, 117, 1, 'point', 0]; headRot -= 3; done = o.dur && gt > o.dur; break;
        case 'point': {   // o.dx, o.dy: direction in figure space (free arm side = -x)
          var d = Math.sqrt(o.dx * o.dx + o.dy * o.dy) || 1, ux = o.dx / d, uy = o.dy / d;
          if (ux > -.32) { ux = -.32; uy = Math.sign(uy || 1) * Math.sqrt(1 - ux * ux); }
          var reach = 51 - 3 * Math.sin(Math.min(1, gt * 3) * Math.PI);   // a little jab on arrival
          R = [FS[0] + ux * reach, FS[1] + uy * reach, uy < -.35 ? 1 : -1, o.open ? 'open' : 'point', o.open ? -90 : 0];
          headRot += clamp(-ux * uy * 6, -6, 6); armFront = uy > .2;
          done = o.dur && gt > o.dur; break;
        }
        case 'cheer': R = [44, 122 + 4 * Math.sin(gt * 14), 1, 'open', 0]; L = [156, 122 + 4 * Math.sin(gt * 14 + 1), -1, 'grip', 0]; bodyY -= Math.abs(Math.sin(gt * 8)) * (this.reduced ? 0 : 7); done = gt > (o.dur || 1.6); break;
        case 'checkBag': L = [118 + 3 * Math.sin(gt * 3), 196, 1, 'grip', 0]; headRot += 5; headY = 2; R = [80, 210, -1, 'relax', 0]; this.lookAuto.forced = [1.2, 3]; done = gt > 1.9; break;
        case 'adjustCuff': R = [116, 214, -1, 'grip', -60]; L = [128, 214, 1, 'grip', 0]; armFront = true; headRot += 6; this.lookAuto.forced = [2, 3]; done = gt > 1.3; break;
        case 'lookAround': this.lookAuto.forced = [gt < .9 ? -3.4 : 3.4, -.4]; headRot += gt < .9 ? -5 : 5; done = gt > 1.9; break;
        case 'stretch': R = [50, 118, 1, 'open', 0]; L = [150, 118, -1, 'grip', 0]; bodyY -= 2; this.forceMouth = gt < 1.2 ? 'o' : null; this.forceLid = gt < 1.2 ? .6 : null; done = gt > 1.7; break;
        case 'tapFoot': legL = [0, 0]; legR = [-Math.max(0, Math.sin(gt * 13)) * 7, 0]; done = gt > 1.6; break;
        case 'shrug': R = [50, 200, -1, 'open', 70]; L = [150, 200, 1, 'grip', 0]; bodyY -= Math.sin(Math.min(1, gt * 3) * Math.PI) * 2; headRot += 5; done = gt > 1.3; break;
        case 'brushOff': R = [96 + 6 * Math.sin(gt * 16), 196, -1, 'open', -50]; armFront = true; headRot += 6; this.lookAuto.forced = [1.5, 3.2]; done = gt > .9; break;
        case 'present': R = [36, 196, -1, 'open', -70]; headRot -= 4; done = o.dur && gt > o.dur; break;
        case 'hello': R = [44 + 5 * Math.sin(gt * 11), 126, 1, 'open', 8 * Math.sin(gt * 11)]; headRot += 5; done = gt > (o.dur || 1.6); break;
        case 'listen': {   // a cupped hand behind the ear, head tilted toward it; little nods while he hears words
          var ein = smooth(Math.min(1, gt / .28));
          R = [lerp(66, 50, ein), lerp(221, 124, ein), 1, 'open', lerp(0, -34, ein)]; armFront = true;
          headRot += -6 * ein + (o.hearing && !this.reduced ? Math.sin(gt * 5.2) * 1.6 : 0);
          this.lookAuto.forced = [-1.6 * ein, -.4 * ein];
          done = o.dur && gt > o.dur; break;
        }
        case 'press': {   // reach out and press: o.dx/o.dy = direction (free arm side = -x), contact at ~0.18 s
          var pd = Math.sqrt(o.dx * o.dx + o.dy * o.dy) || 1, pux = o.dx / pd, puy = o.dy / pd;
          if (pux > -.3) { pux = -.3; puy = Math.sign(puy || 1) * Math.sqrt(1 - pux * pux); }
          var pk = gt < .18 ? easeOut(gt / .18) : gt < .32 ? 1 : 1 - smooth((gt - .32) / .3);
          R = [FS[0] + pux * (30 + 23 * pk), FS[1] + puy * (30 + 23 * pk), puy < -.35 ? 1 : -1, 'point', 0];
          headRot += clamp(-pux * puy * 6, -6, 6); armFront = puy > .2; lean += -pux * 3 * pk; bodyY += (puy > .3 ? 2.6 : 0) * pk;
          done = gt > .66; break;
        }
      }
      if (done) { this.gest = null; this.lookAuto.forced = null; this.forceMouth = null; this.forceLid = null; }
    }
    // carried: legs dangle and swing, arms lift a little
    if (this.mode === 'carried' || this.mode === 'fall' || this.mode === 'hang') {
      var push = this.mode === 'hang' ? -this.hangSwing.v * 9 : -(this.carryAx || 0) * .0025;
      legR = [this.legOsc[0].step(this.dt, 6, push), 0]; legL = [this.legOsc[1].step(this.dt, -6, push), 0];
      legR[1] = clamp(-legR[0] * .5, -14, 14); legL[1] = clamp(-legL[0] * .5, -14, 14);
      R = [54, 188, 1, 'open', 0]; L = [146, 200, 1, 'grip', 0]; legsY = 2;
      if (this.mode === 'fall') { R = [46, 140, 1, 'open', 0]; L = [154, 150, -1, 'grip', 0]; }
      if (this.mode === 'hang') { bodyY += Math.sin(t * 2.1) * .6; headRot += this.hangSwing.x * -.35; }
    } else { this.legOsc[0].x *= .9; this.legOsc[1].x *= .9; }
    if (this.mode === 'hop' && this.view === 'front') {   // vertical hop from the front: tuck the legs
      var au = this.airU > 0 ? Math.sin(Math.PI * this.airU) : 0;
      legR = [14 * au, -20 * au]; legL = [-14 * au, 20 * au]; R = [50, 170 - 30 * au, 1, 'open', 0];
    }
    if (this.mode === 'leap') {   // crouch with the arms swung back, then stretch up through the jump
      var lu2 = this.airU > 0 ? this.airU : 0, tuck = Math.sin(Math.PI * Math.min(1, lu2 * 1.3));
      legR = [10 * tuck, -24 * tuck]; legL = [-10 * tuck, 24 * tuck];
      R = lu2 > 0 ? [44, 124, 1, 'open', 0] : [70, 226, -1, 'open', 0]; L = lu2 > 0 ? [156, 124, -1, 'grip', 0] : [130, 226, 1, 'grip', 0];
      headRot -= 4 * tuck;
    }
    var k = this.reduced ? 60 : 16;
    var ar = A.ik(FS[0], FS[1], R[0], R[1], AL1, AL2, R[2]);
    var al = A.ik(BS[0], BS[1], L[0], L[1], AL1, AL2, L[2]);
    F.armR = [this.sm('fR0', ar[0], k), this.sm('fR1', ar[1], k), this.sm('fR2', R[4] || 0, k)];
    F.armL = [this.sm('fL0', al[0], k), this.sm('fL1', al[1], k), this.sm('fL2', L[4] || 0, k)];
    F.handR = R[3]; F.handL = L[3]; F.armFront = armFront;
    var bagSwing = this.bagOsc.step(this.dt, 0, -(this.carryAx || 0) * .002 - this.sp.fL0.vel * 2);
    F.bagRot = -(F.armL[0] + F.armL[1] + F.armL[2]) + bagSwing - lean;
    if (this.bagPop > 0) { this.bagPop = Math.max(0, this.bagPop - this.dt * 1.6); F.bagRot += Math.sin(this.bagPop * 18) * 8 * this.bagPop; }
    // look target -> head tilt
    var look = this.lookVec();
    headRot += look[0] * 1.1 * (this.reduced ? 0 : 1);
    if (!this.reduced) { headY += this.lvS * 1.2; bodyY -= this.lvS * .5; }   // a little life in the chin and chest as he talks
    F.headRot = this.sm('fHead', headRot, 10); F.headX = this.sm('fHeadX', headX + look[0] * .5, 10); F.headY = this.sm('fHeadY', headY, 10);
    F.lean = this.sm('fLean', lean, 10); F.bodyY = this.sm('fBodyY', bodyY, 18); F.bodyX = bodyX;
    F.legR = [this.sm('flR0', legR[0], 20), this.sm('flR1', legR[1], 20)]; F.legL = [this.sm('flL0', legL[0], 20), this.sm('flL1', legL[1], 20)];
    F.legsY = this.sm('flY', legsY, 20);
  };

  P_.lookVec = function () {
    var la = this.lookAuto;
    if (la.forced) return la.forced;
    var L = this.look;
    if (L && this.t < L.until) {
      var hx = this.x, hy = this.y - 215 * this.scale;   // head centre on screen
      var dx = L.x - hx, dy = L.y - hy, d = Math.max(60, Math.sqrt(dx * dx + dy * dy));
      var f = this.view === 'side' ? this.facing : (this.fFacing < 0 ? -1 : 1);
      return [clamp(dx / d * 3.6 * f, -3.6, 3.6), clamp(dy / d * 3.2, -3, 3.2)];
    }
    return [la.x, la.y];
  };

  P_.faceTick = function (P) {
    var Fc = P.face, t = this.t;
    var m = this.t < this.moodUntil || this.moodName === 'thinking' ? this.moodName : 'neutral';
    if (this.mode === 'carried') m = this.t < this.moodUntil ? this.moodName : 'happy';
    if (this.mode === 'fall') m = 'surprised';
    var F = FACES[m] || FACES.neutral, k = 12;
    // idle eye wander
    if (!this.look || t > this.look.until) {
      if (!this.wanderAt || t > this.wanderAt) { this.wanderAt = t + 1.4 + Math.random() * 3; var r = Math.random(); this.lookAuto.x = r < .5 ? 0 : (Math.random() * 2 - 1) * 2.4; this.lookAuto.y = r < .5 ? 0 : (Math.random() * 2 - 1) * 1.2; }
    }
    var lv = this.lookVec();
    var px = F.px != null && !this.lookAuto.forced && !(this.look && t < this.look.until) ? F.px : lv[0];
    var py = F.py != null && !this.lookAuto.forced && !(this.look && t < this.look.until) ? F.py : lv[1];
    Fc.px = this.sm('px', px, 22); Fc.py = this.sm('py', py, 22);
    Fc.lid = this.sm('lid', this.forceLid != null ? this.forceLid : F.lid, k); Fc.low = this.sm('low', F.low, k);
    Fc.bLy = this.sm('bLy', F.bLy, k); Fc.bLr = this.sm('bLr', F.bLr, k); Fc.bRy = this.sm('bRy', F.bRy, k); Fc.bRr = this.sm('bRr', F.bRr, k);
    Fc.blush = this.sm('blush', F.blush, 6);
    // blink
    if (this.blinkT < 0 && t > this.blinkAt) { this.blinkT = 0; }
    if (this.blinkT >= 0) {
      this.blinkT += this.dt; var b = this.blinkT / .17;
      Fc.blink = b < .5 ? b * 2 : Math.max(0, 2 - b * 2);
      if (b >= 1) { this.blinkT = -1; this.blinkAt = t + (Math.random() < .14 ? .2 : 2.2 + Math.random() * 3.6); Fc.blink = 0; }
    } else Fc.blink = 0;
    // mouth: talking flaps through visemes; otherwise the mood's shape
    var mouth = F.mouth;
    if (this.forceMouth) mouth = this.forceMouth;
    // real speech: shape the mouth from the amplitude (fast attack, slower release, each shape held >= 60 ms)
    var lvLive = t - this.lvAt < .35;
    this.lvS = lvLive ? (this.lv > this.lvS ? lerp(this.lvS, this.lv, .55) : lerp(this.lvS, this.lv, .28)) : this.lvS * .6;
    if (lvLive || this.lvS > .04) {
      // the shape follows the loudness bucket; a new syllable (a rise into a louder bucket) picks the next variant,
      // so the mouth moves with the words, not with the frame rate
      var s = this.lvS, b = s < .07 ? 0 : s < .2 ? 1 : s < .42 ? 2 : 3;
      if (b !== this.lvB && t >= this.lvNext) {
        if (b > (this.lvB || 0)) this.lvFlip = (this.lvFlip + 1) % 6;
        this.lvB = b; this.lvNext = t + .07;
        this.lvMouth = b === 0 ? (F.mouth === 'open' || F.mouth === 'talk' ? 'smile' : F.mouth) : b === 1 ? (this.lvFlip % 3 === 2 ? 'ee' : 'talk') :
          b === 2 ? (this.lvFlip % 2 ? 'ee' : 'talk') : (this.lvFlip % 3 === 1 ? 'o' : 'open');
      }
      Fc.mouth = this.lvMouth;
      return;
    }
    this.lvB = 0;
    if (t < this.talkUntil) {
      if (t >= this.mouthNext) {
        var shapes = ['talk', 'open', 'ee', 'talk', 'o', 'smile', 'talk', 'ee'];
        var nx = shapes[Math.floor(Math.random() * shapes.length)];
        if (nx === this.mouthCur) nx = 'talk';
        this.mouthCur = nx; this.mouthNext = t + .075 + Math.random() * .07;
      }
      mouth = this.mouthCur;
    }
    Fc.mouth = mouth;
  };

  // ---- static helpers for the character sheet ----
  function preview(svgEl, setup) {
    var a = new Actor(svgEl, { scale: .5 });
    setup(a);
    for (var i = 0; i < 160; i++) a.tick(1 / 60);
    if (a.__walk) walkFrame(a, a.__walk[0], a.__walk[1]);
    return a;
  }
  function walkFrame(a, phase, v) {
    a.turnTo = 1; a.turnT = 1; a.mode = 'walk'; a.facing = 1;
    a.gait.begin();
    var target = 3 + phase, dt = 1 / 240;
    var gp = gaitParams(v);
    a.job = { kind: 'walk', x: 1e7, dir: 1, cruise: v, res: function () {} };
    a.v = v;
    while (a.gait.phase < target + .62) { a.gait.step(dt, v, a.P.s); a.x += v * a.scale * dt; }
    void gp;
    a.dt = 1 / 60; a.faceTick(a.P); a.P.turn = 1; a.P.facing = 1; a.rig.render(a.P);
  }

  W.LucaOneEngine = { Actor: Actor, Gait: Gait, gaitParams: gaitParams, preview: preview, walkFrame: walkFrame, FACES: FACES, util: { clamp: clamp, lerp: lerp, smooth: smooth, easeOut: easeOut, easeInOut: easeInOut } };
})();
