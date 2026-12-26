import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Compass } from 'lucide-react';
import {
  isWorldWalkable,
  WORLD_HEIGHT,
  WORLD_NPCS,
  WORLD_SIGNS,
  WORLD_TILES,
  WORLD_WIDTH,
} from '../data/worldMap';
import { getQuestById, isQuestUnlocked } from '../data/quests';
import { audio, StepSurface } from '../engine/audio';
import {
  applyCameraPan,
  clampCamera,
  computeWorldTileSize,
  getFollowCameraTarget,
  isDragGesture,
  stepCameraFollow,
} from '../engine/camera';
import {
  directionToward,
  findPathToAdjacent,
  findPathToNpc,
  findWorldPath,
} from '../engine/pathfinding';
import {
  drawFamiliarSprite,
  drawHeroSprite,
  drawNpcSprite,
  drawWorldTile,
} from '../engine/pixelSprites';
import {
  ActiveVfxInstance,
  drawAndPruneVfx,
  drawVfxFrame,
  preloadAllVfx,
} from '../engine/vfxSprites';
import { Coord, Direction, NpcDef, SaveData } from '../types/game';

interface OverworldCanvasProps {
  save: SaveData;
  controlsLocked: boolean;
  waypointTarget?: { x: number; y: number } | null;
  onFirstMove?: () => void;
  onUpdatePlayerPos: (pos: { x: number; y: number; dir: Direction }) => void;
  onInteractNpc: (npc: NpcDef) => void;
  onReadSign: (text: string) => void;
}

export const OverworldCanvas: React.FC<OverworldCanvasProps> = ({
  save,
  controlsLocked,
  waypointTarget = null,
  onFirstMove,
  onUpdatePlayerPos,
  onInteractNpc,
  onReadSign,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const saveRef = useRef(save);
  const lockedRef = useRef(controlsLocked);
  const waypointRef = useRef(waypointTarget);
  const onFirstMoveRef = useRef(onFirstMove);

  saveRef.current = save;
  lockedRef.current = controlsLocked;
  waypointRef.current = waypointTarget;
  onFirstMoveRef.current = onFirstMove;

  const posRef = useRef({
    x: save.playerPos.x,
    y: save.playerPos.y,
    dir: save.playerPos.dir,
    walkPhase: 0,
    moving: false,
  });

  const famPosRef = useRef({
    x: save.playerPos.x,
    y: save.playerPos.y + 1,
  });

  const movedDistRef = useRef(0);
  const firstMoveFiredRef = useRef(false);
  const activeVfxRef = useRef<ActiveVfxInstance[]>([]);
  const lastStepFxRef = useRef(0);
  const prevLevelRef = useRef(save.level);

  const camRef = useRef({ x: 0, y: 0, initialized: false, freeCam: false });
  const dragRef = useRef<
    | null
    | { kind: 'mouse'; lastX: number; lastY: number }
    | { kind: 'touch'; touchId: number; startX: number; startY: number; lastX: number; lastY: number; dragged: boolean }
  >(null);
  const suppressNextClickUntilRef = useRef(0);
  const [isFreeCam, setIsFreeCam] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const recenterCamera = useCallback(() => {
    camRef.current.freeCam = false;
    setIsFreeCam(false);
  }, []);

  useEffect(() => {
    preloadAllVfx();
  }, []);

  // Spawn Level-Up VFX whenever hero levels up in Overworld
  useEffect(() => {
    if (save.level > prevLevelRef.current) {
      activeVfxRef.current.push({
        id: 'level-up',
        x: posRef.current.x + 0.5,
        y: posRef.current.y + 0.88,
        startedAtMs: performance.now(),
        scale: 1.0,
      });
    }
    prevLevelRef.current = save.level;
  }, [save.level]);

  // Sync player position when switching save slots or replaying tutorial
  useEffect(() => {
    posRef.current.x = save.playerPos.x;
    posRef.current.y = save.playerPos.y;
    posRef.current.dir = save.playerPos.dir;
    famPosRef.current.x = save.playerPos.x;
    famPosRef.current.y = save.playerPos.y + 1;
    movedDistRef.current = 0;
    firstMoveFiredRef.current = false;
    camRef.current.initialized = false;
    camRef.current.freeCam = false;
    setIsFreeCam(false);
    dragRef.current = null;
    setIsPanning(false);
  }, [save.createdAt, save.onboarding.tutorialStep === 'welcome']);

  const keysRef = useRef<Set<string>>(new Set());
  const pathRef = useRef<Coord[]>([]);
  const pendingNpcRef = useRef<NpcDef | null>(null);
  const pendingSignRef = useRef<string | null>(null);
  const clickMarkerRef = useRef<{ x: number; y: number; until: number; isNpc?: boolean } | null>(null);
  const nearbyNpcRef = useRef<NpcDef | null>(null);
  const nearbySignRef = useRef<string | null>(null);
  const lastSyncRef = useRef(0);

  // Keyboard listener (disabled when modal is open so typing code never moves hero!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (lockedRef.current) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
        e.preventDefault();
        keysRef.current.add(k);
        pathRef.current = [];
        pendingNpcRef.current = null;
        pendingSignRef.current = null;
        clickMarkerRef.current = null;
        if (camRef.current.freeCam) {
          camRef.current.freeCam = false;
          setIsFreeCam(false);
        }
      } else if (k === 'c') {
        e.preventDefault();
        audio.playClick();
        recenterCamera();
      } else if (k === 'e' || k === ' ' || k === 'enter') {
        if (nearbyNpcRef.current) {
          e.preventDefault();
          posRef.current.dir = directionToward(posRef.current, nearbyNpcRef.current);
          onInteractNpc(nearbyNpcRef.current);
        } else if (nearbySignRef.current) {
          e.preventDefault();
          onReadSign(nearbySignRef.current);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [onInteractNpc, onReadSign, recenterCamera]);

  // Clear held keys, pending paths, and drag gestures when modal opens
  useEffect(() => {
    if (controlsLocked) {
      keysRef.current.clear();
      pathRef.current = [];
      pendingNpcRef.current = null;
      pendingSignRef.current = null;
      clickMarkerRef.current = null;
      dragRef.current = null;
      setIsPanning(false);
    }
  }, [controlsLocked]);

  // Main 60fps loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let lastTime = performance.now();
    let lastTileSize = 44;

    const prependAlignTile = (startTile: Coord, path: Coord[]): Coord[] => {
      if (path.length === 0) return [];
      const off = Math.hypot(posRef.current.x - startTile.x, posRef.current.y - startTile.y);
      const next = path[0];
      const axisChanged =
        (Math.abs(next.x - startTile.x) > 0 && Math.abs(posRef.current.y - startTile.y) > 0.14) ||
        (Math.abs(next.y - startTile.y) > 0 && Math.abs(posRef.current.x - startTile.x) > 0.14);
      if (off > 0.14 && axisChanged) {
        return [startTile, ...path];
      }
      return path;
    };

    const getViewMetrics = () => {
      const viewW = canvas.clientWidth || window.innerWidth;
      const viewH = canvas.clientHeight || window.innerHeight;
      const tileSize = computeWorldTileSize(viewW, viewH, WORLD_WIDTH, WORLD_HEIGHT, 44, 30);
      return {
        viewW,
        viewH,
        tileSize,
        bounds: {
          mapW: WORLD_WIDTH * tileSize,
          mapH: WORLD_HEIGHT * tileSize,
          viewW,
          viewH,
        },
      };
    };

    const getBounds = () => getViewMetrics().bounds;

    const handleWorldPointClick = (clientX: number, clientY: number) => {
      if (lockedRef.current) return;
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const { tileSize, bounds } = getViewMetrics();
      if (!camRef.current.initialized) {
        const init = getFollowCameraTarget(posRef.current.x, posRef.current.y, tileSize, bounds);
        camRef.current.x = init.x;
        camRef.current.y = init.y;
        camRef.current.initialized = true;
      }
      const camX = camRef.current.x;
      const camY = camRef.current.y;

      const wx = (sx + camX) / tileSize;
      const wy = (sy + camY) / tileSize;
      const startTile: Coord = {
        x: Math.floor(posRef.current.x + 0.5),
        y: Math.floor(posRef.current.y + 0.65),
      };

      // Check if clicked on an NPC directly
      const clickedNpc = WORLD_NPCS.find(
        (n) => Math.hypot(wx - (n.x + 0.5), wy - (n.y + 0.5)) < 1.15
      );
      if (clickedNpc) {
        const dist = Math.hypot(posRef.current.x - clickedNpc.x, posRef.current.y - clickedNpc.y);
        // Only open dialogue immediately if Hero is genuinely right next to the NPC
        if (dist <= 1.35) {
          pathRef.current = [];
          pendingNpcRef.current = null;
          pendingSignRef.current = null;
          clickMarkerRef.current = null;
          posRef.current.dir = directionToward(posRef.current, clickedNpc);
          onInteractNpc(clickedNpc);
          return;
        }
        // Double-click / spam click on same NPC while already walking: keep existing path smooth
        if (pendingNpcRef.current?.id === clickedNpc.id && pathRef.current.length > 0) {
          clickMarkerRef.current = {
            ...pathRef.current[pathRef.current.length - 1],
            until: performance.now() + 750,
            isNpc: true,
          };
          return;
        }
        const plan = findPathToNpc(startTile, clickedNpc);
        if (plan) {
          pendingNpcRef.current = clickedNpc;
          pendingSignRef.current = null;
          pathRef.current = prependAlignTile(startTile, plan.path);
          clickMarkerRef.current = {
            ...plan.approachTile,
            until: performance.now() + 900,
            isNpc: true,
          };
          activeVfxRef.current.push({
            id: 'click-ripple',
            x: plan.approachTile.x + 0.5,
            y: plan.approachTile.y + 0.65,
            startedAtMs: performance.now(),
            scale: 0.95,
          });
          audio.playMoveOrder();
          if (pathRef.current.length === 0) {
            posRef.current.dir = directionToward(posRef.current, clickedNpc);
            pendingNpcRef.current = null;
            onInteractNpc(clickedNpc);
          }
        }
        return;
      }

      // Check if clicked on a Sign
      const clickedSign = WORLD_SIGNS.find(
        (s) => Math.hypot(wx - (s.x + 0.5), wy - (s.y + 0.5)) < 0.9
      );
      if (clickedSign) {
        const dist = Math.hypot(posRef.current.x - clickedSign.x, posRef.current.y - clickedSign.y);
        if (dist <= 1.45) {
          pathRef.current = [];
          pendingNpcRef.current = null;
          pendingSignRef.current = null;
          onReadSign(clickedSign.text);
          return;
        }
        const plan = findPathToAdjacent(startTile, { x: clickedSign.x, y: clickedSign.y }, 'S');
        if (plan) {
          pendingNpcRef.current = null;
          pendingSignRef.current = clickedSign.text;
          pathRef.current = prependAlignTile(startTile, plan.path);
          clickMarkerRef.current = {
            ...plan.approachTile,
            until: performance.now() + 800,
          };
          activeVfxRef.current.push({
            id: 'click-ripple',
            x: plan.approachTile.x + 0.5,
            y: plan.approachTile.y + 0.65,
            startedAtMs: performance.now(),
            scale: 0.95,
          });
          audio.playMoveOrder();
        }
        return;
      }

      // Ground / behind obstacle click -> A* pathfinding around obstacles
      pendingNpcRef.current = null;
      pendingSignRef.current = null;
      const goalTile: Coord = { x: Math.floor(wx), y: Math.floor(wy) };
      const path = findWorldPath(startTile, goalTile);
      if (path.length > 0) {
        const dest = path[path.length - 1];
        pathRef.current = prependAlignTile(startTile, path);
        clickMarkerRef.current = { x: dest.x, y: dest.y, until: performance.now() + 750 };
        activeVfxRef.current.push({
          id: 'click-ripple',
          x: dest.x + 0.5,
          y: dest.y + 0.65,
          startedAtMs: performance.now(),
          scale: 0.95,
        });
        audio.playMoveOrder();
      } else {
        pathRef.current = [];
        clickMarkerRef.current = { x: goalTile.x, y: goalTile.y, until: performance.now() + 450 };
      }
    };

    const handleClick = (e: MouseEvent) => {
      if (performance.now() < suppressNextClickUntilRef.current) return;
      handleWorldPointClick(e.clientX, e.clientY);
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 2 || lockedRef.current) return;
      e.preventDefault();
      dragRef.current = { kind: 'mouse', lastX: e.clientX, lastY: e.clientY };
      setIsPanning(true);
    };

    const handleMouseMove = (e: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.kind !== 'mouse') return;
      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      if (dx === 0 && dy === 0) return;
      const next = applyCameraPan(camRef.current.x, camRef.current.y, dx, dy, getBounds());
      camRef.current.x = next.x;
      camRef.current.y = next.y;
      camRef.current.initialized = true;
      if (!camRef.current.freeCam) {
        camRef.current.freeCam = true;
        setIsFreeCam(true);
      }
    };

    const endMouseDrag = () => {
      if (dragRef.current?.kind === 'mouse') {
        dragRef.current = null;
        setIsPanning(false);
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || lockedRef.current) {
        if (dragRef.current?.kind === 'touch') {
          dragRef.current = null;
          setIsPanning(false);
        }
        return;
      }
      const touch = e.touches[0];
      dragRef.current = {
        kind: 'touch',
        touchId: touch.identifier,
        startX: touch.clientX,
        startY: touch.clientY,
        lastX: touch.clientX,
        lastY: touch.clientY,
        dragged: false,
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.kind !== 'touch') return;
      const touch = Array.from(e.touches).find((item) => item.identifier === drag.touchId);
      if (!touch) return;
      if (!drag.dragged) {
        if (!isDragGesture(drag.startX, drag.startY, touch.clientX, touch.clientY, 10)) {
          return;
        }
        drag.dragged = true;
        setIsPanning(true);
        if (!camRef.current.freeCam) {
          camRef.current.freeCam = true;
          setIsFreeCam(true);
        }
      }
      e.preventDefault();
      const dx = touch.clientX - drag.lastX;
      const dy = touch.clientY - drag.lastY;
      drag.lastX = touch.clientX;
      drag.lastY = touch.clientY;
      const next = applyCameraPan(camRef.current.x, camRef.current.y, dx, dy, getBounds());
      camRef.current.x = next.x;
      camRef.current.y = next.y;
      camRef.current.initialized = true;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.kind !== 'touch') return;
      const touch = Array.from(e.changedTouches).find((item) => item.identifier === drag.touchId);
      if (!touch) return;
      const wasDragged = drag.dragged;
      dragRef.current = null;
      setIsPanning(false);
      suppressNextClickUntilRef.current = performance.now() + 400;
      if (!wasDragged && e.type === 'touchend' && !lockedRef.current) {
        handleWorldPointClick(touch.clientX, touch.clientY);
      }
    };

    canvas.addEventListener('click', handleClick);
    canvas.addEventListener('contextmenu', handleContextMenu);
    canvas.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', endMouseDrag);
    window.addEventListener('blur', endMouseDrag);
    canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', handleTouchEnd);
    canvas.addEventListener('touchcancel', handleTouchEnd);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now / 1000;
      const curSaveStepNeedsMove = () => saveRef.current.onboarding.tutorialStep === 'move';

      const w = (canvas.width = canvas.clientWidth || window.innerWidth);
      const h = (canvas.height = canvas.clientHeight || window.innerHeight);
      const tileSize = computeWorldTileSize(w, h, WORLD_WIDTH, WORLD_HEIGHT, 44, 30);
      const vfxScale = tileSize / 44;
      if (camRef.current.initialized && tileSize !== lastTileSize) {
        const ratio = tileSize / lastTileSize;
        camRef.current.x *= ratio;
        camRef.current.y *= ratio;
      }
      lastTileSize = tileSize;
      ctx.imageSmoothingEnabled = false;

      // Movement logic (Keyboard direct movement OR A* path-following)
      let vx = 0;
      let vy = 0;
      let followingPath = false;
      const keys = keysRef.current;
      const speed = 5.4;

      if (!lockedRef.current) {
        if (keys.has('w') || keys.has('arrowup')) vy -= 1;
        if (keys.has('s') || keys.has('arrowdown')) vy += 1;
        if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
        if (keys.has('d') || keys.has('arrowright')) vx += 1;

        if (vx === 0 && vy === 0 && pathRef.current.length > 0) {
          followingPath = true;
          const wp = pathRef.current[0];
          const dx = wp.x - posRef.current.x;
          const dy = wp.y - posRef.current.y;
          const dist = Math.hypot(dx, dy);
          const stepDist = speed * dt;

          const prevX = posRef.current.x;
          const prevY = posRef.current.y;
          if (dist <= Math.max(0.06, stepDist)) {
            posRef.current.x = wp.x;
            posRef.current.y = wp.y;
            pathRef.current.shift();
          } else {
            const nx = dx / dist;
            const ny = dy / dist;
            posRef.current.x += nx * stepDist;
            posRef.current.y += ny * stepDist;
            if (Math.abs(nx) > Math.abs(ny)) {
              posRef.current.dir = nx > 0 ? 'E' : 'W';
            } else {
              posRef.current.dir = ny > 0 ? 'S' : 'N';
            }
          }

          const deltaMoved = Math.hypot(posRef.current.x - prevX, posRef.current.y - prevY);
          if (deltaMoved > 0 && curSaveStepNeedsMove()) {
            movedDistRef.current += deltaMoved;
            if (!firstMoveFiredRef.current && movedDistRef.current >= 1.2) {
              firstMoveFiredRef.current = true;
              onFirstMoveRef.current?.();
            }
          }

          posRef.current.walkPhase += dt * 11;
          posRef.current.moving = true;

          if (now - lastSyncRef.current > 450) {
            lastSyncRef.current = now;
            onUpdatePlayerPos({
              x: posRef.current.x,
              y: posRef.current.y,
              dir: posRef.current.dir,
            });
          }

          // Check arrival at final waypoint!
          if (pathRef.current.length === 0) {
            onUpdatePlayerPos({
              x: posRef.current.x,
              y: posRef.current.y,
              dir: posRef.current.dir,
            });
            if (pendingNpcRef.current) {
              const targetNpc = pendingNpcRef.current;
              pendingNpcRef.current = null;
              if (Math.hypot(posRef.current.x - targetNpc.x, posRef.current.y - targetNpc.y) <= 1.55) {
                posRef.current.dir = directionToward(posRef.current, targetNpc);
                onInteractNpc(targetNpc);
              }
            } else if (pendingSignRef.current) {
              const signText = pendingSignRef.current;
              pendingSignRef.current = null;
              onReadSign(signText);
            }
          }
        }
      }

      if (!followingPath) {
        if (vx !== 0 || vy !== 0) {
          const mag = Math.hypot(vx, vy);
          vx /= mag;
          vy /= mag;
          const nx = posRef.current.x + vx * speed * dt;
          const ny = posRef.current.y + vy * speed * dt;

          const prevX = posRef.current.x;
          const prevY = posRef.current.y;
          // Axis-separated smooth sliding collision
          if (isWorldWalkable(nx + 0.5, posRef.current.y + 0.65)) {
            posRef.current.x = nx;
          }
          if (isWorldWalkable(posRef.current.x + 0.5, ny + 0.65)) {
            posRef.current.y = ny;
          }
          const deltaMoved = Math.hypot(posRef.current.x - prevX, posRef.current.y - prevY);
          if (deltaMoved > 0 && curSaveStepNeedsMove()) {
            movedDistRef.current += deltaMoved;
            if (!firstMoveFiredRef.current && movedDistRef.current >= 1.2) {
              firstMoveFiredRef.current = true;
              onFirstMoveRef.current?.();
            }
          }

          if (Math.abs(vx) > Math.abs(vy)) {
            posRef.current.dir = vx > 0 ? 'E' : 'W';
          } else {
            posRef.current.dir = vy > 0 ? 'S' : 'N';
          }
          posRef.current.walkPhase += dt * 11;
          posRef.current.moving = true;

          if (now - lastSyncRef.current > 450) {
            lastSyncRef.current = now;
            onUpdatePlayerPos({
              x: posRef.current.x,
              y: posRef.current.y,
              dir: posRef.current.dir,
            });
          }
        } else {
          posRef.current.moving = false;
          posRef.current.walkPhase = 0;
        }
      }

      // Throttled footstep dust puff + surface-aware step audio while moving
      if (posRef.current.moving && !lockedRef.current && now - lastStepFxRef.current >= 270) {
        lastStepFxRef.current = now;
        const tx = Math.max(0, Math.min(WORLD_WIDTH - 1, Math.floor(posRef.current.x + 0.5)));
        const ty = Math.max(0, Math.min(WORLD_HEIGHT - 1, Math.floor(posRef.current.y + 0.65)));
        const curTile = WORLD_TILES[ty][tx];
        const surface: StepSurface =
          curTile === 'path' ? 'dirt' : curTile === 'cobble' || curTile === 'bridge' ? 'stone' : 'grass';
        audio.playStep(surface);
        const dir = posRef.current.dir;
        activeVfxRef.current.push({
          id: 'footstep-puff',
          x: posRef.current.x + 0.5 + (dir === 'E' ? -0.18 : dir === 'W' ? 0.18 : 0),
          y: posRef.current.y + 0.9,
          startedAtMs: now,
          scale: 0.55,
          flipX: dir === 'W',
          alpha: 0.82,
        });
      }

      // Familiar softly follows behind player
      const offX = posRef.current.dir === 'E' ? -0.95 : posRef.current.dir === 'W' ? 0.95 : -0.65;
      const offY = posRef.current.dir === 'S' ? -0.85 : posRef.current.dir === 'N' ? 0.9 : 0.35;
      const fxTarget = posRef.current.x + offX;
      const fyTarget = posRef.current.y + offY;
      famPosRef.current.x += (fxTarget - famPosRef.current.x) * Math.min(1, dt * 4.5);
      famPosRef.current.y += (fyTarget - famPosRef.current.y) * Math.min(1, dt * 4.5);

      // Proximity detection (tightened so [E] only shows right beside NPC)
      let closestNpc: NpcDef | null = null;
      let bestDist = 1.55;
      for (const npc of WORLD_NPCS) {
        const d = Math.hypot(posRef.current.x - npc.x, posRef.current.y - npc.y);
        if (d < bestDist) {
          bestDist = d;
          closestNpc = npc;
        }
      }
      nearbyNpcRef.current = closestNpc;

      let closestSign: string | null = null;
      if (!closestNpc) {
        for (const s of WORLD_SIGNS) {
          if (Math.hypot(posRef.current.x - s.x, posRef.current.y - s.y) < 1.9) {
            closestSign = s.text;
            break;
          }
        }
      }
      nearbySignRef.current = closestSign;

      // Camera (smooth follow or user-panned Free Cam)
      const bounds = {
        mapW: WORLD_WIDTH * tileSize,
        mapH: WORLD_HEIGHT * tileSize,
        viewW: w,
        viewH: h,
      };
      if (!camRef.current.initialized) {
        const init = getFollowCameraTarget(posRef.current.x, posRef.current.y, tileSize, bounds);
        camRef.current.x = init.x;
        camRef.current.y = init.y;
        camRef.current.initialized = true;
      } else if (camRef.current.freeCam) {
        const clamped = clampCamera(camRef.current.x, camRef.current.y, bounds);
        camRef.current.x = clamped.x;
        camRef.current.y = clamped.y;
      } else {
        const target = getFollowCameraTarget(posRef.current.x, posRef.current.y, tileSize, bounds);
        const stepped = stepCameraFollow(camRef.current.x, camRef.current.y, target.x, target.y, dt, 10);
        camRef.current.x = stepped.x;
        camRef.current.y = stepped.y;
      }
      const camX = Math.floor(camRef.current.x);
      const camY = Math.floor(camRef.current.y);

      ctx.fillStyle = '#0e1019';
      ctx.fillRect(0, 0, w, h);

      const startX = Math.max(0, Math.floor(camX / tileSize));
      const endX = Math.min(WORLD_WIDTH - 1, Math.ceil((camX + w) / tileSize));
      const startY = Math.max(0, Math.floor(camY / tileSize));
      const endY = Math.min(WORLD_HEIGHT - 1, Math.ceil((camY + h) / tileSize));

      for (let y = startY; y <= endY; y++) {
        for (let x = startX; x <= endX; x++) {
          drawWorldTile(
            ctx,
            WORLD_TILES[y][x],
            x * tileSize - camX,
            y * tileSize - camY,
            tileSize,
            x,
            y,
            t,
            WORLD_TILES
          );
        }
      }

      // Click-to-move destination marker & faint breadcrumb path
      if (pathRef.current.length > 0 && !lockedRef.current) {
        ctx.save();
        for (let i = 0; i < pathRef.current.length; i++) {
          const step = pathRef.current[i];
          const sx = (step.x + 0.5) * tileSize - camX;
          const sy = (step.y + 0.65) * tileSize - camY;
          const isLast = i === pathRef.current.length - 1;
          ctx.fillStyle = isLast
            ? pendingNpcRef.current
              ? 'rgba(212, 178, 106, 0.78)'
              : 'rgba(140, 180, 201, 0.78)'
            : 'rgba(212, 178, 106, 0.34)';
          ctx.beginPath();
          ctx.arc(sx, sy, isLast ? 5 : 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      // Subtle ambient water sparkles over ponds and twin fountains
      const waterSparkles = [
        { x: 10.5, y: 19.8, phase: 0 },
        { x: 24.5, y: 19.8, phase: 620 },
        { x: 18.0, y: 15.6, phase: 1180 },
      ];
      for (const ws of waterSparkles) {
        const sx = ws.x * tileSize - camX;
        const sy = ws.y * tileSize - camY;
        if (sx >= -96 && sx <= w + 96 && sy >= -96 && sy <= h + 96) {
          drawVfxFrame(ctx, 'water-sparkle', sx, sy, 0.65 * vfxScale, now + ws.phase, { alpha: 0.78 });
        }
      }

      // Draw location banners subtle on roofs
      ctx.font = 'bold 10px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      const labels = [
        { x: 18, y: 2.3, text: 'AKADEMI RUNE' },
        { x: 6, y: 8.8, text: 'TOKO PIP' },
        { x: 29, y: 8.8, text: 'TAMAN LOGIKA' },
        { x: 18, y: 20.3, text: 'HUTAN RUNE' },
      ];
      for (const lb of labels) {
        const lx = lb.x * tileSize - camX;
        const ly = lb.y * tileSize - camY;
        ctx.fillStyle = 'rgba(13,15,21,0.82)';
        ctx.fillRect(lx - 56, ly - 10, 112, 18);
        ctx.strokeStyle = 'rgba(179,142,70,0.72)';
        ctx.lineWidth = 1;
        ctx.strokeRect(lx - 56, ly - 10, 112, 18);
        ctx.fillStyle = '#d4b26a';
        ctx.fillText(lb.text, lx, ly + 3);
      }

      // Depth-sorted entities (NPCs, Familiar, Hero)
      const entities: { y: number; draw: () => void }[] = [];
      const curSave = saveRef.current;
      const nearbyNpcId = closestNpc ? closestNpc.id : null;

      for (const npc of WORLD_NPCS) {
        entities.push({
          y: npc.y,
          draw: () => {
            const nx = npc.x * tileSize - camX;
            const ny = npc.y * tileSize - camY;
            drawNpcSprite(ctx, nx, ny, tileSize, npc, t);

            // Quest indicator above NPC
            const hasAvailable = npc.questIds.some((qid) => {
              const q = getQuestById(qid);
              return !q.isSandbox && isQuestUnlocked(q, curSave.questProgress) && !curSave.questProgress[qid]?.completed;
            });
            const bob = Math.sin(t * 4 + npc.x) * 3;
            if (hasAvailable || npc.isShop) {
              ctx.fillStyle = npc.isShop ? '#8cb4c9' : '#d4b26a';
              ctx.beginPath();
              ctx.arc(nx + tileSize / 2, ny - 14 + bob, 9, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#141725';
              ctx.lineWidth = 2;
              ctx.stroke();
              ctx.fillStyle = '#141725';
              ctx.font = 'bold 11px "Cinzel", Georgia, serif';
              ctx.fillText(npc.isShop ? '★' : '!', nx + tileSize / 2, ny - 10 + bob);
            }

            if (nearbyNpcId === npc.id && !lockedRef.current) {
              const prompt = `[E] ${npc.name}`;
              ctx.font = 'bold 10.5px "Cinzel", Georgia, serif';
              const tw = ctx.measureText(prompt).width + 18;
              ctx.fillStyle = 'rgba(15,17,24,0.94)';
              ctx.fillRect(nx + tileSize / 2 - tw / 2, ny - 46, tw, 22);
              ctx.strokeStyle = '#b38e46';
              ctx.lineWidth = 1.5;
              ctx.strokeRect(nx + tileSize / 2 - tw / 2, ny - 46, tw, 22);
              ctx.fillStyle = '#ece4d3';
              ctx.fillText(prompt, nx + tileSize / 2, ny - 31);
            }
          },
        });
      }

      entities.push({
        y: famPosRef.current.y,
        draw: () => {
          drawFamiliarSprite(
            ctx,
            famPosRef.current.x * tileSize - camX,
            famPosRef.current.y * tileSize - camY,
            tileSize * 0.9,
            curSave.familiarId,
            curSave.familiarSkinId,
            posRef.current.dir,
            t
          );
        },
      });

      entities.push({
        y: posRef.current.y,
        draw: () => {
          drawHeroSprite(
            ctx,
            posRef.current.x * tileSize - camX,
            posRef.current.y * tileSize - camY,
            tileSize,
            curSave.appearance,
            posRef.current.dir,
            posRef.current.walkPhase
          );
        },
      });

      entities.sort((a, b) => a.y - b.y);
      entities.forEach((ent) => ent.draw());

      // Ambient fireflies drifting through Hutan Rune & meadow edges
      const fireflySpots = [
        { x: 6.5, y: 22.5, phase: 0 },
        { x: 14.5, y: 24.5, phase: 530 },
        { x: 23.5, y: 24.5, phase: 1120 },
        { x: 29.5, y: 22.5, phase: 1710 },
        { x: 5.5, y: 4.5, phase: 890 },
        { x: 30.5, y: 4.5, phase: 2240 },
      ];
      for (const ff of fireflySpots) {
        const sx = ff.x * tileSize - camX;
        const sy = ff.y * tileSize - camY;
        if (sx >= -96 && sx <= w + 96 && sy >= -96 && sy <= h + 96) {
          drawVfxFrame(ctx, 'fireflies', sx, sy, 0.85 * vfxScale, now + ff.phase, { alpha: 0.85 });
        }
      }

      // Active one-shot VFX (click ripples, footstep puffs, level-up burst)
      drawAndPruneVfx(
        ctx,
        activeVfxRef.current,
        now,
        (wx, wy) => ({
          x: wx * tileSize - camX,
          y: wy * tileSize - camY,
        }),
        vfxScale
      );

      // Pulsing golden waypoint beacon & directional arrow during tutorial
      const wp = waypointRef.current;
      if (wp && !lockedRef.current) {
        const wpx = (wp.x + 0.5) * tileSize - camX;
        const wpy = (wp.y + 0.7) * tileSize - camY;
        const pulse = Math.sin(t * 5) * 0.5 + 0.5;
        ctx.save();
        const beaconDrawn = drawVfxFrame(ctx, 'waypoint-gold', wpx, wpy + 8 * vfxScale, 0.95 * vfxScale, now);
        if (!beaconDrawn) {
          ctx.strokeStyle = `rgba(245, 207, 116, ${0.5 + pulse * 0.45})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(wpx, wpy, 22 + pulse * 6, 10 + pulse * 3, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Orbiting arrow around Hero pointing to target
        const hx = (posRef.current.x + 0.5) * tileSize - camX;
        const hy = (posRef.current.y + 0.5) * tileSize - camY;
        const dx = wpx - hx;
        const dy = wpy - hy;
        const dist = Math.hypot(dx, dy);
        if (dist > 64) {
          const angle = Math.atan2(dy, dx);
          const ax = hx + Math.cos(angle) * (36 + pulse * 5);
          const ay = hy + Math.sin(angle) * (36 + pulse * 5);
          ctx.translate(ax, ay);
          ctx.rotate(angle);
          ctx.fillStyle = '#d4b26a';
          ctx.strokeStyle = '#141725';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.lineTo(-6, -7);
          ctx.lineTo(-3, 0);
          ctx.lineTo(-6, 7);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Minimap bottom-right
      const mmScale = 3;
      const mmW = WORLD_WIDTH * mmScale;
      const mmH = WORLD_HEIGHT * mmScale;
      const mmX = w - mmW - 16;
      const mmY = h - mmH - 74;
      ctx.fillStyle = 'rgba(14,16,25,0.88)';
      ctx.fillRect(mmX - 4, mmY - 4, mmW + 8, mmH + 8);
      ctx.strokeStyle = '#d4a64a';
      ctx.lineWidth = 2;
      ctx.strokeRect(mmX - 4, mmY - 4, mmW + 8, mmH + 8);

      for (let y = 0; y < WORLD_HEIGHT; y++) {
        for (let x = 0; x < WORLD_WIDTH; x++) {
          const tile = WORLD_TILES[y][x];
          ctx.fillStyle =
            tile === 'water' ? '#27546e'
            : tile === 'tree' ? '#264225'
            : tile === 'path' ? '#9c7b55'
            : tile === 'cobble' ? '#5a606e'
            : tile === 'bridge' ? '#7d5634'
            : tile === 'roof_blue' ? '#2a3b63'
            : tile === 'roof_red' ? '#73322e'
            : tile === 'roof_green' ? '#2b5241'
            : tile === 'wall' || tile === 'ruin' ? '#414654'
            : '#4f6d38';
          ctx.fillRect(mmX + x * mmScale, mmY + y * mmScale, mmScale, mmScale);
        }
      }
      for (const npc of WORLD_NPCS) {
        ctx.fillStyle = npc.isShop ? '#8cb4c9' : '#d4b26a';
        ctx.fillRect(mmX + npc.x * mmScale - 1, mmY + npc.y * mmScale - 1, 4, 4);
      }
      ctx.fillStyle = '#ece4d3';
      ctx.fillRect(
        mmX + posRef.current.x * mmScale - 1,
        mmY + posRef.current.y * mmScale - 1,
        5,
        5
      );

      // Live camera viewport indicator inside minimap
      ctx.save();
      ctx.beginPath();
      ctx.rect(mmX, mmY, mmW, mmH);
      ctx.clip();
      const vpX = mmX + (camX / tileSize) * mmScale;
      const vpY = mmY + (camY / tileSize) * mmScale;
      const vpW = (w / tileSize) * mmScale;
      const vpH = (h / tileSize) * mmScale;
      ctx.strokeStyle = camRef.current.freeCam ? '#f0cf7b' : 'rgba(236, 228, 211, 0.5)';
      ctx.lineWidth = camRef.current.freeCam ? 1.6 : 1;
      ctx.strokeRect(vpX, vpY, vpW, vpH);
      ctx.restore();

      // Sign proximity prompt
      if (closestSign && !lockedRef.current) {
        ctx.font = 'bold 10.5px "Cinzel", Georgia, serif';
        const prompt = '[E] Baca Papan Petunjuk';
        const tw = ctx.measureText(prompt).width + 20;
        ctx.fillStyle = 'rgba(15,17,24,0.94)';
        ctx.fillRect(w / 2 - tw / 2, h - 118, tw, 26);
        ctx.strokeStyle = '#b38e46';
        ctx.strokeRect(w / 2 - tw / 2, h - 118, tw, 26);
        ctx.fillStyle = '#d4b26a';
        ctx.fillText(prompt, w / 2, h - 101);
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('click', handleClick);
      canvas.removeEventListener('contextmenu', handleContextMenu);
      canvas.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', endMouseDrag);
      window.removeEventListener('blur', endMouseDrag);
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
      canvas.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [onInteractNpc, onReadSign, onUpdatePlayerPos]);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="pixelated"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          cursor: isPanning ? 'grabbing' : 'pointer',
          touchAction: 'none',
        }}
      />
      {isFreeCam && !controlsLocked && (
        <div
          style={{
            position: 'fixed',
            bottom: 84,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 16,
          }}
        >
          <button
            type="button"
            className="rpg-btn rpg-btn-gold rpg-btn-sm anim-pop"
            onClick={() => {
              audio.playClick();
              recenterCamera();
            }}
            style={{
              boxShadow: '0 4px 18px rgba(0,0,0,0.6)',
              whiteSpace: 'nowrap',
            }}
          >
            <Compass size={14} />
            <span>Fokus Karakter [C]</span>
          </button>
        </div>
      )}
    </>
  );
};
