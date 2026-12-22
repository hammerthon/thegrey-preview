/* Luca 1 · "Concierge" — character art + rig renderer (window.LucaOneArt).
   Original character, hand-written SVG paths. Boy counterpart to Gemma: luminous silver-blue skin with a sparkle
   aura, oversized green eyes, a swept quiff, charcoal jacket over a knit in The Grey's green, slim charcoal trousers,
   clean white sneakers and a slim shopping bag that fills up. Not a doctor: no coat, no glasses.

   One SVG, viewBox 0 0 200 320, ground line y = 312, two rigs that cross-fade on a turn:
     FRONT (idle, talking, gestures, hop/carry dangle)   SIDE (true profile body + 3/4 face: walk/run cycle, hops)
   Pivots (viewBox units):
     front  head/neck 100,152 · free shoulder 72,168 (viewer's left) · bag shoulder 128,168 · elbow/wrist by IK
            hips 91,226 / 109,226 · knees +38 · ankles +36
     side   hip 100,222 (rest) · near shoulder 101,170 · far shoulder 97,169 · thigh 43 · shin 41 · ankle height 7
   Lids are drawn open (a band parked above each eye, clipped to it); scaleY up to ~15 closes them.
   LucaOneArt.svg(prefix) -> markup; LucaOneArt.rig(svgEl) -> {render(pose)}; see luca-1.js for the pose model. */
(function () {
  'use strict';
  var W = window;
  if (W.LucaOneArt) return;

  var C = {
    skin0: '#F6FAFF', skin1: '#DCE8FD', skin2: '#B9D0F7', skin3: '#8FAEE8', skinLine: '#7F9DDA',
    hair0: '#56628A', hair1: '#2D3450', hair2: '#161A2A', brow: '#1B2034',
    iris0: '#A8F5CF', iris1: '#38B57D', iris2: '#14694A', iris3: '#0B3A2A', ink: '#141A2C',
    jk0: '#4B505C', jk1: '#393D47', jk2: '#282B33', jkHi: '#666C7A',
    knit0: '#45C487', knit1: '#2BA36A', knit2: '#1D7A4D',
    tr0: '#3A3F4B', tr1: '#272A33',
    shoe0: '#FFFFFF', shoe1: '#E2E9F3', sole: '#CBD5E3',
    bag0: '#FCFBF8', bag1: '#ECE8DF', bag2: '#D9D3C6'
  };

  function defs(p) {
    return '<defs>' +
      '<radialGradient id="' + p + 'skin" cx="94" cy="88" r="86" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="' + C.skin0 + '"/><stop offset=".4" stop-color="' + C.skin1 + '"/><stop offset=".74" stop-color="' + C.skin2 + '"/><stop offset="1" stop-color="' + C.skin3 + '"/></radialGradient>' +
      '<radialGradient id="' + p + 'skinS" cx="118" cy="90" r="88" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="' + C.skin0 + '"/><stop offset=".38" stop-color="' + C.skin1 + '"/><stop offset=".72" stop-color="' + C.skin2 + '"/><stop offset="1" stop-color="' + C.skin3 + '"/></radialGradient>' +
      '<radialGradient id="' + p + 'glow" cx="100" cy="100" r="80" gradientUnits="userSpaceOnUse"><stop offset=".5" stop-color="#CFE0FF" stop-opacity=".7"/><stop offset=".74" stop-color="#C4D8FF" stop-opacity=".22"/><stop offset="1" stop-color="#C4D8FF" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + p + 'aura" cx="100" cy="176" r="150" gradientTransform="matrix(.62 0 0 1 38 0)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#D2E3FF" stop-opacity=".66"/><stop offset=".55" stop-color="#C2D7FF" stop-opacity=".22"/><stop offset="1" stop-color="#C2D7FF" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + p + 'hair" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="' + C.hair0 + '"/><stop offset=".42" stop-color="' + C.hair1 + '"/><stop offset="1" stop-color="' + C.hair2 + '"/></linearGradient>' +
      '<radialGradient id="' + p + 'iris" cx=".5" cy=".78" r=".76"><stop offset="0" stop-color="' + C.iris0 + '"/><stop offset=".4" stop-color="' + C.iris1 + '"/><stop offset=".78" stop-color="' + C.iris2 + '"/><stop offset="1" stop-color="' + C.iris3 + '"/></radialGradient>' +
      '<linearGradient id="' + p + 'white" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D3E2FF"/><stop offset=".42" stop-color="#FFFFFF"/></linearGradient>' +
      '<linearGradient id="' + p + 'lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E4EEFF"/><stop offset="1" stop-color="#C3D6F8"/></linearGradient>' +
      '<radialGradient id="' + p + 'blush" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#F59BCB" stop-opacity=".5"/><stop offset="1" stop-color="#F59BCB" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + p + 'jk" x1="0" y1="0" x2="1" y2=".4"><stop offset="0" stop-color="' + C.jk0 + '"/><stop offset=".5" stop-color="' + C.jk1 + '"/><stop offset="1" stop-color="' + C.jk2 + '"/></linearGradient>' +
      '<linearGradient id="' + p + 'lap" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5C6270"/><stop offset="1" stop-color="#3A3E48"/></linearGradient>' +
      '<linearGradient id="' + p + 'knit" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="' + C.knit0 + '"/><stop offset=".55" stop-color="' + C.knit1 + '"/><stop offset="1" stop-color="' + C.knit2 + '"/></linearGradient>' +
      '<linearGradient id="' + p + 'shoe" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="' + C.shoe0 + '"/><stop offset=".7" stop-color="#F1F5FA"/><stop offset="1" stop-color="' + C.shoe1 + '"/></linearGradient>' +
      '<linearGradient id="' + p + 'hand" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#EEF4FF"/><stop offset="1" stop-color="#A9C2F0"/></linearGradient>' +
      '<linearGradient id="' + p + 'bag" x1="0" y1="0" x2="1" y2=".2"><stop offset="0" stop-color="' + C.bag0 + '"/><stop offset=".7" stop-color="' + C.bag1 + '"/><stop offset="1" stop-color="' + C.bag2 + '"/></linearGradient>' +
      '<linearGradient id="' + p + 'sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9FB3E6" stop-opacity="0"/><stop offset=".5" stop-color="#A9BCF0" stop-opacity=".75"/><stop offset="1" stop-color="#9FB3E6" stop-opacity="0"/></linearGradient>' +
      // front eye clips
      '<clipPath id="' + p + 'eL"><path d="' + EYE_L + '"/></clipPath><clipPath id="' + p + 'eR"><path d="' + EYE_R + '"/></clipPath>' +
      '<clipPath id="' + p + 'eSn"><path d="' + EYE_SN + '"/></clipPath><clipPath id="' + p + 'eSf"><path d="' + EYE_SF + '"/></clipPath>' +
      '<clipPath id="' + p + 'mO"><path d="' + MOUTH_OPEN + '"/></clipPath><clipPath id="' + p + 'mT"><path d="' + MOUTH_TALK + '"/></clipPath>' +
      '</defs>';
  }

  // ---- shared shapes ----
  var EYE_L = 'M64.5 106C64.5 89 91.5 89 91.5 106C91.5 118 85.6 123 78 123C70.4 123 64.5 118 64.5 106Z';
  var EYE_R = 'M108.5 106C108.5 89 135.5 89 135.5 106C135.5 118 129.6 123 122 123C114.4 123 108.5 118 108.5 106Z';
  var EYE_SN = 'M97.5 106C97.5 89 122.5 89 122.5 106C122.5 117.6 117 123 110 123C103 123 97.5 117.6 97.5 106Z';   // side: near eye
  var EYE_SF = 'M133 106C133 89.6 151 89.6 151 106C151 117.4 147 123 142 123C137 123 133 117.4 133 106Z';         // side: far eye (foreshortened)
  var MOUTH_OPEN = 'M87.5 132C89.5 147 110.5 147 112.5 132C105 135 95 135 87.5 132Z';
  var MOUTH_TALK = 'M91.5 133C91.5 144 108.5 144 108.5 133C103 135 97 135 91.5 133Z';
  var HEAD = 'M100 46C136 46 158 70 158 102C158 126 148 142 132 148C122 152 111 153 100 153C89 153 78 152 68 148C52 142 42 126 42 102C42 70 64 46 100 46Z';
  var HEAD_S = 'M98 46C134 46 158 69 158.5 101C159 124 151 140 137 147.5C127 152.4 115 153.4 103 153.2C90 153 78 151 69 146C53 138 42 124 42 102C42 70 62 46 98 46Z';

  function spark(x, y, r, i, outline) {
    var a = r * .2;
    return '<path class="l1-spark" style="--i:' + i + '" d="M' + x + ' ' + (y - r) + 'C' + (x + a) + ' ' + (y - a) + ' ' + (x + a) + ' ' + (y - a) + ' ' + (x + r) + ' ' + y + 'C' + (x + a) + ' ' + (y + a) + ' ' + (x + a) + ' ' + (y + a) + ' ' + x + ' ' + (y + r) + 'C' + (x - a) + ' ' + (y + a) + ' ' + (x - a) + ' ' + (y + a) + ' ' + (x - r) + ' ' + y + 'C' + (x - a) + ' ' + (y - a) + ' ' + (x - a) + ' ' + (y - a) + ' ' + x + ' ' + (y - r) + 'Z" fill="' + (outline ? '#FFFFFF' : '#B7CCF6') + '"' + (outline ? ' stroke="#A9C0F2" stroke-width=".8"' : '') + '/>';
  }

  // ---- hands (drawn at a wrist pivot wx,wy pointing down; mirrored with sx = -1 for the other side) ----
  function hands(wx, wy, p, thumbSide) {
    var t = thumbSide;   // +1 thumb toward +x
    function X(x) { return wx + x * t; }
    return '' +
      // relaxed mitten
      '<g data-hand="relax"><path d="M' + X(-6) + ' ' + (wy - 1) + 'C' + X(-7.6) + ' ' + (wy + 7) + ' ' + X(-4.6) + ' ' + (wy + 13.6) + ' ' + X(0.6) + ' ' + (wy + 13.6) + 'C' + X(5.8) + ' ' + (wy + 13.6) + ' ' + X(7.4) + ' ' + (wy + 7) + ' ' + X(5.8) + ' ' + (wy - 1) + 'Z" fill="url(#' + p + 'hand)"/>' +
      '<path d="M' + X(4.6) + ' ' + (wy + 1.4) + 'C' + X(9.2) + ' ' + (wy + 2) + ' ' + X(9.6) + ' ' + (wy + 7) + ' ' + X(6.2) + ' ' + (wy + 8.6) + 'Z" fill="#C6D8FA"/>' +
      '<circle cx="' + X(-2) + '" cy="' + (wy + 5) + '" r=".9" fill="#fff" opacity=".85"/></g>' +
      // pointing: fist + index finger along the forearm
      '<g data-hand="point" style="display:none"><path d="M' + X(-6) + ' ' + (wy - 1) + 'C' + X(-7.4) + ' ' + (wy + 5.6) + ' ' + X(-4.8) + ' ' + (wy + 9.6) + ' ' + X(0.4) + ' ' + (wy + 9.6) + 'C' + X(5.6) + ' ' + (wy + 9.6) + ' ' + X(7.2) + ' ' + (wy + 5.6) + ' ' + X(5.8) + ' ' + (wy - 1) + 'Z" fill="url(#' + p + 'hand)"/>' +
      '<path d="M' + X(-1.2) + ' ' + (wy + 7) + 'L' + X(-1.2) + ' ' + (wy + 19.5) + '" stroke="#D2E1FC" stroke-width="4.6" stroke-linecap="round"/>' +
      '<path d="M' + X(-2.2) + ' ' + (wy + 9) + 'L' + X(-2.2) + ' ' + (wy + 18) + '" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>' +
      '<path d="M' + X(4.4) + ' ' + (wy + 1) + 'C' + X(8.4) + ' ' + (wy + 2) + ' ' + X(8.2) + ' ' + (wy + 6.4) + ' ' + X(4.6) + ' ' + (wy + 7) + 'Z" fill="#C6D8FA"/></g>' +
      // open palm (wave, stop, present)
      '<g data-hand="open" style="display:none"><path d="M' + X(-6.4) + ' ' + (wy - 1) + 'C' + X(-9) + ' ' + (wy + 6) + ' ' + X(-8.6) + ' ' + (wy + 14) + ' ' + X(-5.6) + ' ' + (wy + 16.4) + 'C' + X(-3.6) + ' ' + (wy + 18) + ' ' + X(-1.6) + ' ' + (wy + 16.8) + ' ' + X(-1.2) + ' ' + (wy + 14.6) + 'C' + X(-0.6) + ' ' + (wy + 18.2) + ' ' + X(3.4) + ' ' + (wy + 18.2) + ' ' + X(3.8) + ' ' + (wy + 14.4) + 'C' + X(5.6) + ' ' + (wy + 16.4) + ' ' + X(8.4) + ' ' + (wy + 14.6) + ' ' + X(7.6) + ' ' + (wy + 11) + 'C' + X(7.2) + ' ' + (wy + 6) + ' ' + X(6.8) + ' ' + (wy + 2) + ' ' + X(5.8) + ' ' + (wy - 1) + 'Z" fill="url(#' + p + 'hand)"/>' +
      '<path d="M' + X(5.6) + ' ' + (wy + 2.6) + 'C' + X(10.8) + ' ' + (wy + 1.4) + ' ' + X(12.6) + ' ' + (wy + 5.6) + ' ' + X(9.2) + ' ' + (wy + 8.8) + 'L' + X(6.8) + ' ' + (wy + 8.4) + 'Z" fill="#C6D8FA"/>' +
      '<path d="M' + X(-1.2) + ' ' + (wy + 9) + 'V' + (wy + 14) + 'M' + X(3.6) + ' ' + (wy + 9) + 'V' + (wy + 14) + '" stroke="#9DB7EA" stroke-width=".8" stroke-linecap="round"/></g>' +
      // grip (holding the bag handles)
      '<g data-hand="grip" style="display:none"><path d="M' + X(-6) + ' ' + (wy - 1) + 'C' + X(-7.4) + ' ' + (wy + 6) + ' ' + X(-4.8) + ' ' + (wy + 10.6) + ' ' + X(0.4) + ' ' + (wy + 10.6) + 'C' + X(5.6) + ' ' + (wy + 10.6) + ' ' + X(7.2) + ' ' + (wy + 6) + ' ' + X(5.8) + ' ' + (wy - 1) + 'Z" fill="url(#' + p + 'hand)"/>' +
      '<path d="M' + X(-5.2) + ' ' + (wy + 6.6) + 'C' + X(-2) + ' ' + (wy + 8) + ' ' + X(2.4) + ' ' + (wy + 8) + ' ' + X(5.4) + ' ' + (wy + 6.4) + '" fill="none" stroke="#9DB7EA" stroke-width=".9" stroke-linecap="round"/>' +
      '<path d="M' + X(4.4) + ' ' + (wy + 1) + 'C' + X(8.4) + ' ' + (wy + 2) + ' ' + X(8.2) + ' ' + (wy + 6.4) + ' ' + X(4.6) + ' ' + (wy + 7) + 'Z" fill="#C6D8FA"/></g>';
  }

  // ---- the shopping bag, drawn with its grip point at 0,0 hanging down ----
  function bag(p) {
    return '<g data-r="bagItems">' +
        '<g data-bag="1"><path d="M-8 9C-10 1 -4 -3 -1 2C0 -4 7 -3 6 4C9 1 12 6 8 10Z" fill="#BDEBD3" stroke="#93D4B4" stroke-width=".7"/></g>' +
        '<g data-bag="2"><rect x="-3.5" y="0" width="12" height="11" rx="1.4" fill="#2E323B" transform="rotate(-8 2 6)"/><path d="M2.4 -.2V11.4" stroke="' + C.knit1 + '" stroke-width="2" transform="rotate(-8 2 6)"/><path d="M-1 1.2 2.4 -2 5.8 1.2" fill="none" stroke="' + C.knit0 + '" stroke-width="1.3" stroke-linecap="round" transform="rotate(-8 2 6)"/></g>' +
        '<g data-bag="3"><path d="M-13 10C-14 2 -9 -2 -6 3C-4 -1 1 1 0 7Z" fill="#E4EAF4" stroke="#C3CEE0" stroke-width=".7"/></g>' +
        '<g data-bag="4"><rect x="-11" y="-3" width="9" height="13" rx="1.2" fill="#F7F7F4" stroke="#C9CFD9" stroke-width=".7" transform="rotate(10 -6 4)"/><path d="M-9 1H-4M-9 4H-5" stroke="#9AA6BA" stroke-width=".8" transform="rotate(10 -6 4)"/></g>' +
      '</g>' +
      '<path d="M-2.6 1.5C-6 3 -10 6 -11.5 11.5M2.6 1.5C6 3 10 6 11.5 11.5" fill="none" stroke="#2A2D35" stroke-width="1.7" stroke-linecap="round"/>' +
      '<g data-r="bagBody"><path d="M-15 11H15L16.6 47.5C16.7 49.4 15.4 50.6 13.6 50.6H-13.6C-15.4 50.6 -16.7 49.4 -16.6 47.5Z" fill="url(#' + p + 'bag)" stroke="#CFC8B9" stroke-width=".8"/>' +
      '<path d="M-15 11H15L15.2 15.4H-15.2Z" fill="#F1EDE5"/><path d="M-15.2 15.4H15.2" stroke="#D6CFC1" stroke-width=".7"/>' +
      '<path d="M9 16.5L10.4 49.4" stroke="#E2DCD0" stroke-width="1"/>' +
      // the "G" mark: counter-mirrored by the rig when he faces left, so it always reads the right way round
      '<g data-r="bagLogo"><circle cx="-0.6" cy="31" r="6.4" fill="none" stroke="#2A2D35" stroke-width="1.2"/>' +
      '<path d="M2.4 28.4C1.4 26.9 -0.2 26.3 -1.6 26.6C-4 27.1 -5.1 29.2 -5 31.2C-4.9 33.6 -3.1 35.4 -0.8 35.4C1.2 35.4 2.8 34 3 31.6H-0.4" fill="none" stroke="#2A2D35" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/></g>' +
      '<path d="M-6 44H5" stroke="' + C.knit1 + '" stroke-width="1.1" stroke-linecap="round" opacity=".8"/></g>' +
      '<g data-r="bagBadge" style="display:none"><circle cx="13.5" cy="13" r="6.2" fill="#1E2129" stroke="#fff" stroke-width="1.4"/><text data-r="bagN" x="13.5" y="15.7" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="7.4" font-weight="700" fill="#fff">1</text></g>';
  }

  // ---- FRONT rig ----
  function frontLeg(p, x, side) {
    // side: -1 = viewer's left leg, +1 = viewer's right leg. Thigh 226->264, shin 264->298 (solid fills keep the knee seamless).
    var o = side < 0 ? -1 : 1;
    return '<g data-r="fTh' + side + '"><path d="M' + (x - 9) + ' 220H' + (x + 9) + 'L' + (x + 8.4) + ' 264A8.4 8.4 0 0 1 ' + (x - 8.4) + ' 264Z" fill="' + C.tr0 + '"/>' +
      '<path d="M' + (x + 3.6 * o) + ' 222L' + (x + 8.4 * o) + ' 222L' + (x + 8 * o) + ' 262L' + (x + 4 * o) + ' 262Z" fill="' + C.tr1 + '" opacity=".55"/>' +
      '<g data-r="fSh' + side + '"><path d="M' + (x - 8.4) + ' 264A8.4 8.4 0 0 1 ' + (x + 8.4) + ' 264L' + (x + 7.8) + ' 297.6H' + (x - 7.8) + 'Z" fill="' + C.tr0 + '"/>' +
        '<path d="M' + (x + 3.4 * o) + ' 266L' + (x + 8 * o) + ' 266L' + (x + 7.6 * o) + ' 297H' + (x + 3.4 * o) + 'Z" fill="' + C.tr1 + '" opacity=".55"/>' +
        '<path d="M' + (x - 2.6 * o) + ' 268V292" stroke="#4E5462" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>' +
        '<path d="M' + (x - 6.6) + ' 296.6H' + (x + 6.6) + 'V301H' + (x - 6.6) + 'Z" fill="' + C.knit1 + '"/>' +
        '<g transform="translate(' + (x + 2.6 * o) + ' 0)">' +
          '<path d="M-16.4 312C-17.4 303.4 -11 297.6 0 297.6C11 297.6 17.4 303.4 16.4 312Z" fill="url(#' + p + 'shoe)" stroke="#CDD6E3" stroke-width=".7"/>' +
          '<path d="M-6.8 299.6C-2.6 298.2 2.6 298.2 6.8 299.6L5.4 305C1.8 304 -1.8 304 -5.4 305Z" fill="#F3F6FA" stroke="#D3DBE7" stroke-width=".6"/>' +
          '<path d="M-4.4 301.2H4.4M-4.6 303.2H4.6" stroke="#AEBACC" stroke-width=".9" stroke-linecap="round"/>' +
          '<path d="M' + (14.4 * o) + ' 307.4C' + (13 * o) + ' 304.2 ' + (10.8 * o) + ' 302.2 ' + (8 * o) + ' 301.2" fill="none" stroke="' + C.knit1 + '" stroke-width="1.7" stroke-linecap="round"/>' +
          '<path d="M-17.2 309.2H17.2V312.4C17.2 313.8 16.2 314.8 14.6 314.8H-14.6C-16.2 314.8 -17.2 313.8 -17.2 312.4Z" fill="' + C.sole + '"/>' +
          '<path d="M-17 309.2H17" stroke="#A9B6C9" stroke-width=".7"/>' +
          '<path d="' + (o > 0 ? 'M-8 300.6C-11 301.8 -13 303.8 -14 306.4' : 'M8 300.6C11 301.8 13 303.8 14 306.4') + '" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>' +
        '</g>' +
      '</g></g>';
  }

  function sleeve(x1, y1, x2, y2, w, fill, line) {
    var d = 'M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2;
    return '<path d="' + d + '" stroke="' + (line || '#191B21') + '" stroke-width="' + (w + 1.8) + '" stroke-linecap="round"/><path d="' + d + '" stroke="' + fill + '" stroke-width="' + w + '" stroke-linecap="round"/>';
  }
  function frontArm(p, side) {
    // side -1: free arm, shoulder 72,168 (viewer's left). side +1: bag arm, shoulder 128,168.
    var sx = side < 0 ? 72 : 128, ey = 195, wy = 221;
    var id = side < 0 ? 'R' : 'L';
    return '<g data-r="fUa' + id + '">' + sleeve(sx, 167, sx, ey, 13.6, '#444853') +
      '<path d="M' + (sx - 3.6 * side) + ' 171V' + (ey - 3) + '" stroke="#5C6270" stroke-width="1.5" stroke-linecap="round" opacity=".75"/>' +
      '<g data-r="fFa' + id + '">' + sleeve(sx, ey, sx, wy - 3, 12.6, '#3C4049') +
        '<path d="M' + (sx - 3.4 * side) + ' ' + (ey + 3) + 'V' + (wy - 6) + '" stroke="#555B68" stroke-width="1.3" stroke-linecap="round" opacity=".6"/>' +
        '<path d="M' + (sx - 6.2) + ' ' + (wy - 4.8) + 'H' + (sx + 6.2) + 'V' + (wy + 1) + 'H' + (sx - 6.2) + 'Z" fill="' + C.knit1 + '"/>' +
        '<path d="M' + (sx - 3) + ' ' + (wy - 4) + 'V' + (wy) + 'M' + sx + ' ' + (wy - 4) + 'V' + wy + 'M' + (sx + 3) + ' ' + (wy - 4) + 'V' + wy + '" stroke="' + C.knit2 + '" stroke-width=".7"/>' +
        '<g data-r="fHd' + id + '">' + hands(sx, wy, p, -side) +
          (side > 0 ? '<g data-r="fBag" transform="translate(' + sx + ' ' + (wy + 6) + ')">' + bag(p) + '</g>' : '') +
        '</g>' +
      '</g></g>';
  }

  function frontHead(p) {
    return '<g data-r="fHead">' +
      '<circle cx="100" cy="100" r="78" fill="url(#' + p + 'glow)"/>' +
      // ears
      '<path d="M46.5 101C38 98.5 34.2 106 35.8 113.4C37.4 120.6 43 123.6 48.4 119.6Z" fill="url(#' + p + 'skin)"/>' +
      '<path d="M43.6 106.4C40.8 106.4 39.8 110.4 40.8 113.6C41.6 116 43 117 44.6 116.6" fill="none" stroke="' + C.skinLine + '" stroke-width="1.4" stroke-linecap="round"/>' +
      '<path d="M153.5 101C162 98.5 165.8 106 164.2 113.4C162.6 120.6 157 123.6 151.6 119.6Z" fill="url(#' + p + 'skin)"/>' +
      '<path d="M156.4 106.4C159.2 106.4 160.2 110.4 159.2 113.6C158.4 116 157 117 155.4 116.6" fill="none" stroke="' + C.skinLine + '" stroke-width="1.4" stroke-linecap="round"/>' +
      // face
      '<path d="' + HEAD + '" fill="url(#' + p + 'skin)"/>' +
      '<path d="M152.6 88C157 100 156.6 117 150.6 129" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>' +
      '<path d="M48 119C51.6 131 59 140 70 145" fill="none" stroke="#EEF4FF" stroke-width="1.8" stroke-linecap="round" opacity=".5"/>' +
      '<path d="M76 149C86 152.4 114 152.4 124 149" fill="none" stroke="' + C.skinLine + '" stroke-width="1.6" stroke-linecap="round" opacity=".35"/>' +
      '<g class="l1-skinspark" fill="#fff" opacity=".8"><circle cx="146" cy="121" r="1.1"/><circle cx="56" cy="113" r=".8"/><circle cx="120" cy="146" r=".8"/></g>' +
      // cheeks
      '<g data-r="fBlush"><ellipse cx="61" cy="128" rx="10.5" ry="6.2" fill="url(#' + p + 'blush)"/><ellipse cx="139" cy="128" rx="10.5" ry="6.2" fill="url(#' + p + 'blush)"/></g>' +
      // eyes
      eye(p, 'L', EYE_L, 78, 79, 'eL', -1) + eye(p, 'R', EYE_R, 122, 121, 'eR', 1) +
      // nose
      '<path d="M96.6 121.6C98.6 124 101.4 124 103.4 121.6" fill="none" stroke="#86A2DC" stroke-width="1.9" stroke-linecap="round"/>' +
      '<circle cx="101.2" cy="119" r="1.2" fill="#fff" opacity=".75"/>' +
      // mouths
      mouths(p, 100) +
      // hair (front): a swept, clumped quiff with faded sides
      '<path d="M47 104C42 94 41 80 44 68C48 54 58 43 72 37C84 31 98 28 110 27C118 20 128 14 140 14C152 14 161 22 163 34C165 46 162 58 161 70C160 80 159 90 157 100C155.5 101.6 153.8 101.2 153 99.6C152.6 92 151.4 86 148.6 80.4C146.4 76 143.4 72.6 140 70.6C138.6 74.6 136.4 77.6 133.6 79.6C134.4 75 134 71.4 132 68.6C124 65 114 64.6 104 66.6C100.4 70 96.4 72.4 92 73.6C93.4 71 93.6 69 93 67.6C82 70 70 74.4 62 80.6C57 84.6 53.4 90 51.6 96.4C50.6 100 49.4 103 47 104Z" fill="url(#' + p + 'hair)"/>' +
      '<path d="M47 104C42 94 41 82 43.4 72C46 73.4 48.6 74 51.4 74C50 80 49.6 88 51.6 96.4C50.6 100 49.4 103 47 104ZM157 100C155.5 101.6 153.8 101.2 153 99.6C152.6 92 151.4 86 148.6 80.4C152 80 155.4 79 158.6 77.4C158.4 85 158 92 157 100Z" fill="#46506E" opacity=".85"/>' +
      '<path d="M62 80.6C68 64 82 50 102 40C110 36 118 34 126 33C112 40 98 50 88 62C82 69 78 74 76 76Z" fill="#3A4363"/>' +
      '<path d="M93 67.6C98 54 112 38 132 26C142 20 152 20 159 27C150 26 141 29 133 35C121 44 110 56 104 66.6Z" fill="#46527A"/>' +
      '<path d="M132 68.6C136 60 144 52 154 50C150 56 146 64 140 70.6C138.6 74.6 136.4 77.6 133.6 79.6C134.4 75 134 71.4 132 68.6Z" fill="#3A4363"/>' +
      '<path d="M68 72C78 56 96 44 118 36" fill="none" stroke="#8395C8" stroke-width="2.2" stroke-linecap="round" opacity=".55"/>' +
      '<path d="M104 58C114 43 128 31 147 25.6" fill="none" stroke="#AFC0F0" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>' +
      '<path d="M58 54C68 44 82 38 98 34.6" fill="none" stroke="#6D7CAA" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>' +
      '<path d="M88 62C98 50 112 40 126 33" fill="none" stroke="#0E111C" stroke-width="1.3" stroke-linecap="round" opacity=".55"/>' +
      '<path d="M104 66.6C110 56 121 44 133 35" fill="none" stroke="#0E111C" stroke-width="1.2" stroke-linecap="round" opacity=".5"/>' +
      '<path d="M140 70.6C144 63 149 57 155 53" fill="none" stroke="#0E111C" stroke-width="1.1" stroke-linecap="round" opacity=".45"/>' +
      // brows
      '<g data-r="fBrowL"><path d="M63.4 84C67.6 77 80.4 74.6 91.4 78.6C92.8 79.2 92.6 81.6 91.2 81.8C81.6 79.6 70.4 80.6 65.6 85.6C64.4 86.8 62.8 85.6 63.4 84Z" fill="' + C.brow + '"/></g>' +
      '<g data-r="fBrowR"><path d="M136.6 84C132.4 77 119.6 74.6 108.6 78.6C107.2 79.2 107.4 81.6 108.8 81.8C118.4 79.6 129.6 80.6 134.4 85.6C135.6 86.8 137.2 85.6 136.6 84Z" fill="' + C.brow + '"/></g>' +
      '</g>';
  }

  function eye(p, id, shape, cx, irisX, clip, side) {
    return '<g data-r="fEye' + id + '"><path d="' + shape + '" fill="url(#' + p + 'white)"/>' +
      '<g clip-path="url(#' + p + clip + ')">' +
        '<g data-r="fPup' + id + '"><circle cx="' + irisX + '" cy="108" r="10.2" fill="url(#' + p + 'iris)"/><circle cx="' + irisX + '" cy="108.4" r="5.3" fill="#0A1B16"/>' +
          '<circle cx="' + (irisX + 3.8) + '" cy="103.4" r="3.5" fill="#fff"/><circle cx="' + (irisX - 3.6) + '" cy="112" r="1.4" fill="#fff" opacity=".9"/></g>' +
        '<g data-r="fLid' + id + '"><path d="M' + (cx - 16) + ' 86H' + (cx + 16) + 'V89.4H' + (cx - 16) + 'Z" fill="url(#' + p + 'lid)"/><path d="M' + (cx - 14) + ' 89.4H' + (cx + 14) + '" stroke="' + C.ink + '" stroke-width="2.2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></g>' +
        '<g data-r="fLow' + id + '"><path d="M' + (cx - 16) + ' 121H' + (cx + 16) + 'V124H' + (cx - 16) + 'Z" fill="#CFE0FC"/><path d="M' + (cx - 13) + ' 121H' + (cx + 13) + '" stroke="#90AADF" stroke-width="1.2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></g>' +
      '</g>' +
      // upper rim (thicker on top, thin at the corners)
      '<path d="M' + (cx - 14.2) + ' 107C' + (cx - 14.6) + ' 86.6 ' + (cx + 14.6) + ' 86.6 ' + (cx + 14.2) + ' 107C' + (cx + 13.8) + ' 107.4 ' + (cx + 13.4) + ' 107.2 ' + (cx + 13.5) + ' 106C' + (cx + 13.5) + ' 89.2 ' + (cx - 13.5) + ' 89.2 ' + (cx - 13.5) + ' 106C' + (cx - 13.4) + ' 107.2 ' + (cx - 13.8) + ' 107.4 ' + (cx - 14.2) + ' 107Z" fill="' + C.ink + '"/>' +
      '</g>';
  }

  function mouths(p, mx) {
    var o = mx - 100;
    function T(d) { return o ? ' transform="translate(' + o + ' 0)"' : ''; }
    return '<g data-r="fMouth"' + T() + '>' +
      '<g data-m="smile"><path d="M90.6 133.4C94.4 139.8 105.6 139.8 109.4 133.4" fill="none" stroke="#1F2440" stroke-width="2.6" stroke-linecap="round"/><path d="M89.4 132.2C89 133.6 89.4 134.6 90.4 135" fill="none" stroke="#8EA6DC" stroke-width="1.1" stroke-linecap="round"/><path d="M110.6 132.2C111 133.6 110.6 134.6 109.6 135" fill="none" stroke="#8EA6DC" stroke-width="1.1" stroke-linecap="round"/></g>' +
      '<g data-m="open" style="display:none"><path d="' + MOUTH_OPEN + '" fill="#1F2440"/><g clip-path="url(#' + p + 'mO)"><path d="M86 130H114V136.4C105 138 95 138 86 136.4Z" fill="#fff"/><ellipse cx="100" cy="146" rx="9" ry="5.6" fill="#F489B3"/></g></g>' +
      '<g data-m="talk" style="display:none"><path d="' + MOUTH_TALK + '" fill="#1F2440"/><g clip-path="url(#' + p + 'mT)"><path d="M90 131H110V136C104 137.2 96 137.2 90 136Z" fill="#fff"/><ellipse cx="100" cy="143.6" rx="7.4" ry="4.8" fill="#F489B3"/></g></g>' +
      '<g data-m="o" style="display:none"><ellipse cx="100" cy="137.6" rx="4.6" ry="5.6" fill="#1F2440"/><ellipse cx="100" cy="140.6" rx="2.8" ry="1.7" fill="#F489B3"/></g>' +
      '<g data-m="ee" style="display:none"><path d="M91 133C96 137.6 104 137.6 109 133C108 139.4 92 139.4 91 133Z" fill="#1F2440"/><path d="M92.4 133.8C96.6 136.4 103.4 136.4 107.6 133.8L107 135.2C103 137 97 137 93 135.2Z" fill="#fff"/></g>' +
      '<g data-m="flat" style="display:none"><path d="M93 136H107" stroke="#1F2440" stroke-width="2.6" stroke-linecap="round"/></g>' +
      '<g data-m="worry" style="display:none"><path d="M91.6 138C94.6 134.4 97.6 134.4 100 136.6C102.4 138.8 105.4 138.6 108.4 135" fill="none" stroke="#1F2440" stroke-width="2.4" stroke-linecap="round"/></g>' +
      '<g data-m="sad" style="display:none"><path d="M93 139C96.6 134.6 103.4 134.6 107 139" fill="none" stroke="#1F2440" stroke-width="2.5" stroke-linecap="round"/></g>' +
      '<g data-m="smirk" style="display:none"><path d="M91.4 135.6C96 139.6 104 139 110.2 131.6" fill="none" stroke="#1F2440" stroke-width="2.6" stroke-linecap="round"/><path d="M111.2 130.4C112 131.8 111.8 133 110.8 133.6" fill="none" stroke="#8EA6DC" stroke-width="1.1" stroke-linecap="round"/></g>' +
      '<g data-m="hmm" style="display:none"><path d="M97 137.4C100.6 135.6 104.4 135.6 107.6 137" fill="none" stroke="#1F2440" stroke-width="2.4" stroke-linecap="round"/></g>' +
      '</g>';
  }

  // ---- hanging from a ledge (the page header): both arms straight up behind the head, hands curled over the edge.
  // The head hides most of each sleeve, so only the forearms and gripping hands show above his hair. Hand contact at y=0.
  function gripUp(wx, wy, t) {   // a gripping hand with the fingers curled up and over (mirrored by t)
    function X(x) { return wx + x * t; }
    return '<path d="M' + X(-6.2) + ' ' + (wy + 1) + 'C' + X(-7.6) + ' ' + (wy - 6) + ' ' + X(-5) + ' ' + (wy - 10.8) + ' ' + X(0.4) + ' ' + (wy - 10.8) + 'C' + X(5.8) + ' ' + (wy - 10.8) + ' ' + X(7.4) + ' ' + (wy - 6) + ' ' + X(6) + ' ' + (wy + 1) + 'Z" fill="#E4EEFF"/>' +
      '<path d="M' + X(-5.6) + ' ' + (wy - 7.4) + 'C' + X(-2.2) + ' ' + (wy - 9.6) + ' ' + X(2.6) + ' ' + (wy - 9.6) + ' ' + X(5.6) + ' ' + (wy - 7.2) + '" fill="none" stroke="#9DB7EA" stroke-width=".9" stroke-linecap="round"/>' +
      '<path d="M' + X(-3.4) + ' ' + (wy - 10.4) + 'V' + (wy - 8) + 'M' + X(0.4) + ' ' + (wy - 10.8) + 'V' + (wy - 8.2) + 'M' + X(3.8) + ' ' + (wy - 10.4) + 'V' + (wy - 8) + '" stroke="#B7CBF2" stroke-width=".7" stroke-linecap="round"/>' +
      '<path d="M' + X(-5) + ' ' + (wy - 1) + 'C' + X(-9) + ' ' + (wy - 2) + ' ' + X(-9.4) + ' ' + (wy - 6.6) + ' ' + X(-5.8) + ' ' + (wy - 7.6) + 'Z" fill="#C6D8FA"/>';
  }
  function hangArm(side) {
    var sx = side < 0 ? 76 : 124, hx = side < 0 ? 56 : 144, wy = 12;
    return '<g data-r="' + (side < 0 ? 'fHangL' : 'fHangR') + '">' +
      sleeve(sx, 170, hx + (sx - hx) * .07, wy + 6, 13.2, '#444853') +
      '<path d="M' + (hx - 6.2) + ' ' + (wy + 2.4) + 'H' + (hx + 6.2) + 'V' + (wy + 8) + 'H' + (hx - 6.2) + 'Z" fill="' + C.knit1 + '" transform="rotate(' + (side < 0 ? 7 : -7) + ' ' + hx + ' ' + (wy + 5) + ')"/>' +
      gripUp(hx, wy, side < 0 ? 1 : -1) +
      '</g>';
  }

  function front(p) {
    return '<g data-r="front">' +
      '<g data-r="fLegs">' + frontLeg(p, 91, -1) + frontLeg(p, 109, 1) + '</g>' +
      '<g data-r="fUpper">' +
        '<g data-r="fHang" style="display:none">' + hangArm(-1) + hangArm(1) + '</g>' +
        '<g data-r="fSlotBack"></g>' +
        // torso
        '<path d="M92 144H108L107.4 163H92.6Z" fill="#A7C0EE"/>' +
        '<path d="M92 150.6C96 153.6 104 153.6 108 150.6V155C104 157.4 96 157.4 92 155Z" fill="#91ACE4" opacity=".7"/>' +
        '<path d="M84.6 157C90 152.6 110 152.6 115.4 157L117 214H83Z" fill="url(#' + p + 'knit)"/>' +
        '<path d="M88.4 152.6C94.6 157.4 105.4 157.4 111.6 152.6L113.4 159.4C105 164.4 95 164.4 86.6 159.4Z" fill="' + C.knit0 + '"/>' +
        '<path d="M90 155.4V160.6M93.6 157V162.4M97.2 157.8V163.4M100.8 158V163.6M104.4 157.8V163.4M108 157V162.4M111.4 155.6V160.8" stroke="' + C.knit2 + '" stroke-width=".9" stroke-linecap="round" opacity=".7"/>' +
        '<path d="M96 170V196M100 168V200M104 170V196" stroke="' + C.knit2 + '" stroke-width=".7" opacity=".35"/>' +
        '<path d="M86 158C77.4 159.8 70.4 163.6 67.4 171C64.8 180 64.8 196 65.8 212L66.6 228.6C77.4 233 89 234.4 100 234.4C111 234.4 122.6 233 133.4 228.6L134.2 212C135.2 196 135.2 180 132.6 171C129.6 163.6 122.6 159.8 114 158L108.6 160L100 202L91.4 160Z" fill="url(#' + p + 'jk)"/>' +
        '<path d="M129.6 170C132.6 178 133.4 192 133 208C132.8 216 133 222 133.4 228.6C130.4 229.8 127.4 230.8 124.4 231.4C126.4 212 127.4 190 129.6 170Z" fill="#202228" opacity=".45"/>' +
        '<path d="M91.4 159.6L86 158.4L80.4 170.6L86.2 173.8L82.8 180.4L100 205Z" fill="url(#' + p + 'lap)"/>' +
        '<path d="M108.6 159.6L114 158.4L119.6 170.6L113.8 173.8L117.2 180.4L100 205Z" fill="url(#' + p + 'lap)"/>' +
        '<path d="M86 158.4L80.4 170.6L86.2 173.8L82.8 180.4L100 205" fill="none" stroke="#727988" stroke-width=".9" stroke-linejoin="round" opacity=".8"/>' +
        '<path d="M114 158.4L119.6 170.6L113.8 173.8L117.2 180.4L100 205" fill="none" stroke="#1E2027" stroke-width=".9" stroke-linejoin="round" opacity=".7"/>' +
        '<path d="M100 205V218M100 218L93 234M100 218L107 234" fill="none" stroke="#1F2127" stroke-width="1.1" stroke-linecap="round"/>' +
        '<path d="M93.4 234.2L100 219L106.6 234.2Z" fill="' + C.tr1 + '"/>' +
        '<circle cx="100" cy="211.6" r="2.4" fill="#1B1D23"/><circle cx="99.4" cy="211" r=".7" fill="#7D8494"/>' +
        '<path d="M114.6 183.6H126.6" stroke="#1F2127" stroke-width="1.1" stroke-linecap="round"/>' +
        '<path d="M116.4 183.4L118.6 178.6L120.4 182L122.6 177.4L124.6 183.4Z" fill="#EEF2F8"/>' +
        '<path d="M73 214.4H86.4M113.6 214.4H127" stroke="#1F2127" stroke-width="1.1" stroke-linecap="round" opacity=".8"/>' +
        frontArm(p, 1) +
        frontHead(p) +
        '<g data-r="fSlotFront">' + frontArm(p, -1) + '</g>' +
      '</g>' +
    '</g>';
  }

  // ---- SIDE rig (facing right; mirrored by the host for left) ----
  function sideLeg(p, k) {
    // k: 'N' near or 'F' far. hip pivot 100,222. thigh down 43 -> knee 100,265. shin 41 -> ankle 100,306.
    var far = k === 'F', tr = far ? '#24272F' : C.tr0, sh = far ? '#1D2026' : C.tr1;
    return '<g data-r="sTh' + k + '"><path d="M90.6 216H109.4L109 265A9 9 0 0 1 91 265Z" fill="' + tr + '"/>' +
      '<path d="M90.8 222L95 222L95.4 263L91 263Z" fill="' + sh + '" opacity=".6"/>' +
      '<g data-r="sSh' + k + '"><path d="M91 265A9 9 0 0 1 109 265L108 300.6H92.4Z" fill="' + tr + '"/>' +
        '<path d="M91.2 268L95 268L95.4 300H92.4Z" fill="' + sh + '" opacity=".6"/>' +
        (far ? '' : '<path d="M104.4 270V295" stroke="#4E5462" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>') +
        '<path d="M93 299.6H107.4V305.4H93Z" fill="' + (far ? C.knit2 : C.knit1) + '"/>' +
        '<g data-r="sFt' + k + '">' + sideShoe(p, far) + '</g>' +
      '</g></g>';
  }

  function sideShoe(p, far) {
    // ankle at 100,306; heel back to x 89, toe to x 128, sole bottom y 313.6
    var f = far ? '#D5DDE8' : 'url(#' + p + 'shoe)';
    return '<path d="M90.6 300C88.6 303.6 88.2 309 89.2 311.6L127.6 311.6C130 311.6 131 308.6 129.2 306C126.6 302.4 121 300.4 115 299.4C110.4 298.6 106.8 297.2 104.2 295.6C99.6 294.4 93.2 295.6 90.6 300Z" fill="' + f + '"' + (far ? '' : ' stroke="#CDD6E3" stroke-width=".7"') + '/>' +
      (far ? '' : '<path d="M104.6 297.2C108 299.8 112.4 300.8 115.8 300.8" fill="none" stroke="#C6D0DE" stroke-width="1" stroke-linecap="round"/>' +
      '<path d="M106.8 298.2L108.6 302M110.4 299.4L111.8 302.8" stroke="#AEBACC" stroke-width=".9" stroke-linecap="round"/>' +
      '<path d="M112 306.6C116.4 304.6 121.6 304.6 126.4 306.6" fill="none" stroke="' + C.knit1 + '" stroke-width="1.5" stroke-linecap="round"/>' +
      '<path d="M93 301.6C95.6 298.8 98.6 298 102 298.4" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>') +
      '<path d="M88.2 309.2H129.6C129.8 312 128.8 313.8 126.6 313.8H90.4C88.8 313.8 88 311.8 88.2 309.2Z" fill="' + (far ? '#B6C2D2' : C.sole) + '"/>' +
      '<path d="M89.4 301.6C89.8 298.6 91.2 297 93.4 296.8L94.4 304.4L89.6 305.6Z" fill="' + (far ? C.knit2 : C.knit1) + '"/>';
  }

  function sideArm(p, k) {
    // near shoulder 101,170 ; far 97,169. upper 26 -> elbow, forearm 24 -> wrist.
    var far = k === 'F', sx = far ? 97 : 101, sy = far ? 169 : 170, ey = sy + 26, wy = ey + 24;
    return '<g data-r="sUa' + k + '">' + sleeve(sx, sy - 1, sx, ey, 13.2, far ? '#2B2E36' : '#444853', far ? '#15171C' : null) +
      (far ? '' : '<path d="M' + (sx + 3.4) + ' ' + (sy + 3) + 'V' + (ey - 3) + '" stroke="#5E6472" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>') +
      '<g data-r="sFa' + k + '">' + sleeve(sx, ey, sx, wy - 3, 12.4, far ? '#262930' : '#3C4049', far ? '#15171C' : null) +
        '<path d="M' + (sx - 6) + ' ' + (wy - 4.8) + 'H' + (sx + 6) + 'V' + (wy + 1) + 'H' + (sx - 6) + 'Z" fill="' + (far ? C.knit2 : C.knit1) + '"/>' +
        '<g data-r="sHd' + k + '">' + (far ? '<path d="M' + (sx - 5.6) + ' ' + (wy - 1) + 'C' + (sx - 7) + ' ' + (wy + 6.6) + ' ' + (sx - 4.4) + ' ' + (wy + 12.6) + ' ' + (sx + .4) + ' ' + (wy + 12.6) + 'C' + (sx + 5.2) + ' ' + (wy + 12.6) + ' ' + (sx + 6.8) + ' ' + (wy + 6.6) + ' ' + (sx + 5.4) + ' ' + (wy - 1) + 'Z" fill="#9AB3E4"/>' : hands(sx, wy, p, 1) +
          '<g data-r="sBag" transform="translate(' + sx + ' ' + (wy + 6) + ')">' + bag(p) + '</g>') +
        '</g>' +
      '</g></g>';
  }

  function sideHead(p) {
    return '<g data-r="sHead">' +
      '<circle cx="104" cy="100" r="78" fill="url(#' + p + 'glow)"/>' +
      '<path d="' + HEAD_S + '" fill="url(#' + p + 'skinS)"/>' +
      '<path d="M154 86C158.6 98 158.6 116 152.4 128" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>' +
      '<path d="M84 150.6C98 153.6 120 153.2 133 149" fill="none" stroke="' + C.skinLine + '" stroke-width="1.6" stroke-linecap="round" opacity=".35"/>' +
      // back hair (behind the ear): crown down to the nape
      '<path d="M61 134C50 124 43 108 43 92C43 68 56 48 80 37C94 30 108 26 121 22C129 16 141 13 151 15C161 17 167 26 167 38C167 52 163 64 161 76C160 84 159 92 157.4 98C155.6 99.2 154.2 98.4 153.6 96.8C153 90 151.4 84 148.6 79C146.6 82.4 144.4 85 141.6 86.6C142.2 82.4 142 78.6 140.6 75.6C132 70.6 122 68.4 112 69.4C105 70 98 72 92 75.6C87 78.6 83.6 83 81.6 88.6C80 93 79.4 99 78.4 104.4C77.6 108.4 76.6 112 75 115C73 112 71 110 68 109C66 118 66 126 68.6 133C66 134.6 63.4 135 61 134Z" fill="url(#' + p + 'hair)"/>' +
      '<path d="M78.4 104.4C77.6 108.4 76.6 112 75 115C73 112 71 110 68 109C67.8 104 68.6 98 70.6 93C73.6 92.8 77 92.4 80.6 91.4C79.8 95.4 79.2 100 78.4 104.4Z" fill="#46506E" opacity=".85"/>' +
      // near ear (on top of the back hair)
      '<path d="M70.6 99C60.6 95.6 54.6 103 56.2 111.4C57.8 119.4 64.4 123 71.4 118.6Z" fill="url(#' + p + 'skin)"/>' +
      '<path d="M66.6 104.4C62.8 104.2 61.4 109 62.6 112.8C63.4 115.4 65.2 116.6 67.2 116.2" fill="none" stroke="' + C.skinLine + '" stroke-width="1.5" stroke-linecap="round"/>' +
      '<g class="l1-skinspark" fill="#fff" opacity=".8"><circle cx="150" cy="122" r="1"/><circle cx="126" cy="146" r=".8"/></g>' +
      '<g data-r="sBlush"><ellipse cx="104" cy="129" rx="10" ry="5.8" fill="url(#' + p + 'blush)"/><ellipse cx="150" cy="128" rx="5.6" ry="5.4" fill="url(#' + p + 'blush)"/></g>' +
      // eyes
      '<g data-r="sEyeN"><path d="' + EYE_SN + '" fill="url(#' + p + 'white)"/><g clip-path="url(#' + p + 'eSn)">' +
        '<g data-r="sPupN"><circle cx="113.4" cy="108" r="9.8" fill="url(#' + p + 'iris)"/><circle cx="113.4" cy="108.4" r="5.1" fill="#0A1B16"/><circle cx="117" cy="103.6" r="3.4" fill="#fff"/><circle cx="110" cy="112" r="1.3" fill="#fff" opacity=".9"/></g>' +
        '<g data-r="sLidN"><path d="M94 86H126V89.4H94Z" fill="url(#' + p + 'lid)"/><path d="M96 89.4H124" stroke="' + C.ink + '" stroke-width="2.2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></g>' +
      '</g><path d="M96.8 107C96.4 86.6 123.6 86.6 123.2 107C122.8 107.4 122.4 107.2 122.5 106C122.5 89.2 97.5 89.2 97.5 106C97.6 107.2 97.2 107.4 96.8 107Z" fill="' + C.ink + '"/></g>' +
      '<g data-r="sEyeF"><path d="' + EYE_SF + '" fill="url(#' + p + 'white)"/><g clip-path="url(#' + p + 'eSf)">' +
        '<g data-r="sPupF"><ellipse cx="145.4" cy="108" rx="7.8" ry="9.6" fill="url(#' + p + 'iris)"/><ellipse cx="145.4" cy="108.4" rx="4" ry="5" fill="#0A1B16"/><circle cx="148.2" cy="103.6" r="2.8" fill="#fff"/></g>' +
        '<g data-r="sLidF"><path d="M130 86H154V89.4H130Z" fill="url(#' + p + 'lid)"/><path d="M132 89.4H152" stroke="' + C.ink + '" stroke-width="2.2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></g>' +
      '</g><path d="M132.4 107C132 87.2 151.8 87.2 151.6 107C151.2 107.4 150.9 107.2 151 106C151 89.8 133 89.8 133 106C133.1 107.2 132.8 107.4 132.4 107Z" fill="' + C.ink + '"/></g>' +
      // nose (3/4)
      '<path d="M128.4 113.6C131.6 117.4 133.4 120.6 131.2 123C129.6 124.6 126.6 124.4 124.8 123.2" fill="none" stroke="#86A2DC" stroke-width="1.9" stroke-linecap="round"/>' +
      '<circle cx="129.6" cy="116.6" r="1.1" fill="#fff" opacity=".8"/>' +
      mouths(p, 128) +
      // quiff locks on top
      '<path d="M72 84C78 66 92 50 112 40C120 36 128 34 136 33C122 40 108 50 98 62C92 69 88 76 86 80Z" fill="#3A4363"/>' +
      '<path d="M104 70C110 56 124 40 144 28C154 22 162 22 168 29C160 28 151 31 143 37C131 46 120 58 114 69Z" fill="#46527A"/>' +
      '<path d="M140.6 75.6C144 67 151 60 160 57.4C157 63 153 71 148.6 79C146.6 82.4 144.4 85 141.6 86.6C142.2 82.4 142 78.6 140.6 75.6Z" fill="#3A4363"/>' +
      '<path d="M78 76C88 60 106 48 128 40" fill="none" stroke="#8395C8" stroke-width="2.2" stroke-linecap="round" opacity=".55"/>' +
      '<path d="M114 60C124 45 138 33 157 27.6" fill="none" stroke="#AFC0F0" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>' +
      '<path d="M54 84C56 66 66 52 84 42" fill="none" stroke="#6D7CAA" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>' +
      '<path d="M98 64C108 52 122 42 136 35" fill="none" stroke="#0E111C" stroke-width="1.3" stroke-linecap="round" opacity=".55"/>' +
      // brows
      '<g data-r="sBrowN"><path d="M95.6 84.6C99.6 77.6 112 75.4 122.4 79.4C123.8 80 123.6 82.4 122.2 82.6C113 80.4 102.4 81.2 97.8 86.2C96.6 87.4 95 86.2 95.6 84.6Z" fill="' + C.brow + '"/></g>' +
      '<g data-r="sBrowF"><path d="M132.4 79.6C139.8 76.4 147.4 77 152.6 80.6C153.6 81.4 153 83.6 151.6 83.2C146.4 81.4 140 81.4 134 83C132.4 83.4 131.4 80.4 132.4 79.6Z" fill="' + C.brow + '"/></g>' +
      '</g>';
  }

  function side(p) {
    return '<g data-r="side" style="display:none">' +
      '<g data-r="sHip">' +
        sideArm(p, 'F') +
        sideLeg(p, 'F') +
        sideLeg(p, 'N') +
        '<g data-r="sUpper">' +
          // neck + torso (profile, facing right)
          '<path d="M97 142H111L110 164H97.6Z" fill="#A7C0EE"/>' +
          '<path d="M82.6 162C89 156 106 154 117 157C125.4 159.6 129.6 166.4 130.6 175.4C131.6 188 130.6 202 128.6 215.6L127.6 231.4C115 235.4 95 235.4 82 231.4L80 216.4C77.6 200.4 76.6 186.4 77.6 175.4C78.4 169 80 165 82.6 162Z" fill="url(#' + p + 'jk)"/>' +
          '<path d="M81 180C79.6 196 80.6 214 83.4 231.8C81.6 231.4 80.6 231 80 230.4L78.8 216C77 200 76.8 188 81 180Z" fill="#1F2127" opacity=".4"/>' +
          '<path d="M109 156.6C114.6 160 117.8 165 120.2 172L129.8 199C130.8 190 130.8 181 130.2 174.6C129.2 166 125 160 117.4 157.2Z" fill="url(#' + p + 'knit)"/>' +
          '<path d="M103.6 152.6C108.4 155.4 114 156.2 119.2 154.6L120.6 160.6C115 162.8 108.6 162 102.8 158.8Z" fill="' + C.knit0 + '"/>' +
          '<path d="M106.4 155V159.6M110 156V160.6M113.6 156.4V161M117 156V160.4" stroke="' + C.knit2 + '" stroke-width=".85" stroke-linecap="round" opacity=".7"/>' +
          '<path d="M108.4 157.4L105.4 169L111 171.6L109 178.2L129.4 202L120.2 172C118 165.6 114.4 160.6 108.4 157.4Z" fill="url(#' + p + 'lap)"/>' +
          '<path d="M105.4 169L111 171.6L109 178.2L129.4 202" fill="none" stroke="#7A8190" stroke-width=".9" stroke-linejoin="round" opacity=".7"/>' +
          '<circle cx="128" cy="211" r="2.3" fill="#1B1D23"/>' +
          '<path d="M107 215H124.6M84 222L84.8 231.4" stroke="#1F2127" stroke-width="1.1" stroke-linecap="round" opacity=".8"/>' +
          '<path d="M114.6 184.2L116.8 179.2L118.6 182.6L120.8 178.2L122.8 184Z" fill="#EEF2F8"/><path d="M113.4 184.4H124.4" stroke="#1F2127" stroke-width="1"/>' +
          sideHead(p) +
          sideArm(p, 'N') +
        '</g>' +
      '</g>' +
    '</g>';
  }

  function svg(p, opts) {
    opts = opts || {};
    var sparks = spark(18, 96, 7.5, 0, 1) + spark(182, 66, 6.5, 1) + spark(14, 198, 5, 2) + spark(188, 184, 7, 3, 1) + spark(28, 272, 4.5, 4, 1) + spark(174, 270, 5.5, 5) + spark(162, 20, 4.5, 6, 1) + spark(40, 30, 3.6, 7);
    return '<svg class="l1-svg" xmlns="http://www.w3.org/2000/svg" viewBox="' + (opts.viewBox || '0 0 200 320') + '" aria-hidden="true" focusable="false" overflow="visible">' + defs(p) +
      '<linearGradient id="' + p + 'tr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + C.tr0 + '"/><stop offset="1" stop-color="' + C.tr1 + '"/></linearGradient>' +
      '<g data-r="shadow"><ellipse cx="100" cy="313.4" rx="32" ry="4.6" fill="#132044" opacity=".16"/><ellipse cx="100" cy="313.4" rx="20" ry="2.6" fill="#132044" opacity=".16"/></g>' +
      '<g data-r="aura" class="l1-aura"><ellipse cx="100" cy="176" rx="96" ry="150" fill="url(#' + p + 'aura)"/>' + sparks + '</g>' +
      '<g data-r="fig">' + front(p) + side(p) + '</g>' +
      '<g data-r="fx"></g>' +
      '</svg>';
  }

  // ---------------- rig renderer ----------------
  function R(n) { return Math.round(n * 100) / 100; }
  function rot(a, x, y) { return 'rotate(' + R(a) + ' ' + x + ' ' + y + ')'; }

  function rig(svgEl) {
    var q = {};
    svgEl.querySelectorAll('[data-r]').forEach(function (el) { var k = el.getAttribute('data-r'); if (!q[k]) q[k] = el; });
    var hands = {};
    ['fHdR', 'fHdL', 'sHdN'].forEach(function (k) { if (!q[k]) return; hands[k] = {}; q[k].querySelectorAll(':scope > [data-hand]').forEach(function (h) { hands[k][h.getAttribute('data-hand')] = h; }); });
    var mouthSets = [];
    svgEl.querySelectorAll('[data-r="fMouth"]').forEach(function (m) { var s = {}; m.querySelectorAll('[data-m]').forEach(function (g) { s[g.getAttribute('data-m')] = g; }); mouthSets.push(s); });
    var bagItems = [].slice.call(svgEl.querySelectorAll('[data-bag]'));
    var bagLogos = [].slice.call(svgEl.querySelectorAll('[data-r="bagLogo"]')), bagNums = [].slice.call(svgEl.querySelectorAll('[data-r="bagN"]')), curMirror = 0;
    var cache = {};
    function T(k, v) { var el = q[k]; if (!el || cache[k] === v) return; cache[k] = v; el.setAttribute('transform', v); }
    function show(el, on) { var v = on ? '' : 'none'; if (el.style.display !== v) el.style.display = v; }
    var curHand = {}, curMouth = null, curBag = -1, armFront = null, curHang = null;

    function hand(k, shape) {
      if (!hands[k] || curHand[k] === shape) return; curHand[k] = shape;
      Object.keys(hands[k]).forEach(function (n) { show(hands[k][n], n === shape); });
    }

    return {
      el: q,
      render: function (P) {
        var t = P.turn;   // 0 front .. 1 side
        // whole figure: position offset, squash/stretch around the feet, facing mirror
        var fx = (t < .5 ? P.fFacing : P.facing);
        var sq = 1 - .5 * Math.sin(Math.PI * t);   // squeeze through the turn
        T('fig', 'translate(100 312) translate(' + R(P.dx) + ' ' + R(P.dy) + ') rotate(' + R(P.tilt) + ') scale(' + R(fx * P.sx * sq) + ' ' + R(P.sy) + ') translate(-100 -312)');
        show(q.front, t < .5); show(q.side, t >= .5);
        // text and marks on the bag must not read backwards when the figure is mirrored
        var mir = fx < 0 ? -1 : 1;
        if (mir !== curMirror) {
          curMirror = mir;
          bagLogos.forEach(function (g) { g.setAttribute('transform', mir < 0 ? 'translate(-0.6 31) scale(-1 1) translate(0.6 -31)' : ''); });
          bagNums.forEach(function (g) { g.setAttribute('transform', mir < 0 ? 'translate(13.5 0) scale(-1 1) translate(-13.5 0)' : ''); });
        }
        T('shadow', 'translate(100 313) scale(' + R(P.shadow) + ' ' + R(P.shadow) + ') translate(-100 -313)');
        q.shadow.style.opacity = P.shadowOp;
        if (t < .5) this.front(P); else this.side(P);
        // bag fill (both views)
        if (curBag !== P.bagN) {
          curBag = P.bagN;
          bagItems.forEach(function (b) { show(b, +b.getAttribute('data-bag') <= P.bagN); });
          svgEl.querySelectorAll('[data-r="bagBadge"]').forEach(function (b) { show(b, P.bagCount > 0); });
          svgEl.querySelectorAll('[data-r="bagN"]').forEach(function (b) { b.textContent = P.bagCount > 9 ? '9+' : String(P.bagCount); });
        }
        var bs = 1 + Math.min(P.bagN, 4) * .025;
        svgEl.querySelectorAll('[data-r="bagBody"]').forEach(function (b) { var v = 'translate(0 11) scale(' + R(bs) + ' 1) translate(0 -11)'; if (b.__t !== v) { b.__t = v; b.setAttribute('transform', v); } });
      },
      front: function (P) {
        var F = P.f;
        T('fUpper', 'translate(' + R(F.bodyX) + ' ' + R(F.bodyY) + ') ' + rot(F.lean, 100, 228));
        T('fHead', 'translate(' + R(F.headX) + ' ' + R(F.headY) + ') ' + rot(F.headRot, 100, 152));
        T('fUaR', rot(F.armR[0], 72, 168)); T('fFaR', rot(F.armR[1], 72, 195)); T('fHdR', rot(F.armR[2], 72, 221));
        T('fUaL', rot(F.armL[0], 128, 168)); T('fFaL', rot(F.armL[1], 128, 195)); T('fHdL', rot(F.armL[2], 128, 221));
        T('fBag', 'translate(128 227) ' + rot(F.bagRot, 0, 0));
        hand('fHdR', F.handR); hand('fHdL', F.handL);
        if (armFront !== F.armFront) {   // free arm in front of / behind the head
          armFront = F.armFront;
          var arm = q.fUaR; (armFront ? q.fSlotFront : q.fSlotBack).appendChild(arm);
        }
        // hanging from a ledge: arms up behind the head (the normal arms and the bag step out of view)
        var hg = !!P.hang;
        if (hg !== curHang) { curHang = hg; show(q.fHang, hg); show(q.fUaR, !hg); show(q.fUaL, !hg); }
        if (hg) {
          T('fHang', 'translate(0 ' + R(P.hangPull || 0) + ')');
          T('fHangL', 'translate(' + R(P.hangReachX || 0) + ' ' + R(-(P.hangReach || 0)) + ')');
        }
        T('fTh-1', rot(F.legR[0], 91, 226)); T('fSh-1', rot(F.legR[1], 91, 264));
        T('fTh1', rot(F.legL[0], 109, 226)); T('fSh1', rot(F.legL[1], 109, 264));
        T('fLegs', 'translate(0 ' + R(F.legsY) + ')');
        this.face(P.face, 'f');
      },
      side: function (P) {
        var S = P.s;
        T('sHip', 'translate(' + R(S.hipX) + ' ' + R(S.hipY) + ')');
        T('sUpper', rot(S.lean, 100, 224) + ' translate(0 ' + R(S.chestY) + ')');
        T('sHead', rot(S.headRot, 104, 152));
        ['N', 'F'].forEach(function (k, i) {
          var L = S.legs[i];
          T('sTh' + k, rot(L[0], 100, 222)); T('sSh' + k, rot(L[1], 100, 265)); T('sFt' + k, rot(L[2], 100, 306));
          var A = S.arms[i], sx = i ? 97 : 101, sy = i ? 169 : 170;
          T('sUa' + k, rot(A[0], sx, sy)); T('sFa' + k, rot(A[1], sx, sy + 26)); T('sHd' + k, rot(A[2] || 0, sx, sy + 50));
        });
        T('sBag', 'translate(101 226) ' + rot(S.bagRot, 0, 0));
        hand('sHdN', S.handN || 'grip');
        this.face(P.face, 's');
      },
      face: function (Fc, v) {
        var lid = Math.max(Fc.lid, Fc.blink), low = Fc.low;
        if (v === 'f') {
          T('fPupL', 'translate(' + R(Fc.px) + ' ' + R(Fc.py) + ')'); T('fPupR', 'translate(' + R(Fc.px) + ' ' + R(Fc.py) + ')');
          var ls = 'translate(0 86) scale(1 ' + R(1 + lid * 14.6) + ') translate(0 -86)';
          T('fLidL', ls); T('fLidR', ls);
          var lw = 'translate(0 124) scale(1 ' + R(1 + low * 4.2) + ') translate(0 -124)';
          T('fLowL', lw); T('fLowR', lw);
          T('fBrowL', 'translate(0 ' + R(Fc.bLy) + ') ' + rot(Fc.bLr, 78, 80));
          T('fBrowR', 'translate(0 ' + R(Fc.bRy) + ') ' + rot(Fc.bRr, 122, 80));
          q.fBlush.style.opacity = Fc.blush;
        } else {
          T('sPupN', 'translate(' + R(Fc.px * .7 + 1) + ' ' + R(Fc.py) + ')'); T('sPupF', 'translate(' + R(Fc.px * .5 + .6) + ' ' + R(Fc.py) + ')');
          var ss = 'translate(0 86) scale(1 ' + R(1 + lid * 14.6) + ') translate(0 -86)';
          T('sLidN', ss); T('sLidF', ss);
          T('sBrowN', 'translate(0 ' + R(Fc.bLy) + ') ' + rot(Fc.bLr * .8, 109, 80));
          T('sBrowF', 'translate(0 ' + R(Fc.bRy) + ') ' + rot(Fc.bRr * .6, 142, 80));
        }
        if (curMouth !== Fc.mouth) {
          curMouth = Fc.mouth;
          mouthSets.forEach(function (s) { Object.keys(s).forEach(function (n) { show(s[n], n === Fc.mouth); }); });
        }
      }
    };
  }

  // A neutral pose (used by the sheet and as the engine's starting point)
  function basePose() {
    return {
      turn: 0, facing: 1, fFacing: 1, dx: 0, dy: 0, tilt: 0, sx: 1, sy: 1, shadow: 1, shadowOp: 1, bagN: 0, bagCount: 0,
      f: { bodyX: 0, bodyY: 0, lean: 0, headX: 0, headY: 0, headRot: 0, armR: [6, -4, 0], armL: [-6, 4, 0], handR: 'relax', handL: 'grip', bagRot: 0, armFront: false, legR: [0, 0], legL: [0, 0], legsY: 0 },
      s: { hipX: 0, hipY: 2, lean: 3, chestY: 0, headRot: -2, legs: [[0, 0, 0], [0, 0, 0]], arms: [[0, -10, 0], [0, -10, 0]], bagRot: 0, handN: 'grip' },
      face: { px: 0, py: 0, lid: 0, blink: 0, low: 0, bLy: 0, bLr: 0, bRy: 0, bRr: 0, mouth: 'smile', blush: .9 }
    };
  }

  // two-bone IK in viewBox units. Returns [upperAngle, foreRelAngle] for segments drawn pointing down (+y).
  function ik(sx, sy, tx, ty, L1, L2, bendSign) {
    var dx = tx - sx, dy = ty - sy, d = Math.sqrt(dx * dx + dy * dy) || .001;
    var max = L1 + L2 - .01, min = Math.abs(L1 - L2) + .01;
    if (d > max) { dx *= max / d; dy *= max / d; d = max; }
    if (d < min) { dx *= min / d; dy *= min / d; d = min; }
    var a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    var base = Math.atan2(dx, dy);           // angle of target from straight down (radians, +x positive)
    var upper = base + bendSign * a;          // direction of the upper segment
    var ex = sx + Math.sin(upper) * L1, ey = sy + Math.cos(upper) * L1;
    var fore = Math.atan2(sx + dx - ex, sy + dy - ey);
    var deg = 180 / Math.PI;
    // SVG rotate(θ) maps (0,1) to (-sinθ, cosθ): θ = -direction
    return [-upper * deg, -(fore - upper) * deg];
  }

  W.LucaOneArt = { svg: svg, rig: rig, basePose: basePose, ik: ik, colors: C };
})();
