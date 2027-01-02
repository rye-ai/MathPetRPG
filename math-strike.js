/* Math Strike: every attack in a normal battle starts with a math question.
   Right answer  = stronger hit and +5 BP. Three in a row = Brain Burst.
   Wrong answer  = weaker hit, the right answer is shown, and that question comes back later.
   Change the numbers here to rebalance. Set ON to false to restore the old battle. */
(function () {
  'use strict';
  const RULES = window.MATH_STRIKE_RULES = { ON: true, right: 1.25, wrong: 0.5, burstAt: 3, bp: 5, retryAfter: 3 };
  let recent = [], missed = [], turn = 0, open = false;
  const css = document.createElement('style');
  css.textContent = `
  .ms{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:12px 20px;align-items:center;width:100%;color:#1f2937}
  .ms-head{grid-column:1/-1;display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 12px;font-weight:bold;font-size:15px;color:#3f4bb0}
  .ms-q{text-align:center;font-size:22px;line-height:1.35;font-weight:bold;overflow-wrap:anywhere}
  .ms-vis{margin-top:8px;overflow-x:auto;font-weight:normal} .ms-vis svg{max-width:100%;height:auto;max-height:170px;display:inline-block}
  .ms-opts{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .ms-opts button{min-height:56px;padding:8px;border:3px solid #a3aef0;border-radius:12px;background:#fff;color:#1f2937;font:bold 20px Arial,sans-serif;cursor:pointer;overflow-wrap:anywhere}
  .ms-opts button:hover:enabled{background:#eef0ff} .ms button:focus-visible{outline:4px solid #f6ad55}
  .ms-opts .right{background:#d9f7e3;border-color:#22804a} .ms-opts .wrong{background:#fde2e2;border-color:#b83232}
  .ms-say{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:center;font-size:18px;font-weight:bold}
  .ms-say:empty{display:none} .ms-say button,.ms-back,.ms-hear{border:0;border-radius:10px;padding:10px 16px;font:bold 15px Arial,sans-serif;cursor:pointer}
  .ms-say button{background:#3f4bb0;color:#fff;font-size:17px} .ms-back,.ms-hear{background:#e2e6f3;color:#1f2937;padding:6px 12px}
  @media(max-width:640px){.ms{grid-template-columns:1fr}.ms-q{font-size:19px}}`;
  document.head.appendChild(css);

  const same = (a, b) => String(a).trim() === String(b).trim();
  /* Makes sure every question can really be answered. Returns null for one that can't. */
  function prepare(q) {
    if (!q || q.a === undefined || q.a === null) return null;
    let o = Array.isArray(q.options) && q.options.length > 1 ? q.options.slice() : null;
    if (!o) { if (!/^-?\d+(\.\d+)?$/.test(String(q.a).trim())) return null; o = MathEngine.generateDistractors(Number(q.a)); }
    if (!o.some(x => same(x, q.a))) return null;
    for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    return { src: q, text: q.q, vis: q.qVisualHTML && q.qVisualHTML !== q.q ? q.qVisualHTML : '', a: q.a, options: o };
  }
  /* The teacher's topics come first. Only when they hold no questions (none picked, or only a web page lesson) the grade library is used. */
  const pools = () => { const a = gameState.activeQuestionPool || []; return a.length && a.some(q => prepare(q)) ? [a] : [a, gameState.gradeMasterPool || []]; };
  window.topicQuestion = () => { const p = pick(); return { q: p.text, text: p.text, qVisualHTML: p.vis, a: p.a, options: p.options }; };
  window.teacherTopics = () => (gameState.activeQuestionPool || []).some(q => prepare(q));
  /* Questions a student missed are saved with the game and come back on other days until answered right. */
  const keyOf = q => { let h = 7; for (const c of String(q.q) + '|' + q.a) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h.toString(36); };
  function note(q, ok) { if (!q) return; if (window.Skills) Skills.note(q, ok); const k = keyOf(q), list = (Array.isArray(gameState.reviewMath) ? gameState.reviewMath : []).filter(x => x !== k); if (!ok) list.push(k); gameState.reviewMath = list.slice(-30); }
  function old() { const list = gameState.reviewMath; if (!Array.isArray(list) || !list.length || turn % 4) return null; const want = new Set(list); for (const pool of pools()) for (const q of pool) if (!recent.includes(q) && want.has(keyOf(q))) { const p = prepare(q); if (p) { p.again = true; recent.push(q); return p; } } return null; }
  /* Reads a question out loud */
  function speak(html) { if (!('speechSynthesis' in window)) return; const d = document.createElement('div'); d.innerHTML = html; const t = d.textContent.replace(/_{2,}/g, ' blank ').replace(/[×✕]/g, ' times ').replace(/÷/g, ' divided by ').replace(/(\d)\s*[-−–]\s*(?=\d)/g, '$1 minus ').replace(/\+/g, ' plus ').replace(/=/g, ' equals '); speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.rate = 0.9; speechSynthesis.speak(u); }
  window.MathTalk = { note, speak, again: q => missed.push({ q, at: turn + RULES.retryAfter }) };
  const checkOld = window.checkAnswer; window.checkAnswer = function (v) { const q = gameState.currentQuestion, first = gameState.isFirstAttempt; const res = checkOld.apply(this, arguments); if (q && first && v !== undefined) note(q, v == q.a); return res; };
  /* Missed questions first, then topics the teacher assigned, then the grade library, then made-up facts. */
  function pick() {
    turn++; const due = missed.findIndex(m => m.at <= turn); if (due >= 0) { const r = prepare(missed.splice(due, 1)[0].q); if (r) { r.again = true; return r; } } const o = old(); if (o) return o;
    for (const pool of pools()) {
      if (!pool || !pool.length) continue;
      for (let i = 0; i < 25; i++) { const q = pool[Math.floor(Math.random() * pool.length)]; if (recent.includes(q) && i < 20) continue; const r = prepare(q); if (r) { recent.push(q); if (recent.length > Math.min(12, pool.length - 1)) recent.shift(); return r; } }
    }
    return prepare(MathEngine.generate(gameState.grade || '1'));
  }
  window.pickMathQuestion = pick;

  function ask(pid, attack) {
    const q = pick(), panel = document.querySelector('.battle-ui-panel'), move = findShopItem(pid); if (!q || !panel) return attack();
    open = true; const streak = gameState.combo || 0, card = document.createElement('div'); card.className = 'ms';
    card.innerHTML = `<div class="ms-head"><span class="ms-move"></span><span class="ms-streak"></span><button type="button" class="ms-hear" aria-label="Read the question out loud">🔊 Listen</button><button type="button" class="ms-back">Pick another move</button></div><div class="ms-q"><div>${q.text}</div>${q.vis ? `<div class="ms-vis">${q.vis}</div>` : ''}</div><div class="ms-opts"></div><div class="ms-say" role="status"></div>`;
    card.querySelector('.ms-move').textContent = (q.again ? 'Try this one again: ' : 'Power up: ') + move.name;
    const stars = n => { card.querySelector('.ms-streak').textContent = 'Streak: ' + '★'.repeat(Math.min(n, RULES.burstAt)) + '☆'.repeat(Math.max(0, RULES.burstAt - n)); }; stars(streak);
    const opts = card.querySelector('.ms-opts'), say = card.querySelector('.ms-say'), back = card.querySelector('.ms-back');
    card.querySelector('.ms-hear').onclick = () => speak(q.text);
    back.onclick = () => { missed.push({ q: q.src, at: turn + 1 }); open = false; renderBattle(); };
    q.options.forEach(o => { const b = document.createElement('button'); b.type = 'button'; b.textContent = o; b.onclick = () => answer(o, b); opts.appendChild(b); });
    panel.replaceChildren(card);
    const go = mult => { open = false; if (!gameState.inBattle) return; window.mathStrikeMult = mult; Promise.resolve(attack()).finally(() => { window.mathStrikeMult = 1; }); };
    function answer(o, b) {
      back.remove(); opts.querySelectorAll('button').forEach(x => { x.disabled = true; if (same(x.textContent, q.a)) x.classList.add('right'); });
      note(q.src, same(o, q.a)); if (same(o, q.a)) {
        soundManager.playSFX('correct'); gameState.combo = (gameState.combo || 0) + 1; stars(gameState.combo); addBP(RULES.bp);
        if (gameState.combo >= RULES.burstAt) { gameState.burstMode = true; gameState.combo = 0; say.textContent = `${RULES.burstAt} in a row! Brain Burst!`; } else say.textContent = 'Correct! Full power!';
        setTimeout(() => go(RULES.right), 750);
      } else {
        soundManager.playSFX('wrong'); gameState.combo = 0; stars(0); gameState.burstMode = false; b.classList.add('wrong'); missed.push({ q: q.src, at: turn + RULES.retryAfter });
        say.textContent = `The answer is ${q.a}. You'll see this one again.`; const n = document.createElement('button'); n.type = 'button'; n.textContent = 'Got it, attack!'; n.onclick = () => { n.disabled = true; go(RULES.wrong); }; say.appendChild(n); n.focus(); n.scrollIntoView({ block: 'nearest' });
      }
    }
  }
  const attackOld = window.usePowerAsync, renderOld = window.renderBattle;
  window.usePowerAsync = function (pid) {
    const bs = gameState.battleState; if (!RULES.ON || !bs || open) return RULES.ON && open ? undefined : attackOld(pid);
    if (bs.turnInProgress || bs.playerHP <= 0) return attackOld(pid); ask(pid, () => attackOld(pid));
  };
  window.renderBattle = function () {
    open = false; const r = renderOld.apply(this, arguments);
    if (RULES.ON) document.querySelectorAll('#action-buttons-grid [onclick="openInBattleMath()"]').forEach(b => b.remove()); // every attack is now a focus question
    return r;
  };
})();
