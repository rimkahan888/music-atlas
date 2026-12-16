import { Compass, Moon, Search, Sun, X } from 'lucide-react';
import { useAtlas } from '../state/AtlasContext.tsx';
import type { Mood } from '../types/music.ts';

type Chip = { label: string; kind: 'all' } | { label: string; kind: 'mood'; mood: Mood } | { label: string; kind: 'light' };

const DARK_CHIPS: Chip[] = [
  { label: 'All', kind: 'all' },
  { label: 'Sunny', kind: 'mood', mood: 'sunny' },
  { label: 'Jazzy', kind: 'mood', mood: 'jazzy' },
  { label: 'Late Night', kind: 'mood', mood: 'late-night' },
  { label: 'Instrumental', kind: 'mood', mood: 'instrumental' },
];
const LIGHT_CHIPS: Chip[] = [
  { label: 'Light', kind: 'light' },
  { label: 'Sunny', kind: 'mood', mood: 'sunny' },
  { label: 'Jazzy', kind: 'mood', mood: 'jazzy' },
  { label: 'Groove', kind: 'mood', mood: 'upbeat' },
];

export function VinylLogo({ size = 52 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 52 52" aria-hidden>
      <circle cx="26" cy="26" r="24.5" fill="#1a1d24" stroke="#c99a5b" strokeWidth="1.4" />
      {[20, 16.5, 13].map((r) => (
        <circle key={r} cx="26" cy="26" r={r} fill="none" stroke="#3a3328" strokeWidth="1" />
      ))}
      <circle cx="26" cy="26" r="9" fill="#c9924f" />
      <circle cx="26" cy="26" r="2.2" fill="#1a1d24" />
      <path d="M26 1.5 v4 M26 46.5 v4 M1.5 26 h4 M46.5 26 h4" stroke="#c99a5b" strokeWidth="1.2" />
    </svg>
  );
}

function useChips() {
  const { filters, setFilters } = useAtlas();
  const isActive = (c: Chip) =>
    c.kind === 'all'
      ? filters.moods.length === 0 && filters.lightness[0] === 1
      : c.kind === 'light'
        ? filters.lightness[0] >= 4
        : filters.moods.includes(c.mood);
  const toggle = (c: Chip) => {
    if (c.kind === 'all') return setFilters({ moods: [], lightness: [1, 5] });
    if (c.kind === 'light') return setFilters({ lightness: filters.lightness[0] >= 4 ? [1, 5] : [4, 5] });
    setFilters({ moods: filters.moods.includes(c.mood) ? filters.moods.filter((m) => m !== c.mood) : [...filters.moods, c.mood] });
  };
  return { isActive, toggle };
}

function SearchField({ light }: { light: boolean }) {
  const { filters, setFilters } = useAtlas();
  return (
    <label className="relative flex min-w-0 flex-1 items-center">
      <Search size={light ? 21 : 20} className="pointer-events-none absolute left-4 text-ink-2" strokeWidth={1.7} />
      <input
        type="search"
        value={filters.query}
        onChange={(e) => setFilters({ query: e.target.value })}
        placeholder={light ? 'Search artists, vibes...' : 'Search artists, moods, eras...'}
        aria-label="Search artists, genres and moods"
        className="h-full w-full bg-transparent pl-[46px] pr-9 outline-none placeholder:text-ink-2 [&::-webkit-search-cancel-button]:hidden"
        style={{ fontSize: light ? 18 : 17, color: 'var(--text)' }}
      />
      {filters.query && (
        <button onClick={() => setFilters({ query: '' })} aria-label="Clear search" className="absolute right-2 grid h-7 w-7 place-items-center rounded-full text-ink-2 hover:text-ink">
          <X size={15} />
        </button>
      )}
    </label>
  );
}

export function TopBar({ onDetour, compact, tiny = false, phone = false }: { onDetour: () => void; compact: boolean; tiny?: boolean; phone?: boolean }) {
  const { theme, setTheme } = useAtlas();
  const light = theme === 'light';
  const chips = useChips();

  if (!light) {
    return (
      <header className={`absolute inset-x-0 top-0 z-30 flex items-center ${phone ? 'h-[64px]' : 'h-[96px]'} ${tiny ? 'gap-2.5 px-3' : 'gap-6 px-[28px]'}`} aria-label="Music Atlas toolbar" style={phone ? { background: 'var(--bg)', borderBottom: '1px solid var(--border)' } : undefined}>
        <a href="#" className="flex shrink-0 items-center gap-3.5" aria-label="Music Atlas home" onClick={(e) => e.preventDefault()}>
          <VinylLogo size={phone ? 40 : 52} />
          {!compact && (
            <span className="font-display text-[34px] leading-none tracking-[-0.01em]" style={{ fontWeight: 600, fontVariationSettings: '"opsz" 96' }}>
              Music Atlas
            </span>
          )}
        </a>
        <div className={`flex h-[44px] max-w-[358px] flex-1 items-center rounded-[10px] ${tiny ? 'min-w-0' : 'ml-[34px] min-w-[180px]'}`} style={{ border: '1px solid #343c4c', background: 'rgba(255,255,255,.015)' }}>
          <SearchField light={false} />
        </div>
        {!compact && (
          <nav className="flex items-center gap-2" aria-label="Mood filters">
            {DARK_CHIPS.map((c) => {
              const on = chips.isActive(c);
              return (
                <button
                  key={c.label}
                  onClick={() => chips.toggle(c)}
                  aria-pressed={on}
                  className="h-[33px] rounded-full px-3.5 text-[15px] transition-colors"
                  style={{ border: `1px solid ${on ? '#434b5c' : '#2f3646'}`, background: on ? '#353c4b' : 'transparent', color: on ? 'var(--text)' : '#c9cfdb' }}
                >
                  {c.label}
                </button>
              );
            })}
          </nav>
        )}
        <div className="ml-auto flex items-center gap-3.5">
          <button
            onClick={onDetour}
            className={`h-[44px] shrink-0 rounded-[9px] transition-transform active:scale-[.98] ${tiny ? 'px-3 text-[15px]' : 'px-[18px] text-[17px]'}`}
            style={{ background: '#e7b16c', color: '#1d1508', fontWeight: 600, boxShadow: '0 0 0 1px rgba(255,220,170,.25) inset, 0 6px 20px rgba(224,164,88,.18)' }}
          >
            {tiny ? 'Detour' : 'Take a Detour'}
          </button>
          {phone && (
            <button aria-label="Switch to light theme" title="Light theme" onClick={() => setTheme('light')} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-2" style={{ border: '1px solid #2a3140' }}>
              <Sun size={16} />
            </button>
          )}
          <div className="hidden h-[38px] md:flex items-center gap-0.5 rounded-full p-[3px]" style={{ background: '#1f2430', border: '1px solid #2a3140' }} role="group" aria-label="Theme">
            <button aria-label="Dark theme" title="Dark theme (current)" aria-pressed className="grid h-8 w-8 place-items-center rounded-full" style={{ background: '#353c4b', color: 'var(--text)' }}>
              <Moon size={16} fill="currentColor" />
            </button>
            <button aria-label="Light theme" title="Light theme" aria-pressed={false} onClick={() => setTheme('light')} className="grid h-8 w-8 place-items-center rounded-full text-ink-2 hover:text-ink">
              <Sun size={16} />
            </button>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className={`absolute z-30 ${phone ? 'inset-x-[8px] top-[6px]' : 'inset-x-[16px] top-[14px]'}`} aria-label="Music Atlas toolbar">
      <div
        className={`flex items-center rounded-full ${phone ? 'h-[52px] pl-[6px] pr-[6px]' : 'h-[76px] pl-[14px] pr-[10px]'} ${tiny ? 'gap-2' : 'gap-5'}`}
        style={{ background: 'var(--panel)', border: '1px solid #e2e8e3', boxShadow: '0 10px 30px rgba(26,43,35,.08), 0 1px 3px rgba(26,43,35,.05)' }}
      >
        <a href="#" className="flex shrink-0 items-center gap-3" aria-label="Music Atlas home" onClick={(e) => e.preventDefault()}>
          <span className={`grid place-items-center rounded-full ${phone ? 'h-[40px] w-[40px]' : 'h-[52px] w-[52px]'}`} style={{ border: '2.5px solid var(--accent)', color: 'var(--accent)' }}>
            <Compass size={phone ? 22 : 30} strokeWidth={1.8} />
          </span>
          {!compact && (
            <span className="font-display text-[36px] leading-none tracking-[-0.02em]" style={{ fontWeight: 400 }}>
              Music Atlas
            </span>
          )}
        </a>
        <div
          className={`ml-auto flex min-w-0 flex-1 items-center gap-2 rounded-full pr-2.5 ${phone ? 'h-[40px]' : 'h-[54px]'}`}
          style={{ maxWidth: 656, background: '#f6f8f6', border: '1px solid #dfe6e0', boxShadow: 'inset 0 1px 2px rgba(26,43,35,.04)' }}
        >
          <SearchField light />
          {!compact && (
            <>
              <span aria-hidden className="h-7 w-px" style={{ background: '#d9e1da' }} />
              <nav className="flex shrink-0 items-center gap-2 pl-2" aria-label="Mood filters">
                {LIGHT_CHIPS.map((c) => {
                  const on = chips.isActive(c);
                  return (
                    <button
                      key={c.label}
                      onClick={() => chips.toggle(c)}
                      aria-pressed={on}
                      className="h-[34px] rounded-full px-[13px] text-[16px] transition-colors"
                      style={{ background: on ? 'var(--accent)' : '#e3eae4', color: on ? '#fafbfa' : 'var(--text)' }}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </nav>
            </>
          )}
        </div>
        <button
          onClick={onDetour}
          className={`ml-auto ${phone ? 'h-[40px]' : 'h-[54px]'} shrink-0 rounded-full transition-transform active:scale-[.98] ${tiny ? 'px-4 text-[16px]' : 'px-[26px] text-[18px]'}`}
          style={{ background: 'var(--accent)', color: '#fafbfa', fontWeight: 400, boxShadow: '0 6px 16px rgba(30,107,82,.25)' }}
        >
          {tiny ? 'Detour' : 'Take a Detour'}
        </button>
        {phone && (
          <button aria-label="Switch to dark theme" title="Dark theme" onClick={() => setTheme('dark')} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-2" style={{ border: '1px solid #dfe6e0' }}>
            <Moon size={16} />
          </button>
        )}
      </div>
    </header>
  );
}
