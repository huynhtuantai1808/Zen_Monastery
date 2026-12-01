import type { CommunityTransportPort, ClientToServerFrame, ServerToClientFrame } from '../application/ports';
import type { CommunityConnectionState } from '../domain/entities';
import { validateSessionId } from '../domain/validators';

const SESSION_STORAGE_KEY = 'tinh-tam-ephemeral-session-id';

/**
 * Generates or reuses a strictly random ephemeral browser-tab session ID.
 * Stored ONLY in sessionStorage so refreshing within 10 minutes reconnects seamlessly
 * without retaining any personal account or persistent profile information.
 */
export function getOrCreateEphemeralSessionId(): string {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing) {
      const checked = validateSessionId(existing);
      if (checked.ok) return checked.value;
    }
  }

  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const sid = `monk_${randomPart}`;

  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, sid);
    } catch {
      // Ignore storage quota restrictions
    }
  }
  return sid;
}

export class WsCommunityClient implements CommunityTransportPort {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private isDisposed = false;
  private attempt = 0;
  private onFrameCb: ((frame: ServerToClientFrame) => void) | null = null;
  private onStateCb: ((state: CommunityConnectionState) => void) | null = null;

  private resolveWsUrl(): string {
    const envUrl = import.meta.env?.VITE_COMMUNITY_WS_URL as string | undefined;
    if (envUrl && envUrl.trim().length > 0) return envUrl.trim();
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws-community`;
  }

  public connect(
    onFrame: (frame: ServerToClientFrame) => void,
    onStateChange: (state: CommunityConnectionState) => void
  ): void {
    this.isDisposed = false;
    this.onFrameCb = onFrame;
    this.onStateCb = onStateChange;
    this.openSocket();
  }

  private openSocket(): void {
    if (this.isDisposed || typeof window === 'undefined') return;

    this.onStateCb?.('CONNECTING');
    let socket: WebSocket;
    try {
      socket = new WebSocket(this.resolveWsUrl());
    } catch {
      this.onStateCb?.('OFFLINE_SOLO');
      this.scheduleReconnect();
      return;
    }

    this.ws = socket;

    socket.onopen = () => {
      this.attempt = 0;
      this.onStateCb?.('CONNECTED');
    };

    socket.onmessage = (evt) => {
      if (typeof evt.data !== 'string') return;
      try {
        const frame = JSON.parse(evt.data) as ServerToClientFrame;
        if (frame && typeof frame.type === 'string') {
          this.onFrameCb?.(frame);
        }
      } catch {
        // Ignore malformed server payload
      }
    };

    socket.onerror = () => {
      // Handled by onclose fallback cleanly
    };

    socket.onclose = () => {
      if (this.ws === socket) {
        this.ws = null;
      }
      this.onStateCb?.('OFFLINE_SOLO');
      if (!this.isDisposed) {
        this.scheduleReconnect();
      }
    };
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null || this.isDisposed) return;
    const delayMs = Math.min(15_000, 2_500 * Math.pow(1.5, this.attempt));
    this.attempt++;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delayMs);
  }

  public send(frame: ClientToServerFrame): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(frame));
    }
  }

  public disconnect(): void {
    this.isDisposed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
