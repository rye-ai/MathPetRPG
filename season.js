/* Special times in the game: the picture on the login page, featured pets, bonus days and news.
   Everything comes from events/season.json, which the Events page in the admin dashboard writes. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), AWAY = ['none', 'summon', 'event'];
  const day = (d = new Date()) => { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }, nice = s => new Date(s + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const live = e => !!e && e.on !== false && (!e.start || e.start <= day()) && (!e.end || e.end >= day());
  let data = {}, homes = null; const now = k => (Array.isArray(data[k]) ? data[k] : []).filter(live), bonus = t => now('bonus').some(b => b.type === t);
  const find = id => { for (const r in PET_TYPES) { const p = (PET_TYPES[r] || []).find(x => x.id === id); if (p) return p; } return null; };
  /* Event pets stay out of the summon circle and eggs. They keep their rank. */
  function tidy() {
    const E = PET_TYPES.event = PET_TYPES.event || []; for (const p of E) if (p.rank) p.rarity = p.rank;
    for (let i = E.length - 1; homes && i >= 0; i--) { const p = E[i]; if ((p.home || homes[p.name]) !== 'summon') continue; const r = ['rare', 'epic', 'legendary'].includes(p.rarity) ? p.rarity : 'epic'; p.rarity = r; E.splice(i, 1); (PET_TYPES[r] = PET_TYPES[r] || []).push(p); }
    if (homes) for (const r of ['common', 'uncommon', 'rare', 'epic', 'legendary']) { const l = PET_TYPES[r]; if (l) for (let i = l.length - 1; i >= 0; i--) if (!l[i].home && homes[l[i].name] === 'event' || l[i].home === 'event') E.push(...l.splice(i, 1)); }
  }
  const SHARE = { rare: 0.5, epic: 0.45, legendary: 0.05 };
  const normal = id => { tidy(); for (const r in SHARE) if ((PET_TYPES[r] || []).some(p => p.id === id)) return SHARE[r] / PET_TYPES[r].length; return 0; };
  /* featured pets share at most 90% of each pull */
  const stars = () => { tidy(); const l = now('featured').map(f => ({ ...f, p: find(f.pet), c: Math.max(0, Math.min(90, Number(f.chance) || 0)) / 100 })).filter(f => f.p && f.c > 0), sum = l.reduce((a, f) => a + f.c, 0); if (sum > 0.9) l.forEach(f => { f.c *= 0.9 / sum; }); return l; };
  function pull() { let r = Math.random(); for (const f of stars()) if ((r -= f.c) < 0) return f.p; r = Math.random(); const pool = [PET_TYPES.rare, PET_TYPES.epic, PET_TYPES.legendary][r < 0.5 ? 0 : r < 0.95 ? 1 : 2]; return pool[Math.floor(Math.random() * pool.length)]; }
  const price = () => bonus('summon') ? 2500 : 5000;
  window.buyGacha = function () {
    const cost = price(); if (gameState.brainPoints < cost) return showToast(`You need ${cost} BP!`, 'error'); tidy(); const pulls = []; for (let i = 0; i < 3; i++) { const b = pull(), n = createPetInstance(b.id, b.name, true); if (n) pulls.push(n); } if (!pulls.length) return; adjustBP(-cost); updateStatsDisplay();
    gameState.pets.push(...pulls); applySquadLevelSync(); saveGame(true); startGachaAnimation(pulls);
  };
  const css = document.createElement('style'); css.textContent = `
  .login-overlay.ev{flex-flow:row wrap;align-content:safe center;align-items:safe center;justify-content:safe center;gap:16px clamp(16px,3vw,48px);padding:16px}.login-overlay.ev::before{content:"";position:fixed;inset:0;background:rgba(18,10,48,.45);backdrop-filter:blur(3px)}.login-overlay.ev .login-box{position:relative;margin:0;flex:0 1 400px}.ev-pic{position:relative;margin:0;flex:0 1 auto;max-width:min(58vw,900px);text-align:center}.ev-pic img{display:block;max-width:100%;max-height:82vh;max-height:82dvh;margin:auto;border-radius:22px;border:5px solid #c79424;box-shadow:0 18px 50px rgba(0,0,0,.55)}.ev-news{position:relative;flex:0 1 560px;margin:0;padding:14px 20px;border-radius:18px;background:rgba(255,252,240,.96);border:4px solid #c79424;color:#2d2748;text-align:left;font:bold 17px/1.4 Arial,sans-serif}.ev-pic+.ev-news{flex-basis:100%;max-width:900px;order:3}.ev-news b{display:block;font:400 24px/1.1 var(--title);color:#5b2fc4;margin-bottom:4px}
  @media(max-height:480px){.ev-pic{max-width:42vw}.login-overlay.ev{flex-wrap:wrap}.login-overlay.ev .login-box{flex:0 1 340px}}@media(max-width:820px) and (max-aspect-ratio:4/3),(max-aspect-ratio:1/1){.login-overlay.ev{flex-direction:column;flex-wrap:nowrap;justify-content:safe center}.ev-pic{max-width:min(620px,100%)}.ev-pic img{max-height:38vh;max-height:38dvh}.login-overlay.ev .login-box,.ev-news,.ev-pic+.ev-news{flex:none;width:100%;max-width:440px;order:0}}
  .s-star{display:flex;align-items:center;gap:14px;margin:0 0 14px;padding:10px 18px;border-radius:20px;border:4px solid #ffd24a;background:linear-gradient(100deg,#5b2fc4,#b43fb0);color:#fff;text-align:left;font:bold 16px/1.35 Arial,sans-serif;box-shadow:0 6px 0 #2b1260}.s-star img{width:92px;height:92px;object-fit:contain;filter:drop-shadow(0 6px 6px rgba(0,0,0,.4));flex:none}.s-star b{display:block;font:400 25px/1.1 var(--title);color:#ffe27a}`; document.head.append(css);
  /* the login page */
  function welcome() {
    const o = $('login-overlay'); if (!o) return; o.querySelectorAll('.ev-pic,.ev-news').forEach(e => e.remove()); const p = now('pictures').find(x => x.image), n = now('news').find(x => x.title || x.text), box = o.querySelector('.login-box'); o.classList.toggle('ev', !!(p || n)); if (n) { const d = document.createElement('div'); d.className = 'ev-news'; d.innerHTML = `<b>${esc(n.title)}</b>${esc(n.text)}`; box.before(d); }
    if (p) { const f = document.createElement('figure'), i = new Image(); f.className = 'ev-pic'; i.alt = p.title || 'Event picture'; i.onerror = () => { f.remove(); o.classList.toggle('ev', !!n); }; i.src = p.image; f.append(i); o.prepend(f); }
  }
  /* the summon page */
  const oldShop = window.renderShop; window.renderShop = function () {
    const r = oldShop.apply(this, arguments), b = $('s-summon'); if (!b) return r; const c = price(), rich = gameState.brainPoints >= c, hero = b.closest('.s-hero'), L = stars(), off = now('bonus').find(x => x.type === 'summon'); b.disabled = !rich; b.textContent = rich ? `Summon for ${c} BP` : `${c - gameState.brainPoints} more BP to summon`; b.onclick = () => buyGacha();
    const until = e => e.end ? ` Until ${nice(e.end)}.` : ''; if (off) hero.insertAdjacentHTML('beforebegin', `<div class="s-star"><span><b>Half price summons!</b>Only 2500 BP.${until(off)}</span></div>`); for (const f of L) hero.insertAdjacentHTML('beforebegin', `<div class="s-star">${f.p.image ? `<img src="${esc(f.p.image)}" alt="">` : ''}<span><b>Featured: ${esc(f.p.name)}</b>Each pet you summon has a ${Math.round(f.c * 1000) / 10}% chance to be ${esc(f.p.name)}!${until(f)}</span></div>`);
    if (L.length) { const left = 1 - L.reduce((a, f) => a + f.c, 0), o = hero.querySelectorAll('.s-odds span'), pc = v => Math.round(v * 1000) / 10 + '%'; [['Rare', 0.5], ['Epic', 0.45], ['Legendary', 0.05]].forEach(([n, v], i) => { if (o[i]) o[i].textContent = `${n} ${pc(v * left)}`; }); o[0].parentNode.insertAdjacentHTML('afterbegin', `<span style="background:#ff9ad8">Featured ${pc(1 - left)}</span>`); } return r;
  };
  /* bonus days and news */
  const oldMath = window.recordMathParticipation; window.recordMathParticipation = function (ok) { const r = oldMath.apply(this, arguments); if (ok && bonus('bp')) adjustBP(10); return r; };
  const oldLoad = window.loadProgressFromFirebase; window.loadProgressFromFirebase = async function () {
    tidy(); const r = await oldLoad.apply(this, arguments); setTimeout(async () => { const ui = $('main-game-ui'); if (!ui || ui.style.display === 'none') return; const n = now('news').find(x => x.title || x.text); if (!n || gameState.newsSeen === n.id || gameState.inBattle || (window.World3D && World3D.state.on)) return; gameState.newsSeen = n.id; await GameTell(n.title || 'News', n.text || ''); saveGame(true); }, 4000); return r;
  };
  const get = f => fetch(getGhUrl(f), { cache: 'no-cache' }).then(r => r.ok ? r.json() : Promise.reject(r.status)).catch(() => null);
  const ready = Promise.all([get('events/season.json').then(d => { if (d) data = d; welcome(); }), get('pets/wild_homes.json').then(j => { homes = j && j.homes || {}; tidy(); })]);
  window.Season = { ready, live, day, nice, find, normal, AWAY, stars, pull, bonus, catchBoost: () => bonus('catch') ? 2 : 1, get data() { return data; }, use(d) { data = d; welcome(); } };
})();
