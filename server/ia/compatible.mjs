import { call, endpoint } from './index.mjs';
export async function text(settings, prompt) {
 if (!settings.clave) throw new Error('Falta la clave de API en Configuración.');
 const data = await call(endpoint(settings) + '/chat/completions', {method:'POST', headers:{'content-type':'application/json', authorization:'Bearer ' + settings.clave}, body:JSON.stringify({model:settings.modelo, messages:[{role:'user',content:prompt}]})});
 return data.choices?.[0]?.message?.content || '';
}
