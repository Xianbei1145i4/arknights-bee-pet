import React, { useMemo, useState } from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import type { PanelTabId } from '../../shared/ipc';
import {
  HIVE_SLOTS,
  MAX_HIVES,
  type BeeType,
  type GameAction,
  type GameSnapshot,
  type HiveType,
} from '../../shared/types';
import {
  BEE_ORDER,
  canAfford,
  countAvailableTechs,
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

  const beeCountByType = useMemo(() => {
    const map: Record<BeeType, number> = {
      worker: 0,
      swift: 0,
      steadfast: 0,
      assist: 0,
      precision: 0,
    };
    for (const bee of snapshot.bees) {
      map[bee.type] += 1;
    }
    return map;
  }, [snapshot.bees]);

  const effectiveTargetHiveId = useMemo(() => {
    if (targetHiveChoice === 'auto') {
      return snapshot.selectedHiveId ?? snapshot.hives[0]?.id;
    }
    return snapshot.hives.some((h) => h.id === targetHiveChoice)
      ? targetHiveChoice
      : snapshot.hives[0]?.id;
  }, [targetHiveChoice, snapshot.selectedHiveId, snapshot.hives]);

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
              前往协议研发加点 {availTechs > 0 ? `(${availTechs} 项可解锁)` : `(${unlockedTechCount}/${totalTechCount})`} →
            </button>
          </div>
        </div>

        <div className="points-cards-grid">
          {/* Honey Skill Point Card */}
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
                  消耗蜂蜜向罗德岛工程部采购协议研发点数，用于解锁新职业蜜蜂、精英化晋升、特殊蜂箱与蜂箱扩编。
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

          {/* Ice Honey Skill Point Card */}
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
                  使用谢拉格冰蜂巢产出的稀缺冰蜂蜜走独立计价通道快速换取研发点数，中后期点满科技树的强力捷径！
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

      {/* SECTION 2: BEE OPERATOR RECRUITMENT */}
      <section className="shop-section">
        <div className="section-head">
          <div>
            <div className="pane-kicker mono">HR RECRUITMENT // GUARDIAN SWARM</div>
            <h2 className="section-title">蜜蜂干员招募区</h2>
          </div>

          <div className="recruit-target-bar">
            <label htmlFor="recruit-hive-select" className="recruit-target-lbl">
              招募优先派驻：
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
        </div>

        <div className="shop-bees-grid">
          {BEE_ORDER.map((beeType) => {
            const meta = snapshot.catalog.bees[beeType];
            const unlocked = hasTech(snapshot, meta.unlockTech);
            const price = snapshot.pricing.beeCosts[beeType];
            const affordable = snapshot.currencies.honey >= price;
            const owned = beeCountByType[beeType];
            const unlockNode = meta.unlockTech
              ? snapshot.catalog.techNodes.find((n) => n.id === meta.unlockTech)
              : null;

            return (
              <div
                key={beeType}
                className={`shop-bee-card ${!unlocked ? 'is-locked' : ''}`}
                style={{ '--card-accent': meta.accentColor } as React.CSSProperties}
              >
                <div className="sbc-top">
                  <div className="sbc-sprite-box">
                    <PixelSprite
                      spriteId={meta.spriteId}
                      flapSpriteId={meta.flapSpriteId}
                      alt={meta.name}
                      size={46}
                      animateOnHover
                    />
                  </div>
                  <div className="sbc-head-info">
                    <div className="sbc-title-row">
                      <span className="sbc-name">{meta.name}</span>
                      <span className="sbc-owned mono">已拥有 {owned}</span>
                    </div>
                    <div className="sbc-tags">
                      <span
                        className="pact-badge"
                        style={{ borderColor: meta.accentColor, color: meta.accentColor }}
                      >
                        {meta.pact}
                      </span>
                      <span className="sbc-code">{meta.codename}</span>
                    </div>
                  </div>
                </div>

                <p className="sbc-desc">{meta.description}</p>

                <div className="sbc-stats mono">
                  <span>周期 {meta.baseCycleSec.toFixed(1)}s</span>
                  <span>花蜜 {meta.baseNectar}</span>
                  <span>花粉 {meta.basePollen}</span>
                  <span>暴击 {formatPercent(meta.baseCritChance)}</span>
                </div>

                <div className="sbc-trait">
                  <span className="sbc-trait-tag">E0</span>
                  <span>{meta.traitSummary[0]}</span>
                </div>

                <div className="sbc-foot">
                  {unlocked ? (
                    <>
                      <CostPills
                        cost={{ honey: price }}
                        currencies={snapshot.currencies}
                        compact
                      />
                      <button
                        className="prts-btn prts-btn--gold prts-btn--sm"
                        disabled={!affordable}
                        onClick={() =>
                          onDispatch(
                            {
                              type: 'RECRUIT_BEE',
                              beeType,
                              targetHiveId: effectiveTargetHiveId,
                            },
                            `成功招募 ${meta.name}！`,
                          )
                        }
                      >
                        {affordable ? '招募上场' : '蜂蜜不足'}
                      </button>
                    </>
                  ) : (
                    <button
                      className="prts-btn prts-btn--locked prts-btn--full prts-btn--sm"
                      onClick={() => onNavigateTab('tech')}
                    >
                      🔒 需研发：{unlockNode?.name ?? meta.unlockTech} →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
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

        {/* Build New Hives */}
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

        {/* Existing Hives Retrofit (Convert Type & Install Warmer) */}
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
                    {/* Ice Hive Originium Warmer Install */}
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

                    {/* Convert Buttons */}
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
