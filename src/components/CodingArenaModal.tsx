import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Gem,
  HelpCircle,
  Lightbulb,
  MessageSquareText,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  StepForward,
  X,
} from 'lucide-react';
import { getFamiliarDef } from '../data/customization';
import { getNextQuest } from '../data/quests';
import { ARENA_COACH_STEPS } from '../data/story';
import { WORLD_NPCS } from '../data/worldMap';
import { audio } from '../engine/audio';
import { compileBlocksToPython } from '../engine/blockCompiler';
import {
  drawArenaTile,
  drawCrystal,
  drawFamiliarSprite,
  drawNpcSprite,
  drawSlime,
  drawSwitch,
} from '../engine/pixelSprites';
import {
  countEffectiveLines,
  createInitialArenaState,
  executePythonQuest,
} from '../engine/pythonInterpreter';
import {
  ActiveVfxInstance,
  drawAndPruneVfx,
  preloadAllVfx,
} from '../engine/vfxSprites';
import {
  EditorMode,
  ExecutionResult,
  QuestDefinition,
  RuneBlock,
  SaveData,
} from '../types/game';
import { PythonCodeEditor } from './PythonCodeEditor';
import { RuneBlockEditor } from './RuneBlockEditor';
import { GuiIcon, RpgCloseButton, RpgDivider, RpgPortraitFrame } from './RpgUi';

interface CodingArenaModalProps {
  quest: QuestDefinition;
  save: SaveData;
  onClose: () => void;
  onSwitchMode: (mode: EditorMode) => void;
  onOpenGrimoire: () => void;
  onLaunchQuest: (questId: string) => void;
  onQuestCompleted: (payload: {
    questId: string;
    stars: number;
    effectiveLines: number;
    usedLoop: boolean;
    usedCodeMode: boolean;
    usedFullSolutionHint: boolean;
    slimesDefeated: number;
    crystalsCollected: number;
    code: string;
    blocks: RuneBlock[];
    xpGained: number;
    goldGained: number;
  }) => { leveledUp: boolean; newLevel: number };
  onRecordRunAttempt: (questId: string, hintsUsed: number) => void;
  onMarkBriefingSeen: (questId: string) => void;
  onCompleteArenaTutorial: () => void;
  onTriggerEpilogue?: () => void;
}

export const CodingArenaModal: React.FC<CodingArenaModalProps> = ({
  quest,
  save,
  onClose,
  onSwitchMode,
  onOpenGrimoire,
  onLaunchQuest,
  onQuestCompleted,
  onRecordRunAttempt,
  onMarkBriefingSeen,
  onCompleteArenaTutorial,
  onTriggerEpilogue,
}) => {
  const savedProg = save.questProgress[quest.id];
  const [mode, setMode] = useState<EditorMode>(save.editorMode || quest.recommendedMode);
  const [blocks, setBlocks] = useState<RuneBlock[]>(() =>
    savedProg?.lastBlocks ? savedProg.lastBlocks : quest.starterBlocks
  );
  const [code, setCode] = useState<string>(() =>
    savedProg?.lastCode ? savedProg.lastCode : quest.starterCode
  );
  const [speed, setSpeed] = useState<1 | 2 | 4>(save.settings.speed || 2);
  const [hintsRevealed, setHintsRevealed] = useState(0);
  const [showHints, setShowHints] = useState(false);

  // Story briefing & Familiar interactive coach
  const [showBriefing, setShowBriefing] = useState(
    () => !save.onboarding.seenBriefingIds.includes(quest.id)
  );
  const [coachStep, setCoachStep] = useState<number | null>(() => {
    const needsBrief = !save.onboarding.seenBriefingIds.includes(quest.id);
    if (needsBrief) return null;
    if (quest.id === 'q1_langkah' && !save.onboarding.arenaTutorialDone) return 0;
    return null;
  });
  const briefingNpc = useMemo(
    () => WORLD_NPCS.find((n) => n.id === quest.npcId) ?? WORLD_NPCS[0],
    [quest.npcId]
  );
  const familiarDef = getFamiliarDef(save.familiarId);
  const npcPortraitRef = useRef<HTMLCanvasElement | null>(null);
  const coachFamRef = useRef<HTMLCanvasElement | null>(null);

  // Execution & playback state
  const [execResult, setExecResult] = useState<ExecutionResult | null>(null);
  const [stepIdx, setStepIdx] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [victorySummary, setVictorySummary] = useState<{
    stars: number;
    xpGained: number;
    goldGained: number;
    leveledUp: boolean;
    newLevel: number;
    effectiveLines: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const arenaVfxRef = useRef<ActiveVfxInstance[]>([]);

  useEffect(() => {
    preloadAllVfx();
  }, []);

  // Reset local editor when switching quests
  useEffect(() => {
    const p = save.questProgress[quest.id];
    setBlocks(p?.lastBlocks ? p.lastBlocks : quest.starterBlocks);
    setCode(p?.lastCode ? p.lastCode : quest.starterCode);
    setExecResult(null);
    setStepIdx(-1);
    setIsPlaying(false);
    setVictorySummary(null);
    setHintsRevealed(0);
    setShowHints(false);
    arenaVfxRef.current = [];
    const needsBrief = !save.onboarding.seenBriefingIds.includes(quest.id);
    setShowBriefing(needsBrief);
    setCoachStep(!needsBrief && quest.id === 'q1_langkah' && !save.onboarding.arenaTutorialDone ? 0 : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quest.id]);

  // Draw briefing NPC portrait
  useEffect(() => {
    if (!showBriefing) return;
    const c = npcPortraitRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    drawNpcSprite(ctx, 8, 12, 56, briefingNpc, 0);
  }, [showBriefing, briefingNpc]);

  // Draw Familiar coach avatar
  useEffect(() => {
    if (coachStep === null) return;
    const c = coachFamRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    drawFamiliarSprite(ctx, 6, 8, 44, save.familiarId, save.familiarSkinId, 'S', 0);
  }, [coachStep, save.familiarId, save.familiarSkinId]);

  // Compile blocks whenever in block/hybrid mode
  const compiled = useMemo(() => compileBlocksToPython(blocks), [blocks]);
  const activeCode = mode === 'code' ? code : compiled.code;
  const lineMap = mode === 'code' ? {} : compiled.lineToBlockId;
  const effectiveLines = countEffectiveLines(activeCode);

  const currentStep =
    execResult && stepIdx >= 0 && stepIdx < execResult.steps.length
      ? execResult.steps[stepIdx]
      : null;

  const displayedState = useMemo(() => {
    if (currentStep) return currentStep.state;
    if (execResult && stepIdx >= execResult.steps.length && execResult.steps.length > 0) {
      return execResult.finalState;
    }
    return createInitialArenaState(quest.grid);
  }, [currentStep, execResult, stepIdx, quest.grid]);

  // Playback timer loop
  useEffect(() => {
    if (!isPlaying || !execResult) return;
    const intervalMs = speed === 4 ? 120 : speed === 2 ? 260 : 520;
    const timer = setTimeout(() => {
      const nowMs = performance.now();
      const next = stepIdx + 1;
      if (next < execResult.steps.length) {
        const prevState =
          next > 0
            ? execResult.steps[next - 1].state
            : createInitialArenaState(quest.grid);
        setStepIdx(next);
        const st = execResult.steps[next];
        if (st.fxKind === 'move') {
          audio.playStep('stone');
          arenaVfxRef.current.push({
            id: 'footstep-puff',
            x: prevState.familiar.x + 0.5,
            y: prevState.familiar.y + 0.82,
            startedAtMs: nowMs,
            scale: 0.72,
            flipX: st.state.familiar.dir === 'W',
            alpha: 0.85,
          });
        } else if (st.fxKind === 'turn') {
          audio.playTurn();
        } else if (st.fxKind === 'collect') {
          audio.playCollect();
          if (st.fxPos) {
            arenaVfxRef.current.push({
              id: 'star-burst',
              x: st.fxPos.x + 0.5,
              y: st.fxPos.y + 0.55,
              startedAtMs: nowMs,
              scale: 1.05,
            });
          }
        } else if (st.fxKind === 'attack') {
          audio.playAttack();
          arenaVfxRef.current.push({
            id: 'arcane-cast',
            x: st.state.familiar.x + 0.5,
            y: st.state.familiar.y + 0.5,
            startedAtMs: nowMs,
            scale: 0.75,
          });
          if (st.fxPos) {
            arenaVfxRef.current.push({
              id: 'slime-splat',
              x: st.fxPos.x + 0.5,
              y: st.fxPos.y + 0.72,
              startedAtMs: nowMs,
              scale: 0.85,
            });
          }
        } else if (st.fxKind === 'switch') {
          audio.playSwitch();
          if (st.fxPos) {
            arenaVfxRef.current.push({
              id: 'arcane-cast',
              x: st.fxPos.x + 0.5,
              y: st.fxPos.y + 0.55,
              startedAtMs: nowMs,
              scale: 0.8,
            });
          }
          for (const gateKey of st.state.openedGates) {
            if (!prevState.openedGates.includes(gateKey)) {
              const [gx, gy] = gateKey.split(',').map(Number);
              if (!Number.isNaN(gx) && !Number.isNaN(gy)) {
                arenaVfxRef.current.push({
                  id: 'lock-unlock',
                  x: gx + 0.5,
                  y: gy + 0.52,
                  startedAtMs: nowMs,
                  scale: 0.92,
                });
              }
            }
          }
        } else if (st.fxKind === 'bump' || st.fxKind === 'hurt') {
          audio.playBump();
          if (st.fxPos) {
            arenaVfxRef.current.push({
              id: 'hit-spark',
              x: st.fxPos.x + 0.5,
              y: st.fxPos.y + 0.5,
              startedAtMs: nowMs,
              scale: 0.78,
            });
          }
        }
      } else {
        setIsPlaying(false);
        if (execResult.victory) {
          audio.playPortalEnter();
          audio.playVictory();
          arenaVfxRef.current.push({
            id: 'quest-complete',
            x: quest.grid.portal.x + 0.5,
            y: quest.grid.portal.y + 0.5,
            startedAtMs: nowMs,
            scale: 0.85,
          });
          const usedFullHint = hintsRevealed >= 3;
          const prevCompleted = Boolean(save.questProgress[quest.id]?.completed);
          const stars =
            usedFullHint ? 1 : effectiveLines <= quest.parLines ? 3 : 2;
          const xpGained = prevCompleted
            ? Math.round(quest.rewards.xp * 0.25)
            : quest.rewards.xp + (stars === 3 ? 25 : 0);
          const goldGained = prevCompleted
            ? Math.round(quest.rewards.gold * 0.25)
            : quest.rewards.gold + (stars === 3 ? 20 : 0);
          const res = onQuestCompleted({
            questId: quest.id,
            stars,
            effectiveLines,
            usedLoop: execResult.usedLoop,
            usedCodeMode: mode === 'code',
            usedFullSolutionHint: usedFullHint,
            slimesDefeated: execResult.finalState.defeatedCount,
            crystalsCollected: execResult.finalState.collectedCount,
            code: mode === 'code' ? code : compiled.code,
            blocks,
            xpGained,
            goldGained,
          });
          if (res.leveledUp) {
            arenaVfxRef.current.push({
              id: 'level-up',
              x: execResult.finalState.familiar.x + 0.5,
              y: execResult.finalState.familiar.y + 0.9,
              startedAtMs: nowMs,
              scale: 0.85,
            });
          }
          setVictorySummary({
            stars,
            xpGained,
            goldGained,
            leveledUp: res.leveledUp,
            newLevel: res.newLevel,
            effectiveLines,
          });
        } else if (execResult.error) {
          audio.playError();
        }
      }
    }, intervalMs);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, stepIdx, execResult, speed]);

  // Arena Canvas Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const draw = (ms: number) => {
      const t = ms / 1000;
      const w = canvas.width;
      const h = canvas.height;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#0c0e14';
      ctx.fillRect(0, 0, w, h);

      const g = quest.grid;
      const tileSize = Math.floor(Math.min((w - 28) / g.width, (h - 28) / g.height));
      const ox = Math.floor((w - tileSize * g.width) / 2);
      const oy = Math.floor((h - tileSize * g.height) / 2);

      // Tiles
      for (let y = 0; y < g.height; y++) {
        for (let x = 0; x < g.width; x++) {
          const gateOpen = displayedState.openedGates.includes(`${x},${y}`);
          drawArenaTile(
            ctx,
            g.tiles[y][x],
            ox + x * tileSize,
            oy + y * tileSize,
            tileSize,
            x,
            y,
            t,
            gateOpen,
            displayedState.portalUnlocked,
            g.tiles
          );
          if (save.settings.showGridCoords) {
            ctx.fillStyle = 'rgba(255,255,255,0.28)';
            ctx.font = '9px monospace';
            ctx.fillText(`${x},${y}`, ox + x * tileSize + 3, oy + y * tileSize + 10);
          }
        }
      }

      // Switches
      for (const sw of displayedState.switches) {
        drawSwitch(
          ctx,
          ox + sw.x * tileSize,
          oy + sw.y * tileSize,
          tileSize,
          sw.activated,
          t
        );
      }

      // Crystals
      for (const cr of displayedState.crystals) {
        if (!cr.collected) {
          drawCrystal(ctx, ox + cr.x * tileSize, oy + cr.y * tileSize, tileSize, t);
        }
      }

      // Enemies
      for (const en of displayedState.enemies) {
        if (en.alive) {
          drawSlime(ctx, ox + en.x * tileSize, oy + en.y * tileSize, tileSize, en.kind, t);
        }
      }

      // Familiar
      drawFamiliarSprite(
        ctx,
        ox + displayedState.familiar.x * tileSize,
        oy + displayedState.familiar.y * tileSize,
        tileSize,
        save.familiarId,
        save.familiarSkinId,
        displayedState.familiar.dir,
        t,
        true
      );

      // Active pixel-art VFX overlay
      drawAndPruneVfx(
        ctx,
        arenaVfxRef.current,
        ms,
        (wx, wy) => ({ x: ox + wx * tileSize, y: oy + wy * tileSize }),
        tileSize / 44
      );

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [quest.grid, displayedState, save.familiarId, save.familiarSkinId, save.settings.showGridCoords]);

  const handleRun = () => {
    audio.playCastStart();
    setVictorySummary(null);
    arenaVfxRef.current.push({
      id: 'arcane-cast',
      x: quest.grid.start.x + 0.5,
      y: quest.grid.start.y + 0.55,
      startedAtMs: performance.now(),
      scale: 0.8,
    });
    onRecordRunAttempt(quest.id, hintsRevealed);
    const result = executePythonQuest(activeCode, quest.grid, lineMap);
    setExecResult(result);
    if (result.steps.length === 0) {
      setStepIdx(-1);
      setIsPlaying(false);
      if (result.error) audio.playError();
    } else {
      setStepIdx(-1);
      setIsPlaying(true);
    }
  };

  const handleStep = () => {
    audio.playClick();
    setIsPlaying(false);
    setVictorySummary(null);
    if (!execResult) {
      const result = executePythonQuest(activeCode, quest.grid, lineMap);
      setExecResult(result);
      if (result.steps.length > 0) setStepIdx(0);
      return;
    }
    if (stepIdx < execResult.steps.length - 1) {
      setStepIdx((i) => i + 1);
    } else {
      setStepIdx(execResult.steps.length);
    }
  };

  const handleReset = () => {
    audio.playClick();
    setIsPlaying(false);
    setExecResult(null);
    setStepIdx(-1);
    setVictorySummary(null);
    arenaVfxRef.current = [];
  };

  const handleModeChange = (nextMode: EditorMode) => {
    audio.playClick();
    if (nextMode === 'code' && mode !== 'code') {
      // Offer smooth sync into Python editor on transition
      setCode(compiled.code || quest.starterCode);
    }
    setMode(nextMode);
    onSwitchMode(nextMode);
  };

  const revealNextHint = () => {
    audio.playHint();
    setShowHints(true);
    setHintsRevealed((h) => Math.min(3, Math.max(h, 1)));
  };

  const activeLine = currentStep?.line;
  const activeBlockId = currentStep?.blockId;
  const showError =
    execResult?.error && (!isPlaying && (stepIdx >= execResult.steps.length || execResult.steps.length === 0));
  const nextQuest = getNextQuest(quest.id);
  const activeCoach = coachStep !== null ? ARENA_COACH_STEPS[coachStep] : null;
  const spotStyle = (id: 'arena' | 'editor' | 'controls' | 'par'): React.CSSProperties =>
    activeCoach?.targetId === id
      ? {
          position: 'relative',
          zIndex: 48,
          boxShadow: '0 0 0 2.5px #d4b26a, 0 0 20px rgba(212,178,106,0.45)',
          borderRadius: 3,
        }
      : {};

  const handleCloseBriefing = () => {
    audio.playClick();
    setShowBriefing(false);
    onMarkBriefingSeen(quest.id);
    if (quest.id === 'q1_langkah' && !save.onboarding.arenaTutorialDone) {
      setCoachStep(0);
    }
  };

  const handleCloseCoach = () => {
    audio.playClick();
    setCoachStep(null);
    onCompleteArenaTutorial();
  };

  return (
    <div className="modal-backdrop" style={{ padding: 12 }}>
      <div
        className="rpg-panel anim-pop"
        style={{
          width: 'min(1260px, 100%)',
          height: 'min(92vh, 820px)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Top Bar */}
        <div
          style={{
            padding: '10px 14px',
            borderBottom: '2px solid rgba(201,161,82,0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            background: 'rgba(13, 15, 22, 0.72)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <span className="rpg-badge">
              {quest.isSandbox ? 'SANDBOX' : `QUEST ${quest.order}/8`}
            </span>
            <h2
              className="font-display"
              style={{
                fontSize: 16,
                fontWeight: 700,
                color: '#f0cf7b',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {quest.title}
            </h2>
            <span style={{ fontSize: 13, color: '#8cb4c9', fontWeight: 600 }}>
              • {quest.conceptTag}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* Par Efficiency Meter */}
            <div
              className={`rpg-panel-subtle ${effectiveLines <= quest.parLines ? 'slot-glow-emerald' : 'slot-glow-gold'}`}
              style={{
                padding: '3px 10px',
                fontSize: 11.5,
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                ...spotStyle('par'),
              }}
            >
              <GuiIcon name="star" size={16} dimmed={effectiveLines > quest.parLines} />
              <span>
                Baris:{' '}
                <strong style={{ color: effectiveLines <= quest.parLines ? '#4cc979' : '#f0cf7b' }}>
                  {effectiveLines}
                </strong>{' '}
                / Target 3★: <strong>{quest.parLines}</strong>
              </span>
            </div>

            <button
              className="rpg-btn rpg-btn-sm"
              onClick={() => {
                audio.playClick();
                setCoachStep(null);
                setShowBriefing(true);
              }}
              title="Baca Cerita Quest"
            >
              <MessageSquareText size={14} color="#f0cf7b" /> Cerita
            </button>
            <button
              className="rpg-btn rpg-btn-sm"
              onClick={() => {
                audio.playClick();
                setShowBriefing(false);
                setCoachStep(0);
              }}
              title="Panduan Interaktif Familiar"
            >
              <HelpCircle size={14} color="#4cc979" /> Panduan
            </button>
            <button className="rpg-btn rpg-btn-sm" onClick={onOpenGrimoire}>
              <BookOpen size={14} color="#58c9e8" /> Grimoire
            </button>
            <RpgCloseButton onClick={onClose} size={32} title="Tutup Arena" />
          </div>
        </div>

        {/* Main Split Body */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gridTemplateColumns: 'minmax(380px, 46%) 1fr',
            gap: 0,
          }}
        >
          {/* LEFT: Arena Simulation & QoL Panel */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              padding: 14,
              gap: 10,
              borderRight: '2px solid rgba(212,166,74,0.35)',
              minHeight: 0,
              overflowY: 'auto',
            }}
          >
            {/* Objective Banner */}
            <div className="rpg-panel-subtle" style={{ padding: '8px 12px' }}>
              <div style={{ fontSize: 13.5, color: '#ece4d3', fontWeight: 700 }}>
                <span className="font-display" style={{ fontSize: 11, color: '#d4b26a', marginRight: 6 }}>MISI:</span>
                {quest.objectiveSummary}
              </div>
              <div style={{ fontSize: 12.5, color: '#b8b0a1', marginTop: 2 }}>
                {quest.learningGoal}
              </div>
            </div>

            {/* Canvas Viewport */}
            <div
              style={{
                background: '#0c0e14',
                border: '2px solid #52576b',
                borderRadius: 3,
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                ...spotStyle('arena'),
              }}
            >
              <canvas
                ref={canvasRef}
                width={520}
                height={330}
                className="pixelated"
                style={{ width: '100%', height: 'auto', maxHeight: 310, display: 'block' }}
              />
            </div>

            {/* Live Objective Counters */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>
              {displayedState.totalCrystals > 0 && (
                <span className="rpg-badge" style={{ color: '#8cb4c9', borderColor: '#4d7285' }}>
                  <Gem size={12} /> Kristal: {displayedState.collectedCount}/{displayedState.totalCrystals}
                </span>
              )}
              {displayedState.totalEnemies > 0 && (
                <span className="rpg-badge" style={{ color: '#d49494', borderColor: '#783030' }}>
                  <GuiIcon name="sword" size={14} /> Slime: {displayedState.defeatedCount}/{displayedState.totalEnemies}
                </span>
              )}
              {displayedState.totalSwitches > 0 && (
                <span className="rpg-badge" style={{ color: '#97c2a0', borderColor: '#3e6b4c' }}>
                  <GuiIcon name="key" size={14} /> Saklar: {displayedState.activatedCount}/{displayedState.totalSwitches}
                </span>
              )}
              <span className="rpg-badge" style={{ color: displayedState.portalUnlocked ? '#7eb38a' : '#857e72' }}>
                Portal: {displayedState.portalUnlocked ? 'Terbuka' : 'Terkunci'}
              </span>
              {currentStep && (
                <span style={{ marginLeft: 'auto', fontSize: 12.5, color: '#d4b26a', fontWeight: 700 }}>
                  Baris {currentStep.line}: {currentStep.actionLabel}
                </span>
              )}
            </div>

            {/* Playback Controls */}
            <div
              style={{
                display: 'flex',
                gap: 6,
                flexWrap: 'wrap',
                alignItems: 'center',
                padding: activeCoach?.targetId === 'controls' ? 6 : 0,
                background: activeCoach?.targetId === 'controls' ? '#1a2038' : 'transparent',
                ...spotStyle('controls'),
              }}
            >
              <button className="rpg-btn rpg-btn-emerald rpg-btn-sm" onClick={handleRun}>
                <Play size={14} /> Jalankan
              </button>
              {isPlaying ? (
                <button className="rpg-btn rpg-btn-gold rpg-btn-sm" onClick={() => setIsPlaying(false)}>
                  <Pause size={14} /> Jeda
                </button>
              ) : (
                <button className="rpg-btn rpg-btn-arcane rpg-btn-sm" onClick={handleStep}>
                  <StepForward size={14} /> Step
                </button>
              )}
              <button className="rpg-btn rpg-btn-sm" onClick={handleReset}>
                <RotateCcw size={14} /> Reset
              </button>
              <button
                className="rpg-btn rpg-btn-sm"
                onClick={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
                title="Kecepatan Animasi"
              >
                {speed}x
              </button>
              <button
                className="rpg-btn rpg-btn-ember rpg-btn-sm"
                style={{ marginLeft: 'auto' }}
                onClick={revealNextHint}
              >
                <Lightbulb size={14} /> Petunjuk ({hintsRevealed}/3)
              </button>
            </div>

            {/* Friendly Error Card */}
            {showError && execResult?.error && (
              <div
                className="anim-shake"
                style={{
                  padding: '10px 12px',
                  borderRadius: 3,
                  background: 'rgba(92, 34, 34, 0.42)',
                  border: '1.5px solid #9e4b4b',
                  fontSize: 13.5,
                }}
              >
                <div className="font-display" style={{ fontWeight: 700, fontSize: 12, color: '#e6b8b8', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <AlertTriangle size={15} /> {execResult.error.title} (Baris {execResult.error.line})
                </div>
                <div style={{ color: '#ebd5d5', marginTop: 3 }}>{execResult.error.message}</div>
                <div style={{ color: '#dec99b', marginTop: 4 }}>
                  Saran: {execResult.error.suggestion}
                </div>
              </div>
            )}

            {/* Hints Box */}
            {showHints && (
              <div className="rpg-panel-subtle slot-glow-ember" style={{ padding: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <strong className="font-display" style={{ fontSize: 11.5, color: '#cc9360' }}>
                    Kristal Petunjuk ({hintsRevealed}/3)
                  </strong>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {hintsRevealed < 3 && (
                      <button
                        className="rpg-btn rpg-btn-sm"
                        style={{ padding: '2px 8px', fontSize: 11 }}
                        onClick={() => {
                          audio.playHint();
                          setHintsRevealed((h) => Math.min(3, h + 1));
                        }}
                      >
                        Buka Hint {hintsRevealed + 1}
                        {hintsRevealed === 2 ? ' (Maks 1★)' : ''}
                      </button>
                    )}
                    <button
                      className="rpg-btn rpg-btn-sm"
                      style={{ padding: '2px 6px' }}
                      onClick={() => setShowHints(false)}
                    >
                      <X size={12} />
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {quest.hints.slice(0, hintsRevealed).map((h) => (
                    <div key={h.level} style={{ fontSize: 13.5, color: '#dfd7c8', background: '#11131b', padding: 8, borderRadius: 3 }}>
                      <strong className="font-display" style={{ color: '#d4b26a', fontSize: 11 }}>Hint {h.level} — {h.title}:</strong> {h.text}
                      {h.snippet && (
                        <pre
                          className="font-code"
                          style={{
                            marginTop: 6,
                            padding: 6,
                            background: '#090b10',
                            borderRadius: 3,
                            color: '#97c2a0',
                            fontSize: 11.5,
                            overflowX: 'auto',
                          }}
                        >
                          {h.snippet}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Variable Inspector & Console */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div className="rpg-panel-subtle" style={{ padding: 8, minHeight: 54 }}>
                <div className="font-display" style={{ fontSize: 10, fontWeight: 700, color: '#8cb4c9', marginBottom: 4 }}>
                  VARIABEL
                </div>
                {currentStep && Object.keys(currentStep.variables).length > 0 ? (
                  <div className="font-code" style={{ fontSize: 11.5, color: '#e2dcd0' }}>
                    {Object.entries(currentStep.variables).map(([k, v]) => (
                      <div key={k}>
                        <span style={{ color: '#bfa6d6' }}>{k}</span> = <strong style={{ color: '#dec07c' }}>{String(v)}</strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: '#857e72' }}>(Belum ada)</div>
                )}
              </div>
              <div className="rpg-panel-subtle" style={{ padding: 8, minHeight: 54 }}>
                <div className="font-display" style={{ fontSize: 10, fontWeight: 700, color: '#c48fa3', marginBottom: 4 }}>
                  KONSOL cetak()
                </div>
                {currentStep && currentStep.consoleLogs.length > 0 ? (
                  <div className="font-code" style={{ fontSize: 11, color: '#97c2a0', maxHeight: 62, overflowY: 'auto' }}>
                    {currentStep.consoleLogs.map((l, idx) => (
                      <div key={idx}>&gt; {l}</div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: 11, color: '#64748b' }}>(Kosong)</div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: Mode Switcher & Hybrid Editor */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              padding: 14,
              gap: 10,
              minHeight: 0,
              background: activeCoach?.targetId === 'editor' ? '#171c30' : 'transparent',
              ...spotStyle('editor'),
            }}
          >
            {/* Mode Switcher */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, gap: 8 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                {(
                  [
                    { id: 'block', label: 'Rune-Block' },
                    { id: 'hybrid', label: 'Hybrid (Block + Python)' },
                    { id: 'code', label: 'Python Murni' },
                  ] as { id: EditorMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`rpg-btn rpg-btn-sm ${mode === m.id ? 'rpg-btn-gold' : ''}`}
                    onClick={() => handleModeChange(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <span style={{ fontSize: 11, color: '#94a3b8' }}>
                {mode === 'code' ? 'Keyboard bebas aktif' : 'Auto-sinkron ke Python'}
              </span>
            </div>

            {/* Editor Body */}
            <div style={{ flex: 1, minHeight: 0 }}>
              {mode === 'block' && (
                <RuneBlockEditor
                  blocks={blocks}
                  allowedBlocks={quest.allowedBlocks}
                  activeBlockId={activeBlockId}
                  onChange={setBlocks}
                />
              )}
              {mode === 'hybrid' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 0.85fr', gap: 10, height: '100%', minHeight: 0 }}>
                  <RuneBlockEditor
                    blocks={blocks}
                    allowedBlocks={quest.allowedBlocks}
                    activeBlockId={activeBlockId}
                    onChange={setBlocks}
                  />
                  <PythonCodeEditor
                    code={compiled.code}
                    readOnly
                    activeLine={activeLine}
                    errorLine={showError ? execResult?.error?.line : undefined}
                  />
                </div>
              )}
              {mode === 'code' && (
                <PythonCodeEditor
                  code={code}
                  activeLine={activeLine}
                  errorLine={showError ? execResult?.error?.line : undefined}
                  onChange={setCode}
                  onSyncFromBlocks={() => setCode(compiled.code)}
                  onResetStarter={() => setCode(quest.starterCode)}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Victory Celebration Overlay */}
      {victorySummary && (
        <div className="modal-backdrop" style={{ zIndex: 60 }}>
          <div className="rpg-panel anim-pop" style={{ width: 'min(440px, 95vw)', padding: 26, textAlign: 'center' }}>
            <div className="font-display" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#7eb38a', fontWeight: 700, fontSize: 12 }}>
              <CheckCircle2 size={16} /> QUEST SELESAI!
            </div>
            <h3 className="font-display" style={{ fontSize: 22, color: '#f0cf7b', marginTop: 6 }}>
              {quest.title}
            </h3>
            <RpgDivider width={210} style={{ marginTop: 6 }} />

            {/* 3-Star Display */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 14, margin: '14px 0' }}>
              {[1, 2, 3].map((s) => (
                <GuiIcon
                  key={s}
                  name="star"
                  size={48}
                  dimmed={victorySummary.stars < s}
                  style={
                    victorySummary.stars >= s
                      ? { filter: 'drop-shadow(0 0 12px rgba(240,207,123,0.7))' }
                      : undefined
                  }
                />
              ))}
            </div>

            <div style={{ fontSize: 13, color: '#cbd5e1', marginBottom: 14 }}>
              Kode selesai dalam <strong style={{ color: '#fff' }}>{victorySummary.effectiveLines}</strong> baris (Target 3★: ≤ {quest.parLines} baris)
            </div>

            {victorySummary.leveledUp && (
              <div
                className="rpg-panel-subtle slot-glow-epic"
                style={{
                  padding: '8px 12px',
                  marginBottom: 12,
                  color: '#f3e8ff',
                  fontWeight: 800,
                }}
              >
                🎉 NAIK LEVEL! Sekarang Level {victorySummary.newLevel}!
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginBottom: 18 }}>
              <span className="rpg-badge" style={{ fontSize: 12, padding: '5px 12px', color: '#8cb4c9' }}>
                <Sparkles size={14} /> +{victorySummary.xpGained} XP
              </span>
              <span className="rpg-badge" style={{ fontSize: 13, padding: '5px 12px', color: '#f0cf7b' }}>
                <GuiIcon name="coins" size={16} /> +{victorySummary.goldGained} Gold
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {quest.id === 'q8_boss' && onTriggerEpilogue && (
                <button
                  className="rpg-btn rpg-btn-gold"
                  onClick={() => {
                    setVictorySummary(null);
                    onTriggerEpilogue();
                  }}
                >
                  <span>✨ Lihat Epilog Chapter 1!</span>
                  <ArrowRight size={16} />
                </button>
              )}
              {nextQuest && !quest.isSandbox && (
                <button
                  className="rpg-btn rpg-btn-emerald"
                  onClick={() => onLaunchQuest(nextQuest.id)}
                >
                  <span>Lanjut: {nextQuest.title}</span>
                  <ArrowRight size={16} />
                </button>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button className="rpg-btn" onClick={() => setVictorySummary(null)}>
                  Ulangi / Optimasi
                </button>
                <button className="rpg-btn rpg-btn-gold" onClick={onClose}>
                  Kembali ke Peta
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* NPC Story Briefing Overlay */}
      {showBriefing && !victorySummary && (
        <div className="modal-backdrop" style={{ zIndex: 52 }} onClick={handleCloseBriefing}>
          <div
            className="rpg-panel anim-pop"
            onClick={(e) => e.stopPropagation()}
            style={{ width: 'min(580px, 94vw)', padding: 22 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <RpgPortraitFrame size={78}>
                <canvas ref={npcPortraitRef} width={72} height={72} className="pixelated" style={{ width: 60, height: 60 }} />
              </RpgPortraitFrame>
              <div>
                <span className="rpg-badge" style={{ fontSize: 10 }}>
                  {quest.isSandbox ? 'ARENA LATIHAN' : `BRIEFING QUEST ${quest.order}/8`}
                </span>
                <h3 className="font-display" style={{ fontSize: 17, color: '#d4b26a', marginTop: 4 }}>
                  {quest.title}
                </h3>
                <div style={{ fontSize: 13, color: '#8cb4c9', fontWeight: 600 }}>
                  {briefingNpc.name} • {briefingNpc.role}
                </div>
              </div>
            </div>
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {quest.narrativeIntro.map((line, idx) => (
                <p key={idx} style={{ fontSize: 15, lineHeight: 1.6, color: '#ece4d3' }}>
                  {line}
                </p>
              ))}
            </div>
            <div className="rpg-panel-subtle" style={{ padding: '8px 12px', marginTop: 12, fontSize: 14 }}>
              <strong className="font-display" style={{ fontSize: 11, color: '#d4b26a' }}>Misi:</strong> {quest.objectiveSummary}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button className="rpg-btn rpg-btn-emerald" onClick={handleCloseBriefing}>
                <span>Mulai Tantangan!</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Familiar Interactive Coach Card (4-step spotlight) */}
      {activeCoach && coachStep !== null && !showBriefing && !victorySummary && (
        <div
          className="rpg-panel slot-glow-gold anim-pop"
          style={{
            position: 'fixed',
            bottom: 24,
            ...(activeCoach.targetId === 'editor' ? { left: 26 } : { right: 26 }),
            zIndex: 54,
            width: 'min(380px, calc(100vw - 40px))',
            padding: 16,
          }}
        >
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <RpgPortraitFrame size={62}>
              <canvas ref={coachFamRef} width={56} height={56} className="pixelated" style={{ width: 46, height: 46 }} />
            </RpgPortraitFrame>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="rpg-badge" style={{ fontSize: 10 }}>
                  {familiarDef.name} • PANDUAN {coachStep + 1}/{ARENA_COACH_STEPS.length}
                </span>
                <button
                  type="button"
                  onClick={handleCloseCoach}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
                    fontSize: 11,
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  Lewati
                </button>
              </div>
              <div className="font-display" style={{ fontSize: 13.5, fontWeight: 700, color: '#d4b26a', marginTop: 4 }}>
                {activeCoach.title}
              </div>
              <p style={{ fontSize: 13.5, color: '#dfd7c8', lineHeight: 1.5, marginTop: 4 }}>
                {activeCoach.body}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            {coachStep > 0 && (
              <button
                className="rpg-btn rpg-btn-sm"
                onClick={() => {
                  audio.playClick();
                  setCoachStep((s) => (s !== null ? Math.max(0, s - 1) : 0));
                }}
              >
                Kembali
              </button>
            )}
            <button
              className="rpg-btn rpg-btn-emerald rpg-btn-sm"
              onClick={() => {
                audio.playClick();
                if (coachStep < ARENA_COACH_STEPS.length - 1) {
                  setCoachStep(coachStep + 1);
                } else {
                  handleCloseCoach();
                }
              }}
            >
              {coachStep < ARENA_COACH_STEPS.length - 1 ? 'Lanjut →' : 'Mulai Coba!'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
