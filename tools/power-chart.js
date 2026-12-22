// Draws whole-machine power during each run, one panel per model, Mac Studio and laptop together.
// Usage (repo root): node tools/power-chart.js media/power.html  (then: node tools/shot.js media/power.html media/power.png)
const fs = require('fs');
const ps = JSON.parse(fs.readFileSync('results/power-studio.json', 'utf8'));
const pl = JSON.parse(fs.readFileSync('results/power-laptop.json', 'utf8'));
const rs = Object.fromEntries(JSON.parse(fs.readFileSync('results/results.json', 'utf8')).models.map(m => [m.id, m]));
const rl = Object.fromEntries(JSON.parse(fs.readFileSync('results/results-laptop.json', 'utf8')).models.map(m => [m.id, m]));
// 62 s, 2 min 59 s, 1 h 7 min 55 s
const dur = v => { const s = Math.round(v), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
  return h ? `${h} h ${m} min ${r} s` : m ? `${m} min ${r} s` : `${r} s`; };
const ORDER = ['muse', 'muse15', 'qwen', 'qwen4', 'mistral5', 'inkling'];
const C = { studio: '#257de0', laptop: '#f47230' };
const W = 520, H = 170, L = 40, B = 24, T = 8, YMAX = 120;
const panel = id => {
  const runs = [['studio', ps[id], rs[id], 'Mac Studio'], ['laptop', pl[id], rl[id], 'Laptop']].filter(r => r[1]);
  const xmax = Math.max(...runs.map(r => r[2].gen_s));
  const x = t => L + Math.max(0, t) / xmax * (W - L - 10), y = w => T + (1 - w / YMAX) * (H - T - B);
  const stepMin = [1, 2, 5, 10, 15, 30, 60].find(s => xmax / 60 / s <= 6) || 60;
  let grid = '';
  for (let w = 0; w <= YMAX; w += 40) grid += `<line x1="${L}" x2="${W - 10}" y1="${y(w)}" y2="${y(w)}" stroke="#eee"/><text x="${L - 6}" y="${y(w) + 4}" text-anchor="end" class="ax">${w}</text>`;
  for (let m = 0; m * 60 <= xmax; m += stepMin) grid += `<text x="${x(m * 60)}" y="${H - 6}" text-anchor="middle" class="ax">${m >= 60 ? (m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min"}</text>`;
  const lines = runs.map(([k, p]) => {
    const pts = p.t.map((t, i) => `${x(t).toFixed(1)},${y(p.w[i]).toFixed(1)}`).join(' ');
    return `<polyline points="${pts}" fill="none" stroke="${C[k]}" stroke-width="2" stroke-linejoin="round"/>`;
  }).join('');
  const legend = runs.map(([k, , r, name]) => `<div class="lg"><span class="sw" style="background:${C[k]}"></span>${name}: ${dur(r.gen_s)}, ${Math.round(r.avg_w)} W average, ${r.energy_wh.toFixed(1)} Wh</div>`).join('');
  const note = runs.length === 1 ? '<div class="lg muted">Too large for the laptop</div>' : '';
  return `<div class="p"><h2>${rs[id].name}</h2>${legend}${note}<svg width="${W}" height="${H}">${grid}${lines}</svg></div>`;
};
fs.writeFileSync(process.argv[2], `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body{margin:0;background:#fff;font-family:-apple-system,"Segoe UI",Roboto,sans-serif;color:#191919}
.wrap{width:1160px;padding:32px 40px;box-sizing:border-box}
h1{font-size:26px;margin:0 0 4px} .sub{color:#666;margin:0 0 20px;font-size:15px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:22px 40px}
h2{font-size:16px;margin:0 0 4px} .lg{font-size:13px;color:#191919;margin:2px 0}
.sw{display:inline-block;width:14px;height:3px;border-radius:2px;margin-right:6px;vertical-align:middle}
.muted{color:#666} .ax{font-size:11px;fill:#666} .foot{margin-top:16px;font-size:13px;color:#666}
</style></head><body><div class="wrap"><h1>Power while each model wrote its game</h1>
<p class="sub">Whole-machine power in watts, from the start to the end of generation. Same watt scale in every panel. Idle draw is about 2 W.</p>
<div class="grid">${ORDER.map(panel).join('')}</div>
<p class="foot">Source: macmon on both machines. Mac Studio data from VictoriaMetrics through Grafana. Each panel has its own time scale.</p></div></body></html>`);
