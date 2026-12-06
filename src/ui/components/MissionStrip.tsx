import React, { useMemo, useState } from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import type { PanelTabId } from '../../shared/ipc';
import type { GameAction, GameSnapshot, MissionState } from '../../shared/types';
import { spriteSrc } from '../utils/format';

export interface MissionStripProps {
  snapshot: GameSnapshot;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNavigateTab: (tab: PanelTabId) => void;
  onDispatch: (action: GameAction, successMsg?: string) => void;
}

export function MissionStrip({
  snapshot,
  collapsed,
  onToggleCollapse,
  onNavigateTab,
  onDispatch,
}: MissionStripProps): React.ReactElement | null {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const missions = snapshot.missions ?? [];
  const totalCount = missions.length;

  const { claimedCount, claimableList, featuredMission, allClaimed } = useMemo(() => {
    const claimed = missions.filter((m) => m.claimed).length;
    const claimable = missions.filter((m) => m.completed && !m.claimed);
    const nextIncomplete = missions.find((m) => !m.completed && !m.claimed) ?? null;
    const featured: MissionState | null = claimable[0] ?? nextIncomplete ?? null;
    return {
      claimedCount: claimed,
      claimableList: claimable,
      featuredMission: featured,
      allClaimed: totalCount > 0 && claimed >= totalCount,
    };
  }, [missions, totalCount]);

  if (totalCount === 0 || collapsed) {
    return null;
  }

  const handleGoToMission = (m: MissionState) => {
    setDrawerOpen(false);
    if (m.targetTab === 'desktop') {
      if (m.id === 'm_nectar_treat') {
        onDispatch(
          { type: 'DROP_NECTAR_TREAT', pos: { x: 0.54, y: 0.72 } },
          '已在桌面投放「源石蜜糖」！快看小蜜蜂围过来吃~',
        );
      } else {
        onNavigateTab('hives');
      }
      return;
    }
    onNavigateTab(m.targetTab);
  };

  const featuredIdx = featuredMission
    ? missions.findIndex((m) => m.id === featuredMission.id) + 1
    : totalCount;
  const isFeaturedClaimable = Boolean(
    featuredMission && featuredMission.completed && !featuredMission.claimed,
  );

  return (
    <div
      className={`mission-strip ${isFeaturedClaimable ? 'has-claimable' : ''} ${
        allClaimed ? 'is-all-done' : ''
      }`}
    >
      <div className="mission-strip-left">
        <img src={spriteSrc(ICON_SPRITES.mission)} alt="指令" className="px-img-16" />
        <span className="mission-kicker mono">
          见习指令 {claimedCount}/{totalCount}
        </span>

        {allClaimed ? (
          <span className="mission-all-done-txt">
            🏆 全部 {totalCount} 步 PRTS 见习作战指令已圆满达成！博士已是资深蜂群指挥官！
          </span>
        ) : featuredMission ? (
          <div className="mission-active-info">
            <span className="mission-step-num mono">
              #{String(featuredIdx).padStart(2, '0')}
            </span>
            <strong className="mission-title">{featuredMission.title}</strong>
            <span className="mission-desc">{featuredMission.description}</span>
            <span className="mission-prog mono">
              ({Math.min(featuredMission.progress, featuredMission.target)}/{featuredMission.target})
            </span>
            <span className="mission-reward-pill">奖励: {featuredMission.rewardText}</span>
          </div>
        ) : null}
      </div>

      <div className="mission-strip-right">
        {featuredMission && isFeaturedClaimable && (
          <button
            className="prts-btn prts-btn--gold prts-btn--xs mission-claim-btn"
            onClick={() =>
              onDispatch(
                { type: 'CLAIM_MISSION', missionId: featuredMission.id },
                `已领取「${featuredMission.title}」奖励：${featuredMission.rewardText}`,
              )
            }
          >
            ✦ 领取奖励
          </button>
        )}

        {featuredMission && !isFeaturedClaimable && (
          <button
            className="prts-btn prts-btn--cyan prts-btn--xs"
            onClick={() => handleGoToMission(featuredMission)}
          >
            {featuredMission.id === 'm_nectar_treat'
              ? '🍬 立即撒蜜糖'
              : featuredMission.targetTab === 'desktop'
                ? '去互动 →'
                : '前往 →'}
          </button>
        )}

        <button
          className={`mission-drawer-toggle ${drawerOpen ? 'is-open' : ''}`}
          onClick={() => setDrawerOpen((v) => !v)}
        >
          全部 {totalCount} 步 {claimableList.length > 0 ? `(${claimableList.length}可领)` : ''}{' '}
          {drawerOpen ? '▴' : '▾'}
        </button>

        <button
          className="mission-collapse-btn"
          title="收起见习指令条（可在导航栏右侧随时展开）"
          onClick={() => {
            setDrawerOpen(false);
            onToggleCollapse();
          }}
        >
          ×
        </button>
      </div>

      {/* Expandable 12-Step PRTS Guided Mission Checklist Drawer */}
      {drawerOpen && (
        <div className="mission-drawer">
          <div className="md-head">
            <div className="md-head-left">
              <img src={spriteSrc(ICON_SPRITES.mission)} alt="任务" className="px-img-16" />
              <strong>PRTS 12 步见习作战指令清单</strong>
              <span className="mono md-count">
                已完成 {claimedCount} / {totalCount}
              </span>
            </div>
            <button className="log-pop-close" onClick={() => setDrawerOpen(false)}>
              关闭
            </button>
          </div>

          <div className="md-list">
            {missions.map((m, idx) => {
              const claimable = m.completed && !m.claimed;
              const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
              return (
                <div
                  key={m.id}
                  className={`md-item ${
                    m.claimed ? 'is-claimed' : claimable ? 'is-claimable' : 'is-active'
                  }`}
                >
                  <div className="md-item-num mono">
                    {m.claimed ? '✓' : String(idx + 1).padStart(2, '0')}
                  </div>
                  <div className="md-item-body">
                    <div className="md-item-top">
                      <span className="md-item-title">{m.title}</span>
                      <span className="md-item-reward">{m.rewardText}</span>
                    </div>
                    <div className="md-item-desc">{m.description}</div>
                    <div className="md-prog-row">
                      <div className="md-prog-track">
                        <div className="md-prog-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="mono md-prog-txt">
                        {Math.min(m.progress, m.target)}/{m.target}
                      </span>
                    </div>
                  </div>
                  <div className="md-item-act">
                    {m.claimed ? (
                      <span className="md-done-tag">已领取</span>
                    ) : claimable ? (
                      <button
                        className="prts-btn prts-btn--gold prts-btn--xs"
                        onClick={() =>
                          onDispatch(
                            { type: 'CLAIM_MISSION', missionId: m.id },
                            `已领取「${m.title}」奖励：${m.rewardText}`,
                          )
                        }
                      >
                        领取
                      </button>
                    ) : (
                      <button
                        className="prts-btn prts-btn--ghost prts-btn--xs"
                        onClick={() => handleGoToMission(m)}
                      >
                        {m.id === 'm_nectar_treat' ? '撒蜜糖' : '前往'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
