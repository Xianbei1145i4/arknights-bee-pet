import React, { useMemo, useState } from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import type { PanelTabId } from '../../shared/ipc';
import {
  HIVE_COLS,
  HIVE_SLOTS,
  MAX_HIVES,
  type BeeEntity,
  type EquipInstance,
  type GameAction,
  type GameSnapshot,
  type SynergyKind,
} from '../../shared/types';
import {
  beeSpriteId,
  canAfford,
  factionSpriteSrc,
  formatCompactRate,
  formatNum,
  formatPercent,
  formatRate,
  getEquipDisplayName,
  hasTech,
  HIVE_SHORT_TAG,
  spriteSrc,
  SYNERGY_META,
} from '../utils/format';
import { BeeInspector } from '../components/BeeInspector';
import { CostPills } from '../components/CostPills';
import { PixelSprite } from '../components/PixelSprite';
import { SynergyOverlay } from '../components/SynergyOverlay';

export interface HivesViewProps {
  snapshot: GameSnapshot;
  selectedBeeId: string | null;
  onSelectBee: (beeId: string | null) => void;
  onDispatch: (action: GameAction, successMsg?: string) => void;
  onNavigateTab: (tab: PanelTabId) => void;
}

interface DragPayload {
  source: 'slot' | 'bench';
  beeId: string;
  fromSlot?: number;
}

const SYNERGY_LEGEND_ORDER: SynergyKind[] = ['swift', 'assist', 'steadfast', 'precision'];

function slotCoordLabel(slot: number): string {
  const rowChar = ['A', 'B', 'C'][Math.floor(slot / HIVE_COLS)] ?? 'A';
  const colNum = (slot % HIVE_COLS) + 1;
  return `${rowChar}${colNum}`;
}

export function HivesView({
  snapshot,
  selectedBeeId,
  onSelectBee,
  onDispatch,
  onNavigateTab,
}: HivesViewProps): React.ReactElement {
  const [swapMode, setSwapMode] = useState(false);
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);
  const [highlightKind, setHighlightKind] = useState<SynergyKind | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  const [dragOverBench, setDragOverBench] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');

  // Determine active selected hive cleanly
  const selectedHive = useMemo(() => {
    if (snapshot.selectedHiveId) {
      const found = snapshot.hives.find((h) => h.id === snapshot.selectedHiveId);
      if (found) return found;
    }
    return snapshot.hives[0] ?? null;
  }, [snapshot.hives, snapshot.selectedHiveId]);

  const hiveComputed = selectedHive ? snapshot.computedHives[selectedHive.id] ?? null : null;
  const hiveMeta = selectedHive ? snapshot.catalog.hives[selectedHive.type] : null;

  const equipById = useMemo(() => {
    const map = new Map<string, EquipInstance>();
    for (const inst of snapshot.equipInventory ?? []) {
      map.set(inst.id, inst);
    }
    return map;
  }, [snapshot.equipInventory]);

  // Map 12 slots for selected hive
  const slotBees = useMemo<(BeeEntity | null)[]>(() => {
    const arr: (BeeEntity | null)[] = Array(HIVE_SLOTS).fill(null);
    if (!selectedHive) return arr;
    for (const bee of snapshot.bees) {
      if (
        bee.hiveId === selectedHive.id &&
        bee.slotIndex !== null &&
        bee.slotIndex >= 0 &&
        bee.slotIndex < HIVE_SLOTS
      ) {
        arr[bee.slotIndex] = bee;
      }
    }
    return arr;
  }, [snapshot.bees, selectedHive]);

  const benchBees = useMemo(
    () => snapshot.bees.filter((b) => b.hiveId === null),
    [snapshot.bees],
  );

  const selectedBee = useMemo(
    () => (selectedBeeId ? snapshot.bees.find((b) => b.id === selectedBeeId) ?? null : null),
    [snapshot.bees, selectedBeeId],
  );

  const selectedSlotInHive =
    selectedBee && selectedHive && selectedBee.hiveId === selectedHive.id
      ? selectedBee.slotIndex
      : null;

  // Core & Sub Covenants to show in the Covenant Synergy Bar
  const visibleCoreCovenants = useMemo(() => {
    const list = (hiveComputed?.activeCoreCovenants ?? []).filter((c) => c.count > 0);
    return [...list].sort((a, b) => b.tier - a.tier || b.count - a.count);
  }, [hiveComputed?.activeCoreCovenants]);

  const visibleSubCovenants = useMemo(() => {
    const list = (hiveComputed?.activeSubCovenants ?? []).filter((s) => s.count > 0);
    return [...list].sort((a, b) => b.tier - a.tier || b.count - a.count);
  }, [hiveComputed?.activeSubCovenants]);

  const showFeverBar = Boolean(
    hiveComputed &&
      (hiveComputed.feverActive ||
        hiveComputed.fever > 0 ||
        visibleCoreCovenants.some((c) => c.id === 'avemujica')),
  );

  const findFirstEmptySlot = (): number | null => {
    for (let i = 0; i < HIVE_SLOTS; i++) {
      if (!slotBees[i]) return i;
    }
    return null;
  };

  const handleQuickDeployBenchBee = (beeId: string) => {
    if (!selectedHive) return;
    const empty = findFirstEmptySlot();
    if (empty === null) {
      onDispatch(
        { type: 'SELECT_HIVE', hiveId: selectedHive.id },
        '当前蜂箱 12 格已满，请先切换空余蜂箱或腾出格位',
      );
      return;
    }
    onDispatch(
      { type: 'PLACE_BEE', beeId, hiveId: selectedHive.id, slotIndex: empty },
      `已部署至 ${selectedHive.name} · ${slotCoordLabel(empty)}`,
    );
  };

  const handleSlotClick = (slotIdx: number, e: React.MouseEvent) => {
    if (!selectedHive) return;
    const occupant = slotBees[slotIdx];

    if (selectedSlotInHive !== null && (swapMode || e.shiftKey)) {
      if (selectedSlotInHive !== slotIdx) {
        onDispatch({
          type: 'SWAP_SLOTS',
          hiveId: selectedHive.id,
          slotA: selectedSlotInHive,
          slotB: slotIdx,
        });
      }
      setSwapMode(false);
      return;
    }

    if (!occupant && selectedBee) {
      if (selectedBee.hiveId === selectedHive.id && selectedBee.slotIndex !== null) {
        onDispatch({
          type: 'SWAP_SLOTS',
          hiveId: selectedHive.id,
          slotA: selectedBee.slotIndex,
          slotB: slotIdx,
        });
      } else {
        onDispatch({
          type: 'PLACE_BEE',
          beeId: selectedBee.id,
          hiveId: selectedHive.id,
          slotIndex: slotIdx,
        });
      }
      setSwapMode(false);
      return;
    }

    if (occupant) {
      onSelectBee(occupant.id);
    } else {
      onSelectBee(null);
    }
  };

  const handleDragStartSlot = (e: React.DragEvent, bee: BeeEntity, slotIdx: number) => {
    const payload: DragPayload = { source: 'slot', beeId: bee.id, fromSlot: slotIdx };
    e.dataTransfer.setData('application/json', JSON.stringify(payload));
    e.dataTransfer.effectAllowed = 'move';
    onSelectBee(bee.id);
  };

  const handleDragStartBench = (e: React.DragEvent, bee: BeeEntity) => {
    const payload: DragPayload = { source: 'bench', beeId: bee.id };
    e.dataTransfer.setData('application/json', JSON.stringify(payload));
    e.dataTransfer.effectAllowed = 'move';
    onSelectBee(bee.id);
  };

  const handleDropOnSlot = (e: React.DragEvent, targetSlot: number) => {
    e.preventDefault();
    setDragOverSlot(null);
    if (!selectedHive) return;
    try {
      const raw = e.dataTransfer.getData('application/json');
      if (!raw) return;
      const payload = JSON.parse(raw) as DragPayload;
      if (payload.source === 'slot' && typeof payload.fromSlot === 'number') {
        if (payload.fromSlot !== targetSlot) {
          onDispatch({
            type: 'SWAP_SLOTS',
            hiveId: selectedHive.id,
            slotA: payload.fromSlot,
            slotB: targetSlot,
          });
        }
      } else if (payload.source === 'bench') {
        onDispatch({
          type: 'PLACE_BEE',
          beeId: payload.beeId,
          hiveId: selectedHive.id,
          slotIndex: targetSlot,
        });
      }
    } catch {
      // Ignore invalid drag payload
    }
  };

  const handleDropOnBench = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverBench(false);
    try {
      const raw = e.dataTransfer.getData('application/json');
      if (!raw) return;
      const payload = JSON.parse(raw) as DragPayload;
      if (payload.source === 'slot') {
        onDispatch({ type: 'UNASSIGN_BEE', beeId: payload.beeId });
      }
    } catch {
      // Ignore
    }
  };

  const commitHiveRename = () => {
    if (!selectedHive) return;
    const trimmed = nameDraft.trim();
    if (trimmed && trimmed !== selectedHive.name) {
      onDispatch({ type: 'RENAME_HIVE', hiveId: selectedHive.id, name: trimmed });
    }
    setEditingName(false);
  };

  const lockHintForIndex = (idx: number): string => {
    if (idx < 4) return '编制扩充 I';
    if (idx < 6) return '编制扩充 II';
    return '编制扩充 III';
  };

  const warmerTechUnlocked = hasTech(snapshot, 'unlock_warmer');
  const canAffordWarmer = canAfford(snapshot.currencies, snapshot.pricing.warmerCost);

  // v2.1 Ice Hive 10s Thermal Defrost-5 Valve telemetry
  const autoDefrostRemainingSec = Math.max(
    0,
    10 - (hiveComputed?.autoDefrostTimer ?? selectedHive?.autoDefrostTimer ?? 0),
  );
  const defrost5CdSec = Math.max(
    0,
    ((hiveComputed?.defrost5CooldownUntil ?? selectedHive?.defrost5CooldownUntil ?? 0) -
      snapshot.now) /
      1000,
  );

  // v2.0 Soulsborne Crisis telemetry
  const souls = snapshot.souls;
  const bonfireFuelPct = Math.min(100, Math.max(0, Math.round(souls.bonfireFuel)));
  const bonfireLitSec = Math.max(0, (souls.bonfireLitUntil - snapshot.now) / 1000);
  const estusCdSec = Math.max(0, (souls.estusCooldownUntil - snapshot.now) / 1000);
  const estusHasteSec = Math.max(0, (souls.estusHasteUntil - snapshot.now) / 1000);
  const invaderLeftSec = souls.invader
    ? Math.max(0, (souls.invader.expiresAt - snapshot.now) / 1000)
    : 0;
  const lostSoulsLeftSec = souls.lostSouls
    ? Math.max(0, (souls.lostSouls.expiresAt - snapshot.now) / 1000)
    : 0;
  const canAffordKindle = canAfford(snapshot.currencies, snapshot.pricing.kindleBonfireCost);
  const showSoulsStrip =
    souls.difficulty === 'souls' ||
    souls.bonfireFuel < 100 ||
    bonfireLitSec > 0 ||
    estusHasteSec > 0 ||
    Boolean(souls.invader) ||
    Boolean(souls.lostSouls);

  return (
    <div className="hives-layout">
      {/* LEFT COLUMN: 3×3 Hive Tactical Overview (Max 9 Hives) */}
      <aside className="hives-left-pane">
        <div className="pane-header">
          <div>
            <div className="pane-kicker mono">APIARY MATRIX // 3×3</div>
            <h3 className="pane-title">蜂箱编队总览</h3>
          </div>
          <span className="cap-badge mono">
            {snapshot.hives.length}/{snapshot.hiveCap}
            <small> · 上限{MAX_HIVES}</small>
          </span>
        </div>

        <div className="hive-matrix-3x3">
          {Array.from({ length: MAX_HIVES }).map((_, idx) => {
            const hive = snapshot.hives[idx] ?? null;
            if (hive) {
              const hStats = snapshot.computedHives[hive.id];
              const hMeta = snapshot.catalog.hives[hive.type];
              const isSelected = selectedHive?.id === hive.id;
              const hasAlert = (hStats?.frozenCount ?? 0) > 0;
              const hasChill = !hasAlert && (hStats?.chilledCount ?? 0) > 0;
              const hasFever = Boolean(hStats?.feverActive || (hStats?.fever ?? 0) >= 80);

              return (
                <button
                  key={hive.id}
                  className={`hive-tile hive-tile--${hive.type} ${
                    isSelected ? 'is-selected' : ''
                  } ${hasAlert ? 'has-frost-alert' : ''} ${
                    hStats?.feverActive ? 'is-fever-tile' : ''
                  }`}
                  onClick={() => {
                    setSwapMode(false);
                    onDispatch({ type: 'SELECT_HIVE', hiveId: hive.id });
                  }}
                >
                  <div className="hive-tile-top">
                    <span className="hive-idx mono">0{idx + 1}</span>
                    <span className={`hive-type-tag is-${hive.type}`}>
                      {HIVE_SHORT_TAG[hive.type]}
                    </span>
                  </div>

                  <div className="hive-tile-sprite">
                    <PixelSprite spriteId={hMeta.spriteId} alt={hive.name} size={30} />
                    {hStats?.swiftTier3Active && (
                      <span className="hive-mini-swift" title="灵巧三阶 8向共振已激活">
                        ⚡8
                      </span>
                    )}
                    {hasFever && !hasAlert && (
                      <span
                        className="hive-frost-pip is-fever-pip"
                        title={hStats?.feverActive ? 'FEVER TIME 演出中!' : 'FEVER 已就绪!'}
                      >
                        ♫
                      </span>
                    )}
                    {hasAlert && (
                      <span className="hive-frost-pip is-frozen" title="有蜜蜂已冻结！">
                        ❄{hStats?.frozenCount}
                      </span>
                    )}
                    {hasChill && !hasFever && (
                      <span className="hive-frost-pip is-chilled" title="有蜜蜂受寒">
                        ❄
                      </span>
                    )}
                  </div>

                  <div className="hive-tile-foot">
                    <span className="hive-occ mono">
                      {hStats?.beeCount ?? 0}/{HIVE_SLOTS}
                    </span>
                    <span
                      className={`hive-rate mono ${
                        hive.type === 'ice' && (hStats?.estIceHoneyPerSec ?? 0) > 0
                          ? 'is-ice'
                          : ''
                      }`}
                    >
                      {hive.type === 'ice' && (hStats?.estIceHoneyPerSec ?? 0) > 0
                        ? `❄${formatCompactRate(hStats?.estIceHoneyPerSec ?? 0)}`
                        : formatCompactRate(hStats?.estHoneyPerSec ?? 0)}
                    </span>
                  </div>
                </button>
              );
            }

            const isUnlockedSlot = idx < snapshot.hiveCap;
            if (isUnlockedSlot) {
              return (
                <button
                  key={`empty-${idx}`}
                  className="hive-tile hive-tile--empty"
                  onClick={() => onNavigateTab('shop')}
                  title="前往采购中心建造新蜂箱"
                >
                  <span className="hive-idx mono">0{idx + 1}</span>
                  <span className="hive-empty-plus">+</span>
                  <span className="hive-empty-lbl">建造蜂箱</span>
                </button>
              );
            }

            return (
              <button
                key={`locked-${idx}`}
                className="hive-tile hive-tile--locked"
                onClick={() => onNavigateTab('tech')}
                title={`需在协议研发解锁「${lockHintForIndex(idx)}」`}
              >
                <span className="hive-idx mono">0{idx + 1}</span>
                <span className="hive-lock-ico">🔒</span>
                <span className="hive-lock-lbl">{lockHintForIndex(idx)}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Hive Quick Summary */}
        {selectedHive && hiveMeta && hiveComputed && (
          <div className="hive-summary-card" style={{ borderTopColor: hiveMeta.accentColor }}>
            <div className="hive-summary-name-row">
              {editingName ? (
                <div className="hive-rename-inline">
                  <input
                    className="prts-input"
                    value={nameDraft}
                    maxLength={18}
                    autoFocus
                    onChange={(e) => setNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitHiveRename();
                      if (e.key === 'Escape') setEditingName(false);
                    }}
                    onBlur={commitHiveRename}
                  />
                </div>
              ) : (
                <>
                  <div className="hive-summary-title">{selectedHive.name}</div>
                  <button
                    className="prts-icon-btn"
                    title="重命名蜂箱"
                    onClick={() => {
                      setNameDraft(selectedHive.name);
                      setEditingName(true);
                    }}
                  >
                    ✎
                  </button>
                </>
              )}
            </div>

            <div className="hive-summary-desc">{hiveMeta.description}</div>

            <div className="hive-summary-rates">
              <div className="hs-rate">
                <span>蜂蜜</span>
                <strong className="mono txt-gold">{formatRate(hiveComputed.estHoneyPerSec)}</strong>
              </div>
              <div className="hs-rate">
                <span>花粉</span>
                <strong className="mono txt-amber">
                  {formatRate(hiveComputed.estPollenPerSec)}
                </strong>
              </div>
              {selectedHive.type === 'ice' && (
                <div className="hs-rate">
                  <span>冰蜂蜜</span>
                  <strong className="mono txt-ice">
                    {formatRate(hiveComputed.estIceHoneyPerSec)}
                  </strong>
                </div>
              )}
            </div>

            <div className="hive-summary-actions">
              <button
                className="prts-btn prts-btn--gold prts-btn--sm"
                onClick={() => onNavigateTab('shop')}
              >
                + 卫戍刷牌
              </button>
              <button
                className="prts-btn prts-btn--cyan prts-btn--sm"
                onClick={() => onNavigateTab('armory')}
              >
                装备工坊
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* CENTER COLUMN: Soulsborne Crisis / Thermal Control / FEVER + Covenant Synergy Bar + 4×3 Board + Reserve Bench */}
      <section className="hives-center-pane">
        {/* v2.0 Soulsborne Crisis & Bonfire Control Strip */}
        {showSoulsStrip && (
          <div
            className={`souls-strip ${
              souls.invader
                ? 'is-invaded'
                : souls.bonfireFuel <= 0
                  ? 'is-ash'
                  : souls.bonfireFuel < 35
                    ? 'is-dim'
                    : bonfireLitSec > 0
                      ? 'is-kindled'
                      : ''
            }`}
          >
            <div className="souls-strip-row">
              {/* Bonfire Fuel + Kindle */}
              <div className="souls-bonfire-box">
                <img src={spriteSrc(ICON_SPRITES.bonfire)} alt="传火篝火" className="px-img-20" />
                <div className="souls-fuel-col">
                  <div className="souls-fuel-top">
                    <span className="souls-kicker">
                      {souls.bonfireFuel <= 0
                        ? '⚠ 无火余灰（渗寒 -25%蜜）'
                        : bonfireLitSec > 0
                          ? `🔥 初火旺盛 (${bonfireLitSec.toFixed(0)}s)`
                          : souls.bonfireFuel < 35
                            ? '余火将熄 · 速添薪!'
                            : '初火余温'}
                    </span>
                    <span className="mono souls-fuel-pct">{bonfireFuelPct}%</span>
                  </div>
                  <div className="souls-fuel-track">
                    <div
                      className={`souls-fuel-fill ${
                        bonfireFuelPct === 0
                          ? 'is-out'
                          : bonfireFuelPct < 35
                            ? 'is-low'
                            : ''
                      }`}
                      style={{ width: `${bonfireFuelPct}%` }}
                    />
                  </div>
                </div>
                <button
                  className="souls-ctrl-btn is-kindle"
                  disabled={!canAffordKindle}
                  title="消耗蜂蜜向篝火添薪：+55 燃料、补满 3 瓶原素蜜瓶、全箱驱寒 -20"
                  onClick={() => onDispatch({ type: 'KINDLE_BONFIRE' })}
                >
                  <span>🔥 添薪</span>
                  <CostPills
                    cost={snapshot.pricing.kindleBonfireCost}
                    currencies={snapshot.currencies}
                    compact
                  />
                </button>
              </div>

              {/* Estus Honey Flask */}
              <button
                className={`souls-ctrl-btn is-estus ${estusHasteSec > 0 ? 'is-haste' : ''}`}
                disabled={souls.estusCharges <= 0 || estusCdSec > 0}
                title="痛饮原素蜜瓶：瞬间解冻全部蜂箱 + 10秒 +50% 全局速度（15s 冷却）"
                onClick={() => onDispatch({ type: 'DRINK_ESTUS' })}
              >
                <img src={spriteSrc(ICON_SPRITES.estus)} alt="原素蜜瓶" className="px-img-16" />
                <span>
                  {estusHasteSec > 0
                    ? `原素澎湃 ${estusHasteSec.toFixed(0)}s`
                    : estusCdSec > 0
                      ? `冷却 ${estusCdSec.toFixed(1)}s`
                      : `原素蜜瓶 ${souls.estusCharges}/${souls.estusMaxCharges}`}
                </span>
              </button>
            </div>

            {/* Active Dark Spirit Invader Row */}
            {souls.invader && (
              <div className="souls-crisis-banner is-invader">
                <div className="scb-left">
                  <img
                    src={spriteSrc(ICON_SPRITES.bossInvader)}
                    alt="暗灵入侵"
                    className="px-img-24"
                  />
                  <div className="scb-info">
                    <div className="scb-title">
                      <strong>{souls.invader.title}</strong>
                      <span className="mono scb-timer">剩余 {invaderLeftSec.toFixed(1)}s</span>
                    </div>
                    <div className="invader-hp-track">
                      <div
                        className="invader-hp-fill"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(0, (souls.invader.hp / Math.max(1, souls.invader.maxHp)) * 100),
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
                <button
                  className="souls-parry-btn"
                  onClick={() => onDispatch({ type: 'STRIKE_INVADER' })}
                >
                  ⚔ 速点弹反! ({souls.invader.hp}/{souls.invader.maxHp})
                </button>
              </div>
            )}

            {/* Active Lost Souls Orb Row */}
            {souls.lostSouls && (
              <div className="souls-crisis-banner is-orb">
                <div className="scb-left">
                  <img
                    src={spriteSrc(ICON_SPRITES.soulOrb)}
                    alt="失落蜜魂"
                    className="px-img-20"
                  />
                  <span className="scb-orb-text">
                    失落蜜魂遗落桌面：<strong className="mono txt-gold">{formatNum(souls.lostSouls.honeyAmount)} 蜂蜜</strong>
                    <span className="mono scb-timer">（{Math.ceil(lostSoulsLeftSec)}s 后消散）</span>
                  </span>
                </div>
                <button
                  className="souls-retrieve-btn"
                  onClick={() => onDispatch({ type: 'RETRIEVE_SOULS' })}
                >
                  ✦ 跑尸拾回蜜魂 (+10%)
                </button>
              </div>
            )}
          </div>
        )}

        {/* Kjerag Thermal Control Strip (Ice Hive Exclusive) */}
        {selectedHive && selectedHive.type === 'ice' && hiveComputed && (
          <div
            className={`kjerag-strip ${
              hiveComputed.frozenCount > 0
                ? 'is-critical'
                : hiveComputed.chilledCount > 0
                  ? 'is-warning'
                  : 'is-stable'
            }`}
          >
            <div className="kjerag-status">
              <span className="kjerag-badge mono">KJERAG THERMAL</span>
              <span className="kjerag-text">
                {hiveComputed.frozenCount > 0
                  ? `警报！${hiveComputed.frozenCount} 只蜜蜂已冻僵！速点脉冲解5冻结！`
                  : hiveComputed.chilledCount > 0
                    ? `${hiveComputed.chilledCount} 只蜜蜂受寒（-30%速）`
                    : '谢拉格极寒蜂巢运行正常 · 冰蜂蜜酿造中'}
              </span>
              <span
                className="auto-defrost-pill mono"
                title="每 10 秒自动排气阀循环，自动解冻/降温最多 5 只最寒冷蜜蜂"
              >
                自动解5阀 {autoDefrostRemainingSec.toFixed(0)}s
              </span>
            </div>

            <div className="kjerag-controls">
              {/* v2.1 Manual 10s-CD Defrost-5 Button */}
              <button
                className={`kjerag-ctrl-btn is-defrost5 ${
                  hiveComputed.frozenCount > 0 && defrost5CdSec <= 0 ? 'is-urgent-defrost' : ''
                }`}
                disabled={defrost5CdSec > 0}
                onClick={() =>
                  onDispatch(
                    { type: 'TRIGGER_DEFROST_5', hiveId: selectedHive.id },
                    '❄ 脉冲解冻释放！最多 5 只冻结/受寒蜜蜂瞬间回暖！',
                  )
                }
                title="10 秒冷却主动技：立刻解冻最多 5 只冻结/最冷蜜蜂，清除 -45 寒冷并赠 5 秒抗寒免疫！"
              >
                {defrost5CdSec > 0 && (
                  <span
                    className="cd-fill"
                    style={{ width: `${Math.min(100, (defrost5CdSec / 10) * 100)}%` }}
                  />
                )}
                <span className="cd-label">
                  {defrost5CdSec > 0
                    ? `解5冷却 (${defrost5CdSec.toFixed(1)}s)`
                    : '❄ 脉冲解冻 · 解5冻结'}
                </span>
              </button>
              {selectedHive.hasWarmer ? (
                <button
                  className={`kjerag-ctrl-btn ${selectedHive.warmerOn ? 'is-warm-on' : 'is-warm-off'}`}
                  onClick={() => onDispatch({ type: 'TOGGLE_WARMER', hiveId: selectedHive.id })}
                  title="开启后常驻降低本冰蜂巢 65% 寒冷累积速率"
                >
                  <img
                    src={spriteSrc(ICON_SPRITES.heater)}
                    alt="源石暖炉"
                    className="px-img-16"
                  />
                  <span>{selectedHive.warmerOn ? '暖炉运行 (-65%寒)' : '暖炉已关'}</span>
                </button>
              ) : warmerTechUnlocked ? (
                <button
                  className="kjerag-ctrl-btn is-install"
                  disabled={!canAffordWarmer}
                  onClick={() =>
                    onDispatch(
                      { type: 'BUY_WARMER', hiveId: selectedHive.id },
                      `${selectedHive.name} 已加装源石暖炉！`,
                    )
                  }
                >
                  <img src={spriteSrc(ICON_SPRITES.heater)} alt="暖炉" className="px-img-16" />
                  <span>加装暖炉</span>
                  <CostPills
                    cost={snapshot.pricing.warmerCost}
                    currencies={snapshot.currencies}
                    compact
                  />
                </button>
              ) : (
                <button
                  className="kjerag-ctrl-btn is-locked"
                  onClick={() => onNavigateTab('tech')}
                >
                  🔒 解锁源石暖炉 →
                </button>
              )}

              {selectedHive.hasWarmer && (
                <button
                  className="kjerag-ctrl-btn is-pulse"
                  disabled={selectedHive.heatPulseCooldownSec > 0}
                  onClick={() =>
                    onDispatch(
                      { type: 'TRIGGER_HEAT_PULSE', hiveId: selectedHive.id },
                      '热能脉冲释放！全箱驱寒 -60！',
                    )
                  }
                  title="瞬间清除本蜂箱全体蜜蜂 -60 寒冷值（冷却 30s）"
                >
                  {selectedHive.heatPulseCooldownSec > 0 && (
                    <span
                      className="cd-fill"
                      style={{
                        width: `${Math.min(100, (selectedHive.heatPulseCooldownSec / 30) * 100)}%`,
                      }}
                    />
                  )}
                  <span className="cd-label">
                    {selectedHive.heatPulseCooldownSec > 0
                      ? `热能脉冲 (${selectedHive.heatPulseCooldownSec.toFixed(1)}s)`
                      : '🔥 热能脉冲'}
                  </span>
                </button>
              )}

              <button
                className="kjerag-ctrl-btn is-pat"
                disabled={selectedHive.patCooldownSec > 0}
                onClick={() => onDispatch({ type: 'PAT_HIVE', hiveId: selectedHive.id })}
                title="轻拍摇晃冰蜂巢抖落积雪，全箱 -15 寒冷（冷却 5s）"
              >
                {selectedHive.patCooldownSec > 0 && (
                  <span
                    className="cd-fill"
                    style={{
                      width: `${Math.min(100, (selectedHive.patCooldownSec / 5) * 100)}%`,
                    }}
                  />
                )}
                <span className="cd-label">
                  {selectedHive.patCooldownSec > 0
                    ? `轻拍 (${selectedHive.patCooldownSec.toFixed(1)}s)`
                    : '❄ 轻拍除霜'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Ave Mujica Gothic FEVER Strip */}
        {selectedHive && hiveComputed && showFeverBar && (
          <div
            className={`fever-strip ${
              hiveComputed.feverActive
                ? 'is-active'
                : hiveComputed.fever >= 80
                  ? 'is-ready'
                  : 'is-charging'
            }`}
          >
            <div className="fever-left">
              <img src={spriteSrc(ICON_SPRITES.fever)} alt="FEVER" className="px-img-20" />
              <span className="fever-kicker mono">AVE MUJICA // FEVER</span>
              <div className="fever-meter-wrap">
                <div className="fever-meter-track">
                  <div
                    className="fever-meter-fill"
                    style={{
                      width: `${
                        hiveComputed.feverActive
                          ? Math.min(100, (hiveComputed.feverRemainingSec / 15) * 100)
                          : Math.min(100, Math.round(hiveComputed.fever))
                      }%`,
                    }}
                  />
                </div>
                <span className="fever-pct mono">
                  {hiveComputed.feverActive
                    ? `${hiveComputed.feverRemainingSec.toFixed(1)}s`
                    : `${Math.round(hiveComputed.fever)}%`}
                </span>
              </div>
            </div>

            <div className="fever-right">
              {hiveComputed.feverActive ? (
                <span className="fever-live-pill">
                  ♫ 毋畏遗忘 · FEVER TIME! 全箱爆产 + 碎冰免疫中
                </span>
              ) : hiveComputed.fever >= 80 ? (
                <button
                  className="fever-trigger-btn"
                  onClick={() =>
                    onDispatch(
                      { type: 'TRIGGER_FEVER', hiveId: selectedHive.id },
                      '♫ 毋畏遗忘 · FEVER 狂潮已引爆！',
                    )
                  }
                >
                  ♫ 触发 FEVER 狂潮！
                </button>
              ) : (
                <span className="fever-hint">满 80% 可手动引爆 / 100% 自动狂潮</span>
              )}
            </div>
          </div>
        )}

        {/* v2.0 Stronghold Protocol Covenant Synergy Bar */}
        {(visibleCoreCovenants.length > 0 || visibleSubCovenants.length > 0) && (
          <div className="covenant-bar">
            {visibleCoreCovenants.map((cov) => {
              const fMeta = snapshot.catalog.factions?.[cov.id];
              const nextThreshold =
                cov.count < cov.thresholds[0] ? cov.thresholds[0] : cov.thresholds[1];
              const tooltipText = fMeta
                ? `${fMeta.name} (${cov.count}/${nextThreshold})\n` +
                  `[${cov.thresholds[0]}] ${fMeta.tierDescriptions[0]}\n` +
                  `[${cov.thresholds[1]}] ${fMeta.tierDescriptions[1]}` +
                  (cov.stacks > 0 ? `\n当前盟约叠层：${cov.stacks} 层` : '')
                : cov.summary;
              return (
                <div
                  key={cov.id}
                  className={`cov-pill cov-tier-${cov.tier}`}
                  style={{ '--cov-accent': fMeta?.accentColor ?? '#38d9c0' } as React.CSSProperties}
                  title={tooltipText}
                >
                  <img src={factionSpriteSrc(cov.id)} alt={fMeta?.name ?? cov.id} className="px-img-14" />
                  <span className="cov-name">{fMeta?.name ?? cov.id}</span>
                  <span className="cov-count mono">
                    {cov.count}/{nextThreshold}
                  </span>
                  {cov.stacks > 0 && (
                    <span className="cov-stacks mono" title="盟约叠层">
                      ×{cov.stacks}
                    </span>
                  )}
                </div>
              );
            })}

            {visibleSubCovenants.length > 0 && visibleCoreCovenants.length > 0 && (
              <span className="cov-divider" />
            )}

            {visibleSubCovenants.map((sub) => {
              const sMeta = snapshot.catalog.subCovenants?.[sub.id];
              const tip = sMeta
                ? `${sMeta.name} (${sub.count}只 · 当前${sub.tier}档)\n${sub.summary || sMeta.description}`
                : sub.summary;
              return (
                <div
                  key={sub.id}
                  className={`sub-cov-pill ${sub.tier > 0 ? 'is-active' : ''}`}
                  style={{ '--sub-accent': sMeta?.accentColor ?? '#93a0b2' } as React.CSSProperties}
                  title={tip}
                >
                  <span className="sub-cov-dot" />
                  <span>{sMeta?.name ?? sub.id}</span>
                  <span className="mono">{sub.count}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Board Header & Swift Tier 3 Resonance Indicator */}
        <div className="board-header">
          <div className="board-header-left">
            <span className="board-title">
              4×3 战术棋盘
              {selectedHive && <span className="board-hive-sub"> · {selectedHive.name}</span>}
            </span>

            {hiveComputed?.swiftTier3Active ? (
              <span className="swift-tier3-badge">⚡ 灵巧三阶 · 8向加速激活</span>
            ) : (hiveComputed?.swiftCount ?? 0) > 0 ? (
              <span
                className="swift-progress-badge"
                title="同蜂箱部署 ≥3 只灵巧蜜蜂即可激活全箱 8 向加速共鸣！"
              >
                ⚡ 灵巧共振 {hiveComputed?.swiftCount}/3
              </span>
            ) : null}
          </div>

          <div className="board-header-right">
            <div className="synergy-legend">
              {SYNERGY_LEGEND_ORDER.map((kind) => {
                const sm = SYNERGY_META[kind];
                const isActive = highlightKind === kind;
                return (
                  <button
                    key={kind}
                    className={`syn-legend-chip ${isActive ? 'is-active' : ''}`}
                    style={{ '--syn-color': sm.color } as React.CSSProperties}
                    title={sm.shortDesc}
                    onMouseEnter={() => setHighlightKind(kind)}
                    onMouseLeave={() => setHighlightKind(null)}
                    onClick={() => setHighlightKind((cur) => (cur === kind ? null : kind))}
                  >
                    <span className="syn-dot" />
                    <span>{sm.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              className={`swap-mode-btn ${swapMode ? 'is-active' : ''}`}
              disabled={selectedSlotInHive === null}
              title="开启换位模式后，点击任意另一格即可交换站位（也支持直接拖拽或 Shift+点击）"
              onClick={() => setSwapMode((v) => !v)}
            >
              {swapMode ? '⇄ 点击目标格...' : '⇄ 换位'}
            </button>
          </div>
        </div>

        {/* 4×3 Tactical Honeycomb Grid with SVG Synergy Overlay */}
        <div className="board-stage">
          <div
            className={`tactical-board-wrap ${
              hiveComputed?.feverActive ? 'is-fever-board' : ''
            }`}
          >
            {hiveComputed && (
              <SynergyOverlay
                links={hiveComputed.synergyLinks}
                selectedSlot={selectedSlotInHive}
                hoveredSlot={hoveredSlot}
                highlightKind={highlightKind}
              />
            )}

            <div className="tactical-grid-4x3">
              {slotBees.map((bee, slotIdx) => {
                const row = Math.floor(slotIdx / HIVE_COLS);
                const col = slotIdx % HIVE_COLS;
                const beeMeta = bee ? snapshot.catalog.bees[bee.type] : null;
                const beeStats = bee ? snapshot.computedBees[bee.id] : null;
                const aveMember = bee?.aveMujicaMember
                  ? snapshot.catalog.aveMujicaMembers?.[bee.aveMujicaMember]
                  : null;
                const fMeta = bee ? snapshot.catalog.factions?.[bee.faction] : null;
                const subMeta = bee?.subTrait
                  ? snapshot.catalog.subCovenants?.[bee.subTrait]
                  : null;
                const eqInstances = (bee?.equipIds ?? [])
                  .map((id) => equipById.get(id))
                  .filter((x): x is EquipInstance => Boolean(x));

                const isSelected = bee !== null && bee.id === selectedBeeId;
                const isDragOver = dragOverSlot === slotIdx;
                const isFrozen =
                  bee !== null && (bee.frost >= 100 || beeStats?.frostState === 'frozen');
                const isChilled =
                  bee !== null &&
                  !isFrozen &&
                  (bee.frost >= 50 || beeStats?.frostState === 'chilled');
                const canPlaceHere =
                  !bee &&
                  selectedBee !== null &&
                  (swapMode ||
                    selectedBee.hiveId === null ||
                    selectedBee.hiveId === selectedHive?.id);
                const isSwapCandidate =
                  swapMode && selectedSlotInHive !== null && selectedSlotInHive !== slotIdx;
                const auraClass =
                  beeStats && beeStats.visualAura !== 'none' ? `aura--${beeStats.visualAura}` : '';

                const tipVert = row === 0 ? 'tip-below' : 'tip-above';
                const tipHoriz =
                  col === 0 ? 'tip-left' : col === HIVE_COLS - 1 ? 'tip-right' : 'tip-center';

                const shortCellName = aveMember
                  ? aveMember.name.replace('蜂', '')
                  : beeMeta?.name.replace('蜜蜂', '蜂') ?? '';
                const cellAccent =
                  aveMember?.accentColor ?? fMeta?.accentColor ?? beeMeta?.accentColor;

                return (
                  <div
                    key={slotIdx}
                    className={`grid-cell ${bee ? 'is-occupied' : 'is-empty'} ${auraClass} ${
                      isSelected ? 'is-selected' : ''
                    } ${isDragOver ? 'is-dragover' : ''} ${
                      isFrozen ? 'is-frozen' : isChilled ? 'is-chilled' : ''
                    } ${canPlaceHere ? 'is-placeable' : ''} ${
                      isSwapCandidate ? 'is-swap-target' : ''
                    }`}
                    style={
                      cellAccent
                        ? ({ '--bee-accent': cellAccent } as React.CSSProperties)
                        : undefined
                    }
                    draggable={Boolean(bee)}
                    onDragStart={bee ? (e) => handleDragStartSlot(e, bee, slotIdx) : undefined}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverSlot !== slotIdx) setDragOverSlot(slotIdx);
                    }}
                    onDragLeave={() => {
                      if (dragOverSlot === slotIdx) setDragOverSlot(null);
                    }}
                    onDrop={(e) => handleDropOnSlot(e, slotIdx)}
                    onMouseEnter={() => setHoveredSlot(slotIdx)}
                    onMouseLeave={() => setHoveredSlot((cur) => (cur === slotIdx ? null : cur))}
                    onClick={(e) => handleSlotClick(slotIdx, e)}
                  >
                    {/* Top-left coordinate + faction emblem pip */}
                    <div className="cell-coord-row">
                      <span className="cell-coord-txt mono">{slotCoordLabel(slotIdx)}</span>
                      {bee && (
                        <img
                          src={factionSpriteSrc(bee.faction)}
                          alt={fMeta?.name ?? bee.faction}
                          className="cell-faction-pip"
                          draggable={false}
                        />
                      )}
                    </div>

                    {bee && beeMeta ? (
                      <>
                        {/* Top-right badges (equip pips + warm + elite) */}
                        <div className="cell-top-right">
                          {eqInstances.length > 0 && (
                            <span
                              className="cell-eq-pips"
                              title={`已装备 ${eqInstances.length} 件`}
                            >
                              {eqInstances.map((eq) => (
                                <span
                                  key={eq.id}
                                  className={`cell-eq-dot tier--${eq.tier}`}
                                />
                              ))}
                            </span>
                          )}
                          {bee.warmImmunitySec > 0 && (
                            <span className="cell-warm-tag mono" title="暖洋洋抗寒免疫中">
                              暖{Math.ceil(bee.warmImmunitySec)}s
                            </span>
                          )}
                          {bee.elite > 0 && (
                            <img
                              src={spriteSrc(
                                bee.elite === 2 ? ICON_SPRITES.elite2 : ICON_SPRITES.elite1,
                              )}
                              alt={`E${bee.elite}`}
                              className="cell-elite-badge"
                              draggable={false}
                            />
                          )}
                        </div>

                        {(isFrozen || isChilled) && (
                          <button
                            className={`cell-thaw-btn ${isFrozen ? 'is-urgent' : ''}`}
                            title="一键搓暖解冻 (-40/-60 寒冷)"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              onDispatch({ type: 'WARM_BEE', beeId: bee.id });
                            }}
                          >
                            🔥
                          </button>
                        )}

                        <div className="cell-sprite-stage">
                          <PixelSprite
                            spriteId={beeSpriteId(bee, false)}
                            flapSpriteId={beeSpriteId(bee, true)}
                            alt={beeMeta.name}
                            size={40}
                            animateOnHover
                            frozen={isFrozen}
                            chilled={isChilled}
                            elite={bee.elite}
                          />
                        </div>

                        <div className="cell-info">
                          <span className="cell-name">{shortCellName}</span>
                          {beeStats && (
                            <span className="cell-rate mono">
                              {isFrozen ? '冻结' : `${beeStats.effectiveSpeedMult.toFixed(1)}×`}
                            </span>
                          )}
                        </div>

                        {(selectedHive?.type === 'ice' || bee.frost > 0) && (
                          <div className="cell-frost-bar">
                            <div
                              className={`cell-frost-fill ${
                                isFrozen ? 'is-frozen' : isChilled ? 'is-chilled' : ''
                              }`}
                              style={{ width: `${Math.min(100, Math.round(bee.frost))}%` }}
                            />
                          </div>
                        )}

                        {hoveredSlot === slotIdx && beeStats && (
                          <div className={`cell-tooltip ${tipVert} ${tipHoriz}`}>
                            <div className="tip-head">
                              <strong>{aveMember ? aveMember.name : beeMeta.name}</strong>
                              <span className="mono">E{bee.elite}</span>
                            </div>
                            <div className="tip-row">
                              <span>阵营 / 特质</span>
                              <span className="txt-cyan">
                                {fMeta?.name ?? bee.faction}
                                {subMeta ? ` · ${subMeta.name}` : ''}
                              </span>
                            </div>
                            <div className="tip-row">
                              <span>速度 / 蜂蜜</span>
                              <span className="mono txt-gold">
                                {beeStats.effectiveSpeedMult.toFixed(2)}× ·{' '}
                                {formatRate(beeStats.estHoneyPerSec)}
                              </span>
                            </div>
                            {selectedHive?.type === 'ice' && (
                              <div className="tip-row">
                                <span>寒冷值</span>
                                <span className="mono txt-ice">
                                  {Math.round(bee.frost)}/100 ({beeStats.netFrostPerSec > 0 ? '+' : ''}
                                  {beeStats.netFrostPerSec.toFixed(1)}/s)
                                </span>
                              </div>
                            )}
                            {eqInstances.length > 0 && (
                              <div className="tip-buff txt-gold">
                                装备：{eqInstances.map((e) => getEquipDisplayName(e, snapshot.catalog)).join('、')}
                              </div>
                            )}
                            {beeStats.swiftAura > 0 && (
                              <div className="tip-buff txt-cyan">
                                灵巧加速 {formatPercent(beeStats.swiftAura, true)}
                              </div>
                            )}
                            {beeStats.assistHoneyBuff > 0 && (
                              <div className="tip-buff txt-violet">
                                助力蜂蜜 {formatPercent(beeStats.assistHoneyBuff, true)}
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="cell-empty-inner">
                        <span className="cell-empty-cross">+</span>
                        <span className="cell-empty-hint">
                          {canPlaceHere ? '点击落位' : '空位'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* BOTTOM: Reserve Bench (Unassigned Bees) */}
        <div
          className={`reserve-bench ${dragOverBench ? 'is-dragover' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            if (!dragOverBench) setDragOverBench(true);
          }}
          onDragLeave={() => setDragOverBench(false)}
          onDrop={handleDropOnBench}
        >
          <div className="bench-header">
            <div className="bench-title-group">
              <span className="bench-kicker mono">RESERVE BENCH</span>
              <span className="bench-title">待命蜂仓 ({benchBees.length})</span>
              <span className="bench-hint">拖拽进出棋盘，或点击「部署」上场</span>
            </div>
            <button
              className="prts-btn prts-btn--ghost prts-btn--xs"
              onClick={() => onNavigateTab('shop')}
            >
              + 采购中心刷牌
            </button>
          </div>

          <div className="bench-list">
            {benchBees.length === 0 ? (
              <div className="bench-empty">
                待命蜂仓暂无闲置蜜蜂 — 所有干员均已在岗，也可从上方棋盘拖回此处暂存。
              </div>
            ) : (
              benchBees.map((bee) => {
                const bMeta = snapshot.catalog.bees[bee.type];
                const aveMember = bee.aveMujicaMember
                  ? snapshot.catalog.aveMujicaMembers?.[bee.aveMujicaMember]
                  : null;
                const fMeta = snapshot.catalog.factions?.[bee.faction];
                const isSel = bee.id === selectedBeeId;
                return (
                  <div
                    key={bee.id}
                    className={`bench-chip ${isSel ? 'is-selected' : ''}`}
                    style={
                      {
                        '--bee-accent': aveMember?.accentColor ?? fMeta?.accentColor ?? bMeta.accentColor,
                      } as React.CSSProperties
                    }
                    draggable
                    onDragStart={(e) => handleDragStartBench(e, bee)}
                    onClick={() => onSelectBee(bee.id)}
                  >
                    <PixelSprite
                      spriteId={beeSpriteId(bee, false)}
                      alt={aveMember ? aveMember.name : bMeta.name}
                      size={28}
                      elite={bee.elite}
                      showEliteBadge
                    />
                    <div className="bench-chip-meta">
                      <span className="bench-chip-name">
                        {aveMember ? aveMember.name : bMeta.name}
                      </span>
                      <span className="bench-chip-sub mono">
                        {fMeta?.name ?? bee.faction} · E{bee.elite}
                      </span>
                    </div>
                    <button
                      className="bench-deploy-btn"
                      title="部署至当前蜂箱第一个空位"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleQuickDeployBenchBee(bee.id);
                      }}
                    >
                      部署
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* RIGHT COLUMN: Operator Inspector & Equipment / Promotion Card */}
      <BeeInspector
        snapshot={snapshot}
        bee={selectedBee}
        selectedHive={selectedHive}
        swapMode={swapMode}
        onToggleSwapMode={() => setSwapMode((v) => !v)}
        onDispatch={onDispatch}
        onNavigateTab={onNavigateTab}
        onQuickDeployBenchBee={handleQuickDeployBenchBee}
      />
    </div>
  );
}
