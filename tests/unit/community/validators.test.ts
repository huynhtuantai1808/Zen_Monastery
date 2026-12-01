import { describe, expect, it } from 'vitest';
import {
  validateChatMessage,
  validateDirectChatTarget,
  validatePlayerAppearance,
  validatePositionUpdate,
  validateSessionId,
  validateVoiceState,
  validateWebRtcSignal,
} from '../../../src/community/domain/validators';
import { MAX_CHAT_LENGTH, MAX_SIGNAL_PAYLOAD_BYTES, SANCTUARY_BOUNDS } from '../../../src/community/domain/entities';

describe('Strict Input Validators (Constitution III)', () => {
  describe('validateSessionId', () => {
    it('accepts valid alphanumeric/dash/underscore session IDs', () => {
      const res = validateSessionId('monk_sess-1234ABCD');
      expect(res).toEqual({ ok: true, value: 'monk_sess-1234ABCD' });
    });

    it('rejects empty, too short, or malicious session IDs', () => {
      expect(validateSessionId('')).toMatchObject({ ok: false, code: 'INVALID_SESSION_ID' });
      expect(validateSessionId('short')).toMatchObject({ ok: false, code: 'INVALID_SESSION_ID' });
      expect(validateSessionId('<script>alert(1)</script>')).toMatchObject({ ok: false });
      expect(validateSessionId(12345678)).toMatchObject({ ok: false });
    });
  });

  describe('validatePlayerAppearance', () => {
    it('sanitizes HTML brackets/control chars and clamps name to 24 chars', () => {
      const res = validatePlayerAppearance({
        name: '  <b>Tuệ\nTâm\u0007</b>   Hành Giả Quá Dài Tên  ',
        gender: 'female',
        robeColor: 'bach',
        hairStyle: 'bun',
        accessory: 'hat',
      });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.name.includes('<')).toBe(false);
        expect(res.value.name.length).toBeLessThanOrEqual(24);
        expect(res.value.robeColor).toBe('bach');
      }
    });

    it('falls back invalid enums cleanly and assigns default dharma name when stripped empty', () => {
      const res = validatePlayerAppearance({
        name: '<><>',
        gender: 'alien',
        robeColor: 'neon',
        hairStyle: 'mohawk',
        accessory: 'laser',
      });
      expect(res).toEqual({
        ok: true,
        value: {
          name: 'Hành Giả',
          gender: 'male',
          robeColor: 'lam',
          hairStyle: 'short',
          accessory: 'beads',
        },
      });
    });
  });

  describe('validatePositionUpdate', () => {
    it('rejects NaN, Infinity, or missing numeric coordinates', () => {
      expect(validatePositionUpdate({ x: NaN, y: 0.42, z: 0, yaw: 0 })).toMatchObject({ ok: false, code: 'NON_FINITE_COORDINATE' });
      expect(validatePositionUpdate({ x: 0, y: Infinity, z: 0, yaw: 0 })).toMatchObject({ ok: false, code: 'NON_FINITE_COORDINATE' });
      expect(validatePositionUpdate({ x: '10', y: 0, z: 0, yaw: 0 })).toMatchObject({ ok: false });
      expect(validatePositionUpdate(null)).toMatchObject({ ok: false });
    });

    it('clamps out-of-bounds coordinates inside temple boundaries and normalizes yaw', () => {
      const res = validatePositionUpdate({
        x: 999,
        y: -50,
        z: -999,
        yaw: Math.PI * 3,
        pose: 'INVALID_POSE',
        isMoving: 1,
      });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.x).toBe(SANCTUARY_BOUNDS.maxX);
        expect(res.value.y).toBe(SANCTUARY_BOUNDS.minY);
        expect(res.value.z).toBe(SANCTUARY_BOUNDS.minZ);
        expect(res.value.yaw).toBeGreaterThanOrEqual(-Math.PI);
        expect(res.value.yaw).toBeLessThanOrEqual(Math.PI);
        expect(res.value.pose).toBe('STAND');
        expect(res.value.isMoving).toBe(true);
      }
    });
  });

  describe('validateChatMessage', () => {
    it('rejects non-string, blank whitespace, and over-limit messages', () => {
      expect(validateChatMessage(123)).toMatchObject({ ok: false, code: 'INVALID_CHAT_TYPE' });
      expect(validateChatMessage('   \n\t  ')).toMatchObject({ ok: false, code: 'EMPTY_MESSAGE' });
      expect(validateChatMessage('a'.repeat(MAX_CHAT_LENGTH + 1))).toMatchObject({
        ok: false,
        code: 'MESSAGE_TOO_LONG',
      });
    });

    it('strips HTML angle brackets and control chars from valid messages', () => {
      const res = validateChatMessage('  Nam Mô <script>A Di Đà</script> Phật!  ');
      expect(res).toEqual({ ok: true, value: 'Nam Mô scriptA Di Đà/script Phật!' });
    });
  });

  describe('validateDirectChatTarget', () => {
    it('forbids messaging or calling oneself', () => {
      expect(validateDirectChatTarget('peer_12345678', 'peer_12345678')).toMatchObject({
        ok: false,
        code: 'SELF_TARGET_FORBIDDEN',
      });
    });

    it('accepts distinct valid session IDs', () => {
      expect(validateDirectChatTarget('peer_12345678', 'peer_87654321')).toEqual({
        ok: true,
        value: { fromSessionId: 'peer_12345678', toSessionId: 'peer_87654321' },
      });
    });
  });

  describe('validateVoiceState & validateWebRtcSignal', () => {
    it('validates voice state cleanly', () => {
      expect(validateVoiceState({ publicMicEnabled: true, activeDirectPeerId: 'peer_12345678', isSpeaking: false })).toEqual({
        ok: true,
        value: { publicMicEnabled: true, activeDirectPeerId: 'peer_12345678', isSpeaking: false },
      });
      expect(validateVoiceState({ publicMicEnabled: true, activeDirectPeerId: 'bad', isSpeaking: false })).toMatchObject({
        ok: false,
      });
    });

    it('rejects oversized WebRTC signal payloads and invalid signal types', () => {
      expect(
        validateWebRtcSignal({
          fromSessionId: 'peer_12345678',
          toSessionId: 'peer_87654321',
          scope: 'DIRECT',
          signalType: 'call_request',
          payload: 'x'.repeat(MAX_SIGNAL_PAYLOAD_BYTES + 1),
        })
      ).toMatchObject({ ok: false, code: 'SIGNAL_PAYLOAD_TOO_LARGE' });

      expect(
        validateWebRtcSignal({
          fromSessionId: 'peer_12345678',
          toSessionId: 'peer_87654321',
          scope: 'DIRECT',
          signalType: 'unknown_signal',
        })
      ).toMatchObject({ ok: false, code: 'INVALID_SIGNAL_TYPE' });
    });
  });
});
