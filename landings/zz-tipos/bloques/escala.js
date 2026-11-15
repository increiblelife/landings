// Bloque propio Temple: escala interactiva 0–10.
export function init() {
  const NIV = [
  [0, 4, 'Sigue sin pensar en el freno. Disfruta y fíjate en cómo sube.'],
  [5, 5, 'Atento: ya estás cerca de la zona de freno.'],
  [6, 7, 'Zona de freno. Haz el inverso y respira 4 segundos inhalando y 6 exhalando, sin dejar de moverte, solo más lento.'],
  [8, 8, 'Para. Aprieta fuerte 10 segundos hasta que baje la urgencia. Después vuelves a subir.'],
  [9, 9, 'Justo antes del punto de no retorno. En la fase 3, aquí haces el gran apretón.'],
  [10, 10, 'Punto de no retorno: el orgasmo ya empezó. En la fase 3 aprendes a apretar en la primera contracción.'],
];;
  const $ = (s) => document.querySelector(s);
  const gaugeSvg = $('[data-gauge]');
  function drawGauge(v) {
    const cx = 120, cy = 116, r = 96;
    const pt = (x, rad) => { const a = Math.PI * (1 - x / 10); return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)]; };
    const arc = (a, b, col) => { const [x0, y0] = pt(a, r), [x1, y1] = pt(b, r); return `<path d="M${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)}" fill="none" stroke="${col}" stroke-width="12"/>`; };
    let s = arc(0, 10, '#1B434B'); if (v > 0) s += arc(0, v, '#D4874A');
    for (let i = 0; i <= 10; i++) { const big = i % 5 === 0; const [a, b] = pt(i, r - (big ? 26 : 21)), [c, d] = pt(i, r - 13); s += `<line x1="${a.toFixed(1)}" y1="${b.toFixed(1)}" x2="${c.toFixed(1)}" y2="${d.toFixed(1)}" stroke="${big ? '#A3B6B8' : '#4A6A70'}" stroke-width="${big ? 3 : 2}"/>`; }
    const [zx0, zy0] = pt(6, r + 12), [zx1, zy1] = pt(7.5, r + 12); s += `<path d="M${zx0.toFixed(1)},${zy0.toFixed(1)} A${r + 12},${r + 12} 0 0 1 ${zx1.toFixed(1)},${zy1.toFixed(1)}" fill="none" stroke="#9CC3A6" stroke-width="3"/>`;
    const [nx, ny] = pt(v, r - 28); s += `<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="#EDE7DC" stroke-width="5" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="8" fill="#D4874A"/>`; gaugeSvg.innerHTML = s;
  }
  const range = $('[data-meter-range]');
  function updateMeter() { const v = Number(range.value); $('[data-meter-num]').textContent = v; $('[data-meter-text]').textContent = NIV.find((n) => v >= n[0] && v <= n[1])[2]; drawGauge(v); }
  range.addEventListener('input', updateMeter); updateMeter();
}
