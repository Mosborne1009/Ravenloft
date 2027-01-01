import { saveCampaign, undo } from '../src/persistence.ts'
import { deathSave, setInitiative, nextTurn, startReadyCheck, beginBattle } from '../src/combat/initiative.ts'
import {
  findActor,
  aggregateStats,
  orderedActors,
  templates,
  initiativeBonus,
  monsterFeatures,
  encounters,
} from '../src/selectors.ts'
import { openAction, graze, applyAction } from '../src/combat/targeting.ts'
import { FX } from '../data/conditions.ts'
import { refresh } from '../src/refresh.ts'
import { exportCampaign, importCampaign } from '../src/campaign/history.ts'
import { confirmDialog } from '../src/dialogs.ts'
import { earlyEffects } from '../src/render.ts'
import { TPL } from '../data/monsters.ts'
import { SPL, SPF } from '../data/spells.ts'
import { HNT, nk } from '../data/actions.ts'
import { ITEMS, LL } from '../data/items.ts'
import { claim, watchMySheet, claimedId, sheetError, unclaim } from '../src/multiplayer/sheets.ts'
import { startEncounter, addAll } from '../src/combat/encounters.ts'
import * as visibility from '../domain/snapshot.ts'
import { state, select, mirrorStore } from '../src/state.ts'
// The fixture is linked into disposable builds only. Read state at access time.
export function installFixture() {
  Object.defineProperties(window, {
    snap: { value: () => visibility.snapshot(state.campaign.cur!, state.campaign.party) },
    __browserFixture: { value: true },
    $: { get: () => select },
    S: { get: () => state.campaign },
    sv: { get: () => saveCampaign },
    ds: { get: () => deathSave },
    gc: { get: () => findActor },
    dm: { get: () => openAction },
    gz: { get: () => graze },
    ap: { get: () => applyAction },
    agg: { get: () => aggregateStats },
    srt: { get: () => orderedActors },
    setI: { get: () => setInitiative },
    nx: { get: () => nextTurn },
    FX: { get: () => FX },
    undo: { get: () => undo },
    render: { get: () => refresh },
    exp: { get: () => exportCampaign },
    imp: { get: () => importCampaign },
    dgGo: { get: () => confirmDialog },
    startRC: { get: () => startReadyCheck },
    beginB: { get: () => beginBattle },
    fxEarly: { get: () => earlyEffects },
    T: { get: () => templates },
    TPL: { get: () => TPL },
    ib: { get: () => initiativeBonus },
    PFO: { get: () => monsterFeatures },
    EN: { get: () => encounters },
    SPL: { get: () => SPL },
    SPF: { get: () => SPF },
    HNT: { get: () => HNT },
    nk: { get: () => nk },
    ITEMS: { get: () => ITEMS },
    LL: { get: () => LL },
    LT: { get: () => state.timestamp },
    IDB: { get: () => mirrorStore },
    UN: { get: () => state.undoStack },
    dg: { get: () => state.dialog },
    dmSync: { get: () => state.dmSync },
    NETA: { get: () => state.game },
    DEV: { get: () => state.deviceId },
    PL: { get: () => state.roster },
    claim: { get: () => claim },
    CL: { get: () => state.claims },
    watchMySheet: { get: () => watchMySheet },
    SH: { get: () => state.sheets },
    myPid: { get: () => claimedId },
    sheetError: { get: () => sheetError },
    unclaim: { get: () => unclaim },
    nb: { get: () => startEncounter },
    addAll: { get: () => addAll },
    P: {
      get: () => state.live,
      set: (value: typeof state.live) => {
        state.live = value
      },
    },
    tab: {
      get: () => state.activeTab,
      set: (value: typeof state.activeTab) => {
        state.activeTab = value
      },
    },
    FXI: {
      get: () => state.effectReady,
      set: (value: typeof state.effectReady) => {
        state.effectReady = value
      },
    },
    FXID: {
      get: () => state.effectId,
      set: (value: typeof state.effectId) => {
        state.effectId = value
      },
    },
  })
}
