import React from 'react';
import { AiDifficulty, FighterArchetype, GameMode } from '../types/fighting';
import { FIGHTER_PROFILES } from '../engine/moves';
import { Swords, Users, Eye, Sparkles } from 'lucide-react';

interface TitleOverlayProps {
  mode: GameMode;
  difficulty: AiDifficulty;
  p1Archetype: FighterArchetype;
  p2Archetype: FighterArchetype;
  onChangeMode: (m: GameMode) => void;
  onChangeDifficulty: (d: AiDifficulty) => void;
  onChangeP1: (a: FighterArchetype) => void;
  onChangeP2: (a: FighterArchetype) => void;
  onStart: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  mode,
  difficulty,
  p1Archetype,
  p2Archetype,
  onChangeMode,
  onChangeDifficulty,
  onChangeP1,
  onChangeP2,
  onStart,
}) => {
  const archetypes: FighterArchetype[] = ['baron', 'kai'];

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-5 sm:p-8">
      <div className="fade-up flex flex-col items-center pt-2 text-center">
        <div className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-[#17171c]/20 bg-[#e7e8ec]/75 px-3 py-0.5 text-[11px] font-semibold tracking-[0.2em] text-[#17171c] backdrop-blur-sm">
          <Sparkles className="h-3 w-3 text-[#d99b1e]" />
          MONOCHROME CLAY CEL ENGINE
        </div>
        <h1 className="font-display text-5xl tracking-wider text-[#f3f4f7] text-stroke-ink sm:text-7xl">
          SMOOTH FIGHTING
        </h1>
        <p className="font-mono2 mt-1 text-xs font-medium tracking-widest text-[#23252c]/80">
          3D PROCEDURAL STUDIO BRAWLER // STEPPED CEL SHADING & HITSTOP
        </p>
      </div>

      <div className="pointer-events-auto fade-up mx-auto w-full max-w-4xl rounded-2xl border border-[#17171c]/25 bg-[#17171c]/82 p-4 text-[#f0f1f5] shadow-2xl backdrop-blur-md sm:p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <div className="font-mono2 text-[10px] font-semibold tracking-widest text-zinc-400">
              MODE
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onChangeMode('vs_ai')}
                className={`title-btn flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-semibold ${
                  mode === 'vs_ai'
                    ? 'border-[#ffd04f] bg-[#ffd04f] text-[#17171c]'
                    : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
                }`}
              >
                <Swords className="h-3.5 w-3.5" />
                <span>VS CPU</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('local_2p')}
                className={`title-btn flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-semibold ${
                  mode === 'local_2p'
                    ? 'border-[#ffd04f] bg-[#ffd04f] text-[#17171c]'
                    : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>2P LOCAL</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('studio')}
                className={`title-btn flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-semibold ${
                  mode === 'studio'
                    ? 'border-[#ffd04f] bg-[#ffd04f] text-[#17171c]'
                    : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>STUDIO</span>
              </button>
            </div>
            {mode === 'vs_ai' && (
              <div className="flex gap-1 pt-1">
                {(['novice', 'sparring', 'master'] as AiDifficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onChangeDifficulty(d)}
                    className={`font-mono2 flex-1 rounded px-1.5 py-1 text-[10px] font-semibold uppercase transition ${
                      difficulty === d
                        ? 'bg-white text-[#17171c]'
                        : 'bg-white/8 text-zinc-300 hover:bg-white/15'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="font-mono2 text-[10px] font-semibold tracking-widest text-zinc-400">
              FIGHTERS (LEFT / RIGHT)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-white/10 bg-white/5 p-2">
                <div className="font-mono2 mb-1 text-[9px] text-zinc-400">PLAYER 1 (LEFT)</div>
                <div className="flex gap-1">
                  {archetypes.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => onChangeP1(a)}
                      className={`flex-1 rounded py-1 text-[11px] font-bold transition ${
                        p1Archetype === a
                          ? 'bg-white text-[#17171c]' 
                          : 'bg-white/5 text-zinc-300 hover:bg-white/15'
                      }`}
                    >
                      {FIGHTER_PROFILES[a].name}
                    </button>
                  ))}
                </div>
                <div className="mt-1 text-[10px] text-zinc-400">
                  {FIGHTER_PROFILES[p1Archetype].title}
                </div>
              </div>

              <div className="rounded-lg border border-white/10 bg-white/5 p-2">
                <div className="font-mono2 mb-1 text-[9px] text-zinc-400">
                  {mode === 'local_2p' ? 'PLAYER 2' : mode === 'studio' ? 'DUMMY' : 'CPU'} (RIGHT)
                </div>
                <div className="flex gap-1">
                  {archetypes.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => onChangeP2(a)}
                      className={`flex-1 rounded py-1 text-[11px] font-bold transition ${
                        p2Archetype === a
                          ? 'bg-white text-[#17171c]'
                          : 'bg-white/5 text-zinc-300 hover:bg-white/15'
                      }`}
                    >
                      {FIGHTER_PROFILES[a].name}
                    </button>
                  ))}
                </div>
                <div className="mt-1 text-[10px] text-zinc-400">
                  {FIGHTER_PROFILES[p2Archetype].title}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-2">
            <div className="font-mono2 space-y-0.5 text-[10px] text-zinc-300">
              <div>
                <span className="text-[#ffd04f]">MOVE:</span> A/D · W Jump · S Duck · Shift Dash
              </div>
              <div>
                <span className="text-[#ffd04f]">STRIKE:</span> J Jab · U Cross · I Hook · L Low
              </div>
              <div>
                <span className="text-[#ffd04f]">ARTS:</span> O Special · K/Space Guard · G Throw
              </div>
            </div>
            <button
              type="button"
              onClick={onStart}
              className="title-btn font-display w-full rounded-xl bg-[#ffd04f] py-3 text-2xl tracking-wider text-[#17171c] shadow-lg shadow-black/30 hover:bg-[#ffe07a]"
            >
              {mode === 'studio' ? 'ENTER STUDIO' : 'FIGHT!'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
