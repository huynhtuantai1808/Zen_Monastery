import type { CharacterAppearance } from '../../types/game';
import type { CommunityTransportPort, ServerToClientFrame } from '../application/ports';
import type { PlayerTransform } from '../domain/entities';
import { resolveVoiceAudioGain } from '../domain/proximityVoice';
import {
  validateChatMessage,
  validateDirectChatTarget,
  validatePlayerAppearance,
  validatePositionUpdate,
} from '../domain/validators';
import { useCommunityStore } from '../infrastructure/useCommunityStore';
import { WebRtcVoiceManager } from '../infrastructure/webrtcVoiceManager';
import {
  getOrCreateEphemeralSessionId,
  touchEphemeralSessionId,
  WsCommunityClient,
} from '../infrastructure/wsCommunityClient';

const MOVE_THROTTLE_MS = 66; // ~15Hz max transform emit rate
const HEARTBEAT_INTERVAL_MS = 20_000;

export class CommunitySessionService {
  private readonly transport: CommunityTransportPort;
  private readonly voiceManager: WebRtcVoiceManager;
  private sessionId: string | null = null;
  private currentAppearance: CharacterAppearance | null = null;
  private lastTransform: PlayerTransform = {
    x: 0,
    y: 0.42,
    z: 66,
    yaw: Math.PI,
    pose: 'STAND',
    isMoving: false,
  };
  private lastMoveEmitAt = 0;
  private heartbeatTimer: number | null = null;
  private readonly handlePageHide = (): void => {
    if (this.sessionId) {
      touchEphemeralSessionId(this.sessionId);
    }
  };
  private started = false;

  constructor(transport?: CommunityTransportPort) {
    this.transport = transport ?? new WsCommunityClient();
    this.voiceManager = new WebRtcVoiceManager(
      (toSessionId, scope, signalType, payload) => {
        if (!this.sessionId) return;
        this.transport.send({
          type: 'webrtc_signal',
          sessionId: this.sessionId,
          toSessionId,
          scope,
          signalType,
          payload,
        });
      },
      (speaking) => {
        useCommunityStore.getState().setSelfSpeaking(speaking);
        this.emitVoiceState();
      }
    );
  }

  public start(appearance: CharacterAppearance, initialTransform?: Partial<PlayerTransform>): void {
    const appRes = validatePlayerAppearance(appearance);
    this.currentAppearance = appRes.ok ? appRes.value : appearance;
    if (initialTransform) {
      const trRes = validatePositionUpdate({ ...this.lastTransform, ...initialTransform });
      if (trRes.ok) this.lastTransform = trRes.value;
    }

    if (this.started) {
      this.rejoinWithCurrentState();
      return;
    }

    this.started = true;
    const sid = getOrCreateEphemeralSessionId();
    this.sessionId = sid;
    useCommunityStore.getState().setSelfSessionId(sid);

    this.transport.connect(
      (frame) => this.handleServerFrame(frame),
      (connState) => {
        useCommunityStore.getState().setConnectionState(connState);
        if (connState === 'CONNECTED') {
          this.rejoinWithCurrentState();
        }
      }
    );

    if (typeof window !== 'undefined' && this.heartbeatTimer === null) {
      window.addEventListener('pagehide', this.handlePageHide);
      this.heartbeatTimer = window.setInterval(() => {
        if (this.sessionId) {
          touchEphemeralSessionId(this.sessionId);
          if (useCommunityStore.getState().connectionState === 'CONNECTED') {
            this.transport.send({ type: 'heartbeat', sessionId: this.sessionId });
          }
        }
      }, HEARTBEAT_INTERVAL_MS);
    }
  }

  private rejoinWithCurrentState(): void {
    if (!this.sessionId || !this.currentAppearance) return;
    this.transport.send({
      type: 'join',
      sessionId: this.sessionId,
      appearance: this.currentAppearance,
      transform: this.lastTransform,
    });
  }

  public updateAppearance(appearance: CharacterAppearance): void {
    const res = validatePlayerAppearance(appearance);
    if (!res.ok) return;
    this.currentAppearance = res.value;
    if (useCommunityStore.getState().connectionState === 'CONNECTED') {
      this.rejoinWithCurrentState();
    }
  }

  public publishLocalTransform(transform: PlayerTransform): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const res = validatePositionUpdate(transform);
    if (!res.ok) return;

    const next = res.value;
    const dx = next.x - this.lastTransform.x;
    const dy = next.y - this.lastTransform.y;
    const dz = next.z - this.lastTransform.z;
    const movedSq = dx * dx + dy * dy + dz * dz;
    const yawDiff = Math.abs(next.yaw - this.lastTransform.yaw);
    const poseChanged = next.pose !== this.lastTransform.pose || next.isMoving !== this.lastTransform.isMoving;

    if (!poseChanged && movedSq < 0.0036 && yawDiff < 0.06) {
      return;
    }
    if (!poseChanged && now - this.lastMoveEmitAt < MOVE_THROTTLE_MS) {
      return;
    }

    this.lastTransform = next;
    this.lastMoveEmitAt = now;
    if (this.sessionId && useCommunityStore.getState().connectionState === 'CONNECTED') {
      this.transport.send({
        type: 'move',
        sessionId: this.sessionId,
        transform: next,
      });
    }
  }

  public sendPublicChat(rawText: string): { ok: true } | { ok: false; reason: string } {
    const checked = validateChatMessage(rawText);
    if (!checked.ok) {
      return { ok: false, reason: checked.reason };
    }
    if (!this.sessionId || useCommunityStore.getState().connectionState !== 'CONNECTED') {
      return { ok: false, reason: 'Hiện đang ở chế độ Cá nhân (chưa kết nối máy chủ cộng đồng).' };
    }
    this.transport.send({
      type: 'chat_public',
      sessionId: this.sessionId,
      text: checked.value,
    });
    return { ok: true };
  }

  public sendDirectMessage(toSessionId: string, rawText: string): { ok: true } | { ok: false; reason: string } {
    if (!this.sessionId) {
      return { ok: false, reason: 'Chưa khởi tạo phiên trực tuyến.' };
    }
    const targetOk = validateDirectChatTarget(this.sessionId, toSessionId);
    if (!targetOk.ok) {
      return { ok: false, reason: targetOk.reason };
    }
    const msgOk = validateChatMessage(rawText);
    if (!msgOk.ok) {
      return { ok: false, reason: msgOk.reason };
    }
    if (useCommunityStore.getState().connectionState !== 'CONNECTED') {
      return { ok: false, reason: 'Mất kết nối tới máy chủ cộng đồng.' };
    }
    this.transport.send({
      type: 'chat_direct',
      sessionId: this.sessionId,
      toSessionId: targetOk.value.toSessionId,
      text: msgOk.value,
    });
    return { ok: true };
  }

  public async togglePublicMic(): Promise<boolean> {
    const store = useCommunityStore.getState();
    if (!store.publicMicEnabled) {
      const ok = await this.voiceManager.enableMicrophone();
      if (!ok) {
        store.setToastError('Không có quyền Micro — bạn vẫn có thể nghe & chat chữ bình thường.');
        return false;
      }
      store.setPublicMicEnabled(true);
      this.emitVoiceState();
      return true;
    }

    store.setPublicMicEnabled(false);
    // Keep mic open only if a Direct 1-1 Voice call is connected
    if (store.directCall?.status !== 'CONNECTED' || store.directCall.isSelfMuted) {
      this.voiceManager.disableMicrophone();
    }
    this.emitVoiceState();
    return false;
  }

  public async requestDirectVoiceCall(peerSessionId: string): Promise<boolean> {
    if (!this.sessionId) return false;
    const store = useCommunityStore.getState();
    const targetPlayer = store.playersById[peerSessionId];
    if (!targetPlayer) return false;

    this.syncVoiceOutboundRouting();
    const micOk = await this.voiceManager.enableMicrophone();
    if (!micOk) {
      store.setToastError('Vui lòng cấp quyền Micro trên trình duyệt để bật Voice riêng.');
      return false;
    }

    store.setDirectCall({
      peerSessionId,
      peerName: targetPlayer.appearance.name,
      status: 'RINGING_OUT',
      isSelfMuted: false,
      isPeerMuted: Boolean(store.mutedPeerIds[peerSessionId]),
    });

    this.transport.send({
      type: 'webrtc_signal',
      sessionId: this.sessionId,
      toSessionId: peerSessionId,
      scope: 'DIRECT',
      signalType: 'call_request',
      payload: null,
    });
    this.emitVoiceState();
    return true;
  }

  public async acceptDirectVoiceCall(): Promise<boolean> {
    const store = useCommunityStore.getState();
    const call = store.directCall;
    if (!this.sessionId || !call || call.status !== 'RINGING_IN') return false;

    store.setDirectCall({ ...call, status: 'CONNECTED', isSelfMuted: false });
    this.syncVoiceOutboundRouting();
    const micOk = await this.voiceManager.enableMicrophone();
    if (!micOk) {
      store.setToastError('Không truy cập được Micro — cuộc gọi riêng chỉ hỗ trợ khi bật mic.');
      this.rejectDirectVoiceCall();
      return false;
    }

    store.openDirectChat(call.peerSessionId);
    this.transport.send({
      type: 'webrtc_signal',
      sessionId: this.sessionId,
      toSessionId: call.peerSessionId,
      scope: 'DIRECT',
      signalType: 'call_accept',
      payload: null,
    });
    this.emitVoiceState();
    return true;
  }

  public rejectDirectVoiceCall(): void {
    const store = useCommunityStore.getState();
    const call = store.directCall;
    if (!this.sessionId || !call) return;
    this.transport.send({
      type: 'webrtc_signal',
      sessionId: this.sessionId,
      toSessionId: call.peerSessionId,
      scope: 'DIRECT',
      signalType: 'call_reject',
      payload: null,
    });
    store.setDirectCall(null);
    this.emitVoiceState();
  }

  public endDirectVoiceCall(): void {
    const store = useCommunityStore.getState();
    const call = store.directCall;
    if (this.sessionId && call) {
      this.transport.send({
        type: 'webrtc_signal',
        sessionId: this.sessionId,
        toSessionId: call.peerSessionId,
        scope: 'DIRECT',
        signalType: 'call_end',
        payload: null,
      });
    }
    store.setDirectCall(null);
    if (!store.publicMicEnabled) {
      this.voiceManager.disableMicrophone();
    }
    this.emitVoiceState();
  }

  public toggleDirectCallMute(): void {
    const store = useCommunityStore.getState();
    const call = store.directCall;
    if (!call) return;
    const nextMuted = !call.isSelfMuted;
    store.setDirectCall({ ...call, isSelfMuted: nextMuted });
    this.syncVoiceOutboundRouting();
    if (nextMuted && !store.publicMicEnabled) {
      this.voiceManager.disableMicrophone();
    } else if (!nextMuted) {
      void this.voiceManager.enableMicrophone();
    }
  }

  public togglePeerMute(peerSessionId: string): void {
    useCommunityStore.getState().toggleMutePeer(peerSessionId);
  }

  private syncVoiceOutboundRouting(): void {
    const state = useCommunityStore.getState();
    this.voiceManager.setOutboundRouting({
      publicMicEnabled: state.publicMicEnabled,
      activeDirectPeerId:
        state.directCall?.status === 'CONNECTED' ? state.directCall.peerSessionId : null,
      isDirectCallSelfMuted: Boolean(state.directCall?.isSelfMuted),
    });
  }

  private emitVoiceState(): void {
    this.syncVoiceOutboundRouting();
    if (!this.sessionId || useCommunityStore.getState().connectionState !== 'CONNECTED') return;
    const state = useCommunityStore.getState();
    const activeDirectPeerId =
      state.directCall?.status === 'CONNECTED' ? state.directCall.peerSessionId : null;
    this.transport.send({
      type: 'voice_state',
      sessionId: this.sessionId,
      publicMicEnabled: state.publicMicEnabled,
      activeDirectPeerId,
      isSpeaking: state.isSelfSpeaking,
    });
  }

  /**
   * Zero-Allocation per-frame / periodic proximity & 1-1 direct voice gain sync.
   */
  public updateProximityVoiceGains(localX: number, localY: number, localZ: number): void {
    const state = useCommunityStore.getState();
    if (state.connectionState !== 'CONNECTED' || !state.selfSessionId) return;

    const activeDirectId =
      state.directCall?.status === 'CONNECTED' ? state.directCall.peerSessionId : null;

    const players = state.playersById;
    for (const sid in players) {
      if (sid === state.selfSessionId) continue;
      const peer = players[sid];
      const dx = peer.transform.x - localX;
      const dy = peer.transform.y - localY;
      const dz = peer.transform.z - localZ;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

      const isDirectPeer = activeDirectId === sid && peer.voiceState.activeDirectPeerId === state.selfSessionId;
      const senderMuted =
        peer.status === 'DISCONNECTED_GRACE' ||
        (!peer.voiceState.publicMicEnabled && !isDirectPeer);

      const gain = resolveVoiceAudioGain({
        scope: isDirectPeer ? 'DIRECT' : 'PROXIMITY',
        distanceMeters: dist,
        isSenderMuted: senderMuted,
        isLocallyMuted: Boolean(state.mutedPeerIds[sid]),
        hasActiveDirectCallWithSender: isDirectPeer,
        duckWhenInOtherDirectCall: activeDirectId !== null && !isDirectPeer,
      });

      this.voiceManager.setPeerAudioGain(sid, gain);
    }
  }

  private handleServerFrame(frame: ServerToClientFrame): void {
    const store = useCommunityStore.getState();

    switch (frame.type) {
      case 'world_snapshot': {
        store.applyWorldSnapshot(frame.selfSessionId, frame.players, frame.recentMessages);
        const peerIds = frame.players
          .filter((p) => p.sessionId !== frame.selfSessionId && p.status === 'ACTIVE')
          .map((p) => p.sessionId);
        this.voiceManager.syncPeers(peerIds, frame.selfSessionId);
        break;
      }
      case 'player_joined': {
        store.upsertPlayer(frame.player);
        if (this.sessionId && frame.player.sessionId !== this.sessionId) {
          const allActive = Object.values(useCommunityStore.getState().playersById)
            .filter((p) => p.sessionId !== this.sessionId && p.status === 'ACTIVE')
            .map((p) => p.sessionId);
          this.voiceManager.syncPeers(allActive, this.sessionId);
        }
        break;
      }
      case 'presence_batch': {
        store.applyPresenceBatch(frame.updates);
        break;
      }
      case 'player_grace': {
        store.markPlayerGrace(frame.sessionId, frame.disconnectedAt);
        this.voiceManager.setPeerAudioGain(frame.sessionId, 0);
        break;
      }
      case 'player_expired': {
        store.expirePlayer(frame.sessionId);
        this.voiceManager.removePeer(frame.sessionId);
        break;
      }
      case 'chat_public': {
        store.appendPublicMessage(frame.message);
        break;
      }
      case 'chat_direct': {
        const msg = frame.message;
        const selfId = this.sessionId;
        const peerId = msg.fromSessionId === selfId ? msg.toSessionId : msg.fromSessionId;
        if (peerId) {
          store.appendDirectMessage(peerId, msg);
        }
        break;
      }
      case 'webrtc_signal': {
        if (frame.signalType === 'call_request') {
          const caller = store.playersById[frame.fromSessionId];
          if (
            store.directCall &&
            store.directCall.status !== 'IDLE' &&
            store.directCall.peerSessionId !== frame.fromSessionId
          ) {
            if (this.sessionId) {
              this.transport.send({
                type: 'webrtc_signal',
                sessionId: this.sessionId,
                toSessionId: frame.fromSessionId,
                scope: 'DIRECT',
                signalType: 'call_reject',
                payload: 'busy',
              });
            }
          } else if (caller && (!store.directCall || store.directCall.status === 'IDLE')) {
            store.setDirectCall({
              peerSessionId: frame.fromSessionId,
              peerName: caller.appearance.name,
              status: 'RINGING_IN',
              isSelfMuted: false,
              isPeerMuted: Boolean(store.mutedPeerIds[frame.fromSessionId]),
            });
          }
        } else if (frame.signalType === 'call_accept') {
          if (store.directCall?.peerSessionId === frame.fromSessionId) {
            store.setDirectCall({ ...store.directCall, status: 'CONNECTED' });
            this.emitVoiceState();
          }
        } else if (frame.signalType === 'call_reject' || frame.signalType === 'call_end') {
          if (store.directCall?.peerSessionId === frame.fromSessionId) {
            store.setToastError(
              frame.signalType === 'call_reject'
                ? frame.payload === 'busy'
                  ? 'Đồng tu đang trong cuộc gọi riêng khác.'
                  : 'Đồng tu hiện chưa tiện nghe thoại.'
                : 'Cuộc gọi thoại riêng đã kết thúc.'
            );
            store.setDirectCall(null);
            if (!store.publicMicEnabled) {
              this.voiceManager.disableMicrophone();
            }
            this.emitVoiceState();
          }
        } else {
          void this.voiceManager.handleSignal(
            frame.fromSessionId,
            frame.scope,
            frame.signalType,
            frame.payload
          );
        }
        break;
      }
      case 'validation_error': {
        store.setToastError(frame.message);
        break;
      }
    }
  }

  public stop(): void {
    this.started = false;
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', this.handlePageHide);
      if (this.heartbeatTimer !== null) {
        window.clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
    }
    this.voiceManager.dispose();
    this.transport.disconnect();
  }
}

export const communitySessionService = new CommunitySessionService();
