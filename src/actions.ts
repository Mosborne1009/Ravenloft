import { bindActions } from '../views/events.ts'
import { switchMode, toggleSharing, toggleHidden } from './multiplayer/sharing.ts'
import {
  addAll,
  addEnemy,
  addPlayer,
  endBattle,
  goHome,
  confirmEncounter,
  reviewVictory,
} from './combat/encounters.ts'
import { select, state } from './state.ts'
import { addLoot, fillLoot, removeLoot, selectLootTarget } from './campaign/loot.ts'
import { addMember, editMember, restAll, removeMember, setHP } from './campaign/party.ts'
import {
  saveTemplate,
  cancelEncounter,
  deleteEncounter,
  deleteTemplate,
  editEncounter,
  editTemplate,
  saveEncounter,
  importFile,
} from './campaign/library.ts'
import {
  applyAction,
  closeAction,
  miss,
  openAction,
  graze,
  rollAmount,
  fillTargets,
} from './combat/targeting.ts'
import {
  approveSheet,
  watchMySheet,
  editSheet,
  continuePlayer,
  submitInitiative,
  selectPlayerTab,
  releaseCharacter,
  unclaim,
  playerMessage,
  saveSheet,
} from './multiplayer/sheets.ts'
import { refresh } from './refresh.ts'
import {
  beginBattle,
  cancelReadyCheck,
  deathSave,
  nextTurn,
  rollEnemies,
  startReadyCheck,
  setDexterity,
  setInitiative,
} from './combat/initiative.ts'
import {
  addCondition,
  chooseCondition,
  editCondition,
  removeActor,
  temporaryHealth,
} from './combat/conditions.ts'
import { copyLink, createGame } from './multiplayer/multiplayer.ts'
import { cyclePreference, setPreferences, togglePreference } from './combat/preferences.ts'
import { deleteBattle, exportCampaign, importCampaign, toggleLog } from './campaign/history.ts'
import { removePortrait, choosePortrait } from './campaign/images.ts'
import { confirmDialog, cancelDialog } from './dialogs.ts'
import { dismissDeath, dismissDrop, dismissSave } from './screens/playerStatus.ts'
import { disengage, flee, triggerGraphic, returnToBattle } from './combat/movement.ts'
import { showInfo, useLegendaryAction, useResistance, saveNotes } from './combat/notes.ts'
import { showLoot } from './screens/rewards.ts'
import { undo } from './persistence.ts'

export function registerActions() {
  bindActions({
    click: {
      md: () => switchMode(),
      tg: () => toggleSharing(),
      addAll: () => addAll(),
      addEnemy: () => addEnemy(select('#et').value),
      addLoot: () => addLoot(),
      addP: () => addMember(),
      addPC: (el) => addPlayer(el.dataset.arg!),
      addT: () => saveTemplate(),
      ap: () => applyAction(),
      approveSheet: (el) => approveSheet(el.dataset.arg!),
      backdrop: (el, event) => {
        if (el === event.target) {
          state.sheetOpen = false
          refresh()
        }
      },
      beginB: () => beginBattle(),
      cancelE: () => cancelEncounter(),
      cancelRC: () => cancelReadyCheck(),
      cancelTemplate: () => {
        state.editingTemplate = null
        refresh()
      },
      cd: (el) => addCondition(el.dataset.arg!),
      cdq: (el) => chooseCondition(el.dataset.arg!),
      checkAccess: () => {
        watchMySheet()
        refresh()
      },
      ci: (el) => editCondition(el.dataset.arg!, Number(el.dataset.extra! as 's' | 'f' | '1' | '20')),
      closeAlert: (el) => el.closest('#al')?.remove(),
      closeInfo: () => {
        state.infoTarget = null
        refresh()
      },
      closeSheet: () => {
        state.sheetOpen = false
        refresh()
      },
      cm: () => closeAction(),
      cp: (el) => copyLink(el.dataset.arg!),
      criticalFail: () => miss(1),
      cycleTarget: (el) => cyclePreference(el),
      delB: (el) => deleteBattle(el.dataset.arg!),
      delE: (el) => deleteEncounter(el.dataset.k!),
      delImg: (el) => removePortrait(el.dataset.k!),
      delT: (el) => deleteTemplate(el.dataset.k!),
      dgGo: () => confirmDialog(),
      dgX: () => cancelDialog(),
      dismissDeath: () => {
        dismissDeath()
        refresh()
      },
      dismissDrop: () => {
        dismissDrop()
        refresh()
      },
      dismissSave: () => {
        dismissSave()
        refresh()
      },
      dm: (el) => openAction(el.dataset.arg!),
      dmSheet: (el) => editSheet(el.dataset.arg!),
      ds: (el) => deathSave(el.dataset.arg!, el.dataset.extra! as 's' | 'f' | '1' | '20'),
      dsg: (el) => disengage(el.dataset.arg!),
      edP: (el) => editMember(el.dataset.arg!),
      editE: (el) => editEncounter(el.dataset.k!),
      editT: (el) => editTemplate(el.dataset.k!),
      endB: () => endBattle(),
      exp: () => exportCampaign(),
      fillLoot: () => fillLoot(),
      flee: (el) => flee(el.dataset.arg!),
      gfx: (el) => triggerGraphic(el.dataset.arg!),
      goHome: () => goHome(),
      gz: () => graze(),
      hn: (el) => toggleHidden(el.dataset.arg!),
      imp: () => importCampaign(),
      inf: (el) => showInfo(el.dataset.arg!),
      la: (el) => useLegendaryAction(el.dataset.arg!),
      lbX: (el) => removeLoot(Number(el.dataset.arg!)),
      lootD: () => showLoot(),
      lr: (el) => useResistance(el.dataset.arg!),
      miss: () => miss(),
      mkGame: () => createGame(),
      navigate: (el) => {
        state.activeTab = el.dataset.arg! as typeof state.activeTab
        refresh()
      },
      newB: (el) => confirmEncounter(el.dataset.k!),
      emptyBattle: () => confirmEncounter(''),
      nx: () => nextTurn(),
      openSheet: () => {
        state.sheetOpen = true
        refresh()
      },
      pcont: () => continuePlayer(),
      pickImg: (el) => choosePortrait(el.dataset.k!),
      pkAll: (el) => setPreferences(el.dataset.arg!),
      pkTog: (el) => togglePreference(el),
      psub: () => submitInitiative(),
      ptab: (el) => selectPlayerTab(el.dataset.arg!),
      relC: (el) => releaseCharacter(el.dataset.arg!),
      restAll: () => restAll(),
      rm: (el) => removeActor(el.dataset.arg!),
      rmP: (el) => removeMember(el.dataset.arg!),
      rollA: () => rollAmount(),
      rollE: () => rollEnemies(),
      rtn: (el) => returnToBattle(el.dataset.arg!),
      saveE: () => saveEncounter(),
      scrollActor: (el) =>
        document
          .querySelector('[data-cid="' + CSS.escape(el.dataset.arg!) + '"]')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      setHP: (el) => setHP(el.dataset.arg!),
      startRC: () => startReadyCheck(),
      svN: () => saveNotes(),
      th: (el) => temporaryHealth(el.dataset.arg!),
      tlog: (el) => toggleLog(el.dataset.arg!),
      unclaim: () => unclaim(),
      undo: () => undo(),
      vrev: () => reviewVictory(),
    },
    change: {
      impF: (el) => importFile(el as HTMLInputElement),
      pme: (el) => playerMessage((el as HTMLInputElement).value),
      setD: (el) => setDexterity(el.dataset.arg!, (el as HTMLInputElement).value),
      setI: (el) => setInitiative(el.dataset.arg!, (el as HTMLInputElement).value),
      shSave: () => saveSheet(),
    },
    input: {
      fillT: () => fillTargets(),
      filterTemplates: (el) => {
        const q = (el as HTMLInputElement).value.toLowerCase()
        document
          .querySelectorAll<HTMLElement>('.tr')
          .forEach((e) => (e.style.display = e.dataset.n!.toLowerCase().includes(q) ? '' : 'none'))
      },
      initiativeDraft: (el) => {
        state.initiativeInput = (el as HTMLInputElement).value
      },
      lbSel: () => selectLootTarget(),
    },
  })
}
