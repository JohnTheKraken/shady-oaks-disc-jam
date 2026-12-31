// Master Game Controller — Tiger Woods Shot Control + Mario Tennis Action Feel + PaRappa Juice

import * as THREE from 'three';
import { DISCS, SHOT_STYLES } from '../data/discs.js';
import { buildHoleData, TOTAL_HOLES, getRawHoles, M_TO_FT } from '../data/course.js';
import { createDiscLaunchState, stepDiscPhysics, simulatePreviewPath } from './physics.js';
import { CourseScene } from './scene.js';
import { sound } from '../audio/sound.js';

const SETTINGS_STORAGE_KEY = 'shadyOaksDiscJamSettings';
const DEFAULT_SETTINGS = {
  maxZoomDistance: 2.5,
  zoomSpeed: 1.0,
  invertZoom: false,
  musicEnabled: true,
  sfxEnabled: true
};

export class DiscGolfGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.scene = new CourseScene(this.canvas);

    this.mode = 'TITLE'; // TITLE | AIM | CHARGING | FLIGHT | RESOLVING | HOLE_DONE
    this.holeIndex = 0;
    this.hole = null;
    this.scores = new Array(TOTAL_HOLES).fill(null);

    this.stroke = 1;
    this.lie = { x: 0, z: 0 };
    this.prevLie = { x: 0, z: 0 };
    this.aimYaw = 0; // radians: 0 = +Z, +yaw = screen-left (+X), -yaw = screen-right (-X)
    this.tiltDeg = 0; // -30 (hyzer) .. +30 (anhyzer)
    this.isForehand = false;
    this.selectedDiscIdx = 1; // Shady Hawk default on Hole 1
    this.shotStyle = 'FLAT';
    this.scoutCam = false;

    // World of Warcraft-style smooth scroll camera zoom & persisted user settings
    this.settings = this.loadSettings();
    this.minZoom = 0.45;
    this.targetZoom = 1.0;
    this.currentZoom = 1.0;
    this.zoomToastTimer = null;

    // Mario Tennis Groove & Arcade Points
    this.groove = 35; // Start with 35% so 1 great shot or 1 Star Ring unlocks Super Shot quickly!
    this.stylePoints = 0;

    // Tiger Woods Swing Gauge state
    this.chargeVal = 0;
    this.chargeDir = 1;
    this.isChargingHold = false;
    this.dragSwing = { active: false, startY: 0, startX: 0, maxPull: 0, lateralErr: 0 };

    // Active disc flight
    this.discState = null;
    this.hitStopTimer = 0;
    this.resolveTimer = 0;

    // Input state
    this.keys = {};
    this.holdAimDir = 0;
    this.canvasDrag = { active: false, lastX: 0 };

    this.cacheDom();
    this.applyAudioSettings();
    this.syncSettingsUI();
    this.bindEvents();
  }

  loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw);
      return {
        maxZoomDistance: Math.max(1.2, Math.min(4.0, Number(parsed.maxZoomDistance) || DEFAULT_SETTINGS.maxZoomDistance)),
        zoomSpeed: Math.max(0.5, Math.min(2.0, Number(parsed.zoomSpeed) || DEFAULT_SETTINGS.zoomSpeed)),
        invertZoom: Boolean(parsed.invertZoom),
        musicEnabled: parsed.musicEnabled !== undefined ? Boolean(parsed.musicEnabled) : DEFAULT_SETTINGS.musicEnabled,
        sfxEnabled: parsed.sfxEnabled !== undefined ? Boolean(parsed.sfxEnabled) : DEFAULT_SETTINGS.sfxEnabled
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  saveSettings() {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  applyAudioSettings() {
    sound.setMusicEnabled(this.settings.musicEnabled);
    sound.setSfxEnabled(this.settings.sfxEnabled);
    if (this.el && this.el.btnMusic) {
      this.el.btnMusic.textContent = this.settings.musicEnabled ? '🔊' : '🔇';
    }
  }

  cacheDom() {
    this.el = {
      titleScreen: document.getElementById('title-screen'),
      hudTop: document.getElementById('hud-top'),
      hudLeft: document.getElementById('hud-left'),
      hudRight: document.getElementById('hud-right'),
      hudBottom: document.getElementById('hud-bottom'),
      caddyBar: document.getElementById('caddy-tip-bar'),
      caddyText: document.getElementById('caddy-tip-text'),
      toPin: document.getElementById('hud-to-pin'),
      holeNum: document.getElementById('hud-hole-num'),
      holeName: document.getElementById('hud-hole-name'),
      par: document.getElementById('hud-par'),
      dist: document.getElementById('hud-dist'),
      stroke: document.getElementById('hud-stroke'),
      windArrow: document.getElementById('wind-arrow'),
      windVal: document.getElementById('hud-wind'),
      grooveCard: document.querySelector('.groove-card'),
      grooveFill: document.getElementById('groove-fill'),
      grooveStatus: document.getElementById('groove-status'),
      points: document.getElementById('hud-points'),
      totalScore: document.getElementById('hud-total-score'),
      discBag: document.getElementById('disc-bag'),
      shotBtns: Array.from(document.querySelectorAll('.shot-btn')),
      btnSuper: document.getElementById('btn-shot-super'),
      btnBackhand: document.getElementById('btn-backhand'),
      btnForehand: document.getElementById('btn-forehand'),
      tiltBar: document.getElementById('disc-tilt-bar'),
      tiltLabel: document.getElementById('tilt-label'),
      btnScout: document.getElementById('btn-scout-cam'),
      swingPanel: document.getElementById('swing-panel'),
      swingPad: document.getElementById('swing-pad'),
      swingFill: document.getElementById('swing-fill'),
      swingNeedle: document.getElementById('swing-needle'),
      swingHint: document.getElementById('swing-hint'),
      btnThrow: document.getElementById('btn-throw-action'),
      airCurlPanel: document.getElementById('air-curl-panel'),
      curlEnergyFill: document.getElementById('curl-energy-fill'),
      speedlines: document.getElementById('speedlines-overlay'),
      calloutStage: document.getElementById('callout-stage'),
      holeModal: document.getElementById('hole-complete-modal'),
      resultBadge: document.getElementById('result-badge'),
      resultTitle: document.getElementById('result-hole-title'),
      resStrokes: document.getElementById('res-strokes'),
      resPar: document.getElementById('res-par'),
      resTotal: document.getElementById('res-total'),
      resPts: document.getElementById('res-pts'),
      btnNextHole: document.getElementById('btn-next-hole'),
      scorecardModal: document.getElementById('scorecard-modal'),
      scorecardGrid: document.getElementById('scorecard-grid'),
      btnMusic: document.getElementById('btn-music'),
      btnSettings: document.getElementById('btn-settings'),
      settingsModal: document.getElementById('settings-modal'),
      sliderMaxZoom: document.getElementById('slider-max-zoom'),
      valMaxZoom: document.getElementById('val-max-zoom'),
      sliderZoomSpeed: document.getElementById('slider-zoom-speed'),
      valZoomSpeed: document.getElementById('val-zoom-speed'),
      chkInvertZoom: document.getElementById('chk-invert-zoom'),
      valCurrentZoom: document.getElementById('val-current-zoom'),
      chkMusic: document.getElementById('chk-music'),
      chkSfx: document.getElementById('chk-sfx'),
      zoomToast: document.getElementById('zoom-toast')
    };
  }

  async init() {
    await this.scene.loadAssets();
    this.renderDiscBag();
    this.loadHole(0, true);
    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  showHud(visible) {
    const els = [this.el.hudTop, this.el.hudLeft, this.el.hudRight, this.el.hudBottom, this.el.caddyBar];
    els.forEach((e) => e.classList.toggle('hud-hidden', !visible));
  }

  startGame(holeIdx = 0) {
    sound.ensureContext();
    sound.startGroove();
    sound.playClick(620);
    this.el.titleScreen.classList.add('hidden');
    this.el.scorecardModal.classList.add('hidden');
    this.showHud(true);
    this.loadHole(holeIdx, false);
  }

  loadHole(index, isTitlePreview = false) {
    this.holeIndex = index % TOTAL_HOLES;
    this.hole = buildHoleData(this.holeIndex);
    this.scene.buildHole(this.hole);
    this.scene.setBasketChainsActive(false);

    this.stroke = 1;
    this.lie = { x: this.hole.tee.x, z: this.hole.tee.z };
    this.prevLie = { ...this.lie };
    this.scoutCam = false;
    this.discState = null;
    this.scene.updateDiscTransform(null);
    this.scene.clearTrail();

    // Auto-select smart disc for hole distance
    if (this.hole.feet >= 340) this.selectedDiscIdx = 0; // Sun Blazer driver
    else if (this.hole.feet >= 265) this.selectedDiscIdx = 1; // Shady Hawk fairway
    else this.selectedDiscIdx = 2; // Creek Frog midrange

    this.aimTowardBasket();
    this.tiltDeg = 0;
    this.shotStyle = 'FLAT';

    this.mode = isTitlePreview ? 'TITLE' : 'AIM';
    this.scene.setGolferPosition(this.lie.x, this.lie.z);
    this.scene.setGolferPose(isTitlePreview ? 'golfer_idle' : 'golfer_aim', true);

    this.el.holeModal.classList.add('hidden');
    this.el.airCurlPanel.classList.add('hidden');
    this.el.swingPanel.classList.remove('hidden');
    this.el.speedlines.classList.add('hidden');

    this.updateAllUI();
    this.updatePreviewArc();
    this.updateCamera(true);
  }

  aimTowardBasket() {
    const dx = this.hole.basket.x - this.lie.x;
    const dz = this.hole.basket.z - this.lie.z;
    this.aimYaw = Math.atan2(dx, dz);
  }

  getDistanceToPinFt() {
    const dx = this.hole.basket.x - this.lie.x;
    const dz = this.hole.basket.z - this.lie.z;
    return Math.round(Math.hypot(dx, dz) * M_TO_FT);
  }

  isPuttingRange() {
    return this.getDistanceToPinFt() <= 55;
  }

  getCurrentDisc() {
    return DISCS[this.selectedDiscIdx];
  }

  renderDiscBag() {
    this.el.discBag.innerHTML = '';
    DISCS.forEach((d, idx) => {
      const card = document.createElement('button');
      card.className = 'disc-card' + (idx === this.selectedDiscIdx ? ' active' : '');
      card.id = `disc-btn-${d.id}`;
      card.innerHTML = `
        <span class="disc-key">${d.key}</span>
        <img src="${d.img}" alt="${d.name}" />
        <div class="disc-meta">
          <strong>${d.name}</strong>
          <small>${d.type}</small>
          <small>${d.ratings}</small>
        </div>
      `;
      card.addEventListener('click', () => {
        if (this.mode !== 'AIM') return;
        this.selectDisc(idx);
      });
      this.el.discBag.appendChild(card);
    });
  }

  selectDisc(idx) {
    this.selectedDiscIdx = idx;
    sound.playClick(520 + idx * 70);
    this.scene.setDiscVisual(this.getCurrentDisc());
    this.scene.setGolferPose(this.getReadyPose(), true);
    this.updateAllUI();
    this.updatePreviewArc();
  }

  getReadyPose() {
    if (this.isPuttingRange()) return 'golfer_putt';
    if (this.isForehand) return 'golfer_forehand';
    return 'golfer_aim';
  }

  selectShotStyle(styleId) {
    if (this.mode !== 'AIM') return;
    if (styleId === 'SUPER' && this.groove < 50) {
      this.showTextCallout('NEED 50% GROOVE!', 'Hit Star Rings or Sweet-Spot throws!');
      sound.playClick(260);
      return;
    }
    this.shotStyle = styleId;
    sound.playClick(styleId === 'SUPER' ? 880 : 620);
    this.scene.setGolferPose(this.getReadyPose(), true);
    this.updateAllUI();
    this.updatePreviewArc();
  }

  updateAllUI() {
    if (!this.hole) return;
    this.el.holeNum.textContent = `HOLE ${this.hole.number}`;
    this.el.holeName.textContent = this.hole.name;
    this.el.par.textContent = `PAR ${this.hole.par}`;
    this.el.dist.textContent = `${this.hole.feet} FT`;
    this.el.stroke.textContent = `STROKE ${this.stroke}`;

    const toPin = this.getDistanceToPinFt();
    this.el.toPin.textContent = this.isPuttingRange() ? `PUTT • ${toPin} FT` : `${toPin} FT TO PIN`;
    this.el.caddyText.textContent = this.isPuttingRange()
      ? 'Putting Circle! Aim straight at the Mach-X chains and release gently!'
      : this.hole.tip;

    // Wind arrow
    this.el.windVal.textContent = `${this.hole.windSpeedMph} MPH`;
    const windDeg = ((this.hole.windAngle - this.aimYaw) * 180) / Math.PI - 90;
    this.el.windArrow.style.transform = `rotate(${windDeg}deg)`;

    // Groove meter
    this.el.grooveFill.style.width = `${Math.min(100, Math.round(this.groove))}%`;
    this.el.points.textContent = `${this.stylePoints} PTS`;
    const superReady = this.groove >= 50;
    this.el.grooveCard.classList.toggle('super-ready', superReady);
    this.el.grooveStatus.textContent = superReady
      ? '★ SUPER SHOT READY! PRESS [4/SUPER]!'
      : 'FILL TO 50% FOR SUPER SHOT!';
    this.el.btnSuper.classList.toggle('ready', superReady);
    this.el.btnSuper.classList.toggle('disabled', !superReady);

    // Total round relative to par
    this.el.totalScore.textContent = this.formatRelScore(this.getTotalRelPar());

    // Disc bag active state
    const cards = this.el.discBag.querySelectorAll('.disc-card');
    cards.forEach((c, i) => c.classList.toggle('active', i === this.selectedDiscIdx));

    // Shot style buttons
    this.el.shotBtns.forEach((b) => b.classList.toggle('active', b.dataset.shot === this.shotStyle));

    // Hand toggle & tilt visual
    this.el.btnBackhand.classList.toggle('active', !this.isForehand);
    this.el.btnForehand.classList.toggle('active', this.isForehand);
    this.el.tiltBar.style.transform = `rotate(${this.tiltDeg}deg)`;
    const tiltWord = this.tiltDeg < -4 ? 'HYZER' : this.tiltDeg > 4 ? 'ANHYZER' : 'FLAT';
    this.el.tiltLabel.textContent = `${tiltWord} ${Math.abs(this.tiltDeg)}°`;

    // Scout cam button
    this.el.btnScout.classList.toggle('active', this.scoutCam);
    this.el.btnScout.textContent = this.scoutCam ? '🎥 BACK TO TEE [C]' : '🔭 SCOUT PIN [C]';
  }

  getTotalRelPar() {
    const raw = getRawHoles();
    let rel = 0;
    this.scores.forEach((s, i) => {
      if (s !== null) rel += s - raw[i].par;
    });
    return rel;
  }

  formatRelScore(rel) {
    if (rel === 0) return 'E';
    return rel > 0 ? `+${rel}` : `${rel}`;
  }

  updatePreviewArc() {
    if (this.mode !== 'AIM' && this.mode !== 'CHARGING') {
      this.scene.updatePreview(null, null, 0, false);
      return;
    }
    const disc = this.getCurrentDisc();
    const style = SHOT_STYLES[this.shotStyle];
    const previewPower = this.mode === 'CHARGING' ? Math.max(0.25, this.chargeVal) : (this.isPuttingRange() ? Math.min(0.9, this.getDistanceToPinFt() / 52) : 0.88);
    const origin = { x: this.lie.x, y: this.hole.getHeight(this.lie.x, this.lie.z), z: this.lie.z };
    const { points, landing } = simulatePreviewPath(
      {
        origin,
        aimYaw: this.aimYaw,
        disc,
        styleId: this.shotStyle,
        power: previewPower,
        snapOffset: 0,
        tiltDeg: this.tiltDeg,
        isForehand: this.isForehand,
        isPutting: this.isPuttingRange()
      },
      this.hole
    );
    this.scene.updatePreview(points, landing, style.color, true);
  }

  // ===== TIGER WOODS SWING START / RELEASE =====
  beginHoldCharge() {
    if (this.mode !== 'AIM') return;
    sound.ensureContext();
    sound.startGroove();
    this.mode = 'CHARGING';
    this.isChargingHold = true;
    this.chargeVal = 0.05;
    this.chargeDir = 1;
    this.scoutCam = false;
    this.scene.setGolferPose(this.isPuttingRange() ? 'golfer_putt' : this.isForehand ? 'golfer_forehand' : 'golfer_windup', true);
    this.el.swingHint.innerHTML = 'RELEASE IN<br/>GOLD ZONE!';
    this.el.btnThrow.textContent = '🔥 RELEASE NOW!';
    this.updateAllUI();
  }

  releaseHoldCharge() {
    if (!this.isChargingHold || this.mode !== 'CHARGING') return;
    this.isChargingHold = false;
    const val = this.chargeVal;
    // Sweet spot is 0.78 .. 0.90!
    const distFromSweet = Math.abs(val - 0.84);
    const isPerfect = distFromSweet < 0.065;
    const snapOffset = isPerfect ? 0 : (val - 0.84) * 1.4;
    const power = Math.max(0.24, Math.min(1.06, val * 1.12));
    this.executeThrow(power, snapOffset, isPerfect);
  }

  executeThrow(power, snapOffset, isPerfect) {
    this.mode = 'FLIGHT';
    this.scoutCam = false;
    this.el.btnThrow.textContent = '🥏 HOLD TO THROW';
    this.el.swingHint.innerHTML = 'DRAG ↓ THEN ↑<br/>OR HOLD SPACE';
    this.el.swingFill.style.height = '0%';
    this.el.swingNeedle.style.bottom = '0%';
    this.el.swingPanel.classList.add('hidden');
    this.el.airCurlPanel.classList.remove('hidden');
    this.el.curlEnergyFill.style.width = '100%';

    const disc = this.getCurrentDisc();
    const style = SHOT_STYLES[this.shotStyle];
    const isSuper = this.shotStyle === 'SUPER' && this.groove >= 50;

    if (isSuper) {
      this.groove = Math.max(0, this.groove - 50);
      this.stylePoints += 200;
      this.hitStopTimer = 0.14;
      this.scene.addShake(0.45);
      this.el.speedlines.classList.remove('hidden');
      this.showStickerCallout('./assets/fx_super_shot.png', 'SHADY ZONE SUPER SHOT!');
      this.scene.spawnBurst(this.lie.x, this.hole.getHeight(this.lie.x, this.lie.z) + 1.4, this.lie.z, 0xffd83b, 26);
    } else if (isPerfect) {
      this.groove = Math.min(100, this.groove + 18);
      this.stylePoints += 120;
      this.hitStopTimer = 0.06;
      this.showTextCallout('PERFECT SNAP!', '+18% GROOVE ⚡');
      this.scene.spawnBurst(this.lie.x, this.hole.getHeight(this.lie.x, this.lie.z) + 1.3, this.lie.z, style.color, 14);
    } else {
      this.groove = Math.min(100, this.groove + 6);
    }

    sound.playThrow(isSuper ? 'SUPER' : this.shotStyle, isPerfect);

    this.scene.setGolferPose('golfer_throw', true);
    this.scene.setDiscVisual(disc);
    this.scene.updatePreview(null, null, 0, false);
    this.scene.startTrail(isSuper ? 0xffd83b : style.color, isSuper);

    const origin = { x: this.lie.x, y: this.hole.getHeight(this.lie.x, this.lie.z), z: this.lie.z };
    this.discState = createDiscLaunchState({
      origin,
      aimYaw: this.aimYaw,
      disc,
      styleId: isSuper ? 'SUPER' : this.shotStyle,
      power,
      snapOffset,
      tiltDeg: this.tiltDeg,
      isForehand: this.isForehand,
      isPutting: this.isPuttingRange()
    });

    // Reset Super Shot back to Flat after using it
    if (isSuper) this.shotStyle = 'FLAT';
    this.updateAllUI();
  }

  // Tiger Woods Mid-Air Curl / Spin Boost!
  applyAirCurl(dir) {
    if (this.mode !== 'FLIGHT' || !this.discState || !this.discState.inAir) return;
    if (this.discState.curlEnergy <= 0.05) return;

    this.discState.curlEnergy = Math.max(0, this.discState.curlEnergy - 0.24);
    this.el.curlEnergyFill.style.width = `${Math.round(this.discState.curlEnergy * 100)}%`;

    const speedH = Math.hypot(this.discState.vx, this.discState.vz);
    if (speedH < 0.5) return;
    const fx = this.discState.vx / speedH;
    const fz = this.discState.vz / speedH;
    const rx = -fz; // screen-right perpendicular
    const rz = fx;

    if (dir === 'LEFT') {
      this.discState.curlForceX -= rx * 20;
      this.discState.curlForceZ -= rz * 20;
      this.discState.roll -= 0.14;
    } else if (dir === 'RIGHT') {
      this.discState.curlForceX += rx * 20;
      this.discState.curlForceZ += rz * 20;
      this.discState.roll += 0.14;
    } else if (dir === 'BOOST') {
      this.discState.vx += fx * 3.0;
      this.discState.vz += fz * 3.0;
      this.discState.vy += 1.0;
    }

    sound.playAirCurl();
    this.scene.spawnBurst(this.discState.x, this.discState.y, this.discState.z, 0x1cd4ff, 8);
  }

  // ===== COMIC CALLOUTS =====
  showStickerCallout(imgSrc, subText = '') {
    const el = document.createElement('div');
    el.className = 'callout-sticker';
    el.innerHTML = `<img src="${imgSrc}" alt="${subText}" />${subText ? `<div class="callout-sub-banner">${subText}</div>` : ''}`;
    this.el.calloutStage.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }

  showTextCallout(mainText, subText = '') {
    const el = document.createElement('div');
    el.className = 'callout-sticker';
    el.innerHTML = `<div class="callout-text-banner">${mainText}</div>${subText ? `<div class="callout-sub-banner">${subText}</div>` : ''}`;
    this.el.calloutStage.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }

  // ===== FLIGHT EVENT HANDLERS =====
  onStarRingCollected(ring) {
    sound.playStarRing();
    this.groove = Math.min(100, this.groove + 28);
    this.stylePoints += 250;
    this.scene.spawnBurst(ring.x, ring.y, ring.z, 0xffd83b, 22);
    this.showTextCallout('★ STAR RING! ★', '+28% GROOVE • +250 PTS');
    this.updateAllUI();
  }

  onTreeBonk(tree, state) {
    sound.playTreeBonk();
    this.hitStopTimer = 0.09;
    this.scene.addShake(0.38);
    this.scene.setGolferPose('golfer_bonk', true);
    this.scene.spawnBurst(state.x, state.y, state.z, 0x7ae02c, 16);
    this.showStickerCallout('./assets/fx_bonk.png', 'SHADY OAK BONK!');
  }

  onChainsCaught(state) {
    sound.playChains();
    this.hitStopTimer = 0.14;
    this.scene.addShake(0.42);
    this.el.speedlines.classList.add('hidden');
    this.el.airCurlPanel.classList.add('hidden');
    this.scene.setBasketChainsActive(true);
    this.scene.setGolferPose('golfer_victory', true);
    this.scene.spawnBurst(state.x, state.y + 0.4, state.z, 0xffd83b, 35);

    const diff = this.stroke - this.hole.par;
    const isAce = this.stroke === 1;
    const label = isAce ? 'HOLY ACE!! 🏆' : diff <= -2 ? 'EAGLE!! 🦅' : diff === -1 ? 'BIRDIE! 🐦' : diff === 0 ? 'NICE PAR!' : diff === 1 ? 'BOGEY' : `+${diff}`;

    this.groove = Math.min(100, this.groove + (isAce ? 60 : diff < 0 ? 35 : 15));
    this.stylePoints += isAce ? 1500 : diff < 0 ? 500 : 200;
    this.scores[this.holeIndex] = this.stroke;

    this.showStickerCallout('./assets/fx_chains.png', label);
    setTimeout(() => sound.playVictoryFanfare(diff <= -1 || isAce), 240);

    this.mode = 'HOLE_DONE';
    setTimeout(() => this.showHoleCompleteModal(label), 1450);
  }

  onDiscRest(state) {
    this.el.speedlines.classList.add('hidden');
    this.el.airCurlPanel.classList.add('hidden');
    this.mode = 'RESOLVING';
    this.resolveTimer = 1.15;

    if (state.mandoMissed) {
      this.stroke += 1; // Penalty stroke
      this.showTextCallout('MISSED MANDO!', '+1 Penalty — Re-throw from previous lie');
      sound.playTreeBonk();
      this.lie = { ...this.prevLie };
      return;
    }

    if (state.isOB) {
      this.stroke += 1;
      this.showTextCallout(state.obReason.toUpperCase(), '+1 OB Penalty Stroke');
      // Place safely back on fairway near entry
      const safeZ = Math.max(0, Math.min(this.hole.lengthM - 6, state.z - 8));
      const safeX = this.hole.fairwayCenterX(safeZ);
      this.lie = { x: safeX, z: safeZ };
      return;
    }

    // Parked bonus!
    const distPin = Math.hypot(state.x - this.hole.basket.x, state.z - this.hole.basket.z) * M_TO_FT;
    if (distPin < 24) {
      this.groove = Math.min(100, this.groove + 15);
      this.stylePoints += 150;
      this.scene.triggerSpectatorCheer();
      this.showTextCallout('PARKED! 🎯', `${Math.round(distPin)} FT TAP-IN!`);
    }

    this.prevLie = { ...this.lie };
    this.lie = { x: state.x, z: state.z };
  }

  finishResolveNextStroke() {
    this.stroke += 1;
    this.mode = 'AIM';
    this.discState = null;
    this.scene.updateDiscTransform(null);
    this.scene.clearTrail();
    this.scene.setGolferPosition(this.lie.x, this.lie.z);
    this.aimTowardBasket();

    // Auto-select putter when inside putting circle, midrange for short approaches!
    const distFt = this.getDistanceToPinFt();
    if (distFt <= 55) {
      this.selectedDiscIdx = 3; // Chain Jammer putter
      this.tiltDeg = 0;
      this.shotStyle = 'FLAT';
    } else if (distFt <= 160 && this.selectedDiscIdx < 2) {
      this.selectedDiscIdx = 2;
    }

    this.scene.setDiscVisual(this.getCurrentDisc());
    this.scene.setGolferPose(this.getReadyPose(), true);
    this.el.swingPanel.classList.remove('hidden');
    this.updateAllUI();
    this.updatePreviewArc();
  }

  showHoleCompleteModal(label) {
    this.el.resultBadge.textContent = label;
    this.el.resultTitle.textContent = `Hole ${this.hole.number}: ${this.hole.name}`;
    this.el.resStrokes.textContent = this.stroke;
    this.el.resPar.textContent = this.hole.par;
    this.el.resTotal.textContent = this.formatRelScore(this.getTotalRelPar());
    this.el.resPts.textContent = this.stylePoints;
    this.el.btnNextHole.textContent = this.holeIndex === TOTAL_HOLES - 1 ? '🏆 FINISH & SCORECARD' : `NEXT: HOLE ${this.hole.number + 1} ▶`;
    this.el.holeModal.classList.remove('hidden');
    this.updateAllUI();
  }

  openScorecard() {
    const raw = getRawHoles();
    this.el.scorecardGrid.innerHTML = '';
    raw.forEach((h, i) => {
      const s = this.scores[i];
      let cls = '';
      if (s !== null) {
        if (s < h.par) cls = 'birdie';
        else if (s === h.par) cls = 'par';
        else cls = 'bogey';
      }
      const tile = document.createElement('button');
      tile.className = 'sc-hole-tile' + (i === this.holeIndex ? ' current' : '');
      tile.innerHTML = `
        <div class="sc-hole-top">
          <span>#${h.number}</span>
          <span class="sc-hole-score ${cls}">${s !== null ? s : '-'}</span>
        </div>
        <div class="sc-hole-name">${h.name}</div>
        <div class="sc-hole-dist">Par ${h.par} • ${h.feet} ft</div>
      `;
      tile.addEventListener('click', () => {
        this.startGame(i);
      });
      this.el.scorecardGrid.appendChild(tile);
    });
    this.el.scorecardModal.classList.remove('hidden');
  }

  // ===== SETTINGS & WOW CAMERA ZOOM HELPERS =====
  getMaxZoomLabel(val) {
    if (val <= 1.5) return `${val.toFixed(1)}x (Close)`;
    if (val <= 2.2) return `${val.toFixed(1)}x (Classic)`;
    if (val <= 3.1) return `${val.toFixed(1)}x (Far)`;
    return `${val.toFixed(1)}x (WoW Max)`;
  }

  syncSettingsUI() {
    if (!this.el || !this.el.sliderMaxZoom) return;
    this.el.sliderMaxZoom.value = String(this.settings.maxZoomDistance);
    this.el.valMaxZoom.textContent = this.getMaxZoomLabel(this.settings.maxZoomDistance);
    this.el.sliderZoomSpeed.value = String(this.settings.zoomSpeed);
    this.el.valZoomSpeed.textContent = `${this.settings.zoomSpeed.toFixed(1)}x`;
    this.el.chkInvertZoom.checked = this.settings.invertZoom;
    this.el.chkMusic.checked = this.settings.musicEnabled;
    this.el.chkSfx.checked = this.settings.sfxEnabled;
    this.el.valCurrentZoom.textContent = `${this.targetZoom.toFixed(2)}x`;
    if (this.el.btnMusic) {
      this.el.btnMusic.textContent = this.settings.musicEnabled ? '🔊' : '🔇';
    }
  }

  isSettingsOpen() {
    return this.el.settingsModal && !this.el.settingsModal.classList.contains('hidden');
  }

  openSettings() {
    this.syncSettingsUI();
    this.el.settingsModal.classList.remove('hidden');
    sound.playClick(640);
  }

  closeSettings() {
    this.el.settingsModal.classList.add('hidden');
    sound.playClick(500);
  }

  adjustZoom(deltaSteps, showToast = true) {
    const step = 0.16 * this.settings.zoomSpeed;
    const next = Math.max(this.minZoom, Math.min(this.settings.maxZoomDistance, this.targetZoom + deltaSteps * step));
    this.targetZoom = Math.round(next * 100) / 100;
    if (this.el.valCurrentZoom) {
      this.el.valCurrentZoom.textContent = `${this.targetZoom.toFixed(2)}x`;
    }
    if (showToast) {
      this.showZoomToast(`🔍 ZOOM ${this.targetZoom.toFixed(1)}x / ${this.settings.maxZoomDistance.toFixed(1)}x MAX`);
    }
  }

  showZoomToast(text) {
    if (!this.el.zoomToast) return;
    this.el.zoomToast.textContent = text;
    this.el.zoomToast.classList.remove('hidden', 'fading');
    clearTimeout(this.zoomToastTimer);
    this.zoomToastTimer = setTimeout(() => {
      this.el.zoomToast.classList.add('fading');
      setTimeout(() => {
        if (this.el.zoomToast.classList.contains('fading')) {
          this.el.zoomToast.classList.add('hidden');
        }
      }, 240);
    }, 950);
  }

  // ===== CAMERA DIRECTOR =====
  updateCamera(snap = false) {
    if (!this.hole) return;
    const pos = new THREE.Vector3();
    const look = new THREE.Vector3();
    const zScale = this.currentZoom;

    if (this.mode === 'TITLE') {
      const t = this.scene.time * 0.25;
      const midZ = this.hole.lengthM * 0.35;
      pos.set(Math.sin(t) * 18, 9.5 + Math.sin(t * 1.4) * 1.5, midZ - Math.cos(t) * 20);
      look.set(this.hole.basket.x * 0.4, 2.2, midZ + 12);
    } else if (this.mode === 'FLIGHT' && this.discState) {
      const d = this.discState;
      const speedH = Math.hypot(d.vx, d.vz);
      const dirX = speedH > 0.8 ? d.vx / speedH : Math.sin(this.aimYaw);
      const dirZ = speedH > 0.8 ? d.vz / speedH : Math.cos(this.aimYaw);
      const flightZoom = Math.max(0.65, Math.min(2.6, zScale));

      // Dramatic Ace-Watch camera swoop when approaching basket!
      const distBasket = Math.hypot(d.x - this.hole.basket.x, d.z - this.hole.basket.z);
      if (distBasket < 13 && d.inAir) {
        pos.set(
          d.x - dirX * (5.2 * flightZoom) + 2.4,
          Math.max(d.y + 1.4 * flightZoom, this.hole.getHeight(d.x, d.z) + 2.1),
          d.z - dirZ * (5.2 * flightZoom)
        );
        look.set(this.hole.basket.x, this.hole.getHeight(this.hole.basket.x, this.hole.basket.z) + 1.2, this.hole.basket.z);
      } else {
        pos.set(
          d.x - dirX * (6.8 * flightZoom),
          Math.max(d.y + 2.3 * flightZoom, this.hole.getHeight(d.x, d.z) + 2.4),
          d.z - dirZ * (6.8 * flightZoom)
        );
        look.set(d.x + dirX * 10, d.y + 0.3, d.z + dirZ * 10);
      }
    } else if (this.mode === 'HOLE_DONE') {
      const t = this.scene.time * 1.1;
      const by = this.hole.getHeight(this.hole.basket.x, this.hole.basket.z);
      const orbitDist = 6.5 * Math.max(0.65, Math.min(2.4, zScale));
      pos.set(this.hole.basket.x + Math.sin(t) * orbitDist, by + 3.2 * Math.max(0.75, Math.min(2.2, zScale)), this.hole.basket.z - Math.cos(t) * orbitDist);
      look.set(this.hole.basket.x, by + 1.3, this.hole.basket.z);
    } else if (this.scoutCam) {
      // Tiger Woods Aerial Scout Pin Camera (zoomable via scroll wheel!)
      const by = this.hole.getHeight(this.hole.basket.x, this.hole.basket.z);
      const dx = this.hole.basket.x - this.lie.x;
      const dz = this.hole.basket.z - this.lie.z;
      const d = Math.max(1, Math.hypot(dx, dz));
      const scoutDist = 16 * zScale;
      const scoutUp = 11.5 * (0.55 + 0.45 * zScale);
      pos.set(this.hole.basket.x - (dx / d) * scoutDist, by + scoutUp, this.hole.basket.z - (dz / d) * scoutDist);
      look.set(this.hole.basket.x, by + 1.1, this.hole.basket.z);
    } else {
      // Classic Tiger Woods Behind-The-Golfer Camera + WoW Scroll Zoom!
      const gy = this.hole.getHeight(this.lie.x, this.lie.z);
      const fx = Math.sin(this.aimYaw);
      const fz = Math.cos(this.aimYaw);
      const baseBack = this.isPuttingRange() ? 4.8 : 6.4;
      const baseUp = this.isPuttingRange() ? 2.4 : 3.2;
      const camBack = baseBack * zScale;
      // Gently gain elevation as you zoom further out (World of Warcraft bird's-eye feel!)
      const camUp = baseUp * (0.42 + 0.58 * zScale) + Math.max(0, zScale - 1.4) * 1.45;
      const lookAhead = 22 + Math.max(0, zScale - 1.0) * 8;
      pos.set(this.lie.x - fx * camBack, gy + camUp, this.lie.z - fz * camBack);
      look.set(this.lie.x + fx * lookAhead, gy + 1.85, this.lie.z + fz * lookAhead);
    }

    this.scene.setCameraTarget(pos, look, snap);
  }

  // ===== MAIN LOOP =====
  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    // Smooth World of Warcraft-style camera zoom spring
    this.currentZoom += (this.targetZoom - this.currentZoom) * Math.min(1, dt * 10);

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      this.scene.render(dt * 0.15);
      return;
    }

    // Smooth continuous aiming (keyboard or HUD buttons)
    if (this.mode === 'AIM') {
      let aimInput = this.holdAimDir;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) aimInput += 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) aimInput -= 1;
      if (aimInput !== 0) {
        this.aimYaw += aimInput * dt * 1.15;
        this.updatePreviewArc();
        const windDeg = ((this.hole.windAngle - this.aimYaw) * 180) / Math.PI - 90;
        this.el.windArrow.style.transform = `rotate(${windDeg}deg)`;
      }
    }

    // Tiger Woods Hold-to-Charge rhythmic oscillation bar
    if (this.mode === 'CHARGING' && this.isChargingHold) {
      const speed = this.isPuttingRange() ? 0.95 : 1.38;
      this.chargeVal += this.chargeDir * speed * dt;
      if (this.chargeVal >= 1.0) {
        this.chargeVal = 1.0;
        this.chargeDir = -1;
      } else if (this.chargeVal <= 0.08) {
        this.chargeVal = 0.08;
        this.chargeDir = 1;
      }
      const pct = Math.round(this.chargeVal * 100);
      this.el.swingFill.style.height = `${pct}%`;
      this.el.swingNeedle.style.bottom = `${pct}%`;
      this.updatePreviewArc();
    }

    // Active 3D disc flight physics
    if (this.mode === 'FLIGHT' && this.discState) {
      const substeps = 3;
      const subDt = dt / substeps;
      for (let s = 0; s < substeps; s++) {
        if (this.mode !== 'FLIGHT') break;
        stepDiscPhysics(this.discState, this.hole, subDt, {
          onStarRing: (ring) => this.onStarRingCollected(ring),
          onTreeBonk: (tr, st) => this.onTreeBonk(tr, st),
          onChains: (st) => this.onChainsCaught(st),
          onSplash: (st) => {
            sound.playSplash();
            this.scene.spawnBurst(st.x, st.y + 0.2, st.z, 0x3be8ff, 22);
          },
          onBounce: (st) => {
            sound.playClick(220);
            this.scene.spawnBurst(st.x, st.y, st.z, 0xe8c77b, 7);
          },
          onPoleHit: () => sound.playClick(950),
          onMandoMiss: () => sound.playTreeBonk(),
          onRest: (st) => this.onDiscRest(st)
        });
      }
      this.scene.updateDiscTransform(this.discState);
      if (this.discState.inAir) {
        this.scene.pushTrailPoint(this.discState.x, this.discState.y, this.discState.z);
      }
    }

    // Pause briefly on landing before moving golfer to next lie
    if (this.mode === 'RESOLVING') {
      this.resolveTimer -= dt;
      if (this.resolveTimer <= 0) {
        this.finishResolveNextStroke();
      }
    }

    this.updateCamera(false);
    this.scene.render(dt);
  }

  // ===== INPUT BINDINGS =====
  bindEvents() {
    // Title screen
    document.getElementById('btn-start-round').addEventListener('click', () => this.startGame(0));
    document.getElementById('btn-pick-hole').addEventListener('click', () => {
      sound.ensureContext();
      this.openScorecard();
    });

    // Scorecard & Audio
    document.getElementById('btn-scorecard').addEventListener('click', () => this.openScorecard());
    document.getElementById('btn-close-scorecard').addEventListener('click', () => this.el.scorecardModal.classList.add('hidden'));
    document.getElementById('btn-resume-game').addEventListener('click', () => this.el.scorecardModal.classList.add('hidden'));
    document.getElementById('btn-restart-round').addEventListener('click', () => {
      this.scores.fill(null);
      this.stylePoints = 0;
      this.groove = 35;
      this.startGame(0);
    });
    this.el.btnMusic.addEventListener('click', () => {
      const on = sound.toggleMusic();
      this.settings.musicEnabled = on;
      this.saveSettings();
      this.syncSettingsUI();
    });

    // Settings Modal (WoW Max Camera Zoom Distance & Audio)
    this.el.btnSettings.addEventListener('click', () => this.openSettings());
    document.getElementById('btn-close-settings').addEventListener('click', () => this.closeSettings());
    document.getElementById('btn-settings-done').addEventListener('click', () => this.closeSettings());
    this.el.settingsModal.addEventListener('click', (e) => {
      if (e.target === this.el.settingsModal) this.closeSettings();
    });

    this.el.sliderMaxZoom.addEventListener('input', (e) => {
      const val = Math.max(1.2, Math.min(4.0, parseFloat(e.target.value) || DEFAULT_SETTINGS.maxZoomDistance));
      this.settings.maxZoomDistance = Math.round(val * 10) / 10;
      if (this.targetZoom > this.settings.maxZoomDistance) {
        this.targetZoom = this.settings.maxZoomDistance;
      }
      this.saveSettings();
      this.syncSettingsUI();
    });

    this.el.sliderZoomSpeed.addEventListener('input', (e) => {
      const val = Math.max(0.5, Math.min(2.0, parseFloat(e.target.value) || DEFAULT_SETTINGS.zoomSpeed));
      this.settings.zoomSpeed = Math.round(val * 10) / 10;
      this.saveSettings();
      this.syncSettingsUI();
    });

    this.el.chkInvertZoom.addEventListener('change', (e) => {
      this.settings.invertZoom = !!e.target.checked;
      this.saveSettings();
    });

    document.getElementById('btn-reset-zoom').addEventListener('click', () => {
      this.targetZoom = 1.0;
      sound.playClick(600);
      this.syncSettingsUI();
      this.showZoomToast('🔍 ZOOM RESET (1.0x)');
    });

    this.el.chkMusic.addEventListener('change', (e) => {
      this.settings.musicEnabled = !!e.target.checked;
      this.applyAudioSettings();
      this.saveSettings();
      this.syncSettingsUI();
    });

    this.el.chkSfx.addEventListener('change', (e) => {
      this.settings.sfxEnabled = !!e.target.checked;
      this.applyAudioSettings();
      this.saveSettings();
      this.syncSettingsUI();
    });

    document.getElementById('btn-settings-defaults').addEventListener('click', () => {
      this.settings = { ...DEFAULT_SETTINGS };
      this.targetZoom = 1.0;
      this.applyAudioSettings();
      this.saveSettings();
      this.syncSettingsUI();
      sound.playClick(580);
      this.showZoomToast('⚙️ DEFAULTS RESTORED');
    });

    // Hole complete modal
    this.el.btnNextHole.addEventListener('click', () => {
      if (this.holeIndex === TOTAL_HOLES - 1) {
        this.el.holeModal.classList.add('hidden');
        this.openScorecard();
      } else {
        this.loadHole(this.holeIndex + 1, false);
      }
    });
    document.getElementById('btn-replay-hole').addEventListener('click', () => {
      this.loadHole(this.holeIndex, false);
    });

    // Shot style buttons
    this.el.shotBtns.forEach((btn) => {
      btn.addEventListener('click', () => this.selectShotStyle(btn.dataset.shot));
    });

    // Backhand / Forehand & Tilt
    this.el.btnBackhand.addEventListener('click', () => {
      if (this.mode !== 'AIM') return;
      this.isForehand = false;
      sound.playClick(540);
      this.scene.setGolferPose(this.getReadyPose(), true);
      this.updateAllUI();
      this.updatePreviewArc();
    });
    this.el.btnForehand.addEventListener('click', () => {
      if (this.mode !== 'AIM') return;
      this.isForehand = true;
      sound.playClick(640);
      this.scene.setGolferPose(this.getReadyPose(), true);
      this.updateAllUI();
      this.updatePreviewArc();
    });
    document.getElementById('btn-tilt-left').addEventListener('click', () => this.nudgeTilt(-10));
    document.getElementById('btn-tilt-right').addEventListener('click', () => this.nudgeTilt(10));

    // Camera buttons
    this.el.btnScout.addEventListener('click', () => {
      if (this.mode !== 'AIM') return;
      this.scoutCam = !this.scoutCam;
      sound.playClick(680);
      this.updateAllUI();
    });
    document.getElementById('btn-reset-aim').addEventListener('click', () => {
      if (this.mode !== 'AIM') return;
      this.aimTowardBasket();
      this.tiltDeg = 0;
      sound.playClick(600);
      this.updateAllUI();
      this.updatePreviewArc();
    });

    // Aim hold buttons
    const bindHold = (id, dir) => {
      const b = document.getElementById(id);
      b.addEventListener('pointerdown', () => { this.holdAimDir = dir; });
      window.addEventListener('pointerup', () => { if (this.holdAimDir === dir) this.holdAimDir = 0; });
    };
    bindHold('btn-aim-left', 1);
    bindHold('btn-aim-right', -1);

    // Hold-to-throw button
    this.el.btnThrow.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.beginHoldCharge();
    });
    window.addEventListener('pointerup', () => {
      if (this.isChargingHold) this.releaseHoldCharge();
    });

    // Tiger Woods True-Swing Drag-Down & Flick-Up on Swing Pad!
    this.el.swingPad.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'AIM') return;
      e.preventDefault();
      sound.ensureContext();
      sound.startGroove();
      this.mode = 'CHARGING';
      this.isChargingHold = false;
      this.dragSwing = { active: true, startY: e.clientY, startX: e.clientX, maxPull: 0, lateralErr: 0 };
      this.scene.setGolferPose(this.isPuttingRange() ? 'golfer_putt' : 'golfer_windup', true);
      this.el.swingHint.innerHTML = 'PULL ↓<br/>FLICK ↑!';
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.dragSwing.active || this.mode !== 'CHARGING') return;
      const dy = e.clientY - this.dragSwing.startY; // positive = pulled down
      const dx = e.clientX - this.dragSwing.startX;
      const pull = Math.max(0, Math.min(1, dy / 115));
      if (pull > this.dragSwing.maxPull) this.dragSwing.maxPull = pull;
      this.dragSwing.lateralErr = Math.max(-1, Math.min(1, dx / 55));
      this.chargeVal = Math.max(0.15, pull);
      const pct = Math.round(this.chargeVal * 100);
      this.el.swingFill.style.height = `${pct}%`;
      this.el.swingNeedle.style.bottom = `${pct}%`;
      this.updatePreviewArc();

      // Detect snappy upward flick after pulling back!
      if (this.dragSwing.maxPull > 0.25 && dy < this.dragSwing.maxPull * 115 - 48) {
        const power = Math.max(0.28, Math.min(1.06, this.dragSwing.maxPull * 1.08));
        const isPerfect = Math.abs(this.dragSwing.maxPull - 0.84) < 0.12 && Math.abs(this.dragSwing.lateralErr) < 0.35;
        this.dragSwing.active = false;
        this.executeThrow(power, this.dragSwing.lateralErr * 0.7, isPerfect);
      }
    });
    window.addEventListener('pointerup', () => {
      if (!this.dragSwing.active || this.mode !== 'CHARGING') return;
      this.dragSwing.active = false;
      if (this.dragSwing.maxPull > 0.15) {
        const power = Math.max(0.25, Math.min(1.05, this.dragSwing.maxPull * 1.05));
        const isPerfect = Math.abs(this.dragSwing.maxPull - 0.84) < 0.11;
        this.executeThrow(power, this.dragSwing.lateralErr * 0.65, isPerfect);
      } else {
        this.mode = 'AIM';
        this.scene.setGolferPose(this.getReadyPose(), false);
        this.el.swingFill.style.height = '0%';
        this.el.swingNeedle.style.bottom = '0%';
        this.el.swingHint.innerHTML = 'DRAG ↓ THEN ↑<br/>OR HOLD SPACE';
      }
    });

    // Click-drag on 3D canvas to rotate aim smoothly
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'AIM') return;
      this.canvasDrag = { active: true, lastX: e.clientX };
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.canvasDrag.active || this.mode !== 'AIM') return;
      const dx = e.clientX - this.canvasDrag.lastX;
      this.canvasDrag.lastX = e.clientX;
      this.aimYaw -= dx * 0.0045;
      this.updatePreviewArc();
    });
    window.addEventListener('pointerup', () => {
      this.canvasDrag.active = false;
    });

    // In-flight Air Curl buttons
    document.getElementById('btn-curl-left').addEventListener('click', () => this.applyAirCurl('LEFT'));
    document.getElementById('btn-curl-boost').addEventListener('click', () => this.applyAirCurl('BOOST'));
    document.getElementById('btn-curl-right').addEventListener('click', () => this.applyAirCurl('RIGHT'));

    // World of Warcraft-style Mouse Scroll Wheel Camera Zoom
    window.addEventListener(
      'wheel',
      (e) => {
        if (this.mode === 'TITLE') return;
        // Let modals scroll normally when open
        if (
          this.isSettingsOpen() ||
          !this.el.scorecardModal.classList.contains('hidden') ||
          !this.el.holeModal.classList.contains('hidden')
        ) {
          return;
        }
        e.preventDefault();
        const dir = Math.sign(e.deltaY); // +1 = scroll down (zoom out), -1 = scroll up (zoom in)
        if (dir === 0) return;
        const signed = this.settings.invertZoom ? -dir : dir;
        this.adjustZoom(signed, true);
      },
      { passive: false }
    );

    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      if (this.keys[e.code]) return;
      this.keys[e.code] = true;

      if (e.code === 'Escape' && this.mode !== 'TITLE') {
        if (!this.el.scorecardModal.classList.contains('hidden')) {
          this.el.scorecardModal.classList.add('hidden');
        } else if (this.isSettingsOpen()) {
          this.closeSettings();
        } else {
          this.openSettings();
        }
        return;
      }

      if (this.isSettingsOpen()) return;

      if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        if (this.mode !== 'TITLE') this.adjustZoom(-1, true);
        return;
      }
      if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        if (this.mode !== 'TITLE') this.adjustZoom(1, true);
        return;
      }

      if (this.mode === 'FLIGHT') {
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.applyAirCurl('LEFT');
        else if (e.code === 'KeyD' || e.code === 'ArrowRight') this.applyAirCurl('RIGHT');
        else if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
          e.preventDefault();
          this.applyAirCurl('BOOST');
        }
        return;
      }

      if (this.mode !== 'AIM') return;

      if (e.code === 'Space') {
        e.preventDefault();
        this.beginHoldCharge();
      } else if (e.code === 'KeyQ') {
        this.nudgeTilt(-10);
      } else if (e.code === 'KeyE') {
        this.nudgeTilt(10);
      } else if (e.code === 'KeyC') {
        this.scoutCam = !this.scoutCam;
        sound.playClick(680);
        this.updateAllUI();
      } else if (e.code === 'KeyR') {
        this.aimTowardBasket();
        this.tiltDeg = 0;
        this.updateAllUI();
        this.updatePreviewArc();
      } else if (e.code === 'Digit1') this.selectDisc(0);
      else if (e.code === 'Digit2') this.selectDisc(1);
      else if (e.code === 'Digit3') this.selectDisc(2);
      else if (e.code === 'Digit4') this.selectDisc(3);
      else if (e.code === 'KeyZ') this.selectShotStyle('SUPER');
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
      if (e.code === 'Space' && this.isChargingHold) {
        this.releaseHoldCharge();
      }
    });
  }

  nudgeTilt(delta) {
    if (this.mode !== 'AIM') return;
    this.tiltDeg = Math.max(-30, Math.min(30, this.tiltDeg + delta));
    sound.playClick(500 + this.tiltDeg * 4);
    this.updateAllUI();
    this.updatePreviewArc();
  }
}
