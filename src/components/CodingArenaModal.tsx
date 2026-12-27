import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  HelpCircle,
  Lightbulb,
  MessageSquareText,
  Pause,
  Play,
  RotateCcw,
  StepForward,
} from 'lucide-react';
import { getFamiliarDef } from '../data/customization';
import { getNextQuest } from '../data/quests';
import { ARENA_COACH_STEPS } from '../data/story';
import { WORLD_NPCS } from '../data/worldMap';
import { audio } from '../engine/audio';
import { compileBlocksToPython } from '../engine/blockCompiler';
import { calculateQuestRewards, calculateStars } from '../engine/progression';
import {
  countEffectiveLines,
  createInitialArenaState,
  executePythonQuest,
} from '../engine/pythonInterpreter';
import { ActiveVfxInstance, preloadAllVfx } from '../engine/vfxSprites';
import {
  EditorMode,
  ExecutionResult,
  QuestDefinition,
  RuneBlock,
  SaveData,
} from '../types/game';
import {
  ArenaBriefingOverlay,
  ArenaCoachCard,
  ArenaHintsPanel,
} from './arena/ArenaOverlays';
import {
  ArenaVictoryModal,
  ArenaVictorySummary,
} from './arena/ArenaVictoryModal';
import { ArenaViewport } from './arena/ArenaViewport';
import { PythonCodeEditor } from './PythonCodeEditor';
import { RuneBlockEditor } from './RuneBlockEditor';
import { GuiIcon, RpgCloseButton } from './RpgUi';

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

  // Execution & playback state
  const [execResult, setExecResult] = useState<ExecutionResult | null>(null);
  const [stepIdx, setStepIdx] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [victorySummary, setVictorySummary] = useState<ArenaVictorySummary | null>(null);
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
          const stars = calculateStars(effectiveLines, quest.parLines, usedFullHint);
          const rewards = calculateQuestRewards(
            quest.rewards.xp,
            quest.rewards.gold,
            stars,
            prevCompleted
          );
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
            xpGained: rewards.totalXp,
            goldGained: rewards.totalGold,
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
            rewards,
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
    execResult?.error &&
    !isPlaying &&
    (stepIdx >= execResult.steps.length || execResult.steps.length === 0);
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
            className="rpg-scroll"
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
            <div className="rpg-panel-subtle" style={{ padding: '8px 12px', flexShrink: 0 }}>
              <div style={{ fontSize: 13.5, color: '#ece4d3', fontWeight: 700 }}>
                <span className="font-display" style={{ fontSize: 11, color: '#d4b26a', marginRight: 6 }}>
                  MISI:
                </span>
                {quest.objectiveSummary}
              </div>
              <div style={{ fontSize: 12.5, color: '#b8b0a1', marginTop: 2 }}>
                {quest.learningGoal}
              </div>
            </div>

            <ArenaViewport
              grid={quest.grid}
              displayedState={displayedState}
              familiarId={save.familiarId}
              familiarSkinId={save.familiarSkinId}
              showGridCoords={save.settings.showGridCoords}
              currentStep={currentStep}
              arenaVfxRef={arenaVfxRef}
              spotlightStyle={spotStyle('arena')}
            />

            {/* Playback Controls */}
            <div
              style={{
                display: 'flex',
                gap: 6,
                flexWrap: 'wrap',
                alignItems: 'center',
                flexShrink: 0,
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
                  flexShrink: 0,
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

            {showHints && (
              <ArenaHintsPanel
                quest={quest}
                hintsRevealed={hintsRevealed}
                onRevealMore={() => {
                  audio.playHint();
                  setHintsRevealed((h) => Math.min(3, h + 1));
                }}
                onClose={() => setShowHints(false)}
              />
            )}

            {/* Variable Inspector & Console */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, flexShrink: 0 }}>
              <div className="rpg-panel-subtle" style={{ padding: 8, minHeight: 54 }}>
                <div className="font-display" style={{ fontSize: 10, fontWeight: 700, color: '#8cb4c9', marginBottom: 4 }}>
                  VARIABEL
                </div>
                {currentStep && Object.keys(currentStep.variables).length > 0 ? (
                  <div className="font-code" style={{ fontSize: 11.5, color: '#e2dcd0' }}>
                    {Object.entries(currentStep.variables).map(([k, v]) => (
                      <div key={k}>
                        <span style={{ color: '#bfa6d6' }}>{k}</span> ={' '}
                        <strong style={{ color: '#dec07c' }}>{String(v)}</strong>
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

      {victorySummary && (
        <ArenaVictoryModal
          quest={quest}
          nextQuest={nextQuest}
          summary={victorySummary}
          onTriggerEpilogue={onTriggerEpilogue}
          onLaunchQuest={onLaunchQuest}
          onRetry={() => setVictorySummary(null)}
          onClose={onClose}
        />
      )}

      {showBriefing && !victorySummary && (
        <ArenaBriefingOverlay
          quest={quest}
          npc={briefingNpc}
          onClose={handleCloseBriefing}
        />
      )}

      {activeCoach && coachStep !== null && !showBriefing && !victorySummary && (
        <ArenaCoachCard
          coachStep={coachStep}
          familiarDef={familiarDef}
          familiarId={save.familiarId}
          familiarSkinId={save.familiarSkinId}
          onPrev={() => {
            audio.playClick();
            setCoachStep((s) => (s !== null ? Math.max(0, s - 1) : 0));
          }}
          onNext={() => {
            audio.playClick();
            if (coachStep < ARENA_COACH_STEPS.length - 1) {
              setCoachStep(coachStep + 1);
            } else {
              handleCloseCoach();
            }
          }}
          onSkip={handleCloseCoach}
        />
      )}
    </div>
  );
};
