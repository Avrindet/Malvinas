import { TILE_SIZE, TILE, PLAYER_RADIUS, GRENADE_RADIUS, GRENADE_DAMAGE, BOSS_CONFIGS,
  RECAPTURE_RANGE, RECAPTURE_TIME,
  MORTAR_PLACE_RANGE, MORTAR_MIN_DIST_PLAYER, MORTAR_FIRE_RANGE,
  MORTAR_BLAST_RADIUS, MORTAR_DAMAGE,
} from './constants.js';
import {
  LEVELS, collectSpawnPoints, findNearestFreePoint, pickRandomSpawnPoint,
  tileCenter, getMissionObjectives, checkCollision, getTileAt,
} from './levels.js';
import { Player, Ally, Bullet, createEnemy, drawExplosion } from './entities.js';
import {
  Grenade, Mine, PowerUp, POWERUP_TYPES, spawnMinesOnMap,
  MortarEmplacement, MortarShell,
} from './combat-extras.js';
import { WeatherSystem, drawFogVision } from './weather.js';
import {
  drawMapCached, drawCrosshair, drawMinimap, drawLevelBanner, drawWarningSign,
  drawMissionBriefing, drawOutOfAmmoHint, drawWoundedHint, drawMortarPreview,
  drawTutorialHint, drawWoundedPointer, buildMapCache, buildMinimapCache,
  drawMapAmbience, drawAtmosphericVignette, drawSkyBackground, drawAtmosphereTint,
} from './renderer.js';
import { getLevelAtmosphere, isNearWater } from './atmosphere.js';
import { Input } from './input.js';
import { HUD, MenuManager } from './hud.js';
import { AudioManager } from './audio.js';
import { EffectsManager } from './effects.js';
import { TouchControls } from './touch-controls.js';
import { TutorialManager } from './tutorial.js';
import {
  createEmptyMissionStats, recordMissionVictory,
} from './campaign-stats.js';
import {
  saveMission, clearMissionSave, loadMissionSave,
} from './mission-save.js';
import {
  applyPlayerDifficulty,
  getActiveModifiers,
  loadDifficultyId,
  pickEnemyTypeWithDifficulty,
  scaleEnemyDamage,
  scaleSpawnIntervalMs,
  scaleWaveEnemyCount,
  setActiveDifficulty,
} from './difficulty.js';
import { evaluateBonusObjectives, getBonusSummary } from './bonus-objectives.js';
import { MissionTracker } from './mission-tracker.js';
import {
  AIR_LEVELS, AirPilot, AirBomb, createAirMap, spawnAirWaveEnemies,
  spawnAirBoss, spawnAirOpeningPatrol, spawnGroundAaPosts, getAirMissionObjectives, BOMB_RADIUS,
  AIR_CAMERA_ZOOM, loadSelectedAircraftId, getHomeCarrierPose, getCarrierLaunchPoint,
  drawFriendlyCarrier, countAliveAirCombat, countAliveGroundPosts,
  isNearHomeCarrier, CARRIER_RETURN_RADIUS,
} from './air-combat.js';
import {
  WATER_LEVELS, WaterCaptain, WaterTorpedo, createWaterMap, spawnWaterWaveEnemies,
  spawnWaterBoss, spawnWaterOpeningPatrol, getWaterMissionObjectives,
  WATER_CAMERA_ZOOM, getHomePortPose, getPortLaunchPoint,
  drawFriendlyPort, countAliveWaterCombat, isNearHomePort, PORT_RETURN_RADIUS,
} from './water-combat.js';
import { drawBullet } from './sprites.js';

export class Game {
  constructor(canvas, minimapCanvas) {
    this.canvas = canvas;
    this.combatMode = 'tierra';
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.minimapCanvas = minimapCanvas;
    this.minimapCtx = minimapCanvas.getContext('2d');
    this.input = new Input(canvas);
    this.touch = new TouchControls(canvas, this.input);
    this.hud = new HUD();
    this.missionTracker = new MissionTracker();
    this.audio = new AudioManager();
    this.effects = new EffectsManager();
    this.camera = { x: 0, y: 0 };

    this.state = 'menu';
    this.level = null;
    this.map = null;
    this.mapCache = null;
    this.player = null;
    this.allies = [];
    this.enemies = [];
    this.bullets = [];
    this.grenades = [];
    this.mines = [];
    this.powerups = [];
    this.explosions = [];
    this.weather = null;

    this.wave = 0;
    this.kills = 0;
    this.playerKills = 0;
    this.allyKills = 0;
    this.alliesRescued = 0;
    this.waveTimer = 0;
    this.enemiesToSpawn = 0;
    this.spawnTimer = 0;
    this.waveActive = false;
    this.allWavesDone = false;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.bossActive = false;
    this.spawnPoints = [];
    this.minimapCache = null;
    this.powerupTimer = 12;
    this.gKeyHeld = false;
    this.mKeyHeld = false;
    this.mortarMode = false;
    this.mortar = null;
    this.mortarShells = [];
    this.mortarAutoFiredOnce = false;

    this.bannerText = '';
    this.bannerTimer = 0;
    this.alerts = [];
    this.fogAlertShown = false;
    this.preWaveAlertShown = false;
    this.frameTime = 0;
    this.frameCount = 0;
    this.defeatSnapshot = null;
    this.lastTime = 0;
    this.wasReloading = false;
    this.menuRef = null;
    this.briefingTimer = 0;
    this.briefingDuration = 8;
    this.wavesReady = false;
    this.ammoShopDismissed = false;
    this.difficultyId = loadDifficultyId();
    this.modifiers = getActiveModifiers();
    this.tutorial = null;
    this.lastWaveNotified = 0;
    this.missionStats = createEmptyMissionStats();
    this.autoSaveTimer = 30;
    this._prevPlayerX = 0;
    this._prevPlayerY = 0;
    this._footstepTimer = 0;
    this._vehicleExhaustTimer = 0;
    this._spawnStuckTimer = 0;
    this._victoryHintTimer = 0;
    this.atmosphere = null;

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  ensureAudio() {
    this.audio.init();
  }

  async unlockAudio() {
    const ok = await this.audio.unlock();
    if (ok) this.startMenuMusic();
    return ok;
  }

  startMenuMusic() {
    this.audio.init();
    if (this.audio.ctx?.state === 'suspended') {
      this.audio.ctx.resume();
    }
    this.audio.startMenuMusic();
  }

  startCombatMusic() {
    this.ensureAudio();
    this.audio.startCombatWind();
    this.audio.startCombatAmbience(this.atmosphere);
  }

  openAmmoShop() {
    if (this.state !== 'playing' || !this.player?.isOutOfAmmo()) return;
    this.state = 'ammo-shop';
    this.audio.duckMusic(true);
    this.menuRef?.showAmmoShop(this.player);
  }

  closeAmmoShop() {
    this.state = 'playing';
    this.ammoShopDismissed = true;
    this.audio.duckMusic(false);
    this.menuRef?.hideAmmoShop();
  }

  completeAmmoPurchase() {
    if (!this.player) return;
    this.player.purchaseAmmoPack();
    this.ammoShopDismissed = false;
    this.state = 'playing';
    this.audio.duckMusic(false);
    this.audio.playReload();
  }

  checkAmmoShop() {
    if (!this.player?.isOutOfAmmo()) {
      this.ammoShopDismissed = false;
      return;
    }
    if (this.input.wasPressed('KeyB')) {
      this.openAmmoShop();
      return;
    }
    if (!this.ammoShopDismissed && !this.menuRef?.isAmmoShopVisible()) {
      this.openAmmoShop();
    }
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.audio.duckMusic(true);
      this.persistMissionSave();
      this.menuRef?.showPause();
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.audio.duckMusic(false);
      this.menuRef?.hidePause();
    }
  }

  pauseToMenu() {
    this.state = 'menu';
    this.audio.duckMusic(false);
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.minimapCanvas.width = 140;
    this.minimapCanvas.height = 100;
    this.input.syncCanvasScale(this.canvas);
    if (this.map) {
      this.minimapCache = buildMinimapCache(
        this.map, this.minimapCanvas.width, this.minimapCanvas.height,
      );
    }
  }

  showBanner(text, isContinue = false) {
    this.bannerText = text;
    this.bannerTimer = 3;
    if (!isContinue) {
      this.wave = 0;
      this.waveActive = false;
      this.enemiesToSpawn = 0;
      this.wavesReady = false;
    } else {
      this.waveTimer = 2.5;
      this.wavesReady = true;
      this.briefingTimer = 0;
    }
  }

  endBriefing() {
    this.briefingTimer = 0;
    if (!this.wavesReady) {
      this.waveTimer = (this.combatMode === 'aire' || this.combatMode === 'agua') ? 0.6 : 3.5;
      this.wavesReady = true;
      if (this.combatMode === 'aire' && this.player) {
        this.bannerText = `${this.level.name} — ${this.player.aircraftName || 'Aire'}`;
        this.bannerTimer = 2.2;
        this.showAlert('Mantené W para despegar del ARA 25 de Mayo', 'attack', 3.5);
        const aa = countAliveGroundPosts(this.enemies);
        if (aa > 0) {
          this.showAlert(`⚠ ${aa} puestos AA en tierra — destruilos`, 'fog', 4);
        }
      } else if (this.combatMode === 'agua' && this.player) {
        this.bannerText = `${this.level.name} — ${this.player.shipName || 'Naval'}`;
        this.bannerTimer = 2.2;
        this.showAlert('WASD navegar · Mouse apuntar · G torpedos', 'attack', 3.5);
        if (!this.waterPatrolSpawned) {
          this.waterPatrolSpawned = true;
          const n = this.level.openingPatrol ?? 1;
          this.enemies.push(...spawnWaterOpeningPatrol(this.map, this.player, n));
          if (n > 0) this.showAlert('Contacto — lanchas enemigas en zona', 'attack', 2.5);
        }
      }
    }
  }

  setCombatUiMode(mode) {
    document.body.classList.remove('combat-tierra', 'combat-aire', 'combat-agua');
    document.body.classList.add(`combat-${mode}`);
    this.restoreLandControlsBox();
    this.touch?.setCombatMode?.(mode);
  }

  dismissBriefingInput() {
    return this.input.wasPressed('Space') || this.input.wasPressed('Enter')
      || this.input.wasPressed('Escape') || this.input.mouse.justPressed;
  }

  startLevel(levelId, restore = null, frontId = 'tierra') {
    this.combatMode = frontId === 'aire' ? 'aire' : frontId === 'agua' ? 'agua' : 'tierra';
    this.setCombatUiMode(this.combatMode);
    if (this.combatMode === 'aire') {
      this.startAirLevel(levelId, restore);
      return;
    }
    if (this.combatMode === 'agua') {
      this.startWaterLevel(levelId, restore);
      return;
    }

    const difficultyId = restore?.difficultyId ?? loadDifficultyId();
    setActiveDifficulty(difficultyId);
    this.difficultyId = difficultyId;
    this.modifiers = getActiveModifiers();

    this.level = LEVELS[levelId];
    this.map = this.level.generate();
    const requestedStart = tileCenter(this.level.playerStart.x, this.level.playerStart.y);
    const start = findNearestFreePoint(this.map, requestedStart.x, requestedStart.y, PLAYER_RADIUS);
    this.player = new Player(start.x, start.y);
    const reachablePositions = collectSpawnPoints(this.map, start.x, start.y);
    const nearestReachable = (requested, radius) => reachablePositions.reduce(
      (best, point) => {
        const distance = Math.hypot(point.x - requested.x, point.y - requested.y);
        return distance < best.distance ? { point, distance } : best;
      },
      { point: findNearestFreePoint(this.map, requested.x, requested.y, radius), distance: Infinity },
    ).point;
    this.allies = this.level.allies.map((a, i) => {
      const requestedPosition = tileCenter(a.x, a.y);
      const pos = nearestReachable(requestedPosition, 12);
      const isMortarOperator = this.level.mortarOperator === i;
      return new Ally(pos.x, pos.y, i, { isMortarOperator });
    });
    this.enemies = [];
    this.bullets = [];
    this.grenades = [];
    this.explosions = [];
    this.mines = spawnMinesOnMap(this.map);
    this.powerups = [];
    this.powerupTimer = 10;
    this.weather = new WeatherSystem(this.level.weather || 'clear');
    this.kills = 0;
    this.playerKills = 0;
    this.allyKills = 0;
    this.alliesRescued = 0;
    this.missionStats = createEmptyMissionStats();
    this.spawnTimer = 0;
    this.allWavesDone = false;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.bossActive = false;
    this.gKeyHeld = false;
    this.mKeyHeld = false;
    this.mortarMode = false;
    this.mortar = null;
    this.mortarShells = [];
    this.mortarAutoFiredOnce = false;
    this.alerts = [];
    this.fogAlertShown = false;
    this.preWaveAlertShown = false;
    this.effects = new EffectsManager();
    this.briefingTimer = this.briefingDuration;
    this.wavesReady = false;
    this.ammoShopDismissed = false;
    this.tutorial = new TutorialManager(levelId, false, 'tierra');
    this.lastWaveNotified = 0;
    this.autoSaveTimer = 30;
    this.wave = 0;
    this.waveActive = false;
    this.waveTimer = 0;
    this.enemiesToSpawn = 0;

    const fullRestore = restore?.version === 1 && restore.player;
    const abonoRestore = restore && !fullRestore;

    if (!fullRestore) {
      applyPlayerDifficulty(this.player, this.modifiers);
    }

    if (fullRestore) {
      this.applyMissionRestore(restore);
    } else if (abonoRestore) {
      this.kills = restore.kills ?? 0;
      this.playerKills = restore.playerKills ?? this.kills;
      this.allyKills = restore.allyKills ?? 0;
      this.alliesRescued = restore.alliesRescued ?? 0;
      this.briefingTimer = 0;
      this.wavesReady = true;
      this.tutorial = new TutorialManager(levelId, true, 'tierra');
      this.lastWaveNotified = Math.max(0, (restore.wave ?? 1) - 1);
      for (let i = 0; i < restore.alliesRescued && i < this.allies.length; i++) {
        this.allies[i].rescued = true;
        this.allies[i].active = true;
      }
      this.wave = Math.max(0, (restore.wave ?? 1) - 1);
      this.waveActive = false;
      this.waveTimer = 2;
      this.player.health = this.player.maxHealth;
    }

    this.mapCache = buildMapCache(this.map);
    this.spawnPoints = collectSpawnPoints(this.map, this.player.x, this.player.y);
    this.minimapCache = buildMinimapCache(this.map, this.minimapCanvas.width, this.minimapCanvas.height);
    this.level.objectives = getMissionObjectives(this.level);
    this.camera.x = this.player.x - this.canvas.width / 2;
    this.camera.y = this.player.y - this.canvas.height / 2;
    this.atmosphere = getLevelAtmosphere(this.level);
    this._prevPlayerX = this.player.x;
    this._prevPlayerY = this.player.y;
    this._footstepTimer = 0;
    this.state = 'playing';
    this.startCombatMusic();
    this.restoreLandHudLabels();
    this.restoreLandControlsBox();
  }

  restoreLandHudLabels() {
    const names = ['FAL', 'MAG', 'Browning HP', 'RPG'];
    document.querySelectorAll('.weapon-slot .weapon-name').forEach((el, i) => {
      if (names[i]) el.textContent = names[i];
    });
    const rows = document.querySelectorAll('#hud .stats-box > div');
    for (const row of rows) {
      const label = row.querySelector('.stat-label');
      if (!label) continue;
      if (/BOMBA|GRANADA/i.test(label.textContent || '')) label.textContent = 'GRANADAS';
      if (/AVIÓN|ALIADO/i.test(label.textContent || '')) label.textContent = 'ALIADOS';
    }
  }

  startAirLevel(levelId, restore = null) {
    const difficultyId = restore?.difficultyId ?? loadDifficultyId();
    setActiveDifficulty(difficultyId);
    this.difficultyId = difficultyId;
    this.modifiers = getActiveModifiers();
    this.airZoom = AIR_CAMERA_ZOOM;

    this.level = AIR_LEVELS[levelId] || AIR_LEVELS[0];
    this.map = createAirMap(this.level);
    this.homeCarrier = getHomeCarrierPose(this.level);
    const launch = getCarrierLaunchPoint(this.level);
    const craftId = loadSelectedAircraftId();
    this.player = new AirPilot(launch.x, launch.y, craftId, launch.angle);
    if (!restore) applyPlayerDifficulty(this.player, this.modifiers);

    this.allies = [];
    this.enemies = spawnGroundAaPosts(this.map, this.level.groundAa ?? 5);
    this.airPatrolSpawned = false;
    this._aaVictoryHint = false;
    this._returnCarrierHint = false;
    this.airReadyToLand = false;
    this.bullets = [];
    this.grenades = [];
    this.bombs = [];
    this.explosions = [];
    this.mines = [];
    this.powerups = [];
    this.weather = new WeatherSystem(this.level.weather || 'wind', {
      airMode: true,
      mildAir: this.level.id === 0 || this.level.weather === 'clear',
    });
    this.fogAlertShown = false;
    this.gustAlertShown = false;
    this.kills = 0;
    this.playerKills = 0;
    this.allyKills = 0;
    this.alliesRescued = 0;
    this.missionStats = createEmptyMissionStats();
    this.spawnTimer = 1.5;
    this.allWavesDone = false;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.bossActive = false;
    this.gKeyHeld = false;
    this.mKeyHeld = false;
    this.mortarMode = false;
    this.mortar = null;
    this.mortarShells = [];
    this.alerts = [];
    this.effects = new EffectsManager();
    this.briefingTimer = this.briefingDuration;
    this.wavesReady = false;
    this.ammoShopDismissed = false;
    this.tutorial = new TutorialManager(levelId, !!restore, 'aire');
    this._airMovedAfterTakeoff = false;
    this.lastWaveNotified = 0;
    this.autoSaveTimer = 30;
    this.wave = 0;
    this.waveActive = false;
    this.waveTimer = 1.0;
    this.enemiesToSpawn = 0;
    this.level.objectives = getAirMissionObjectives(this.level);

    this.mapCache = buildMapCache(this.map);
    this.spawnPoints = [];
    this.minimapCache = buildMinimapCache(this.map, this.minimapCanvas.width, this.minimapCanvas.height);
    this.syncAirCamera();
    this.atmosphere = getLevelAtmosphere({ weather: 'wind', id: levelId });
    this.state = 'playing';
    this.startCombatMusic();
    this.bannerText = `${this.level.name} — ${this.player.aircraftName}`;
    this.bannerTimer = 0;
  }

  startWaterLevel(levelId, restore = null) {
    const difficultyId = restore?.difficultyId ?? loadDifficultyId();
    setActiveDifficulty(difficultyId);
    this.difficultyId = difficultyId;
    this.modifiers = getActiveModifiers();
    this.waterZoom = WATER_CAMERA_ZOOM;

    this.level = WATER_LEVELS[levelId] || WATER_LEVELS[0];
    this.map = createWaterMap(this.level);
    this.homePort = getHomePortPose(this.level);
    const launch = getPortLaunchPoint(this.level);
    this.player = new WaterCaptain(launch.x, launch.y, launch.angle);
    if (!restore) applyPlayerDifficulty(this.player, this.modifiers);

    this.allies = [];
    this.enemies = [];
    this.waterPatrolSpawned = false;
    this._returnPortHint = false;
    this.waterReadyToDock = false;
    this.bullets = [];
    this.grenades = [];
    this.torpedoes = [];
    this.bombs = [];
    this.explosions = [];
    this.mines = [];
    this.powerups = [];
    this.weather = new WeatherSystem(this.level.weather || 'clear');
    this.fogAlertShown = false;
    this.gustAlertShown = false;
    this.kills = 0;
    this.playerKills = 0;
    this.allyKills = 0;
    this.alliesRescued = 0;
    this.missionStats = createEmptyMissionStats();
    this.spawnTimer = 1.5;
    this.allWavesDone = false;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.bossActive = false;
    this.gKeyHeld = false;
    this.mKeyHeld = false;
    this.mortarMode = false;
    this.mortar = null;
    this.mortarShells = [];
    this.alerts = [];
    this.effects = new EffectsManager();
    this.briefingTimer = this.briefingDuration;
    this.wavesReady = false;
    this.ammoShopDismissed = false;
    this.tutorial = new TutorialManager(levelId, !!restore, 'agua');
    this._waterMoved = false;
    this._waterPatrolZone = false;
    this.lastWaveNotified = 0;
    this.autoSaveTimer = 30;
    this.wave = 0;
    this.waveActive = false;
    this.waveTimer = 1.0;
    this.enemiesToSpawn = 0;
    this.level.objectives = getWaterMissionObjectives(this.level);

    this.mapCache = buildMapCache(this.map);
    this.spawnPoints = [];
    this.minimapCache = buildMinimapCache(this.map, this.minimapCanvas.width, this.minimapCanvas.height);
    this.syncWaterCamera();
    this.atmosphere = getLevelAtmosphere({ weather: this.level.weather || 'clear', id: levelId });
    this.state = 'playing';
    this.startCombatMusic();
    this.bannerText = `${this.level.name} — ${this.player.shipName}`;
    this.bannerTimer = 0;
  }

  syncAirCamera() {
    const zoom = this.airZoom || AIR_CAMERA_ZOOM;
    const shake = this.effects?.getCameraOffset?.() || { x: 0, y: 0 };
    const viewW = this.canvas.width / zoom;
    const viewH = this.canvas.height / zoom;
    const mapW = this.map[0].length * TILE_SIZE;
    const mapH = this.map.length * TILE_SIZE;
    let camX = this.player.x - viewW / 2 + shake.x;
    let camY = this.player.y - viewH / 2 + shake.y;
    camX = Math.max(0, Math.min(camX, Math.max(0, mapW - viewW)));
    camY = Math.max(0, Math.min(camY, Math.max(0, mapH - viewH)));
    this.camera.x = camX;
    this.camera.y = camY;
  }

  syncWaterCamera() {
    const zoom = this.waterZoom || WATER_CAMERA_ZOOM;
    const shake = this.effects?.getCameraOffset?.() || { x: 0, y: 0 };
    const viewW = this.canvas.width / zoom;
    const viewH = this.canvas.height / zoom;
    const mapW = this.map[0].length * TILE_SIZE;
    const mapH = this.map.length * TILE_SIZE;
    let camX = this.player.x - viewW / 2 + shake.x;
    let camY = this.player.y - viewH / 2 + shake.y;
    camX = Math.max(0, Math.min(camX, Math.max(0, mapW - viewW)));
    camY = Math.max(0, Math.min(camY, Math.max(0, mapH - viewH)));
    this.camera.x = camX;
    this.camera.y = camY;
  }

  updateAirCombat(dt) {
    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    this.weather.update(dt);
    this.audio.updateCombatWind?.(this.weather);
    this.checkAirWeatherAlerts();
    this.updateAlerts(dt);
    this.effects.update(dt);
    this.frameTime += dt * 1000;
    const airZoom = this.airZoom || AIR_CAMERA_ZOOM;
    this.touch?.update(this.player, this.camera, airZoom);

    const prevHealth = this.player.health;
    const wasAirborne = this.player.airborne;
    const prevX = this.player.x;
    const prevY = this.player.y;
    this.player.weatherSpread = this.weather.getSpreadBonus();
    this.player.update(dt, this.input, this.map, this.camera, this.canvas, airZoom);

    if (this.player.airborne) {
      const planeDrift = this.weather.getAirPlaneDrift(dt);
      this.player.x += planeDrift.x;
      this.player.y += planeDrift.y;
      const maxX = this.map[0].length * TILE_SIZE - 20;
      const maxY = this.map.length * TILE_SIZE - 20;
      this.player.x = Math.max(20, Math.min(maxX, this.player.x));
      this.player.y = Math.max(20, Math.min(maxY, this.player.y));
    }

    if (this.player.airborne && !wasAirborne) {
      this.tutorial?.notify('takeoff');
      this.showAlert('Despegue — ARA 25 de Mayo', 'attack', 2.2);
      if (!this.airPatrolSpawned) {
        this.airPatrolSpawned = true;
        const patrolN = this.level.openingPatrol ?? 1;
        this.enemies.push(...spawnAirOpeningPatrol(this.map, this.player, patrolN));
        if (patrolN > 0) this.showAlert('Contacto — Sea Harriers en zona', 'attack', 2.5);
      }
    }

    if (this.player.airborne && !this._airMovedAfterTakeoff) {
      if (Math.hypot(this.player.x - prevX, this.player.y - prevY) > 8) {
        this._airMovedAfterTakeoff = true;
        this.tutorial?.notify('move');
      }
    }

    if (this.player.reloading && !this.wasReloading) this.audio.playReload();
    this.wasReloading = this.player.reloading;

    this.checkAmmoShop();

    if (!this.player.alive) {
      this.defeatSnapshot = this.getDefeatSnapshot();
      this.state = 'defeat';
      return;
    }

    if (this.tutorial?.getHint() && this.input.wasPressed('Space')) {
      this.tutorial.skipStep();
    }

    const now = performance.now();
    const pushShot = (data) => {
      this.bullets.push({
        ...data,
        alive: true,
        life: data.life ?? 1.4,
        vx: Math.cos(data.angle) * data.speed,
        vy: Math.sin(data.angle) * data.speed,
      });
    };
    // Cañón (auto)
    if (this.player.weaponIndex === 0) {
      if (this.input.mouse.down && this.player.canFire(now)) {
        pushShot(this.player.fire(now));
        this.audio.playGunshot(0);
        this.tutorial?.notify('fire');
      }
    } else if (this.input.mouse.justPressed && this.player.canFire(now)) {
      pushShot(this.player.fire(now));
      this.audio.playGunshot(3);
      this.tutorial?.notify('fire');
    }
    // Misil: clic derecho
    if (this.input.mouse.rightJustPressed) {
      const prev = this.player.weaponIndex;
      this.player.switchWeapon(1);
      if (this.player.canFire(now)) {
        pushShot(this.player.fire(now));
        this.audio.playGunshot(3);
        this.tutorial?.notify('missile');
      }
      this.player.switchWeapon(prev);
    }
    // Bombas
    if (this.input.isDown('KeyG') && !this.gKeyHeld && this.player.canDropBomb()) {
      this.bombs.push(new AirBomb(this.player.dropBomb()));
      this.audio.playGrenadeThrow();
      this.tutorial?.notify('bomb');
    }
    this.gKeyHeld = this.input.isDown('KeyG');

    // Oleadas solo en vuelo
    if (this.wavesReady && this.player.airborne) this.updateAirWaves(dt);

    for (const enemy of this.enemies) enemy.update(dt, this.player, this.map, this.bullets);

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (b.homing && b.owner === 'player') {
        let best = null; let bestD = b.antiShip ? 420 : 300;
        for (const e of this.enemies) {
          if (!e.alive) continue;
          if (b.antiShip) {
            if (!e.isShip) continue;
          } else if (e.isShip || e.isGround) continue;
          const d = Math.hypot(e.x - b.x, e.y - b.y);
          if (d < bestD) { bestD = d; best = e; }
        }
        if (best) {
          const desired = Math.atan2(best.y - b.y, best.x - b.x);
          b.angle += ((desired - b.angle + Math.PI * 3) % (Math.PI * 2) - Math.PI) * 6 * dt;
        }
      }
      const wind = this.weather.getWindDrift();
      b.x += Math.cos(b.angle) * b.speed * dt + wind.x * dt * 0.35;
      b.y += Math.sin(b.angle) * b.speed * dt + wind.y * dt * 0.35;
      b.life = (b.life ?? 1.2) - dt;
      if (b.life <= 0) b.alive = false;
      if (!b.alive) {
        this.bullets[i] = this.bullets[this.bullets.length - 1];
        this.bullets.pop();
      }
    }

    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const exploded = this.bombs[i].update(dt);
      if (exploded || !this.bombs[i].alive) {
        const bomb = this.bombs[i];
        this.doAirExplosion(bomb.x, bomb.y, bomb.radius, bomb.damage, 'player');
        this.bombs[i] = this.bombs[this.bombs.length - 1];
        this.bombs.pop();
      }
    }

    this.handleAirCollisions();

    if (this.player.health < prevHealth) {
      this.audio.playHit();
      this.effects.addDamageFlash(0.28 + (prevHealth - this.player.health) * 0.008);
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].life -= dt;
      if (this.explosions[i].life <= 0) {
        this.explosions[i] = this.explosions[this.explosions.length - 1];
        this.explosions.pop();
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (!this.enemies[i].alive) {
        if (this.enemies[i].isBoss) {
          this.bossDefeated = true;
          this.bossActive = false;
          this.allWavesDone = true;
        }
        this.enemies[i] = this.enemies[this.enemies.length - 1];
        this.enemies.pop();
      }
    }

    this.syncAirCamera();
    this.checkAirVictory();
    this.input.clearFrame();
  }

  checkAirWeatherAlerts() {
    if (!this.weather) return;
    if (this.weather.fogWarningActive && !this.fogAlertShown) {
      this.showAlert('⚠ SE ACERCA LA NIEBLA', 'fog', 5);
      this.fogAlertShown = true;
    }
    if (!this.weather.fogWarningActive && !this.weather.fogActive) {
      this.fogAlertShown = false;
    }
    if (this.weather.gustWarningActive && !this.gustAlertShown) {
      this.showAlert('⚠ RÁFAGA FUERTE — sujetá el avión', 'attack', 2.5);
      this.gustAlertShown = true;
    }
    if (!this.weather.gustWarningActive && !this.weather.gustActive) {
      this.gustAlertShown = false;
    }
  }

  updateAirWaves(dt) {
    if (this.bossDefeated) return;
    if (!this.waveActive) {
      this.waveTimer -= dt;
      if (this.waveTimer > 0) return;
      if (this.wave >= this.level.waves.length) {
        if (!this.bossSpawned) {
          this.enemies.push(spawnAirBoss(this.level, this.map, this.player));
          this.bossSpawned = true;
          this.bossActive = true;
          this.bannerText = `⚠ JEFE: ${this.level.boss.name}`;
          this.bannerTimer = 3;
          this.showAlert(`⚠ ${this.level.boss.name}`, 'boss', 4);
        }
        return;
      }
      this.wave++;
      this.waveActive = true;
      const mult = this.modifiers?.enemyCountMult ?? 1;
      const spawned = spawnAirWaveEnemies(this.level, this.wave - 1, this.map, this.player, mult);
      this.enemies.push(...spawned);
      this.showAlert(`Oleada aérea ${this.wave}/${this.level.waves.length}`, 'attack', 3);
      this.tutorial?.notify('wave_start');
      return;
    }
    // Oleada activa: los puestos AA en tierra no bloquean el avance de oleadas
    if (countAliveAirCombat(this.enemies) === 0) {
      this.waveActive = false;
      this.waveTimer = 2.0;
      if (this.wave >= this.level.waves.length) this.allWavesDone = true;
    }
  }

  handleAirCollisions() {
    const zoom = this.airZoom || AIR_CAMERA_ZOOM;
    const playerHit = 16 / Math.max(zoom, 0.5);
    for (const bullet of this.bullets) {
      if (!bullet.alive) continue;
      if (bullet.owner === 'player') {
        for (const enemy of this.enemies) {
          if (!enemy.alive) continue;
          if (Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y) < enemy.getHitRadius()) {
            bullet.alive = false;
            if (bullet.explosive) {
              this.doAirExplosion(bullet.x, bullet.y, bullet.radius || 36, bullet.damage, 'player');
            } else {
              const wasAlive = enemy.alive;
              enemy.takeDamage(bullet.damage);
              if (!enemy.alive && wasAlive) {
                this.registerEnemyKill(enemy, 'player');
                this.effects.addKillMarker(enemy.x, enemy.y, !!enemy.isBoss);
                this.audio.playExplosion();
                if (enemy.isGround) this.tutorial?.notify('aa_kill');
                else this.tutorial?.notify('fire');
              }
            }
            break;
          }
        }
      } else if (bullet.owner === 'enemy') {
        if (Math.hypot(bullet.x - this.player.x, bullet.y - this.player.y) < playerHit) {
          bullet.alive = false;
          if (bullet.explosive) {
            this.doAirExplosion(bullet.x, bullet.y, bullet.radius || 28, bullet.damage, 'enemy');
          } else {
            this.player.takeDamage(bullet.damage);
          }
        }
      }
    }
  }

  doAirExplosion(x, y, radius, damage, source = 'player') {
    this.explosions.push({ x, y, radius, life: 0.35 });
    this.audio.playExplosion();
    this.effects.addExplosionShake(x, y, radius, this.player.x, this.player.y);
    if (source === 'enemy') {
      const pd = Math.hypot(x - this.player.x, y - this.player.y);
      if (pd < radius) this.player.takeDamage(damage * (1 - pd / radius));
      return;
    }
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const dist = Math.hypot(x - enemy.x, y - enemy.y);
      if (dist < radius + (enemy.radius || 0) * 0.3) {
        const wasAlive = enemy.alive;
        enemy.takeDamage(damage * (1 - dist / Math.max(radius, 1)));
        if (!enemy.alive && wasAlive) {
          this.registerEnemyKill(enemy, 'player');
          this.effects.addKillMarker(enemy.x, enemy.y, !!enemy.isBoss);
          if (enemy.isGround) this.tutorial?.notify('aa_kill');
        }
      }
    }
  }

  checkAirVictory() {
    if (!this.bossDefeated) return;
    if (countAliveGroundPosts(this.enemies) > 0) {
      if (!this._aaVictoryHint) {
        this._aaVictoryHint = true;
        this.showAlert('¡Jefe abajo! Destruí los puestos AA en tierra', 'fog', 4);
      }
      this.airReadyToLand = false;
      return;
    }
    // Objetivos listos: hay que volver al portaaviones
    this.airReadyToLand = true;
    if (!this._returnCarrierHint) {
      this._returnCarrierHint = true;
      this.showAlert('✔ Objetivos cumplidos — volvé al ARA 25 de Mayo', 'attack', 5);
      this.bannerText = 'VOLVÉ AL PORTAAVIONES';
      this.bannerTimer = 3.5;
    }
    if (!isNearHomeCarrier(this.player, this.homeCarrier, CARRIER_RETURN_RADIUS)) return;
    this.tutorial?.notify('victory');
    this.showAlert('Aterrizaje — misión cumplida', 'attack', 2);
    this.state = 'victory';
  }

  renderAirCombat() {
    if (!this.map || !this.mapCache) return;
    const zoom = this.airZoom || AIR_CAMERA_ZOOM;
    const renderCam = this.camera;
    const viewW = this.canvas.width / zoom;
    const viewH = this.canvas.height / zoom;

    drawSkyBackground(this.ctx, this.canvas.width, this.canvas.height, this.atmosphere, this.frameTime);

    this.ctx.save();
    this.ctx.scale(zoom, zoom);
    drawMapCached(this.ctx, this.mapCache, renderCam, viewW, viewH);
    this.ctx.translate(-renderCam.x, -renderCam.y);

    for (const bomb of this.bombs || []) {
      this.ctx.fillStyle = '#2c3e50';
      this.ctx.beginPath();
      this.ctx.arc(bomb.x, bomb.y, 4, 0, Math.PI * 2);
      this.ctx.fill();
    }
    if (this.homeCarrier) {
      if (this.airReadyToLand) {
        const pulse = 0.35 + Math.sin(this.frameTime * 0.008) * 0.2;
        this.ctx.beginPath();
        this.ctx.arc(this.homeCarrier.x, this.homeCarrier.y, CARRIER_RETURN_RADIUS, 0, Math.PI * 2);
        this.ctx.fillStyle = `rgba(46, 204, 113, ${pulse * 0.35})`;
        this.ctx.fill();
        this.ctx.strokeStyle = `rgba(46, 204, 113, ${0.55 + pulse})`;
        this.ctx.lineWidth = 2.5;
        this.ctx.stroke();
      }
      this.ctx.save();
      this.ctx.translate(this.homeCarrier.x, this.homeCarrier.y);
      drawFriendlyCarrier(this.ctx, this.homeCarrier.angle);
      this.ctx.restore();
      this.ctx.fillStyle = 'rgba(236,240,241,0.85)';
      this.ctx.font = 'bold 11px Segoe UI, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.fillText(this.homeCarrier.name, this.homeCarrier.x, this.homeCarrier.y + 46);
      if (this.airReadyToLand) {
        this.ctx.fillStyle = 'rgba(46, 204, 113, 0.95)';
        this.ctx.font = 'bold 13px Segoe UI, sans-serif';
        this.ctx.fillText('◀ VOLVER A CUBIERTA ▶', this.homeCarrier.x, this.homeCarrier.y - 58);
      }
    }
    for (const bullet of this.bullets) {
      if (bullet.alive !== false) drawBullet(this.ctx, bullet);
    }
    for (const enemy of this.enemies) enemy.draw(this.ctx);
    this.player.draw(this.ctx);
    for (const ex of this.explosions) {
      drawExplosion(this.ctx, ex.x, ex.y, ex.radius * (ex.life / 0.35));
    }
    this.ctx.restore();

    if (this.weather?.fogActive) {
      drawFogVision(
        this.ctx,
        { x: (this.player.x - renderCam.x) * zoom, y: (this.player.y - renderCam.y) * zoom },
        { x: 0, y: 0 },
        this.canvas.width,
        this.canvas.height,
        this.weather.fogIntensity,
      );
    }
    this.weather?.drawOverlay(this.ctx, this.canvas.width, this.canvas.height);
    drawAtmosphereTint(this.ctx, this.canvas.width, this.canvas.height, this.atmosphere);
    drawAtmosphericVignette(this.ctx, this.canvas.width, this.canvas.height);
    this.ctx.save();
    this.ctx.scale(zoom, zoom);
    this.effects.drawWorldMarkers(this.ctx, renderCam);
    this.ctx.restore();
    this.effects.drawScreenOverlay(this.ctx, this.canvas.width, this.canvas.height);
    drawCrosshair(this.ctx, this.input.mouse.x, this.input.mouse.y);

    if (this.briefingTimer > 0) {
      drawMissionBriefing(
        this.ctx, this.level, this.briefingTimer, this.briefingDuration,
        this.canvas.width, this.canvas.height,
      );
    }
    if (this.bannerTimer > 0) {
      drawLevelBanner(this.ctx, this.bannerText, this.bannerTimer, this.canvas.width, this.canvas.height);
    }
    for (const alert of this.alerts.slice(-2)) {
      drawWarningSign(
        this.ctx, alert.text, alert.type, alert.timer, alert.duration,
        this.canvas.width, this.canvas.height, this.frameTime, 0,
      );
    }

    if (this.minimapCache && this.frameCount % 2 === 0) {
      drawMinimap(this.minimapCtx, this.minimapCache, this.player, [], this.enemies);
    }

    const airTutorialHint = this.tutorial?.getHint();
    if (airTutorialHint && this.state === 'playing' && this.briefingTimer <= 0) {
      drawTutorialHint(
        this.ctx, airTutorialHint, this.canvas.width, this.canvas.height, false,
      );
    }

    this.hud.update(
      this.player, this.wave, this.kills, this.playerKills, this.allyKills, this.allies,
      this.weather, this.bossActive, this.mortar,
    );
    this.syncAirHudLabels();
    this.missionTracker.update(this);
  }

  updateWaterCombat(dt) {
    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    this.weather.update(dt);
    this.audio.updateCombatWind?.(this.weather);
    this.audio.updateCombatAmbience?.(true);
    this.checkAirWeatherAlerts();
    this.updateAlerts(dt);
    this.effects.update(dt);
    this.frameTime += dt * 1000;
    const waterZoom = this.waterZoom || WATER_CAMERA_ZOOM;
    this.touch?.update(this.player, this.camera, waterZoom);

    const prevHealth = this.player.health;
    const prevX = this.player.x;
    const prevY = this.player.y;
    this.player.weatherSpread = this.weather.getSpreadBonus();
    this.player.update(dt, this.input, this.map, this.camera, waterZoom);

    if (this.player.castOff && !this._waterMoved) {
      if (Math.hypot(this.player.x - prevX, this.player.y - prevY) > 10) {
        this._waterMoved = true;
        this.tutorial?.notify('cast_off');
        this.tutorial?.notify('move');
      }
    }
    if (!this._waterPatrolZone && this.player.castOff) {
      const mapH = this.map.length * TILE_SIZE;
      if (this.player.y < mapH * 0.72) {
        this._waterPatrolZone = true;
        this.tutorial?.notify('arrive_zone');
      }
    }

    if (this.player.reloading && !this.wasReloading) this.audio.playReload();
    this.wasReloading = this.player.reloading;

    this.checkAmmoShop();

    if (!this.player.alive) {
      this.defeatSnapshot = this.getDefeatSnapshot();
      this.state = 'defeat';
      return;
    }

    if (this.tutorial?.getHint() && this.input.wasPressed('Space')) {
      this.tutorial.skipStep();
    }

    const now = performance.now();
    const pushShot = (data) => {
      this.bullets.push({
        ...data,
        alive: true,
        life: data.life ?? 1.4,
        vx: Math.cos(data.angle) * data.speed,
        vy: Math.sin(data.angle) * data.speed,
      });
    };
    if (this.player.weaponIndex === 0) {
      if (this.input.mouse.down && this.player.canFire(now)) {
        pushShot(this.player.fire(now));
        this.audio.playGunshot(0);
        this.tutorial?.notify('fire');
      }
    } else if (this.input.mouse.justPressed && this.player.canFire(now)) {
      pushShot(this.player.fire(now));
      this.audio.playGunshot(3);
      this.tutorial?.notify('fire');
    }

    if (this.input.isDown('KeyG') && !this.gKeyHeld && this.player.canLaunchTorpedo()) {
      this.torpedoes.push(new WaterTorpedo(this.player.launchTorpedo()));
      this.audio.playGrenadeThrow();
      this.tutorial?.notify('torpedo');
    }
    this.gKeyHeld = this.input.isDown('KeyG');

    if (this.wavesReady) this.updateWaterWaves(dt);

    for (const enemy of this.enemies) enemy.update(dt, this.player, this.map, this.bullets);

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      const wind = this.weather.getWindDrift?.() || { x: 0, y: 0 };
      b.x += Math.cos(b.angle) * b.speed * dt + wind.x * dt * 0.2;
      b.y += Math.sin(b.angle) * b.speed * dt + wind.y * dt * 0.2;
      b.life = (b.life ?? 1.2) - dt;
      if (b.life <= 0) b.alive = false;
      if (!b.alive) {
        this.bullets[i] = this.bullets[this.bullets.length - 1];
        this.bullets.pop();
      }
    }

    for (let i = (this.torpedoes || []).length - 1; i >= 0; i--) {
      const exploded = this.torpedoes[i].update(dt);
      if (exploded || !this.torpedoes[i].alive) {
        const t = this.torpedoes[i];
        this.doWaterExplosion(t.x, t.y, t.radius, t.damage, 'player');
        this.torpedoes[i] = this.torpedoes[this.torpedoes.length - 1];
        this.torpedoes.pop();
      }
    }

    this.handleWaterCollisions();

    if (this.player.health < prevHealth) {
      this.audio.playHit();
      this.effects.addDamageFlash(0.28 + (prevHealth - this.player.health) * 0.008);
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].life -= dt;
      if (this.explosions[i].life <= 0) {
        this.explosions[i] = this.explosions[this.explosions.length - 1];
        this.explosions.pop();
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (!this.enemies[i].alive) {
        if (this.enemies[i].isBoss) {
          this.bossDefeated = true;
          this.bossActive = false;
          this.allWavesDone = true;
        }
        this.enemies[i] = this.enemies[this.enemies.length - 1];
        this.enemies.pop();
      }
    }

    this.syncWaterCamera();
    this.checkWaterVictory();
    this.input.clearFrame();
  }

  updateWaterWaves(dt) {
    if (this.bossDefeated) return;
    if (!this.waveActive) {
      this.waveTimer -= dt;
      if (this.waveTimer > 0) return;
      if (this.wave >= this.level.waves.length) {
        if (!this.bossSpawned) {
          this.enemies.push(spawnWaterBoss(this.level, this.map, this.player));
          this.bossSpawned = true;
          this.bossActive = true;
          this.bannerText = `⚠ JEFE: ${this.level.boss.name}`;
          this.bannerTimer = 3;
          this.showAlert(`⚠ ${this.level.boss.name}`, 'boss', 4);
        }
        return;
      }
      this.wave++;
      this.waveActive = true;
      const mult = this.modifiers?.enemyCountMult ?? 1;
      const spawned = spawnWaterWaveEnemies(this.level, this.wave - 1, this.map, this.player, mult);
      this.enemies.push(...spawned);
      this.showAlert(`Oleada naval ${this.wave}/${this.level.waves.length}`, 'attack', 3);
      this.tutorial?.notify('wave_start');
      return;
    }
    if (countAliveWaterCombat(this.enemies) === 0) {
      this.waveActive = false;
      this.waveTimer = 2.0;
      if (this.wave >= this.level.waves.length) this.allWavesDone = true;
    }
  }

  handleWaterCollisions() {
    const zoom = this.waterZoom || WATER_CAMERA_ZOOM;
    const playerHit = 20 / Math.max(zoom, 0.5);
    for (const bullet of this.bullets) {
      if (!bullet.alive) continue;
      if (bullet.owner === 'player') {
        for (const enemy of this.enemies) {
          if (!enemy.alive) continue;
          if (Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y) < enemy.getHitRadius()) {
            bullet.alive = false;
            if (bullet.explosive) {
              this.doWaterExplosion(bullet.x, bullet.y, bullet.radius || 32, bullet.damage, 'player');
            } else {
              const wasAlive = enemy.alive;
              enemy.takeDamage(bullet.damage);
              if (!enemy.alive && wasAlive) {
                this.registerEnemyKill(enemy, 'player');
                this.effects.addKillMarker(enemy.x, enemy.y, !!enemy.isBoss);
                this.audio.playExplosion();
                this.tutorial?.notify('fire');
              }
            }
            break;
          }
        }
      } else if (bullet.owner === 'enemy') {
        if (Math.hypot(bullet.x - this.player.x, bullet.y - this.player.y) < playerHit) {
          bullet.alive = false;
          if (bullet.explosive) {
            this.doWaterExplosion(bullet.x, bullet.y, bullet.radius || 26, bullet.damage, 'enemy');
          } else {
            this.player.takeDamage(bullet.damage);
          }
        }
      }
    }
  }

  doWaterExplosion(x, y, radius, damage, source = 'player') {
    this.explosions.push({ x, y, radius, life: 0.35 });
    this.audio.playExplosion();
    this.effects.addExplosionShake(x, y, radius, this.player.x, this.player.y);
    if (source === 'enemy') {
      const pd = Math.hypot(x - this.player.x, y - this.player.y);
      if (pd < radius) this.player.takeDamage(damage * (1 - pd / radius));
      return;
    }
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const dist = Math.hypot(x - enemy.x, y - enemy.y);
      if (dist < radius + (enemy.radius || 0) * 0.3) {
        const wasAlive = enemy.alive;
        enemy.takeDamage(damage * (1 - dist / Math.max(radius, 1)));
        if (!enemy.alive && wasAlive) {
          this.registerEnemyKill(enemy, 'player');
          this.effects.addKillMarker(enemy.x, enemy.y, !!enemy.isBoss);
        }
      }
    }
  }

  checkWaterVictory() {
    if (!this.bossDefeated) return;
    this.waterReadyToDock = true;
    if (!this._returnPortHint) {
      this._returnPortHint = true;
      this.showAlert('✔ Objetivos cumplidos — volvé a puerto', 'attack', 5);
      this.bannerText = 'VOLVÉ A PUERTO';
      this.bannerTimer = 3.5;
    }
    if (!isNearHomePort(this.player, this.homePort, PORT_RETURN_RADIUS)) return;
    this.tutorial?.notify('victory');
    this.showAlert('Atraque — misión cumplida', 'attack', 2);
    this.state = 'victory';
  }

  renderWaterCombat() {
    if (!this.map || !this.mapCache) return;
    const zoom = this.waterZoom || WATER_CAMERA_ZOOM;
    const renderCam = this.camera;
    const viewW = this.canvas.width / zoom;
    const viewH = this.canvas.height / zoom;

    drawSkyBackground(this.ctx, this.canvas.width, this.canvas.height, this.atmosphere, this.frameTime);

    this.ctx.save();
    this.ctx.scale(zoom, zoom);
    drawMapCached(this.ctx, this.mapCache, renderCam, viewW, viewH);
    this.ctx.translate(-renderCam.x, -renderCam.y);

    if (this.homePort) {
      if (this.waterReadyToDock) {
        const pulse = 0.35 + Math.sin(this.frameTime * 0.008) * 0.2;
        this.ctx.beginPath();
        this.ctx.arc(this.homePort.x, this.homePort.y, PORT_RETURN_RADIUS, 0, Math.PI * 2);
        this.ctx.fillStyle = `rgba(46, 204, 113, ${pulse * 0.35})`;
        this.ctx.fill();
        this.ctx.strokeStyle = `rgba(46, 204, 113, ${0.55 + pulse})`;
        this.ctx.lineWidth = 2.5;
        this.ctx.stroke();
      }
      this.ctx.save();
      this.ctx.translate(this.homePort.x, this.homePort.y);
      drawFriendlyPort(this.ctx, this.homePort.angle);
      this.ctx.restore();
      this.ctx.fillStyle = 'rgba(236,240,241,0.85)';
      this.ctx.font = 'bold 11px Segoe UI, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.fillText(this.homePort.name, this.homePort.x, this.homePort.y + 36);
      if (this.waterReadyToDock) {
        this.ctx.fillStyle = 'rgba(46, 204, 113, 0.95)';
        this.ctx.font = 'bold 13px Segoe UI, sans-serif';
        this.ctx.fillText('◀ VOLVER A PUERTO ▶', this.homePort.x, this.homePort.y - 48);
      }
    }

    for (const t of this.torpedoes || []) t.draw(this.ctx);
    for (const bullet of this.bullets) {
      if (bullet.alive !== false) drawBullet(this.ctx, bullet);
    }
    for (const enemy of this.enemies) enemy.draw(this.ctx);
    this.player.draw(this.ctx);
    for (const ex of this.explosions) {
      drawExplosion(this.ctx, ex.x, ex.y, ex.radius * (ex.life / 0.35));
    }
    this.ctx.restore();

    if (this.weather?.fogActive) {
      drawFogVision(
        this.ctx,
        { x: (this.player.x - renderCam.x) * zoom, y: (this.player.y - renderCam.y) * zoom },
        { x: 0, y: 0 },
        this.canvas.width,
        this.canvas.height,
        this.weather.fogIntensity,
      );
    }
    this.weather?.drawOverlay(this.ctx, this.canvas.width, this.canvas.height);
    drawAtmosphereTint(this.ctx, this.canvas.width, this.canvas.height, this.atmosphere);
    drawAtmosphericVignette(this.ctx, this.canvas.width, this.canvas.height);
    this.ctx.save();
    this.ctx.scale(zoom, zoom);
    this.effects.drawWorldMarkers(this.ctx, renderCam);
    this.ctx.restore();
    this.effects.drawScreenOverlay(this.ctx, this.canvas.width, this.canvas.height);
    drawCrosshair(this.ctx, this.input.mouse.x, this.input.mouse.y);

    if (this.briefingTimer > 0) {
      drawMissionBriefing(
        this.ctx, this.level, this.briefingTimer, this.briefingDuration,
        this.canvas.width, this.canvas.height,
      );
    }
    if (this.bannerTimer > 0) {
      drawLevelBanner(this.ctx, this.bannerText, this.bannerTimer, this.canvas.width, this.canvas.height);
    }
    for (const alert of this.alerts.slice(-2)) {
      drawWarningSign(
        this.ctx, alert.text, alert.type, alert.timer, alert.duration,
        this.canvas.width, this.canvas.height, this.frameTime, 0,
      );
    }

    if (this.minimapCache && this.frameCount % 2 === 0) {
      drawMinimap(this.minimapCtx, this.minimapCache, this.player, [], this.enemies);
    }

    const waterTutorialHint = this.tutorial?.getHint();
    if (waterTutorialHint && this.state === 'playing' && this.briefingTimer <= 0) {
      drawTutorialHint(
        this.ctx, waterTutorialHint, this.canvas.width, this.canvas.height, false,
      );
    }

    this.hud.update(
      this.player, this.wave, this.kills, this.playerKills, this.allyKills, this.allies,
      this.weather, this.bossActive, this.mortar,
    );
    this.syncWaterHudLabels();
    this.missionTracker.update(this);
  }

  syncWaterHudLabels() {
    const w0 = this.player?.weaponDefs?.[0]?.name || 'Cañón';
    const w1 = this.player?.weaponDefs?.[1]?.name || 'Pesado';
    const names = document.querySelectorAll('.weapon-slot .weapon-name');
    if (names[0]) names[0].textContent = w0.length > 12 ? `${w0.slice(0, 11)}…` : w0;
    if (names[1]) names[1].textContent = w1.length > 12 ? `${w1.slice(0, 11)}…` : w1;
    if (names[2]) names[2].textContent = '—';
    if (names[3]) names[3].textContent = '—';
    this.player.grenades = this.player.torpedoes;
    const rows = document.querySelectorAll('#hud .stats-box > div');
    for (const row of rows) {
      const label = row.querySelector('.stat-label');
      if (label && /GRANADA|BOMBA|TORPEDO/i.test(label.textContent || '')) {
        label.textContent = 'TORPEDOS';
      }
      if (label && /AVIÓN|ALIADO|BUQUE/i.test(label.textContent || '')) {
        label.textContent = 'BUQUE';
        const val = row.querySelector('#stat-allies');
        if (val) val.textContent = this.player.shipName || '—';
      }
    }
    const box = document.querySelector('#hud .controls-box');
    if (box && !box.dataset.waterMode) {
      if (!box.dataset.landHtml) box.dataset.landHtml = box.innerHTML;
      box.dataset.waterMode = '1';
      box.innerHTML = `
        <div><kbd>WASD</kbd> Navegar</div>
        <div><kbd>Mouse</kbd> Apuntar torreta</div>
        <div><kbd>Clic</kbd> Cañones</div>
        <div><kbd>G</kbd> Torpedos</div>
        <div><kbd>1-2</kbd> Armas</div>
        <div><kbd>R</kbd> Recargar</div>
        <div><kbd>Esc</kbd> Pausa</div>
      `;
    }
  }

  syncAirHudLabels() {
    const w0 = this.player?.weaponDefs?.[0]?.name || 'Cañón';
    const w1 = this.player?.weaponDefs?.[1]?.name || 'Misil';
    const names = document.querySelectorAll('.weapon-slot .weapon-name');
    if (names[0]) names[0].textContent = w0.length > 12 ? w0.slice(0, 11) + '…' : w0;
    if (names[1]) names[1].textContent = w1.length > 12 ? w1.slice(0, 11) + '…' : w1;
    if (names[2]) names[2].textContent = '—';
    if (names[3]) names[3].textContent = '—';
    this.player.grenades = this.player.bombs;
    const rows = document.querySelectorAll('#hud .stats-box > div');
    for (const row of rows) {
      const label = row.querySelector('.stat-label');
      if (label && /GRANADA|BOMBA/i.test(label.textContent || '')) {
        label.textContent = 'BOMBAS';
      }
      if (label && /AVIÓN|ALIADO/i.test(label.textContent || '')) {
        label.textContent = 'AVIÓN';
        const val = row.querySelector('#stat-allies');
        if (val) val.textContent = this.player.aircraftName || '—';
      }
    }
    const box = document.querySelector('#hud .controls-box');
    if (box && !box.dataset.airMode) {
      if (!box.dataset.landHtml) box.dataset.landHtml = box.innerHTML;
      box.dataset.airMode = '1';
      box.innerHTML = `
        <div><kbd>W</kbd> Despegar (en cubierta)</div>
        <div><kbd>WASD</kbd> Mover libre</div>
        <div><kbd>Mouse</kbd> Apuntar / Cañón</div>
        <div><kbd>Clic der.</kbd> Misil</div>
        <div><kbd>G</kbd> Bombas (AA tierra)</div>
        <div><kbd>R</kbd> Recargar</div>
        <div><kbd>Esc</kbd> Pausa</div>
      `;
    }
  }

  restoreLandControlsBox() {
    const box = document.querySelector('#hud .controls-box');
    if (!box) return;
    if ((box.dataset.airMode || box.dataset.waterMode) && box.dataset.landHtml) {
      box.innerHTML = box.dataset.landHtml;
      delete box.dataset.airMode;
      delete box.dataset.waterMode;
      delete box.dataset.landHtml;
    }
  }

  getDefeatSnapshot() {
    return {
      levelId: this.level.id,
      alliesRescued: this.alliesRescued,
      wave: Math.max(1, this.wave),
      kills: this.kills,
      playerKills: this.playerKills,
      allyKills: this.allyKills,
    };
  }

  getMissionStats() {
    const bonusResults = evaluateBonusObjectives(this.level, this.getBonusContext());
    const bonus = getBonusSummary(bonusResults);
    return {
      kills: this.kills,
      playerKills: this.playerKills,
      allyKills: this.allyKills,
      alliesRescued: this.allies.filter((a) => a.rescued).length,
      heals: this.missionStats.heals,
      recaptures: this.missionStats.recaptures,
      mortarShots: this.missionStats.mortarShots,
      rescues: this.missionStats.rescues,
      woundedEver: this.missionStats.woundedEver,
      bonus,
    };
  }

  getBonusContext() {
    return {
      recaptures: this.missionStats.recaptures,
      mortarOnTrench: this.missionStats.mortarOnTrench,
      slowHeal: this.missionStats.slowHeal,
      woundedEver: this.missionStats.woundedEver,
      heals: this.missionStats.heals,
      vehicleKills: this.missionStats.vehicleKills,
      bossPhaseReached: this.missionStats.bossPhaseReached,
      alliesRescued: this.allies.filter((a) => a.rescued).length,
      totalAllies: this.allies.length,
    };
  }

  registerEnemyKill(enemy, source = 'player') {
    this.kills++;
    if (source === 'ally') this.allyKills++;
    else this.playerKills++;
    if (enemy.type === 'vehicle') this.missionStats.vehicleKills++;
  }

  checkBossPhaseAlerts() {
    for (const enemy of this.enemies) {
      if (enemy.type === 'boss' && enemy.phaseChanged) {
        enemy.phaseChanged = false;
        this.missionStats.bossPhaseReached = true;
        this.showAlert('⚠ JEFE ENRAGECIDO — FASE FINAL', 'boss', 5);
      }
    }
  }

  getMissionSaveData() {
    if (!this.level || !this.player) return null;
    return {
      version: 1,
      levelId: this.level.id,
      difficultyId: this.difficultyId,
      player: {
        x: this.player.x,
        y: this.player.y,
        health: this.player.health,
        armor: this.player.armor,
        weaponIndex: this.player.weaponIndex,
        grenades: this.player.grenades,
        weapons: this.player.weapons.map((w) => ({ clip: w.clip, reserve: w.reserve })),
      },
      allies: this.allies.map((a) => ({
        i: a.slotIndex,
        rescued: a.rescued,
        wounded: a.wounded,
        active: a.active,
        health: a.health,
        x: a.x,
        y: a.y,
        atMortar: a.atMortar,
        movingToMortar: a.movingToMortar,
        mortarTargetX: a.mortarTargetX,
        mortarTargetY: a.mortarTargetY,
      })),
      mortar: this.mortar?.placed ? {
        x: this.mortar.x,
        y: this.mortar.y,
        active: this.mortar.active,
        cooldown: this.mortar.cooldown,
      } : null,
      wave: this.wave,
      waveTimer: this.waveTimer,
      waveActive: this.waveActive,
      enemiesToSpawn: this.enemiesToSpawn,
      spawnTimer: this.spawnTimer,
      allWavesDone: this.allWavesDone,
      bossSpawned: this.bossSpawned,
      bossDefeated: this.bossDefeated,
      bossActive: this.bossActive,
      kills: this.kills,
      playerKills: this.playerKills,
      allyKills: this.allyKills,
      alliesRescued: this.alliesRescued,
      missionStats: { ...this.missionStats },
      lastWaveNotified: this.lastWaveNotified,
      wavesReady: this.wavesReady,
      mortarAutoFiredOnce: this.mortarAutoFiredOnce,
    };
  }

  persistMissionSave() {
    if (this.combatMode === 'aire' || this.combatMode === 'agua') return;
    const data = this.getMissionSaveData();
    if (data) saveMission(data);
  }

  applyMissionRestore(restore) {
    const p = restore.player;
    this.player.x = p.x;
    this.player.y = p.y;
    this.player.health = p.health;
    this.player.armor = p.armor ?? 0;
    this.player.weaponIndex = p.weaponIndex ?? 0;
    this.player.grenades = p.grenades ?? this.player.grenades;
    this.player.reloading = false;
    for (let i = 0; i < p.weapons.length && i < this.player.weapons.length; i++) {
      this.player.weapons[i].clip = p.weapons[i].clip;
      this.player.weapons[i].reserve = p.weapons[i].reserve;
    }

    for (const ad of restore.allies) {
      const ally = this.allies[ad.i];
      if (!ally) continue;
      ally.rescued = ad.rescued;
      ally.wounded = ad.wounded;
      ally.active = ad.active;
      ally.health = ad.health;
      ally.x = ad.x;
      ally.y = ad.y;
      ally.atMortar = ad.atMortar;
      ally.movingToMortar = ad.movingToMortar;
      ally.mortarTargetX = ad.mortarTargetX ?? ally.x;
      ally.mortarTargetY = ad.mortarTargetY ?? ally.y;
    }

    if (restore.mortar) {
      this.mortar = new MortarEmplacement(restore.mortar.x, restore.mortar.y);
      this.mortar.active = restore.mortar.active;
      this.mortar.cooldown = restore.mortar.cooldown ?? 0;
      this.mortarAutoFiredOnce = restore.mortarAutoFiredOnce ?? true;
    }

    this.wave = restore.wave ?? 0;
    this.waveTimer = restore.waveTimer ?? 2;
    this.waveActive = restore.waveActive ?? false;
    this.enemiesToSpawn = restore.enemiesToSpawn ?? 0;
    this.spawnTimer = restore.spawnTimer ?? 1;
    this.allWavesDone = restore.allWavesDone ?? false;
    this.bossSpawned = restore.bossSpawned ?? false;
    this.bossDefeated = restore.bossDefeated ?? false;
    this.bossActive = restore.bossActive ?? false;
    this.kills = restore.kills ?? 0;
    this.playerKills = restore.playerKills ?? this.kills;
    this.allyKills = restore.allyKills ?? 0;
    this.alliesRescued = restore.alliesRescued ?? 0;
    this.missionStats = { ...createEmptyMissionStats(), ...restore.missionStats };
    this.lastWaveNotified = restore.lastWaveNotified ?? this.wave;
    this.wavesReady = restore.wavesReady ?? true;
    this.briefingTimer = 0;
    this.enemies = [];
    this.bullets = [];
    this.grenades = [];
    this.mortarShells = [];
    this.explosions = [];
  }

  hasWoundedCompanions() {
    return this.allies.some((a) => a.rescued && a.wounded);
  }

  getNearestWoundedAlly() {
    let nearest = null;
    let minDist = Infinity;
    for (const ally of this.allies) {
      if (!ally.rescued || !ally.wounded) continue;
      const d = Math.hypot(ally.x - this.player.x, ally.y - this.player.y);
      if (d < minDist) {
        minDist = d;
        nearest = ally;
      }
    }
    return nearest;
  }

  onCompanionWounded(ally) {
    this.missionStats.woundedEver = true;
    ally.woundedAt = performance.now();
    this.tutorial?.notify('wounded');
  }

  applyAllyDamage(ally, amount) {
    const result = ally.takeDamage(amount);
    if (result === 'wounded') {
      if (ally.isMortarOperator) {
        ally.atMortar = false;
        ally.movingToMortar = false;
      }
      this.onCompanionWounded(ally);
      this.syncMortarState();
    }
  }

  pickEnemyType() {
    return pickEnemyTypeWithDifficulty(this.level, this.wave, this.modifiers);
  }

  damagePlayer(amount) {
    this.player.takeDamage(scaleEnemyDamage(amount, this.modifiers));
  }

  showAlert(text, type = 'attack', duration = 4) {
    const existing = this.alerts.findIndex((a) => a.text === text);
    if (existing >= 0) {
      this.alerts[existing].timer = duration;
      this.alerts[existing].duration = duration;
      return;
    }
    if (this.alerts.length >= 4) this.alerts.shift();
    this.alerts.push({ text, type, timer: duration, duration });
    this.audio.playAlert(type);
  }

  updateAlerts(dt) {
    for (let i = this.alerts.length - 1; i >= 0; i--) {
      this.alerts[i].timer -= dt;
      if (this.alerts[i].timer <= 0) {
        this.alerts[i] = this.alerts[this.alerts.length - 1];
        this.alerts.pop();
      }
    }
  }

  checkWeatherAlerts() {
    if (this.weather.fogWarningActive && !this.fogAlertShown) {
      this.showAlert('⚠ SE ACERCA LA NIEBLA', 'fog', 5);
      this.fogAlertShown = true;
    }
    if (!this.weather.fogWarningActive && !this.weather.fogActive) {
      this.fogAlertShown = false;
    }
  }

  spawnBoss() {
    const spawns = this.spawnPoints.filter(
      (p) => Math.hypot(p.x - this.player.x, p.y - this.player.y) > 250,
    );
    const pt = spawns.length ? spawns[(Math.random() * spawns.length) | 0] : pickRandomSpawnPoint(this.spawnPoints);
    this.enemies.push(createEnemy('boss', pt.x, pt.y, this.level.id));
    const cfg = BOSS_CONFIGS[this.level.id];
    this.bannerText = `⚠ JEFE: ${cfg.name}`;
    this.bannerTimer = 3;
    this.showAlert('⚠ COMANDANTE ENEMIGO DETECTADO', 'boss', 4);
  }

  update(dt) {
    if (this.state === 'ammo-shop') {
      this.effects.update(dt);
      this.input.clearFrame();
      return;
    }
    if (this.state === 'paused') {
      if (this.input.wasPressed('Escape')) this.togglePause();
      this.effects.update(dt);
      this.input.clearFrame();
      return;
    }
    if (this.state !== 'playing') return;

    if (this.briefingTimer > 0) {
      this.briefingTimer -= dt;
      if (this.dismissBriefingInput() || this.briefingTimer <= 0) this.endBriefing();
      this.effects.update(dt);
      this.frameTime += dt * 1000;
      this.input.clearFrame();
      return;
    }

    if (this.input.wasPressed('Escape')) {
      this.togglePause();
      this.input.clearFrame();
      return;
    }

    if (this.combatMode === 'aire') {
      this.updateAirCombat(dt);
      return;
    }
    if (this.combatMode === 'agua') {
      this.updateWaterCombat(dt);
      return;
    }

    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    this.weather.update(dt);
    this.audio.updateCombatWind(this.weather);
    this.audio.updateCombatAmbience(isNearWater(this.map, this.player.x, this.player.y));
    this.checkWeatherAlerts();
    this.updateAlerts(dt);
    this.effects.update(dt);
    this.frameTime += dt * 1000;
    this.touch?.update(this.player, this.camera, 1);
    this.player.weatherSpread = this.weather.getSpreadBonus();
    const prevHealth = this.player.health;
    const prevX = this.player.x;
    const prevY = this.player.y;
    this.player.update(dt, this.input, this.map, this.camera);

    const moved = Math.hypot(this.player.x - prevX, this.player.y - prevY);
    if (moved > 6 && this.player.alive) {
      this._footstepTimer -= dt;
      if (this._footstepTimer <= 0) {
        const tile = getTileAt(this.map, this.player.x, this.player.y);
        this.effects.addFootstepDust(this.player.x, this.player.y + 8, tile);
        if (!this.player.inTrench && Math.random() < 0.45) this.audio.playFootstep();
        this._footstepTimer = this.player.inTrench ? 0.32 : 0.2;
      }
    }

    if (this.player.reloading && !this.wasReloading) this.audio.playReload();
    this.wasReloading = this.player.reloading;

    this.checkAmmoShop();

    if (!this.player.alive) {
      this.defeatSnapshot = this.getDefeatSnapshot();
      this.state = 'defeat';
      return;
    }

    if (this.input.isDown('KeyE')) {
      for (const ally of this.allies) {
        if (ally.canRescue(this.player)) {
          ally.rescue();
          this.syncAlliesRescued();
          this.missionStats.rescues++;
          this.player.health = Math.min(this.player.maxHealth, this.player.health + 15);
          this.audio.playRescue();
          this.tutorial?.notify('rescue', { isOperator: ally.isMortarOperator });
          if (ally.isMortarOperator && this.mortar?.placed && !this.mortar.active) {
            this.mortar.active = true;
            ally.mortarTargetX = this.mortar.x;
            ally.mortarTargetY = this.mortar.y;
            ally.movingToMortar = true;
          }
        }
      }
    }
    if (this.input.wasPressed('KeyE')) {
      for (const ally of this.allies) {
        if (ally.canHeal(this.player)) {
          if (ally.woundedAt && performance.now() - ally.woundedAt > 30000) {
            this.missionStats.slowHeal = true;
          }
          ally.heal();
          ally.woundedAt = 0;
          this.missionStats.heals++;
          this.audio.playHeal();
          this.effects.addHealEffect(ally.x, ally.y);
          this.effects.addFloatingText(ally.x, ally.y - 20, 'Curado', '#2ecc71');
          this.tutorial?.notify('heal');
          if (ally.isMortarOperator && this.mortar?.placed) {
            this.mortar.active = true;
            ally.mortarTargetX = this.mortar.x;
            ally.mortarTargetY = this.mortar.y;
            ally.movingToMortar = true;
          }
          this.syncMortarState();
        }
      }
    }

    if (this.tutorial?.getHint() && this.input.wasPressed('Space')) {
      this.tutorial.skipStep();
    }

    this.handleMortarInput();

    if (this.input.isDown('KeyG') && !this.gKeyHeld && this.player.canThrowGrenade()) {
      const g = this.player.throwGrenade();
      this.grenades.push(new Grenade(g.x, g.y, g.angle));
      this.audio.playGrenadeThrow();
    }
    this.gKeyHeld = this.input.isDown('KeyG');

    const now = performance.now();
    if (!this.mortarMode && this.input.mouse.down && this.player.weapon.auto) {
      if (this.player.canFire(now)) {
        this.bullets.push(new Bullet(this.player.fire(now)));
        this.audio.playGunshot(this.player.weaponIndex);
        this.effects.addGunSmoke(
          this.player.x + Math.cos(this.player.angle) * 22,
          this.player.y + Math.sin(this.player.angle) * 22,
          this.player.angle,
          this.player.weapon.explosive ? 1.6 : 0.75,
        );
      }
    } else if (!this.mortarMode && this.input.mouse.justPressed && !this.player.weapon.auto) {
      if (this.player.canFire(now)) {
        this.bullets.push(new Bullet(this.player.fire(now)));
        this.audio.playGunshot(this.player.weaponIndex);
        this.effects.addGunSmoke(
          this.player.x + Math.cos(this.player.angle) * 22,
          this.player.y + Math.sin(this.player.angle) * 22,
          this.player.angle,
          this.player.weapon.explosive ? 1.6 : 0.75,
        );
      }
    }

    if (this.bannerTimer <= 0 && this.wavesReady && !this.hasWoundedCompanions()) {
      this.updateWaves(dt);
    }

    for (const enemy of this.enemies) enemy.update(dt, this.player, this.map, this.bullets, this.allies);
    this.emitCombatSmoke(dt);
    this.updateRecapture(dt);
    for (const ally of this.allies) ally.update(dt, this.player, this.map, this.enemies, this.bullets);

    if (this.mortar) this.mortar.update(dt);
    this.updateAutoMortar();
    for (let i = this.mortarShells.length - 1; i >= 0; i--) {
      const hit = this.mortarShells[i].update(dt);
      if (hit) this.doExplosion(hit.x, hit.y, MORTAR_BLAST_RADIUS, MORTAR_DAMAGE, 'ally');
      if (!this.mortarShells[i].alive) {
        this.mortarShells[i] = this.mortarShells[this.mortarShells.length - 1];
        this.mortarShells.pop();
      }
    }

    const wind = this.weather.getWindDrift();
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      const drift = (b.owner === 'player' || b.owner === 'ally') ? wind : null;
      b.update(dt, this.map, drift);
      if (!b.alive) { this.bullets[i] = this.bullets[this.bullets.length - 1]; this.bullets.pop(); }
    }

    for (let i = this.grenades.length - 1; i >= 0; i--) {
      this.grenades[i].update(dt, this.map);
      if (!this.grenades[i].alive) {
        this.doExplosion(
          this.grenades[i].x, this.grenades[i].y, GRENADE_RADIUS, GRENADE_DAMAGE, 'player',
        );
        this.grenades[i] = this.grenades[this.grenades.length - 1];
        this.grenades.pop();
      }
    }

    for (const mine of this.mines) mine.update(dt);
    for (const pu of this.powerups) pu.update(dt);

    this.checkMineCollisions();
    this.checkPowerupCollisions();
    this.handleCollisions();
    this.checkBossPhaseAlerts();

    if (this.player.health < prevHealth) {
      this.audio.playHit();
      this.effects.addDamageFlash(0.32 + (prevHealth - this.player.health) * 0.008);
    }

    this.powerupTimer -= dt;
    if (this.powerupTimer <= 0 && this.powerups.filter((p) => p.alive).length < 3) {
      const pt = pickRandomSpawnPoint(this.spawnPoints);
      const types = Object.values(POWERUP_TYPES);
      this.powerups.push(new PowerUp(pt.x, pt.y, types[(Math.random() * types.length) | 0]));
      this.powerupTimer = 16 + Math.random() * 12;
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].life -= dt;
      if (this.explosions[i].life <= 0) {
        this.explosions[i] = this.explosions[this.explosions.length - 1];
        this.explosions.pop();
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (!this.enemies[i].alive) {
        if (this.enemies[i].type === 'boss') {
          this.bossDefeated = true;
          this.bossActive = false;
          this.allWavesDone = true;
        }
        this.enemies[i] = this.enemies[this.enemies.length - 1];
        this.enemies.pop();
      }
    }

    this.mines = this.mines.filter((m) => m.alive);
    this.powerups = this.powerups.filter((p) => p.alive);

    const shake = this.effects.getCameraOffset();
    this.camera.x = this.player.x - this.canvas.width / 2 + shake.x;
    this.camera.y = this.player.y - this.canvas.height / 2 + shake.y;
    const maxCamX = Math.max(0, this.map[0].length * TILE_SIZE - this.canvas.width);
    const mapMaxY = Math.max(0, this.map.length * TILE_SIZE - this.canvas.height);
    // En móvil dejamos que la cámara avance un poco más allá del borde
    // inferior: el soldado queda por encima del joystick y de los botones.
    const portraitTouch = this.touch?.enabled && this.canvas.height > this.canvas.width;
    const bottomClearance = this.touch?.enabled ? (portraitTouch ? 220 : 145) : 0;
    const maxCamY = mapMaxY + bottomClearance;
    this.camera.x = Math.max(0, Math.min(this.camera.x, maxCamX));
    this.camera.y = Math.max(0, Math.min(this.camera.y, maxCamY));

    this.syncMortarState();
    this.checkVictory(dt);

    if (this.state === 'playing' && this.briefingTimer <= 0) {
      this.autoSaveTimer -= dt;
      if (this.autoSaveTimer <= 0) {
        this.persistMissionSave();
        this.autoSaveTimer = 30;
      }
    }

    this.input.clearFrame();
    this.frameCount++;
  }

  updateWaves(dt) {
    if (this.allWavesDone && this.bossDefeated) return;
    if (this.bossActive) return;

    if (this.waveActive && this.enemiesToSpawn <= 0 && this.enemies.length === 0) {
      this.waveActive = false;
      this._spawnStuckTimer = 0;
      if (this.wave >= this.level.waves.length && !this.bossSpawned) {
        this.spawnBoss();
        this.bossSpawned = true;
        this.bossActive = true;
      } else if (this.wave < this.level.waves.length) {
        this.waveTimer = 3;
        this.preWaveAlertShown = false;
      }
    }

    if (this.hasWoundedCompanions()) return;

    if (!this.waveActive) {
      this.waveTimer -= dt;
      if (this.waveTimer <= 3 && this.waveTimer > 0 && this.wave < this.level.waves.length && !this.preWaveAlertShown) {
        this.showAlert('⚠ AVISO: Fuerzas inglesas en movimiento', 'attack', 3);
        this.preWaveAlertShown = true;
      }
      if (this.waveTimer <= 0 && this.wave < this.level.waves.length) {
        this.wave++;
        if (this.wave !== this.lastWaveNotified) {
          this.lastWaveNotified = this.wave;
          this.tutorial?.notify('wave_start');
        }
        this.waveActive = true;
        this.enemiesToSpawn = scaleWaveEnemyCount(
          this.level.waves[this.wave - 1].count,
          this.modifiers,
        );
        this.spawnTimer = 0.5;
        this.preWaveAlertShown = false;
        this._spawnStuckTimer = 0;
        this.showAlert(`⚠ OLEADA ${this.wave} — ¡LOS INGLESES ATACAN!`, 'attack', 4);
      }
    }

    if (this.waveActive && this.enemiesToSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.spawnPoints.length > 0) {
        const minDist = this.touch?.active ? 120 : 200;
        let spawn = pickRandomSpawnPoint(this.spawnPoints);
        let dist = Math.hypot(spawn.x - this.player.x, spawn.y - this.player.y);
        if (dist <= minDist) {
          const farthest = this.spawnPoints.reduce((best, p) => {
            const d = Math.hypot(p.x - this.player.x, p.y - this.player.y);
            return d > best.d ? { p, d } : best;
          }, { p: spawn, d: dist });
          spawn = farthest.p;
          dist = farthest.d;
        }
        const forceSpawn = this._spawnStuckTimer >= 4;
        if (dist > minDist || forceSpawn) {
          const type = this.pickEnemyType();
          if (type === 'soldier' && Math.random() < 0.18 && this.enemiesToSpawn >= 2) {
            const partner = this.spawnPoints
              .filter((p) => Math.hypot(p.x - spawn.x, p.y - spawn.y) >= 28)
              .filter((p) => Math.hypot(p.x - this.player.x, p.y - this.player.y) > minDist)
              .filter((p) => this.enemies.every((enemy) =>
                Math.hypot(p.x - enemy.x, p.y - enemy.y) >= 30))
              .sort((a, b) => Math.hypot(a.x - spawn.x, a.y - spawn.y)
                - Math.hypot(b.x - spawn.x, b.y - spawn.y))[0];
            this.enemies.push(createEnemy('soldier', spawn.x, spawn.y, this.level.id));
            if (partner) {
              this.enemies.push(createEnemy('soldier', partner.x, partner.y, this.level.id));
              this.enemiesToSpawn -= 2;
            } else {
              this.enemiesToSpawn--;
            }
          } else {
            this.enemies.push(createEnemy(type, spawn.x, spawn.y, this.level.id));
            this.enemiesToSpawn--;
          }
          this._spawnStuckTimer = 0;
        } else {
          this._spawnStuckTimer += dt;
        }
        this.spawnTimer = scaleSpawnIntervalMs(
          this.level.waves[this.wave - 1].interval,
          this.modifiers,
        ) / 1000;
      }
    }
  }

  checkMineCollisions() {
    for (const mine of this.mines) {
      if (!mine.alive) continue;
      if (Math.hypot(this.player.x - mine.x, this.player.y - mine.y) < mine.radius + 10) {
        mine.alive = false;
        this.player.takeDamage(mine.damage);
        this.doExplosion(mine.x, mine.y, 40, 30);
      }
    }
  }

  checkPowerupCollisions() {
    for (const pu of this.powerups) {
      if (!pu.alive) continue;
      if (Math.hypot(this.player.x - pu.x, this.player.y - pu.y) < pu.radius + 10) {
        pu.apply(this.player);
        pu.alive = false;
      }
    }
  }

  handleCollisions() {
    for (const bullet of this.bullets) {
      if (!bullet.alive) continue;
      if (bullet.owner === 'player' || bullet.owner === 'ally') {
        for (const enemy of this.enemies) {
          if (!enemy.alive) continue;
          const hitR = enemy.getHitRadius ? enemy.getHitRadius() : 14;
          if (Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y) < hitR) {
            bullet.alive = false;
            if (bullet.explosive) {
              this.doExplosion(bullet.x, bullet.y, bullet.radius, bullet.damage, bullet.owner);
            }
            else {
              const wasAlive = enemy.alive;
              enemy.takeDamage(bullet.damage);
              if (!enemy.alive && wasAlive) {
                this.registerEnemyKill(enemy, bullet.owner);
                this.effects.addKillMarker(enemy.x, enemy.y, enemy.type === 'boss');
              }
            }
            break;
          }
        }
      } else if (bullet.owner === 'enemy') {
        if (Math.hypot(bullet.x - this.player.x, bullet.y - this.player.y) < 14) {
          bullet.alive = false;
          if (bullet.explosive) this.doExplosionOnTeam(bullet.x, bullet.y, bullet.radius, bullet.damage);
          else this.damagePlayer(bullet.damage);
          continue;
        }
        for (const ally of this.allies) {
          if (!ally.active || !ally.alive) continue;
          if (Math.hypot(bullet.x - ally.x, bullet.y - ally.y) < 14) {
            bullet.alive = false;
            if (bullet.explosive) this.doExplosionOnTeam(bullet.x, bullet.y, bullet.radius, bullet.damage);
            else this.applyAllyDamage(ally, bullet.damage);
            break;
          }
        }
      }
    }
  }

  doExplosionOnTeam(x, y, radius, damage) {
    this.explosions.push({ x, y, radius, life: 0.35 });
    this.audio.playExplosion();
    this.effects.addExplosionShake(x, y, radius, this.player.x, this.player.y);
    const pd = Math.hypot(x - this.player.x, y - this.player.y);
    if (pd < radius) this.damagePlayer(damage * (1 - pd / radius));
    for (const ally of this.allies) {
      if (!ally.active || !ally.alive) continue;
      const d = Math.hypot(x - ally.x, y - ally.y);
      if (d < radius) this.applyAllyDamage(ally, damage * (1 - d / radius));
    }
  }

  doExplosion(x, y, radius, damage, source = 'player') {
    this.explosions.push({ x, y, radius, life: 0.3 });
    this.audio.playExplosion();
    this.effects.addExplosionShake(x, y, radius, this.player.x, this.player.y);
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const dist = Math.hypot(x - enemy.x, y - enemy.y);
      if (dist < radius) {
        const wasAlive = enemy.alive;
        enemy.takeDamage(damage * (1 - dist / radius));
        if (!enemy.alive && wasAlive) {
          this.registerEnemyKill(enemy, source);
          this.effects.addKillMarker(enemy.x, enemy.y, enemy.type === 'boss');
        }
      }
    }
  }

  checkVictory(dt = 0.016) {
    if (!this.allWavesDone || !this.bossDefeated) return;

    this._victoryHintTimer -= dt;

    if (this.hasWoundedCompanions()) {
      if (this._victoryHintTimer <= 0) {
        this.showAlert('Curá a los compañeros heridos [E] para completar la misión', 'attack', 5);
        this._victoryHintTimer = 14;
      }
      return;
    }

    const allSaved = this.allies.every((a) => a.rescued && !a.wounded);
    const mortarOk = this.level.mortarOperator == null || this.mortar?.placed;

    if (!mortarOk) {
      if (this._victoryHintTimer <= 0) {
        this.showAlert('Colocá el mortero: [M] y tocá una trinchera verde en el mapa', 'attack', 5);
        this._victoryHintTimer = 14;
      }
      return;
    }

    if (allSaved && mortarOk) {
      this.tutorial?.notify('victory');
      this.state = 'victory';
    }
  }

  getMortarOperator() {
    const idx = this.level?.mortarOperator;
    if (idx == null) return null;
    return this.allies[idx] ?? null;
  }

  syncAlliesRescued() {
    this.alliesRescued = this.allies.filter((a) => a.rescued).length;
  }

  syncMortarState() {
    if (!this.mortar?.placed) return;
    const op = this.getMortarOperator();
    this.mortar.active = !!(op?.rescued && !op.wounded && op.active);
  }

  canPlaceMortarAt(wx, wy) {
    if (!this.player || !this.map) return false;
    const op = this.getMortarOperator();
    if (!op?.rescued || op.wounded || this.mortar?.placed) return false;
    const distPlayer = Math.hypot(wx - this.player.x, wy - this.player.y);
    if (distPlayer > MORTAR_PLACE_RANGE || distPlayer < MORTAR_MIN_DIST_PLAYER) return false;
    return !checkCollision(this.map, wx, wy, 14);
  }

  placeMortar(wx, wy) {
    const op = this.getMortarOperator();
    if (!op) return;
    this.mortar = new MortarEmplacement(wx, wy);
    if (getTileAt(this.map, wx, wy) === TILE.TRENCH) {
      this.missionStats.mortarOnTrench = true;
    }
    op.mortarTargetX = wx;
    op.mortarTargetY = wy;
    op.movingToMortar = true;
    op.atMortar = false;
    this.tutorial?.notify('mortar_placed');
    this.showAlert('✓ Mortero desplegado — el artillero tomará posición y disparará solo', 'attack', 4);
  }

  findMortarTarget() {
    if (!this.mortar?.placed) return null;
    let best = null;
    let bestScore = -Infinity;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const d = Math.hypot(enemy.x - this.mortar.x, enemy.y - this.mortar.y);
      if (d > MORTAR_FIRE_RANGE) continue;
      const score = (enemy.type === 'boss' ? 1000 : 0)
        + (enemy.type === 'cannon' || enemy.type === 'vehicle' ? 200 : 0)
        - d;
      if (score > bestScore) {
        bestScore = score;
        best = enemy;
      }
    }
    return best;
  }

  emitCombatSmoke(dt) {
    for (const enemy of this.enemies) {
      if (!enemy.alive || !enemy.smokeEmit) continue;
      const intensity = enemy.type === 'cannon' ? 1.5
        : enemy.type === 'vehicle' ? 1.2
          : enemy.type === 'boss' ? 1.3
            : enemy.type === 'sniper' ? 0.9 : 0.65;
      this.effects.addGunSmoke(enemy.x, enemy.y, enemy.angle, intensity);
      enemy.smokeEmit = false;
    }
    for (const ally of this.allies) {
      if (!ally.smokeEmit) continue;
      this.effects.addGunSmoke(ally.x, ally.y, ally.angle, 0.55);
      ally.smokeEmit = false;
    }

    this._vehicleExhaustTimer -= dt;
    if (this._vehicleExhaustTimer <= 0) {
      for (const enemy of this.enemies) {
        if (enemy.type !== 'vehicle' || !enemy.alive) continue;
        this.effects.addExhaustSmoke(enemy.x, enemy.y, enemy.angle);
      }
      this._vehicleExhaustTimer = 0.35;
    }
  }

  updateAutoMortar() {
    if (!this.mortar?.placed || !this.mortar.active || !this.mortar.canFire()) return;
    const op = this.getMortarOperator();
    if (!op?.atMortar || op.wounded) return;

    const target = this.findMortarTarget();
    if (target) {
      op.angle = Math.atan2(target.y - op.y, target.x - op.x);
    }
    if (!target || !this.mortar.canFire()) return;

    this.mortarShells.push(this.mortar.fireAt(target.x, target.y));
    this.missionStats.mortarShots++;
    this.effects.addGunSmoke(this.mortar.x, this.mortar.y - 8, op.angle, 1.8);
    if (!this.mortarAutoFiredOnce) {
      this.mortarAutoFiredOnce = true;
      this.tutorial?.notify('mortar_fire');
    }
    this.audio.playGrenadeThrow();
  }

  handleMortarInput() {
    if (this.level?.mortarOperator == null) {
      this.mortarMode = false;
      return;
    }
    const op = this.getMortarOperator();
    const canPlace = !!op?.rescued && !op.wounded && !this.mortar?.placed;
    const touchMode = !!this.touch?.enabled;

    if (touchMode) {
      if (this.input.wasPressed('KeyM')) {
        if (canPlace) this.mortarMode = !this.mortarMode;
        else this.mortarMode = false;
      }
    } else {
      this.mortarMode = this.input.isDown('KeyM') && canPlace;
    }

    if (this.touch?.enabled) {
      document.body.classList.toggle('mortar-mode', this.mortarMode);
    }

    if (!canPlace) this.mortarMode = false;

    if (!this.mortarMode || !this.input.mouse.justPressed || this.mortar?.placed) return;

    const wx = this.input.mouse.x + this.camera.x;
    const wy = this.input.mouse.y + this.camera.y;
    if (this.canPlaceMortarAt(wx, wy)) {
      this.placeMortar(wx, wy);
      if (touchMode) this.mortarMode = false;
    }
  }

  updateRecapture(dt) {
    for (const ally of this.allies) {
      if (!ally.rescued || !ally.alive || ally.wounded) continue;
      let enemyNear = false;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - ally.x, e.y - ally.y) < RECAPTURE_RANGE) {
          enemyNear = true;
          break;
        }
      }
      if (enemyNear) {
        ally.recaptureTimer += dt;
        if (ally.recaptureTimer >= RECAPTURE_TIME) this.recaptureAlly(ally);
      } else {
        ally.recaptureTimer = Math.max(0, ally.recaptureTimer - dt * 1.5);
      }
    }
  }

  recaptureAlly(ally) {
    const wasMortarOp = ally.isMortarOperator;
    ally.recapture();
    this.missionStats.recaptures++;
    this.syncAlliesRescued();
    if (wasMortarOp && this.mortar) this.mortar.active = false;
    this.tutorial?.notify('recapture');
    this.showAlert('⚠ COMPAÑERO RECAPTURADO — ¡Rescatálo de nuevo!', 'attack', 4);
  }

  render() {
    if (!['playing', 'paused', 'ammo-shop', 'victory', 'defeat'].includes(this.state)) return;
    if (!this.map || !this.mapCache) return;

    if (this.combatMode === 'aire') {
      this.renderAirCombat();
      this.frameCount = (this.frameCount || 0) + 1;
      return;
    }
    if (this.combatMode === 'agua') {
      this.renderWaterCombat();
      this.frameCount = (this.frameCount || 0) + 1;
      return;
    }

    const renderCam = this.camera;

    drawSkyBackground(this.ctx, this.canvas.width, this.canvas.height, this.atmosphere, this.frameTime);
    drawMapCached(this.ctx, this.mapCache, renderCam, this.canvas.width, this.canvas.height);
    drawMapAmbience(this.ctx, this.map, renderCam, this.canvas.width, this.canvas.height, this.frameTime);

    this.ctx.save();
    this.ctx.translate(-renderCam.x, -renderCam.y);

    for (const mine of this.mines) mine.draw(this.ctx);
    for (const pu of this.powerups) pu.draw(this.ctx);
    if (this.mortar?.placed) this.mortar.draw(this.ctx);
    for (const shell of this.mortarShells) shell.draw(this.ctx);
    for (const ally of this.allies) ally.draw(this.ctx);
    for (const enemy of this.enemies) enemy.draw(this.ctx);
    this.player.draw(this.ctx);
    for (const g of this.grenades) g.draw(this.ctx);
    for (const bullet of this.bullets) bullet.draw(this.ctx);
    for (const exp of this.explosions) drawExplosion(this.ctx, exp.x, exp.y, exp.radius);
    this.effects.drawWorldMarkers(this.ctx, renderCam);

    this.ctx.restore();

    if (this.weather?.fogActive) {
      drawFogVision(this.ctx, this.player, renderCam, this.canvas.width, this.canvas.height, this.weather.fogIntensity);
    }
    this.weather?.drawOverlay(this.ctx, this.canvas.width, this.canvas.height);

    drawAtmosphereTint(this.ctx, this.canvas.width, this.canvas.height, this.atmosphere);
    drawAtmosphericVignette(this.ctx, this.canvas.width, this.canvas.height);
    this.effects.drawScreenOverlay(this.ctx, this.canvas.width, this.canvas.height);

    if (this.state !== 'paused' && this.briefingTimer <= 0 && this.state !== 'ammo-shop') {
      if (this.mortarMode) {
        const wx = this.input.mouse.x + renderCam.x;
        const wy = this.input.mouse.y + renderCam.y;
        drawMortarPreview(
          this.ctx, renderCam, this.player, wx, wy,
          this.mortar, this.canPlaceMortarAt(wx, wy),
          this.touch?.enabled,
        );
      } else {
        drawCrosshair(this.ctx, this.input.mouse.x, this.input.mouse.y);
      }
    }

    if (this.player?.isOutOfAmmo() && this.state === 'playing') {
      drawOutOfAmmoHint(this.ctx, this.canvas.width, this.canvas.height, this.player.weapon.name);
    }

    if (this.hasWoundedCompanions() && this.state === 'playing' && this.briefingTimer <= 0) {
      drawWoundedHint(this.ctx, this.canvas.width, this.canvas.height);
      const wounded = this.getNearestWoundedAlly();
      drawWoundedPointer(
        this.ctx, wounded, renderCam,
        this.canvas.width, this.canvas.height, this.frameTime,
      );
    }

    const tutorialHint = this.tutorial?.getHint();
    if (tutorialHint && this.state === 'playing' && this.briefingTimer <= 0) {
      drawTutorialHint(
        this.ctx, tutorialHint, this.canvas.width, this.canvas.height,
        this.hasWoundedCompanions(),
      );
    }

    if (this.briefingTimer > 0) {
      drawMissionBriefing(
        this.ctx, this.level, this.briefingTimer, this.briefingDuration,
        this.canvas.width, this.canvas.height,
      );
    } else if (this.bannerTimer > 0) {
      drawLevelBanner(this.ctx, this.bannerText, this.bannerTimer, this.canvas.width, this.canvas.height);
    }

    if (!this.hasWoundedCompanions()) {
      const portrait = this.canvas.height > this.canvas.width;
      const maxShow = portrait ? 2 : 3;
      const step = portrait ? 48 : 54;
      let alertOffset = 0;
      for (const alert of this.alerts.slice(-maxShow)) {
        drawWarningSign(
          this.ctx, alert.text, alert.type, alert.timer, alert.duration,
          this.canvas.width, this.canvas.height, this.frameTime, alertOffset,
        );
        alertOffset += step;
      }
    }

    if (this.minimapCache && this.frameCount % 2 === 0) {
      drawMinimap(this.minimapCtx, this.minimapCache, this.player, this.allies, this.enemies);
    }

    this.hud.update(
      this.player, this.wave, this.kills, this.playerKills, this.allyKills, this.allies,
      this.weather, this.bossActive, this.mortar,
    );
    this.missionTracker.update(this);
  }

  loop(timestamp) {
    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;
    try { this.update(dt); this.render(); } catch (err) { console.error('Error en el juego:', err); }
    requestAnimationFrame((t) => this.loop(t));
  }

  run() {
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }
}

function createExitGuard(game) {
  const screen = document.getElementById('exit-confirm-screen');
  const cancelBtn = document.getElementById('btn-exit-cancel');
  const confirmBtn = document.getElementById('btn-exit-confirm');
  let armed = false;
  let allowNextPop = false;

  const hideDialog = () => {
    screen?.classList.remove('active');
    screen?.setAttribute('aria-hidden', 'true');
  };

  const showDialog = () => {
    screen?.classList.add('active');
    screen?.setAttribute('aria-hidden', 'false');
    cancelBtn?.focus();
  };

  const arm = () => {
    if (armed) return;
    armed = true;
    try {
      window.history.pushState({ malvinasMissionGuard: true }, '', window.location.href);
    } catch {
      // Algunos navegadores embebidos pueden bloquear history.pushState.
    }
  };

  const disarm = () => {
    if (!armed) return;
    armed = false;
    hideDialog();
    allowNextPop = true;
    try {
      window.history.back();
    } catch {
      allowNextPop = false;
    }
  };

  window.addEventListener('popstate', () => {
    if (allowNextPop) {
      allowNextPop = false;
      return;
    }
    if (!armed) return;

    const missionInProgress = ['playing', 'paused', 'ammo-shop'].includes(game.state);
    if (!missionInProgress) {
      armed = false;
      hideDialog();
      return;
    }

    // El gesto Atrás ya ocurrió; reponemos la entrada para que no se cierre
    // la app antes de que el jugador confirme.
    try {
      window.history.pushState({ malvinasMissionGuard: true }, '', window.location.href);
    } catch {
      // El diálogo sigue protegiendo la acción aunque no se pueda reponer.
    }
    game.persistMissionSave();
    showDialog();
  });

  cancelBtn?.addEventListener('click', () => {
    hideDialog();
  });

  confirmBtn?.addEventListener('click', () => {
    game.persistMissionSave();
    hideDialog();
    armed = false;
    allowNextPop = true;
    try {
      window.history.back();
    } catch {
      allowNextPop = false;
    }
    // En una TWA/PWA puede cerrar la ventana; en un navegador común
    // window.close() simplemente no tiene efecto por seguridad.
    window.setTimeout(() => {
      try { window.close(); } catch { /* navegador normal */ }
    }, 80);
  });

  return { arm, disarm };
}

export function initGame() {
  const canvas = document.getElementById('game-canvas');
  const minimap = document.getElementById('minimap');
  const game = new Game(canvas, minimap);
  const exitGuard = createExitGuard(game);

  const menu = new MenuManager(LEVELS, {
    onStart: (levelId, frontId = 'tierra') => {
      clearMissionSave();
      exitGuard.arm();
      game.unlockAudio().then(() => {
        game.startLevel(levelId, null, frontId);
        const catalog = frontId === 'aire' ? AIR_LEVELS
          : frontId === 'agua' ? WATER_LEVELS
          : LEVELS;
        game.showBanner(catalog[levelId]?.name || 'Misión');
      });
    },
    onContinueMission: () => {
      const save = loadMissionSave();
      if (!save || save.version !== 1) return;
      exitGuard.arm();
      game.ensureAudio();
      game.startLevel(save.levelId, save);
      game.showBanner(LEVELS[save.levelId].name, true);
    },
    onContinue: (snapshot) => {
      exitGuard.arm();
      game.ensureAudio();
      game.startLevel(snapshot.levelId, snapshot);
      game.showBanner(LEVELS[snapshot.levelId].name, true);
    },
    onShowMenu: () => game.startMenuMusic(),
    onPauseResume: () => game.togglePause(),
    onPauseRetry: () => {
      clearMissionSave();
      exitGuard.arm();
      game.ensureAudio();
      const front = game.combatMode === 'aire' || game.combatMode === 'agua'
        ? game.combatMode
        : 'tierra';
      game.startLevel(game.level.id, null, front);
      game.showBanner(game.level.name);
    },
    onPauseMenu: () => {
      exitGuard.disarm();
      game.persistMissionSave();
      game.pauseToMenu();
      menu.showMenu();
    },
    onToggleMute: () => {
      game.ensureAudio();
      return game.audio.toggleMute();
    },
    getMuteState: () => !game.audio.isMuted(),
    onAmmoPurchased: () => game.completeAmmoPurchase(),
    onAmmoShopClose: () => game.closeAmmoShop(),
    getSnapshot: () => game.defeatSnapshot,
  });

  game.menuRef = menu;

  const unlockScreen = document.getElementById('audio-unlock-screen');
  const unlockBtn = document.getElementById('btn-audio-unlock');

  const doUnlock = async () => {
    try {
      await game.unlockAudio();
    } catch (err) {
      console.warn('No se pudo activar el audio:', err);
    }
    unlockScreen?.classList.remove('active');
    menu.showFrontSelect();
  };

  unlockBtn?.addEventListener('click', doUnlock);
  unlockScreen?.addEventListener('click', (e) => {
    if (e.target === unlockScreen) doUnlock();
  });

  const origUpdate = game.update.bind(game);
  game.update = function (dt) {
    origUpdate(dt);
    if (game.state === 'victory') {
      exitGuard.disarm();
      const catalogLen = game.combatMode === 'aire' ? AIR_LEVELS.length
        : game.combatMode === 'agua' ? WATER_LEVELS.length
        : LEVELS.length;
      const isFinal = game.level.id >= catalogLen - 1;
      const stats = game.getMissionStats();
      clearMissionSave();
      recordMissionVictory(stats, game.level.id);
      menu.notifyMissionAchievements(stats, game.level.id, stats.bonus);
      game.audio.playVictory(isFinal);
      game.startMenuMusic();
      menu.showVictory(game.level, stats);
      game.state = 'menu-pause';
    } else if (game.state === 'defeat') {
      exitGuard.disarm();
      clearMissionSave();
      game.startMenuMusic();
      menu.showDefeat(game.defeatSnapshot);
      game.state = 'menu-pause';
    }
  };

  game.run();
  window.__malvinasReady = true;
  return game;
}
