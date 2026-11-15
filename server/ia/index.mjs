import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
const file = join(process.cwd(), 'config', 'ia.local.json');
export const defaults = {
  textos: { proveedor: 'codex', modelo: 'gpt-6.1-terra', esfuerzo: 'medium' },
  imagenes: { proveedor: 'codex', modelo: 'gpt-6.1-terra', esfuerzo: 'medium' }
};
export async function config() {
  try { return { ...defaults, ...JSON.parse(await readFile(file, 'utf8')) }; }
  catch (error) { if (error.code === 'ENOENT') return structuredClone(defaults); throw error; }
}
export async function publicConfig() {
  const data = await config();
  delete data.guardados;
  for (const value of Object.values(data)) {
    if (value.clave) value.clave = value.clave.length > 7 ? value.clave.slice(0, 3) + '…' + value.clave.slice(-4) : '••••';
  }
  return data;
}
export async function saveConfig(input) {
  const old = await config();
  const allowed = {
    textos: ['codex', 'openai', 'anthropic', 'deepseek', 'minimax', 'compatible'],
    imagenes: ['codex', 'openai', 'minimax']
  };
  const result = { guardados: structuredClone(old.guardados || {}) };
  for (const key of Object.keys(allowed)) {
    const value = input[key];
    if (!value || !allowed[key].includes(value.proveedor)) throw new Error('Proveedor inválido');
    if (value.esfuerzo && !['low', 'medium', 'high'].includes(value.esfuerzo)) throw new Error('Esfuerzo inválido');
    result.guardados[key] ||= {};
    if (old[key]?.proveedor) result.guardados[key][old[key].proveedor] = old[key];
    const previous = result.guardados[key][value.proveedor]?.clave || ''; 
    result[key] = {
      proveedor: value.proveedor,
      modelo: String(value.modelo || '').slice(0, 150),
      esfuerzo: value.esfuerzo || 'medium',
      base: String(value.base || '').slice(0, 500),
      clave: value.clave || previous || ''
    };
    result.guardados[key][value.proveedor] = result[key];
  }
  await mkdir(join(process.cwd(), 'config'), { recursive: true });
  const temp = file + '.' + randomUUID() + '.tmp';
  await writeFile(temp, JSON.stringify(result, null, 2), { mode: 0o600 });
  await rename(temp, file);
  return publicConfig();
}
export async function call(url, options) {
  let response;
  try { response = await fetch(url, { ...options, signal: AbortSignal.timeout(120000) }); }
  catch { throw new Error('No se pudo conectar con el proveedor de IA.'); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error('Clave de API inválida o sin permisos.');
    if (response.status === 402) throw new Error('La cuenta no tiene saldo suficiente.');
    if (response.status === 429) throw new Error('Se alcanzó el límite del proveedor o no queda saldo.');
    throw new Error(`El proveedor respondió con error ${response.status}. ${String(data.error?.message || data.message || '').slice(0, 300)}`);
  }
  if (data.base_resp?.status_code) throw new Error('Error del proveedor: ' + data.base_resp.status_msg);
  return data;
}
export function endpoint(settings) {
  const urls = { openai: 'https://api.openai.com/v1', deepseek: 'https://api.deepseek.com', minimax: 'https://api.minimax.io/v1' };
  const base = settings.proveedor === 'compatible' ? settings.base : urls[settings.proveedor];
  const url = new URL(base);
  if (url.protocol !== 'https:') throw new Error('La URL del proveedor debe usar HTTPS.');
  return base.replace(/\/$/, '');
}

const providers = { openai: () => import('./openai.mjs'), anthropic: () => import('./anthropic.mjs'), deepseek: () => import('./deepseek.mjs'), minimax: () => import('./minimax.mjs'), compatible: () => import('./compatible.mjs') };
export async function text(settings, prompt) {
  if (!providers[settings.proveedor]) throw new Error('Proveedor inválido');
  return (await providers[settings.proveedor]()).text(settings, prompt);
}
export async function escribirProducto({settings, ficha, producto, instruccion, contexto = ''}) {
  const prompt = "Devuelve solo JSON válido con producto completo y resumen de 1 o 2 frases que indiquen qué cambió y dónde. No inventes datos. " + contexto + " Ficha: " + JSON.stringify(ficha) + " Producto actual: " + JSON.stringify(producto) + " Instrucción: " + instruccion;
  const output = await text(settings, prompt);
  const result = JSON.parse(output.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, ''));
  if (!result.producto || typeof result.producto !== 'object' || typeof result.resumen !== 'string' || !result.resumen.trim()) throw new Error('La respuesta debe incluir producto y resumen.');
  return result;
}
export async function generarImagen({settings, descripcion, tamaño = '1024x1024'}) {
  if (!providers[settings.proveedor]) throw new Error('Proveedor inválido');
  return (await providers[settings.proveedor]()).image(settings, descripcion, tamaño);
}
export const image = (settings, descripcion) => generarImagen({settings, descripcion});
