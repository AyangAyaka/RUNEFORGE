import { describe, expect, it } from 'vitest';
import { SHOP_ITEMS } from '../data/customization';
import { DEFAULT_SPAWN, isWorldWalkable, WORLD_NPCS } from '../data/worldMap';
import { findPathToNpc, findWorldPath } from '../engine/pathfinding';

describe('Overworld A* Pathfinding & Shop Economy Balance', () => {
  it('routes cleanly around the twin fountains without stepping on obstacles', () => {
    // Twin fountains sit at (17,15) and (18,15)
    const path = findWorldPath({ x: 17, y: 13 }, { x: 17, y: 17 });
    expect(path.length).toBeGreaterThan(4); // Cannot go straight through y=15!
    expect(path[path.length - 1]).toEqual({ x: 17, y: 17 });
    for (const step of path) {
      expect(isWorldWalkable(step.x, step.y), `Step (${step.x},${step.y}) must be walkable`).toBe(true);
    }
  });

  it('routes cleanly around the wooden fence through the central gate into Hutan Rune', () => {
    // Fence at y=18 blocks x=14; central opening is at x=17..18
    const path = findWorldPath({ x: 14, y: 16 }, { x: 14, y: 21 });
    expect(path.length).toBeGreaterThan(5);
    expect(path[path.length - 1]).toEqual({ x: 14, y: 21 });
    for (const step of path) {
      expect(isWorldWalkable(step.x, step.y), `Step (${step.x},${step.y}) must be walkable`).toBe(true);
    }
    // Verify it routes legally through an open tile on fence row y=18
    expect(path.some((s) => s.y === 18)).toBe(true);
  });

  it('resolves clicking an unwalkable obstacle tile to a nearby walkable tile', () => {
    // (17,15) is a solid fountain tile
    const path = findWorldPath({ x: 17, y: 12 }, { x: 17, y: 15 });
    expect(path.length).toBeGreaterThan(0);
    const dest = path[path.length - 1];
    expect(isWorldWalkable(dest.x, dest.y)).toBe(true);
    expect(Math.abs(dest.x - 17) + Math.abs(dest.y - 15)).toBe(1);
  });

  it('finds a valid adjacent path from spawn to every NPC on the map', () => {
    for (const npc of WORLD_NPCS) {
      const plan = findPathToNpc({ x: DEFAULT_SPAWN.x, y: DEFAULT_SPAWN.y }, npc);
      expect(plan, `No path to NPC ${npc.id}`).not.toBeNull();
      const approach = plan!.approachTile;
      expect(isWorldWalkable(approach.x, approach.y)).toBe(true);
      expect(Math.abs(approach.x - npc.x) + Math.abs(approach.y - npc.y)).toBe(1);
      for (const step of plan!.path) {
        expect(isWorldWalkable(step.x, step.y)).toBe(true);
      }
    }
  });

  it('enforces level-gated, tier-ordered pricing across all shop items', () => {
    const commons = SHOP_ITEMS.filter((i) => i.rarity === 'common');
    const rares = SHOP_ITEMS.filter((i) => i.rarity === 'rare');
    const epics = SHOP_ITEMS.filter((i) => i.rarity === 'epic');

    for (const c of commons) {
      expect(c.price).toBe(0);
      expect(c.minLevel).toBe(1);
    }
    for (const r of rares) {
      expect(r.minLevel).toBeGreaterThanOrEqual(2);
      expect(r.price).toBeGreaterThanOrEqual(180);
    }
    for (const e of epics) {
      expect(e.minLevel).toBeGreaterThanOrEqual(6);
      expect(e.price).toBeGreaterThanOrEqual(750);
    }

    const maxRarePrice = Math.max(...rares.map((r) => r.price));
    const minEpicPrice = Math.min(...epics.map((e) => e.price));
    expect(minEpicPrice).toBeGreaterThan(maxRarePrice);
  });
});
