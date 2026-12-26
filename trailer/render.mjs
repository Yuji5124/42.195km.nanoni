// 仕上げ: node trailer/render.mjs [--frames=12,60,200] [--out=trailer/out/teaser.mp4]
//   --frames … その拍（0〜120）だけ静止画にして確認 / 省略すると全 1440 コマを 4 並列で書き出して音と合わせる
import { args, loadPlaywright } from '../800m/tools/harness.mjs';
import { OUT, routeFonts } from './lib.mjs';
import { USED } from './shots.mjs';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
const a = args();
const counts = Object.fromEntries(USED.map((s) => [s.id, existsSync(`${OUT}/shots/${s.id}`) ? readdirSync(`${OUT}/shots/${s.id}`).length : 0]));
const pw = await loadPlaywright();
const browser = await pw.chromium.launch({ args: ['--allow-file-access-from-files'] });
const newPage = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await routeFonts(ctx);
  await ctx.addInitScript((c) => { window.COUNTS = c; window.CROPX = 0; }, counts);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`file://${import.meta.dirname}/edit.html`);
  // 使う文字を全部読み込む
  await page.evaluate(async () => { const t = document.scripts[0].textContent.replace(/[\x00-\x7f]/g, '') + '0123456789.,kmRPGBIT%'; for (const f of ['60px "Dela Gothic One"', '600 60px "Shippori Mincho B1"', '60px "Shippori Mincho B1"']) await document.fonts.load(f, t); });
  return page;
};
const grab = async (page, f) => Buffer.from((await page.evaluate(async (f) => { await draw(f); return document.getElementById('c').toDataURL('image/jpeg', 0.97); }, f)).slice(23), 'base64');
if (a.frames) {
  mkdirSync(`${OUT}/still`, { recursive: true });
  const page = await newPage();
  for (const b of String(a.frames).split(',')) writeFileSync(`${OUT}/still/${String(Math.round(b * 12)).padStart(4, '0')}.jpg`, await grab(page, Math.round(b * 12)));
} else {
  const miss = Object.entries(counts).filter(([, n]) => !n); if (miss.length) console.log('素材なし', miss.map((m) => m[0]).join());
  const N = 4, L = 1440 / N;
  await Promise.all([...Array(N)].map(async (_, i) => {
    const page = await newPage();
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '24', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-qp', '10', '-threads', '1', `${OUT}/part${i}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let f = i * L; f < (i + 1) * L; f++) { if (!ff.stdin.write(await grab(page, f))) await new Promise((r) => ff.stdin.once('drain', r)); }
    ff.stdin.end(); await new Promise((r) => ff.on('close', r));
  }));
  writeFileSync(`${OUT}/parts.txt`, [...Array(N)].map((_, i) => `file part${i}.mp4`).join('\n'));
  const out = a.out ?? `${OUT}/teaser.mp4`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-i', `${OUT}/parts.txt`, '-i', `${OUT}/score.wav`, '-af', 'loudnorm=I=-14:TP=-1.2:LRA=14', '-ar', '48000', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-maxrate', '14M', '-bufsize', '28M', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-t', '60', '-movflags', '+faststart', out], { stdio: 'inherit' });
  for (let i = 0; i < N; i++) rmSync(`${OUT}/part${i}.mp4`);
}
await browser.close();
