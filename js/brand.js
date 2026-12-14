/* Brand selection. The calculator is the same for every brand; only the names, logos and colors change.
   The brand is picked from the web address: a host name containing "sludgehammer" shows the SludgeHammer
   brand, anything else shows Hydro-Action. Add ?brand=sludgehammer or ?brand=hydroaction to the address
   to override this (used for testing on this computer). Colors are in css/app.css under html.brand-<id>. */
(function (root) {
  'use strict';
  const BRANDS = {
    hydroaction: {
      id: 'hydroaction',
      name: 'Hydro-Action',
      company: 'Hydro-Action, Inc.',
      calcName: 'Hydro-Action TDH &amp; Flow Calculator',   // first use, on screen and in the report stamp
      logo: 'img/logo.svg',                                  // app header
      logoFallback: 'https://hydro-action.com/wp-content/uploads/2025/03/hydro-action-logo.svg',
      reportLogo: 'img/logo.svg',                            // printed report
      wordmark: '<span class="wordmark"><span class="wm-h">hydro</span><span class="wm-dot">·</span><span class="wm-a">action</span></span>',
    },
    sludgehammer: {
      id: 'sludgehammer',
      name: 'SludgeHammer',
      company: 'SludgeHammer Group, Ltd.',
      calcName: 'SludgeHammer&reg; TDH &amp; Flow Calculator',
      logo: 'img/sludgehammer-web-logo.svg',
      logoFallback: '',
      reportLogo: 'img/sludgehammer-web-logo.svg',
      wordmark: '<span class="wordmark wm-sh">SludgeHammer&reg;</span>',   // the logo is in the white site header (css/sh-site.css)
    },
  };

  function pick(loc) {
    const q = /[?&]brand=([a-z]+)/i.exec((loc && loc.search) || '');
    if (q && BRANDS[q[1].toLowerCase()]) return BRANDS[q[1].toLowerCase()];
    if (/sludgehammer/i.test((loc && loc.hostname) || '')) return BRANDS.sludgehammer;
    return BRANDS.hydroaction;
  }

  const B = pick(root.location);
  root.BRANDS = BRANDS;
  root.BRAND = B;
  root.pickBrand = pick;

  if (root.document) {
    const doc = root.document;
    doc.documentElement.classList.add('brand-' + B.id);
    // Fill in the app header once it exists.
    const apply = () => {
      const img = doc.getElementById('brandLogo');
      if (img) {
        doc.title = B.calcName.replace(/&amp;/g, '&').replace(/&reg;/g, '®');
        img.alt = B.name;
        img.onload = () => doc.documentElement.classList.add('has-logo');
        img.onerror = () => { if (B.logoFallback && !img.dataset.tried) { img.dataset.tried = 1; img.src = B.logoFallback; } else img.remove(); };
        img.src = B.logo;
      }
      const wm = doc.getElementById('brandWordmark');
      if (wm) wm.innerHTML = B.wordmark;
    };
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', apply); else apply();
  }
})(typeof window !== 'undefined' ? window : globalThis);
