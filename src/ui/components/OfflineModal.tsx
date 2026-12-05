import React from 'react';
import { ICON_SPRITES } from '../../shared/assets';
import type { OfflineReport } from '../../shared/types';
import { formatDuration, formatNum, spriteSrc } from '../utils/format';

export interface OfflineModalProps {
  report: OfflineReport;
  onDismiss: () => void;
}

export function OfflineModal({ report, onDismiss }: OfflineModalProps): React.ReactElement {
  const wasCapped = report.elapsedSec > report.cappedSec + 1;

  return (
    <div className="prts-modal-backdrop" role="dialog" aria-modal="true">
      <div className="prts-modal chamfer-lg">
        <div className="prts-modal-stripe" />
        <div className="prts-modal-head">
          <div className="prts-modal-kicker">PRTS // OFFLINE TELEMETRY BRIEFING</div>
          <h2 className="prts-modal-title">博士欢迎回来 · 离线挂机简报</h2>
        </div>

        <div className="prts-modal-body">
          <div className="offline-time-row">
            <span>离线时长</span>
            <strong className="mono">
              {formatDuration(report.elapsedSec)}
              {wasCapped ? `（按最高 ${formatDuration(report.cappedSec)} 结算）` : ''}
            </strong>
          </div>

          <div className="offline-rewards-grid">
            <div className="offline-reward-card is-honey">
              <img src={spriteSrc(ICON_SPRITES.honey)} alt="蜂蜜" className="px-img-28" />
              <div>
                <div className="offline-reward-label">蜂蜜入账</div>
                <div className="offline-reward-val mono">+{formatNum(report.honeyGained)}</div>
              </div>
            </div>
            <div className="offline-reward-card is-pollen">
              <img src={spriteSrc(ICON_SPRITES.pollen)} alt="花粉" className="px-img-28" />
              <div>
                <div className="offline-reward-label">花粉入账</div>
                <div className="offline-reward-val mono">+{formatNum(report.pollenGained)}</div>
              </div>
            </div>
            <div className="offline-reward-card is-ice">
              <img src={spriteSrc(ICON_SPRITES.iceHoney)} alt="冰蜂蜜" className="px-img-28" />
              <div>
                <div className="offline-reward-label">冰蜂蜜入账</div>
                <div className="offline-reward-val mono">+{formatNum(report.iceHoneyGained)}</div>
              </div>
            </div>
          </div>

          <div className="offline-note">
            <span className="offline-note-tag">谢拉格防冻保护</span>
            离线期间冰蜂巢寒冷值已安全限位于 70 以下，蜂群均安然无恙；回归后请留意为冰蜂巢搓暖或开启暖炉。
          </div>
        </div>

        <div className="prts-modal-foot">
          <button className="prts-btn prts-btn--gold prts-btn--lg" onClick={onDismiss}>
            确认签收并接入蜂巢终端
          </button>
        </div>
      </div>
    </div>
  );
}
