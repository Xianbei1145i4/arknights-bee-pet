import React, { useState } from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import type { PanelTabId } from '../../shared/ipc';
import type { GameSnapshot } from '../../shared/types';
import { countAvailableTechs, formatNum, formatRate, spriteSrc } from '../utils/format';

export interface TopBarProps {
  snapshot: GameSnapshot;
  activeTab: PanelTabId;
  onSelectTab: (tab: PanelTabId) => void;
  onClaimAirdrop: () => void;
}

const NAV_TABS: Array<{ id: PanelTabId; label: string; code: string }> = [
  { id: 'hives', label: '蜂巢编队', code: '01' },
  { id: 'shop', label: '采购中心', code: '02' },
  { id: 'tech', label: '协议研发', code: '03' },
  { id: 'flowers', label: '生态花圃', code: '04' },
  { id: 'archive', label: '档案与设置', code: '05' },
];

export function TopBar({
  snapshot,
  activeTab,
  onSelectTab,
  onClaimAirdrop,
}: TopBarProps): React.ReactElement {
  const [logOpen, setLogOpen] = useState(false);

  const totalFrozen = Object.values(snapshot.computedHives).reduce(
    (sum, h) => sum + h.frozenCount,
    0,
  );
  const totalChilled = Object.values(snapshot.computedHives).reduce(
    (sum, h) => sum + h.chilledCount,
    0,
  );
  const availTechCount = countAvailableTechs(snapshot);
  const canBuyPoint = snapshot.currencies.honey >= snapshot.pricing.skillPointHoneyCost;

  const latestLog = snapshot.recentLogs[0] ?? null;
  const tickerText = latestLog
    ? latestLog.text.replace(/^PRTS[\s:：·—/-]*/i, '').trim() || latestLog.text
    : '罗德岛桌面蜂群协议运行稳定，所有蜂箱信号正常。';

  return (
    <header className="prts-header">
      {/* Row 1: Frameless Draggable Title Bar + Live Currencies + Window Controls */}
      <div className="prts-titlebar">
        <div className="prts-brand">
          <img
            src={spriteSrc(ICON_SPRITES.appIcon)}
            alt="PRTS"
            className="prts-brand-icon"
            draggable={false}
          />
          <div className="prts-brand-text">
            <div className="prts-brand-main">
              <span className="prts-tag">PRTS</span>
              <span className="prts-slash">//</span>
              <span className="prts-brand-name">蜂群协议</span>
            </div>
            <div className="prts-brand-sub">RHODES ISLAND APIARY TERMINAL</div>
          </div>
          {snapshot.paused && <span className="prts-paused-pill">模拟已暂停</span>}
        </div>

        {/* Live Resource Strip */}
        <div className="prts-resources" aria-label="实时资源">
          <div className="res-chip res-chip--honey" title="蜂蜜（核心通用货币）">
            <img src={spriteSrc(ICON_SPRITES.honey)} alt="蜂蜜" className="res-icon" />
            <div className="res-data">
              <div className="res-val mono">{formatNum(snapshot.currencies.honey)}</div>
              <div className="res-rate mono">+{formatRate(snapshot.rates.honeyPerSec)}</div>
            </div>
          </div>

          <div className="res-chip res-chip--pollen" title="花粉（精英化与高级花卉材料）">
            <img src={spriteSrc(ICON_SPRITES.pollen)} alt="花粉" className="res-icon" />
            <div className="res-data">
              <div className="res-val mono">{formatNum(snapshot.currencies.pollen)}</div>
              <div className="res-rate mono">+{formatRate(snapshot.rates.pollenPerSec)}</div>
            </div>
          </div>

          <div className="res-chip res-chip--ice" title="冰蜂蜜（谢拉格冰蜂巢专属产出）">
            <img src={spriteSrc(ICON_SPRITES.iceHoney)} alt="冰蜂蜜" className="res-icon" />
            <div className="res-data">
              <div className="res-val mono">{formatNum(snapshot.currencies.iceHoney)}</div>
              <div className="res-rate mono">+{formatRate(snapshot.rates.iceHoneyPerSec)}</div>
            </div>
          </div>

          <button
            className={`res-chip res-chip--points ${
              snapshot.currencies.skillPoints > 0 ? 'has-points' : ''
            }`}
            title="点击前往采购中心购买研发点数"
            onClick={() => onSelectTab('shop')}
          >
            <img src={spriteSrc(ICON_SPRITES.skillPoints)} alt="研发点数" className="res-icon" />
            <div className="res-data">
              <div className="res-val mono">{snapshot.currencies.skillPoints}</div>
              <div className="res-rate">研发点 +采购</div>
            </div>
          </button>

          {snapshot.airdrop && (
            <button
              className="airdrop-pill"
              title="可露希尔蜜糖空投已抵达桌面！点击立即签收"
              onClick={onClaimAirdrop}
            >
              ✦ 空投签收
            </button>
          )}
        </div>

        {/* Window Controls */}
        <div className="prts-win-controls">
          <button
            className="prts-win-btn"
            title="最小化终端"
            onClick={() => window.arkBee.minimizePanel()}
          >
            ─
          </button>
          <button
            className="prts-win-btn"
            title="最大化 / 还原"
            onClick={() => window.arkBee.toggleMaximizePanel()}
          >
            □
          </button>
          <button
            className="prts-win-btn prts-win-btn--close"
            title="隐藏终端（桌面蜜蜂继续采蜜）"
            onClick={() => window.arkBee.hidePanel()}
          >
            ×
          </button>
        </div>
      </div>

      {/* Row 2: Tactical Navigation Tabs + Compact PRTS Log Ticker */}
      <div className="prts-subbar">
        <nav className="prts-nav" aria-label="功能模块">
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.id;
            let badge: React.ReactNode = null;
            if (tab.id === 'hives' && (totalFrozen > 0 || totalChilled > 0)) {
              badge = (
                <span className={`nav-badge ${totalFrozen > 0 ? 'is-alert' : 'is-ice'}`}>
                  ❄ {totalFrozen > 0 ? `${totalFrozen}冻` : `${totalChilled}寒`}
                </span>
              );
            } else if (tab.id === 'tech' && availTechCount > 0) {
              badge = <span className="nav-badge is-gold">{availTechCount} 可研</span>;
            } else if (tab.id === 'shop' && canBuyPoint && snapshot.unlockedTech.length < 15) {
              badge = <span className="nav-badge is-cyan">可购点</span>;
            }

            return (
              <button
                key={tab.id}
                className={`prts-nav-tab ${active ? 'is-active' : ''}`}
                onClick={() => onSelectTab(tab.id)}
              >
                <span className="nav-code mono">{tab.code}</span>
                <span className="nav-label">{tab.label}</span>
                {badge}
              </button>
            );
          })}
        </nav>

        {/* Compact PRTS Status Ticker */}
        <div className="prts-ticker-wrap">
          <button
            className={`prts-ticker ${latestLog ? `is-${latestLog.severity}` : ''}`}
            onClick={() => setLogOpen((v) => !v)}
            title="点击展开最近 PRTS 播报日志"
          >
            <span className="ticker-dot" />
            <span className="ticker-prefix mono">PRTS</span>
            <span className="ticker-text">{tickerText}</span>
            <span className="ticker-caret">{logOpen ? '▴' : '▾'}</span>
          </button>

          {logOpen && (
            <div className="prts-log-popover">
              <div className="log-pop-head">
                <span>PRTS 实时作战记录</span>
                <button className="log-pop-close" onClick={() => setLogOpen(false)}>
                  关闭
                </button>
              </div>
              <div className="log-pop-list">
                {snapshot.recentLogs.length === 0 ? (
                  <div className="log-pop-empty">暂无播报记录</div>
                ) : (
                  snapshot.recentLogs.slice(0, 14).map((entry) => (
                    <div key={entry.id} className={`log-pop-item is-${entry.severity}`}>
                      <span className="log-pop-time mono">
                        {new Date(entry.timestamp).toLocaleTimeString('zh-CN', {
                          hour12: false,
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                      <span className="log-pop-text">{entry.text}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
