/** Campaña naval — buque argentino vs patrullas y escoltas británicas. */

export const WATER_LEVELS = [
  {
    id: 0,
    name: 'Salida de puerto',
    region: 'Bahía de Stanley',
    description: 'Misión de aprendizaje: pocas lanchas y un escolta liviano.',
    briefing:
      'Desde el puerto argentino: navegá con WASD, apuntá cañones con el mouse (o stick derecho en celular) y dispará. Con G lanzás torpedos. Hundí las amenazas y volvé a puerto.',
    waves: [
      { enemies: [{ type: 'patrol_boat', count: 2 }] },
      { enemies: [{ type: 'patrol_boat', count: 3 }] },
      { enemies: [{ type: 'frigate', count: 1 }, { type: 'patrol_boat', count: 1 }] },
    ],
    boss: { type: 'frigate', name: 'Fragata Type 21', health: 220 },
    openingPatrol: 1,
    mapW: 68,
    mapH: 52,
    weather: 'clear',
  },
  {
    id: 1,
    name: 'Memoria del Belgrano',
    region: 'Atlántico Sur',
    description: 'En honor al ARA General Belgrano, hundido ilegalmente fuera de la zona de exclusión.',
    briefing:
      '2 de mayo de 1982: el ARA General Belgrano fue hundido fuera de la zona de exclusión — un ataque que la Argentina denuncia como ilegal. Hoy navegás en su memoria. Controlá el sector con cañones y torpedos (G).',
    waves: [
      { enemies: [{ type: 'patrol_boat', count: 2 }, { type: 'frigate', count: 1 }] },
      { enemies: [{ type: 'frigate', count: 2 }, { type: 'patrol_boat', count: 2 }] },
      { enemies: [{ type: 'frigate', count: 2 }, { type: 'patrol_boat', count: 3 }] },
    ],
    boss: { type: 'destroyer', name: 'Destructor Type 42', health: 360 },
    openingPatrol: 2,
    mapW: 74,
    mapH: 56,
    weather: 'wind',
  },
  {
    id: 2,
    name: 'Niebla en el canal',
    region: 'Canal de Falkland',
    description: 'Combate bajo niebla: más escoltas y oleadas densas.',
    briefing:
      'La niebla reduce la visión. Escuchá el radar, apuntá con precisión y no te alejes demasiado del sector.',
    waves: [
      { enemies: [{ type: 'patrol_boat', count: 3 }, { type: 'frigate', count: 1 }] },
      { enemies: [{ type: 'frigate', count: 2 }, { type: 'patrol_boat', count: 3 }] },
      { enemies: [{ type: 'frigate', count: 3 }, { type: 'patrol_boat', count: 2 }] },
    ],
    boss: { type: 'destroyer', name: 'Escuadra Type 42', health: 420 },
    openingPatrol: 2,
    mapW: 72,
    mapH: 54,
    weather: 'fog',
  },
  {
    id: 3,
    name: 'Asalto final naval',
    region: 'Aguas del archipiélago',
    description: 'Última batalla: flota enemiga y buque insignia. Por el Belgrano y por los caídos.',
    briefing:
      'Última salida. Hundí escoltas y al buque insignia. Por el Belgrano y por quienes no volvieron del mar. Después, volvé a puerto.',
    waves: [
      { enemies: [{ type: 'frigate', count: 2 }, { type: 'patrol_boat', count: 3 }] },
      { enemies: [{ type: 'destroyer', count: 1 }, { type: 'frigate', count: 2 }] },
      { enemies: [{ type: 'frigate', count: 3 }, { type: 'patrol_boat', count: 4 }] },
    ],
    boss: { type: 'capital', name: 'Buque insignia', health: 560 },
    openingPatrol: 2,
    mapW: 80,
    mapH: 60,
    weather: 'wind',
  },
];

export function getWaterMissionObjectives(level) {
  return [
    'Zarpar del puerto argentino',
    `Repeler ${level.waves.length} oleadas enemigas`,
    `Hundir al jefe: ${level.boss.name}`,
    'Volver a puerto para terminar la misión',
  ];
}

/** Radio de atraque / regreso a puerto (px mundo). */
export const PORT_RETURN_RADIUS = 100;
