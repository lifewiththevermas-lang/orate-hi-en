import React, { useMemo, useState } from 'react';
import { CheckCircle2, Grid3X3, RotateCcw } from 'lucide-react';
import type { VaultItem } from '../types';

interface MiniCrosswordCardProps {
  vaultItems: VaultItem[];
  showHindi: boolean;
}

export const MiniCrosswordCard: React.FC<MiniCrosswordCardProps> = ({
  vaultItems,
  showHindi,
}) => {
  // Reuse up to 3 single-word saved Vault items (3..11 letters)
  const words = useMemo(() => {
    const clean = vaultItems
      .filter((v) => /^[a-zA-Z]{3,11}$/.test(v.text.trim()))
      .slice(0, 3);
    return clean;
  }, [vaultItems]);

  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);

  if (words.length === 0) return null;

  const allSolved = words.every(
    (w) => (inputs[w.id] ?? '').trim().toLowerCase() === w.text.toLowerCase()
  );

  return (
    <section className="space-y-2.5 rounded-2xl border border-amber-500/25 bg-[#111827] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Grid3X3 className="h-4 w-4 text-amber-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">
            Vault Mini-Crossword ({words.length} words)
          </h3>
        </div>
        <button
          type="button"
          onClick={() => {
            setInputs({});
            setChecked(false);
          }}
          aria-label="Reset Mini-Crossword"
          className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>

      <div className="space-y-2.5">
        {words.map((item, idx) => {
          const target = item.text.toLowerCase();
          const val = (inputs[item.id] ?? '').toLowerCase();
          const isMatch = val.trim() === target;

          return (
            <div
              key={item.id}
              className="space-y-1.5 rounded-xl border border-white/10 bg-slate-950/65 p-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-slate-200">
                  {idx + 1} Across ({target.length} letters):{' '}
                  <span className="text-amber-200">
                    {showHindi && item.hindiHint ? item.hindiHint : item.note || 'From your Vault'}
                  </span>
                </span>
                {checked && isMatch && (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-teal-400" />
                )}
              </div>

              {/* Letter Box Preview Grid */}
              <div className="flex flex-wrap gap-1">
                {target.split('').map((ch, ci) => {
                  const typed = val[ci] ?? '';
                  const firstHint = ci === 0 ? ch.toUpperCase() : '';
                  const cellColor =
                    checked && typed
                      ? typed === ch
                        ? 'border-teal-400 bg-teal-500/20 text-teal-200'
                        : 'border-rose-400 bg-rose-500/20 text-rose-200'
                      : 'border-white/15 bg-[#111827] text-slate-100';
                  return (
                    <span
                      key={ci}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-md border font-mono text-xs font-bold uppercase ${cellColor}`}
                    >
                      {typed ? typed.toUpperCase() : firstHint ? (
                        <span className="opacity-35">{firstHint}</span>
                      ) : (
                        ''
                      )}
                    </span>
                  );
                })}
              </div>

              <input
                type="text"
                maxLength={target.length}
                value={inputs[item.id] ?? ''}
                onChange={(e) => {
                  setChecked(false);
                  setInputs((prev) => ({ ...prev, [item.id]: e.target.value }));
                }}
                placeholder={`Type ${target.length}-letter word…`}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className="min-h-[42px] w-full rounded-lg border border-white/10 bg-[#111827] px-3 text-base text-slate-100 focus:border-teal-400 focus:outline-none"
              />
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => setChecked(true)}
        className="min-h-[44px] w-full rounded-xl border border-amber-500/40 bg-amber-500/15 text-xs font-bold text-amber-200 hover:bg-amber-500/25 active:scale-[0.98]"
      >
        {checked && allSolved ? 'All Vault Words Solved!' : 'Check Mini-Crossword'}
      </button>
    </section>
  );
};
