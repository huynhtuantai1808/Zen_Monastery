import type { VoiceScope } from './entities';

export const PROXIMITY_FULL_GAIN_M = 6.0;
export const PROXIMITY_MAX_HEAR_M = 24.0;

/**
 * Computes spatial audio gain [0..1] for proximity courtyard voice chat using smooth cosine attenuation.
 */
export function computeVoiceGain(
  distanceMeters: number,
  fullGainRadius: number = PROXIMITY_FULL_GAIN_M,
  maxHearRadius: number = PROXIMITY_MAX_HEAR_M
): number {
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) {
    return 0;
  }
  if (
    !Number.isFinite(fullGainRadius) ||
    !Number.isFinite(maxHearRadius) ||
    maxHearRadius <= fullGainRadius
  ) {
    return 0;
  }
  if (distanceMeters <= fullGainRadius) return 1.0;
  if (distanceMeters >= maxHearRadius) return 0.0;

  const t = (distanceMeters - fullGainRadius) / (maxHearRadius - fullGainRadius);
  return 0.5 * (1.0 + Math.cos(Math.PI * t));
}

export interface ResolveVoiceGainParams {
  scope: VoiceScope;
  distanceMeters: number;
  isSenderMuted: boolean;
  isLocallyMuted: boolean;
  hasActiveDirectCallWithSender: boolean;
  duckWhenInOtherDirectCall?: boolean;
}

/**
 * Resolves effective peer playback volume combining Proximity attenuation with Private 1-1 Direct Chat Voice bypass.
 */
export function resolveVoiceAudioGain(params: ResolveVoiceGainParams): number {
  if (params.isSenderMuted || params.isLocallyMuted) {
    return 0.0;
  }

  // Direct 1-1 call initiated from Private Direct Chat panel operates cleanly at any distance
  if (params.scope === 'DIRECT' || params.hasActiveDirectCallWithSender) {
    return 1.0;
  }

  const spatial = computeVoiceGain(params.distanceMeters);
  if (params.duckWhenInOtherDirectCall) {
    return spatial * 0.25;
  }
  return spatial;
}

export interface OutboundVoiceRoutingPolicy {
  publicMicEnabled: boolean;
  activeDirectPeerId: string | null;
  isDirectCallSelfMuted: boolean;
}

/**
 * Determines whether local microphone audio is allowed to be transmitted outbound
 * to a given peer connection. Prevents leaking private 1-1 calls into proximity channels.
 */
export function shouldSendOutboundMicToPeer(
  peerSessionId: string,
  policy: OutboundVoiceRoutingPolicy
): boolean {
  if (policy.publicMicEnabled) {
    return true;
  }
  return (
    policy.activeDirectPeerId !== null &&
    !policy.isDirectCallSelfMuted &&
    peerSessionId === policy.activeDirectPeerId
  );
}
