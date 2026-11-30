// ============================================================================
// KHO TÀNG KINH ĐIỂN PHẬT GIÁO THIỀN MÔN (SACRED BUDDHIST SCRIPTURES DATASET)
// Dùng cho Sảnh Phải (Tàng Kinh Các / Thư Viện Kinh Phật)
// ============================================================================

export interface SutraChapter {
  id: string;
  chapterIndex: number;
  title: string;
  originalText?: string;
  vietnameseText: string;
  zenInsight: string;
}

export interface SutraScripture {
  id: 'bat_nha' | 'pho_mon' | 'phap_cu' | 'kim_cang';
  title: string;
  sanskritName: string;
  significance: string;
  icon: string;
  meritPoints: number;
  wisdomPoints: number;
  peacePoints: number;
  chapters: SutraChapter[];
}

export const BUDDHIST_SUTRAS: Record<string, SutraScripture> = {
  bat_nha: {
    id: 'bat_nha',
    title: 'Bát Nhã Ba La Mật Đa Tâm Kinh',
    sanskritName: 'Prajñāpāramitā Hṛdaya Sūtra',
    significance: 'Trái tim của trí tuệ cứu cánh, soi tỏ ngũ uẩn giai không, vượt thoát mọi khổ nạn ách ách.',
    icon: '✨',
    meritPoints: 50,
    wisdomPoints: 60,
    peacePoints: 45,
    chapters: [
      {
        id: 'bn_01',
        chapterIndex: 1,
        title: 'Phẩm 1: Quán Tự Tại Soi Thấu Ngũ Uẩn',
        originalText: '觀自在菩薩。行深般若波羅蜜多時。照見五蘊皆空。度一切苦厄。',
        vietnameseText:
          'Khi Bồ Tát Quán Tự Tại thực hành sâu xa trí tuệ Bát Nhã Ba La Mật Đa, Ngài soi thấy năm uẩn đều là không, liền vượt qua mọi khổ đau tai ách.\n\nNày Xá Lợi Tử! Sắc chẳng khác không, không chẳng khác sắc. Sắc tức là không, không tức là sắc. Thọ, tưởng, hành, thức cũng đều như thế.',
        zenInsight: 'Vạn vật nương nhau mà sinh khởi, bản tính vốn thanh tịnh tự tại. Nhìn thấu tánh không là cội nguồn của an lạc thảnh thơi.',
      },
      {
        id: 'bn_02',
        chapterIndex: 2,
        title: 'Phẩm 2: Các Pháp Không Tướng & Vô Quái Ngại',
        originalText: '舍利子。是諸法空相。不生不滅。不垢不淨。不增不減。',
        vietnameseText:
          'Này Xá Lợi Tử! Tướng không của các pháp: không sinh không diệt, không nhơ không sạch, không thêm không bớt.\n\nCho nên trong cõi không, không có sắc, thọ, tưởng, hành, thức; không có mắt, tai, mũi, lưỡi, thân, ý; không có sắc, thanh, hương, vị, xúc, pháp.\n\nBồ Đề Tát Đỏa nương trí tuệ Bát Nhã nên tâm không quái ngại; vì không quái ngại nên không sợ hãi, xa lìa mộng tưởng điên đảo, đạt đến Niết Bàn rốt ráo.',
        zenInsight: 'Khi tâm không còn vướng mắc bởi được mất, khen chê, thị phi, thì không ngọn gió trần tục nào có thể làm lay chuyển sự an định bên trong.',
      },
      {
        id: 'bn_03',
        chapterIndex: 3,
        title: 'Phẩm 3: Đại Minh Chú Cứu Cánh',
        originalText: '故知般若波羅蜜多。是大神咒。是大明咒。是無上咒。是無等等咒。',
        vietnameseText:
          'Nên biết Bát Nhã Ba La Mật Đa là thần chú đại linh, là thần chú đại minh, là thần chú tối thượng, là thần chú không gì sánh bằng, trừ dứt tất cả khổ đau, chân thật không hư dối.\n\nLiền thuyết chú rằng: Yết đế, yết đế, ba la yết đế, ba la tăng yết đế, bồ đề tát bà ha! (Gate gate pāragate pārasaṃgate bodhi svāhā).',
        zenInsight: 'Vượt qua bờ mê, cùng nhau bước sang bờ giác ngộ an lành.',
      },
    ],
  },

  pho_mon: {
    id: 'pho_mon',
    title: 'Phẩm Quán Thế Âm Bồ Tát Phổ Môn',
    sanskritName: 'Samantamukha Parivarta (Diệu Pháp Liên Hoa Kinh)',
    significance: 'Hạnh nguyện từ bi cứu khổ cứu nạn của Bồ Tát Quán Thế Âm, ứng hiện khắp mười phương cõi nước.',
    icon: '🪷',
    meritPoints: 60,
    wisdomPoints: 50,
    peacePoints: 60,
    chapters: [
      {
        id: 'pm_01',
        chapterIndex: 1,
        title: 'Phẩm 1: Nhân Duyên Danh Hiệu Quán Thế Âm',
        originalText: '爾時無盡意菩薩。即從座起。偏袒右肩。合掌向佛。而作是言。世尊。觀世音菩薩。以何因緣。名觀世音。',
        vietnameseText:
          'Bấy giờ ngài Vô Tận Ý Bồ Tát chắp tay bạch Phật: "Bạch Thế Tôn! Vì nhân duyên gì Bồ Tát Quán Thế Âm có tên là Quán Thế Âm?"\n\nĐức Phật bảo: "Thiện nam tử! Nếu có vô lượng trăm nghìn muôn ức chúng sinh gặp phải khổ não, nhất tâm xưng niệm danh hiệu Quán Thế Âm Bồ Tát, Ngài liền quán xét âm thanh ấy mà cứu độ cho đều được giải thoát."',
        zenInsight: 'Lòng từ bi luôn lắng nghe tiếng kêu tha thiết của muôn loài mà không phán xét, đem lại sự chở che bình yên.',
      },
      {
        id: 'pm_02',
        chapterIndex: 2,
        title: 'Phẩm 2: Ứng Hóa Thân Độ Chúng Sinh',
        originalText: '應以佛身得度者。觀世音菩薩。即現佛身而為說法。',
        vietnameseText:
          'Quán Thế Âm Bồ Tát dùng sức thần thông tự tại, dạo khắp cõi nước. Nơi nào cần hiện thân Phật để hóa độ, Ngài liền hiện thân Phật thuyết pháp; nơi nào cần thân cư sĩ, tể quan, hay đồng nam đồng nữ, Ngài đều tùy duyên ứng hiện để đem lại an vui cứu khổ.',
        zenInsight: 'Tùy duyên hóa độ, hòa nhập vào đời sống để sẻ chia nâng đỡ, đó là tinh thần Bồ Tát đạo cao cả.',
      },
      {
        id: 'pm_03',
        chapterIndex: 3,
        title: 'Phẩm 3: Kệ Tụng Diệu Âm Quán Thế Âm',
        originalText: '妙音觀世音。梵音海潮音。勝彼世間音。是故須常念。念念勿生疑。',
        vietnameseText:
          'Diệu âm, Quán Thế Âm,\nPhạm âm, hải triều âm,\nTiếng vượt trần gian ấy,\nNên phải thường tưởng niệm,\nTừng niệm chớ sinh nghi,\nQuán Âm bậc tịnh thánh,\nNơi khổ não tử ách,\nLàm nơi nương tựa lành.',
        zenInsight: 'Tâm niệm thuần khiết hướng về điều thiện lành sẽ đánh thức hạt giống từ bi vốn có trong lòng mỗi người.',
      },
    ],
  },

  phap_cu: {
    id: 'phap_cu',
    title: 'Kinh Pháp Cú (Dhammapada)',
    sanskritName: 'Dhammapada - Lời Vàng Đức Phật',
    significance: 'Lời dạy tinh hoa nguyên thủy về chánh niệm, điều phục tâm ý, gieo nhân thiện gặt quả phúc an lạc.',
    icon: '📜',
    meritPoints: 45,
    wisdomPoints: 55,
    peacePoints: 50,
    chapters: [
      {
        id: 'pc_01',
        chapterIndex: 1,
        title: 'Phẩm Song Yếu: Tâm Làm Chủ Mọi Pháp',
        originalText: 'Manopubbaṅgamā dhammā manoseṭṭhā manomayā...',
        vietnameseText:
          'Tâm dẫn đầu mọi pháp,\nTâm làm chủ, tâm tạo.\nNếu với tâm thanh tịnh,\nNói năng hay hành động,\nAn lạc sẽ theo sau,\nNhư bóng không rời hình.\n\nOán thù diệt oán thù,\nĐời này không thể có.\nTừ bi diệt hận thù,\nLà định luật ngàn thu.',
        zenInsight: 'Tâm ý thanh tịnh tạo tác nên thế giới an lành. Hận thù chỉ có thể được hóa giải bằng tình thương chân thật.',
      },
      {
        id: 'pc_02',
        chapterIndex: 2,
        title: 'Phẩm Không Phóng Dật: Con Đường Bất Tử',
        originalText: 'Appamādo amatapadaṃ pamādo maccuno padaṃ...',
        vietnameseText:
          'Không phóng dật: nẻo bất tử,\nPhóng dật: nẻo tử sinh.\nNgười không phóng dật không bao giờ chết,\nKẻ phóng dật tựa như người đã chết.\n\nNgười trí tuệ chuyên cần,\nTự xây hòn đảo nhỏ,\nGiữa dòng đời nước xiết,\nKhông sóng gió cuốn trôi.',
        zenInsight: 'Chánh niệm tỉnh thức trong từng bước đi, từng hơi thở chính là bến đỗ vững chãi nhất giữa bão giông cuộc đời.',
      },
      {
        id: 'pc_03',
        chapterIndex: 3,
        title: 'Phẩm Tâm: Điều Phục Tâm An Lạc',
        originalText: 'Phandanaṃ capalaṃ cittaṃ dūrakkhaṃ dunnivārayaṃ...',
        vietnameseText:
          'Tâm dao động khó phòng,\nNhư cá quăng lên bờ.\nTâm khéo được điều phục,\nĐem lại niềm an vui.\n\nThắng muôn ngàn quân địch,\nTrên chiến địa sa trường,\nKhông bằng tự thắng mình,\nChiến công ấy tối thượng.',
        zenInsight: 'Chiến thắng vĩ đại nhất đời người là chiến thắng sự nóng giận, tham lam và cố chấp của chính bản thân mình.',
      },
    ],
  },

  kim_cang: {
    id: 'kim_cang',
    title: 'Kinh Kim Cang Bát Nhã Ba La Mật',
    sanskritName: 'Vajracchedikā Prajñāpāramitā Sūtra',
    significance: 'Thanh gươm kim cương chặt đứt mọi chấp ngã, chấp pháp, đạt đến cái thấy tính không vô trụ sinh tâm.',
    icon: '💎',
    meritPoints: 55,
    wisdomPoints: 65,
    peacePoints: 50,
    chapters: [
      {
        id: 'kc_01',
        chapterIndex: 1,
        title: 'Phẩm 1: Hàng Phục & An Trụ Tâm Bồ Đề',
        originalText: '應如是住。如是降伏其心。',
        vietnameseText:
          'Trưởng lão Tu Bồ Đề thưa Phật: "Bạch Thế Tôn! Thiện nam tử, thiện nữ nhân phát tâm Bồ Đề vô thượng, nên an trụ tâm như thế nào? Nên hàng phục tâm như thế nào?"\n\nPhật dạy: "Độ hết thảy chúng sinh vào Vô Dư Niết Bàn mà không thấy có một chúng sinh nào được diệt độ. Vì sao? Vì nếu Bồ Tát còn có tướng ngã, tướng nhân, tướng chúng sinh, tướng thọ giả thì chẳng phải là Bồ Tát."',
        zenInsight: 'Làm việc thiện lành cứu giúp đời mà không thấy mình làm ơn, không đòi hỏi trả nghĩa, tâm ấy chính là tâm Phật.',
      },
      {
        id: 'kc_02',
        chapterIndex: 2,
        title: 'Phẩm 2: Vô Trụ Sinh Tâm',
        originalText: '應無所住而生其心。不應住色生心。不應住聲香味觸法生心。',
        vietnameseText:
          'Bồ Tát không nên trụ vào sắc mà sinh tâm, không nên trụ vào thanh, hương, vị, xúc, pháp mà sinh tâm. Nên không có chỗ trụ mà sinh khởi tâm thanh tịnh tự tại (Ưng vô sở trụ nhi sinh kỳ tâm).\n\nNhư người đi thuyền qua sông, khi sang đến bờ kia rồi thì buông bỏ con thuyền, chớ vác thuyền đi trên bộ.',
        zenInsight: 'Mọi giáo pháp phương tiện là ngón tay chỉ trăng. Đừng chấp vào ngón tay mà quên đi vầng trăng rạng rỡ của giác ngộ.',
      },
      {
        id: 'kc_03',
        chapterIndex: 3,
        title: 'Phẩm 3: Kệ Tứ Cú Mộng Huyễn Bào Ảnh',
        originalText: '一切有為法。如夢幻泡影。如露亦如電。應作如是觀。',
        vietnameseText:
          'Tất cả pháp hữu vi,\nNhư mộng, huyễn, bọt, bóng,\nNhư sương, cũng như chớp,\nNên nhìn ngắm như thế.\n\nKhi Phật thuyết kinh này xong, Trưởng lão Tu Bồ Đề cùng toàn thể đại chúng đều sinh lòng hoan hỷ, tin nhận phụng hành.',
        zenInsight: 'Mọi hiện tượng sinh diệt như ánh chớp giữa màn đêm. Nhìn thấy lẽ vô thường giúp tâm ta buông xả muộn phiền, an trú vào hiện tại nhiệm mầu.',
      },
    ],
  },
};

export function getSutraById(id: string): SutraScripture | undefined {
  return BUDDHIST_SUTRAS[id];
}

export function getAllSutras(): SutraScripture[] {
  return Object.values(BUDDHIST_SUTRAS);
}
