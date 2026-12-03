import React, { useState, useRef, useEffect } from 'react';
import { Phone, PhoneOff, Mic, MicOff, Volume2, VolumeX, Send, X } from 'lucide-react';
import { communitySessionService } from '../../community/application/CommunitySessionService';
import { MAX_CHAT_LENGTH } from '../../community/domain/entities';
import { useCommunityStore } from '../../community/infrastructure/useCommunityStore';

export interface DirectChatPanelProps {
  readonly panelWidthPx?: number;
  readonly bodyMaxHeightPx?: number;
}

export const DirectChatPanel: React.FC<DirectChatPanelProps> = ({
  panelWidthPx = 344,
  bodyMaxHeightPx = 192,
}) => {
  const activePeerId = useCommunityStore((s) => s.activeDirectPeerId);
  const selfSessionId = useCommunityStore((s) => s.selfSessionId);
  const playersById = useCommunityStore((s) => s.playersById);
  const directThreads = useCommunityStore((s) => s.directThreads);
  const directCall = useCommunityStore((s) => s.directCall);
  const mutedPeerIds = useCommunityStore((s) => s.mutedPeerIds);

  const [draft, setDraft] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const peer = activePeerId ? playersById[activePeerId] : undefined;
  const messages = activePeerId ? directThreads[activePeerId] ?? [] : [];

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, activePeerId]);

  if (!activePeerId || !peer) return null;

  const isCallWithThisPeer = directCall?.peerSessionId === activePeerId;
  const callStatus = isCallWithThisPeer ? directCall.status : 'IDLE';
  const isPeerMuted = Boolean(mutedPeerIds[activePeerId]);
  const isGrace = peer.status === 'DISCONNECTED_GRACE';

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const res = communitySessionService.sendDirectMessage(activePeerId, draft);
    if (!res.ok) {
      setInputError(res.reason);
      return;
    }
    setInputError(null);
    setDraft('');
  };

  const handleDirectVoiceToggle = () => {
    if (callStatus === 'IDLE') {
      void communitySessionService.requestDirectVoiceCall(activePeerId);
    } else if (callStatus === 'RINGING_IN') {
      void communitySessionService.acceptDirectVoiceCall();
    } else {
      communitySessionService.endDirectVoiceCall();
    }
  };

  return (
    <div
      style={{ width: `${panelWidthPx}px` }}
      className="max-w-[calc(100vw-1rem)] anime-glass-panel border border-pink-400/50 rounded-2xl shadow-2xl bg-stone-950/92 backdrop-blur-xl overflow-hidden flex flex-col shrink-0"
    >
      {/* Header */}
      <div className="px-4 py-2.5 bg-gradient-to-r from-purple-950/90 to-stone-900/90 border-b border-pink-400/30 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isGrace ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
            />
            <span className="font-heading font-bold text-xs text-amber-100 truncate">
              Chat riêng · {peer.appearance.name}
            </span>
          </div>
          <div className="text-[10px] text-pink-200/80 font-serif truncate mt-0.5">
            {isGrace
              ? 'Tạm vắng (giữ nhân vật 10 phút)'
              : callStatus === 'CONNECTED'
                ? 'Đang bật Voice riêng 1-1'
                : 'Thoại riêng hoạt động mọi khoảng cách'}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Mute listening to this peer */}
          <button
            type="button"
            onClick={() => communitySessionService.togglePeerMute(activePeerId)}
            title={isPeerMuted ? 'Bật nghe đồng tu này' : 'Tắt tiếng đồng tu này'}
            className={`p-1.5 rounded-xl border transition cursor-pointer ${
              isPeerMuted
                ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                : 'bg-stone-800/80 border-stone-700 text-stone-300 hover:text-white'
            }`}
          >
            {isPeerMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          {/* Self mute button inside connected 1-1 call */}
          {callStatus === 'CONNECTED' && isCallWithThisPeer && (
            <button
              type="button"
              onClick={() => communitySessionService.toggleDirectCallMute()}
              title={directCall.isSelfMuted ? 'Mở micro của bạn' : 'Tắt micro của bạn'}
              className={`p-1.5 rounded-xl border transition cursor-pointer ${
                directCall.isSelfMuted
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
              }`}
            >
              {directCall.isSelfMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
          )}

          {/* Dedicated 1-1 Direct Voice Toggle inside Private Chat */}
          <button
            type="button"
            disabled={isGrace}
            onClick={handleDirectVoiceToggle}
            title={
              callStatus === 'IDLE'
                ? 'Bật Voice riêng trong khung chat cá nhân'
                : callStatus === 'RINGING_IN'
                  ? 'Chấp nhận Voice riêng'
                  : 'Tắt cuộc gọi Voice riêng'
            }
            className={`px-2.5 py-1 rounded-xl border text-[11px] font-heading font-bold flex items-center gap-1 transition cursor-pointer ${
              isGrace
                ? 'opacity-40 cursor-not-allowed bg-stone-800 border-stone-700 text-stone-400'
                : callStatus === 'CONNECTED'
                  ? 'bg-rose-600/85 hover:bg-rose-500 border-rose-300 text-white'
                  : callStatus === 'RINGING_OUT'
                    ? 'bg-amber-500/85 hover:bg-rose-500 border-amber-300 text-stone-950 animate-pulse'
                    : 'bg-emerald-600/85 hover:bg-emerald-500 border-emerald-300 text-white'
            }`}
          >
            {callStatus === 'CONNECTED' || callStatus === 'RINGING_OUT' ? (
              <PhoneOff className="w-3 h-3 shrink-0" />
            ) : (
              <Phone className="w-3 h-3 shrink-0" />
            )}
            <span>
              {callStatus === 'CONNECTED'
                ? 'Tắt Voice'
                : callStatus === 'RINGING_OUT'
                  ? 'Đang gọi'
                  : callStatus === 'RINGING_IN'
                    ? 'Nghe'
                    : 'Voice'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => useCommunityStore.getState().openDirectChat(null)}
            className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            title="Đóng chat cá nhân"
            aria-label="Đóng chat cá nhân"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Message List */}
      <div
        ref={scrollRef}
        style={{ maxHeight: `${bodyMaxHeightPx}px`, minHeight: '96px' }}
        className="overflow-y-auto px-3.5 py-3 space-y-2 text-xs bg-stone-950/60"
      >
        {messages.length === 0 ? (
          <div className="min-h-[76px] flex items-center justify-center text-center text-stone-400 font-serif italic px-3 py-2">
            Chưa có tin nhắn riêng. Hãy gửi lời chào hoặc nhấn nút Voice phía trên để trò chuyện trực tiếp.
          </div>
        ) : (
          messages.map((m) => {
            const isSelf = m.fromSessionId === selfSessionId;
            return (
              <div key={m.id} className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] min-w-0 px-3 py-2 rounded-2xl break-words [overflow-wrap:anywhere] ${
                    isSelf
                      ? 'bg-pink-600/40 border border-pink-400/40 text-amber-50'
                      : 'bg-stone-800/90 border border-stone-700 text-stone-100'
                  }`}
                >
                  <div className="text-[10px] font-bold text-amber-300/95 mb-0.5 leading-tight">
                    {isSelf ? 'Bạn' : m.fromName}
                  </div>
                  <div className="leading-relaxed whitespace-pre-wrap">{m.text}</div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {inputError && (
        <div className="px-3.5 py-1.5 bg-rose-950/80 text-rose-200 text-[10px] border-t border-rose-500/30 shrink-0">
          {inputError}
        </div>
      )}

      {/* Input */}
      <form
        onSubmit={handleSend}
        className="px-3 py-2.5 border-t border-pink-400/20 bg-stone-900/90 flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={draft}
          maxLength={MAX_CHAT_LENGTH}
          onChange={(e) => {
            setDraft(e.target.value);
            if (inputError) setInputError(null);
          }}
          placeholder={isGrace ? 'Đồng tu đang tạm vắng...' : 'Nhắn riêng cho đồng tu...'}
          className="flex-1 min-w-0 bg-stone-950/90 border border-stone-700 focus:border-pink-400 rounded-xl px-3 py-2 text-xs text-stone-100 placeholder-stone-400 outline-none"
        />
        <button
          type="submit"
          className="p-2 rounded-xl bg-pink-500 hover:bg-pink-400 text-white transition cursor-pointer shrink-0 flex items-center justify-center"
          title="Gửi tin nhắn riêng"
          aria-label="Gửi tin nhắn riêng"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
