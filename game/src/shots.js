// Floodlight Cup — fixed scene presets for screenshots.
// One job: arrange a match moment (kickoff, open play, a goal, full time) through
// the same world the live game uses, so a screenshot is a real render of the game.

import { PITCH } from './config.js';
import { kickoff, spawnConfetti } from './world.js';

// Place the players in an open-play shape: home building an attack down the right.
function arrangeOpenPlay(world) {
  const spots = {
    home: [
      [0.42, 0.5], [0.3, 0.26], [0.3, 0.74], [0.55, 0.5], [0.72, 0.38],
    ],
    away: [
      [0.9, 0.5], [0.74, 0.3], [0.74, 0.7], [0.6, 0.62], [0.5, 0.3],
    ],
  };
  for (const p of world.players) {
    const [fx, fy] = spots[p.team][p.index];
    p.x = PITCH.x + PITCH.w * fx;
    p.y = PITCH.y + PITCH.h * fy;
    p.vx = 0;
    p.vy = 0;
    p.facing = p.team === 'home' ? 0 : Math.PI;
  }
  // The ball is mid-pass from the home midfielder to the forward, with a trail.
  const b = world.ball;
  b.x = PITCH.x + PITCH.w * 0.62;
  b.y = PITCH.y + PITCH.h * 0.44;
  b.vx = 7;
  b.vy = -1.5;
  b.z = 0;
  b.vz = 0;
  b.lastTouch = 'home';
  b.trail = [];
  for (let i = 1; i <= 12; i++) {
    b.trail.push({ x: b.x - i * 7, y: b.y + i * 1.5, z: 0 });
  }
  world.players[3].hasBall = false;
  world.excitement = 0.35;
}

// Apply a preset by name. Returns the game state the preset belongs to.
export function applyShotPreset(world, name) {
  if (name === 'play') {
    kickoff(world, 'home');
    world.time = 72.5; // clock shows 0:47 left... see main: time counts up; 120-72.5 = 47.5
    world.score.home = 1;
    world.score.away = 0;
    arrangeOpenPlay(world);
    return 'playing';
  }
  if (name === 'goal') {
    kickoff(world, 'home');
    world.time = 96;
    world.score.home = 2;
    world.score.away = 0;
    world.lastScorer = 'home';
    world.excitement = 1;
    spawnConfetti(world, 'home');
    arrangeOpenPlay(world);
    // The scorer wheels away toward the corner; the ball rests in the net.
    const scorer = world.players.find((p) => p.team === 'home' && p.role === 'FW');
    scorer.x = PITCH.x + PITCH.w - 120;
    scorer.y = PITCH.y + 60;
    scorer.facing = -Math.PI / 2;
    const b = world.ball;
    b.x = PITCH.x + PITCH.w + 8;
    b.y = PITCH.y + PITCH.h / 2 - 10;
    b.vx = 0;
    b.vy = 0;
    b.trail = [];
    return 'goal';
  }
  if (name === 'end') {
    kickoff(world, 'home');
    world.time = 120;
    world.score.home = 2;
    world.score.away = 1;
    world.lastScorer = 'home';
    arrangeOpenPlay(world);
    return 'end';
  }
  // 'menu' and anything unknown: a fresh kickoff behind the title screen.
  kickoff(world, 'home');
  world.time = 0;
  return 'menu';
}
