import { useEffect, useRef } from 'react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';

interface InviteQRCodeProps {
  code: string;
  inviteUrl: string;
  onPngReady: (blob: Blob | null) => void;
}

export default function InviteQRCode({
  code,
  inviteUrl,
  onPngReady,
}: InviteQRCodeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(onPngReady, 'image/png');
  }, [onPngReady]);

  return (
    <>
      <QRCodeSVG
        aria-label={`QR Code de convite para a sala ${code}`}
        bgColor="#ffffff"
        fgColor="#000000"
        level="M"
        marginSize={4}
        role="img"
        size={240}
        title={`QR Code de convite para a sala ${code}`}
        value={inviteUrl}
      />
      <QRCodeCanvas
        aria-hidden="true"
        bgColor="#ffffff"
        fgColor="#000000"
        level="M"
        marginSize={4}
        ref={canvasRef}
        size={480}
        style={{ left: '-10000px', position: 'fixed', top: 0 }}
        value={inviteUrl}
      />
    </>
  );
}
