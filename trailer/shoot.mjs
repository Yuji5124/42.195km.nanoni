// 撮影: node trailer/shoot.mjs [--only=a_hero,m_side] [--preview] [--jobs=4] [--dpr=1.5]
//   preview … 8 コマごと・小さく（trailer/out/preview.jpg に一覧）
import { open, boot, advance, OUT, cine } from './lib.mjs';
import { SHOTS, USED } from './shots.mjs';
import { args } from '../800m/tools/harness.mjs';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
const a = args();
const FPS = 24;
const all = a.preview ? SHOTS : USED;
let list = all;
if (a.only) { const k = String(a.only).split(','); list = all.filter((s) => k.some((x) => s.id === x || (x.endsWith('_') && s.id.startsWith(x)))); }
const root = `${OUT}/${a.preview ? 'preview' : 'shots'}`;
mkdirSync(root, { recursive: true });
if (!a.worker) {
  const N = Math.min(+(a.jobs ?? 4), list.length);
  await Promise.all([...Array(N)].map((_, i) => new Promise((r) => {
    const ids = list.filter((_, k) => k % N === i).map((s) => s.id).join(',');
    spawn(process.execPath, [process.argv[1], ...process.argv.slice(2).filter((x) => !/^--(only|jobs)/.test(x)), `--only=${ids}`, '--worker', `--port=${4200 + i * 7}`], { stdio: 'inherit' }).on('close', r);
  })));
  process.exit(0);
}
const o = await open({ port: +a.port });
for (const s of list) {
  const t0 = Date.now();
  const d = `${root}/${s.id}`;
  rmSync(d, { recursive: true, force: true });
  mkdirSync(d, { recursive: true });
  try {
    const page = await o.newPage(true, s.vp ? 1920 / s.vp[0] : 1, s.vp);
    await boot(page, o.server.base + s.url, s.ready);
    await page.addStyleTag({ content: s.css ?? '' });
    if (s.pre) await page.evaluate(s.pre);
    if (s.cam) await page.evaluate(cine(...s.cam));
    if (s.skip) for (let t = 0; t < s.skip; t += 0.25) { if (s.each) await page.evaluate(s.each); await advance(page, Math.min(0.25, s.skip - t), 1 / 48); }
    if (s.until) { let t = 0; while (!(await page.evaluate(`!!(${s.until})`))) { await advance(page, 1 / 24, 1 / 24); if ((t += 1 / 24) > (s.max ?? 30)) { console.log(s.id, 'until: timeout'); break; } } if (s.after) await advance(page, s.after, 1 / 24); }
    if (s.preShot) await page.evaluate(s.preShot);
    await page.evaluate(() => { window.__step(1 / 48); window.__step(1 / 48); });
    const blur = a.preview ? 1 : s.blur ?? 3;
    const every = a.preview ? 8 : 1;
    let k = 0;
    for (let f = 0; f < s.n; f++) {
      await page.evaluate(([k, t]) => { window.__ck = k; window.__ct = t; }, [f / s.n, f / FPS]);
      if (s.each) await page.evaluate(s.each);
      // 180° シャッター: コマの前半を blur 分割で撮って重ねる
      for (let b = 0; b < blur; b++) {
        await page.evaluate(([dt, nd]) => window.__step(dt, nd), [(s.speed ?? 1) * (b ? 0.5 / FPS / blur : (blur > 1 ? 0.5 + 0.5 / blur : 1) / FPS), f % every !== 0]);
        if (f % every === 0) await page.shot(`${d}/${String(k++).padStart(4, '0')}.jpg`);
      }
    }
    await page.context().close();
    const vf = blur > 1 ? ['-vf', `tmix=frames=${blur},select='eq(mod(n\\,${blur})\\,${blur - 1})',scale=1920:804:flags=lanczos`, '-fps_mode', 'passthrough'] : ['-vf', 'scale=1920:804:flags=lanczos'];
    if (!a.preview) {
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS * blur), '-i', `${d}/%04d.jpg`, ...vf, '-q:v', '2', '-start_number', '0', `${root}/${s.id}_%04d.jpg`]);
      rmSync(d, { recursive: true });
      mkdirSync(d);
      execFileSync('sh', ['-c', `cd ${root} && for f in ${s.id}_[0-9][0-9][0-9][0-9].jpg; do mv "$f" "${s.id}/\${f#${s.id}_}"; done`]);
    }
  } catch (e) { console.log(s.id, 'FAIL', e.message.slice(0, 400)); }
  console.log(s.id, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
await o.close();
