// ティザー撮影の共通部品: 仮想時間でゲームを 1 コマずつ進めて撮る（重くてもコマ落ちしない・毎回同じ映像になる）
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadPlaywright, startServer } from '../800m/tools/harness.mjs';

export const OUT = resolve(import.meta.dirname, 'out');
const FONTS = resolve(OUT, 'fonts');
mkdirSync(FONTS, { recursive: true });

// ページより先に入れる: 時計・rAF・タイマー・CSS アニメーション・乱数を全部こちらで進める
export function virtualTime() {
  let vt = 1000;
  let id = 1;
  const timers = new Map();
  let rafs = new Map();
  const D = Date;
  const base = 1772841600000;
  performance.now = () => vt;
  window.Date = class extends D {
    constructor(...a) { a.length ? super(...a) : super(base + vt); }
    static now() { return base + vt; }
  };
  window.requestAnimationFrame = (f) => (rafs.set(++id, f), id);
  window.cancelAnimationFrame = (i) => rafs.delete(i);
  window.setTimeout = (f, ms = 0, ...a) => (timers.set(++id, { at: vt + Math.max(0, +ms || 0), f, a }), id);
  window.setInterval = (f, ms = 0, ...a) => (timers.set(++id, { at: vt + Math.max(4, ms), f, a, every: Math.max(4, ms) }), id);
  window.clearTimeout = window.clearInterval = (i) => timers.delete(i);
  let s = 5124;
  Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // 早送り中は描画を捨てる
  let skip = false;
  const P = WebGL2RenderingContext.prototype;
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const o = P[n];
    P[n] = function (...a) { if (!skip) return o.apply(this, a); };
  }
  const css = new WeakMap();
  const done = new WeakSet();
  window.__step = (dt, noDraw = false) => {
    skip = noDraw;
    const end = vt + dt * 1000;
    for (;;) {
      let next = null;
      for (const [i, t] of timers) if (t.at <= end && (!next || t.at < next[1].at)) next = [i, t];
      if (!next) break;
      const [i, t] = next;
      vt = Math.max(vt, t.at);
      if (t.every) t.at += t.every; else timers.delete(i);
      try { typeof t.f === 'function' && t.f(...t.a); } catch (e) { console.error(e); }
    }
    vt = end;
    const r = rafs; rafs = new Map();
    for (const f of r.values()) { try { f(vt); } catch (e) { console.error(e); } }
    for (const a of document.getAnimations()) {
      if (done.has(a)) continue;
      if (!css.has(a)) { a.pause(); css.set(a, 0); continue; }
      const t = css.get(a) + dt * 1000;
      css.set(a, t);
      const e = a.effect.getComputedTiming().endTime;
      if (t >= e) { a.finish(); done.add(a); } else a.currentTime = t;
    }
    skip = false;
  };
}

const curl = (url) => new Promise((ok, ng) => execFile('curl', ['-sfL', '-A', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36', url], { encoding: 'buffer', maxBuffer: 5e7 }, (e, o) => (e ? ng(e) : ok(o))));
export async function routeFonts(ctx) {
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, async (route) => {
    const url = route.request().url();
    const css = url.includes('googleapis');
    const f = resolve(FONTS, createHash('md5').update(url).digest('hex') + (css ? '.css' : '.woff2'));
    if (!existsSync(f)) writeFileSync(f, await curl(url));
    await route.fulfill({ body: readFileSync(f), contentType: css ? 'text/css' : 'font/woff2', headers: { 'access-control-allow-origin': '*' } });
  });
}

export async function open({ width = 1920, height = 804, port } = {}) {
  const pw = await loadPlaywright();
  const server = await startServer(port);
  const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
  const newPage = async (virtual = true, deviceScaleFactor = 1, vp = [width, height]) => {
    const ctx = await browser.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor });
    await routeFonts(ctx);
    if (virtual) await ctx.addInitScript(virtualTime);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 200)));
    page.on('console', (m) => m.type() === 'error' && console.log('console', m.text().slice(0, 200)));
    page.cdp = await ctx.newCDPSession(page);
    page.shot = async (path) => {
      const { data } = await page.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
      writeFileSync(path, Buffer.from(data, 'base64'));
    };
    return page;
  };
  return { server, browser, newPage, close: async () => { await browser.close(); await server.close(); } };
}

// 開いて、描画なしで seconds 秒ぶん進める
export async function advance(page, seconds, step = 1 / 30) {
  let left = Math.round(seconds / step);
  while (left > 0) {
    const n = Math.min(left, 60);
    await page.evaluate(async ([n, d]) => { for (let i = 0; i < n; i++) { window.__step(d, true); await null; } }, [n, step]);
    left -= n;
  }
}
export async function boot(page, url, ready) {
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready.then(() => 0));
  for (let i = 0; i < 400; i++) {
    await page.evaluate(() => window.__step(1 / 30, true));
    if (await page.evaluate(ready)) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error('not ready ' + url);
}

// 映画用のカメラ: ゲームのカメラを、描画の直前だけ上書きする（ゲームの中身は変えない）
export const cine = (camExpr, body) => `(() => {
  const cam = ${camExpr};
  const proto = Object.getPrototypeOf(cam).updateMatrixWorld;
  const L = (a, b, k) => a + (b - a) * k;
  const f = (k, t) => { ${body} };
  window.__ck = 0; window.__ct = 0;
  cam.updateMatrixWorld = function (force) {
    const c = f(window.__ck, window.__ct);
    if (c) {
      this.position.set(...c.p); this.up.set(0, 1, 0); this.lookAt(...c.l);
      if (c.roll) this.rotateZ(c.roll);
      this.fov = c.fov ?? this.fov; if (c.near) this.near = c.near; this.updateProjectionMatrix();
      this.updateMatrix();
    }
    proto.call(this, true);
  };
})()`;
