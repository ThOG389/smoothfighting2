import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { CombatEngine } from './engine/CombatEngine';
import { soundFX } from './engine/audio';
import { FighterRig } from './three/FighterRig';
import { ImpactVFXManager } from './three/ImpactVFX';
import { StudioScene } from './three/StudioScene';
import {
  AiDifficulty,
  BoneName,
  FighterArchetype,
  GameMode,
  HudSnapshot,
  ImpactEvent,
  InputState,
} from './types/fighting';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHUD } from './components/GameHUD';

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [mode, setMode] = useState<GameMode>('vs_ai');
  const [difficulty, setDifficulty] = useState<AiDifficulty>('sparring');
  const [p1Arch, setP1Arch] = useState<FighterArchetype>('baron');
  const [p2Arch, setP2Arch] = useState<FighterArchetype>('kai');

  const [studioCleanView, setStudioCleanView] = useState(false);
  const [showDebugLog, setShowDebugLog] = useState(true);
  const [freeOrbit, setFreeOrbit] = useState(false);
  const [muted, setMuted] = useState(false);

  const engineRef = useRef<CombatEngine | null>(null);
  const studioRef = useRef<StudioScene | null>(null);
  const rigsRef = useRef<{ p1: FighterRig | null; p2: FighterRig | null }>({
    p1: null,
    p2: null,
  });
  const vfxRef = useRef<ImpactVFXManager | null>(null);
  const keysRef = useRef<Set<string>>(new Set());

  const [hud, setHud] = useState<HudSnapshot | null>(null);

  const rebuildRig = useCallback((slot: 1 | 2, arch: FighterArchetype) => {
    const studio = studioRef.current;
    if (!studio) return;

    const existing = slot === 1 ? rigsRef.current.p1 : rigsRef.current.p2;
    if (existing) {
      studio.scene.remove(existing.group);
    }

    const rig = new FighterRig(arch);
    studio.scene.add(rig.group);
    if (slot === 1) rigsRef.current.p1 = rig;
    else rigsRef.current.p2 = rig;
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const studio = new StudioScene(container);
    studioRef.current = studio;

    const vfx = new ImpactVFXManager();
    studio.scene.add(vfx.group);
    vfxRef.current = vfx;

    const boneWorld = new THREE.Vector3();

    const engine = new CombatEngine({
      onImpact: (
        event: ImpactEvent,
        _attackerSlot: 1 | 2,
        targetSlot: 1 | 2,
        targetBone: BoneName,
        cameraSwing: number,
        cameraPush: number
      ) => {
        const targetRig = targetSlot === 1 ? rigsRef.current.p1 : rigsRef.current.p2;
        if (targetRig) {
          targetRig.getBoneWorldPosition(targetBone, boneWorld);
          event.x = boneWorld.x - event.dir * 0.05;
          event.y =
            targetBone === 'head'
              ? boneWorld.y + 0.14
              : targetBone === 'chest'
                ? boneWorld.y + 0.24
                : boneWorld.y + 0.08;
          event.z = boneWorld.z;
        }
        vfx.spawn(event);

        const isHeavy = event.type === 'hit_heavy' || event.type === 'parry';
        studio.triggerImpactFeedback(
          isHeavy ? 0.14 : 0.055,
          isHeavy ? cameraSwing : cameraSwing * 0.4,
          isHeavy ? cameraPush : cameraPush * 0.4
        );
      },
    });
    engineRef.current = engine;

    rebuildRig(1, engine.p1Archetype);
    rebuildRig(2, engine.p2Archetype);
    setHud(engine.getSnapshot());

    const readInputs = (): { p1: InputState; p2: InputState } => {
      const k = keysRef.current;
      const is2P = engine.mode === 'local_2p';

      const p1: InputState = {
        left: k.has('KeyA') || (!is2P && k.has('ArrowLeft')),
        right: k.has('KeyD') || (!is2P && k.has('ArrowRight')),
        up: k.has('KeyW') || (!is2P && k.has('ArrowUp')),
        down: k.has('KeyS') || (!is2P && k.has('ArrowDown')),
        block: k.has('KeyK') || k.has('Space'),
        dash: k.has('ShiftLeft') || k.has('ShiftRight'),
        jab: k.has('KeyJ') || k.has('KeyZ'),
        cross: k.has('KeyU') || k.has('KeyX'),
        heavy: k.has('KeyI') || k.has('KeyE'),
        low: k.has('KeyL') || k.has('KeyV'),
        special: k.has('KeyO') || k.has('KeyQ'),
        throwBtn: k.has('KeyG') || k.has('KeyF'),
      };

      const p2: InputState = {
        left: is2P && k.has('ArrowLeft'),
        right: is2P && k.has('ArrowRight'),
        up: is2P && k.has('ArrowUp'),
        down: is2P && k.has('ArrowDown'),
        block: is2P && (k.has('Enter') || k.has('Numpad0')),
        dash: is2P && k.has('ShiftRight'),
        jab: is2P && (k.has('Comma') || k.has('Numpad1')),
        cross: is2P && (k.has('Period') || k.has('Numpad2')),
        heavy: is2P && (k.has('Slash') || k.has('Numpad3')),
        low: is2P && (k.has('Semicolon') || k.has('Numpad4')),
        special: is2P && (k.has('Quote') || k.has('Numpad5')),
        throwBtn: is2P && (k.has('Backslash') || k.has('Numpad6')),
      };

      return { p1, p2 };
    };

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let elapsed = 0;
    let hudTick = 0;
    const FIXED_DT = 1 / 60;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      accumulator += rawDt;
      elapsed += rawDt;

      while (accumulator >= FIXED_DT) {
        const { p1, p2 } = readInputs();
        engine.step(p1, p2);
        accumulator -= FIXED_DT;
      }

      const inHitstop = engine.hitstopFrames > 0;
      rigsRef.current.p1?.update(engine.p1, rawDt, elapsed, inHitstop);
      rigsRef.current.p2?.update(engine.p2, rawDt, elapsed, inHitstop);

      vfx.update(rawDt, studio.camera);
      studio.update(engine.p1.x, engine.p2.x, rawDt);

      hudTick++;
      if (hudTick % 2 === 0) {
        setHud(engine.getSnapshot());
      }
    };

    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      studio.resize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      studio.dispose();
      if (studio.renderer.domElement.parentNode === container) {
        container.removeChild(studio.renderer.domElement);
      }
    };
  }, [rebuildRig]);

  // Global keyboard handler
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      soundFX.unlock();
      if (
        ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
      ) {
        e.preventDefault();
      }
      keysRef.current.add(e.code);

      if (e.repeat) return;

      if (e.code === 'KeyH') {
        setStudioCleanView((v) => !v);
      } else if (e.code === 'F1') {
        e.preventDefault();
        setShowDebugLog((v) => !v);
      } else if (e.code === 'KeyC') {
        setFreeOrbit((v) => {
          const next = !v;
          if (studioRef.current) studioRef.current.freeOrbit = next;
          return next;
        });
      } else if (e.code === 'KeyM') {
        setMuted((v) => {
          const next = !v;
          soundFX.muted = next;
          return next;
        });
      } else if (e.code === 'KeyT' && engineRef.current?.mode === 'studio') {
        handleDemoStrike();
      } else if (e.code === 'Escape' && engineRef.current?.phase !== 'title') {
        handleReturnTitle();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  });

  const handleP1Change = (arch: FighterArchetype) => {
    setP1Arch(arch);
    if (engineRef.current) {
      engineRef.current.setMatchup(arch, p2Arch);
      rebuildRig(1, arch);
      setHud(engineRef.current.getSnapshot());
    }
  };

  const handleP2Change = (arch: FighterArchetype) => {
    setP2Arch(arch);
    if (engineRef.current) {
      engineRef.current.setMatchup(p1Arch, arch);
      rebuildRig(2, arch);
      setHud(engineRef.current.getSnapshot());
    }
  };

  const handleStart = () => {
    soundFX.unlock();
    if (!engineRef.current) return;
    engineRef.current.startMatch(mode, difficulty, p1Arch, p2Arch);
    studioRef.current?.resetCameraAngle();
    setHud(engineRef.current.getSnapshot());
  };

  const handleRematch = () => {
    soundFX.unlock();
    if (!engineRef.current) return;
    engineRef.current.startMatch(mode, difficulty, p1Arch, p2Arch);
    studioRef.current?.resetCameraAngle();
    setHud(engineRef.current.getSnapshot());
  };

  const handleReturnTitle = () => {
    if (!engineRef.current) return;
    engineRef.current.returnToTitle();
    setStudioCleanView(false);
    setFreeOrbit(false);
    if (studioRef.current) {
      studioRef.current.freeOrbit = false;
      studioRef.current.resetCameraAngle();
    }
    setHud(engineRef.current.getSnapshot());
  };

  const handleDemoStrike = () => {
    const engine = engineRef.current;
    if (!engine) return;
    soundFX.unlock();
    engine.triggerStudioExchange();
  };

  const toggleFreeOrbit = () => {
    setFreeOrbit((v) => {
      const next = !v;
      if (studioRef.current) studioRef.current.freeOrbit = next;
      return next;
    });
  };

  const toggleMute = () => {
    setMuted((v) => {
      const next = !v;
      soundFX.muted = next;
      return next;
    });
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#a9adb6]">
      {/* 3D WebGL Canvas Mount */}
      <div
        ref={containerRef}
        className={`h-full w-full ${freeOrbit ? 'cursor-grab active:cursor-grabbing' : ''}`}
      />

      {/* Subtle studio vignette (matches reference screenshots!) */}
      <div className="vignette pointer-events-none absolute inset-0 z-[2]" />

      {/* Title Screen vs Active Match HUD */}
      {hud?.phase === 'title' ? (
        <TitleOverlay
          mode={mode}
          difficulty={difficulty}
          p1Archetype={p1Arch}
          p2Archetype={p2Arch}
          onChangeMode={setMode}
          onChangeDifficulty={setDifficulty}
          onChangeP1={handleP1Change}
          onChangeP2={handleP2Change}
          onStart={handleStart}
        />
      ) : (
        hud && (
          <GameHUD
            hud={hud}
            studioCleanView={studioCleanView}
            showDebugLog={showDebugLog}
            freeOrbit={freeOrbit}
            muted={muted}
            onToggleCleanView={() => setStudioCleanView((v) => !v)}
            onToggleDebugLog={() => setShowDebugLog((v) => !v)}
            onToggleFreeOrbit={toggleFreeOrbit}
            onToggleMute={toggleMute}
            onRematch={handleRematch}
            onReturnTitle={handleReturnTitle}
            onTriggerDemoStrike={handleDemoStrike}
          />
        )
      )}
    </div>
  );
}
