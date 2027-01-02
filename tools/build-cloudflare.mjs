// Builds the copy of the game that Cloudflare hosts, in the "dist" folder.
// Runs by itself on every Cloudflare deploy. In that copy, art, sounds and questions
// load from Cloudflare instead of GitHub. The files in this repository are not changed.
import fs from 'node:fs';
import path from 'node:path';
const out = 'dist', skip = new Set(['.git', '.github', '.wrangler', 'node_modules', 'dist', 'tools', 'wrangler.jsonc', '.gitignore']);
const RAW = 'https://raw.githubusercontent.com/rye-ai/MathPetRPG/main/';
const RAW_JS = 'https://raw.githubusercontent.com/${GITHUB_CONFIG.username}/${GITHUB_CONFIG.repo}/${GITHUB_CONFIG.branch}/';
const LIST_JS = '`https://api.github.com/repos/${GITHUB_CONFIG.username}/${GITHUB_CONFIG.repo}/contents/${folderPath}?ref=${GITHUB_CONFIG.branch}`';
fs.rmSync(out, { recursive: true, force: true });
let files = 0;
(function copy(dir) {
  for (const e of fs.readdirSync(dir || '.', { withFileTypes: true })) {
    if (!dir && skip.has(e.name)) continue;
    const from = path.join(dir, e.name), to = path.join(out, from);
    if (e.isDirectory()) { copy(from); continue; }
    fs.mkdirSync(path.dirname(to), { recursive: true }); files++;
    if (/\.(html|js|css|json)$/i.test(e.name)) {
      let t = fs.readFileSync(from, 'utf8').replaceAll(RAW, '/').replaceAll(RAW_JS, '/');
      if (from === 'index.html') { if (!t.includes(LIST_JS)) throw new Error('Could not find the GitHub folder lookup in index.html'); t = t.replace(LIST_JS, '`/folder-lists/${folderPath}.json`');
        // Saved lessons and exams point at GitHub; load the same files from Cloudflare
        t = t.replace('<head>', `<head>\n<script>(()=>{const g=${JSON.stringify(RAW)},f=window.fetch;window.fetch=(u,o)=>f.call(window,typeof u==='string'&&u.startsWith(g)?'/'+u.slice(g.length):u,o)})()</script>`); }
      fs.writeFileSync(to, t);
    } else fs.copyFileSync(from, to);
  }
})('');
// download_url stays the GitHub address on purpose: lessons teachers already assigned are saved under it.
// Lists of question and test files, so the game never has to ask GitHub (which limits how often a school can ask)
for (const top of ['questions', 'tests']) for (const g of fs.readdirSync(top)) {
  const dir = `${top}/${g}`; if (!fs.statSync(dir).isDirectory() || !g.startsWith('grade_')) continue;
  const list = fs.readdirSync(dir).map(name => ({ name, type: 'file', path: `${dir}/${name}`, download_url: RAW + [top, g, name].map(encodeURIComponent).join('/') }));
  fs.mkdirSync(`${out}/folder-lists/${top}`, { recursive: true }); fs.writeFileSync(`${out}/folder-lists/${dir}.json`, JSON.stringify(list));
}
// Let student devices remember pictures and sounds, so pages open faster. The pet lists are left out, so new pets show up right away
fs.writeFileSync(`${out}/_headers`, ['sprite', 'models', 'audio', 'vendor', ...['pets', 'enemies'].flatMap(t => fs.readdirSync(t, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => `${t}/${e.name}`))].map(d => `/${d}/*\n  Cache-Control: public, max-age=3600, stale-while-revalidate=604800\n`).join('\n'));
console.log(`Ready: ${files} files`);
