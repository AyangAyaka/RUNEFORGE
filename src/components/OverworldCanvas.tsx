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
import { audio, StepSurface } from '../engine/audio';
import {
  applyCameraPan,
  clampCamera,
  computeWorldTileSize,
  getFollowCameraTarget,
  isDragGesture,
  stepCameraFollow,
} from '../engine/camera';
import { renderOverworldMinimap, renderOverworldScene } from '../engine/overworldRenderer';
import {
  directionToward,
  findPathToAdjacent,
  findPathToNpc,
  findWorldPath,
} from '../engine/pathfinding';
import { ActiveVfxInstance, preloadAllVfx } from '../engine/vfxSprites';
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

      renderOverworldScene({
        ctx,
        w,
        h,
        tileSize,
        vfxScale,
        camX,
        camY,
        now,
        t,
        save: saveRef.current,
        heroPos: posRef.current,
        familiarPos: famPosRef.current,
        path: pathRef.current,
        hasPendingNpc: Boolean(pendingNpcRef.current),
        closestNpc,
        closestSign,
        controlsLocked: lockedRef.current,
        waypointTarget: waypointRef.current,
        activeVfx: activeVfxRef.current,
        isFreeCam: camRef.current.freeCam,
      });

      renderOverworldMinimap({
        ctx,
        w,
        h,
        tileSize,
        camX,
        camY,
        heroPos: posRef.current,
        isFreeCam: camRef.current.freeCam,
      });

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
