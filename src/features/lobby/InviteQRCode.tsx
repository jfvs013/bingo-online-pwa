import { QRCodeSVG } from 'qrcode.react';

interface InviteQRCodeProps {
  code: string;
  inviteUrl: string;
}

export default function InviteQRCode({
  code,
  inviteUrl,
}: InviteQRCodeProps) {
  return (
    <QRCodeSVG
      bgColor="#ffffff"
      fgColor="#101a2b"
      level="M"
      marginSize={4}
      size={240}
      title={`QR Code de convite para a sala ${code}`}
      value={inviteUrl}
    />
  );
}
