/**
 * v2.1 12-Step PRTS Guided Missions & Milestone Reward Definitions
 * Pure TypeScript, aligned 1:1 with `docs/GAME_DESIGN_V2.md` §9.2 and `src/shared/types.ts`.
 */

import type {
  BeeEntity,
  DesktopSettings,
  FlowerEntity,
  GameStats,
  HiveComputedStats,
  HiveEntity,
  MissionId,
  MissionState,
  MissionTargetTab,
  SoulsState,
  TechNodeId,
} from '../shared/types';

export interface MissionRewardSpec {
  honey?: number;
  pollen?: number;
  iceHoney?: number;
  skillPoints?: number;
  freeRefreshes?: number;
  grantBaseEquip?: boolean;
  grantCucumber?: boolean;
}

export interface MissionDefinition {
  id: MissionId;
  title: string;
  description: string;
  targetTab: MissionTargetTab;
  rewardText: string;
  reward: MissionRewardSpec;
}

export const MISSION_DEFINITIONS: MissionDefinition[] = [
  {
    id: 'm_pet_bee',
    title: '初次亲密接触',
    description: '在桌面或终端抚摸/互动蜜蜂 3 次',
    targetTab: 'desktop',
    rewardText: '+60 蜂蜜',
    reward: { honey: 60 },
  },
  {
    id: 'm_buy_point_tech',
    title: '协议研发启蒙',
    description: '在采购中心买点数并解锁 1 项协议科技',
    targetTab: 'shop',
    rewardText: '+100 蜂蜜 · +25 花粉',
    reward: { honey: 100, pollen: 25 },
  },
  {
    id: 'm_swift_8way',
    title: '灵巧三阶共鸣',
    description: '同蜂箱部署 ≥3 只灵巧蜜蜂激活 8 向加速',
    targetTab: 'hives',
    rewardText: '+1 研发点数',
    reward: { skillPoints: 1 },
  },
  {
    id: 'm_garden_squad',
    title: '花繁蜂盛编队',
    description: '桌面种植 ≥4 株花且拥有 ≥6 只蜜蜂',
    targetTab: 'flowers',
    rewardText: '+180 蜂蜜 · +40 花粉',
    reward: { honey: 180, pollen: 40 },
  },
  {
    id: 'm_evolve_e1',
    title: '干员精英化一阶',
    description: '将任意 1 只蜜蜂晋升至 E1',
    targetTab: 'hives',
    rewardText: '+220 蜂蜜 · +2 免费刷牌',
    reward: { honey: 220, freeRefreshes: 2 },
  },
  {
    id: 'm_equip_forge',
    title: '维多利亚锻造',
    description: '开启 1 次装备补给箱并完成 1 次装备合成',
    targetTab: 'armory',
    rewardText: '+180 蜂蜜 · +1 随机基础装备',
    reward: { honey: 180, grantBaseEquip: true },
  },
  {
    id: 'm_ice_hive',
    title: '进军谢拉格极寒',
    description: '建造 1 座冰蜂巢并累计产出 ≥30 冰蜂蜜',
    targetTab: 'shop',
    rewardText: '+1 研发点数 · +25 冰蜂蜜',
    reward: { skillPoints: 1, iceHoney: 25 },
  },
  {
    id: 'm_defrost_5',
    title: '脉冲解冻演练',
    description: '在冰蜂巢中触发 1 次「脉冲解冻 · 解 5 冻结」',
    targetTab: 'hives',
    rewardText: '+260 蜂蜜 · +35 冰蜂蜜',
    reward: { honey: 260, iceHoney: 35 },
  },
  {
    id: 'm_nectar_treat',
    title: '桌面逗蜂时光',
    description: '在桌面投放 1 颗「源石蜜糖」逗蜂零食',
    targetTab: 'desktop',
    rewardText: '+150 蜂蜜 · +40 花粉',
    reward: { honey: 150, pollen: 40 },
  },
  {
    id: 'm_avemujica_fever',
    title: '毋畏遗忘狂潮',
    description: '触发 1 次 Ave Mujica FEVER 狂潮',
    targetTab: 'hives',
    rewardText: '+350 蜂蜜 · +1 睦头人的黄瓜',
    reward: { honey: 350, grantCucumber: true },
  },
  {
    id: 'm_switch_avatar',
    title: '蜂场主巡视换装',
    description: '切换蜂场主形象（黍/莫菲丝/祥子等）并点击互动 1 次',
    targetTab: 'archive',
    rewardText: '+200 蜂蜜 · +50 花粉',
    reward: { honey: 200, pollen: 50 },
  },
  {
    id: 'm_souls_trial',
    title: '薪王规模里程碑',
    description: '拥有 ≥4 座蜂箱，或在传火模式下添薪/弹反击退 1 次暗灵',
    targetTab: 'hives',
    rewardText: '+2 研发点数 · +600 蜂蜜 · +60 冰蜂蜜',
    reward: { skillPoints: 2, honey: 600, iceHoney: 60 },
  },
];

export const MISSION_DEF_MAP: Record<MissionId, MissionDefinition> = Object.fromEntries(
  MISSION_DEFINITIONS.map((m) => [m.id, m]),
) as Record<MissionId, MissionDefinition>;

export function computeMissions(ctx: {
  hives: HiveEntity[];
  bees: BeeEntity[];
  flowers: FlowerEntity[];
  unlockedTech: TechNodeId[];
  settings: DesktopSettings;
  stats: GameStats;
  souls: SoulsState;
  computedHives: Record<string, HiveComputedStats>;
  claimedMissions: ReadonlySet<MissionId>;
  avatarInteracted: boolean;
}): MissionState[] {
  const {
    hives,
    bees,
    flowers,
    unlockedTech,
    settings,
    stats,
    souls,
    computedHives,
    claimedMissions,
    avatarInteracted,
  } = ctx;

  const maxSwiftInHive = hives.reduce(
    (max, h) => Math.max(max, computedHives[h.id]?.swiftCount ?? 0),
    0,
  );
  const hasIceHive = hives.some((h) => h.type === 'ice');
  const pointsBought = stats.skillPointsBoughtHoney + stats.skillPointsBoughtIce;
  const switchedAvatar = Boolean(stats.hasSwitchedAvatar) || settings.avatarId !== 'doctor';
  const soulsTrialCleared = souls.totalBonfiresLit >= 1 || souls.totalInvadersFelled >= 1;

  return MISSION_DEFINITIONS.map((def) => {
    let progress = 0;
    let target = 1;
    let completed = false;

    switch (def.id) {
      case 'm_pet_bee': {
        target = 3;
        progress = Math.min(target, stats.totalPets + stats.totalThaws);
        completed = progress >= target;
        break;
      }
      case 'm_buy_point_tech': {
        target = 2;
        progress = (pointsBought >= 1 ? 1 : 0) + (unlockedTech.length >= 1 ? 1 : 0);
        completed = progress >= target;
        break;
      }
      case 'm_swift_8way': {
        target = 3;
        progress = Math.min(target, maxSwiftInHive);
        completed = progress >= target;
        break;
      }
      case 'm_garden_squad': {
        target = 10;
        progress = Math.min(4, flowers.length) + Math.min(6, bees.length);
        completed = flowers.length >= 4 && bees.length >= 6;
        break;
      }
      case 'm_evolve_e1': {
        target = 1;
        progress = bees.some((b) => b.elite >= 1) ? 1 : 0;
        completed = progress >= 1;
        break;
      }
      case 'm_equip_forge': {
        target = 2;
        progress = (stats.totalCratesOpened >= 1 ? 1 : 0) + (stats.totalEquipMerges >= 1 ? 1 : 0);
        completed = progress >= target;
        break;
      }
      case 'm_ice_hive': {
        target = 30;
        const iceEarned = Math.min(30, Math.floor(stats.totalIceHoneyEarned));
        progress = hasIceHive ? iceEarned : 0;
        completed = hasIceHive && stats.totalIceHoneyEarned >= 30;
        break;
      }
      case 'm_defrost_5': {
        target = 1;
        progress = Math.min(1, stats.totalDefrostPulses ?? 0);
        completed = progress >= 1;
        break;
      }
      case 'm_nectar_treat': {
        target = 1;
        progress = Math.min(1, stats.totalTreatsDropped ?? 0);
        completed = progress >= 1;
        break;
      }
      case 'm_avemujica_fever': {
        target = 1;
        progress = Math.min(1, stats.totalFeverTriggers);
        completed = progress >= 1;
        break;
      }
      case 'm_switch_avatar': {
        target = 2;
        progress = (switchedAvatar ? 1 : 0) + (avatarInteracted ? 1 : 0);
        completed = switchedAvatar && avatarInteracted;
        break;
      }
      case 'm_souls_trial': {
        target = 4;
        progress = soulsTrialCleared ? 4 : Math.min(4, hives.length);
        completed = hives.length >= 4 || soulsTrialCleared;
        break;
      }
    }

    const claimed = claimedMissions.has(def.id);
    if (claimed) {
      progress = target;
      completed = true;
    }

    return {
      id: def.id,
      title: def.title,
      description: def.description,
      targetTab: def.targetTab,
      progress,
      target,
      completed,
      claimed,
      rewardText: def.rewardText,
    };
  });
}
