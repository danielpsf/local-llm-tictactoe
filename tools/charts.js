// Builds a static small-multiples bar chart page from data.json. Usage: node charts.js <data.json> <out.html>
const fs = require('fs');
const d = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
// 62 s, 2 min 59 s, 1 h 7 min 55 s
const dur = v => { const s = Math.round(v), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
  return h ? `${h} h ${m} min ${r} s` : m ? `${m} min ${r} s` : `${r} s`; };
console.assert(dur(62) === '1 min 2 s' && dur(4075) === '1 h 7 min 55 s' && dur(45) === '45 s');
const metrics = [
  { k: 'gen_s', t: 'Time to write the game', u: 's', f: dur },
  { k: 'tokens', t: 'Tokens generated (thinking + answer)', u: '', f: v => v.toLocaleString('en-US') },
  { k: 'tps', t: 'Generation speed', u: 'tok/s', f: v => v.toFixed(1) + ' tok/s' },
  { k: 'mem_gb', t: 'Model size in memory', u: 'GB', f: v => v.toFixed(0) + ' GB' },
];
const W = 540, rowH = 34, left = 150, right = 90;
const panel = m => {
  const max = Math.max(...d.models.map(x => x[m.k]));
  const H = d.models.length * rowH + 10;
  const rows = d.models.map((x, i) => {
    const w = Math.max(4, (x[m.k] / max) * (W - left - right));
    const y = 5 + i * rowH;
    return `<text x="${left - 10}" y="${y + 20}" text-anchor="end" class="lab">${x.name}</text>
      <rect x="${left}" y="${y + 6}" width="${w}" height="20" rx="4" fill="#257de0"/>
      <text x="${left + w + 8}" y="${y + 21}" class="val">${m.f(x[m.k])}</text>`;
  }).join('');
  return `<div class="p"><h2>${m.t}</h2><svg width="${W}" height="${H}">
    <line x1="${left}" x2="${left}" y1="0" y2="${H}" stroke="#ccc"/>${rows}</svg></div>`;
};
fs.writeFileSync(process.argv[3], `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body{margin:0;background:#fff;font-family:-apple-system,"Segoe UI",Roboto,sans-serif;color:#191919}
.wrap{width:1160px;padding:32px 40px;box-sizing:border-box}
h1{font-size:26px;margin:0 0 4px} .sub{color:#666;margin:0 0 20px;font-size:15px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:18px 40px}
h2{font-size:16px;margin:0 0 6px;font-weight:600}
.lab{font-size:14px;fill:#191919} .val{font-size:13px;fill:#666}
.foot{margin-top:14px;font-size:13px;color:#666}
</style></head><body><div class="wrap"><h1>${d.title}</h1><p class="sub">${d.subtitle}</p>
<div class="grid">${metrics.map(panel).join('')}</div><p class="foot">${d.footnote}</p></div></body></html>`);
