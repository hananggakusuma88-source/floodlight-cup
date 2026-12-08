// Floodlight Cup — the match state and its physics.
// One job: players, the ball, kickoffs, goals and the clock. No drawing, no input.

import { BALL, FORMATION, GOAL, MATCH_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';
import { clamp, dist, mulberry32, range } from './random.js';

export function makePlayer(team, index, spot) {
  return {
    team,
    index,
    role: spot.role,
    number: index + 1,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: team === 'home' ? 0 : Math.PI, // home attacks right, away attacks left
    stamina: 100,
    sprinting: false,
    hasBall: false,
    homeX: 0, // formation anchor, set by placeFormation
    homeY: 0,
  };
}

export function createWorld(seed = 20261208) {
  const rng = mulberry32(seed);
  const world = {
    rng,
    seed,
    time: 0, // seconds elapsed in the match
    score: { home: 0, away: 0 },
    players: [],
    ball: { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, trail: [], lastTouch: null },
    lastScorer: null, // 'home' | 'away' | null
    excitement: 0, // 0..1, drives the crowd; spikes on a goal
    confetti: [], // {x,y,vx,vy,color,life}
    kickoffTeam: 'home',
  };
  for (const team of ['home', 'away']) {
    FORMATION.forEach((spot, i) => world.players.push(makePlayer(team, i, spot)));
  }
  placeFormation(world, 'home');
  placeFormation(world, 'away');
  resetBallToCenter(world);
  return world;
}

// Put every player on their formation spot for the team kicking off.
export function placeFormation(world, kickingOff) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  for (const p of world.players) {
    const spot = FORMATION[p.index];
    const attackRight = p.team === 'home';
    // x is measured from the team's own goal line.
    const fx = attackRight ? spot.x : 1 - spot.x;
    p.homeX = PITCH.x + PITCH.w * fx;
    p.homeY = PITCH.y + PITCH.h * spot.y;
    // The kicking-off team gathers around the centre; the other holds its shape.
    if (p.team === kickingOff && p.role !== 'GK') {
      p.x = cx + (attackRight ? -26 : 26) * (p.index % 2 === 0 ? 1 : -1);
      p.y = cy + (p.index - 2) * 34;
    } else {
      p.x = p.homeX;
      p.y = p.homeY;
    }
    p.vx = 0;
    p.vy = 0;
    p.stamina = 100;
    p.hasBall = false;
    p.facing = attackRight ? 0 : Math.PI;
  }
}

export function resetBallToCenter(world) {
  const b = world.ball;
  b.x = PITCH.x + PITCH.w / 2;
  b.y = PITCH.y + PITCH.h / 2;
  b.vx = 0;
  b.vy = 0;
  b.z = 0;
  b.vz = 0;
  b.trail = [];
  b.lastTouch = null;
}

export function kickoff(world, team) {
  world.kickoffTeam = team;
  placeFormation(world, team);
  resetBallToCenter(world);
}

export function goalScored(world, team) {
  world.score[team] += 1;
  world.lastScorer = team;
  world.excitement = 1;
  spawnConfetti(world, team);
}

export function spawnConfetti(world, team) {
  const gx = team === 'home' ? PITCH.x + PITCH.w - 30 : PITCH.x + 30;
  const colors = team === 'home'
    ? ['#e8491d', '#ffd23f', '#ffffff', '#ff8a5c']
    : ['#2563eb', '#ffffff', '#93c5fd', '#ffd23f'];
  for (let i = 0; i < 90; i++) {
    world.confetti.push({
      x: gx + range(world.rng, -30, 30),
      y: PITCH.y + PITCH.h / 2 + range(world.rng, -60, 60),
      vx: range(world.rng, -90, 90),
      vy: range(world.rng, -160, -20),
      color: colors[i % colors.length],
      life: range(world.rng, 1.2, 2.2),
      size: range(world.rng, 3, 6),
    });
  }
}

export function timeLeft(world) {
  return Math.max(0, MATCH_SECONDS - world.time);
}

export function isFullTime(world) {
  return world.time >= MATCH_SECONDS;
}

// The ball's owner: nearest player close enough while the ball is low.
export function ballOwner(world) {
  const b = world.ball;
  if (b.z > 26) return null;
  let best = null;
  let bestD = BALL.dribbleDist;
  for (const p of world.players) {
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Move one player toward (tx,ty) with acceleration; sprint costs stamina.
export function movePlayer(p, tx, ty, wantSprint, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const sprinting = wantSprint && p.stamina > PLAYER.staminaMinSprint && d > 6;
  p.sprinting = sprinting;
  if (d > 4) {
    const speed = PLAYER.maxSpeed * (sprinting ? PLAYER.sprintMult : 1);
    const ax = (dx / d) * PLAYER.accel;
    const ay = (dy / d) * PLAYER.accel;
    p.vx += ax;
    p.vy += ay;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > speed) {
      p.vx = (p.vx / sp) * speed;
      p.vy = (p.vy / sp) * speed;
    }
    p.facing = Math.atan2(dy, dx);
  } else {
    p.vx *= 0.8;
    p.vy *= 0.8;
  }
  p.x += p.vx * dt; // velocities are per-tick, dt is in ticks
  p.y += p.vy * dt;
  p.x = clamp(p.x, PITCH.x - 26, PITCH.x + PITCH.w + 26);
  p.y = clamp(p.y, PITCH.y - 26, PITCH.y + PITCH.h + 26);
  if (sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  else p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
}

// Kick the ball from a player: direction angle, power, and optional lift (0..1).
export function kickBall(world, player, angle, power, lift = 0) {
  const b = world.ball;
  const p = Math.min(power, BALL.maxSpeed);
  b.vx = Math.cos(angle) * p;
  b.vy = Math.sin(angle) * p;
  b.vz = lift * 4.2;
  b.z = Math.max(b.z, 2);
  b.lastTouch = player.team;
  player.hasBall = false;
}

function stepBall(world, dt) {
  const b = world.ball;
  b.trail.unshift({ x: b.x, y: b.y, z: b.z });
  if (b.trail.length > 14) b.trail.pop();
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const friction = b.z > 1 ? BALL.airFriction : BALL.friction;
  b.vx *= Math.pow(friction, dt);
  b.vy *= Math.pow(friction, dt);
  if (Math.abs(b.vx) < 0.05) b.vx = 0;
  if (Math.abs(b.vy) < 0.05) b.vy = 0;
  // Height: a lobbed ball rises, then gravity brings it down.
  if (b.z > 0 || b.vz !== 0) {
    b.z += b.vz * dt;
    b.vz -= BALL.gravity * dt;
    if (b.z <= 0) {
      b.z = 0;
      b.vz = 0;
    }
  }
  // Top and bottom walls bounce; the goal lines are open at the mouth.
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.h;
  const mouthTop = PITCH.y + PITCH.h / 2 - GOAL.mouth / 2;
  const mouthBottom = PITCH.y + PITCH.h / 2 + GOAL.mouth / 2;
  if (b.y - BALL.radius < top) {
    b.y = top + BALL.radius;
    b.vy = Math.abs(b.vy) * 0.7;
  }
  if (b.y + BALL.radius > bottom) {
    b.y = bottom - BALL.radius;
    b.vy = -Math.abs(b.vy) * 0.7;
  }
  // End walls: bounce everywhere except through the goal mouth.
  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;
  const inMouth = b.y > mouthTop && b.y < mouthBottom;
  if (b.x - BALL.radius < left && !inMouth) {
    b.x = left + BALL.radius;
    b.vx = Math.abs(b.vx) * 0.7;
  }
  if (b.x + BALL.radius > right && !inMouth) {
    b.x = right - BALL.radius;
    b.vx = -Math.abs(b.vx) * 0.7;
  }
  // A goal is the ball crossing the line, low, inside the mouth.
  if (b.z < 30) {
    if (b.x < left - GOAL.depth * 0.4 && inMouth) return 'away'; // into the left net: away scores
    if (b.x > right + GOAL.depth * 0.4 && inMouth) return 'home';
  }
  return null;
}

function stepDribble(world) {
  const owner = ballOwner(world);
  for (const p of world.players) p.hasBall = p === owner;
  if (!owner) return;
  const b = world.ball;
  // The ball rides just ahead of its owner's feet.
  const ahead = 15;
  const tx = owner.x + Math.cos(owner.facing) * ahead;
  const ty = owner.y + Math.sin(owner.facing) * ahead;
  b.x += (tx - b.x) * 0.35;
  b.y += (ty - b.y) * 0.35;
  b.vx *= 0.5;
  b.vy *= 0.5;
  b.lastTouch = owner.team;
}

// One physics tick (dt in ticks, normally 1). Returns 'home' | 'away' on a goal.
export function stepWorld(world, dt = 1) {
  const goal = stepBall(world, dt);
  if (!goal) stepDribble(world);
  world.excitement = Math.max(0, world.excitement - 0.002 * dt);
  for (const c of world.confetti) {
    c.x += c.vx * 0.016 * dt;
    c.y += c.vy * 0.016 * dt;
    c.vy += 260 * 0.016 * dt;
    c.life -= 0.016 * dt;
  }
  world.confetti = world.confetti.filter((c) => c.life > 0);
  return goal;
}

export { TEAMS };
