import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useAtlas } from '../state/AtlasContext.tsx';

const KEYS: [string, string][] = [
  ['Space', 'Play or pause'],
  ['→', 'Next stop on the route (or next track)'],
  ['←', 'Previous stop (or restart the track)'],
  ['/', 'Search artists, moods and eras'],
  ['?', 'Show or hide this sheet'],
  ['Esc', 'Close the artist card, then the side panel'],
];

/** Keyboard help (B5). Sits above the video surface so nothing shows through. */
export function HelpSheet({ onClose }: { onClose: () => void }) {
  const { theme } = useAtlas();
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => closeRef.current?.focus(), []);
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal aria-label="Keyboard shortcuts" className="rise w-[min(420px,100%)] p-6" style={{ background: 'var(--panel)', borderRadius: theme === 'light' ? 24 : 14, border: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[24px]">Keyboard shortcuts</h2>
          <button ref={closeRef} onClick={onClose} aria-label="Close" title="Close" className="grid h-8 w-8 place-items-center rounded-full text-ink-2 hover:text-ink"><X size={16} /></button>
        </div>
        <dl className="mt-4 flex flex-col gap-2">
          {KEYS.map(([k, d]) => (
            <div key={k} className="flex items-center gap-4">
              <dt className="w-16 shrink-0"><kbd className="inline-block min-w-8 rounded-md px-2 py-0.5 text-center font-mono text-[13px]" style={{ background: 'var(--chip)', border: '1px solid var(--border)' }}>{k}</kbd></dt>
              <dd className="text-[14px]">{d}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[12.5px] text-ink-2">Shortcuts pause while you type in a field or use a slider.</p>
      </div>
    </div>
  );
}
