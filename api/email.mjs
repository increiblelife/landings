// Correos transaccionales. Proveedor: Resend (API HTTP, funciona en Node y en Deno).
// Sin RESEND_API_KEY, los correos se guardan en la carpeta .outbox/ para revisarlos en el navegador.
const env = (k) => (globalThis.Deno ? Deno.env.get(k) : process.env[k]);

const BRAND = { name: 'Temple', ink: '#15181b', muted: '#4a535b', accent: '#1d2a3f', accentInk: '#e4e6e6', straw: '#dccca6', bg: '#eef0f1' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = (v, c) => c === 'USD' ? 'US$' + (v / 100).toFixed(2).replace(/\.00$/, '') : '$' + Math.round(v).toLocaleString('es-CL');
export const defaults = {
  acceso: {asunto:'Tu acceso a {{producto}}', titulo:'Listo, {{nombre}}. Ya puedes empezar', texto:'Tu pago está confirmado. Con el botón de abajo entras a tu guía desde el celular, cuando quieras. Este enlace es tuyo y no caduca: guarda este correo.\n\nUn consejo para empezar: hazlo hoy mismo, aunque sean 10 minutos. El primer capítulo te enseña a encontrar el músculo y a hacer tu prueba inicial.', boton:'Abrir mi guía', pie:'Tu garantía: haz las primeras 4 semanas, llena tu registro y, si no notas ningún cambio, escríbenos dentro de los 30 días y te devolvemos el dinero.\n\n{{soporte}}'},
  transferencia: {asunto:'Datos para tu transferencia · orden n.º {{orden}}', titulo:'Gracias, {{nombre}}. Falta la transferencia', texto:'Transfiere {{total}} a la cuenta de abajo y escribe Orden {{orden}} en el comentario. Apenas la confirmemos, te llega el acceso a este correo.\n\n{{banco}}', boton:'', pie:'{{soporte}}'},
  despacho: {asunto:'Tu pedido va en camino · orden n.º {{orden}}', titulo:'{{nombre}}, tu pedido ya salió', texto:'Lo despachamos con {{transportista}}. Tu número de seguimiento es {{seguimiento}}.\n\nPuede tardar unas horas en aparecer en el sistema del transportista.', boton:'Seguir mi pedido', pie:'{{soporte}}'},
  confirmacion: {asunto:'Recibimos tu compra · orden n.º {{orden}}', titulo:'Gracias, {{nombre}}. Tu compra está confirmada', texto:'Ya estamos preparando tu pedido. Cuando salga, te enviamos el número de seguimiento para que veas por dónde va.', boton:'', pie:'{{soporte}}'}
};
export async function loadLanding(slug) {
  if (globalThis.Deno || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug || '')) return null;
  try { const {readFile}=await import('node:fs/promises'); return JSON.parse((await readFile(new URL(`../landings/${slug}/producto.json`, import.meta.url),'utf8')).replace(/^﻿/,'')); } catch { return null; }
}
function renderEmail(kind, o, site, product = {}) {
  product ||= {};
  const key={access:'acceso',transfer:'transferencia',confirmation:'confirmacion',shipped:'despacho'}[kind];
  const config={...defaults[key],...product.correos?.[key]};
  const color = (v, fallback) => /^#[0-9a-f]{3,8}$/i.test(v || '') ? v : fallback;
  const brand={name:product.marca || product.nombre || BRAND.name, accent:color(product.colores?.accent,BRAND.accent), accentInk:color(product.colores?.accentInk || product.colores?.['accent-ink'],BRAND.accentInk), bg:color(product.colores?.bg,BRAND.bg), ink:color(product.colores?.ink,BRAND.ink)};
  // Si la landing tiene dirección pública, los enlaces del correo apuntan ahí (no al computador local).
  const publica=/^https:\/\//i.test(product.url || '') ? product.url.replace(/\/+$/,'') : '';
  const base=publica || `${site}${product.slug ? '/l/'+encodeURIComponent(product.slug) : ''}`;
  // Correo de despacho: el botón lleva al seguimiento del transportista o, si no hay, a la página del pedido.
  const envio=o.envio || {};
  const link=kind==='shipped' ? (/^https?:\/\//i.test(envio.tracking_url || '') ? envio.tracking_url : `${base}/gracias.html?o=${encodeURIComponent(o.access_code || '')}`) : `${base}/acceso.html?t=${encodeURIComponent(o.download_token || '')}`;
  const bank=[['Banco','BANK_NAME'],['Tipo de cuenta','BANK_ACCOUNT_TYPE'],['Número','BANK_ACCOUNT_NUMBER'],['Titular','BANK_HOLDER'],['RUT','BANK_RUT'],['Correo','BANK_EMAIL']].map(([label,k])=>`${label}: ${env(k) || '(por completar)'}`).join('\n');
  const vars={nombre:String(o.name || '').split(' ')[0],producto:o.product_name,orden:o.order_number,total:money(o.total,o.currency),enlace:link,banco:bank,transportista:envio.carrier || 'el transportista',seguimiento:envio.tracking_number || '(te lo enviaremos pronto)',soporte:`¿Dudas? Responde este correo o escríbenos a ${env('SUPPORT_EMAIL') || product.vendedor?.correo || 'hola@metodotemple.com'}.`};
  const replace = s => String(s ?? '').replace(/\{\{(nombre|producto|orden|total|enlace|banco|soporte|transportista|seguimiento)\}\}/g,(_,k)=>String(vars[k] ?? ''));
  const text = s => esc(replace(s)).replace(/\n/g,'<br>');
  const items=(o.items?.length ? o.items : [{nombre:o.product_name,precio:o.total}]).map(i=>`<li>${esc(i.nombre)}${i.tipo === 'incluido' ? ' (Incluido)' : ''}</li>`).join('');
  const subject=replace(config.asunto).replace(/[\r\n]/g,' ');
  const html=`<!doctype html><html lang="es"><meta charset="utf-8"><body style="margin:0;background:${brand.bg};font:16px/1.5 Arial;color:${brand.ink}"><table role="presentation" width="100%"><tr><td align="center" style="padding:24px"><table role="presentation" width="560" style="max-width:560px;width:100%;background:white"><tr><td style="background:${brand.accent};color:${brand.accentInk};padding:20px;font-weight:bold">${esc(brand.name)}</td></tr><tr><td style="padding:28px"><h1>${text(config.titulo)}</h1><p>${text(config.texto)}</p><p>Orden n.º ${esc(o.order_number)}</p><ul>${items}</ul><p>Total: ${esc(money(o.total,o.currency))}</p>${config.boton ? `<p><a href="${esc(link)}" style="display:inline-block;background:${brand.accent};color:${brand.accentInk};padding:14px 24px;text-decoration:none">${text(config.boton)}</a></p>` : ''}<p>${text(config.pie)}</p></td></tr></table></td></tr></table></body></html>`;
  return {subject,html};
}
export const templates = Object.fromEntries(['access','transfer','confirmation','shipped'].map(kind => [kind,(o,site,product) => renderEmail(kind,o,site,product)]));

// ---------------------------------------------------------------- envío
export async function sendEmail({ to, subject, html, tag, forceOutbox = false }) {
  const key = forceOutbox ? null : env('RESEND_API_KEY');
  if (!key) {
    if (globalThis.Deno) throw new Error('Falta RESEND_API_KEY');
    const { mkdir, writeFile } = await import('node:fs/promises');
    const dir = new URL('../.outbox/', import.meta.url);
    await mkdir(dir, { recursive: true });
    const file = `${new Date().toISOString().replace(/[:.]/g, '-')}-${tag || 'correo'}.html`;
    await writeFile(new URL(file, dir), `<!-- Para: ${to} | Asunto: ${subject} -->\n${html}`);
    return { id: `outbox:${file}`, outbox: true };
  }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env('EMAIL_FROM') || 'Temple <onboarding@resend.dev>', to: [to], subject, html, reply_to: env('SUPPORT_EMAIL') || undefined, tags: tag ? [{ name: 'type', value: tag }] : undefined }),
  });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(out.message || `Resend respondió ${r.status}`);
  return { id: out.id };
}
