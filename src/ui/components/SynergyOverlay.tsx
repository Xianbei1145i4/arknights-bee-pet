import React, { useMemo } from 'react';
import { HIVE_COLS } from '../../shared/types';
import type { SynergyKind, SynergyLink } from '../../shared/types';
import { SYNERGY_META } from '../utils/format';

export interface SynergyOverlayProps {
  links: SynergyLink[];
  selectedSlot: number | null;
  hoveredSlot: number | null;
  highlightKind: SynergyKind | null;
}

interface PositionedLink {
  key: string;
  kind: SynergyKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  mx: number;
  my: number;
  isFocus: boolean;
  isDimmed: boolean;
}

function slotCenter(slot: number): { x: number; y: number } {
  const col = slot % HIVE_COLS;
  const row = Math.floor(slot / HIVE_COLS);
  return {
    x: col * 100 + 50,
    y: row * 100 + 50,
  };
}

export function SynergyOverlay({
  links,
  selectedSlot,
  hoveredSlot,
  highlightKind,
}: SynergyOverlayProps): React.ReactElement {
  const focusSlot = hoveredSlot ?? selectedSlot;

  const positioned = useMemo<PositionedLink[]>(() => {
    if (links.length === 0) return [];

    // Group by unordered pair so parallel/bidirectional links offset neatly without colliding
    const pairBuckets = new Map<string, SynergyLink[]>();
    for (const link of links) {
      const a = Math.min(link.fromSlot, link.toSlot);
      const b = Math.max(link.fromSlot, link.toSlot);
      const pairKey = `${a}-${b}`;
      const list = pairBuckets.get(pairKey);
      if (list) list.push(link);
      else pairBuckets.set(pairKey, [link]);
    }

    const result: PositionedLink[] = [];
    for (const [pairKey, bucket] of pairBuckets.entries()) {
      const count = bucket.length;
      bucket.forEach((link, idx) => {
        const p1 = slotCenter(link.fromSlot);
        const p2 = slotCenter(link.toSlot);
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;

        // Trim ends neatly so conduits enter each bee node cleanly behind the sprite
        const trimStart = 12;
        const trimEnd = 12;
        // Normal vector for parallel separation (use canonical direction for consistent spread)
        const canonSign = link.fromSlot < link.toSlot ? 1 : -1;
        const nx = -uy * canonSign;
        const ny = ux * canonSign;
        const offset = count > 1 ? (idx - (count - 1) / 2) * 8.5 : 0;

        const x1 = p1.x + ux * trimStart + nx * offset;
        const y1 = p1.y + uy * trimStart + ny * offset;
        const x2 = p2.x - ux * trimEnd + nx * offset;
        const y2 = p2.y - uy * trimEnd + ny * offset;

        const matchesKind = !highlightKind || highlightKind === link.kind;
        const matchesSlot =
          focusSlot === null || link.fromSlot === focusSlot || link.toSlot === focusSlot;
        const isFocus =
          (highlightKind !== null && highlightKind === link.kind) ||
          (focusSlot !== null && matchesSlot && matchesKind);
        const isDimmed = !matchesKind || (focusSlot !== null && !matchesSlot);

        result.push({
          key: `${pairKey}-${link.fromSlot}-${link.toSlot}-${link.kind}-${idx}`,
          kind: link.kind,
          x1,
          y1,
          x2,
          y2,
          mx: (x1 + x2) / 2,
          my: (y1 + y2) / 2,
          isFocus,
          isDimmed,
        });
      });
    }

    // Draw dimmed lines first, focused lines on top
    return result.sort((a, b) => Number(a.isFocus) - Number(b.isFocus));
  }, [links, focusSlot, highlightKind]);

  return (
    <svg
      className="synergy-svg-overlay"
      viewBox="0 0 400 300"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <filter id="prts-syn-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {positioned.map((seg) => {
        const meta = SYNERGY_META[seg.kind];
        const opacity = seg.isDimmed ? 0.14 : seg.isFocus ? 0.96 : 0.62;
        const strokeWidth = seg.isFocus ? 3.2 : 2.1;

        return (
          <g key={seg.key} opacity={opacity}>
            {/* Outer soft halo */}
            <line
              x1={seg.x1}
              y1={seg.y1}
              x2={seg.x2}
              y2={seg.y2}
              stroke={meta.color}
              strokeWidth={strokeWidth + 3}
              strokeOpacity={0.22}
              strokeLinecap="round"
            />
            {/* Core glowing tactical beam */}
            <line
              x1={seg.x1}
              y1={seg.y1}
              x2={seg.x2}
              y2={seg.y2}
              stroke={meta.color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              filter="url(#prts-syn-glow)"
              className="synergy-beam-flow"
            />
            {/* Midpoint node diamond */}
            <circle
              cx={seg.mx}
              cy={seg.my}
              r={seg.isFocus ? 3.1 : 2.2}
              fill="#ffffff"
              stroke={meta.color}
              strokeWidth={1.3}
            />
          </g>
        );
      })}
    </svg>
  );
}
