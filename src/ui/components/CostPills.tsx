import React from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import type { Currencies, ResourceCost } from '../../shared/types';
import { formatExactCost, spriteSrc } from '../utils/format';

export interface CostPillsProps {
  cost: ResourceCost;
  currencies: Currencies;
  compact?: boolean;
}

export function CostPills({
  cost,
  currencies,
  compact = false,
}: CostPillsProps): React.ReactElement {
  const items: Array<{ key: string; icon: string; label: string; amount: number; ok: boolean }> =
    [];

  if (cost.honey && cost.honey > 0) {
    items.push({
      key: 'honey',
      icon: ICON_SPRITES.honey,
      label: '蜂蜜',
      amount: cost.honey,
      ok: currencies.honey >= cost.honey,
    });
  }
  if (cost.pollen && cost.pollen > 0) {
    items.push({
      key: 'pollen',
      icon: ICON_SPRITES.pollen,
      label: '花粉',
      amount: cost.pollen,
      ok: currencies.pollen >= cost.pollen,
    });
  }
  if (cost.iceHoney && cost.iceHoney > 0) {
    items.push({
      key: 'iceHoney',
      icon: ICON_SPRITES.iceHoney,
      label: '冰蜂蜜',
      amount: cost.iceHoney,
      ok: currencies.iceHoney >= cost.iceHoney,
    });
  }
  if (cost.skillPoints && cost.skillPoints > 0) {
    items.push({
      key: 'skillPoints',
      icon: ICON_SPRITES.skillPoints,
      label: '研发点',
      amount: cost.skillPoints,
      ok: currencies.skillPoints >= cost.skillPoints,
    });
  }

  return (
    <div className={`cost-pills ${compact ? 'is-compact' : ''}`}>
      {items.map((item) => (
        <span
          key={item.key}
          className={`cost-pill cost-pill--${item.key} ${item.ok ? 'is-ok' : 'is-short'}`}
          title={`${item.label}需求: ${formatExactCost(item.amount)}`}
        >
          <img
            src={spriteSrc(item.icon)}
            alt={item.label}
            className="cost-pill-icon"
            draggable={false}
          />
          <span className="cost-pill-val">{formatExactCost(item.amount)}</span>
        </span>
      ))}
    </div>
  );
}
