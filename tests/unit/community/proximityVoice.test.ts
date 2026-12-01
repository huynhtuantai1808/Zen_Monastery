import { describe, expect, it } from 'vitest';
import {
  computeVoiceGain,
  PROXIMITY_FULL_GAIN_M,
  PROXIMITY_MAX_HEAR_M,
  resolveVoiceAudioGain,
  shouldSendOutboundMicToPeer,
} from '../../../src/community/domain/proximityVoice';

describe('Proximity Spatial & Direct 1-1 Voice Attenuation (US3)', () => {
  it('returns 1.0 within fullGainRadius, decays smoothly, and reaches 0 beyond maxHearRadius', () => {
    expect(computeVoiceGain(0)).toBe(1.0);
    expect(computeVoiceGain(PROXIMITY_FULL_GAIN_M)).toBe(1.0);

    const mid = computeVoiceGain((PROXIMITY_FULL_GAIN_M + PROXIMITY_MAX_HEAR_M) / 2);
    expect(mid).toBeCloseTo(0.5, 4);

    expect(computeVoiceGain(PROXIMITY_MAX_HEAR_M)).toBe(0.0);
    expect(computeVoiceGain(60)).toBe(0.0);
  });

  it('guards NaN and negative distances safely to 0.0', () => {
    expect(computeVoiceGain(NaN)).toBe(0.0);
    expect(computeVoiceGain(Infinity)).toBe(0.0);
    expect(computeVoiceGain(-3)).toBe(0.0);
  });

  it('bypasses physical distance cleanly when Direct 1-1 Chat Voice is active unless muted', () => {
    expect(
      resolveVoiceAudioGain({
        scope: 'DIRECT',
        distanceMeters: 80,
        isSenderMuted: false,
        isLocallyMuted: false,
        hasActiveDirectCallWithSender: true,
      })
    ).toBe(1.0);

    expect(
      resolveVoiceAudioGain({
        scope: 'PROXIMITY',
        distanceMeters: 75,
        isSenderMuted: false,
        isLocallyMuted: false,
        hasActiveDirectCallWithSender: true,
      })
    ).toBe(1.0);

    expect(
      resolveVoiceAudioGain({
        scope: 'DIRECT',
        distanceMeters: 2,
        isSenderMuted: false,
        isLocallyMuted: true,
        hasActiveDirectCallWithSender: true,
      })
    ).toBe(0.0);
  });

  it('ducks nearby courtyard voices while engaged in another private 1-1 voice call', () => {
    const ducked = resolveVoiceAudioGain({
      scope: 'PROXIMITY',
      distanceMeters: 3,
      isSenderMuted: false,
      isLocallyMuted: false,
      hasActiveDirectCallWithSender: false,
      duckWhenInOtherDirectCall: true,
    });
    expect(ducked).toBeCloseTo(0.25, 4);
  });

  it('isolates outbound mic routing strictly to direct peer when publicMicEnabled is false', () => {
    const privateOnly = {
      publicMicEnabled: false,
      activeDirectPeerId: 'monk_direct_peer',
      isDirectCallSelfMuted: false,
    };
    expect(shouldSendOutboundMicToPeer('monk_direct_peer', privateOnly)).toBe(true);
    expect(shouldSendOutboundMicToPeer('monk_nearby_bystander', privateOnly)).toBe(false);

    const mutedPrivate = {
      publicMicEnabled: false,
      activeDirectPeerId: 'monk_direct_peer',
      isDirectCallSelfMuted: true,
    };
    expect(shouldSendOutboundMicToPeer('monk_direct_peer', mutedPrivate)).toBe(false);
    expect(shouldSendOutboundMicToPeer('monk_nearby_bystander', mutedPrivate)).toBe(false);

    const publicAndPrivate = {
      publicMicEnabled: true,
      activeDirectPeerId: 'monk_direct_peer',
      isDirectCallSelfMuted: false,
    };
    expect(shouldSendOutboundMicToPeer('monk_direct_peer', publicAndPrivate)).toBe(true);
    expect(shouldSendOutboundMicToPeer('monk_nearby_bystander', publicAndPrivate)).toBe(true);
  });
});
