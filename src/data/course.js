// Authentic 18-hole Shady Oaks Disc Golf Course — Orangevale, California (Est. 1982)
// Real classic layout distances (5,152 ft, Par 54) with Orangevale Community Park landmarks:
// Final 9 Pro Shop, Valley & Live Oaks, winding creek & wooden footbridges, school fence OB,
// vernal pool OB, Harry's Hill (#7), Mando Right (#8), Concrete Amphitheater Hazard (#9).

export const FT_TO_M = 0.3048;
export const M_TO_FT = 1 / FT_TO_M;

// Deterministic PRNG so every hole's oaks, bushes, rocks & spectators are curated & consistent
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RAW_HOLES = [
  {
    number: 1,
    name: 'Final 9 Opener',
    par: 3,
    feet: 258,
    doglegX: -4,
    elevEnd: 2.2,
    slopeX: 0.015,
    creek: null,
    proShop: { x: 11.5, z: 18 },
    picnic: [{ x: 13.5, z: 30 }],
    obRightX: 16,
    obRightLabel: 'Sidewalk OB',
    mando: null,
    density: 1.0,
    tip: 'Uphill opener past the Final 9 Pro Shop! Keep left of the sidewalk OB and ride the oak gap.'
  },
  {
    number: 2,
    name: 'School Fence Line',
    par: 3,
    feet: 271,
    doglegX: 11,
    elevEnd: 0.6,
    slopeX: -0.01,
    creek: null,
    obRightX: 18,
    obRightLabel: 'School Fence OB',
    mando: null,
    density: 1.15,
    tip: 'Dogleg right hugging the Orangevale elementary school fence OB. Forehand or S-Curve flex shines!'
  },
  {
    number: 3,
    name: 'Vernal Pool Bend',
    par: 3,
    feet: 315,
    doglegX: -10,
    elevEnd: -0.8,
    slopeX: 0.01,
    creek: { zCenter: 44, width: 7.5, angle: 0.35, hasBridge: false, isPool: true },
    mando: null,
    density: 1.1,
    tip: 'Oak corridor bending left past the marked Vernal Pool OB. Thread the sunlit fairway!'
  },
  {
    number: 4,
    name: 'Creek Crossing',
    par: 3,
    feet: 242,
    doglegX: 3,
    elevEnd: 0.4,
    slopeX: 0.0,
    creek: { zCenter: 46, width: 8.5, angle: -0.15, hasBridge: true },
    mando: null,
    density: 0.95,
    tip: 'Classic Shady Oaks ace run over the wooden creek bridge! Clear the sparkling water OB.'
  },
  {
    number: 5,
    name: 'The Shady Monster',
    par: 3,
    feet: 446,
    doglegX: -7,
    elevEnd: 1.2,
    slopeX: -0.012,
    creek: { zCenter: 94, width: 7.5, angle: 0.18, hasBridge: true },
    obLeftX: -22,
    obLeftLabel: 'Property Fence OB',
    mando: null,
    density: 1.0,
    tip: 'Longest hole at Shady Oaks (446 ft)! Unleash your Sun Blazer driver or a Zone Super Shot!'
  },
  {
    number: 6,
    name: 'Erosion Bank',
    par: 3,
    feet: 275,
    doglegX: 8,
    elevEnd: -1.4,
    slopeX: 0.025,
    creek: { zCenter: 58, width: 8.0, angle: 0.25, hasBridge: true },
    mando: null,
    density: 1.1,
    tip: 'Downhill bank shot across the creek bend. Watch the sloped landing near the Mach-X pin!'
  },
  {
    number: 7,
    name: "Harry's Hill",
    par: 3,
    feet: 314,
    doglegX: -8,
    elevEnd: 3.4,
    slopeX: 0.045,
    creek: null,
    mando: null,
    density: 1.05,
    tip: "Golden morning light on iconic Harry's Hill! Use Hyzer Spike so your disc sticks and won't roll!"
  },
  {
    number: 8,
    name: 'Mando Right',
    par: 3,
    feet: 220,
    doglegX: 9,
    elevEnd: 0.2,
    slopeX: 0.0,
    creek: null,
    mando: { x: 2.5, z: 34, side: 'right' },
    density: 1.15,
    tip: 'Short & spicy! Pass RIGHT of the MANDO oak sign — bend an S-Curve or Forehand to the pin!'
  },
  {
    number: 9,
    name: 'Amphitheater Hazard',
    par: 3,
    feet: 330,
    doglegX: -6,
    elevEnd: 1.0,
    slopeX: -0.015,
    creek: null,
    picnic: [{ x: 14, z: 54 }, { x: 16, z: 64 }],
    obRightX: 19,
    obRightLabel: 'Concrete Amphitheater OB',
    mando: null,
    density: 1.0,
    tip: 'Long park fairway guarding the Concrete Amphitheater & picnic tables on the right.'
  },
  {
    number: 10,
    name: 'Short Ace Run',
    par: 3,
    feet: 217,
    doglegX: -4,
    elevEnd: -0.5,
    slopeX: 0.0,
    creek: { zCenter: 42, width: 6.5, angle: -0.1, hasBridge: true },
    mando: null,
    density: 1.0,
    tip: 'Shortest hole on the course (217 ft)! Dial in the Creek Frog midrange and hunt for chains!'
  },
  {
    number: 11,
    name: 'Bridge to Bridge',
    par: 3,
    feet: 262,
    doglegX: 6,
    elevEnd: 0.5,
    slopeX: 0.01,
    creek: { zCenter: 48, width: 8.0, angle: 0.22, hasBridge: true },
    mando: null,
    density: 1.15,
    tip: 'Creek runs right through the landing zone. Carry the bridge and let it fade softly to the green.'
  },
  {
    number: 12,
    name: 'Valley Oak Alley',
    par: 3,
    feet: 278,
    doglegX: -3,
    elevEnd: 1.4,
    slopeX: -0.01,
    creek: null,
    mando: null,
    density: 1.25,
    tip: 'Midrange heaven under sprawling Valley Oaks. Keep your release flat and clean through the gap!'
  },
  {
    number: 13,
    name: 'Oak Ridge Fade',
    par: 3,
    feet: 321,
    doglegX: -12,
    elevEnd: 2.0,
    slopeX: 0.02,
    creek: null,
    obLeftX: -22,
    obLeftLabel: 'Park Fence OB',
    mando: null,
    density: 1.05,
    tip: 'Sweeping left-turning hillside fairway. Classic RHBH Hyzer line rewards bold height.'
  },
  {
    number: 14,
    name: 'Peninsula Creek',
    par: 3,
    feet: 297,
    doglegX: 7,
    elevEnd: -0.6,
    slopeX: 0.0,
    creek: { zCenter: 64, width: 8.5, angle: -0.25, hasBridge: true },
    mando: null,
    density: 1.1,
    tip: 'Green sits right past the creek bend like a peninsula. Don’t come up short in the ripples!'
  },
  {
    number: 15,
    name: 'Golden Poppy Gap',
    par: 3,
    feet: 256,
    doglegX: 5,
    elevEnd: 0.8,
    slopeX: -0.015,
    creek: null,
    mando: { x: -2.0, z: 38, side: 'right' },
    density: 1.2,
    tip: 'Tight sunlit gap lined with California poppies and Live Oaks. Pure surgical precision!'
  },
  {
    number: 16,
    name: 'Shaded Pocket',
    par: 3,
    feet: 250,
    doglegX: -9,
    elevEnd: -0.9,
    slopeX: 0.018,
    creek: null,
    picnic: [{ x: -15, z: 42 }],
    mando: null,
    density: 1.15,
    tip: 'Tucked pocket green beneath giant shaded boughs. Hit the Star Rings to charge Super Groove!'
  },
  {
    number: 17,
    name: 'Hazel Ave Corridor',
    par: 3,
    feet: 313,
    doglegX: 10,
    elevEnd: 1.1,
    slopeX: 0.0,
    creek: null,
    obRightX: 20,
    obRightLabel: 'Hazel Ave Sidewalk OB',
    mando: null,
    density: 1.05,
    tip: 'Penultimate challenge! Watch the breeze off Hazel Ave and bend it right into the pocket.'
  },
  {
    number: 18,
    name: 'Homecoming Ace',
    par: 3,
    feet: 287,
    doglegX: -5,
    elevEnd: 0.8,
    slopeX: 0.0,
    creek: { zCenter: 42, width: 6.5, angle: 0.08, hasBridge: true },
    proShop: { x: 14, z: 84 },
    picnic: [{ x: -13, z: 82 }, { x: 15, z: 72 }],
    mando: null,
    density: 1.0,
    tip: 'Hole 18 finish back to the Final 9 Pro Shop & cheering Shady Oaks crowd! Slam those chains!'
  }
];

export function buildHoleData(index) {
  const base = RAW_HOLES[index % RAW_HOLES.length];
  const rng = mulberry32(base.number * 7919 + 42);
  const lengthM = base.feet * FT_TO_M;

  // Tee is at (0, 0), basket is at (doglegX, lengthM) along +Z
  const tee = { x: 0, z: 0 };
  const basket = { x: base.doglegX, z: lengthM };

  // Fairway centerline helper x(z)
  const fairwayCenterX = (z) => {
    const t = Math.max(0, Math.min(1, z / lengthM));
    // Smooth S-ease from tee (0) to basket (doglegX)
    const smooth = t * t * (3 - 2 * t);
    return base.doglegX * smooth;
  };

  // Terrain height function y(x, z)
  const getHeight = (x, z) => {
    const t = Math.max(-0.2, Math.min(1.25, z / lengthM));
    let h = base.elevEnd * Math.max(0, Math.min(1, t));
    // Gentle organic Orangevale park undulation
    h += Math.sin(z * 0.075 + base.number) * 0.45 + Math.cos(x * 0.09 + base.number * 1.7) * 0.35;
    // Cross-slope (strongest on Harry's Hill #7)
    h += (x - fairwayCenterX(z)) * base.slopeX * 3.5;

    // Carve creek channel smoothly if hole has creek
    if (base.creek) {
      const c = base.creek;
      const cz = c.zCenter + x * Math.tan(c.angle || 0);
      const dist = Math.abs(z - cz);
      const halfW = c.width * 0.5;
      if (dist < halfW + 3.0) {
        const depthFactor = Math.max(0, 1 - dist / (halfW + 2.5));
        h -= depthFactor * depthFactor * 1.35;
      }
    }
    // Keep tee pad flat
    const distTee = Math.hypot(x - tee.x, z - tee.z);
    if (distTee < 5.5) {
      const blend = Math.max(0, 1 - distTee / 5.5);
      h = h * (1 - blend) + 0.15 * blend;
    }
    return h;
  };

  // Generate oak trees framing the fairway + outer forest backdrop
  const trees = [];
  const treeTypes = ['tree_valley_oak', 'tree_live_oak', 'tree_golden_oak'];
  const count = Math.round(34 * base.density);

  for (let i = 0; i < count; i++) {
    const z = -12 + rng() * (lengthM + 36);
    const cx = fairwayCenterX(Math.max(0, Math.min(lengthM, z)));
    const side = rng() < 0.5 ? -1 : 1;
    // Keep a fair playable fairway corridor of ~8.5-14m wide, with occasional strategic guardian oaks
    const isGuardian = i < 5 && z > 18 && z < lengthM - 10;
    const offset = isGuardian
      ? (5.2 + rng() * 4.5) * side
      : (9.5 + rng() * 24) * side;
    const x = cx + offset;

    // Don't block tee pad, basket green, or bridge
    if (Math.hypot(x - tee.x, z - tee.z) < 9.5) continue;
    if (Math.hypot(x - basket.x, z - basket.z) < 6.8) continue;
    if (base.creek) {
      const cz = base.creek.zCenter + x * Math.tan(base.creek.angle || 0);
      if (Math.abs(z - cz) < base.creek.width * 0.58) continue;
    }

    const type = treeTypes[Math.floor(rng() * treeTypes.length)];
    const scale = type === 'tree_valley_oak' ? 8.8 + rng() * 3.4 : 7.5 + rng() * 3.6;
    trees.push({
      x,
      z,
      type,
      scale,
      trunkRadius: scale * 0.085,
      canopyRadius: scale * 0.34,
      canopyBaseY: scale * 0.36,
      canopyTopY: scale * 0.94
    });
  }

  // Add Mando guardian tree right beside mando sign if present
  if (base.mando) {
    trees.push({
      x: base.mando.x - 1.6,
      z: base.mando.z + 0.5,
      type: 'tree_valley_oak',
      scale: 10.5,
      trunkRadius: 0.95,
      canopyRadius: 3.6,
      canopyBaseY: 3.8,
      canopyTopY: 9.8
    });
  }

  // Bushes & Boulders
  const props = [];
  for (let i = 0; i < 18; i++) {
    const z = -6 + rng() * (lengthM + 22);
    const cx = fairwayCenterX(Math.max(0, Math.min(lengthM, z)));
    const side = rng() < 0.5 ? -1 : 1;
    const x = cx + (7.5 + rng() * 19) * side;
    if (Math.hypot(x - tee.x, z - tee.z) < 6.5) continue;
    if (Math.hypot(x - basket.x, z - basket.z) < 5.0) continue;
    props.push({
      x,
      z,
      type: rng() < 0.62 ? 'prop_bush' : 'prop_rocks',
      scale: 1.8 + rng() * 1.3
    });
  }

  // Cheering Cartoon Spectators around tee & basket
  const specTypes = ['spec_squirrel', 'spec_dog', 'spec_frog', 'spec_duck'];
  const spectators = [
    { x: -4.2, z: 2.8, type: specTypes[index % 4], scale: 1.9, phase: 0.2 },
    { x: 4.5, z: 4.0, type: specTypes[(index + 1) % 4], scale: 1.85, phase: 1.7 },
    { x: basket.x - 6.2, z: basket.z + 3.2, type: specTypes[(index + 2) % 4], scale: 2.0, phase: 0.9 },
    { x: basket.x + 6.4, z: basket.z + 2.5, type: specTypes[(index + 3) % 4], scale: 2.0, phase: 2.4 }
  ];

  // Mario Tennis / Arcade Bonus Star Rings along the ideal fairway line!
  const starRings = [];
  const ringFracs = lengthM > 100 ? [0.32, 0.58, 0.8] : [0.42, 0.72];
  ringFracs.forEach((f, idx) => {
    const rz = lengthM * f;
    const rx = fairwayCenterX(rz) + (idx % 2 === 0 ? -1.4 : 1.4);
    const ry = getHeight(rx, rz) + 4.4 + (idx === 0 ? 1.2 : 0.4);
    starRings.push({ x: rx, y: ry, z: rz, radius: 2.9, collected: false });
  });

  // Gentle California breeze (speed in mph, angle in radians)
  const windSpeedMph = Math.round(2 + rng() * 7);
  const windAngle = rng() * Math.PI * 2;

  return {
    ...base,
    lengthM,
    tee,
    basket,
    fairwayCenterX,
    getHeight,
    trees,
    props,
    spectators,
    starRings,
    windSpeedMph,
    windAngle
  };
}

export const TOTAL_HOLES = RAW_HOLES.length;
export function getRawHoles() {
  return RAW_HOLES;
}
