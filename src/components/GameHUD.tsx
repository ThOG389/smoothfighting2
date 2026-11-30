import React from 'react';
import { HudSnapshot } from '../types/fighting';
import {
  Camera,
  Eye,
  EyeOff,
  Home,
  RotateCcw,
  Terminal,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface GameHUDProps {
  hud: HudSnapshot;
  studioCleanView: boolean;
  showDebugLog: boolean;
  freeOrbit: boolean;
  muted: boolean;
  onToggleCleanView: () => void;
  onToggleDebugLog: () => void;
  onToggleFreeOrbit: () => void;
  onToggleMute: () => void;
  onRematch: () => void;
  onReturnTitle: () => void;
  onTriggerDemoStrike: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  studioCleanView,
  showDebugLog,
  freeOrbit,
  muted,
  onToggleCleanView,
  onToggleDebugLog,
  onToggleFreeOrbit,
  onToggleMute,
  onRematch,
  onReturnTitle,
  onTriggerDemoStrike,
}) => {
  const p1Pct = Math.max(0, Math.min(100, (hud.p1.hp / hud.p1.maxHp) * 100));
  const p2Pct = Math.max(0, Math.min(100, (hud.p2.hp / hud.p2.maxHp) * 100));
  const p1GuardPct = Math.max(0, Math.min(100, (hud.p1.guard / hud.p1.maxGuard) * 100));
  const p2GuardPct = Math.max(0, Math.min(100, (hud.p2.guard / hud.p2.maxGuard) * 100));

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {showDebugLog && (
        <div
          className={`pointer-events-none fixed left-3 z-30 max-w-md space-y-0.5 text-[10px] leading-tight transition-all sm:left-4 sm:text-[11px] ${
            studioCleanView ? 'top-2.5' : 'top-[76px] sm:top-[84px]'
          }`}
        >
          {hud.debugLogs.map((entry) => (
            <div
              key={entry.id}
              className="ue-debug-text truncate font-medium tracking-tight opacity-90"
            >
              {entry.text}
            </div>
          ))}
        </div>
      )}

      {!studioCleanView ? (
        <div className="mx-auto flex w-full max-w-5xl items-start gap-2 sm:gap-4">
          <div className="flex-1">
            <div className="mb-1 flex items-end justify-between px-0.5">
              <div className="flex items-center gap-2">
                <span className="font-display text-lg tracking-wider text-[#17171c] sm:text-xl">
                  {hud.p1.name}
                </span>
                <div className="flex gap-1">
                  {[0, 1].map((idx) => (
                    <span
                      key={idx}
                      className={`h-2.5 w-2.5 rounded-full border border-[#17171c] ${
                        hud.p1.roundsWon > idx ? 'bg-[#ffd04f]' : 'bg-white/40'
                      }`}
                    />
                  ))}
                </div>
              </div>
              {hud.p1.combo > 1 && (
                <span className="font-display animate-bounce text-sm tracking-wider text-[#d98c12] sm:text-base">
                  {hud.p1.combo} HIT COMBO!
                </span>
              )}
            </div>

            <div className="relative h-5 w-full overflow-hidden rounded border-2 border-[#17171c] bg-[#2a2c34]/85 shadow-md sm:h-6">
              <div
                className="hp-ghost absolute inset-y-0 right-0 bg-[#ffd04f]"
                style={{ width: `${p1Pct}%` }}
              />
              <div
                className="hp-fill absolute inset-y-0 right-0 bg-gradient-to-b from-[#f7f8fa] to-[#cfd2da]"
                style={{ width: `${p1Pct}%` }}
              />
            </div>

            <div className="mt-1 ml-auto h-1.5 w-3/4 overflow-hidden rounded-full border border-[#17171c]/50 bg-[#2a2c34]/60">
              <div
                className="h-full bg-[#36c5f4] transition-all duration-150"
                style={{ width: `${p1GuardPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-col items-center">
            <div className="flex h-12 w-14 items-center justify-center rounded-xl border-2 border-[#17171c] bg-[#17171c] text-[#f4f5f8] shadow-lg sm:h-14 sm:w-16">
              <span className="font-display text-2xl tracking-wider sm:text-3xl">
                {hud.mode === 'studio' ? '∞' : hud.timerSeconds}
              </span>
            </div>
            <span className="font-mono2 mt-1 text-[9px] font-bold tracking-widest text-[#17171c]/80">
              {hud.mode === 'studio' ? 'STUDIO' : `RND ${hud.roundNumber}`}
            </span>
          </div>

          <div className="flex-1">
            <div className="mb-1 flex items-end justify-between px-0.5">
              {hud.p2.combo > 1 ? (
                <span className="font-display animate-bounce text-sm tracking-wider text-[#d98c12] sm:text-base">
                  {hud.p2.combo} HIT COMBO!
                </span>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  {[0, 1].map((idx) => (
                    <span
                      key={idx}
                      className={`h-2.5 w-2.5 rounded-full border border-[#17171c] ${
                        hud.p2.roundsWon > idx ? 'bg-[#ffd04f]' : 'bg-white/40'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-display text-lg tracking-wider text-[#17171c] sm:text-xl">
                  {hud.p2.name}
                </span>
              </div>
            </div>

            <div className="relative h-5 w-full overflow-hidden rounded border-2 border-[#17171c] bg-[#2a2c34]/85 shadow-md sm:h-6">
              <div
                className="hp-ghost absolute inset-y-0 left-0 bg-[#ffd04f]"
                style={{ width: `${p2Pct}%` }}
              />
              <div
                className="hp-fill absolute inset-y-0 left-0 bg-gradient-to-b from-[#f7f8fa] to-[#cfd2da]"
                style={{ width: `${p2Pct}%` }}
              />
            </div>

            <div className="mt-1 mr-auto h-1.5 w-3/4 overflow-hidden rounded-full border border-[#17171c]/50 bg-[#2a2c34]/60">
              <div
                className="h-full bg-[#36c5f4] transition-all duration-150"
                style={{ width: `${p2GuardPct}%` }}
              />
            </div>
          </div>
        </div>
      ) : (
        <div />
      )}

      {hud.bannerText && !studioCleanView && (
        <div className="pointer-events-none flex flex-col items-center justify-center text-center">
          <div
            key={hud.bannerText}
            className="banner-slam font-display text-6xl tracking-wider text-[#f4f5f8] text-stroke-ink sm:text-8xl"
          >
            {hud.bannerText}
          </div>
          {hud.bannerSubtext && (
            <div className="font-mono2 mt-2 rounded-full bg-[#17171c]/85 px-4 py-1 text-xs font-semibold tracking-widest text-[#ffd04f]">
              {hud.bannerSubtext}
            </div>
          )}

          {hud.phase === 'match_over' && (
            <div className="pointer-events-auto mt-6 flex gap-3">
              <button
                type="button"
                onClick={onRematch}
                className="title-btn font-display flex items-center gap-2 rounded-xl bg-[#ffd04f] px-6 py-2.5 text-xl tracking-wider text-[#17171c] shadow-xl"
              >
                <RotateCcw className="h-5 w-5" />
                REMATCH
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="title-btn font-display flex items-center gap-2 rounded-xl border border-white/20 bg-[#17171c]/90 px-6 py-2.5 text-xl tracking-wider text-white shadow-xl"
              >
                <Home className="h-5 w-5" />
                MENU
              </button>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-2">
        {!studioCleanView ? (
          <div className="hud-pill hidden rounded-xl px-3 py-1.5 text-[10px] text-zinc-200 md:block">
            <span className="font-mono2 font-semibold text-[#ffd04f]">P1:</span>{' '}
            <span className="font-mono2">
              A/D Move · W Jump · S Crouch · Shift Dash · J Jab · U Cross · I Hook · L Low · O Special · K/Space Guard · G Throw
            </span>
            {hud.mode === 'local_2p' && (
              <span className="font-mono2 ml-2 text-[#36c5f4]">
                | P2: Arrows + Num1/2/3/4/5/0
              </span>
            )}
          </div>
        ) : (
          <div className="font-mono2 text-[10px] font-medium text-[#2c303a]/70">
            STUDIO CLEAN VIEW · PRESS [H] TO RESTORE HUD
          </div>
        )}

        <div className="pointer-events-auto ml-auto flex flex-wrap items-center gap-1.5">
          {hud.mode === 'studio' && !studioCleanView && (
            <button
              type="button"
              onClick={onTriggerDemoStrike}
              className="hud-pill title-btn font-mono2 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#ffd04f] hover:bg-[#17171c]"
              title="Trigger cinematic counter hit preview"
            >
              TEST HIT VFX [T]
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFreeOrbit}
            className={`hud-pill title-btn font-mono2 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
              freeOrbit ? 'border-[#ffd04f] text-[#ffd04f]' : 'text-zinc-200'
            }`}
            title="Toggle Free 3D Orbit Camera [C]"
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{freeOrbit ? 'ORBIT ON' : 'ORBIT [C]'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDebugLog}
            className={`hud-pill title-btn font-mono2 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
              showDebugLog ? 'text-[#36c5f4]' : 'text-zinc-400'
            }`}
            title="Toggle Unreal Cyan Debug Log [F1]"
          >
            <Terminal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">LOG</span>
          </button>

          <button
            type="button"
            onClick={onToggleCleanView}
            className={`hud-pill title-btn font-mono2 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
              studioCleanView ? 'border-[#ffd04f] text-[#ffd04f]' : 'text-zinc-200'
            }`}
            title="Toggle Pure Studio Screenshot View [H]"
          >
            {studioCleanView ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{studioCleanView ? 'SHOW HUD [H]' : 'STUDIO VIEW [H]'}</span>
          </button>

          {!studioCleanView && (
            <>
              <button
                type="button"
                onClick={onToggleMute}
                className="hud-pill title-btn rounded-lg p-1.5 text-zinc-200"
                title="Mute / Unmute SFX [M]"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="hud-pill title-btn rounded-lg p-1.5 text-zinc-200"
                title="Return to Title Menu [Esc]"
              >
                <Home className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
