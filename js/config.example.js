/**
 * Plantilla de pagos — copiá este archivo a config.js y completá tus links.
 * Guía completa: ver PAGOS.md en la raíz del proyecto.
 */

/** Datos del vendedor (solo informativos, se muestran en pantalla si querés). */
export const PAYMENT_SELLER = {
  name: 'Tu nombre o proyecto',
  email: 'tu@email.com',
};

/**
 * Links de Mercado Pago (Link de pago / Producto).
 * Dejá vacío ('') hasta tener el link real. El juego avisa si falta configurar.
 */
export const MERCADO_PAGO_LINKS = {
  /** Continuar misión tras derrota — sugerido $500 ARS */
  abono: '',
  /** Paquete de munición in-game — sugerido $200 ARS */
  ammo: '',
  /** Avión premium (Mirage / Pucará / Étendard) — sugerido $1500 ARS; vacío = usa ammo */
  aircraft: '',
  /** Donación voluntaria — link con monto libre (lo que el usuario quiera) */
  donation: '',
};

export const ABONO_CONFIG = {
  amount: 500,
  currency: 'ARS',
  paymentUrl: MERCADO_PAGO_LINKS.abono || 'https://www.mercadopago.com.ar/',
  label: 'Abono — Continuar misión',
  description: 'Con tu abono apoyás el desarrollo del juego y podés retomar la misión fallida.',
};

export const AMMO_SHOP_CONFIG = {
  amount: 200,
  currency: 'ARS',
  paymentUrl: MERCADO_PAGO_LINKS.ammo || 'https://www.mercadopago.com.ar/',
  label: 'Paquete de munición',
  description: 'Recibís un cargador de reserva completo para el arma que tenés equipada.',
};

export const AIRCRAFT_SHOP_CONFIG = {
  amount: 1500,
  currency: 'ARS',
  paymentUrl: MERCADO_PAGO_LINKS.aircraft || MERCADO_PAGO_LINKS.ammo || 'https://www.mercadopago.com.ar/',
  label: 'Desbloquear avión',
  description: 'Desbloqueás el avión elegido de forma permanente. Skyhawk y Dagger son gratis.',
};

export const DONATION_CONFIG = {
  amount: null,
  currency: 'ARS',
  openAmount: true,
  paymentUrl: (MERCADO_PAGO_LINKS.donation || '').trim(),
  label: 'Donar al proyecto',
  description:
    'Donación voluntaria: el usuario elige el monto en Mercado Pago. No desbloquea contenido.',
};

/** Grabación real opcional; si useRecording es false, suena banda militar sintetizada. */
export const MENU_MUSIC = {
  useRecording: false,
  recordingUrl: 'audio/marcha-malvinas.mp3',
};

/** URL pública al publicar (GitHub Pages, Netlify, etc.). */
export const SITE_CONFIG = {
  publicUrl: 'https://TU_USUARIO.github.io/malvinas/',
  title: 'Malvinas — Por los caídos',
  description: 'Juego de combate y campaña por las Islas Malvinas.',
  shareText: 'Jugá Malvinas — Por los caídos. Campaña por el archipiélago.',
};
