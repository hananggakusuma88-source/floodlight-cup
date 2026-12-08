// Floodlight Cup — everything the eye sees, drawn on one canvas.
// One job: pitch, stands and crowd, players, ball, scoreboard and overlays.

import { BALL, GOAL, MATCH_SECONDS, PITCH, TEAMS, VIEW } from './config.js';
import { clamp, mulberry32, range } from './random.js';

export const MENU_BUTTON = { x: VIEW.w / 2 - 130, y: 392, w: 260, h: 56 };
export const END_BUTTON = { x: VIEW.w / 2 - 130, y: 400, w: 260, h: 56 };

const CROWD_COLORS = ['#f87171', '#fbbf24', '#60a5fa', '#f472b6', '#a78bfa', '#34d399', '#f8fafc', '#fb923c'];
const GRASS_A = '#3d9b4f';
const GRASS_B = '#358a45';
const LINE = 'rgba(255,255,255,0.92)';

// The crowd is fixed for a match: seeded dots in the stands, each with a bounce phase.
export function makeCrowd(seed) {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const dots = [];
  for (let i = 0; i < 260; i++) {
    const top = rng() < 0.5;
    dots.push({
      x: range(rng, 24, VIEW.w - 24),
      y: top ? range(rng, 10, 62) : range(rng, VIEW.h - 58, VIEW.h - 12),
      r: range(rng, 2.4, 4.2),
      color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)],
      phase: rng() * Math.PI * 2,
      speed: range(rng, 6, 11),
    });
  }
  return dots;
}

function fmtClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawWorld(ctx, world, crowd, controlled, state) {
  drawStands(ctx, world, crowd);
  drawPitch(ctx);
  drawGoals(ctx);
  drawBallTrail(ctx, world);
  for (const p of world.players) drawPlayer(ctx, p, p === controlled);
  drawBall(ctx, world);
  drawConfetti(ctx, world);
  drawScoreboard(ctx, world, state);
  drawStamina(ctx, controlled);
}

function drawStands(ctx, world, crowd) {
  ctx.fillStyle = '#17211a';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Floodlight glow: soft radial light over the pitch.
  const glow = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, 60, VIEW.w / 2, VIEW.h / 2, 560);
  glow.addColorStop(0, 'rgba(255,246,200,0.14)');
  glow.addColorStop(1, 'rgba(255,246,200,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // The crowd: dots that bounce harder the more excited the match is.
  const bounce = 1 + world.excitement * 7;
  for (const d of crowd) {
    const y = d.y - Math.abs(Math.sin(world.time * d.speed + d.phase)) * bounce;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards between the stands and the pitch.
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ads = ['FLOODLIGHT CUP', 'EMBER FOXES', 'NORTH PIER ATHLETIC', 'MAKE.FUN'];
  for (let i = 0; i < 4; i++) {
    const x = 120 + i * 240;
    ctx.fillStyle = i % 2 === 0 ? '#0f2a18' : '#12351f';
    ctx.fillRect(x - 100, 66, 200, 12);
    ctx.fillStyle = '#d9f99d';
    ctx.fillText(ads[i], x, 72.5);
  }
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  ctx.fillStyle = GRASS_A;
  ctx.fillRect(x, y, w, h);
  // Mowing stripes.
  ctx.fillStyle = GRASS_B;
  const stripes = 10;
  for (let i = 0; i < stripes; i += 2) {
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes, h);
  }
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = LINE;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 3, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w - 118;
    ctx.strokeRect(bx, y + h / 2 - 96, 118, 192);
    const sx = side === 0 ? x : x + w - 52;
    ctx.strokeRect(sx, y + h / 2 - 52, 52, 104);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(side === 0 ? x + 82 : x + w - 82, y + h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = side === 0 ? x : x + w;
    for (const cy of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;
  const top = cy - GOAL.mouth / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x - GOAL.depth : x + w;
    // Net: white frame, cross-hatched mesh.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx, top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, top + (GOAL.mouth / 4) * i);
      ctx.lineTo(gx + GOAL.depth, top + (GOAL.mouth / 4) * i);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (GOAL.depth / 3) * i, top);
      ctx.lineTo(gx + (GOAL.depth / 3) * i, top + GOAL.mouth);
      ctx.stroke();
    }
  }
}

function drawPlayer(ctx, p, isControlled) {
  const team = TEAMS[p.team];
  // Controlled player: a bright ring and a small arrow so the eye finds them.
  if (isControlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 30);
    ctx.lineTo(p.x - 6, p.y - 21);
    ctx.lineTo(p.x + 6, p.y - 21);
    ctx.closePath();
    ctx.fill();
  }
  // Shadow, then the kit: a circle, a trim ring and the shirt number.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 4, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.stroke();
  // Facing tick: a short nose showing which way the player runs.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(p.facing) * 15, p.y + Math.sin(p.facing) * 15);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // Tired players get a small puff when sprinting on empty legs.
  if (p.sprinting) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 17, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBallTrail(ctx, world) {
  const b = world.ball;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed < 3 || b.trail.length < 2) return;
  for (let i = 1; i < b.trail.length; i++) {
    const t = b.trail[i];
    const alpha = (1 - i / b.trail.length) * 0.5;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  // Ground shadow sits under the ball even while it flies.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 3, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = b.y - b.z;
  const r = BALL.radius + b.z * 0.06;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(b.x, by, r, 0, Math.PI * 2);
  ctx.stroke();
  // Pentagon patches so the ball reads at speed.
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(b.x, by, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x - r * 0.45, by - r * 0.45, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawConfetti(ctx, world) {
  for (const c of world.confetti) {
    ctx.globalAlpha = clamp(c.life, 0, 1);
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, world, state) {
  const cx = VIEW.w / 2;
  // Board: dark pill with both teams, the score and the clock.
  ctx.fillStyle = 'rgba(10,16,12,0.88)';
  roundRect(ctx, cx - 210, 8, 420, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, cx - 210, 8, 420, 52, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillText('EMBER FOXES', cx - 52, 26);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillText('NORTH PIER', cx + 52, 26);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${world.score.home} – ${world.score.away}`, cx, 26);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = state === 'end' ? '#f87171' : '#ffd23f';
  const clock = state === 'end' ? 'FULL TIME' : fmtClock(MATCH_SECONDS - world.time);
  ctx.fillText(clock, cx, 47);
  // Match label, left; sound hint, right.
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#d9f99d';
  ctx.fillText('FLOODLIGHT CUP · 5v5', 18, 26);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('M mute · P pause', VIEW.w - 18, 26);
}

function drawStamina(ctx, controlled) {
  if (!controlled) return;
  const x = 18;
  const y = VIEW.h - 30;
  ctx.fillStyle = 'rgba(10,16,12,0.8)';
  roundRect(ctx, x - 6, y - 8, 190, 24, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAMINA', x, y + 4);
  const w = 104;
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x + 62, y - 3, w, 8);
  ctx.fillStyle = controlled.stamina > 30 ? '#4ade80' : '#f87171';
  ctx.fillRect(x + 62, y - 3, (w * controlled.stamina) / 100, 8);
  // The controls hint gets its own dark pill so the crowd never crosses the text.
  const hint = 'WASD move · SPACE shoot · X pass · SHIFT sprint';
  ctx.font = 'bold 11px system-ui, sans-serif';
  const hintW = ctx.measureText(hint).width;
  ctx.fillStyle = 'rgba(10,16,12,0.8)';
  roundRect(ctx, VIEW.w - 18 - hintW - 12, y - 8, hintW + 24, 24, 7);
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(hint, VIEW.w - 18, y + 4);
}

export function drawMenu(ctx, world) {
  ctx.fillStyle = 'rgba(6,12,8,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('MAKE.FUN PRESENTS', VIEW.w / 2, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('FLOODLIGHT CUP', VIEW.w / 2, 186);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#d9f99d';
  ctx.fillText('Five-a-side soccer under the lights — two minutes, one cup.', VIEW.w / 2, 232);
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillText('EMBER FOXES', VIEW.w / 2 - 150, 292);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('VS', VIEW.w / 2, 292);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('NORTH PIER ATHLETIC', VIEW.w / 2 + 150, 292);
  // Start button.
  ctx.fillStyle = '#e8491d';
  roundRect(ctx, MENU_BUTTON.x, MENU_BUTTON.y, MENU_BUTTON.w, MENU_BUTTON.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  roundRect(ctx, MENU_BUTTON.x, MENU_BUTTON.y, MENU_BUTTON.w, MENU_BUTTON.h, 12);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('KICK OFF  ▶', VIEW.w / 2, MENU_BUTTON.y + 29);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('WASD / arrows to move · SPACE to shoot · X to pass · SHIFT to sprint', VIEW.w / 2, 486);
  ctx.fillText('Click the pitch to shoot toward the mouse · P pauses · M mutes', VIEW.w / 2, 510);
}

export function drawGoalBanner(ctx, world) {
  const team = TEAMS[world.lastScorer || 'home'];
  ctx.fillStyle = 'rgba(6,12,8,0.45)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('GOAL!', VIEW.w / 2, 240);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = team.kit;
  ctx.fillText(team.name, VIEW.w / 2, 306);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${world.score.home} – ${world.score.away}`, VIEW.w / 2, 348);
}

export function drawEndScreen(ctx, world) {
  ctx.fillStyle = 'rgba(6,12,8,0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const homeWon = world.score.home > world.score.away;
  const drawn = world.score.home === world.score.away;
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.w / 2, 132);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(
    drawn ? 'A DRAW UNDER THE LIGHTS' : `${(homeWon ? TEAMS.home : TEAMS.away).name} WIN THE CUP`,
    VIEW.w / 2,
    190,
  );
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.home.short} ${world.score.home} – ${world.score.away} ${TEAMS.away.short}`, VIEW.w / 2, 258);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#d9f99d';
  ctx.fillText(
    drawn
      ? 'Nothing between them after two minutes — a replay would settle it.'
      : 'Two minutes, one cup, and the floodlights never blinked.',
    VIEW.w / 2,
    306,
  );
  ctx.fillStyle = '#e8491d';
  roundRect(ctx, END_BUTTON.x, END_BUTTON.y, END_BUTTON.w, END_BUTTON.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  roundRect(ctx, END_BUTTON.x, END_BUTTON.y, END_BUTTON.w, END_BUTTON.h, 12);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('PLAY AGAIN  ↺', VIEW.w / 2, END_BUTTON.y + 29);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Press Enter or click Play Again to run it back.', VIEW.w / 2, 492);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,12,8,0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2 - 10);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Press P to resume', VIEW.w / 2, VIEW.h / 2 + 32);
}
