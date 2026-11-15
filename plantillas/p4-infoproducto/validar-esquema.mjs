export async function validarSecciones(secciones, esquema, aliases, comprobarMedio) {
  const errores = [];
  async function campo(valor, spec, ruta) {
    const vacio = valor == null || (typeof valor === 'string' && !valor.trim()) || (Array.isArray(valor) && !valor.length);
    if (vacio) { if (spec.obligatorio) errores.push(`${ruta}: falta ${spec.etiqueta}`); return; }
    if (spec.tipo === 'medio') { await comprobarMedio(valor, ruta); return; }
    if (spec.tipo === 'lista') {
      if (!Array.isArray(valor)) { if (typeof valor !== 'string') errores.push(`${ruta}: debe ser una lista`); return; }
      for (const [i, item] of valor.entries()) await campo(item, spec.item, `${ruta}[${i}]`);
    } else if (spec.tipo === 'objeto') {
      if (typeof valor !== 'object' || Array.isArray(valor)) { errores.push(`${ruta}: debe ser un objeto`); return; }
      if (spec.requiereUno && !spec.requiereUno.some(k => typeof valor[k] === 'string' && valor[k].trim())) errores.push(`${ruta}: completa título o texto`);
      for (const [k, child] of Object.entries(spec.campos)) await campo(valor[k], child, `${ruta}.${k}`);
    } else if (spec.tipo === 'opciones' && !spec.opciones.includes(valor)) errores.push(`${ruta}: opción inválida`);
    else if (spec.tipo === 'número' && typeof valor !== 'number' && !(typeof valor === 'string' && valor.trim() && Number.isFinite(Number(valor)))) errores.push(`${ruta}: debe ser un número`);
    else if (spec.tipo === 'sí/no' && typeof valor !== 'boolean') errores.push(`${ruta}: debe ser sí o no`);
  }
  for (const [i, s] of secciones.entries()) {
    const spec = esquema[aliases[s?.tipo] || s?.tipo];
    if (!spec) { errores.push(`Sección ${i + 1}: tipo desconocido`); continue; }
    if (s.activa === false) continue;
    for (const [k, f] of Object.entries(spec.campos)) await campo(s[k], f, `Sección ${i + 1} (${spec.nombre}).${k}`);
    if ((aliases[s.tipo] || s.tipo) === 'bloque-propio' && Array.isArray(s.tramos) && !s.tramos.length) errores.push(`Sección ${i + 1}: la escala necesita al menos un tramo`);
    if ((aliases[s.tipo] || s.tipo) === 'bloque-propio' && Array.isArray(s.tramos) && s.tramos.length) {
      const min = Number(s.min ?? 0), max = Number(s.max ?? 10), paso = Number(s.step ?? 1), inicial = Number(s.valorInicial ?? min);
      const ruta = `Sección ${i + 1}: escala`;
      const alineado = v => Math.abs((v - min) / paso - Math.round((v - min) / paso)) < 1e-8;
      if (![min, max, paso, inicial].every(Number.isFinite) || max <= min || paso <= 0 || inicial < min || inicial > max || !alineado(max) || !alineado(inicial)) errores.push(`${ruta}: revisa el mínimo, máximo, paso y valor inicial`);
      else if ((max - min) / paso > 10000) errores.push(`${ruta}: hay demasiados valores para el paso indicado`);
      else {
        const tramos = s.tramos.map(x => ({desde: Number(x.desde), hasta: Number(x.hasta)}));
        if (tramos.some(x => !Number.isFinite(x.desde) || !Number.isFinite(x.hasta) || x.desde > x.hasta || x.desde < min || x.hasta > max || !alineado(x.desde) || !alineado(x.hasta))) errores.push(`${ruta}: los límites de cada tramo deben coincidir con valores de la escala`);
        else for (let n = 0; n <= Math.round((max-min)/paso); n++) {
          const v = min + n*paso, cantidad = tramos.filter(x => v >= x.desde - 1e-9 && v <= x.hasta + 1e-9).length;
          if (cantidad !== 1) { errores.push(`${ruta}: ${cantidad ? 'hay tramos solapados' : 'falta un tramo'} en el valor ${v}`); break; }
        }
      }
      if (s.zonaDestacada && (![Number(s.zonaDestacada.desde), Number(s.zonaDestacada.hasta)].every(Number.isFinite) || Number(s.zonaDestacada.desde) < min || Number(s.zonaDestacada.hasta) > max || Number(s.zonaDestacada.desde) > Number(s.zonaDestacada.hasta))) errores.push(`${ruta}: la zona destacada debe estar dentro del rango`);
      for (const [nombre, color] of Object.entries(s.coloresMedidor || {})) if (color && !/^#[\da-f]{3}(?:[\da-f]{3})?$/i.test(color)) errores.push(`${ruta}: el color ${nombre} debe ser hexadecimal, por ejemplo #D4874A`);
    }
    if (s.accion === 'enlace' && s.boton && !/^(https?:|mailto:|tel:|\/|#)/i.test(s.url || '')) errores.push(`Sección ${i + 1}: indica un enlace válido`);
  }
  return errores;
}
