import { getMapleTreeColliders } from './environment/mapleTreeEnsemble';
import { getLaborNpcColliders } from './npcs/laborNpcs';

// =======================================================================
// MONASTERY COLLIDERS, ELEVATION LOGIC & ZONE DEFINITIONS

// =======================================================================

export interface TempleZoneCamera {
  yaw: number;
  pitch: number;
  dist: number;
  mode?: 'THIRD_PERSON' | 'ISOMETRIC' | 'ON_RAINY_DAYS';
}

export interface TempleZoneInfo {
  id: string;
  name: string;
  subtitle: string;
  dimensions: string;
  icon: string;
  desc: string;
  pos: { x: number; y?: number; z: number };
  actionKey:
  | 'GATE'
  | 'COURTYARD'
  | 'TOWER'
  | 'BELL'
  | 'POND'
  | 'CORRIDOR'
  | 'SANCTUARY'
  | 'MEDITATION'
  | 'LIBRARY'
  | 'BACK_GARDEN'
  | 'GUANYIN_HALL'
  | 'BALCONY'
  | 'STAIRS'
  | 'AERIAL'
  | 'NIGHT';
  camera?: TempleZoneCamera;
  facingAngle?: number;
  tourAction?: 'STAND' | 'INCENSE_BOW' | 'SIT_EDGE' | 'LIE_DOWN';
  tourSound?: 'bell' | 'bowl' | 'chime' | 'woodfish' | 'tea';
  navWaypoints?: Array<{ x: number; z: number }>;
}

export interface CircleObstacle {
  type: 'circle';
  x: number;
  z: number;
  r: number;
  minY?: number;
  maxY?: number;
  name?: string;
}

export interface BoxObstacle {
  type: 'box';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  name?: string;
}

export type MonasteryObstacle = CircleObstacle | BoxObstacle;

export const MONK_COLLISION_RADIUS = 0.45;

// Comprehensive monastery collision geometry (Circles & AABB Boxes)
export const MONASTERY_OBSTACLES: MonasteryObstacle[] = [
  // 0. TƯỜNG BAO KHUÔN VIÊN SƠN TỰ (MONASTERY PERIMETER BOUNDARY WALLS: 104m x 124m)
  // Tường Nam cánh Tây (South Wall West: X từ -52 đến -8, Z: 66)
  { type: 'box', minX: -53.2, maxX: -8.0, minZ: 65.3, maxZ: 66.8, maxY: 4.5, name: 'South Perimeter Wall West' },
  // Tường Nam cánh Đông (South Wall East: X từ 8 đến 52, Z: 66)
  { type: 'box', minX: 8.0, maxX: 53.2, minZ: 65.3, maxZ: 66.8, maxY: 4.5, name: 'South Perimeter Wall East' },
  // Tường Tây (West Wall: X = -52, Z từ 66 đến -58)
  { type: 'box', minX: -53.2, maxX: -51.3, minZ: -59.2, maxZ: 66.8, maxY: 4.5, name: 'West Perimeter Wall' },
  // Tường Bắc (North Wall: Z = -58, X từ -52 đến 52)
  { type: 'box', minX: -53.2, maxX: 53.2, minZ: -59.2, maxZ: -57.3, maxY: 4.5, name: 'North Perimeter Wall' },
  // Tường Đông (East Wall: X = 52, Z từ -58 đến 66)
  { type: 'box', minX: 51.3, maxX: 53.2, minZ: -59.2, maxZ: 66.8, maxY: 4.5, name: 'East Perimeter Wall' },

  // 0.1 HÀNG CÂY PHONG LÁ ĐỎ CỔ THỤ VEN TƯỜNG BAO & HAI BÊN CỔNG (26 cây phong - Zero-Clipping)
  ...getMapleTreeColliders(),

  // 0.2 CÁC NPC LAO TÁC THIỀN MÔN HẬU VIỆN (6 vị trí chú tiểu & phật tử lao tác)
  ...getLaborNpcColliders(),

  // 1. CỔNG TAM QUAN 3 GIAN CỔ TRUYỀN (Zone 1 Gate: 4 stone pillars + 3 open portals)
  // 4 trụ đá hoa cương bát giác Cổng Tam Quan (khoảng mở thông thủy > 3.5m cho mỗi gian)
  { type: 'circle', x: -7.2, z: 66.0, r: 0.72, name: 'Gate Pillar West Outer' },
  { type: 'circle', x: -2.4, z: 66.0, r: 0.72, name: 'Gate Pillar West Inner' },
  { type: 'circle', x: 2.4, z: 66.0, r: 0.72, name: 'Gate Pillar East Inner' },
  { type: 'circle', x: 7.2, z: 66.0, r: 0.72, name: 'Gate Pillar East Outer' },
  // Đôi tượng linh thú / sư tử đá chầu bậc tam cấp lối vào chính
  { type: 'circle', x: -3.8, z: 69.2, r: 0.65, name: 'Guardian Lion Left' },
  { type: 'circle', x: 3.8, z: 69.2, r: 0.65, name: 'Guardian Lion Right' },
  // Đôi đèn đá cổ kính mặt tiền cổng
  { type: 'circle', x: -8.2, z: 67.8, r: 0.6, name: 'Gate Stone Lantern L' },
  { type: 'circle', x: 8.2, z: 67.8, r: 0.6, name: 'Gate Stone Lantern R' },
  { type: 'circle', x: -8.6, z: 66.0, r: 0.35, name: 'Flagpole L' },
  { type: 'circle', x: 8.6, z: 66.0, r: 0.35, name: 'Flagpole R' },

  // 2. Sân Chùa (Zone 2 Courtyard, courtyardGroup at 0,0,20) - Bronze Censer, Bonsai pots & Stone lanterns
  { type: 'circle', x: 0.0, z: 22.0, r: 2.55, name: 'Bronze Censer' },
  { type: 'circle', x: -10.5, z: 22.0, r: 1.55, name: 'Bonsai SW' },
  { type: 'circle', x: -20.0, z: 15.0, r: 1.55, name: 'Bonsai W' },
  { type: 'circle', x: 20.0, z: 33.0, r: 1.55, name: 'Bonsai SE' },
  { type: 'circle', x: 20.0, z: 15.0, r: 1.55, name: 'Bonsai E' },
  { type: 'circle', x: -10.5, z: 8.0, r: 1.55, name: 'Bonsai NW' },
  { type: 'circle', x: 12.0, z: 35.0, r: 1.55, name: 'Bonsai SE Inner' },
  { type: 'circle', x: -8.0, z: 34.0, r: 0.75, name: 'Courtyard Lantern SW' },
  { type: 'circle', x: 8.0, z: 34.0, r: 0.75, name: 'Courtyard Lantern SE' },
  { type: 'circle', x: -14.0, z: 18.0, r: 0.75, name: 'Courtyard Lantern NW' },
  { type: 'circle', x: 14.0, z: 18.0, r: 0.75, name: 'Courtyard Lantern NE' },

  // 3. Bảo Tháp Men Ngọc (Zone 3 Jade Pagoda at 38, -20)
  // 3.1. Khối Chân Đế & Cánh Đài Sen Tam Cấp (Khóa cứng mọi phía ở tầng trệt Y < 2.95m, cho phép đi lại trên thềm Y = 3.0m)
  // Cánh Tây đài sen (Base West Wing)
  { type: 'box', minX: 28.5, maxX: 35.8, minZ: -29.5, maxZ: -10.8, maxY: 2.95, name: 'Pagoda Base West Wing' },
  // Cánh Đông đài sen (Base East Wing)
  { type: 'box', minX: 40.2, maxX: 47.5, minZ: -29.5, maxZ: -10.8, maxY: 2.95, name: 'Pagoda Base East Wing' },
  // Hậu chẩm phía Bắc đài sen (Base North Back)
  { type: 'box', minX: 35.8, maxX: 40.2, minZ: -29.5, maxZ: -26.0, maxY: 2.95, name: 'Pagoda Base North Back' },
  // Má bậc thang tam cấp hai bên lối lên phía Nam (Stairs Curbs)
  { type: 'box', minX: 35.0, maxX: 35.8, minZ: -10.8, maxZ: -7.5, name: 'Pagoda Step Curb Left' },
  { type: 'box', minX: 40.2, maxX: 41.0, minZ: -10.8, maxZ: -7.5, name: 'Pagoda Step Curb Right' },

  // 3.2. Thân Tháp Tầng 1 & Lan Can Thềm Thượng (Tier 1 Terrace & Body)
  // Thân tháp gỗ Tầng 1 (9.8m x 9.8m: X in [33.1, 42.9], Z in [-24.9, -15.1])
  { type: 'box', minX: 32.8, maxX: 43.2, minZ: -25.2, maxZ: -14.8, name: 'Jade Pagoda Core Walls' },
  // Lan can gỗ phía Tây (West Balustrade)
  { type: 'box', minX: 31.0, maxX: 31.8, minZ: -26.8, maxZ: -13.2, minY: 2.8, name: 'Pagoda Balustrade West' },
  // Lan can gỗ phía Đông (East Balustrade)
  { type: 'box', minX: 44.2, maxX: 45.0, minZ: -26.8, maxZ: -13.2, minY: 2.8, name: 'Pagoda Balustrade East' },
  // Lan can gỗ phía Bắc (North Balustrade)
  { type: 'box', minX: 31.8, maxX: 44.2, minZ: -26.8, maxZ: -26.0, minY: 2.8, name: 'Pagoda Balustrade North' },
  // Lan can gỗ mặt tiền phía Nam hai bên cửa (South Balustrade Wings)
  { type: 'box', minX: 31.0, maxX: 35.8, minZ: -13.8, maxZ: -13.0, minY: 2.8, name: 'Pagoda Balustrade South L' },
  { type: 'box', minX: 40.2, maxX: 45.0, minZ: -13.8, maxZ: -13.0, minY: 2.8, name: 'Pagoda Balustrade South R' },

  { type: 'circle', x: 33.5, z: -12.5, r: 0.75, name: 'Pagoda Front Lantern L' },
  { type: 'circle', x: 42.5, z: -12.5, r: 0.75, name: 'Pagoda Front Lantern R' },
  { type: 'circle', x: 38.0, z: -8.0, r: 0.6, name: 'Pagoda Incense Burner' },

  // 4. Tháp Chuông Cổ Tự (Zone 4 Bell Tower at -26, -20)
  { type: 'box', minX: -30.0, maxX: -22.0, minZ: -24.0, maxZ: -17.2, maxY: 0.85, name: 'Bell Tower Podium Base' },
  // Raised stone platform with open archways (columns at 4 corners)
  { type: 'circle', x: -28.8, z: -22.8, r: 0.65, name: 'Bell Tower Col NW' },
  { type: 'circle', x: -23.2, z: -22.8, r: 0.65, name: 'Bell Tower Col NE' },
  { type: 'circle', x: -28.8, z: -17.2, r: 0.65, name: 'Bell Tower Col SW' },
  { type: 'circle', x: -23.2, z: -17.2, r: 0.65, name: 'Bell Tower Col SE' },
  // Giant Bell & Wooden Striker Rig in center
  { type: 'circle', x: -26.0, z: -20.0, r: 1.35, name: 'Great Bell of Wisdom' },
  { type: 'box', minX: -26.4, maxX: -25.6, minZ: -18.2, maxZ: -16.8, name: 'Bell Striking Beam' },

  // 5. Hồ Sen Linh Chiểu & Chùa Một Cột (Zone 5 at Center X: -26, Z: 36)
  // Toàn bộ nửa Tây hồ sen & thân điện thờ Chùa Một Cột (ngăn tuyệt đối đi xuyên chùa ra sau hồ)
  { type: 'box', minX: -41.5, maxX: -23.5, minZ: 21.0, maxZ: 51.0, name: 'Lotus Pond West & Pagoda Shrine Barrier' },
  // Cột đá Chùa Một Cột uy nghiêm
  { type: 'circle', x: -30.05, z: 36.0, r: 1.6, name: 'One Pillar Pagoda Stone Column' },

  // Lòng hồ sen nước sâu phía Bắc cầu Đông (Z: 21.5 đến 34.4)
  { type: 'box', minX: -24.0, maxX: -11.6, minZ: 21.0, maxZ: 34.4, name: 'Lotus Pond Basin North' },
  // Lòng hồ sen nước sâu phía Nam cầu Đông (Z: 37.6 đến 50.5)
  { type: 'box', minX: -24.0, maxX: -11.6, minZ: 37.6, maxZ: 51.0, name: 'Lotus Pond Basin South' },

  // Lan can đá búp sen dọc 2 bên cầu hoa sen phía Đông (X: -18.5 đến -11.5)
  { type: 'box', minX: -18.8, maxX: -11.2, minZ: 37.3, maxZ: 38.8, name: 'East Bridge Railing North' },
  { type: 'box', minX: -18.8, maxX: -11.2, minZ: 33.2, maxZ: 34.7, name: 'East Bridge Railing South' },
  // Lan can hai bên bậc thang rồng đá bước lên chùa (X: -23.8 đến -18.5)
  { type: 'box', minX: -24.0, maxX: -18.2, minZ: 36.9, maxZ: 38.2, name: 'Stairs Dragon Railing North' },
  { type: 'box', minX: -24.0, maxX: -18.2, minZ: 33.8, maxZ: 35.1, name: 'Stairs Dragon Railing South' },
  // Án thờ & lư hương đá dâng hương tại đầu cầu phía Đông (hướng sân chùa)
  { type: 'circle', x: -11.2, z: 38.8, r: 0.95, name: 'East Lotus Pond Incense Altar Base' },

  // Bờ kè đá chu vi bao bọc hồ sen (Tây, Bắc, Nam đóng kín; Đông mở cổng vào cầu)
  { type: 'box', minX: -41.5, maxX: -38.2, minZ: 21.0, maxZ: 51.0, name: 'Lotus Pond Outer Wall West' },
  { type: 'box', minX: -41.5, maxX: -11.2, minZ: 21.0, maxZ: 23.4, name: 'Lotus Pond Outer Wall North' },
  { type: 'box', minX: -41.5, maxX: -11.2, minZ: 48.6, maxZ: 51.0, name: 'Lotus Pond Outer Wall South' },
  // Bờ kè phía Đông (chừa cổng mở thông thủy ở giữa: Z in [34.4, 37.6])
  { type: 'box', minX: -13.5, maxX: -11.2, minZ: 21.0, maxZ: 34.4, name: 'Lotus Pond Outer Wall East North' },
  { type: 'box', minX: -13.5, maxX: -11.2, minZ: 37.6, maxZ: 51.0, name: 'Lotus Pond Outer Wall East South' },

  // 5.5. Quán Âm Đại Điện & Quảng Trường Hành Hương (Zone 12 at Center X: 33.0, Z: 42.0)
  // Khối đài sen ngũ cấp & Hồ non bộ Quán Thế Âm Bồ Tát (bán kính r = 4.85m tại X = 33.0, Z = 45.5)
  { type: 'circle', x: 33.0, z: 45.5, r: 4.85, name: 'Guanyin Lotus Dais & Rockery Pool' },
  // Bàn hương án cẩm thạch trắng trực diện trước tượng (Z = 40.8)
  { type: 'box', minX: 30.6, maxX: 35.4, minZ: 40.0, maxZ: 41.6, name: 'Guanyin Altar Table' },
  // Đại lư hương đồng tam bảo (Z = 39.2)
  { type: 'circle', x: 33.0, z: 39.2, r: 0.95, name: 'Guanyin Bronze Burner' },
  // Bàn phát nhang trầm bên Tây-Bắc sảnh (X = 25.5, Z = 39.5)
  { type: 'box', minX: 24.3, maxX: 26.7, minZ: 38.8, maxZ: 40.2, name: 'Guanyin Incense Desk' },
  // Lan can đá cẩm thạch bao quanh đài sảnh tôn cao 26m x 26m (Tâm 33, 42 -> X in [20, 46], Z in [29, 55])
  { type: 'box', minX: 19.8, maxX: 46.2, minZ: 54.4, maxZ: 55.4, name: 'Guanyin Plaza Railing North' },
  { type: 'box', minX: 45.4, maxX: 46.4, minZ: 28.8, maxZ: 55.2, name: 'Guanyin Plaza Railing East' },
  // Lan can phía Tây chừa lối bậc tam cấp 8m ở giữa Z in [38.0, 46.0]
  { type: 'box', minX: 19.6, maxX: 20.6, minZ: 46.0, maxZ: 55.2, name: 'Guanyin Plaza Railing West North' },
  { type: 'box', minX: 19.6, maxX: 20.6, minZ: 28.8, maxZ: 38.0, name: 'Guanyin Plaza Railing West South' },
  // Lan can phía Nam chừa lối bậc tam cấp 8m ở giữa X in [29.0, 37.0]
  { type: 'box', minX: 19.8, maxX: 29.0, minZ: 28.6, maxZ: 29.6, name: 'Guanyin Plaza Railing South West' },
  { type: 'box', minX: 37.0, maxX: 46.2, minZ: 28.6, maxZ: 29.6, name: 'Guanyin Plaza Railing South East' },
  // Má bậc thang tam cấp hai bên lối lên Tây & Nam của Quán Âm Đại Điện (T032)
  { type: 'box', minX: 17.4, maxX: 20.0, minZ: 37.2, maxZ: 38.0, name: 'Guanyin West Stair Curb South' },
  { type: 'box', minX: 17.4, maxX: 20.0, minZ: 46.0, maxZ: 46.8, name: 'Guanyin West Stair Curb North' },
  { type: 'box', minX: 28.2, maxX: 29.0, minZ: 26.4, maxZ: 29.0, name: 'Guanyin South Stair Curb West' },
  { type: 'box', minX: 37.0, maxX: 37.8, minZ: 26.4, maxZ: 29.0, name: 'Guanyin South Stair Curb East' },

  // 6. Dãy Hành Lang Cột Gỗ Lim (Zone 6 Corridor at X: 15 to 21, Z: -3 to 30)
  // East wall boundaries leaving central portal open (Z in [4.5, 21.5]) into Zone 9 Tàng Kinh Các
  { type: 'box', minX: 20.8, maxX: 22.5, minZ: -3.5, maxZ: 4.5, name: 'East Corridor Wall North' },
  { type: 'box', minX: 20.8, maxX: 22.5, minZ: 21.5, maxZ: 30.5, name: 'East Corridor Wall South' },
  // Outer row of timber pillars along the courtyard (aligned with Zen3DWorld.tsx corrColZ at X = 15.4)
  { type: 'circle', x: 15.4, z: -1.0, r: 0.44, name: 'Corridor Pillar 1' },
  { type: 'circle', x: 15.4, z: 4.5, r: 0.44, name: 'Corridor Pillar 2' },
  { type: 'circle', x: 15.4, z: 10.0, r: 0.44, name: 'Corridor Pillar 3' },
  { type: 'circle', x: 15.4, z: 15.5, r: 0.44, name: 'Corridor Pillar 4' },
  { type: 'circle', x: 15.4, z: 21.0, r: 0.44, name: 'Corridor Pillar 5' },
  { type: 'circle', x: 15.4, z: 26.5, r: 0.44, name: 'Corridor Pillar 6' },
  // Inner row of timber pillars (aligned with Zen3DWorld.tsx corrColZ at X = 20.6)
  { type: 'circle', x: 20.6, z: -1.0, r: 0.44, name: 'Corridor In-Pillar 1' },
  { type: 'circle', x: 20.6, z: 4.5, r: 0.44, name: 'Corridor In-Pillar 2' },
  { type: 'circle', x: 20.6, z: 10.0, r: 0.44, name: 'Corridor In-Pillar 3' },
  { type: 'circle', x: 20.6, z: 15.5, r: 0.44, name: 'Corridor In-Pillar 4' },
  { type: 'circle', x: 20.6, z: 21.0, r: 0.44, name: 'Corridor In-Pillar 5' },
  { type: 'circle', x: 20.6, z: 26.5, r: 0.44, name: 'Corridor In-Pillar 6' },

  // 7. Đại Hùng Bảo Điện (Zone 7 Main Sanctuary Complex centered at 0, 0, -16)
  // 7.1. Bệ đá tiền điện & 3 Lối bậc tam cấp (Center [-2.4, 2.4], Left [-10.4, -7.2], Right [7.2, 10.4])
  { type: 'box', minX: -23.0, maxX: -10.5, minZ: -0.5, maxZ: 6.0, maxY: 3.15, name: 'Sanctuary Podium Edge W' },
  { type: 'box', minX: -7.1, maxX: -2.5, minZ: -0.5, maxZ: 6.0, maxY: 3.15, name: 'Sanctuary Podium Gap ML' },
  { type: 'box', minX: 2.5, maxX: 7.1, minZ: -0.5, maxZ: 6.0, maxY: 3.15, name: 'Sanctuary Podium Gap MR' },
  { type: 'box', minX: 10.5, maxX: 23.0, minZ: -0.5, maxZ: 6.0, maxY: 3.15, name: 'Sanctuary Podium Edge E' },
  // Lan can đá mặt tiền & hai bên thềm thượng (Z = -0.8, X = ±21.4)
  { type: 'box', minX: -18.25, maxX: -10.75, minZ: -1.1, maxZ: -0.5, name: 'Sanctuary Front Rail W' },
  { type: 'box', minX: -6.25, maxX: -2.75, minZ: -1.1, maxZ: -0.5, name: 'Sanctuary Front Rail ML' },
  { type: 'box', minX: 2.75, maxX: 6.25, minZ: -1.1, maxZ: -0.5, name: 'Sanctuary Front Rail MR' },
  { type: 'box', minX: 10.75, maxX: 18.25, minZ: -1.1, maxZ: -0.5, name: 'Sanctuary Front Rail E' },
  { type: 'box', minX: -21.8, maxX: -21.0, minZ: -31.5, maxZ: -0.5, minY: 2.5, name: 'Sanctuary Side Rail W' },
  { type: 'box', minX: 21.0, maxX: 21.8, minZ: -31.5, maxZ: -0.5, minY: 2.5, name: 'Sanctuary Side Rail E' },

  // 7.2. Tường Bao & Vách Ngăn Chánh Điện (Z in [-27.0, -5.0], X in [-16.0, 16.0])
  { type: 'box', minX: -16.4, maxX: -15.6, minZ: -27.2, maxZ: -4.8, minY: 2.8, name: 'Sanctuary West Wall' },
  { type: 'box', minX: 15.6, maxX: 16.4, minZ: -27.2, maxZ: -4.8, minY: 2.8, name: 'Sanctuary East Wall' },
  { type: 'box', minX: -16.4, maxX: 16.4, minZ: -27.4, maxZ: -26.6, minY: 2.8, name: 'Sanctuary North Back Wall' },
  // Hai gian chái mặt tiền đóng kín (Z = -5.0); chừa thông 3 gian cửa chính X in [-7.5, 7.5]
  { type: 'box', minX: -16.0, maxX: -7.6, minZ: -5.3, maxZ: -4.7, minY: 2.8, name: 'Sanctuary Front Bay W' },
  { type: 'box', minX: 7.6, maxX: 16.0, minZ: -5.3, maxZ: -4.7, minY: 2.8, name: 'Sanctuary Front Bay E' },

  // 7.3. Hàng Cột Tiền Hiên (Z = -3.2) & Cột Cửa Mặt Tiền (Z = -5.0)
  { type: 'circle', x: -12.6, z: -3.2, r: 0.55, minY: 2.8, name: 'Veranda Pillar W2' },
  { type: 'circle', x: -7.5, z: -3.2, r: 0.55, minY: 2.8, name: 'Veranda Pillar W1' },
  { type: 'circle', x: -2.6, z: -3.2, r: 0.55, minY: 2.8, name: 'Veranda Pillar C_L' },
  { type: 'circle', x: 2.6, z: -3.2, r: 0.55, minY: 2.8, name: 'Veranda Pillar C_R' },
  { type: 'circle', x: 7.5, z: -3.2, r: 0.55, minY: 2.8, name: 'Veranda Pillar E1' },
  { type: 'circle', x: 12.6, z: -3.2, r: 0.55, minY: 2.8, name: 'Veranda Pillar E2' },
  { type: 'circle', x: -13.0, z: -5.0, r: 0.65, minY: 2.8, name: 'Sanctuary Front Pillar W2' },
  { type: 'circle', x: -7.6, z: -5.0, r: 0.65, minY: 2.8, name: 'Sanctuary Front Pillar W1' },
  { type: 'circle', x: -2.6, z: -5.0, r: 0.65, minY: 2.8, name: 'Sanctuary Front Pillar C_L' },
  { type: 'circle', x: 2.6, z: -5.0, r: 0.65, minY: 2.8, name: 'Sanctuary Front Pillar C_R' },
  { type: 'circle', x: 7.6, z: -5.0, r: 0.65, minY: 2.8, name: 'Sanctuary Front Pillar E1' },
  { type: 'circle', x: 13.0, z: -5.0, r: 0.65, minY: 2.8, name: 'Sanctuary Front Pillar E2' },

  // 7.4. Bệ Tam Thế Phật & Hương Án Nội Điện (altarGroup at Z = -22.5, size 14.5 x 5.8)
  { type: 'box', minX: -7.3, maxX: 7.3, minZ: -25.4, maxZ: -19.6, minY: 2.8, name: 'Three Buddhas Grand Altar' },

  // 8. Thiền Trà Quán (Zone 8 Tea Pavilion at -24, 6) - Floor Y = 0.49m
  // Tường hậu Nguyệt Môn (Z local -6.2 => -0.2), lan can hai bên & mặt tiền chừa cầu thang X in [-27.4, -20.6]
  { type: 'box', minX: -30.8, maxX: -17.2, minZ: -0.5, maxZ: 0.25, name: 'Tea Pavilion Moon Wall' },
  { type: 'box', minX: -31.05, maxX: -30.55, minZ: 0.3, maxZ: 11.7, name: 'Tea Pavilion Rail W' },
  { type: 'box', minX: -17.45, maxX: -16.95, minZ: 0.3, maxZ: 11.7, name: 'Tea Pavilion Rail E' },
  { type: 'box', minX: -30.2, maxX: -27.4, minZ: 12.15, maxZ: 12.65, name: 'Tea Pavilion Rail Front L' },
  { type: 'box', minX: -20.6, maxX: -17.8, minZ: 12.15, maxZ: 12.65, name: 'Tea Pavilion Rail Front R' },
  // 5 Cột gỗ hiên trà
  { type: 'circle', x: -30.6, z: 0.4, r: 0.55, name: 'Tea Pillar NW' },
  { type: 'circle', x: -24.0, z: 0.4, r: 0.55, name: 'Tea Pillar NC' },
  { type: 'circle', x: -17.4, z: 0.4, r: 0.55, name: 'Tea Pillar NE' },
  { type: 'circle', x: -30.6, z: 11.6, r: 0.55, name: 'Tea Pillar SW' },
  { type: 'circle', x: -17.4, z: 11.6, r: 0.55, name: 'Tea Pillar SE' },
  // Quầy pha trà, Chú Tiểu Pha Trà, 2 bàn khách & cây cảnh
  { type: 'box', minX: -28.4, maxX: -24.8, minZ: 4.0, maxZ: 5.6, name: 'Tea Master Counter' },
  { type: 'circle', x: -26.6, z: 3.6, r: 0.68, name: 'Tea Master Monk' },
  { type: 'box', minX: -22.0, maxX: -19.6, minZ: 5.85, maxZ: 7.35, name: 'Tea Guest Table 1' },
  { type: 'box', minX: -27.3, maxX: -25.1, minZ: 9.1, maxZ: 10.5, name: 'Tea Guest Table 2' },
  { type: 'circle', x: -18.5, z: 1.5, r: 0.65, name: 'Tea Pavilion Pine Bonsai' },

  // 9. Tàng Kinh Các (Zone 9 Scripture Library centered at 28.5, 13.0)
  // Outer walls & portal posts (leaving West portal Z in [8.6, 17.4] cleanly unobstructed to East Corridor)
  { type: 'box', minX: 21.5, maxX: 35.7, minZ: 3.8, maxZ: 4.8, name: 'Library North Wall' },
  { type: 'box', minX: 21.5, maxX: 35.7, minZ: 21.2, maxZ: 22.2, name: 'Library South Wall' },
  { type: 'box', minX: 34.8, maxX: 35.8, minZ: 3.8, maxZ: 22.2, name: 'Library East Wall' },
  { type: 'box', minX: 21.3, maxX: 22.1, minZ: 3.8, maxZ: 8.6, name: 'Library West Wing North' },
  { type: 'box', minX: 21.3, maxX: 22.1, minZ: 17.4, maxZ: 22.2, name: 'Library West Wing South' },
  // Structural Lim Wood Columns & West Portal Stone Lanterns (center doorway Z = 13.0 stays clear)
  { type: 'circle', x: 22.5, z: 5.0, r: 0.48, name: 'Library Pillar NW' },
  { type: 'circle', x: 22.5, z: 8.5, r: 0.48, name: 'Library Pillar Portal N' },
  { type: 'circle', x: 22.5, z: 17.5, r: 0.48, name: 'Library Pillar Portal S' },
  { type: 'circle', x: 22.5, z: 21.0, r: 0.48, name: 'Library Pillar SW' },
  { type: 'circle', x: 34.5, z: 5.0, r: 0.48, name: 'Library Pillar NE' },
  { type: 'circle', x: 34.5, z: 13.0, r: 0.48, name: 'Library Pillar EC' },
  { type: 'circle', x: 34.5, z: 21.0, r: 0.48, name: 'Library Pillar SE' },
  { type: 'circle', x: 22.9, z: 10.2, r: 0.38, name: 'Library Entrance Lantern N' },
  { type: 'circle', x: 22.9, z: 15.8, r: 0.38, name: 'Library Entrance Lantern S' },
  // 4-tier Lim Wood Sutra Bookshelves & Central Low Sutra Reading Desk
  { type: 'box', minX: 33.2, maxX: 34.2, minZ: 7.4, maxZ: 18.6, name: 'Scripture Bookshelf East' },
  { type: 'box', minX: 25.3, maxX: 32.7, minZ: 5.1, maxZ: 6.1, name: 'Scripture Bookshelf North' },
  { type: 'box', minX: 25.3, maxX: 32.7, minZ: 19.9, maxZ: 20.9, name: 'Scripture Bookshelf South' },
  { type: 'box', minX: 27.45, maxX: 28.55, minZ: 11.75, maxZ: 14.25, name: 'Sutra Reading Desk' },

  // 9.5. Đường Bậc Đá Sơn Tự & Đài Vọng Tháp (Zone 7 Mountain Stone Stairs at X in [25.4, 36.2], Z in [-7.6, +1.5])
  // Cặp Trụ Biểu Nhị Trụ Đá đón khách lối Nam (Z = +0.8, chừa thông thủy lối lên X in [27.05, 31.95])
  { type: 'circle', x: 26.4, z: 0.8, r: 0.72, name: 'Stairs Gate Pillar W' },
  { type: 'circle', x: 32.6, z: 0.8, r: 0.72, name: 'Stairs Gate Pillar E' },
  // 2 Trụ đèn đá cổ ngoài chân thang Nam & Đông
  { type: 'circle', x: 25.6, z: -0.6, r: 0.52, name: 'Stairs South Lantern W' },
  { type: 'circle', x: 33.4, z: -0.6, r: 0.52, name: 'Stairs South Lantern E' },
  { type: 'circle', x: 36.0, z: -6.75, r: 0.52, name: 'Stairs East Lantern N' },
  { type: 'circle', x: 36.0, z: -2.85, r: 0.52, name: 'Stairs East Lantern S' },
  // 2 Cột cờ Phật giáo ngũ sắc chân cổng Nam
  { type: 'circle', x: 25.7, z: 0.8, r: 0.42, name: 'Stairs South Flagpole W' },
  { type: 'circle', x: 33.3, z: 0.8, r: 0.42, name: 'Stairs South Flagpole E' },
  // Lan can & thành thang đá hai bên Nhịp Thang Nam (kéo kín tới bệ trống rồng Z = 1.65 & góc đài)
  { type: 'box', minX: 26.05, maxX: 26.75, minZ: -2.85, maxZ: 1.68, name: 'Stairs South Curb W' },
  { type: 'box', minX: 32.25, maxX: 32.95, minZ: -3.15, maxZ: 1.68, name: 'Stairs South Curb E' },
  // Lan can bảo vệ mép Tây & Bắc Đài Vọng Tháp (ngăn đi xuyên/tụt từ sân hoặc rơi mép đài)
  { type: 'box', minX: 25.7, maxX: 26.3, minZ: -7.45, maxZ: -2.65, name: 'Stairs Terrace Rail W' },
  { type: 'box', minX: 25.8, maxX: 33.2, minZ: -7.5, maxZ: -6.9, name: 'Stairs Terrace Rail N' },
  // Lan can & thành thang đá hai bên Nhịp Thang Đông (chừa lối thông Z in [-6.35, -3.25] sang Bảo Tháp)
  { type: 'box', minX: 33.0, maxX: 36.1, minZ: -6.95, maxZ: -6.38, name: 'Stairs East Curb N' },
  { type: 'box', minX: 33.0, maxX: 36.1, minZ: -3.22, maxZ: -2.65, name: 'Stairs East Curb S' },
  // Nội thất trên mặt Đài Vọng Tháp (Y = 1.62m): Bia Đá Sơn Tự, Lư Hương Đồng & 2 Tùng Bonsai
  { type: 'box', minX: 28.1, maxX: 30.9, minZ: -7.2, maxZ: -6.3, minY: 1.3, name: 'Stairs Mountain Stele' },
  { type: 'circle', x: 29.5, z: -5.85, r: 0.58, minY: 1.3, name: 'Stairs Terrace Censer' },
  { type: 'circle', x: 26.9, z: -6.2, r: 0.62, minY: 1.3, name: 'Stairs Terrace Pine W' },
  { type: 'circle', x: 32.1, z: -6.2, r: 0.62, minY: 1.3, name: 'Stairs Terrace Pine E' },

  // 10. Hậu Viện Sơn Tự (Zone 10 Back Garden: X in [-51.5, 51.5], Z in [-58, -34])
  // 10.1. Nhà Bếp Chùa (Hương Tích Trù: X in [-21.0, -5.0], Z in [-54.5, -43.5])
  // Tường Hậu (phía Bắc)
  { type: 'box', minX: -21.0, maxX: -5.0, minZ: -54.8, maxZ: -54.0, name: 'Kitchen North Wall' },
  // Tường Hồi phía Tây (nối sang breezeway: ngỏ cửa lối đi Z in [-50.8, -47.2])
  { type: 'box', minX: -21.0, maxX: -20.2, minZ: -54.5, maxZ: -50.8, name: 'Kitchen West Wall North' },
  { type: 'box', minX: -21.0, maxX: -20.2, minZ: -47.2, maxZ: -43.5, name: 'Kitchen West Wall South' },
  // Tường Hồi phía Đông (giáp kho củi)
  { type: 'box', minX: -5.8, maxX: -5.0, minZ: -54.5, maxZ: -43.5, name: 'Kitchen East Wall' },
  // Tường Mặt Tiền cánh Tây (trái cửa chính rộng 3.6m: X in [-14.8, -11.2])
  { type: 'box', minX: -21.0, maxX: -14.8, minZ: -44.2, maxZ: -43.5, name: 'Kitchen Front Wall West' },
  // Tường Mặt Tiền cánh Đông (phải cửa chính)
  { type: 'box', minX: -11.2, maxX: -5.0, minZ: -44.2, maxZ: -43.5, name: 'Kitchen Front Wall East' },
  // Nội thất bên trong: Bàn sơ chế thức ăn chay
  { type: 'box', minX: -18.5, maxX: -15.5, minZ: -51.5, maxZ: -49.5, name: 'Kitchen Prep Table' },
  // Gian bếp lò & ống khói đất nung
  { type: 'box', minX: -9.5, maxX: -6.5, minZ: -51.8, maxZ: -49.0, name: 'Kitchen Stove Hearth' },

  // 10.1B. Nhà Ăn Thiền Môn (Trai Đường Thiền Môn: X in [-48.0, -26.0], Z in [-55.0, -43.0])
  // Tường Hậu (phía Bắc)
  { type: 'box', minX: -47.8, maxX: -26.2, minZ: -54.8, maxZ: -54.0, name: 'Dining Hall North Wall' },
  // Tường Hồi cánh Tây (giáp tường rào chùa)
  { type: 'box', minX: -47.8, maxX: -47.0, minZ: -54.5, maxZ: -43.5, name: 'Dining Hall West Wall' },
  // Tường Hồi cánh Đông (nối sang breezeway: ngỏ cửa lối đi Z in [-50.8, -47.2])
  { type: 'box', minX: -26.8, maxX: -26.0, minZ: -54.5, maxZ: -50.8, name: 'Dining Hall East Wall North' },
  { type: 'box', minX: -26.8, maxX: -26.0, minZ: -47.2, maxZ: -43.5, name: 'Dining Hall East Wall South' },
  // Tường Mặt Tiền cánh Nam (mở cửa đại sảnh 4.8m: X in [-39.4, -34.6])
  { type: 'box', minX: -47.8, maxX: -39.4, minZ: -43.8, maxZ: -43.2, name: 'Dining Hall Front Wall West' },
  { type: 'box', minX: -34.6, maxX: -26.2, minZ: -43.8, maxZ: -43.2, name: 'Dining Hall Front Wall East' },
  // 3 Dãy bàn ăn Trai Đường (Bắc, Giữa, Nam)
  { type: 'box', minX: -44.5, maxX: -29.5, minZ: -52.6, maxZ: -51.6, name: 'Dining Table Row North' },
  { type: 'box', minX: -44.5, maxX: -29.5, minZ: -49.5, maxZ: -48.5, name: 'Dining Table Row Center' },
  { type: 'box', minX: -44.5, maxX: -29.5, minZ: -46.4, maxZ: -45.4, name: 'Dining Table Row South' },
  // Ban thờ Giám Trai Bồ Tát & Trai Bảng
  { type: 'box', minX: -39.2, maxX: -34.8, minZ: -54.5, maxZ: -53.0, name: 'Giam Trai Bodhisattva Altar' },
  { type: 'circle', x: -33.8, z: -43.6, r: 0.65, name: 'Trai Bang Fish Bell Stand' },

  // 10.1C. Hành Lang Cầu Nối Có Mái Che (Breezeway: X in [-26.0, -21.0], Z in [-51.2, -46.8])
  { type: 'box', minX: -26.0, maxX: -21.0, minZ: -51.4, maxZ: -50.8, name: 'Breezeway North Rail' },
  { type: 'box', minX: -26.0, maxX: -21.0, minZ: -47.2, maxZ: -46.6, name: 'Breezeway South Rail' },

  // 10.2. Nhà Kho Củi (Tiêu Phòng: X in [-4.6, 0.4], Z in [-52.5, -47.5])
  { type: 'box', minX: -4.6, maxX: 0.4, minZ: -52.5, maxZ: -47.5, name: 'Wood Storage Shed' },
  // Bệ thớt gỗ đại thụ chẻ củi
  { type: 'circle', x: -2.0, z: -45.5, r: 0.85, name: 'Chopping Block Dais' },

  // 10.3. Giếng Ngọc Cổ (Tịnh Thủy Tuyền at 12, -46)
  // Thành đá xanh bát giác rêu phong (ngăn tuyệt đối rơi lọt lòng giếng)
  { type: 'circle', x: 12.0, z: -46.0, r: 1.85, name: 'Ancient Jade Well Rim' },
  // Thùng gỗ chứa nước sạch bên thềm giếng
  { type: 'circle', x: 14.4, z: -44.8, r: 0.75, name: 'Water Tub Dais' },

  // 10.4. Hàng Trúc Xanh (Thanh Trúc Uyển: hai dải trúc phía Bắc & cánh ngoài sân sau, chừa trống hoàn toàn khu Hậu Điện)
  { type: 'box', minX: -6.0, maxX: -4.4, minZ: -53.5, maxZ: -49.0, name: 'Bamboo Alley West North' },
  { type: 'box', minX: 4.4, maxX: 6.0, minZ: -53.5, maxZ: -49.0, name: 'Bamboo Alley East North' },
  { type: 'circle', x: -18.5, z: -39.8, r: 1.0, name: 'Hau Dien Outer Bamboo West' },
  { type: 'circle', x: 18.5, z: -39.8, r: 1.0, name: 'Hau Dien Outer Bamboo East' },
  // Rặng trúc chắn gió phía sau kho và tường bao Bắc
  { type: 'box', minX: -14.0, maxX: -9.5, minZ: -57.5, maxZ: -54.0, name: 'Back Bamboo Fringe West' },
  { type: 'box', minX: 16.0, maxX: 24.0, minZ: -57.5, maxZ: -54.0, name: 'Back Bamboo Fringe East' },

  // 11. HẬU ĐIỆN / NHÀ TỔ (Zone 11 Grand Ancestral Hall Complex: Center X: 0, Z: -39.8, Podium Z in [-43.0, -36.6])
  // Bàn thờ Tổ Sư Bồ Đề Đạt Ma & Tôn Tượng
  { type: 'box', minX: -2.0, maxX: 2.0, minZ: -42.0, maxZ: -40.7, name: 'Patriarch Bodhidharma Altar' },
  // Đôi Hạc Ngự Quy hai bên bàn thờ Tổ
  { type: 'circle', x: -2.2, z: -41.2, r: 0.50, name: 'Ancestral Crane Left' },
  { type: 'circle', x: 2.2, z: -41.2, r: 0.50, name: 'Ancestral Crane Right' },
  // Đại lư hương đồng tam bảo trước hương án (altar at -41.3 + burner at +0.9 -> -40.4)
  { type: 'circle', x: 0.0, z: -40.4, r: 0.55, name: 'Ancestral Bronze Burner' },
  // Tường hậu Hậu Điện (phía Bắc: Z = -42.0, mở lối sau hoặc tường kín sau án thờ)
  { type: 'box', minX: -7.5, maxX: -2.2, minZ: -42.3, maxZ: -41.7, name: 'Hau Dien Back Wall West' },
  { type: 'box', minX: 2.2, maxX: 7.5, minZ: -42.3, maxZ: -41.7, name: 'Hau Dien Back Wall East' },
  { type: 'box', minX: -2.2, maxX: 2.2, minZ: -42.3, maxZ: -41.8, name: 'Hau Dien Back Wall Center' },
  // Tường hồi cánh Tây & Đông
  { type: 'box', minX: -8.6, maxX: -7.0, minZ: -43.0, maxZ: -36.6, name: 'Hau Dien West Wall' },
  { type: 'box', minX: 7.0, maxX: 8.6, minZ: -43.0, maxZ: -36.6, name: 'Hau Dien East Wall' },
  // Lan can đá phía Nam (chừa cửa rộng 5.2m ở giữa: X in [-2.6, 2.6])
  { type: 'box', minX: -8.6, maxX: -2.6, minZ: -37.1, maxZ: -36.4, name: 'Hau Dien South Balustrade West' },
  { type: 'box', minX: 2.6, maxX: 8.6, minZ: -37.1, maxZ: -36.4, name: 'Hau Dien South Balustrade East' },
  // Lan can đá phía Bắc (chừa cửa sau rộng 4.2m ở giữa: X in [-2.1, 2.1])
  { type: 'box', minX: -8.6, maxX: -2.1, minZ: -43.1, maxZ: -42.5, name: 'Hau Dien North Balustrade West' },
  { type: 'box', minX: 2.1, maxX: 8.6, minZ: -43.1, maxZ: -42.5, name: 'Hau Dien North Balustrade East' },
  // Hàng cột cái gỗ lim mặt tiền
  { type: 'circle', x: -6.8, z: -37.6, r: 0.40, name: 'Hau Dien Pillar SW' },
  { type: 'circle', x: -4.1, z: -37.6, r: 0.40, name: 'Hau Dien Pillar S1' },
  { type: 'circle', x: 4.1, z: -37.6, r: 0.40, name: 'Hau Dien Pillar S2' },
  { type: 'circle', x: 6.8, z: -37.6, r: 0.40, name: 'Hau Dien Pillar SE' },
];

const _collisionResult: { x: number; z: number } = { x: 0, z: 0 };

function _resolveSingleMonkCollision(
  px: number,
  py: number,
  pz: number,
  bodyRadius: number,
  out: { x: number; z: number }
): { x: number; z: number } {
  let curX = px;
  let curZ = pz;
  const effectiveRadius = Math.max(bodyRadius, 0.48);

  // 4 relaxation iterations for corner / adjacent obstacles (Zero-Tunneling)
  for (let iteration = 0; iteration < 4; iteration++) {
    for (let i = 0; i < MONASTERY_OBSTACLES.length; i++) {
      const obs = MONASTERY_OBSTACLES[i];
      // Vertical bounds check: allow standing on elevated platforms when py >= obs.maxY, block lower floors
      if (obs.minY !== undefined && py < obs.minY - 0.15) continue;
      if (obs.maxY !== undefined && py >= obs.maxY) continue;

      if (obs.type === 'circle') {
        const dx = curX - obs.x;
        const dz = curZ - obs.z;
        const dist = Math.hypot(dx, dz);
        const minDist = obs.r + effectiveRadius;
        if (dist < minDist) {
          if (dist > 0.0001) {
            const push = minDist - dist;
            curX += (dx / dist) * push;
            curZ += (dz / dist) * push;
          } else {
            curZ += minDist;
          }
        }
      } else if (obs.type === 'box') {
        const minX = obs.minX;
        const maxX = obs.maxX;
        const minZ = obs.minZ;
        const maxZ = obs.maxZ;

        const expMinX = minX - effectiveRadius;
        const expMaxX = maxX + effectiveRadius;
        const expMinZ = minZ - effectiveRadius;
        const expMaxZ = maxZ + effectiveRadius;

        if (curX > expMinX && curX < expMaxX && curZ > expMinZ && curZ < expMaxZ) {
          if (curX >= minX && curX <= maxX && curZ >= minZ && curZ <= maxZ) {
            const dLeft = curX - expMinX;
            const dRight = expMaxX - curX;
            const dBack = curZ - expMinZ;
            const dFront = expMaxZ - curZ;
            const minD = Math.min(dLeft, dRight, dBack, dFront);
            if (minD === dLeft) curX = expMinX;
            else if (minD === dRight) curX = expMaxX;
            else if (minD === dBack) curZ = expMinZ;
            else curZ = expMaxZ;
          } else {
            const closestX = Math.max(minX, Math.min(maxX, curX));
            const closestZ = Math.max(minZ, Math.min(maxZ, curZ));
            const cdx = curX - closestX;
            const cdz = curZ - closestZ;
            const cornerDist = Math.hypot(cdx, cdz);
            if (cornerDist < effectiveRadius) {
              if (cornerDist > 0.0001) {
                const push = effectiveRadius - cornerDist;
                curX += (cdx / cornerDist) * push;
                curZ += (cdz / cornerDist) * push;
              } else {
                curX += effectiveRadius;
              }
            }
          }
        }
      }
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // STRICT PATH CONFINEMENT: KHU VỰC HỒ SEN & CHÙA MỘT CỘT (X in [-41.0, -12.0], Z in [21.5, 50.5])
  // Khóa cứng nhân vật chỉ được phép di chuyển trên hành lang lối đi cho phép (cầu đá, sàn đệm, bậc thang rồng)
  // Tuyệt đối không cho phép đi xuyên qua điện thờ Chùa Một Cột, không lọt xuống lòng hồ sen
  // ───────────────────────────────────────────────────────────────────────────
  if (curX <= -12.0 && curX >= -41.0 && curZ >= 21.5 && curZ <= 50.5) {
    // 1. Phía Tây: Chặn đứng tuyệt đối tại bệ đứng chiêm bái Chùa Một Cột (không đi xuyên chùa ra sau)
    curX = Math.max(-23.6, curX);

    // 2. Kiểm tra nếu nhân vật nằm trong hành lang lối vào cầu đá và Chùa Một Cột
    if (curZ >= 34.0 && curZ <= 38.0) {
      if (curX >= -18.5) {
        // Trên thân cầu đá hoa sen phía Đông (X: -18.5 đến -12.0): Khóa chặt trong lòng mặt cầu
        curZ = Math.max(34.6, Math.min(37.4, curZ));
      } else if (curX >= -20.0) {
        // Trên sàn tiếp cận ngắm cảnh trước chân chùa (X: -20.0 đến -18.5): Rộng 3.0m
        curZ = Math.max(34.5, Math.min(37.5, curZ));
      } else {
        // Đang bước trên cầu thang rồng đá (X: -23.6 đến -20.0): Khóa trong lòng cầu thang
        curZ = Math.max(35.0, Math.min(37.0, curZ));
      }
    } else {
      // Ngoài hành lang cầu đá: Đẩy lùi về thềm sân chùa
      curX = -12.0;
    }
  }

  // Clamped Monastery Terrain Bounds
  curX = Math.max(-49.5, Math.min(49.5, curX));
  curZ = Math.max(-56.5, Math.min(64.5, curZ));

  out.x = curX;
  out.z = curZ;
  return out;
}

/**
 * Resolves character position against monastery obstacle geometry.
 * Returns the adjusted (x, z) coordinates with smooth surface sliding.
 * Features continuous sub-stepping (Δs > 0.08m) when previous coordinates are supplied.
 * Uses persistent `out` object for Zero-Allocation in 60fps Game Loop.
 */
export function resolveMonkCollision(
  px: number,
  py: number,
  pz: number,
  bodyRadius: number = MONK_COLLISION_RADIUS,
  out: { x: number; z: number } = _collisionResult,
  prevX?: number,
  prevZ?: number
): { x: number; z: number } {
  if (prevX !== undefined && prevZ !== undefined) {
    const dispX = px - prevX;
    const dispZ = pz - prevZ;
    const dispDist = Math.hypot(dispX, dispZ);
    if (dispDist > 0.08) {
      const steps = Math.min(4, Math.ceil(dispDist / 0.08));
      for (let s = 1; s <= steps; s++) {
        const subX = prevX + (dispX * s) / steps;
        const subZ = prevZ + (dispZ * s) / steps;
        _resolveSingleMonkCollision(subX, py, subZ, bodyRadius, out);
      }
      return out;
    }
  }

  return _resolveSingleMonkCollision(px, py, pz, bodyRadius, out);
}

/**
 * Accurately determines the true floor elevation (Y) at coordinate (x, z)
 * across all multi-tier podiums, grand staircases, indoor halls, pavilions, and bridges.
 */
export function getTerrainFloorElevation(x: number, z: number, currentY: number = 0.42): number {
  // 0. Dãy Hành Lang Cột Gỗ Lim (Zone 6 Corridor: X in [14.6, 21.4], Z in [-4.2, 30.2] - Top Y = 0.60m)
  if (x >= 14.6 && x <= 21.4 && z >= -4.2 && z <= 30.2) {
    return 0.6;
  }

  // 1. Đại Hùng Bảo Điện (Zone 7 Main Sanctuary Complex)
  // Sanctuary complex centered at (0, -16), podium spans X in [-22.5, 22.5], Z in [-32.8, 5.5]
  if (x >= -23.5 && x <= 23.5 && z >= -32.8 && z <= 6.5) {
    // 1.1. Lên tam cấp tiền điện & bậc thang sảnh chính (Z từ 6.0 giảm dần đến -0.5)
    if (z >= -0.5 && z <= 6.0) {
      const t = Math.max(0.0, Math.min(1.0, (6.0 - z) / 6.5));
      return 0.42 + t * (3.30 - 0.42);
    }

    // 1.2. Thềm thượng & Toàn bộ Nội điện Đại Hùng Bảo Điện (Mặt sàn phẳng cố định Y = 3.30m)
    if (z <= -0.5) {
      // 2nd Floor Balcony (Lầu Gác Tầng Cao)
      if (currentY >= 5.5 && z >= -30.0 && z <= -6.0 && Math.abs(x) <= 15.0) {
        return 7.50;
      }
      return 3.30;
    }
  }

  // 2. Bảo Tháp Men Ngọc (Zone 3 Pagoda Tower at 38, -20)
  // Lối bậc thang tam cấp chính diện phía Nam (Z từ -7.5 xuống -13.5, X in [35.5, 40.5])
  if (x >= 35.5 && x <= 40.5 && z >= -13.5 && z <= -7.5) {
    const t = Math.max(0.0, Math.min(1.0, (-7.5 - z) / 6.0));
    return 0.42 + t * (3.00 - 0.42);
  }
  // Sàn thềm thượng Tầng 1 (Y = 3.00m) - chỉ kích hoạt khi nhân vật đã lên thềm (currentY >= 1.8)
  if (x >= 31.5 && x <= 44.5 && z >= -26.5 && z <= -13.5 && currentY >= 1.8) {
    return 3.00;
  }

  // 3. Tháp Chuông Cổ Tự (Zone 4 Bell Tower at -26, -20)
  if (x >= -31.5 && x <= -20.5 && z >= -25.5 && z <= -14.5) {
    // Front stone steps leading to bell tower platform (Z from -14.5 down to -17.0, X centered around -26)
    if (Math.abs(x - (-26)) <= 2.2 && z >= -17.0 && z <= -14.5) {
      const t = Math.max(0.0, Math.min(1.0, (-14.5 - z) / 2.5));
      return 0.42 + t * (0.89 - 0.42);
    }
    return 0.89;
  }

  // 4. Hồ Sen Linh Chiểu & Cầu Đá Chùa Một Cột (Zone 5 at Center X: -26, Z: 36)
  // 4.1. LỐI CẦU ĐÁ PHÍA ĐÔNG & BẬC THANG RỒNG CHÙA MỘT CỘT (Trục Z = 36.0, X từ -10.6 vào -23.6)
  if (Math.abs(z - 36.0) <= 2.2 && x >= -23.8 && x <= -10.6) {
    // A. Bậc tam cấp bước lên cầu từ sân chùa (X từ -10.6 giảm dần vào -12.8)
    if (x >= -12.8) {
      const t = Math.max(0.0, Math.min(1.0, (-10.6 - x) / 2.2));
      return 0.42 + t * (0.93 - 0.42);
    }
    // B. Bản mặt cầu đá phía Đông và sàn tiếp cận ngắm cảnh (X từ -12.8 đến -18.5)
    if (x >= -18.5) {
      return 0.93;
    }
    // C. Bậc thang rồng đá bước lên Chùa Một Cột (X từ -18.5 vào -23.6)
    // Leo từ cao trình mặt cầu 0.93m lên hiên chiêm bái 3.20m
    const tStairs = Math.max(0.0, Math.min(1.0, (-18.5 - x) / (23.6 - 18.5)));
    return 0.93 + tStairs * (3.20 - 0.93);
  }

  // 4.2. Bệ thờ lư hương đá dâng hương tại đầu cầu phía Đông (hướng sân chùa)
  if (Math.hypot(x - (-11.2), z - 38.8) <= 1.2) {
    return 0.65;
  }

  // 4.3. Hiên Nước & Bến Nước Suối Ngọc Phía Tây (Tatami & Teak Pier Deck)
  if (x >= -38.5 && x <= -26.0 && z >= 24.0 && z <= 48.0) {
    // Bậc tam cấp mép nước phía Đông bến (X từ -28.0 vào -26.0, Z từ 33.0 đến 39.0)
    if (x >= -28.0 && x <= -26.0 && z >= 33.0 && z <= 39.0) {
      const stepT = Math.max(0.0, Math.min(1.0, (-26.0 - x) / 2.0));
      return 0.58 + stepT * (0.89 - 0.58);
    }
    return 0.89;
  }

  // 5. Phòng Thiền Nguyệt Môn (Zone 8 Meditation Hall at -24, 6)
  if (x >= -31.5 && x <= -16.5 && z >= -0.5 && z <= 12.5) {
    return 0.49;
  }

  // 6. Tàng Kinh Các (Zone 9 Library at 28.5, 13 - Wood floor 0.60m, center meditation carpet 0.62m)
  if (x >= 21.4 && x <= 35.8 && z >= 3.8 && z <= 22.2) {
    if (x >= 24.5 && x <= 31.3 && z >= 7.3 && z <= 18.7) {
      return 0.62;
    }
    return 0.6;
  }

  // 6.2. Đường Bậc Đá Sơn Tự & Đài Vọng Tháp (Zone 7 Mountain Stone Stairs)
  // A. Nhịp Thang Nam (X in [26.8, 32.2], Z: +0.6 -> -2.8, cao độ 0.42 -> 1.62m)
  if (x >= 26.8 && x <= 32.2 && z >= -2.8 && z <= 0.6) {
    const stepT = Math.max(0.0, Math.min(1.0, (0.6 - z) / 3.4));
    return 0.42 + stepT * (1.62 - 0.42);
  }
  // B. Đài Vọng Tháp trung tâm (X in [26.0, 33.0], Z in [-7.2, -2.8], Y = 1.62m)
  if (x >= 26.0 && x <= 33.0 && z >= -7.2 && z <= -2.8) {
    return 1.62;
  }
  // C. Nhịp Thang Đông nối xuống quảng trường Bảo Tháp (X: 33.0 -> 35.8, Z in [-6.4, -3.2], cao độ 1.62 -> 0.42m)
  if (x >= 33.0 && x <= 35.8 && z >= -6.4 && z <= -3.2) {
    const stepT = Math.max(0.0, Math.min(1.0, (35.8 - x) / 2.8));
    return 0.42 + stepT * (1.62 - 0.42);
  }

  // 6.8. Quán Âm Đại Điện & Quảng Trường Hành Hương Chiêm Bái (Zone 12 at Center X: 33.0, Z: 42.0)
  // Sảnh quảng trường đá cẩm thạch trắng tôn cao bề thế (Floor Y = 1.45m)
  if (x >= 17.4 && x <= 46.0 && z >= 26.4 && z <= 55.0) {
    // A. Bậc tam cấp đón bước phía Tây (X từ 17.4 vào 20.0, Z in [38.0, 46.0])
    if (x < 20.0 && z >= 38.0 && z <= 46.0) {
      const stepT = Math.max(0.0, Math.min(1.0, (x - 17.4) / 2.6));
      return 0.42 + stepT * (1.45 - 0.42);
    }
    // B. Bậc tam cấp đón bước phía Nam (Z từ 26.4 vào 29.0, X in [29.0, 37.0])
    if (z < 29.0 && x >= 29.0 && x <= 37.0) {
      const stepT = Math.max(0.0, Math.min(1.0, (z - 26.4) / 2.6));
      return 0.42 + stepT * (1.45 - 0.42);
    }
    // C. Mặt sàn đại sảnh quảng trường tôn cao Y = 1.45m
    if (x >= 20.0 && z >= 29.0) {
      return 1.45;
    }
  }

  // 6.5. Hậu Viện Sơn Tự (Zone 10 Back Courtyard at Z <= -34.0)
  if (z <= -34.0) {
    // Thềm móng đá & Sàn Nhà Ăn Thiền Môn (Trai Đường: X: -48.0 đến -26.0, Z: -55.0 đến -43.0)
    if (x >= -48.0 && x <= -26.0 && z >= -55.0 && z <= -43.0) {
      return 0.58;
    }
    // Hành lang cầu nối có mái che (Breezeway: X: -26.0 đến -21.0, Z: -51.6 đến -46.4)
    if (x >= -26.0 && x <= -21.0 && z >= -51.6 && z <= -46.4) {
      return 0.58;
    }
    // Thềm móng đá & Sàn Nhà Bếp Chùa (Hương Tích Trù: X: -21.0 đến -5.0, Z: -55.0 đến -43.0)
    if (x >= -21.0 && x <= -5.0 && z >= -55.0 && z <= -43.0) {
      return 0.58;
    }
    // Sàn gỗ Nhà Kho Củi (X: -4.8 đến 0.6, Z: -53.0 đến -47.0)
    if (x >= -4.8 && x <= 0.6 && z >= -53.0 && z <= -47.0) {
      return 0.50;
    }
    // Thềm đá Giếng Ngọc Cổ (Tâm 12, -46)
    if (Math.hypot(x - 12.0, z - (-46.0)) <= 2.8) {
      return 0.46;
    }
    // Hậu Điện / Nhà Tổ (Zone 11 Grand Ancestral Hall: Center Z = -39.8, Podium X in [-8.6, 8.6], Z in [-43.0, -36.6])
    if (x >= -8.6 && x <= 8.6 && z >= -43.0 && z <= -36.6) {
      return 0.58;
    }
    // Bậc tam cấp trước Hậu Điện (X in [-2.8, 2.8], Z in [-36.6, -35.4])
    if (Math.abs(x) <= 2.8 && z >= -36.6 && z <= -35.4) {
      const t = (-35.4 - z) / (-35.4 - -36.6);
      return 0.42 + t * 0.16;
    }
    // Bậc tam cấp sau Hậu Điện (X in [-2.3, 2.3], Z in [-44.2, -43.0])
    if (Math.abs(x) <= 2.3 && z >= -44.2 && z <= -43.0) {
      const t = (z - -44.2) / (-43.0 - -44.2);
      return 0.42 + t * 0.16;
    }

    // Trục đường chính lát phiến đá xanh dẫn từ Chánh Điện
    if (Math.abs(x) <= 2.2 && z >= -52.0 && z <= -34.0) {
      return 0.38;
    }
    // Lối đá xanh trục ngang Hậu Viện dẫn sang Nhà Ăn, Bếp và Giếng Cổ
    if (z >= -48.5 && z <= -45.5 && x >= -48.0 && x <= 48.0) {
      return 0.38;
    }
    // Đại sân gạch nung Bát Tràng hậu viện (chuẩn xác độ cao mặt gạch Y = 0.35m)
    return 0.35;
  }

  // 7. Sân gạch nung Bát Tràng & Vườn Chùa (Default ground)
  return 0.42;
}

// ══════════════════════════════════════════════════════════════════════════════
// 14 STYLIZED ZONES IN THE ISOMETRIC FANTASY ZEN MONASTERY
// Sắp xếp tuần tự theo lộ trình hành hương chánh niệm không va chạm vật cản
// ══════════════════════════════════════════════════════════════════════════════
export const TEMPLE_ZONES: TempleZoneInfo[] = [
  {
    id: 'gate',
    name: '1. Cổng Tam Quan',
    subtitle: 'Lối vào chùa • Cổng đá cổ kính & cờ Phật giáo',
    dimensions: '22 × 12 m',
    icon: '⛩️',
    desc: 'Cổng đá cách điệu với mái ngói đao cong, cờ ngũ sắc và đèn đá sân vườn.',
    pos: { x: 0, y: 0.42, z: 66 },
    actionKey: 'GATE',
    camera: { yaw: 0, pitch: -0.06, dist: 7.0, mode: 'THIRD_PERSON' },
    facingAngle: Math.PI,
    tourAction: 'STAND',
    tourSound: 'chime',
    navWaypoints: [{ x: 0, z: 66 }],
  },
  {
    id: 'courtyard',
    name: '2. Sân Chùa Đại Cảnh',
    subtitle: 'Sân gạch nung ấm áp & Lư hương đồng tam bảo',
    dimensions: '52 × 38 m',
    icon: '🧹',
    desc: 'Khuôn viên sân gạch Bát Tràng ấm áp với lư hương đồng, chậu cây cảnh bonsai và đèn đá.',
    pos: { x: 0, y: 0.42, z: 32 },
    actionKey: 'COURTYARD',
    camera: { yaw: 0, pitch: -0.15, dist: 9.0, mode: 'THIRD_PERSON' },
    facingAngle: Math.PI,
    tourAction: 'STAND',
    tourSound: 'woodfish',
    navWaypoints: [{ x: 0, z: 46 }, { x: 0, z: 32 }],
  },
  {
    id: 'pond',
    name: '3. Hiên Nước & Suối Ngọc',
    subtitle: 'Hiên gỗ tatami ven suối ngọc • Nằm thảnh thơi, ngắm cá Koi & mưa hè',
    dimensions: '28 × 22 m',
    icon: '🍉',
    desc: 'Hiên gỗ kiểu Nhật lợp chiếu tatami xanh ngọc ven dòng suối trong vắt soi bóng đàn cá Koi, đĩa dưa hấu thanh mát, quạt gió mùa hè và vòm lá xanh komorebi rợp bóng.',
    pos: { x: -18.2, y: 0.93, z: 36.0 },
    actionKey: 'POND',
    camera: { yaw: -Math.PI / 2, pitch: -0.12, dist: 7.5, mode: 'THIRD_PERSON' },
    facingAngle: -Math.PI / 2,
    tourAction: 'STAND',
    tourSound: 'chime',
    navWaypoints: [{ x: 0, z: 36 }, { x: -11.5, z: 36 }, { x: -18.2, z: 36 }],
  },
  {
    id: 'meditation',
    name: '4. Thiền Trà Quán',
    subtitle: 'Thưởng Trà Chánh Niệm • Chú Tiểu Pha Trà & Phục Vụ Trà',
    dimensions: '16 × 14 m',
    icon: '🍵',
    desc: 'Không gian thanh tao dưới căng hiên bên trái: thưởng thức trà sen hảo hạng, đàm đạo Trà Thiền Nhất Vị cùng Chú Tiểu Pha Trà và Thị Giả Phục Vụ Trà.',
    pos: { x: -23.5, y: 0.49, z: 8.5 },
    actionKey: 'MEDITATION',
    camera: { yaw: -1.35, pitch: -0.05, dist: 6.5, mode: 'THIRD_PERSON' },
    facingAngle: -Math.PI / 2,
    tourAction: 'STAND',
    tourSound: 'tea',
    navWaypoints: [{ x: -16, z: 26 }, { x: -24, z: 13.5 }, { x: -23.5, z: 8.5 }],
  },
  {
    id: 'bell',
    name: '5. Tháp Chuông Cổ Tự',
    subtitle: 'Đại Hồng Chung, Chày Kình & Chú Tiểu Tuệ Tĩnh',
    dimensions: '14 × 14 m',
    icon: '🔔',
    desc: 'Tháp chuông 2 tầng 8 mái chồng diêm theo bản vẽ kiến trúc: bệ đá tam cấp chạm mây, 4 cột cái gỗ lim, cổ bồng chấn song con tiện, Đại Hồng Chung quai rồng Bồ Lao và Chú Tiểu Tuệ Tĩnh thỉnh chuông.',
    pos: { x: -22.0, y: 0.42, z: -13.0 },
    actionKey: 'BELL',
    camera: { yaw: -0.9, pitch: -0.25, dist: 8.0, mode: 'THIRD_PERSON' },
    facingAngle: -Math.PI * 0.75,
    tourAction: 'STAND',
    tourSound: 'bell',
    navWaypoints: [{ x: -21, z: -2 }, { x: -22, z: -13 }],
  },
  {
    id: 'sanctuary',
    name: '6. Đại Hùng Bảo Điện',
    subtitle: 'Tam Thế Phật Mạ Vàng • Sư Phụ Trụ Trì Áo Cà Sa Đỏ Thuyết Pháp',
    dimensions: '46 × 36 m',
    icon: '🏛️',
    desc: 'Chính điện uy nghiêm theo hình mẫu: bộ tượng Tam Thế Phật dát vàng ngự đài sen, hoành phi câu đối thếp vàng, đại đỉnh hương đồng tỏa khói trầm, hàng bồ đoàn thiền tọa và Hòa Thượng Trụ Trì khoác áo cà sa đỏ râu mày dài thuyết pháp.',
    pos: { x: 0, y: 0.42, z: 3.5 },
    actionKey: 'SANCTUARY',
    camera: { yaw: 0, pitch: -0.28, dist: 9.0, mode: 'THIRD_PERSON' },
    facingAngle: Math.PI,
    tourAction: 'INCENSE_BOW',
    tourSound: 'bowl',
    navWaypoints: [{ x: -12, z: -2 }, { x: -6, z: 3.5 }, { x: 0, z: 3.5 }],
  },
  {
    id: 'stairs',
    name: '7. Đường Bậc Đá Sơn Tự',
    subtitle: 'Trụ Biểu Đá • Đài Vọng Tháp • Bia Nhất Bộ Nhất Liên Hoa & Cờ Ngũ Sắc',
    dimensions: '11 × 9 m',
    icon: '🪜',
    desc: 'Trục bậc thang đá xanh hai nhịp trang nghiêm có Nhị Trụ Biểu, lan can rồng chạm búp sen, cờ phướn ngũ sắc, đèn đá cổ và Bia Sơn Tự "Nhất Bộ Nhất Liên Hoa" dẫn lối sang Bảo Tháp Men Ngọc.',
    pos: { x: 29.5, y: 1.62, z: -4.6 },
    actionKey: 'STAIRS',
    camera: { yaw: Math.PI - 0.35, pitch: -0.08, dist: 8.5, mode: 'THIRD_PERSON' },
    facingAngle: Math.PI,
    tourAction: 'STAND',
    tourSound: 'woodfish',
    navWaypoints: [{ x: 24.5, z: 2.2 }, { x: 29.5, z: 1.6 }, { x: 29.5, z: -4.6 }],
  },
  {
    id: 'tower',
    name: '8. Bảo Tháp Men Ngọc',
    subtitle: 'Bảo tháp ngói lưu ly xanh ngọc • Cửa vòm & Đỉnh búp sen vàng',
    dimensions: '18 × 18 m',
    icon: '🏯',
    desc: 'Bảo tháp kiến trúc truyền thống theo bản vẽ: 3 tầng mái cong ngói men ngọc, thân gỗ ấm, cửa vòm nguyệt môn, đài sen tam cấp và đỉnh búp sen hoàng kim.',
    pos: { x: 38.0, y: 0.42, z: -5.5 },
    actionKey: 'TOWER',
    camera: { yaw: 0.9, pitch: -0.35, dist: 12.0, mode: 'THIRD_PERSON' },
    facingAngle: Math.PI,
    tourAction: 'STAND',
    tourSound: 'bowl',
    navWaypoints: [{ x: 26, z: -6 }, { x: 38, z: -5.5 }],
  },
  {
    id: 'library',
    name: '9. Tàng Kinh Các',
    subtitle: 'Tàng Kinh Các • Kệ sách cổ & bàn đọc kinh điển',
    dimensions: '14 × 18 m',
    icon: '📜',
    desc: 'Tàng Kinh Các lưu giữ kinh điển, giá sách chạm trần, nghiên mực, đèn hoa sen và bàn đọc kinh thiền.',
    pos: { x: 25.5, y: 0.62, z: 13.0 },
    actionKey: 'LIBRARY',
    camera: { yaw: 1.35, pitch: -0.05, dist: 6.5, mode: 'THIRD_PERSON' },
    facingAngle: Math.PI / 2,
    tourAction: 'STAND',
    tourSound: 'chime',
    navWaypoints: [{ x: 17.5, z: 13 }, { x: 22.5, z: 13 }, { x: 25.5, z: 13 }],
  },
  {
    id: 'corridor',
    name: '10. Dãy Hành Lang Cột Gỗ',
    subtitle: 'Dãy hành lang dài cao thoáng • Đèn lồng đỏ & Mái ngói men ngọc',
    dimensions: '34 × 7 m',
    icon: '🏮',
    desc: 'Dãy hành lang cột gỗ lim cao thoáng với hệ vì kèo chạm trổ, mái ngói lưu ly men ngọc uốn lượn và hàng đèn lồng đỏ ấm áp.',
    pos: { x: 17.5, y: 0.6, z: 14.0 },
    actionKey: 'CORRIDOR',
    camera: { yaw: 0, pitch: -0.08, dist: 6.5, mode: 'THIRD_PERSON' },
    facingAngle: Math.PI,
    tourAction: 'STAND',
    tourSound: 'woodfish',
    navWaypoints: [{ x: 17.5, z: 14 }],
  },
  {
    id: 'back_garden',
    name: '11. Hậu Điện & Hậu Viện',
    subtitle: 'Đại Điện Hậu Tổ • Điện Thờ Tổ Sư Đạt Ma, Vườn Thiền & Giếng Ngọc',
    dimensions: '56 × 24 m • Tôn cao 0.58m',
    icon: '🏛️',
    desc: 'Không gian Hậu Điện uy nghiêm thờ Tổ Sư Bồ Đề Đạt Ma với đôi hạc ngự quy, hoành phi Vạn Đức Tôn Tổ, kết nối vườn thiền sỏi trắng, Nhà Bếp Hương Tích Trù và Giếng Ngọc Cổ.',
    pos: { x: 0.0, y: 0.58, z: -39.2 },
    actionKey: 'BACK_GARDEN',
    camera: { yaw: 0, pitch: -0.08, dist: 7.4, mode: 'THIRD_PERSON' },
    facingAngle: Math.PI,
    tourAction: 'INCENSE_BOW',
    tourSound: 'bowl',
    navWaypoints: [{ x: 0, z: -34.6 }, { x: 0, z: -39.2 }],
  },
  {
    id: 'guanyin_hall',
    name: '12. Quán Âm Đại Điện',
    subtitle: 'Tôn tượng Quán Thế Âm Bạch Ngọc • Nước cam lộ thanh tịnh',
    dimensions: '26 × 26 m • Nền đài tôn cao 1.45m',
    icon: '🪷',
    desc: 'Đại sảnh hành hương lát đá cẩm thạch trắng tôn cao uy nghiêm với tôn tượng Quán Thế Âm Bồ Tát bằng bạch ngọc cao lớn, tay cầm cành dương liễu và bình cam lộ tuôn dòng nước mát lành.',
    pos: { x: 33.0, y: 1.45, z: 37.0 },
    actionKey: 'GUANYIN_HALL',
    camera: { yaw: 0, pitch: -0.06, dist: 9.5, mode: 'THIRD_PERSON' },
    facingAngle: 0,
    tourAction: 'INCENSE_BOW',
    tourSound: 'bowl',
    navWaypoints: [{ x: 17, z: 42 }, { x: 21, z: 42 }, { x: 33, z: 37 }],
  },
  {
    id: 'balcony',
    name: '13. Lầu Gác Vọng Cảnh',
    subtitle: 'Lầu cao lan can chạm chữ Vạn • Ngắm cảnh non nước',
    dimensions: '28 × 8 m',
    icon: '🪟',
    desc: 'Lầu cao lộng gió nhìn ra toàn cảnh sân chùa, tháp chuông và mây núi bảng lảng.',
    pos: { x: 0, y: 0.42, z: 16.0 },
    actionKey: 'BALCONY',
    camera: { yaw: 0, pitch: 0.45, dist: 16.0, mode: 'THIRD_PERSON' },
    facingAngle: Math.PI,
    tourAction: 'STAND',
    tourSound: 'chime',
    navWaypoints: [{ x: -16, z: -42 }, { x: -23, z: -25 }, { x: -18, z: -5 }, { x: -10, z: 10 }, { x: 0, z: 16 }],
  },
  {
    id: 'aerial',
    name: '14. View Từ Trên Cao',
    subtitle: 'Góc nhìn Isometric toàn cảnh diorama tuyệt đẹp',
    dimensions: 'Toàn cảnh',
    icon: '🌄',
    desc: 'Góc nhìn từ trên cao bao quát trọn vẹn toàn bộ khuôn viên sơn tự mái ngói đỏ giữa mây ngàn.',
    pos: { x: 0, y: 0.42, z: 28.0 },
    actionKey: 'AERIAL',
    camera: { yaw: Math.PI * 0.78, pitch: 0.92, dist: 30.0, mode: 'ISOMETRIC' },
    facingAngle: Math.PI,
    tourAction: 'STAND',
    tourSound: 'bowl',
    navWaypoints: [{ x: 0, z: 28 }],
  },
  {
    id: 'night',
    name: '15. Ban Đêm Huyền Ảo',
    subtitle: 'Đêm trăng huyền ảo • Muôn ngọn đèn lồng bừng sáng',
    dimensions: 'Toàn cảnh',
    icon: '🌕',
    desc: 'Khung cảnh sơn tự về đêm tĩnh mịch với ánh trăng rằm và muôn ngọn đèn hoa đăng lung linh.',
    pos: { x: 0, y: 0.42, z: 26.0 },
    actionKey: 'NIGHT',
    camera: { yaw: 0, pitch: -0.18, dist: 8.5, mode: 'THIRD_PERSON' },
    facingAngle: Math.PI,
    tourAction: 'INCENSE_BOW',
    tourSound: 'chime',
    navWaypoints: [{ x: 0, z: 26 }],
  },
];

// ==========================================
// BỒ ĐOÀN THIỀN TỌA TẠI ĐẠI HÙNG BẢO ĐIỆN (SANCTUARY CUSHIONS)
// 12 bồ đoàn nhung đỏ xếp ngăn nắp hai bên lối đi thảm đỏ
// ==========================================
export const SANCTUARY_CUSHIONS: Array<{ x: number; y: number; z: number }> = [
  // Hàng chính giữa sát lối đi thảm đỏ & chân cột (cushionRows: 4.6 -> Z = -11.4; cushionCols: 2.5, -2.5)
  { x: 2.5, y: 3.38, z: -11.4 },  // Bồ đoàn mẫu trong hình ảnh (bên phải thảm đỏ, cạnh chân cột)
  { x: -2.5, y: 3.38, z: -11.4 }, // Bồ đoàn đối xứng bên trái thảm đỏ
  { x: 2.5, y: 3.38, z: -13.4 },  // Hàng trên gần bục Phật Tổ
  { x: -2.5, y: 3.38, z: -13.4 },
  { x: 2.5, y: 3.38, z: -9.4 },   // Hàng dưới gần cửa ra vào
  { x: -2.5, y: 3.38, z: -9.4 },
  { x: 4.6, y: 3.38, z: -11.4 },  // Dãy ngoài bên phải
  { x: -4.6, y: 3.38, z: -11.4 }, // Dãy ngoài bên trái
  { x: 4.6, y: 3.38, z: -13.4 },
  { x: -4.6, y: 3.38, z: -13.4 },
  { x: 4.6, y: 3.38, z: -9.4 },
  { x: -4.6, y: 3.38, z: -9.4 },
];

export function getTargetMeditationCushion(playerX: number, playerZ: number): { x: number; y: number; z: number } {
  let closest = SANCTUARY_CUSHIONS[0];
  let minD = Infinity;
  for (const c of SANCTUARY_CUSHIONS) {
    const d = Math.hypot(c.x - playerX, c.z - playerZ);
    if (d < minD) {
      minD = d;
      closest = c;
    }
  }
  return closest;
}
