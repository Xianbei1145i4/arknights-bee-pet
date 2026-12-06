import React, { useMemo, useState } from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import type { PanelTabId } from '../../shared/ipc';
import {
  HIVE_SLOTS,
  MAX_HIVES,
  type BeeType,
  type CoreCovenantId,
  type GameAction,
  type GameSnapshot,
  type HiveType,
} from '../../shared/types';
import {
  BEE_ORDER,
  beeSpriteId,
  canAfford,
  countAvailableTechs,
  factionSpriteSrc,
  formatExactCost,
  formatPercent,
  hasTech,
  HIVE_ORDER,
  HIVE_SHORT_TAG,
  spriteSrc,
} from '../utils/format';
import { CostPills } from '../components/CostPills';
import { PixelSprite } from '../components/PixelSprite';

export interface ShopViewProps {
  snapshot: GameSnapshot;
  onDispatch: (action: GameAction, successMsg?: string) => void;
  onNavigateTab: (tab: PanelTabId) => void;
}

export function ShopView({
  snapshot,
  onDispatch,
  onNavigateTab,
}: ShopViewProps): React.ReactElement {
  const [targetHiveChoice, setTargetHiveChoice] = useState<string>('auto');

  const effectiveTargetHiveId = useMemo(() => {
    if (targetHiveChoice === 'auto') {
      return snapshot.selectedHiveId ?? snapshot.hives[0]?.id;
    }
    return snapshot.hives.some((h) => h.id === targetHiveChoice)
      ? targetHiveChoice
      : snapshot.hives[0]?.id;
  }, [targetHiveChoice, snapshot.selectedHiveId, snapshot.hives]);

  // Lookup faction counts in the selected target hive so Draft cards show live synergy completion!
  const targetHiveFactionCounts = useMemo(() => {
    const counts: Partial<Record<CoreCovenantId, number>> = {};
    if (!effectiveTargetHiveId) return counts;
    const hComp = snapshot.computedHives[effectiveTargetHiveId];
    if (!hComp) return counts;
    for (const c of hComp.activeCoreCovenants ?? []) {
      counts[c.id] = c.count;
    }
    return counts;
  }, [effectiveTargetHiveId, snapshot.computedHives]);

  const availTechs = countAvailableTechs(snapshot);
  const canBuyPointHoney = snapshot.currencies.honey >= snapshot.pricing.skillPointHoneyCost;
  const canBuyPointIce =
    snapshot.pricing.skillPointIceUnlocked &&
    snapshot.currencies.iceHoney >= snapshot.pricing.skillPointIceCost;

  const hiveSlotsFull = snapshot.hives.length >= snapshot.hiveCap;
  const atHardCap = snapshot.hives.length >= MAX_HIVES;
  const warmerTechUnlocked = hasTech(snapshot, 'unlock_warmer');
  const canAffordWarmer = canAfford(snapshot.currencies, snapshot.pricing.warmerCost);

  const unlockedTechCount = snapshot.unlockedTech.length;
  const totalTechCount = snapshot.catalog.techNodes.length;

  const hasFreeRefresh = snapshot.freeRefreshes > 0;
  const canRefresh =
    hasFreeRefresh || snapshot.currencies.honey >= snapshot.pricing.draftRefreshCostHoney;
  const draftExpanded = snapshot.pricing.draftSlotCount >= 4 || hasTech(snapshot, 'draft_expansion');

  const unlockedDirectBees = BEE_ORDER.filter((t) =>
    hasTech(snapshot, snapshot.catalog.bees[t].unlockTech),
  );

  return (
    <div className="scroll-view shop-view">
      {/* SECTION 1: HERO SKILL POINTS PROCUREMENT */}
      <section className="shop-section shop-points-hero">
        <div className="section-head">
          <div>
            <div className="pane-kicker mono">PROCUREMENT // SKILL POINTS EXCHANGE</div>
            <h2 className="section-title">研发点数采购区</h2>
          </div>
          <div className="section-head-right">
            <div className="points-balance-pill">
              <img src={spriteSrc(ICON_SPRITES.skillPoints)} alt="点数" className="px-img-20" />
              <span>当前持有研发点</span>
              <strong className="mono txt-cyan">{snapshot.currencies.skillPoints}</strong>
            </div>
            <button
              className={`prts-btn ${availTechs > 0 ? 'prts-btn--gold' : 'prts-btn--cyan'}`}
              onClick={() => onNavigateTab('tech')}
            >
              前往协议研发加点{' '}
              {availTechs > 0
                ? `(${availTechs} 项可解锁)`
                : `(${unlockedTechCount}/${totalTechCount})`}{' '}
              →
            </button>
          </div>
        </div>

        <div className="points-cards-grid">
          <div className="point-exchange-card is-honey chamfer-md">
            <div className="pec-left">
              <div className="pec-icon-box">
                <img src={spriteSrc(ICON_SPRITES.skillPoints)} alt="研发点数" className="px-img-40" />
              </div>
              <div className="pec-info">
                <div className="pec-title">
                  研发点数 +1 <span className="pec-tag is-gold">常规蜂蜜渠道</span>
                </div>
                <p className="pec-desc">
                  消耗蜂蜜向罗德岛工程部采购协议研发点数，用于解锁新职业蜜蜂、精英化、装备工坊与 Ave Mujica 联动协议。
                </p>
                <div className="pec-meta mono">
                  已通过蜂蜜购入：{snapshot.stats.skillPointsBoughtHoney} 点 · 阶梯递增定价
                </div>
              </div>
            </div>
            <div className="pec-right">
              <CostPills
                cost={{ honey: snapshot.pricing.skillPointHoneyCost }}
                currencies={snapshot.currencies}
              />
              <button
                className="prts-btn prts-btn--gold"
                disabled={!canBuyPointHoney}
                onClick={() =>
                  onDispatch(
                    { type: 'BUY_SKILL_POINT', currency: 'honey' },
                    '采购成功！研发点数 +1，可前往协议研发加点',
                  )
                }
              >
                {canBuyPointHoney ? '购买 +1 研发点' : '蜂蜜不足'}
              </button>
            </div>
          </div>

          <div
            className={`point-exchange-card is-ice chamfer-md ${
              !snapshot.pricing.skillPointIceUnlocked ? 'is-locked' : ''
            }`}
          >
            <div className="pec-left">
              <div className="pec-icon-box is-ice">
                <img src={spriteSrc(ICON_SPRITES.iceHoney)} alt="冰蜂蜜兑换" className="px-img-40" />
              </div>
              <div className="pec-info">
                <div className="pec-title">
                  研发点数 +1 <span className="pec-tag is-ice">谢拉格冰蜜特供</span>
                </div>
                <p className="pec-desc">
                  使用谢拉格冰蜂巢产出的稀缺冰蜂蜜走独立计价通道快速换取研发点数，中后期点满 18 项协议的强力捷径！
                </p>
                <div className="pec-meta mono">
                  {snapshot.pricing.skillPointIceUnlocked
                    ? `已通过冰蜂蜜兑换：${snapshot.stats.skillPointsBoughtIce} 点 · 独立递增曲线`
                    : '锁定中 · 需先在协议研发解锁「谢拉格冰蜂巢蓝图」'}
                </div>
              </div>
            </div>
            <div className="pec-right">
              {snapshot.pricing.skillPointIceUnlocked ? (
                <>
                  <CostPills
                    cost={{ iceHoney: snapshot.pricing.skillPointIceCost }}
                    currencies={snapshot.currencies}
                  />
                  <button
                    className="prts-btn prts-btn--ice"
                    disabled={!canBuyPointIce}
                    onClick={() =>
                      onDispatch(
                        { type: 'BUY_SKILL_POINT', currency: 'iceHoney' },
                        '谢拉格特供兑换成功！研发点数 +1',
                      )
                    }
                  >
                    {canBuyPointIce ? '冰蜜兑换 +1 点' : '冰蜂蜜不足'}
                  </button>
                </>
              ) : (
                <button
                  className="prts-btn prts-btn--locked"
                  onClick={() => onNavigateTab('tech')}
                >
                  🔒 前往解锁冰蜂巢 →
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: v2.0 STRONGHOLD DRAFT RECRUITMENT (卫戍干员刷牌区 3->4 选 1) */}
      <section className="shop-section shop-draft-section">
        <div className="section-head">
          <div>
            <div className="pane-kicker mono">
              STRONGHOLD DRAFT // {snapshot.pricing.draftSlotCount}-SLOT COVENANT RECRUITMENT
            </div>
            <h2 className="section-title">
              卫戍干员刷牌征召（带核心阵营 &amp; 次级特质）
            </h2>
          </div>

          <div className="draft-toolbar">
            <div className="recruit-target-bar">
              <label htmlFor="recruit-hive-select" className="recruit-target-lbl">
                派驻目标：
              </label>
              <select
                id="recruit-hive-select"
                className="prts-select"
                value={targetHiveChoice}
                onChange={(e) => setTargetHiveChoice(e.target.value)}
              >
                <option value="auto">当前选中蜂箱（满员进待命仓）</option>
                {snapshot.hives.map((h) => {
                  const occ = snapshot.computedHives[h.id]?.beeCount ?? 0;
                  return (
                    <option key={h.id} value={h.id}>
                      {h.name} ({occ}/{HIVE_SLOTS})
                    </option>
                  );
                })}
              </select>
            </div>

            <button
              className={`prts-btn ${snapshot.draftLocked ? 'prts-btn--gold' : 'prts-btn--ghost'} prts-btn--sm`}
              onClick={() =>
                onDispatch(
                  { type: 'TOGGLE_LOCK_DRAFT' },
                  snapshot.draftLocked ? '已解锁刷牌池' : '已锁定当前刷牌池',
                )
              }
              title="锁定后当前候选项不会被自动覆盖"
            >
              {snapshot.draftLocked ? '🔒 牌池已锁定' : '🔓 锁定牌池'}
            </button>

            <button
              className={`prts-btn ${hasFreeRefresh ? 'prts-btn--cyan' : 'prts-btn--gold'} prts-btn--sm`}
              disabled={!canRefresh}
              onClick={() => onDispatch({ type: 'REFRESH_DRAFT' }, '卫戍征召牌池已刷新！')}
            >
              {hasFreeRefresh
                ? `↻ 免费刷新 (剩 ${snapshot.freeRefreshes} 次)`
                : `↻ 刷新牌池 (${formatExactCost(snapshot.pricing.draftRefreshCostHoney)} 蜂蜜)`}
            </button>
          </div>
        </div>

        {/* Helpful unlock status pills for Draft */}
        <div className="draft-meta-bar">
          <span className="draft-meta-note">
            每次征召随机携带 <strong>7 大核心盟约</strong>与 <strong>13 种次级特质</strong>；每 60 秒自动补充 1 次免费刷新！
          </span>
          <div className="draft-meta-links">
            {!draftExpanded && (
              <button
                className="draft-hint-link"
                onClick={() => onNavigateTab('tech')}
              >
                🔒 解锁「卫戍补给扩编」扩容至 4 选 1 →
              </button>
            )}
            {!snapshot.pricing.aveMujicaUnlocked && (
              <button
                className="draft-hint-link is-gothic"
                onClick={() => onNavigateTab('tech')}
              >
                ♫ 解锁「颂乐人偶联动协议」招募 Ave Mujica 五人组 →
              </button>
            )}
            <button
              className="draft-hint-link is-gold"
              onClick={() => onNavigateTab('armory')}
            >
              ✦ 前往装备工坊开 3 选 1 补给箱 →
            </button>
          </div>
        </div>

        {/* Draft Offer Cards */}
        <div className={`draft-offers-grid slots-${snapshot.draftOffers.length}`}>
          {snapshot.draftOffers.map((offer) => {
            const beeMeta = snapshot.catalog.bees[offer.beeType];
            const fMeta = snapshot.catalog.factions?.[offer.faction];
            const subMeta = offer.subTrait
              ? snapshot.catalog.subCovenants?.[offer.subTrait]
              : null;
            const aveMember = offer.aveMujicaMember
              ? snapshot.catalog.aveMujicaMembers?.[offer.aveMujicaMember]
              : null;
            const isAve = offer.faction === 'avemujica' || Boolean(aveMember);
            const affordable = snapshot.currencies.honey >= offer.costHoney;
            const hiveHasFaction = targetHiveFactionCounts[offer.faction] ?? 0;
            const nextThresh =
              fMeta && hiveHasFaction < fMeta.thresholds[0]
                ? fMeta.thresholds[0]
                : fMeta?.thresholds[1] ?? 3;
            const accent = aveMember?.accentColor ?? fMeta?.accentColor ?? beeMeta.accentColor;

            return (
              <div
                key={offer.id}
                className={`draft-card ${isAve ? 'is-avemujica' : ''} ${
                  offer.purchased ? 'is-purchased' : ''
                }`}
                style={{ '--card-accent': accent } as React.CSSProperties}
              >
                <div className="dc-head">
                  <div className="dc-sprite-box">
                    <PixelSprite
                      spriteId={beeSpriteId(
                        {
                          type: offer.beeType,
                          faction: offer.faction,
                          aveMujicaMember: offer.aveMujicaMember,
                        },
                        false,
                      )}
                      flapSpriteId={beeSpriteId(
                        {
                          type: offer.beeType,
                          faction: offer.faction,
                          aveMujicaMember: offer.aveMujicaMember,
                        },
                        true,
                      )}
                      alt={offer.title}
                      size={48}
                      animateOnHover
                    />
                  </div>
                  <div className="dc-title-wrap">
                    <div className="dc-title">{offer.title}</div>
                    <div className="dc-sub-row">
                      <span className="dc-archetype">{beeMeta.name}</span>
                      {aveMember && <span className="dc-ave-stage">{aveMember.stageName}</span>}
                    </div>
                  </div>
                </div>

                {/* Covenant & Sub-Trait Badges */}
                <div className="dc-badges">
                  <span
                    className="dc-faction-badge"
                    style={{ borderColor: accent, color: accent }}
                    title={fMeta?.description}
                  >
                    <img
                      src={factionSpriteSrc(offer.faction)}
                      alt={fMeta?.name ?? offer.faction}
                      className="px-img-14"
                    />
                    <span>{fMeta?.name ?? offer.faction}</span>
                    {offer.faction !== 'rhodes' && (
                      <small className="mono dc-hive-match">
                        (箱内 {hiveHasFaction}/{nextThresh})
                      </small>
                    )}
                  </span>

                  {subMeta && (
                    <span
                      className="dc-sub-badge"
                      style={{ borderColor: subMeta.accentColor, color: subMeta.accentColor }}
                      title={subMeta.description}
                    >
                      ◆ {subMeta.name}
                    </span>
                  )}
                </div>

                <div className="dc-desc">
                  {aveMember ? (
                    <span className="dc-ave-quote">「{aveMember.quote}」</span>
                  ) : subMeta ? (
                    <span>{subMeta.description}</span>
                  ) : (
                    <span>{beeMeta.description}</span>
                  )}
                </div>

                <div className="sbc-stats mono">
                  <span>周期 {beeMeta.baseCycleSec.toFixed(1)}s</span>
                  <span>花蜜 {beeMeta.baseNectar}</span>
                  <span>花粉 {beeMeta.basePollen}</span>
                  <span>暴击 {formatPercent(beeMeta.baseCritChance)}</span>
                </div>

                <div className="dc-foot">
                  {offer.purchased ? (
                    <span className="dc-bought-pill">✓ 已征召入队</span>
                  ) : (
                    <>
                      <CostPills
                        cost={{ honey: offer.costHoney }}
                        currencies={snapshot.currencies}
                        compact
                      />
                      <button
                        className={`prts-btn ${isAve ? 'prts-btn--gothic' : 'prts-btn--gold'} prts-btn--sm`}
                        disabled={!affordable}
                        onClick={() =>
                          onDispatch(
                            {
                              type: 'BUY_DRAFT_BEE',
                              offerId: offer.id,
                              targetHiveId: effectiveTargetHiveId,
                            },
                            `已征召「${offer.title}」入队！`,
                          )
                        }
                      >
                        {affordable ? '征召上场' : '蜂蜜不足'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Compact Fallback Direct Recruit Strip (保底直购基础工蜂及已解锁常规职业) */}
        <div className="direct-recruit-strip">
          <div className="drs-label">
            <strong>保底常规直购</strong>
            <span>（标准罗德岛编制，随时补充人手防卡手）</span>
          </div>
          <div className="drs-buttons">
            {unlockedDirectBees.map((bType: BeeType) => {
              const bMeta = snapshot.catalog.bees[bType];
              const price = snapshot.pricing.beeCosts[bType];
              const affordable = snapshot.currencies.honey >= price;
              return (
                <button
                  key={bType}
                  className="drs-btn"
                  disabled={!affordable}
                  onClick={() =>
                    onDispatch(
                      {
                        type: 'RECRUIT_BEE',
                        beeType: bType,
                        targetHiveId: effectiveTargetHiveId,
                      },
                      `已直购 1 只 ${bMeta.name}`,
                    )
                  }
                  title={`直接招募罗德岛标准 ${bMeta.name}（${formatExactCost(price)} 蜂蜜）`}
                >
                  <PixelSprite spriteId={bMeta.spriteId} alt={bMeta.name} size={20} />
                  <span>{bMeta.name}</span>
                  <span className="mono txt-gold">{formatExactCost(price)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 3: HIVE CONSTRUCTION, CONVERSION & ORIGINIUM WARMER */}
      <section className="shop-section">
        <div className="section-head">
          <div>
            <div className="pane-kicker mono">INFRASTRUCTURE // HIVE FABRICATION</div>
            <h2 className="section-title">蜂箱建设、改型与暖炉基建</h2>
          </div>
          <div className="section-head-right">
            <span className="cap-badge mono">
              当前蜂箱：{snapshot.hives.length} / {snapshot.hiveCap}（满编上限 {MAX_HIVES}）
            </span>
            {hiveSlotsFull && !atHardCap && (
              <button
                className="prts-btn prts-btn--cyan prts-btn--sm"
                onClick={() => onNavigateTab('tech')}
              >
                前往扩充蜂箱上限 →
              </button>
            )}
          </div>
        </div>

        <div className="shop-hives-grid">
          {HIVE_ORDER.map((hiveType) => {
            const meta = snapshot.catalog.hives[hiveType];
            const unlocked = hasTech(snapshot, meta.unlockTech);
            const cost = snapshot.pricing.hiveCosts[hiveType];
            const affordable = canAfford(snapshot.currencies, cost);
            const unlockNode = meta.unlockTech
              ? snapshot.catalog.techNodes.find((n) => n.id === meta.unlockTech)
              : null;

            return (
              <div
                key={hiveType}
                className={`shop-hive-card hive-card--${hiveType} ${!unlocked ? 'is-locked' : ''}`}
                style={{ '--card-accent': meta.accentColor } as React.CSSProperties}
              >
                <div className="shc-head">
                  <PixelSprite spriteId={meta.spriteId} alt={meta.name} size={46} />
                  <div>
                    <div className="shc-name">{meta.name}</div>
                    <div className="shc-mults mono">
                      <span>蜂蜜 {meta.honeyMult.toFixed(2)}×</span>
                      <span>花粉 {meta.pollenMult.toFixed(2)}×</span>
                      {meta.iceHoneyRatio > 0 && (
                        <span className="txt-ice">冰蜜 {formatPercent(meta.iceHoneyRatio)}</span>
                      )}
                    </div>
                  </div>
                </div>
                <p className="shc-desc">{meta.description}</p>
                <div className="shc-foot">
                  {!unlocked ? (
                    <button
                      className="prts-btn prts-btn--locked prts-btn--full prts-btn--sm"
                      onClick={() => onNavigateTab('tech')}
                    >
                      🔒 需研发：{unlockNode?.name ?? meta.unlockTech} →
                    </button>
                  ) : atHardCap ? (
                    <span className="shc-max-note">已达 9 座蜂箱满编上限</span>
                  ) : hiveSlotsFull ? (
                    <button
                      className="prts-btn prts-btn--locked prts-btn--full prts-btn--sm"
                      onClick={() => onNavigateTab('tech')}
                    >
                      已满 {snapshot.hiveCap} 座 · 去扩充上限 →
                    </button>
                  ) : (
                    <>
                      <CostPills cost={cost} currencies={snapshot.currencies} compact />
                      <button
                        className="prts-btn prts-btn--gold prts-btn--sm"
                        disabled={!affordable}
                        onClick={() =>
                          onDispatch(
                            { type: 'BUILD_HIVE', hiveType },
                            `已建造 ${meta.name} 并部署至桌面！`,
                          )
                        }
                      >
                        建造新蜂箱
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Existing Hives Retrofit */}
        <div className="retrofit-panel">
          <div className="retrofit-head">
            <span className="retrofit-title">已建成蜂箱 · 改型升级与源石暖炉加装</span>
            <span className="retrofit-sub">
              改型按目标阶梯价 65% 计费，箱内全部 12 格蜜蜂自动保留无损转移
            </span>
          </div>

          <div className="retrofit-list">
            {snapshot.hives.map((hive, idx) => {
              const hMeta = snapshot.catalog.hives[hive.type];
              const hStats = snapshot.computedHives[hive.id];
              const otherTypes = HIVE_ORDER.filter((t) => t !== hive.type);

              return (
                <div key={hive.id} className="retrofit-row">
                  <div className="retrofit-hive-info">
                    <span className="mono retrofit-idx">0{idx + 1}</span>
                    <PixelSprite spriteId={hMeta.spriteId} alt={hive.name} size={30} />
                    <div>
                      <div className="retrofit-hive-name">
                        {hive.name}
                        <span className={`hive-type-tag is-${hive.type}`}>
                          {HIVE_SHORT_TAG[hive.type]}
                        </span>
                      </div>
                      <div className="retrofit-hive-occ mono">
                        在岗 {hStats?.beeCount ?? 0}/{HIVE_SLOTS} 蜂
                      </div>
                    </div>
                  </div>

                  <div className="retrofit-actions">
                    {hive.type === 'ice' && (
                      <div className="retrofit-warmer-slot">
                        {hive.hasWarmer ? (
                          <span className="warmer-installed-pill">
                            <img
                              src={spriteSrc(ICON_SPRITES.heater)}
                              alt="暖炉"
                              className="px-img-16"
                            />
                            源石暖炉已加装
                          </span>
                        ) : warmerTechUnlocked ? (
                          <button
                            className="prts-btn prts-btn--warm prts-btn--xs"
                            disabled={!canAffordWarmer}
                            onClick={() =>
                              onDispatch(
                                { type: 'BUY_WARMER', hiveId: hive.id },
                                `${hive.name} 已加装源石暖炉！`,
                              )
                            }
                          >
                            <img
                              src={spriteSrc(ICON_SPRITES.heater)}
                              alt="暖炉"
                              className="px-img-14"
                            />
                            加装暖炉 ({formatExactCost(snapshot.pricing.warmerCost.honey ?? 0)}蜜 +{' '}
                            {formatExactCost(snapshot.pricing.warmerCost.iceHoney ?? 0)}冰)
                          </button>
                        ) : (
                          <button
                            className="prts-btn prts-btn--locked prts-btn--xs"
                            onClick={() => onNavigateTab('tech')}
                          >
                            🔒 解锁暖炉工艺
                          </button>
                        )}
                      </div>
                    )}

                    {otherTypes.map((targetType: HiveType) => {
                      const tMeta = snapshot.catalog.hives[targetType];
                      const tUnlocked = hasTech(snapshot, tMeta.unlockTech);
                      const convCost = snapshot.pricing.convertHiveCosts[targetType];
                      const convOk = canAfford(snapshot.currencies, convCost);

                      if (!tUnlocked) {
                        return (
                          <button
                            key={targetType}
                            className="prts-btn prts-btn--locked prts-btn--xs"
                            onClick={() => onNavigateTab('tech')}
                            title={`需先解锁${tMeta.name}`}
                          >
                            🔒 转为{HIVE_SHORT_TAG[targetType]}
                          </button>
                        );
                      }

                      return (
                        <button
                          key={targetType}
                          className="prts-btn prts-btn--ghost prts-btn--xs retrofit-conv-btn"
                          disabled={!convOk}
                          onClick={() =>
                            onDispatch(
                              { type: 'CONVERT_HIVE', hiveId: hive.id, targetType },
                              `${hive.name} 已改型为 ${tMeta.name}！`,
                            )
                          }
                        >
                          <span>转为{HIVE_SHORT_TAG[targetType]}</span>
                          <CostPills cost={convCost} currencies={snapshot.currencies} compact />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
