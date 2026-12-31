export const DISCS = [
  {
    id: 'driver',
    key: '1',
    name: 'Sun Blazer',
    type: 'Distance Driver',
    ratings: '12 | 5 | -1 | 3',
    speed: 33.5,        // m/s max release speed (~380-450 ft bomber!)
    glide: 1.08,        // lift multiplier
    turn: -0.95,        // high-speed turn (negative = turns right on RHBH)
    fade: 2.35,         // low-speed fade (positive = hooks left on RHBH)
    rimColor: 0xff6b2c,
    trailColor: 0xff7b29,
    img: './assets/disc_driver.png',
    tip: 'Max distance bomber for Hole 5 and long oak fairways!'
  },
  {
    id: 'fairway',
    key: '2',
    name: 'Shady Hawk',
    type: 'Fairway Driver',
    ratings: '8 | 5 | -2 | 1',
    speed: 28.5,
    glide: 1.12,
    turn: -1.45,
    fade: 1.35,
    rimColor: 0x1cd4ff,
    trailColor: 0x1cd4ff,
    img: './assets/disc_fairway.png',
    tip: 'Controllable oak-tunnel carver with silky S-curve glide.'
  },
  {
    id: 'midrange',
    key: '3',
    name: 'Creek Frog',
    type: 'Midrange',
    ratings: '5 | 5 | -1 | 1',
    speed: 23.5,
    glide: 1.05,
    turn: -0.6,
    fade: 1.0,
    rimColor: 0x7ae02c,
    trailColor: 0x7ae02c,
    img: './assets/disc_midrange.png',
    tip: 'Shady Oaks is midrange heaven — dead-straight laser precision!'
  },
  {
    id: 'putter',
    key: '4',
    name: 'Chain Jammer',
    type: 'Putter',
    ratings: '2 | 4 | 0 | 1',
    speed: 17.5,
    glide: 0.96,
    turn: 0.0,
    fade: 0.65,
    rimColor: 0xff3b9a,
    trailColor: 0xff4da6,
    img: './assets/disc_putter.png',
    tip: 'Sticky chain-grabber for approaches and clutch birdie putts.'
  }
];

export const SHOT_STYLES = {
  FLAT: {
    id: 'FLAT',
    label: 'FLAT LASER',
    color: 0x1cd4ff,
    speedMult: 1.0,
    loftDeg: 9,
    hyzerBias: 0,
    turnMult: 0.8,
    fadeMult: 0.85,
    bounceMult: 0.45,
    grooveCost: 0
  },
  HYZER: {
    id: 'HYZER',
    label: 'HYZER SPIKE',
    color: 0xff6b2c,
    speedMult: 1.05,
    loftDeg: 17,
    hyzerBias: -0.35,
    turnMult: 0.35,
    fadeMult: 1.4,
    bounceMult: 0.2,
    grooveCost: 0
  },
  SCURVE: {
    id: 'SCURVE',
    label: 'S-CURVE FLEX',
    color: 0xff3b9a,
    speedMult: 1.02,
    loftDeg: 12,
    hyzerBias: 0.32,
    turnMult: 1.55,
    fadeMult: 1.35,
    bounceMult: 0.4,
    grooveCost: 0
  },
  SUPER: {
    id: 'SUPER',
    label: '★ SUPER SHOT',
    color: 0xffd83b,
    speedMult: 1.2,
    loftDeg: 10.5,
    hyzerBias: 0,
    turnMult: 0.55,
    fadeMult: 0.6,
    bounceMult: 0.15,
    grooveCost: 50,
    windResist: 0.2,
    magnetRange: 3.4
  }
};
