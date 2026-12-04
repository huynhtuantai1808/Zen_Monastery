import React from 'react';
import { X } from 'lucide-react';

export type PilgrimageRitualType = 'NONE' | 'LIGHT_INCENSE' | 'PROSTRATE_BOW' | 'MEDITATION_PRAY';

export interface PilgrimageHudProps {
  readonly activeBlessing: string | null;
  readonly onCloseBlessing: () => void;
}

export interface PilgrimageButtonConfig {
  key: PilgrimageRitualType;
  label: string;
  icon: string;
  description: string;
  soundKey: 'bowl' | 'bell' | 'woodfish' | 'chime';
}

export const PILGRIMAGE_BUTTON_CONFIGS: PilgrimageButtonConfig[] = [
  {
    key: 'LIGHT_INCENSE',
    label: 'Thắp Hương',
    icon: '🪔',
    description: 'Dâng hương trầm thanh khiết trước tôn tượng Quán Thế Âm Bồ Tát',
    soundKey: 'bowl',
  },
  {
    key: 'PROSTRATE_BOW',
    label: 'Vái Lạy',
    icon: '🙏',
    description: 'Quỳ trên bồ đoàn hoa sen thành tâm khấu đầu đảnh lễ tam bái',
    soundKey: 'bell',
  },
  {
    key: 'MEDITATION_PRAY',
    label: 'Cầu Nguyện',
    icon: '✨',
    description: 'Chắp tay phát nguyện từ bi, nhận pháp thoại chúc phúc an lạc',
    soundKey: 'chime',
  },
];

export interface GuanyinBlessingVerse {
  id: string;
  title: string;
  invoking: string;
  verse: string;
  blessing: string;
}

export const GUANYIN_BLESSING_VERSES: GuanyinBlessingVerse[] = [
  {
    id: 'prayer_peace_protection',
    title: 'Văn Khấn Cầu An • Tiêu Tai Tường Hòa',
    invoking: 'Nam Mô Đại Từ Đại Bi Tầm Thinh Cứu Khổ Cứu Nạn Linh Cảm Quán Thế Âm Bồ Tát.',
    verse: 'Đệ tử chí tâm đảnh lễ Đức Mẹ Quán Âm. Cúi xin Bồ Tát rưới giọt nước cam lộ thanh tịnh, xoa dịu khổ đau, rửa sạch trần lao phiền não.',
    blessing: 'Nguyện xin Bồ Tát từ bi che chở cho gia đạo tường hòa, bốn mùa bình an, tai qua nạn khỏi, muôn việc hanh thông cát tường.',
  },
  {
    id: 'prayer_wisdom_compassion',
    title: 'Văn Khấn Cầu Trí Tuệ • Bồ Đề Tâm',
    invoking: 'Nam Mô Đại Bi Quán Thế Âm Bồ Tát Ma Ha Tát.',
    verse: 'Đệ tử chí tâm sám hối tội khiên, nguyện nương ánh từ quang Bồ Tát soi đường dẫn lối, dứt sạch tham sân chấp niệm nơi cõi hồng trần.',
    blessing: 'Cầu xin Bồ Tát khai mở trí tuệ sáng trong, nuôi dưỡng lòng từ bi hỷ xả yêu thương muôn loài, gieo mầm phúc thiện, thân tâm thường an lạc.',
  },
  {
    id: 'prayer_wishes_fulfilled',
    title: 'Văn Khấn Sở Cầu Như Ý • Sở Nguyện Tòng Tâm',
    invoking: 'Chí Tâm Quy Mạng Đấng Vô Lượng Từ Bi Đại Nguyện Hóa Thân.',
    verse: 'Trước tôn tượng Bạch Ngọc trang nghiêm, đệ tử chí thành dâng trọn lòng kính tín, quy y Tam Bảo, phát nguyện phụng sự việc thiện việc lành.',
    blessing: 'Cúi xin Bồ Tát từ bi chứng minh gia hộ, cho mọi ước nguyện chân chính đều được thành tựu, sở cầu xứng ý, sở nguyện tòng tâm, phước duyên tăng trưởng.',
  },
  {
    id: 'prayer_cam_lo_healing',
    title: 'Văn Khấn Cam Lộ • Hóa Giải Khổ Đau',
    invoking: 'Nam Mô Linh Cảm Quán Thế Âm Bồ Tát Chứng Minh Gia Hộ.',
    verse: 'Cành dương liễu phất sạch bụi trần gian, nước tịnh bình rưới mát mười phương cõi, xoa dịu mọi vết thương và muộn phiền nơi nhân thế.',
    blessing: 'Nguyện cho non sông an định, nhà nhà ấm no hạnh phúc, kẻ mất được siêu sinh cõi tịnh, người còn tăng phúc tăng thọ, muôn loài đều thấm nhuần Phật pháp.',
  },
];

export const PilgrimageActionHud: React.FC<PilgrimageHudProps> = ({
  activeBlessing,
  onCloseBlessing,
}) => {
  if (!activeBlessing) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm pointer-events-auto animate-fade-in">
      <div className="relative max-w-md w-full bg-gradient-to-b from-stone-900 via-amber-950/70 to-stone-900 rounded-2xl border-2 border-amber-400/60 p-6 shadow-2xl text-center">
        {/* Close Button */}
        <button
          type="button"
          onClick={onCloseBlessing}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-full text-amber-300 hover:text-white hover:bg-amber-900/50 transition-colors cursor-pointer"
          aria-label="Đóng"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Mandala Halo Icon */}
        <div className="mx-auto w-14 h-14 mb-3 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-2xl shadow-inner">
          🪷
        </div>

        <h3 className="text-xl font-bold font-serif text-amber-300 tracking-wide mb-1">
          Văn Khấn Nguyện Quán Thế Âm Bồ Tát
        </h3>
        <p className="text-xs uppercase tracking-widest text-amber-400/80 mb-3 font-mono">
          Nam Mô Đại Bi Quán Thế Âm Bồ Tát
        </p>

        <div className="p-4 mb-4 rounded-xl bg-black/45 border border-amber-500/35 text-amber-100 font-serif text-sm md:text-base leading-relaxed shadow-sm whitespace-pre-line text-left">
          {activeBlessing}
        </div>

        <button
          type="button"
          onClick={onCloseBlessing}
          className="w-full py-2.5 px-4 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-medium rounded-xl shadow-lg shadow-amber-600/40 border border-amber-300/40 transition-all active:scale-98 cursor-pointer"
        >
          Chí Tâm Đảnh Lễ & Hoan Hỷ Tiếp Nhận 🙏
        </button>
      </div>
    </div>
  );
};
