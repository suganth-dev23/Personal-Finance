import React, { useMemo } from 'react';
import { ExternalLink, Smartphone } from 'lucide-react';
import { buildUpiDeepLink } from '../../utils/upiHelpers';
import { generateQRMatrix } from '../../utils/qrCode';

interface UpiQrCardProps {
  upiId?: string;
  name: string;
  amount: number;
  note?: string;
}

export const UpiQrCard: React.FC<UpiQrCardProps> = ({
  upiId,
  name,
  amount,
  note = 'DhanVeda Settlement',
}) => {
  const upiLink = useMemo(
    () => (upiId ? buildUpiDeepLink({ upiId, name, amount, note }) : null),
    [upiId, name, amount, note]
  );

  const qrMatrix = useMemo(() => (upiLink ? generateQRMatrix(upiLink) : null), [upiLink]);

  if (!upiLink) return null;

  const size = qrMatrix ? qrMatrix.length : 0;
  const quiet = 4;
  const viewSize = size + quiet * 2;

  return (
    <div className="p-4 rounded-xl bg-sunken border border-line flex flex-col sm:flex-row items-center gap-4">
      {qrMatrix && (
        <div
          className="p-2 bg-white rounded-xl border border-line shrink-0"
          aria-label={`UPI QR Code for ${name}`}
        >
          <svg
            width={116}
            height={116}
            viewBox={`0 0 ${viewSize} ${viewSize}`}
            shapeRendering="crispEdges"
            role="img"
            aria-label={`Scan to pay ${upiId}`}
          >
            <rect width={viewSize} height={viewSize} fill="#FFFFFF" />
            {qrMatrix.map((row, r) =>
              row.map((dark, c) =>
                dark ? (
                  <rect
                    key={`${r}-${c}`}
                    x={c + quiet}
                    y={r + quiet}
                    width={1}
                    height={1}
                    fill="#111827"
                  />
                ) : null
              )
            )}
          </svg>
        </div>
      )}

      <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
        <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-bold text-ink-1">
          <Smartphone className="w-3.5 h-3.5 text-primary" />
          <span>Pay via UPI</span>
        </div>
        <p className="text-xs text-ink-3 break-all">
          Scan QR on mobile or tap below to pay <span className="font-semibold text-ink-1">{upiId}</span>
        </p>
        <a
          href={upiLink}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:opacity-95 text-on-primary text-xs font-bold shadow-xs transition-colors"
        >
          <span>Open UPI App</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
};
