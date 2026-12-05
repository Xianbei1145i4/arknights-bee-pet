import React, { useMemo, useState } from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import type { PanelTabId } from '../../shared/ipc';
import {
  HIVE_COLS,
  HIVE_SLOTS,
  MAX_HIVES,
  type BeeEntity,
  type GameAction,
  type GameSnapshot,
  type SynergyKind,
} from '../../shared/types';
import {
  canAfford,
  formatCompactRate,
  formatPercent,
  formatRate,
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

    // Case 1: Swap mode or Shift+Click with a bee selected in this hive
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

    // Case 2: Clicking an EMPTY slot while a bee is selected -> move/place it there!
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

    // Case 3: Normal select
    if (occupant) {
      onSelectBee(occupant.id);
    } else {
      onSelectBee(null);
    }
  };

  // Drag & Drop Handlers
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
      // Ignore invalid external drag payload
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

              return (
                <button
                  key={hive.id}
                  className={`hive-tile hive-tile--${hive.type} ${
                    isSelected ? 'is-selected' : ''
                  } ${hasAlert ? 'has-frost-alert' : ''}`}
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
                    {hasAlert && (
                      <span className="hive-frost-pip is-frozen" title="有蜜蜂已冻结！">
                        ❄{hStats?.frozenCount}
                      </span>
                    )}
                    {hasChill && (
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
                + 招募蜜蜂
              </button>
              <button
                className="prts-btn prts-btn--ghost prts-btn--sm"
                onClick={() => onNavigateTab('shop')}
              >
                蜂箱改型
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* CENTER COLUMN: Thermal Control (if Ice) + 4×3 Tactical Board + Reserve Bench */}
      <section className="hives-center-pane">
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
                  ? `警报！${hiveComputed.frozenCount} 只蜜蜂已冻僵！快点搓暖或释放热能脉冲！`
                  : hiveComputed.chilledCount > 0
                    ? `${hiveComputed.chilledCount} 只蜜蜂正在受寒打颤（速度 -30%）`
                    : '谢拉格极寒蜂巢运行正常 · 冰蜂蜜持续酿造中'}
              </span>
            </div>

            <div className="kjerag-controls">
              {/* Originium Warmer Toggle or Install */}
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
                  <span>{selectedHive.warmerOn ? '暖炉已开启 (-65%寒)' : '暖炉已关闭'}</span>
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
                  🔒 解锁源石暖炉工艺 →
                </button>
              )}

              {/* Thermal Pulse with live 30s cooldown progress */}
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
                      : '🔥 热能脉冲 (-60寒)'}
                  </span>
                </button>
              )}

              {/* Pat Hive with live 5s cooldown */}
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
                    : '❄ 轻拍除霜 (-15寒)'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Board Header & Swift Tier 3 Resonance Indicator */}
        <div className="board-header">
          <div className="board-header-left">
            <span className="board-title">
              4×3 战术编队棋盘
              {selectedHive && (
                <span className="board-hive-sub"> · {selectedHive.name}</span>
              )}
            </span>

            {hiveComputed?.swiftTier3Active ? (
              <span className="swift-tier3-badge">
                ⚡ 灵巧三阶共鸣 · 8向加速激活
              </span>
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
              {swapMode ? '⇄ 点击目标格...' : '⇄ 换位模式'}
            </button>
          </div>
        </div>

        {/* 4×3 Tactical Honeycomb Grid with SVG Synergy Overlay */}
        <div className="board-stage">
          <div className="tactical-board-wrap">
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
                const isSelected = bee !== null && bee.id === selectedBeeId;
                const isDragOver = dragOverSlot === slotIdx;
                const isFrozen = bee !== null && (bee.frost >= 100 || beeStats?.frostState === 'frozen');
                const isChilled =
                  bee !== null && !isFrozen && (bee.frost >= 50 || beeStats?.frostState === 'chilled');
                const canPlaceHere =
                  !bee && selectedBee !== null && (swapMode || selectedBee.hiveId === null || selectedBee.hiveId === selectedHive?.id);
                const isSwapCandidate =
                  swapMode && selectedSlotInHive !== null && selectedSlotInHive !== slotIdx;

                // Tooltip alignment to never clip outside grid
                const tipVert = row === 0 ? 'tip-below' : 'tip-above';
                const tipHoriz = col === 0 ? 'tip-left' : col === HIVE_COLS - 1 ? 'tip-right' : 'tip-center';

                return (
                  <div
                    key={slotIdx}
                    className={`grid-cell ${bee ? 'is-occupied' : 'is-empty'} ${
                      isSelected ? 'is-selected' : ''
                    } ${isDragOver ? 'is-dragover' : ''} ${
                      isFrozen ? 'is-frozen' : isChilled ? 'is-chilled' : ''
                    } ${canPlaceHere ? 'is-placeable' : ''} ${
                      isSwapCandidate ? 'is-swap-target' : ''
                    }`}
                    style={
                      beeMeta
                        ? ({ '--bee-accent': beeMeta.accentColor } as React.CSSProperties)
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
                    {/* Coordinate corner */}
                    <span className="cell-coord mono">{slotCoordLabel(slotIdx)}</span>

                    {bee && beeMeta ? (
                      <>
                        {/* Top-right badges */}
                        <div className="cell-top-right">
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

                        {/* Quick Thaw Button right on cold/frozen cell */}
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

                        {/* Bee Pixel Sprite */}
                        <div className="cell-sprite-stage">
                          <PixelSprite
                            spriteId={beeMeta.spriteId}
                            flapSpriteId={beeMeta.flapSpriteId}
                            alt={beeMeta.name}
                            size={44}
                            animateOnHover
                            frozen={isFrozen}
                            chilled={isChilled}
                            elite={bee.elite}
                          />
                        </div>

                        {/* Bottom name + rate */}
                        <div className="cell-info">
                          <span className="cell-name">{beeMeta.name.replace('蜜蜂', '蜂')}</span>
                          {beeStats && (
                            <span className="cell-rate mono">
                              {isFrozen ? '冻结' : `${beeStats.effectiveSpeedMult.toFixed(1)}×`}
                            </span>
                          )}
                        </div>

                        {/* Frost Progress Bar when in Ice Hive or frosted */}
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

                        {/* Hover Tooltip */}
                        {hoveredSlot === slotIdx && beeStats && (
                          <div className={`cell-tooltip ${tipVert} ${tipHoriz}`}>
                            <div className="tip-head">
                              <strong>{beeMeta.name}</strong>
                              <span className="mono">E{bee.elite}</span>
                            </div>
                            <div className="tip-row">
                              <span>速度</span>
                              <span className="mono txt-cyan">
                                {beeStats.effectiveSpeedMult.toFixed(2)}×
                              </span>
                            </div>
                            <div className="tip-row">
                              <span>预估蜂蜜</span>
                              <span className="mono txt-gold">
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
              <span className="bench-hint">拖拽蜜蜂进出棋盘，或点击「部署」快速上场</span>
            </div>
            <button
              className="prts-btn prts-btn--ghost prts-btn--xs"
              onClick={() => onNavigateTab('shop')}
            >
              + 采购中心招募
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
                const isSel = bee.id === selectedBeeId;
                return (
                  <div
                    key={bee.id}
                    className={`bench-chip ${isSel ? 'is-selected' : ''}`}
                    style={{ '--bee-accent': bMeta.accentColor } as React.CSSProperties}
                    draggable
                    onDragStart={(e) => handleDragStartBench(e, bee)}
                    onClick={() => onSelectBee(bee.id)}
                  >
                    <PixelSprite
                      spriteId={bMeta.spriteId}
                      alt={bMeta.name}
                      size={28}
                      elite={bee.elite}
                      showEliteBadge
                    />
                    <div className="bench-chip-meta">
                      <span className="bench-chip-name">{bMeta.name}</span>
                      <span className="bench-chip-sub mono">E{bee.elite}</span>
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

      {/* RIGHT COLUMN: Operator Inspector & Promotion Card */}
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
