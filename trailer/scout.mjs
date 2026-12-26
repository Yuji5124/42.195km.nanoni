// ロケハン: node trailer/scout.mjs '[{"n":"a","u":"/?auto&..","r":"window.__game","p":"eval","skip":3,"every":0.5,"count":8,"ev":"eval each"}]'
import { open, boot, advance, OUT } from './lib.mjs';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const jobs = JSON.parse(process.argv[2]);
const o = await open({ width: +(process.argv[3] ?? 960), height: +(process.argv[4] ?? 402) });
for (const j of jobs) {
  const d = `${OUT}/scout/${j.n}`; mkdirSync(d, { recursive: true });
  const t0 = Date.now();
  try {
    const page = await o.newPage();
    await boot(page, o.server.base + j.u, j.r ?? 'true');
    if (j.p) console.log(j.n, 'pre', await page.evaluate(j.p));
    await advance(page, j.skip ?? 0);
    if (j.q) console.log(j.n, 'q', await page.evaluate(j.q));
    const count = j.count ?? 9;
    for (let i = 0; i < count; i++) {
      await advance(page, (j.every ?? 0.5) - 2 / 24, 1 / 24);
      await page.evaluate(() => { window.__step(1 / 24); window.__step(1 / 24); });
      await page.shot(`${d}/${String(i).padStart(3, '0')}.jpg`);
      if (j.ev) console.log(j.n, i, JSON.stringify(await page.evaluate(j.ev)));
    }
    await page.context().close();
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${d}/%03d.jpg`, '-vf', `scale=640:-1,tile=3x${Math.ceil(count / 3)}:padding=4`, '-frames:v', '1', `${OUT}/scout/${j.n}.jpg`]);
  } catch (e) { console.log(j.n, 'FAIL', e.message.slice(0, 300)); }
  console.log(j.n, 'done', ((Date.now() - t0) / 1000).toFixed(1));
}
await o.close();
