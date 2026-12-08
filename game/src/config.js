// Floodlight Cup — shared constants: pitch, teams, timings.
// One job: every magic number the rest of the game agrees on lives here.

export const VIEW = { w: 960, h: 600 };

// The pitch sits inside the stands; goals stick out past each end line.
export const PITCH = { x: 70, y: 84, w: 820, h: 432 };
export const GOAL = { mouth: 120, depth: 20 }; // mouth height, net depth (px)

export const MATCH_SECONDS = 120; // a 2-minute match, shown counting down
export const GOAL_BANNER_MS = 2600; // how long the GOAL! banner stays up

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Foxes',
    short: 'EMB',
    kit: '#e8491d', // burnt-orange shirts
    trim: '#ffd23f', // yellow trim + numbers
    skin: '#8d5524',
  },
  away: {
    key: 'away',
    name: 'North Pier Athletic',
    short: 'NPA',
    kit: '#2563eb', // royal-blue shirts
    trim: '#ffffff',
    skin: '#c68642',
  },
};

// Formation spots, in pitch fractions from a team's own goal (x) and width (y).
// 5-a-side: goalkeeper, two defenders, one midfielder, one forward.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.48, y: 0.5 },
  { role: 'FW', x: 0.68, y: 0.5 },
];

export const PLAYER = {
  radius: 13,
  accel: 0.34,
  maxSpeed: 2.7,
  sprintMult: 1.38,
  staminaDrain: 0.9, // per tick while sprinting
  staminaRegen: 0.32, // per tick while not sprinting
  staminaMinSprint: 12,
};

export const BALL = {
  radius: 9,
  friction: 0.986, // per tick on the ground
  airFriction: 0.992,
  gravity: 0.22, // pulls a lobbed ball back to the ground
  maxSpeed: 13,
  dribbleDist: 17, // how close a player must be to control the ball
  kickPower: 9.5,
  passPower: 7.5,
};
