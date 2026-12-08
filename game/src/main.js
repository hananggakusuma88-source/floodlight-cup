// Floodlight Cup — the game loop: states, input, shooting and the clock.
// One job: turn the world, the AI and the renderer into a playable match.

import { BALL, GOAL, MATCH_SECONDS, PITCH, VIEW } from './config.js';
import { angleTo, clamp, dist } from './random.js';
import { SoundFX } from './audio.js';
import { Input } from './input.js';
import { applyShotPreset } from './shots.js';
import { pickControlled, pickPassTarget, stepAI, attackGoal } from './ai.js';
import { drawEndScreen, drawGoalBanner, drawMenu, drawPaused, drawWorld, makeCrowd, MENU_BUTTON, END_BUTTON } from './render.js';
import { createWorld, goalScored, isFullTime, kickoff, stepWorld, timeLeft, ballOwner, kickBall, movePlayer } from './world.js';

window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message || e.error)));

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const sfx = new SoundFX();
const input = new Input(canvas);
const crowd = makeCrowd(20261208);

let world = createWorld();
let controlled = pickControlled(world, null);
let state = 'menu'; // menu | playing | goal | end | paused
let stateBeforePause = 'playing';
let goalTimer = 0;
let goalScoredTeam = null;

// Screenshot presets (?shot=menu|play|goal|end) render a fixed moment of a real match.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  state = applyShotPreset(world, shot);
  controlled = pickControlled(world, null);
  if (state === 'goal') {
    goalTimer = 2600;
    goalScoredTeam = world.lastScorer;
  }
}

function startMatch() {
  world = createWorld();
  controlled = pickControlled(world, null);
  state = 'playing';
  sfx.unlock();
  sfx.whistle(1);
}

function shootControlled() {
  const owner = ballOwner(world);
  if (owner !== controlled) return;
  const goal = attackGoal('home');
  // Aim at the far post from the controlled player's side of the pitch.
  const aimY = goal.y + (controlled.y > goal.y ? -30 : 30) * 0.6;
  const angle = angleTo(controlled.x, controlled.y, goal.x, aimY);
  kickBall(world, controlled, angle, BALL.kickPower, 0.55);
  sfx.kick(1);
}

function shootToward(x, y) {
  const owner = ballOwner(world);
  if (owner !== controlled) return;
  const angle = angleTo(controlled.x, controlled.y, x, y);
  kickBall(world, controlled, angle, BALL.kickPower, 0.45);
  sfx.kick(1);
}

function passControlled() {
  const owner = ballOwner(world);
  if (owner !== controlled) return;
  const target = pickPassTarget(world, controlled);
  if (!target) return;
  const angle = angleTo(controlled.x, controlled.y, target.x, target.y);
  kickBall(world, controlled, angle, BALL.passPower, 0.12);
  sfx.pass();
}

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function stepPlaying(dt) {
  // Clock runs only while the ball is in play.
  world.time += dt / 60;
  controlled = pickControlled(world, controlled);

  // The human's player: keyboard movement, sprint, shoot, pass.
  const mv = input.moveVector();
  if (mv.x !== 0 || mv.y !== 0) {
    // movePlayer steers toward a target: aim far off in the pressed direction.
    steerControlled(controlled.x + mv.x * 60, controlled.y + mv.y * 60, input.sprint, dt);
  } else {
    steerControlled(controlled.x, controlled.y, false, dt);
  }
  if (input.wasPressed(' ')) shootControlled();
  if (input.wasPressed('x')) passControlled();
  if (input.consumeClick()) {
    sfx.unlock();
    shootToward(input.mouse.clickX, input.mouse.clickY);
  }

  for (const p of world.players) {
    if (p !== controlled) stepAI(world, p, controlled, dt);
  }
  const goal = stepWorld(world, dt);
  if (goal) {
    goalScored(world, goal);
    goalScoredTeam = goal;
    state = 'goal';
    goalTimer = 2600;
    sfx.cheer();
    sfx.whistle(1);
    return;
  }
  if (isFullTime(world)) {
    state = 'end';
    sfx.whistle(3);
  }
}

// The world module owns movement; this is the controlled player's steering call.
function steerControlled(tx, ty, sprint, dt) {
  movePlayer(controlled, tx, ty, sprint, dt);
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 16.666, 0.25, 3);
  last = now;

  if (input.wasPressed('m')) sfx.toggleMute();
  if (input.wasPressed('p') || input.wasPressed('Escape')) {
    if (state === 'playing') {
      stateBeforePause = 'playing';
      state = 'paused';
    } else if (state === 'paused') {
      state = stateBeforePause;
    }
  }
  if (input.wasPressed('Enter')) {
    if (state === 'menu' || state === 'end') startMatch();
  }

  if (state === 'menu') {
    if (input.consumeClick()) {
      const { clickX, clickY } = input.mouse;
      if (inRect(clickX, clickY, MENU_BUTTON)) {
        sfx.click();
        startMatch();
      } else {
        sfx.unlock();
      }
    }
    // The pitch idles behind the title: the AI plays itself.
    for (const p of world.players) stepAI(world, p, null, dt);
    stepWorld(world, dt);
  } else if (state === 'playing') {
    stepPlaying(dt);
  } else if (state === 'goal') {
    goalTimer -= dt * 16.666;
    stepWorld(world, dt);
    if (goalTimer <= 0) {
      if (isFullTime(world)) {
        state = 'end';
        sfx.whistle(3);
      } else {
        // The conceding team kicks off.
        kickoff(world, goalScoredTeam === 'home' ? 'away' : 'home');
        controlled = pickControlled(world, null);
        state = 'playing';
        sfx.whistle(1);
      }
    }
  } else if (state === 'end') {
    if (input.consumeClick()) {
      const { clickX, clickY } = input.mouse;
      if (inRect(clickX, clickY, END_BUTTON)) {
        sfx.click();
        startMatch();
      }
    }
    stepWorld(world, dt);
  }

  drawWorld(ctx, world, crowd, state === 'playing' ? controlled : null, state);
  if (state === 'menu') drawMenu(ctx, world);
  else if (state === 'goal') drawGoalBanner(ctx, world);
  else if (state === 'end') drawEndScreen(ctx, world);
  else if (state === 'paused') drawPaused(ctx);

  input.endFrame();
  requestAnimationFrame(frame);
}

// A small hook for the screenshot tool and for debugging: read-only state.
window.__floodlight = {
  get state() {
    return state;
  },
  get world() {
    return world;
  },
  get controlled() {
    return controlled;
  },
  start: startMatch,
};

requestAnimationFrame(frame);
