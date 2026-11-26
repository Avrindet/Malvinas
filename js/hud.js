import {
  ABONO_CONFIG, AMMO_SHOP_CONFIG, AIRCRAFT_SHOP_CONFIG, DONATION_CONFIG, SITE_CONFIG,
} from './config.js';
import {
  getPaymentSetupStatus, logPaymentSetupWarnings, openPaymentUrl, openDonationUrl,
} from './payments.js';
import { shareGame } from './share.js';
import {
  drawIslandsMap, loadLiberatedRegions, saveLiberatedRegion,
} from './islands-map.js';
import {
  loadCampaignStats, renderStatsGrid,
} from './campaign-stats.js';
import {
  hasMissionSave, getMissionSaveSummary, formatSaveTime,
} from './mission-save.js';
import { renderBonusObjectivesHtml } from './bonus-objectives.js';
import { FALLEN_COUNT, renderTributeHtml } from './credits.js';
import {
  recordMissionAchievements,
  recordTributeViewed,
  renderAchievementsHtml,
  renderProfileStatsHtml,
  showAchievementToast,
  syncStatAchievements,
} from './achievements.js';
import {
  DIFFICULTIES,
  loadDifficultyId,
  saveDifficultyId,
} from './difficulty.js';
import {
  FRONTS, FRONT_IDS, getFront, loadSelectedFrontId, saveSelectedFrontId,
  loadConqueredFronts, saveConqueredFront, getRemainingFronts,
  allFrontsConquered, getFrontStatusLabel,
} from './fronts.js';
import { AIR_LEVELS } from './air-levels.js';
import { WATER_LEVELS } from './water-levels.js';
import {
  AIRCRAFT, getAircraft, loadSelectedAircraftId, saveSelectedAircraftId,
  drawAircraftPreview, isAircraftUnlocked, unlockAircraft,
} from './aircraft.js';

export class HUD {
  constructor() {
    this.healthFill = document.getElementById('health-fill');
    this.healthValue = document.getElementById('health-value');
    this.statWave = document.getElementById('stat-wave');
    this.statKills = document.getElementById('stat-kills');
    this.statPlayerKills = document.getElementById('stat-player-kills');
    this.statAllyKills = document.getElementById('stat-ally-kills');
    this.statAllies = document.getElementById('stat-allies');
    this.statGrenades = document.getElementById('stat-grenades');
    this.statWeather = document.getElementById('stat-weather');
    this.ammoCurrent = document.getElementById('ammo-current');
    this.ammoReserve = document.getElementById('ammo-reserve');
    this.weaponLabel = document.getElementById('weapon-label');
    this.weaponSlots = document.querySelectorAll('.weapon-slot');
    this.last = {};
  }

  update(player, wave, kills, playerKills, allyKills, allies, weather, bossActive, mortar) {
    const health = Math.ceil(player.health);
    const pct = (player.health / player.maxHealth) * 100;
    const ammo = player.ammoState;
    const clipText = player.reloading ? '...' : String(ammo.clip);
    const weaponName = player.weapon.name;
    const weatherText = bossActive ? '⚠ JEFE' : (weather?.getLabel() || '—');
    const totalAllies = allies?.length ?? 0;
    const freeAllies = allies?.filter((a) => a.rescued && !a.wounded).length ?? 0;
    const woundedCount = allies?.filter((a) => a.rescued && a.wounded).length ?? 0;
    const alliesText = totalAllies ? `${freeAllies}/${totalAllies}` : '0';
    const mortarText = woundedCount > 0
      ? `${woundedCount} herido(s) — curá con [E]`
      : mortar?.placed
      ? (mortar.active ? 'Mortero — fuego automático' : 'Mortero sin operador')
      : (allies?.some((a) => a.isMortarOperator && a.rescued) ? 'M: colocar mortero' : '—');

    if (this.last.pct !== pct) {
      this.healthFill.style.width = `${pct}%`;
      this.last.pct = pct;
    }
    if (this.last.health !== health) {
      this.healthValue.textContent = health;
      this.last.health = health;
    }
    if (this.last.wave !== wave) {
      this.statWave.textContent = wave;
      this.last.wave = wave;
    }
    if (this.last.kills !== kills) {
      this.statKills.textContent = kills;
      this.last.kills = kills;
    }
    if (this.last.playerKills !== playerKills) {
      this.statPlayerKills.textContent = playerKills;
      this.last.playerKills = playerKills;
    }
    if (this.last.allyKills !== allyKills) {
      this.statAllyKills.textContent = allyKills;
      this.last.allyKills = allyKills;
    }
    if (this.last.allies !== alliesText) {
      this.statAllies.textContent = alliesText;
      this.statAllies.title = mortarText;
      this.last.allies = alliesText;
    }
    if (this.last.grenades !== player.grenades) {
      this.statGrenades.textContent = player.grenades;
      this.last.grenades = player.grenades;
    }
    if (this.last.weather !== weatherText) {
      this.statWeather.textContent = weatherText;
      this.last.weather = weatherText;
    }
    if (this.last.clip !== clipText) {
      this.ammoCurrent.textContent = clipText;
      this.last.clip = clipText;
    }
    if (this.last.reserve !== ammo.reserve) {
      this.ammoReserve.textContent = ammo.reserve;
      this.ammoReserve.style.color = ammo.reserve <= 0 && ammo.clip <= 0 ? '#e74c3c' : '';
      this.last.reserve = ammo.reserve;
    }
    if (this.last.weaponName !== weaponName) {
      this.weaponLabel.textContent = weaponName;
      this.last.weaponName = weaponName;
    }
    if (this.last.weaponIndex !== player.weaponIndex) {
      this.weaponSlots.forEach((slot, i) => {
        slot.classList.toggle('active', i === player.weaponIndex);
      });
      this.last.weaponIndex = player.weaponIndex;
    }
  }
}

export class MenuManager {
  constructor(levels, callbacks) {
    this.levels = levels;
    this.onStart = callbacks.onStart;
    this.onContinueMission = callbacks.onContinueMission;
    this.onContinue = callbacks.onContinue;
    this.onPauseResume = callbacks.onPauseResume;
    this.onPauseRetry = callbacks.onPauseRetry;
    this.onPauseMenu = callbacks.onPauseMenu;
    this.onToggleMute = callbacks.onToggleMute;
    this.getMuteState = callbacks.getMuteState;
    this.onShowMenu = callbacks.onShowMenu;
    this.onAmmoPurchased = callbacks.onAmmoPurchased;
    this.onAmmoShopClose = callbacks.onAmmoShopClose;
    this.getSnapshot = callbacks.getSnapshot;
    this.selectedLevel = 0;
    this.unlockedLevels = this.loadProgress();
    this.liberatedRegions = loadLiberatedRegions();
    this.mapPulse = 0;
    this.pendingAbono = false;
    this.campaignStats = loadCampaignStats();
    this._creditsReturnTo = 'menu';
    this._lastVictoryLevel = null;
    this.selectedDifficulty = loadDifficultyId();
    this.selectedFrontId = loadSelectedFrontId();
    this.conqueredFronts = loadConqueredFronts();
    this._pendingFrontId = this.selectedFrontId;

    this.menuScreen = document.getElementById('menu-screen');
    this.frontSelectScreen = document.getElementById('front-select-screen');
    this.victoryScreen = document.getElementById('victory-screen');
    this.campaignVictoryScreen = document.getElementById('campaign-victory-screen');
    this.creditsScreen = document.getElementById('credits-screen');
    this.profileScreen = document.getElementById('profile-screen');
    this.pauseScreen = document.getElementById('pause-screen');
    this.defeatScreen = document.getElementById('defeat-screen');
    this.abonoScreen = document.getElementById('abono-screen');
    this.ammoShopScreen = document.getElementById('ammo-shop-screen');
    this.aircraftShopScreen = document.getElementById('aircraft-shop-screen');
    this.pendingAircraftId = null;
    this.levelSelect = document.getElementById('level-select');
    this.difficultyOptions = document.getElementById('difficulty-options');
    this.frontSelectOptions = document.getElementById('front-select-options');
    this.frontSwitcherOptions = document.getElementById('front-switcher-options');
    this.frontComingSoon = document.getElementById('front-coming-soon');
    this.menuMapCanvas = document.getElementById('menu-map');
    this.victoryMapCanvas = document.getElementById('victory-map');
    this.campaignMapCanvas = document.getElementById('campaign-map');
    this.btnPauseMute = document.getElementById('btn-pause-mute');
    this.btnContinueMission = document.getElementById('btn-continue-mission');
    this.btnStart = document.getElementById('btn-start');

    document.getElementById('btn-start').addEventListener('click', () => {
      if (!this.isCurrentFrontPlayable()) {
        this.showFrontSelect();
        return;
      }
      this.hideAll();
      this.onStart(this.selectedLevel, this.selectedFrontId);
    });

    document.getElementById('btn-front-continue')?.addEventListener('click', () => {
      this.applyFrontSelection(this._pendingFrontId);
      this.showMenu();
    });

    document.getElementById('btn-front-pick-again')?.addEventListener('click', () => {
      this.showFrontSelect();
    });

    document.getElementById('btn-campaign-next-front')?.addEventListener('click', () => {
      this.showFrontSelect();
    });

    document.querySelectorAll('.btn-donate').forEach((btn) => {
      btn.addEventListener('click', () => openDonationUrl(DONATION_CONFIG));
    });

    this.btnContinueMission?.addEventListener('click', () => {
      if (!hasMissionSave()) return;
      this.hideAll();
      this.onContinueMission?.();
    });

    document.getElementById('btn-pause-resume').addEventListener('click', () => {
      this.hidePause();
      this.onPauseResume();
    });
    document.getElementById('btn-pause-retry').addEventListener('click', () => {
      this.hideAll();
      this.onPauseRetry();
    });
    document.getElementById('btn-pause-menu').addEventListener('click', () => {
      this.hideAll();
      this.onPauseMenu();
    });
    document.getElementById('btn-pause-mute').addEventListener('click', () => {
      const on = this.onToggleMute();
      this.updateMuteButton(on);
    });
    document.getElementById('btn-campaign-menu').addEventListener('click', () => {
      // No reiniciamos frentes conquistados: el progreso multi-frente se conserva.
      this.campaignStats = loadCampaignStats();
      this.showMenu();
    });

    document.getElementById('btn-campaign-credits')?.addEventListener('click', () => {
      this._creditsReturnTo = 'campaign';
      this.showCredits();
    });

    document.getElementById('btn-tribute')?.addEventListener('click', () => {
      this._creditsReturnTo = 'menu';
      this.showCredits();
    });

    document.getElementById('btn-profile')?.addEventListener('click', () => {
      this.showProfile();
    });

    document.getElementById('btn-profile-close')?.addEventListener('click', () => {
      this.showMenu();
    });

    document.getElementById('btn-share-menu')?.addEventListener('click', () => {
      shareGame();
    });

    document.getElementById('btn-share-victory')?.addEventListener('click', () => {
      const level = this._lastVictoryLevel;
      const region = level ? ` Recuperé ${level.name}.` : '';
      shareGame({
        text: `¡Victoria en Malvinas!${region} ${SITE_CONFIG.shareText}`,
      });
    });

    document.getElementById('btn-share-campaign')?.addEventListener('click', () => {
      const front = this.getCurrentFront();
      shareGame({
        text: `¡Conquisté ${front.conquerLabel} en Malvinas! La reivindicación continúa por tierra, aire y agua. ${SITE_CONFIG.shareText}`,
      });
    });

    document.getElementById('btn-credits-close')?.addEventListener('click', () => {
      this.creditsScreen.classList.remove('active');
      if (this._creditsReturnTo === 'campaign') {
        this.campaignVictoryScreen.classList.add('active');
      } else {
        this.showMenu();
      }
    });

    document.getElementById('btn-next').addEventListener('click', () => {
      this.hideAll();
      const catalog = this.getActiveLevels();
      const next = Math.min(this.selectedLevel + 1, catalog.length - 1);
      this.selectedLevel = next;
      this.onStart(next, this.selectedFrontId);
    });

    document.getElementById('btn-menu').addEventListener('click', () => this.showMenu());
    document.getElementById('btn-retry').addEventListener('click', () => {
      this.hideAll();
      this.onStart(this.selectedLevel, this.selectedFrontId);
    });
    document.getElementById('btn-menu-defeat').addEventListener('click', () => this.showMenu());
    document.getElementById('btn-abono').addEventListener('click', () => this.showAbono());
    document.getElementById('btn-abono-cancel').addEventListener('click', () => {
      this.abonoScreen.classList.remove('active');
      this.defeatScreen.classList.add('active');
    });
    document.getElementById('btn-abono-pay').addEventListener('click', () => {
      if (!openPaymentUrl(ABONO_CONFIG.paymentUrl, ABONO_CONFIG.label)) return;
      this.pendingAbono = true;
      document.getElementById('abono-confirm-box').style.display = 'block';
    });
    document.getElementById('btn-abono-confirm').addEventListener('click', () => {
      const checked = document.getElementById('abono-paid-check').checked;
      if (!checked) {
        alert('Marcá la casilla confirmando que realizaste el abono.');
        return;
      }
      this.registerAbono();
      const snap = this.getSnapshot();
      this.hideAll();
      if (snap) this.onContinue(snap);
    });

    document.getElementById('abono-amount').textContent =
      `$${ABONO_CONFIG.amount} ${ABONO_CONFIG.currency}`;
    document.getElementById('abono-desc').textContent = ABONO_CONFIG.description;

    document.getElementById('ammo-shop-amount').textContent =
      `$${AMMO_SHOP_CONFIG.amount} ${AMMO_SHOP_CONFIG.currency}`;
    document.getElementById('ammo-shop-desc').textContent = AMMO_SHOP_CONFIG.description;

    document.getElementById('btn-ammo-pay').addEventListener('click', () => {
      if (!openPaymentUrl(AMMO_SHOP_CONFIG.paymentUrl, AMMO_SHOP_CONFIG.label)) return;
      document.getElementById('ammo-confirm-box').style.display = 'block';
    });
    document.getElementById('btn-ammo-confirm').addEventListener('click', () => {
      const checked = document.getElementById('ammo-paid-check').checked;
      if (!checked) {
        alert('Marcá la casilla confirmando que realizaste el pago.');
        return;
      }
      document.getElementById('ammo-paid-check').checked = false;
      document.getElementById('ammo-confirm-box').style.display = 'none';
      this.hideAmmoShop();
      this.onAmmoPurchased?.();
    });
    document.getElementById('btn-ammo-close').addEventListener('click', () => {
      this.hideAmmoShop();
      this.onAmmoShopClose?.();
    });

    document.getElementById('aircraft-shop-amount').textContent =
      `$${AIRCRAFT_SHOP_CONFIG.amount} ${AIRCRAFT_SHOP_CONFIG.currency}`;
    document.getElementById('aircraft-shop-desc').textContent = AIRCRAFT_SHOP_CONFIG.description;

    document.getElementById('btn-aircraft-pay')?.addEventListener('click', () => {
      if (!openPaymentUrl(AIRCRAFT_SHOP_CONFIG.paymentUrl, AIRCRAFT_SHOP_CONFIG.label)) return;
      document.getElementById('aircraft-confirm-box').style.display = 'block';
    });
    document.getElementById('btn-aircraft-confirm')?.addEventListener('click', () => {
      const checked = document.getElementById('aircraft-paid-check')?.checked;
      if (!checked) {
        alert('Marcá la casilla confirmando que realizaste el pago.');
        return;
      }
      const id = this.pendingAircraftId;
      if (id) {
        unlockAircraft(id);
        this.selectedAircraftId = id;
        saveSelectedAircraftId(id);
      }
      document.getElementById('aircraft-paid-check').checked = false;
      document.getElementById('aircraft-confirm-box').style.display = 'none';
      this.hideAircraftShop();
      this.renderHangarSelect();
    });
    document.getElementById('btn-aircraft-close')?.addEventListener('click', () => {
      this.hideAircraftShop();
    });

    this.renderLevelSelect();
    this.renderDifficultySelect();
    this.renderFrontSwitcher();
    this.updateFrontMenuVisibility();
    this.updateContinueMissionButton();
    this.updatePaymentSetupNotice();
    this.startMapAnimation();

    const payStatus = getPaymentSetupStatus(ABONO_CONFIG, AMMO_SHOP_CONFIG, DONATION_CONFIG);
    logPaymentSetupWarnings(payStatus);
  }

  showAircraftShop(aircraftId) {
    const craft = getAircraft(aircraftId);
    this.pendingAircraftId = craft.id;
    document.getElementById('aircraft-shop-name').textContent = craft.name;
    document.getElementById('aircraft-shop-role').textContent = `${craft.role} — ${craft.description}`;
    document.getElementById('aircraft-confirm-box').style.display = 'none';
    const check = document.getElementById('aircraft-paid-check');
    if (check) check.checked = false;
    this.aircraftShopScreen?.classList.add('active');
  }

  hideAircraftShop() {
    this.aircraftShopScreen?.classList.remove('active');
    this.pendingAircraftId = null;
  }

  getCurrentFront() {
    return getFront(this.selectedFrontId);
  }

  isCurrentFrontPlayable() {
    return this.getCurrentFront().status === 'playable';
  }

  getActiveLevels() {
    if (this.selectedFrontId === 'aire') return AIR_LEVELS;
    if (this.selectedFrontId === 'agua') return WATER_LEVELS;
    return this.levels;
  }

  progressKey() {
    if (this.selectedFrontId === 'aire') return 'malvinas-air-progress';
    if (this.selectedFrontId === 'agua') return 'malvinas-water-progress';
    return 'malvinas-progress';
  }

  liberatedKey() {
    if (this.selectedFrontId === 'aire') return 'malvinas-air-liberated';
    if (this.selectedFrontId === 'agua') return 'malvinas-water-liberated';
    return 'malvinas-liberated';
  }

  applyFrontSelection(frontId) {
    const id = FRONT_IDS.includes(frontId) ? frontId : 'tierra';
    this.selectedFrontId = id;
    this._pendingFrontId = id;
    saveSelectedFrontId(id);
    this.unlockedLevels = this.loadProgress();
    this.liberatedRegions = this.loadLiberatedForFront();
    this.selectedLevel = this.unlockedLevels.includes(this.selectedLevel)
      ? this.selectedLevel
      : (this.unlockedLevels[this.unlockedLevels.length - 1] ?? 0);
    this.selectedAircraftId = loadSelectedAircraftId();
    this.renderFrontSwitcher();
    this.renderHangarSelect();
    this.renderLevelSelect();
    this.updateFrontMenuVisibility();
  }

  showFrontSelect() {
    this.hideAll();
    this.conqueredFronts = loadConqueredFronts();
    this._pendingFrontId = this.selectedFrontId;
    this.renderFrontSelectOptions();
    this.frontSelectScreen?.classList.add('active');
  }

  renderFrontSelectOptions() {
    if (!this.frontSelectOptions) return;
    this.frontSelectOptions.innerHTML = '';
    const conquered = this.conqueredFronts;
    for (const id of FRONT_IDS) {
      const front = FRONTS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `front-card${id === this._pendingFrontId ? ' selected' : ''}${conquered.includes(id) ? ' conquered' : ''}`;
      btn.innerHTML = `
        <span class="front-card-icon">${front.iconHtml}</span>
        <span class="front-card-name">${front.name}</span>
        <span class="front-card-desc">${front.description}</span>
        <span class="front-card-status">${getFrontStatusLabel(front, conquered)}</span>
      `;
      btn.addEventListener('click', () => {
        this._pendingFrontId = id;
        this.renderFrontSelectOptions();
        this.updateFrontSelectHint();
      });
      this.frontSelectOptions.appendChild(btn);
    }
    this.updateFrontSelectHint();
  }

  updateFrontSelectHint() {
    const hint = document.getElementById('front-select-hint');
    if (!hint) return;
    const front = getFront(this._pendingFrontId);
    if (this.conqueredFronts.includes(front.id)) {
      hint.textContent = `Ya conquistaste ${front.conquerLabel}. Podés volver a jugar o elegir otro frente.`;
    } else if (front.status === 'coming_soon') {
      hint.textContent = `${front.title} está en preparación. Mientras tanto podés donar para apoyar el proyecto o jugar Tierra.`;
    } else {
      hint.textContent = `${front.title}: elegí Continuar para ir al menú de misiones.`;
    }
  }

  renderFrontSwitcher() {
    if (!this.frontSwitcherOptions) return;
    this.frontSwitcherOptions.innerHTML = '';
    const conquered = loadConqueredFronts();
    this.conqueredFronts = conquered;
    for (const id of FRONT_IDS) {
      const front = FRONTS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `front-switch-option${id === this.selectedFrontId ? ' selected' : ''}${conquered.includes(id) ? ' conquered' : ''}`;
      btn.innerHTML = `
        <span class="front-switch-icon">${front.iconHtml}</span>
        <span class="front-switch-name">${front.shortLabel}</span>
        <span class="front-switch-status">${getFrontStatusLabel(front, conquered)}</span>
      `;
      btn.addEventListener('click', () => {
        this.applyFrontSelection(id);
        this.updateFrontMenuVisibility();
      });
      this.frontSwitcherOptions.appendChild(btn);
    }
  }

  updateFrontMenuVisibility() {
    const playable = this.isCurrentFrontPlayable();
    const front = this.getCurrentFront();
    const comingSoonText = document.getElementById('front-coming-soon-text');

    if (this.frontComingSoon) {
      this.frontComingSoon.hidden = playable;
      if (comingSoonText) {
        comingSoonText.textContent = playable
          ? ''
          : `${front.title} todavía no está disponible para jugar. Estamos preparando el combate ${front.name.toLowerCase()}. Mientras tanto, podés conquistar Tierra o apoyar el proyecto con una donación.`;
      }
    }

    if (this.levelSelect) this.levelSelect.hidden = !playable;
    if (this.btnContinueMission) this.btnContinueMission.hidden = !playable;
    if (this.btnStart) {
      this.btnStart.hidden = false;
      this.btnStart.textContent = playable ? 'Comenzar misión' : 'Cambiar de frente';
    }

    const difficulty = document.getElementById('difficulty-select');
    if (difficulty) difficulty.hidden = !playable;

    const hangar = document.getElementById('hangar-select');
    if (hangar) {
      hangar.hidden = !(playable && this.selectedFrontId === 'aire');
      if (!hangar.hidden) this.renderHangarSelect();
    }
  }

  renderHangarSelect() {
    const options = document.getElementById('hangar-options');
    const detail = document.getElementById('hangar-detail');
    if (!options) return;
    if (!this.selectedAircraftId) this.selectedAircraftId = loadSelectedAircraftId();
    if (!isAircraftUnlocked(this.selectedAircraftId)) {
      this.selectedAircraftId = 'skyhawk';
      saveSelectedAircraftId('skyhawk');
    }
    options.innerHTML = '';
    for (const craft of AIRCRAFT) {
      const unlocked = isAircraftUnlocked(craft.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hangar-option${craft.id === this.selectedAircraftId ? ' selected' : ''}${unlocked ? '' : ' locked'}`;
      const canvas = document.createElement('canvas');
      canvas.width = 72;
      canvas.height = 72;
      canvas.className = 'hangar-preview';
      drawAircraftPreview(canvas.getContext('2d'), craft.id, 72);
      const meta = document.createElement('span');
      meta.className = 'hangar-meta';
      const priceLabel = craft.free
        ? 'Gratis'
        : unlocked
          ? 'Desbloqueado'
          : `$${AIRCRAFT_SHOP_CONFIG.amount}`;
      meta.innerHTML = `
        <span class="hangar-name">${unlocked ? '' : '🔒 '}${craft.shortName}</span>
        <span class="hangar-role">${craft.role}</span>
        <span class="hangar-price">${priceLabel}</span>
      `;
      btn.appendChild(canvas);
      btn.appendChild(meta);
      btn.addEventListener('click', () => {
        if (!unlocked) {
          this.showAircraftShop(craft.id);
          return;
        }
        this.selectedAircraftId = craft.id;
        saveSelectedAircraftId(craft.id);
        this.renderHangarSelect();
      });
      options.appendChild(btn);
    }
    if (detail) {
      const selected = getAircraft(this.selectedAircraftId);
      detail.textContent = `${selected.name}: ${selected.description}`;
    }
  }

  updatePaymentSetupNotice() {
    let el = document.getElementById('payment-setup-notice');
    const status = getPaymentSetupStatus(ABONO_CONFIG, AMMO_SHOP_CONFIG);

    if (status.allConfigured) {
      el?.remove();
      return;
    }

    if (!el) {
      el = document.createElement('p');
      el.id = 'payment-setup-notice';
      el.className = 'payment-setup-notice';
      const menuRight = document.querySelector('.menu-right');
      menuRight?.insertBefore(el, menuRight.querySelector('#btn-continue-mission'));
    }

    const missing = [];
    if (!status.abono) missing.push('abono');
    if (!status.ammo) missing.push('munición');
    el.textContent = `⚙ Pagos: configurá links de ${missing.join(' y ')} en js/config.js (ver PAGOS.md)`;
  }

  startMapAnimation() {
    const tick = () => {
      this.mapPulse += 0.016;
      if (this.menuScreen.classList.contains('active')) {
        drawIslandsMap(this.menuMapCanvas, {
          liberatedLevels: this.liberatedRegions,
          currentLevel: this.selectedLevel,
          pulse: this.mapPulse,
        });
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  loadProgress() {
    try {
      const saved = localStorage.getItem(this.progressKey());
      return saved ? JSON.parse(saved) : [0];
    } catch {
      return [0];
    }
  }

  loadLiberatedForFront() {
    if (this.selectedFrontId === 'tierra') return loadLiberatedRegions();
    try {
      const saved = localStorage.getItem(this.liberatedKey());
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  loadCampaignKills() {
    return loadCampaignStats().totalKills;
  }

  saveProgress(levelId) {
    const catalog = this.getActiveLevels();
    if (!this.unlockedLevels.includes(levelId + 1) && levelId + 1 < catalog.length) {
      this.unlockedLevels.push(levelId + 1);
    }
    localStorage.setItem(this.progressKey(), JSON.stringify(this.unlockedLevels));
    if (this.selectedFrontId === 'tierra') {
      this.liberatedRegions = saveLiberatedRegion(levelId);
    } else {
      const list = this.loadLiberatedForFront();
      if (!list.includes(levelId)) list.push(levelId);
      localStorage.setItem(this.liberatedKey(), JSON.stringify(list));
      this.liberatedRegions = list;
    }
    this.renderLevelSelect();
  }

  registerAbono() {
    const count = parseInt(localStorage.getItem('malvinas-abonos') || '0', 10) + 1;
    localStorage.setItem('malvinas-abonos', String(count));
    showAchievementToast(syncStatAchievements());
    document.getElementById('abono-paid-check').checked = false;
    document.getElementById('abono-confirm-box').style.display = 'none';
    this.pendingAbono = false;
  }

  renderDifficultySelect() {
    if (!this.difficultyOptions) return;
    this.difficultyOptions.innerHTML = '';
    for (const def of DIFFICULTIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `difficulty-option${def.id === this.selectedDifficulty ? ' selected' : ''}`;
      btn.innerHTML = `
        <span class="difficulty-option-name">${def.icon} ${def.name}</span>
        <span class="difficulty-option-desc">${def.description}</span>
      `;
      btn.addEventListener('click', () => {
        this.selectedDifficulty = def.id;
        saveDifficultyId(def.id);
        this.renderDifficultySelect();
      });
      this.difficultyOptions.appendChild(btn);
    }
  }

  renderLevelSelect() {
    if (!this.levelSelect) return;
    this.levelSelect.innerHTML = '';
    const catalog = this.getActiveLevels();
    for (const level of catalog) {
      const locked = !this.unlockedLevels.includes(level.id);
      const liberated = this.liberatedRegions.includes(level.id);
      const div = document.createElement('div');
      div.className = `level-option${locked ? ' locked' : ''}${level.id === this.selectedLevel ? ' selected' : ''}`;
      div.innerHTML = `
        <div class="level-name">${locked ? '🔒 ' : liberated ? '✓ ' : ''}${level.name}</div>
        <div class="level-desc">${level.region} — ${level.description}</div>
      `;
      if (!locked) {
        div.addEventListener('click', () => {
          this.selectedLevel = level.id;
          this.renderLevelSelect();
          if (this.selectedFrontId === 'tierra') {
            drawIslandsMap(this.menuMapCanvas, {
              liberatedLevels: this.liberatedRegions,
              currentLevel: this.selectedLevel,
              pulse: this.mapPulse,
            });
          }
        });
      }
      this.levelSelect.appendChild(div);
    }
  }

  showMenu() {
    this.hideAll();
    this.menuScreen.classList.add('active');
    this.liberatedRegions = loadLiberatedRegions();
    this.campaignStats = loadCampaignStats();
    this.selectedDifficulty = loadDifficultyId();
    this.selectedFrontId = loadSelectedFrontId();
    this.conqueredFronts = loadConqueredFronts();
    this.selectedAircraftId = loadSelectedAircraftId();
    this.renderLevelSelect();
    this.renderDifficultySelect();
    this.renderFrontSwitcher();
    this.renderHangarSelect();
    this.updateFrontMenuVisibility();
    this.updateContinueMissionButton();
    this.updatePaymentSetupNotice();
    drawIslandsMap(this.menuMapCanvas, {
      liberatedLevels: this.liberatedRegions,
      currentLevel: this.selectedLevel,
      pulse: this.mapPulse,
    });
    this.onShowMenu?.();
  }

  showCredits() {
    const countEl = document.getElementById('credits-count');
    const bodyEl = document.getElementById('credits-body');
    if (countEl) countEl.textContent = String(FALLEN_COUNT);
    if (bodyEl) bodyEl.innerHTML = renderTributeHtml();
    showAchievementToast(recordTributeViewed());
    this.hideAll();
    this.creditsScreen.classList.add('active');
  }

  showProfile() {
    syncStatAchievements();
    this.campaignStats = loadCampaignStats();
    const statsEl = document.getElementById('profile-stats');
    const achEl = document.getElementById('profile-achievements');
    if (statsEl) statsEl.innerHTML = renderProfileStatsHtml(this.campaignStats);
    if (achEl) achEl.innerHTML = renderAchievementsHtml();
    this.hideAll();
    this.profileScreen.classList.add('active');
  }

  notifyMissionAchievements(missionStats, levelId, bonus) {
    showAchievementToast(recordMissionAchievements(missionStats, levelId, bonus));
  }

  showVictory(level, stats = {}) {
    this.liberatedRegions = this.saveProgress(level.id);
    this.campaignStats = loadCampaignStats();

    const catalog = this.getActiveLevels();
    const isFinal = level.id >= catalog.length - 1;
    if (isFinal) {
      this.showCampaignVictory(stats);
      return;
    }

    document.getElementById('victory-text').textContent =
      `${level.name} recuperada en honor de quienes cayeron en ${level.region}. La reivindicación continúa.`;

    this._lastVictoryLevel = level;

    const missionStatsEl = document.getElementById('mission-stats');
    if (missionStatsEl) {
      const bonusHtml = stats.bonus ? renderBonusObjectivesHtml(stats.bonus) : '';
      missionStatsEl.innerHTML = `
        ${renderStatsGrid(stats, {
          kills: 'BAJAS TOTALES (misión)',
          playerKills: 'BAJAS PROPIAS',
          allyKills: 'BAJAS COMPAÑEROS',
          allies: 'COMPAÑEROS LIBRES',
          heals: 'CURADOS',
          recaptures: 'RECAPTURAS',
          mortar: 'DISPAROS MORTERO',
          rescueEvents: 'RESCATES',
        })}
        ${bonusHtml}
      `;
    }

    drawIslandsMap(this.victoryMapCanvas, {
      highlightLevel: level.id,
      liberatedLevels: this.liberatedRegions,
    });
    this.victoryScreen.classList.add('active');
  }

  showCampaignVictory(stats = {}) {
    const catalog = this.getActiveLevels();
    this._lastVictoryLevel = catalog[catalog.length - 1];
    const allLevels = catalog.map((l) => l.id);
    const campaign = loadCampaignStats();
    const front = this.getCurrentFront();
    this.conqueredFronts = saveConqueredFront(front.id);

    drawIslandsMap(this.campaignMapCanvas, {
      liberatedLevels: allLevels,
      pulse: this.mapPulse,
    });

    const remaining = getRemainingFronts(this.conqueredFronts);
    const allDone = allFrontsConquered(this.conqueredFronts);
    const titleEl = document.getElementById('campaign-title');
    const subtitleEl = document.getElementById('campaign-subtitle');
    const messageEl = document.getElementById('campaign-message');
    const conquerMsg = document.getElementById('front-conquer-message');
    const conquerNext = document.getElementById('front-conquer-next');
    const nextFrontBtn = document.getElementById('btn-campaign-next-front');

    if (titleEl) {
      titleEl.textContent = allDone
        ? '¡Malvinas reivindicadas en todos los frentes!'
        : `¡Conquistaste ${front.conquerLabel}!`;
    }
    if (subtitleEl) {
      subtitleEl.textContent = allDone
        ? 'Tierra, aire y agua — la soberanía continúa'
        : 'En memoria de los caídos — la reivindicación sigue';
    }
    if (conquerMsg) {
      conquerMsg.textContent = allDone
        ? 'Completaste Tierra, Aire y Agua. Por el Belgrano, por los que no volvieron: las islas Malvinas son argentinas.'
        : `Ya conquistaste ${front.conquerLabel}. Ahora debés seguir por los demás ámbitos: ${remaining.map((f) => f.name).join(' o ')}.`;
    }
    if (conquerNext) {
      conquerNext.innerHTML = remaining.map((f) => `
        <button type="button" class="front-next-chip" data-front="${f.id}">
          <span class="front-next-chip-icon">${f.iconHtml}</span>
          ${f.name}${f.status === 'coming_soon' ? ' (próximamente)' : ''}
        </button>
      `).join('');
      conquerNext.querySelectorAll('[data-front]').forEach((chip) => {
        chip.addEventListener('click', () => {
          this.applyFrontSelection(chip.getAttribute('data-front'));
          this.showMenu();
        });
      });
    }
    if (nextFrontBtn) nextFrontBtn.hidden = allDone;
    if (messageEl) {
      messageEl.textContent = allDone
        ? 'Las seis regiones terrestres y el resto de los frentes quedaron reivindicados. Por los que no volvieron, y por las generaciones que vendrán.'
        : `Las seis regiones de la campaña de ${front.name.toLowerCase()} fueron recuperadas. Elegí el próximo frente para continuar.`;
    }

    const statsEl = document.getElementById('campaign-stats');
    statsEl.innerHTML = `
      <div class="stat-item">
        <span class="stat-value">${stats.kills ?? 0}</span>
        <span class="stat-label">BAJAS TOTALES (última misión)</span>
      </div>
      <div class="stat-item">
        <span class="stat-value">${stats.playerKills ?? stats.kills ?? 0}</span>
        <span class="stat-label">BAJAS PROPIAS (última misión)</span>
      </div>
      <div class="stat-item">
        <span class="stat-value">${stats.allyKills ?? 0}</span>
        <span class="stat-label">BAJAS COMPAÑEROS (última misión)</span>
      </div>
      ${renderStatsGrid(campaign, {
        kills: 'BAJAS (campaña)',
        playerKills: 'BAJAS PROPIAS (campaña)',
        allyKills: 'BAJAS COMPAÑEROS (campaña)',
        allies: 'RESCATES TOTALES',
        heals: 'CURADOS',
        recaptures: 'RECAPTURAS SUFRIDAS',
        mortar: 'DISPAROS MORTERO',
        rescueEvents: 'RESCATES (E)',
      })}
      ${stats.bonus ? renderBonusObjectivesHtml(stats.bonus) : ''}
      <div class="stat-item">
        <span class="stat-value">${campaign.missionsCompleted}/6</span>
        <span class="stat-label">MISIONES</span>
      </div>
      <div class="stat-item">
        <span class="stat-value">${this.conqueredFronts.length}/3</span>
        <span class="stat-label">FRENTES</span>
      </div>
    `;
    this.campaignVictoryScreen.classList.add('active');
  }

  updateContinueMissionButton() {
    if (!this.btnContinueMission) return;
    const summary = getMissionSaveSummary();
    if (summary) {
      this.btnContinueMission.disabled = false;
      this.btnContinueMission.textContent =
        `Continuar: ${summary.levelName} (oleada ${Math.max(1, summary.wave)})`;
      this.btnContinueMission.title = `Guardado ${formatSaveTime(summary.savedAt)}`;
    } else {
      this.btnContinueMission.disabled = true;
      this.btnContinueMission.textContent = 'Continuar misión guardada';
      this.btnContinueMission.title = 'No hay misión guardada';
    }
  }

  showPause() {
    this.pauseScreen.classList.add('active');
    this.updateMuteButton(this.getMuteState?.() ?? true);
  }

  hidePause() {
    this.pauseScreen.classList.remove('active');
  }

  updateMuteButton(soundOn) {
    if (!this.btnPauseMute) return;
    this.btnPauseMute.textContent = soundOn ? '🔊 Sonido activado' : '🔇 Sonido silenciado';
  }

  isPauseVisible() {
    return this.pauseScreen.classList.contains('active');
  }

  showDefeat(snapshot) {
    this.selectedLevel = snapshot?.levelId ?? this.selectedLevel;
    document.getElementById('defeat-detail').textContent = snapshot
      ? `Caíste en ${this.levels[snapshot.levelId]?.name || 'misión'}. Por los caídos, hay que seguir. Oleada ${snapshot.wave}, ${snapshot.alliesRescued} aliados rescatados. Bajas: ${snapshot.kills} (propias: ${snapshot.playerKills ?? snapshot.kills}, compañeros: ${snapshot.allyKills ?? 0}).`
      : 'Has caído en combate. La memoria de Malvinas nos impulsa a seguir.';
    this.defeatScreen.classList.add('active');
  }

  showAmmoShop(player) {
    const pack = player.getAmmoPackSize();
    const unit = player.weapon.explosive ? 'proyectiles' : 'balas';
    document.getElementById('ammo-shop-weapon').textContent = player.weapon.name;
    document.getElementById('ammo-shop-rounds').textContent = `+${pack} ${unit}`;
    document.getElementById('ammo-confirm-box').style.display = 'none';
    document.getElementById('ammo-paid-check').checked = false;
    this.ammoShopScreen.classList.add('active');
  }

  hideAmmoShop() {
    this.ammoShopScreen.classList.remove('active');
  }

  isAmmoShopVisible() {
    return this.ammoShopScreen.classList.contains('active');
  }

  showAbono() {
    this.defeatScreen.classList.remove('active');
    document.getElementById('abono-confirm-box').style.display = 'none';
    document.getElementById('abono-paid-check').checked = false;
    this.abonoScreen.classList.add('active');
  }

  hideAll() {
    this.menuScreen.classList.remove('active');
    this.frontSelectScreen?.classList.remove('active');
    this.victoryScreen.classList.remove('active');
    this.campaignVictoryScreen.classList.remove('active');
    this.creditsScreen?.classList.remove('active');
    this.profileScreen?.classList.remove('active');
    this.pauseScreen.classList.remove('active');
    this.defeatScreen.classList.remove('active');
    this.abonoScreen.classList.remove('active');
    this.ammoShopScreen.classList.remove('active');
    this.aircraftShopScreen?.classList.remove('active');
    document.getElementById('audio-unlock-screen')?.classList.remove('active');
  }
}
