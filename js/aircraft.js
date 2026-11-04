/**
 * Aviones argentinos disponibles en la campaña aérea (Malvinas 1982).
 * Los dos primeros son gratis; el resto se desbloquean con pago.
 */

const STORAGE_KEY = 'malvinas-selected-aircraft';
const UNLOCK_KEY = 'malvinas-unlocked-aircraft';

/** IDs gratis de fábrica (siempre disponibles). */
export const FREE_AIRCRAFT_IDS = ['skyhawk', 'dagger'];

export const AIRCRAFT = [
  {
    id: 'skyhawk',
    name: 'A-4 Skyhawk',
    shortName: 'Skyhawk',
    role: 'Caza-bombardero',
    description: 'Ágil y equilibrado. Cañón 20 mm, misiles y bombas. El caballo de batalla de la FAA.',
    free: true,
    color: '#6f8f6a',
    accent: '#74b9ff',
    speed: 265,
    health: 100,
    turnRate: 1,
    bombs: 6,
    weapons: [
      {
        name: 'Cañón 20 mm',
        clipSize: 60,
        reserve: 180,
        damage: 14,
        fireRate: 70,
        bulletSpeed: 720,
        spread: 0.035,
        auto: true,
        reloadTime: 1600,
      },
      {
        name: 'Misil aire-aire',
        clipSize: 2,
        reserve: 8,
        damage: 70,
        fireRate: 450,
        bulletSpeed: 480,
        spread: 0.01,
        auto: false,
        reloadTime: 2200,
        homing: true,
      },
    ],
  },
  {
    id: 'dagger',
    name: 'IAI Dagger',
    shortName: 'Dagger',
    role: 'Caza de superioridad',
    description: 'Rápido y letal en duelos aéreos. Más misiles, menos carga de bombas.',
    free: true,
    color: '#5a7a8a',
    accent: '#74b9ff',
    speed: 310,
    health: 90,
    turnRate: 1.15,
    bombs: 3,
    weapons: [
      {
        name: 'Cañón DEFA',
        clipSize: 50,
        reserve: 150,
        damage: 16,
        fireRate: 85,
        bulletSpeed: 740,
        spread: 0.03,
        auto: true,
        reloadTime: 1500,
      },
      {
        name: 'Shafrir II',
        clipSize: 2,
        reserve: 12,
        damage: 78,
        fireRate: 400,
        bulletSpeed: 520,
        spread: 0.008,
        auto: false,
        reloadTime: 2000,
        homing: true,
      },
    ],
  },
  {
    id: 'mirage',
    name: 'Mirage III',
    shortName: 'Mirage',
    role: 'Interceptor',
    description: 'Alas en delta, máxima velocidad. Ideal para cazar Harriers; pocas bombas.',
    free: false,
    color: '#7a8f9a',
    accent: '#74b9ff',
    speed: 340,
    health: 85,
    turnRate: 0.95,
    bombs: 2,
    weapons: [
      {
        name: 'Cañón 30 mm',
        clipSize: 40,
        reserve: 120,
        damage: 18,
        fireRate: 95,
        bulletSpeed: 760,
        spread: 0.028,
        auto: true,
        reloadTime: 1700,
      },
      {
        name: 'R.550 Magic',
        clipSize: 2,
        reserve: 10,
        damage: 85,
        fireRate: 420,
        bulletSpeed: 540,
        spread: 0.006,
        auto: false,
        reloadTime: 2100,
        homing: true,
      },
    ],
  },
  {
    id: 'pucara',
    name: 'IA-58 Pucará',
    shortName: 'Pucará',
    role: 'Ataque a tierra',
    description: 'Blindado y resistente. Excelente contra buques; más lento en combate aéreo.',
    free: false,
    color: '#8a7a4a',
    accent: '#74b9ff',
    speed: 210,
    health: 140,
    turnRate: 0.85,
    bombs: 10,
    weapons: [
      {
        name: 'Cañón + ametralladoras',
        clipSize: 80,
        reserve: 240,
        damage: 12,
        fireRate: 55,
        bulletSpeed: 680,
        spread: 0.05,
        auto: true,
        reloadTime: 1800,
      },
      {
        name: 'Cohetes',
        clipSize: 4,
        reserve: 16,
        damage: 55,
        fireRate: 280,
        bulletSpeed: 420,
        spread: 0.04,
        auto: false,
        reloadTime: 2400,
        homing: false,
      },
    ],
  },
  {
    id: 'super_etendard',
    name: 'Super Étendard',
    shortName: 'Étendard',
    role: 'Ataque naval',
    description: 'Portador del Exocet. Especialista antibuque; misiles potentes y buena velocidad.',
    free: false,
    color: '#5f6f78',
    accent: '#f1c40f',
    speed: 290,
    health: 105,
    turnRate: 1.05,
    bombs: 4,
    weapons: [
      {
        name: 'Cañón DEFA',
        clipSize: 55,
        reserve: 160,
        damage: 15,
        fireRate: 75,
        bulletSpeed: 730,
        spread: 0.032,
        auto: true,
        reloadTime: 1550,
      },
      {
        name: 'Exocet AM39',
        clipSize: 1,
        reserve: 4,
        damage: 160,
        fireRate: 900,
        bulletSpeed: 380,
        spread: 0.004,
        auto: false,
        reloadTime: 2800,
        homing: true,
        antiShip: true,
      },
    ],
  },
];

export function getAircraft(id) {
  return AIRCRAFT.find((a) => a.id === id) || AIRCRAFT[0];
}

export function isAircraftFree(id) {
  const craft = getAircraft(id);
  return !!craft.free || FREE_AIRCRAFT_IDS.includes(id);
}

export function loadUnlockedAircraftIds() {
  const free = [...FREE_AIRCRAFT_IDS];
  try {
    const raw = localStorage.getItem(UNLOCK_KEY);
    if (!raw) return free;
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return free;
    const paid = list.filter((id) => AIRCRAFT.some((a) => a.id === id && !a.free));
    return [...new Set([...free, ...paid])];
  } catch {
    return free;
  }
}

export function isAircraftUnlocked(id) {
  return loadUnlockedAircraftIds().includes(id);
}

export function unlockAircraft(id) {
  if (!AIRCRAFT.some((a) => a.id === id)) return loadUnlockedAircraftIds();
  if (isAircraftFree(id)) return loadUnlockedAircraftIds();
  const current = loadUnlockedAircraftIds();
  if (current.includes(id)) return current;
  const next = [...current, id];
  try {
    localStorage.setItem(UNLOCK_KEY, JSON.stringify(next.filter((x) => !FREE_AIRCRAFT_IDS.includes(x))));
  } catch {
    /* ignore */
  }
  return next;
}

export function loadSelectedAircraftId() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw && isAircraftUnlocked(raw)) return raw;
  } catch {
    /* ignore */
  }
  return 'skyhawk';
}

export function saveSelectedAircraftId(id) {
  if (!AIRCRAFT.some((a) => a.id === id)) return;
  if (!isAircraftUnlocked(id)) return;
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* ignore */
  }
}

/** Escarapela argentina simplificada */
function drawCocarde(ctx, x, y, r = 2.2) {
  ctx.fillStyle = '#74b9ff';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

function drawMuzzle(ctx, flash, nose = 18) {
  if (flash <= 0) return;
  ctx.fillStyle = `rgba(255,220,100,${0.5 + flash})`;
  ctx.beginPath();
  ctx.moveTo(nose, 0);
  ctx.lineTo(nose + 10, -3);
  ctx.lineTo(nose + 10, 3);
  ctx.closePath();
  ctx.fill();
}

export function drawAircraftSprite(ctx, aircraftId, angle, flash = 0) {
  ctx.save();
  ctx.rotate(angle);
  const id = aircraftId || 'skyhawk';
  if (id === 'dagger') drawDagger(ctx, flash);
  else if (id === 'mirage') drawMirage(ctx, flash);
  else if (id === 'pucara') drawPucara(ctx, flash);
  else if (id === 'super_etendard') drawSuperEtendard(ctx, flash);
  else drawSkyhawkCraft(ctx, flash);
  ctx.restore();
}

function drawSkyhawkCraft(ctx, flash) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6f8f6a';
  ctx.strokeStyle = '#3e5239';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-14, -18);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-14, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7a9a74';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.quadraticCurveTo(10, -5, -6, -4);
  ctx.lineTo(-10, 0);
  ctx.lineTo(-6, 4);
  ctx.quadraticCurveTo(10, 5, 18, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(154,208,232,0.9)';
  ctx.beginPath();
  ctx.ellipse(6, 0, 4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5f7d5a';
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(-16, -8);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-16, 8);
  ctx.closePath();
  ctx.fill();
  drawCocarde(ctx, -1, 0, 2.2);
  drawMuzzle(ctx, flash, 18);
}

function drawDagger(ctx, flash) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(1, 5, 11, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Alas en flecha
  ctx.fillStyle = '#5a7a8a';
  ctx.strokeStyle = '#2f4450';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-10, -20);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-10, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Fuselaje alargado
  ctx.fillStyle = '#6b8a9a';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.quadraticCurveTo(12, -4.5, -8, -3.5);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-8, 3.5);
  ctx.quadraticCurveTo(12, 4.5, 20, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(160,210,235,0.92)';
  ctx.beginPath();
  ctx.ellipse(8, 0, 4.5, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Toma de aire ventral
  ctx.fillStyle = '#3a4a52';
  ctx.fillRect(-2, -2, 8, 4);
  // Cola
  ctx.fillStyle = '#4a6570';
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(-18, -10);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-18, 10);
  ctx.closePath();
  ctx.fill();
  drawCocarde(ctx, 0, 0, 2);
  drawMuzzle(ctx, flash, 20);
}

function drawMirage(ctx, flash) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 5, 12, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Delta puro
  ctx.fillStyle = '#7a8f9a';
  ctx.strokeStyle = '#3a4a55';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-16, -22);
  ctx.lineTo(-10, 0);
  ctx.lineTo(-16, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8aa0ac';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.quadraticCurveTo(10, -3.5, -6, -2.8);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-6, 2.8);
  ctx.quadraticCurveTo(10, 3.5, 22, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(140,200,230,0.9)';
  ctx.beginPath();
  ctx.ellipse(10, 0, 5, 2.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a6f7a';
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(-20, -12);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-20, 12);
  ctx.closePath();
  ctx.fill();
  drawCocarde(ctx, -2, 0, 2.1);
  drawMuzzle(ctx, flash, 22);
}

function drawPucara(ctx, flash) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 5, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Alas rectas anchas
  ctx.fillStyle = '#8a7a4a';
  ctx.strokeStyle = '#4a4028';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.lineTo(-6, -22);
  ctx.lineTo(-2, -22);
  ctx.lineTo(4, -4);
  ctx.lineTo(4, 4);
  ctx.lineTo(-2, 22);
  ctx.lineTo(-6, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Fuselaje corto
  ctx.fillStyle = '#9a8a55';
  ctx.beginPath();
  ctx.ellipse(2, 0, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Doble cola (booms)
  ctx.fillStyle = '#6a5a35';
  ctx.fillRect(-16, -10, 10, 3);
  ctx.fillRect(-16, 7, 10, 3);
  ctx.beginPath();
  ctx.moveTo(-16, -8.5);
  ctx.lineTo(-22, -14);
  ctx.lineTo(-18, -8.5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-16, 8.5);
  ctx.lineTo(-22, 14);
  ctx.lineTo(-18, 8.5);
  ctx.closePath();
  ctx.fill();
  // Cabina elevada
  ctx.fillStyle = 'rgba(154,208,232,0.9)';
  ctx.beginPath();
  ctx.ellipse(6, 0, 4, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Motores / hélices
  ctx.fillStyle = '#3a3520';
  ctx.beginPath();
  ctx.arc(-2, -8, 3, 0, Math.PI * 2);
  ctx.arc(-2, 8, 3, 0, Math.PI * 2);
  ctx.fill();
  drawCocarde(ctx, 0, 0, 2);
  drawMuzzle(ctx, flash, 16);
}

function drawSuperEtendard(ctx, flash) {
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.beginPath();
  ctx.ellipse(1, 5, 11, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5f6f78';
  ctx.strokeStyle = '#2c383e';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-12, -16);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#708088';
  ctx.beginPath();
  ctx.moveTo(19, 0);
  ctx.quadraticCurveTo(10, -4.5, -8, -3.5);
  ctx.lineTo(-13, 0);
  ctx.lineTo(-8, 3.5);
  ctx.quadraticCurveTo(10, 4.5, 19, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(154,208,232,0.9)';
  ctx.beginPath();
  ctx.ellipse(7, 0, 4.2, 2.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Exocet bajo ala
  ctx.fillStyle = '#f1c40f';
  ctx.fillRect(-4, 10, 10, 2.5);
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(6, 10, 3, 2.5);
  ctx.fillStyle = '#4a555c';
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(-17, -9);
  ctx.lineTo(-13, 0);
  ctx.lineTo(-17, 9);
  ctx.closePath();
  ctx.fill();
  drawCocarde(ctx, -1, 0, 2.1);
  drawMuzzle(ctx, flash, 19);
}

/** Miniatura para el hangar (sin rotación de vuelo). */
export function drawAircraftPreview(ctx, aircraftId, size = 64) {
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);
  const scale = size / 56;
  ctx.scale(scale, scale);
  drawAircraftSprite(ctx, aircraftId, -Math.PI / 2, 0);
  ctx.restore();
}
