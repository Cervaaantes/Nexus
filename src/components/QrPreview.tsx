import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export const QrPreview: React.FC<{ value: string; alt: string }> = ({ value, alt }) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    if (!value) {
      setDataUrl('');
      return;
    }
    QRCode.toDataURL(value, { width: 220, margin: 1 })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value]);

  if (!dataUrl) {
    return (
      <div className="flex h-44 w-44 items-center justify-center rounded-2xl bg-slate-800 text-xs text-slate-400">
        Generando QR...
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={alt}
      className="h-44 w-44 rounded-xl bg-white object-contain p-1"
    />
  );
};
