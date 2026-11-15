// Bloque propio Temple: escala interactiva 0–10.
export function init() {
  const $ = (s) => document.querySelector(s);
  const gaugeSvg = $('[data-gauge]');
  const config = JSON.parse(gaugeSvg.dataset.config || '{}');
  const min = config.min ?? 0, max = config.max ?? 10, step = config.step ?? 1;
  const NIV = config.tramos || [], color = config.colores || {};
  const palette = getComputedStyle(document.documentElement);
  const token = (name, fallback) => palette.getPropertyValue(name).trim() || fallback;
  function drawGauge(v) {
    const cx = 120, cy = 116, r = 96;
    const pt = (x, rad) => { const a = Math.PI * (1 - (x - min) / (max - min)); return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)]; };
    const arc = (a, b, col) => { const [x0, y0] = pt(a, r), [x1, y1] = pt(b, r); return `<path d="M${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)}" fill="none" stroke="${col}" stroke-width="12"/>`; };
    let s = arc(min, max, color.pista || token('--bg3', '#1B434B')); if (v > min) s += arc(min, v, color.relleno || token('--cobre', '#D4874A'));
    for (let i = min, n = 0; i <= max + step * 1e-9; i = min + (++n) * step) { const big = n === 0 || Math.abs(i - max) < step * 1e-9 || Math.abs(i - (min + max) / 2) < step * 1e-9; const [a, b] = pt(i, r - (big ? 26 : 21)), [c, d] = pt(i, r - 13); s += `<line x1="${a.toFixed(1)}" y1="${b.toFixed(1)}" x2="${c.toFixed(1)}" y2="${d.toFixed(1)}" stroke="${big ? '#A3B6B8' : '#4A6A70'}" stroke-width="${big ? 3 : 2}"/>`; }
    const [zx0, zy0] = pt(config.zona?.desde ?? min + (max-min)*0.6, r + 12), [zx1, zy1] = pt(config.zona?.hasta ?? min + (max-min)*0.75, r + 12); s += `<path d="M${zx0.toFixed(1)},${zy0.toFixed(1)} A${r + 12},${r + 12} 0 0 1 ${zx1.toFixed(1)},${zy1.toFixed(1)}" fill="none" stroke="${color.zona || token('--salvia', '#9CC3A6')}" stroke-width="3"/>`;
    const [nx, ny] = pt(v, r - 28); s += `<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${color.aguja || token('--text', '#EDE7DC')}" stroke-width="5" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="8" fill="${color.relleno || token('--cobre', '#D4874A')}"/>`; gaugeSvg.innerHTML = s;
  }
  const range = $('[data-meter-range]');
  function updateMeter() { const v = Number(range.value); $('[data-meter-num]').textContent = v; $('[data-meter-text]').textContent = NIV.find((n) => v >= n.desde && v <= n.hasta)?.texto || ''; drawGauge(v); }
  range.addEventListener('input', updateMeter); updateMeter();
}
