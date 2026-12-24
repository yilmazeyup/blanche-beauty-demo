// Paints photos in headless Chrome the way the live page does (photo mode) and saves, per photo, the coat layer alone
// (the nails canvas, RGBA at the photo's own size) as <outdir>/<name>.png, plus the timing and the stage's counts, for
// paint_check.py and blind_pairs.py. The site must be served on localhost:8188 (site/ as the root; the photos under
// site/_site/, which git ignores).
// Usage: node ml/nails/paint_render.mjs <outdir> <module url> <hex> <finish> <shape> <image url>...
import { mkdirSync, writeFileSync } from 'node:fs';
import { openChrome, sleep } from '../../scripts/uitlegfilm/cdp.mjs';

const [outdir, module, hex, finish, shape, ...images] = process.argv.slice(2);
mkdirSync(outdir, { recursive: true });
const chrome = await openChrome({ port: Number(process.env.PORT || 9372), width: 900, height: 1000 });
const stats = {};
try {
  await chrome.send('Page.navigate', { url: 'http://localhost:8188/website/kleurstudio/live/' });
  await sleep(2500);
  for (const image of images) {
    const r = await chrome.evaluate(`(async () => {
      document.getElementById('t-stage')?.remove();
      const m = await import(${JSON.stringify(module)} + '?fresh=' + Date.now());
      const st = document.createElement('div'); st.id = 't-stage'; st.className = 'live-stage';
      st.style.cssText = 'position:fixed;top:0;left:0;width:800px;height:800px;z-index:99998;background:#000';
      document.body.append(st);
      const L = m.liveNails(st, { points: false });
      L.set({ shade: { hex: ${JSON.stringify(hex)}, finish: ${JSON.stringify(finish)} }, shape: ${JSON.stringify(shape)} });
      const t0 = performance.now();
      await L.photo(${JSON.stringify(image)});
      const ms = Math.round(performance.now() - t0);
      const canvas = st.querySelector('canvas.live-nails');
      // the paint alone, timed: the same frame drawn again with the look set anew
      const t1 = performance.now();
      L.set({ shade: { hex: ${JSON.stringify(hex)}, finish: ${JSON.stringify(finish)} } });
      const paintMs = performance.now() - t1;
      return { coat: canvas.toDataURL('image/png'), ms, paintMs: Math.round(paintMs * 10) / 10, painted: st.dataset.painted, outlined: st.dataset.outlined, found: st.dataset.found };
    })()`);
    const name = image.split('/').pop().replace(/\.\w+$/, '');
    writeFileSync(`${outdir}/${name}.png`, Buffer.from(r.coat.split(',')[1], 'base64'));
    delete r.coat;
    stats[name] = r;
    console.log(name, JSON.stringify(r));
  }
} finally {
  writeFileSync(`${outdir}/stats.json`, JSON.stringify(stats, null, 1));
  chrome.close();
}
