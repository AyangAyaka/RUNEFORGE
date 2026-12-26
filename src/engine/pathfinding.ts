import { isWorldWalkable, WORLD_HEIGHT, WORLD_WIDTH } from '../data/worldMap';
import { Coord, Direction, NpcDef } from '../types/game';

const CARDINALS: Coord[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

const keyOf = (x: number, y: number) => `${x},${y}`;

function inBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < WORLD_WIDTH && y < WORLD_HEIGHT;
}

function manhattan(a: Coord, b: Coord): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/**
 * Find a shortest 4-directional A* path between integer tile coordinates.
 * Returns `[step1, step2, ..., resolvedGoal]` (excluding `start`), or `[]` if already there / unreachable.
 */
function aStar(start: Coord, goal: Coord): Coord[] | null {
  if (start.x === goal.x && start.y === goal.y) return [];
  if (!inBounds(goal.x, goal.y) || !isWorldWalkable(goal.x, goal.y)) return null;

  const startKey = keyOf(start.x, start.y);
  const goalKey = keyOf(goal.x, goal.y);

  const open: Coord[] = [start];
  const inOpen = new Set<string>([startKey]);
  const closed = new Set<string>();
  const cameFrom = new Map<string, Coord>();
  const gScore = new Map<string, number>([[startKey, 0]]);
  const fScore = new Map<string, number>([[startKey, manhattan(start, goal)]]);

  while (open.length > 0) {
    // Pick node with lowest fScore
    let bestIdx = 0;
    let bestF = fScore.get(keyOf(open[0].x, open[0].y)) ?? Infinity;
    for (let i = 1; i < open.length; i++) {
      const f = fScore.get(keyOf(open[i].x, open[i].y)) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        bestIdx = i;
      }
    }

    const current = open.splice(bestIdx, 1)[0];
    const curKey = keyOf(current.x, current.y);
    inOpen.delete(curKey);

    if (curKey === goalKey) {
      const path: Coord[] = [];
      let node: Coord | undefined = current;
      while (node && !(node.x === start.x && node.y === start.y)) {
        path.push({ x: node.x, y: node.y });
        node = cameFrom.get(keyOf(node.x, node.y));
      }
      path.reverse();
      return path;
    }

    closed.add(curKey);
    const curG = gScore.get(curKey) ?? Infinity;

    for (const d of CARDINALS) {
      const nx = current.x + d.x;
      const ny = current.y + d.y;
      if (!inBounds(nx, ny)) continue;
      const nKey = keyOf(nx, ny);
      if (closed.has(nKey)) continue;
      if (!isWorldWalkable(nx, ny)) continue;

      const tentativeG = curG + 1;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, current);
        gScore.set(nKey, tentativeG);
        fScore.set(nKey, tentativeG + manhattan({ x: nx, y: ny }, goal));
        if (!inOpen.has(nKey)) {
          open.push({ x: nx, y: ny });
          inOpen.add(nKey);
        }
      }
    }
  }

  return null;
}

/**
 * Find the nearest reachable walkable tile around an unwalkable clicked goal.
 */
export function findWorldPath(start: Coord, goal: Coord): Coord[] {
  const sx = Math.max(0, Math.min(WORLD_WIDTH - 1, Math.floor(start.x)));
  const sy = Math.max(0, Math.min(WORLD_HEIGHT - 1, Math.floor(start.y)));
  const gx = Math.max(0, Math.min(WORLD_WIDTH - 1, Math.floor(goal.x)));
  const gy = Math.max(0, Math.min(WORLD_HEIGHT - 1, Math.floor(goal.y)));

  const startTile: Coord = { x: sx, y: sy };
  const goalTile: Coord = { x: gx, y: gy };

  if (sx === gx && sy === gy) return [];

  if (isWorldWalkable(gx, gy)) {
    return aStar(startTile, goalTile) ?? [];
  }

  // Expand ring radius 1..6 to find closest walkable reachable tile to clicked obstacle
  for (let r = 1; r <= 6; r++) {
    const candidates: Coord[] = [];
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const cx = gx + dx;
        const cy = gy + dy;
        if (inBounds(cx, cy) && isWorldWalkable(cx, cy)) {
          candidates.push({ x: cx, y: cy });
        }
      }
    }
    candidates.sort((a, b) => manhattan(a, goalTile) - manhattan(b, goalTile));

    let bestPath: Coord[] | null = null;
    for (const cand of candidates) {
      const p = aStar(startTile, cand);
      if (p !== null && (bestPath === null || p.length < bestPath.length)) {
        bestPath = p;
      }
    }
    if (bestPath !== null) return bestPath;
  }

  return [];
}

/**
 * Find the shortest path from `start` to a walkable tile adjacent to `target`.
 * Prefers `preferredFront` (e.g., directly in front of the NPC's facing direction) on ties.
 */
export function findPathToAdjacent(
  start: Coord,
  target: Coord,
  preferredDir?: Direction
): { path: Coord[]; approachTile: Coord } | null {
  const sx = Math.floor(start.x);
  const sy = Math.floor(start.y);
  const startTile: Coord = { x: sx, y: sy };

  const frontDelta: Record<Direction, Coord> = {
    N: { x: 0, y: -1 },
    E: { x: 1, y: 0 },
    S: { x: 0, y: 1 },
    W: { x: -1, y: 0 },
  };
  const preferred: Coord | null = preferredDir
    ? { x: target.x + frontDelta[preferredDir].x, y: target.y + frontDelta[preferredDir].y }
    : null;

  const neighbors: Coord[] = CARDINALS.map((d) => ({ x: target.x + d.x, y: target.y + d.y })).filter(
    (c) => inBounds(c.x, c.y) && isWorldWalkable(c.x, c.y)
  );

  if (neighbors.length === 0) return null;

  // Already standing on an adjacent tile
  const already = neighbors.find((n) => n.x === sx && n.y === sy);
  if (already) {
    return { path: [], approachTile: already };
  }

  let best: { path: Coord[]; approachTile: Coord; isPreferred: boolean } | null = null;
  for (const n of neighbors) {
    const p = aStar(startTile, n);
    if (p === null) continue;
    const isPref = Boolean(preferred && n.x === preferred.x && n.y === preferred.y);
    if (
      !best ||
      p.length < best.path.length ||
      (p.length === best.path.length && isPref && !best.isPreferred)
    ) {
      best = { path: p, approachTile: n, isPreferred: isPref };
    }
  }

  return best ? { path: best.path, approachTile: best.approachTile } : null;
}

export function findPathToNpc(
  start: Coord,
  npc: NpcDef
): { path: Coord[]; approachTile: Coord } | null {
  return findPathToAdjacent(start, { x: npc.x, y: npc.y }, npc.dir);
}

export function directionToward(from: Coord, to: Coord): Direction {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx >= 0 ? 'E' : 'W';
  }
  return dy >= 0 ? 'S' : 'N';
}
