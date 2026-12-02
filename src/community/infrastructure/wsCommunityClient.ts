import type { CommunityTransportPort, ClientToServerFrame, ServerToClientFrame } from '../application/ports';
import type { CommunityConnectionState } from '../domain/entities';
import {
  EPHEMERAL_TOKEN_TTL_MS,
  parseEphemeralToken,
  serializeEphemeralToken,
} from '../domain/ephemeralToken';

const SESSION_STORAGE_KEY = 'tinh-tam-ephemeral-session-token';
const LEGACY_SESSION_STORAGE_KEY = 'tinh-tam-ephemeral-session-id';

function readSafeStorage(storage: Storage | undefined, key: string): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeSafeStorage(storage: Storage | undefined, key: string, value: string): void {
  if (!storage) return;
  try {
    storage.setItem(key, value);
  } catch {
    // Ignore storage quota or private browsing restrictions
  }
}

function removeSafeStorage(storage: Storage | undefined, key: string): void {
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage restrictions
  }
}

/**
 * Persists or refreshes the anonymous ephemeral session token timestamp so the 10-minute
 * expiration window begins strictly when the player closes the web app.
 */
export function touchEphemeralSessionId(sessionId: string, nowMs: number = Date.now()): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = serializeEphemeralToken(sessionId, nowMs);
    writeSafeStorage(window.localStorage, SESSION_STORAGE_KEY, serialized);
    writeSafeStorage(window.sessionStorage, LEGACY_SESSION_STORAGE_KEY, sessionId);
  } catch {
    // Ignore invalid sessionId or disabled storage
  }
}

/**
 * Returns true if an unexpired (<10 minute) anonymous session token currently
 * exists in localStorage without modifying or regenerating it.
 */
export function hasActiveEphemeralSessionToken(nowMs: number = Date.now()): boolean {
  if (typeof window === 'undefined') return false;
  const rawToken = readSafeStorage(window.localStorage, SESSION_STORAGE_KEY);
  if (!rawToken) return false;
  return parseEphemeralToken(rawToken, nowMs, EPHEMERAL_TOKEN_TTL_MS).ok;
}

/**
 * Generates or resumes a strictly random anonymous session ID backed by a 10-minute TTL
 * token in localStorage so closing and reopening the web app within 10 minutes resumes
 * the exact same monk without storing any personal information.
 */
export function getOrCreateEphemeralSessionId(nowMs: number = Date.now()): string {
  if (typeof window !== 'undefined') {
    const rawToken = readSafeStorage(window.localStorage, SESSION_STORAGE_KEY);
    if (rawToken) {
      const checked = parseEphemeralToken(rawToken, nowMs, EPHEMERAL_TOKEN_TTL_MS);
      if (checked.ok) {
        touchEphemeralSessionId(checked.value.sessionId, nowMs);
        return checked.value.sessionId;
      }
      removeSafeStorage(window.localStorage, SESSION_STORAGE_KEY);
      removeSafeStorage(window.sessionStorage, LEGACY_SESSION_STORAGE_KEY);
    }
  }

  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const sid = `monk_${randomPart}`;

  touchEphemeralSessionId(sid, nowMs);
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
