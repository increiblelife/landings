import { medioVertical, parrafos, encabezado, envolver } from './_nuevas.mjs';
export default d => {
  const lateral = ['izquierda', 'derecha'].includes(d.diseno?.posicionMedio);
  const body = `<div class="nueva__video-layout"><div>${lateral ? encabezado(d) : ''}<div class="nueva__copy">${parrafos(d.texto)}</div></div><div class="nueva__media nueva__video">${medioVertical(d.medio)}</div></div>`;
  return envolver(lateral ? { ...d, titulo: '', bajada: '' } : d, body, 'nueva--video');
};
