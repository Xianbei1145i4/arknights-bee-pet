import React, { useMemo, useState } from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import type { PanelTabId } from '../../shared/ipc';
import type {
  GameAction,
  GameSnapshot,
  TechBranch,
  TechNodeDefinition,
  TechNodeId,
} from '../../shared/types';
import {
  getTechState,
  spriteSrc,
  TECH_BRANCH_META,
  V2_TECH_IDS,
} from '../utils/format';

export interface TechViewProps {
  snapshot: GameSnapshot;
  onDispatch: (action: GameAction, successMsg?: string) => void;
  onNavigateTab: (tab: PanelTabId) => void;
}

const BRANCH_ORDER: TechBranch[] = ['bees', 'elite', 'hives', 'logistics'];

export function TechView({
  snapshot,
  onDispatch,
  onNavigateTab,
}: TechViewProps): React.ReactElement {
  const [highlightedId, setHighlightedId] = useState<TechNodeId | null>(null);

  const nodeById = useMemo(() => {
    const map = new Map<TechNodeId, TechNodeDefinition>();
    for (const node of snapshot.catalog.techNodes) {
      map.set(node.id, node);
    }
    return map;
  }, [snapshot.catalog.techNodes]);

  const unlockedSet = useMemo(
    () => new Set<TechNodeId>(snapshot.unlockedTech),
    [snapshot.unlockedTech],
  );

  const totalCostAll = useMemo(
    () => snapshot.catalog.techNodes.reduce((sum, n) => sum + n.costPoints, 0),
    [snapshot.catalog.techNodes],
  );

  const spentPoints = useMemo(
    () =>
      snapshot.catalog.techNodes
        .filter((n) => unlockedSet.has(n.id))
        .reduce((sum, n) => sum + n.costPoints, 0),
    [snapshot.catalog.techNodes, unlockedSet],
  );

  const nodesByBranch = useMemo(() => {
    const grouped: Record<TechBranch, TechNodeDefinition[]> = {
      bees: [],
      elite: [],
      hives: [],
      logistics: [],
    };
    for (const node of snapshot.catalog.techNodes) {
      grouped[node.branch].push(node);
    }
    for (const b of BRANCH_ORDER) {
      grouped[b].sort((a, bNode) => a.tier - bNode.tier);
    }
    return grouped;
  }, [snapshot.catalog.techNodes]);

  return (
    <div className="scroll-view tech-view">
      {/* Top Tech Command Banner */}
      <div className="tech-banner chamfer-md">
        <div className="tech-banner-left">
          <div className="pane-kicker mono">
            PRTS RESEARCH // v2.0 PROTOCOL SKILL TREE ({snapshot.catalog.techNodes.length} NODES)
          </div>
          <h2 className="section-title">协议研发加点树</h2>
          <p className="tech-banner-sub">
            消耗采购中心购得的<strong>研发点数</strong>，按前置依赖依次点亮四大协议分支，解锁卫戍职业蜜蜂、<strong>卫戍刷牌扩编</strong>、<strong>维多利亚锻造工坊</strong>、<strong>Ave Mujica 颂乐人偶联动</strong>与九宫满编！
          </p>
        </div>

        <div className="tech-banner-right">
          <div className="tech-stat-box">
            <span className="tech-stat-lbl">当前可用研发点</span>
            <div className="tech-stat-val">
              <img src={spriteSrc(ICON_SPRITES.skillPoints)} alt="点数" className="px-img-24" />
              <strong className="mono txt-cyan">{snapshot.currencies.skillPoints}</strong>
            </div>
          </div>

          <div className="tech-stat-box">
            <span className="tech-stat-lbl">协议研发进度</span>
            <div className="tech-stat-val mono">
              <strong>
                {snapshot.unlockedTech.length}/{snapshot.catalog.techNodes.length}
              </strong>
              <small>
                （{spentPoints}/{totalCostAll} 点）
              </small>
            </div>
          </div>

          <button
            className="prts-btn prts-btn--gold"
            onClick={() => onNavigateTab('shop')}
          >
            + 前往采购中心购买点数
          </button>
        </div>
      </div>

      {/* 4-Branch Visual Tech Tree */}
      <div className="tech-branches-grid">
        {BRANCH_ORDER.map((branch) => {
          const bMeta = TECH_BRANCH_META[branch];
          const nodes = nodesByBranch[branch];
          const branchUnlocked = nodes.filter((n) => unlockedSet.has(n.id)).length;

          const tiersMap = new Map<number, TechNodeDefinition[]>();
          for (const node of nodes) {
            const list = tiersMap.get(node.tier);
            if (list) list.push(node);
            else tiersMap.set(node.tier, [node]);
          }
          const sortedTiers = Array.from(tiersMap.entries()).sort((a, b) => a[0] - b[0]);

          return (
            <div
              key={branch}
              className="tech-branch-col"
              style={{ '--branch-accent': bMeta.accent } as React.CSSProperties}
            >
              <div className="tech-branch-head">
                <div className="tbh-top">
                  <span className="tbh-code mono">{bMeta.code}</span>
                  <span className="tbh-progress mono">
                    {branchUnlocked}/{nodes.length}
                  </span>
                </div>
                <h3 className="tbh-title">{bMeta.title}</h3>
                <div className="tbh-sub">{bMeta.subtitle}</div>
              </div>

              <div className="tech-branch-body">
                {sortedTiers.map(([tierNum, tierNodes], tierIdx) => (
                  <React.Fragment key={tierNum}>
                    {tierIdx > 0 && (
                      <div className="tech-tier-connector" aria-hidden="true">
                        <span className="tech-conn-line" />
                        <span className="tech-conn-arrow">▾</span>
                      </div>
                    )}

                    <div
                      className={`tech-tier-row ${tierNodes.length > 1 ? 'is-split' : 'is-single'}`}
                    >
                      {tierNodes.map((node) => {
                        const evalRes = getTechState(snapshot, node);
                        const isHighlighted = highlightedId === node.id;
                        const isV2 = V2_TECH_IDS.has(node.id);
                        const isAveNode = node.id === 'avemujica_protocol';

                        return (
                          <div
                            key={node.id}
                            className={`tech-node tech-node--${evalRes.state} ${
                              isHighlighted ? 'is-highlighted' : ''
                            } ${isAveNode ? 'is-avemujica-node' : ''}`}
                            onMouseEnter={() => setHighlightedId(null)}
                          >
                            <div className="tn-head">
                              <span className="tn-name">
                                {node.name}
                                {isV2 && (
                                  <span
                                    className={`tn-v2-tag mono ${
                                      isAveNode ? 'is-gothic' : ''
                                    }`}
                                  >
                                    {isAveNode ? '联动' : 'v2'}
                                  </span>
                                )}
                              </span>
                              <span
                                className={`tn-cost mono ${
                                  evalRes.state === 'unlocked'
                                    ? 'is-done'
                                    : evalRes.state === 'available'
                                      ? 'is-ready'
                                      : ''
                                }`}
                              >
                                {evalRes.state === 'unlocked' ? (
                                  '✓ 已研发'
                                ) : (
                                  <>
                                    <img
                                      src={spriteSrc(ICON_SPRITES.skillPoints)}
                                      alt="点"
                                      className="px-img-14"
                                    />
                                    {node.costPoints}
                                  </>
                                )}
                              </span>
                            </div>

                            <p className="tn-desc">{node.description}</p>

                            {(node.requiresAll.length > 0 || node.requiresAny.length > 0) && (
                              <div className="tn-prereqs">
                                {node.requiresAll.map((reqId) => {
                                  const reqNode = nodeById.get(reqId);
                                  const met = unlockedSet.has(reqId);
                                  const crossBranch = reqNode && reqNode.branch !== node.branch;
                                  return (
                                    <button
                                      type="button"
                                      key={reqId}
                                      className={`prereq-pill ${met ? 'is-met' : 'is-unmet'} ${
                                        crossBranch ? 'is-cross' : ''
                                      }`}
                                      onClick={() => setHighlightedId(reqId)}
                                      title="点击定位前置节点"
                                    >
                                      {met ? '✓' : '○'} {crossBranch ? '跨分支·' : ''}
                                      {reqNode?.name ?? reqId}
                                    </button>
                                  );
                                })}

                                {node.requiresAny.length > 0 && (
                                  <div className="prereq-any-group">
                                    <span className="prereq-any-lbl">任选其一：</span>
                                    {node.requiresAny.map((reqId) => {
                                      const reqNode = nodeById.get(reqId);
                                      const met = unlockedSet.has(reqId);
                                      return (
                                        <button
                                          type="button"
                                          key={reqId}
                                          className={`prereq-pill ${met ? 'is-met' : 'is-unmet'}`}
                                          onClick={() => setHighlightedId(reqId)}
                                        >
                                          {met ? '✓' : '○'} {reqNode?.name ?? reqId}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            )}

                            {evalRes.state !== 'unlocked' && (
                              <div className="tn-foot">
                                {evalRes.state === 'available' ? (
                                  <button
                                    className={`prts-btn ${
                                      isAveNode ? 'prts-btn--gothic' : 'prts-btn--gold'
                                    } prts-btn--xs prts-btn--full`}
                                    onClick={() =>
                                      onDispatch(
                                        { type: 'UNLOCK_TECH', techId: node.id },
                                        `协议「${node.name}」研发完成！`,
                                      )
                                    }
                                  >
                                    ✦ 投入 {node.costPoints} 点立即解锁
                                  </button>
                                ) : evalRes.state === 'insufficient_points' ? (
                                  <button
                                    className="prts-btn prts-btn--ghost prts-btn--xs prts-btn--full"
                                    onClick={() => onNavigateTab('shop')}
                                  >
                                    点数不足（需 {node.costPoints} 点）· 去采购 →
                                  </button>
                                ) : (
                                  <div className="tn-locked-hint">前置协议未满足</div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
