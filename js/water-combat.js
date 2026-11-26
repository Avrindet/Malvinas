/**
 * Combate naval top-down — buque argentino vs patrullas / escoltas.
 */
import { TILE_SIZE } from './constants.js';
import {
  WATER_LEVELS, getWaterMissionObjectives, PORT_RETURN_RADIUS,
} from './water-levels.js';

const TORPEDO_DAMAGE = 130;
const TORPEDO_RADIUS = 55;
const TORPEDO_COOLDOWN = 1.35;

export const WATER_CAMERA_ZOOM = 0.78;

const PLAYER_WEAPONS = [
  {
    name: 'Cañón 4.5"',
    damage: 14,
    fireRate: 180,
    bulletSpeed: 520,
    spread: 0.04,
    clipSize: 40,
    reserve: 160,
    reloadTime: 1600,
  },
  {
    name: 'Cañón pesado',
    damage: 38,
    fireRate: 700,
    bulletSpeed: 440,
    spread: 0.02,
    clipSize: 8,
    reserve: 24,
    reloadTime: 2200,
    explosive: true,
  },
];

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function isWaterTile(map, x, y) {
  const col = Math.floor(x / TILE_SIZE);
  const row = Math.floor(y / TILE_SIZE);
  if (row < 0 || col < 0 || row >= map.length || col >= map[0].length) return false;
  return map[row][col] === 2;
}

/** Puerto amigo al sur del mapa. */
export function getHomePortPose(level) {
  const w = (level.mapW || 68) * TILE_SIZE;
  const h = (level.mapH || 52) * TILE_SIZE;
  return {
    x: w * 0.5,
    y: h * 0.9,
    angle: -Math.PI / 2,
    name: 'Puerto argentino',
  };
}

export function getPortLaunchPoint(level) {
  const p = getHomePortPose(level);
  return {
    x: p.x,
    y: p.y - 40,
    angle: p.angle,
  };
}

export function createWaterMap(level) {
  const w = level.mapW || 68;
  const h = level.mapH || 52;
  const map = Array.from({ length: h }, () => Array(w).fill(2));

  const islands = level.islands || [
    { cx: Math.floor(w * 0.2), cy: Math.floor(h * 0.28), r: 5 },
    { cx: Math.floor(w * 0.48), cy: Math.floor(h * 0.2), r: 4 },
    { cx: Math.floor(w * 0.75), cy: Math.floor(h * 0.3), r: 6 },
    { cx: Math.floor(w * 0.32), cy: Math.floor(h * 0.5), r: 4 },
    { cx: Math.floor(w * 0.62), cy: Math.floor(h * 0.55), r: 5 },
    { cx: Math.floor(w * 0.15), cy: Math.floor(h * 0.68), r: 3 },
    { cx: Math.floor(w * 0.85), cy: Math.floor(h * 0.48), r: 4 },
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

  // Muelle / costa de puerto (sur)
  const portCx = Math.floor(w * 0.5);
  const portCy = h - 3;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const x = portCx + dx;
      const y = portCy + dy;
      if (y >= 0 && y < h && x >= 0 && x < w) {
        map[y][x] = Math.abs(dx) > 4 ? 5 : 0;
      }
    }
  }

  return map;
}

export function drawFriendlyPort(ctx, angle) {
  ctx.save();
  ctx.rotate(angle + Math.PI / 2);
  // Muelle
  ctx.fillStyle = '#5a4a3a';
  ctx.fillRect(-48, -10, 96, 28);
  ctx.fillStyle = '#3d3428';
  ctx.fillRect(-52, 14, 104, 10);
  // Edificio
  ctx.fillStyle = '#4a5a62';
  ctx.fillRect(-22, -36, 44, 28);
  ctx.fillStyle = '#2c3e50';
  ctx.fillRect(-10, -48, 20, 14);
  // Bandera
  ctx.fillStyle = '#74b9ff';
  ctx.fillRect(18, -52, 14, 3);
  ctx.fillStyle = '#fff';
  ctx.fillRect(18, -49, 14, 3);
  ctx.fillStyle = '#74b9ff';
  ctx.fillRect(18, -46, 14, 3);
  ctx.restore();
}

function drawPlayerShip(ctx, hullAngle, turretAngle, muzzleFlash, healthRatio) {
  ctx.save();
  ctx.rotate(hullAngle);
  const w = 52;
  const h = 18;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(2, 6, w * 0.4, h * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  // Casco argentino
  ctx.fillStyle = '#4a6741';
  ctx.strokeStyle = '#2c3e2d';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 4, -h / 2);
  ctx.lineTo(-w / 2, -h / 2.2);
  ctx.lineTo(-w / 2, h / 2.2);
  ctx.lineTo(w / 4, h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5c7a52';
  ctx.fillRect(-w * 0.28, -h * 0.28, w * 0.45, h * 0.56);
  // Puente
  ctx.fillStyle = '#3d4a3a';
  ctx.fillRect(-8, -h * 0.55, 16, h * 0.4);
  // Escarapela
  ctx.fillStyle = '#74b9ff';
  ctx.beginPath();
  ctx.arc(-4, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Torreta independiente
  ctx.save();
  ctx.rotate(turretAngle);
  ctx.fillStyle = '#2c3e2d';
  ctx.fillRect(0, -3, 22, 6);
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  if (muzzleFlash > 0) {
    ctx.fillStyle = `rgba(255,200,80,${muzzleFlash * 8})`;
    ctx.beginPath();
    ctx.arc(24, 0, 5 + muzzleFlash * 20, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(-20, -28, 40, 4);
  ctx.fillStyle = healthRatio > 0.4 ? '#2ecc71' : '#e74c3c';
  ctx.fillRect(-20, -28, 40 * clamp(healthRatio, 0, 1), 4);
}

function drawEnemyShip(ctx, angle, type, healthRatio) {
  ctx.save();
  ctx.rotate(angle);
  let w = 40;
  let h = 14;
  let color = '#5c6a72';
  if (type === 'patrol_boat') {
    w = 28;
    h = 10;
    color = '#6a7880';
  } else if (type === 'frigate') {
    w = 48;
    h = 16;
    color = '#4a5560';
  } else if (type === 'destroyer') {
    w = 58;
    h = 18;
    color = '#3d4852';
  } else if (type === 'capital') {
    w = 78;
    h = 24;
    color = '#2c3540';
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(2, 5, w * 0.38, h * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#1e252c';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 4, -h / 2);
  ctx.lineTo(-w / 2, -h / 2.3);
  ctx.lineTo(-w / 2, h / 2.3);
  ctx.lineTo(w / 4, h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2a323a';
  ctx.fillRect(-w * 0.1, -h * 0.7, w * 0.22, h * 0.55);
  // Bandera UK simplificada
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(w * 0.15, -h - 6, 10, 3);
  ctx.fillStyle = '#fff';
  ctx.fillRect(w * 0.15, -h - 3, 10, 3);
  ctx.fillStyle = '#2980b9';
  ctx.fillRect(w * 0.15, -h, 10, 3);
  ctx.restore();

  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(-18, -h - 14, 36, 4);
  ctx.fillStyle = healthRatio > 0.4 ? '#2ecc71' : '#e74c3c';
  ctx.fillRect(-18, -h - 14, 36 * clamp(healthRatio, 0, 1), 4);
}

export class WaterCaptain {
  constructor(x, y, launchAngle = -Math.PI / 2) {
    this.isShip = true;
    this.isWaterCraft = true;
    this.shipName = 'ARA Guerrico';
    this.x = x;
    this.y = y;
    this.hullAngle = launchAngle;
    this.angle = launchAngle; // torreta
    this.baseMaxHealth = 160;
    this.maxHealth = 160;
    this.health = 160;
    this.armor = 15;
    this.maxSpeed = 145;
    this.alive = true;
    this.castOff = false;
    this.weaponIndex = 0;
    this.weaponDefs = PLAYER_WEAPONS.map((w) => ({ ...w }));
    this.weapons = PLAYER_WEAPONS.map((w) => ({ clip: w.clipSize, reserve: w.reserve }));
    this.baseWeapons = PLAYER_WEAPONS.map((w) => ({ ...w }));
    this.lastFire = 0;
    this.reloading = false;
    this.reloadStart = 0;
    this.torpedoes = 6;
    this.baseTorpedoes = 6;
    this.torpedoCooldown = 0;
    this.muzzleFlash = 0;
    this.weatherSpread = 0;
    this.grenades = 0;
    this.inTrench = false;
  }

  get weapon() { return this.weaponDefs[this.weaponIndex]; }
  get ammoState() { return this.weapons[this.weaponIndex]; }

  screenToWorld(input, camera, zoom = WATER_CAMERA_ZOOM) {
    return {
      x: camera.x + input.mouse.x / zoom,
      y: camera.y + input.mouse.y / zoom,
    };
  }

  update(dt, input, map, camera, zoom = WATER_CAMERA_ZOOM) {
    if (!this.alive) return;

    const world = this.screenToWorld(input, camera, zoom);
    this.angle = Math.atan2(world.y - this.y, world.x - this.x);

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
      const nx = this.x + dx * this.maxSpeed * dt;
      const ny = this.y + dy * this.maxSpeed * dt;
      if (isWaterTile(map, nx, this.y)) this.x = nx;
      if (isWaterTile(map, this.x, ny)) this.y = ny;
      this.hullAngle = Math.atan2(dy, dx);
      this.castOff = true;
    }

    const maxX = map[0].length * TILE_SIZE - 28;
    const maxY = map.length * TILE_SIZE - 28;
    this.x = clamp(this.x, 28, maxX);
    this.y = clamp(this.y, 28, maxY);

    if (input.isDown('Digit1')) this.switchWeapon(0);
    if (input.isDown('Digit2')) this.switchWeapon(1);
    if (input.isDown('KeyR') && !this.reloading) this.startReload();
    if (this.reloading && performance.now() - this.reloadStart >= this.weapon.reloadTime) {
      this.finishReload();
    }
    if (this.torpedoCooldown > 0) this.torpedoCooldown -= dt;
    if (this.muzzleFlash > 0) this.muzzleFlash -= dt;
  }

  switchWeapon(index) {
    if (index >= 0 && index < this.weaponDefs.length && index !== this.weaponIndex) {
      this.weaponIndex = index;
      this.reloading = false;
    }
  }

  canFire(now) {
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
      x: this.x + Math.cos(this.angle) * 26,
      y: this.y + Math.sin(this.angle) * 26,
      angle: this.angle + spread,
      damage: this.weapon.damage,
      speed: this.weapon.bulletSpeed,
      explosive: !!this.weapon.explosive,
      radius: this.weapon.explosive ? 36 : 0,
      owner: 'player',
      life: 1.5,
    };
  }

  canLaunchTorpedo() {
    return this.torpedoes > 0 && this.torpedoCooldown <= 0;
  }

  launchTorpedo() {
    this.torpedoes--;
    this.torpedoCooldown = TORPEDO_COOLDOWN;
    const ang = this.angle;
    return {
      x: this.x + Math.cos(ang) * 20,
      y: this.y + Math.sin(ang) * 20,
      vx: Math.cos(ang) * 220,
      vy: Math.sin(ang) * 220,
      timer: 1.8,
      damage: TORPEDO_DAMAGE,
      radius: TORPEDO_RADIUS,
      alive: true,
      trail: [],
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
    return this.ammoState.clip <= 0 && this.ammoState.reserve <= 0 && this.torpedoes <= 0;
  }

  getAmmoPackSize() {
    return this.weaponDefs[this.weaponIndex].reserve;
  }

  purchaseAmmoPack() {
    const pack = this.getAmmoPackSize();
    this.ammoState.reserve += pack;
    this.torpedoes = Math.min(this.baseTorpedoes + 4, this.torpedoes + 2);
    this.reloading = false;
    return pack;
  }

  takeDamage(amount) {
    let dmg = amount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, dmg * 0.45);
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
    drawPlayerShip(ctx, this.hullAngle, this.angle, this.muzzleFlash, this.health / this.maxHealth);
    if (!this.castOff) {
      ctx.fillStyle = 'rgba(241,196,15,0.95)';
      ctx.font = 'bold 12px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WASD — ZARPAR', 0, -42);
    }
    ctx.restore();
  }
}

export class WaterEnemy {
  constructor(x, y, type = 'patrol_boat') {
    this.type = type;
    this.x = x;
    this.y = y;
    this.alive = true;
    this.angle = Math.random() * Math.PI * 2;
    this.muzzleFlash = 0;
    this.shootCooldown = 0.5 + Math.random() * 0.8;
    this.isShip = true;

    if (type === 'patrol_boat') {
      this.health = 42;
      this.maxHealth = 42;
      this.speed = 95;
      this.damage = 7;
      this.radius = 16;
    } else if (type === 'frigate') {
      this.health = 160;
      this.maxHealth = 160;
      this.speed = 55;
      this.damage = 14;
      this.radius = 26;
    } else if (type === 'destroyer') {
      this.health = 340;
      this.maxHealth = 340;
      this.speed = 42;
      this.damage = 20;
      this.radius = 32;
      this.isBoss = true;
    } else if (type === 'capital') {
      this.health = 520;
      this.maxHealth = 520;
      this.speed = 28;
      this.damage = 26;
      this.radius = 40;
      this.isBoss = true;
    }
  }

  getHitRadius() { return this.radius; }

  update(dt, player, map, bullets) {
    if (!this.alive || !player?.alive) return;
    if (this.muzzleFlash > 0) this.muzzleFlash -= dt;

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const desired = Math.atan2(dy, dx);

    this.angle += ((desired - this.angle + Math.PI * 3) % (Math.PI * 2) - Math.PI) * 1.1 * dt;

    const cruise = dist > 280 ? 1 : dist < 140 ? -0.25 : 0.55;
    const nx = this.x + Math.cos(this.angle) * this.speed * cruise * dt;
    const ny = this.y + Math.sin(this.angle) * this.speed * cruise * dt;
    if (isWaterTile(map, nx, this.y)) this.x = nx;
    if (isWaterTile(map, this.x, ny)) this.y = ny;

    const maxX = map[0].length * TILE_SIZE - 30;
    const maxY = map.length * TILE_SIZE - 30;
    this.x = clamp(this.x, 30, maxX);
    this.y = clamp(this.y, 30, maxY);

    this.shootCooldown -= dt;
    const range = this.type === 'patrol_boat' ? 340 : 460;
    if (this.shootCooldown <= 0 && dist < range) {
      this.shootCooldown = this.type === 'patrol_boat'
        ? 0.9 + Math.random() * 0.5
        : 1.2 + Math.random() * 0.7;
      this.muzzleFlash = 0.1;
      const explosive = this.type !== 'patrol_boat';
      bullets.push({
        x: this.x + Math.cos(this.angle) * (this.radius - 2),
        y: this.y + Math.sin(this.angle) * (this.radius - 2),
        angle: this.angle + (Math.random() - 0.5) * 0.1,
        damage: this.damage,
        speed: explosive ? 300 : 380,
        explosive,
        radius: explosive ? 26 : 0,
        owner: 'enemy',
        life: 1.6,
        alive: true,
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
    drawEnemyShip(ctx, this.angle, this.type, this.health / this.maxHealth);
    if (this.isBoss) {
      ctx.fillStyle = 'rgba(231,76,60,0.85)';
      ctx.font = 'bold 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.name || 'JEFE', 0, -42);
    }
    ctx.restore();
  }
}

export class WaterTorpedo {
  constructor(data) {
    Object.assign(this, data);
  }

  update(dt) {
    this.timer -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.trail.push({ x: this.x, y: this.y, life: 0.35 });
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].life -= dt;
      if (this.trail[i].life <= 0) this.trail.splice(i, 1);
    }
    if (this.timer <= 0) this.alive = false;
    return this.timer <= 0;
  }

  draw(ctx) {
    for (const t of this.trail) {
      ctx.fillStyle = `rgba(180,220,255,${t.life})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(Math.atan2(this.vy, this.vx));
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(-8, -2.5, 16, 5);
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(6, -2.5, 4, 5);
    ctx.restore();
  }
}

function spawnNearPlayer(playerX, playerY, mapW, mapH, minDist = 260, maxDist = 480) {
  const ang = Math.random() * Math.PI * 2;
  const dist = minDist + Math.random() * (maxDist - minDist);
  return {
    x: clamp(playerX + Math.cos(ang) * dist, 50, mapW - 50),
    y: clamp(playerY + Math.sin(ang) * dist, 50, mapH - 50),
  };
}

export function spawnWaterWaveEnemies(level, waveIndex, map, player = null, countMult = 1) {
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
      let x;
      let y;
      if (i < 2 || waveIndex === 0) {
        const p = spawnNearPlayer(px, py, w, h, 220, 420);
        x = p.x;
        y = p.y;
      } else {
        const edge = Math.floor(Math.random() * 4);
        if (edge === 0) { x = Math.random() * w; y = 60; }
        else if (edge === 1) { x = w - 60; y = Math.random() * h * 0.7; }
        else if (edge === 2) { x = Math.random() * w; y = h * 0.35; }
        else { x = 60; y = Math.random() * h * 0.7; }
      }
      // Empujar a agua si cayó en isla
      if (!isWaterTile(map, x, y)) {
        const p = spawnNearPlayer(px, py, w, h, 200, 400);
        x = p.x;
        y = p.y;
      }
      list.push(new WaterEnemy(x, y, group.type));
    }
  }
  return list;
}

export function spawnWaterOpeningPatrol(map, player, count = 1) {
  const w = map[0].length * TILE_SIZE;
  const h = map.length * TILE_SIZE;
  const list = [];
  const n = Math.max(0, count | 0);
  for (let i = 0; i < n; i++) {
    const p = spawnNearPlayer(player.x, player.y, w, h, 300, 460);
    list.push(new WaterEnemy(p.x, p.y, 'patrol_boat'));
  }
  return list;
}

export function spawnWaterBoss(level, map, player = null) {
  const w = map[0].length * TILE_SIZE;
  const h = map.length * TILE_SIZE;
  const boss = level.boss;
  let x = w * 0.5;
  let y = 120;
  if (player) {
    const p = spawnNearPlayer(player.x, player.y, w, h, 340, 480);
    x = p.x;
    y = Math.min(p.y, h * 0.45);
  }
  const enemy = new WaterEnemy(x, y, boss.type);
  enemy.health = boss.health;
  enemy.maxHealth = boss.health;
  enemy.isBoss = true;
  enemy.name = boss.name;
  return enemy;
}

export function countAliveWaterCombat(enemies) {
  return enemies.filter((e) => e.alive).length;
}

export function isNearHomePort(player, port, radius = PORT_RETURN_RADIUS) {
  if (!player?.alive || !port) return false;
  return Math.hypot(player.x - port.x, player.y - port.y) <= radius;
}

export {
  WATER_LEVELS,
  getWaterMissionObjectives,
  TORPEDO_DAMAGE,
  TORPEDO_RADIUS,
  PORT_RETURN_RADIUS,
};
