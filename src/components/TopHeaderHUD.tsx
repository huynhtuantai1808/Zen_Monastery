import React from 'react';
import {
  Sparkles,
  Sun,
  Sunset,
  Moon,
  CloudRain,
  Volume2,
  VolumeX,
  BookOpen,
  Heart,
  Flame,
  Sliders,
  Bell,
  Play,
  Pause,
  Menu,
  ArrowLeft,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { ZenCharacterSprite } from './ZenCharacterSprite';

interface TopHeaderHUDProps {
  timePhase: 'MORNING' | 'AFTERNOON' | 'EVENING';
  isRaining: boolean;
  soundEnabled: boolean;
  isBgmPlaying: boolean;
  isBellRinging: boolean;
  ambientBellActive?: boolean;
  isFullscreen?: boolean;
  isImmersiveMode?: boolean;
  isPhoneViewport?: boolean;
  isCompactLandscape?: boolean;
  onToggleAmbientBell?: () => void;
  onOpenCharModal: () => void;
  onOpenQuestModal: () => void;
  onOpenJournalModal: () => void;
  onOpenGraphicsModal: () => void;
  onToggleSound: () => void;
  onToggleBgm: () => void;
  onToggleRain: () => void;
  onChangeTimePhase: (phase: 'MORNING' | 'AFTERNOON' | 'EVENING') => void;
  onRingBell: () => void;
  onDrinkTea?: () => void;
  onToggleMobileDrawer: () => void;
  onBackExit: () => void;
  onToggleFullscreen?: () => void;
}

export const TopHeaderHUD: React.FC<TopHeaderHUDProps> = ({
  timePhase,
  isRaining,
  soundEnabled,
  isBgmPlaying,
  isBellRinging,
  ambientBellActive = true,
  isFullscreen = false,
  isImmersiveMode = false,
  isPhoneViewport = false,
  isCompactLandscape = false,
  onToggleAmbientBell,
  onOpenCharModal,
  onOpenQuestModal,
  onOpenJournalModal,
  onOpenGraphicsModal,
  onToggleSound,
  onToggleBgm,
  onToggleRain,
  onChangeTimePhase,
  onRingBell,
  onToggleMobileDrawer,
  onBackExit,
  onToggleFullscreen,
}) => {
  const { stats, performanceSettings } = useGameStore();
  const perfTier = performanceSettings.quality;
  const character = stats.character;
  const level = stats.level;
  const merit = stats.congDuc;
  const maxMeritForLevel = stats.maxCongDucForLevel;
  const stamina = stats.tamLuc;
  const hasEnlightenmentBuff = stats.tamSangBuff;
  const focusBuff = hasEnlightenmentBuff ? 1.5 : 1.0;

  return (
    <header
      className={`absolute top-0 left-0 right-0 z-30 pointer-events-none zen-safe-top zen-safe-x zen-landscape-top-bar ${
        isCompactLandscape ? 'px-2 py-1' : 'px-2.5 py-1.5 sm:px-4 sm:py-2'
      }`}
    >
      <div
        className={`max-w-7xl mx-auto bg-stone-900/90 backdrop-blur-xl border border-amber-500/30 shadow-2xl pointer-events-auto flex items-center justify-between gap-2 sm:gap-3 ${
          isCompactLandscape ? 'px-2.5 py-1 rounded-2xl' : 'px-3 py-1.5 sm:px-4 rounded-2xl'
        }`}
      >
        {/* LEFT: Nút Thoát + Chân Dung & Pháp Danh (1 dòng gọn, không xuống dòng vỡ khung) */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            data-no-auto-fullscreen="true"
            onClick={onBackExit}
            aria-label={isFullscreen ? 'Thoát toàn màn hình hoặc quay lại' : 'Quay lại hoặc thoát trò chơi'}
            title={isFullscreen ? 'Thoát toàn màn hình / Quay lại' : 'Quay lại / Thoát'}
            className="zen-touch-target h-8 px-2.5 rounded-xl border border-rose-400/50 bg-rose-950/75 hover:bg-rose-900/90 text-rose-100 font-heading font-bold text-xs flex items-center justify-center gap-1 transition cursor-pointer shrink-0 whitespace-nowrap shadow-md"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {(isPhoneViewport || isFullscreen) && (
              <span className="hidden xs:inline sm:inline">Thoát</span>
            )}
          </button>

          <button
            onClick={onOpenCharModal}
            title="Nhấn để tùy biến ngoại hình, pháp phục và pháp danh"
            className="relative group w-8 h-8 sm:w-9 sm:h-9 p-0.5 rounded-xl border-2 border-amber-400/60 hover:border-amber-300 transition-all cursor-pointer shadow-lg bg-stone-950/80 flex items-center justify-center overflow-hidden shrink-0"
          >
            <div className="scale-70 -translate-y-2.5 flex items-center justify-center">
              <ZenCharacterSprite character={character} pose="idle" showNameTag={false} scale={0.36} />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 px-1 py-0.5 bg-amber-500 text-stone-950 font-bold text-[8px] leading-none rounded-tl-md border-t border-l border-stone-900">
              Lv.{level}
            </span>
          </button>

          <div className="min-w-0 flex items-center gap-1.5">
            <span className="font-heading font-bold text-amber-100 text-xs sm:text-sm whitespace-nowrap truncate max-w-[110px] sm:max-w-[160px]">
              {character.name}
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30 font-serif whitespace-nowrap hidden 2xl:inline-block shrink-0">
              {stats.title}
            </span>
          </div>
        </div>

        {/* CENTER: CHỈ SỐ THÂN TÂM (Gọn gàng, đồng bộ kích thước) */}
        <div className="hidden md:flex items-center gap-3 xl:gap-4 shrink-0">
          {/* Phước Báu */}
          <div className="w-24 xl:w-28 shrink-0">
            <div className="flex items-center justify-between text-[11px] mb-1 whitespace-nowrap gap-1">
              <span className="text-amber-300 font-serif font-medium flex items-center gap-1">
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>Phước Báu</span>
              </span>
              <span className="text-stone-300 font-mono text-[10px]">
                {merit}/{maxMeritForLevel}
              </span>
            </div>
            <div className="w-full h-1.5 bg-stone-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-500"
                style={{ width: `${Math.min(100, (merit / maxMeritForLevel) * 100)}%` }}
              />
            </div>
          </div>

          {/* Tâm Lực */}
          <div className="w-24 xl:w-28 shrink-0">
            <div className="flex items-center justify-between text-[11px] mb-1 whitespace-nowrap gap-1">
              <span className="text-emerald-300 font-serif font-medium flex items-center gap-1">
                <Heart className="w-3 h-3 shrink-0" />
                <span>Tâm Lực</span>
              </span>
              <span className="text-stone-300 font-mono text-[10px]">{stamina}/100</span>
            </div>
            <div className="w-full h-1.5 bg-stone-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  stamina > 30 ? 'bg-gradient-to-r from-emerald-500 to-teal-300' : 'bg-rose-500 animate-pulse'
                }`}
                style={{ width: `${stamina}%` }}
              />
            </div>
          </div>

          {/* Định Lực Buff */}
          <div
            title="Hệ số Định Lực cộng hưởng Phước Báu"
            className={`h-8 px-2.5 rounded-xl border flex items-center gap-1 transition whitespace-nowrap shrink-0 ${
              hasEnlightenmentBuff
                ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-sm'
                : 'bg-stone-950/80 border-stone-800 text-stone-400'
            }`}
          >
            <Flame className={`w-3.5 h-3.5 shrink-0 ${hasEnlightenmentBuff ? 'text-amber-300 animate-bounce' : 'text-stone-500'}`} />
            <span className="text-xs font-serif font-semibold">x{focusBuff.toFixed(1)}</span>
          </div>
        </div>

        {/* Mobile Mini Stats Pill */}
        <div className="flex md:hidden items-center gap-1.5 bg-stone-950/70 px-2.5 h-8 rounded-xl border border-stone-800 text-[10px] font-mono whitespace-nowrap shrink-0">
          <span className="text-amber-300 font-bold flex items-center gap-0.5">✨{merit}</span>
          <span className="text-stone-600">|</span>
          <span className={`font-bold flex items-center gap-0.5 ${stamina > 30 ? 'text-emerald-300' : 'text-rose-400 animate-pulse'}`}>
            💚{stamina}%
          </span>
        </div>

        {/* RIGHT: HỆ THỐNG, THỜI TIẾT & TÙY CHỌN */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Đồ Họa & Hiệu Năng */}
          <button
            onClick={onOpenGraphicsModal}
            title="Cài Đặt Đồ Họa & Hiệu Năng (Tiết Kiệm / Cân Bằng / Sắc Nét)"
            className={`h-8 px-2.5 rounded-xl border font-serif text-[11px] flex items-center gap-1.5 cursor-pointer transition shadow-md whitespace-nowrap shrink-0 ${
              perfTier === 'HIGH'
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 hover:bg-amber-500/30'
                : perfTier === 'BALANCED'
                  ? 'bg-sky-500/20 border-sky-400/60 text-sky-200 hover:bg-sky-500/30'
                  : 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/30'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 shrink-0" />
            <span className="font-semibold hidden sm:inline">
              {perfTier === 'HIGH' ? 'Sắc Nét' : perfTier === 'BALANCED' ? 'Cân Bằng' : 'Tiết Kiệm'}
            </span>
          </button>

          {/* Desktop Atmosphere & Audio Group */}
          <div className="hidden lg:flex items-center gap-1.5 shrink-0">
            {/* Chuyển buổi */}
            <div className="flex items-center bg-stone-950/90 h-8 p-0.5 rounded-xl border border-stone-800 shrink-0">
              <button
                onClick={() => onChangeTimePhase('MORNING')}
                className={`h-7 px-2 rounded-lg text-[11px] font-serif flex items-center gap-1 cursor-pointer transition whitespace-nowrap ${
                  timePhase === 'MORNING'
                    ? 'bg-amber-500/30 text-amber-200 border border-amber-400/40 font-bold'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Sun className="w-3 h-3 shrink-0" />
                <span>Sáng</span>
              </button>
              <button
                onClick={() => onChangeTimePhase('AFTERNOON')}
                className={`h-7 px-2 rounded-lg text-[11px] font-serif flex items-center gap-1 cursor-pointer transition whitespace-nowrap ${
                  timePhase === 'AFTERNOON'
                    ? 'bg-orange-500/30 text-orange-200 border border-orange-400/40 font-bold'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Sunset className="w-3 h-3 shrink-0" />
                <span>Chiều</span>
              </button>
              <button
                onClick={() => onChangeTimePhase('EVENING')}
                className={`h-7 px-2 rounded-lg text-[11px] font-serif flex items-center gap-1 cursor-pointer transition whitespace-nowrap ${
                  timePhase === 'EVENING'
                    ? 'bg-indigo-500/30 text-indigo-200 border border-indigo-400/40 font-bold'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Moon className="w-3 h-3 shrink-0" />
                <span>Tối</span>
              </button>
            </div>

            {/* Mưa */}
            <button
              onClick={onToggleRain}
              title="Bật/Tắt hiệu ứng Mưa Thiền"
              className={`w-8 h-8 rounded-xl border transition cursor-pointer flex items-center justify-center shrink-0 ${
                isRaining
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                  : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200'
              }`}
            >
              <CloudRain className="w-3.5 h-3.5" />
            </button>

            {/* Thỉnh Chuông */}
            <button
              onClick={onRingBell}
              title="Thỉnh chuông chùa chánh niệm"
              className={`w-8 h-8 rounded-xl border transition cursor-pointer flex items-center justify-center shrink-0 ${
                isBellRinging
                  ? 'bg-amber-400/40 border-amber-300 text-amber-200 animate-pulse'
                  : 'bg-stone-900 border-stone-800 text-amber-400 hover:text-amber-200 hover:bg-stone-800'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
            </button>

            {/* Chuông định kỳ */}
            {onToggleAmbientBell && (
              <button
                onClick={onToggleAmbientBell}
                title={ambientBellActive ? 'Chuông định kỳ 22s: Đang BẬT' : 'Chuông định kỳ 22s: Đang TẮT'}
                className={`h-8 px-2 rounded-xl border transition cursor-pointer text-[10px] font-bold flex items-center justify-center whitespace-nowrap shrink-0 ${
                  ambientBellActive
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-stone-900 border-stone-800 text-stone-500'
                }`}
              >
                22s
              </button>
            )}

            {/* Nhạc Thiền */}
            <button
              onClick={onToggleBgm}
              title={isBgmPlaying ? 'Tạm dừng Nhạc Thiền On Rainy Days' : 'Phát Nhạc Thiền On Rainy Days'}
              className={`h-8 px-2.5 rounded-xl border flex items-center gap-1 transition cursor-pointer text-[11px] font-serif whitespace-nowrap shrink-0 ${
                isBgmPlaying
                  ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-sm'
                  : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200'
              }`}
            >
              {isBgmPlaying ? <Pause className="w-3.5 h-3.5 text-amber-300 shrink-0" /> : <Play className="w-3.5 h-3.5 shrink-0" />}
              <span className="hidden 2xl:inline">Nhạc</span>
            </button>

            {/* Âm thanh chung */}
            <button
              onClick={onToggleSound}
              title="Bật/Tắt Toàn Bộ Âm Thanh"
              className={`w-8 h-8 rounded-xl border transition cursor-pointer flex items-center justify-center shrink-0 ${
                soundEnabled
                  ? 'bg-stone-900 border-stone-700 text-stone-200'
                  : 'bg-rose-950/40 border-rose-800 text-rose-300'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Sổ Tay Tỉnh Thức */}
          <button
            onClick={onOpenJournalModal}
            title="Sổ Tay Tỉnh Thức & Giáo Lý"
            className="w-8 h-8 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-amber-200 transition cursor-pointer shadow-md flex items-center justify-center shrink-0"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          {/* Nhiệm Vụ */}
          <button
            onClick={onOpenQuestModal}
            className="h-8 px-2.5 sm:px-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-serif font-bold text-xs flex items-center gap-1.5 transition shadow-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Nhiệm Vụ</span>
          </button>

          {/* Toàn màn hình / Mở rộng toàn cảnh */}
          {onToggleFullscreen && (
            <button
              type="button"
              data-no-auto-fullscreen="true"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen || isImmersiveMode ? 'Thu nhỏ màn hình' : 'Mở toàn màn hình ngang'}
              title={isFullscreen || isImmersiveMode ? 'Thu nhỏ màn hình' : 'Mở toàn màn hình ngang'}
              className={`zen-touch-target w-8 h-8 rounded-xl border transition cursor-pointer shadow-md flex items-center justify-center shrink-0 ${
                isFullscreen || isImmersiveMode
                  ? 'bg-pink-500/25 border-pink-400/60 text-pink-200 hover:bg-pink-500/35'
                  : 'bg-stone-900 hover:bg-stone-800 border-stone-700 text-stone-200'
              }`}
            >
              {isFullscreen || isImmersiveMode ? (
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          )}

          {/* Menu Drawer cho Mobile */}
          <button
            type="button"
            onClick={onToggleMobileDrawer}
            aria-label="Mở menu điều khiển nhanh"
            className="zen-touch-target lg:hidden w-8 h-8 rounded-xl bg-stone-900 border border-stone-800 text-stone-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
};
