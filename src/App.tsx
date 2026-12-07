import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import {
  BookOpen,
  X,
  Sun,
  Sunset,
  Moon,
  Coffee,
  CloudRain,
  Volume2,
  VolumeX,
  Palette,
  ScrollText,
} from 'lucide-react';
import { useGameStore } from './store/gameStore';
import { TopHeaderHUD } from './components/TopHeaderHUD';
import { MobilePlayOverlay } from './components/MobilePlayOverlay';
import { ZenModalFallback } from './components/lazy/ZenModalFallback';
import { communitySessionService } from './community/application/CommunitySessionService';
import {
  resolveBackButtonAction,
  resolveFullscreenTriggerAction,
  shouldAttemptGestureFullscreen,
} from './canvas/domain/mobilePlayMode';
import { getInitialLoadBudget } from './services/initialLoadBudgetService';
import {
  exitFullscreenAndUnlock,
  useMobilePlayMode,
} from './services/mobileViewportService';

// Lazy-loaded heavy 3D world, community HUD, and secondary modals for fast first paint
const Zen3DWorld = lazy(() => import('./canvas/Zen3DWorld').then(m => ({ default: m.Zen3DWorld })));
const CommunityDockHUD = lazy(() => import('./components/community/CommunityDockHUD').then(m => ({ default: m.CommunityDockHUD })));
const CharacterCreationModal = lazy(() => import('./components/CharacterCreationModal').then(m => ({ default: m.CharacterCreationModal })));
const GraphicsSettingsModal = lazy(() => import('./components/GraphicsSettingsModal').then(m => ({ default: m.GraphicsSettingsModal })));
const SweepingModal = lazy(() => import('./components/SweepingModal').then(m => ({ default: m.SweepingModal })));
const TeaHouseModal = lazy(() => import('./components/TeaHouseModal').then(m => ({ default: m.TeaHouseModal })));
const DharmaEveningModal = lazy(() => import('./components/DharmaEveningModal').then(m => ({ default: m.DharmaEveningModal })));
const WoodChoppingModal = lazy(() => import('./components/WoodChoppingModal').then(m => ({ default: m.WoodChoppingModal })));
const WaterCarryingModal = lazy(() => import('./components/WaterCarryingModal').then(m => ({ default: m.WaterCarryingModal })));
const AltarCleaningModal = lazy(() => import('./components/AltarCleaningModal').then(m => ({ default: m.AltarCleaningModal })));
const CharityModal = lazy(() => import('./components/CharityModal').then(m => ({ default: m.CharityModal })));
const CalligraphyModal = lazy(() => import('./components/CalligraphyModal').then(m => ({ default: m.CalligraphyModal })));
const ZenQuestModal = lazy(() => import('./components/ZenQuestModal').then(m => ({ default: m.ZenQuestModal })));
import { ZEN_QUESTS, type ZenQuestItem } from './data/zenQuests';
import { soundEngine } from './services/audioEngine';
import { cancelLegacySpeechSynthesis } from './services/monkVoiceService';

interface FloatingText {
  id: number;
  text: string;
  color: string;
  x: number;
  y: number;
}

export default function App() {
  // 1. Quản lý State toàn cục tập trung từ gameStore
  const {
    stats,
    addCongDuc,
    spendTamLuc,
    restoreTamLuc,
    updateCharacter,
    questProgress,
    updateQuestProgress,
    unlockedQuotes,
    performanceSettings,
    autoScaleNotice,
    dismissAutoScaleNotice,
  } = useGameStore();

  const character = stats.character;
  const level = stats.level;
  const merit = stats.congDuc;

  // 2. Local UI State
  const [showCharModal, setShowCharModal] = useState<boolean>(false);
  const [isFirstLaunch, setIsFirstLaunch] = useState<boolean>(false);
  const [showGraphicsModal, setShowGraphicsModal] = useState<boolean>(false);
  const [showQuestModal, setShowQuestModal] = useState<boolean>(false);
  const [activeQuestModal, setActiveQuestModal] = useState<ZenQuestItem['activityKey'] | null>(null);
  const [showJournalModal, setShowJournalModal] = useState<boolean>(false);

  // Time Phase & Weather
  const [timePhase, setTimePhase] = useState<'MORNING' | 'AFTERNOON' | 'EVENING'>('MORNING');
  const [isRaining, setIsRaining] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showMobileDrawer, setShowMobileDrawer] = useState<boolean>(false);

  // Floating text feedback
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);

  // Chuông chùa vang vẳng & Đồ họa
  const [isBellRinging, setIsBellRinging] = useState<boolean>(false);
  const [ambientBellActive, setAmbientBellActive] = useState<boolean>(true);

  // Nhạc nền thiền On Rainy Days BGM
  const [isBgmPlaying, setIsBgmPlaying] = useState<boolean>(soundEngine.getIsBgmPlaying());

  const [openWorldActivity, setOpenWorldActivity] = useState<'NONE' | 'SWEEP' | 'TEA' | 'DHARMA'>('NONE');
  const [showPostExitBar, setShowPostExitBar] = useState<boolean>(false);
  const [isExitedStandby, setIsExitedStandby] = useState<boolean>(false);
  const [showFullscreenGuide, setShowFullscreenGuide] = useState<boolean>(false);
  const [isImmersiveMode, setIsImmersiveMode] = useState<boolean>(false);

  const {
    profile: mobileProfile,
    fullscreenStrategy,
    isFullscreen,
    isStandalone,
    hasUserExited,
    setHasUserExited,
    dismissRotatePrompt,
    dismissedFullscreenPill,
    dismissFullscreenPill,
    requestEnterFullscreenLandscape,
    requestExitFullscreen,
  } = useMobilePlayMode();

  const activeImmersiveMode = isImmersiveMode && !isExitedStandby && !isFullscreen;

  // Tự động xin Full Màn Hình + Xoay Ngang khi truy cập từ trình duyệt hỗ trợ Fullscreen API (Android/Chrome/WebView)
  useEffect(() => {
    const canRetry = shouldAttemptGestureFullscreen({
      isPhoneViewport: mobileProfile.isPhoneViewport,
      isLandscape: mobileProfile.isLandscape,
      hasUserExited,
      isFullscreen,
      isStandalone,
      isExitedStandby,
      strategy: fullscreenStrategy,
    });
    if (!canRetry) {
      return;
    }

    let cancelled = false;
    let attemptInFlight = false;

    const tryEnter = async () => {
      if (cancelled || attemptInFlight) return;
      attemptInFlight = true;
      try {
        const res = await requestEnterFullscreenLandscape();
        if (!cancelled && res.fullscreenEntered) {
          cleanup();
        }
      } finally {
        attemptInFlight = false;
      }
    };

    // Thử kích hoạt ngay khi mở link hoặc vừa xoay ngang (WebView/PWA cho phép)
    void tryEnter();

    // Sử dụng click / touchend (User Activation hợp lệ trên Chromium/WebKit thay vì pointerdown)
    // Không đặt { once: true } để nếu lần chạm đầu bị hủy (kéo/cuộn hoặc chưa xoay), lần chạm hợp lệ tiếp theo vẫn kích hoạt được
    const handleValidGesture = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-no-auto-fullscreen="true"]')) {
        return;
      }
      void tryEnter();
    };

    const handleOrientationAttempt = () => {
      void tryEnter();
    };

    function cleanup() {
      window.removeEventListener('click', handleValidGesture, true);
      window.removeEventListener('touchend', handleValidGesture, true);
      window.removeEventListener('orientationchange', handleOrientationAttempt);
    }

    window.addEventListener('click', handleValidGesture, { capture: true, passive: true });
    window.addEventListener('touchend', handleValidGesture, { capture: true, passive: true });
    window.addEventListener('orientationchange', handleOrientationAttempt);

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [
    mobileProfile.isPhoneViewport,
    mobileProfile.isLandscape,
    hasUserExited,
    isFullscreen,
    isStandalone,
    isExitedStandby,
    fullscreenStrategy,
    requestEnterFullscreenLandscape,
  ]);

  const handleExplicitFullscreenTrigger = useCallback(async () => {
    setShowPostExitBar(false);
    const triggerAction = resolveFullscreenTriggerAction({
      isFullscreenActive: isFullscreen,
      strategy: fullscreenStrategy,
    });

    if (triggerAction === 'EXIT_NATIVE_FULLSCREEN') {
      setIsImmersiveMode(false);
      await requestExitFullscreen();
      return;
    }

    if (triggerAction === 'ENTER_NATIVE_FULLSCREEN') {
      const result = await requestEnterFullscreenLandscape();
      if (!result.fullscreenEntered) {
        if (mobileProfile.isLandscape) {
          setIsImmersiveMode(true);
        } else {
          setShowFullscreenGuide(true);
        }
      }
      return;
    }

    // IOS_HOME_SCREEN / UNSUPPORTED / ALREADY_STANDALONE:
    // Nếu đang nằm ngang -> bật/tắt ngay Chế Độ Mở Rộng Toàn Cảnh (ẩn HUD phụ) để tăng khung hình 3D tức thì
    // Nếu đang cầm dọc -> mở hướng dẫn xoay ngang + Thêm vào Màn hình chính
    if (mobileProfile.isLandscape) {
      setIsImmersiveMode((prev) => !prev);
    } else {
      setShowFullscreenGuide(true);
    }
  }, [
    isFullscreen,
    fullscreenStrategy,
    mobileProfile.isLandscape,
    requestExitFullscreen,
    requestEnterFullscreenLandscape,
  ]);

  const visiblePostExitBar = showPostExitBar && !isFullscreen;

  const handleLeavePage = useCallback(() => {
    void exitFullscreenAndUnlock();
    setHasUserExited(true);
    setIsImmersiveMode(false);
    setShowPostExitBar(false);
    if (window.history.length > 1 || Boolean(document.referrer)) {
      window.history.back();
      window.setTimeout(() => {
        setIsExitedStandby(true);
      }, 280);
    } else {
      setIsExitedStandby(true);
    }
  }, [setHasUserExited]);

  const handleBackExit = useCallback(() => {
    setIsImmersiveMode(false);
    const plan = resolveBackButtonAction({
      isFullscreen,
      historyLength: window.history.length,
      hasReferrer: Boolean(document.referrer),
    });

    if (plan.action === 'EXIT_FULLSCREEN') {
      void requestExitFullscreen();
      setShowPostExitBar(true);
      return;
    }

    if (plan.action === 'HISTORY_BACK') {
      handleLeavePage();
      return;
    }

    void requestExitFullscreen();
    setIsExitedStandby(true);
  }, [isFullscreen, requestExitFullscreen, handleLeavePage]);

  const handleToggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      void requestExitFullscreen();
    } else {
      void handleExplicitFullscreenTrigger();
    }
  }, [isFullscreen, requestExitFullscreen, handleExplicitFullscreenTrigger]);

  // Đồng bộ lớp `.low-fx` lên document.body để tắt backdrop-blur nặng khi bật Giao Diện Nhẹ
  useEffect(() => {
    document.body.classList.toggle('low-fx', performanceSettings.liteUi);
    return () => {
      document.body.classList.remove('low-fx');
    };
  }, [performanceSettings.liteUi]);

  // Khởi tạo audio & BGM listeners theo ngân sách lần đầu truy cập (chỉ tải BGM khi có thao tác người dùng)
  useEffect(() => {
    cancelLegacySpeechSynthesis();
    const budget = getInitialLoadBudget(performanceSettings.quality);
    soundEngine.registerAutoplayOnFirstGesture(budget.allowBgmAutoStartOnGesture);

    const unsub = soundEngine.addBgmListener((playing) => {
      setIsBgmPlaying(playing);
    });
    return () => {
      unsub();
    };
  }, [performanceSettings.quality]);

  const spawnFloatingText = useCallback((text: string, color = 'text-amber-300', x = 50, y = 50) => {
    const id = Date.now() + Math.random();
    setFloatingTexts((prev) => [...prev, { id, text, color, x, y }]);
    setTimeout(() => {
      setFloatingTexts((prev) => prev.filter((item) => item.id !== id));
    }, 1400);
  }, []);

  // Tiếng chuông chùa ngân vang vẳng xa (Đại Hồng Chung)
  const triggerTempleBell = useCallback(() => {
    soundEngine.initContext();
    soundEngine.playDistantEchoBell(1, 0.7);
    setIsBellRinging(true);
    spawnFloatingText('🔔 Tiếng chuông chùa ngân vang vẳng...', 'text-amber-200 font-serif font-bold text-base', 50, 22);
    setTimeout(() => setIsBellRinging(false), 4200);
  }, [spawnFloatingText]);

  // Tự động ngân chuông chùa định kỳ
  useEffect(() => {
    if (ambientBellActive && soundEnabled) {
      soundEngine.startAmbientTempleBells(22);
    } else {
      soundEngine.stopAmbientTempleBells();
    }
    return () => {
      soundEngine.stopAmbientTempleBells();
    };
  }, [ambientBellActive, soundEnabled]);

  // Cộng công đức qua gameStore
  const addMerit = useCallback(
    (baseAmount: number, x = 50, y = 45, labelPrefix = '') => {
      const finalAmount = Math.round(baseAmount * (stats.tamSangBuff ? 1.5 : 1.0));
      addCongDuc(finalAmount);
      spawnFloatingText(
        `${labelPrefix}+${finalAmount} Công Đức ${stats.tamSangBuff ? '(x1.5 Buff Tâm Sáng)' : ''}`,
        'text-emerald-300 font-semibold',
        x,
        y
      );
    },
    [stats.tamSangBuff, addCongDuc, spawnFloatingText]
  );

  // Tiêu hao tâm lực qua gameStore
  const spendStaminaHandler = useCallback(
    (amount: number): boolean => {
      const ok = spendTamLuc(amount);
      if (!ok) {
        soundEngine.playWarning();
        spawnFloatingText('Cạn Tâm Lực! Hãy uống một chén trà ấm 🍵', 'text-rose-300 font-serif', 50, 45);
        return false;
      }
      return true;
    },
    [spendTamLuc, spawnFloatingText]
  );

  // Thưởng trà hồi phục tâm lực
  const handleDrinkTea = () => {
    soundEngine.playBell(396, 1.8);
    restoreTamLuc(35);
    spawnFloatingText('+35 Tâm Lực (An thần) 🍵', 'text-teal-300', 70, 20);
  };

  // Hoàn thành nhiệm vụ công quả & cộng thưởng
  const handleCompleteQuestActivity = (activityKey: ZenQuestItem['activityKey'], meritBonus: number, staminaRestore: number) => {
    addMerit(meritBonus, 50, 40, '✨ Công Quả Viên Mãn ');
    restoreTamLuc(staminaRestore);

    const quest = ZEN_QUESTS.find((q) => q.activityKey === activityKey);
    if (quest) {
      updateQuestProgress(quest.id, quest.targetCount, true);
      spawnFloatingText(`📜 Hoàn Thành: ${quest.title}!`, 'text-amber-200 font-serif font-bold', 50, 35);
    }
    setActiveQuestModal(null);
  };

  const handleStartActivity = (key: ZenQuestItem['activityKey']) => {
    if (key === 'SWEEP') {
      setTimePhase('MORNING');
      setOpenWorldActivity('SWEEP');
    } else if (key === 'TEA') {
      setTimePhase('AFTERNOON');
      setOpenWorldActivity('TEA');
    } else if (key === 'DHARMA') {
      setTimePhase('EVENING');
      setOpenWorldActivity('DHARMA');
    } else if (key === 'FEED_KOI') {
      addMerit(20, 50, 40, '🪷 Phóng Sinh & Lòng Từ ');
      updateQuestProgress('feed_koi', 1, true);
      soundEngine.playWoodenFish();
    } else {
      setActiveQuestModal(key);
    }
  };

  const completedQuestsCount = Object.values(questProgress).filter((q) => q.completed).length;
  const effectiveLevel = level;

  return (
    <div
      onClick={() => soundEngine.initContext()}
      className={`relative w-full h-[100dvh] overflow-hidden bg-stone-950 text-stone-100 select-none font-sans flex flex-col ${
        performanceSettings.liteUi ? 'low-fx' : ''
      }`}
    >
      {/* =========================================================
          1. FLOATING TOP HUD (THANH NHÂN VẬT - LUÔN HIỂN THỊ GỌN KỂ CẢ KHI FULL)
          ========================================================= */}
      {/* TOP HUD */}
      <TopHeaderHUD
        timePhase={timePhase}
        isRaining={isRaining}
        soundEnabled={soundEnabled}
        isBgmPlaying={isBgmPlaying}
        isBellRinging={isBellRinging}
        ambientBellActive={ambientBellActive}
        isFullscreen={isFullscreen}
        isImmersiveMode={activeImmersiveMode}
        isPhoneViewport={mobileProfile.isPhoneViewport}
        isCompactLandscape={mobileProfile.isCompactLandscape}
        onToggleAmbientBell={() => setAmbientBellActive((prev) => !prev)}
        onOpenCharModal={() => setShowCharModal(true)}
        onOpenQuestModal={() => setShowQuestModal(true)}
        onOpenJournalModal={() => setShowJournalModal(true)}
        onOpenGraphicsModal={() => setShowGraphicsModal(true)}
        onToggleSound={() => {
          const next = !soundEnabled;
          setSoundEnabled(next);
          if (next) {
            if (soundEngine.getMuted()) soundEngine.toggleMute();
            soundEngine.playBell(528, 1.5);
            soundEngine.playBGM();
          } else {
            if (!soundEngine.getMuted()) soundEngine.toggleMute();
          }
        }}
        onToggleBgm={() => soundEngine.toggleBGM()}
        onToggleRain={() => setIsRaining((prev) => !prev)}
        onChangeTimePhase={(phase) => {
          setTimePhase(phase);
          soundEngine.playBell(phase === 'MORNING' ? 432 : phase === 'AFTERNOON' ? 480 : 396, 1.5);
        }}
        onRingBell={triggerTempleBell}
        onDrinkTea={handleDrinkTea}
        onToggleMobileDrawer={() => setShowMobileDrawer((prev) => !prev)}
        onBackExit={handleBackExit}
        onToggleFullscreen={isStandalone ? undefined : handleToggleFullscreen}
      />

      {/* LỚP ĐIỀU PHỐI FULLSCREEN NGANG & NÚT THOÁT CHO ĐIỆN THOẠI */}
      <MobilePlayOverlay
        profile={mobileProfile}
        fullscreenStrategy={fullscreenStrategy}
        isFullscreen={isFullscreen}
        isImmersiveMode={activeImmersiveMode}
        hasUserExited={hasUserExited}
        showPostExitBar={visiblePostExitBar}
        isExitedStandby={isExitedStandby}
        showFullscreenGuide={showFullscreenGuide}
        dismissedFullscreenPill={dismissedFullscreenPill}
        onEnterFullscreenLandscape={() => {
          void handleExplicitFullscreenTrigger();
        }}
        onBackExit={handleBackExit}
        onLeavePage={handleLeavePage}
        onDismissRotatePrompt={dismissRotatePrompt}
        onDismissPostExitBar={() => setShowPostExitBar(false)}
        onDismissFullscreenGuide={() => setShowFullscreenGuide(false)}
        onDismissFullscreenPill={dismissFullscreenPill}
        onToggleImmersiveMode={() => setIsImmersiveMode((prev) => !prev)}
        onOpenFullscreenGuide={() => setShowFullscreenGuide(true)}
        onResumeFromStandby={() => {
          setIsExitedStandby(false);
          void handleExplicitFullscreenTrigger();
        }}
      />

      {/* AUTO-SCALE PERFORMANCE NOTICE TOAST (T026) */}
      {autoScaleNotice && (
        <div className="fixed top-[108px] left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] bg-stone-900/95 border border-emerald-400/50 text-emerald-100 px-4 py-2.5 rounded-2xl shadow-2xl flex items-center justify-between gap-3 text-xs font-serif pointer-events-auto animate-fade-in">
          <span>⚡ {autoScaleNotice}</span>
          <button
            onClick={dismissAutoScaleNotice}
            className="text-stone-400 hover:text-white p-1 rounded-lg hover:bg-stone-800 transition-colors cursor-pointer shrink-0"
            title="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MOBILE ZEN DRAWER / SHEET */}
      {showMobileDrawer && (
        <div className="lg:hidden fixed top-16 left-3 right-3 z-40 bg-stone-950/95 backdrop-blur-2xl border-2 border-amber-500/50 p-3.5 rounded-2xl shadow-2xl space-y-3">
          <div className="flex items-center justify-between gap-1 bg-stone-900/90 p-1 rounded-xl border border-stone-800">
            <button
              onClick={() => {
                setTimePhase('MORNING');
                soundEngine.playBell(432, 1.5);
              }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-serif flex items-center justify-center gap-1.5 transition ${
                timePhase === 'MORNING' ? 'bg-amber-500/30 text-amber-200 border border-amber-400/40 font-bold' : 'text-stone-400'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Sáng</span>
            </button>
            <button
              onClick={() => {
                setTimePhase('AFTERNOON');
                soundEngine.playBell(480, 1.5);
              }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-serif flex items-center justify-center gap-1.5 transition ${
                timePhase === 'AFTERNOON' ? 'bg-orange-500/30 text-orange-200 border border-orange-400/40 font-bold' : 'text-stone-400'
              }`}
            >
              <Sunset className="w-3.5 h-3.5" />
              <span>Chiều</span>
            </button>
            <button
              onClick={() => {
                setTimePhase('EVENING');
                soundEngine.playBell(396, 2.2);
              }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-serif flex items-center justify-center gap-1.5 transition ${
                timePhase === 'EVENING' ? 'bg-indigo-500/30 text-indigo-200 border border-indigo-400/40 font-bold' : 'text-stone-400'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Tối</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => {
                handleDrinkTea();
                setShowMobileDrawer(false);
              }}
              className="p-2 rounded-xl bg-teal-950/80 border border-teal-500/40 text-teal-200 text-xs flex items-center justify-center gap-1 font-serif active:scale-95 transition"
            >
              <Coffee className="w-3.5 h-3.5 text-teal-300" />
              <span>Uống Trà</span>
            </button>

            <button
              onClick={() => triggerTempleBell()}
              className="p-2 rounded-xl bg-amber-950/80 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-center gap-1 font-serif active:scale-95 transition"
            >
              <span>🔔</span>
              <span>Chuông</span>
            </button>

            <button
              onClick={() => setIsRaining(!isRaining)}
              className={`p-2 rounded-xl border text-xs flex items-center justify-center gap-1 font-serif active:scale-95 transition ${
                isRaining ? 'bg-sky-500/20 border-sky-400 text-sky-200' : 'bg-stone-900 border-stone-800 text-stone-400'
              }`}
            >
              <CloudRain className="w-3.5 h-3.5" />
              <span>{isRaining ? 'Mưa: Bật' : 'Mưa: Tắt'}</span>
            </button>

            <button
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) soundEngine.playBell(528, 1.5);
              }}
              className={`p-2 rounded-xl border text-xs flex items-center justify-center gap-1 font-serif active:scale-95 transition ${
                soundEnabled ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-stone-900 border-stone-800 text-stone-500'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{soundEnabled ? 'Âm: Bật' : 'Âm: Tắt'}</span>
            </button>

            <button
              onClick={() => {
                setShowJournalModal(true);
                setShowMobileDrawer(false);
              }}
              className="p-2 rounded-xl bg-stone-900 border border-stone-700 text-amber-200 text-xs flex items-center justify-center gap-1 font-serif active:scale-95 transition"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Sổ Tay</span>
            </button>

            <button
              onClick={() => {
                setShowCharModal(true);
                setShowMobileDrawer(false);
              }}
              className="p-2 rounded-xl bg-stone-900 border border-stone-700 text-stone-200 text-xs flex items-center justify-center gap-1 font-serif active:scale-95 transition"
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Ngoại Hình</span>
            </button>

            <button
              onClick={() => {
                setShowQuestModal(true);
                setShowMobileDrawer(false);
              }}
              className="col-span-3 p-2.5 rounded-xl bg-gradient-to-r from-amber-600/30 to-amber-700/30 border border-amber-400/50 text-amber-200 text-xs flex items-center justify-center gap-2 font-serif font-bold active:scale-95 transition shadow-sm"
            >
              <ScrollText className="w-4 h-4 text-amber-300" />
              <span>Bảng Công Quả ({completedQuestsCount}/8)</span>
            </button>
          </div>
        </div>
      )}

      {/* =========================================================
          2. NỘI DUNG CHÍNH: KHÔNG GIAN CỘNG ĐỒNG 3D SƠN TỰ DUY NHẤT
          ========================================================= */}
      <main className="relative flex-1 w-full h-full overflow-hidden">
        <Suspense fallback={<ZenModalFallback message="Đang khai mở không gian Chùa Sơn Tự 3D..." />}>
          <Zen3DWorld
            character={character}
            level={effectiveLevel}
            timePhase={timePhase}
            isRaining={isRaining}
            onOpenSweeping={() => {
              setTimePhase('MORNING');
              setOpenWorldActivity('SWEEP');
            }}
            onOpenTeaHouse={() => {
              setTimePhase('AFTERNOON');
              setOpenWorldActivity('TEA');
            }}
            onOpenDharma={() => {
              setTimePhase('EVENING');
              setOpenWorldActivity('DHARMA');
            }}
            onOpenWoodChopping={() => setActiveQuestModal('CHOP_WOOD')}
            onOpenWaterCarrying={() => setActiveQuestModal('CARRY_WATER')}
            onOpenAltarCleaning={() => setActiveQuestModal('CLEAN_ALTAR')}
            onOpenCharity={() => setActiveQuestModal('CHARITY')}
            onOpenCalligraphy={() => setActiveQuestModal('CALLIGRAPHY')}
            onAddMerit={(amount, x, y, label) => addMerit(amount, x, y, label)}
            onDrinkTea={handleDrinkTea}
            spendStamina={spendStaminaHandler}
            isImmersiveMode={activeImmersiveMode}
          />
          {!activeImmersiveMode && <CommunityDockHUD />}
        </Suspense>
      </main>

      {/* =========================================================
          3. CÁC MODAL HOẠT ĐỘNG MINIGAME (KHI MỞ TỪ 3D)
          ========================================================= */}
      <Suspense fallback={<ZenModalFallback message="Đang mở nghi thức..." />}>
      {/* Mini-game Quét Lá */}
      <SweepingModal
        isOpen={openWorldActivity === 'SWEEP'}
        isModal={true}
        onClose={() => setOpenWorldActivity('NONE')}
        onAddMerit={addMerit}
        spendStamina={spendStaminaHandler}
        onOpenCharModal={() => setShowCharModal(true)}
      />

      {/* Mini-game Hiên Trà */}
      <TeaHouseModal
        isOpen={openWorldActivity === 'TEA'}
        isModal={true}
        onClose={() => setOpenWorldActivity('NONE')}
        onAddMerit={addMerit}
        spendStamina={spendStaminaHandler}
        onOpenCharModal={() => setShowCharModal(true)}
      />

      {/* Mini-game Khóa Lễ & Bài Giảng Phật Giáo */}
      <DharmaEveningModal
        isOpen={openWorldActivity === 'DHARMA'}
        isModal={true}
        onClose={() => setOpenWorldActivity('NONE')}
        onAddMerit={addMerit}
        spendStamina={spendStaminaHandler}
        onOpenCharModal={() => setShowCharModal(true)}
        onNewDay={() => {
          setTimePhase('MORNING');
          setOpenWorldActivity('NONE');
        }}
      />

      {/* =========================================================
          4. CÀI ĐẶT ĐỒ HỌA (THẤP / CAO) MODAL
          ========================================================= */}
      <GraphicsSettingsModal
        isOpen={showGraphicsModal}
        onClose={() => setShowGraphicsModal(false)}
      />

      {/* Floating text messages */}
      {floatingTexts.map((ft) => (
        <div
          key={ft.id}
          className={`fixed pointer-events-none z-50 text-base drop-shadow-md transition-all duration-1000 -translate-x-1/2 -translate-y-4 font-serif font-bold ${ft.color}`}
          style={{ left: `${ft.x}%`, top: `${ft.y}%` }}
        >
          {ft.text}
        </div>
      ))}

      {/* Modal Tùy biến nhân vật */}
      {showCharModal && (
        <CharacterCreationModal
          initialCharacter={character}
          isFirstTime={isFirstLaunch}
          onSave={(updated) => {
            updateCharacter(updated);
            communitySessionService.updateAppearance(updated);
            setShowCharModal(false);
            setIsFirstLaunch(false);
            spawnFloatingText(`Chào mừng Cư sĩ ${updated.name} 🙏`, 'text-amber-300 font-bold', 50, 40);
          }}
          onClose={() => setShowCharModal(false)}
        />
      )}

      {/* Modal Bảng Công Quả */}
      {showQuestModal && (
        <ZenQuestModal
          currentMerit={merit}
          questProgress={questProgress}
          onStartActivity={(actKey) => handleStartActivity(actKey)}
          onClaimQuestReward={(_qId, mReward, sReward) => {
            addMerit(mReward, 50, 40, '✨ Nhận Phước Báu ');
            restoreTamLuc(sReward);
          }}
          onClose={() => setShowQuestModal(false)}
        />
      )}

      {/* Modal Chẻ Củi */}
      {activeQuestModal === 'CHOP_WOOD' && (
        <WoodChoppingModal
          onComplete={(mBonus, sRestore) => handleCompleteQuestActivity('CHOP_WOOD', mBonus, sRestore)}
          onClose={() => setActiveQuestModal(null)}
          spendStamina={spendStaminaHandler}
        />
      )}

      {/* Modal Gánh Nước Suối */}
      {activeQuestModal === 'CARRY_WATER' && (
        <WaterCarryingModal
          onComplete={(mBonus, sRestore) => handleCompleteQuestActivity('CARRY_WATER', mBonus, sRestore)}
          onClose={() => setActiveQuestModal(null)}
          spendStamina={spendStaminaHandler}
        />
      )}

      {/* Modal Lau Chùi Bàn Thờ */}
      {activeQuestModal === 'CLEAN_ALTAR' && (
        <AltarCleaningModal
          onComplete={(mBonus, sRestore) => handleCompleteQuestActivity('CLEAN_ALTAR', mBonus, sRestore)}
          onClose={() => setActiveQuestModal(null)}
          spendStamina={spendStaminaHandler}
        />
      )}

      {/* Modal Hoạt Động Thiện Tâm & Cứu Tế */}
      {activeQuestModal === 'CHARITY' && (
        <CharityModal
          onComplete={(mBonus, sRestore) => handleCompleteQuestActivity('CHARITY', mBonus, sRestore)}
          onClose={() => setActiveQuestModal(null)}
          spendStamina={spendStaminaHandler}
        />
      )}

      {/* Modal Chép Kinh & Viết Thư Pháp */}
      {activeQuestModal === 'CALLIGRAPHY' && (
        <CalligraphyModal
          isOpen={true}
          onClose={() => setActiveQuestModal(null)}
          onAddMerit={(mBonus) => handleCompleteQuestActivity('CALLIGRAPHY', mBonus, 20)}
          spendStamina={spendStaminaHandler}
        />
      )}
      </Suspense>

      {/* Modal Sổ Tay Tỉnh Thức */}
      {showJournalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl">
          <div className="anime-paper-panel max-w-2xl w-full rounded-[32px] p-6 sm:p-8 relative flex flex-col border-2 border-pink-400/40 shadow-[0_20px_60px_rgba(244,114,182,0.25)] max-h-[85vh] overflow-hidden">
            <button
              onClick={() => setShowJournalModal(false)}
              className="absolute top-5 right-5 text-purple-900/50 hover:text-pink-600 p-2.5 rounded-full hover:bg-pink-100 transition-colors cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="flex items-center gap-3 border-b border-purple-200/60 pb-4 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-2xl text-white shadow-[0_4px_16px_rgba(244,114,182,0.4)] border border-white/50">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-heading text-xl font-black text-purple-950">
                  Sổ Tay Tỉnh Thức
                </h3>
                <p className="text-xs text-purple-800/80 font-sans font-semibold">
                  Kho tàng pháp ngữ & các câu kệ ngộ đạo thu thập qua các buổi thính pháp.
                </p>
              </div>
            </div>

            <div className="space-y-3 overflow-y-auto pr-1 flex-1">
              {unlockedQuotes.map((q, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-white/80 border-2 border-pink-200/70 text-xs text-purple-950 italic font-serif leading-relaxed shadow-sm flex items-start gap-2.5 hover:bg-pink-50/70 transition-colors"
                >
                  <span className="text-pink-500 text-sm">📜</span>
                  <span>&ldquo;{q}&rdquo;</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
