import { blocked, rayBox } from './combat.js';

const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
const CORNER_MARGIN = .08;
const WAYPOINT_TOLERANCE = .002;

// Precompute the clear paths between corners of the fixed cover.
export function createNavigator(boxes, radius = .65) {
  const expanded = boxes.map(box => ({ ...box, w: box.w + radius * 2, d: box.d + radius * 2 }));
  const clear = (from, to) => {
    const length = distance(from, to);
    if (length < WAYPOINT_TOLERANCE) return true;
    const dx = (to.x - from.x) / length, dz = (to.z - from.z) / length;
    return !expanded.some(box => rayBox(from.x, from.z, dx, dz, box) < length);
  };
  const corners = [];
  for (const box of expanded) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = box.x + sx * (box.w / 2 + CORNER_MARGIN);
        const z = box.z + sz * (box.d / 2 + CORNER_MARGIN);
        if (!blocked(x, z, boxes, radius)) corners.push({ x, z });
      }
    }
  }
  const links = corners.map((from, index) => corners.flatMap((to, neighbor) =>
    neighbor !== index && clear(from, to) ? [{ to: neighbor, length: distance(from, to) }] : []));

  function route(from, target) {
    let goal = { x: target.x, z: target.z };
    // Players can stand closer to cover than enemies can.
    if (blocked(goal.x, goal.z, boxes, radius)) {
      const options = Array.from({ length: 16 }, (_, index) => {
        const angle = index * Math.PI / 8;
        return { x: target.x + Math.sin(angle) * 1.2, z: target.z + Math.cos(angle) * 1.2 };
      }).filter(point => !blocked(point.x, point.z, boxes, radius));
      goal = options.sort((a, b) => distance(from, a) - distance(from, b))[0];
      if (!goal) return [];
    }

    const start = corners.length, end = start + 1;
    const nodes = [...corners, from, goal];
    const costs = nodes.map(() => Infinity), previous = [], visited = new Set();
    costs[start] = 0;
    for (let step = 0; step < nodes.length; step++) {
      let current = -1;
      for (let index = 0; index < nodes.length; index++) {
        if (!visited.has(index) && (current < 0 || costs[index] < costs[current])) current = index;
      }
      if (current < 0 || !Number.isFinite(costs[current])) break;
      if (current === end) {
        const path = [];
        for (let index = end; index !== start; index = previous[index]) path.unshift(nodes[index]);
        return path;
      }
      visited.add(current);
      const edges = current === start
        ? corners.flatMap((point, index) => clear(from, point) ? [{ to: index, length: distance(from, point) }] : [])
        : links[current].slice();
      if (clear(nodes[current], goal)) edges.push({ to: end, length: distance(nodes[current], goal) });
      for (const edge of edges) {
        const cost = costs[current] + edge.length;
        if (cost < costs[edge.to]) {
          costs[edge.to] = cost;
          previous[edge.to] = current;
        }
      }
    }
    return [];
  }

  return function chase(enemy, target) {
    if (clear(enemy, target)) {
      enemy.route = null;
      return target;
    }
    if (!enemy.route?.length || distance(enemy.routeGoal, target) > 1.5 || !clear(enemy, enemy.route[0])) {
      enemy.route = route(enemy, target);
      enemy.routeGoal = { x: target.x, z: target.z };
    }
    // Reach the corner before advancing, so the next step clears the cover.
    while (enemy.route.length && distance(enemy, enemy.route[0]) < WAYPOINT_TOLERANCE) enemy.route.shift();
    return enemy.route[0] || enemy;
  };
}
