/** Underdamped paper hinge. The sheet slaps the table and quivers back. */

export interface Spring {
  value: number;
  vel: number;
}

export function createSpring(value: number): Spring {
  return { value, vel: 0 };
}

const STIFFNESS = 86;
const DAMPING = 11.5;
const RESTITUTION = 0.42;
const LIMIT = Math.PI;

/**
 * Advances a hinge angle toward `target` (0 or π).
 * Full motion bounces off the table so the sheet never swings through it.
 * Reduced motion eases in with no overshoot.
 */
export function stepSpring(spring: Spring, target: number, dt: number, reduced: boolean): void {
  if (reduced) {
    const k = 1 - Math.pow(0.001, dt / 0.2);
    spring.value += (target - spring.value) * k;
    spring.vel = 0;
    if (Math.abs(spring.value - target) < 1e-3) {
      spring.value = target;
      spring.vel = 0;
    }
    return;
  }

  const acc = -STIFFNESS * (spring.value - target) - DAMPING * spring.vel;
  spring.vel += acc * dt;
  spring.value += spring.vel * dt;

  if (spring.value < 0) {
    spring.value = 0;
    if (spring.vel < 0) spring.vel = -spring.vel * RESTITUTION;
  } else if (spring.value > LIMIT) {
    spring.value = LIMIT;
    if (spring.vel > 0) spring.vel = -spring.vel * RESTITUTION;
  }
}
