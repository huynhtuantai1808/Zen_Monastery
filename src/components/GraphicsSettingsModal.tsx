import React from 'react';
import { X, Sparkles, Zap, Check, Monitor, Sliders, Gauge } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import type { PerformanceQualityTier } from '../performance/domain';

interface GraphicsSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const QUALITY_CARDS: Array<{
  tier: PerformanceQualityTier;
  title: string;
  badge: string;
  badgeClass: string;
  desc: string;
  bullets: [string, string];
  iconBgActive: string;
}> = [
  {
    tier: 'SAVER',
    title: 'Đồ họa Tiết Kiệm (Máy yếu)',
    badge: 'Mượt tối đa ⚡',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    desc: 'Giới hạn phân giải nhẹ, tắt bóng động & làm mờ nền, giảm mật độ hạt và tối ưu shader cho di động.',
    bullets: ['Mục tiêu 60 FPS mượt mà, nhẹ GPU', 'Tối đa 6 đồng tu 3D gần nhất'],
    iconBgActive: 'bg-emerald-500/20 text-emerald-300',
  },
  {
    tier: 'BALANCED',
    title: 'Đồ họa Cân Bằng (Phổ thông)',
    badge: 'Ổn định ✨',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
    desc: 'Phân giải 1.0x sắc rõ, bật khử răng cưa, tắt bóng động nặng để giữ 60 FPS êm dịu trên laptop văn phòng.',
    bullets: ['Pixel Ratio 1.0x • Không bóng nặng', 'Hiển thị tới 12 đồng tu 3D'],
    iconBgActive: 'bg-sky-500/20 text-sky-300',
  },
  {
    tier: 'HIGH',
    title: 'Đồ họa Sắc Nét (Máy khỏe)',
    badge: 'Đầy đủ 💎',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    desc: 'Độ phân giải 1.25x, bóng đổ PCF 1024x1024, mật độ hạt thời tiết và tầm nhìn toàn cảnh tối đa.',
    bullets: ['Pixel Ratio 1.25x • Bóng PCF 1024', 'Hiển thị tới 24 đồng tu 3D'],
    iconBgActive: 'bg-amber-500/20 text-amber-300',
  },
];

export const GraphicsSettingsModal: React.FC<GraphicsSettingsModalProps> = ({ isOpen, onClose }) => {
  const { performanceSettings, setPerformanceQuality, setPerformanceSettings } = useGameStore();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-stone-900 border border-amber-500/30 rounded-2xl p-5 sm:p-6 shadow-2xl text-stone-100 font-sans">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-serif font-bold text-amber-200">Cài Đặt Đồ Họa & Hiệu Năng</h2>
              <p className="text-xs text-stone-400 font-serif">
                Tùy chỉnh để tối ưu mượt mà cho máy cấu hình thấp hoặc nâng cao độ sắc nét
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-200 hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Quality Tiers */}
        <div className="mt-4 space-y-3">
          {QUALITY_CARDS.map((card) => {
            const active = performanceSettings.quality === card.tier;
            return (
              <div
                key={card.tier}
                onClick={() => setPerformanceQuality(card.tier)}
                className={`cursor-pointer rounded-xl p-3.5 sm:p-4 border transition-all duration-200 ${
                  active
                    ? 'bg-amber-950/30 border-amber-500/80 ring-2 ring-amber-500/20'
                    : 'bg-stone-950/40 border-stone-800 hover:border-stone-700 hover:bg-stone-800/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-xl ${active ? card.iconBgActive : 'bg-stone-800 text-stone-400'}`}>
                      {card.tier === 'SAVER' ? (
                        <Zap className="w-5 h-5" />
                      ) : card.tier === 'BALANCED' ? (
                        <Gauge className="w-5 h-5" />
                      ) : (
                        <Sparkles className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-serif font-bold text-sm text-stone-100">{card.title}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${card.badgeClass}`}>
                          {card.badge}
                        </span>
                      </div>
                      <p className="text-xs text-stone-400 mt-1">{card.desc}</p>
                    </div>
                  </div>
                  {active && (
                    <div className="p-1 rounded-full bg-amber-500 text-stone-950 shrink-0">
                      <Check className="w-4 h-4 stroke-[3]" />
                    </div>
                  )}
                </div>

                <div className="mt-2.5 pt-2.5 border-t border-stone-800/60 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-stone-400">
                  <div>• {card.bullets[0]}</div>
                  <div>• {card.bullets[1]}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Fine-grained Toggles */}
        <div className="mt-4 pt-4 border-t border-stone-800 space-y-2.5">
          <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-stone-950/50 border border-stone-800 cursor-pointer hover:border-stone-700">
            <div>
              <div className="text-xs font-serif font-semibold text-stone-100">Tự Động Thích Ứng khi FPS giảm</div>
              <div className="text-[11px] text-stone-400">
                Tự động hạ nhẹ hiệu ứng phụ nếu tốc độ khung hình giảm kéo dài
              </div>
            </div>
            <input
              type="checkbox"
              checked={performanceSettings.autoScale}
              onChange={(e) => setPerformanceSettings({ autoScale: e.target.checked })}
              className="w-4 h-4 accent-emerald-500 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-stone-950/50 border border-stone-800 cursor-pointer hover:border-stone-700">
            <div>
              <div className="text-xs font-serif font-semibold text-stone-100">Giao Diện Nhẹ (Tắt làm mờ nền)</div>
              <div className="text-[11px] text-stone-400">
                Giảm tải GPU đáng kể khi mở nhiều bảng hội thoại và HUD
              </div>
            </div>
            <input
              type="checkbox"
              checked={performanceSettings.liteUi}
              onChange={(e) => setPerformanceSettings({ liteUi: e.target.checked })}
              className="w-4 h-4 accent-emerald-500 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-stone-950/50 border border-stone-800 cursor-pointer hover:border-stone-700">
            <div>
              <div className="text-xs font-serif font-semibold text-stone-100">Giới Hạn 30 FPS Tiết Kiệm Pin</div>
              <div className="text-[11px] text-stone-400">
                Giảm nhiệt độ máy và tiết kiệm pin trên laptop / điện thoại
              </div>
            </div>
            <input
              type="checkbox"
              checked={performanceSettings.targetFps === 30}
              onChange={(e) => setPerformanceSettings({ targetFps: e.target.checked ? 30 : 60 })}
              className="w-4 h-4 accent-emerald-500 cursor-pointer"
            />
          </label>
        </div>

        {/* Footer info note */}
        <div className="mt-4 p-3 rounded-xl bg-stone-950/60 border border-stone-800/80 flex items-center gap-2.5 text-xs text-stone-400">
          <Monitor className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Áp dụng tức thì không tải lại trang và tự động lưu vào trình duyệt.</span>
        </div>

        {/* Close button */}
        <div className="mt-4 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-serif font-bold text-xs transition-all shadow-md active:scale-95 cursor-pointer"
          >
            Đóng & Tiếp tục
          </button>
        </div>
      </div>
    </div>
  );
};
