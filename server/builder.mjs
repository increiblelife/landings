import { readFile, writeFile, mkdir, readdir, lstat, realpath, copyFile, unlink, cp, rename, rm, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { templates, sendEmail } from '../api/email.mjs';
import { fileURLToPath } from 'node:url';
import { uploadDelivery, MAX_BYTES } from '../api/almacen.mjs';
import { createClient } from '@supabase/supabase-js';
import * as ia from './ia/index.mjs';
import { ejecutar as ejecutarCodex } from './ia/codex-local.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const LANDINGS = join(ROOT, 'landings');
const TEMPLATE = join(ROOT, 'plantillas/p4-infoproducto');
const jobs = new Map();
const json = (v, status = 200) => Response.json(v, { status });
const valid = s => typeof s === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length <= 80;
async function folder(slug, create = false) {
  if (!valid(slug)) throw new Error('Slug inválido');
  const dir = join(LANDINGS, slug);
  const info = await lstat(dir).catch(() => null);
  if (create && slug === 'metodo-temple' && !info) throw new Error('Esta landing está protegida');
  if (info?.isSymbolicLink()) throw new Error('Carpeta no permitida');
  if (create) await mkdir(dir, { recursive: true });
  if (info || create) { const base = await realpath(LANDINGS); const actual = await realpath(dir); if (actual !== join(base, slug)) throw new Error('Carpeta no permitida'); }
  return dir;
}
// Tolera la marca invisible de inicio de archivo (BOM) que algunos programas de Windows agregan al guardar.
const readJson = async p => JSON.parse((await readFile(p, 'utf8')).replace(/^﻿/, ''));
function sectionText(section) {
  if (!section) return '';
  const parts = [];
  function collect(value) {
    if (typeof value === 'string') parts.push(value.replace(/<[^>]*>/g, ''));
    else if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === 'object') {
      for (const key of ['titulo', 'bajada', 'texto', 'items', 'si']) collect(value[key]);
    }
  }
  collect(section);
  return parts.join('\n');
}
function deriveFicha(product) {
  const sections = product.secciones || [];
  const find = (...types) => sections.find(s => types.includes(s.tipo));
  const author = find('autor');
  return {
    nombre: product.nombre, slug: product.slug, plantilla: product.plantilla,
    precios: product.precios, bonos: product.bonos || [], garantia: product.garantia || find('garantia'),
    autor: author?.firma || product.autor || '', colores: product.colores, fuentes: product.fuentes,
    url: product.url || product.dominio || '', tono: product.tono || 'cercano',
    queEs: sectionText(find('hero')), problema: sectionText(find('problema', 'pains')),
    comoFunciona: sectionText(find('pasos', 'como-funciona')), paraQuien: sectionText(find('para-quien')),
    imagenes: []
  };
}
async function getFicha(dir, product) {
  try { return await readJson(join(dir, 'ficha.json')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; return product ? deriveFicha(product) : null; }
}
function imageSlots(product) {
  const slots = [];
  function walk(value, path, section) {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) { value.forEach((item, i) => walk(item, [...path, i], section)); return; }
    const context = path[0] === 'secciones' && path.length === 2 ? value.tipo : section;
    const itemSlot = typeof path.at(-1) === 'number' && ['pains', 'problema', 'pasos', 'como-funciona', 'galeria', 'oferta', 'bonos'].includes(context);
    const rootSlot = path.length === 2 && ['hero', 'autor', 'cierre', 'capitulos', 'bloque-propio', 'escala'].includes(context);
    if (Object.hasOwn(value, 'imagen') || Object.hasOwn(value, 'poster') || itemSlot || rootSlot) {
      const key = value.video && Object.hasOwn(value, 'poster') ? 'video' : 'imagen';
      slots.push({ path: [...path, key], section: context, nombre: value.titulo || value.nombre || value.texto?.slice?.(0, 60) || '', actual: value[key] || '' });
    }
    for (const [key, item] of Object.entries(value)) if (!['imagen','video','poster'].includes(key)) walk(item, [...path, key], context);
  }
  walk(product.secciones || [], ['secciones'], '');
  walk(product.bonos || [], ['bonos'], 'bonos');
  return slots;
}
function setSlot(product, path, image) {
  if (!imageSlots(product).some(slot => JSON.stringify(slot.path) === JSON.stringify(path))) throw new Error('Espacio de imagen inválido');
  let target = product;
  for (const part of path.slice(0, -1)) target = target[part];
  target[path.at(-1)] = image;
}
async function historyNames(dir) {
 const names=await readdir(join(dir,'historial')).catch(()=>[]); return names.filter(n=>/^\d{4}-[\dT.Z-]+\.json$/.test(n)).sort().reverse();
}
function diff(a,b,path='') { if(JSON.stringify(a)===JSON.stringify(b)) return []; if(a && b && typeof a==='object' && typeof b==='object') return [...new Set([...Object.keys(a),...Object.keys(b)])].flatMap(k=>diff(a[k],b[k],path ? path+'.'+k : k)); return [path]; }
async function history(dir) { return Promise.all((await historyNames(dir)).map(async name=>{ const meta=await readJson(join(dir,'historial',name+'.meta')).catch(()=>({fecha:name.slice(0,23),origen:'IA',resumen:['Cambio anterior']})); return {id:name,...meta}; })); }
async function snapshot(dir, origen='IA') {
 const folder=join(dir,'historial'); await mkdir(folder,{recursive:true}); let name=new Date().toISOString().replace(/:/g,'-')+'.json'; while((await lstat(join(folder,name)).catch(()=>null))) { await new Promise(r=>setTimeout(r,2)); name=new Date().toISOString().replace(/:/g,'-')+'.json'; }
 const producto=await readJson(join(dir,'producto.json')).catch(()=>null), ficha=await readJson(join(dir,'ficha.json')).catch(()=>null);
 await save(join(folder,name),producto); await save(join(folder,name+'.meta'),{fecha:new Date().toISOString(),origen,resumen:[],ficha});
 for(const old of (await historyNames(dir)).slice(50)) {await unlink(join(folder,old)).catch(()=>{}); await unlink(join(folder,old+'.meta')).catch(()=>{});} return name;
}
async function finishSnapshot(dir,name) { if(!name)return; const file=join(dir,'historial',name+'.meta'), meta=await readJson(file); const anterior=await readJson(join(dir,'historial',name)); const actual=await readJson(join(dir,'producto.json')).catch(()=>null), ficha=await readJson(join(dir,'ficha.json')).catch(()=>null); meta.resumen=[...diff(anterior,actual,'producto'),...diff(meta.ficha,ficha,'ficha')].slice(0,30); await save(file,meta); }
async function restoreSnapshot(dir,name,slug) { if(!(await historyNames(dir)).includes(name)) throw new Error('Versión no encontrada'); const product=await readJson(join(dir,'historial',name)); const meta=await readJson(join(dir,'historial',name+'.meta')).catch(()=>({})); const current=await readFile(join(dir,'producto.json')).catch(()=>null), currentFicha=await readFile(join(dir,'ficha.json')).catch(()=>null); const backup=await snapshot(dir,'restauración'); try { if(product) await save(join(dir,'producto.json'),product); else await unlink(join(dir,'producto.json')).catch(()=>{}); if(meta.ficha) await save(join(dir,'ficha.json'),meta.ficha); else await unlink(join(dir,'ficha.json')).catch(()=>{}); const result=product ? await build(slug) : {code:0}; if(product && result.code) throw new Error(result.out); await finishSnapshot(dir,backup); } catch(e) { if(current) await writeFile(join(dir,'producto.json'),current); if(currentFicha) await writeFile(join(dir,'ficha.json'),currentFicha); else await unlink(join(dir,'ficha.json')).catch(()=>{}); await unlink(join(dir,'historial',backup)).catch(()=>{}); await unlink(join(dir,'historial',backup+'.meta')).catch(()=>{}); throw e; } }
const active = new Set();
function startJob(slug, task) {
  if (active.has(slug)) throw new Error('Ya hay un trabajo en curso para esta landing');
  const job = { id: randomUUID(), estado: 'ejecutando', progreso: 'Preparando' };
  jobs.set(job.id, job);
  active.add(slug);
  Promise.resolve().then(() => task(job)).catch(error => { job.estado = 'error'; job.progreso = error.message.replace(/Codex/gi, 'IA'); }).finally(() => active.delete(slug));
  return job;
}
async function codexRun(prompt, settings) {
  settings ||= (await ia.config()).textos;
  return ejecutarCodex({ prompt, settings, root: ROOT, buscarEjecutable: codexPath, ejecutarProceso: run });
}
async function applyChange(job, slug, instruction) {
  const dir = await folder(slug);
  await noLinks(dir);
  const product = await readJson(join(dir, 'producto.json'));
  const ficha = await getFicha(dir, product);
  const fields = await readFile(join(TEMPLATE, 'CAMPOS.md'), 'utf8');
  const name = await snapshot(dir);
  const chatPath = join(dir, 'chat.json');
  const chat = await readJson(chatPath).catch(() => []);
  chat.push({ rol: 'usuario', texto: instruction });
  await save(chatPath, chat);
  let resumen = '';
  try {
    job.progreso = 'Trabajando…';
    const prompt = `Lee y aplica skills/humanizar-textos/SKILL.md. Modifica exclusivamente landings/${slug}/producto.json; No generes imágenes; el servidor se ocupa de ellas. Solo puedes modificar además .ultimo-cambio.txt para el resumen.\nInstrucción: ${instruction}\nFicha: ${JSON.stringify(publica(ficha))}\nProducto actual: ${JSON.stringify(product)}\nCAMPOS.md:\n${fields}`;
    const settings = (await ia.config()).textos;
    if (settings.proveedor === 'codex') {
      const context = JSON.stringify(chat.slice(-10));
      await unlink(join(dir, '.ultimo-cambio.txt')).catch(() => {});
      let errors = '';
      for (let attempt = 0; attempt < 2; attempt++) {
        const result = await codexRun(`${prompt}\nEscribe también en landings/${slug}/.ultimo-cambio.txt un resumen natural de 1 o 2 frases de lo cambiado y dónde.\nConversación reciente: ${context}\nErrores de validación: ${errors}`, settings);
        if (result.code) throw new Error(result.out || 'Falló Codex');
        try { const check = await build(slug); if (check.code) throw new Error(check.out); break; } catch (error) { errors = error.message; if (attempt === 1) throw error; }
      }
      resumen = (await readFile(join(dir, '.ultimo-cambio.txt'), 'utf8').catch(() => '')).trim();
    } else {
      resumen = await apiProduct(job, slug, ficha, product, instruction, JSON.stringify(chat.slice(-10)), settings);
    }
    const imageRequested = /\b(imagen|ilustraci[oó]n|fotograf[ií]a|foto|portada)\b/i.test(instruction) && /\b(crea|crear|genera|generar|haz|diseña|cambia|cambiar|agrega|añade|pon|quiero)\b/i.test(instruction);
    if (imageRequested) {
      const current = await readJson(join(dir, 'producto.json'));
      const slots = imageSlots(current);
      const slot = slots.find(item => /portada|hero/i.test(instruction) && item.section === 'hero') || slots.find(item => item.section && instruction.toLowerCase().includes(item.section.toLowerCase())) || slots.find(item => item.section === 'hero') || slots[0];
      if (!slot) throw new Error('No hay un espacio de imagen disponible en esta landing.');
      await generateImage(job, slug, slot.path, instruction, false);
      job.estado = 'ejecutando';
    }
    job.progreso = 'Validando y construyendo';
    const check = await build(slug);
    if (check.code) throw new Error(check.out);
    const updated = await readJson(join(dir, 'producto.json'));
    Object.assign(ficha, { precios: updated.precios, bonos: updated.bonos, colores: updated.colores, fuentes: updated.fuentes, garantia: updated.garantia, url: updated.url || updated.dominio || '' });
    await save(join(dir, 'ficha.json'), ficha);
    job.revision = await review(dir);
    job.resumen = resumen || 'Los cambios solicitados se aplicaron a la landing.';
    await finishSnapshot(dir,name); chat.push({ rol: 'ia', texto: job.resumen, version:name });
    await save(chatPath, chat);
    job.estado = 'completado';
    job.progreso = 'Cambios aplicados';
  } catch (error) {
    await copyFile(join(dir, 'historial', name), join(dir, 'producto.json'));
    await build(slug).catch(() => {});
    await save(join(dir, 'ficha.json'), ficha).catch(() => {});
    await unlink(join(dir, 'historial', name)).catch(() => {});
    throw error;
  }
}
async function optimizeImage(dir, data, extension) {
  const gen = join(dir, 'img', 'gen');
  const originals = join(gen, 'original');
  await mkdir(originals, { recursive: true });
  const id = randomUUID();
  const original = join(originals, id + '.' + extension);
  const output = join(gen, id + '.jpg');
  await writeFile(original, data);
  try {
    for (const quality of [4, 7, 11, 16, 22, 28]) {
      const result = await run('ffmpeg', ['-y', '-i', original, '-vf', "scale='min(1600,iw)':-2", '-frames:v', '1', '-q:v', String(quality), output]);
      if (result.code) throw new Error(result.out);
      if ((await lstat(output)).size <= 300 * 1024) break;
    }
    return { ruta: 'img/gen/' + id + '.jpg', aviso: (await lstat(output)).size > 300 * 1024 ? 'La imagen optimizada supera los 300 KB.' : '' };
  } catch {
    await unlink(output).catch(() => {});
    return { ruta: 'img/gen/original/' + id + '.' + extension, aviso: 'No se pudo optimizar la imagen con ffmpeg; se usa la original.' };
  }
}
async function probe(path) {
  const result = await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path]);
  if (result.code) throw new Error('No se pudo reconocer el archivo');
  return JSON.parse(result.out);
}
async function uploadMedium(req, dir) {
  const type = (req.headers.get('content-type') || '').split(';')[0].toLowerCase();
  const types = { 'image/png':'png', 'image/jpeg':'jpg', 'image/webp':'webp', 'image/gif':'gif', 'video/mp4':'mp4', 'video/webm':'webm', 'video/quicktime':'mov' };
  const ext = types[type];
  if (!ext) throw new Error('Formato de medio no admitido');
  const limit = (ext === 'gif' ? 25 : type.startsWith('video/') ? 80 : 10) * 1024 * 1024;
  if (Number(req.headers.get('content-length')) > limit) throw new Error('El archivo supera el límite permitido');
  const reader = req.body?.getReader();
  if (!reader) throw new Error('Archivo vacío');
  const chunks = []; let size = 0;
  while (true) { const {done, value} = await reader.read(); if (done) break; size += value.length; if (size > limit) { await reader.cancel(); throw new Error('El archivo supera el límite permitido'); } chunks.push(value); }
  const data = Buffer.concat(chunks); if (!data.length) throw new Error('Archivo vacío');
  const signature = ext === 'png' ? data.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')) : ext === 'jpg' ? data[0] === 255 && data[1] === 216 && data[2] === 255 : ext === 'webp' ? data.toString('ascii',0,4) === 'RIFF' && data.toString('ascii',8,12) === 'WEBP' : ext === 'gif' ? /^GIF8[79]a$/.test(data.toString('ascii',0,6)) : ext === 'webm' ? data.subarray(0,4).equals(Buffer.from('1a45dfa3','hex')) : data.toString('ascii',4,8) === 'ftyp';
  if (!signature) throw new Error('El contenido no coincide con el tipo declarado');
  const base = join(dir, 'img', 'media'), originalDir = join(base, 'original');
  await mkdir(originalDir, {recursive:true}); const id = randomUUID(), original = join(originalDir, id + '.' + ext);
  await writeFile(original, data);
  const output = join(base, id + (type.startsWith('video/') || ext === 'gif' ? '.mp4' : '.jpg'));
  let final = output; const poster = join(base, id + '-poster.jpg');
  try {
    const info = await probe(original), stream = info.streams?.find(s => s.codec_type === 'video');
    if (!stream || !stream.width || !stream.height) throw new Error('El archivo no contiene una imagen o video válido');
    const imageCodecs = {png:'png',jpg:'mjpeg',webp:'webp',gif:'gif'};
    if (imageCodecs[ext] && stream.codec_name !== imageCodecs[ext]) throw new Error('El contenido no coincide con el tipo declarado');
    const video = type.startsWith('video/') || ext === 'gif';
    if (ext === 'webm' && !String(info.format?.format_name).includes('webm')) throw new Error('El archivo no es WebM');
    if (['mp4','mov'].includes(ext) && !String(info.format?.format_name).includes('mov')) throw new Error('El archivo no es MP4 o MOV');
    const duration = Number(info.format?.duration || stream.duration || 0);
    if (video && (!Number.isFinite(duration) || duration <= 0 || duration > 90)) throw new Error('El video o GIF debe durar hasta 90 segundos');
    const alpha = ext === 'png' && (/a/.test(stream.pix_fmt || '') || data.includes(Buffer.from('tRNS')));
    if (alpha) final = join(base, id + '.webp');
    const args = video ? ['-y','-i',original,'-map','0:v:0',...(ext === 'gif' ? ['-an'] : ['-map','0:a:0?','-c:a','aac','-b:a','96k']),'-vf',`scale='min(${ext === 'gif' ? 1080 : 1280},iw)':-2`,'-c:v','libx264','-pix_fmt','yuv420p','-crf',ext === 'gif' ? '26' : '27','-movflags','+faststart',final] : ['-y','-i',original,'-vf',"scale='min(1600,iw)':-2",'-frames:v','1',...(alpha ? ['-c:v','libwebp','-quality','85'] : ['-q:v','4']),final];
    const converted = await run('ffmpeg', args); if (converted.code) throw new Error('No se pudo procesar el medio');
    if (video) { const frame = await run('ffmpeg', ['-y',...(ext === 'gif' ? [] : ['-ss',String(duration > 1 ? 1 : duration / 2)]),'-i',original,'-frames:v','1','-q:v','3',poster]); if (frame.code) throw new Error('No se pudo crear el poster'); }
    const result = await probe(final), dimensions = result.streams.find(s => s.codec_type === 'video');
    const metadata = {tipo:video ? 'video' : 'imagen', ruta:`img/media/${id}.${video ? 'mp4' : alpha ? 'webp' : 'jpg'}`, poster:video ? `img/media/${id}-poster.jpg` : null, ancho:dimensions.width, alto:dimensions.height, peso:(await lstat(final)).size, duracion:video ? duration : 0};
    await save(join(base,id + '.json'), metadata); return metadata;
  } catch (error) { await Promise.all([original, final, poster].map(p => unlink(p).catch(() => {}))); throw error; }
}
async function listMedia(dir) {
  const base = join(dir, 'img', 'media');
  const files = await readdir(base).catch(() => []);
  const media = await Promise.all(files.filter(n => /^[a-f0-9-]+\.json$/i.test(n)).map(n => readJson(join(base,n)).catch(() => null)));
  const result = media.filter(Boolean);
  async function scan(path, rel) {
    for (const entry of await readdir(path, {withFileTypes:true}).catch(() => [])) {
      if (entry.isSymbolicLink() || entry.name === 'original') continue;
      const relative = `${rel}/${entry.name}`, absolute = join(path,entry.name);
      if (entry.isDirectory()) { await scan(absolute, relative); continue; }
      if (!/\.(png|jpe?g|webp|mp4|webm|mov)$/i.test(entry.name) || /-poster\.jpg$/i.test(entry.name) || result.some(m => m.ruta === relative)) continue;
      const info = await probe(absolute).catch(() => null), stream = info?.streams?.find(s => s.codec_type === 'video');
      if (!stream) continue;
      result.push({tipo:/\.(mp4|webm|mov)$/i.test(entry.name) ? 'video' : 'imagen', ruta:relative, poster:null, ancho:stream.width, alto:stream.height, peso:(await lstat(absolute)).size, duracion:Number(info.format?.duration || 0)});
    }
  }
  await scan(join(dir,'img'),'img');
  return result;
}
async function newestGenerated(dir, since) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  let found = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found = found.concat(await newestGenerated(path, since));
    else if (entry.isFile() && /\.(png|jpe?g)$/i.test(entry.name)) {
      const info = await lstat(path);
      if (info.mtimeMs >= since) found.push({ path, time: info.mtimeMs });
    }
  }
  return found.sort((a, b) => b.time - a.time);
}
async function generateImage(job, slug, path, description, finish = true) {
  const dir = await folder(slug);
  await noLinks(dir);
  const product = await readJson(join(dir, 'producto.json'));
  const slot = imageSlots(product).find(item => JSON.stringify(item.path) === JSON.stringify(path));
  if (!slot) throw new Error('Espacio de imagen inválido');
  const ficha = await getFicha(dir, product);
  const gen = join(dir, 'img', 'gen');
  await mkdir(gen, { recursive: true });
  let name = `${String(slot.section || 'imagen').replace(/[^a-z0-9-]/gi, '-')}-${Date.now()}.png`;
  let target = join(gen, name);
  const started = Date.now();
  job.progreso = 'Creando imagen';
  const settings = (await ia.config()).imagenes;
  if (settings.proveedor === 'codex') {
    const result = await codexRun(`Usa la herramienta de generación de imágenes para crear esta imagen: ${description}. Contexto: ${JSON.stringify(publica(ficha))}. Sección: ${JSON.stringify(slot)}. Mantén la paleta ${JSON.stringify(ficha.colores)} y el tono ${ficha.tono}. Guarda la imagen PNG en landings/${slug}/img/gen/${name}. No modifiques otros archivos.`, settings);
    if (result.code) throw new Error(result.out || 'Falló Codex');
  } else {
    await writeFile(target, await ia.image(settings, description));
  }
  if (!await lstat(target).catch(() => null)) {
    const generated = await newestGenerated(join(process.env.USERPROFILE || process.env.HOME || '', '.codex', 'generated_images'), started);
    if (!generated.length) throw new Error('Codex no dejó una imagen generada');
    if (/\.jpe?g$/i.test(generated[0].path)) { name = name.replace(/\.png$/, '.jpg'); target = join(gen, name); }
    await copyFile(generated[0].path, target);
  }
  const optimized = await optimizeImage(dir, await readFile(target), name.split('.').pop());
  await unlink(target);
  if (optimized.aviso) job.aviso = optimized.aviso;
  setSlot(product, path, optimized.ruta);
  await save(join(dir, 'producto.json'), product);
  const check = await build(slug);
  if (check.code) { setSlot(product, path, slot.actual); await save(join(dir, 'producto.json'), product); throw new Error(check.out); }
  ficha.imagenes = [...new Set([...(ficha.imagenes || []), optimized.ruta])];
  if (path[0] === 'bonos') ficha.bonos = product.bonos;
  await save(join(dir, 'ficha.json'), ficha);
  if (finish) job.estado = 'completado';
  job.progreso = job.aviso || 'Imagen lista';
}
const save = async (p, v) => { if ((await lstat(p).catch(() => null))?.isSymbolicLink()) throw new Error('Archivo no permitido'); await writeFile(p, JSON.stringify(v, null, 2) + '\n'); };
async function noLinks(dir) { for (const entry of await readdir(dir, {withFileTypes:true})) { const p=join(dir,entry.name); if (entry.isSymbolicLink()) throw new Error('La landing contiene un enlace no permitido'); if (entry.isDirectory()) await noLinks(p); } }
function run(command, args, input) { return new Promise((resolveRun, reject) => { const p = spawn(command, args, { cwd: ROOT, windowsHide: true, stdio: ['pipe','pipe','pipe'] }); let out = ''; p.stdout.on('data', x => out += x); p.stderr.on('data', x => out += x); p.on('error', reject); p.on('close', code => resolveRun({ code, out })); p.stdin.end(input); }); }
async function codexPath() {
  if (process.env.CODEX_PATH) return process.env.CODEX_PATH;
  const base = join(process.env.LOCALAPPDATA || '', 'OpenAI/Codex/bin');
  for (const v of (await readdir(base).catch(() => [])).sort().reverse()) { const p = join(base, v, 'codex.exe'); if (await lstat(p).catch(() => false)) return p; }
  throw new Error('No se encontró Codex. Configura CODEX_PATH.');
}
async function review(dir) {
  const r = await run(process.execPath, [join(ROOT, 'skills/humanizar-textos/scripts/revisar.mjs'), join(dir,'producto.json'), '--campos', join(TEMPLATE,'CAMPOS.md')]);
  if (r.code > 1) throw new Error(r.out);
  const report = { texto: r.out, nota: Number(r.out.match(/Nota: (\d+)\/100/)?.[1] ?? 0), avisos: r.out.split(/\r?\n/).filter(x => x.startsWith('$')).map(x => { const [path, problema, sugerencia] = x.split(' | '); return {path, problema, sugerencia}; }) };
  await save(join(dir,'revision.json'), report); return report;
}
// ---- Asistente de creación: la IA ayuda a llenar la ficha conversando (panel/asistente.js).
// Pide a la IA una respuesta en JSON. Con Codex local la escribe en un archivo temporal; con una API responde directo.
// Quita la marca invisible de inicio de archivo (BOM) y las cercas de código que a veces agrega la IA.
const limpiarJson = t => JSON.parse(String(t).replace(/^﻿/,'').replace(/^\s*```(?:json)?\s*/i,'').replace(/\s*```\s*$/,''));
async function iaJson(instruccion) {
  const settings=(await ia.config()).textos;
  const reglas='Escribe en español de Chile, natural y sin exagerar. Nunca inventes testimonios, cifras de clientes, reseñas ni promesas médicas.';
  if (process.env.BUILDER_FAKE==='1') return null;
  if (settings.proveedor!=='codex') return limpiarJson(await ia.text(settings, `${instruccion}\n${reglas}\nResponde únicamente con JSON válido.`));
  const tmp=join(ROOT,'.tmp-ia'); await mkdir(tmp,{recursive:true});
  const name=randomUUID()+'.json', target=join(tmp,name);
  try {
    const r=await codexRun(`${instruccion}\n${reglas}\nEscribe tu respuesta como JSON válido en el archivo .tmp-ia/${name}. No modifiques ningún otro archivo, no generes imágenes y no leas otros archivos del proyecto.`, {...settings, esfuerzo:'low'});
    if (r.code) throw new Error('La IA no pudo responder');
    return limpiarJson(await readFile(target,'utf8'));
  } finally { await unlink(target).catch(()=>{}); }
}
// La ficha sin los datos privados del negocio (costo, proveedor), para todo lo que se le pasa a la IA.
const publica = f => { const { privado, ...resto } = f || {}; return resto; };
const corto = (v,max=600) => String(v ?? '').trim().slice(0,max);
async function asistente(b) {
  const tipo=b.tipo==='physical' ? 'un producto físico que se vende por dropshipping en Chile' : 'un producto digital (infoproducto) que se vende en Chile';
  if (b.accion==='nombres') {
    const r=await iaJson(`Propón 5 nombres comerciales cortos (máximo 4 palabras) para ${tipo}. Descripción dada por la dueña: "${corto(b.descripcion,1500)}". Deben ser distintos entre sí, fáciles de recordar y sin marcas registradas conocidas. Formato: {"opciones":["...","...","...","...","..."]}`);
    const opciones=(r?.opciones || []).map(o=>corto(o,60)).filter(Boolean).slice(0,5);
    return { opciones: opciones.length ? opciones : ['Producto de ejemplo'] };
  }
  if (b.accion==='interpretar') {
    const r=await iaJson(`La dueña describió con sus palabras ${tipo}. Extrae solo lo que ella dijo, sin inventar ni completar. Usa "" o 0 cuando no lo haya dicho. Texto: "${corto(b.texto,4000)}". Formato: {"nombre":"","queEs":"resumen en una o dos frases","paraQuien":"","problema":"","comoFunciona":"qué incluye o cómo funciona","autor":"","precioCLP":0,"costoCLP":0}`);
    const campos={}; for (const k of ['nombre','queEs','paraQuien','problema','comoFunciona','autor']) if (corto(r?.[k])) campos[k]=corto(r[k],800);
    for (const k of ['precioCLP','costoCLP']) if (Number.isSafeInteger(r?.[k]) && r[k]>0) campos[k]=r[k];
    return { campos };
  }
  if (b.accion==='completar') {
    const f=b.ficha || {}, faltan=(b.campos || []).filter(k=>['paraQuien','problema','comoFunciona','tono','autor'].includes(k));
    if (!faltan.length) return { campos:{} };
    const r=await iaJson(`La dueña te pidió decidir tú estos datos de ${tipo}: ${faltan.join(', ')}. Lo que se sabe: ${JSON.stringify({nombre:corto(f.nombre,120),queEs:corto(f.queEs,1500),paraQuien:corto(f.paraQuien),problema:corto(f.problema),comoFunciona:corto(f.comoFunciona)})}. Propón valores razonables y concretos, de una o dos frases cada uno. "tono" debe ser uno de: cercano, directo, sobrio, cálido. "autor" es el nombre de marca con que se firma. Formato: {${faltan.map(k=>`"${k}":""`).join(',')}}`);
    const campos={}; for (const k of faltan) if (corto(r?.[k])) campos[k]=corto(r[k],800);
    if (campos.tono && !['cercano','directo','sobrio','cálido'].includes(campos.tono)) campos.tono='cercano';
    return { campos };
  }
  throw new Error('Acción desconocida');
}

async function build(slug) {
  const dir=await folder(slug,true); await noLinks(dir); const p=await readJson(join(dir,'producto.json')); if(p.plantilla!=='p4-infoproducto') throw new Error('Plantilla inválida');
  // El tipo de producto (digital o físico) y el envío vienen de la ficha: la IA no los decide.
  const f=await readJson(join(dir,'ficha.json')).catch(()=>null);
  if (f?.tipo && (p.tipo!==f.tipo || JSON.stringify(p.envio ?? null)!==JSON.stringify(f.envio ?? null))) { p.tipo=f.tipo; if (f.envio) p.envio=f.envio; else delete p.envio; await save(join(dir,'producto.json'),p); }
  const r=await run(process.execPath, [join(ROOT,'scripts/construir-landing.mjs'),slug]);
  // Cada vez que la landing se construye, su producto queda al día en la base: de ahí salen los precios que se cobran.
  if (r.code===0) await syncProduct(slug,p).catch(e=>{ r.out+=`\nAviso: la landing se construyó, pero no se pudo registrar el producto para vender (${e.message}).`; r.sinRegistrar=true; });
  return r;
}

// Registra o actualiza la landing como producto en la base (tabla products). Sin esto no se puede comprar.
// Las landings de ensayo (slug que empieza con "zz-" o "prueba-") nacen como datos de prueba.
let dbClient;
async function syncProduct(slug,p,status='active') {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) throw new Error('faltan las claves de Supabase');
  dbClient ||= createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession:false } });
  const price=p.precios?.CLP?.price, compare=p.precios?.CLP?.compare_at;
  if (!Number.isSafeInteger(price) || price<0) throw new Error('falta el precio en CLP');
  const row={ slug, name:String(p.nombre || slug).slice(0,200), type:p.tipo==='physical' ? 'physical' : 'digital', status, template:p.tipo==='physical' ? 'P1' : 'P4', currency:'CLP',
    price, compare_at_price:Number.isSafeInteger(compare) && compare>price ? compare : null, prices:p.precios, bonuses:p.bonos || [],
    gateways_cl:p.pasarelas?.CL?.length ? p.pasarelas.CL : ['mercadopago','transfer'], gateways_intl:p.pasarelas?.internacional?.length ? p.pasarelas.internacional : ['transfer'],
    content:{ tagline:p.tagline || '', guarantee_days:p.garantia?.dias || 0, ...(p.tipo==='physical' ? { shipping:{ CLP:Number.isSafeInteger(p.envio?.CLP) && p.envio.CLP>0 ? p.envio.CLP : 0 } } : {}) } };
  const { data:existing, error:e1 }=await dbClient.from('products').select('id').eq('slug',slug).maybeSingle();
  if (e1) throw new Error(e1.message);
  const { error }=existing ? await dbClient.from('products').update(row).eq('id',existing.id) : await dbClient.from('products').insert({ ...row, is_test:/^(zz-|prueba-)/.test(slug) });
  if (error) throw new Error(error.message);
}
async function setProductStatus(slug,status) {
  if (!dbClient && process.env.SUPABASE_URL) dbClient=createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession:false } });
  await dbClient?.from('products').update({ status }).eq('slug',slug);
}
async function apiProduct(job, slug, ficha, original, instruction, conversation, settings) {
  const dir = await folder(slug);
  const paths = [join(ROOT, 'skills/humanizar-textos/SKILL.md'), join(process.env.USERPROFILE || '', '.codex/skills/humanizer/SKILL.md'), join(process.env.USERPROFILE || '', '.codex/skills/humanizar-texto-es/SKILL.md'), join(TEMPLATE, 'CAMPOS.md'), join(TEMPLATE, 'ejemplo.json')];
  const context = (await Promise.all(paths.map(p => readFile(p, 'utf8').catch(() => '')))).join('\n');
  const productPath = join(dir, 'producto.json');
  let errors = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await ia.escribirProducto({ settings, ficha, producto: original, instruccion: instruction, contexto: context + '\nHistorial: ' + conversation + '\nErrores a corregir: ' + errors });
      if (result.producto.slug !== slug || result.producto.plantilla !== 'p4-infoproducto') throw new Error('Slug o plantilla inválidos');
      const candidate = join(dir, '.producto-candidato.json');
      await save(candidate, result.producto);
      let check;
      try { check = await run(process.execPath, [join(ROOT, 'scripts/construir-landing.mjs'), slug, '--validar']); } finally { await unlink(candidate).catch(() => {}); }
      if (check.code) throw new Error(check.out);
      await save(productPath, result.producto);
      return result.resumen.trim();
    } catch (error) {
      errors = error.message;
      if (attempt === 1) throw error;
    }
  }
}
async function work(job, slug, section) {
  const dir = await folder(slug, true); await noLinks(dir);
  const ficha = await readJson(join(dir, 'ficha.json'));
  // Datos privados del negocio (costo, proveedor): la IA no los ve, así no terminan escritos en la landing.
  delete ficha.privado;
  if (ficha.tipo === 'physical') ficha.notaParaLaIA = 'Es un producto FÍSICO que se despacha a domicilio dentro de Chile. No hables de descargas ni de acceso digital: habla del producto, de lo que trae y del despacho. En el checkout, el texto de ayuda del correo debe decir que ahí llega la confirmación del pedido.';
  const originalBytes = await readFile(join(dir, 'producto.json')).catch(() => null);
  const original = originalBytes ? JSON.parse(originalBytes) : null;
  if (section != null && (!original || !original.secciones?.[section])) throw new Error('Sección inválida');
  const snapshotName = original ? await snapshot(dir) : null;
  const instruction = section == null ? 'Crea el producto completo a partir de la ficha.' : 'Reescribe únicamente la sección de índice ' + section + '; conserva exactamente todos los demás datos.';
  job.progreso = 'Escribiendo textos';
  try {
    if (process.env.BUILDER_FAKE === '1') {
      const product = await readJson(join(TEMPLATE, 'ejemplo.json')); Object.assign(product, {slug, nombre:ficha.nombre, nombreLegal:ficha.nombre, marca:ficha.nombre}); product.meta.title=ficha.nombre; product.precios=ficha.precios; product.bonos=ficha.bonos || []; product.entrega=ficha.entrega || {principal:[]};
      if (original && section != null) { original.secciones[section] = product.secciones[section] || original.secciones[section]; await save(join(dir, 'producto.json'), original); } else await save(join(dir, 'producto.json'), product);
    } else {
      const settings = (await ia.config()).textos;
      if (settings.proveedor !== 'codex') {
        await apiProduct(job, slug, ficha, original, instruction, '', settings);
        if (section != null) { const result = await readJson(join(dir, 'producto.json')); if (!result.secciones?.[section]) throw new Error('Falta la sección reescrita'); original.secciones[section] = result.secciones[section]; await save(join(dir, 'producto.json'), original); }
      } else {
        const fields = await readFile(join(TEMPLATE, 'CAMPOS.md'), 'utf8');
        const example = await readFile(join(TEMPLATE, 'ejemplo.json'), 'utf8');
        let errors = '';
        for (let attempt = 0; attempt < 2; attempt++) {
          const prompt = 'Lee skills/humanizar-textos/SKILL.md y los skills humanizer y humanizar-texto-es instalados si existen. Modifica únicamente landings/' + slug + '/producto.json. ' + instruction + '\nFicha: ' + JSON.stringify(publica(ficha)) + '\nProducto: ' + JSON.stringify(original) + '\nCAMPOS: ' + fields + '\nEjemplo: ' + example + '\nErrores: ' + errors;
          const result = await codexRun(prompt, settings); if (result.code) throw new Error(result.out || 'Falló Codex');
          try { if (section != null) { const updated = await readJson(join(dir, 'producto.json')); if (!updated.secciones?.[section]) throw new Error('Falta la sección'); original.secciones[section] = updated.secciones[section]; await save(join(dir, 'producto.json'), original); } const check = await build(slug); if (check.code) throw new Error(check.out); break; } catch (error) { errors = error.message; if (attempt === 1) throw error; }
        }
      }
    }
    const check = await build(slug); if (check.code) throw new Error(check.out);
    await finishSnapshot(dir,snapshotName);
    job.revision = await review(dir); job.estado = 'completado'; job.progreso = 'Listo';
  } catch (error) {
    if (originalBytes) { await writeFile(join(dir, 'producto.json'), originalBytes); await build(slug).catch(() => {}); } else await unlink(join(dir, 'producto.json')).catch(() => {});
    if (snapshotName) await unlink(join(dir, 'historial', snapshotName)).catch(() => {});
    throw error;
  }
}
// authorize is injectable for local tests; the server always supplies the real admin check.
const ARCHIVE = join(LANDINGS, '_archivo');
async function archived(id) {
  if (!/^[a-z0-9-]+--[0-9]{8}T[0-9]{9}Z$/.test(id || '')) throw new Error('Archivo inválido');
  const dir=join(ARCHIVE,id); const base=await realpath(ARCHIVE); const actual=await realpath(dir);
  if (actual !== join(base,id) || (await lstat(dir)).isSymbolicLink()) throw new Error('Archivo inválido');
  await noLinks(dir); return dir;
}
// ZIP store: no requiere compresores ni dependencias.
function zipStore(files) {
  let offset=0; const local=[], central=[];
  for (const [name,data] of files) {
    const n=Buffer.from(name), d=Buffer.isBuffer(data)?data:Buffer.from(data); let crc=0xffffffff;
    for (const byte of d) { crc^=byte; for(let i=0;i<8;i++) crc=(crc>>>1)^((crc&1)?0xedb88320:0); } crc=(crc^0xffffffff)>>>0;
    const h=Buffer.alloc(30); h.writeUInt32LE(0x04034b50); h.writeUInt16LE(20,4); h.writeUInt16LE(0x800,6); h.writeUInt32LE(crc,14); h.writeUInt32LE(d.length,18); h.writeUInt32LE(d.length,22); h.writeUInt16LE(n.length,26);
    const c=Buffer.alloc(46); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(20,4); c.writeUInt16LE(20,6); c.writeUInt16LE(0x800,8); c.writeUInt32LE(crc,16); c.writeUInt32LE(d.length,20); c.writeUInt32LE(d.length,24); c.writeUInt16LE(n.length,28); c.writeUInt32LE(offset,42);
    local.push(h,n,d); central.push(c,n); offset+=h.length+n.length+d.length;
  }
  const size=central.reduce((n,b)=>n+b.length,0), end=Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(files.length,8); end.writeUInt16LE(files.length,10); end.writeUInt32LE(size,12); end.writeUInt32LE(offset,16); return Buffer.concat([...local,...central,end]);
}
async function exportFiles(dir) {
  await noLinks(dir); const files=[];
  async function walk(rel) { const path=join(dir,rel), info=await lstat(path).catch(()=>null); if(!info)return; if(info.isDirectory()) { for(const item of await readdir(path)) await walk(rel+'/'+item); } else if(info.isFile()) files.push([rel,await readFile(path)]); }
  for(const item of ['index.html','styles.css','app.js','legal','img','bloques','gracias.html','acceso.html','pago-demo.html','favicon.svg','favicon-32.png','favicon-180.png']) await walk(item);
  // Incluye medios públicos referenciados fuera de img/ sin exponer metadatos privados.
  const product=await readJson(join(dir,'producto.json'));
  const refs=new Set(); function collect(v) { if(typeof v==='string' && /\.(?:mp4|webm|mov)$/i.test(v) && !v.startsWith('/') && !v.includes('..') && !v.includes('\\')) refs.add(v.replace(/^\.\//,'')); else if(Array.isArray(v)) v.forEach(collect); else if(v && typeof v==='object') Object.values(v).forEach(collect); } collect(product.secciones); collect(product.paginas); collect(product.bonos);
  for(const ref of refs) if(!/^(?:privado|historial)\//i.test(ref) && !files.some(([name])=>name===ref)) await walk(ref);
  files.push(['LEEME.txt','Publica estos archivos estáticos juntos. El checkout y el acceso necesitan la API publicada. Configura api.base en producto.json y reconstruye antes de exportar; vacío usa rutas relativas al mismo servidor. La API debe permitir solicitudes CORS desde el dominio publicado.']); return files;
}
export function createBuilderHandler(authorize) { return async function(req) {
  if (process.env.PAYMENTS_MODE === 'live') return json({error:'No encontrado'},404);
  const auth=await authorize(req); if (auth.error) return auth.error;
  const url=new URL(req.url), route=url.pathname.slice('/api/admin/builder'.length);
  try {
    if (req.method === 'GET' && route === '/ia') return json(await ia.publicConfig());
    if (req.method === 'PUT' && route === '/ia') return json(await ia.saveConfig(await req.json()));
    if (req.method === 'POST' && route === '/ia/probar') {
      const body = await req.json();
      const settings = (await ia.config())[body.uso];
      if (!settings) throw new Error('Uso inválido');
      if (settings.proveedor === 'codex') {
        const status = await run(await codexPath(), ['login', 'status']);
        if (status.code) throw new Error('No se pudo comprobar la sesión de Codex.');
      } else if (body.uso === 'imagenes') {
        await ia.image(settings, 'Un círculo sencillo sobre fondo blanco');
      } else {
        await ia.text(settings, 'Responde únicamente OK.');
      }
      return json({ ok: true });
    }
    if (req.method==='POST' && route==='/asistente') return json(await asistente(await req.json()));
    if (req.method==='GET' && route==='/esquema') return json(await readJson(join(TEMPLATE,'esquema.json')));
    if (req.method==='GET' && route==='/archivadas') { const entries=await readdir(ARCHIVE,{withFileTypes:true}).catch(()=>[]); const result=[]; for(const e of entries) { if(!e.isDirectory()) continue; try { const dir=await archived(e.name), p=await readJson(join(dir,'producto.json')), st=await stat(join(dir,'producto.json')); result.push({id:e.name,slug:p.slug,nombre:p.nombre,fecha:st.mtime.toISOString()}); } catch {} } return json({landings:result}); }
    if (req.method==='GET' && route==='/exportar') { const slug=url.searchParams.get('slug'), dir=await folder(slug); const zip=zipStore(await exportFiles(dir)); return new Response(zip,{headers:{'content-type':'application/zip','content-disposition':'attachment; filename="'+slug+'.zip"'}}); }
    if (req.method==='POST' && ['/duplicar','/archivar','/restaurar-archivo','/eliminar-archivo'].includes(route)) {
      const b=await req.json();
      if(route==='/duplicar') { if(!valid(b.nuevoSlug) || !String(b.nombre || '').trim()) throw new Error('Indica nombre y slug válidos'); const src=await folder(b.slug); await noLinks(src); const dst=await folder(b.nuevoSlug); if(await lstat(dst).catch(()=>null)) throw new Error('Ya existe una landing con ese slug'); await mkdir(dst); try { for(const name of ['producto.json','ficha.json','img','bloques']) { const source=join(src,name); if(await lstat(source).catch(()=>null)) await cp(source,join(dst,name),{recursive:true}); } const p=await readJson(join(dst,'producto.json')); p.slug=b.nuevoSlug; p.nombre=b.nombre.trim(); await save(join(dst,'producto.json'),p); const f=await readJson(join(dst,'ficha.json')).catch(()=>null); if(f){f.slug=b.nuevoSlug;f.nombre=p.nombre;await save(join(dst,'ficha.json'),f)} const r=await build(b.nuevoSlug); if(r.code) throw new Error(r.out); } catch(e) { await rm(dst,{recursive:true,force:true}); throw e; } return json({ok:true}); }
      if(route==='/archivar') { if(b.slug==='metodo-temple') throw new Error('Esta landing está protegida'); if(active.has(b.slug)) throw new Error('Hay un trabajo en curso'); const dir=await folder(b.slug); await noLinks(dir); await mkdir(ARCHIVE,{recursive:true}); const id=b.slug+'--'+new Date().toISOString().replace(/[-:.]/g,''); await rename(dir,join(ARCHIVE,id)); await setProductStatus(b.slug,'archived').catch(()=>{}); return json({ok:true}); }
      const dir=await archived(b.id), p=await readJson(join(dir,'producto.json')); if(!valid(p.slug)) throw new Error('Slug inválido');
      if(route==='/restaurar-archivo') { const dst=await folder(p.slug); if(await lstat(dst).catch(()=>null)) throw new Error('Ya existe una landing con ese slug'); await rename(dir,dst); await setProductStatus(p.slug,'active').catch(()=>{}); return json({ok:true}); }
      if(b.confirmacion!==p.slug) throw new Error('El slug de confirmación no coincide'); await rm(dir,{recursive:true}); return json({ok:true});
    }
    if (req.method==='GET' && route==='/landings') { const entries=await readdir(LANDINGS,{withFileTypes:true}); return json({landings: entries.filter(x=>x.isDirectory() && valid(x.name)).map(x=>x.name)}); }
    if (req.method==='GET' && route.startsWith('/job/')) { const j=jobs.get(route.slice(5)); return j ? json(j) : json({error:'Trabajo no encontrado'},404); }
    if (req.method==='GET' && route==='/codex') {
      try {
        const exe = await codexPath();
        await lstat(exe);
        const status = await run(exe, ['login', 'status']);
        const unsupported = /unrecognized|unexpected argument|unknown (command|subcommand)/i.test(status.out);
        return json({ conectado: status.code === 0 || unsupported, modelo: process.env.CODEX_MODEL || 'gpt-6.1-terra', esfuerzo: process.env.CODEX_EFFORT || 'medium', detalle: status.code && !unsupported ? 'Inicia sesión en Codex en este computador.' : '' });
      } catch { return json({ conectado: false, detalle: 'No se encontró el ejecutable de Codex.' }); }
    }
    if (req.method==='GET' && route==='/landing') {
      const dir=await folder(url.searchParams.get('slug'));
      const producto=await readJson(join(dir,'producto.json')).catch(()=>null);
      return json({modificado:(await stat(join(dir,'producto.json')).catch(()=>stat(dir))).mtime.toISOString(),ficha:await getFicha(dir, producto), producto, espacios: producto ? imageSlots(producto) : [], historial: await history(dir), chat: await readJson(join(dir, 'chat.json')).catch(() => []), revision:await readJson(join(dir,'revision.json')).catch(()=>null)});
    }
    if (req.method==='GET' && route==='/medios') { const dir=await folder(url.searchParams.get('slug')); await noLinks(dir); return json({medios:await listMedia(dir)}); }
    if (req.method==='POST' && route==='/medio') { const dir=await folder(url.searchParams.get('slug'),true); await noLinks(dir); return json(await uploadMedium(req,dir)); }
    if (req.method==='POST' && route==='/archivo') {
      const dir=await folder(url.searchParams.get('slug'),true); await noLinks(dir);
      const name = url.searchParams.get('nombre') || '';
      const ext = name.match(/\.([a-z0-9]{1,10})$/i)?.[1]?.toLowerCase();
      if (!ext || !req.body) throw new Error('El archivo necesita una extensión');
      const limit=500*1024*1024; if (Number(req.headers.get('content-length')) > limit) throw new Error('El archivo supera los 500 MB');
      const privateDir=join(dir,'privado'); await mkdir(privateDir,{recursive:true});
      if ((await lstat(privateDir)).isSymbolicLink()) throw new Error('Carpeta no permitida');
      const id=randomUUID(), ruta=`privado/${id}.${ext}`, target=join(dir,ruta); let size=0;
      try { await pipeline(Readable.fromWeb(req.body), new Transform({transform(chunk, encoding, callback) { size+=chunk.length; callback(size>limit ? new Error('El archivo supera los 500 MB') : null, chunk); }}), createWriteStream(target,{flags:'wx'})); if (!size) throw new Error('Archivo vacío'); }
      catch (error) { await unlink(target).catch(()=>{}); throw error; }
      // El archivo queda en el depósito privado de Supabase (de ahí lo entrega la API). La copia local es un respaldo.
      if (size > MAX_BYTES) { await unlink(target).catch(()=>{}); throw new Error('El archivo supera los 50 MB que permite el almacenamiento. Comprímelo o divídelo.'); }
      try { await uploadDelivery(url.searchParams.get('slug'), ruta, await readFile(target)); }
      catch (error) { await unlink(target).catch(()=>{}); throw error; }
      return json({id,nombre:name,tipo:'archivo',ruta});
    }
    const b=await req.json(); const dir=await folder(b.slug, true); await noLinks(dir);
    if (req.method==='POST' && route==='/correo-prueba') {
      const product=b.producto || await readJson(join(dir,'producto.json')); const kind={acceso:'access',transferencia:'transfer',confirmacion:'confirmation'}[b.tipo];
      if (!kind) throw new Error('Correo inválido');
      const sample={name:'Ana',email:'prueba@ejemplo.com',product_name:product.nombre,order_number:1234,total:14990,currency:'CLP',items:[{nombre:product.nombre,precio:14990}],download_token:'ejemplo'};
      const rendered=templates[kind](sample,new URL(req.url).origin,product);
      if (b.enviar) await sendEmail({to:sample.email,...rendered,tag:'prueba',forceOutbox:true});
      return json(rendered);
    }
    if (req.method==='PUT' && route==='/ficha') { if (b.slug === 'metodo-temple' && !b.existingLanding) throw new Error('Esta landing está protegida'); if (!b.ficha || b.ficha.slug!==b.slug || !b.ficha.nombre || !b.ficha.precios?.CLP?.price || !b.ficha.precios?.USD?.price) throw new Error('Completa nombre, slug y precios CLP y USD'); const oldFicha=await readJson(join(dir,'ficha.json')).catch(()=>null); const version=await snapshot(dir, oldFicha && JSON.stringify(oldFicha.bonos)!==JSON.stringify(b.ficha.bonos) ? 'bonos' : 'manual'); await save(join(dir,'ficha.json'),b.ficha);
      const product = await readJson(join(dir,'producto.json')).catch(() => null);
      if (product) {
        product.precios = b.ficha.precios;
        product.bonos = b.ficha.bonos || [];
        product.entrega = b.ficha.entrega || {principal:[]};
        product.url = b.ficha.url || '';
        product.colores = b.ficha.colores || product.colores;
        product.fuentes = b.ficha.fuentes || product.fuentes;
        product.garantia = b.ficha.garantia || product.garantia;
        await save(join(dir,'producto.json'), product);
        const result = await build(b.slug);
        if (result.code) throw new Error(result.out);
      }
      await finishSnapshot(dir,version); return json({ok:true}); }
    if (req.method==='PUT' && route==='/producto') { if (!b.producto || b.producto.slug!==b.slug || b.producto.plantilla!=='p4-infoproducto') throw new Error('Producto o plantilla inválidos'); const version=await snapshot(dir,'manual'); await save(join(dir,'producto.json'),b.producto); await finishSnapshot(dir,version); return json({ok:true,revision:await review(dir)}); }
    if (req.method==='POST' && route==='/imagen') { const m=String(b.data || '').match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/); if (!m) throw new Error('Usa una imagen PNG, JPEG o WebP'); const data=Buffer.from(m[2],'base64'); if (!data.length || data.length>5*1024*1024) throw new Error('La imagen debe pesar hasta 5 MB'); const signatures={png:data.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')),jpeg:data[0]===255&&data[1]===216&&data[2]===255,webp:data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP'}; if(!signatures[m[1]]) throw new Error('El contenido no coincide con el tipo de imagen'); return json(await optimizeImage(dir, data, m[1] === 'jpeg' ? 'jpg' : m[1])); }
    if (req.method==='POST' && route==='/write') { if(b.seccion != null && (!Number.isInteger(b.seccion) || b.seccion<0)) throw new Error('Sección inválida'); return json(startJob(b.slug, job => work(job,b.slug,b.seccion)),202); }
    if (req.method==='POST' && route==='/cambios') { if (!String(b.instruccion || '').trim()) throw new Error('Escribe los cambios que quieres aplicar'); return json(startJob(b.slug, job => applyChange(job,b.slug,b.instruccion)),202); }
    if (req.method==='POST' && route==='/generar-imagen') { if (!String(b.descripcion || '').trim()) throw new Error('Describe la imagen'); return json(startJob(b.slug, job => generateImage(job,b.slug,b.espacio,b.descripcion)),202); }
    if (req.method==='POST' && route==='/asignar-imagen') {
      const medium = b.medio || b.ruta;
      const ruta = typeof medium === 'string' ? medium : medium?.ruta;
      if (!/^img\/[a-zA-Z0-9_./-]+\.(png|jpe?g|webp|mp4|webm|mov)$/i.test(ruta || '') || ruta.includes('..')) throw new Error('Ruta de medio inválida');
      if (typeof medium === 'object' && (!['imagen','video'].includes(medium.tipo) || (medium.poster && !/^img\/media\/[a-f0-9-]+-poster\.jpg$/i.test(medium.poster)))) throw new Error('Medio inválido');
      const image = join(dir, ruta);
      const info = await lstat(image);
      if (!info.isFile() || info.isSymbolicLink()) throw new Error('Imagen inválida');
      const product = await readJson(join(dir, 'producto.json'));
      const original = structuredClone(product);
      setSlot(product, b.espacio, medium);
      await save(join(dir, 'producto.json'), product);
      const result = await build(b.slug);
      if (result.code) { await save(join(dir, 'producto.json'), original); await build(b.slug).catch(() => {}); throw new Error(result.out); }
      if (b.espacio[0] === 'bonos') {
        const ficha = await getFicha(dir, product);
        ficha.bonos = product.bonos;
        await save(join(dir, 'ficha.json'), ficha);
      }
      return json({ok:true});
    }
    if (req.method==='POST' && route==='/restaurar') { if(active.has(b.slug)) throw new Error('Hay un trabajo en curso'); await restoreSnapshot(dir,b.version,b.slug); return json({ok:true}); }
    if (req.method==='POST' && route==='/deshacer') {
      if(active.has(b.slug)) throw new Error('Hay un trabajo en curso');
      const chatPath=join(dir,'chat.json'), chat=await readJson(chatPath).catch(()=>[]); const cambio=[...chat].reverse().find(m=>m.rol==='ia' && m.version && !m.deshecho); if(!cambio) throw new Error('No hay cambios para deshacer');
      const lista=await history(dir), index=lista.findIndex(x=>x.id===cambio.version); if(index<0) throw new Error('La versión anterior ya no está disponible');
      if(!b.confirmar && lista.slice(0,index).some(x=>x.origen==='manual' || x.origen==='bonos')) return json({confirmar:true});
      await restoreSnapshot(dir,cambio.version,b.slug); cambio.deshecho=true; chat.push({rol:'ia',texto:'Se deshizo el cambio.',deshecho:true}); await save(chatPath,chat); return json({ok:true,revision:await review(dir)});
    }
    if (req.method==='POST' && route==='/build') { const r=await build(b.slug); return json({ok:r.code===0, salida:r.out},r.code===0?200:400); }
    if (req.method==='POST' && route==='/registrar') { await syncProduct(b.slug, await readJson(join(dir,'producto.json'))); return json({ok:true,salida:'Producto registrado: precios y bonos al día.'}); }
    return json({error:'No encontrado'},404);
  } catch(e) { return json({error:e.message},400); }
}; }
