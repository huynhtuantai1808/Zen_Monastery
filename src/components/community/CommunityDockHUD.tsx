import React, { useState, useRef, useEffect } from 'react';
import {
  MessageSquare,
  Users,
  Mic,
  MicOff,
  Send,
  ChevronDown,
  PhoneIncoming,
  PhoneOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { computeCommunityChatLayout } from '../../canvas/domain/communityChatLayout';
import { communitySessionService } from '../../community/application/CommunitySessionService';
import { MAX_CHAT_LENGTH } from '../../community/domain/entities';
import { useCommunityStore } from '../../community/infrastructure/useCommunityStore';
import { useMobilePlayMode } from '../../services/mobileViewportService';
import { DirectChatPanel } from './DirectChatPanel';

export const CommunityDockHUD: React.FC = () => {
  const connectionState = useCommunityStore((s) => s.connectionState);
  const selfSessionId = useCommunityStore((s) => s.selfSessionId);
  const playersById = useCommunityStore((s) => s.playersById);
  const publicMessages = useCommunityStore((s) => s.publicMessages);
  const unreadDirectByPeer = useCommunityStore((s) => s.unreadDirectByPeer);
  const activeDirectPeerId = useCommunityStore((s) => s.activeDirectPeerId);
  const directCall = useCommunityStore((s) => s.directCall);
  const publicMicEnabled = useCommunityStore((s) => s.publicMicEnabled);
  const isSelfSpeaking = useCommunityStore((s) => s.isSelfSpeaking);
  const mutedPeerIds = useCommunityStore((s) => s.mutedPeerIds);
  const toastError = useCommunityStore((s) => s.toastError);

  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'CHAT' | 'PEERS'>('CHAT');
  const [publicDraft, setPublicDraft] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const msgEndRef = useRef<HTMLDivElement | null>(null);

  const { profile } = useMobilePlayMode();
  const chatLayout = computeCommunityChatLayout({
    viewportWidth: profile.width,
    viewportHeight: profile.height,
    isCompactLandscape: profile.isCompactLandscape,
    hasDirectPanel: Boolean(activeDirectPeerId),
    hasPublicPanel: isExpanded,
  });

  useEffect(() => {
    if (isExpanded && activeTab === 'CHAT' && msgEndRef.current) {
      msgEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [publicMessages.length, isExpanded, activeTab]);

  useEffect(() => {
    if (!toastError) return;
    const t = window.setTimeout(() => useCommunityStore.getState().setToastError(null), 4000);
    return () => window.clearTimeout(t);
  }, [toastError]);

  const allPlayers = Object.values(playersById);
  const otherPlayers = allPlayers.filter((p) => p.sessionId !== selfSessionId);
  const totalOnline = Math.max(1, allPlayers.length);
  const totalUnreadDirect = Object.values(unreadDirectByPeer).reduce((acc, n) => acc + n, 0);

  const handleSendPublic = (e: React.FormEvent) => {
    e.preventDefault();
    const res = communitySessionService.sendPublicChat(publicDraft);
    if (!res.ok) {
      setChatError(res.reason);
      return;
    }
    setChatError(null);
    setPublicDraft('');
  };

  return (
    <div
      style={{ maxHeight: 'calc(100dvh - 4.75rem)' }}
      className="fixed bottom-16 sm:bottom-18 right-2 sm:right-5 zen-safe-x z-30 max-w-[calc(100vw-1rem)] pointer-events-auto flex flex-col items-end gap-2 zen-landscape-community-dock"
    >
      {/* Incoming 1-1 Direct Call Prompt */}
      {directCall?.status === 'RINGING_IN' && (
        <div
          style={{ width: `${chatLayout.panelWidthPx}px` }}
          className="max-w-[calc(100vw-1rem)] anime-glass-panel border-2 border-emerald-400/70 bg-stone-950/95 rounded-2xl px-3.5 py-2.5 shadow-2xl flex items-center justify-between gap-2 shrink-0 animate-bounce"
        >
          <div className="min-w-0 flex-1">
            <div className="text-xs font-heading font-bold text-emerald-300 flex items-center gap-1.5">
              <PhoneIncoming className="w-4 h-4 shrink-0" />
              <span className="truncate">Lời mời Voice riêng từ {directCall.peerName}</span>
            </div>
            <div className="text-[10px] text-stone-300 font-serif mt-0.5 truncate">
              Trò chuyện trực tiếp qua khung chat cá nhân
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void communitySessionService.acceptDirectVoiceCall()}
              className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-[11px] font-bold cursor-pointer"
            >
              Nghe
            </button>
            <button
              type="button"
              onClick={() => communitySessionService.rejectDirectVoiceCall()}
              className="p-1.5 rounded-xl bg-rose-600/80 hover:bg-rose-500 text-white cursor-pointer"
              title="Từ chối"
              aria-label="Từ chối cuộc gọi"
            >
              <PhoneOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toastError && (
        <div className="max-w-xs px-3.5 py-2 rounded-xl bg-amber-950/95 border border-amber-400/60 text-amber-200 text-xs shadow-xl shrink-0">
          {toastError}
        </div>
      )}

      {/* Private 1-1 Direct Chat Panel (with inline Voice Toggle) */}
      {activeDirectPeerId && (
        <DirectChatPanel
          panelWidthPx={chatLayout.directPanelWidthPx}
          bodyMaxHeightPx={chatLayout.directBodyMaxHeightPx}
        />
      )}

      {/* Main Community Panel (Public Channel + Online Peers List) */}
      {isExpanded && (
        <div
          style={{ width: `${chatLayout.panelWidthPx}px` }}
          className="max-w-[calc(100vw-1rem)] anime-glass-panel border border-pink-400/40 rounded-2xl shadow-2xl bg-stone-950/92 backdrop-blur-xl overflow-hidden flex flex-col shrink-0"
        >
          {/* Header & Tabs */}
          <div className="px-3.5 py-2.5 bg-stone-900/90 border-b border-pink-400/25 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setActiveTab('CHAT')}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-heading font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                  activeTab === 'CHAT'
                    ? 'bg-pink-500/30 text-pink-100 border border-pink-400/50'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span>Kênh Cộng Đồng</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('PEERS')}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-heading font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                  activeTab === 'PEERS'
                    ? 'bg-amber-500/25 text-amber-100 border border-amber-400/50'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>Đồng Tu ({otherPlayers.length})</span>
                {totalUnreadDirect > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] leading-none">
                    {totalUnreadDirect}
                  </span>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
              title="Thu gọn"
              aria-label="Thu gọn bảng cộng đồng"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          {activeTab === 'CHAT' ? (
            <>
              <div
                style={{ maxHeight: `${chatLayout.publicBodyMaxHeightPx}px`, minHeight: '96px' }}
                className="overflow-y-auto px-3.5 py-3 space-y-2 text-xs"
              >
                {connectionState !== 'CONNECTED' && (
                  <div className="px-3 py-2 rounded-xl bg-stone-900/80 border border-stone-700/70 text-[11px] text-stone-300 font-serif leading-relaxed">
                    Chế độ Cá Nhân (Offline): Chưa kết nối được kênh <code className="text-amber-300">/ws-community</code> tới máy chủ cộng đồng (cổng <code className="text-amber-300">3001</code>).
                  </div>
                )}

                {publicMessages.length === 0 ? (
                  <div className="text-center text-stone-400 font-serif italic py-6 px-2">
                    Chưa có lời chào nào trên Kênh Cộng Đồng.
                  </div>
                ) : (
                  publicMessages.map((msg) => {
                    const isSelf = msg.fromSessionId === selfSessionId;
                    return (
                      <div key={msg.id} className="leading-relaxed break-words [overflow-wrap:anywhere]">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => {
                            if (!isSelf) useCommunityStore.getState().openDirectChat(msg.fromSessionId);
                          }}
                          className={`font-bold mr-1.5 ${
                            isSelf
                              ? 'text-emerald-300 cursor-default'
                              : 'text-amber-300 hover:underline cursor-pointer'
                          }`}
                        >
                          {isSelf ? `${msg.fromName} (Bạn)` : msg.fromName}:
                        </button>
                        <span className="text-stone-100 whitespace-pre-wrap">{msg.text}</span>
                      </div>
                    );
                  })
                )}
                <div ref={msgEndRef} />
              </div>

              {chatError && (
                <div className="px-3.5 py-1.5 bg-rose-950/80 text-rose-200 text-[10px] border-t border-rose-500/30 shrink-0">
                  {chatError}
                </div>
              )}

              <form
                onSubmit={handleSendPublic}
                className="px-3 py-2.5 border-t border-pink-400/20 bg-stone-900/90 flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={publicDraft}
                  maxLength={MAX_CHAT_LENGTH}
                  onChange={(e) => {
                    setPublicDraft(e.target.value);
                    if (chatError) setChatError(null);
                  }}
                  placeholder="Nhắn vào kênh chung cộng đồng..."
                  className="flex-1 min-w-0 bg-stone-950/90 border border-stone-700 focus:border-pink-400 rounded-xl px-3 py-2 text-xs text-stone-100 placeholder-stone-400 outline-none"
                />
                <button
                  type="submit"
                  className="p-2 rounded-xl bg-gradient-to-r from-pink-500 to-purple-500 hover:opacity-90 text-white transition cursor-pointer shrink-0 flex items-center justify-center"
                  title="Gửi lên Kênh Cộng Đồng"
                  aria-label="Gửi lên Kênh Cộng Đồng"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </>
          ) : (
            <div
              style={{ maxHeight: `${chatLayout.publicBodyMaxHeightPx + 44}px`, minHeight: '96px' }}
              className="overflow-y-auto px-3.5 py-3 space-y-2 text-xs"
            >
              {otherPlayers.length === 0 ? (
                <div className="text-center text-stone-400 font-serif italic py-6 px-2">
                  Chưa có đồng tu nào khác đang trong không gian chung.
                </div>
              ) : (
                otherPlayers.map((peer) => {
                  const unread = unreadDirectByPeer[peer.sessionId] ?? 0;
                  const muted = Boolean(mutedPeerIds[peer.sessionId]);
                  const isGrace = peer.status === 'DISCONNECTED_GRACE';
                  return (
                    <div
                      key={peer.sessionId}
                      className="px-3 py-2.5 rounded-xl bg-stone-900/80 border border-stone-800 hover:border-pink-400/40 flex items-center justify-between gap-2 transition"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              isGrace
                                ? 'bg-amber-400'
                                : peer.voiceState.isSpeaking
                                  ? 'bg-emerald-400 animate-ping'
                                  : 'bg-emerald-400'
                            }`}
                          />
                          <span className="font-heading font-bold text-amber-100 truncate">
                            {peer.appearance.name}
                          </span>
                          {unread > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-bold leading-none shrink-0">
                              {unread}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-stone-400 font-serif mt-0.5 truncate">
                          {isGrace ? 'Tạm vắng (giữ 10 phút)' : 'Đang hành hương chung'}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => communitySessionService.togglePeerMute(peer.sessionId)}
                          title={muted ? 'Bỏ tắt tiếng' : 'Tắt tiếng'}
                          className={`p-1.5 rounded-xl border cursor-pointer ${
                            muted
                              ? 'bg-rose-500/20 border-rose-400/40 text-rose-300'
                              : 'bg-stone-800 border-stone-700 text-stone-300 hover:text-white'
                          }`}
                        >
                          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => useCommunityStore.getState().openDirectChat(peer.sessionId)}
                          className="px-2.5 py-1.5 rounded-xl bg-pink-500/25 hover:bg-pink-500/45 border border-pink-400/50 text-pink-100 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          Chat & Voice
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* Compact Control Pill Bar */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={() => void communitySessionService.togglePublicMic()}
          title={
            publicMicEnabled
              ? 'Đang bật Voice công cộng theo khoảng cách gần (Nhấn để tắt)'
              : 'Bật Micro Voice công cộng theo khoảng cách gần'
          }
          aria-label={publicMicEnabled ? 'Tắt Mic Gần' : 'Bật Mic Gần'}
          className={`rounded-2xl border text-xs font-heading font-bold flex items-center justify-center gap-1.5 shadow-xl cursor-pointer transition zen-touch-target ${
            profile.isCompactLandscape ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2'
          } ${
            publicMicEnabled
              ? isSelfSpeaking
                ? 'bg-emerald-500 text-stone-950 border-emerald-200 ring-2 ring-emerald-300/60'
                : 'bg-emerald-600/90 text-white border-emerald-300'
              : 'anime-glass-panel border-pink-400/40 text-stone-200 hover:text-white'
          }`}
        >
          {publicMicEnabled ? <Mic className="w-3.5 h-3.5 shrink-0" /> : <MicOff className="w-3.5 h-3.5 shrink-0" />}
          {!profile.isCompactLandscape && (
            <span className="hidden sm:inline">{publicMicEnabled ? 'Mic Gần: BẬT' : 'Mic Gần'}</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className={`rounded-2xl anime-glass-panel border border-pink-400/40 hover:border-pink-300 font-heading font-bold text-pink-100 flex items-center gap-1.5 sm:gap-2 shadow-xl cursor-pointer transition zen-touch-target whitespace-nowrap ${
            profile.isCompactLandscape ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              connectionState === 'CONNECTED'
                ? 'bg-emerald-400'
                : connectionState === 'CONNECTING'
                  ? 'bg-amber-400 animate-pulse'
                  : 'bg-stone-500'
            }`}
          />
          <Users className="w-3.5 h-3.5 text-pink-300 shrink-0" />
          <span>
            Cộng đồng ({connectionState === 'CONNECTED' ? totalOnline : 'Offline'})
          </span>
          {totalUnreadDirect > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] leading-none">
              {totalUnreadDirect}
            </span>
          )}
        </button>
      </div>
    </div>
  );
};
