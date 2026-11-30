/**
 * Controles táctiles: joystick izquierdo = mover, derecho = apuntar.
 * Disparo automático del stick (opcional) o botón DISPARAR.
 */
const AUTO_FIRE_KEY = 'malvinas-touch-auto-fire';

export class TouchControls {
  constructor(canvas, input) {
    this.canvas = canvas;
    this.input = input;
    this.enabled = TouchControls.shouldEnable();
    this.active = false;
    this.move = { x: 0, y: 0, active: false };
    this.aim = { x: 0, y: 0, active: false };
    this.fire = { active: false };
    this.moveId = null;
    this.aimId = null;
    this.fireId = null;
    this.btnFireId = null;
    this.moveOrigin = { x: 0, y: 0 };
    this.aimOrigin = { x: 0, y: 0 };
    this.root = null;
    this._aimJustPressed = false;
    this.autoFire = TouchControls.loadAutoFire();

    if (!this.enabled) return;

    this.active = true;
    document.body.classList.add('touch-mode');
    this.buildUI();
    this.bindEvents();
    this.syncAutoFireUi();
  }

  static shouldEnable() {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const narrow = window.innerWidth <= 900;
    return (coarse && touch) || (touch && narrow);
  }

  static loadAutoFire() {
    try {
      const raw = localStorage.getItem(AUTO_FIRE_KEY);
      if (raw === '1') return true;
      if (raw === '0') return false;
    } catch {
      /* ignore */
    }
    // Por defecto: solo apuntar (menos gasto de munición)
    return false;
  }

  static saveAutoFire(value) {
    try {
      localStorage.setItem(AUTO_FIRE_KEY, value ? '1' : '0');
    } catch {
      /* ignore */
    }
  }

  buildUI() {
    this.root = document.createElement('div');
    this.root.id = 'touch-controls';
    this.root.innerHTML = `
      <div id="touch-move-zone" class="touch-zone touch-move">
        <div class="touch-stick-base"></div>
        <div class="touch-stick-knob" id="touch-move-knob"></div>
        <span class="touch-label">MOVER</span>
      </div>
      <div id="touch-aim-cluster" class="touch-aim-cluster">
        <button type="button" id="touch-auto-fire-toggle" class="touch-auto-toggle" aria-pressed="false">
          <span class="touch-auto-title">AUTO</span>
          <span class="touch-auto-state" id="touch-auto-fire-state">OFF</span>
        </button>
        <button type="button" id="touch-fire-btn" class="touch-fire-btn" aria-label="Disparar">
          <span class="touch-fire-btn-key">●</span>
          <span class="touch-fire-btn-lbl">DISPARAR</span>
        </button>
        <div id="touch-aim-zone" class="touch-zone touch-aim">
          <div class="touch-stick-base"></div>
          <div class="touch-stick-knob" id="touch-aim-knob"></div>
          <span class="touch-label">APUNTAR</span>
        </div>
      </div>
      <div id="touch-actions">
        <div class="touch-actions-row">
          <button type="button" class="touch-btn" data-key="KeyE" data-tap="1">
            <span class="touch-btn-key">E</span><span class="touch-btn-lbl">Rescatar</span>
          </button>
          <button type="button" class="touch-btn" data-key="KeyR" data-tap="1">
            <span class="touch-btn-key">R</span><span class="touch-btn-lbl">Recarga</span>
          </button>
          <button type="button" class="touch-btn" data-key="KeyG" data-tap="1">
            <span class="touch-btn-key">G</span><span class="touch-btn-lbl">Granada</span>
          </button>
          <button type="button" class="touch-btn touch-btn-mortar" data-key="KeyM" data-tap="1">
            <span class="touch-btn-key">M</span><span class="touch-btn-lbl">Mortero</span>
          </button>
          <button type="button" class="touch-btn" data-key="KeyF">
            <span class="touch-btn-key">F</span><span class="touch-btn-lbl">Trinchera</span>
          </button>
        </div>
        <div class="touch-actions-row touch-actions-row-secondary">
          <button type="button" class="touch-btn touch-btn-weapon" data-key="Digit1" data-tap="1">
            <span class="touch-btn-key">1</span>
          </button>
          <button type="button" class="touch-btn touch-btn-weapon" data-key="Digit2" data-tap="1">
            <span class="touch-btn-key">2</span>
          </button>
          <button type="button" class="touch-btn touch-btn-weapon" data-key="Digit3" data-tap="1">
            <span class="touch-btn-key">3</span>
          </button>
          <button type="button" class="touch-btn touch-btn-weapon" data-key="Digit4" data-tap="1">
            <span class="touch-btn-key">4</span>
          </button>
          <button type="button" class="touch-btn" data-key="KeyB" data-tap="1">
            <span class="touch-btn-key">B</span><span class="touch-btn-lbl">Balas</span>
          </button>
          <button type="button" class="touch-btn" data-key="Escape" data-tap="1">
            <span class="touch-btn-key">⏸</span><span class="touch-btn-lbl">Pausa</span>
          </button>
        </div>
      </div>
    `;
    document.getElementById('game-container').appendChild(this.root);

    this.moveZone = document.getElementById('touch-move-zone');
    this.moveKnob = document.getElementById('touch-move-knob');
    this.aimZone = document.getElementById('touch-aim-zone');
    this.aimKnob = document.getElementById('touch-aim-knob');
    this.fireBtn = document.getElementById('touch-fire-btn');
    this.autoToggle = document.getElementById('touch-auto-fire-toggle');
    this.autoStateEl = document.getElementById('touch-auto-fire-state');
  }

  bindEvents() {
    const opts = { passive: false };

    this.moveZone.addEventListener('touchstart', (e) => this.onMoveStart(e), opts);
    this.moveZone.addEventListener('touchmove', (e) => this.onMoveMove(e), opts);
    this.moveZone.addEventListener('touchend', (e) => this.onMoveEnd(e), opts);
    this.moveZone.addEventListener('touchcancel', (e) => this.onMoveEnd(e), opts);

    this.aimZone.addEventListener('touchstart', (e) => this.onAimStart(e), opts);
    this.aimZone.addEventListener('touchmove', (e) => this.onAimMove(e), opts);
    this.aimZone.addEventListener('touchend', (e) => this.onAimEnd(e), opts);
    this.aimZone.addEventListener('touchcancel', (e) => this.onAimEnd(e), opts);

    this.fireBtn.addEventListener('touchstart', (e) => this.onBtnFireStart(e), opts);
    this.fireBtn.addEventListener('touchend', (e) => this.onBtnFireEnd(e), opts);
    this.fireBtn.addEventListener('touchcancel', (e) => this.onBtnFireEnd(e), opts);

    this.autoToggle.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.setAutoFire(!this.autoFire);
    }, opts);
    this.autoToggle.addEventListener('click', (e) => {
      e.preventDefault();
      this.setAutoFire(!this.autoFire);
    });

    this.canvas.addEventListener('touchstart', (e) => this.onFireStart(e), opts);
    this.canvas.addEventListener('touchmove', (e) => this.onFireMove(e), opts);
    this.canvas.addEventListener('touchend', (e) => this.onFireEnd(e), opts);
    this.canvas.addEventListener('touchcancel', (e) => this.onFireEnd(e), opts);

    for (const btn of this.root.querySelectorAll('.touch-btn')) {
      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const key = btn.dataset.key;
        this.input.keys[key] = true;
        if (btn.dataset.tap) this.input.keysJustPressed[key] = true;
      }, opts);
      btn.addEventListener('touchend', (e) => {
        e.preventDefault();
        this.input.keys[btn.dataset.key] = false;
      }, opts);
      btn.addEventListener('touchcancel', (e) => {
        this.input.keys[btn.dataset.key] = false;
      }, opts);
    }

    document.addEventListener('touchmove', (e) => {
      if (e.target.closest('#touch-controls, #game-canvas')) {
        e.preventDefault();
      }
    }, { passive: false });
  }

  setAutoFire(enabled) {
    this.autoFire = !!enabled;
    TouchControls.saveAutoFire(this.autoFire);
    this.syncAutoFireUi();
    // Al pasar a solo apuntar, soltar disparo del stick
    if (!this.autoFire && !this.fire.active && this.btnFireId === null) {
      this.input.mouse.down = false;
    }
  }

  syncAutoFireUi() {
    if (!this.root) return;
    this.root.classList.toggle('auto-fire-on', this.autoFire);
    this.root.classList.toggle('auto-fire-off', !this.autoFire);
    if (this.autoToggle) {
      this.autoToggle.setAttribute('aria-pressed', this.autoFire ? 'true' : 'false');
      this.autoToggle.classList.toggle('active', this.autoFire);
    }
    if (this.autoStateEl) this.autoStateEl.textContent = this.autoFire ? 'ON' : 'OFF';
    if (this.fireBtn) this.fireBtn.hidden = this.autoFire;
  }

  isTouchInZone(touch, el, pad = 12) {
    if (!el || el.hidden) return false;
    const rect = el.getBoundingClientRect();
    return touch.clientX >= rect.left - pad
      && touch.clientX <= rect.right + pad
      && touch.clientY >= rect.top - pad
      && touch.clientY <= rect.bottom + pad;
  }

  isTouchInMoveZone(touch) {
    return this.isTouchInZone(touch, this.moveZone, 12);
  }

  isTouchInAimZone(touch) {
    return this.isTouchInZone(touch, this.aimZone, 12);
  }

  isTouchInFireBtn(touch) {
    return this.isTouchInZone(touch, this.fireBtn, 8);
  }

  isTouchInActionsZone(touch) {
    return this.isTouchInZone(touch, document.getElementById('touch-actions'), 8)
      || this.isTouchInZone(touch, document.getElementById('touch-aim-cluster'), 8);
  }

  isMortarMode() {
    return document.body.classList.contains('mortar-mode');
  }

  setFirePosition(touch) {
    this.input.syncCanvasScale(this.canvas);
    const rect = this.canvas.getBoundingClientRect();
    this.input.mouse.x = (touch.clientX - rect.left) * this.input.scaleX;
    this.input.mouse.y = (touch.clientY - rect.top) * this.input.scaleY;
  }

  onBtnFireStart(e) {
    e.preventDefault();
    e.stopPropagation();
    if (this.autoFire || this.isMortarMode()) return;
    const t = e.changedTouches[0];
    if (!t) return;
    this.btnFireId = t.identifier;
    this.fire.active = true;
    this.input.mouse.justPressed = true;
    this.input.mouse.down = true;
    this.fireBtn?.classList.add('pressed');
  }

  onBtnFireEnd(e) {
    const ended = [...e.changedTouches].some((t) => t.identifier === this.btnFireId);
    if (!ended && e.type !== 'touchcancel') return;
    this.btnFireId = null;
    this.fireBtn?.classList.remove('pressed');
    // Si el canvas no está disparando, soltar
    if (this.fireId === null) {
      this.fire.active = false;
      if (!(this.autoFire && this.aim.active)) this.input.mouse.down = false;
    }
  }

  onFireStart(e) {
    if (e.target !== this.canvas) return;
    for (const t of e.changedTouches) {
      if (t.identifier === this.moveId || t.identifier === this.aimId || t.identifier === this.btnFireId) continue;
      if (this.isTouchInMoveZone(t) || this.isTouchInAimZone(t) || this.isTouchInActionsZone(t) || this.isTouchInFireBtn(t)) continue;
      if (this.fireId !== null) continue;
      this.fireId = t.identifier;
      this.fire.active = true;
      this.setFirePosition(t);
      this.input.mouse.justPressed = true;
      if (!this.isMortarMode()) this.input.mouse.down = true;
      e.preventDefault();
      return;
    }
  }

  onFireMove(e) {
    if (this.fireId === null) return;
    const t = [...e.touches].find((x) => x.identifier === this.fireId);
    if (!t) return;
    this.setFirePosition(t);
    if (!this.isMortarMode()) this.input.mouse.down = true;
    e.preventDefault();
  }

  onFireEnd(e) {
    const ended = [...e.changedTouches].some((t) => t.identifier === this.fireId);
    if (!ended && e.type !== 'touchcancel') return;
    this.fireId = null;
    if (this.btnFireId === null) {
      this.fire.active = false;
      if (!(this.autoFire && this.aim.active)) this.input.mouse.down = false;
    }
  }

  stickFromTouch(touch, origin, maxR = 42) {
    const dx = touch.clientX - origin.x;
    const dy = touch.clientY - origin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    return {
      x: dist > 4 ? (Math.cos(angle) * clamped) / maxR : 0,
      y: dist > 4 ? (Math.sin(angle) * clamped) / maxR : 0,
      knobX: Math.cos(angle) * clamped,
      knobY: Math.sin(angle) * clamped,
    };
  }

  onMoveStart(e) {
    e.preventDefault();
    const t = e.changedTouches[0];
    if (!t || this.moveId !== null) return;
    this.moveId = t.identifier;
    const rect = this.moveZone.getBoundingClientRect();
    this.moveOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    this.move.active = true;
    this.applyMoveStick(this.stickFromTouch(t, this.moveOrigin));
  }

  onMoveMove(e) {
    e.preventDefault();
    if (this.moveId === null) return;
    const t = [...e.touches].find((x) => x.identifier === this.moveId);
    if (!t) return;
    this.applyMoveStick(this.stickFromTouch(t, this.moveOrigin));
  }

  onMoveEnd(e) {
    const ended = [...e.changedTouches].some((t) => t.identifier === this.moveId);
    if (!ended && e.type !== 'touchcancel') return;
    this.moveId = null;
    this.move.active = false;
    this.move.x = 0;
    this.move.y = 0;
    this.setMoveKeys(0, 0);
    this.moveKnob.style.transform = 'translate(-50%, -50%)';
  }

  onAimStart(e) {
    e.preventDefault();
    const t = e.changedTouches[0];
    if (!t || this.aimId !== null) return;
    this.aimId = t.identifier;
    const rect = this.aimZone.getBoundingClientRect();
    this.aimOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    this.aim.active = true;
    this._aimJustPressed = true;
    this.applyAimStick(this.stickFromTouch(t, this.aimOrigin, 48));
  }

  onAimMove(e) {
    e.preventDefault();
    if (this.aimId === null) return;
    const t = [...e.touches].find((x) => x.identifier === this.aimId);
    if (!t) return;
    this.applyAimStick(this.stickFromTouch(t, this.aimOrigin, 48));
  }

  onAimEnd(e) {
    const ended = [...e.changedTouches].some((t) => t.identifier === this.aimId);
    if (!ended && e.type !== 'touchcancel') return;
    this.aimId = null;
    this.aim.active = false;
    this.aim.x = 0;
    this.aim.y = 0;
    this.aimKnob.style.transform = 'translate(-50%, -50%)';
    if (!this.fire.active && this.btnFireId === null) this.input.mouse.down = false;
  }

  applyMoveStick(stick) {
    this.move.x = stick.x;
    this.move.y = stick.y;
    this.moveKnob.style.transform = `translate(calc(-50% + ${stick.knobX}px), calc(-50% + ${stick.knobY}px))`;
    this.setMoveKeys(stick.x, stick.y);
  }

  applyAimStick(stick) {
    this.aim.x = stick.x;
    this.aim.y = stick.y;
    this.aimKnob.style.transform = `translate(calc(-50% + ${stick.knobX}px), calc(-50% + ${stick.knobY}px))`;
  }

  setMoveKeys(x, y) {
    const th = 0.28;
    this.input.keys.KeyW = y < -th;
    this.input.keys.KeyS = y > th;
    this.input.keys.KeyA = x < -th;
    this.input.keys.KeyD = x > th;
  }

  /**
   * Apunta desde el jugador según el stick derecho.
   * Con AUTO ON, el stick también dispara; con AUTO OFF, solo apunta.
   * @param {number} [zoom=1] zoom de cámara (aire/agua)
   */
  update(player, camera, zoom = 1) {
    if (!this.enabled || !player) return;

    if (this.aim.active) {
      const mag = Math.hypot(this.aim.x, this.aim.y);
      if (mag > 0.12) {
        const ang = Math.atan2(this.aim.y, this.aim.x);
        const screenDist = 160;
        const z = zoom || 1;
        const sx = (player.x - camera.x) * z;
        const sy = (player.y - camera.y) * z;
        this.input.mouse.x = sx + Math.cos(ang) * screenDist;
        this.input.mouse.y = sy + Math.sin(ang) * screenDist;

        if (this.autoFire && mag > 0.32 && !this.isMortarMode()) {
          if (this._aimJustPressed) {
            this.input.mouse.justPressed = true;
            this._aimJustPressed = false;
          }
          this.input.mouse.down = true;
        } else if (!this.fire.active && this.btnFireId === null) {
          this.input.mouse.down = false;
        }
      } else if (!this.fire.active && this.btnFireId === null) {
        this.input.mouse.down = false;
      }
    }

    if ((this.fire.active || this.btnFireId !== null) && !this.isMortarMode()) {
      this.input.mouse.down = true;
    }
  }

  /** Cambia etiquetas de botones según el frente. */
  setCombatMode(mode) {
    if (!this.root) return;
    const g = this.root.querySelector('[data-key="KeyG"] .touch-btn-lbl');
    const e = this.root.querySelector('[data-key="KeyE"] .touch-btn-lbl');
    const m = this.root.querySelector('.touch-btn-mortar');
    const f = this.root.querySelector('[data-key="KeyF"]');
    const cluster = document.getElementById('touch-aim-cluster');
    if (mode === 'aire') {
      if (g) g.textContent = 'Bomba';
      if (e) e.textContent = '—';
      if (m) m.style.display = 'none';
      if (f) f.style.display = 'none';
      if (cluster) cluster.style.display = 'none';
    } else if (mode === 'agua') {
      if (g) g.textContent = 'Torpedo';
      if (e) e.textContent = '—';
      if (m) m.style.display = 'none';
      if (f) f.style.display = 'none';
      if (cluster) cluster.style.display = '';
    } else {
      if (g) g.textContent = 'Granada';
      if (e) e.textContent = 'Rescatar';
      if (m) m.style.display = '';
      if (f) f.style.display = '';
      if (cluster) cluster.style.display = '';
    }
  }
}
