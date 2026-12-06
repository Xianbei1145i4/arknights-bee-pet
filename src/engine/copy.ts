/**
 * Arknights × Ave Mujica × Keeper Avatar Chinese Dialogue & Status Copy Bank (v2.0)
 * Derived from `docs/GAME_DESIGN.md` §9.2 and `docs/GAME_DESIGN_V2.md` §5.2 & §7.2.
 */

import type { AveMujicaMemberId, BeeType, EliteTier, HiveType } from '../shared/types';

export const BOOT_LOG_LINE =
  'PRTS 蜂群协议 v2.0 终端上线。欢迎归队，合霜博士——卫戍盟约与像素蜂群已就绪！';

export const AMBIENT_CHATTER_LINES: string[] = [
  '博士，今日桌面花蜜含糖量 100%，建议多喝温水。',
  '嗡嗡——罗德岛后勤部提醒您，记得伸个懒腰！',
  '别只顾着刷源石锭了，也来看看你的小蜜蜂呀~',
  'PRTS 生态监控正常：桌面蜂群采蜜航线畅通无阻。',
  '合霜博士，记得常去采购中心刷牌招募阵营干员与合成装备哦~',
  '只有两个蜂箱就攒了 30k 蜂蜜？杰西卡看了都直呼富婆！',
];

export const SOULS_GROUND_MESSAGES: string[] = [
  '前有冰蜂巢，因此需要火焰。',
  '小心背后，然后赞美太阳！ \\[T]/',
  '犹豫就会败北（指冰蜂巢蜜蜂全冻僵）。',
  '不要放弃，小蜜蜂！',
  '我只是个平平无奇的 30k 蜂蜜传火人。',
  '只有两个蜂箱就攒了 30k 蜂蜜？杰西卡看了都直呼富婆！',
  '前有绝景——九宫格满编灵巧蜂正在桌面起飞。',
  '弱点：火焰，或者鼠标左键连点。',
];

export const INVADER_TITLES: string[] = [
  '暗灵【贪婪大黄蜂】',
  '暗灵【冻土骑士黄蜂】',
  '暗灵【吞蜜失乡黄蜂】',
  '暗灵【薪王狩猎大黄蜂】',
];

export const BONFIRE_LIT_LINE =
  'BONFIRE LIT · 篝火已点燃！初火余温笼罩蜂箱，原素蜜瓶已补满！';
export const BONFIRE_LOW_LINE =
  '余火微弱……博士，请尽快为桌面传火篝火添薪！';
export const BONFIRE_OUT_LINE =
  '无火余灰！篝火已熄灭，极寒暗蚀正在侵袭蜂箱！';
export const ESTUS_DRINK_LINE =
  '吨吨吨——原素蜜瓶起效！全箱蜜蜂瞬间解冻，10 秒攻速 +50%！';
export const INVADER_PARRY_LINE = '铛！完美架势弹反！继续进攻！';
export const ENEMY_FELLED_LINE =
  'ENEMY FELLED！暗灵化作余烬，奉上巨额蜂蜜与装备补给！';
export const HONEY_LOST_LINE =
  'HONEY LOST！暗灵掠走了 15% 蜂蜜并掉落失落蜜魂，90 秒内速点跑尸拾回！';
export const SOULS_RETRIEVED_LINE =
  'SOULS RETRIEVED！失落蜜魂已悉数夺回并附带 10% 复仇利息，赞美太阳！';
export const NG_PLUS_ASCEND_LINE =
  '初火重燃！世界已踏入 NG+ 传火周目，愿薪王指引你的蜂群！';

export const DEFROST_5_AUTO_LINE =
  '热阀循环启动！自动为最多 5 只受寒蜜蜂驱散 -35 寒冷值！';
export const DEFROST_5_MANUAL_LINE =
  '脉冲解冻 · 解 5 冻结释放！最多 5 只冻结/受寒蜜蜂瞬间破冰并获 5s 暖意！';
export const NECTAR_TREAT_DROP_LINE =
  '撒出一颗闪亮的「源石蜜糖」！附近小蜜蜂欢快聚拢，15 秒采蜜加速 +40%！';
export const CARLTON_REVIVE_LINE =
  '梦境卡尔顿在星辉中碎裂重生！爆发 +350% 幻梦蜜糖并全箱驱寒 -20！';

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

export const AVE_MUJICA_CHATTER: Record<AveMujicaMemberId, string[]> = {
  oblivionis: [
    '你为什么要在罗德岛蜂箱敲钢琴？！',
    '请把你们剩余的采蜜人生，全部交给我吧！',
  ],
  doloris: [
    '一辈子的养蜂……只要能和大家一起采蜜就足够了！',
    '你满脑子都只想着蜂蜜呢！（笑）',
  ],
  mortis: [
    '……（默默把产蜜干到全箱第一）',
    '黄瓜……很好吃。蜜蜂……不会冻死了。',
  ],
  timoris: [
    '海铃蜂同时兼职 30 个蜂箱，值得信赖，绝不违约。',
    '各阵营排班表已核对完毕，保证全勤。',
  ],
  amoris: [
    '9万蜂蜜会输吗？会赢的！',
    '鼓点拉满，今天这箱 FEVER 热度必上热搜！',
  ],
};

export const FEVER_TIER2_START_LINE =
  '【毋畏遗忘 · FEVER TIME！】舞台灯光点亮，全箱冰块震碎，产蜜效率 ×2.20！';
export const FEVER_TIER1_START_LINE =
  '【颂乐小夜曲 · FEVER！】哥特音符回荡蜂巢，8 秒产蜜 ×1.45 并驱散寒霜！';

export const KJERAG_ICE_BREAK_LINE =
  '风雪庇佑触发！寒霜化作 2.5× 碎冰冰蜜，全员暖机！';
export const INDOMITABLE_ICE_BREAK_LINE =
  '不屈战意爆发！挣脱寒冰触发 2.0× 逆境采蜜！';
export const VICTORIA_EQUIP_DROP_LINE =
  '王庭锻造回响——蜜蜂叼回了一件基础装备！';
export const AEGIR_WAVE_LINE =
  '深海潮汐涌动！全箱阿戈尔蜂同步执行 1.4× 额外交蜜！';
export const MIRACLE_HONEY_LINE =
  '【奇迹降临】10× 虹彩蜂蜜从天而降！博士今天手气绝佳！';
export const MIRACLE_EQUIP_LINE =
  '【奇迹降临】命运眷顾——额外掉落 1 件基础装备！';
export const MIRACLE_SKILL_POINT_LINE =
  '【大奇迹降临】天降 +1 研发点数！博士欧气爆棚！';
export const CUCUMBER_MORTIS_LINE =
  '咔嚓——睦头人的黄瓜令全箱瞬间回暖、充能 +60 FEVER 并赠 1 件基础装备！';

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
    return '精英化一阶完成！该蜜蜂已换装战术徽章与第 2 装备槽，效率大幅提升！';
  }
  return '精英化二阶完成！3 装备槽解锁，蜂蜜产线全功率运转！愿金冠照耀桌面！';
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
