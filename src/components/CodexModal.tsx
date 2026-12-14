import React, { useState } from 'react';
import {
  BOSS_FIGHT_DURATION,
  ENEMY_CATALOG,
  OVERLORD_PANTHEON,
  getWaveScheduleInfo,
} from '../game/pantheon';
import { BossPreviewCanvas, EnemyPreviewCanvas } from './EnemyAndBossPreview';

export type CodexTabId = 'enemies' | 'overlords';

interface CodexModalProps {
  defeatedOverlords: number[];
  bestWave: number;
  initialTab?: CodexTabId;
  onClose: () => void;
}

const SCHEDULE_PREVIEW_WAVES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] as const;

export const CodexModal: React.FC<CodexModalProps> = ({
  defeatedOverlords,
  bestWave,
  initialTab = 'enemies',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<CodexTabId>(initialTab);
  const defeatedSet = new Set(defeatedOverlords);

  return (
    <div
      data-testid="codex-modal"
      className="animate-overlay-fade fixed inset-0 z-30 flex flex-col items-center justify-center p-2.5 sm:p-5 bg-[#06040e]/84 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="codex-modal-title"
    >
      <div className="animate-modal-enter flex flex-col w-full max-w-[820px] max-h-[94dvh] rounded-2xl border border-fuchsia-950/70 bg-gradient-to-b from-[#170f2b] to-[#0b0717] shadow-[0_24px_80px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden">
        {/* Unified Top Header + Inline Section Tabs */}
        <div className="shrink-0 px-4 py-2.5 border-b border-fuchsia-950/60 bg-[#130c24]/95 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h2
              id="codex-modal-title"
              className="text-base sm:text-lg font-bold text-white tracking-tight"
            >
              Tactical Codex
            </h2>
            <span className="font-mono text-[11px] font-semibold text-rose-300/95 bg-rose-950/40 border border-rose-500/30 rounded-md px-1.5 py-0.5 tabular-nums">
              {defeatedSet.size}/20 Overlords
            </span>
            <span className="hidden md:inline text-xs text-zinc-400 tabular-nums">
              · Best <span className="font-mono text-teal-300 font-semibold">W{bestWave}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="tablist"
              aria-label="Codex sections"
              className="grid grid-cols-2 gap-1 rounded-lg border border-violet-900/50 bg-[#0b0716] p-0.5"
            >
              {(
                [
                  { id: 'enemies', label: 'Enemies & Waves' },
                  { id: 'overlords', label: '20 Overlords' },
                ] as const
              ).map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    data-testid={`codex-tab-${tab.id}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setActiveTab(tab.id);
                    }}
                    className={`min-h-[28px] rounded-md px-2.5 py-1 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'bg-gradient-to-r from-[#9333ea] to-[#db2777] text-white shadow-[0_2px_10px_rgba(217,70,239,0.4)]'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-violet-950/50'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="close-codex-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onClose();
              }}
              aria-label="Close codex"
              className="min-h-[32px] rounded-lg bg-gradient-to-r from-[#9333ea] to-[#db2777] px-3.5 py-1 text-xs font-bold text-white shadow-[0_4px_14px_rgba(217,70,239,0.4)] transition-colors hover:from-[#7e22ce] hover:to-[#be185d] focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer shrink-0"
            >
              Done
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-3.5 sm:px-4 py-3">
          {/* TAB 1: ENEMIES & WAVE ESCALATION */}
          {activeTab === 'enemies' && (
            <div data-testid="codex-panel-enemies" className="flex flex-col gap-6">
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                    Arena Hostiles (6 Named Classes)
                  </h3>
                  <span className="text-[11px] text-zinc-500">
                    Regular enemies pause during 60s Overlord duels
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {ENEMY_CATALOG.map((enemy) => {
                    const seen = bestWave >= enemy.unlockWave;
                    return (
                      <div
                        key={enemy.kind}
                        data-testid={`codex-enemy-${enemy.kind}`}
                        className="flex items-start gap-3.5 rounded-xl border border-violet-900/45 bg-gradient-to-b from-[#1b1233] to-[#110b22] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
                      >
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-violet-900/50 bg-[#0b0716] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                          <EnemyPreviewCanvas kind={enemy.kind} size={52} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h4 className="text-sm font-bold text-white">{enemy.name}</h4>
                            <span
                              className="font-mono text-[11px] font-semibold tabular-nums"
                              style={{ color: enemy.accentHex }}
                            >
                              Wave {enemy.unlockWave}
                              {enemy.unlockWave === 6 ? ' · 1×6' : enemy.unlockWave === 12 ? ' · 2×6' : ''}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-400 mt-0.5">
                            {enemy.shapeSummary}
                            {!seen && (
                              <span className="ml-2 text-zinc-500">· Unlocks W{enemy.unlockWave}</span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed">
                            {enemy.behaviorSummary}
                          </p>
                          <div className="mt-2 rounded-lg border border-teal-500/25 bg-teal-950/20 px-2.5 py-1.5 text-[11px] text-teal-200/95 leading-snug">
                            <span className="font-semibold text-teal-300">Counterplay:</span>{' '}
                            {enemy.counterplayTip}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Wave Escalation Schedule */}
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                    Wave Escalation Schedule
                  </h3>
                  <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                    +3s / normal wave · +6s on 2×6 waves · {BOSS_FIGHT_DURATION}s Overlords
                  </span>
                </div>

                <div className="overflow-x-auto custom-scrollbar rounded-xl border border-violet-900/45 bg-[#0b0716]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-violet-900/50 bg-[#120b23] text-[10px] uppercase tracking-wider text-zinc-400">
                        <th className="py-2.5 px-2.5 sm:px-3 font-semibold">Wave</th>
                        <th className="py-2.5 px-2.5 sm:px-3 font-semibold">Type</th>
                        <th className="py-2.5 px-2.5 sm:px-3 font-semibold text-right">Time</th>
                        <th className="py-2.5 px-2.5 sm:px-3 font-semibold">Pattern</th>
                        <th className="py-2.5 px-2.5 sm:px-3 font-semibold">Escalation / Unlock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-violet-900/30">
                      {SCHEDULE_PREVIEW_WAVES.map((w) => {
                        const info = getWaveScheduleInfo(w);
                        return (
                          <tr
                            key={w}
                            className={
                              info.isBoss
                                ? 'bg-rose-950/22'
                                : w % 2 === 0
                                  ? 'bg-[#110b22]/60 hover:bg-violet-950/35'
                                  : 'hover:bg-violet-950/35'
                            }
                          >
                            <td className="py-2 px-2.5 sm:px-3 font-mono font-bold text-white tabular-nums whitespace-nowrap">
                              W{info.wave}
                            </td>
                            <td
                              className={`py-2 px-2.5 sm:px-3 font-semibold whitespace-nowrap ${
                                info.isBoss
                                  ? 'text-rose-300'
                                  : info.wave === 12
                                    ? 'text-amber-300'
                                    : 'text-teal-300'
                              }`}
                            >
                              {info.isBoss ? 'Overlord' : info.wave === 6 ? '1×6' : info.wave === 12 ? '2×6 Surge' : 'Normal'}
                            </td>
                            <td className="py-2 px-2.5 sm:px-3 font-mono font-semibold text-zinc-200 text-right tabular-nums whitespace-nowrap">
                              {info.duration}s
                            </td>
                            <td
                              className="py-2 px-2.5 sm:px-3 font-semibold whitespace-nowrap"
                              style={{ color: info.pattern.accentHex }}
                            >
                              {info.pattern.name}
                            </td>
                            <td className="py-2 px-2.5 sm:px-3 text-zinc-300">
                              {info.unlockEvent}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: 20 OVERLORDS PANTHEON */}
          {activeTab === 'overlords' && (
            <div data-testid="codex-panel-overlords" className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-900/45 bg-[#0b0716] px-3.5 py-2.5 text-xs text-zinc-300">
                <span>
                  Every 5th wave triggers a pure <strong className="text-white">60s Overlord duel</strong> with zero regular enemy interference.
                </span>
                <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                  Wave 105+ loops 01 → 20 (Overdrive)
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {OVERLORD_PANTHEON.map((boss) => {
                  const defeated = defeatedSet.has(boss.id);
                  return (
                    <div
                      key={boss.id}
                      data-testid={`codex-overlord-${boss.id}`}
                      className={`flex items-start gap-3.5 rounded-xl border p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-colors ${
                        defeated
                          ? 'border-emerald-500/45 bg-gradient-to-b from-emerald-950/20 to-[#110b22]'
                          : 'border-violet-900/45 bg-gradient-to-b from-[#1b1233] to-[#110b22]'
                      }`}
                    >
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-violet-900/50 bg-[#0b0716] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                        <BossPreviewCanvas overlordId={boss.id} size={54} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h4 className="text-sm font-bold text-white truncate">
                            <span className="font-mono text-zinc-400 mr-1.5 tabular-nums">
                              #{String(boss.id).padStart(2, '0')}
                            </span>
                            {boss.name}
                          </h4>
                          <span className="font-mono text-[11px] font-bold text-rose-300 tabular-nums">
                            Wave {boss.wave}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 mt-0.5">
                          <span
                            className="text-xs font-semibold"
                            style={{ color: boss.accentHex }}
                          >
                            {boss.powerName}
                          </span>
                          <span
                            className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${
                              defeated ? 'text-emerald-300' : 'text-zinc-500'
                            }`}
                          >
                            {defeated ? 'Defeated' : 'Undefeated'}
                          </span>
                        </div>

                        <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed">
                          {boss.patternSummary}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
