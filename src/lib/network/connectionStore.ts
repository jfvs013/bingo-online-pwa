import { create } from 'zustand';
import { mapError } from '../errors/mapError';
import { reportFailureEvent } from '../observability/events';

export type ConnectionStatus = 'online' | 'reconnecting' | 'offline';
export type RealtimeConnection = 'connected' | 'reconnecting' | 'inactive';

interface ConnectionState {
  status: ConnectionStatus;
  browserOnline: boolean;
  realtime: RealtimeConnection;
  serviceReachable: boolean | null;
  setBrowserOnline: (online: boolean) => void;
  setRealtime: (connection: RealtimeConnection) => void;
  setServiceReachable: (reachable: boolean) => void;
}

function getInitialOnlineState(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine;
}

function calculateStatus(
  browserOnline: boolean,
  realtime: RealtimeConnection,
  serviceReachable: boolean | null,
): ConnectionStatus {
  if (!browserOnline) return 'offline';
  if (realtime === 'reconnecting' || serviceReachable === false) {
    return 'reconnecting';
  }
  return 'online';
}

export const useConnectionStore = create<ConnectionState>((set) => ({
  status: getInitialOnlineState() ? 'online' : 'offline',
  browserOnline: getInitialOnlineState(),
  realtime: 'inactive',
  serviceReachable: null,
  setBrowserOnline: (browserOnline) =>
    set((state) => ({
      browserOnline,
      status: calculateStatus(
        browserOnline,
        state.realtime,
        state.serviceReachable,
      ),
    })),
  setRealtime: (realtime) =>
    set((state) => ({
      realtime,
      serviceReachable:
        realtime === 'connected' ? true : state.serviceReachable,
      status: calculateStatus(
        state.browserOnline,
        realtime,
        realtime === 'connected' ? true : state.serviceReachable,
      ),
    })),
  setServiceReachable: (serviceReachable) =>
    set((state) => ({
      serviceReachable,
      status: calculateStatus(
        state.browserOnline,
        state.realtime,
        serviceReachable,
      ),
    })),
}));

export function setRealtimeConnection(
  connection: RealtimeConnection,
): void {
  useConnectionStore.getState().setRealtime(connection);
}

export function reportConnectionSuccess(): void {
  useConnectionStore.getState().setServiceReachable(true);
}

export function reportConnectionFailure(error: unknown): void {
  const mapped = mapError(error);
  if (mapped.tipo === 'offline' || mapped.tipo === 'timeout') {
    useConnectionStore.getState().setServiceReachable(false);
  }
  reportFailureEvent(mapped.tipo);
}

let browserListenersAttached = false;

export function attachBrowserConnectionListeners(): () => void {
  if (typeof window === 'undefined') return () => undefined;
  if (!browserListenersAttached) {
    window.addEventListener('online', () =>
      useConnectionStore.getState().setBrowserOnline(true),
    );
    window.addEventListener('offline', () =>
      useConnectionStore.getState().setBrowserOnline(false),
    );
    browserListenersAttached = true;
  }
  return () => undefined;
}
