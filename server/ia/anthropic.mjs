import { call, endpoint } from './index.mjs';
export async function text(settings, prompt) {
 if (!settings.clave) throw new Error('Falta la clave de API en Configuración.');
 const data = await call('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':settings.clave,'anthropic-version':'2023-06-01'},body:JSON.stringify({model:settings.modelo,max_tokens:8192,messages:[{role:'user',content:prompt}]})});
 return data.content?.map(x=>x.text || '').join('') || '';
}
