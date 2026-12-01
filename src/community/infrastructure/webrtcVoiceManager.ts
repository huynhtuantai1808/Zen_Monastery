import type { VoiceMediaPort } from '../application/ports';
import type { VoiceScope, WebRtcSignalType } from '../domain/entities';
import {
  shouldSendOutboundMicToPeer,
  type OutboundVoiceRoutingPolicy,
} from '../domain/proximityVoice';

interface PeerVoiceChannel {
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  gainNode: GainNode | null;
  outboundSender: RTCRtpSender | null;
  pendingIce: RTCIceCandidateInit[];
  makingOffer: boolean;
}

export type SignalEmitter = (
  toSessionId: string,
  scope: VoiceScope,
  signalType: WebRtcSignalType,
  payload: string | null
) => void;

export class WebRtcVoiceManager implements VoiceMediaPort {
  private localStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private micFreqData: Uint8Array<ArrayBuffer> | null = null;
  private readonly peers: Map<string, PeerVoiceChannel> = new Map();
  private readonly emitSignal: SignalEmitter;
  private readonly onSpeakingChange: (speaking: boolean) => void;
  private speakingTimer: number | null = null;
  private lastSpeaking = false;
  private localSessionId: string | null = null;
  private outboundPolicy: OutboundVoiceRoutingPolicy = {
    publicMicEnabled: false,
    activeDirectPeerId: null,
    isDirectCallSelfMuted: false,
  };

  constructor(emitSignal: SignalEmitter, onSpeakingChange: (speaking: boolean) => void) {
    this.emitSignal = emitSignal;
    this.onSpeakingChange = onSpeakingChange;
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.audioCtx = new Ctor();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  public async enableMicrophone(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return false;
    }
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((t) => {
        t.enabled = true;
      });
      this.syncAllPeersOutboundTracks();
      return true;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.localStream = stream;

      const ctx = this.ensureAudioContext();
      if (ctx) {
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        this.micAnalyser = analyser;
        this.micFreqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        this.startSpeakingMonitor();
      }

      // Attach local audio track strictly to peers allowed by the active outbound policy
      for (const [peerId, channel] of this.peers.entries()) {
        if (this.syncPeerOutboundTrack(peerId, channel)) {
          await this.negotiateIfPolite(peerId, channel);
        }
      }

      return true;
    } catch {
      return false;
    }
  }

  public setOutboundRouting(policy: OutboundVoiceRoutingPolicy): void {
    this.outboundPolicy = { ...policy };
    this.syncAllPeersOutboundTracks();
  }

  private syncAllPeersOutboundTracks(): void {
    for (const [peerId, channel] of this.peers.entries()) {
      if (this.syncPeerOutboundTrack(peerId, channel)) {
        void this.negotiateIfPolite(peerId, channel);
      }
    }
  }

  /**
   * Aligns a peer's outbound RTCRtpSender with outboundPolicy.
   * Returns true only when addTrack added a brand-new sender that requires SDP negotiation.
   */
  private syncPeerOutboundTrack(peerId: string, channel: PeerVoiceChannel): boolean {
    const track = this.localStream?.getAudioTracks()[0] ?? null;
    const allowed = Boolean(track && shouldSendOutboundMicToPeer(peerId, this.outboundPolicy));

    if (allowed && track && this.localStream) {
      if (channel.outboundSender) {
        if (channel.outboundSender.track !== track) {
          void channel.outboundSender.replaceTrack(track);
        }
        return false;
      }
      const existing = channel.pc.getSenders().find((s) => s.track === track);
      if (existing) {
        channel.outboundSender = existing;
        return false;
      }
      channel.outboundSender = channel.pc.addTrack(track, this.localStream);
      return true;
    }

    if (channel.outboundSender && channel.outboundSender.track !== null) {
      void channel.outboundSender.replaceTrack(null);
    }
    if (track) {
      for (const sender of channel.pc.getSenders()) {
        if (sender.track === track) {
          void sender.replaceTrack(null);
        }
      }
    }
    return false;
  }

  public disableMicrophone(): void {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((t) => {
        t.enabled = false;
      });
    }
    if (this.lastSpeaking) {
      this.lastSpeaking = false;
      this.onSpeakingChange(false);
    }
  }

  private startSpeakingMonitor(): void {
    if (this.speakingTimer !== null || typeof window === 'undefined') return;
    this.speakingTimer = window.setInterval(() => {
      if (!this.micAnalyser || !this.micFreqData || !this.localStream) return;
      const track = this.localStream.getAudioTracks()[0];
      if (!track || !track.enabled) {
        if (this.lastSpeaking) {
          this.lastSpeaking = false;
          this.onSpeakingChange(false);
        }
        return;
      }

      this.micAnalyser.getByteFrequencyData(this.micFreqData);
      let sum = 0;
      for (let i = 0; i < this.micFreqData.length; i++) {
        sum += this.micFreqData[i];
      }
      const avg = sum / this.micFreqData.length;
      const speakingNow = avg > 14;
      if (speakingNow !== this.lastSpeaking) {
        this.lastSpeaking = speakingNow;
        this.onSpeakingChange(speakingNow);
      }
    }, 150);
  }

  public syncPeers(activePeerIds: string[], localSessionId: string): void {
    this.localSessionId = localSessionId;
    const targetSet = new Set(activePeerIds);

    for (const existingPeerId of this.peers.keys()) {
      if (!targetSet.has(existingPeerId)) {
        this.removePeer(existingPeerId);
      }
    }

    for (const peerId of activePeerIds) {
      if (peerId === localSessionId) continue;
      if (!this.peers.has(peerId)) {
        const ch = this.createPeerChannel(peerId);
        // Deterministic offer initiation avoids offer collision
        if (localSessionId < peerId) {
          void this.negotiateIfPolite(peerId, ch);
        }
      }
    }
  }

  private createPeerChannel(peerId: string): PeerVoiceChannel {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });

    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.muted = true; // Route audible output strictly through Web Audio GainNode

    const channel: PeerVoiceChannel = {
      pc,
      audioEl,
      gainNode: null,
      outboundSender: null,
      pendingIce: [],
      makingOffer: false,
    };

    this.syncPeerOutboundTrack(peerId, channel);

    pc.onicecandidate = (evt) => {
      if (evt.candidate) {
        this.emitSignal(peerId, 'PROXIMITY', 'ice', JSON.stringify(evt.candidate.toJSON()));
      }
    };

    pc.ontrack = (evt) => {
      const stream = evt.streams[0] || new MediaStream([evt.track]);
      channel.audioEl.srcObject = stream;
      void channel.audioEl.play().catch(() => {});

      const ctx = this.ensureAudioContext();
      if (ctx && !channel.gainNode) {
        try {
          const source = ctx.createMediaStreamSource(stream);
          const gainNode = ctx.createGain();
          gainNode.gain.value = 0;
          source.connect(gainNode);
          gainNode.connect(ctx.destination);
          channel.gainNode = gainNode;
        } catch {
          // Fallback directly onto unmuted HTMLAudioElement if Web Audio refuses track
          channel.audioEl.muted = false;
        }
      }
    };

    this.peers.set(peerId, channel);
    return channel;
  }

  private async negotiateIfPolite(peerId: string, channel: PeerVoiceChannel): Promise<void> {
    if (channel.makingOffer) return;
    try {
      channel.makingOffer = true;
      const offer = await channel.pc.createOffer({ offerToReceiveAudio: true });
      await channel.pc.setLocalDescription(offer);
      if (channel.pc.localDescription) {
        this.emitSignal(peerId, 'PROXIMITY', 'offer', JSON.stringify(channel.pc.localDescription));
      }
    } catch {
      // Ignore transient signaling errors
    } finally {
      channel.makingOffer = false;
    }
  }

  public async handleSignal(
    fromSessionId: string,
    _scope: VoiceScope,
    signalType: WebRtcSignalType,
    payload: string | null
  ): Promise<void> {
    if (signalType !== 'offer' && signalType !== 'answer' && signalType !== 'ice') {
      return;
    }

    let channel = this.peers.get(fromSessionId);
    if (!channel) {
      channel = this.createPeerChannel(fromSessionId);
    }

    try {
      if (signalType === 'offer' && payload) {
        const desc = JSON.parse(payload) as RTCSessionDescriptionInit;
        const polite = this.localSessionId ? this.localSessionId > fromSessionId : true;
        if (channel.pc.signalingState !== 'stable') {
          if (!polite) return;
          await channel.pc.setLocalDescription({ type: 'rollback' });
        }
        await channel.pc.setRemoteDescription(desc);
        const answer = await channel.pc.createAnswer();
        await channel.pc.setLocalDescription(answer);
        if (channel.pc.localDescription) {
          this.emitSignal(fromSessionId, 'PROXIMITY', 'answer', JSON.stringify(channel.pc.localDescription));
        }
        for (const ice of channel.pendingIce) {
          await channel.pc.addIceCandidate(ice);
        }
        channel.pendingIce = [];
      } else if (signalType === 'answer' && payload) {
        if (channel.pc.signalingState === 'have-local-offer') {
          const desc = JSON.parse(payload) as RTCSessionDescriptionInit;
          await channel.pc.setRemoteDescription(desc);
          for (const ice of channel.pendingIce) {
            await channel.pc.addIceCandidate(ice);
          }
          channel.pendingIce = [];
        }
      } else if (signalType === 'ice' && payload) {
        const candidate = JSON.parse(payload) as RTCIceCandidateInit;
        if (channel.pc.remoteDescription) {
          await channel.pc.addIceCandidate(candidate);
        } else {
          channel.pendingIce.push(candidate);
        }
      }
    } catch {
      // Malformed/stale ICE or SDP rejected cleanly
    }
  }

  public setPeerAudioGain(peerSessionId: string, gain: number): void {
    const channel = this.peers.get(peerSessionId);
    if (!channel) return;
    const clamped = Math.max(0, Math.min(1, Number.isFinite(gain) ? gain : 0));
    if (channel.gainNode && this.audioCtx) {
      channel.gainNode.gain.setTargetAtTime(clamped, this.audioCtx.currentTime, 0.05);
    } else {
      channel.audioEl.volume = clamped;
    }
  }

  public removePeer(peerSessionId: string): void {
    const channel = this.peers.get(peerSessionId);
    if (!channel) return;
    channel.pc.close();
    channel.audioEl.srcObject = null;
    channel.gainNode?.disconnect();
    this.peers.delete(peerSessionId);
  }

  public dispose(): void {
    if (this.speakingTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.speakingTimer);
      this.speakingTimer = null;
    }
    for (const peerId of Array.from(this.peers.keys())) {
      this.removePeer(peerId);
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
