import React from 'react';
import { ArrowLeft, Maximize2, RotateCw, Smartphone, X } from 'lucide-react';
import type { MobileLayoutProfile } from '../canvas/domain/mobilePlayMode';

interface MobilePlayOverlayProps {
  profile: MobileLayoutProfile;
  isFullscreen: boolean;
  hasUserExited: boolean;
  showPostExitBar: boolean;
  isExitedStandby: boolean;
  onEnterFullscreenLandscape: () => void;
  onBackExit: () => void;
  onLeavePage: () => void;
  onDismissRotatePrompt: () => void;
  onDismissPostExitBar: () => void;
  onResumeFromStandby: () => void;
}

export const MobilePlayOverlay: React.FC<MobilePlayOverlayProps> = ({
  profile,
  isFullscreen,
  hasUserExited,
  showPostExitBar,
  isExitedStandby,
  onEnterFullscreenLandscape,
  onBackExit,
  onLeavePage,
  onDismissRotatePrompt,
  onDismissPostExitBar,
  onResumeFromStandby,
}) => {
  // 1. Màn hình chờ yên tĩnh sau khi người chơi nhấn Back để thoát hẳn
  if (isExitedStandby) {
    return (
      <div className="fixed inset-0 z-[70] bg-stone-950/96 backdrop-blur-2xl flex items-center justify-center p-4 zen-safe-top zen-safe-bottom zen-safe-x pointer-events-auto">
        <div className="anime-glass-panel max-w-md w-full rounded-3xl p-6 sm:p-8 border-2 border-pink-400/40 shadow-2xl text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-pink-500/30 to-purple-600/30 border border-pink-400/40 flex items-center justify-center text-3xl shadow-lg">
            ⛩️
          </div>
          <h2 className="font-heading font-black text-lg sm:text-xl text-amber-200 text-balance">
            Đã Thoát Chế Độ Chơi
          </h2>
          <p className="text-xs sm:text-sm text-stone-300 font-serif text-pretty leading-relaxed">
            Tâm an vạn sự an. Bạn có thể đóng thẻ trình duyệt, quay lại trang trước hoặc tiếp tục trở vào Chùa Sơn Tự bất cứ lúc nào.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              data-no-auto-fullscreen="true"
              onClick={onLeavePage}
              className="zen-touch-target flex-1 px-4 py-2.5 rounded-2xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-stone-100 font-heading font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Quay Lại Trang Trước</span>
            </button>
            <button
              type="button"
              data-no-auto-fullscreen="true"
              onClick={onResumeFromStandby}
              className="zen-touch-target flex-1 px-4 py-2.5 rounded-2xl anime-btn-primary font-heading font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
              <span>Vào Lại Toàn Màn Hình</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* 2. Nhắc xoay ngang & chạm để mở Full Màn Hình khi truy cập từ điện thoại ở chế độ dọc */}
      {profile.needsOrientationPrompt && !hasUserExited && (
        <div className="fixed inset-0 z-[60] bg-stone-950/88 backdrop-blur-xl flex items-center justify-center p-4 zen-safe-top zen-safe-bottom zen-safe-x pointer-events-auto">
          <div className="anime-glass-panel max-w-sm w-full rounded-3xl p-5 sm:p-6 border-2 border-pink-400/50 shadow-2xl text-center space-y-4">
            {/* Nút Back / Thoát nổi bật góc trên card */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                data-no-auto-fullscreen="true"
                onClick={onBackExit}
                className="zen-touch-target px-3 py-1.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-400/50 text-rose-100 text-xs font-heading font-bold flex items-center gap-1.5 cursor-pointer transition"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Thoát / Quay lại</span>
              </button>
              <span className="text-[11px] font-serif text-pink-200/80 px-2.5 py-1 rounded-full bg-pink-500/15 border border-pink-400/30">
                Chế Độ Điện Thoại
              </span>
            </div>

            <div className="py-2 flex flex-col items-center">
              <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-pink-500/25 to-purple-500/25 border border-pink-400/40 flex items-center justify-center mb-3 shadow-inner">
                <Smartphone className="w-8 h-8 text-pink-300 rotate-90 transition-transform" aria-hidden="true" />
                <RotateCw className="w-4 h-4 text-amber-300 absolute -top-1.5 -right-1.5 animate-spin" style={{ animationDuration: '4s' }} aria-hidden="true" />
              </div>
              <h2 className="font-heading font-black text-base sm:text-lg text-amber-200 text-balance">
                Xoay Ngang &amp; Toàn Màn Hình
              </h2>
              <p className="text-xs text-stone-300 font-serif mt-1.5 text-pretty leading-relaxed">
                Chạm nút bên dưới để tự động mở toàn màn hình và xoay ngang, giúp điều khiển nhân vật 3D mượt mà hơn.
              </p>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={onEnterFullscreenLandscape}
                className="zen-touch-target w-full py-3 px-4 rounded-2xl anime-btn-primary font-heading font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" aria-hidden="true" />
                <span>Mở Toàn Màn Hình Ngang</span>
              </button>

              <button
                type="button"
                data-no-auto-fullscreen="true"
                onClick={onDismissRotatePrompt}
                className="zen-touch-target w-full py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-stone-300 text-xs font-serif cursor-pointer transition"
              >
                Tiếp tục ở chế độ hiện tại
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Thanh nổi nhỏ khi đang ở màn hình ngang trên điện thoại nhưng trình duyệt chờ cử chỉ chạm vào Fullscreen */}
      {profile.isPhoneViewport &&
        profile.isLandscape &&
        !isFullscreen &&
        !hasUserExited &&
        !showPostExitBar && (
          <div className="fixed top-14 left-1/2 -translate-x-1/2 z-40 pointer-events-auto zen-safe-top">
            <button
              type="button"
              onClick={onEnterFullscreenLandscape}
              className="zen-touch-target px-3.5 py-1.5 rounded-full bg-gradient-to-r from-pink-500/90 to-purple-600/90 hover:from-pink-400 hover:to-purple-500 text-white border border-white/40 shadow-xl text-xs font-heading font-black flex items-center gap-1.5 cursor-pointer backdrop-blur-md"
            >
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Chạm Để Full Màn Hình</span>
            </button>
          </div>
        )}

      {/* 4. Thanh thông báo gọn sau khi người chơi nhấn Back để thoát Full Màn Hình */}
      {showPostExitBar && (
        <div className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-50 pointer-events-auto max-w-[94vw] zen-safe-top">
          <div className="anime-glass-panel border border-rose-400/50 px-3 py-1.5 rounded-2xl shadow-2xl flex items-center gap-2 text-xs">
            <span className="text-stone-200 font-serif hidden xs:inline">
              Đã thoát toàn màn hình
            </span>
            <button
              type="button"
              data-no-auto-fullscreen="true"
              onClick={onLeavePage}
              className="zen-touch-target px-2.5 py-1 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white font-heading font-bold flex items-center gap-1 cursor-pointer transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Rời Trang</span>
            </button>
            <button
              type="button"
              data-no-auto-fullscreen="true"
              onClick={onEnterFullscreenLandscape}
              className="zen-touch-target px-2.5 py-1 rounded-xl bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-amber-200 font-heading font-bold flex items-center gap-1 cursor-pointer transition"
            >
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Full Màn Hình</span>
            </button>
            <button
              type="button"
              data-no-auto-fullscreen="true"
              onClick={onDismissPostExitBar}
              aria-label="Đóng thanh thông báo thoát toàn màn hình"
              className="zen-touch-target p-1 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
