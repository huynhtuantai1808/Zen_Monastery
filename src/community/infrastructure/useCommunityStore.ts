import { create } from 'zustand';
import {
  MAX_PUBLIC_HISTORY,
  type ChatMessage,
  type CommunityConnectionState,
  type DirectVoiceCallSession,
  type EphemeralPlayerSession,
  type PlayerVoiceState,
} from '../domain/entities';
import type { CoalescedPresenceUpdate } from '../domain/eventCoalescer';

interface CommunityState {
  connectionState: CommunityConnectionState;
  selfSessionId: string | null;
  playersById: Record<string, EphemeralPlayerSession>;
  publicMessages: ChatMessage[];
  directThreads: Record<string, ChatMessage[]>;
  unreadDirectByPeer: Record<string, number>;
  activeDirectPeerId: string | null;
  directCall: DirectVoiceCallSession | null;
  publicMicEnabled: boolean;
  isSelfSpeaking: boolean;
  mutedPeerIds: Record<string, boolean>;
  toastError: string | null;

  setConnectionState: (state: CommunityConnectionState) => void;
  setSelfSessionId: (id: string) => void;
  applyWorldSnapshot: (selfSessionId: string, players: EphemeralPlayerSession[], messages: ChatMessage[]) => void;
  upsertPlayer: (player: EphemeralPlayerSession) => void;
  applyPresenceBatch: (updates: CoalescedPresenceUpdate[]) => void;
  markPlayerGrace: (sessionId: string, disconnectedAt: number) => void;
  expirePlayer: (sessionId: string) => void;
  appendPublicMessage: (msg: ChatMessage) => void;
  appendDirectMessage: (peerSessionId: string, msg: ChatMessage) => void;
  openDirectChat: (peerSessionId: string | null) => void;
  setDirectCall: (call: DirectVoiceCallSession | null) => void;
  setPublicMicEnabled: (enabled: boolean) => void;
  setSelfSpeaking: (speaking: boolean) => void;
  toggleMutePeer: (peerSessionId: string) => void;
  setToastError: (msg: string | null) => void;
  setLocalVoiceState: (sessionId: string, voiceState: PlayerVoiceState) => void;
}

export const useCommunityStore = create<CommunityState>((set) => ({
  connectionState: 'OFFLINE_SOLO',
  selfSessionId: null,
  playersById: {},
  publicMessages: [],
  directThreads: {},
  unreadDirectByPeer: {},
  activeDirectPeerId: null,
  directCall: null,
  publicMicEnabled: false,
  isSelfSpeaking: false,
  mutedPeerIds: {},
  toastError: null,

  setConnectionState: (connectionState) => set({ connectionState }),
  setSelfSessionId: (selfSessionId) => set({ selfSessionId }),

  applyWorldSnapshot: (selfSessionId, players, recentMessages) =>
    set(() => {
      const nextMap: Record<string, EphemeralPlayerSession> = {};
      for (let i = 0; i < players.length; i++) {
        nextMap[players[i].sessionId] = players[i];
      }
      return {
        selfSessionId,
        playersById: nextMap,
        publicMessages: recentMessages.slice(-MAX_PUBLIC_HISTORY),
      };
    }),

  upsertPlayer: (player) =>
    set((state) => ({
      playersById: {
        ...state.playersById,
        [player.sessionId]: player,
      },
    })),

  applyPresenceBatch: (updates) =>
    set((state) => {
      let changed = false;
      const nextMap = { ...state.playersById };
      for (let i = 0; i < updates.length; i++) {
        const u = updates[i];
        const prev = nextMap[u.sessionId];
        if (!prev) continue;
        changed = true;
        nextMap[u.sessionId] = {
          ...prev,
          transform: u.transform,
          voiceState: u.voiceState,
          status: u.status,
          lastActiveAt: u.updatedAt,
          disconnectedAt: u.status === 'ACTIVE' ? null : prev.disconnectedAt,
        };
      }
      return changed ? { playersById: nextMap } : state;
    }),

  markPlayerGrace: (sessionId, disconnectedAt) =>
    set((state) => {
      const prev = state.playersById[sessionId];
      if (!prev) return state;
      return {
        playersById: {
          ...state.playersById,
          [sessionId]: {
            ...prev,
            status: 'DISCONNECTED_GRACE',
            transform: { ...prev.transform, isMoving: false },
            voiceState: { publicMicEnabled: false, activeDirectPeerId: null, isSpeaking: false },
            disconnectedAt,
          },
        },
        directCall:
          state.directCall?.peerSessionId === sessionId ? null : state.directCall,
      };
    }),

  expirePlayer: (sessionId) =>
    set((state) => {
      if (!state.playersById[sessionId]) return state;
      const nextMap = { ...state.playersById };
      delete nextMap[sessionId];
      const nextUnread = { ...state.unreadDirectByPeer };
      delete nextUnread[sessionId];
      return {
        playersById: nextMap,
        unreadDirectByPeer: nextUnread,
        activeDirectPeerId: state.activeDirectPeerId === sessionId ? null : state.activeDirectPeerId,
        directCall: state.directCall?.peerSessionId === sessionId ? null : state.directCall,
      };
    }),

  appendPublicMessage: (msg) =>
    set((state) => ({
      publicMessages: [...state.publicMessages, msg].slice(-MAX_PUBLIC_HISTORY),
    })),

  appendDirectMessage: (peerSessionId, msg) =>
    set((state) => {
      const prevThread = state.directThreads[peerSessionId] ?? [];
      const isViewing = state.activeDirectPeerId === peerSessionId;
      return {
        directThreads: {
          ...state.directThreads,
          [peerSessionId]: [...prevThread, msg].slice(-80),
        },
        unreadDirectByPeer: isViewing
          ? state.unreadDirectByPeer
          : {
              ...state.unreadDirectByPeer,
              [peerSessionId]: (state.unreadDirectByPeer[peerSessionId] ?? 0) + 1,
            },
      };
    }),

  openDirectChat: (peerSessionId) =>
    set((state) => {
      if (!peerSessionId) return { activeDirectPeerId: null };
      const nextUnread = { ...state.unreadDirectByPeer };
      delete nextUnread[peerSessionId];
      return {
        activeDirectPeerId: peerSessionId,
        unreadDirectByPeer: nextUnread,
      };
    }),

  setDirectCall: (directCall) => set({ directCall }),
  setPublicMicEnabled: (publicMicEnabled) => set({ publicMicEnabled }),
  setSelfSpeaking: (isSelfSpeaking) => set({ isSelfSpeaking }),

  toggleMutePeer: (peerSessionId) =>
    set((state) => ({
      mutedPeerIds: {
        ...state.mutedPeerIds,
        [peerSessionId]: !state.mutedPeerIds[peerSessionId],
      },
    })),

  setToastError: (toastError) => set({ toastError }),

  setLocalVoiceState: (sessionId, voiceState) =>
    set((state) => {
      const prev = state.playersById[sessionId];
      if (!prev) return state;
      return {
        playersById: {
          ...state.playersById,
          [sessionId]: { ...prev, voiceState },
        },
      };
    }),
}));
