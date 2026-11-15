import { call, endpoint } from './index.mjs';
export async function text(settings, prompt) {
 if (!settings.clave) throw new Error('Falta la clave de API en Configuración.');
 const data = await call(endpoint(settings) + '/text/chatcompletion_v2',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+settings.clave},body:JSON.stringify({model:settings.modelo,messages:[{role:'user',content:prompt}]})});
 return data.choices?.[0]?.message?.content || '';
}
export async function image(settings, descripcion) {
 if (!settings.clave) throw new Error('Falta la clave de API en Configuración.');
 const data = await call(endpoint(settings) + '/image_generation',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+settings.clave},body:JSON.stringify({model:settings.modelo,prompt:descripcion,response_format:'base64'})});
 const encoded=data.data?.image_base64?.[0]; if(!encoded) throw new Error('El proveedor no devolvió una imagen.'); return Buffer.from(encoded,'base64');
}
