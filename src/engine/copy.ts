/**
 * Arknights / PRTS Chinese Dialogue & Status Copy Bank
 * Derived from `docs/GAME_DESIGN.md` section 9.2.
 */

import type { BeeType, EliteTier, HiveType } from '../shared/types';

export const BOOT_LOG_LINE =
  'PRTS 蜂群协议终端上线。欢迎归队，合霜博士——首批像素工蜂已出巢采蜜！';

export const AMBIENT_CHATTER_LINES: string[] = [
  '博士，今日桌面花蜜含糖量 100%，建议多喝温水。',
  '嗡嗡——罗德岛后勤部提醒您，记得伸个懒腰！',
  '别只顾着刷源石锭了，也来看看你的小蜜蜂呀~',
  'PRTS 生态监控正常：桌面蜂群采蜜航线畅通无阻。',
  '合霜博士，记得常去采购中心购入研发点数解锁新盟约哦~',
];

export const PET_LINES_BY_TYPE: Record<BeeType, string[]> = {
  worker: [
    '嗡嗡！被博士摸头了，工蜂干劲满满！',
    '博士，今日桌面花蜜含糖量 100%，建议多喝温水。',
    '罗德岛后勤工蜂随时为您效劳~',
  ],
  swift: [
    '灵巧盟约已就位！周围四格全速冲刺！',
    '咻——博士的手速也很灵巧呢！',
    '再凑够三只灵巧同伴就能开启八向加速气流啦！',
  ],
  steadfast: [
    '坚守蜜蜂护航中，这点风雪奈何不了我！',
    '重装胸甲暖烘烘的，博士摸起来放心吧！',
    '花蜜装得满满当当，稳健运回蜂箱！',
  ],
  assist: [
    '助力花粉已播撒，今天也是丰收的一天！',
    '馥郁源石粉尘闪闪发光~ 谢谢博士的抚摸！',
    '有我在旁边，同伴们的蜂蜜和花粉都会蹭蹭上涨哦~',
  ],
  precision: [
    '精准锁定花蕊——暴击采蜜，零浪费！',
    '光学瞄准镜已校准，下一次采集必中弱点！',
    '博士，本次抚摸命中红心！',
  ],
};

export const SWIFT_TIER3_LINE =
  '【灵巧盟约·三阶激活】八向加速气流展开，桌面起飞！';

export const CHILLED_LINES: string[] = [
  '博士，冰蜂巢温度骤降，蜜蜂都在抖翅膀了！',
  '阿嚏——谢拉格的寒风钻进蜂箱啦……',
];

export const FROZEN_LINES: string[] = [
  '警报！再不管的话蜜蜂就要全冻死了！快戳我解冻！',
  '已化作冰块……博士快用鼠标给我搓暖！',
];

export const WARMED_PARTIAL_LINE = '呼——暖和了一点，博士再多戳我一下！';
export const THAWED_SUCCESS_LINE =
  '咔嚓！解冻成功~ 谢谢博士的温暖点击！(暖洋洋 10s)';
export const THERMOSTAT_THAW_LINE =
  '谢拉格恒温协议触发！自动融冰完成，蜜蜂恢复作业！';
export const WORKER_E2_THAW_LINE =
  '精二工蜂顺手送来一杯热蜜茶，队友寒冷消散 -15！';

export const FIRST_SKILL_POINT_LINE =
  '采购中心交易完成！研发点数 +1，快去协议研发加点吧！';

export const AIRDROP_SPAWN_LINE =
  '可露希尔的蜜糖补给空投已飘落桌面！快去点击领取！';

export const AIRDROP_CLAIM_LINE =
  '空投补给签收完毕！可露希尔发来贺电：「记得常来采购中心消费哦，博士~」';

export function pickLine(lines: string[], rng: () => number): string {
  if (lines.length === 0) return '';
  const idx = Math.min(lines.length - 1, Math.floor(rng() * lines.length));
  return lines[idx];
}

export function getEvolveLine(newElite: EliteTier): string {
  if (newElite === 1) {
    return '精英化一阶完成！该蜜蜂已换装战术徽章，效率大幅提升！';
  }
  return '精英化二阶完成！蜂蜜产线全功率运转！愿金冠照耀桌面！';
}

export function getHiveBuiltLine(hiveType: HiveType, totalHives: number): string {
  if (totalHives >= 9) {
    return '九宫格满编达成！百蜂齐飞，罗德岛生态奇迹！';
  }
  if (hiveType === 'farsight') {
    return '远见协议蜂箱上线——蜂蜜转化率与邻格光环全面强化！';
  }
  if (hiveType === 'ice') {
    return '谢拉格冰蜂巢部署完毕！提醒合霜博士：谨防蜜蜂全冻死了！';
  }
  return `新标准生态蜂箱已就位（当前 ${totalHives} 座），准备迎接更多蜂群干员！`;
}

export function getDefaultHiveName(hiveType: HiveType, indexOneBased: number): string {
  const num = String(indexOneBased).padStart(2, '0');
  if (hiveType === 'farsight') return `远见 ${num} 号蜂箱`;
  if (hiveType === 'ice') return `谢拉格 ${num} 号冰蜂巢`;
  return `罗德岛 ${num} 号蜂箱`;
}
