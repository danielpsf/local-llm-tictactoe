// Records one vs-computer game per model as a GIF. Usage (repo root): node tools/gif.js . <names...>. Needs Google Chrome and ffmpeg.
const puppeteer = require('puppeteer-core'), fs = require('fs'), path = require('path'), os = require('os');
const D = process.argv[2], names = process.argv.slice(3);
const cpu = {
  muse: "(()=>{const s=document.getElementById('modeSel');s.value='ai';s.dispatchEvent(new Event('change'))})()",
  qwen: "document.getElementById('computerBtn').click()",
  qwen4: "document.getElementById('modeAI').click()",
  mistral5: "document.querySelector('[data-mode=computer]').click()",
  inkling: "document.getElementById('modeCpu').click()",
};
const W = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  for (const n of names) {
    const p = await b.newPage();
    await p.setViewport({ width: 560, height: 900, deviceScaleFactor: 1 });
    await p.goto('file://' + path.join(D, 'games', n + '.html'));
    await sleep(300); if (cpu[n]) await p.evaluate(cpu[n]); await sleep(300);
    const fd = fs.mkdtempSync(path.join(os.tmpdir(), n + '-')); let f = 0;
    const shot = async (k = 1) => { for (let i = 0; i < k; i++) await p.screenshot({ path: `${fd}/${String(f++).padStart(3, '0')}.png` }); };
    const board = () => p.evaluate(() => [...document.querySelectorAll('#board > *, #grid > .cell')].map(c => c.textContent.trim() || c.dataset.mark || (c.querySelector('.mark.x') ? 'X' : c.querySelector('.mark.o') ? 'O' : '')));
    const over = bd => W.some(([a, c, d]) => bd[a] && bd[a] === bd[c] && bd[a] === bd[d]) || bd.every(Boolean);
    await shot(2);
    for (let t = 0; t < 5; t++) {
      const bd = await board(); if (over(bd)) break;
      let pick;
      for (const s of ['X', 'O']) for (const l of W) { const v = l.map(i => bd[i]); if (pick === undefined && v.filter(x => x === s).length === 2 && v.includes('')) pick = l[v.indexOf('')]; }
      if (pick === undefined) pick = [0, 4, 8, 6, 2, 1, 3, 5, 7].find(i => !bd[i]);
      const cells = await p.$$('#board > *, #grid > .cell'); await cells[pick].click();
      await sleep(150); await shot(2); await sleep(700); await shot(2);
    }
    await shot(6); // no wait: one game auto-restarts 1.6 s after the end
    const out = path.join(D, 'media', n + '-play.gif');
    require('child_process').execSync(`ffmpeg -y -loglevel error -framerate 2 -i ${fd}/%03d.png -vf "scale=420:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse" ${out}`);
    fs.copyFileSync(`${fd}/${String(f - 1).padStart(3, '0')}.png`, path.join(D, 'media', n + '-final.png'));
    console.log(n, 'frames', f, (await board()).join(','));
    await p.close();
  }
  await b.close();
})();
