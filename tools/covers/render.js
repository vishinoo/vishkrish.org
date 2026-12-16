// Renders covers.html into images/covers/<id>/: bg.webp, 1.webp…3.webp (transparent layers) and flat.webp (everything), mark.webp (the logo and name alone).
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core'), { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
(async () => {
  const only = process.argv.slice(2), root = path.join(__dirname, '../..');
  const b = await chromium.launch({ channel: 'chrome', args: ['--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: 1200, height: 1200 } });
  p.on('pageerror', e => console.log(e.message));
  await p.goto('file://' + path.join(__dirname, 'covers.html')); await p.evaluate(() => window.ready); await p.waitForTimeout(800);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cov-'));
  for (const el of await p.$$('.cover')) {
    const id = await el.getAttribute('id'); if (only.length && !only.includes(id)) continue;
    const dir = path.join(root, 'images/covers', id); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const n = await el.evaluate(e => e.querySelectorAll('.ly').length);
    for (let i = -1; i <= n + 1; i++) {                        // -1 everything, 0 background, 1… each layer, last the mark
      const mark = i > n; await el.evaluate((e, m) => e.classList.toggle('mark', m), mark);
      await el.evaluate((e, i) => [e.querySelector('.bg'), ...e.querySelectorAll('.ly')].forEach((x, j) => x.style.visibility = i < 0 || i === j ? '' : 'hidden'), mark ? 0 : i);
      const png = path.join(tmp, 'x.png'), out = mark ? 'mark' : i < 0 ? 'flat' : i ? String(i) : 'bg';
      await el.screenshot({ path: png, omitBackground: true });
      execFileSync('cwebp', ['-quiet', '-q', i < 0 ? '82' : '86', '-alpha_q', '95', ...(i < 0 ? ['-resize', '720', '720'] : []), png, '-o', path.join(dir, out + '.webp')]);
    }
  }
  await b.close();
})();
