import React, { useMemo, useState } from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import type { PanelTabId } from '../../shared/ipc';
import type {
  EquipInstance,
  GameAction,
  GameSnapshot,
} from '../../shared/types';
import {
  buildEquipOwnerMap,
  canAfford,
  ELITE_MULT_INFO,
  EQUIP_TIER_LABEL,
  equipSpriteSrc,
  factionSpriteSrc,
  getEquipDisplayName,
  getEquipEffectText,
  getMergePreview,
  spriteSrc,
} from '../utils/format';
import { CostPills } from '../components/CostPills';

export interface ArmoryViewProps {
  snapshot: GameSnapshot;
  onDispatch: (action: GameAction, successMsg?: string) => void;
  onNavigateTab: (tab: PanelTabId) => void;
}

type WarehouseFilter = 'all' | 'free' | 'equipped' | 'consumable';

const DISMANTLE_VALUE_BY_TIER: Record<EquipInstance['tier'], number> = {
  base: 45,
  advanced: 110,
  combo: 240,
  consumable: 35,
};

export function ArmoryView({
  snapshot,
  onDispatch,
  onNavigateTab,
}: ArmoryViewProps): React.ReactElement {
  const [filter, setFilter] = useState<WarehouseFilter>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [targetBeeId, setTargetBeeId] = useState<string>('');
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const ownerMap = useMemo(() => buildEquipOwnerMap(snapshot.bees), [snapshot.bees]);
  const hiveById = useMemo(
    () => new Map(snapshot.hives.map((h) => [h.id, h])),
    [snapshot.hives],
  );

  const allInventory = snapshot.equipInventory ?? [];
  const freeItems = useMemo(
    () => allInventory.filter((inst) => !ownerMap.has(inst.id)),
    [allInventory, ownerMap],
  );

  const selectedInst = useMemo(
    () => (selectedItemId ? allInventory.find((i) => i.id === selectedItemId) ?? null : null),
    [allInventory, selectedItemId],
  );
  const selectedIsFree = selectedInst ? !ownerMap.has(selectedInst.id) : false;

  // Choose default bee target cleanly
  const effectiveTargetBeeId = useMemo(() => {
    if (targetBeeId && snapshot.bees.some((b) => b.id === targetBeeId)) {
      return targetBeeId;
    }
    const hiveBee = snapshot.bees.find((b) => b.hiveId === snapshot.selectedHiveId);
    return hiveBee?.id ?? snapshot.bees[0]?.id ?? '';
  }, [targetBeeId, snapshot.bees, snapshot.selectedHiveId]);

  const effectiveTargetBee = useMemo(
    () => snapshot.bees.find((b) => b.id === effectiveTargetBeeId) ?? null,
    [snapshot.bees, effectiveTargetBeeId],
  );

  // Filtered list for display
  const filteredInventory = useMemo(() => {
    return allInventory.filter((inst) => {
      const isEquipped = ownerMap.has(inst.id);
      const isConsumable =
        snapshot.catalog.equips?.[inst.itemId]?.isConsumable ?? inst.tier === 'consumable';
      if (filter === 'free') return !isEquipped;
      if (filter === 'equipped') return isEquipped;
      if (filter === 'consumable') return isConsumable;
      return true;
    });
  }, [allInventory, ownerMap, filter, snapshot.catalog.equips]);

  // Combo Mythic recipes from catalog
  const comboRecipes = useMemo(
    () => (snapshot.catalog.equipRecipes ?? []).filter((r) => r.resultTier === 'combo'),
    [snapshot.catalog.equipRecipes],
  );

  const workshopUnlocked = snapshot.pricing.equipWorkshopUnlocked;
  const stdCost = snapshot.pricing.equipCrateCosts?.standard ?? { honey: 140 };
  const preCost = snapshot.pricing.equipCrateCosts?.premium ?? {
    honey: 280,
    pollen: 45,
    iceHoney: 20,
  };
  const canOpenStd = workshopUnlocked && canAfford(snapshot.currencies, stdCost);
  const canOpenPre = workshopUnlocked && canAfford(snapshot.currencies, preCost);
  const pendingChoices = snapshot.pendingEquipChoices;
  const hasPendingChoices = Array.isArray(pendingChoices) && pendingChoices.length > 0;

  const handleCardClick = (inst: EquipInstance) => {
    const isFree = !ownerMap.has(inst.id);
    // If an unequipped item is already selected, clicking a compatible free partner merges them immediately!
    if (selectedInst && selectedIsFree && isFree && selectedInst.id !== inst.id) {
      const preview = getMergePreview(selectedInst, inst, snapshot.catalog);
      if (preview) {
        onDispatch(
          { type: 'MERGE_EQUIP', itemIdA: selectedInst.id, itemIdB: inst.id },
          `锻造合成成功！获得「${preview.resultName}」！`,
        );
        setSelectedItemId(null);
        return;
      }
    }
    setSelectedItemId((cur) => (cur === inst.id ? null : inst.id));
  };

  const handleDragStartEquip = (e: React.DragEvent, inst: EquipInstance) => {
    e.dataTransfer.setData('text/plain', inst.id);
    e.dataTransfer.effectAllowed = 'move';
    setSelectedItemId(inst.id);
  };

  const handleDropOnEquip = (e: React.DragEvent, targetInst: EquipInstance) => {
    e.preventDefault();
    setDragOverId(null);
    const draggedId = e.dataTransfer.getData('text/plain');
    if (!draggedId || draggedId === targetInst.id) return;
    const draggedInst = freeItems.find((i) => i.id === draggedId);
    const targetFree = !ownerMap.has(targetInst.id);
    if (!draggedInst || !targetFree) return;
    const preview = getMergePreview(draggedInst, targetInst, snapshot.catalog);
    if (preview) {
      onDispatch(
        { type: 'MERGE_EQUIP', itemIdA: draggedInst.id, itemIdB: targetInst.id },
        `锻造合成成功！获得「${preview.resultName}」！`,
      );
      setSelectedItemId(null);
    }
  };

  const formatBeeOptionLabel = (beeId: string): string => {
    const bee = snapshot.bees.find((b) => b.id === beeId);
    if (!bee) return beeId;
    const ave = bee.aveMujicaMember
      ? snapshot.catalog.aveMujicaMembers?.[bee.aveMujicaMember]
      : null;
    const bMeta = snapshot.catalog.bees[bee.type];
    const hiveName = bee.hiveId ? hiveById.get(bee.hiveId)?.name ?? '蜂箱' : '待命仓';
    const maxSlots =
      snapshot.computedBees[bee.id]?.maxEquipSlots ?? ELITE_MULT_INFO[bee.elite].equipSlots;
    return `${ave ? ave.name : bMeta.name} (${hiveName} · ${bee.equipIds.length}/${maxSlots}槽)`;
  };

  return (
    <div className="scroll-view armory-view">
      {/* SECTION 1: 3-PICK-1 EQUIPMENT SUPPLY CRATES */}
      <section className="shop-section armory-crates-section">
        <div className="section-head">
          <div>
            <div className="pane-kicker mono">VICTORIA WORKSHOP // 3-PICK-1 SUPPLY CRATES</div>
            <h2 className="section-title">装备补给站（3 选 1 开箱）</h2>
          </div>
          <div className="section-head-right">
            <span className="cap-badge mono">
              已开补给箱：{snapshot.cratePullCount} · 仓库：{allInventory.length} / 48
            </span>
          </div>
        </div>

        {!workshopUnlocked && (
          <div className="workshop-locked-banner">
            <div>
              <strong>维多利亚锻造工坊尚未启用</strong>
              <p>
                在协议研发点亮「维多利亚锻造工坊」（前置：精英化一阶）即可开启装备补给箱与神话合成，并<strong>立刻赠送 1 次免费装备 3 选 1！</strong>
              </p>
            </div>
            <button
              className="prts-btn prts-btn--gold"
              onClick={() => onNavigateTab('tech')}
            >
              🔒 前往协议研发解锁 →
            </button>
          </div>
        )}

        {/* Active 3-Pick-1 Selection Stage */}
        {hasPendingChoices && pendingChoices && (
          <div className="crate-choices-stage chamfer-md">
            <div className="ccs-head">
              <span className="ccs-kicker mono">SUPPLY DROP READY // SELECT ONE EQUIPMENT</span>
              <h3 className="ccs-title">✦ 补给箱已开启 · 请从以下 3 件装备中任选 1 件入库！</h3>
            </div>
            <div className="crate-choices-grid">
              {pendingChoices.map((choice, idx) => {
                const name = getEquipDisplayName(choice, snapshot.catalog);
                const desc = getEquipEffectText(choice, snapshot.catalog);
                const fMeta =
                  choice.targetFaction ? snapshot.catalog.factions?.[choice.targetFaction] : null;
                return (
                  <div
                    key={`${choice.id}-${idx}`}
                    className={`crate-choice-card tier--${choice.tier}`}
                  >
                    <div className="ccc-top">
                      <span className={`eq-tier-pill tier--${choice.tier}`}>
                        {EQUIP_TIER_LABEL[choice.tier]}
                      </span>
                      {fMeta && (
                        <span className="ccc-faction-tag" style={{ color: fMeta.accentColor }}>
                          <img
                            src={factionSpriteSrc(choice.targetFaction!)}
                            alt={fMeta.name}
                            className="px-img-14"
                          />
                          {fMeta.name}
                        </span>
                      )}
                    </div>
                    <div className="ccc-icon-box">
                      <img
                        src={equipSpriteSrc(choice.itemId)}
                        alt={name}
                        className="px-img-40"
                        draggable={false}
                      />
                    </div>
                    <div className="ccc-name">{name}</div>
                    <p className="ccc-desc">{desc}</p>
                    <button
                      className="prts-btn prts-btn--gold prts-btn--full prts-btn--sm"
                      onClick={() =>
                        onDispatch(
                          { type: 'PICK_EQUIP_CHOICE', choiceIndex: idx },
                          `已收入装备库：${name}！`,
                        )
                      }
                    >
                      选择此装备
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Crate Purchase Cards */}
        {workshopUnlocked && (
          <div className="crates-buy-grid">
            <div className="crate-buy-card is-standard chamfer-md">
              <div className="cbc-left">
                <div className="cbc-icon-box">
                  <img src={spriteSrc(ICON_SPRITES.crate)} alt="标准补给箱" className="px-img-40" />
                </div>
                <div>
                  <div className="cbc-title">
                    标准维多利亚补给箱 <span className="pec-tag is-gold">3 选 1</span>
                  </div>
                  <p className="cbc-desc">
                    基础装备 68% · 消耗品 20% · 假面/阵营纹章 12%。适合快速囤积基础件进行 2 合 1 升阶与神话锻造！
                  </p>
                </div>
              </div>
              <div className="cbc-right">
                <CostPills cost={stdCost} currencies={snapshot.currencies} compact />
                <button
                  className="prts-btn prts-btn--gold prts-btn--sm"
                  disabled={!canOpenStd || hasPendingChoices}
                  onClick={() => onDispatch({ type: 'OPEN_EQUIP_CRATE', tier: 'standard' })}
                >
                  {hasPendingChoices ? '请先完成 3 选 1' : '开启标准补给箱'}
                </button>
              </div>
            </div>

            <div className="crate-buy-card is-premium chamfer-md">
              <div className="cbc-left">
                <div className="cbc-icon-box is-premium">
                  <img src={spriteSrc(ICON_SPRITES.crate)} alt="精工特供箱" className="px-img-40" />
                </div>
                <div>
                  <div className="cbc-title">
                    精工泰拉特供箱 <span className="pec-tag is-ice">高阶特供</span>
                  </div>
                  <p className="cbc-desc">
                    直接出进阶紫装 30% · 假面/阵营纹章 35% · 睦头人的黄瓜等高级消耗品 20%！
                  </p>
                </div>
              </div>
              <div className="cbc-right">
                <CostPills cost={preCost} currencies={snapshot.currencies} compact />
                <button
                  className="prts-btn prts-btn--ice prts-btn--sm"
                  disabled={!canOpenPre || hasPendingChoices}
                  onClick={() => onDispatch({ type: 'OPEN_EQUIP_CRATE', tier: 'premium' })}
                >
                  {hasPendingChoices ? '请先完成 3 选 1' : '开启精工特供箱'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 2: WAREHOUSE & INTERACTIVE SYNTHESIS BENCH */}
      <section className="shop-section">
        <div className="section-head">
          <div>
            <div className="pane-kicker mono">ARMORY WAREHOUSE // MERGE &amp; EQUIP BENCH</div>
            <h2 className="section-title">
              整备仓库与合成台（点击两件兼容装备或直接拖拽合成！）
            </h2>
          </div>

          <div className="armory-filter-tabs">
            {(
              [
                ['all', `全部 (${allInventory.length})`],
                ['free', `闲置 (${freeItems.length})`],
                ['equipped', `已穿戴 (${allInventory.length - freeItems.length})`],
                ['consumable', '消耗品'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                className={`armory-filter-btn ${filter === key ? 'is-active' : ''}`}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Selected Item Action Bar */}
        {selectedInst && (
          <div className={`armory-action-bar tier--${selectedInst.tier}`}>
            <div className="aab-item-info">
              <img
                src={equipSpriteSrc(selectedInst.itemId)}
                alt={getEquipDisplayName(selectedInst, snapshot.catalog)}
                className="px-img-28"
              />
              <div>
                <div className="aab-name">
                  <strong>{getEquipDisplayName(selectedInst, snapshot.catalog)}</strong>
                  <span className={`eq-tier-pill tier--${selectedInst.tier}`}>
                    {EQUIP_TIER_LABEL[selectedInst.tier]}
                  </span>
                </div>
                <div className="aab-desc">{getEquipEffectText(selectedInst, snapshot.catalog)}</div>
              </div>
            </div>

            <div className="aab-controls">
              {selectedIsFree ? (
                <>
                  <select
                    className="prts-select"
                    value={effectiveTargetBeeId}
                    onChange={(e) => setTargetBeeId(e.target.value)}
                  >
                    {snapshot.bees.map((b) => (
                      <option key={b.id} value={b.id}>
                        {formatBeeOptionLabel(b.id)}
                      </option>
                    ))}
                  </select>

                  {(() => {
                    const eMeta = snapshot.catalog.equips?.[selectedInst.itemId];
                    const isConsumable = eMeta?.isConsumable ?? selectedInst.tier === 'consumable';
                    const targetMax = effectiveTargetBee
                      ? snapshot.computedBees[effectiveTargetBee.id]?.maxEquipSlots ??
                        ELITE_MULT_INFO[effectiveTargetBee.elite].equipSlots
                      : 1;
                    const targetFull = effectiveTargetBee
                      ? effectiveTargetBee.equipIds.length >= targetMax
                      : true;
                    const equipDisabled = !effectiveTargetBee || (!isConsumable && targetFull);
                    const dismantleAmt =
                      eMeta?.dismantleHoney ?? DISMANTLE_VALUE_BY_TIER[selectedInst.tier];
                    return (
                      <>
                        <button
                          className={`prts-btn ${
                            isConsumable ? 'prts-btn--cyan' : 'prts-btn--gold'
                          } prts-btn--sm`}
                          disabled={equipDisabled}
                          onClick={() => {
                            if (!effectiveTargetBee) return;
                            onDispatch(
                              {
                                type: 'EQUIP_ITEM',
                                beeId: effectiveTargetBee.id,
                                itemId: selectedInst.id,
                              },
                              isConsumable
                                ? `已使用 ${getEquipDisplayName(selectedInst, snapshot.catalog)}！`
                                : `已装备给干员！`,
                            );
                            if (isConsumable) setSelectedItemId(null);
                          }}
                        >
                          {isConsumable
                            ? '立即使用道具'
                            : targetFull
                              ? '目标槽位已满'
                              : '装备给选中蜜蜂'}
                        </button>

                        <button
                          className="prts-btn prts-btn--danger-ghost prts-btn--sm"
                          onClick={() => {
                            onDispatch(
                              { type: 'DISMANTLE_EQUIP', itemId: selectedInst.id },
                              `已拆解换取 +${dismantleAmt} 蜂蜜`,
                            );
                            setSelectedItemId(null);
                          }}
                        >
                          拆解 (+{dismantleAmt}蜜)
                        </button>
                      </>
                    );
                  })()}
                </>
              ) : (
                (() => {
                  const owner = ownerMap.get(selectedInst.id);
                  return owner ? (
                    <button
                      className="prts-btn prts-btn--cyan prts-btn--sm"
                      onClick={() =>
                        onDispatch(
                          { type: 'UNEQUIP_ITEM', beeId: owner.id, itemId: selectedInst.id },
                          '已卸下放回仓库',
                        )
                      }
                    >
                      从干员身上卸下放回仓库
                    </button>
                  ) : null;
                })()
              )}

              <button
                className="prts-btn prts-btn--ghost prts-btn--xs"
                onClick={() => setSelectedItemId(null)}
              >
                取消选中
              </button>
            </div>
          </div>
        )}

        {/* Warehouse Grid */}
        {filteredInventory.length === 0 ? (
          <div className="armory-empty-box">
            {allInventory.length === 0
              ? '装备库空空如也 —— 解锁「维多利亚锻造工坊」后开启 3 选 1 补给箱，或凑齐维多利亚 (6) 采蜜掉装！'
              : '当前筛选分类下暂无装备。'}
          </div>
        ) : (
          <div className="armory-grid">
            {filteredInventory.map((inst) => {
              const owner = ownerMap.get(inst.id) ?? null;
              const isFree = !owner;
              const isSelected = selectedItemId === inst.id;
              const mergePreview =
                selectedInst && selectedIsFree && isFree && selectedInst.id !== inst.id
                  ? getMergePreview(selectedInst, inst, snapshot.catalog)
                  : null;
              const isDragOver = dragOverId === inst.id;
              const name = getEquipDisplayName(inst, snapshot.catalog);
              const desc = getEquipEffectText(inst, snapshot.catalog);
              const ownerAve = owner?.aveMujicaMember
                ? snapshot.catalog.aveMujicaMembers?.[owner.aveMujicaMember]
                : null;
              const ownerName = owner
                ? ownerAve?.name ?? snapshot.catalog.bees[owner.type].name
                : null;

              return (
                <div
                  key={inst.id}
                  className={`equip-card tier--${inst.tier} ${isSelected ? 'is-selected' : ''} ${
                    mergePreview ? 'is-merge-partner' : ''
                  } ${isDragOver ? 'is-dragover' : ''} ${owner ? 'is-equipped' : ''}`}
                  draggable={isFree}
                  onDragStart={isFree ? (e) => handleDragStartEquip(e, inst) : undefined}
                  onDragOver={(e) => {
                    if (!isFree) return;
                    e.preventDefault();
                    if (dragOverId !== inst.id) setDragOverId(inst.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverId === inst.id) setDragOverId(null);
                  }}
                  onDrop={(e) => handleDropOnEquip(e, inst)}
                  onClick={() => handleCardClick(inst)}
                  title={desc}
                >
                  <div className="ec-top">
                    <span className={`eq-tier-pill tier--${inst.tier}`}>
                      {EQUIP_TIER_LABEL[inst.tier]}
                    </span>
                    {ownerName ? (
                      <span className="ec-owner-pill" title={`当前由 ${ownerName} 穿戴`}>
                        已装:{ownerName.replace('蜜蜂', '蜂')}
                      </span>
                    ) : (
                      <span className="ec-free-pill">仓库</span>
                    )}
                  </div>

                  <div className="ec-body">
                    <img
                      src={equipSpriteSrc(inst.itemId)}
                      alt={name}
                      className="px-img-28"
                      draggable={false}
                    />
                    <div className="ec-meta">
                      <div className="ec-name">{name}</div>
                      <div className="ec-desc">{desc}</div>
                    </div>
                  </div>

                  {mergePreview && (
                    <div className="ec-merge-banner">
                      ✦ 点此合成 → <strong>{mergePreview.resultName}</strong>
                    </div>
                  )}

                  {owner && (
                    <div className="ec-owner-foot">
                      <button
                        className="prts-btn prts-btn--ghost prts-btn--xs prts-btn--full"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          onDispatch(
                            { type: 'UNEQUIP_ITEM', beeId: owner.id, itemId: inst.id },
                            `已从 ${ownerName} 卸下 ${name}`,
                          );
                        }}
                      >
                        卸下放回仓库
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 3: COMBO MYTHIC RECIPES QUICK-FORGE BAR */}
      <section className="shop-section">
        <div className="section-head">
          <div>
            <div className="pane-kicker mono">FORGE RECIPES // MYTHIC COMBOS &amp; ADVANCEMENT</div>
            <h2 className="section-title">
              锻造合成配方速查（2×同名基础装 → 进阶紫装 · {comboRecipes.length} 大神话组合）
            </h2>
          </div>
        </div>

        <div className="recipes-grid">
          {comboRecipes.map((recipe) => {
            const metaA = snapshot.catalog.equips?.[recipe.inputA];
            const metaB = snapshot.catalog.equips?.[recipe.inputB];
            const metaRes = snapshot.catalog.equips?.[recipe.resultItemId];

            const candA = freeItems.find((i) => i.itemId === recipe.inputA && i.tier === 'base');
            const candB = freeItems.find(
              (i) => i.itemId === recipe.inputB && i.tier === 'base' && i.id !== candA?.id,
            );
            const canForgeNow = Boolean(candA && candB);

            return (
              <div
                key={recipe.id}
                className={`recipe-card ${canForgeNow ? 'is-ready' : ''}`}
              >
                <div className="rc-formula">
                  <div className={`rc-ing ${candA ? 'is-have' : ''}`}>
                    <img src={equipSpriteSrc(recipe.inputA)} alt={metaA?.name ?? recipe.inputA} className="px-img-20" />
                    <span>{metaA?.name ?? recipe.inputA}</span>
                  </div>
                  <span className="rc-op">+</span>
                  <div className={`rc-ing ${candB ? 'is-have' : ''}`}>
                    <img src={equipSpriteSrc(recipe.inputB)} alt={metaB?.name ?? recipe.inputB} className="px-img-20" />
                    <span>{metaB?.name ?? recipe.inputB}</span>
                  </div>
                  <span className="rc-op">=</span>
                  <div className="rc-result">
                    <img
                      src={equipSpriteSrc(recipe.resultItemId)}
                      alt={metaRes?.name ?? recipe.resultItemId}
                      className="px-img-24"
                    />
                    <strong>{metaRes?.name ?? recipe.resultItemId}</strong>
                  </div>
                </div>

                <p className="rc-desc">{metaRes?.description ?? recipe.description}</p>

                <div className="rc-foot">
                  <span className="rc-status mono">
                    {canForgeNow
                      ? '✓ 仓库材料齐备'
                      : `缺少：${!candA ? metaA?.name ?? recipe.inputA : ''}${
                          !candA && !candB ? ' + ' : ''
                        }${!candB ? metaB?.name ?? recipe.inputB : ''}`}
                  </span>
                  <button
                    className={`prts-btn ${canForgeNow ? 'prts-btn--gold' : 'prts-btn--ghost'} prts-btn--xs`}
                    disabled={!canForgeNow}
                    onClick={() => {
                      if (!candA || !candB) return;
                      onDispatch(
                        { type: 'MERGE_EQUIP', itemIdA: candA.id, itemIdB: candB.id },
                        `神话锻造完成！获得「${metaRes?.name ?? recipe.resultItemId}」！`,
                      );
                    }}
                  >
                    ✦ 立即锻造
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
