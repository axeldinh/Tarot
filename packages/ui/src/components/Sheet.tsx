import { useEffect, useRef, type JSX, type ReactNode } from 'react';
import { useI18n } from '../i18n/index.ts';
import { BACK_LEVEL, useBackHandler } from '../state/back.ts';

export interface SheetProps {
  title: string;
  onClose(): void;
  children: ReactNode;
}

/**
 * A panel that slides up over the table. Escape closes it, a tap outside
 * closes it, and focus moves into it when it opens so a keyboard or a screen
 * reader lands on what was just opened rather than on the table behind it.
 */
export function Sheet({ title, onClose, children }: SheetProps): JSX.Element {
  const { t } = useI18n();
  const inner = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useBackHandler(onClose, BACK_LEVEL.sheet);

  useEffect(() => {
    // Put focus back where it was when the sheet goes, so a keyboard user is
    // not dropped at the top of the page after closing the menu.
    const opener = document.activeElement as HTMLElement | null;
    inner.current?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="sheet-inner" ref={inner} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
        <div className="stack" style={{ marginTop: 16 }}>
          <button type="button" onClick={onClose}>
            {t.table.close}
          </button>
        </div>
      </div>
    </div>
  );
}
