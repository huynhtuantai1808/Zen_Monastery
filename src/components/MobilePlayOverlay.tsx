import React from 'react';
import { ArrowLeft, Maximize2, Minimize2, RotateCw, Share, Smartphone, X } from 'lucide-react';
import type { FullscreenStrategy, MobileLayoutProfile } from '../canvas/domain/mobilePlayMode';

interface MobilePlayOverlayProps {
  profile: MobileLayoutProfile;
  fullscreenStrategy: FullscreenStrategy;
  isFullscreen: boolean;
  isImmersiveMode: boolean;
  hasUserExited: boolean;
  showPostExitBar: boolean;
  isExitedStandby: boolean;
  showFullscreenGuide: boolean;
  dismissedFullscreenPill: boolean;
  onEnterFullscreenLandscape: () => void;
  onBackExit: () => void;
  onLeavePage: () => void;
  onDismissRotatePrompt: () => void;
  onDismissPostExitBar: () => void;
  onDismissFullscreenGuide: () => void;
  onDismissFullscreenPill: () => void;
  onToggleImmersiveMode: () => void;
  onOpenFullscreenGuide: () => void;
  onResumeFromStandby: () => void;
}

export const MobilePlayOverlay: React.FC<MobilePlayOverlayProps> = ({
  profile,
  fullscreenStrategy,
  isFullscreen,
  isImmersiveMode,
  hasUserExited,
  showPostExitBar,
  isExitedStandby,
  showFullscreenGuide,
  dismissedFullscreenPill,
  onEnterFullscreenLandscape,
  onBackExit,
  onLeavePage,
  onDismissRotatePrompt,
  onDismissPostExitBar,
  onDismissFullscreenGuide,
  onDismissFullscreenPill,
  onToggleImmersiveMode,
  onOpenFullscreenGuide,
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
                {fullscreenStrategy === 'IOS_HOME_SCREEN'
                  ? 'Hãy tắt Khóa xoay ở Trung tâm điều khiển rồi xoay ngang điện thoại. Để Full Màn Hình 100% trên iPhone, bấm Chia sẻ → Thêm vào Màn hình chính.'
                  : 'Chạm nút bên dưới để tự động mở toàn màn hình và xoay ngang, giúp điều khiển nhân vật 3D mượt mà hơn.'}
              </p>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                data-no-auto-fullscreen="true"
                onClick={onEnterFullscreenLandscape}
                className="zen-touch-target w-full py-3 px-4 rounded-2xl anime-btn-primary font-heading font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" aria-hidden="true" />
                <span>
                  {fullscreenStrategy === 'IOS_HOME_SCREEN'
                    ? 'Hướng Dẫn Full Màn iPhone'
                    : 'Mở Toàn Màn Hình Ngang'}
                </span>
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

      {/* 3. Pill gọn ở giữa hàng 2 khi đang ở màn hình ngang trên điện thoại & chưa vào Full/Immersive/Standalone */}
      {profile.isPhoneViewport &&
        profile.isLandscape &&
        !isFullscreen &&
        !isImmersiveMode &&
        !profile.isStandalone &&
        !hasUserExited &&
        !showPostExitBar &&
        !dismissedFullscreenPill &&
        !showFullscreenGuide && (
          <div className="zen-landscape-subbar zen-safe-top fixed top-[50px] left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex items-center rounded-full bg-gradient-to-r from-pink-500/90 to-purple-600/90 border border-white/40 shadow-xl backdrop-blur-md overflow-hidden">
            <button
              type="button"
              data-no-auto-fullscreen="true"
              onClick={onEnterFullscreenLandscape}
              title={
                fullscreenStrategy === 'IOS_HOME_SCREEN'
                  ? 'Mở rộng Toàn Cảnh tối đa (hoặc xem cách ẩn thanh Safari/Chrome 100%)'
                  : 'Chạm để mở Toàn Màn Hình Ngang'
              }
              className="h-8 sm:h-9 pl-2.5 pr-1.5 text-white text-[11px] font-heading font-black flex items-center gap-1 cursor-pointer hover:bg-white/10 transition whitespace-nowrap"
            >
              <Maximize2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{fullscreenStrategy === 'IOS_HOME_SCREEN' ? 'Mở Rộng Full' : 'Full Màn'}</span>
            </button>
            <button
              type="button"
              data-no-auto-fullscreen="true"
              onClick={onDismissFullscreenPill}
              aria-label="Ẩn nút nhắc toàn màn hình"
              className="h-8 sm:h-9 pr-2 pl-1 text-white/80 hover:text-white hover:bg-white/15 cursor-pointer flex items-center justify-center transition"
            >
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        )}

      {/* 3b. Thanh nổi tối giản khi đang bật In-App Immersive Cinema Mode (trên iOS Safari/Chrome tab) */}
      {isImmersiveMode && (
        <>
          <div className="fixed top-2 left-2 z-50 zen-safe-top zen-safe-x pointer-events-auto">
            <button
              type="button"
              data-no-auto-fullscreen="true"
              onClick={onToggleImmersiveMode}
              className="zen-touch-target h-8 px-2.5 rounded-xl bg-stone-950/75 hover:bg-stone-900 border border-rose-400/50 text-rose-100 text-[11px] font-heading font-bold flex items-center gap-1 shadow-xl backdrop-blur-md cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hiện HUD</span>
            </button>
          </div>

          <div className="fixed top-2 right-2 z-50 zen-safe-top zen-safe-x pointer-events-auto flex items-center gap-1.5">
            {fullscreenStrategy === 'IOS_HOME_SCREEN' && (
              <button
                type="button"
                data-no-auto-fullscreen="true"
                onClick={onOpenFullscreenGuide}
                className="zen-touch-target h-8 px-2.5 rounded-xl bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/55 text-amber-200 text-[11px] font-heading font-bold flex items-center gap-1 shadow-xl backdrop-blur-md cursor-pointer"
                title="Cách ẩn hẳn thanh địa chỉ Safari / Chrome trên iPhone"
              >
                <Share className="w-3 h-3" aria-hidden="true" />
                <span>Ẩn Thanh iOS 100%</span>
              </button>
            )}
            <button
              type="button"
              data-no-auto-fullscreen="true"
              onClick={onToggleImmersiveMode}
              aria-label="Thu gọn lại giao diện thường"
              title="Thu gọn lại giao diện thường"
              className="zen-touch-target h-8 w-8 rounded-xl bg-stone-950/75 hover:bg-stone-900 border border-pink-400/50 text-pink-200 flex items-center justify-center shadow-xl backdrop-blur-md cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </>
      )}

      {/* 4. Hướng dẫn Full Màn Hình & Xoay Ngang dành riêng cho iOS Safari / Chrome hoặc trình duyệt chặn Fullscreen API */}
      {showFullscreenGuide && (
        <div className="fixed inset-0 z-[75] bg-stone-950/85 backdrop-blur-xl flex items-center justify-center p-4 zen-safe-top zen-safe-bottom zen-safe-x pointer-events-auto">
          <div className="anime-glass-panel max-w-md w-full rounded-3xl p-4 sm:p-6 border-2 border-pink-400/55 shadow-2xl space-y-3.5 text-left">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-pink-500/30 to-purple-600/30 border border-pink-400/45 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-pink-200 rotate-90" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-heading font-black text-sm sm:text-base text-amber-200">
                    {fullscreenStrategy === 'IOS_HOME_SCREEN'
                      ? 'Mở Full Màn Hình Trên iPhone'
                      : 'Chế Độ Toàn Màn Hình Di Động'}
                  </h3>
                  <p className="text-[11px] text-pink-200/80 font-serif">
                    {fullscreenStrategy === 'IOS_HOME_SCREEN'
                      ? 'Safari & Chrome trên iOS không cho trang web tự ẩn thanh địa chỉ.'
                      : 'Trình duyệt hiện tại không cấp quyền tự phóng toàn màn hình.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-no-auto-fullscreen="true"
                onClick={onDismissFullscreenGuide}
                aria-label="Đóng hướng dẫn toàn màn hình"
                className="zen-touch-target p-1.5 rounded-xl text-stone-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-stone-200 font-serif bg-stone-950/65 border border-white/10 rounded-2xl p-3">
              <div className="flex items-start gap-2">
                <span className="px-1.5 py-0.5 rounded-md bg-pink-500/25 text-pink-200 font-mono font-bold text-[10px] shrink-0">
                  B1
                </span>
                <span>
                  Tắt <strong>Khóa hướng dọc</strong> trong Trung tâm điều khiển (Control Center) và xoay ngang điện thoại.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <span className="px-1.5 py-0.5 rounded-md bg-amber-500/25 text-amber-200 font-mono font-bold text-[10px] shrink-0">
                  B2
                </span>
                <span className="flex flex-wrap items-center gap-1">
                  Bấm biểu tượng <Share className="w-3.5 h-3.5 inline text-sky-300" aria-hidden="true" /> <strong>Chia sẻ</strong> trên thanh trình duyệt → chọn <strong>Thêm vào Màn hình chính</strong>, sau đó mở app từ Màn hình chính để chơi Full Màn Hình 100%.
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {fullscreenStrategy === 'IOS_HOME_SCREEN' && profile.isLandscape && !isImmersiveMode && (
                <button
                  type="button"
                  data-no-auto-fullscreen="true"
                  onClick={() => {
                    onDismissFullscreenGuide();
                    onToggleImmersiveMode();
                  }}
                  className="zen-touch-target px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 text-xs font-heading font-bold cursor-pointer transition"
                >
                  Phóng Rộng Không Gian 3D
                </button>
              )}
              <button
                type="button"
                data-no-auto-fullscreen="true"
                onClick={() => {
                  onDismissFullscreenPill();
                  onDismissFullscreenGuide();
                }}
                className="zen-touch-target px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-stone-300 text-xs font-serif cursor-pointer transition"
              >
                Ẩn nút Full Màn
              </button>
              <button
                type="button"
                data-no-auto-fullscreen="true"
                onClick={onDismissFullscreenGuide}
                className="zen-touch-target px-4 py-2 rounded-xl anime-btn-primary text-xs font-heading font-black cursor-pointer"
              >
                Đã Hiểu, Tiếp Tục Chơi
              </button>
            </div>
          </div>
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
