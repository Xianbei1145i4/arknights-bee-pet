import React, { useState } from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import type { EliteTier } from '../../shared/types';
import { spriteSrc } from '../utils/format';

export interface PixelSpriteProps {
  spriteId: string;
  flapSpriteId?: string;
  alt?: string;
  size?: number;
  className?: string;
  animateOnHover?: boolean;
  frozen?: boolean;
  chilled?: boolean;
  elite?: EliteTier;
  showEliteBadge?: boolean;
}

export function PixelSprite({
  spriteId,
  flapSpriteId,
  alt = '',
  size = 32,
  className = '',
  animateOnHover = false,
  frozen = false,
  chilled = false,
  elite = 0,
  showEliteBadge = false,
}: PixelSpriteProps): React.ReactElement {
  const [hovered, setHovered] = useState(false);
  const [failed, setFailed] = useState(false);

  const activeId =
    animateOnHover && hovered && flapSpriteId && !frozen ? flapSpriteId : spriteId;

  return (
    <span
      className={`px-sprite-wrap ${chilled && !frozen ? 'is-chilled' : ''} ${
        frozen ? 'is-frozen' : ''
      } ${elite === 2 ? 'is-e2-aura' : elite === 1 ? 'is-e1-aura' : ''} ${className}`}
      style={{ width: size, height: size }}
      onMouseEnter={animateOnHover ? () => setHovered(true) : undefined}
      onMouseLeave={animateOnHover ? () => setHovered(false) : undefined}
    >
      {failed ? (
        <span className="px-sprite-fallback" style={{ width: size, height: size }}>
          {alt.slice(0, 1) || '◆'}
        </span>
      ) : (
        <img
          src={spriteSrc(activeId)}
          alt={alt}
          width={size}
          height={size}
          draggable={false}
          className="px-sprite-img"
          onError={() => setFailed(true)}
        />
      )}

      {frozen && (
        <img
          src={spriteSrc(ICON_SPRITES.frozenOverlay)}
          alt="已冻结"
          width={size}
          height={size}
          draggable={false}
          className="px-sprite-overlay"
        />
      )}

      {showEliteBadge && elite > 0 && (
        <img
          src={spriteSrc(elite === 2 ? ICON_SPRITES.elite2 : ICON_SPRITES.elite1)}
          alt={`E${elite}`}
          className="px-sprite-elite"
          draggable={false}
        />
      )}
    </span>
  );
}
