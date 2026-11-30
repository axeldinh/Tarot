import { useMemo, type JSX } from 'react';
import qrcode from 'qrcode-generator';
import { useI18n } from '../i18n/index.ts';

/** Quiet zone, in modules. The QR spec asks for four. */
const QUIET = 4;

/**
 * The dark modules of a QR code for `text`, as the `d` of one SVG path, and the
 * side length in modules (quiet zone included). Made entirely in the browser: no
 * request goes anywhere, so it works in aeroplane mode like everything else.
 */
export function qrPath(text: string): { d: string; size: number } {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const count = qr.getModuleCount();
  let d = '';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) d += `M${col + QUIET} ${row + QUIET}h1v1h-1z`;
    }
  }
  return { d, size: count + QUIET * 2 };
}

export interface InviteQrProps {
  link: string;
}

/**
 * A scannable copy of the invite link, for a friend standing next to you. It is
 * always dark-on-white whatever the theme: scanners need the contrast.
 */
export function InviteQr({ link }: InviteQrProps): JSX.Element {
  const { t } = useI18n();
  const { d, size } = useMemo(() => qrPath(link), [link]);
  return (
    <figure className="invite-qr">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={t.social.qrLabel}
        shapeRendering="crispEdges"
        data-testid="invite-qr"
      >
        <rect width={size} height={size} fill="#fff" />
        <path d={d} fill="#000" />
      </svg>
      <figcaption className="muted">{t.social.qrCaption}</figcaption>
    </figure>
  );
}
