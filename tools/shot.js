// Renders an HTML file to PNG (element .wrap). Usage: node shot.js <in.html> <out.png>
const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
  await p.goto('file://' + require('path').resolve(process.argv[2]));
  const el = await p.$('.wrap');
  await el.screenshot({ path: process.argv[3] });
  await b.close();
})();
