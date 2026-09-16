/**
 * Mapa estilizado de las Islas Malvinas con regiones por nivel.
 */
export const ISLAND_REGIONS = [
  { levelId: 0, name: 'Puerto San Carlos', shortName: 'San Carlos', cx: 0.66, cy: 0.48, rx: 0.055, ry: 0.07, labelDy: -0.09 },
  { levelId: 1, name: 'Goose Green', shortName: 'Goose Green', cx: 0.58, cy: 0.64, rx: 0.06, ry: 0.055, labelDy: 0.09 },
  { levelId: 2, name: 'Monte Longdon', shortName: 'Longdon', cx: 0.74, cy: 0.36, rx: 0.055, ry: 0.06, labelDy: -0.09 },
  { levelId: 3, name: 'Puerto Argentino', shortName: 'P. Argentino', cx: 0.82, cy: 0.50, rx: 0.05, ry: 0.055, labelDy: 0.09 },
  { levelId: 4, name: 'Puerto Howard', shortName: 'Howard', cx: 0.26, cy: 0.40, rx: 0.06, ry: 0.07, labelDy: -0.09 },
  { levelId: 5, name: 'Bahía Fox', shortName: 'Fox Bay', cx: 0.20, cy: 0.60, rx: 0.065, ry: 0.06, labelDy: 0.09 },
];

function smoothPath(ctx, points, close = true) {
  if (points.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? 0 : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2[0], p2[1]);
  }
  if (close) ctx.closePath();
}

function drawLandMass(ctx, points, w, h) {
  // Sombra sobre el mar
  ctx.save();
  ctx.translate(w * 0.008, h * 0.012);
  smoothPath(ctx, points);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fill();
  ctx.restore();

  smoothPath(ctx, points);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const landGrad = ctx.createLinearGradient(minX, minY, maxX * 0.3 + minX * 0.7, maxY);
  landGrad.addColorStop(0, '#6b9a72');
  landGrad.addColorStop(0.35, '#4e7d58');
  landGrad.addColorStop(0.7, '#3a6346');
  landGrad.addColorStop(1, '#2a4a34');
  ctx.fillStyle = landGrad;
  ctx.fill();

  // Textura de pastizal / turba (determinística, sin parpadeo)
  ctx.save();
  smoothPath(ctx, points);
  ctx.clip();
  ctx.globalAlpha = 0.14;
  let i = 0;
  for (let y = minY; y < maxY; y += 5) {
    for (let x = minX; x < maxX; x += 6) {
      const n = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      if (n > 0.55) continue;
      ctx.fillStyle = i % 2 === 0 ? '#1e3a28' : '#8fbc8f';
      ctx.fillRect(x + n * 3, y + n * 2, 1.5 + n * 2, 1 + n);
      i++;
    }
  }
  ctx.globalAlpha = 1;

  // Colinas internas
  const hills = [
    [(minX + maxX) * 0.45, (minY + maxY) * 0.38, (maxX - minX) * 0.18, (maxY - minY) * 0.12],
    [(minX + maxX) * 0.62, (minY + maxY) * 0.55, (maxX - minX) * 0.14, (maxY - minY) * 0.1],
  ];
  for (const [hx, hy, hr, hv] of hills) {
    const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
    hg.addColorStop(0, 'rgba(25, 50, 35, 0.35)');
    hg.addColorStop(1, 'rgba(25, 50, 35, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(hx, hy, hr, hv, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Espuma de costa
  ctx.strokeStyle = 'rgba(200, 230, 255, 0.45)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  smoothPath(ctx, points);
  ctx.stroke();

  // Contorno oscuro
  ctx.strokeStyle = 'rgba(15, 35, 25, 0.7)';
  ctx.lineWidth = 1.5;
  smoothPath(ctx, points);
  ctx.stroke();
}

function drawCompass(ctx, w, h) {
  const cx = w * 0.92;
  const cy = h * 0.16;
  const r = Math.min(w, h) * 0.055;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8, 20, 32, 0.55)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(116, 185, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Aguja N
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.75);
  ctx.lineTo(cx + r * 0.22, cy + r * 0.15);
  ctx.lineTo(cx, cy);
  ctx.closePath();
  ctx.fillStyle = '#e74c3c';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.75);
  ctx.lineTo(cx - r * 0.22, cy - r * 0.15);
  ctx.lineTo(cx, cy);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = `700 ${Math.max(8, r * 0.45)}px Segoe UI, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('N', cx, cy - r * 0.85);
  ctx.restore();
}

function drawIslandSilhouette(ctx, w, h) {
  // Océano profundo
  const ocean = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.05, w * 0.5, h * 0.5, w * 0.85);
  ocean.addColorStop(0, '#164a66');
  ocean.addColorStop(0.4, '#0d3d56');
  ocean.addColorStop(0.75, '#0a2a40');
  ocean.addColorStop(1, '#061820');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, w, h);

  // Viñeta
  const vignette = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.25, w * 0.5, h * 0.5, w * 0.75);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  // Corrientes / ondas
  ctx.strokeStyle = 'rgba(116, 185, 255, 0.07)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 10; i++) {
    const y = h * (0.08 + i * 0.09);
    ctx.beginPath();
    for (let x = 0; x <= w; x += 10) {
      const yy = y + Math.sin(x * 0.018 + i * 0.7) * 2.8 + Math.sin(x * 0.04 + i) * 1.2;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // Gran Malvina (oeste) — forma más irregular con penínsulas
  const west = [
    [w * 0.05, h * 0.42],
    [w * 0.07, h * 0.30],
    [w * 0.12, h * 0.22],
    [w * 0.20, h * 0.18],
    [w * 0.28, h * 0.20],
    [w * 0.34, h * 0.26],
    [w * 0.38, h * 0.34],
    [w * 0.40, h * 0.42],
    [w * 0.37, h * 0.50],
    [w * 0.39, h * 0.58],
    [w * 0.35, h * 0.66],
    [w * 0.32, h * 0.74],
    [w * 0.26, h * 0.80],
    [w * 0.18, h * 0.82],
    [w * 0.12, h * 0.76],
    [w * 0.08, h * 0.66],
    [w * 0.06, h * 0.54],
  ];
  drawLandMass(ctx, west, w, h);

  // Soledad (este)
  const east = [
    [w * 0.50, h * 0.32],
    [w * 0.55, h * 0.22],
    [w * 0.64, h * 0.17],
    [w * 0.74, h * 0.18],
    [w * 0.84, h * 0.24],
    [w * 0.91, h * 0.34],
    [w * 0.94, h * 0.44],
    [w * 0.92, h * 0.54],
    [w * 0.87, h * 0.64],
    [w * 0.80, h * 0.72],
    [w * 0.70, h * 0.78],
    [w * 0.60, h * 0.80],
    [w * 0.52, h * 0.72],
    [w * 0.48, h * 0.60],
    [w * 0.49, h * 0.48],
    [w * 0.51, h * 0.38],
  ];
  drawLandMass(ctx, east, w, h);

  // Islotes del estrecho
  const islets = [
    [w * 0.44, h * 0.68, w * 0.022, h * 0.035, -0.25],
    [w * 0.46, h * 0.42, w * 0.012, h * 0.018, 0.4],
  ];
  for (const [ix, iy, irx, iry, rot] of islets) {
    ctx.save();
    ctx.translate(ix, iy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, irx, iry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3d6b4a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(200, 230, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Título del mapa
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.font = `600 ${Math.max(10, w * 0.026)}px Segoe UI, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('ISLAS MALVINAS', w * 0.04, h * 0.04);
  ctx.fillStyle = 'rgba(116,185,255,0.35)';
  ctx.font = `${Math.max(8, w * 0.018)}px Segoe UI, sans-serif`;
  ctx.fillText('Teatro de operaciones', w * 0.04, h * 0.04 + Math.max(14, w * 0.032));

  drawCompass(ctx, w, h);
}

function drawRegionMarker(ctx, region, w, h, state, pulse) {
  const rx = region.cx * w;
  const ry = region.cy * h;
  const r = Math.max(region.rx * w, region.ry * h) * 0.85;
  const labelY = ry + (region.labelDy || 0) * h;

  let fill;
  let stroke;
  let glow = 0;

  if (state === 'liberated') {
    fill = 'rgba(46, 204, 113, 0.85)';
    stroke = '#2ecc71';
  } else if (state === 'combat') {
    glow = 0.55 + Math.sin(pulse * 3.2) * 0.25;
    fill = `rgba(116, 185, 255, ${glow})`;
    stroke = '#74b9ff';
  } else {
    fill = 'rgba(231, 76, 60, 0.72)';
    stroke = '#c0392b';
  }

  // Halo
  ctx.save();
  if (state === 'combat') {
    ctx.beginPath();
    ctx.arc(rx, ry, r * (1.55 + Math.sin(pulse * 3) * 0.12), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(116, 185, 255, ${0.25 + Math.sin(pulse * 3) * 0.1})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Pin / círculo
  ctx.beginPath();
  ctx.arc(rx, ry, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.shadowColor = stroke;
  ctx.shadowBlur = state === 'combat' ? 14 : 6;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = stroke;
  ctx.stroke();

  // Icono interior
  ctx.fillStyle = '#fff';
  ctx.font = `700 ${Math.max(9, r * 0.95)}px Segoe UI, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const icon = state === 'liberated' ? '✓' : state === 'combat' ? '⚔' : '!';
  ctx.fillText(icon, rx, ry + 0.5);

  // Línea a etiqueta
  ctx.beginPath();
  ctx.moveTo(rx, ry + (labelY > ry ? r : -r) * 0.9);
  ctx.lineTo(rx, labelY + (labelY > ry ? -8 : 8));
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Etiqueta
  const fontSize = Math.max(9, w * 0.026);
  ctx.font = `600 ${fontSize}px Segoe UI, sans-serif`;
  const textW = ctx.measureText(region.shortName).width;
  const padX = 6;
  const padY = 3;
  const boxX = rx - textW / 2 - padX;
  const boxY = labelY - fontSize / 2 - padY;
  const boxH = fontSize + padY * 2;
  const boxW = textW + padX * 2;

  ctx.fillStyle = 'rgba(6, 16, 26, 0.72)';
  ctx.beginPath();
  const rr = 4;
  ctx.moveTo(boxX + rr, boxY);
  ctx.arcTo(boxX + boxW, boxY, boxX + boxW, boxY + boxH, rr);
  ctx.arcTo(boxX + boxW, boxY + boxH, boxX, boxY + boxH, rr);
  ctx.arcTo(boxX, boxY + boxH, boxX, boxY, rr);
  ctx.arcTo(boxX, boxY, boxX + boxW, boxY, rr);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(116, 185, 255, 0.25)';
  ctx.stroke();

  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  ctx.fillText(region.shortName, rx, labelY);
  ctx.restore();
}

function drawLegend(ctx, w, h) {
  const items = [
    { color: '#2ecc71', label: 'Liberada', icon: '✓' },
    { color: '#74b9ff', label: 'En combate', icon: '⚔' },
    { color: '#e74c3c', label: 'Ocupada', icon: '!' },
  ];
  const fontSize = Math.max(8, w * 0.02);
  ctx.font = `${fontSize}px Segoe UI, sans-serif`;

  let totalW = 16;
  for (const item of items) {
    totalW += 18 + ctx.measureText(item.label).width + 18;
  }

  const boxH = Math.max(22, fontSize + 12);
  const boxX = (w - totalW) / 2;
  const boxY = h * 0.915;

  ctx.fillStyle = 'rgba(6, 16, 26, 0.7)';
  ctx.beginPath();
  const br = 8;
  ctx.moveTo(boxX + br, boxY);
  ctx.arcTo(boxX + totalW, boxY, boxX + totalW, boxY + boxH, br);
  ctx.arcTo(boxX + totalW, boxY + boxH, boxX, boxY + boxH, br);
  ctx.arcTo(boxX, boxY + boxH, boxX, boxY, br);
  ctx.arcTo(boxX, boxY, boxX + totalW, boxY, br);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(116, 185, 255, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  let x = boxX + 12;
  const cy = boxY + boxH / 2;
  for (const item of items) {
    ctx.beginPath();
    ctx.arc(x + 6, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = item.color;
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.max(7, fontSize * 0.85)}px Segoe UI, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.icon, x + 6, cy + 0.5);

    ctx.font = `${fontSize}px Segoe UI, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText(item.label, x + 16, cy);
    x += 18 + ctx.measureText(item.label).width + 18;
  }
}

export function drawIslandsMap(canvas, options = {}) {
  const {
    highlightLevel = null,
    liberatedLevels = [],
    currentLevel = null,
    pulse = 0,
  } = options;

  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  drawIslandSilhouette(ctx, w, h);

  for (const region of ISLAND_REGIONS) {
    let state = 'occupied';
    if (liberatedLevels.includes(region.levelId)) state = 'liberated';
    else if (currentLevel === region.levelId || highlightLevel === region.levelId) state = 'combat';
    drawRegionMarker(ctx, region, w, h, state, pulse);
  }

  drawLegend(ctx, w, h);
}

export function loadLiberatedRegions() {
  try {
    const saved = localStorage.getItem('malvinas-liberated');
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

export function saveLiberatedRegion(levelId) {
  const list = loadLiberatedRegions();
  if (!list.includes(levelId)) {
    list.push(levelId);
    localStorage.setItem('malvinas-liberated', JSON.stringify(list));
  }
  return list;
}
