/** Frentes de combate: Tierra (actual), Aire y Agua (próximos). */

export const FRONT_IDS = ['tierra', 'aire', 'agua'];

/** Íconos SVG (no emoji): se ven bien en Windows / Android / iOS. */
const ICON_TIERRA = `
<svg class="front-icon-svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
  <ellipse cx="32" cy="54" rx="16" ry="4" fill="rgba(0,0,0,0.25)"/>
  <path fill="#5d8a4a" d="M20 34c2-8 8-14 12-14s10 6 12 14c1 4-1 8-4 10h-16c-3-2-5-6-4-10z"/>
  <circle cx="32" cy="20" r="9" fill="#c4a574"/>
  <path fill="#2c3e2d" d="M21 18c2-8 8-11 11-11s9 3 11 11c0 2-2 3-4 3h-14c-2 0-4-1-4-3z"/>
  <path fill="#3d5c34" stroke="#1e331c" stroke-width="1" d="M18 36h8l2 16h-6zM38 36h8l-4 16h-6z"/>
  <rect x="28" y="34" width="8" height="18" rx="2" fill="#4a6741"/>
  <path fill="#2a2a2a" d="M40 38h14v3H42z"/>
  <rect x="52" y="36" width="4" height="7" rx="1" fill="#1a1a1a"/>
</svg>`;

/** Douglas A-4 Skyhawk — caza-bombardero usado por la FAA / ARA en 1982. */
const ICON_AIRE = `
<svg class="front-icon-svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
  <ellipse cx="32" cy="52" rx="14" ry="3" fill="rgba(0,0,0,0.22)"/>
  <!-- Fuselaje A-4 -->
  <path fill="#6f8f6a" stroke="#3e5239" stroke-width="0.8"
    d="M30 10c1-2 3-3 4-2 4 3 7 12 8 20 1 6 1 12 0 16-0.4 2-2 4-4 4h-4c-2 0-3.6-2-4-4-1-4-1-10 0-16 1-8 4-17 0-18z"/>
  <!-- Cabina -->
  <path fill="#9ad0e8" opacity="0.85" d="M31 16c1-2 3-2 4 0 1 2 1 5 0 6h-4c-1-1-1-4 0-6z"/>
  <!-- Alas en delta características del Skyhawk -->
  <path fill="#7a9a74" stroke="#3e5239" stroke-width="0.7"
    d="M32 28L8 40c-1 0.5-1 1.5 0 2l24-4 24 4c1-0.5 1-1.5 0-2L32 28z"/>
  <!-- Entrada de aire / nariz -->
  <path fill="#4d6648" d="M30 10c2-1 5 0 6 2l-1 4h-5z"/>
  <!-- Estabilizador vertical -->
  <path fill="#5f7d5a" stroke="#3e5239" stroke-width="0.6"
    d="M34 44l6-2v10l-6-3z"/>
  <!-- Tanques alares / bombas -->
  <ellipse cx="16" cy="38" rx="3" ry="1.4" fill="#3a4a36"/>
  <ellipse cx="48" cy="38" rx="3" ry="1.4" fill="#3a4a36"/>
  <!-- Escarapela argentina (simplificada) -->
  <circle cx="32" cy="34" r="2.4" fill="#74b9ff"/>
  <circle cx="32" cy="34" r="1.2" fill="#fff"/>
</svg>`;

const ICON_AGUA = `
<svg class="front-icon-svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
  <ellipse cx="32" cy="54" rx="18" ry="3.5" fill="rgba(0,0,0,0.22)"/>
  <path fill="#1e5f8a" d="M6 46c6-3 14-3 20 0s14 3 20 0 12-3 18 0v6H6z" opacity="0.55"/>
  <path fill="#4a5a62" stroke="#2c383e" stroke-width="0.8"
    d="M12 40h40l-3 8H15z"/>
  <path fill="#5c6d76" d="M18 28h28l6 12H12z"/>
  <rect x="28" y="16" width="8" height="14" rx="1" fill="#3d4a52"/>
  <path fill="#74b9ff" d="M30 18h4v4h-4z"/>
  <path stroke="#c0392b" stroke-width="1.5" d="M32 8v10"/>
  <path fill="#74b9ff" d="M32 8l10 4-10 1z"/>
  <circle cx="22" cy="34" r="1.5" fill="#f1c40f"/>
  <circle cx="42" cy="34" r="1.5" fill="#f1c40f"/>
</svg>`;

export const FRONTS = {
  tierra: {
    id: 'tierra',
    name: 'Tierra',
    iconHtml: ICON_TIERRA,
    shortLabel: 'Tierra',
    title: 'Campaña terrestre',
    description: 'Combate a pie: oleadas, rescate de compañeros y mortero. Las 6 regiones del archipiélago.',
    status: 'playable',
    conquerLabel: 'la tierra',
  },
  aire: {
    id: 'aire',
    name: 'Aire',
    iconHtml: ICON_AIRE,
    craftName: 'A-4 Skyhawk',
    shortLabel: 'Aire',
    title: 'Campaña aérea',
    description: 'Hangar con Skyhawk, Dagger, Mirage, Pucará y Super Étendard. Combate y bombardeo sobre Malvinas.',
    status: 'playable',
    conquerLabel: 'el aire',
  },
  agua: {
    id: 'agua',
    name: 'Agua',
    iconHtml: ICON_AGUA,
    shortLabel: 'Agua',
    title: 'Campaña naval',
    description: 'Combate en el mar: patrullas, desembarco y control de las aguas del archipiélago. (Tutorial naval ya preparado.)',
    status: 'coming_soon',
    conquerLabel: 'el agua',
  },
};

const SELECTED_KEY = 'malvinas-selected-front';
const CONQUERED_KEY = 'malvinas-conquered-fronts';

export function getFront(id) {
  return FRONTS[id] || FRONTS.tierra;
}

export function loadSelectedFrontId() {
  try {
    const raw = localStorage.getItem(SELECTED_KEY);
    if (FRONT_IDS.includes(raw)) return raw;
  } catch {
    /* ignore */
  }
  return 'tierra';
}

export function saveSelectedFrontId(id) {
  if (!FRONT_IDS.includes(id)) return;
  localStorage.setItem(SELECTED_KEY, id);
}

export function loadConqueredFronts() {
  try {
    const raw = localStorage.getItem(CONQUERED_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((id) => FRONT_IDS.includes(id)) : [];
  } catch {
    return [];
  }
}

export function saveConqueredFront(id) {
  if (!FRONT_IDS.includes(id)) return loadConqueredFronts();
  const list = loadConqueredFronts();
  if (!list.includes(id)) list.push(id);
  localStorage.setItem(CONQUERED_KEY, JSON.stringify(list));
  return list;
}

export function isFrontConquered(id) {
  return loadConqueredFronts().includes(id);
}

export function getRemainingFronts(conquered = loadConqueredFronts()) {
  return FRONT_IDS.filter((id) => !conquered.includes(id)).map(getFront);
}

export function allFrontsConquered(conquered = loadConqueredFronts()) {
  return FRONT_IDS.every((id) => conquered.includes(id));
}

export function getFrontStatusLabel(front, conquered = loadConqueredFronts()) {
  if (conquered.includes(front.id)) return 'Conquistado';
  if (front.status === 'coming_soon') return 'Próximamente';
  return 'Disponible';
}
