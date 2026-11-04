/** Campaña aérea — despegue desde el ARA 25 de Mayo + puestos AA en tierra. */

export const AIR_LEVELS = [
  {
    id: 0,
    name: 'Primera salida',
    region: 'Bahía San Carlos',
    description: 'Misión de aprendizaje: pocos enemigos y AA liviana.',
    briefing:
      'En cubierta del ARA 25 de Mayo: mantené W para despegar. Después movete libre con WASD (todas las direcciones) y apuntá con el mouse. Hay pocos Harriers y 2 puestos AA — tomátelo con calma.',
    waves: [
      { enemies: [{ type: 'harrier', count: 1 }] },
      { enemies: [{ type: 'harrier', count: 2 }] },
      { enemies: [{ type: 'harrier', count: 2 }] },
    ],
    boss: { type: 'harrier_ace', name: 'Sea Harrier Ace', health: 120 },
    groundAa: 2,
    openingPatrol: 1,
    mapW: 72,
    mapH: 54,
    weather: 'clear',
  },
  {
    id: 1,
    name: 'Ataque a buques',
    region: 'Aguas del archipiélago',
    description: 'Buques, Harriers y baterías AA costeras.',
    briefing:
      'Despegá con W desde el 25 de Mayo. Hundí escoltas con bombas (G), silenciá los puestos AA en tierra y cuidá el fuego antiaéreo.',
    waves: [
      { enemies: [{ type: 'ship', count: 1 }, { type: 'harrier', count: 1 }] },
      { enemies: [{ type: 'ship', count: 2 }, { type: 'harrier', count: 2 }] },
      { enemies: [{ type: 'ship', count: 2 }, { type: 'harrier', count: 2 }] },
    ],
    boss: { type: 'destroyer', name: 'Destructor Type 42', health: 320 },
    groundAa: 4,
    openingPatrol: 1,
    mapW: 78,
    mapH: 58,
    weather: 'wind',
  },
  {
    id: 2,
    name: 'Superioridad aérea',
    region: 'Cielo malvinense',
    description: 'Oleadas densas y AA bajo niebla.',
    briefing:
      'Desde el 25 de Mayo, controlá el cielo. Oleadas de Sea Harrier y puestos AA en las islas. Usá WASD para evadir.',
    waves: [
      { enemies: [{ type: 'harrier', count: 3 }] },
      { enemies: [{ type: 'harrier', count: 4 }] },
      { enemies: [{ type: 'harrier', count: 4 }, { type: 'harrier', count: 2 }] },
    ],
    boss: { type: 'harrier_ace', name: 'Escuadrón Harrier', health: 240 },
    groundAa: 5,
    openingPatrol: 2,
    mapW: 76,
    mapH: 56,
    weather: 'fog',
  },
  {
    id: 3,
    name: 'Última misión',
    region: 'Zona del portaaviones enemigo',
    description: 'Asalto final: AA, escoltas y buque insignia.',
    briefing:
      'Última salida desde el ARA 25 de Mayo. Limpiá puestos AA, hundí escoltas y enfrentá al portaaviones enemigo.',
    waves: [
      { enemies: [{ type: 'ship', count: 2 }, { type: 'harrier', count: 2 }] },
      { enemies: [{ type: 'harrier', count: 4 }, { type: 'ship', count: 2 }] },
      { enemies: [{ type: 'harrier', count: 5 }, { type: 'ship', count: 2 }] },
    ],
    boss: { type: 'carrier', name: 'Portaaviones', health: 480 },
    groundAa: 6,
    openingPatrol: 2,
    mapW: 84,
    mapH: 62,
    weather: 'wind',
  },
];

export function getAirMissionObjectives(level) {
  const aa = level.groundAa ?? 0;
  return [
    'Despegar del ARA 25 de Mayo [W]',
    `Destruir ${aa} puestos AA en tierra`,
    `Repeler ${level.waves.length} oleadas enemigas`,
    `Derrotar al jefe: ${level.boss.name}`,
    'Volver al portaaviones ARA 25 de Mayo para terminar',
  ];
}

/** Radio de aterrizaje / regreso a cubierta (px mundo). */
export const CARRIER_RETURN_RADIUS = 95;
