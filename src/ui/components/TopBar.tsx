import React, { useMemo, useState } from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import type { PanelTabId } from '../../shared/ipc';
import { playSfx } from '../../shared/sfx';
import type { AvatarId, GameAction, GameSnapshot } from '../../shared/types';
import {
  AVATAR_ORDER,
  avatarSrc,
  countAvailableTechs,
  countMergeablePairs,
  DIFFICULTY_SHORT_LABEL,
  formatNum,
  formatRate,
  getActiveAvatarName,
  spriteSrc,
} from '../utils/format';
import { MissionStrip } from './MissionStrip';

export interface TopBarProps {
  snapshot: GameSnapshot;
  activeTab: PanelTabId;
  onSelectTab: (tab: PanelTabId) => void;
  onDispatch: (action: GameAction, successMsg?: string) => void;
}

const NAV_TABS: Array<{ id: PanelTabId; label: string; code: string }> = [
  { id: 'hives', label: '蜂巢编队', code: '01' },
  { id: 'shop', label: '采购中心', code: '02' },
  { id: 'tech', label: '协议研发', code: '03' },
  { id: 'armory', label: '装备工坊', code: '04' },
  { id: 'flowers', label: '生态花圃', code: '05' },
  { id: 'archive', label: '档案与设置', code: '06' },
];

export function TopBar({
  snapshot,
  activeTab,
  onSelectTab,
  onDispatch,
}: TopBarProps): React.ReactElement {
  const [logOpen, setLogOpen] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const [missionCollapsed, setMissionCollapsed] = useState(false);

  const computedHiveList = Object.values(snapshot.computedHives);
  const totalFrozen = computedHiveList.reduce((sum, h) => sum + h.frozenCount, 0);
  const totalChilled = computedHiveList.reduce((sum, h) => sum + h.chilledCount, 0);
  const anyFeverReady = computedHiveList.some((h) => !h.feverActive && h.fever >= 80);
  const anyFeverActive = computedHiveList.some((h) => h.feverActive);

  const availTechCount = countAvailableTechs(snapshot);
  const canBuyPoint = snapshot.currencies.honey >= snapshot.pricing.skillPointHoneyCost;
  const hasPendingCrate =
    Array.isArray(snapshot.pendingEquipChoices) && snapshot.pendingEquipChoices.length > 0;
  const mergeablePairs = useMemo(() => countMergeablePairs(snapshot), [snapshot]);

  const latestLog = snapshot.recentLogs[0] ?? null;
  const tickerText = latestLog
    ? latestLog.text.replace(/^PRTS[\s:：·—/-]*/i, '').trim() || latestLog.text
    : '罗德岛桌面蜂群协议 v2.0 运行稳定，所有蜂箱信号正常。';

  const curAvatarUrl = avatarSrc(
    snapshot.settings.avatarId,
    snapshot.settings.customAvatarDataUrl,
  );
  const curAvatarName = getActiveAvatarName(snapshot);
  const isCustomImg = snapshot.settings.avatarId === 'custom';

  // Soulsborne status
  const souls = snapshot.souls;
  const estusCdSec = Math.max(0, (souls.estusCooldownUntil - snapshot.now) / 1000);
  const estusHasteSec = Math.max(0, (souls.estusHasteUntil - snapshot.now) / 1000);
  const showTopEstus =
    souls.difficulty === 'souls' ||
    Boolean(souls.invader) ||
    Boolean(souls.lostSouls) ||
    estusHasteSec > 0;
  const diffMeta = snapshot.catalog.difficulties?.[souls.difficulty];

  // v2.1 Audio & Missions status
  const audioOn = snapshot.settings.soundEnabled !== false && !snapshot.settings.muted;
  const missions = snapshot.missions ?? [];
  const claimedMissionsCount = missions.filter((m) => m.claimed).length;
  const claimableMissionsCount = missions.filter((m) => m.completed && !m.claimed).length;

  const handleToggleSound = () => {
    const nextEnabled = !audioOn;
    onDispatch({
      type: 'UPDATE_SETTINGS',
      patch: { soundEnabled: nextEnabled, muted: !nextEnabled },
    });
    if (nextEnabled) {
      playSfx('click', {
        soundEnabled: true,
        muted: false,
        soundVolume: snapshot.settings.soundVolume ?? 0.45,
      });
    }
  };

  const handleQuickSelectAvatar = (id: AvatarId) => {
    if (id === 'custom' && !snapshot.settings.customAvatarDataUrl) {
      setAvatarMenuOpen(false);
      onSelectTab('archive');
      return;
    }
    onDispatch(
      { type: 'UPDATE_SETTINGS', patch: { avatarId: id } },
      `桌面蜂场主已切换为：${
        id === 'custom'
          ? snapshot.settings.customAvatarName || '自定义博士'
          : snapshot.catalog.avatars?.[id]?.name ?? id
      }`,
    );
    setAvatarMenuOpen(false);
  };

  return (
    <header className="prts-header">
      {/* Row 1: Frameless Draggable Title Bar + Live Currencies + Keeper Avatar + Window Controls */}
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
              <span className="prts-ver mono">v2.1</span>
            </div>
            <div className="prts-brand-sub">STRONGHOLD PROTOCOL // APIARY</div>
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
              onClick={() => onDispatch({ type: 'CLAIM_AIRDROP' })}
            >
              ✦ 空投
            </button>
          )}

          {souls.invader && (
            <button
              className="invader-alert-pill"
              title={`${souls.invader.title} 入侵中！点击立即弹反 (HP ${souls.invader.hp}/${souls.invader.maxHp})`}
              onClick={() => {
                onDispatch({ type: 'STRIKE_INVADER' });
                if (activeTab !== 'hives') onSelectTab('hives');
              }}
            >
              ⚔ 弹反 {souls.invader.hp}/{souls.invader.maxHp}
            </button>
          )}

          {!souls.invader && souls.lostSouls && (
            <button
              className="souls-orb-pill"
              title={`失落蜜魂 ${formatNum(souls.lostSouls.honeyAmount)} 蜂蜜！点击立即拾回`}
              onClick={() => onDispatch({ type: 'RETRIEVE_SOULS' })}
            >
              <img src={spriteSrc(ICON_SPRITES.soulOrb)} alt="蜜魂" className="px-img-14" />
              <span>拾魂</span>
            </button>
          )}

          {showTopEstus && (
            <button
              className={`estus-top-btn ${estusHasteSec > 0 ? 'is-haste' : ''}`}
              disabled={souls.estusCharges <= 0 || estusCdSec > 0}
              title={
                estusHasteSec > 0
                  ? `原素澎湃激活中 (${estusHasteSec.toFixed(0)}s)`
                  : estusCdSec > 0
                    ? `原素蜜瓶冷却中 (${estusCdSec.toFixed(1)}s)`
                    : '痛饮原素蜜瓶：全蜂箱解冻 + 10秒 +50% 攻速'
              }
              onClick={() => onDispatch({ type: 'DRINK_ESTUS' })}
            >
              <img src={spriteSrc(ICON_SPRITES.estus)} alt="原素蜜瓶" className="px-img-16" />
              <span className="mono">
                {estusCdSec > 0
                  ? `${Math.ceil(estusCdSec)}s`
                  : `${souls.estusCharges}/${souls.estusMaxCharges}`}
              </span>
            </button>
          )}
        </div>

        {/* Difficulty Badge + Keeper Avatar Quick Badge + Window Controls */}
        <div className="prts-titlebar-right">
          <button
            className={`diff-top-badge diff--${souls.difficulty}`}
            title={`当前难度：${diffMeta?.name ?? souls.difficulty}（物价 ${snapshot.pricing.difficultyPriceMult.toFixed(2)}× · 点击前往切换或传火 NG+）`}
            onClick={() => onSelectTab('archive')}
          >
            <span>{DIFFICULTY_SHORT_LABEL[souls.difficulty]}</span>
            {souls.ngPlusLevel > 0 && (
              <span className="diff-ng-tag mono">NG+{souls.ngPlusLevel}</span>
            )}
          </button>
          <div className="keeper-badge-wrap">
            <button
              className={`keeper-badge ${avatarMenuOpen ? 'is-open' : ''}`}
              title="当前蜂场主形象（点击快速切换或前往自定义）"
              onClick={() => {
                setAvatarMenuOpen((v) => !v);
                setLogOpen(false);
              }}
            >
              <span className={`keeper-avatar-thumb ${isCustomImg ? 'is-custom' : ''}`}>
                {curAvatarUrl ? (
                  <img
                    src={curAvatarUrl}
                    alt={curAvatarName}
                    className={isCustomImg ? 'keeper-custom-img' : 'px-img-24'}
                    draggable={false}
                  />
                ) : (
                  <span className="keeper-fallback-glyph">✦</span>
                )}
              </span>
              <span className="keeper-badge-name">{curAvatarName}</span>
              <span className="keeper-caret">{avatarMenuOpen ? '▴' : '▾'}</span>
            </button>

            {avatarMenuOpen && (
              <div className="keeper-popover">
                <div className="keeper-pop-head">
                  <span>蜂场主形象速切</span>
                  <button
                    className="log-pop-close"
                    onClick={() => {
                      setAvatarMenuOpen(false);
                      onSelectTab('archive');
                    }}
                  >
                    自定义上传 →
                  </button>
                </div>

                <div className="keeper-pop-grid">
                  {AVATAR_ORDER.map((aid) => {
                    const entry = snapshot.catalog.avatars?.[aid];
                    const src = avatarSrc(aid, snapshot.settings.customAvatarDataUrl);
                    const selected = snapshot.settings.avatarId === aid;
                    const label =
                      aid === 'custom'
                        ? snapshot.settings.customAvatarName || '自定义'
                        : entry?.name ?? aid;
                    return (
                      <button
                        key={aid}
                        className={`keeper-pop-item ${selected ? 'is-selected' : ''}`}
                        onClick={() => handleQuickSelectAvatar(aid)}
                      >
                        <span className="keeper-pop-ico">
                          {src ? (
                            <img
                              src={src}
                              alt={label}
                              className={aid === 'custom' ? 'keeper-custom-img' : 'px-img-28'}
                              draggable={false}
                            />
                          ) : (
                            <span className="keeper-upload-plus">+</span>
                          )}
                        </span>
                        <span className="keeper-pop-lbl">{label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="keeper-pop-foot">
                  <button
                    className="prts-btn prts-btn--gold prts-btn--xs"
                    onClick={() => {
                      onDispatch({ type: 'INTERACT_AVATAR' });
                      setAvatarMenuOpen(false);
                    }}
                  >
                    ✨ 互动打气
                  </button>
                  <button
                    className="prts-btn prts-btn--ghost prts-btn--xs"
                    onClick={() =>
                      onDispatch({
                        type: 'UPDATE_SETTINGS',
                        patch: { showAvatar: !snapshot.settings.showAvatar },
                      })
                    }
                  >
                    {snapshot.settings.showAvatar ? '隐藏桌面立绘' : '显示桌面立绘'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            className={`sound-top-btn ${audioOn ? 'is-on' : 'is-off'}`}
            title={audioOn ? '点击静音 PRTS 战术音效' : '点击开启 PRTS 战术音效'}
            onClick={handleToggleSound}
          >
            {audioOn ? '🔊' : '🔇'}
          </button>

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
      </div>

      {/* Row 2: 6 Tactical Navigation Tabs + Compact PRTS Log Ticker */}
      <div className="prts-subbar">
        <nav className="prts-nav" aria-label="功能模块">
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.id;
            let badge: React.ReactNode = null;
            if (tab.id === 'hives') {
              if (totalFrozen > 0) {
                badge = <span className="nav-badge is-alert">❄{totalFrozen}冻</span>;
              } else if (anyFeverActive) {
                badge = <span className="nav-badge is-fever">♫FEVER</span>;
              } else if (anyFeverReady) {
                badge = <span className="nav-badge is-fever">♫就绪</span>;
              } else if (totalChilled > 0) {
                badge = <span className="nav-badge is-ice">❄{totalChilled}寒</span>;
              }
            } else if (tab.id === 'tech' && availTechCount > 0) {
              badge = <span className="nav-badge is-gold">{availTechCount}可研</span>;
            } else if (tab.id === 'armory') {
              if (hasPendingCrate) {
                badge = <span className="nav-badge is-gold">3选1!</span>;
              } else if (mergeablePairs > 0) {
                badge = <span className="nav-badge is-cyan">可合</span>;
              }
            } else if (tab.id === 'shop') {
              if (snapshot.freeRefreshes > 0) {
                badge = <span className="nav-badge is-cyan">免刷</span>;
              } else if (
                canBuyPoint &&
                snapshot.unlockedTech.length < snapshot.catalog.techNodes.length
              ) {
                badge = <span className="nav-badge is-cyan">可购点</span>;
              }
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

        {/* Compact Mission Toggle + PRTS Status Ticker */}
        <div className="prts-subbar-right">
          {missions.length > 0 && (
            <button
              className={`mission-top-pill ${!missionCollapsed ? 'is-open' : ''} ${
                claimableMissionsCount > 0 ? 'has-claimable' : ''
              }`}
              title={
                missionCollapsed
                  ? '展开 PRTS 见习作战指令条'
                  : '收起 PRTS 见习作战指令条'
              }
              onClick={() => {
                playSfx('click', snapshot.settings);
                setMissionCollapsed((v) => !v);
              }}
            >
              <img src={spriteSrc(ICON_SPRITES.mission)} alt="指令" className="px-img-14" />
              <span className="mono">
                {claimedMissionsCount}/{missions.length}
              </span>
              {claimableMissionsCount > 0 && (
                <span className="mission-top-dot">{claimableMissionsCount}</span>
              )}
            </button>
          )}

          <div className="prts-ticker-wrap">
            <button
              className={`prts-ticker ${latestLog ? `is-${latestLog.severity}` : ''}`}
              onClick={() => {
                playSfx('click', snapshot.settings);
                setLogOpen((v) => !v);
                setAvatarMenuOpen(false);
              }}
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
      </div>

      {/* Row 3 (Collapsible): Compact PRTS 12-Step Guided Mission Strip */}
      <MissionStrip
        snapshot={snapshot}
        collapsed={missionCollapsed}
        onToggleCollapse={() => setMissionCollapsed((v) => !v)}
        onNavigateTab={onSelectTab}
        onDispatch={onDispatch}
      />
    </header>
  );
}
