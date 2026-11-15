// Captura pantallas y videos cortos de la guía Temple real, en un celular simulado.
// Uso: node scripts/capturas-app.mjs "<ruta a entrega/web/index.html>" <carpeta de salida>
// Requiere Chrome/Edge y ffmpeg en el PATH. No modifica la guía: solo la abre y la recorre.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const skillLib = pathToFileURL(join(process.env.USERPROFILE, '.claude/skills/design-taste-frontend/scripts/lib/cdp.mjs')).href;
const { Browser, sleep } = await import(skillLib);

const [src, outArg] = process.argv.slice(2);
if (!src || !outArg) { console.error('Uso: node scripts/capturas-app.mjs <index.html de la guía> <salida>'); process.exit(1); }
const OUT = resolve(outArg);
mkdirSync(OUT, { recursive: true });
const URL_APP = pathToFileURL(resolve(src)).href;
const W = 390, H = 844, DSF = 2;

const b = await Browser.launch({ width: W, height: H });
const p = await b.newPage({ width: W, height: H, dsf: DSF, mobile: true });
const shot = (name, q = 86) => p.screenshot({ path: join(OUT, name), quality: q });

// Estado guardado de ejemplo: alguien en la semana `sem`, día `dia`, con días anteriores hechos.
async function seed({ sem, dia, ruta = null, extra = {} }) {
  await p.goto(URL_APP, { settleMs: 400 });
  await p.eval(({ sem, dia, ruta, extra }) => {
    const raw = (sem - 1) * 7 + (dia - 1);
    const inicio = addDays(hoyISO(), -raw);
    S = Object.assign(nuevo(), { inicio, ruta, revision: 'ok', tab: 'hoy' }); // estado global de la guía
    if (sem >= 5) S.pruebas.f2 = addDays(inicio, 28);
    // llena los días anteriores: casi todos completos, algunos a medias
    const huecos = new Set([9, 17, 30]);
    for (let i = 0; i < raw; i++) {
      const w = Math.floor(i / 7) + 1, d = i % 7 + 1; if (d === 7) continue;
      const f = addDays(inicio, i); const ids = sesionesDe(w, d).map(s => s.id);
      S.dias[f] = {}; ids.forEach((id, k) => { if (!(huecos.has(i) && k > 0)) S.dias[f][id] = true; });
    }
    S.medidas = { inicio: { fuerza: '6', reps: '5', control: '3', firmeza: '5', satis: '4', manana: '1' },
                  s4: { fuerza: '18', reps: '14', control: '5', firmeza: '7', satis: '6', manana: '3' } };
    if (sem < 5) delete S.medidas.s4;
    S.senales = sem >= 5 ? { musculo: addDays(inicio, 10), gluteos: addDays(inicio, 17), despertar: addDays(inicio, 31) } : { musculo: addDays(inicio, 10) };
    if (sem >= 5) S.practicas = [{ fecha: addDays(inicio, raw - 2), semana: sem, frenos: '3', alto: '8', con: 'inverso', decidi: 'si' }];
    Object.assign(S, extra);
    localStorage.setItem(KEY, JSON.stringify(S));
  }, { sem, dia, ruta, extra });
  await p.goto(URL_APP, { settleMs: 600 });
}
const ev = (fn, arg) => p.eval(fn, arg);

// ffmpeg: frames con duración propia → MP4 liviano en bucle
function video(frames, name, width = 720) {
  const list = frames.map(f => `file '${f.path.replace(/\\/g, '/')}'\nduration ${f.dur.toFixed(3)}`).join('\n') + `\nfile '${frames.at(-1).path.replace(/\\/g, '/')}'\n`;
  const lf = join(TMP, name + '.txt'); writeFileSync(lf, list);
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lf,
    '-vf', `fps=30,scale=${width}:-2:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '27',
    '-movflags', '+faststart', '-an', join(OUT, name + '.mp4')], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg falló en ' + name);
}
const TMP = join(tmpdir(), 'temple-frames-' + Date.now()); mkdirSync(TMP, { recursive: true });
let n = 0;
async function frame(dur) { const path = join(TMP, `f${String(n++).padStart(5, '0')}.jpg`); await p.screenshot({ path, quality: 90 }); return { path, dur }; }

// ---------- 1. Bienvenida ----------
await p.goto(URL_APP, { settleMs: 300 });
await ev(() => localStorage.clear());
await p.goto(URL_APP, { settleMs: 600 });
await shot('bienvenida.jpg');

// ---------- 2. Hoy, semana 6, ruta Control ----------
await seed({ sem: 6, dia: 4, ruta: 'control' });
await shot('hoy-semana6.jpg');

// ---------- 3. Registro ----------
await ev(() => { S.tab = 'registro'; render(); });
await sleep(200); await shot('registro.jpg');
await ev(() => window.scrollTo(0, document.querySelector('h2').offsetTop - 16)); await sleep(150);
await shot('mediciones.jpg');

// ---------- 4. Método: capítulos, escala, ruta ----------
await ev(() => { S.tab = 'metodo'; capOpen = null; render(); }); await sleep(200);
await shot('metodo.jpg');
await ev(() => { capOpen = 4; render(); }); await sleep(200);
await ev(() => window.scrollTo(0, document.querySelector('.choice').offsetTop - 220)); await sleep(150);
await shot('ruta.jpg');

// video de la escala 0–10
await ev(() => { capOpen = 3; render(); }); await sleep(250);
await ev(() => window.scrollTo(0, Math.max(0, document.querySelector('.meter').offsetTop - 300))); await sleep(200);
const setLvl = v => ev(v => { const r = document.getElementById('mRange'); r.value = v; r.dispatchEvent(new Event('input')); }, v);
const escala = [];
for (const [v, d] of [[3, .9], [4, .35], [5, .9], [6, .5], [7, 1.6], [8, 1.6], [9, 1.2], [10, 1.2], [8, .4], [7, .4], [6, .4], [5, .5]]) { await setLvl(v); await sleep(60); escala.push(await frame(d)); }
await setLvl(7); await sleep(80); await shot('escala.jpg');
video(escala, 'escala');

// ---------- 5. Flujo de una sesión guiada (semana 3) ----------
await seed({ sem: 3, dia: 2 });
const flujo = [];
flujo.push(await frame(1.6));                                         // Hoy
await shot('hoy-semana3.jpg');
await ev(() => document.querySelector('[data-act=run][data-id=m]').click()); await sleep(250);
flujo.push(await frame(1.4));                                         // Prepárate (postura)
await ev(() => { T.i = 1; showStep(false); }); await sleep(250);
flujo.push(await frame(2.4)); await shot('ficha-sostenidos.jpg');     // ficha del ejercicio con ilustración
// Aprieta y sube / Suelta, dos repeticiones, cuadro a cuadro
const FPS = 15;
for (let rep = 0; rep < 2; rep++) {
  for (const k of ['sq', 'rel']) {
    const idx = await ev(k => T.steps.findIndex((s, i) => i > 1 && s.k === k), k);
    await ev(i => { T.i = i; showStep(false); document.getElementById('tPlay').textContent = 'Pausa'; }, idx);
    const secs = 3.4;
    for (let i = 0; i <= secs * FPS; i++) {
      await ev(f => paint(f), Math.min(1, i / (secs * FPS)));
      flujo.push(await frame(1 / FPS));
      if (rep === 0 && k === 'sq' && i === Math.round(secs * FPS * .55)) await shot('sesion-aprieta.jpg');
      if (rep === 0 && k === 'rel' && i === Math.round(secs * FPS * .5)) await shot('sesion-suelta.jpg');
    }
  }
}
await ev(() => finish()); await sleep(150);
flujo.push(await frame(1.5)); await shot('sesion-hecho.jpg');
await ev(() => closeTimer()); await sleep(250);
flujo.push(await frame(1.8));
video(flujo, 'sesion');

// ---------- 6. Portadas de los bonos (primera página de cada PDF, desde su HTML) ----------
const base = resolve(src, '../../..');
for (const [file, name] of [['pareja/guia-pareja-temple.html', 'bono-pareja.jpg'], ['registro/registro-temple.html', 'bono-registro.jpg']]) {
  const q = await b.newPage({ width: 816, height: 1056, dsf: 1.25 });
  await q.goto(pathToFileURL(join(base, file)).href, { settleMs: 900 });
  await q.screenshot({ path: join(OUT, name), quality: 84, clip: { x: 0, y: 0, width: 816, height: 1056 } });
  await q.close();
}

await b.close();
rmSync(TMP, { recursive: true, force: true });
console.log('Listo:', OUT);
if (p.consoleErrors.length) console.log('Errores en la guía:', p.consoleErrors);
