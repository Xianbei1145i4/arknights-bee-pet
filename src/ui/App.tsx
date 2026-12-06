/**
 * Arknights / PRTS Management Terminal Root (`src/ui/App.tsx`, v2.0).
 * Connects to Electron Main authoritative engine via `window.arkBee`.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ICON_SPRITES } from '../shared/assets';
import type { PanelTabId } from '../shared/ipc';
import { playSfx, type SfxKind } from '../shared/sfx';
import type { GameAction, GameSnapshot } from '../shared/types';
import { OfflineModal } from './components/OfflineModal';
import { TopBar } from './components/TopBar';
import { spriteSrc } from './utils/format';
import { ArchiveView } from './views/ArchiveView';
import { ArmoryView } from './views/ArmoryView';
import { FlowersView } from './views/FlowersView';
import { HivesView } from './views/HivesView';
import { ShopView } from './views/ShopView';
import { TechView } from './views/TechView';

interface ToastState {
  id: number;
  kind: 'info' | 'error' | 'celebrate';
  text: string;
}

function sfxForAction(action: GameAction): SfxKind | null {
  switch (action.type) {
    case 'BUY_SKILL_POINT':
    case 'RECRUIT_BEE':
    case 'BUY_DRAFT_BEE':
    case 'BUILD_HIVE':
    case 'CONVERT_HIVE':
    case 'BUY_WARMER':
    case 'PLANT_FLOWER':
    case 'UNLOCK_TECH':
      return 'buy';
    case 'EVOLVE_BEE':
      return 'evolve';
    case 'OPEN_EQUIP_CRATE':
    case 'PICK_EQUIP_CHOICE':
      return 'crate';
    case 'MERGE_EQUIP':
      return 'merge';
    case 'CLAIM_MISSION':
      return 'mission';
    case 'TRIGGER_DEFROST_5':
      return 'defrost5';
    case 'WARM_BEE':
    case 'PAT_HIVE':
    case 'TRIGGER_HEAT_PULSE':
      return 'thaw';
    case 'PET_BEE':
    case 'INTERACT_BEE':
    case 'INTERACT_AVATAR':
      return 'pet';
    case 'TRIGGER_FEVER':
      return 'fever';
    case 'STRIKE_INVADER':
      return 'parry';
    case 'KINDLE_BONFIRE':
    case 'ASCEND_NG_PLUS':
      return 'bonfire';
    case 'DRINK_ESTUS':
      return 'estus';
    case 'DROP_NECTAR_TREAT':
      return 'treat';
    case 'RETRIEVE_SOULS':
    case 'CLAIM_AIRDROP':
      return 'mission';
    case 'REFRESH_DRAFT':
    case 'TOGGLE_LOCK_DRAFT':
    case 'EQUIP_ITEM':
    case 'UNEQUIP_ITEM':
    case 'DISMANTLE_EQUIP':
    case 'TOGGLE_WARMER':
    case 'SET_DIFFICULTY':
    case 'PLACE_BEE':
    case 'SWAP_SLOTS':
    case 'UNASSIGN_BEE':
    case 'SELECT_HIVE':
      return 'click';
    default:
      return null;
  }
}

export function App(): React.ReactElement {
  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<PanelTabId>('hives');
  const [selectedBeeId, setSelectedBeeId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastSeqRef = useRef(1);
  const lastLocalSfxRef = useRef<number>(0);

  const showToast = useCallback((kind: ToastState['kind'], text: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    const id = toastSeqRef.current++;
    setToast({ id, kind, text });
    toastTimerRef.current = setTimeout(() => {
      setToast((cur) => (cur && cur.id === id ? null : cur));
    }, 3400);
  }, []);

  useEffect(() => {
    let alive = true;

    window.arkBee
      .getState()
      .then((initial) => {
        if (!alive) return;
        setSnapshot(initial);
        if (initial.bees.length > 0) {
          setSelectedBeeId((cur) => cur ?? initial.bees[0].id);
        }
      })
      .catch(() => {
        if (alive) showToast('error', '无法连接 PRTS 模拟引擎核心');
      });

    const unsubState = window.arkBee.onStateUpdate(({ snapshot: next, events }) => {
      if (!alive) return;
      setSnapshot(next);

      const recentlyPlayedLocal = Date.now() - lastLocalSfxRef.current < 180;
      const playBgSfx = (kind: SfxKind) => {
        // Avoid double-echoing SFX already played by desktop overlay or local panel click
        if (recentlyPlayedLocal) return;
        if (next.settings.petHidden) {
          playSfx(kind, next.settings);
        }
      };

      for (const ev of events) {
        if (
          ev.type === 'BEE_EVOLVED' ||
          ev.type === 'AIRDROP_CLAIMED' ||
          ev.type === 'fever_start' ||
          ev.type === 'equip_merge' ||
          ev.type === 'miracle_proc' ||
          ev.type === 'BONFIRE_LIT' ||
          ev.type === 'ESTUS_DRINK' ||
          ev.type === 'ENEMY_FELLED' ||
          ev.type === 'SOULS_RETRIEVED' ||
          ev.type === 'NG_PLUS_ASCEND' ||
          ev.type === 'MISSION_CLAIMED' ||
          ev.type === 'NECTAR_TREAT_DROP' ||
          ev.type === 'CARLTON_REVIVE'
        ) {
          showToast('celebrate', ev.line);
          if (ev.type === 'ENEMY_FELLED') playBgSfx('enemy_felled');
          else if (ev.type === 'CARLTON_REVIVE') playBgSfx('carlton');
          else if (ev.type === 'fever_start') playBgSfx('fever');
          else if (ev.type === 'MISSION_CLAIMED') playBgSfx('mission');
        } else if (ev.type === 'DEFROST_5_BURST') {
          if (!ev.auto) showToast('info', ev.line);
          playBgSfx('defrost5');
        } else if (ev.type === 'INVADER_SPAWN' || ev.type === 'HONEY_LOST') {
          showToast('error', ev.line);
          if (ev.type === 'HONEY_LOST') playBgSfx('honey_lost');
        } else if (ev.type === 'AVATAR_CHEER') {
          showToast(
            'celebrate',
            `${ev.text}${ev.honeyBonus > 0 ? ` (+${Math.round(ev.honeyBonus)} 蜂蜜)` : ''}`,
          );
        }
      }
    });

    const unsubFocus = window.arkBee.onFocusHive((opts) => {
      if (!alive) return;
      if (opts.tab) {
        setActiveTab(opts.tab);
      } else if (opts.hiveId) {
        setActiveTab('hives');
      }
      if (opts.hiveId) {
        window.arkBee
          .dispatch({ type: 'SELECT_HIVE', hiveId: opts.hiveId })
          .then((res) => {
            if (alive && res?.snapshot) setSnapshot(res.snapshot);
          })
          .catch(() => {});
      }
    });

    return () => {
      alive = false;
      unsubState();
      unsubFocus();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [showToast]);

  useEffect(() => {
    if (!snapshot) return;
    if (selectedBeeId && !snapshot.bees.some((b) => b.id === selectedBeeId)) {
      setSelectedBeeId(snapshot.bees[0]?.id ?? null);
    }
  }, [snapshot, selectedBeeId]);

  const handleSelectTab = useCallback(
    (tab: PanelTabId) => {
      if (snapshot) playSfx('click', snapshot.settings);
      setActiveTab(tab);
    },
    [snapshot],
  );

  const handleDispatch = useCallback(
    (action: GameAction, successMsg?: string) => {
      window.arkBee
        .dispatch(action)
        .then((res) => {
          if (res?.snapshot) {
            setSnapshot(res.snapshot);
          }
          if (!res.ok) {
            showToast('error', res.error || '操作未满足执行条件');
          } else {
            const sfx = sfxForAction(action);
            if (sfx) {
              lastLocalSfxRef.current = Date.now();
              playSfx(sfx, res.snapshot?.settings ?? snapshot?.settings);
            }
            if (successMsg) {
              showToast(
                action.type === 'EVOLVE_BEE' ||
                  action.type === 'UNLOCK_TECH' ||
                  action.type === 'MERGE_EQUIP' ||
                  action.type === 'TRIGGER_FEVER' ||
                  action.type === 'CLAIM_MISSION'
                  ? 'celebrate'
                  : 'info',
                successMsg,
              );
            }
          }
        })
        .catch(() => {
          showToast('error', 'PRTS 指令发送失败，请重试');
        });
    },
    [showToast, snapshot?.settings],
  );

  if (!snapshot) {
    return (
      <div className="prts-shell">
        <header className="prts-header">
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
                  <span className="prts-ver mono">v2.0</span>
                </div>
                <div className="prts-brand-sub">INITIALIZING NEURAL LINK...</div>
              </div>
            </div>
            <div className="prts-win-controls">
              <button
                className="prts-win-btn"
                title="最小化"
                onClick={() => window.arkBee.minimizePanel()}
              >
                ─
              </button>
              <button
                className="prts-win-btn prts-win-btn--close"
                title="隐藏"
                onClick={() => window.arkBee.hidePanel()}
              >
                ×
              </button>
            </div>
          </div>
        </header>
        <main className="prts-boot-screen">
          <div className="boot-ring" />
          <div className="boot-title mono">PRTS // STRONGHOLD APIARY v2.0</div>
          <div className="boot-sub">正在接入罗德岛桌面蜂群模拟核心...</div>
        </main>
      </div>
    );
  }

  return (
    <div className="prts-shell">
      <TopBar
        snapshot={snapshot}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onDispatch={handleDispatch}
      />

      <main className="prts-main">
        {activeTab === 'hives' && (
          <HivesView
            snapshot={snapshot}
            selectedBeeId={selectedBeeId}
            onSelectBee={setSelectedBeeId}
            onDispatch={handleDispatch}
            onNavigateTab={handleSelectTab}
          />
        )}
        {activeTab === 'shop' && (
          <ShopView
            snapshot={snapshot}
            onDispatch={handleDispatch}
            onNavigateTab={handleSelectTab}
          />
        )}
        {activeTab === 'tech' && (
          <TechView
            snapshot={snapshot}
            onDispatch={handleDispatch}
            onNavigateTab={handleSelectTab}
          />
        )}
        {activeTab === 'armory' && (
          <ArmoryView
            snapshot={snapshot}
            onDispatch={handleDispatch}
            onNavigateTab={handleSelectTab}
          />
        )}
        {activeTab === 'flowers' && (
          <FlowersView snapshot={snapshot} onDispatch={handleDispatch} />
        )}
        {activeTab === 'archive' && (
          <ArchiveView snapshot={snapshot} onDispatch={handleDispatch} />
        )}
      </main>

      {toast && (
        <div key={toast.id} className={`prts-toast prts-toast--${toast.kind}`} role="status">
          <span className="toast-bar" />
          <span className="toast-text">{toast.text}</span>
        </div>
      )}

      {snapshot.offlineReport && (
        <OfflineModal
          report={snapshot.offlineReport}
          onDismiss={() => handleDispatch({ type: 'DISMISS_OFFLINE_REPORT' })}
        />
      )}
    </div>
  );
}
