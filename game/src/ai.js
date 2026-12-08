// Floodlight Cup — team brains: pressing, support runs, goalkeeping.
// One job: decide where each non-controlled player runs, and when the AI shoots/passes.

import { BALL, GOAL, PITCH } from './config.js';
import { angleTo, clamp, dist } from './random.js';
import { ballOwner, kickBall, movePlayer } from './world.js';

// The goal a team attacks: home attacks the right net, away the left.
export function attackGoal(team) {
  return team === 'home'
    ? { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 }
    : { x: PITCH.x, y: PITCH.y + PITCH.h / 2 };
}

export function ownGoal(team) {
  return team === 'home'
    ? { x: PITCH.x, y: PITCH.y + PITCH.h / 2 }
    : { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 };
}

function nearestTeammateTo(world, team, x, y, except = null) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== team || p === except) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function nearestOpponentTo(world, team, x, y) {
  return nearestTeammateTo(world, team === 'home' ? 'away' : 'home', x, y);
}

// Pick a pass target: the teammate furthest upfield who is not tightly marked.
export function pickPassTarget(world, passer) {
  const goal = attackGoal(passer.team);
  let best = null;
  let bestScore = -Infinity;
  for (const p of world.players) {
    if (p.team !== passer.team || p === passer) continue;
    const forward = passer.team === 'home' ? p.x - passer.x : passer.x - p.x;
    const opp = nearestOpponentTo(world, p.team, p.x, p.y);
    const marking = opp ? dist(opp.x, opp.y, p.x, p.y) : 200;
    const score = forward * 1.2 + Math.min(marking, 120) - dist(passer.x, passer.y, p.x, p.y) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function goalieSpot(world, gk) {
  const own = ownGoal(gk.team);
  const b = world.ball;
  // Stand on the line between the ball and the centre of the goal, a step out.
  const t = 0.22;
  return {
    // A step out from the goal line toward the ball (works for both ends).
    x: own.x + (b.x - own.x) * t,
    y: clamp(PITCH.y + PITCH.h / 2 + (b.y - (PITCH.y + PITCH.h / 2)) * 0.45, PITCH.y + PITCH.h / 2 - GOAL.mouth / 2, PITCH.y + PITCH.h / 2 + GOAL.mouth / 2),
  };
}

// Steer one AI player for a tick. `controlled` is the human's player (skipped).
export function stepAI(world, p, controlled, dt) {
  if (p === controlled) return;
  const b = world.ball;
  const owner = ballOwner(world);
  const myBall = owner && owner.team === p.team;
  const theirBall = owner && owner.team !== p.team;
  const goal = attackGoal(p.team);

  if (p.role === 'GK') {
    const spot = goalieSpot(world, p);
    // Dive at a close, loose ball instead of holding the line.
    if (!owner && dist(p.x, p.y, b.x, b.y) < 70) {
      movePlayer(p, b.x, b.y, true, dt);
    } else {
      movePlayer(p, spot.x, spot.y, false, dt);
    }
    return;
  }

  if (owner === p) {
    // I have the ball: dribble at goal, shoot when close, pass when pressed.
    const dGoal = dist(p.x, p.y, goal.x, goal.y);
    const presser = nearestOpponentTo(world, p.team, p.x, p.y);
    const pressed = presser && dist(presser.x, presser.y, p.x, p.y) < 46;
    if (dGoal < 170) {
      const aim = angleTo(p.x, p.y, goal.x, goal.y + (p.y > goal.y ? -26 : 26) * 0.5);
      kickBall(world, p, aim, BALL.kickPower, 0.55);
      return;
    }
    if (pressed) {
      const target = pickPassTarget(world, p);
      if (target) {
        const a = angleTo(p.x, p.y, target.x, target.y);
        kickBall(world, p, a, BALL.passPower, 0.12);
        return;
      }
    }
    // Dribble toward goal, veering away from the nearest opponent.
    let tx = goal.x;
    let ty = goal.y;
    if (presser) {
      const away = angleTo(presser.x, presser.y, p.x, p.y);
      tx = p.x + Math.cos(away) * 60 + (goal.x - p.x) * 0.4;
      ty = p.y + Math.sin(away) * 60;
    }
    movePlayer(p, tx, ty, true, dt);
    return;
  }

  if (myBall) {
    // A teammate has it: spread out, offer a forward option.
    const lane = p.index % 2 === 0 ? -1 : 1;
    const tx = clamp(p.homeX + (p.team === 'home' ? 90 : -90), PITCH.x + 20, PITCH.x + PITCH.w - 20);
    const ty = clamp(b.y + lane * 110, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    movePlayer(p, tx, ty, false, dt);
    return;
  }

  if (theirBall) {
    // Press: the two nearest outfielders chase, the rest fall goalside.
    const rank = world.players
      .filter((q) => q.team === p.team && q.role !== 'GK')
      .map((q) => ({ q, d: dist(q.x, q.y, owner.x, owner.y) }))
      .sort((a, b2) => a.d - b2.d)
      .findIndex((e) => e.q === p);
    if (rank === 0 || rank === 1) {
      movePlayer(p, owner.x, owner.y, true, dt);
    } else {
      const gx = p.team === 'home' ? PITCH.x + PITCH.w * 0.3 : PITCH.x + PITCH.w * 0.7;
      movePlayer(p, (p.homeX + gx) / 2, p.homeY * 0.4 + b.y * 0.6, false, dt);
    }
    return;
  }

  // Loose ball: the nearest player on each team chases it.
  const mine = nearestTeammateTo(world, p.team, b.x, b.y);
  if (mine === p) {
    movePlayer(p, b.x, b.y, true, dt);
  } else {
    movePlayer(p, p.homeX, p.homeY, false, dt);
  }
}

// Who should the human control? The home player nearest the ball (or its owner).
export function pickControlled(world, current) {
  const owner = ballOwner(world);
  if (owner && owner.team === 'home') return owner;
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== 'home' || p.role === 'GK') continue;
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  // Keep the current player while the ball is loose and they are close.
  if (current && current.team === 'home' && bestD > 90 && dist(current.x, current.y, world.ball.x, world.ball.y) < 160) {
    return current;
  }
  return best || current;
}
