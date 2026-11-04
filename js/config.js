/**
 * ═══════════════════════════════════════════════════════════════
 *  CONFIGURACIÓN DE PAGOS — completá antes de publicar online
 *  Guía paso a paso: PAGOS.md (en la carpeta del juego)
 * ═══════════════════════════════════════════════════════════════
 */

/** Tu nombre o proyecto (opcional, para referencia). */
export const PAYMENT_SELLER = {
  name: '',
  email: '',
};

/**
 * Pegá acá los links que generás en Mercado Pago.
 * Formato típico: https://mpago.la/XXXXX  o  https://www.mercadopago.com.ar/checkout/v1/redirect?...
 *
 * IMPORTANTE: el monto del link en MP debe coincidir con amount de abajo.
 */
export const MERCADO_PAGO_LINKS = {
  /** Continuar misión tras perder — $500 ARS por defecto */
  abono: 'https://mpago.la/12TUPgN',
  /** Comprar munición in-game — $200 ARS por defecto */
  ammo: 'https://mpago.la/2rnJPcS',
  /**
   * Desbloquear avión premium (Mirage / Pucará / Super Étendard).
   * Si queda vacío, se reutiliza el link de munición.
   */
  aircraft: '',
  /**
   * Donación voluntaria para apoyar el proyecto.
   * Creá un link de pago en Mercado Pago (monto libre o fijo) y pegalo acá.
   */
  donation: 'https://link.mercadopago.com.ar/lareinvindicacion',
};

/** @deprecated Usá MERCADO_PAGO_LINKS; se mantiene por compatibilidad interna. */
const MP_FALLBACK = 'https://www.mercadopago.com.ar/';

export const ABONO_CONFIG = {
  amount: 500,
  currency: 'ARS',
  paymentUrl: (MERCADO_PAGO_LINKS.abono || '').trim() || MP_FALLBACK,
  label: 'Abono — Continuar misión',
  description: 'Con tu abono apoyás el desarrollo del juego y podés retomar la misión fallida.',
};

export const AMMO_SHOP_CONFIG = {
  amount: 200,
  currency: 'ARS',
  paymentUrl: (MERCADO_PAGO_LINKS.ammo || '').trim() || MP_FALLBACK,
  label: 'Paquete de munición',
  description: 'Recibís un cargador de reserva completo para el arma que tenés equipada.',
};

/** Desbloqueo permanente de un avión premium del hangar. */
export const AIRCRAFT_SHOP_CONFIG = {
  amount: 1500,
  currency: 'ARS',
  paymentUrl: (MERCADO_PAGO_LINKS.aircraft || MERCADO_PAGO_LINKS.ammo || '').trim() || MP_FALLBACK,
  label: 'Desbloquear avión',
  description:
    'Desbloqueás el avión elegido de forma permanente en este dispositivo. Skyhawk y Dagger son gratis.',
};

/**
 * Donación voluntaria — monto libre (el usuario elige cuánto en Mercado Pago).
 * Creá el link en MP como “monto a elección del pagador” / sin precio fijo.
 */
export const DONATION_CONFIG = {
  amount: null,
  currency: 'ARS',
  openAmount: true,
  paymentUrl: (MERCADO_PAGO_LINKS.donation || '').trim(),
  label: 'Donar al proyecto',
  description:
    'Donación voluntaria: elegís vos el monto en Mercado Pago. No desbloquea contenido; apoya el desarrollo. Gracias por bancar este homenaje.',
};

/** Música del menú — grabación MP3 opcional o banda sintetizada. */
export const MENU_MUSIC = {
  useRecording: false,
  recordingUrl: 'audio/marcha-malvinas.mp3',
};

/** Sitio publicado — usado para compartir y vista previa en WhatsApp. */
export const SITE_CONFIG = {
  /** URL pública (GitHub Pages). Vacío = usar la URL del navegador. */
  publicUrl: 'https://avrindet.github.io/Malvinas/',
  title: 'Malvinas — Por los caídos',
  description:
    'Juego de combate y campaña por las Islas Malvinas. Rescatá compañeros, reconquistá 6 regiones. Por los caídos.',
  shareText:
    'Jugá Malvinas — Por los caídos. Campaña por el archipiélago, combate táctico y homenaje a los 649 caídos.',
};
