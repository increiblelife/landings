// Archivos que se entregan a quien paga. Viven en un depósito privado de Supabase Storage ("entregas"),
// así el constructor local y la API en línea ven los mismos archivos.
// Nadie los baja directo: la API entrega un enlace firmado que dura un minuto.
import { createClient } from '@supabase/supabase-js';

const env = (k) => (globalThis.Deno ? Deno.env.get(k) : process.env[k]);
const BUCKET = 'entregas';
export const MAX_BYTES = 50 * 1024 * 1024;
let client;
const bucket = () => (client ||= createClient(env('SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), { auth: { persistSession: false } })).storage.from(BUCKET);

const RUTA = /^privado\/[a-zA-Z0-9-]+\.[a-zA-Z0-9]+$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// "privado/<id>.<ext>" de la landing <slug>  →  "<slug>/<id>.<ext>" en el depósito.
export function storagePath(slug, ruta) {
  if (!SLUG.test(slug || '') || !RUTA.test(ruta || '')) throw new Error('Ruta de entrega inválida');
  return `${slug}/${ruta.slice('privado/'.length)}`;
}

export async function uploadDelivery(slug, ruta, data, contentType = 'application/octet-stream') {
  if (data.length > MAX_BYTES) throw new Error('El archivo supera los 50 MB que permite el almacenamiento');
  const { error } = await bucket().upload(storagePath(slug, ruta), data, { contentType, upsert: true });
  if (error) throw new Error(`No se pudo guardar el archivo en Supabase: ${error.message}`);
}

export async function deliveryExists(slug, ruta) {
  const path = storagePath(slug, ruta);
  const { data } = await bucket().list(slug, { search: path.split('/')[1], limit: 5 });
  return !!data?.some((f) => f.name === path.split('/')[1]);
}

// Enlace de descarga que vence solo. Devuelve null si el archivo no está en el depósito.
export async function signedDeliveryUrl(slug, ruta, filename, seconds = 60) {
  const { data, error } = await bucket().createSignedUrl(storagePath(slug, ruta), seconds, { download: filename });
  return error ? null : data.signedUrl;
}
