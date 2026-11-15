import { call, endpoint } from './index.mjs';
export { text } from './compatible.mjs';
export async function image(settings, descripcion, tamaño) {
 if (!settings.clave) throw new Error('Falta la clave de API en Configuración.');
 const data = await call(endpoint(settings) + '/images/generations', {method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+settings.clave},body:JSON.stringify({model:settings.modelo,prompt:descripcion,size:tamaño,n:1})});
 const encoded = data.data?.[0]?.b64_json; if (!encoded) throw new Error('El proveedor no devolvió una imagen.'); return Buffer.from(encoded,'base64');
}
