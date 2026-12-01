import React, { useState, useEffect } from 'react';
import { X, ChevronLeft, ChevronRight, Sparkles, CheckCircle2 } from 'lucide-react';
import { BUDDHIST_SUTRAS, getAllSutras, type SutraScripture, type SutraChapter } from '../data/buddhistSutras';
import { soundEngine } from '../services/audioEngine';

export interface SutraReaderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompleteSutra?: (sutraId: string, merit: number, wisdom: number, peace: number) => void;
  initialSutraId?: string;
}

export const SutraReaderModal: React.FC<SutraReaderModalProps> = ({
  isOpen,
  onClose,
  onCompleteSutra,
  initialSutraId = 'bat_nha',
}) => {
  const allSutras = getAllSutras();
  const [selectedSutraId, setSelectedSutraId] = useState<string>(initialSutraId);
  const [currentChapterIdx, setCurrentChapterIdx] = useState<number>(0);
  const [completedSutras, setCompletedSutras] = useState<Record<string, boolean>>({});
  const [completionFeedback, setCompletionFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setCompletionFeedback(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentSutra: SutraScripture = BUDDHIST_SUTRAS[selectedSutraId] || allSutras[0];
  const chapters: SutraChapter[] = currentSutra.chapters || [];
  const currentChapter: SutraChapter | undefined = chapters[currentChapterIdx] || chapters[0];
  const isFinalChapter = currentChapterIdx === chapters.length - 1;
  const isCurrentSutraCompleted = Boolean(completedSutras[currentSutra.id]);

  const handleSelectSutra = (sutraId: string) => {
    setSelectedSutraId(sutraId);
    setCurrentChapterIdx(0);
    setCompletionFeedback(null);
    soundEngine.playWoodenFish();
  };

  const handleNextChapter = () => {
    if (currentChapterIdx < chapters.length - 1) {
      setCurrentChapterIdx((prev) => prev + 1);
      setCompletionFeedback(null);
      soundEngine.playWoodenFish();
    }
  };

  const handlePrevChapter = () => {
    if (currentChapterIdx > 0) {
      setCurrentChapterIdx((prev) => prev - 1);
      setCompletionFeedback(null);
      soundEngine.playWoodenFish();
    }
  };

  const handleCompleteSutra = () => {
    soundEngine.playSingingBowl();
    if (!isCurrentSutraCompleted) {
      setCompletedSutras((prev) => ({ ...prev, [currentSutra.id]: true }));
      setCompletionFeedback('✨ Viên mãn thời khóa! Đã hồi hướng công đức và trí tuệ từ bộ kinh này.');
      if (onCompleteSutra) {
        onCompleteSutra(
          currentSutra.id,
          currentSutra.meritPoints,
          currentSutra.wisdomPoints,
          currentSutra.peacePoints
        );
      }
    } else {
      setCompletionFeedback('🪷 Hoan hỷ ôn tụng lại kinh điển! (Công đức bộ kinh này đã được ghi nhận trong phiên chơi)');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-md animate-fade-in pointer-events-auto">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-stone-900 border-2 border-amber-600/50 rounded-2xl shadow-2xl shadow-amber-950/60 overflow-hidden text-stone-100 font-serif">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-amber-950/90 via-stone-900 to-amber-950/90 border-b border-amber-600/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-xl shadow-inner">
              📜
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-amber-300 tracking-wide flex items-center gap-2">
                <span>Tàng Kinh Các • Đọc Tụng Kinh Điển</span>
                <Sparkles className="w-4 h-4 text-amber-400" />
              </h2>
              <p className="text-xs text-amber-200/70 font-sans tracking-wide">
                Chánh điện Sảnh Phải • Nơi lưu giữ Tam Tạng Thánh Giáo
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-amber-200/80 hover:text-white hover:bg-stone-800 transition-colors"
            title="Đóng giao diện đọc kinh"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sutra Category Tabs */}
        <div className="flex items-center gap-2 px-4 py-2.5 bg-stone-950/80 border-b border-stone-800 overflow-x-auto scrollbar-none font-sans">
          {allSutras.map((sutra) => {
            const isSelected = sutra.id === currentSutra.id;
            const isCompleted = completedSutras[sutra.id];

            return (
              <button
                key={sutra.id}
                type="button"
                onClick={() => handleSelectSutra(sutra.id)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-all ${
                  isSelected
                    ? 'bg-amber-600 text-white shadow-md shadow-amber-600/40 border border-amber-400'
                    : 'bg-stone-800/80 hover:bg-stone-700 text-stone-300 border border-stone-700/60'
                }`}
              >
                <span>{sutra.icon}</span>
                <span>{sutra.title}</span>
                {isCompleted && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
              </button>
            );
          })}
        </div>

        {/* Content Body (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-gradient-to-b from-stone-900 to-stone-950">
          {/* Scripture Info Banner */}
          <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/20 text-xs sm:text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <span className="text-amber-400 font-mono italic">
                {currentSutra.sanskritName}
              </span>
              <div className="flex items-center gap-3 text-amber-200/80 font-sans">
                <span>✨ Công Đức: +{currentSutra.meritPoints}</span>
                <span>💡 Trí Tuệ: +{currentSutra.wisdomPoints}</span>
                <span>🧘 An Lạc: +{currentSutra.peacePoints}</span>
              </div>
            </div>
            <p className="text-stone-300 font-serif leading-relaxed">
              {currentSutra.significance}
            </p>
          </div>

          {/* Chapter Title & Navigation Indicator */}
          <div className="flex items-center justify-between border-b border-amber-500/20 pb-2">
            <h3 className="text-base sm:text-lg font-bold text-amber-200">
              {currentChapter?.title}
            </h3>
            <span className="text-xs font-mono text-amber-400/80 px-2.5 py-0.5 rounded-full bg-stone-800 border border-stone-700">
              Phần {currentChapterIdx + 1} / {chapters.length}
            </span>
          </div>

          {/* Original Text / Sanskrit / Sino-Vietnamese (if available) */}
          {currentChapter?.originalText && (
            <div className="p-3 rounded-lg bg-black/40 border border-stone-800 text-stone-400 font-serif text-sm tracking-widest text-center leading-loose">
              {currentChapter.originalText}
            </div>
          )}

          {/* Vietnamese Scripture Translation & Verses */}
          <div className="p-4 sm:p-5 rounded-xl bg-stone-900/90 border border-amber-500/30 text-stone-100 text-base sm:text-lg leading-relaxed shadow-inner whitespace-pre-line font-serif selection:bg-amber-600 selection:text-white">
            {currentChapter?.vietnameseText}
          </div>

          {/* Zen Insight Reflection Box */}
          {currentChapter?.zenInsight && (
            <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-emerald-200/90 text-sm leading-relaxed flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-emerald-300 block mb-0.5">Lời Thiền Quán Khai Sáng:</span>
                <p className="font-serif italic text-emerald-100/90">
                  "{currentChapter.zenInsight}"
                </p>
              </div>
            </div>
          )}

          {completionFeedback && (
            <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-200 text-sm font-sans flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{completionFeedback}</span>
            </div>
          )}
        </div>

        {/* Footer Actions & Navigation */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 bg-stone-950 border-t border-stone-800 font-sans">
          <button
            type="button"
            onClick={handlePrevChapter}
            disabled={currentChapterIdx === 0}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium border transition-all ${
              currentChapterIdx === 0
                ? 'opacity-30 cursor-not-allowed border-stone-800 text-stone-600'
                : 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700 active:scale-95'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Phần Trước</span>
          </button>

          <div className="flex items-center gap-2">
            {isFinalChapter ? (
              <button
                type="button"
                onClick={handleCompleteSutra}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white shadow-lg shadow-amber-600/40 border border-amber-400/50 active:scale-95 transition-all"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                <span>Hoàn Mãn Thời Khóa 🙏</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNextChapter}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-amber-700 hover:bg-amber-600 text-white border border-amber-500 active:scale-95 transition-all"
              >
                <span>Phần Tiếp Theo</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
