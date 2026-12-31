// Authentic & Arcade-Responsive Disc Golf Flight Physics
// Supports Hyzer/Anhyzer tilt, RHBH/RHFH spin polarity, Turn/Fade, Wind,
// Mario Tennis Shot Modifiers, Tiger Woods Mid-Air Curl Boost, Tree Bonks, Creek OB & Mach-X Chains!

import { SHOT_STYLES } from '../data/discs.js';

export function createDiscLaunchState({
  origin,
  aimYaw,       // radians: 0 = +Z down fairway, +X is left in Three.js if looking +Z? Let's define: forward = (sin(yaw), 0, cos(yaw))
  disc,
  styleId,
  power,        // 0.15 .. 1.08
  snapOffset,   // -1 .. +1 (0 = dead center sweet spot)
  tiltDeg,      // -30 (hyzer) .. +30 (anhyzer)
  isForehand,
  isPutting
}) {
  const style = SHOT_STYLES[styleId] || SHOT_STYLES.FLAT;
  const handSign = isForehand ? -1 : 1; // RHBH = +1 (fades left, turns right), RHFH = -1

  // Slight release angle drift if player missed the swing snap line
  const releaseYaw = aimYaw - snapOffset * 0.14;
  const loftDeg = isPutting ? 11.5 : style.loftDeg;
  const loftRad = (loftDeg * Math.PI) / 180;

  const baseSpeed = isPutting
    ? Math.min(disc.speed * 0.92, 16.8)
    : disc.speed * style.speedMult;
  const launchSpeed = baseSpeed * Math.max(0.22, power);

  const horizSpeed = launchSpeed * Math.cos(loftRad);
  const vy = launchSpeed * Math.sin(loftRad);
  const vx = Math.sin(releaseYaw) * horizSpeed;
  const vz = Math.cos(releaseYaw) * horizSpeed;

  // Bank angle (roll): negative = hyzer (left edge down for RHBH), positive = anhyzer
  const tiltRad = ((tiltDeg * Math.PI) / 180) + style.hyzerBias * handSign;

  return {
    x: origin.x,
    y: origin.y + 1.35,
    z: origin.z,
    vx,
    vy,
    vz,
    roll: tiltRad,
    spin: 1.0,
    age: 0,
    groundTime: 0,
    bounces: 0,
    handSign,
    disc,
    style,
    isPutting,
    inAir: true,
    resting: false,
    inBasket: false,
    isOB: false,
    obReason: '',
    mandoChecked: false,
    mandoMissed: false,
    treeBonks: 0,
    curlEnergy: 1.0,
    curlForceX: 0,
    curlForceZ: 0,
    spinVisual: 0
  };
}

export function isPointInCreek(hole, x, z) {
  if (!hole.creek) return false;
  const c = hole.creek;
  const cz = c.zCenter + x * Math.tan(c.angle || 0);
  // Check if over wooden bridge (bridge is safe!)
  if (c.hasBridge) {
    const bridgeX = hole.fairwayCenterX(c.zCenter);
    if (Math.abs(x - bridgeX) < 2.2) return false;
  }
  return Math.abs(z - cz) < c.width * 0.46;
}

export function checkOB(hole, x, z) {
  if (isPointInCreek(hole, x, z)) {
    return { ob: true, reason: hole.creek.isPool ? 'Vernal Pool OB!' : 'Creek Water OB!' };
  }
  if (hole.obRightX !== undefined && x < -hole.obRightX) {
    // Wait: let's keep screen-right consistent! When camera looks +Z, +X is screen-LEFT, -X is screen-RIGHT.
    // Let's handle both positive/negative consistently using world X:
    return { ob: true, reason: hole.obRightLabel || 'Out of Bounds!' };
  }
  if (hole.obLeftX !== undefined && x > Math.abs(hole.obLeftX)) {
    return { ob: true, reason: hole.obLeftLabel || 'Out of Bounds!' };
  }
  // Safety perimeter bounds
  if (Math.abs(x) > 58 || z < -28 || z > hole.lengthM + 48) {
    return { ob: true, reason: 'Park Perimeter OB!' };
  }
  return { ob: false, reason: '' };
}

export function stepDiscPhysics(state, hole, dt, callbacks = {}) {
  if (state.resting || state.inBasket) return;

  state.age += dt;
  state.spinVisual += dt * (18 + state.spin * 26);

  const speedHoriz = Math.hypot(state.vx, state.vz);
  const speedTotal = Math.hypot(speedHoriz, state.vy);

  // Wind vector (m/s)
  const windResist = state.style.windResist !== undefined ? state.style.windResist : 1.0;
  const windMs = hole.windSpeedMph * 0.22 * windResist;
  const windX = Math.sin(hole.windAngle) * windMs;
  const windZ = Math.cos(hole.windAngle) * windMs;

  if (state.inAir) {
    // Aerodynamic lift (glide)
    const liftRatio = Math.min(1.0, speedHoriz / 22);
    const gravity = 9.81;
    const lift = gravity * (0.46 + 0.34 * state.disc.glide) * liftRatio * Math.max(0.25, state.spin);

    // Drag
    const dragCoeff = state.isPutting ? 0.016 : 0.0115;
    const drag = dragCoeff * speedTotal;
    state.vx -= state.vx * drag * dt;
    state.vz -= state.vz * drag * dt;
    state.vy += (lift - gravity) * dt;
    state.vy -= state.vy * 0.05 * dt;

    // Rightward perpendicular vector relative to velocity (when moving +Z, right is -X in standard Three.js right-handed space!)
    // Forward = (fx, fz), Up = (0, 1, 0), Right = Forward x Up = (-fz, fx)
    if (speedHoriz > 0.6) {
      const fx = state.vx / speedHoriz;
      const fz = state.vz / speedHoriz;
      const rx = -fz;
      const rz = fx;

      const relSpeed = speedHoriz / Math.max(12, state.disc.speed);
      // High-speed Turn (pushes right for RHBH when relSpeed > 0.55)
      const turnPhase = Math.max(0, relSpeed - 0.52);
      const turnAccel = -state.disc.turn * state.style.turnMult * turnPhase * 6.2 * state.handSign;

      // Low-speed Fade (hooks left for RHBH as speed drops)
      const fadePhase = Math.max(0, 0.92 - relSpeed);
      const fadeAccel = -state.disc.fade * state.style.fadeMult * fadePhase * 5.6 * state.handSign;

      // Roll/Hyzer tilt lateral curve
      const tiltAccel = Math.sin(state.roll) * 7.8 * Math.min(1, speedHoriz / 15);

      // Total lateral force along screen-right (rx, rz)
      const latAccel = turnAccel + fadeAccel + tiltAccel;

      // Update roll smoothly toward fade bank as disc slows
      const targetRoll = state.roll - state.handSign * 0.35 * fadePhase * dt;
      state.roll = Math.max(-0.85, Math.min(0.85, targetRoll));

      state.vx += (rx * latAccel + windX * 0.45 + state.curlForceX) * dt;
      state.vz += (rz * latAccel + windZ * 0.45 + state.curlForceZ) * dt;
    }

    // Decay transient Tiger Woods air-curl boost impulse
    state.curlForceX *= Math.pow(0.08, dt);
    state.curlForceZ *= Math.pow(0.08, dt);
    state.spin = Math.max(0.25, state.spin - 0.14 * dt);

    // SUPER SHOT gentle chain magnetism when very close to basket!
    if (state.style.magnetRange) {
      const bY = hole.getHeight(hole.basket.x, hole.basket.z) + 1.25;
      const dx = hole.basket.x - state.x;
      const dy = bY - state.y;
      const dz = hole.basket.z - state.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < state.style.magnetRange && dist > 0.15) {
        const pull = (1 - dist / state.style.magnetRange) * 28;
        state.vx += (dx / dist) * pull * dt;
        state.vy += (dy / dist) * pull * dt;
        state.vz += (dz / dist) * pull * dt;
      }
    }
  } else {
    // Ground sliding / hill settling with Coulomb static & kinetic grass friction
    state.groundTime += dt;
    const groundY = hole.getHeight(state.x, state.z);

    // If a disc rolls down a creek bank into water, splash & settle immediately
    if (isPointInCreek(hole, state.x, state.z)) {
      state.vx = state.vy = state.vz = 0;
      state.y = groundY + 0.06;
      state.resting = true;
      state.isOB = true;
      state.obReason = hole.creek.isPool ? 'Vernal Pool OB!' : 'Splash! Creek OB!';
      if (callbacks.onSplash) callbacks.onSplash(state);
      if (callbacks.onRest) callbacks.onRest(state);
      return;
    }

    // Estimate terrain slope for realistic Harry's Hill roll-aways without endless creeping
    const eps = 0.5;
    const dhx = (hole.getHeight(state.x + eps, state.z) - hole.getHeight(state.x - eps, state.z)) / (2 * eps);
    const dhz = (hole.getHeight(state.x, state.z + eps) - hole.getHeight(state.x, state.z - eps)) / (2 * eps);
    const slopeMag = Math.hypot(dhx, dhz);

    // Only slopes steeper than static grass grip (~12 deg) pull a sliding disc, and fade out as it lays flat
    const staticSlopeThreshold = state.style.id === 'HYZER' ? 0.28 : 0.20;
    if (slopeMag > staticSlopeThreshold && state.groundTime < 2.2) {
      const excessSlope = slopeMag - staticSlopeThreshold;
      const slopePull = Math.min(3.2, excessSlope * 5.0);
      state.vx -= (dhx / slopeMag) * slopePull * dt;
      state.vz -= (dhz / slopeMag) * slopePull * dt;
    }

    // Combine viscous drag + Coulomb constant kinetic friction so speed always reaches 0 cleanly
    const viscous = state.style.id === 'HYZER' ? 4.8 : 3.2;
    const drop = Math.max(0, 1 - viscous * dt);
    state.vx *= drop;
    state.vz *= drop;

    const spdAfterDrag = Math.hypot(state.vx, state.vz);
    const coulombDecel = (state.style.id === 'HYZER' ? 6.2 : 4.2) * dt;
    if (spdAfterDrag <= coulombDecel) {
      state.vx = 0;
      state.vz = 0;
    } else {
      const scale = (spdAfterDrag - coulombDecel) / spdAfterDrag;
      state.vx *= scale;
      state.vz *= scale;
    }

    state.y = groundY + 0.06;
    state.roll *= Math.pow(0.05, dt);

    const finalSpd = Math.hypot(state.vx, state.vz);
    const shouldSettle =
      finalSpd < 0.35 ||
      (state.groundTime > 2.0 && finalSpd < 1.15) ||
      state.groundTime > 3.6;

    if (shouldSettle) {
      state.vx = 0;
      state.vy = 0;
      state.vz = 0;
      state.resting = true;
      const obCheck = checkOB(hole, state.x, state.z);
      if (obCheck.ob) {
        state.isOB = true;
        state.obReason = obCheck.reason;
      }
      if (callbacks.onRest) callbacks.onRest(state);
      return;
    }
  }

  // Integrate position
  const prevZ = state.z;
  state.x += state.vx * dt;
  state.y += state.vy * dt;
  state.z += state.vz * dt;

  // Check Mando gate crossing
  if (hole.mando && !state.mandoChecked && prevZ < hole.mando.z && state.z >= hole.mando.z) {
    state.mandoChecked = true;
    // Screen-right is -X when looking +Z, so passing right of mando means x < mando.x
    // Wait: let's match visual placement! In scene.js let's ensure +X vs -X matches screen-right cleanly.
    // Let's check: Three.js camera at (0, 3, -5) looking at (0, 1, +20):
    // Forward = (0, 0, +1). Up = (0, 1, 0). Camera Right = Forward x Up = (-1, 0, 0) -> -X is SCREEN RIGHT!
    // So if mando sign says "MANDO ->" (right), safe side is x <= mando.x!
    if (hole.mando.side === 'right' && state.x > hole.mando.x + 0.8) {
      state.mandoMissed = true;
      if (callbacks.onMandoMiss) callbacks.onMandoMiss(state);
    }
  }

  // Check Arcade Star Rings!
  if (callbacks.onStarRing) {
    for (let i = 0; i < hole.starRings.length; i++) {
      const ring = hole.starRings[i];
      if (ring.collected) continue;
      const d = Math.hypot(state.x - ring.x, state.y - ring.y, state.z - ring.z);
      if (d < ring.radius) {
        ring.collected = true;
        callbacks.onStarRing(ring, i);
      }
    }
  }

  // Check Mach-X Basket Catch!
  const basketGroundY = hole.getHeight(hole.basket.x, hole.basket.z);
  const dxB = state.x - hole.basket.x;
  const dzB = state.z - hole.basket.z;
  const horizDistB = Math.hypot(dxB, dzB);
  const relYB = state.y - basketGroundY;

  if (horizDistB < 0.78 && relYB >= 0.55 && relYB <= 1.88) {
    // Generous arcade-satisfying chain catch!
    state.inBasket = true;
    state.resting = true;
    state.x = hole.basket.x;
    state.y = basketGroundY + 1.05;
    state.z = hole.basket.z;
    state.vx = state.vy = state.vz = 0;
    if (callbacks.onChains) callbacks.onChains(state);
    return;
  } else if (horizDistB < 0.45 && relYB >= 0.0 && relYB < 0.55) {
    // Clanged off basket pole!
    state.vx *= -0.45;
    state.vz *= -0.45;
    if (callbacks.onPoleHit) callbacks.onPoleHit(state);
  }

  // Check Tree Collisions (trunk = solid comic BONK, canopy = leafy rustle slowdown)
  if (state.inAir && state.age > 0.14) {
    for (let i = 0; i < hole.trees.length; i++) {
      const tr = hole.trees[i];
      const ty = hole.getHeight(tr.x, tr.z);
      const dx = state.x - tr.x;
      const dz = state.z - tr.z;
      const d = Math.hypot(dx, dz);
      const relY = state.y - ty;

      // Solid trunk bonk
      if (d < tr.trunkRadius + 0.25 && relY >= 0 && relY < tr.canopyBaseY + 1.4) {
        const nx = d > 0.01 ? dx / d : 1;
        const nz = d > 0.01 ? dz / d : 0;
        const dot = state.vx * nx + state.vz * nz;
        if (dot < 0) {
          state.vx = (state.vx - 1.65 * dot * nx) * 0.48;
          state.vz = (state.vz - 1.65 * dot * nz) * 0.48;
          state.vy = Math.min(state.vy, 1.5);
          state.x = tr.x + nx * (tr.trunkRadius + 0.35);
          state.z = tr.z + nz * (tr.trunkRadius + 0.35);
          state.treeBonks++;
          if (callbacks.onTreeBonk) callbacks.onTreeBonk(tr, state);
          break;
        }
      } else if (d < tr.canopyRadius && relY >= tr.canopyBaseY && relY <= tr.canopyTopY) {
        // Soft canopy rustle drag
        state.vx *= Math.pow(0.42, dt);
        state.vz *= Math.pow(0.42, dt);
        state.vy -= 2.5 * dt;
      }
    }
  }

  // Ground / Creek Impact
  const groundY = hole.getHeight(state.x, state.z);
  if (state.inAir && state.y <= groundY + 0.08) {
    state.y = groundY + 0.08;
    // Splash directly into creek!
    if (isPointInCreek(hole, state.x, state.z)) {
      state.resting = true;
      state.inAir = false;
      state.isOB = true;
      state.obReason = hole.creek.isPool ? 'Vernal Pool OB!' : 'Splash! Creek OB!';
      state.vx = state.vy = state.vz = 0;
      if (callbacks.onSplash) callbacks.onSplash(state);
      if (callbacks.onRest) callbacks.onRest(state);
      return;
    }

    state.bounces++;
    if (state.bounces === 1 && Math.abs(state.vy) > 2.2 && state.style.bounceMult > 0.25) {
      // Skips nicely on dry California Shady Oaks dirt!
      state.vy = Math.abs(state.vy) * state.style.bounceMult * 0.72;
      state.vx *= 0.66;
      state.vz *= 0.66;
      if (callbacks.onBounce) callbacks.onBounce(state);
    } else {
      state.inAir = false;
      state.vy = 0;
      state.vx *= 0.52;
      state.vz *= 0.52;
      if (callbacks.onBounce) callbacks.onBounce(state);
    }
  }
}

// Fast trajectory preview for the Tiger Woods glowing 3D flight line & landing target ring!
export function simulatePreviewPath(launchParams, hole) {
  const sim = createDiscLaunchState(launchParams);
  const points = [{ x: sim.x, y: sim.y, z: sim.z }];
  const dt = 0.05;
  for (let i = 0; i < 120; i++) {
    stepDiscPhysics(sim, hole, dt);
    if (i % 2 === 0) {
      points.push({ x: sim.x, y: Math.max(sim.y, hole.getHeight(sim.x, sim.z) + 0.12), z: sim.z });
    }
    if (!sim.inAir || sim.resting || sim.inBasket) {
      points.push({ x: sim.x, y: hole.getHeight(sim.x, sim.z) + 0.12, z: sim.z });
      break;
    }
  }
  return {
    points,
    landing: { x: sim.x, y: hole.getHeight(sim.x, sim.z) + 0.12, z: sim.z }
  };
}
