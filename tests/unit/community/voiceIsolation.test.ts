import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommunityTransportPort, ServerToClientFrame } from '../../../src/community/application/ports';
import { CommunitySessionService } from '../../../src/community/application/CommunitySessionService';
import { useCommunityStore } from '../../../src/community/infrastructure/useCommunityStore';
import { WebRtcVoiceManager } from '../../../src/community/infrastructure/webrtcVoiceManager';

interface FakeSender {
  track: MediaStreamTrack | null;
  replaceTrack: (next: MediaStreamTrack | null) => Promise<void>;
}

interface FakePeerConnection {
  peerId?: string;
  signalingState: RTCSignalingState;
  localDescription: RTCSessionDescriptionInit | null;
  remoteDescription: RTCSessionDescriptionInit | null;
  senders: FakeSender[];
  getSenders: () => FakeSender[];
  addTrack: (track: MediaStreamTrack) => FakeSender;
  createOffer: () => Promise<RTCSessionDescriptionInit>;
  setLocalDescription: (desc: RTCSessionDescriptionInit) => Promise<void>;
  close: () => void;
  onicecandidate: ((evt: { candidate: null }) => void) | null;
  ontrack: ((evt: unknown) => void) | null;
}

describe('WebRtcVoiceManager Outbound Track Isolation (FR-005)', () => {
  const createdPcs: FakePeerConnection[] = [];
  const fakeTrack = { enabled: true, stop: vi.fn() } as unknown as MediaStreamTrack;
  const fakeStream = {
    getAudioTracks: () => [fakeTrack],
    getTracks: () => [fakeTrack],
  } as unknown as MediaStream;

  beforeEach(() => {
    createdPcs.length = 0;

    vi.stubGlobal('document', {
      createElement: () => ({
        autoplay: true,
        muted: true,
        srcObject: null,
        volume: 1,
        play: vi.fn().mockResolvedValue(undefined),
      }),
    });

    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: vi.fn().mockResolvedValue(fakeStream),
      },
    });

    class MockRTCPeerConnection {
      public signalingState: RTCSignalingState = 'stable';
      public localDescription: RTCSessionDescriptionInit | null = null;
      public remoteDescription: RTCSessionDescriptionInit | null = null;
      public senders: FakeSender[] = [];
      public onicecandidate: ((evt: { candidate: null }) => void) | null = null;
      public ontrack: ((evt: unknown) => void) | null = null;

      constructor() {
        createdPcs.push(this as unknown as FakePeerConnection);
      }

      public getSenders(): FakeSender[] {
        return this.senders;
      }

      public addTrack(track: MediaStreamTrack): FakeSender {
        const sender: FakeSender = {
          track,
          replaceTrack: vi.fn(async (next: MediaStreamTrack | null) => {
            sender.track = next;
          }),
        };
        this.senders.push(sender);
        return sender;
      }

      public async createOffer(): Promise<RTCSessionDescriptionInit> {
        return { type: 'offer', sdp: 'v=0' };
      }

      public async setLocalDescription(desc: RTCSessionDescriptionInit): Promise<void> {
        this.localDescription = desc;
      }

      public close(): void {}
    }

    vi.stubGlobal('RTCPeerConnection', MockRTCPeerConnection);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends mic track ONLY to active direct peer when publicMicEnabled is false and detaches bystander tracks on switch', async () => {
    const manager = new WebRtcVoiceManager(vi.fn(), vi.fn());

    // Self ID 'monk_self' initiates connections to 'monk_b_direct' and 'monk_c_bystander'
    manager.setOutboundRouting({
      publicMicEnabled: false,
      activeDirectPeerId: 'monk_b_direct',
      isDirectCallSelfMuted: false,
    });
    manager.syncPeers(['monk_b_direct', 'monk_c_bystander'], 'monk_a_self');

    const ok = await manager.enableMicrophone();
    expect(ok).toBe(true);
    expect(createdPcs).toHaveLength(2);

    const directPc = createdPcs[0];
    const bystanderPc = createdPcs[1];

    // Direct peer has active outbound audio track; bystander has ZERO outbound audio tracks
    expect(directPc.senders).toHaveLength(1);
    expect(directPc.senders[0].track).toBe(fakeTrack);
    expect(bystanderPc.senders).toHaveLength(0);

    // Enable public mic -> bystander receives outbound track
    manager.setOutboundRouting({
      publicMicEnabled: true,
      activeDirectPeerId: 'monk_b_direct',
      isDirectCallSelfMuted: false,
    });
    expect(directPc.senders[0].track).toBe(fakeTrack);
    expect(bystanderPc.senders).toHaveLength(1);
    expect(bystanderPc.senders[0].track).toBe(fakeTrack);

    // Turn public mic back OFF -> bystander sender is replaced with null while direct peer stays active
    manager.setOutboundRouting({
      publicMicEnabled: false,
      activeDirectPeerId: 'monk_b_direct',
      isDirectCallSelfMuted: false,
    });
    await Promise.resolve();
    expect(directPc.senders[0].track).toBe(fakeTrack);
    expect(bystanderPc.senders[0].track).toBeNull();
  });

  it('auto-rejects incoming 3rd-party call_request with busy signal and surfaces busy notice to caller (Session 2026-12-02 Q2)', () => {
    let onFrameCb: ((frame: ServerToClientFrame) => void) | null = null;
    const sentFrames: unknown[] = [];
    const mockTransport: CommunityTransportPort = {
      connect: (onFrame, onState) => {
        onFrameCb = onFrame;
        onState('CONNECTED');
      },
      send: (frame) => sentFrames.push(frame),
      disconnect: vi.fn(),
    };

    const service = new CommunitySessionService(mockTransport);
    service.start({
      name: 'Minh Hải 11',
      gender: 'male',
      robeColor: 'lam',
      hairStyle: 'short',
      accessory: 'beads',
    });

    const selfId = useCommunityStore.getState().selfSessionId!;
    useCommunityStore.getState().setDirectCall({
      peerSessionId: 'monk_peer_bb',
      peerName: 'Tuệ An 22',
      status: 'CONNECTED',
      isSelfMuted: false,
      isPeerMuted: false,
    });

    // 3rd player calls while self is already connected in 1-1 call with monk_peer_bb
    onFrameCb?.({
      type: 'webrtc_signal',
      fromSessionId: 'monk_peer_cc',
      scope: 'DIRECT',
      signalType: 'call_request',
      payload: null,
    });

    expect(useCommunityStore.getState().directCall?.peerSessionId).toBe('monk_peer_bb');
    expect(sentFrames).toContainEqual({
      type: 'webrtc_signal',
      sessionId: selfId,
      toSessionId: 'monk_peer_cc',
      scope: 'DIRECT',
      signalType: 'call_reject',
      payload: 'busy',
    });

    // When caller receives busy call_reject, clears RINGING_OUT and sets busy toast
    useCommunityStore.getState().setDirectCall({
      peerSessionId: 'monk_peer_bb',
      peerName: 'Tuệ An 22',
      status: 'RINGING_OUT',
      isSelfMuted: false,
      isPeerMuted: false,
    });
    onFrameCb?.({
      type: 'webrtc_signal',
      fromSessionId: 'monk_peer_bb',
      scope: 'DIRECT',
      signalType: 'call_reject',
      payload: 'busy',
    });

    expect(useCommunityStore.getState().directCall).toBeNull();
    expect(useCommunityStore.getState().toastError).toBe('Đồng tu đang trong cuộc gọi riêng khác.');

    service.stop();
  });
});
