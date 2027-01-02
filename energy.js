/* Energy anywhere: tap the energy number on any screen (or Refill in the Infinity Tower) to use a potion, buy one,
   or solve problems from the teacher's topics. Every right answer gives 10 energy. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), GIVE = 10, POTION = 50, same = (a, b) => String(a).trim() === String(b).trim(), now = () => Math.max(0, Math.floor(Number(gameState.stamina) || 0)), have = () => Number(gameState.inventory.stamina_potion) || 0, price = () => Number((findShopItem('stamina_potion') || {}).price) || 40;
  const css = document.createElement('style'); css.textContent = `.stamina-display,.nrg{cursor:pointer}.stamina-display:hover{filter:brightness(1.2)}.stamina-display:focus-visible,.nrg:focus-visible{outline:4px solid #ffd24a}#earn.en .track i{background:linear-gradient(#8fe4ff,#2a9bff)}#earn.en .w{display:grid;gap:10px;margin:14px 0}#earn.en .w .gbtn{width:100%}#earn.en [hidden]{display:none!important}`; document.head.append(css);
  let box = null; const paint = () => document.querySelectorAll('.en-now').forEach(e => { e.textContent = now(); });
  /* need: energy the student wants. then: what to do as soon as there is enough */
  function open(need = 0, then) {
    if (box) return; const back = document.activeElement, d = box = document.createElement('div'), q = s => d.querySelector(s); d.id = 'earn'; d.className = 'en'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Energy');
    d.innerHTML = '<div><h2>Energy</h2><div class="track"><i></i></div><p class="c" aria-live="polite"></p><div class="w"><button type="button" class="gbtn green sv"></button><button type="button" class="gbtn po"></button><button type="button" class="gbtn alt bu"></button></div><div class="m" hidden><div class="q"></div><div class="v"></div><div class="o"></div></div><p class="s" role="status"></p><div class="r"><button type="button" class="gbtn nx" hidden>Next question</button><button type="button" class="gbtn green gg" hidden>Go!</button><button type="button" class="gbtn alt x">Close</button></div></div>'; document.body.append(d);
    const close = () => { d.remove(); box = null; paint(); saveGame(); if (window.World3D && World3D.hud) World3D.hud(); if (back && back.isConnected) back.focus({ preventScroll: true }); };
    const bar = () => { const n = now(), full = n >= 100; q('.track i').style.width = n + '%'; q('.c').textContent = full ? 'Your energy is full!' : need > n ? `You have ${n} energy. You need ${need}.` : `You have ${n} of 100 energy.`; q('.sv').textContent = `Solve problems: +${GIVE} for each right answer`; q('.sv').disabled = full; q('.po').textContent = `Use an energy potion: +${POTION} (you have ${have()})`; q('.po').disabled = full || !have(); q('.bu').textContent = `Buy and use a potion: ${price()} BP`; q('.bu').disabled = full || gameState.brainPoints < price(); q('.gg').hidden = !(then && n >= need); paint(); };
    const add = n => { adjustStamina(n); soundManager.playSFX('heal'); q('.s').textContent = `+${n} energy!`; saveGame(); bar(); };
    q('.x').onclick = close; q('.gg').onclick = () => { close(); then(); }; q('.po').onclick = () => { if (!have() || now() >= 100) return; gameState.inventory.stamina_potion--; add(POTION); }; q('.bu').onclick = () => { if (gameState.brainPoints < price() || now() >= 100) return; adjustBP(-price()); add(POTION); }; q('.sv').onclick = q('.nx').onclick = ask;
    d.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); if (e.key === 'Tab') { const b = [...d.querySelectorAll('button')].filter(x => !x.disabled && x.offsetParent), i = b.indexOf(document.activeElement); if (!b.length) return; e.preventDefault(); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); } });
    function ask() {
      const m = pickMathQuestion(); if (!m || now() >= 100) { q('.m').hidden = true; q('.w').hidden = false; return bar(); } q('.w').hidden = true; q('.m').hidden = false; q('.nx').hidden = true; q('.s').textContent = ''; q('.q').innerHTML = m.text; q('.v').innerHTML = m.vis || ''; const o = q('.o'); o.replaceChildren(...m.options.map(x => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x; b.onclick = () => {
        const ok = same(x, m.a); o.querySelectorAll('button').forEach(k => { k.disabled = true; if (same(k.textContent, m.a)) k.classList.add('yes'); }); MathTalk.note(m.src, ok); recordMathParticipation(ok);
        if (ok) { soundManager.playSFX('correct'); adjustStamina(GIVE); bar(); q('.s').textContent = `Correct! +${GIVE} energy`; setTimeout(() => { if (box === d && !q('.m').hidden) ask(); }, 800); } else { soundManager.playSFX('wrong'); b.classList.add('no'); MathTalk.again(m.src); q('.s').textContent = `The answer is ${m.a}.`; q('.nx').hidden = false; q('.nx').focus(); } }; return b; })); o.firstElementChild.focus({ preventScroll: true });
    }
    bar(); (q('.po').disabled ? q('.sv') : q('.po')).focus({ preventScroll: true });
  }
  /* the energy number in the top bar is a button on every screen */
  const pill = document.querySelector('.stamina-display'); if (pill) { pill.setAttribute('role', 'button'); pill.tabIndex = 0; pill.setAttribute('aria-label', 'Refill energy'); pill.title = 'Refill energy'; pill.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }; }
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('.stamina-display,.nrg,[data-energy]'); if (t) { e.stopPropagation(); open(); return; } const w = e.target.closest && e.target.closest('.w3-pot[data-i="stamina_potion"]'); if (w && !have() && now() < 100) { e.stopPropagation(); open(); } }, true);
  const stats = window.updateStatsDisplay; window.updateStatsDisplay = function () { const r = stats.apply(this, arguments); paint(); return r; };
  /* too tired to climb? fill up right there */
  const climb = window.startTowerFloor; window.startTowerFloor = async function () { if (now() < 10) { open(10, () => startTowerFloor()); return; } return climb.apply(this, arguments); };
  window.Energy = { open };
})();
