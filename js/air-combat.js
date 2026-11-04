/**
 * Combate aéreo top-down — aviones argentinos vs Sea Harriers / buques.
 */
import { TILE_SIZE } from './constants.js';
import { AIR_LEVELS, getAirMissionObjectives, CARRIER_RETURN_RADIUS } from './air-levels.js';
import {
  getAircraft, loadSelectedAircraftId, drawAircraftSprite,
} from './aircraft.js';

export { AIRCRAFT, getAircraft, loadSelectedAircraftId, saveSelectedAircraftId, drawAircraftPreview } from './aircraft.js';

const BOMB_DAMAGE = 110;
const BOMB_RADIUS = 70;
const BOMB_COOLDOWN = 1.1;

/** Zoom aéreo: ver más mapa (menor = más exploración visible). */
export const AIR_CAMERA_ZOOM = 0.68;

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

/**
 * ARA Veinticinco de Mayo — portaaviones argentino (1982).
 * Cubierta orientada al norte (hacia la zona de combate).
 */
export function getHomeCarrierPose(level) {
  const w = (level.mapW || 72) * TILE_SIZE;
  const h = (level.mapH || 54) * TILE_SIZE;
  return {
    x: w * 0.5,
    y: h * 0.88,
    angle: -Math.PI / 2, // proa al norte
    name: 'ARA 25 de Mayo',
  };
}

export function getCarrierLaunchPoint(level) {
  const c = getHomeCarrierPose(level);
  // En cubierta, listo para despegar hacia la proa
  return {
    x: c.x + Math.cos(c.angle) * 8,
    y: c.y + Math.sin(c.angle) * 8,
    angle: c.angle,
  };
}

export function createAirMap(level) {
  const w = level.mapW || 72;
  const h = level.mapH || 54;
  const map = Array.from({ length: h }, () => Array(w).fill(2)); // WATER

  // Islas más al norte; el sur queda abierto para el portaaviones
  const islands = level.islands || [
    { cx: Math.floor(w * 0.18), cy: Math.floor(h * 0.22), r: 5 },
    { cx: Math.floor(w * 0.42), cy: Math.floor(h * 0.18), r: 4 },
    { cx: Math.floor(w * 0.72), cy: Math.floor(h * 0.26), r: 6 },
    { cx: Math.floor(w * 0.28), cy: Math.floor(h * 0.48), r: 4 },
    { cx: Math.floor(w * 0.55), cy: Math.floor(h * 0.52), r: 7 },
    { cx: Math.floor(w * 0.78), cy: Math.floor(h * 0.58), r: 5 },
    { cx: Math.floor(w * 0.12), cy: Math.floor(h * 0.62), r: 3 },
    { cx: Math.floor(w * 0.88), cy: Math.floor(h * 0.40), r: 4 },
  ];

  for (const isl of islands) {
    for (let dy = -isl.r; dy <= isl.r; dy++) {
      for (let dx = -isl.r; dx <= isl.r; dx++) {
        if (dx * dx + dy * dy <= isl.r * isl.r + 1) {
          const x = isl.cx + dx;
          const y = isl.cy + dy;
          if (y >= 0 && y < h && x >= 0 && x < w) {
            const inner = (isl.r - 1) * (isl.r - 1);
            map[y][x] = dx * dx + dy * dy < inner ? 0 : 5;
          }
        }
      }
    }
  }
  return map;
}

/** Portaaviones amigo ARA 25 de Mayo (no es objetivo enemigo). */
export function drawFriendlyCarrier(ctx, angle) {
  ctx.save();
  ctx.rotate(angle);
  const w = 148;
  const h = 42;
  // Sombra
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(4, 10, w * 0.42, h * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  // Casco
  ctx.fillStyle = '#3d4f5c';
  ctx.strokeStyle = '#1e2a32';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 3.2, -h / 2);
  ctx.lineTo(-w / 2, -h / 2);
  ctx.lineTo(-w / 2, h / 2);
  ctx.lineTo(w / 3.2, h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cubierta de vuelo
  ctx.fillStyle = '#546878';
  ctx.fillRect(-w * 0.42, -h * 0.34, w * 0.72, h * 0.68);
  // Pista central
  ctx.strokeStyle = 'rgba(236,240,241,0.7)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.moveTo(-w * 0.36, 0);
  ctx.lineTo(w * 0.32, 0);
  ctx.stroke();
  ctx.setLineDash([]);
  // Márgenes de pista
  ctx.strokeStyle = 'rgba(241,196,15,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-w * 0.36, -h * 0.18);
  ctx.lineTo(w * 0.3, -h * 0.18);
  ctx.moveTo(-w * 0.36, h * 0.18);
  ctx.lineTo(w * 0.3, h * 0.18);
  ctx.stroke();
  // Isla / puente a babor
  ctx.fillStyle = '#2c3e50';
  ctx.fillRect(-18, -h * 0.92, 28, h * 0.58);
  ctx.fillStyle = '#1a252f';
  ctx.fillRect(-12, -h * 1.05, 16, 10);
  // Grúa / mástil
  ctx.strokeStyle = '#95a5a6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -h * 1.05);
  ctx.lineTo(-4, -h * 1.35);
  ctx.stroke();
  // Bandera argentina
  ctx.fillStyle = '#74b9ff';
  ctx.fillRect(w * 0.18, -h * 1.05, 16, 4);
  ctx.fillStyle = '#fff';
  ctx.fillRect(w * 0.18, -h * 1.05 + 4, 16, 4);
  ctx.fillStyle = '#74b9ff';
  ctx.fillRect(w * 0.18, -h * 1.05 + 8, 16, 4);
  // Aviones aparcados (decoración)
  ctx.fillStyle = '#6f8f6a';
  ctx.beginPath();
  ctx.ellipse(-40, -10, 7, 3, 0.2, 0, Math.PI * 2);
  ctx.ellipse(-55, 8, 7, 3, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawGroundAaPost(ctx, angle, healthRatio = 1, flash = 0) {
  ctx.save();
  // Base / saco
  ctx.fillStyle = '#5d4e37';
  ctx.beginPath();
  ctx.ellipse(0, 2, 14, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3e3424';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Emplazamiento
  ctx.fillStyle = '#6b5b45';
  ctx.fillRect(-10, -6, 20, 10);
  // Cañón AA
  ctx.save();
  ctx.rotate(angle);
  ctx.fillStyle = '#2c3e50';
  ctx.fillRect(0, -2.5, 22, 5);
  ctx.fillStyle = '#1a252f';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,200,80,${0.5 + flash})`;
    ctx.beginPath();
    ctx.arc(24, 0, 5 + flash * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Barra de vida
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(-14, -18, 28, 4);
  ctx.fillStyle = healthRatio > 0.4 ? '#e67e22' : '#e74c3c';
  ctx.fillRect(-14, -18, 28 * clamp(healthRatio, 0, 1), 4);
  ctx.restore();
}

export function drawSkyhawk(ctx, angle, flash = 0) {
  drawAircraftSprite(ctx, 'skyhawk', angle, flash);
}

export function drawHarrier(ctx, angle, flash = 0) {
  ctx.save();
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(1, 4, 9, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a9098';
  ctx.strokeStyle = '#3a3f45';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(-12, -14);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#9aa3ab';
  ctx.beginPath();
  ctx.ellipse(2, 0, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2c3e50';
  ctx.beginPath();
  ctx.ellipse(8, 0, 3, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Toboganes VTOL
  ctx.fillStyle = '#5a6068';
  ctx.fillRect(-2, -6, 5, 2);
  ctx.fillRect(-2, 4, 5, 2);
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.arc(-2, 0, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-2, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,200,80,${0.45 + flash})`;
    ctx.beginPath();
    ctx.arc(16, 0, 4 + flash * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawShipTarget(ctx, angle, type = 'ship', healthRatio = 1) {
  ctx.save();
  ctx.rotate(angle);
  const w = type === 'carrier' ? 64 : type === 'destroyer' ? 46 : 34;
  const h = type === 'carrier' ? 18 : 11;
  ctx.fillStyle = '#4a5a62';
  ctx.strokeStyle = '#2c383e';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 4, -h / 2);
  ctx.lineTo(-w / 2, -h / 2);
  ctx.lineTo(-w / 2, h / 2);
  ctx.lineTo(w / 4, h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (type === 'carrier') {
    ctx.fillStyle = '#3d4a52';
    ctx.fillRect(-w * 0.35, -h * 0.35, w * 0.55, h * 0.7);
    ctx.strokeStyle = '#8899a0';
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, -2);
    ctx.lineTo(w * 0.25, -2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#3d4a52';
    ctx.fillRect(-w * 0.15, -h * 0.7, w * 0.2, h * 1.2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(-18, -h - 12, 36, 4);
  ctx.fillStyle = healthRatio > 0.4 ? '#2ecc71' : '#e74c3c';
  ctx.fillRect(-18, -h - 12, 36 * clamp(healthRatio, 0, 1), 4);
  ctx.restore();
}

export class AirPilot {
  constructor(x, y, aircraftId = null, launchAngle = -Math.PI / 2) {
    const craft = getAircraft(aircraftId || loadSelectedAircraftId());
    this.isAircraft = true;
    this.aircraftId = craft.id;
    this.aircraftName = craft.name;
    this.x = x;
    this.y = y;
    this.deckX = x;
    this.deckY = y;
    this.baseMaxHealth = craft.health;
    this.maxHealth = craft.health;
    this.health = craft.health;
    this.armor = craft.id === 'pucara' ? 20 : 0;
    this.angle = launchAngle;
    this.maxSpeed = craft.speed;
    this.minSpeed = craft.speed * 0.38;
    this.speed = 0;
    this.currentSpeed = 0;
    this.accel = craft.speed * 1.15;
    this.strafeSpeed = craft.speed * 0.55;
    this.turnRate = craft.turnRate || 1;
    this.alive = true;
    this.airborne = false;
    this.weaponIndex = 0;
    this.weaponDefs = craft.weapons.map((w) => ({ ...w }));
    this.weapons = craft.weapons.map((w) => ({ clip: w.clipSize, reserve: w.reserve }));
    this.baseWeapons = craft.weapons.map((w) => ({ ...w }));
    this.baseBombs = craft.bombs;
    this.lastFire = 0;
    this.reloading = false;
    this.reloadStart = 0;
    this.bombs = craft.bombs;
    this.bombCooldown = 0;
    this.muzzleFlash = 0;
    this.weatherSpread = 0;
    this.grenades = 0;
    this.inTrench = false;
    this.takeoffBoost = 0;
  }

  get weapon() { return this.weaponDefs[this.weaponIndex]; }
  get ammoState() { return this.weapons[this.weaponIndex]; }

  screenToWorld(input, camera, canvas, zoom = AIR_CAMERA_ZOOM) {
    return {
      x: camera.x + input.mouse.x / zoom,
      y: camera.y + input.mouse.y / zoom,
    };
  }

  update(dt, input, map, camera, canvas = null, zoom = AIR_CAMERA_ZOOM) {
    if (!this.alive) return;

    // En cubierta: esperar W para despegar
    if (!this.airborne) {
      this.x = this.deckX;
      this.y = this.deckY;
      this.currentSpeed = 0;
      this.speed = 0;
      if (input.isDown('KeyW') || input.isDown('ArrowUp')) {
        this.airborne = true;
        this.currentSpeed = this.maxSpeed;
        this.speed = this.maxSpeed;
      }
      if (this.muzzleFlash > 0) this.muzzleFlash -= dt;
      return;
    }

    let worldMouseX;
    let worldMouseY;
    if (canvas) {
      const w = this.screenToWorld(input, camera, canvas, zoom);
      worldMouseX = w.x;
      worldMouseY = w.y;
    } else {
      worldMouseX = input.mouse.x + camera.x;
      worldMouseY = input.mouse.y + camera.y;
    }

    // Morro hacia el mouse (apuntar / disparar)
    this.angle = Math.atan2(worldMouseY - this.y, worldMouseX - this.x);

    // Movimiento libre en todas las direcciones (WASD)
    let dx = 0;
    let dy = 0;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) dy -= 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) dy += 1;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) dx -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
      this.x += dx * this.maxSpeed * dt;
      this.y += dy * this.maxSpeed * dt;
      this.currentSpeed = this.maxSpeed;
    } else {
      // Crucero suave hacia donde apunta el morro
      this.x += Math.cos(this.angle) * this.maxSpeed * 0.28 * dt;
      this.y += Math.sin(this.angle) * this.maxSpeed * 0.28 * dt;
      this.currentSpeed = this.maxSpeed * 0.28;
    }
    this.speed = this.currentSpeed;

    const maxX = map[0].length * TILE_SIZE - 20;
    const maxY = map.length * TILE_SIZE - 20;
    this.x = clamp(this.x, 20, maxX);
    this.y = clamp(this.y, 20, maxY);

    if (input.isDown('Digit1')) this.switchWeapon(0);
    if (input.isDown('Digit2')) this.switchWeapon(1);
    if (input.isDown('KeyR') && !this.reloading) this.startReload();
    if (this.reloading && performance.now() - this.reloadStart >= this.weapon.reloadTime) {
      this.finishReload();
    }
    if (this.bombCooldown > 0) this.bombCooldown -= dt;
    if (this.muzzleFlash > 0) this.muzzleFlash -= dt;
  }

  switchWeapon(index) {
    if (index >= 0 && index < this.weaponDefs.length && index !== this.weaponIndex) {
      this.weaponIndex = index;
      this.reloading = false;
    }
  }

  canFire(now) {
    if (!this.airborne) return false;
    if (this.reloading) return false;
    if (this.ammoState.clip <= 0) { this.startReload(); return false; }
    return now - this.lastFire >= this.weapon.fireRate;
  }

  fire(now) {
    this.lastFire = now;
    this.muzzleFlash = 0.08;
    this.ammoState.clip--;
    const spread = (Math.random() - 0.5) * (this.weapon.spread + this.weatherSpread) * 2;
    return {
      x: this.x + Math.cos(this.angle) * 22,
      y: this.y + Math.sin(this.angle) * 22,
      angle: this.angle + spread,
      damage: this.weapon.damage,
      speed: this.weapon.bulletSpeed,
      explosive: !!this.weapon.antiShip,
      radius: this.weapon.antiShip ? 40 : 0,
      owner: 'player',
      homing: !!this.weapon.homing,
      antiShip: !!this.weapon.antiShip,
      life: this.weapon.homing ? 2.4 : 1.4,
    };
  }

  canDropBomb() {
    return this.airborne && this.bombs > 0 && this.bombCooldown <= 0;
  }

  dropBomb() {
    this.bombs--;
    this.bombCooldown = BOMB_COOLDOWN;
    return {
      x: this.x,
      y: this.y,
      vx: Math.cos(this.angle) * 40,
      vy: Math.sin(this.angle) * 40,
      timer: 0.55,
      damage: BOMB_DAMAGE,
      radius: BOMB_RADIUS,
      alive: true,
    };
  }

  startReload() {
    const ammo = this.ammoState;
    if (ammo.clip >= this.weapon.clipSize || ammo.reserve <= 0) return;
    this.reloading = true;
    this.reloadStart = performance.now();
  }

  finishReload() {
    const ammo = this.ammoState;
    const toLoad = Math.min(this.weapon.clipSize - ammo.clip, ammo.reserve);
    ammo.clip += toLoad;
    ammo.reserve -= toLoad;
    this.reloading = false;
  }

  isOutOfAmmo() {
    return this.ammoState.clip <= 0 && this.ammoState.reserve <= 0 && this.bombs <= 0;
  }

  getAmmoPackSize() {
    return this.weaponDefs[this.weaponIndex].reserve;
  }

  purchaseAmmoPack() {
    const pack = this.getAmmoPackSize();
    this.ammoState.reserve += pack;
    this.bombs = Math.min(this.baseBombs + 4, this.bombs + 2);
    this.reloading = false;
    return pack;
  }

  takeDamage(amount) {
    let dmg = amount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, dmg * 0.5);
      this.armor -= absorbed;
      dmg -= absorbed;
    }
    this.health -= dmg;
    if (this.health <= 0) {
      this.health = 0;
      this.alive = false;
    }
  }

  draw(ctx) {
    if (!this.alive) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    drawAircraftSprite(ctx, this.aircraftId, this.angle, this.muzzleFlash);
    if (!this.airborne) {
      ctx.fillStyle = 'rgba(241,196,15,0.95)';
      ctx.font = 'bold 12px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Mantené W — DESPEGAR', 0, -28);
    }
    ctx.restore();
  }
}

export class AirEnemy {
  constructor(x, y, type = 'harrier') {
    this.type = type;
    this.x = x;
    this.y = y;
    this.alive = true;
    this.angle = Math.random() * Math.PI * 2;
    this.muzzleFlash = 0;
    this.shootCooldown = 0.4 + Math.random() * 0.6;
    this.turn = (Math.random() - 0.5) * 0.8;
    this.isGround = false;

    if (type === 'harrier') {
      this.health = 48;
      this.maxHealth = 48;
      this.speed = 185;
      this.damage = 8;
      this.radius = 16;
      this.isShip = false;
    } else if (type === 'harrier_ace') {
      this.health = 160;
      this.maxHealth = 160;
      this.speed = 210;
      this.damage = 11;
      this.radius = 18;
      this.isShip = false;
      this.isBoss = true;
    } else if (type === 'ship') {
      this.health = 140;
      this.maxHealth = 140;
      this.speed = 28;
      this.damage = 18;
      this.radius = 28;
      this.isShip = true;
    } else if (type === 'destroyer') {
      this.health = 380;
      this.maxHealth = 380;
      this.speed = 22;
      this.damage = 22;
      this.radius = 34;
      this.isShip = true;
      this.isBoss = true;
    } else if (type === 'carrier') {
      this.health = 520;
      this.maxHealth = 520;
      this.speed = 16;
      this.damage = 26;
      this.radius = 42;
      this.isShip = true;
      this.isBoss = true;
    } else if (type === 'aa_post') {
      this.health = 70;
      this.maxHealth = 70;
      this.speed = 0;
      this.damage = 8;
      this.radius = 18;
      this.isShip = false;
      this.isGround = true;
    }
  }

  getHitRadius() { return this.radius; }

  update(dt, player, map, bullets) {
    if (!this.alive || !player?.alive) return;
    if (this.muzzleFlash > 0) this.muzzleFlash -= dt;
    // No disparar al piloto si aún está en cubierta
    if (!player.airborne && this.isGround) return;

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const desired = Math.atan2(dy, dx);

    if (this.isGround) {
      this.angle += ((desired - this.angle + Math.PI * 3) % (Math.PI * 2) - Math.PI) * 3.5 * dt;
    } else if (this.isShip) {
      this.angle += ((desired - this.angle + Math.PI * 3) % (Math.PI * 2) - Math.PI) * 0.4 * dt;
      this.x += Math.cos(this.angle) * this.speed * dt;
      this.y += Math.sin(this.angle) * this.speed * dt;
    } else {
      this.angle += ((desired - this.angle + Math.PI * 3) % (Math.PI * 2) - Math.PI) * 2.2 * dt;
      this.angle += this.turn * dt;
      const cruise = dist > 220 ? 1 : dist < 120 ? -0.35 : 0.55;
      this.x += Math.cos(this.angle) * this.speed * cruise * dt;
      this.y += Math.sin(this.angle) * this.speed * cruise * dt;
    }

    if (!this.isGround) {
      const maxX = map[0].length * TILE_SIZE - 30;
      const maxY = map.length * TILE_SIZE - 30;
      this.x = clamp(this.x, 30, maxX);
      this.y = clamp(this.y, 30, maxY);
    }

    this.shootCooldown -= dt;
    const range = this.isGround ? 400 : this.isShip ? 460 : 380;
    if (this.shootCooldown <= 0 && dist < range && player.airborne) {
      this.shootCooldown = this.isGround
        ? 1.35 + Math.random() * 0.7
        : this.isShip ? 1.5 + Math.random() : 0.95 + Math.random() * 0.55;
      this.muzzleFlash = 0.1;
      bullets.push({
        x: this.x + Math.cos(this.angle) * (this.radius - 2),
        y: this.y + Math.sin(this.angle) * (this.radius - 2),
        angle: this.angle + (Math.random() - 0.5) * (this.isGround ? 0.08 : this.isShip ? 0.12 : 0.06),
        damage: this.damage,
        speed: this.isGround ? 380 : this.isShip ? 320 : 500,
        explosive: this.isShip,
        radius: this.isShip ? 28 : 0,
        owner: 'enemy',
        life: 1.7,
        alive: true,
        vx: 0,
        vy: 0,
      });
    }
  }

  takeDamage(amount) {
    this.health -= amount;
    if (this.health <= 0) {
      this.health = 0;
      this.alive = false;
    }
  }

  draw(ctx) {
    if (!this.alive) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.isGround) {
      drawGroundAaPost(ctx, this.angle, this.health / this.maxHealth, this.muzzleFlash);
    } else if (this.isShip) {
      drawShipTarget(ctx, this.angle, this.type, this.health / this.maxHealth);
    } else {
      drawHarrier(ctx, this.angle, this.muzzleFlash);
      if (this.isBoss) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(-20, -28, 40, 5);
        ctx.fillStyle = '#e74c3c';
        ctx.fillRect(-20, -28, 40 * (this.health / this.maxHealth), 5);
      }
    }
    ctx.restore();
  }
}

export class AirBomb {
  constructor(data) {
    Object.assign(this, data);
  }

  update(dt) {
    this.timer -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.98;
    this.vy *= 0.98;
    if (this.timer <= 0) this.alive = false;
    return this.timer <= 0;
  }
}

function spawnNearPlayer(playerX, playerY, mapW, mapH, minDist = 280, maxDist = 520) {
  const ang = Math.random() * Math.PI * 2;
  const dist = minDist + Math.random() * (maxDist - minDist);
  return {
    x: clamp(playerX + Math.cos(ang) * dist, 40, mapW - 40),
    y: clamp(playerY + Math.sin(ang) * dist, 40, mapH - 40),
  };
}

export function spawnAirWaveEnemies(level, waveIndex, map, player = null, countMult = 1) {
  const wave = level.waves[waveIndex];
  if (!wave) return [];
  const list = [];
  const w = map[0].length * TILE_SIZE;
  const h = map.length * TILE_SIZE;
  const px = player?.x ?? w * 0.5;
  const py = player?.y ?? h * 0.5;

  for (const group of wave.enemies) {
    const count = Math.max(1, Math.round(group.count * countMult));
    for (let i = 0; i < count; i++) {
      let x; let y;
      if (group.type === 'ship' || group.type === 'destroyer' || group.type === 'carrier') {
        x = 100 + Math.random() * (w - 200);
        y = 80 + Math.random() * (h * 0.4);
      } else if (i < 2 || waveIndex === 0) {
        // Primeros enemigos cerca del jugador para que se vean al toque
        const p = spawnNearPlayer(px, py, w, h, 240, 480);
        x = p.x;
        y = p.y;
      } else {
        const edge = Math.floor(Math.random() * 4);
        if (edge === 0) { x = Math.random() * w; y = 50; }
        else if (edge === 1) { x = w - 50; y = Math.random() * h; }
        else if (edge === 2) { x = Math.random() * w; y = h - 50; }
        else { x = 50; y = Math.random() * h; }
      }
      list.push(new AirEnemy(x, y, group.type));
    }
  }
  return list;
}

/** Patrulla inicial para que el cielo no esté vacío al despegar. */
export function spawnAirOpeningPatrol(map, player, count = 1) {
  const w = map[0].length * TILE_SIZE;
  const h = map.length * TILE_SIZE;
  const list = [];
  const n = Math.max(0, count | 0);
  for (let i = 0; i < n; i++) {
    const p = spawnNearPlayer(player.x, player.y, w, h, 340, 520);
    list.push(new AirEnemy(p.x, p.y, 'harrier'));
  }
  return list;
}

/** Puestos AA británicos en islas (tierra). */
export function spawnGroundAaPosts(map, count = 4) {
  const spots = [];
  for (let row = 0; row < map.length; row++) {
    for (let col = 0; col < map[0].length; col++) {
      const t = map[row][col];
      if (t === 0 || t === 5) { // grass / sand
        spots.push({
          x: col * TILE_SIZE + TILE_SIZE / 2,
          y: row * TILE_SIZE + TILE_SIZE / 2,
        });
      }
    }
  }
  if (!spots.length) return [];
  const list = [];
  const used = new Set();
  const n = Math.min(count, spots.length);
  let guard = 0;
  while (list.length < n && guard < spots.length * 4) {
    guard++;
    const i = (Math.random() * spots.length) | 0;
    if (used.has(i)) continue;
    used.add(i);
    const s = spots[i];
    // Evitar amontonar puestos
    if (list.some((e) => Math.hypot(e.x - s.x, e.y - s.y) < 90)) continue;
    list.push(new AirEnemy(s.x, s.y, 'aa_post'));
  }
  return list;
}

export function countAliveGroundPosts(enemies) {
  return enemies.filter((e) => e.alive && e.isGround).length;
}

export function countAliveAirCombat(enemies) {
  return enemies.filter((e) => e.alive && !e.isGround).length;
}

export function spawnAirBoss(level, map, player = null) {
  const w = map[0].length * TILE_SIZE;
  const h = map.length * TILE_SIZE;
  const boss = level.boss;
  let x = w * 0.5;
  let y = 140;
  if (player && !boss.type.includes('ship') && boss.type !== 'destroyer' && boss.type !== 'carrier') {
    const p = spawnNearPlayer(player.x, player.y, w, h, 350, 500);
    x = p.x;
    y = p.y;
  }
  const enemy = new AirEnemy(x, y, boss.type);
  enemy.health = boss.health;
  enemy.maxHealth = boss.health;
  enemy.isBoss = true;
  enemy.name = boss.name;
  return enemy;
}

export function isNearHomeCarrier(player, carrier, radius = CARRIER_RETURN_RADIUS) {
  if (!player?.alive || !carrier) return false;
  return Math.hypot(player.x - carrier.x, player.y - carrier.y) <= radius;
}

export { AIR_LEVELS, getAirMissionObjectives, BOMB_DAMAGE, BOMB_RADIUS, CARRIER_RETURN_RADIUS };
