import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import { playSfx } from '../../shared/sfx';
import type {
  AvatarId,
  BeeType,
  DesktopSettings,
  DifficultyMode,
  EliteTier,
  GameAction,
  GameSnapshot,
} from '../../shared/types';
import {
  AVATAR_ORDER,
  avatarSrc,
  BEE_LORE_QUOTES,
  BEE_ORDER,
  canAfford,
  CORE_COVENANT_ORDER,
  DIFFICULTY_ORDER,
  factionSpriteSrc,
  formatDuration,
  formatNum,
  formatPercent,
  hasTech,
  resizeImageFileToDataUrl,
  spriteSrc,
  SUB_COVENANT_ORDER,
} from '../utils/format';
import { CostPills } from '../components/CostPills';
import { PixelSprite } from '../components/PixelSprite';

export interface ArchiveViewProps {
  snapshot: GameSnapshot;
  onDispatch: (action: GameAction, successMsg?: string) => void;
}

type CodexSubTab = 'bees' | 'core' | 'sub';

interface ToggleRowProps {
  label: string;
  desc: string;
  checked: boolean;
  accent?: 'cyan' | 'gold' | 'red';
  onChange: (next: boolean) => void;
}

function TacticalToggle({
  label,
  desc,
  checked,
  accent = 'cyan',
  onChange,
}: ToggleRowProps): React.ReactElement {
  return (
    <div className="setting-row">
      <div className="setting-info">
        <div className="setting-label">{label}</div>
        <div className="setting-desc">{desc}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`prts-switch prts-switch--${accent} ${checked ? 'is-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="prts-switch-track">
          <span className="prts-switch-thumb" />
        </span>
        <span className="prts-switch-txt mono">{checked ? 'ON' : 'OFF'}</span>
      </button>
    </div>
  );
}

export function ArchiveView({ snapshot, onDispatch }: ArchiveViewProps): React.ReactElement {
  const [confirmReset, setConfirmReset] = useState(false);
  const [codexTab, setCodexTab] = useState<CodexSubTab>('bees');
  const [customNameDraft, setCustomNameDraft] = useState(
    snapshot.settings.customAvatarName || '自定义博士',
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCustomNameDraft(snapshot.settings.customAvatarName || '自定义博士');
  }, [snapshot.settings.customAvatarName]);

  useEffect(() => {
    if (!confirmReset) return;
    const t = setTimeout(() => setConfirmReset(false), 6000);
    return () => clearTimeout(t);
  }, [confirmReset]);

  const updateSetting = (patch: Partial<DesktopSettings>, msg?: string) => {
    onDispatch({ type: 'UPDATE_SETTINGS', patch }, msg);
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 128);
      updateSetting(
        {
          avatarId: 'custom',
          customAvatarDataUrl: dataUrl,
          showAvatar: true,
        },
        '自定义蜂场主头像上传成功！已同步到桌面与 PRTS 顶栏',
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : '图片处理失败，请更换 PNG/JPG/WebP');
    }
  };

  const commitCustomName = () => {
    const trimmed = customNameDraft.trim() || '自定义博士';
    if (trimmed !== snapshot.settings.customAvatarName) {
      updateSetting({ customAvatarName: trimmed }, `自定义称号已更新为「${trimmed}」`);
    }
  };

  const ownedSummaryByType = useMemo(() => {
    const map: Record<BeeType, { count: number; maxElite: EliteTier }> = {
      worker: { count: 0, maxElite: 0 },
      swift: { count: 0, maxElite: 0 },
      steadfast: { count: 0, maxElite: 0 },
      assist: { count: 0, maxElite: 0 },
      precision: { count: 0, maxElite: 0 },
    };
    for (const bee of snapshot.bees) {
      map[bee.type].count += 1;
      if (bee.elite > map[bee.type].maxElite) {
        map[bee.type].maxElite = bee.elite;
      }
    }
    return map;
  }, [snapshot.bees]);

  const s = snapshot.settings;
  const st = snapshot.stats;
  const souls = snapshot.souls;
  const canAffordNgPlus = canAfford(snapshot.currencies, snapshot.pricing.ngPlusCost);
  const nextNg = souls.ngPlusLevel + 1;
  const nextYieldMult = Math.pow(1.5, nextNg).toFixed(2);
  const nextPriceMult = Math.pow(1.5, nextNg).toFixed(2);

  return (
    <div className="scroll-view archive-view">
      {/* DIFFICULTY & SOULSBORNE CRISIS + NG+ KINDLING ASCENSION */}
      <section className="archive-card souls-difficulty-section">
        <div className="section-head">
          <div>
            <div className="pane-kicker mono">CRISIS PROTOCOL // DIFFICULTY &amp; SOULSBORNE NG+</div>
            <h2 className="section-title">协议难度与魂系受苦模式（可随时切换）</h2>
          </div>
          <div className="section-head-right">
            <span className="cap-badge mono">
              当前物价 {snapshot.pricing.difficultyPriceMult.toFixed(2)}× · 寒速{' '}
              {snapshot.pricing.difficultyFrostMult.toFixed(2)}× · 产量{' '}
              {snapshot.pricing.difficultyYieldMult.toFixed(2)}×
            </span>
          </div>
        </div>

        <div className="difficulty-cards-grid">
          {DIFFICULTY_ORDER.map((mode: DifficultyMode) => {
            const dMeta = snapshot.catalog.difficulties?.[mode];
            const isSelected = souls.difficulty === mode;
            const accent =
              dMeta?.accentColor ??
              (mode === 'souls' ? '#e4566a' : mode === 'standard' ? '#f8e081' : '#38d9c0');
            return (
              <div
                key={mode}
                className={`diff-card diff-card--${mode} ${isSelected ? 'is-selected' : ''}`}
                style={{ '--diff-accent': accent } as React.CSSProperties}
                onClick={() => {
                  if (!isSelected) {
                    onDispatch(
                      { type: 'SET_DIFFICULTY', difficulty: mode },
                      `已切换难度至：${dMeta?.name ?? mode}`,
                    );
                  }
                }}
              >
                <div className="dfc-top">
                  <div>
                    <div className="dfc-name">
                      {mode === 'souls' ? '🔥 ' : ''}
                      {dMeta?.name ?? mode}
                    </div>
                    <div className="dfc-sub">{dMeta?.subtitle ?? ''}</div>
                  </div>
                  {isSelected && <span className="avc-active-badge">✓ 当前协议</span>}
                </div>

                <p className="dfc-desc">{dMeta?.description ?? ''}</p>

                <div className="dfc-mults mono">
                  <span>
                    物价 <strong>{(dMeta?.priceMult ?? 1).toFixed(2)}×</strong>
                  </span>
                  <span>
                    寒速 <strong>{(dMeta?.frostMult ?? 1).toFixed(2)}×</strong>
                  </span>
                  <span>
                    收益 <strong className="txt-gold">{(dMeta?.yieldMult ?? 1).toFixed(2)}×</strong>
                  </span>
                </div>

                <div className="dfc-features">
                  <span className={`dfc-feat ${dMeta?.bonfireDecays ? 'is-hard' : ''}`}>
                    {dMeta?.bonfireDecays
                      ? '🔥 篝火燃料衰退'
                      : dMeta?.bonfireEnabled
                        ? '🔥 可选温和篝火'
                        : '✓ 无篝火衰退'}
                  </span>
                  <span className={`dfc-feat ${dMeta?.invasionsEnabled ? 'is-hard' : ''}`}>
                    {dMeta?.invasionsEnabled ? '⚔ 暗灵入侵 & 掉魂跑尸' : '✓ 无暗灵入侵'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* NG+ Kindling Ascension Card */}
        <div className="ngplus-card chamfer-md">
          <div className="ngp-left">
            <div className="ngp-icon-box">
              <img src={spriteSrc(ICON_SPRITES.bonfire)} alt="传火周目" className="px-img-40" />
            </div>
            <div className="ngp-info">
              <div className="ngp-title">
                传火周目 · NG+ 添薪升阶
                <span className="ngp-badge mono">当前 NG+{souls.ngPlusLevel}</span>
              </div>
              <p className="ngp-desc">
                专为 30k+ 蜂蜜大户设计的终极薪王试炼！<strong>保留全部蜜蜂、蜂箱、装备与科技</strong>，将世界推进至{' '}
                <strong>NG+{nextNg}</strong>：全产量提升至 <strong className="txt-gold">{nextYieldMult}×</strong>（物价同步升至{' '}
                {nextPriceMult}×，暗灵更强且战利品更丰厚），同时立刻补满篝火与原素蜜瓶！
              </p>
              <div className="ngp-stats mono">
                <span>⚔ 讨伐暗灵：{souls.totalInvadersFelled}</span>
                <span>·</span>
                <span>🔥 累计添薪：{souls.totalBonfiresLit}</span>
                <span>·</span>
                <span>💀 失落蜜魂：{formatNum(souls.totalSoulsLost)}</span>
              </div>
            </div>
          </div>

          <div className="ngp-right">
            <CostPills cost={snapshot.pricing.ngPlusCost} currencies={snapshot.currencies} />
            <button
              className="prts-btn prts-btn--warm"
              disabled={!canAffordNgPlus}
              onClick={() =>
                onDispatch(
                  { type: 'ASCEND_NG_PLUS' },
                  `🔥 初火重燃！已踏入传火周目 NG+${nextNg}！`,
                )
              }
            >
              {canAffordNgPlus ? `🔥 继承初火 · 升至 NG+${nextNg}` : '蜂蜜或冰蜂蜜不足'}
            </button>
          </div>
        </div>
      </section>

      {/* TOP HERO: KEEPER AVATAR CUSTOMIZATION (博士 / 黍 / 丰川祥子 / 阿米娅 / 自定义上传) */}
      <section className="archive-card avatar-hero-card">
        <div className="section-head">
          <div>
            <div className="pane-kicker mono">KEEPER AVATAR // DESKTOP COMPANION CUSTOMIZATION</div>
            <h2 className="section-title">博士 / 蜂场主形象定制（桌面可拖拽 &amp; 点击打气）</h2>
          </div>
          <div className="section-head-right">
            <button
              className="prts-btn prts-btn--gold prts-btn--sm"
              onClick={() => onDispatch({ type: 'INTERACT_AVATAR' })}
              title="立即触发当前形象的桌面鼓舞互动（8 秒冷却，附赠蜂蜜；黍额外赠花粉！）"
            >
              ✨ 点击互动打气
            </button>
            <button
              className={`prts-btn ${s.showAvatar ? 'prts-btn--cyan' : 'prts-btn--ghost'} prts-btn--sm`}
              onClick={() =>
                updateSetting(
                  { showAvatar: !s.showAvatar },
                  !s.showAvatar ? '已在桌面显示蜂场主形象' : '已隐藏桌面蜂场主形象',
                )
              }
            >
              {s.showAvatar ? '👁 桌面立绘：显示中' : '◌ 桌面立绘：已隐藏'}
            </button>
          </div>
        </div>

        {/* 5-Card Visual Avatar Selector */}
        <div className="avatar-cards-grid">
          {AVATAR_ORDER.map((aid: AvatarId) => {
            const meta = snapshot.catalog.avatars?.[aid];
            const isSelected = s.avatarId === aid;
            const isCustom = aid === 'custom';
            const imgUrl = avatarSrc(aid, s.customAvatarDataUrl);
            const displayName = isCustom
              ? s.customAvatarName || '自定义博士'
              : meta?.name ?? aid;
            const accent = meta?.accentColor ?? '#f8e081';

            return (
              <div
                key={aid}
                className={`avatar-card ${isSelected ? 'is-selected' : ''} ${
                  isCustom ? 'is-custom-card' : ''
                }`}
                style={{ '--avatar-accent': accent } as React.CSSProperties}
                onClick={() => {
                  if (isCustom && !s.customAvatarDataUrl) {
                    fileInputRef.current?.click();
                    return;
                  }
                  updateSetting({ avatarId: aid }, `蜂场主形象已切换为：${displayName}`);
                }}
              >
                <div className="avc-top">
                  <span
                    className="avc-faction-pill"
                    style={{ borderColor: accent, color: accent }}
                  >
                    {meta?.factionTag ?? '自定义'}
                  </span>
                  {isSelected && <span className="avc-active-badge">✓ 出战中</span>}
                </div>

                <div className="avc-portrait-stage">
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt={displayName}
                      className={isCustom ? 'avc-custom-photo' : 'avc-pixel-sprite'}
                      draggable={false}
                    />
                  ) : (
                    <div className="avc-upload-placeholder">
                      <span>+</span>
                      <small>上传本地图片</small>
                    </div>
                  )}
                </div>

                <div className="avc-name">{displayName}</div>
                <div className="avc-title">{meta?.title ?? '上传 PNG/JPG/WebP 头像'}</div>
                <p className="avc-quote">
                  {meta?.quote
                    ? `「${meta.quote}」`
                    : '「支持任意本地照片/OC/二创图，自动裁剪至 128×128 轻量化保存！」'}
                </p>

                {isCustom && (
                  <button
                    type="button"
                    className="prts-btn prts-btn--gold prts-btn--xs prts-btn--full"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                  >
                    📁 {s.customAvatarDataUrl ? '更换自定义图片' : '选择本地图片上传'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Hidden file input + Custom Name & Upload Controls */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          style={{ display: 'none' }}
          onChange={handleAvatarFileChange}
        />

        <div className="avatar-custom-bar">
          <div className="acb-field">
            <label htmlFor="custom-avatar-name">自定义形象称号：</label>
            <input
              id="custom-avatar-name"
              className="prts-input"
              maxLength={16}
              value={customNameDraft}
              onChange={(e) => setCustomNameDraft(e.target.value)}
              onBlur={commitCustomName}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitCustomName();
              }}
            />
            <button className="prts-btn prts-btn--ghost prts-btn--xs" onClick={commitCustomName}>
              保存称号
            </button>
          </div>
          <div className="acb-hint">
            提示：选择<strong>黍</strong>互动可额外获 +3 花粉祝福；选择新六星<strong>莫菲丝</strong>可听梦城堡与卡尔顿彩蛋台词！
          </div>
          {uploadError && <span className="txt-red">{uploadError}</span>}
        </div>
      </section>

      {/* MIDDLE TWO-COLUMN: DESKTOP PET SETTINGS + LIFETIME STATS */}
      <div className="archive-top-grid">
        {/* Desktop Pet Settings */}
        <section className="archive-card">
          <div className="section-head">
            <div>
              <div className="pane-kicker mono">SYSTEM CONFIG // DESKTOP OVERLAY</div>
              <h2 className="section-title">桌宠与终端设置</h2>
            </div>
          </div>

          <div className="settings-list">
            <TacticalToggle
              label="桌宠始终置顶 (Always on Top)"
              desc="让桌面蜜蜂、蜂箱、花朵与蜂场主形象始终显示在其他窗口上方。"
              checked={s.alwaysOnTop}
              onChange={(v) => updateSetting({ alwaysOnTop: v })}
            />
            <TacticalToggle
              label="鼠标穿透锁定（防误触）"
              desc="开启后整个桌面透明层完全穿透，不影响办公与游戏点击。"
              checked={s.clickThroughLock}
              accent="gold"
              onChange={(v) => updateSetting({ clickThroughLock: v })}
            />
            <TacticalToggle
              label="锁定桌面布局（禁止拖拽）"
              desc="锁定蜂箱、花卉与蜂场主坐标，防止点击抚摸时误拖走。"
              checked={s.layoutLocked}
              onChange={(v) => updateSetting({ layoutLocked: v })}
            />
            <TacticalToggle
              label="隐藏桌面小蜜蜂浮层"
              desc="临时隐藏透明桌面层；主进程模拟仍持续采蜜运行。"
              checked={s.petHidden}
              accent="gold"
              onChange={(v) => updateSetting({ petHidden: v })}
            />
            <TacticalToggle
              label="显示 PRTS 与干员冒泡语录"
              desc="在桌面上展示小蜜蜂、Ave Mujica 彩蛋与蜂场主互动气泡。"
              checked={s.showSpeechBubbles}
              onChange={(v) => updateSetting({ showSpeechBubbles: v })}
            />
            <TacticalToggle
              label="显示冰蜂巢低温警报"
              desc="当冰蜂巢蜜蜂受寒或冻结时弹出醒目提示。"
              checked={s.showFrostAlerts}
              onChange={(v) => updateSetting({ showFrostAlerts: v })}
            />
            <TacticalToggle
              label="清爽桌面飘字模式"
              desc="蜜蜂较多时过滤常规小额采蜜飘字，仅突出显示暴击、冰蜜、解冻、空投、弹反与卡尔顿爆裂。"
              checked={s.cozyFloatingText !== false}
              onChange={(v) => updateSetting({ cozyFloatingText: v })}
            />
            <TacticalToggle
              label="PRTS 复古战术音效"
              desc="抚摸、采购、晋升、合成、脉冲解冻、Ave Mujica 钢琴琶音与只狼弹反「铛!」实时反馈。"
              checked={s.soundEnabled !== false && !s.muted}
              accent="gold"
              onChange={(v) => {
                updateSetting({ soundEnabled: v, muted: !v });
                if (v) {
                  playSfx('click', {
                    soundEnabled: true,
                    muted: false,
                    soundVolume: s.soundVolume ?? 0.45,
                  });
                }
              }}
            />

            <div className="setting-row setting-row--slider">
              <div className="setting-info">
                <div className="setting-label">
                  战术音效音量{' '}
                  <strong className="mono txt-gold">
                    {Math.round((s.soundVolume ?? 0.45) * 100)}%
                  </strong>
                </div>
                <div className="setting-desc">自由调节 Web Audio 合成音效音量（支持点击试听）。</div>
              </div>
              <div className="scale-slider-controls">
                <input
                  type="range"
                  className="prts-slider"
                  min={0}
                  max={1}
                  step={0.05}
                  value={s.soundVolume ?? 0.45}
                  onChange={(e) => updateSetting({ soundVolume: parseFloat(e.target.value) })}
                />
                <button
                  className="prts-btn prts-btn--gold prts-btn--xs"
                  onClick={() =>
                    playSfx('mission', {
                      soundEnabled: true,
                      muted: false,
                      soundVolume: s.soundVolume ?? 0.45,
                    })
                  }
                >
                  🔊 试听
                </button>
              </div>
            </div>
            <TacticalToggle
              label="暂停蜂群模拟运行"
              desc="暂停时间推进（采蜜、寒冷累积、FEVER 与空投均暂停）。"
              checked={snapshot.paused}
              accent="red"
              onChange={(v) =>
                onDispatch(
                  { type: 'SET_PAUSED', paused: v },
                  v ? '蜂群模拟已暂停' : '蜂群模拟已恢复',
                )
              }
            />

            <div className="setting-row setting-row--slider">
              <div className="setting-info">
                <div className="setting-label">
                  桌面精灵缩放倍率{' '}
                  <strong className="mono txt-cyan">{s.petScale.toFixed(2)}×</strong>
                </div>
                <div className="setting-desc">
                  自由调节桌面蜜蜂、蜂箱、花朵与蜂场主像素尺寸（0.75× ~ 1.50×）。
                </div>
              </div>
              <div className="scale-slider-controls">
                <input
                  type="range"
                  className="prts-slider"
                  min={0.75}
                  max={1.5}
                  step={0.05}
                  value={s.petScale}
                  onChange={(e) => updateSetting({ petScale: parseFloat(e.target.value) })}
                />
                <button
                  className="prts-btn prts-btn--ghost prts-btn--xs"
                  onClick={() => updateSetting({ petScale: 1.0 })}
                >
                  重置 1.0×
                </button>
              </div>
            </div>
          </div>

          <div className="system-danger-bar">
            {!confirmReset ? (
              <button
                className="prts-btn prts-btn--danger-ghost prts-btn--sm"
                onClick={() => setConfirmReset(true)}
              >
                重置存档数据
              </button>
            ) : (
              <div className="reset-confirm-group">
                <span className="reset-warn-txt">确认清空所有进度？不可撤销！</span>
                <button
                  className="prts-btn prts-btn--danger prts-btn--sm"
                  onClick={() => {
                    onDispatch({ type: 'RESET_SAVE' }, '存档已重置，欢迎重新开始养蜂！');
                    setConfirmReset(false);
                  }}
                >
                  确认重置
                </button>
                <button
                  className="prts-btn prts-btn--ghost prts-btn--sm"
                  onClick={() => setConfirmReset(false)}
                >
                  取消
                </button>
              </div>
            )}

            <button
              className="prts-btn prts-btn--danger prts-btn--sm"
              title="自动保存当前存档并完全退出桌宠程序"
              onClick={() => window.arkBee.quitApp()}
            >
              ⏻ 保存并彻底退出应用
            </button>
          </div>
        </section>

        {/* Lifetime Telemetry Stats (v2.0 expanded) */}
        <section className="archive-card">
          <div className="section-head">
            <div>
              <div className="pane-kicker mono">LIFETIME TELEMETRY // STATISTICS</div>
              <h2 className="section-title">罗德岛蜂群累计数据</h2>
            </div>
            <span className="cap-badge mono">运行时长 {formatDuration(st.playTimeSec)}</span>
          </div>

          <div className="stats-grid">
            <div className="stat-tile is-honey">
              <img src={spriteSrc(ICON_SPRITES.honey)} alt="蜂蜜" className="px-img-24" />
              <div>
                <div className="stat-tile-lbl">累计收获蜂蜜</div>
                <div className="stat-tile-val mono txt-gold">{formatNum(st.totalHoneyEarned)}</div>
              </div>
            </div>

            <div className="stat-tile is-pollen">
              <img src={spriteSrc(ICON_SPRITES.pollen)} alt="花粉" className="px-img-24" />
              <div>
                <div className="stat-tile-lbl">累计收获花粉</div>
                <div className="stat-tile-val mono txt-amber">{formatNum(st.totalPollenEarned)}</div>
              </div>
            </div>

            <div className="stat-tile is-ice">
              <img src={spriteSrc(ICON_SPRITES.iceHoney)} alt="冰蜂蜜" className="px-img-24" />
              <div>
                <div className="stat-tile-lbl">累计酿造冰蜂蜜</div>
                <div className="stat-tile-val mono txt-ice">{formatNum(st.totalIceHoneyEarned)}</div>
              </div>
            </div>

            <div className="stat-tile">
              <img src={spriteSrc(ICON_SPRITES.skillPoints)} alt="点数" className="px-img-24" />
              <div>
                <div className="stat-tile-lbl">已购研发点数</div>
                <div className="stat-tile-val mono txt-cyan">
                  {st.skillPointsBoughtHoney + st.skillPointsBoughtIce}
                  <small>
                    {' '}
                    (蜜{st.skillPointsBoughtHoney} / 冰{st.skillPointsBoughtIce})
                  </small>
                </div>
              </div>
            </div>

            <div className="stat-tile">
              <span className="stat-tile-glyph">✦</span>
              <div>
                <div className="stat-tile-lbl">累计采蜜航次</div>
                <div className="stat-tile-val mono">{formatNum(st.totalHarvests)}</div>
              </div>
            </div>

            <div className="stat-tile">
              <span className="stat-tile-glyph txt-red">◎</span>
              <div>
                <div className="stat-tile-lbl">精准暴击次数</div>
                <div className="stat-tile-val mono txt-red">{formatNum(st.totalCrits)}</div>
              </div>
            </div>

            <div className="stat-tile">
              <span className="stat-tile-glyph txt-ice">🔥</span>
              <div>
                <div className="stat-tile-lbl">累计搓暖 / 抚摸</div>
                <div className="stat-tile-val mono">
                  <span className="txt-ice">{formatNum(st.totalThaws)}</span> /{' '}
                  <span className="txt-gold">{formatNum(st.totalPets)}</span>
                </div>
              </div>
            </div>

            <div className="stat-tile">
              <img src={spriteSrc(ICON_SPRITES.fever)} alt="FEVER" className="px-img-24" />
              <div>
                <div className="stat-tile-lbl">FEVER / 合成 / 开箱</div>
                <div className="stat-tile-val mono">
                  <span className="txt-red">{st.totalFeverTriggers ?? 0}</span> /{' '}
                  <span className="txt-violet">{st.totalEquipMerges ?? 0}</span> /{' '}
                  <span className="txt-gold">{st.totalCratesOpened ?? 0}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="easter-egg-memo">
            <div className="memo-tag mono">PRTS MEMO // TO DR. HESHUANG</div>
            <p>
              致热爱泰拉与养蜂事业的<strong>合霜博士</strong>：v2.0 卫戍协议现已集结 7 大阵营、13 项特质、神话锻造与 Ave Mujica 颂乐人偶——「就算谢拉格寒潮来袭，五人 FEVER 狂潮也能一秒震碎全箱冰块，蜜蜂绝对不会全冻死了！」
            </p>
          </div>
        </section>
      </div>

      {/* BOTTOM: SWITCHABLE CODEX (蜜蜂干员 5 | 核心盟约 8 | 次级特质 13) */}
      <section className="archive-card">
        <div className="section-head">
          <div>
            <div className="pane-kicker mono">STRONGHOLD ENCYCLOPEDIA // CODEX</div>
            <h2 className="section-title">干员与卫戍盟约图鉴</h2>
          </div>

          <div className="armory-filter-tabs">
            <button
              className={`armory-filter-btn ${codexTab === 'bees' ? 'is-active' : ''}`}
              onClick={() => setCodexTab('bees')}
            >
              蜜蜂干员 (5)
            </button>
            <button
              className={`armory-filter-btn ${codexTab === 'core' ? 'is-active' : ''}`}
              onClick={() => setCodexTab('core')}
            >
              核心大盟约 (7+1)
            </button>
            <button
              className={`armory-filter-btn ${codexTab === 'sub' ? 'is-active' : ''}`}
              onClick={() => setCodexTab('sub')}
            >
              次级特质盟约 (13)
            </button>
          </div>
        </div>

        {/* Sub-tab 1: 5 Bee Operators */}
        {codexTab === 'bees' && (
          <div className="codex-grid">
            {BEE_ORDER.map((beeType) => {
              const meta = snapshot.catalog.bees[beeType];
              const unlocked = hasTech(snapshot, meta.unlockTech);
              const summary = ownedSummaryByType[beeType];

              return (
                <article
                  key={beeType}
                  className={`codex-card ${!unlocked ? 'is-locked' : ''}`}
                  style={{ '--card-accent': meta.accentColor } as React.CSSProperties}
                >
                  <div className="codex-top">
                    <div className="codex-portrait">
                      <PixelSprite
                        spriteId={meta.spriteId}
                        flapSpriteId={meta.flapSpriteId}
                        alt={meta.name}
                        size={56}
                        animateOnHover
                        elite={summary.maxElite}
                        showEliteBadge={summary.count > 0 && summary.maxElite > 0}
                      />
                    </div>
                    <div className="codex-head-info">
                      <div className="codex-title-row">
                        <h3>{meta.name}</h3>
                        <span
                          className="pact-badge"
                          style={{ borderColor: meta.accentColor, color: meta.accentColor }}
                        >
                          {meta.pact}
                        </span>
                      </div>
                      <div className="codex-sub-row mono">
                        <span>代号：{meta.codename}</span>
                        <span>·</span>
                        <span>{unlocked ? `在编 ${summary.count} 只` : '未解锁协议'}</span>
                      </div>
                      <div className="codex-base-stats mono">
                        <span>周期 {meta.baseCycleSec.toFixed(1)}s</span>
                        <span>花蜜 {meta.baseNectar}</span>
                        <span>花粉 {meta.basePollen}</span>
                        <span>
                          暴击 {formatPercent(meta.baseCritChance)}/{meta.baseCritMult}×
                        </span>
                      </div>
                    </div>
                  </div>

                  <blockquote className="codex-quote">{BEE_LORE_QUOTES[beeType]}</blockquote>

                  <div className="codex-traits">
                    {([0, 1, 2] as const).map((tier) => (
                      <div key={tier} className="codex-trait-line">
                        <span className={`trait-tier-tag mono is-e${tier}`}>E{tier}</span>
                        <span>{meta.traitSummary[tier]}</span>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Sub-tab 2: 7 Core Covenants + Rhodes */}
        {codexTab === 'core' && (
          <div className="codex-grid">
            {CORE_COVENANT_ORDER.map((fid) => {
              const fMeta = snapshot.catalog.factions?.[fid];
              if (!fMeta) return null;
              const ownedCount = snapshot.bees.filter((b) => b.faction === fid).length;
              return (
                <article
                  key={fid}
                  className={`codex-card ${fid === 'avemujica' ? 'is-avemujica-codex' : ''}`}
                  style={{ '--card-accent': fMeta.accentColor } as React.CSSProperties}
                >
                  <div className="codex-top">
                    <div className="codex-portrait codex-portrait--sm">
                      <img
                        src={factionSpriteSrc(fid)}
                        alt={fMeta.name}
                        className="px-img-40"
                        draggable={false}
                      />
                    </div>
                    <div className="codex-head-info">
                      <div className="codex-title-row">
                        <h3>{fMeta.name}</h3>
                        <span className="mono cap-badge">
                          档位 {fMeta.thresholds[0]} / {fMeta.thresholds[1]}
                        </span>
                      </div>
                      <div className="codex-sub-row mono">
                        <span>{fMeta.englishName}</span>
                        <span>·</span>
                        <span>当前拥有 {ownedCount} 只</span>
                      </div>
                    </div>
                  </div>
                  <p className="sbc-desc">{fMeta.description}</p>
                  <div className="codex-traits">
                    <div className="codex-trait-line">
                      <span className="trait-tier-tag mono is-e1">({fMeta.thresholds[0]})</span>
                      <span>{fMeta.tierDescriptions[0]}</span>
                    </div>
                    <div className="codex-trait-line">
                      <span className="trait-tier-tag mono is-e2">({fMeta.thresholds[1]})</span>
                      <span>{fMeta.tierDescriptions[1]}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Sub-tab 3: 13 Sub-Covenants */}
        {codexTab === 'sub' && (
          <div className="sub-codex-grid">
            {SUB_COVENANT_ORDER.map((sid) => {
              const sMeta = snapshot.catalog.subCovenants?.[sid];
              if (!sMeta) return null;
              return (
                <article
                  key={sid}
                  className="sub-codex-card"
                  style={{ '--card-accent': sMeta.accentColor } as React.CSSProperties}
                >
                  <div className="scc-head">
                    <strong style={{ color: sMeta.accentColor }}>◆ {sMeta.name}</strong>
                    <span className="mono scc-thresh">
                      阈值 {sMeta.thresholds.join(' / ')}
                    </span>
                  </div>
                  <p className="scc-desc">{sMeta.description}</p>
                  <div className="codex-traits">
                    {sMeta.tierDescriptions.map((td, idx) => (
                      <div key={idx} className="codex-trait-line">
                        <span className="trait-tier-tag mono is-e1">
                          ({sMeta.thresholds[idx] ?? idx + 1})
                        </span>
                        <span>{td}</span>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
