import React, { useEffect, useMemo, useState } from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import type { PanelTabId } from '../../shared/ipc';
import type {
  BeeEntity,
  EquipInstance,
  GameAction,
  GameSnapshot,
  HiveEntity,
  SynergyLink,
} from '../../shared/types';
import {
  BEE_LORE_QUOTES,
  beeSpriteId,
  buildEquipOwnerMap,
  canAfford,
  ELITE_MULT_INFO,
  EQUIP_TIER_LABEL,
  equipSpriteSrc,
  factionSpriteSrc,
  formatExactCost,
  formatPercent,
  formatRate,
  getEquipDisplayName,
  getEquipEffectText,
  hasTech,
  spriteSrc,
} from '../utils/format';
import { CostPills } from './CostPills';
import { PixelSprite } from './PixelSprite';

export interface BeeInspectorProps {
  snapshot: GameSnapshot;
  bee: BeeEntity | null;
  selectedHive: HiveEntity | null;
  swapMode: boolean;
  onToggleSwapMode: () => void;
  onDispatch: (action: GameAction, successMsg?: string) => void;
  onNavigateTab: (tab: PanelTabId) => void;
  onQuickDeployBenchBee: (beeId: string) => void;
}

export function BeeInspector({
  snapshot,
  bee,
  selectedHive,
  swapMode,
  onToggleSwapMode,
  onDispatch,
  onNavigateTab,
  onQuickDeployBenchBee,
}: BeeInspectorProps): React.ReactElement {
  const [confirmRetire, setConfirmRetire] = useState(false);
  const [equipDrawerOpen, setEquipDrawerOpen] = useState(false);

  useEffect(() => {
    setConfirmRetire(false);
    setEquipDrawerOpen(false);
  }, [bee?.id]);

  useEffect(() => {
    if (!confirmRetire) return;
    const t = setTimeout(() => setConfirmRetire(false), 4500);
    return () => clearTimeout(t);
  }, [confirmRetire]);

  const equipById = useMemo(() => {
    const map = new Map<string, EquipInstance>();
    for (const inst of snapshot.equipInventory ?? []) {
      map.set(inst.id, inst);
    }
    return map;
  }, [snapshot.equipInventory]);

  const unequippedItems = useMemo(() => {
    const owners = buildEquipOwnerMap(snapshot.bees);
    return (snapshot.equipInventory ?? []).filter((inst) => !owners.has(inst.id));
  }, [snapshot.equipInventory, snapshot.bees]);

  if (!bee) {
    const hiveStats = selectedHive ? snapshot.computedHives[selectedHive.id] : null;
    const hiveMeta = selectedHive ? snapshot.catalog.hives[selectedHive.type] : null;
    return (
      <aside className="inspector-pane">
        <div className="inspector-head">
          <span className="pane-kicker mono">OPERATOR DOSSIER</span>
          <h3 className="pane-title">干员详情与装备晋升</h3>
        </div>
        <div className="inspector-empty">
          <div className="inspector-empty-icon">◆</div>
          <div className="inspector-empty-title">未选中蜜蜂干员</div>
          <p className="inspector-empty-desc">
            点击 4×3 战术棋盘或待命蜂仓中的任意蜜蜂，查看核心盟约、次级特质、装备栏位、邻格羁绊与精英化晋升条件。
          </p>

          {selectedHive && hiveMeta && hiveStats && (
            <div className="inspector-hive-tips">
              <div className="tips-title">当前蜂箱战术提示 · {hiveMeta.name}</div>
              <ul className="tips-list">
                <li>
                  <strong>卫戍协议盟约</strong>：凑齐 3/6 同阵营（颂乐人偶 2/5）触发强力羁绊；也可穿戴假面或纹章跨阵营凑羁绊！
                </li>
                <li>
                  <strong>装备锻造（E0=1 / E1=2 / E2=3 槽）</strong>：去装备工坊开箱合成进阶装与神话神装，点击蜜蜂直接穿戴。
                </li>
                <li>
                  <strong>灵巧三阶共鸣</strong>：同箱部署 ≥3 只灵巧蜂展开 8 向加速，且每 3 趟为邻友阵营 +1 盟约叠层！
                </li>
                {selectedHive.type === 'ice' && (
                  <li className="is-ice-tip">
                    <strong>谢拉格冰蜂巢</strong>：放坚守蜂、开暖炉、凑谢拉格 (6) 或装备「炎熔暖盾」可把寒冷变增产！
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      </aside>
    );
  }

  const meta = snapshot.catalog.bees[bee.type];
  const stats = snapshot.computedBees[bee.id];
  const beeHive = bee.hiveId ? snapshot.hives.find((h) => h.id === bee.hiveId) ?? null : null;
  const hiveComputed = bee.hiveId ? snapshot.computedHives[bee.hiveId] : null;

  const primaryFaction = snapshot.catalog.factions?.[bee.faction];
  const effectiveFactions = stats?.effectiveFactions ?? [bee.faction];
  const subTraitMeta = bee.subTrait ? snapshot.catalog.subCovenants?.[bee.subTrait] : null;
  const aveMember = bee.aveMujicaMember
    ? snapshot.catalog.aveMujicaMembers?.[bee.aveMujicaMember]
    : null;

  const maxEquipSlots = stats?.maxEquipSlots ?? ELITE_MULT_INFO[bee.elite].equipSlots;
  const equippedInstances: EquipInstance[] = (bee.equipIds ?? [])
    .map((id) => equipById.get(id))
    .filter((x): x is EquipInstance => Boolean(x));
  const slotsFull = equippedInstances.length >= maxEquipSlots;

  const isFrozen = bee.frost >= 100 || stats?.frostState === 'frozen';
  const isChilled = !isFrozen && (bee.frost >= 50 || stats?.frostState === 'chilled');
  const isInIceHive = beeHive?.type === 'ice';
  const showThermalBar = isInIceHive || bee.frost > 0 || bee.warmImmunitySec > 0;
  const hasCarltonDoll = equippedInstances.some((inst) => inst.itemId === 'carlton_doll');
  const carltonChargePct = Math.min(
    100,
    Math.max(0, Math.round(stats?.carltonCharge ?? bee.carltonCharge ?? 0)),
  );

  // Incoming & outgoing synergy links for this bee's slot
  const incomingLinks: SynergyLink[] = [];
  const outgoingLinks: SynergyLink[] = [];
  if (hiveComputed && bee.slotIndex !== null) {
    for (const link of hiveComputed.synergyLinks) {
      if (link.toSlot === bee.slotIndex) incomingLinks.push(link);
      if (link.fromSlot === bee.slotIndex) outgoingLinks.push(link);
    }
  }

  // Promotion logic
  const nextElite = bee.elite < 2 ? ((bee.elite + 1) as 1 | 2) : null;
  const promoTechId = nextElite === 1 ? 'unlock_e1' : nextElite === 2 ? 'unlock_e2' : null;
  const promoTechUnlocked = hasTech(snapshot, promoTechId);
  const promoCost = nextElite === 1 ? meta.e1Cost : nextElite === 2 ? meta.e2Cost : null;
  const promoAffordable = promoCost ? canAfford(snapshot.currencies, promoCost) : false;

  const retireRefund = Math.round(snapshot.pricing.beeCosts[bee.type] * 0.5);
  const canRetire = snapshot.bees.length > 1;

  const frostPct = Math.min(100, Math.max(0, Math.round(bee.frost)));
  const accentColor = aveMember?.accentColor ?? primaryFaction?.accentColor ?? meta.accentColor;

  return (
    <aside className="inspector-pane">
      {/* Header */}
      <div className="inspector-head">
        <span className="pane-kicker mono">
          OPERATOR // {bee.type.toUpperCase()} · {bee.hiveId ? `SLOT #${(bee.slotIndex ?? 0) + 1}` : 'BENCH'}
        </span>
        <div className="inspector-title-row">
          <h3 className="pane-title">{aveMember ? aveMember.name : meta.name}</h3>
          <span
            className="pact-badge"
            style={{ borderColor: accentColor, color: accentColor }}
          >
            {aveMember ? aveMember.stageName : meta.pact}
          </span>
        </div>
      </div>

      <div className="inspector-scroll">
        {/* Portrait & Identity Card */}
        <div className="op-portrait-card" style={{ borderLeftColor: accentColor }}>
          <div className="op-portrait-frame">
            <PixelSprite
              spriteId={beeSpriteId(bee, false)}
              flapSpriteId={beeSpriteId(bee, true)}
              alt={aveMember ? aveMember.name : meta.name}
              size={58}
              animateOnHover
              frozen={isFrozen}
              chilled={isChilled}
              elite={bee.elite}
              showEliteBadge
            />
          </div>
          <div className="op-portrait-info">
            <div className="op-codename-row">
              <span className="op-codename">
                {aveMember ? `${meta.name} · ${aveMember.role}` : meta.codename}
              </span>
              <span className={`elite-chip elite-chip--e${bee.elite}`}>
                {ELITE_MULT_INFO[bee.elite].label}
              </span>
            </div>
            <p className="op-lore">
              {aveMember ? `「${aveMember.quote}」` : BEE_LORE_QUOTES[bee.type]}
            </p>
            <div className="op-meta-mini mono">
              <span>采集 {bee.harvestCount}</span>
              <span>·</span>
              <span>抚摸 {bee.petCount}</span>
              {bee.assaultStacks ? (
                <>
                  <span>·</span>
                  <span className="txt-gold">突击×{bee.assaultStacks}</span>
                </>
              ) : null}
              {bee.ammoCharge ? (
                <>
                  <span>·</span>
                  <span className="txt-amber">弹药 {bee.ammoCharge.toFixed(0)}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {/* Core Covenant & Sub-Covenant Identity Tags */}
        <div className="op-covenant-tags">
          {effectiveFactions.map((fid, idx) => {
            const fMeta = snapshot.catalog.factions?.[fid];
            const isExtra = idx > 0 || fid !== bee.faction;
            return (
              <span
                key={fid}
                className={`op-cov-chip ${isExtra ? 'is-extra' : ''}`}
                style={{
                  borderColor: fMeta?.accentColor ?? '#38d9c0',
                  color: fMeta?.accentColor ?? '#eef2f7',
                }}
                title={
                  fMeta
                    ? `${fMeta.name}（${fMeta.thresholds[0]}/${fMeta.thresholds[1]}）：${fMeta.description}`
                    : fid
                }
              >
                <img src={factionSpriteSrc(fid)} alt={fMeta?.name ?? fid} className="px-img-14" />
                <span>{fMeta?.name ?? fid}</span>
                {isExtra && <small className="op-cov-extra">+装备</small>}
              </span>
            );
          })}

          {subTraitMeta && (
            <span
              className="op-sub-chip"
              style={{ borderColor: subTraitMeta.accentColor, color: subTraitMeta.accentColor }}
              title={`${subTraitMeta.name}：${subTraitMeta.description}`}
            >
              ◆ {subTraitMeta.name}
            </span>
          )}
        </div>

        {/* Equipment Slots Section (v2.0: E0=1 / E1=2 / E2=3) */}
        <div className="op-section op-equip-section">
          <div className="op-sec-head-row">
            <div className="op-sec-title">
              战术装备 ({equippedInstances.length}/{maxEquipSlots})
            </div>
            <button
              className={`prts-btn ${equipDrawerOpen ? 'prts-btn--cyan' : 'prts-btn--gold'} prts-btn--xs`}
              onClick={() => setEquipDrawerOpen((v) => !v)}
            >
              {equipDrawerOpen ? '收起仓库' : `+ 装备 / 道具 (${unequippedItems.length})`}
            </button>
          </div>

          <div className="op-equip-slots">
            {Array.from({ length: maxEquipSlots }).map((_, slotIdx) => {
              const inst = equippedInstances[slotIdx] ?? null;
              if (!inst) {
                return (
                  <button
                    key={`eq-empty-${slotIdx}`}
                    className="op-eq-slot is-empty"
                    onClick={() => setEquipDrawerOpen(true)}
                    title="点击从仓库穿戴装备或使用消耗道具"
                  >
                    <span className="op-eq-plus">+</span>
                    <span className="op-eq-empty-lbl">空闲装备槽 #{slotIdx + 1}</span>
                  </button>
                );
              }
              const eMeta = snapshot.catalog.equips?.[inst.itemId];
              const displayName = getEquipDisplayName(inst, snapshot.catalog);
              const effectDesc = getEquipEffectText(inst, snapshot.catalog);
              return (
                <div
                  key={inst.id}
                  className={`op-eq-slot is-filled tier--${inst.tier}`}
                  title={`${displayName}\n${effectDesc}`}
                >
                  <img
                    src={equipSpriteSrc(inst.itemId)}
                    alt={displayName}
                    className="px-img-20"
                    draggable={false}
                  />
                  <div className="op-eq-info">
                    <div className="op-eq-name">
                      <span>{displayName}</span>
                      <span className={`eq-tier-pill tier--${inst.tier}`}>
                        {EQUIP_TIER_LABEL[inst.tier]}
                      </span>
                    </div>
                    <div className="op-eq-desc">{eMeta ? effectDesc : ''}</div>
                  </div>
                  <button
                    className="op-eq-unequip"
                    title="卸下放回装备仓库"
                    onClick={() =>
                      onDispatch(
                        { type: 'UNEQUIP_ITEM', beeId: bee.id, itemId: inst.id },
                        `已卸下 ${displayName}`,
                      )
                    }
                  >
                    卸下
                  </button>
                </div>
              );
            })}
          </div>

          {hasCarltonDoll && (
            <div
              className="carlton-meter-box"
              title="梦境卡尔顿玩偶：在冰蜂巢中吸收穿戴者 90% 寒冷累积；满 100 时碎裂重生并爆发 +350% 幻梦蜜糖 + 全箱 -20 寒冷！"
            >
              <div className="carlton-meter-top">
                <span className="carlton-label">
                  <img
                    src={equipSpriteSrc('carlton_doll')}
                    alt="卡尔顿"
                    className="px-img-14"
                  />
                  梦境卡尔顿承寒蓄能
                </span>
                <span className="mono txt-violet">{carltonChargePct}/100</span>
              </div>
              <div className="carlton-meter-track">
                <div
                  className="carlton-meter-fill"
                  style={{ width: `${carltonChargePct}%` }}
                />
              </div>
            </div>
          )}

          {/* Inline Equip / Consumable Drawer */}
          {equipDrawerOpen && (
            <div className="op-equip-drawer">
              <div className="op-drawer-head">
                <span>从仓库穿戴 / 使用消耗品</span>
                <button
                  className="op-drawer-link"
                  onClick={() => onNavigateTab('armory')}
                >
                  去工坊开箱/合成 →
                </button>
              </div>
              {unequippedItems.length === 0 ? (
                <div className="op-drawer-empty">
                  仓库暂无闲置装备 — 可前往「04 装备工坊」开启 3 选 1 装备补给箱！
                </div>
              ) : (
                <div className="op-drawer-list">
                  {unequippedItems.map((inst) => {
                    const eMeta = snapshot.catalog.equips?.[inst.itemId];
                    const isConsumable = eMeta?.isConsumable ?? inst.tier === 'consumable';
                    const name = getEquipDisplayName(inst, snapshot.catalog);
                    const desc = getEquipEffectText(inst, snapshot.catalog);
                    const disabled = !isConsumable && slotsFull;
                    return (
                      <div
                        key={inst.id}
                        className={`op-drawer-item tier--${inst.tier}`}
                        title={desc}
                      >
                        <img
                          src={equipSpriteSrc(inst.itemId)}
                          alt={name}
                          className="px-img-20"
                        />
                        <div className="op-drawer-meta">
                          <div className="op-drawer-name">{name}</div>
                          <div className="op-drawer-desc">{desc}</div>
                        </div>
                        <button
                          className={`prts-btn ${
                            isConsumable ? 'prts-btn--cyan' : 'prts-btn--gold'
                          } prts-btn--xs`}
                          disabled={disabled}
                          title={disabled ? '装备槽已满，请先卸下或精英化晋升扩容' : desc}
                          onClick={() =>
                            onDispatch(
                              { type: 'EQUIP_ITEM', beeId: bee.id, itemId: inst.id },
                              isConsumable ? `已使用道具：${name}` : `已穿戴：${name}`,
                            )
                          }
                        >
                          {isConsumable ? '使用' : '穿戴'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Thermal Alert / Quick Interaction */}
        {showThermalBar ? (
          <div
            className={`op-thermal-box ${
              isFrozen ? 'is-frozen' : isChilled ? 'is-chilled' : 'is-normal'
            }`}
          >
            <div className="op-thermal-top">
              <span className="op-thermal-label">
                {isFrozen
                  ? '❄ 已冻成冰块 · 罢工中!'
                  : isChilled
                    ? '❄ 寒冷发抖 · 速度受寒'
                    : bee.warmImmunitySec > 0
                      ? `🔥 暖洋洋免疫中 (${Math.ceil(bee.warmImmunitySec)}s)`
                      : '冰蜂巢温控监测'}
              </span>
              <span className="mono op-thermal-num">
                {frostPct}/100
                {stats && (
                  <small className={stats.netFrostPerSec > 0 ? 'txt-ice' : 'txt-cyan'}>
                    {' '}
                    ({stats.netFrostPerSec > 0 ? '+' : ''}
                    {stats.netFrostPerSec.toFixed(1)}/s)
                  </small>
                )}
              </span>
            </div>
            <div className="frost-meter-track">
              <div
                className={`frost-meter-fill ${
                  isFrozen ? 'is-frozen' : isChilled ? 'is-chilled' : ''
                }`}
                style={{ width: `${frostPct}%` }}
              />
              <span className="frost-meter-mark" title="50% 进入寒冷状态" />
            </div>
            {bee.frost > 0 ? (
              <button
                className="prts-btn prts-btn--warm prts-btn--full"
                onClick={() => onDispatch({ type: 'WARM_BEE', beeId: bee.id })}
              >
                🔥 一键搓暖解冻（驱寒并获 10s 暖洋洋）
              </button>
            ) : (
              <button
                className="prts-btn prts-btn--ghost prts-btn--full"
                onClick={() => onDispatch({ type: 'PET_BEE', beeId: bee.id })}
              >
                💛 抚摸鼓励干员（+即时蜂蜜）
              </button>
            )}
          </div>
        ) : (
          <button
            className="prts-btn prts-btn--pet prts-btn--full"
            onClick={() => onDispatch({ type: 'PET_BEE', beeId: bee.id })}
          >
            💛 抚摸 {aveMember ? aveMember.name : meta.name}（+即时蜂蜜奖励）
          </button>
        )}

        {/* Real-time Computed Stats */}
        {stats && (
          <div className="op-section">
            <div className="op-sec-title">实时战术遥测</div>
            <div className="op-stats-grid">
              <div className="op-stat-cell">
                <span className="stat-k">速度倍率</span>
                <span className="stat-v mono txt-cyan">
                  {stats.effectiveSpeedMult.toFixed(2)}×
                </span>
              </div>
              <div className="op-stat-cell">
                <span className="stat-k">采集周期</span>
                <span className="stat-v mono">
                  {Number.isFinite(stats.effectiveCycleSec)
                    ? `${stats.effectiveCycleSec.toFixed(2)}s`
                    : '已冻结'}
                </span>
              </div>
              <div className="op-stat-cell">
                <span className="stat-k">预估蜂蜜</span>
                <span className="stat-v mono txt-gold">{formatRate(stats.estHoneyPerSec)}</span>
              </div>
              <div className="op-stat-cell">
                <span className="stat-k">预估花粉</span>
                <span className="stat-v mono txt-amber">{formatRate(stats.estPollenPerSec)}</span>
              </div>
              {isInIceHive && (
                <div className="op-stat-cell">
                  <span className="stat-k">预估冰蜜</span>
                  <span className="stat-v mono txt-ice">
                    {formatRate(stats.estIceHoneyPerSec)}
                  </span>
                </div>
              )}
              <div className="op-stat-cell">
                <span className="stat-k">暴击率 / 倍率</span>
                <span className="stat-v mono txt-red">
                  {formatPercent(stats.critChance)} / {stats.critMult.toFixed(1)}×
                </span>
              </div>
            </div>

            {/* Active Neighbor Buff Chips */}
            {(stats.swiftAura > 0 ||
              stats.assistHoneyBuff > 0 ||
              stats.assistPollenBuff > 0 ||
              incomingLinks.length > 0 ||
              outgoingLinks.length > 0) && (
              <div className="op-buff-chips">
                {stats.swiftAura > 0 && (
                  <span className="buff-chip buff-chip--swift">
                    ⚡ 灵巧加速 {formatPercent(stats.swiftAura, true)}
                  </span>
                )}
                {stats.assistHoneyBuff > 0 && (
                  <span className="buff-chip buff-chip--assist">
                    ✦ 助力蜂蜜 {formatPercent(stats.assistHoneyBuff, true)}
                  </span>
                )}
                {stats.assistPollenBuff > 0 && (
                  <span className="buff-chip buff-chip--assist">
                    ✦ 助力花粉 {formatPercent(stats.assistPollenBuff, true)}
                  </span>
                )}
                {incomingLinks.some((l) => l.kind === 'steadfast') && (
                  <span className="buff-chip buff-chip--steadfast">🛡 坚守热源护盾激活</span>
                )}
                {incomingLinks.some((l) => l.kind === 'precision') && (
                  <span className="buff-chip buff-chip--precision">◎ 精准鹰眼暴击共享</span>
                )}
                {outgoingLinks.length > 0 && (
                  <span className="buff-chip buff-chip--out">
                    ↗ 正在增幅 {outgoingLinks.length} 格队友
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Trait Progression */}
        <div className="op-section">
          <div className="op-sec-title">职业特性演进</div>
          <div className="trait-tiers">
            {([0, 1, 2] as const).map((tier) => {
              const active = bee.elite === tier;
              const unlocked = bee.elite >= tier;
              return (
                <div
                  key={tier}
                  className={`trait-tier-row ${active ? 'is-current' : ''} ${
                    unlocked ? 'is-unlocked' : 'is-locked'
                  }`}
                >
                  <span className={`trait-tier-tag mono is-e${tier}`}>E{tier}</span>
                  <span className="trait-tier-txt">{meta.traitSummary[tier]}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Elite Promotion Card */}
        <div className="op-section op-promo-box">
          <div className="op-sec-title">精英化晋升协议（解锁更多装备槽）</div>
          {nextElite && promoCost ? (
            <>
              <div className="promo-preview">
                <img
                  src={spriteSrc(nextElite === 1 ? ICON_SPRITES.elite1 : ICON_SPRITES.elite2)}
                  alt={`E${nextElite}`}
                  className="px-img-28"
                />
                <div className="promo-preview-txt">
                  <div className="promo-target-title">
                    晋升至 <strong>精英化 {nextElite === 1 ? '一阶 (E1)' : '二阶 (E2)'}</strong>
                  </div>
                  <div className="promo-mult-delta mono">
                    产量 <span className="txt-gold">{ELITE_MULT_INFO[nextElite].yieldMult}</span> ·
                    装备槽{' '}
                    <span className="txt-cyan">
                      {ELITE_MULT_INFO[bee.elite].equipSlots} → {ELITE_MULT_INFO[nextElite].equipSlots}
                    </span>
                  </div>
                </div>
              </div>

              <div className="promo-cost-row">
                <span className="promo-cost-lbl">晋升消耗</span>
                <CostPills cost={promoCost} currencies={snapshot.currencies} compact />
              </div>

              {!promoTechUnlocked ? (
                <button
                  className="prts-btn prts-btn--locked prts-btn--full"
                  onClick={() => onNavigateTab('tech')}
                >
                  🔒 需先在协议研发解锁「精英化{nextElite === 1 ? '一阶' : '二阶'}授权」→
                </button>
              ) : (
                <button
                  className={`prts-btn ${
                    nextElite === 2 ? 'prts-btn--gold' : 'prts-btn--cyan'
                  } prts-btn--full`}
                  disabled={!promoAffordable}
                  onClick={() =>
                    onDispatch(
                      { type: 'EVOLVE_BEE', beeId: bee.id },
                      `${aveMember ? aveMember.name : meta.name} 已完成精英化 ${
                        nextElite === 1 ? '一阶' : '二阶'
                      } 晋升！`,
                    )
                  }
                >
                  {promoAffordable
                    ? `✦ 确认晋升精英化 ${nextElite === 1 ? '一阶' : '二阶'}`
                    : '资源不足，暂无法晋升'}
                </button>
              )}
            </>
          ) : (
            <div className="promo-max-banner">
              <img src={spriteSrc(ICON_SPRITES.elite2)} alt="E2 MAX" className="px-img-24" />
              <div>
                <div className="promo-max-title">MAX · 精英化二阶已达成（3 装备槽全开）</div>
                <div className="promo-max-sub">该蜜蜂干员已发挥全部巅峰潜能！</div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Management Actions */}
        <div className="op-footer-actions">
          {bee.hiveId ? (
            <>
              <button
                className={`prts-btn ${swapMode ? 'prts-btn--cyan' : 'prts-btn--ghost'}`}
                onClick={onToggleSwapMode}
                title="开启后点击棋盘任意另一格即可交换站位"
              >
                {swapMode ? '✓ 点目标格换位' : '⇄ 交换格位'}
              </button>
              <button
                className="prts-btn prts-btn--ghost"
                onClick={() =>
                  onDispatch({ type: 'UNASSIGN_BEE', beeId: bee.id }, `${meta.name} 已调回待命蜂仓`)
                }
              >
                撤回待命仓
              </button>
            </>
          ) : (
            <button
              className="prts-btn prts-btn--cyan prts-btn--full"
              onClick={() => onQuickDeployBenchBee(bee.id)}
            >
              ↑ 一键部署至当前蜂箱空位
            </button>
          )}

          {!confirmRetire ? (
            <button
              className="prts-btn prts-btn--danger-ghost prts-btn--full"
              disabled={!canRetire}
              title={
                canRetire
                  ? `遣返将返还 50% 招募蜂蜜 (+${formatExactCost(retireRefund)})，已穿戴装备自动退回仓库`
                  : '至少需保留 1 只蜜蜂维持蜂群运转'
              }
              onClick={() => setConfirmRetire(true)}
            >
              退役遣返（返还 ~{formatExactCost(retireRefund)} 蜂蜜）
            </button>
          ) : (
            <div className="retire-confirm-bar">
              <button
                className="prts-btn prts-btn--danger"
                onClick={() => {
                  onDispatch({ type: 'DISMISS_BEE', beeId: bee.id }, `${meta.name} 已退役遣返`);
                  setConfirmRetire(false);
                }}
              >
                确认遣返！
              </button>
              <button
                className="prts-btn prts-btn--ghost"
                onClick={() => setConfirmRetire(false)}
              >
                取消
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
