/* The Grey · Option A: interactive dotted world heat map (canvas dots + accessible HTML hotspots with tooltips).
   Land mask: js/a-land.js (Natural Earth 1:110m, public domain). Values are illustrative demo data from Grey.data.heat. */
(function () {
  'use strict';
  var G = window.Grey, A = window.GA, F = G.fmt, esc = F.esc;
  var RADIUS = { US: 15, IN: 9, AU: 13, AE: 3.6, SG: 2.6, CA: 17, CN: 14, DE: 4.5, GB: 4, NL: 2.6, FR: 5, JP: 5, KR: 3, BR: 13, MX: 8, ZA: 7 };
  var METRICS = {
    activity: { label: 'Buyer activity', get: function (h) { return h.activity; }, fmt: function (h) { return Math.round(h.activity * 100) + ' / 100'; } },
    bids: { label: 'Bids won', get: function (h) { return h.bids_won; }, fmt: function (h) { return String(h.bids_won); } },
    vendors: { label: 'Vendors based there', get: function (h) { return h.vendors; }, fmt: function (h) { return String(h.vendors); } }
  };
  /* other names a visitor (or Luca) may use for a region: GreyPage.spotlight('heatmap', 'UK') */
  var ALIAS = { US: 'usa|america|united states of america', GB: 'uk|britain|great britain|england', AE: 'uae|emirates|dubai', KR: 'korea', NL: 'holland', ZA: 'rsa' };
  var land = null;
  function decode() {
    if (land) return land;
    var L = window.GA_LAND; if (!L) return (land = []);
    var out = [];
    L.rows.forEach(function (hex, i) {
      var lat = L.lat0 - i * L.step;
      for (var c = 0; c < hex.length; c++) {
        var n = parseInt(hex.charAt(c), 16);
        for (var b = 0; b < 4; b++) if (n & (8 >> b)) { var j = c * 4 + b; if (j < L.cols) out.push([i, j, lat, -180 + L.step / 2 + j * L.step]); }
      }
    });
    land = out; land.rows = L.rows.length; land.cols = L.cols; return land;
  }
  function topCompound(country) {
    var counts = {};
    (G.data.recent_bids || []).forEach(function (b) { if (b.buyer_country === country) { var n = b.title.replace(/\s*\+.*$/, ''); counts[n] = (counts[n] || 0) + 1; } });
    var best = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
    return best || null;
  }

  A.map = function (root, opts) {
    opts = opts || {};
    var heat = (G.data.heat || []).slice();
    var L = decode(), rows = L.rows || 90, cols = L.cols || 240;
    var metric = opts.metric || 'activity', sel = null, cur = null, target = null, anim = 0;
    root.innerHTML =
      '<div class="map__stage" style="aspect-ratio:' + cols + ' / ' + rows + '"><canvas aria-hidden="true"></canvas><div class="maptip" role="tooltip" id="maptip"></div></div>' +
      '<div class="map__legend"><span class="scale"><span>Low</span><i></i><span>High</span></span><span>Shading shows relative buyer demand by region over the last 30 days · <span class="illus">Illustrative</span></span></div>';
    var stage = root.querySelector('.map__stage'), cv = root.querySelector('canvas'), tip = root.querySelector('.maptip'), ctx = cv.getContext('2d');
    // hotspots
    var max = {};
    Object.keys(METRICS).forEach(function (k) { max[k] = Math.max.apply(null, heat.map(METRICS[k].get)) || 1; });
    heat.forEach(function (h, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'hot'; b.dataset.code = h.code;
      b.style.left = ((h.lng + 180) / 360 * 100).toFixed(2) + '%';
      b.style.top = ((L.length ? (window.GA_LAND.lat0 + window.GA_LAND.step / 2 - h.lat) / (rows * window.GA_LAND.step) : (78 - h.lat) / 135) * 100).toFixed(2) + '%';
      b.style.setProperty('--d', (i % 5) * 0.5);
      b.innerHTML = '<i></i>';
      b.setAttribute('aria-describedby', 'maptip');
      b.setAttribute('data-spot', [A.spotTokens ? A.spotTokens(h.code, h.country) : h.code.toLowerCase(), ALIAS[h.code] || ''].filter(Boolean).join('|'));
      stage.appendChild(b);
    });
    function values(m) { var o = {}; heat.forEach(function (h) { o[h.code] = METRICS[m].get(h) / max[m]; }); return o; }
    /* the hottest region for the current metric carries data-luca-hot: where Luca hovers when he explains the map */
    function sizeHots(vals) {
      var top = Object.keys(vals).reduce(function (m, k) { return m == null || vals[k] > vals[m] ? k : m; }, null);
      stage.querySelectorAll('.hot').forEach(function (b) {
        b.style.setProperty('--a', (vals[b.dataset.code] || 0).toFixed(3)); b.setAttribute('aria-label', label(b.dataset.code));
        if (b.dataset.code === top) b.setAttribute('data-luca-hot', ''); else b.removeAttribute('data-luca-hot');
      });
    }
    function label(code) { var h = heat.filter(function (x) { return x.code === code; })[0]; return h.country + ': ' + METRICS[metric].label.toLowerCase() + ' ' + METRICS[metric].fmt(h); }
    function draw(vals) {
      var r = stage.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      var W = Math.max(1, Math.round(r.width)), H = Math.max(1, Math.round(r.height));
      if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      var cw = W / cols, ch = H / rows, rad = Math.max(0.8, Math.min(cw, ch) * 0.34);
      for (var k = 0; k < L.length; k++) {
        var d = L[k], lat = d[2], lng = d[3], hv = 0;
        for (var q = 0; q < heat.length; q++) {
          var h = heat[q], R = RADIUS[h.code] || 5, dl = (lng - h.lng) * Math.cos(lat * Math.PI / 180), dd = (dl * dl + (lat - h.lat) * (lat - h.lat)) / (R * R);
          if (dd < 1) { var v = (vals[h.code] || 0) * Math.pow(1 - dd, 0.9); if (v > hv) hv = v; }
        }
        var t = Math.pow(hv, 0.75);
        // #E1DFD9 -> #232323
        var cr = Math.round(225 + (35 - 225) * t), cg = Math.round(223 + (35 - 223) * t), cb = Math.round(217 + (35 - 217) * t);
        ctx.fillStyle = 'rgb(' + cr + ',' + cg + ',' + cb + ')';
        ctx.beginPath(); ctx.arc((d[1] + 0.5) * cw, (d[0] + 0.5) * ch, rad * (1 + t * 0.25), 0, 6.2832); ctx.fill();
      }
    }
    function setMetric(m, instant) {
      metric = m; target = values(m); sizeHots(target);
      if (!cur || instant || A.reduced) { cur = target; draw(cur); refreshTip(); return; }
      var from = cur, t0 = performance.now(); cancelAnimationFrame(anim);
      (function f(t) {
        var p = Math.min(1, (t - t0) / 650), e = 1 - Math.pow(1 - p, 3), mix = {};
        Object.keys(target).forEach(function (k) { mix[k] = from[k] + (target[k] - from[k]) * e; });
        cur = mix; draw(mix); if (p < 1) anim = requestAnimationFrame(f);
      })(t0);
      refreshTip();
    }
    function show(code, pinned) {
      var h = heat.filter(function (x) { return x.code === code; })[0]; if (!h) return;
      var b = stage.querySelector('.hot[data-code="' + code + '"]');
      stage.querySelectorAll('.hot').forEach(function (x) { x.classList.toggle('is-on', x === b); });
      var tc = topCompound(h.country), val = METRICS[metric].get(h) / max[metric];
      tip.innerHTML = '<b>' + esc(h.country) + '</b><dl><dt>Buyer activity</dt><dd>' + Math.round(h.activity * 100) + '/100</dd><dt>Bids won · 30 days</dt><dd>' + h.bids_won + '</dd><dt>Vendors based here</dt><dd>' + h.vendors + '</dd>' + (tc ? '<dt>Most requested</dt><dd>' + esc(tc) + '</dd>' : '') + '</dl><div class="bar"><i style="--w:' + Math.round(val * 100) + '%"></i></div>';
      place(b);
      tip.classList.add('is-on');
      if (pinned) sel = code;
      if (opts.onSelect) opts.onSelect(h, !!pinned);
    }
    /* place the tooltip from measured sizes: above the hotspot when it fits inside the map card, else below;
       clamp horizontally so it never clips at the card edges (phones included) */
    function place(b) {
      var sr = stage.getBoundingClientRect(), rr = root.getBoundingClientRect();
      // phones: the map card is too short for a tooltip, so it may overflow the card (CSS) and is bounded by the viewport instead
      var free = getComputedStyle(root).overflow === 'visible';
      var hd = document.querySelector('.hdr'), top = free ? Math.max(8, hd ? hd.getBoundingClientRect().bottom + 6 : 70) : rr.top, bot = free ? window.innerHeight - 8 : rr.bottom;
      var L = free ? 6 : rr.left + 6, R = free ? document.documentElement.clientWidth - 6 : rr.right - 6;
      var hx = parseFloat(b.style.left) / 100 * sr.width, hy = parseFloat(b.style.top) / 100 * sr.height;
      var tw = tip.offsetWidth || 240, th = tip.offsetHeight || 150, gap = 22;
      var above = sr.top + hy - top, below = bot - (sr.top + hy);
      var down = above < th + gap + 4 && below > above;
      var minX = L + tw / 2 - sr.left, maxX = R - tw / 2 - sr.left;
      tip.style.left = Math.max(minX, Math.min(maxX, hx)).toFixed(1) + 'px';
      tip.style.top = hy.toFixed(1) + 'px';
      tip.classList.toggle('below', down);
    }
    function hide() { if (sel) { show(sel); return; } tip.classList.remove('is-on'); stage.querySelectorAll('.hot').forEach(function (x) { x.classList.remove('is-on'); }); if (opts.onSelect) opts.onSelect(null); }
    function refreshTip() { if (tip.classList.contains('is-on')) { var on = stage.querySelector('.hot.is-on'); if (on) show(on.dataset.code); } }
    stage.addEventListener('pointerover', function (e) { var b = e.target.closest('.hot'); if (b) show(b.dataset.code); });
    stage.addEventListener('pointerout', function (e) { var b = e.target.closest('.hot'); if (b && !b.contains(e.relatedTarget)) hide(); });
    stage.addEventListener('focusin', function (e) { var b = e.target.closest('.hot'); if (b) show(b.dataset.code); });
    stage.addEventListener('focusout', function () { setTimeout(function () { if (!stage.contains(document.activeElement)) hide(); }, 0); });
    stage.addEventListener('click', function (e) { var b = e.target.closest('.hot'); if (b) { sel = sel === b.dataset.code ? null : b.dataset.code; if (sel) show(sel, true); else hide(); } });
    var ro = window.ResizeObserver ? new ResizeObserver(function () { draw(cur || values(metric)); }) : null;
    if (ro) ro.observe(stage); else window.addEventListener('resize', function () { draw(cur || values(metric)); });
    setMetric(metric, true);
    return {
      setMetric: setMetric,
      select: function (code) { sel = code; if (code) show(code, true); else hide(); },
      hover: function (code) { if (code) show(code); else hide(); },
      metrics: METRICS,
      destroy: function () { if (ro) ro.disconnect(); cancelAnimationFrame(anim); }
    };
  };
})();
