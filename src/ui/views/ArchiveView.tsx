import React, { useEffect, useMemo, useState } from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import type {
  BeeType,
  DesktopSettings,
  EliteTier,
  GameAction,
  GameSnapshot,
} from '../../shared/types';
import {
  BEE_LORE_QUOTES,
  BEE_ORDER,
  formatDuration,
  formatNum,
  formatPercent,
  hasTech,
  spriteSrc,
} from '../utils/format';
import { PixelSprite } from '../components/PixelSprite';

export interface ArchiveViewProps {
  snapshot: GameSnapshot;
  onDispatch: (action: GameAction, successMsg?: string) => void;
}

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

  useEffect(() => {
    if (!confirmReset) return;
    const t = setTimeout(() => setConfirmReset(false), 6000);
    return () => clearTimeout(t);
  }, [confirmReset]);

  const updateSetting = (patch: Partial<DesktopSettings>) => {
    onDispatch({ type: 'UPDATE_SETTINGS', patch });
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

  return (
    <div className="scroll-view archive-view">
      {/* TOP TWO-COLUMN: DESKTOP PET SETTINGS + LIFETIME STATS */}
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
              desc="让桌面蜜蜂、蜂箱与花朵始终显示在其他窗口上方。"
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
              desc="锁定蜂箱与花卉坐标，防止点击抚摸蜜蜂时误拖走蜂箱。"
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
              desc="在桌面上展示小蜜蜂俏皮对话与低温提醒气泡。"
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
              label="暂停蜂群模拟运行"
              desc="暂停时间推进（采蜜、寒冷累积与空投均暂停）。"
              checked={snapshot.paused}
              accent="red"
              onChange={(v) =>
                onDispatch({ type: 'SET_PAUSED', paused: v }, v ? '蜂群模拟已暂停' : '蜂群模拟已恢复')
              }
            />

            {/* Pet Scale Slider */}
            <div className="setting-row setting-row--slider">
              <div className="setting-info">
                <div className="setting-label">
                  桌面精灵缩放倍率{' '}
                  <strong className="mono txt-cyan">{s.petScale.toFixed(2)}×</strong>
                </div>
                <div className="setting-desc">自由调节桌面蜜蜂、蜂箱与花朵像素尺寸（0.75× ~ 1.50×）。</div>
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

          {/* Danger / Lifecycle Actions */}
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

        {/* Lifetime Telemetry Stats */}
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
                <div className="stat-tile-lbl">累计搓暖解冻</div>
                <div className="stat-tile-val mono txt-ice">{formatNum(st.totalThaws)}</div>
              </div>
            </div>

            <div className="stat-tile">
              <span className="stat-tile-glyph txt-gold">💛</span>
              <div>
                <div className="stat-tile-lbl">累计抚摸互动</div>
                <div className="stat-tile-val mono txt-gold">{formatNum(st.totalPets)}</div>
              </div>
            </div>
          </div>

          <div className="easter-egg-memo">
            <div className="memo-tag mono">PRTS MEMO // TO DR. HESHUANG</div>
            <p>
              致热爱泰拉与养蜂事业的<strong>合霜博士</strong>：谢拉格冰蜂巢虽然产出珍稀冰蜂蜜，但切记及时放好坚守蜜蜂、加装源石暖炉或亲手点冰块搓暖——「小心蜜蜂全冻死了！」
            </p>
          </div>
        </section>
      </div>

      {/* BOTTOM: BEE OPERATOR CODEX */}
      <section className="archive-card">
        <div className="section-head">
          <div>
            <div className="pane-kicker mono">OPERATOR CODEX // 5 GUARDIAN CLASSES</div>
            <h2 className="section-title">蜜蜂干员档案图鉴</h2>
          </div>
          <span className="garden-hint">悬停立绘可预览振翅动作</span>
        </div>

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
      </section>
    </div>
  );
}
