import React, { useMemo } from 'react';
import {
  MAX_FLOWERS,
  type FlowerType,
  type GameAction,
  type GameSnapshot,
} from '../../shared/types';
import {
  canAfford,
  FLOWER_AFFINITY_HINT,
  FLOWER_ORDER,
  formatPercent,
} from '../utils/format';
import { CostPills } from '../components/CostPills';
import { PixelSprite } from '../components/PixelSprite';

export interface FlowersViewProps {
  snapshot: GameSnapshot;
  onDispatch: (action: GameAction, successMsg?: string) => void;
}

export function FlowersView({ snapshot, onDispatch }: FlowersViewProps): React.ReactElement {
  const flowerCountByType = useMemo(() => {
    const counts: Record<FlowerType, number> = {
      gold: 0,
      sun: 0,
      clover: 0,
      frost: 0,
      osmanthus: 0,
    };
    for (const f of snapshot.flowers) {
      counts[f.type] += 1;
    }
    return counts;
  }, [snapshot.flowers]);

  const gardenFull = snapshot.flowers.length >= snapshot.maxFlowers;
  const abundancePct = Math.round(snapshot.floralAbundanceBonus * 100);
  const maxAbundancePct = (MAX_FLOWERS - 1) * 5; // 55%

  return (
    <div className="scroll-view flowers-view">
      {/* Eco-Bloom Synergy Banner */}
      <section className="eco-banner chamfer-md">
        <div className="eco-banner-left">
          <div className="pane-kicker mono">TERRA BOTANY // DESKTOP GREENHOUSE</div>
          <h2 className="section-title">生态花圃 · 桌面绽放系统</h2>
          <p className="eco-sub">
            每株花卉均会真实绽放在 Windows 桌面上（未锁定布局时可长按自由拖拽）。蜜蜂按职业亲和权重飞往心仪花朵采蜜！
          </p>
        </div>

        <div className="eco-banner-metrics">
          <div className="eco-metric-card">
            <span className="eco-metric-lbl">生态繁茂度全局加成</span>
            <div className="eco-metric-val mono txt-cyan">+{abundancePct}%</div>
            <div className="eco-metric-note">
              每多 1 株花卉 +5% 全场花蜜与花粉（满 12 株 +{maxAbundancePct}%）
            </div>
          </div>

          <div className="eco-metric-card">
            <span className="eco-metric-lbl">桌面种植规模</span>
            <div className="eco-metric-val mono txt-gold">
              {snapshot.flowers.length} / {snapshot.maxFlowers}
            </div>
            <div className="eco-progress-track">
              <div
                className="eco-progress-fill"
                style={{
                  width: `${Math.min(100, (snapshot.flowers.length / snapshot.maxFlowers) * 100)}%`,
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Planted Flowers Grid (12 Slots) */}
      <section className="shop-section">
        <div className="section-head">
          <div>
            <div className="pane-kicker mono">DEPLOYED FLORA // ACTIVE SLOTS</div>
            <h3 className="section-title">已种植桌面花卉（{snapshot.flowers.length} / {snapshot.maxFlowers}）</h3>
          </div>
          <span className="garden-hint">提示：需至少保留 1 株花卉供蜂群起飞采蜜</span>
        </div>

        <div className="planted-grid">
          {Array.from({ length: snapshot.maxFlowers }).map((_, idx) => {
            const flower = snapshot.flowers[idx] ?? null;
            if (!flower) {
              return (
                <div key={`empty-f-${idx}`} className="planted-slot is-empty">
                  <span className="planted-idx mono">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="planted-empty-dot">◇</span>
                  <span className="planted-empty-txt">空闲花圃位</span>
                </div>
              );
            }

            const meta = snapshot.catalog.flowers[flower.type];
            const canRemove = snapshot.flowers.length > 1;

            return (
              <div
                key={flower.id}
                className="planted-slot is-occupied"
                style={{ '--flower-accent': meta.accentColor } as React.CSSProperties}
              >
                <div className="planted-top">
                  <span className="planted-idx mono">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <button
                    className="planted-uproot-btn"
                    disabled={!canRemove}
                    title={canRemove ? '移除该株花卉以腾出位置换种' : '至少需保留 1 株花卉'}
                    onClick={() =>
                      onDispatch(
                        { type: 'REMOVE_FLOWER', flowerId: flower.id },
                        `已移除 1 株 ${meta.name}`,
                      )
                    }
                  >
                    移除
                  </button>
                </div>

                <div className="planted-sprite">
                  <PixelSprite spriteId={meta.spriteId} alt={meta.name} size={36} />
                </div>

                <div className="planted-name">{meta.name}</div>
                <div className="planted-pos mono">
                  桌面 ({Math.round(flower.pos.x * 100)}%, {Math.round(flower.pos.y * 100)}%)
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5 Terra Flower Catalog Cards */}
      <section className="shop-section">
        <div className="section-head">
          <div>
            <div className="pane-kicker mono">TERRA FLORA CATALOG // PLANTING</div>
            <h3 className="section-title">泰拉生态花卉引种目录</h3>
          </div>
        </div>

        <div className="flower-catalog-grid">
          {FLOWER_ORDER.map((flowerType) => {
            const meta = snapshot.catalog.flowers[flowerType];
            const cost = snapshot.pricing.flowerCosts[flowerType];
            const affordable = canAfford(snapshot.currencies, cost);
            const count = flowerCountByType[flowerType];

            return (
              <div
                key={flowerType}
                className="flower-card"
                style={{ '--flower-accent': meta.accentColor } as React.CSSProperties}
              >
                <div className="fc-top">
                  <div className="fc-sprite-box">
                    <PixelSprite spriteId={meta.spriteId} alt={meta.name} size={46} />
                  </div>
                  <div className="fc-head-info">
                    <div className="fc-title-row">
                      <span className="fc-name">{meta.name}</span>
                      <span className="fc-count mono">已种 {count}</span>
                    </div>
                    <span className="fc-region">{meta.region}</span>
                  </div>
                </div>

                <p className="fc-desc">{meta.description}</p>

                <div className="fc-stats-row mono">
                  <span className="fc-stat">
                    花蜜 <strong className="txt-gold">{meta.nectarMult.toFixed(2)}×</strong>
                  </span>
                  <span className="fc-stat">
                    花粉 <strong className="txt-amber">{meta.pollenMult.toFixed(2)}×</strong>
                  </span>
                  {meta.critBonus > 0 && (
                    <span className="fc-stat">
                      暴击 <strong className="txt-red">{formatPercent(meta.critBonus, true)}</strong>
                    </span>
                  )}
                  {meta.iceHoneyBonus > 0 && (
                    <span className="fc-stat">
                      冰蜜 <strong className="txt-ice">{formatPercent(meta.iceHoneyBonus, true)}</strong>
                    </span>
                  )}
                </div>

                <div className="fc-affinity">{FLOWER_AFFINITY_HINT[flowerType]}</div>

                <div className="fc-foot">
                  <CostPills cost={cost} currencies={snapshot.currencies} compact />
                  <button
                    className="prts-btn prts-btn--cyan prts-btn--sm"
                    disabled={gardenFull || !affordable}
                    onClick={() =>
                      onDispatch(
                        { type: 'PLANT_FLOWER', flowerType },
                        `已在桌面绽放 1 株 ${meta.name}！`,
                      )
                    }
                  >
                    {gardenFull ? '花圃已满' : affordable ? '购买并种植' : '资源不足'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
