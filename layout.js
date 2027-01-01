/* Small helpers for layout.css: the phone menus, and keeping your place in the pet strip. */
(function () {
  'use strict';
  const tabs = document.querySelector('.tabs'), more = document.getElementById('tab-more'), menu = document.getElementById('hdr-actions'), menuBtn = document.getElementById('hdr-menu-btn');
  const set = (box, btn, on) => { box.classList.toggle('open', on); btn.setAttribute('aria-expanded', on); };
  more.onclick = () => { set(menu, menuBtn, false); set(tabs, more, !tabs.classList.contains('open')); };
  menuBtn.onclick = () => { set(tabs, more, false); set(menu, menuBtn, !menu.classList.contains('open')); };
  document.addEventListener('click', e => {
    if (!more.contains(e.target)) set(tabs, more, false);
    if (!menuBtn.contains(e.target)) set(menu, menuBtn, false);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { set(tabs, more, false); set(menu, menuBtn, false); } });

  const wrap = (name, after, before) => { const old = window[name]; if (typeof old === 'function') window[name] = function () { const keep = before && before(); const r = old.apply(this, arguments); after(keep); return r; }; };
  wrap('switchTab', () => { const c = document.querySelector('.content'), t = document.querySelector('.tab.active'); if (c) c.scrollTop = 0; if (t && t.offsetParent) t.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
  wrap('renderHub', k => { const s = document.querySelector('.hub-sidebar'); if (s && k) { s.scrollLeft = k.x; s.scrollTop = k.y; } }, () => { const s = document.querySelector('.hub-sidebar'); return s && { x: s.scrollLeft, y: s.scrollTop }; });
  // Some question pictures have a fixed size. Give them a viewBox so they shrink whole instead of being cut off.
  const fit = root => root.querySelectorAll('svg:not([viewBox])').forEach(s => { const w = parseFloat(s.getAttribute('width')), h = parseFloat(s.getAttribute('height')); if (w && h) s.setAttribute('viewBox', `0 0 ${w} ${h}`); });
  ['#question-visual-container', '.battle-ui-panel', '#tower-math-content', '#exam-visual', '#review-visual', '#build-quiz-question', '#evo-chal-content'].forEach(q => { const el = document.querySelector(q); if (el) { fit(el); new MutationObserver(() => fit(el)).observe(el, { childList: true, subtree: true }); } });

  // Long word answers need two columns; short number answers can sit four across
  wrap('generateNextQuestion', () => { const m = document.getElementById('mcq-mode-container'); m.classList.toggle('long', [...m.children].some(b => b.textContent.length > 12)); });
})();
