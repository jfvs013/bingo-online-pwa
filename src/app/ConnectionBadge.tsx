import { LoaderCircle, Wifi, WifiOff } from 'lucide-react';
import { useConnectionDisplayStatus } from '../lib/network/useConnectionStatus';

const labels = {
  online: 'Online',
  reconnecting: 'Reconectando…',
  offline: 'Offline',
} as const;

export function ConnectionBadge() {
  const status = useConnectionDisplayStatus();
  const Icon = status === 'offline' ? WifiOff : status === 'reconnecting' ? LoaderCircle : Wifi;

  return (
    <div
      className={`connection-badge connection-badge--${status}`}
      role="status"
      aria-live="polite"
    >
      <Icon aria-hidden="true" size={16} />
      <span>{labels[status]}</span>
    </div>
  );
}
