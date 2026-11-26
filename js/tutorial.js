/**
 * Mini-tutoriales por frente: Tierra (soldado), Aire (avión), Agua (barco — listo).
 * Se muestran solo en la misión 0 de cada frente, una vez por dispositivo.
 */

const STORAGE_KEYS = {
  tierra: 'malvinas-tutorial-tierra',
  aire: 'malvinas-tutorial-aire',
  agua: 'malvinas-tutorial-agua',
};

/** Compatibilidad con la clave vieja de tierra. */
const LEGACY_TIERRA_KEY = 'malvinas-tutorial-complete';

const STEPS_TIERRA = [
  {
    id: 'intro',
    title: 'Tutorial tierra — Soldado 1/6',
    text: 'Sos el primer soldado en zona. Movete con WASD. Los compañeros en azul necesitan rescate: acercate y presioná [E].',
  },
  {
    id: 'rescue_more',
    title: 'Tutorial tierra — 2/6',
    text: '¡Bien! Seguí rescatando al equipo. Buscá al artillero con 🎯 — operará el mortero.',
  },
  {
    id: 'mortar_place',
    title: 'Tutorial tierra — 3/6',
    text: 'Rescatá al artillero (🎯). PC: [M] + clic. Celular: tocá M y después el mapa.',
  },
  {
    id: 'mortar_fire',
    title: 'Tutorial tierra — 4/6',
    text: 'El mortero dispara solo contra los ingleses en rango. Vos seguí combatiendo con clic.',
  },
  {
    id: 'recapture',
    title: 'Tutorial tierra — 5/6',
    text: '¡Cuidado! Si un inglés se acerca mucho a un compañero, puede recapturarlo. Mantenelos cubiertos.',
  },
  {
    id: 'heal',
    title: 'Tutorial tierra — 6/6',
    text: 'Si un compañero es herido queda inactivo (rojo). Curálo con [E] para reanudar la misión.',
  },
];

const STEPS_AIRE = [
  {
    id: 'takeoff',
    title: 'Tutorial aire — Piloto 1/5',
    text: 'Estás en el primer avión, en cubierta del ARA 25 de Mayo. Mantené [W] para despegar.',
  },
  {
    id: 'move',
    title: 'Tutorial aire — 2/5',
    text: '¡En el aire! Movete libre con WASD en todas las direcciones. El mouse apunta el morro.',
  },
  {
    id: 'cannon',
    title: 'Tutorial aire — 3/5',
    text: 'Dispará el cañón con clic izquierdo (mantené para ráfaga). Derribá un Harrier o un puesto AA.',
  },
  {
    id: 'bombs',
    title: 'Tutorial aire — 4/5',
    text: 'Los puestos naranjas en las islas son AA terrestre. Pasá sobre ellos y tirás bombas con [G].',
  },
  {
    id: 'missile',
    title: 'Tutorial aire — 5/5',
    text: 'Clic derecho lanza misil. Completá oleadas, destruí el AA y al jefe. ¡Éxitos, piloto!',
  },
];

/** Listo para cuando se active el frente Agua. */
const STEPS_AGUA = [
  {
    id: 'cast_off',
    title: 'Tutorial agua — Marinero 1/5',
    text: 'Estás en el ARA Guerrico. WASD mueve el buque; el mouse (o stick derecho) gira la torreta.',
  },
  {
    id: 'throttle',
    title: 'Tutorial agua — 2/5',
    text: 'Navegá hacia el norte de patrulla. Evitá chocar con islas y bajos.',
  },
  {
    id: 'guns',
    title: 'Tutorial agua — 3/5',
    text: 'Dispará cañones con clic (o mantené el stick de apuntar) contra lanchas o buques.',
  },
  {
    id: 'torpedo',
    title: 'Tutorial agua — 4/5',
    text: 'Con [G] lanzás torpedos contra objetivos grandes. Cuidá la recarga.',
  },
  {
    id: 'objective',
    title: 'Tutorial agua — 5/5',
    text: 'Hundí oleadas y al jefe, después volvé a puerto. Navegás también en memoria del ARA General Belgrano.',
  },
];

const STEPS_BY_FRONT = {
  tierra: STEPS_TIERRA,
  aire: STEPS_AIRE,
  agua: STEPS_AGUA,
};

function storageKey(frontId) {
  return STORAGE_KEYS[frontId] || STORAGE_KEYS.tierra;
}

export function isTutorialComplete(frontId = 'tierra') {
  try {
    if (localStorage.getItem(storageKey(frontId)) === '1') return true;
    // Migración: clave vieja cuenta como tutorial de tierra hecho
    if (frontId === 'tierra' && localStorage.getItem(LEGACY_TIERRA_KEY) === '1') return true;
  } catch {
    /* ignore */
  }
  return false;
}

export function markTutorialComplete(frontId = 'tierra') {
  try {
    localStorage.setItem(storageKey(frontId), '1');
    if (frontId === 'tierra') localStorage.setItem(LEGACY_TIERRA_KEY, '1');
  } catch {
    /* ignore */
  }
}

export class TutorialManager {
  /**
   * @param {number} levelId
   * @param {boolean} fromRestore
   * @param {'tierra'|'aire'|'agua'} frontId
   */
  constructor(levelId, fromRestore = false, frontId = 'tierra') {
    this.frontId = STEPS_BY_FRONT[frontId] ? frontId : 'tierra';
    this.steps = STEPS_BY_FRONT[this.frontId];
    this.enabled = levelId === 0 && !fromRestore && !isTutorialComplete(this.frontId);
    this.step = 0;
  }

  getHint() {
    if (!this.enabled || this.step >= this.steps.length) return null;
    return this.steps[this.step];
  }

  skipStep() {
    if (!this.enabled) return;
    this.step += 1;
    this.checkFinished();
  }

  notify(event, data = {}) {
    if (!this.enabled) return;

    if (this.frontId === 'aire') {
      this.notifyAir(event, data);
    } else if (this.frontId === 'agua') {
      this.notifyWater(event, data);
    } else {
      this.notifyLand(event, data);
    }
    this.checkFinished();
  }

  notifyLand(event, data) {
    switch (event) {
      case 'rescue':
        if (this.step === 0) this.step = 1;
        if (data.isOperator && this.step <= 1) this.step = 2;
        break;
      case 'mortar_placed':
        if (this.step <= 2) this.step = 3;
        break;
      case 'mortar_fire':
        if (this.step <= 3) this.step = 4;
        break;
      case 'wave_start':
        if (this.step <= 3) this.step = Math.max(this.step, 4);
        break;
      case 'recapture':
        if (this.step <= 4) this.step = 4;
        break;
      case 'wounded':
        if (this.step <= 5) this.step = 5;
        break;
      case 'heal':
        if (this.step === 5) this.step = 6;
        break;
      case 'victory':
        this.finish();
        break;
      default:
        break;
    }
  }

  notifyAir(event) {
    switch (event) {
      case 'takeoff':
        if (this.step === 0) this.step = 1;
        break;
      case 'move':
        if (this.step === 1) this.step = 2;
        break;
      case 'fire':
        if (this.step <= 2) this.step = 3;
        break;
      case 'bomb':
      case 'aa_kill':
        if (this.step <= 3) this.step = 4;
        break;
      case 'missile':
      case 'wave_start':
        // Quedarse en el último tip hasta ganar
        if (this.step <= 3) this.step = 4;
        break;
      case 'victory':
        this.finish();
        break;
      default:
        break;
    }
  }

  /** Preparado para combate naval. */
  notifyWater(event) {
    switch (event) {
      case 'cast_off':
      case 'move':
        if (this.step === 0) this.step = 1;
        break;
      case 'arrive_zone':
        if (this.step <= 1) this.step = 2;
        break;
      case 'fire':
        if (this.step <= 2) this.step = 3;
        break;
      case 'torpedo':
      case 'heavy':
        if (this.step <= 3) this.step = 4;
        break;
      case 'wave_start':
        if (this.step <= 4) this.step = 5;
        break;
      case 'victory':
        this.finish();
        break;
      default:
        break;
    }
  }

  checkFinished() {
    if (this.step >= this.steps.length) this.finish();
  }

  finish() {
    if (!this.enabled) return;
    this.enabled = false;
    markTutorialComplete(this.frontId);
  }
}

export { STEPS_TIERRA, STEPS_AIRE, STEPS_AGUA };
