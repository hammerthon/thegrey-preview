/* Luca 2 "Scout": the character and his rig. Original character, hand-written SVG paths, no images.
   Luca 2 is the boy counterpart of Gemma in the same luminous style: mint/jade glowing skin with a sparkle aura,
   big amber eyes, a spiky jade crest, shades pushed up on his head, an oversized graphite bomber with mint-striped
   ribbing (orange lining), stone joggers, chunky white sneakers, and a sleek hover-board with a mint under-glow.

   window.Luca2Rig.create(hostEl, {prefix}) -> rig. The host owns the animation loop and calls rig.tick(dtSeconds).
   Poses:   'front' (standing on the board, facing us), 'side' (three-quarter flying pose, mirrored with rig.face(-1|1)),
            'sit' (perched on an edge, legs dangling, board parked beside him),
            'walk' (off the board, walking in profile: world-locked feet driven by rig.set({walkDist}) in viewBox units,
            two-bone IK legs, counter-swinging arms, a little bob; the board floats behind him like a pet),
            'stand' (the same profile, feet together, board still floating behind).
   Face:    rig.mood(neutral|happy|excited|thinking|proud|concerned|apologetic|firm), rig.talk(bool), rig.viseme(),
            rig.lookAt(dx, dy) (screen px from his head), rig.blink().
   Motion:  rig.set({lean, crouch, speed, glow}) (flight state from the host), rig.gesture(name) for one-shots
            (wave, cheer, hop, backflip, kickflip, roll, nod, lookaround, thumbs, think, scratch, shrug),
            rig.hold(name|null) for poses held until released (scan, catch, drag, think), rig.point(dx, dy|null).
   Anchors: Luca2Rig.ANCHOR[pose] = viewBox point that sits on the ground (board bottom / seat line).
   Rig nodes carry data-r="..." names; every transform is written as an SVG attribute from tick(). */
(function () {
  'use strict';
  if (window.Luca2Rig) return;

  var VB = { w: 240, h: 270 };
  var ANCHOR = { front: [120, 248], side: [121, 247], sit: [120, 206], walk: [120, 240.5], stand: [120, 240.5] };
  // walk geometry (side view, facing +x, viewBox units): hips, leg segments, ankle height on the ground, stride per cycle
  var WALK = { hipX: [112, 128], restX: [109, 133], thigh: 26.5, shin: 25, ankle: 233.5, hipWalk: 189.6, hipStand: 188.2, stride: 92, beta: 0.56, lift: 9 };
  WALK.reach = (WALK.thigh + WALK.shin) * 0.985;
  var uid = 0;

  /* ---------------- artwork ---------------- */
  function markup(p) {
    function id(n) { return p + '-' + n; }
    function u(n) { return 'url(#' + id(n) + ')'; }
    var INK = '#0A3D35', LINE = '#0B3832', HAIR_DK = '#06352D';

    // ribbing: short vertical strokes across a band
    function ribs(x0, x1, y0, y1, step) {
      var d = ''; for (var x = x0; x <= x1; x += step) d += 'M' + x.toFixed(1) + ' ' + y0 + 'V' + y1;
      return '<path d="' + d + '" stroke="#1E2629" stroke-width=".7" opacity=".55"/>';
    }
    function spark(x, y, r, i, white) {
      var a = (r * 0.16).toFixed(2);
      var d = 'M' + x + ' ' + (y - r) + 'C' + (x + +a) + ' ' + (y - +a) + ' ' + (x + +a) + ' ' + (y - +a) + ' ' + (x + r) + ' ' + y +
        'C' + (x + +a) + ' ' + (y + +a) + ' ' + (x + +a) + ' ' + (y + +a) + ' ' + x + ' ' + (y + r) +
        'C' + (x - a) + ' ' + (y + +a) + ' ' + (x - a) + ' ' + (y + +a) + ' ' + (x - r) + ' ' + y +
        'C' + (x - a) + ' ' + (y - a) + ' ' + (x - a) + ' ' + (y - a) + ' ' + x + ' ' + (y - r) + 'Z';
      return '<path class="l2-spark" style="--i:' + i + '" d="' + d + '" fill="' + (white ? '#FFFFFF' : '#8FF5D2') + '"' + (white ? ' stroke="#7EE8C4" stroke-width=".8"' : '') + '/>';
    }

    // one arm (local coords: origin at the shoulder, hanging along +y). Hands: open / point / fist / thumb.
    function arm(name, pocket) {
      return '<g data-r="' + name + '">' +
        '<path d="M-11.6 -1.5C-12.4 -10.5 12.4 -10.5 11.6 -1.5L10.6 22.5C10.6 28.2 -10.6 28.2 -10.6 22.5Z" fill="' + u('jacket') + '"/>' +
        '<path d="M-7.4 1.5C-8.4 8 -8.4 15 -7.2 21" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity=".16"/>' +
        (pocket ? '<rect x="1.2" y="5" width="7.2" height="9.6" rx="1.8" fill="#2F383C" stroke="#141A1C" stroke-width=".7"/><path d="M2.4 7.6H7.2" stroke="#C9D6D2" stroke-width=".8" stroke-linecap="round"/>' : '') +
        '<g data-r="' + name + 'F">' +
          '<path d="M-10.2 -3L-9.2 17.5C-9.2 20.5 9.2 20.5 9.2 17.5L10.2 -3Z" fill="' + u('jacket') + '"/>' +
          '<path d="M-6.8 0L-6.2 14" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity=".12"/>' +
          '<rect x="-9.4" y="15" width="18.8" height="8.6" rx="3.6" fill="#323C40"/>' + ribs(-7.5, 7.5, 16, 22.6, 2.5) +
          '<path d="M-9.2 18.6H9.2" stroke="#6FE8C3" stroke-width="1.3"/>' +
          '<g data-r="' + name + 'H" transform="translate(0 23.2)">' +
            '<g data-r="' + name + 'H-open">' +
              '<ellipse cx="0" cy="6.8" rx="7.8" ry="8.4" fill="' + u('hand') + '"/>' +
              '<ellipse cx="6.6" cy="2.8" rx="3.1" ry="4.8" transform="rotate(-30 6.6 2.8)" fill="' + u('hand') + '" stroke="#4CC79D" stroke-width=".7"/>' +
              '<path d="M-3.4 11.8Q-2.8 13.8 -1.2 14.6M1 12.4Q1.8 14.2 3.4 14.6" fill="none" stroke="#3FB58C" stroke-width=".9" stroke-linecap="round" opacity=".75"/>' +
              '<circle cx="-3" cy="4" r="1.2" fill="#FFFFFF" opacity=".7"/>' +
            '</g>' +
            '<g data-r="' + name + 'H-point" opacity="0">' +
              '<rect x="-2.5" y="6" width="5" height="14.5" rx="2.5" fill="' + u('hand') + '" stroke="#4CC79D" stroke-width=".7"/>' +
              '<ellipse cx="0" cy="5.6" rx="7" ry="7" fill="' + u('hand') + '"/>' +
              '<ellipse cx="5.6" cy="3.6" rx="2.8" ry="4" transform="rotate(-20 5.6 3.6)" fill="' + u('hand') + '" stroke="#4CC79D" stroke-width=".7"/>' +
              '<circle cx="-2.6" cy="3.4" r="1.1" fill="#FFFFFF" opacity=".7"/>' +
            '</g>' +
            '<g data-r="' + name + 'H-fist" opacity="0">' +
              '<ellipse cx="0" cy="5.6" rx="7" ry="7.2" fill="' + u('hand') + '"/>' +
              '<path d="M-4 8.6Q0 10.6 4 8.6" fill="none" stroke="#3FB58C" stroke-width=".9" stroke-linecap="round"/>' +
              '<circle cx="-2.6" cy="3.4" r="1.1" fill="#FFFFFF" opacity=".7"/>' +
            '</g>' +
            '<g data-r="' + name + 'H-thumb" opacity="0">' +
              '<ellipse cx="0" cy="5.6" rx="7" ry="7.2" fill="' + u('hand') + '"/>' +
              '<rect x="3" y="1.4" width="13" height="5.6" rx="2.8" fill="' + u('hand') + '" stroke="#4CC79D" stroke-width=".8"/><circle cx="13" cy="3.4" r="1" fill="#FFFFFF" opacity=".7"/>' +
              '<path d="M-4 8.6Q0 10.6 4 8.6" fill="none" stroke="#3FB58C" stroke-width=".9" stroke-linecap="round"/>' +
            '</g>' +
          '</g>' +
        '</g>' +
      '</g>';
    }

    // side-view sneaker (toe to +x), sole resting on y = base
    function sideShoe(name, c, base) {
      var b = base;
      return '<g data-r="' + name + '">' +
        '<path d="M' + (c - 16) + ' ' + (b - 5) + 'C' + (c - 17.5) + ' ' + (b - 13) + ' ' + (c - 12) + ' ' + (b - 18) + ' ' + (c - 4) + ' ' + (b - 18) +
          'C' + (c + 2) + ' ' + (b - 18) + ' ' + (c + 6) + ' ' + (b - 15) + ' ' + (c + 10) + ' ' + (b - 11.5) + 'C' + (c + 15) + ' ' + (b - 9.5) + ' ' + (c + 18.5) + ' ' + (b - 8) + ' ' + (c + 18.5) + ' ' + (b - 5) + 'Z" fill="' + u('shoe') + '"/>' +
        '<path d="M' + (c + 6) + ' ' + (b - 13.6) + 'C' + (c + 11) + ' ' + (b - 11) + ' ' + (c + 17) + ' ' + (b - 9) + ' ' + (c + 18) + ' ' + (b - 6) + '" fill="none" stroke="#DCEAE5" stroke-width="2.4" stroke-linecap="round"/>' +
        '<path d="M' + (c - 12) + ' ' + (b - 9) + 'C' + (c - 6) + ' ' + (b - 12) + ' ' + (c + 1) + ' ' + (b - 10) + ' ' + (c + 6) + ' ' + (b - 7) + '" fill="none" stroke="#38D6A3" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M' + (c - 3) + ' ' + (b - 16.5) + 'L' + (c + 6) + ' ' + (b - 12.6) + '" stroke="#9DB4AD" stroke-width="1.1" stroke-dasharray="1.6 1.8"/>' +
        '<rect x="' + (c - 18) + '" y="' + (b - 6.4) + '" width="37" height="6.4" rx="3.2" fill="#F1FBF7" stroke="#B8D6CC" stroke-width=".6"/>' +
        '<path d="M' + (c - 16.5) + ' ' + (b - 3) + 'H' + (c + 17.5) + '" stroke="#3FD9A6" stroke-width="1.1"/>' +
      '</g>';
    }

    // front-view sneaker (toe toward us), sole bottom on y = base
    function frontShoe(c, base, flip) {
      var b = base, s = flip ? -1 : 1;
      return '<g>' +
        '<path d="M' + (c - 14) + ' ' + (b - 6) + 'C' + (c - 15) + ' ' + (b - 14) + ' ' + (c - 8.5) + ' ' + (b - 19) + ' ' + c + ' ' + (b - 19) + 'C' + (c + 8.5) + ' ' + (b - 19) + ' ' + (c + 15) + ' ' + (b - 14) + ' ' + (c + 14) + ' ' + (b - 6) + 'Z" fill="' + u('shoe') + '"/>' +
        '<path d="M' + (c - 11) + ' ' + (b - 6) + 'C' + (c - 11) + ' ' + (b - 10) + ' ' + (c - 6) + ' ' + (b - 12.4) + ' ' + c + ' ' + (b - 12.4) + 'C' + (c + 6) + ' ' + (b - 12.4) + ' ' + (c + 11) + ' ' + (b - 10) + ' ' + (c + 11) + ' ' + (b - 6) + 'Z" fill="#E9F3EF"/>' +
        '<path d="M' + (c - 5) + ' ' + (b - 16.4) + 'H' + (c + 5) + 'M' + (c - 4.4) + ' ' + (b - 14) + 'H' + (c + 4.4) + '" stroke="#9DB4AD" stroke-width="1" stroke-linecap="round"/>' +
        '<path d="M' + (c - 12.6 * s) + ' ' + (b - 9) + 'C' + (c - 8 * s) + ' ' + (b - 11.5) + ' ' + (c - 3 * s) + ' ' + (b - 10.5) + ' ' + (c + 1 * s) + ' ' + (b - 8) + '" fill="none" stroke="#38D6A3" stroke-width="1.8" stroke-linecap="round"/>' +
        '<rect x="' + (c - 15.6) + '" y="' + (b - 7) + '" width="31.2" height="7" rx="3.4" fill="#F1FBF7" stroke="#B8D6CC" stroke-width=".6"/>' +
        '<path d="M' + (c - 14) + ' ' + (b - 3.4) + 'H' + (c + 14) + '" stroke="#3FD9A6" stroke-width="1.1"/>' +
      '</g>';
    }

    // the eye: white, clipped iris group (look), outline, lid (slides down to close)
    function eye(side, cx) {
      var L = side === 'L', fx = L ? -1 : 1, n = 'eye' + side;
      return '<g data-r="' + n + '">' +
        '<ellipse cx="' + cx + '" cy="97" rx="15.6" ry="17.6" fill="' + u('white') + '"/>' +
        '<g clip-path="' + u('clip' + side) + '">' +
          '<g data-r="pup' + side + '">' +
            '<circle cx="' + (cx + 1) + '" cy="100" r="11.6" fill="' + u('iris') + '"/>' +
            '<circle cx="' + (cx + 1) + '" cy="100" r="11.6" fill="none" stroke="#5B2705" stroke-width=".9" opacity=".55"/>' +
            '<circle cx="' + (cx + 1) + '" cy="100.6" r="6.1" fill="#0A1C18"/>' +
            '<circle cx="' + (cx + 5.4) + '" cy="95.4" r="4.3" fill="#FFFFFF"/>' +
            '<circle cx="' + (cx - 3.6) + '" cy="104.8" r="1.8" fill="#FFFFFF" opacity=".92"/>' +
          '</g>' +
          '<g data-r="lid' + side + '"><path d="M' + (cx - 20) + ' 40H' + (cx + 20) + 'V79.5Q' + cx + ' 86 ' + (cx - 20) + ' 79.5Z" fill="' + u('lid') + '"/>' +
          '<path d="M' + (cx - 17) + ' 80.4Q' + cx + ' 86.4 ' + (cx + 17) + ' 80.4" fill="none" stroke="' + LINE + '" stroke-width="2.6" stroke-linecap="round"/></g>' +
        '</g>' +
        '<path d="M' + (cx - 15.4) + ' 99.4C' + (cx - 16.2) + ' 77.2 ' + (cx + 16.2) + ' 77.2 ' + (cx + 15.4) + ' 99.4" fill="none" stroke="' + LINE + '" stroke-width="2.9" stroke-linecap="round"/>' +
        '<path d="M' + (cx + 15 * fx) + ' 92L' + (cx + 17.4 * fx) + ' 90" stroke="' + LINE + '" stroke-width="2.4" stroke-linecap="round"/>' +
        '<path d="M' + (cx - 11) + ' 111.6Q' + cx + ' 116.4 ' + (cx + 11) + ' 111.6" fill="none" stroke="#2FA27E" stroke-width="1.2" stroke-linecap="round" opacity=".45"/>' +
      '</g>';
    }

    var s = '';
    s += '<svg class="l2-svg" viewBox="0 0 240 270" overflow="visible" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">';
    s += '<defs>' +
      '<radialGradient id="' + id('skin') + '" cx="104" cy="70" r="98" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#F6FFFB"/><stop offset=".3" stop-color="#D3F9E8"/><stop offset=".66" stop-color="#9CEBCB"/><stop offset="1" stop-color="#57CDA2"/></radialGradient>' +
      '<radialGradient id="' + id('warm') + '" cx="120" cy="126" r="46" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FFF4CF" stop-opacity=".5"/><stop offset="1" stop-color="#FFF4CF" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + id('halo') + '" cx="120" cy="88" r="86" gradientUnits="userSpaceOnUse"><stop offset=".5" stop-color="#A9F7DA" stop-opacity=".6"/><stop offset=".76" stop-color="#A9F7DA" stop-opacity=".18"/><stop offset="1" stop-color="#A9F7DA" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + id('aura') + '" cx="120" cy="150" r="150" gradientTransform="matrix(.78 0 0 1 26.4 0)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#C4FCE8" stop-opacity=".62"/><stop offset=".55" stop-color="#9DF2D2" stop-opacity=".2"/><stop offset="1" stop-color="#9DF2D2" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + id('hair') + '" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#22A788"/><stop offset=".5" stop-color="#0F735E"/><stop offset="1" stop-color="#074A3D"/></linearGradient>' +
      '<radialGradient id="' + id('iris') + '" cx=".5" cy=".76" r=".8"><stop offset="0" stop-color="#FFF1BC"/><stop offset=".42" stop-color="#FFB534"/><stop offset=".8" stop-color="#C2610C"/><stop offset="1" stop-color="#6A2D05"/></radialGradient>' +
      '<linearGradient id="' + id('white') + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9EEE1"/><stop offset=".46" stop-color="#FFFFFF"/></linearGradient>' +
      '<linearGradient id="' + id('lid') + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CBF7E5"/><stop offset="1" stop-color="#8FE2C1"/></linearGradient>' +
      '<radialGradient id="' + id('blush') + '" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FF9A84" stop-opacity=".62"/><stop offset="1" stop-color="#FF9A84" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + id('lsnGlow') + '" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#B8FFE6" stop-opacity=".95"/><stop offset=".55" stop-color="#5EF2C4" stop-opacity=".5"/><stop offset="1" stop-color="#5EF2C4" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + id('jacket') + '" x1="0" y1="0" x2="1" y2=".6"><stop offset="0" stop-color="#46525A"/><stop offset=".5" stop-color="#2A3337"/><stop offset="1" stop-color="#181D20"/></linearGradient>' +
      '<linearGradient id="' + id('pants') + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#F0EDE5"/><stop offset=".6" stop-color="#D9D4C8"/><stop offset="1" stop-color="#B7B1A3"/></linearGradient>' +
      '<linearGradient id="' + id('pantsS') + '" x1="80" y1="0" x2="160" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#C9C3B6"/><stop offset=".5" stop-color="#E6E2D8"/><stop offset="1" stop-color="#CFC9BC"/></linearGradient>' +
      '<linearGradient id="' + id('shoe') + '" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D6E7E0"/></linearGradient>' +
      '<linearGradient id="' + id('hand') + '" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#DDFBEE"/><stop offset="1" stop-color="#7EDDB9"/></linearGradient>' +
      '<linearGradient id="' + id('deck') + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#48545A"/><stop offset=".5" stop-color="#232A2E"/><stop offset="1" stop-color="#121618"/></linearGradient>' +
      '<linearGradient id="' + id('strip') + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2FD8A2"/><stop offset=".5" stop-color="#C2FFEC"/><stop offset="1" stop-color="#2FD8A2"/></linearGradient>' +
      '<radialGradient id="' + id('gshadow') + '" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#0B3A30" stop-opacity=".34"/><stop offset=".6" stop-color="#0B3A30" stop-opacity=".12"/><stop offset="1" stop-color="#0B3A30" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + id('under') + '" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#8CFFDC" stop-opacity=".95"/><stop offset=".45" stop-color="#5EF2C4" stop-opacity=".45"/><stop offset="1" stop-color="#5EF2C4" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + id('exhaust') + '" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#B8FFE9" stop-opacity=".9"/><stop offset=".4" stop-color="#5EF2C4" stop-opacity=".45"/><stop offset="1" stop-color="#5EF2C4" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="' + id('lens') + '" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#0B1513"/><stop offset=".55" stop-color="#173C34"/><stop offset=".86" stop-color="#3FD3A6"/><stop offset="1" stop-color="#A6FFE3"/></linearGradient>' +
      '<clipPath id="' + id('clipL') + '"><ellipse cx="98" cy="97" rx="15.6" ry="17.6"/></clipPath>' +
      '<clipPath id="' + id('clipR') + '"><ellipse cx="142" cy="97" rx="15.6" ry="17.6"/></clipPath>' +
      '<clipPath id="' + id('clipGrin') + '"><path d="M106.5 122.5C108 141 132 141 133.5 122.5C125 125.6 115 125.6 106.5 122.5Z"/></clipPath>' +
      '<clipPath id="' + id('clipA') + '"><ellipse cx="120" cy="128.5" rx="8.4" ry="7.6"/></clipPath>' +
    '</defs>';

    // aura + sparkles (CSS twinkles them)
    s += '<ellipse data-r="aura" class="l2-aura" cx="120" cy="150" rx="118" ry="142" fill="' + u('aura') + '"/>';
    s += '<g class="l2-sparks">' + spark(28, 92, 7, 0, true) + spark(214, 64, 6, 1) + spark(20, 186, 5, 2) + spark(220, 168, 7, 3, true) +
      spark(48, 28, 4.5, 4, true) + spark(204, 236, 4.5, 5) + spark(36, 246, 5.5, 6, true) + spark(188, 18, 4, 7) + '</g>';

    s += '<g data-r="root"><g data-r="bank">';

    // under-glow beneath the board (scales with thrust)
    s += '<ellipse data-r="under" cx="120" cy="254" rx="62" ry="9.5" fill="' + u('under') + '"/>';
    // soft contact shadow under his sneakers while he walks (the ground does not bob)
    s += '<ellipse data-r="gshadow" cx="120" cy="241" rx="38" ry="4.4" fill="' + u('gshadow') + '" opacity="0"/>';

    /* ---------- SIDE (three-quarter flying pose, facing +x; mirrored by sideDir) ---------- */
    s += '<g data-r="side" opacity="0"><g data-r="sideDir">';
    s += '<g data-r="armB" transform="translate(112 157)">' + arm('aB', false) + '</g>';
    s += '<g data-r="sBoard">' +
      '<ellipse data-r="bglow" cx="122" cy="256" rx="70" ry="11" fill="' + u('under') + '" opacity="0"/>' +
      '<ellipse data-r="exhaust" cx="44" cy="246" rx="40" ry="5.2" fill="' + u('exhaust') + '"/>' +
      '<path d="M58 233H178C186 233 191.6 229.6 195.6 223.4C198.8 225.4 199.4 231.4 194.6 236.2C190.6 240.2 184.6 242 176.6 242H60C54.6 242 51.6 239.8 51.6 237.6C51.6 235 54.4 233 58 233Z" fill="' + u('deck') + '"/>' +
      '<path d="M60 234.6H176C183 234.6 188 232 192 227.6" fill="none" stroke="#FFFFFF" stroke-width="1.1" stroke-linecap="round" opacity=".22"/>' +
      '<path d="M56 239.2H178C184 239.2 189 237.4 193 234" fill="none" stroke="' + u('strip') + '" stroke-width="2.3" stroke-linecap="round"/>' +
      '<path d="M73 242C73 247.6 95 247.6 95 242Z" fill="#1A2124"/><path d="M151 242C151 247.6 173 247.6 173 242Z" fill="#1A2124"/>' +
      '<ellipse cx="84" cy="245" rx="6.4" ry="1.9" fill="#B6FFE8"/><ellipse cx="162" cy="245" rx="6.4" ry="1.9" fill="#B6FFE8"/>' +
      '<path d="M118 236.4H130" stroke="#6FE8C3" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>' +
    '</g>';
    s += '<g data-r="sLegs">' +
      '<path data-r="legB" d="M112 190L96 208L90 226" fill="none" stroke="' + u('pantsS') + '" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path data-r="cuffB" d="M90 222L90 227" stroke="#C3BDAF" stroke-width="15.6" stroke-linecap="round"/>' +
      sideShoe('shoeB', 92, 233) +
      '<path data-r="legF" d="M128 190L148 204L152 226" fill="none" stroke="' + u('pantsS') + '" stroke-width="15.5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path data-r="legFhi" d="M130 188L146 199" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".28"/>' +
      '<path data-r="cuffF" d="M152 222L152 227" stroke="#C3BDAF" stroke-width="16" stroke-linecap="round"/>' +
      sideShoe('shoeF', 154, 233) +
    '</g>';
    s += '<g data-r="sTorso">' +
      '<path d="M104 144C93 147 85.6 156 85 168C84.4 180 88 190 95 195.6L149 195.6C155 189.4 158 178 156.2 166C154.4 154 146 146 134 143.2Z" fill="' + u('jacket') + '"/>' +
      '<path d="M90 160C93 152 99 147 106 145" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".16"/>' +
      '<path d="M128 143.4L138.6 157L141.4 143.6Z" fill="#F4FBF8"/>' +
      '<path d="M127 144L138 159" stroke="#FF8A3D" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M138.6 157C141.6 168 143.4 178 144.2 188" fill="none" stroke="#0F1416" stroke-width="1.6"/>' +
      '<rect x="139.6" y="161" width="3.2" height="5" rx="1" fill="#C9D6D2" transform="rotate(-12 141 163)"/>' +
      '<path d="M101 146.5C108 137.6 128 136.4 140 143.6L136 145.4C126 141 112 141.6 105.4 148Z" fill="#323C40"/>' + ribs(104, 136, 140, 146, 2.6) +
      '<circle cx="122" cy="164" r="5.4" fill="#6FE8C3" stroke="#1E2629" stroke-width=".8"/><path d="M122 160.4L123 163L125.6 164L123 165L122 167.6L121 165L118.4 164L121 163Z" fill="#0A3D35"/>' +
      '<rect x="90" y="186" width="62" height="13" rx="6" fill="#323C40" transform="rotate(-2 121 192)"/>' + '<g transform="rotate(-2 121 192)">' + ribs(93, 149, 187.6, 197.6, 2.6) + '<path d="M90.6 190.6H151.4M90.6 193.6H151.4" stroke="#6FE8C3" stroke-width="1.1"/></g>' +
    '</g>';
    s += '<g data-r="armFw" transform="translate(128 157)">' + arm('aF', true) + '</g>';
    s += '</g></g>';

    /* ---------- FRONT legs + board (standing) ---------- */
    s += '<g data-r="fLegs">' +
      '<path d="M56 238.4C60 244.4 180 244.4 184 238.4C183 242.6 160 246.4 120 246.4C80 246.4 57 242.6 56 238.4Z" fill="' + u('strip') + '"/>' +
      '<ellipse cx="120" cy="237.6" rx="64.6" ry="7.6" fill="' + u('deck') + '"/>' +
      '<ellipse cx="120" cy="236.4" rx="58" ry="4.4" fill="none" stroke="#FFFFFF" stroke-width="1" opacity=".14"/>' +
      '<path d="M86 245.6C86 250 102 250 102 245.6ZM138 245.6C138 250 154 250 154 245.6Z" fill="#1A2124"/>' +
      '<ellipse cx="94" cy="247.6" rx="5" ry="1.6" fill="#B6FFE8"/><ellipse cx="146" cy="247.6" rx="5" ry="1.6" fill="#B6FFE8"/>' +
      '<g data-r="fLegsBody">' +
        '<path d="M99 192.5H118.6L116.8 219.4C116.8 222.4 101.4 222.4 101.4 219.4Z" fill="' + u('pants') + '"/>' +
        '<path d="M121.4 192.5H141L138.6 219.4C138.6 222.4 123.2 222.4 123.2 219.4Z" fill="' + u('pants') + '"/>' +
        '<path d="M116.4 193.6H123.6L120 205Z" fill="#9E9789" opacity=".45"/>' +
        '<path d="M102.6 198C103 205 103.2 210 103 214M125 198C125.4 205 125.6 210 125.4 214" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" opacity=".35"/>' +
        '<rect x="100.6" y="213.6" width="17" height="7.6" rx="3.2" fill="#CFC9BC"/><rect x="122.4" y="213.6" width="17" height="7.6" rx="3.2" fill="#CFC9BC"/>' +
        frontShoe(108, 236, false) + frontShoe(132, 236, true) +
      '</g>' +
    '</g>';

    /* ---------- UPPER body (front + sit share it): back of collar, torso, arms ---------- */
    s += '<g data-r="up">' +
      '<path d="M100 141C88 142 78 146.6 73 155C67.4 164.4 66 178 69.6 187.4C71.6 192.6 76.4 195 82 195H158C163.6 195 168.4 192.6 170.4 187.4C174 178 172.6 164.4 167 155C162 146.6 152 142 140 141Z" fill="' + u('jacket') + '"/>' +
      '<path d="M70.6 186C80 191 100 193 120 193C140 193 160 191 169.4 186" fill="none" stroke="#11171A" stroke-width="1.4" opacity=".5"/>' +
      '<path d="M76 161C80 152 90 146.6 101 144.6" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" opacity=".17"/>' +
      '<path d="M165.6 162C168.4 172 168.4 181 165 188.6" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity=".1"/>' +
      '<path d="M108 141.4L120 164L132 141.4Z" fill="#F4FBF8"/>' +
      '<path d="M112 143L120 158L128 143" fill="none" stroke="#D6E8E1" stroke-width="1.2"/>' +
      '<path d="M106.2 142.4L119.4 166.4M133.8 142.4L120.6 166.4" stroke="#FF8A3D" stroke-width="1.7" stroke-linecap="round"/>' +
      '<path d="M120 164.6V187" stroke="#0F1416" stroke-width="1.7"/>' +
      '<rect x="118.4" y="166.6" width="3.2" height="5.4" rx="1" fill="#C9D6D2"/>' +
      '<circle cx="146.6" cy="163.4" r="5.8" fill="#6FE8C3" stroke="#1E2629" stroke-width=".8"/><path d="M146.6 159.4L147.7 162.3L150.6 163.4L147.7 164.5L146.6 167.4L145.5 164.5L142.6 163.4L145.5 162.3Z" fill="#0A3D35"/>' +
      '<path d="M96.6 146C99.6 137.4 110 134.6 120 134.6C130 134.6 140.4 137.4 143.4 146L136.6 144.2C134 140.6 127.4 139.6 120 139.6C112.6 139.6 106 140.6 103.4 144.2Z" fill="#323C40"/>' + ribs(99, 141, 136.6, 145, 2.6) +
      '<path d="M86 189H154C158 189 160 191.6 160 194.4V196.6C160 199.6 157.6 201.6 154.6 201.6H85.4C82.4 201.6 80 199.6 80 196.6V194.4C80 191.6 82 189 86 189Z" fill="#323C40"/>' + ribs(83, 157, 189.8, 201, 2.6) +
      '<path d="M80.4 193.2H159.6M80.4 196.2H159.6" stroke="#6FE8C3" stroke-width="1.2"/>' +
      '<g data-r="armLw" transform="translate(77 158)">' + arm('aL', true) + '</g>' +
      '<g data-r="armRw" transform="translate(163 158) scale(-1 1)">' + arm('aR', false) + '</g>' +
    '</g>';

    /* ---------- SIT legs (perched on an edge) + parked board ---------- */
    s += '<g data-r="sitG" opacity="0">' +
      '<g data-r="park">' +
        '<ellipse cx="196" cy="224" rx="40" ry="6" fill="' + u('under') + '"/>' +
        '<g transform="translate(196 212) rotate(-9) scale(.6) translate(-122 -238)">' +
          '<path d="M58 233H178C186 233 191.6 229.6 195.6 223.4C198.8 225.4 199.4 231.4 194.6 236.2C190.6 240.2 184.6 242 176.6 242H60C54.6 242 51.6 239.8 51.6 237.6C51.6 235 54.4 233 58 233Z" fill="' + u('deck') + '"/>' +
          '<path d="M56 239.2H178C184 239.2 189 237.4 193 234" fill="none" stroke="' + u('strip') + '" stroke-width="3" stroke-linecap="round"/>' +
          '<path d="M73 242C73 247.6 95 247.6 95 242ZM151 242C151 247.6 173 247.6 173 242Z" fill="#1A2124"/>' +
          '<ellipse cx="84" cy="245" rx="6.4" ry="1.9" fill="#B6FFE8"/><ellipse cx="162" cy="245" rx="6.4" ry="1.9" fill="#B6FFE8"/>' +
        '</g>' +
      '</g>' +
      '<g data-r="shinL" transform="translate(108 204)">' +
        '<path d="M-7.6 -2H7.6L6.6 15C6.6 18 -6.6 18 -6.6 15Z" fill="#C9C3B6"/><rect x="-7.4" y="11" width="14.8" height="7" rx="3" fill="#B9B2A4"/>' +
        frontShoe(0, 31, false) +
      '</g>' +
      '<g data-r="shinR" transform="translate(132 204)">' +
        '<path d="M-7.6 -2H7.6L6.6 15C6.6 18 -6.6 18 -6.6 15Z" fill="#C9C3B6"/><rect x="-7.4" y="11" width="14.8" height="7" rx="3" fill="#B9B2A4"/>' +
        frontShoe(0, 31, true) +
      '</g>' +
      '<path d="M94.6 197C94.6 191.4 120 191.4 120 197V201C120 208.6 94.6 208.6 94.6 201Z" fill="' + u('pants') + '"/>' +
      '<path d="M120 197C120 191.4 145.4 191.4 145.4 197V201C145.4 208.6 120 208.6 120 201Z" fill="' + u('pants') + '"/>' +
      '<ellipse cx="107.4" cy="201.4" rx="8.4" ry="5" fill="#FFFFFF" opacity=".32"/><ellipse cx="132.6" cy="201.4" rx="8.4" ry="5" fill="#FFFFFF" opacity=".32"/>' +
      '<path d="M98 205.6C102 207.6 113 207.6 117 205.6M123 205.6C127 207.6 138 207.6 142 205.6" fill="none" stroke="#9E9789" stroke-width="1.3" stroke-linecap="round" opacity=".6"/>' +
    '</g>';

    /* ---------- HEAD (shared; turned with feature parallax) ---------- */
    s += '<g data-r="head">' +
      '<circle cx="120" cy="88" r="84" fill="' + u('halo') + '"/>' +
      '<g data-r="earL"><ellipse cx="62.6" cy="100" rx="9.6" ry="12.4" fill="#86E2BF"/><path d="M64.4 94.4C60.6 94.4 59.6 99.6 61.2 103.4C62.4 106 64.4 106.6 65.6 105.6" fill="none" stroke="#3EB48C" stroke-width="1.5" stroke-linecap="round"/></g>' +
      '<g data-r="earR"><ellipse cx="177.4" cy="100" rx="9.6" ry="12.4" fill="#86E2BF"/><path d="M175.6 94.4C179.4 94.4 180.4 99.6 178.8 103.4C177.6 106 175.6 106.6 174.4 105.6" fill="none" stroke="#3EB48C" stroke-width="1.5" stroke-linecap="round"/>' +
        // listening: the ear lights up and sound arcs ripple in towards it (opacity driven from tick)
        '<g data-r="lsn" opacity="0">' +
          '<ellipse cx="178" cy="100" rx="17" ry="19" fill="' + u('lsnGlow') + '"/>' +
          '<ellipse cx="177.4" cy="100" rx="9.6" ry="12.4" fill="#C9FFEC" opacity=".55"/>' +
          '<path data-r="lsn1" d="M192 91.6Q197.6 100 192 108.4" fill="none" stroke="#2BD49E" stroke-width="3.2" stroke-linecap="round"/>' +
          '<path data-r="lsn2" d="M199.6 84Q209.4 100 199.6 116" fill="none" stroke="#2BD49E" stroke-width="3.2" stroke-linecap="round"/>' +
          '<path data-r="lsn3" d="M207.4 76.4Q221.4 100 207.4 123.6" fill="none" stroke="#2BD49E" stroke-width="3.2" stroke-linecap="round"/>' +
        '</g></g>' +
      '<path d="M120 28C155 28 179 53 179 90C179 123 155.6 147 120 147C84.4 147 61 123 61 90C61 53 85 28 120 28Z" fill="' + u('skin') + '"/>' +
      '<path d="M120 28C155 28 179 53 179 90C179 123 155.6 147 120 147C84.4 147 61 123 61 90C61 53 85 28 120 28Z" fill="' + u('warm') + '"/>' +
      '<path d="M172.4 72C177.4 86 177.4 106 171 121" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>' +
      '<path d="M66.6 118C71 131 80 140.4 92 144.6" fill="none" stroke="#EFFFF8" stroke-width="1.8" stroke-linecap="round" opacity=".5"/>' +
      '<g fill="#FFFFFF" opacity=".8"><circle cx="70" cy="112" r="1"/><circle cx="167" cy="117" r="1.2"/><circle cx="141" cy="141" r=".9"/><circle cx="96" cy="142" r="1"/><circle cx="158" cy="80" r=".8"/></g>' +
      // in profile (walking) his near ear sits on the side of his head, a little behind the middle; the two front-view
      // ears tuck behind the head. Drawn facing right; mirrored from tick() when he walks left
      '<g data-r="pEar" opacity="0"><path d="M97.6 88.6C91.2 89.4 88.2 96 89.4 103.2C90.6 110.6 95.6 115.2 101.4 113.8C106.6 112.6 108.4 106.4 107.2 99.4C106 92.2 102.6 88 97.6 88.6Z" fill="#86E2BF"/>' +
        '<path d="M99.2 93.6C95 94 93.8 98.8 94.8 103.4C95.6 107 98.2 109.2 100.6 108.4" fill="none" stroke="#3EB48C" stroke-width="1.6" stroke-linecap="round"/>' +
        '<path d="M106.4 96.6C108.6 100.8 108.2 107.2 104.6 111.4" fill="none" stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round" opacity=".55"/></g>' +
      '<g data-r="face">' +
        '<g data-r="chL"><ellipse cx="80" cy="119" rx="11.4" ry="7" fill="' + u('blush') + '"/><g fill="#2EA27E" opacity=".55"><circle cx="75.6" cy="115.4" r="1.15"/><circle cx="80.4" cy="117.8" r="1"/><circle cx="74.8" cy="120.4" r=".95"/></g></g>' +
        '<g data-r="chR"><ellipse cx="160" cy="119" rx="11.4" ry="7" fill="' + u('blush') + '"/><g fill="#2EA27E" opacity=".55"><circle cx="164.4" cy="115.4" r="1.15"/><circle cx="159.6" cy="117.8" r="1"/><circle cx="165.2" cy="120.4" r=".95"/></g></g>' +
        eye('L', 98) + eye('R', 142) +
        '<g data-r="happy" opacity="0"><path d="M84 102Q98 86 112 102M128 102Q142 86 156 102" fill="none" stroke="' + LINE + '" stroke-width="4.2" stroke-linecap="round"/></g>' +
        '<g data-r="nose"><path d="M116.2 114.4Q120 118 123.8 114.4" fill="none" stroke="#3CAE87" stroke-width="2.1" stroke-linecap="round"/><circle cx="121.6" cy="111.8" r="1.1" fill="#FFFFFF" opacity=".75"/></g>' +
        '<g data-r="mouth">' +
          '<g data-r="m-smile"><path d="M107.6 124.4C111.6 133.6 127.6 134 133.4 123.2C127.6 128.4 114 129.2 107.6 124.4Z" fill="' + INK + '"/><path d="M133.6 121.6C134.8 122.6 135 124.2 134.2 125.4" fill="none" stroke="' + INK + '" stroke-width="1.3" stroke-linecap="round"/></g>' +
          '<g data-r="m-grin" opacity="0"><path d="M106.5 122.5C108 141 132 141 133.5 122.5C125 125.6 115 125.6 106.5 122.5Z" fill="' + INK + '"/><g clip-path="' + u('clipGrin') + '"><path d="M105 120H135V128.2C125 130 115 130 105 128.2Z" fill="#FFFFFF"/><ellipse cx="120" cy="139" rx="9" ry="5.6" fill="#FF8C7A"/></g></g>' +
          '<g data-r="m-a" opacity="0"><ellipse cx="120" cy="128.5" rx="8.4" ry="7.6" fill="' + INK + '"/><g clip-path="' + u('clipA') + '"><rect x="110" y="119" width="20" height="4.6" fill="#FFFFFF"/><ellipse cx="120" cy="136" rx="6.4" ry="4" fill="#FF8C7A"/></g></g>' +
          '<g data-r="m-e" opacity="0"><path d="M109 126C111 133.4 129 133.4 131 126C125 128 115 128 109 126Z" fill="' + INK + '"/><path d="M111 126.6C116 127.8 124 127.8 129 126.6" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round"/></g>' +
          '<g data-r="m-o" opacity="0"><ellipse cx="120" cy="129" rx="5" ry="6" fill="' + INK + '"/><ellipse cx="120" cy="132.4" rx="3.2" ry="1.9" fill="#FF8C7A"/></g>' +
          '<g data-r="m-flat" opacity="0"><path d="M111 127.6H129.4" stroke="' + INK + '" stroke-width="3.2" stroke-linecap="round"/></g>' +
          '<g data-r="m-worry" opacity="0"><path d="M110 130.6Q115 125 120 128.4Q125 131.6 130.4 126.4" fill="none" stroke="' + INK + '" stroke-width="2.8" stroke-linecap="round"/></g>' +
          '<g data-r="m-smirk" opacity="0"><path d="M110.4 127.2Q123 132 133 121.6" fill="none" stroke="' + INK + '" stroke-width="3.1" stroke-linecap="round"/></g>' +
        '</g>' +
      '</g>' +
      // hair: back cap, crest spikes, fringe tufts (brows are drawn over it)
      '<g data-r="hair">' +
        '<path d="M60.4 96C53 68 66 37 98 29.4C112 26 128 26 142 29.4C174 37 187 68 179.6 96C176 77 162 62.6 146 58.6C136 56 128 56.6 120 57.6C112 56.6 104 56 94 58.6C78 62.6 64 77 60.4 96Z" fill="' + u('hair') + '"/>' +
        '<g data-r="spikes">' +
          '<path d="M68 60C62 44 70 26 82 14C84 24 88 30 94 33C92 18 98 4 110 -6C110 6 114 14 120 20C122 6 132 -4 148 -6C144 4 144 12 147 21C154 14 166 11 180 13C174 21 172 32 175 46C160 38 142 34 120 34C98 34 80 42 68 60Z" fill="' + u('hair') + '"/>' +
          '<path d="M60 74C56 60 58 48 64 38C66 46 70 52 76 55C72 62 66 68 60 74Z" fill="' + u('hair') + '"/>' +
          '<path d="M174 50C180 44 188 42 196 44C190 48 186 54 184 62C181 58 178 54 174 50Z" fill="' + u('hair') + '"/>' +
          '<path d="M84 30C88 22 92 16 98 10M100 24C104 12 110 2 116 -2M124 18C130 6 138 0 146 -3M149 21C158 16 166 14 176 14M66 56C64 50 64 44 66 40" fill="none" stroke="#7FF4CE" stroke-width="1.7" stroke-linecap="round" opacity=".6"/>' +
          '<path d="M76 50C96 38 144 36 170 46" fill="none" stroke="#06352D" stroke-width="2" stroke-linecap="round" opacity=".35"/>' +
        '</g>' +
        '<path d="M80 63C96 51 128 47 160 62" fill="none" stroke="#5FE6BC" stroke-width="2" stroke-linecap="round" opacity=".5"/>' +
        '<path d="M112 56C110 63 104 69 95 71C101 66 103 61 102 57Z" fill="' + u('hair') + '"/>' +
        '<path d="M128 56C129 62 127 68 121 73C122 66 120 61 117 57Z" fill="' + u('hair') + '"/>' +
        '<path d="M160 61C166 66 170 74 170 82C166 75 160 70 152 66Z" fill="' + u('hair') + '"/>' +
        '<path d="M66 82C70 72 78 64 88 60" fill="none" stroke="' + HAIR_DK + '" stroke-width="1.6" stroke-linecap="round" opacity=".45"/>' +
      '</g>' +
      // brows sit above the fringe
      '<g data-r="brL"><path d="M84.6 71Q97 61.6 111 67.2" fill="none" stroke="#08443A" stroke-width="5.4" stroke-linecap="round"/></g>' +
      '<g data-r="brR"><path d="M129 67.2Q143 61.6 155.4 71" fill="none" stroke="#08443A" stroke-width="5.4" stroke-linecap="round"/></g>' +
      // shades pushed up on his head
      '<g data-r="shUp">' +
        '<path d="M90.6 40.4L80 46M149.4 40.4L160 46" stroke="#0B1412" stroke-width="2.2" stroke-linecap="round"/>' +
        '<path d="M93.4 38.4H116.4C118.4 38.4 119 40.2 118.6 42L117 49.4C116.4 51.8 114.4 53 112 53H99.6C96.6 53 94.6 51.4 94.2 49L92.8 41.4C92.6 39.6 92.8 38.4 93.4 38.4Z" fill="' + u('lens') + '" stroke="#0B1412" stroke-width="1.6"/>' +
        '<path d="M146.6 38.4H123.6C121.6 38.4 121 40.2 121.4 42L123 49.4C123.6 51.8 125.6 53 128 53H140.4C143.4 53 145.4 51.4 145.8 49L147.2 41.4C147.4 39.6 147.2 38.4 146.6 38.4Z" fill="' + u('lens') + '" stroke="#0B1412" stroke-width="1.6"/>' +
        '<path d="M118.6 41.4Q120 39.4 121.4 41.4" fill="none" stroke="#0B1412" stroke-width="2"/>' +
        '<path d="M97 41.6L102 49.4M126 41.6L131 49.4" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" opacity=".55"/>' +
      '</g>' +
      // shades flipped down over his eyes (cool mode / scanning)
      '<g data-r="shDn" opacity="0">' +
        '<path d="M80.4 86.4L66 84M159.6 86.4L174 84" stroke="#0B1412" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M80.6 83.4H114.4C117.4 83.4 118.6 85.6 118 88.6L115.6 101.6C114.6 106.4 111 109 106.4 109H91.2C86.4 109 82.6 106 81.6 101.2L79 88.6C78.4 85.6 78.8 83.4 80.6 83.4Z" fill="' + u('lens') + '" stroke="#0B1412" stroke-width="2"/>' +
        '<path d="M159.4 83.4H125.6C122.6 83.4 121.4 85.6 122 88.6L124.4 101.6C125.4 106.4 129 109 133.6 109H148.8C153.6 109 157.4 106 158.4 101.2L161 88.6C161.6 85.6 161.2 83.4 159.4 83.4Z" fill="' + u('lens') + '" stroke="#0B1412" stroke-width="2"/>' +
        '<path d="M118 87.4Q120 84.8 122 87.4" fill="none" stroke="#0B1412" stroke-width="2.4"/>' +
        '<path d="M86 87.4L95 104.4M91.6 87.4L96.6 96.4M128 87.4L137 104.4M133.6 87.4L138.6 96.4" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity=".5"/>' +
      '</g>' +
    '</g>';

    s += '<g data-r="armsTop"></g>';   // the right arm moves here when his hand comes in front of his face (think, thumbs-up)
    s += '</g></g></svg>';
    return s;
  }

  /* ---------------- rig ---------------- */
  var MOODS = {
    neutral:    { by: 0, ba: 0, mouth: 'smile', lid: 0.06, tilt: 0 },
    happy:      { by: -3, ba: -2, mouth: 'grin', lid: 0.2, tilt: -3 },
    excited:    { by: -6, ba: -5, mouth: 'grin', lid: 0, tilt: -2, sparkle: 1 },
    thinking:   { byL: -6, baL: -8, byR: 1, baR: 7, mouth: 'smirk', lid: 0.12, tilt: 6, look: [-0.55, -0.75] },
    proud:      { by: -2, ba: 4, mouth: 'smirk', lid: 0.42, tilt: -5, shades: 1 },
    concerned:  { by: -2, ba: -13, mouth: 'worry', lid: 0.14, tilt: 4 },
    apologetic: { by: -1, ba: -15, mouth: 'worry', lid: 0.22, tilt: 8 },
    firm:       { by: 2, ba: 11, mouth: 'flat', lid: 0.3, tilt: 0 }
  };
  var MOUTHS = ['smile', 'grin', 'a', 'e', 'o', 'flat', 'worry', 'smirk'];
  var HANDS = ['open', 'point', 'fist', 'thumb'];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function f2(n) { return (Math.round(n * 100) / 100).toString(); }
  // two-bone IK: hip -> knee -> ankle, knee bending forward (+x). Returns the knee point.
  function ik(hx, hy, ax, ay, l1, l2) {
    var dx = ax - hx, dy = ay - hy, d = Math.sqrt(dx * dx + dy * dy) || 0.001;
    d = Math.min(d, l1 + l2 - 0.01);
    var a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    var phi = Math.atan2(dy, dx) - a;
    return [hx + Math.cos(phi) * l1, hy + Math.sin(phi) * l1];
  }
  // one foot of the gait: x offset from its hip, lift and sole rotation (deg, + = toe down) at a leg phase p in [0,1)
  function footAt(p) {
    var B = WALK.beta, S = WALK.stride, rel, lift = 0, r;
    if (p < B) {                                   // stance: the foot is planted while the body passes over it
      var q = p / B; rel = S * B / 2 - p * S;
      r = q < 0.16 ? -13 * (1 - q / 0.16) : q > 0.6 ? 26 * Math.pow((q - 0.6) / 0.4, 1.4) : 0;
    } else {                                       // swing: lift, carry forward, heel first
      var s = (p - B) / (1 - B);
      rel = -S * B / 2 + S * B * (0.5 - Math.cos(Math.PI * s) / 2);
      lift = WALK.lift * Math.sin(Math.PI * Math.min(1, s * 1.08));
      r = lerp(26, -13, smooth(s * 1.15));
    }
    return [rel, lift, r];
  }

  function Rig(host, opts) {
    opts = opts || {};
    this.p = opts.prefix || ('l2r' + (++uid));
    host.innerHTML = markup(this.p);
    this.svg = host.querySelector('svg');
    var n = this.n = {};
    Array.prototype.forEach.call(this.svg.querySelectorAll('[data-r]'), function (el) { n[el.getAttribute('data-r')] = el; });
    this.cache = {};
    this.t = 0;
    this.poseName = 'front';
    this.moodName = 'neutral'; this.moodUntil = 0;
    this.dirT = 1;
    this.ext = { lean: 0, crouch: 0, speed: 0, glow: 0.5, vx: 0, vy: 0, swing: 0 };
    this.lookT = [0, 0]; this.lookTurn = 0; this.lookTilt = 0;
    this.pointV = null; this.holdName = null; this.g = null;
    this.talking = false; this.vis = 'smile'; this.visNext = 0;
    this.blinkAt = 1.5; this.blinkEnd = 0;
    this.reduced = !!opts.reduced;
    // springs: [value, velocity]
    var ch = this.ch = {};
    ['front', 'side', 'sit', 'dir', 'turn', 'tilt', 'hx', 'hy', 'lean', 'crouch', 'hair', 'lid', 'shades', 'happy', 'lx', 'ly',
      'bLy', 'bLa', 'bRy', 'bRa', 'aLs', 'aLe', 'aRs', 'aRe', 'aFs', 'aFe', 'aBs', 'aBe', 'glow', 'btilt', 'swingL', 'swingR', 'wk', 'lsn', 'prof'
    ].forEach(function (k) { ch[k] = [0, 0]; });
    // the voice: speak:level drives the mouth (shape by loudness, plus a jaw that opens with it)
    this.lv = 0; this.lvS = 0; this.lvAt = -1; this.lvShape = 'smile';
    this.lsnState = 'off';
    ch.front[0] = 1; ch.dir[0] = 1; ch.glow[0] = 0.5;
    // gait: phase advances with distance walked, so planted feet stay put on the ground (no sliding)
    this.gait = { phase: 0.62, last: null, amp: 0 };
    ch.aLs[0] = 12; ch.aRs[0] = 12; ch.aLe[0] = -8; ch.aRe[0] = -8;
    this.handCur = { aL: 'open', aR: 'open', aF: 'open', aB: 'open' };
    this.tick(0);
  }

  Rig.prototype = {
    pose: function (name) { if (name !== this.poseName) { this.poseName = name; } return this; },
    face: function (d) { this.dirT = d < 0 ? -1 : 1; return this; },
    mood: function (m, holdMs) {
      if (!MOODS[m]) m = 'neutral';
      this.moodName = m; this.moodUntil = m === 'neutral' ? 0 : this.t + (holdMs || 6500) / 1000; return this;
    },
    talk: function (on) { this.talking = !!on; if (!on) this.vis = null; return this; },
    viseme: function () { this.visNext = 0; return this; },          // force a fresh mouth shape (word boundary)
    level: function (v) { this.lv = clamp(+v || 0, 0, 1); this.lvAt = this.t; return this; },   // speak:level, 0..1, ~15/s
    listen: function (state) { this.lsnState = state || 'off'; return this; },                   // 'off' | 'listening' | 'hearing'
    blink: function () { this.blinkAt = this.t; return this; },
    lookAt: function (dx, dy) {                                        // screen px from the head centre
      var d = Math.sqrt(dx * dx + dy * dy) || 1, k = Math.min(1, d / 260);
      this.lookT = [dx / d * k, dy / d * k];
      this.lookTurn = clamp(dx / 900, -0.32, 0.32);
      this.lookTilt = clamp(dx / 140, -3, 3);
      return this;
    },
    set: function (o) { for (var k in o) this.ext[k] = o[k]; return this; },
    point: function (dx, dy) { this.pointV = dx == null ? null : [dx, dy]; return this; },
    hold: function (name) { this.holdName = name || null; return this; },
    gesture: function (name, opts) {
      var dur = { wave: 1.7, cheer: 1.25, hop: 0.5, backflip: 1.05, kickflip: 0.85, roll: 0.7, nod: 0.6, lookaround: 2, thumbs: 1.6, think: 1.8, scratch: 1.8, shrug: 1.2, spin: 0.9 }[name];
      if (!dur) return 0;
      if (this.reduced && /backflip|kickflip|roll|spin/.test(name)) { name = 'hop'; dur = 0.5; }
      this.g = { name: name, t0: this.t, dur: dur, o: opts || {} };
      return dur * 1000;
    },
    busy: function () { return !!this.g; },

    tick: function (dt) {
      dt = Math.min(dt || 0, 0.05);
      this.t += dt;
      var T = this.t, n = this.n, ch = this.ch, ext = this.ext, self = this;
      var pose = this.poseName;
      var mood = MOODS[this.moodName] || MOODS.neutral;
      if (this.moodUntil && T > this.moodUntil) { this.moodName = 'neutral'; this.moodUntil = 0; mood = MOODS.neutral; }

      // ---- gait (walk / stand) ----
      var walkish = pose === 'walk' || pose === 'stand', prof = pose === 'side' || walkish, G = this.gait;
      if (walkish) {
        var dist = ext.walkDist || 0, dd = G.last == null ? 0 : dist - G.last;
        G.last = dist;
        if (!(dd > 0) || dd > 90) dd = 0;
        G.amp = pose === 'walk' ? Math.min(1, G.amp + dt * 7) : Math.max(0, G.amp - dt * 5.5);
        G.phase += dd / WALK.stride;
      } else { G.last = null; G.amp = 0; G.phase = 0.62; }
      var feet = [0, 1].map(function (i) {
        var p = ((G.phase + i * 0.5) % 1 + 1) % 1, f = footAt(p), a = G.amp;
        return { x: WALK.restX[i] + (WALK.hipX[i] - WALK.restX[i] + f[0]) * a, lift: f[1] * a, r: f[2] * a, p: p };
      });

      // ---- targets ----
      var tg = {
        front: pose === 'front' ? 1 : 0, side: prof ? 1 : 0, sit: pose === 'sit' ? 1 : 0, wk: walkish ? 1 : 0,
        dir: prof ? this.dirT : (ch.dir[0] < 0 ? -1 : 1),
        turn: pose === 'side' || pose === 'walk' ? this.dirT * 0.95 : pose === 'stand' ? this.dirT * 0.78 + this.lookTurn * 0.4 : this.lookTurn,
        tilt: (mood.tilt || 0) + (pose === 'side' ? this.dirT * 5 : walkish ? this.dirT * 2.5 : this.lookTilt),
        hx: prof ? this.dirT * (walkish ? 6 : 7) : 0, hy: prof ? (walkish ? 4 : 6) : pose === 'sit' ? 2 : 0,
        lean: ext.lean || 0, crouch: ext.crouch || 0,
        hair: -(ext.vx || 0) * 9 + Math.sin(T * 2.2) * 0.8,
        lid: mood.lid || 0, shades: mood.shades || 0, happy: 0,
        lx: this.lookT[0], ly: this.lookT[1],
        bLy: mood.byL != null ? mood.byL : mood.by || 0, bLa: mood.baL != null ? mood.baL : mood.ba || 0,
        bRy: mood.byR != null ? mood.byR : mood.by || 0, bRa: mood.baR != null ? mood.baR : mood.ba || 0,
        aLs: 12 + Math.sin(T * 1.6) * 2, aLe: -8, aRs: 12 + Math.sin(T * 1.6 + 1) * 2, aRe: -8,
        aFs: -32, aFe: -34, aBs: 48, aBe: -12,
        glow: ext.glow == null ? 0.5 : ext.glow,
        btilt: 0, swingL: Math.sin(T * 2.4) * 14, swingR: Math.sin(T * 2.4 + 2.2) * 14,
        // A-L2-PROFILE: walking he is seen side-on (one eye, the nose at the front edge, the ear on the side of his
        // head); once he stops he turns back to you (three-quarter), and flying keeps the three-quarter view
        prof: pose === 'walk' ? 1 : 0
      };
      if (mood.look) { tg.lx = mood.look[0]; tg.ly = mood.look[1]; }
      // C5: while he walks, his eyes are on the path ahead (not on the viewer), so the stroll reads as sideways in profile
      if (pose === 'walk') { tg.lx = this.dirT * 0.78; tg.ly = 0.1; }
      var hands = { aL: 'open', aR: 'open', aF: 'open', aB: 'open' };
      var mouth = mood.mouth || 'smile';
      var lift = 0, rot = 0, bflip = 1, sparkle = mood.sparkle ? 1 : 0;

      if (pose === 'side') {
        var sp = clamp(ext.speed || 0, 0, 1.6);
        tg.aFs = -30 - sp * 18; tg.aFe = -30 - sp * 10; tg.aBs = 46 + sp * 26; tg.aBe = -10 - sp * 8;
        tg.btilt = clamp(-(ext.vy || 0) * 10, -14, 14);
      }
      if (walkish) {                                // arms counter-swing: the near arm goes back as the near leg reaches forward
        var cs = Math.cos(Math.PI * 2 * feet[1].p), swA = 30 * G.amp, bend = Math.max(G.amp, 0.35);
        tg.aFs = swA * cs + 5; tg.aFe = -(12 + 22 * Math.max(0, -cs)) * bend;
        tg.aBs = -swA * cs + 5; tg.aBe = -(12 + 22 * Math.max(0, cs)) * bend;
        tg.btilt = 0;
      }
      if (pose === 'sit') { tg.aLs = 16; tg.aLe = -14; tg.aRs = 16; tg.aRe = -14; }

      // held poses
      var hold = this.holdName;
      if (hold === 'drag') {
        var sw = clamp(ext.swing || 0, -1, 1);
        tg.aLs = 128 - sw * 18; tg.aLe = 30; tg.aRs = 128 + sw * 18; tg.aRe = 30; mouth = Math.abs(sw) > 0.45 ? 'o' : 'grin';
        tg.bLy = -5; tg.bRy = -5; tg.bLa = -4; tg.bRa = -4; tg.lid = 0;
        tg.swingL = Math.sin(T * 7) * 16 + sw * 20; tg.swingR = Math.sin(T * 7 + 1.4) * 16 + sw * 20;
      } else if (hold === 'catch') {
        tg.aLs = 70; tg.aLe = -40; tg.aRs = 70; tg.aRe = -40; mouth = 'grin'; tg.bLy = -5; tg.bRy = -5; tg.lid = 0; sparkle = 1;
      } else if (hold === 'scan') {
        tg.aLs = 150; tg.aLe = 52; hands.aL = 'point'; tg.shades = 1; mouth = 'smirk'; tg.bLy = -2; tg.bRy = 1; tg.bLa = 4; tg.bRa = 6;
        if (prof) { tg.aFs = -150; tg.aFe = -40; hands.aF = 'point'; }
      } else if (hold === 'think') {
        tg.aRs = -30; tg.aRe = -124; hands.aR = 'fist'; tg.lx = -0.5; tg.ly = -0.8; mouth = 'smirk'; tg.bLy = -6; tg.bLa = -8; tg.tilt = 7;
      } else if (hold === 'fall') {                 // dropped off a ledge: arms flung up, "whoa"
        tg.aLs = 142 + Math.sin(T * 13) * 10; tg.aLe = 24; tg.aRs = 142 + Math.sin(T * 13 + 1.7) * 10; tg.aRe = 24; mouth = 'o';
        tg.bLy = -7; tg.bRy = -7; tg.bLa = -6; tg.bRa = -6; tg.lid = 0; tg.ly = -0.3;
        tg.swingL = Math.sin(T * 11) * 18; tg.swingR = Math.sin(T * 11 + 1.3) * 18; tg.aFs = -150; tg.aBs = 150;
      } else if (hold === 'listen') {               // a cupped hand behind his ear, head tilted towards you
        tg.aRs = 152; tg.aRe = 112; hands.aR = 'open'; tg.tilt += 7; tg.bLy = -3; tg.bRy = -5; tg.bRa = -6;
        if (prof) { tg.aFs = -160; tg.aFe = -110; }
      }

      // pointing (a held vector in screen space)
      if (this.pointV) {
        var dx = this.pointV[0], dy = this.pointV[1], deg = 180 / Math.PI;
        if (prof) {
          tg.aFs = Math.atan2(-dx * ch.dir[0], dy) * deg; tg.aFe = 0; hands.aF = 'point';
        } else if (dx < 0) {
          tg.aLs = clamp(Math.atan2(-dx, dy) * deg, -20, 200); tg.aLe = 0; hands.aL = 'point';
        } else {
          tg.aRs = clamp(Math.atan2(dx, dy) * deg, -20, 200); tg.aRe = 0; hands.aR = 'point';
        }
        var dd = Math.sqrt(dx * dx + dy * dy) || 1;
        if (pose !== 'side') { tg.turn = clamp(dx / 260, -0.45, 0.45); tg.lx = dx / dd; tg.ly = dy / dd; }
        if (mouth === 'smile') mouth = 'smirk';
      }

      // one-shot gestures (override targets / add lift and rotation)
      var g = this.g;
      if (g) {
        var u = (T - g.t0) / g.dur;
        if (u >= 1) { this.g = null; }
        else {
          var bell = Math.sin(Math.PI * u), e;
          switch (g.name) {
            case 'wave':
              tg.aRs = 150; tg.aRe = 18 + Math.sin(u * Math.PI * 7) * 26; hands.aR = 'open'; mouth = 'grin'; tg.bRy = -4; tg.bLy = -4;
              if (prof) { tg.aFs = -150; tg.aFe = Math.sin(u * Math.PI * 7) * 26; }
              tg.tilt += -4 * bell; break;
            case 'cheer':
              tg.aLs = 132; tg.aLe = 26; tg.aRs = 132; tg.aRe = 26; tg.happy = 1; mouth = 'grin'; sparkle = 1;
              lift = Math.max(0, Math.sin(Math.PI * clamp(u * 1.6 - 0.15, 0, 1))) * 18;
              tg.crouch = u < 0.12 ? 0.6 : u > 0.78 ? 0.5 * (1 - (u - 0.78) / 0.22) : 0;
              tg.aFs = -160; tg.aBs = 160; break;
            case 'hop':
              lift = Math.max(0, Math.sin(Math.PI * clamp(u * 1.4 - 0.2, 0, 1))) * 12; tg.crouch = u < 0.2 ? 0.55 : 0; break;
            case 'backflip':
              e = ease(clamp((u - 0.18) / 0.64, 0, 1));
              rot = -360 * e * (prof ? this.dirT : 1);
              lift = Math.sin(Math.PI * clamp((u - 0.12) / 0.76, 0, 1)) * 46;
              tg.crouch = u < 0.18 ? 0.7 : u > 0.86 ? 0.6 : 0.35; tg.happy = u > 0.2 && u < 0.85 ? 1 : 0; mouth = 'grin';
              tg.aLs = 118; tg.aLe = 20; tg.aRs = 118; tg.aRe = 20; tg.aFs = -120; tg.aBs = 120; sparkle = 1; break;
            case 'kickflip':
              e = ease(clamp((u - 0.15) / 0.65, 0, 1));
              bflip = Math.cos(e * Math.PI * 2);
              lift = Math.sin(Math.PI * clamp((u - 0.1) / 0.8, 0, 1)) * 26; tg.crouch = u < 0.15 ? 0.7 : 0.55; mouth = 'grin';
              tg.aFs = -80; tg.aBs = 90; break;
            case 'roll':
              rot = 360 * ease(u) * (prof ? this.dirT : 1); mouth = 'grin'; tg.happy = bell > 0.5 ? 1 : 0; break;
            case 'spin':
              tg.dir = Math.cos(u * Math.PI * 2) >= 0 ? 1 : -1; lift = bell * 8; break;
            case 'nod':
              tg.hy += Math.sin(u * Math.PI * 2) * 3; tg.tilt += Math.sin(u * Math.PI * 2) * 2; break;
            case 'lookaround':
              tg.turn = u < 0.4 ? -0.4 : u < 0.8 ? 0.4 : 0; tg.lx = u < 0.4 ? -1 : u < 0.8 ? 1 : 0; tg.ly = -0.2; break;
            case 'thumbs':
              tg.aRs = 14; tg.aRe = -112; hands.aR = 'thumb'; mouth = 'smirk'; tg.lid = 0.35; tg.shades = 1; tg.tilt = -6; break;
            case 'think':
              tg.aRs = -30; tg.aRe = -124; hands.aR = 'fist'; tg.lx = -0.5; tg.ly = -0.8; mouth = 'smirk'; tg.bLy = -6; tg.bLa = -8; tg.tilt = 7; break;
            case 'scratch':
              tg.aRs = 158; tg.aRe = 70; hands.aR = 'open'; mouth = 'worry'; tg.bLa = -14; tg.bRa = -14; tg.tilt = 8; tg.lid = 0.25; break;
            case 'shrug':
              tg.aLs = 60; tg.aLe = -110; tg.aRs = 60; tg.aRe = -110; mouth = 'flat'; tg.bLy = -5; tg.bRy = -5; tg.tilt = 5; tg.hy += -bell * 2; break;
          }
        }
      }

      // the voice level owns the mouth while it flows (speak:level); otherwise visemes while talking
      var lvOn = this.lvAt >= 0 && T - this.lvAt < 0.4 && hold !== 'drag' && hold !== 'fall';
      this.lvS += ((lvOn ? this.lv : 0) - this.lvS) * (1 - Math.exp(-dt / 0.045));
      var jaw = 1;
      if (lvOn) {
        var L = this.lvS, cur = this.lvShape, h = 0.035;      // hysteresis: a shape holds until the level clearly leaves its band
        var band = function (v) { return v < 0.07 ? 0 : v < 0.26 ? 1 : v < 0.5 ? 2 : 3; };
        var want = band(L), have = { smile: 0, e: 1, o: 2, a: 3 }[cur];
        if (have == null || want !== have && band(L + (want > have ? -h : h)) === want) cur = ['smile', 'e', 'o', 'a'][want];
        this.lvShape = cur;
        mouth = cur === 'smile' && (mouth === 'grin' || mouth === 'worry' || mouth === 'flat' || mouth === 'smirk') ? mouth : cur;
        jaw = cur === 'smile' ? 1 : 0.86 + Math.min(1, L) * 0.42;
      } else if (this.talking && hold !== 'drag') {
        if (T >= this.visNext) {
          var opts = ['a', 'e', 'o', 'a', 'e', 'smile', 'grin'];
          var nv; do { nv = opts[(Math.random() * opts.length) | 0]; } while (nv === this.vis);
          this.vis = nv; this.visNext = T + 0.075 + Math.random() * 0.075;
        }
        mouth = this.vis;
      }

      // blinking
      if (T >= this.blinkAt) { this.blinkEnd = T + 0.12; this.blinkAt = T + 2.4 + Math.random() * 3.8; if (Math.random() < 0.18) this.blinkAt = T + 0.28; }
      var blink = T < this.blinkEnd ? 1 : 0;

      // ---- integrate springs ----
      var red = this.reduced;
      function S(k, stiff, zeta) {
        var c = ch[k], target = tg[k];
        if (red && (k === 'lean' || k === 'hair')) target = 0;
        var kk = stiff || 170, z = zeta == null ? 1 : zeta, cc = 2 * Math.sqrt(kk) * z;
        var steps = Math.max(1, Math.ceil(dt / 0.012)), h = dt / steps;
        for (var i = 0; i < steps; i++) { var a = kk * (target - c[0]) - cc * c[1]; c[1] += a * h; c[0] += c[1] * h; }
        if (!dt) c[0] = target;
        return c[0];
      }
      var front = S('front', 900), side = S('side', 900), sit = S('sit', 900);
      var dir = S('dir', 520, 0.9), turn = S('turn', 240, 0.86), tilt = S('tilt', 160, 0.8);
      var hx = S('hx', 300), hy = S('hy', 300), lean = S('lean', 140, 0.75), crouch = S('crouch', 420, 0.55);
      var hair = S('hair', 90, 0.45), lid = S('lid', 400), shades = S('shades', 260, 0.75), happy = S('happy', 600);
      var lx = S('lx', 260), ly = S('ly', 260);
      var bLy = S('bLy', 300, 0.7), bLa = S('bLa', 300, 0.7), bRy = S('bRy', 300, 0.7), bRa = S('bRa', 300, 0.7);
      var aLs = S('aLs', 220, 0.72), aLe = S('aLe', 220, 0.72), aRs = S('aRs', 220, 0.72), aRe = S('aRe', 220, 0.72);
      var ak = walkish ? 700 : 200, az = walkish ? 0.86 : 0.72;   // arms track the walk cycle tightly, float in flight
      var aFs = S('aFs', ak, az), aFe = S('aFe', ak, az), aBs = S('aBs', ak, az), aBe = S('aBe', ak, az);
      var glow = S('glow', 120), btilt = S('btilt', 160, 0.7), swL = S('swingL', 90, 0.6), swR = S('swingR', 90, 0.6);
      tg.lsn = this.lsnState === 'hearing' ? 1 : this.lsnState === 'listening' ? 0.8 : 0;
      var lsn = clamp(S('lsn', 200, 0.95), 0, 1);
      var wk = clamp(S('wk', 380, 0.92), 0, 1);

      // ---- write ----
      var bob = red ? 0 : (pose === 'sit' ? Math.sin(T * 1.7) * 0.6 : Math.sin(T * 2.4) * 2.6 * (1 - wk));
      this.attr('root', 'transform', 'translate(0 ' + f2(bob - lift) + ') rotate(' + f2(rot) + ' 120 150)');
      this.attr('bank', 'transform', 'rotate(' + f2(lean) + ' 120 238)');
      this.attr('under', 'transform', 'translate(120 254) scale(' + f2(0.8 + glow * 0.4 - lift / 120) + ' ' + f2(0.85 + glow * 0.3) + ') translate(-120 -254)');
      this.attr('under', 'opacity', f2(clamp((0.35 + glow * 0.65) * (1 - sit) * (1 - wk) - lift / 90, 0, 1)));
      this.attr('gshadow', 'opacity', f2(clamp(wk * side * (1 - lift / 26), 0, 1)));

      // pose visibility
      this.attr('side', 'opacity', f2(side));
      this.attr('fLegs', 'opacity', f2(front));
      this.attr('sitG', 'opacity', f2(sit));
      this.attr('up', 'opacity', f2(clamp(front + sit, 0, 1)));
      this.vis_('side', side > 0.02); this.vis_('fLegs', front > 0.02); this.vis_('sitG', sit > 0.02); this.vis_('up', front + sit > 0.02);

      // crouch: legs squash, upper body drops
      var cy = crouch * 8;
      this.attr('fLegsBody', 'transform', 'translate(0 236) scale(1 ' + f2(1 - crouch * 0.28) + ') translate(0 -236)');
      this.attr('up', 'transform', 'translate(0 ' + f2(cy + (sit * 2) + Math.sin(T * 2.1) * 0.5) + ')');
      this.attr('sideDir', 'transform', 'translate(120 0) scale(' + f2(Math.abs(dir) < 0.06 ? (dir < 0 ? -0.06 : 0.06) : dir) + ' 1) translate(-120 0)');
      // side legs: the flying tuck (knees bend deeper with crouch) blended with the walking gait (IK onto planted feet)
      var wy = 0, hipY = 190 + crouch * 9;
      if (side > 0.02) {
        var kfly = [[96 - crouch * 6, 208 + crouch * 3], [148 + crouch * 6, 204 + crouch * 2]], afly = [[90, 226], [152, 226]];
        var hipW = lerp(WALK.hipStand, WALK.hipWalk, G.amp) + (red ? 0 : 1.4 * G.amp * (0.5 + 0.5 * Math.cos(Math.PI * 4 * G.phase)));
        var ankW = feet.map(function (f) { return [f.x, WALK.ankle - f.lift - (f.r > 0 ? f.r * 0.2 : 0)]; });
        ankW.forEach(function (a, i) {            // a planted leg never over-reaches: the hip dips instead (the walk's natural bob)
          var dx = a[0] - WALK.hipX[i], need = a[1] - Math.sqrt(Math.max(0, WALK.reach * WALK.reach - dx * dx));
          if (need > hipW) hipW = need;
        });
        hipY = lerp(hipY, hipW, wk); wy = (hipW - WALK.hipWalk) * wk * 0.85;
        var names = [['legB', 'cuffB', 'shoeB'], ['legF', 'cuffF', 'shoeF']];
        for (var li = 0; li < 2; li++) {
          var hxl = WALK.hipX[li], kw = ik(hxl, hipW, ankW[li][0], ankW[li][1], WALK.thigh, WALK.shin);
          var kx = lerp(kfly[li][0], kw[0], wk), ky = lerp(kfly[li][1], kw[1], wk);
          var ax = lerp(afly[li][0], ankW[li][0], wk), ay = lerp(afly[li][1], ankW[li][1], wk), fr = feet[li].r * wk;
          var ux = (ax - kx) * wk, uy = lerp(1, ay - ky, wk), ul = Math.sqrt(ux * ux + uy * uy) || 1; ux /= ul; uy /= ul;
          this.attr(names[li][0], 'd', 'M' + f2(hxl) + ' ' + f2(hipY) + 'L' + f2(kx) + ' ' + f2(ky) + 'L' + f2(ax) + ' ' + f2(ay));
          this.attr(names[li][1], 'd', 'M' + f2(ax - ux * 4) + ' ' + f2(ay - uy * 4) + 'L' + f2(ax + ux) + ' ' + f2(ay + uy));
          this.attr(names[li][2], 'transform', 'translate(' + f2(ax - afly[li][0]) + ' ' + f2(ay - afly[li][1]) + ') rotate(' + f2(fr) + ' ' + afly[li][0] + ' ' + afly[li][1] + ')');
          if (li) this.attr('legFhi', 'd', 'M' + f2(hxl + 2) + ' ' + f2(hipY - 2) + 'L' + f2(kx - 2) + ' ' + f2(ky - 5));
        }
      }
      this.attr('sTorso', 'transform', 'translate(0 ' + f2(cy + wy) + ') rotate(' + f2(4 + crouch * 4 + wk * 1.5) + ' 121 194)');
      this.attr('armB', 'transform', 'translate(112 ' + f2(157 + cy + wy) + ') rotate(' + f2(aBs) + ')');
      this.attr('armFw', 'transform', 'translate(128 ' + f2(157 + cy + wy) + ') rotate(' + f2(aFs) + ')');
      // the board: under his feet in flight; off it, it floats behind him at hip height like a pet, nose up, bobbing
      var bfy = Math.abs(bflip) < 0.08 ? 0.08 * (bflip < 0 ? -1 : 1) : bflip;
      var pb = red ? 0 : Math.sin(T * 3.1) * 2.6, pr = -17 + (red ? 0 : Math.sin(T * 2.3 + 0.6) * 5);
      var bsc = lerp(1, 0.52, wk);
      this.attr('sBoard', 'transform', 'translate(' + f2(lerp(122, 46, wk)) + ' ' + f2(lerp(238, 190 + pb, wk)) + ') rotate(' + f2(lerp(btilt, pr, wk)) + ') scale(' + f2(bsc) + ' ' + f2(bsc * bfy) + ') translate(-122 -238)');
      this.attr('bglow', 'opacity', f2(wk * 0.85));
      this.attr('exhaust', 'transform', 'translate(80 246) scale(' + f2((0.5 + glow * 0.8) * (1 - wk * 0.35)) + ' 1) translate(-80 -246)');

      // arms (front): left rotates as drawn, right is mirrored inside its wrapper
      this.attr('armLw', 'transform', 'translate(77 158) rotate(' + f2(aLs) + ')');
      this.attr('armRw', 'transform', 'translate(163 158) scale(-1 1) rotate(' + f2(aRs) + ')');
      this.attr('aLF', 'transform', 'translate(0 23) rotate(' + f2(aLe) + ')');
      this.attr('aRF', 'transform', 'translate(0 23) rotate(' + f2(aRe) + ')');
      this.attr('aFF', 'transform', 'translate(0 23) rotate(' + f2(aFe) + ')');
      this.attr('aBF', 'transform', 'translate(0 23) rotate(' + f2(aBe) + ')');
      ['aL', 'aR', 'aF', 'aB'].forEach(function (a) {
        if (self.handCur[a] !== hands[a]) {
          HANDS.forEach(function (h) { self.attr(a + 'H-' + h, 'opacity', h === hands[a] ? '1' : '0'); });
          self.handCur[a] = hands[a];
        }
      });

      // right arm in front of the face for think / thumbs-up; otherwise back behind the torso
      var rTop = hands.aR === 'fist' || hands.aR === 'thumb';
      if (rTop !== this.rTop) {
        this.rTop = rTop;
        if (rTop) n.armsTop.appendChild(n.armRw); else n.up.appendChild(n.armRw);
      }
      this.attr('armsTop', 'transform', 'translate(0 ' + f2(cy + (sit * 2) + Math.sin(T * 2.1) * 0.5) + ')');
      this.attr('armsTop', 'opacity', f2(clamp(front + sit, 0, 1)));

      // sit legs swing
      this.attr('park', 'transform', 'translate(0 ' + f2(red ? 0 : Math.sin(T * 1.9) * 2.4) + ')');
      this.attr('shinL', 'transform', 'translate(108 204) rotate(' + f2(red ? 0 : swL) + ')');
      this.attr('shinR', 'transform', 'translate(132 204) rotate(' + f2(red ? 0 : -swR) + ')');

      // head: position + tilt, then feature parallax for the turn. prof (0..1) carries the turn on into a true profile:
      // the features slide to the front edge, the far eye, brow and cheek fade out, the near eye narrows
      var at = Math.abs(turn), prof = clamp(S('prof', 300, 0.9), 0, 1), sd = turn >= 0 ? 1 : -1, pd = prof * sd;
      var faceX = turn * 15 + pd * 16;
      this.attr('head', 'transform', 'translate(' + f2(hx) + ' ' + f2(hy + cy * 0.9 + wy) + ') rotate(' + f2(tilt) + ' 120 142)');
      this.attr('face', 'transform', 'translate(' + f2(faceX) + ' 0)');
      var farR = turn > 0, sxFar = 1 - 0.27 * at, sxNear = (1 + 0.03 * at) * (1 - 0.16 * prof);
      var eL = farR ? [turn * 2 + pd * 18, sxNear] : [-turn * 4 + pd * 4, sxFar];     // near eye drifts with the turn, far eye tucks in and narrows
      var eR = farR ? [-turn * 4 + pd * 4, sxFar] : [turn * 2 + pd * 18, sxNear];
      var farO = clamp(1 - prof * 1.7, 0, 1);
      // left eye centre 98, right 142: scale about each centre
      this.attr('eyeL', 'transform', 'translate(' + f2(98 + eL[0]) + ' 0) scale(' + f2(eL[1]) + ' 1) translate(-98 0)');
      this.attr('eyeR', 'transform', 'translate(' + f2(142 + eR[0]) + ' 0) scale(' + f2(eR[1]) + ' 1) translate(-142 0)');
      this.attr('happy', 'opacity', f2(happy)); this.attr('eyeL', 'opacity', f2((1 - happy) * (farR ? 1 : farO))); this.attr('eyeR', 'opacity', f2((1 - happy) * (farR ? farO : 1)));
      this.attr('brL', 'transform', 'translate(' + f2(faceX + eL[0]) + ' ' + f2(bLy - lid * 2) + ') rotate(' + f2(bLa) + ' 97.8 66) translate(97.8 0) scale(' + f2(eL[1]) + ' 1) translate(-97.8 0)');
      this.attr('brR', 'transform', 'translate(' + f2(faceX + eR[0]) + ' ' + f2(bRy - lid * 2) + ') rotate(' + f2(-bRa) + ' 142.2 66) translate(142.2 0) scale(' + f2(eR[1]) + ' 1) translate(-142.2 0)');
      this.attr('brL', 'opacity', f2(farR ? 1 : farO)); this.attr('brR', 'opacity', f2(farR ? farO : 1));
      this.attr('nose', 'transform', 'translate(' + f2(turn * 7 + pd * 15) + ' 0)');
      this.attr('mouth', 'transform', 'translate(' + f2(120 + turn * 3 + pd * 7) + ' 126) scale(' + f2((1 - 0.18 * at) * (1 - 0.3 * prof)) + ' ' + f2(jaw) + ') translate(-120 -126)');
      this.attr('lsn', 'opacity', f2(lsn));
      if (lsn > 0.01) {
        var lsp = this.lsnState === 'hearing' ? 8.5 : 3.6;
        for (var ai = 1; ai <= 3; ai++) this.attr('lsn' + ai, 'opacity', f2(red ? 0.85 : 0.25 + 0.75 * Math.max(0, Math.sin(T * lsp + ai * 0.95))));
      }
      this.attr('chL', 'transform', farR ? 'translate(' + f2(-turn * 3 + pd * 26) + ' 0)' : 'translate(' + f2(-turn * 8) + ' 0) translate(80 0) scale(' + f2(sxFar) + ' 1) translate(-80 0)');
      this.attr('chR', 'transform', farR ? 'translate(' + f2(-turn * 8) + ' 0) translate(160 0) scale(' + f2(sxFar) + ' 1) translate(-160 0)' : 'translate(' + f2(-turn * 3 + pd * 26) + ' 0)');
      this.attr('chL', 'opacity', f2(farR ? 1 : farO)); this.attr('chR', 'opacity', f2(farR ? farO : 1));
      // the front-view ears: the far one tucks behind the head with the turn; in profile the near one does too (pEar shows)
      this.attr('earL', 'transform', 'translate(' + f2((turn > 0 ? -2 * turn : -16 * turn) + (farR ? pd * 34 : 0)) + ' 0)');
      this.attr('earR', 'transform', 'translate(' + f2((turn < 0 ? -2 * turn : -16 * turn) + (farR ? 0 : pd * 34)) + ' 0)');
      this.attr('pEar', 'opacity', f2(clamp((prof - 0.25) / 0.6, 0, 1)));
      this.attr('pEar', 'transform', sd > 0 ? 'translate(0 0)' : 'translate(240 0) scale(-1 1)');
      this.attr('hair', 'transform', 'translate(' + f2(-turn * 3 - pd * 4) + ' 0) translate(120 62) skewX(' + f2(clamp(hair - turn * 6, -16, 16)) + ') translate(-120 -62)');
      this.attr('spikes', 'transform', 'translate(120 40) skewX(' + f2(clamp(hair * 0.8, -12, 12)) + ') translate(-120 -40)');

      var lidT = Math.max(lid, blink);
      this.attr('lidL', 'transform', 'translate(0 ' + f2(lidT * 30) + ')');
      this.attr('lidR', 'transform', 'translate(0 ' + f2(lidT * 30) + ')');
      this.attr('pupL', 'transform', 'translate(' + f2(lx * 4.6) + ' ' + f2(ly * 4.2) + ')');
      this.attr('pupR', 'transform', 'translate(' + f2(lx * 4.6 * (farR ? 0.8 : 1)) + ' ' + f2(ly * 4.2) + ')');

      // shades: up on the head, or flipped down over the eyes
      this.attr('shUp', 'opacity', f2(1 - shades)); this.attr('shDn', 'opacity', f2(shades));
      this.attr('shUp', 'transform', 'translate(' + f2(turn * 12 + pd * 12) + ' ' + f2(shades * 14) + ') translate(120 0) scale(' + f2(1 - 0.34 * prof) + ' 1) translate(-120 0)');
      this.attr('shDn', 'transform', 'translate(' + f2(turn * 13 + pd * 16) + ' ' + f2((1 - shades) * -18) + ') translate(120 96) scale(' + f2((1 - 0.12 * at) * (1 - 0.4 * prof)) + ' 1) translate(-120 -96)');

      // mouth shape
      if (this.mouthCur !== mouth) { MOUTHS.forEach(function (m) { self.attr('m-' + m, 'opacity', m === mouth ? '1' : '0'); }); this.mouthCur = mouth; }

      if (this.sparkCur !== sparkle) { this.svg.classList.toggle('is-sparkle', !!sparkle); this.sparkCur = sparkle; }
      return this;
    },

    attr: function (k, a, v) {
      var key = k + '|' + a; if (this.cache[key] === v) return;
      this.cache[key] = v; var el = this.n[k]; if (el) el.setAttribute(a, v);
    },
    vis_: function (k, on) { var key = k + '|vis'; if (this.cache[key] === on) return; this.cache[key] = on; var el = this.n[k]; if (el) el.style.display = on ? '' : 'none'; },
    // where a viewBox point is on screen right now (for beams, trails, speech bubbles)
    toScreen: function (x, y) {
      var r = this.svg.getBoundingClientRect(); return { x: r.left + x / VB.w * r.width, y: r.top + y / VB.h * r.height };
    }
  };

  /* ---------------- flight engine (shared by the shell and the stage) ----------------
     Moves a fixed/absolute element so that the rig's ground anchor sits on (x, y) in px.
     flyTo(x, y, {dur, lift, land, face, trick, to: fn, walkIn: px, ground}) -> Promise (eased Bezier arc, never a teleport
       unless reduced motion). walkIn: touch down that far short of the spot and walk the rest (he steps off the board).
     walkTo(x, y, {land, face, to: fn, stick, ground}) -> Promise: off the board, walking in profile along a surface at a
       walking pace (speed scales with his size so the steps stay readable); reduced motion: a gentle slide, no cycle.
     seek(x, y, k) lazy spring towards a point · drag(x, y) stiff spring with swing · track(fn) glue to a moving point.
     grounded: true while he stands on a surface (the floor, a card's top edge), so the host can choose walk vs fly. */
  function easeIO(t) { return -(Math.cos(Math.PI * t) - 1) / 2; }
  function Flyer(rig, el, o) {
    o = o || {};
    this.rig = rig; this.el = el; this.o = o;
    this.reduced = !!o.reduced;
    this.x = o.x || 0; this.y = o.y || 0;
    this.ax = 120; this.ay = ANCHOR.front[1];
    this.vx = 0; this.vy = 0; this.facing = 1;
    this.flight = null; this.walk = null; this.walkDist = 0; this.grounded = false; this.seekP = null; this.dragP = null; this.trackFn = null;
    this.restPose = 'front'; this.restFace = null; this.trailAcc = 0; this.crouchKick = 0;
    this.setHeight(o.height || 130);
  }
  Flyer.prototype = {
    setHeight: function (h) {
      this.H = h; this.s = h / VB.h; this.W = h * VB.w / VB.h;
      this.el.style.width = this.W.toFixed(1) + 'px'; this.el.style.height = h.toFixed(1) + 'px';
    },
    busy: function () { return !!(this.flight || this.walk || this.fall); },
    falling: function () { return !!this.fall; },
    walking: function () { return !!this.walk; },
    walkSpeed: function () { return Math.max(0.058, 0.6 * this.H / 1000); },   // px per ms
    place: function (x, y, pose) {
      this.stop(); this.x = x; this.y = y; if (pose) this.rest(pose);
      var a = ANCHOR[this.restPose]; this.ax = a[0]; this.ay = a[1]; this.write(); return this;
    },
    rest: function (pose, face) { this.restPose = pose || 'front'; this.restFace = face || null; return this; },
    stop: function () {
      if (this.flight) { var f = this.flight; this.flight = null; f.resolve(false); }
      if (this.walk) { var w = this.walk; this.walk = null; w.resolve(false); }
      if (this.fall) { var fl = this.fall; this.fall = null; this.rig.hold(null); fl.resolve(false); }
      this.seekP = null; this.dragP = null; this.trackFn = null; return this;
    },
    track: function (fn) { this.trackFn = fn; return this; },
    seek: function (x, y, k) { this.seekP = { x: x, y: y, k: k || 6 }; this.trackFn = null; return this; },
    drag: function (x, y) { if (!this.dragP) this.stop(); this.dragP = { x: x, y: y }; this.grounded = false; this.flight = null; this.seekP = null; this.trackFn = null; return this; },
    endDrag: function () { this.dragP = null; return this; },
    flyTo: function (x, y, opts) {
      opts = opts || {};
      var self = this;
      if (this.flight) { var old = this.flight; this.flight = null; old.resolve(false); }
      if (this.walk) { var oldW = this.walk; this.walk = null; oldW.resolve(false); }
      if (this.fall) { var oldF = this.fall; this.fall = null; this.rig.hold(null); oldF.resolve(false); }
      this.seekP = null; this.dragP = null; this.trackFn = null;
      return new Promise(function (resolve) {
        if (self.reduced) {                                     // no flying: fade out, move, fade in
          self.el.style.transition = 'opacity .18s ease'; self.el.style.opacity = '0';
          setTimeout(function () {
            var p = opts.to ? opts.to() : { x: x, y: y };
            self.x = p.x; self.y = p.y; self.rest(opts.land || 'front', opts.face); self.grounded = !!opts.ground;
            var a = ANCHOR[self.restPose]; self.ax = a[0]; self.ay = a[1];
            if (opts.face) self.rig.face(opts.face);
            self.write(); self.el.style.opacity = '1';
            setTimeout(function () { self.el.style.transition = ''; resolve(true); }, 200);
          }, 190);
          return;
        }
        var dx = x - self.x, dy = y - self.y, dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 2 && !opts.to) { self.rest(opts.land || self.restPose, opts.face); self.grounded = !!opts.ground; resolve(true); return; }
        // land short and walk the last stretch: touch down beside the spot, step off the board, walk in
        var wi = opts.walkIn || 0, chain = null, to = opts.to, x1 = x, y1 = y;
        if (wi > 0 && Math.abs(dx) > wi * 1.5) {
          var sd = dx < 0 ? -1 : 1;
          chain = { x: x, y: y, opts: opts };
          x1 = x - sd * wi;
          if (to) to = (function (fn) { return function () { var q = fn(); return q ? { x: q.x - sd * wi, y: q.y } : null; }; })(opts.to);
          dx = x1 - self.x; dist = Math.sqrt(dx * dx + dy * dy);
        }
        var lift = opts.lift != null ? opts.lift : clamp(dist * 0.22, 18, 120) * (dy < -120 ? 0.4 : 1);
        var dur = opts.dur || clamp(460 + dist * 0.62, 520, 1600);
        self.crouchKick = 0.55; self.grounded = false;
        self.flight = { x0: self.x, y0: self.y, x1: x1, y1: y1, to: to, lift: lift, dur: dur, t: 0, opts: opts, resolve: resolve, trickDone: false, chain: chain };
      });
    },
    walkTo: function (x, y, opts) {
      opts = opts || {};
      var self = this, carry = 0;
      if (this.flight) { var old = this.flight; this.flight = null; old.resolve(false); }
      if (this.walk) { var ow = this.walk; carry = ow.v; this.walk = null; ow.resolve(false); }
      if (this.fall) { var of = this.fall; this.fall = null; this.rig.hold(null); of.resolve(false); }
      this.seekP = null; this.dragP = null; this.trackFn = null;
      return new Promise(function (resolve) {
        if (Math.abs(x - self.x) < 1.5 && Math.abs(y - self.y) < 1.5 && !opts.to) { self.rest(opts.land || 'stand', opts.face); self.grounded = true; resolve(true); return; }
        self.walk = { x1: x, y1: y, to: opts.to, opts: opts, resolve: resolve, v: opts.v != null ? opts.v : carry, dir: x < self.x ? -1 : 1 };
        self.grounded = true;
      });
    },
    // the ledge he sat on scrolled away: he drops straight down under gravity (arms up), lands with a squash on (x, y)
    fallTo: function (x, y, opts) {
      opts = opts || {};
      var self = this;
      this.stop();
      return new Promise(function (resolve) {
        if (self.reduced || y <= self.y + 2) {
          self.x = x; self.y = y; self.rest(opts.land || 'front'); self.grounded = true;
          var a = ANCHOR[self.restPose]; self.ax = a[0]; self.ay = a[1]; self.write(); resolve(true); return;
        }
        self.grounded = false; self.crouchKick = 0;
        self.rig.hold('fall');
        self.fall = { x1: x, y1: y, vy: -0.05, land: opts.land || 'front', resolve: resolve };
      });
    },
    // one animation step; dtMs is the frame delta
    frame: function (dtMs) {
      var dt = Math.min(dtMs, 50), px = this.x, py = this.y, f = this.flight, rig = this.rig, moving = false;
      if (this.fall) {
        var F = this.fall;
        F.vy = Math.min(F.vy + 0.0034 * dt, 2.4);                 // px/ms, gravity with a terminal speed
        this.y += F.vy * dt; this.x += (F.x1 - this.x) * (1 - Math.exp(-dt / 160));
        moving = true;
        if (this.y >= F.y1) {
          this.fall = null; this.y = F.y1; this.x = F.x1; this.grounded = true;
          rig.hold(null); this.rest(F.land); this.crouchKick = 1;   // the landing squash
          F.resolve(true);
        }
      } else if (f) {
        f.t += dt;
        var u = clamp(f.t / f.dur, 0, 1), e = easeIO(u);
        if (f.to) { var p = f.to(); if (p) { f.x1 = p.x; f.y1 = p.y; } }
        var dx = f.x1 - f.x0;
        var c1x = f.x0 + dx * 0.28, c1y = Math.min(f.y0, f.y1) - f.lift;
        var c2x = f.x1 - dx * 0.22, c2y = Math.min(f.y0, f.y1) - f.lift * 0.7;
        c1y = Math.max(c1y, 12); c2y = Math.max(c2y, 12);
        var m = 1 - e;
        this.x = m * m * m * f.x0 + 3 * m * m * e * c1x + 3 * m * e * e * c2x + e * e * e * f.x1;
        this.y = m * m * m * f.y0 + 3 * m * m * e * c1y + 3 * m * e * e * c2y + e * e * e * f.y1;
        if (f.opts.trick && !f.trickDone && u > 0.3) { f.trickDone = true; rig.gesture(f.opts.trick); }
        moving = true;
        if (u >= 1) {
          this.flight = null; this.x = f.x1; this.y = f.y1;
          if (f.chain) {                         // touched down: step off the board and walk the rest of the way
            var c = f.chain, co = {}; for (var kk in c.opts) co[kk] = c.opts[kk];
            co.v = this.walkSpeed() * 0.55;
            this.walkTo(c.x, c.y, co).then(f.resolve);
          } else {
            this.rest(f.opts.land || 'front', f.opts.face); this.crouchKick = 0.75; this.grounded = !!f.opts.ground;
            if (f.opts.to && f.opts.stick) this.trackFn = f.opts.to;
            f.resolve(true);
          }
        }
      } else if (this.walk) {
        var w = this.walk;
        if (w.to) { var wp = w.to(); if (wp) { w.x1 = wp.x; w.y1 = wp.y; } }
        var wdx = w.x1 - this.x, adx = Math.abs(wdx);
        if (adx > 0.5) w.dir = wdx < 0 ? -1 : 1;
        var cruise = this.walkSpeed() * (this.reduced ? 0.85 : 1) * (w.opts.speed || 1);
        var vStop = Math.sqrt(2 * (cruise / 420) * adx);          // ease into the stop over the last few steps
        w.v = Math.min(w.v + cruise / 260 * dt, cruise, Math.max(vStop, cruise * 0.18));
        var stepPx = Math.min(adx, w.v * dt);
        this.x += w.dir * stepPx;
        this.y += (w.y1 - this.y) * (1 - Math.exp(-dt / 45));
        this.walkDist += stepPx / this.s;
        moving = true;
        if (adx - stepPx < 0.4) {
          this.walk = null; this.x = w.x1; this.y = w.y1; this.grounded = true;
          var land = w.opts.land || 'stand';
          this.rest(land, w.opts.face || (land === 'stand' ? w.dir : null));
          if (land === 'front' && !this.reduced && !w.opts.noHop) rig.gesture('hop');   // hops back onto his board
          if (w.opts.to && w.opts.stick) this.trackFn = w.opts.to;
          w.resolve(true);
        }
      } else if (this.dragP) {
        var k = 1 - Math.exp(-dt / 70);
        this.x += (this.dragP.x - this.x) * k; this.y += (this.dragP.y - this.y) * k; moving = true;
      } else if (this.seekP) {
        var k2 = 1 - Math.exp(-dt * this.seekP.k / 1000);
        this.x += (this.seekP.x - this.x) * k2; this.y += (this.seekP.y - this.y) * k2;
        moving = Math.abs(this.seekP.x - this.x) + Math.abs(this.seekP.y - this.y) > 3;
      } else if (this.trackFn) {
        var q = this.trackFn(); if (q) { this.x = q.x; this.y = q.y; }
      }
      // velocity (px/ms), smoothed
      var ivx = (this.x - px) / Math.max(dt, 1), ivy = (this.y - py) / Math.max(dt, 1);
      if (this.trackFn && !f) { ivx = 0; ivy = 0; }
      var sm = 1 - Math.exp(-dt / 90);
      this.vx += (ivx - this.vx) * sm; this.vy += (ivy - this.vy) * sm;
      var sp = Math.sqrt(this.vx * this.vx + this.vy * this.vy);

      // pose from motion
      if (this.fall) {
        rig.pose('front');
        rig.set({ lean: 0, speed: 0, vx: 0, vy: 0, glow: 0.2, crouch: 0 });
      } else if (this.dragP) {
        rig.pose('front'); rig.hold('drag');
        rig.set({ swing: clamp(this.vx * 1.4, -1, 1), lean: clamp(-this.vx * 26, -28, 28), speed: 0, vx: 0, vy: 0, glow: 0.3 });
      } else if (this.walk) {
        this.facing = this.walk.dir;
        rig.pose(this.reduced ? 'front' : 'walk'); rig.face(this.walk.dir);
        this.crouchKick = 0;
        rig.set({ walkDist: this.walkDist, lean: 0, speed: 0, vx: 0, vy: 0, glow: 0.3, crouch: 0 });
      } else {
        if (this.vx > 0.07) this.facing = 1; else if (this.vx < -0.07) this.facing = -1;
        var side = (moving || this.flight) && Math.abs(this.vx) > 0.13 && Math.abs(this.vx) > Math.abs(this.vy) * 0.3;
        if (side) { rig.pose('side'); rig.face(this.facing); }
        else if (moving || this.flight) { rig.pose(this.restPose === 'sit' ? 'front' : (this.restPose === 'side' ? 'side' : 'front')); if (this.restPose === 'side') rig.face(this.restFace || this.facing); }
        else { rig.pose(this.restPose); if (this.restPose === 'side' || this.restPose === 'stand') rig.face(this.restFace || this.facing); }
        var leanSide = side ? clamp(this.vx * 22, -22, 22) : clamp(this.vx * 8, -8, 8);
        this.crouchKick *= Math.exp(-dt / 140);
        rig.set({ lean: this.reduced ? 0 : leanSide, speed: clamp(sp / 0.8, 0, 1.6), vx: clamp(this.vx, -1.5, 1.5), vy: clamp(this.vy, -1.5, 1.5),
          glow: 0.42 + clamp(sp / 0.8, 0, 1) * 0.5, crouch: this.crouchKick > 0.05 ? this.crouchKick : 0 });
      }
      // anchor follows the pose smoothly (sitting down drops the body onto the edge)
      var a = ANCHOR[this.dragP ? 'front' : (rig.poseName || 'front')];
      var ak = 1 - Math.exp(-dt / 70);
      this.ax += (a[0] - this.ax) * ak; this.ay += (a[1] - this.ay) * ak;
      this.write();

      // glow trail behind the board
      if (this.o.onTrail && !this.reduced && sp > 0.16 && !this.dragP && !this.walk) {
        this.trailAcc += dt;
        if (this.trailAcc > 22) {
          this.trailAcc = 0;
          var sideNow = rig.poseName === 'side', d = rig.ch.dir[0] < 0 ? -1 : 1;
          var vxb = sideNow ? 120 + (52 - 120) * d : 120, vyb = sideNow ? 243 : 250;
          var left = this.x - this.ax * this.s, top = this.y - this.ay * this.s;
          this.o.onTrail(left + vxb * this.s, top + vyb * this.s, clamp(sp, 0.2, 1.4), this.s);
        }
      }
    },
    write: function () {
      var l = this.x - this.ax * this.s, t = this.y - this.ay * this.s;
      this.el.style.transform = 'translate3d(' + l.toFixed(1) + 'px,' + t.toFixed(1) + 'px,0)';
    },
    // the screen box of the figure right now
    box: function () { return { left: this.x - this.ax * this.s, top: this.y - this.ay * this.s, width: this.W, height: this.H }; },
    // a viewBox point -> screen (ignores bank/flip rotation; good enough for bubbles and beams)
    pt: function (vx, vy) { var b = this.box(); return { x: b.left + vx * this.s, y: b.top + vy * this.s }; }
  };

  /* glow trail: small mint motes that fade behind the board */
  function Trail(layer) { this.layer = layer; this.pool = []; this.live = 0; }
  Trail.prototype.emit = function (x, y, k, s) {
    if (this.live > 46) return;
    var d = this.pool.pop() || document.createElement('i');
    var size = (6 + Math.random() * 7) * (s ? Math.max(0.5, s * 2) : 1) * (0.7 + k * 0.4);
    d.className = 'l2-mote' + (Math.random() < 0.28 ? ' l2-mote--star' : '');
    d.style.cssText = 'left:' + (x - size / 2 + (Math.random() - 0.5) * 6).toFixed(1) + 'px;top:' + (y - size / 2 + (Math.random() - 0.5) * 5).toFixed(1) + 'px;width:' + size.toFixed(1) + 'px;height:' + size.toFixed(1) + 'px;';
    this.layer.appendChild(d); this.live++;
    var self = this;
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); self.live--; if (self.pool.length < 60) self.pool.push(d); }, 820);
  };

  window.Luca2Rig = {
    create: function (host, opts) { return new Rig(host, opts); },
    Flyer: Flyer, Trail: Trail, markup: markup, VB: VB, ANCHOR: ANCHOR, MOODS: Object.keys(MOODS)
  };
})();
