/* Option C (Storefront): SVG vial renders for The Grey.
   GS.vial(compound, size, opts) returns an inline <svg> string: a flip-off cap tinted by category, an aluminium crimp,
   clear glass with a lyophilised cake, and a wrap label with a category colour band, the compound, the size and
   RESEARCH USE ONLY. Shared gradients live in one hidden <svg> (GS.vialDefs) so every vial stays small and id-safe. */
(function () {
  'use strict';
  var GS = window.GS = window.GS || {};

  // category palette: band (label stripe), cap (flip-off cap), soft (tile tint), ink (text on soft)
  var CAT = {
    'Metabolic':    { band: '#B07B2C', cap: '#8F6220', soft: '#F6EBDA', ink: '#6E4A14' },
    'Repair':       { band: '#2E8277', cap: '#226A61', soft: '#E1F0EC', ink: '#1B5A52' },
    'GH axis':      { band: '#4062A8', cap: '#324F8C', soft: '#E4EAF6', ink: '#2B4479' },
    'Neuro':        { band: '#7656A8', cap: '#5F4490', soft: '#ECE6F5', ink: '#4F3878' },
    'Longevity':    { band: '#5B8749', cap: '#486E39', soft: '#E7F0E1', ink: '#3C5D30' },
    'Immune':       { band: '#BD5546', cap: '#9C4337', soft: '#F8E5E1', ink: '#83372C' },
    'Endocrine':    { band: '#A24C7B', cap: '#853C64', soft: '#F4E3EC', ink: '#6E3053' },
    'Melanocortin': { band: '#8B5B3D', cap: '#6F4730', soft: '#F1E6DE', ink: '#5D3B27' }
  };
  var DEFAULT = { band: '#6B7178', cap: '#3A3F45', soft: '#ECEAE5', ink: '#3A3F45' };
  GS.CAT = CAT;
  GS.catColor = function (cat) { return CAT[cat] || DEFAULT; };
  GS.CATS = Object.keys(CAT);

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  GS.vialDefs = function () {
    if (document.getElementById('gs-vial-defs')) return;
    var d = document.createElement('div');
    d.innerHTML = '<svg id="gs-vial-defs" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>' +
      '<linearGradient id="gsGlass" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#DCE3E8"/><stop offset=".14" stop-color="#F7FAFB"/><stop offset=".5" stop-color="#EEF2F4"/><stop offset=".86" stop-color="#E2E8EC"/><stop offset="1" stop-color="#CBD4DA"/></linearGradient>' +
      '<linearGradient id="gsAlu" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#A9B0B7"/><stop offset=".22" stop-color="#E9ECEF"/><stop offset=".55" stop-color="#C4CAD0"/><stop offset=".8" stop-color="#E3E6E9"/><stop offset="1" stop-color="#9DA4AB"/></linearGradient>' +
      '<linearGradient id="gsCapSheen" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".25" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>' +
      '<linearGradient id="gsLabel" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".09"/><stop offset=".12" stop-color="#000" stop-opacity="0"/><stop offset=".88" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".1"/></linearGradient>' +
      '<linearGradient id="gsCake" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#ECE8DF"/></linearGradient>' +
      '<radialGradient id="gsShadow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#1B1E22" stop-opacity=".22"/><stop offset="1" stop-color="#1B1E22" stop-opacity="0"/></radialGradient>' +
      '</defs></svg>';
    document.body.appendChild(d.firstChild);
  };

  /* vial(compoundObjOrName, size, opts) opts: {category, label (aria), cls} */
  GS.vial = function (c, size, opts) {
    opts = opts || {};
    var name = typeof c === 'object' ? c.name : String(c || '');
    var cat = opts.category || (typeof c === 'object' ? c.category : '') || '';
    var col = GS.catColor(cat);
    size = String(size || (c && c.sizes ? c.sizes[c.sizes.length - 1] : '10mg')).replace(/(\d)\s*mg/i, '$1 mg');
    // name layout: one line, or two for long names with a space
    var lines = [name];
    if (name.length > 12 && name.indexOf(' ') > 0) { var i = name.lastIndexOf(' '); lines = [name.slice(0, i), name.slice(i + 1)]; }
    var longest = Math.max.apply(null, lines.map(function (l) { return l.length; }));
    var fs = Math.min(13.5, 64 / (longest * 0.6));
    var nameY = lines.length === 2 ? 118 : 124;
    var nameSvg = lines.map(function (l, k) {
      return '<text x="60" y="' + (nameY + k * (fs + 1.5)) + '" text-anchor="middle" font-size="' + fs.toFixed(1) + '" font-weight="700" fill="#15181C" letter-spacing="-.2">' + esc(l) + '</text>';
    }).join('');
    var sizeY = nameY + (lines.length - 1) * (fs + 1.5) + 14;
    var aria = opts.label || (name + ' ' + size + ' vial, research use only');
    return '<svg class="vial' + (opts.cls ? ' ' + opts.cls : '') + '" viewBox="0 0 120 226" role="img" aria-label="' + esc(aria) + '" font-family="Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif">' +
      '<ellipse cx="60" cy="214" rx="44" ry="7" fill="url(#gsShadow)"/>' +
      // cap + crimp
      '<rect x="33" y="8" width="54" height="21" rx="6" fill="' + col.cap + '"/>' +
      '<rect x="33" y="8" width="54" height="21" rx="6" fill="url(#gsCapSheen)"/>' +
      '<rect x="37" y="10" width="46" height="3" rx="1.5" fill="#fff" opacity=".18"/>' +
      '<rect x="31" y="27" width="58" height="16" rx="3" fill="url(#gsAlu)"/>' +
      '<rect x="31" y="33" width="58" height="1.2" fill="#8E959C" opacity=".55"/>' +
      '<rect x="31" y="38" width="58" height="1" fill="#fff" opacity=".6"/>' +
      // neck + body
      '<path d="M40 43h40v8c0 3 3 4 7 6 8 4 11 8 11 15v122c0 9-6 14-15 14H37c-9 0-15-5-15-14V72c0-7 3-11 11-15 4-2 7-3 7-6z" fill="url(#gsGlass)" stroke="#C9D1D7" stroke-width="1.2"/>' +
      // lyophilised cake
      '<path d="M25 184c6-3 12-2 18-3.5s11-2.5 17-1.5 12 2.5 18 1.5 9-1 17 1.5V194c0 7-5 11-12 11H37c-7 0-12-4-12-11z" fill="url(#gsCake)" opacity=".96"/>' +
      '<path d="M25 184c6-3 12-2 18-3.5s11-2.5 17-1.5 12 2.5 18 1.5 9-1 17 1.5" fill="none" stroke="#DAD4C8" stroke-width=".8"/>' +
      // label
      '<rect x="22" y="84" width="76" height="88" fill="#FFFFFF"/>' +
      '<rect x="22" y="84" width="76" height="11" fill="' + col.band + '"/>' +
      '<text x="60" y="91.8" text-anchor="middle" font-size="5" font-weight="700" letter-spacing="1.1" fill="#fff">' + esc(String(cat || 'RESEARCH').toUpperCase()) + '</text>' +
      nameSvg +
      '<text x="60" y="' + sizeY + '" text-anchor="middle" font-size="10" font-weight="500" fill="#5A6068">' + esc(size) + '</text>' +
      '<rect x="36" y="' + (sizeY + 8) + '" width="48" height=".7" fill="#E0DACE"/>' +
      '<text x="60" y="' + (sizeY + 17) + '" text-anchor="middle" font-size="5" font-weight="600" letter-spacing=".8" fill="#6E747B" textLength="60" lengthAdjust="spacingAndGlyphs">RESEARCH USE ONLY</text>' +
      '<text x="60" y="' + (sizeY + 24) + '" text-anchor="middle" font-size="3.6" letter-spacing=".2" fill="#969BA1" textLength="66" lengthAdjust="spacingAndGlyphs">NOT FOR HUMAN OR VETERINARY USE</text>' +
      '<rect x="22" y="84" width="76" height="88" fill="url(#gsLabel)"/>' +
      // glass highlights
      '<rect x="26" y="62" width="4.5" height="21" rx="2.25" fill="#fff" opacity=".72"/>' +
      '<rect x="26" y="173" width="4.5" height="23" rx="2.25" fill="#fff" opacity=".72"/>' +
      '<rect x="24.5" y="84" width="2.4" height="88" fill="#fff" opacity=".55"/>' +
      '<rect x="91" y="70" width="2" height="13" rx="1" fill="#fff" opacity=".45"/>' +
      '<rect x="91" y="173" width="2" height="15" rx="1" fill="#fff" opacity=".45"/>' +
      '</svg>';
  };
})();
