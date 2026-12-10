import {
  advanceChapterThree,
  breakCastleDoor,
  startChapterThree,
} from "./game/chapter3";
import { campaignCastleLayer } from "./ui/castle-campaign";
import { chapterThreeMarkup } from "./ui/chapter3-presentation";
import { automaticSaves, storeAutomaticSave } from "./game/automatic-saves";
import { gameBuild, recoverySeat, type RecoverySeat } from "./network/recovery";
import {
  exportDiagnostic,
  installDiagnostics,
  traceDiagnostic,
} from "./ui/diagnostics";
import { renderScaleVote } from "./ui/scale-vote";
import { weaponAdvantageMarkup } from "./ui/weapon-advantage";
import { showCampaignJourney, type CampaignLeg } from "./ui/campaign-journey";
import { showLootSelection } from "./ui/loot-selection";
import { armyRoster, setArmyReserve } from "./game/army";
import { openArmy } from "./ui/army";
import { isTenseDialogue } from "./audio-mix";
import {
  beginAlliancePostlude,
  upgradeAlliancePostlude,
  applyPostludeIntent,
} from "./game/alliance-postlude";
import { renderAlliancePostlude } from "./ui/alliance-postlude";
import { drawSummoning } from "./ui/summoning-effect";
import { GameAudio } from "./audio";
import {
  acknowledgeScene,
  readingScene,
  sameReadingScene,
} from "./network/story-reading";
import {
  newLobby,
  playerName,
  applyLobbyIntent,
  type LobbyState,
  type LobbyIntent,
  type PartySetup,
} from "./network/lobby";
import { renderCooperativeLobby } from "./ui/cooperative-lobby";
import {
  relayAddress,
  saveRelayAddress,
  localRelayOnly,
  saveLocalRelayOnly,
} from "./network/relay-settings";
import {
  CooperativeSession,
  campaignFingerprint,
} from "./network/cooperative-session";
import { TrophyStore } from "./profile/trophies";
import { openTrophies, notifyTrophies } from "./ui/trophies";
const trophyStore = new TrophyStore(localStorage);
import { bindDraggableCharacter } from "./ui/draggable-panel";
import {
  campBattleLayer,
  prepareCampBattleLayer,
} from "./ui/camp-battle-renderer";
import { inventoryIcon } from "./ui/item-icons";
import { installReleaseUpdates } from "./ui/release-updates";
import { openSaveManager } from "./ui/save-manager";
import { installPortraitMasks } from "./ui/portrait-mask";
import { IntroductionScene, introductionMarkup } from "./ui/introduction-scene";
import { showDeparture } from "./ui/departure-scene";
import { compatiblePortraits } from "./data/portraits";
import { unitPortrait } from "./game/portraits";
import { portraitMarkup, installPortraitNames } from "./ui/portraits";
import { openNarrativePlan } from "./ui/narrative-plan";
import {
  characterSheet,
  characterHeading,
  characterPage,
  type CharacterTab,
} from "./ui/character-sheet";
import { tacticalIdleSway, idleAnimationFrame } from "./sprites/display-scale";
import { groundedIdle } from "./sprites/idle-motion";
import { creatorMarkup, paintCreatorSprites } from "./ui/creator";
import {
  statSnapshot,
  levelRows,
  animateLevelGains,
  type StatSnapshot,
} from "./ui/level-gains";
import { ChapterDirector, type ChapterMapFrame } from "./ui/chapter-dialogue";
import { animateHp, animateExperience } from "./ui/value-animation";
import { combatSkin } from "./sprites/combat-skins";
import type { SpriteProfile } from "./sprites/catalog";
import { CombatSceneV2 } from "./ui/combat-v2";
import {
  attackEffect,
  drawSpell,
  drawHealing,
  preloadEffects,
} from "./ui/combat-effects";
import { meleeContactDistance } from "./sprites/geometry";
import { initiativeMarkup, bindInitiative } from "./ui/initiative-strip";
import { combatHud } from "./ui/combat-hud";
import "./ui/combat-hud.css";
import { combatPose, linkedStrikes } from "./ui/combat-timeline";
import { resolveClip, strikeAnimation } from "./sprites/catalog";
import { prototypeTools } from "./development";
import { readTeamPreferences, writeTeamPreferences } from "./team-preferences";
import {
  unitSpriteProfile,
  unitVisualNote,
  drawResourceFrame,
  warmSprites,
} from "./sprites/resources";
import { TerrainRenderer, type TerrainStyle } from "./terrain";
import { Mist } from "./fog";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-600.css";
import "@fontsource/manrope/latin-400.css";
import "@fontsource/manrope/latin-600.css";
import "@fontsource/manrope/latin-700.css";
import "./style.css";
import * as E from "./engine";
import type { Campaign, Unit, Faction, Kind, Battle } from "./engine";
import type { ChapterSceneId } from "./data/prologue";
const app = document.querySelector<HTMLDivElement>("#app")!;
let state: Campaign | null = null,
  screen = "title",
  factions: [Faction, Faction] = ["north", "knight"],
  selected: string | null = null,
  cardOpen = false,
  characterTab: CharacterTab = "inventory",
  origin: {
    x: number;
    y: number;
    fortified?: boolean;
    movedDistance?: number;
  } | null = null,
  moved = false,
  busy = false,
  hover: number | null = null,
  observer = false,
  fogEnabled = true,
  showGrid = false,
  terrainStyle: TerrainStyle = "regional",
  panel = "summary",
  speed = Number(localStorage.getItem("lte-animation-v2-speed") || 1),
  sound = localStorage.getItem("lte-sound") !== "off";
let heroDrafts: [E.HeroConfig, E.HeroConfig] = [
  { faction: "north", name: "Eirik", gender: "male", classId: "raider" },
  { faction: "knight", name: "Maël", gender: "male", classId: "man_at_arms" },
];
let companionDrafts: [string[], string[]] = [[], []];
let creationFlow = E.newCreationFlow();
const dangerAll: [boolean, boolean] = [false, false];
let dangerSignature = "";
let allyFieldSignature = "";
let allyPreview: ReturnType<typeof E.alliedFields> | undefined;
let dangerFields: ReturnType<typeof E.enemyFields> = {
  moves: new Set(),
  attacks: new Set(),
  ids: [],
};
let targetingAttack = false;
let previousHealWeapon: string | undefined;
let aim: "heal" | "summon" | "area" | "buff" | null = null;
let isPanning = false;
let developerCleanup: (() => void) | null = null;
let developerRequest = 0;
let chapterDirector: ChapterDirector | undefined;
let localReading: Campaign | undefined;
let introductionScene: IntroductionScene | undefined;
let chapterFrame: ChapterMapFrame | null = null;
let pendingReward: (() => void) | null = null;
let toastTimer: ReturnType<typeof setTimeout>;
let zoom = 1.65;
let viewCols = 30 / zoom,
  viewRows = 20 / zoom;
let focusToken = "";
function clampCamera(p: 1 | 2) {
  const c = state!.players[p - 1].camera;
  c.x = Math.max(0, Math.min(E.W - viewCols, c.x));
  c.y = Math.max(0, Math.min(E.H - viewRows, c.y));
}
function focusUnit(u: Unit) {
  const c = state!.players[state!.active - 1].camera;
  c.x = u.x + 0.5 - viewCols / 2;
  c.y = u.y + 0.5 - viewRows / 2;
  clampCamera(state!.active);
}
const assetBase = import.meta.env.BASE_URL;
const regional = new Image();
regional.src = assetBase + "assets/regional-tiles.png?v=1";
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const icon = (s: string) =>
  `<span class="glyph" aria-hidden="true">${s}</span>`;
const button = (label: string, action: string, cls = "", disabled = false) =>
  `<button class="${cls}" data-action="${action}" ${disabled ? "disabled" : ""}>${label}</button>`;
const factionName = (f: Faction) =>
  f === "north" ? "Expédition viking" : "Compagnie de chevaliers";
const mark = '<span class="crest" aria-hidden="true">ᛟ</span>';
function toast(msg: string) {
  document.querySelector(".toast")?.remove();
  const el = document.createElement("div");
  el.className = "toast";
  el.role = "status";
  el.textContent = msg;
  document.body.append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 4200);
}
const gameAudio = new GameAudio();

let chapterTestStart: string | null = null;
installPortraitMasks(app);
installPortraitNames();
let reviewFogBefore: boolean | undefined;
function configureReviewFog(review: boolean) {
  if (review) {
    reviewFogBefore ??= fogEnabled;
    fogEnabled = false;
  } else if (reviewFogBefore !== undefined) {
    fogEnabled = reviewFogBefore;
    reviewFogBefore = undefined;
  }
}
let menuLoading = false;
async function menuLoad(trigger: HTMLElement, work: () => Promise<void>) {
  if (menuLoading) return;
  menuLoading = true;
  const root = app.querySelector<HTMLElement>(".title-screen");
  const originalLabel = trigger.innerHTML;
  const originalDisabled = (trigger as HTMLButtonElement).disabled;
  const buttons = Array.from(
    root?.querySelectorAll<HTMLButtonElement>("button") ?? [],
  );
  const disabled = buttons.map((b) => b.disabled);
  for (const b of buttons) b.disabled = true;
  const feedback = document.createElement("p");
  feedback.className = "title-loading";
  feedback.setAttribute("role", "status");
  feedback.textContent = "Chargement…";
  root?.querySelector(".title-copy")?.append(feedback);
  root?.setAttribute("aria-busy", "true");
  trigger.setAttribute("aria-busy", "true");
  (trigger as HTMLButtonElement).disabled = true;
  trigger.textContent = "Chargement…";
  try {
    await work();
  } catch {
    toast(
      "Le chargement a échoué. Réessayez ou actualisez le jeu depuis l’accueil.",
    );
    void releaseUpdates.check();
  } finally {
    menuLoading = false;
    buttons.forEach((b, i) => (b.disabled = disabled[i]));
    trigger.removeAttribute("aria-busy");
    trigger.innerHTML = originalLabel;
    (trigger as HTMLButtonElement).disabled = originalDisabled;
    root?.removeAttribute("aria-busy");
    feedback.remove();
  }
}
function syncTrophies(s: Campaign) {
  E.observeStoryTrophies(s);
  if (!s.trophyJournal || !E.trophiesEligible(s)) return;
  try {
    const earned = trophyStore.observe(
      E.trophyJournalForOwner(
        s.trophyJournal,
        E.sessionView().mode === "coop"
          ? (E.sessionView() as { mode: "coop"; owner: 1 | 2 }).owner
          : undefined,
      ),
    );
    if (earned.length) notifyTrophies(earned);
  } catch {
    /* Storage failure never interrupts play; the journal remains in the save. */
  }
}

function title() {
  if (network.active) {
    restoringRelay = false;
    network.close();
    E.setSessionView({ mode: "local" });
    removeNetworkBanner();
  }
  castleTravelLoading = false;
  castleTravelFinished = false;
  remoteMove = undefined;
  onlineCreation = false;
  onlineLobby = undefined;
  ownCreatorStarted = false;
  ownDepartureStarted = false;
  configureReviewFog(false);
  introductionScene?.dispose();
  introductionScene = undefined;
  developerRequest++;
  initiativeCleanup?.();
  initiativeCleanup = undefined;
  developerCleanup?.();
  developerCleanup = null;
  screen = "title";
  armyOpen = false;
  state = null;
  busy = false;
  tacticalAction = null;
  chapterDirector?.dispose();
  chapterDirector = undefined;
  app.innerHTML = `<main class="title-screen"><div class="title-art"></div><div class="mist mist-a"></div><div class="mist mist-b"></div><section class="title-copy"><h1>LES TERRES<br><em>ÉGARÉES</em></h1><div class="title-actions">${button("Solo", "new", "primary")}${button("Coop", "coop-menu", "quiet")}${button("Trophées", "trophies", "quiet")}${button("Options", "options", "quiet")}${button("Éditeur", "editor-menu", "quiet")}</div></section><div class="grain"></div></main>`;
}
let armyOpen = false;
function armyMenu() {
  if (!state) return;
  armyOpen = true;
  openArmy(
    app,
    state,
    network.active ? network.owner : undefined,
    (id, reserve) => {
      if (network.active) network.story({ kind: "army", unit: id, reserve });
      else {
        const u = armyRoster(state!).find((t) => t.id === id);
        if (u && setArmyReserve(state!, u.owner as 1 | 2, id, reserve)) {
          summary();
          armyMenu();
        }
      }
    },
    () => (armyOpen = false),
  );
}
let editorUnlocked = false;
const editorActions = new Set([
  "narrative-plan",
  "contact-trial",
  "vote-trial",
  "trainee-trial",
  "audio-trial",
  "world-journey-trial",
  "spell-trial",
  "unit-review",
  "chapter-two-review",
  "chapter-two-review-storm",
  "chapter-two-review-travelers",
  "kingdom-camp",
  "camp-autotiling",
  "camp-battle-test",
  "alliance-review",
  "future-terrain",
  "resume-chapter-one",
]);
function editorHome() {
  if (!editorUnlocked) {
    openEditorGate();
    return;
  }
  title();
  screen = "editor";
  app.innerHTML = `<main class="mode-screen editor-screen"><button data-action="title">← Accueil</button><section><h1>Éditeur</h1>${button("Le Plan", "narrative-plan", "primary")}<details class="test-hub"><summary>Tests et aperçus</summary><div class="test-hub-actions">${button("Essai des animations", "contact-trial", "quiet")}${button("Essai des votes", "vote-trial", "quiet")}${button("Écuyer et jeune Viking · animations", "trainee-trial", "quiet")}${button("Essai des sons", "audio-trial", "quiet")}${button("Test carte du monde", "world-journey-trial", "quiet")}${button("Essai des sorts", "spell-trial", "quiet")}${button("Essai sur carte · temporaire", "unit-review", "quiet")}${button("Tester chapitre 2", "chapter-two-review", "quiet")}${button("Carte du chapitre 2", "kingdom-camp", "quiet")}${button("Chapitre 2 — Comparatif Autotiling", "camp-autotiling", "quiet")}${button("Bataille du chapitre 2 · essai", "camp-battle-test", "quiet")}${button("Fin du chapitre 2 · recrutement", "alliance-review", "quiet")}${button("Cartes suivantes · essais", "future-terrain", "quiet")}${prototypeTools ? `<details class="dev-entry"><summary>Outils du prototype</summary>${button("Tester chapitre 1", "dev-chapter-one", "quiet")}${localStorage.getItem("lte-chapter-one-test") ? button("Reprendre le test du chapitre 1", "resume-chapter-one", "quiet") : ""}${button("Classes et systèmes", "dev-systems", "quiet")}${button("Galerie des sprites", "dev-sprites", "quiet")}</details>` : ""}</div></details></section></main>`;
}
function openEditorGate() {
  document.querySelector(".editor-gate")?.remove();
  const layer = document.createElement("div");
  layer.className = "modal-back editor-gate";
  layer.innerHTML = `<form class="modal" aria-label="Accès à l’éditeur"><h2>Éditeur</h2><label>Mot de passe<input type="password" name="editor-password" autocomplete="off" required></label><p role="status"></p><button type="submit">Ouvrir</button><button type="button" data-action="close-modal">Annuler</button></form>`;
  app.append(layer);
  layer.querySelector("form")!.onsubmit = (e) => {
    e.preventDefault();
    if (layer.querySelector<HTMLInputElement>("input")!.value !== "B") {
      layer.querySelector('[role="status"]')!.textContent =
        "Mot de passe incorrect.";
      return;
    }
    editorUnlocked = true;
    layer.remove();
    editorHome();
  };
  layer.querySelector("input")!.focus();
}
function modeChoice() {
  screen = "mode";
  app.innerHTML = `<main class="mode-screen solo-menu"><button data-action="title">← Accueil</button><section><h1>Solo</h1><p>Vous contrôlez les deux équipes sur le même écran. Tab permet d’alterner.</p>${button("Nouvelle partie", "solo", "primary")}${button("Charger une partie", "continue")}</section></main>`;
}
function options() {
  const modal = document.createElement("div");
  modal.className = "modal-back";
  modal.innerHTML = `<section class="modal"><span class="eyebrow">VOTRE AVENTURE</span><h2>Options</h2><label>Vitesse des combats<select id="speed"><option value="1">Cinématique</option><option value="2">Rapide ×2</option><option value="5">Express ×5</option></select></label><label>Ambiance sonore<input id="sound" type="checkbox" ${sound ? "checked" : ""}></label><label>Musique<input id="music-volume" type="range" min="0" max="100" value="${Math.round(gameAudio.settings().music * 100)}"></label><label>Bruitages<input id="effects-volume" type="range" min="0" max="100" value="${Math.round(gameAudio.settings().effects * 100)}"></label><label>Afficher la grille<input id="grid-option" type="checkbox" ${showGrid ? "checked" : ""}></label>${button("Couleurs des équipes", "team-colors")}${button("Trophées", "trophies")}${button("Enregistrer", "close-options", "primary")}</section>`;
  app.append(modal);
  (document.querySelector("#speed") as HTMLSelectElement).value = String(speed);
}
function teamColorsModal() {
  const colors = state?.teamColors ?? readTeamPreferences();
  const modal = document.createElement("div");
  modal.className = "modal-back team-colors-modal";
  modal.innerHTML = `<section class="modal"><h2>Couleurs des équipes</h2><p>Indépendantes des factions. Les deux joueurs doivent choisir des couleurs distinctes.</p>${(
    [
      ["player1", "Joueur 1"],
      ["player2", "Joueur 2"],
    ] as const
  )
    .map(
      ([key, label]) =>
        `<label>${label}<select id="team-${key}">${Object.entries(E.teamPalette)
          .filter(([id]) => id !== "pink")
          .map(
            ([id, value]) =>
              `<option value="${id}" ${colors[key] === id ? "selected" : ""}>${value.name}</option>`,
          )
          .join("")}</select></label>`,
    )
    .join(
      "",
    )}<p id="team-color-error" role="alert"></p>${button("Appliquer", "apply-team-colors", "primary")}${button("Fermer", "close-modal")}</section>`;
  app.append(modal);
  const first = modal.querySelector<HTMLSelectElement>("#team-player1")!;
  const second = modal.querySelector<HTMLSelectElement>("#team-player2")!;
  const sync = () => {
    for (const [self, other] of [
      [first, second],
      [second, first],
    ])
      for (const option of Array.from(self.options))
        option.disabled = option.value === other.value;
  };
  first.addEventListener("change", sync);
  second.addEventListener("change", sync);
  sync();
}
function startConfiguredCampaign() {
  if (
    creationFlow.step !== 3 ||
    !creationFlow.heroReady.every(Boolean) ||
    !creationFlow.partyReady.every(Boolean)
  )
    return;
  try {
    state = E.createCampaign(factions, heroDrafts, companionDrafts);
    // One new run seed, generated by the host and carried by every snapshot/save.
    state.seed = crypto.getRandomValues(new Uint32Array(1))[0] || 92481;
    E.upgradeCampaignEquipment(state);
    E.beginTrophyJournal(state, crypto.randomUUID());
    E.setPlayableTeamColors(
      state,
      onlineLobby?.colors ?? readTeamPreferences(),
    );
    E.beginPrologue(state);
    if (onlineLobby?.stage === "starting") {
      state.playerNames = onlineLobby.names as [string, string];
      onlineLobby = undefined;
      ownCreatorStarted = false;
      ownDepartureStarted = false;
      network.beginCampaign();
    }
  } catch (error) {
    toast((error as Error).message);
    return;
  }
  mist.reset();
  terrain.reset();
  selected = null;
  aim = null;
  origin = null;
  moved = false;
  if (onlineCreation) {
    onlineCreation = false;
    startOnlineHost();
    return;
  }
  battleUI();
}
function finishConfiguredParty(index: 0 | 1) {
  creationFlow.partyReady[index] = true;
  if (onlineLobby && network.active) {
    sendLobbyIntent({
      kind: "party",
      assignment: onlineLobby.assignment,
      party: {
        hero: structuredClone(heroDrafts[index]),
        companions: [...companionDrafts[index]],
      },
    });
    renderOwnCreationWait();
    return;
  }
  if (
    creationFlow.heroReady.every(Boolean) &&
    creationFlow.partyReady.every(Boolean)
  ) {
    creationFlow.step = 3;
    screen = "departure";
    showDeparture(app, heroDrafts[0].faction, () =>
      showDeparture(app, heroDrafts[1].faction, startConfiguredCampaign),
    );
  } else configure();
}
let soloLobby: LobbyState | undefined;
function configureSoloFactions() {
  soloLobby ??= {
    ...newLobby("Joueur 1", readTeamPreferences()),
    names: ["Joueur 1", "Joueur 2"],
  };
  let lobby = soloLobby;
  screen = "config";
  renderCooperativeLobby(
    app,
    lobby,
    1,
    "SOLO",
    true,
    (intent, seat) => {
      if (intent.kind === "ready") {
        lobby = applyLobbyIntent(lobby, 1, intent);
        lobby = applyLobbyIntent(lobby, 2, {
          ...intent,
          assignment: lobby.assignment,
        });
      } else if (intent.kind === "confirm") {
        lobby = applyLobbyIntent(lobby, 1, intent);
        lobby = applyLobbyIntent(lobby, 2, {
          ...intent,
          assignment: lobby.assignment,
        });
        if (lobby.stage === "creation") {
          for (const i of [0, 1] as const) {
            heroDrafts[i].faction = lobby.choices[i]!;
            heroDrafts[i].classId = E.startingHeroClasses(
              lobby.choices[i]!,
            )[0].id;
            companionDrafts[i] = [];
            factions[i] = lobby.choices[i]!;
          }
          creationFlow.step = 2;
          configure();
          return;
        }
      } else {
        lobby = applyLobbyIntent(lobby, seat ?? 1, intent);
        if (intent.kind === "choose" && intent.faction)
          gameAudio.play("war-cheer", 0.65);
      }
      soloLobby = lobby;
      configureSoloFactions();
    },
    true,
  );
}
function configure() {
  if (creationFlow.step === 1 && !network.active) {
    configureSoloFactions();
    return;
  }
  introductionScene?.dispose();
  introductionScene = undefined;
  heroDrafts.forEach((h, i) => {
    const available = compatiblePortraits(h.faction, h.gender, [
      heroDrafts[1 - i].portraitId ?? "",
    ]);
    if (!available.some((p) => p.id === h.portraitId))
      h.portraitId = available[0]?.id;
  });
  screen = "config";
  if (creationFlow.activeScene !== undefined) {
    const index = creationFlow.activeScene;
    app.innerHTML = introductionMarkup(heroDrafts[index], index);
    introductionScene = new IntroductionScene(
      app.querySelector(".introduction-scene")!,
      {
        index,
        heroes: heroDrafts,
        companions: companionDrafts,
        colors: creationColors(),
        flow: creationFlow,
        back: () => {
          creationFlow.activeScene = undefined;
          creationFlow.faceStage[index] = "details";
          creationFlow.heroReady[index] = false;
          creationFlow.partyReady[index] = false;
          configure();
        },
        complete: () => {
          introductionScene?.dispose();
          introductionScene = undefined;
          creationFlow.activeScene = undefined;
          creationFlow.faceStage[index] = "confirmed";
          creationFlow.heroReady[index] = true;
          finishConfiguredParty(index);
        },
      },
    );
    return;
  }
  app.innerHTML = creatorMarkup(
    heroDrafts,
    companionDrafts,
    creationColors(),
    creationFlow,
    onlineLobby && network.active
      ? { owner: network.owner, name: onlineLobby.names[network.owner - 1]! }
      : undefined,
  );
  void paintCreatorSprites(app, heroDrafts, creationColors());
  app.querySelectorAll<HTMLSelectElement>("[data-starter]").forEach(
    (el) =>
      (el.onchange = () => {
        heroDrafts[Number(el.dataset.starter)].weaponId = el.value;
        void paintCreatorSprites(app, heroDrafts, creationColors());
      }),
  );
  app.querySelectorAll<HTMLInputElement>("[data-companion]").forEach(
    (input) =>
      (input.onchange = () => {
        const [p, id] = input.dataset.companion!.split(":");
        const index = Number(p);
        companionDrafts[index] = E.toggleCompanion(
          heroDrafts[index].faction,
          companionDrafts[index],
          id,
          input.checked,
        );
        const counter = app.querySelector(`[data-companion-count="${index}"]`);
        if (counter)
          counter.textContent = `${companionDrafts[index].length} / ${E.companionCount(heroDrafts[index].faction)} choisis`;
        creationFlow.partyReady[index] = false;
        const confirm = app.querySelector<HTMLButtonElement>(
          `[data-action="creator-party-ready-${index}"]`,
        );
        if (confirm)
          confirm.disabled =
            companionDrafts[index].length !==
            E.companionCount(heroDrafts[index].faction);
        app
          .querySelectorAll<HTMLInputElement>(`[data-companion^="${index}:"]`)
          .forEach((el) => {
            el.checked = companionDrafts[index].includes(
              el.dataset.companion!.split(":")[1],
            );
          });
        configure();
      }),
  );
  for (const i of [1, 2]) {
    if (!app.querySelector(`#hero-name-${i}`)) continue;
    (app.querySelector(`#hero-name-${i}`) as HTMLInputElement).oninput = (
      e,
    ) => {
      const input = e.target as HTMLInputElement;
      const original = input.value,
        name = E.capitaliseGivenName(original);
      if (name !== original) {
        const start = input.selectionStart,
          end = input.selectionEnd;
        input.value = name;
        if (start !== null && end !== null)
          input.setSelectionRange(
            start + name.length - original.length,
            end + name.length - original.length,
          );
      }
      heroDrafts[i - 1].name = name;
      const display = app.querySelector(`[data-hero-display="${i - 1}"]`);
      if (display) display.textContent = heroDrafts[i - 1].name;
    };
    (app.querySelector(`#hero-gender-${i}`) as HTMLSelectElement).onchange = (
      e,
    ) => {
      heroDrafts[i - 1].gender = (e.target as HTMLSelectElement)
        .value as E.Gender;
      configure();
    };
    (app.querySelector(`#hero-class-${i}`) as HTMLSelectElement).onchange = (
      e,
    ) => {
      heroDrafts[i - 1].classId = (e.target as HTMLSelectElement).value;
      delete heroDrafts[i - 1].weaponId;
      configure();
    };
  }
}
let prologueToken = 0;
function showPrologueTitle(s: Campaign) {
  screen = "prologue";
  busy = true;
  const view = E.sessionView(),
    owners = view.mode === "coop" ? [view.owner] : [1, 2];
  const second = s.chapter1?.pending?.id === "c2-title";
  const forest = s.chapter1?.pending?.id === "c1-title",
    titleId = s.chapter1!.pending!.id;
  app.innerHTML = `<main class="prologue-title" aria-label="${second ? "Chapitre II — Un ennemi commun" : forest ? "Chapitre 1 — Pour ne pas oublier" : "Prologue — Les Terres Égarées"}"><div class="prologue-storm"></div><div class="prologue-mist mist-one"></div><div class="prologue-mist mist-two"></div><div class="prologue-perspectives">${owners.map((owner) => `<span>Joueur ${owner} · ${s.factions[owner - 1] === "north" ? "Vikings" : "Chevaliers"}</span>`).join("")}</div><section><span>${second ? "CHAPITRE II" : forest ? "CHAPITRE 1" : "PROLOGUE"}</span><h1>${second ? "Un ennemi commun" : forest ? "Pour ne pas oublier" : "Les Terres Égarées"}</h1><i></i></section></main>`;

  const token = ++prologueToken;
  const proceed = () => {
    if (
      token !== prologueToken ||
      (!network.active && state !== s) ||
      state?.chapter1?.pending?.id !== titleId
    )
      return;
    if (network.active) {
      if (!network.canPlay) {
        setTimeout(proceed, 500);
        return;
      }
      network.story({ kind: "next", id: titleId, page: 0 });
      return;
    }
    E.advanceChapterLine(s, view.mode === "coop" ? view.owner : undefined, {
      id: titleId,
      page: 0,
    });

    if (s.chapter1?.pending?.id === titleId) {
      app
        .querySelector("section")!
        .insertAdjacentHTML(
          "beforeend",
          "<p>En attente de l’autre expédition…</p>",
        );
      return;
    }
    busy = false;
    cinematic();
  };
  setTimeout(proceed, 3800);
}
const preparedCampDisplays = new WeakSet<Campaign>();
const preparingCampDisplays = new WeakSet<Campaign>();
async function prepareCampDisplay(s: Campaign) {
  if (preparingCampDisplays.has(s)) return;
  preparingCampDisplays.add(s);
  busy = true;
  screen = "chapter-wait";
  app.innerHTML =
    '<main class="chapter-screen" style="display:grid;place-items:center;background:#101c18" role="status"><p>Préparation du camp…</p></main>';
  try {
    await Promise.all([
      prepareCampBattleLayer(s),
      warmSprites(s.units, s.teamColors, ["idle", "move"]),
      ...s.units
        .filter((u) => u.campDowned)
        .map((u) => new CombatSceneV2([u], [], s.teamColors).prepare()),
    ]);
    if (state !== s) return;
    E.visibility(s);
    preparedCampDisplays.add(s);
    busy = false;
    battleUI();
  } catch (error) {
    if (state === s) {
      busy = false;
      app.innerHTML = `<main class="summary-screen"><section><p role="alert">${esc(error instanceof Error ? error.message : "Chargement impossible")}</p>${button("Réessayer", "camp-load-retry")}${button("Menu principal", "title")}</section></main>`;
    }
  } finally {
    preparingCampDisplays.delete(s);
  }
}
function advanceNetworkChapter(
  reader?: 1 | 2,
  expected?: { id: ChapterSceneId; page: number },
) {
  const s = state;
  if (
    !s?.chapter1?.pending ||
    (expected &&
      (expected.id !== s.chapter1.pending.id ||
        expected.page !== s.chapter1.pending.page))
  )
    return;
  const oldPage = s.chapter1!.pending!.page;
  const finished = E.advanceChapterLine(
    s,
    reader,
    expected ?? { id: s.chapter1!.pending!.id, page: oldPage },
  );
  if (!finished && s.chapter1?.pending?.page === oldPage) {
    return;
  }
  if (!finished) {
    chapterDirector?.refresh();
    return;
  }
  chapterDirector?.dispose();
  chapterDirector = undefined;
  chapterFrame = null;
  busy = false;
  if (finished === "meeting") E.merge(s);
  if (finished === "c2-camp-return")
    focusToken = `${s.active}:${E.current(s)?.id}:${E.front(s).round}`;
  if (finished === "c1-recruit") {
    delete s.forestChapter!.talkActorId;
    origin = null;
    finishTurn();
    return;
  }
  // A group may discover the ruins only after both parties have already arrived.
  if (finished.startsWith("ruins-") || finished.startsWith("waiting-"))
    E.encounter(s);
  if (s.scene) {
    cinematic();
    return;
  }
  moved = s.committedMove === E.current(s)?.id;
  selected = E.current(s)?.owner === s.active ? E.current(s)!.id : null;
  if (s.encounterContinuation) {
    const pending = s.encounterContinuation;
    delete s.encounterContinuation;
    const actor = E.current(s),
      target = s.units.find((u) => u.id === pending.targetId);
    if (actor?.id === pending.actorId && target && E.canAttack(actor, target))
      void fight(actor, target);
    else finishTurn();
  } else battleUI();
}
function showPartnerWait(detail = "Il a peut-être encore un choix à faire.") {
  screen = "chapter-wait";
  app.innerHTML = `<main class="partner-wait poster-screen"><section role="status"><h1>En attente de votre partenaire…</h1><p>${esc(detail)}</p></section></main>`;
}
const playedJourneys = new Set<string>();
let journeyInProgress: string | undefined;
function chapterCinematic() {
  localReading = undefined;
  chapterDirector?.dispose();
  chapterDirector = undefined;
  const s = state!;
  if (s.campBattle && !preparedCampDisplays.has(s)) {
    void prepareCampDisplay(s);
    return;
  }
  if (!s.chapter1?.pending) {
    s.scene = null;
    busy = false;
    battleUI();
    return;
  }
  const leg = s.chapter1.pending.id;
  if (["c1-title", "c2-title", "c2-camp-arrival"].includes(leg)) {
    const token = `${s.trophyJournal?.runId ?? s.seed}:${leg}`;
    if (!playedJourneys.has(token)) {
      if (journeyInProgress === token) return;
      journeyInProgress = token;
      busy = true;
      screen = "journey";
      void showCampaignJourney(app, leg as CampaignLeg, () => {
        playedJourneys.add(token);
        journeyInProgress = undefined;
        chapterCinematic();
      }).catch(() => {
        playedJourneys.add(token);
        journeyInProgress = undefined;
        chapterCinematic();
      });
      return;
    }
  }
  if (["prologue", "c1-title", "c2-title"].includes(s.chapter1.pending.id)) {
    if (s.developmentTest && s.chapter1.pending.id === "c1-title")
      chapterTestStart = E.encode(structuredClone(s));
    showPrologueTitle(s);
    return;
  }
  const view = E.sessionView();
  if (
    view.mode === "coop" &&
    !E.sharedChapterScene(s.chapter1.pending.id) &&
    s.chapter1.pending.owner !== view.owner &&
    !(network.active && s.chapter1.pending.id === "arrival-1")
  ) {
    chapterFrame = null;
    busy = true;
    screen = "chapter-wait";
    showPartnerWait("Votre partenaire poursuit sa conversation.");
    return;
  }
  busy = true;
  screen = "chapter";
  selected = null;
  hover = null;
  aim = null;
  app.innerHTML =
    '<main class="chapter-screen"><canvas id="story-map" aria-label="Mise en scène sur la carte tactique"></canvas><div id="chapter-overlay"></div><button class="story-save" data-action="story-save">Sauvegarder</button></main>';
  const independent = network.active && readingScene(s.chapter1.pending.id);
  const reading = independent ? structuredClone(s) : s;
  if (independent) {
    localReading = reading;
    if (s.chapter1.pending.id === "arrival-1") {
      reading.chapter1!.pending = {
        id: network.owner === 1 ? "arrival-1" : "arrival-2",
        owner: network.owner,
        page: 0,
      };
    }
  }
  chapterDirector = new ChapterDirector(
    app.querySelector("#chapter-overlay")!,
    reading,
    () => {
      const p = state?.chapter1?.pending;
      if (!p) return;
      if (independent) {
        const local = reading.chapter1!.pending!;
        if (local.page + 1 < E.chapterLines(reading, local.id).length) {
          E.advanceChapterLine(reading);
          chapterDirector?.refresh();
        } else {
          local.readBy = [network.owner];
          showPartnerWait("Votre partenaire termine cette conversation.");
          network.story({ kind: "scene-read", id: p.id, page: p.page });
        }
      } else if (network.active)
        network.story({ kind: "next", id: p.id, page: p.page });
      else
        advanceNetworkChapter(
          E.sessionView().mode === "coop"
            ? (E.sessionView() as { owner: 1 | 2 }).owner
            : undefined,
        );
    },
    (time, frame) => {
      chapterFrame = frame;
      const canvas = app.querySelector<HTMLCanvasElement>("#story-map");
      if (canvas) renderMap(canvas, frame.owner, time);
      const peer = app.querySelector<HTMLCanvasElement>("#story-map-peer");
      if (peer) renderMap(peer, 2, time);
    },
    E.sessionView().mode === "coop"
      ? (E.sessionView() as { owner: 1 | 2 }).owner
      : undefined,
    (owner, choice) => {
      if (!E.controlsOwner(owner)) return;
      gameAudio.play("war-cheer", 0.55);
      if (network.active) {
        network.story({ kind: "vote", choice });
        return;
      }
      const resolved = E.votePatrol(s, owner, choice);
      if (resolved) cinematic();
      else chapterDirector!.refresh();
    },
    (owner, choice, revision) => {
      const view = E.sessionView();
      if (owner === undefined ? view.mode !== "local" : !E.controlsOwner(owner))
        return;
      if (network.active) {
        network.story({ kind: "confirm", choice, revision });
        return;
      }
      const done = E.confirmPatrol(s, owner, { choice, revision });
      if (done) cinematic();
      else chapterDirector!.refresh();
    },
    (cue) => gameAudio.play(cue, 0.6),
  );
}
function cinematic() {
  checkpointCampaign();
  if (state?.scene?.startsWith("chapter1:")) {
    initiativeCleanup?.();
    initiativeCleanup = undefined;
    chapterCinematic();
    return;
  }
  initiativeCleanup?.();
  initiativeCleanup = undefined;
  const s = state!;
  aim = null;
  if (s.scene === "meeting") {
    screen = "transition";
    app.innerHTML = `<main class="phase-event"><span class="eyebrow">RENCONTRE DES EXPÉDITIONS</span><h1>Les deux fronts se rejoignent.</h1><p>Les champs de vision sont partagés. L’ordre d’initiative se poursuit sans recommencer le cycle.</p>${button("Unir les fronts", "next-scene", "primary")}</main>`;
  } else if (s.scene === "ending") {
    s.scene = null;
    s.phase = "summary";
    summary();
  } else {
    s.scene = null;
    s.phase = "battle";
    battleUI();
  }
}
function nextScene() {
  if (!state || (network.active && (!network.host || !network.canPlay))) return;
  if (state.scene === "meeting") {
    E.merge(state);
    state.scene = null;
    selected =
      E.current(state)?.owner === state.active ? E.current(state)!.id : null;
    moved = state.committedMove === E.current(state)?.id;
    if (state.encounterContinuation) {
      const pending = state.encounterContinuation;
      delete state.encounterContinuation;
      const actor = E.current(state),
        target = state.units.find((u) => u.id === pending.targetId);
      if (actor?.id === pending.actorId && target && E.canAttack(actor, target))
        void fight(actor, target);
      else finishTurn();
    } else battleUI();
  } else cinematic();
}
function portrait(u: Unit, large = false) {
  return `<div class="portrait ${large ? "large" : ""}">${portraitMarkup(unitPortrait(state ?? undefined, u), u.name, false, E.colorForUnit(state?.teamColors ?? E.defaultTeamColors, u))}</div>`;
}
function canManageCharacter(u: Unit) {
  return (
    !!state &&
    !busy &&
    E.controlsOwner(u.owner) &&
    !u.campAlly &&
    u.owner === state.active &&
    E.current(state)?.id === u.id &&
    !state.scene &&
    state.phase === "battle"
  );
}
function unitCard(u: Unit) {
  return characterSheet(
    u,
    canManageCharacter(u),
    state ?? undefined,
    characterTab,
  );
}
function promotionMarkup(u: Unit) {
  if (u.campAlly) return "";
  const options = E.promotionOptions(u);
  return options.length
    ? `<div class="promotion-choice"><h3>Choisir une évolution</h3>${options.map((id) => button(E.classes[id].name, `promote-${u.id}:${id}`)).join("")}</div>`
    : "";
}
function contextActions(u: Unit) {
  const s = state!,
    targets = E.alive(s).filter((t) => E.seen(s, s.active, t));
  let html = "";
  if (targets.some((t) => E.canAttack(u, t)))
    html += button("Attaquer", "attack-mode");
  if (
    !s.campBattle &&
    E.chapterEnabled(s) &&
    s.merged &&
    E.nearRuinsEntrance(u)
  ) {
    const prepared = E.preparedExpeditions(s).includes(u.owner as 1 | 2);
    html += button(
      prepared ? "Entrée préparée" : "Se préparer à rentrer",
      "prepare-entry",
      "",
      !E.canPrepareEntry(s, u),
    );
    if (!prepared && !E.canPrepareEntry(s, u))
      html +=
        '<small class="entry-warning">Écartez les ennemis des abords avant d’entrer.</small>';
  }
  if (E.canSearchWreck(s, u)) html += button("Fouiller", "search-wreck");
  if (E.canTalkGeraud(s, u)) html += button("Parler à Géraud", "talk-geraud");
  if (E.canPillage(s, u))
    html += button(
      E.campBuildingFor(u)?.id === "prison" ? "Examiner la porte" : "Piller",
      "camp-pillage",
    );
  if (s.campBattle)
    html += button(
      `Sac · ${E.campInventory(u).length}/${E.INVENTORY_CAPACITY}`,
      "camp-bag",
    );
  html += button("Personnage", "character");
  if (u.classId === "tracker")
    for (const id of u.carriedWeapons ?? []) {
      const w = E.weaponCatalog[id];
      if (w && id !== u.activeWeaponId)
        html += button(
          w.category === "axe" ? "Hache · corps à corps" : "Arc · distance",
          `quick-weapon-${id}`,
        );
    }
  if (u.classId === "hamrammr")
    html += button(
      u.bearForm ? "Reprendre forme humaine" : "Transformer en ours",
      "skill-transform",
      "",
      !u.bearForm && (u.bearCooldown ?? 0) > 0,
    );
  if (E.hasSkill(u, "buff")) html += button("Améliorer un allié", "skill-buff");
  if (E.healingTargets(s, u).length) html += button("Soigner", "skill-heal");
  if (E.hasSkill(u, "banner") && !u.bannerUsed)
    html += button("Planter la bannière", "skill-banner");
  if (E.hasSkill(u, "fortify") && !u.fortified)
    html += button("Se fortifier", "skill-fortify");
  if (E.summonCells(s, u).length) html += button("Invoquer", "skill-summon");
  if (
    E.hasSkill(u, "area") &&
    E.map.some((c) => E.distance(u, c) <= u.range && E.canCastAreaAt(s, u, c))
  )
    html += button("Attaque de zone", "skill-area");
  html +=
    button("Attendre", "wait") +
    button(
      state?.committedMove === u.id
        ? 'Annuler <em class="surprised-label">(surpris)</em>'
        : "Annuler",
      "cancel",
      "",
      state?.committedMove === u.id,
    );
  return `<div id="unit-actions" class="unit-actions" role="menu" aria-label="Actions de ${esc(u.name)}">${html}</div>`;
}
function positionContextMenu() {
  const menu = document.querySelector<HTMLElement>("#unit-actions");
  if (!menu || !state) return;
  const u = E.current(state),
    canvas = document.querySelector<HTMLCanvasElement>("#map");
  menu.hidden = isPanning || !!aim || !!tacticalAction || !u || !canvas;
  if (menu.hidden || !u || !canvas) return;
  const camera = state.players[state.active - 1].camera,
    r = canvas.getBoundingClientRect(),
    parent = menu.offsetParent!.getBoundingClientRect(),
    cellWidth = r.width / viewCols,
    px = r.left - parent.left + (u.x + 0.5 - camera.x) * cellWidth,
    py = r.top - parent.top + ((u.y + 0.5 - camera.y) * r.height) / viewRows;
  const right = px + cellWidth * 0.65,
    left =
      right + menu.offsetWidth < r.right - parent.left - 8
        ? right
        : px - cellWidth * 0.65 - menu.offsetWidth;
  menu.style.left = `${Math.max(8, Math.min(parent.width - menu.offsetWidth - 8, left))}px`;
  menu.style.top = `${Math.max(96, Math.min(parent.height - menu.offsetHeight - 8, py - 24))}px`;
}
let initiativeCleanup: (() => void) | undefined;
const battleArtImages = new Map<number, HTMLImageElement>();
function battleArtIndex(u: Unit) {
  return E.isForestMap(state!.mapId)
    ? 2
    : u.x <= 6
      ? 1
      : E.cell(u.x, u.y)?.terrain === "forest"
        ? 2
        : u.x >= 14 && u.x <= 20
          ? 0
          : 3;
}
async function preloadBattleArt(index: number) {
  let image = battleArtImages.get(index);
  if (!image) {
    image = new Image();
    image.src = assetBase + `assets/battle-${index}.png`;
    battleArtImages.set(index, image);
  }
  try {
    await image.decode();
  } catch {
    /* Keep the scenery fallback if loading fails. */
  }
}
const combatWarmKeys = new Set<string>();
let combatWarmPending = false;
function warmUpcomingCombat() {
  if (!state || screen !== "battle" || busy || combatWarmPending) return;
  const s = state,
    actor = E.current(s);
  if (!actor) return;
  const candidates = [
    actor,
    ...E.alive(s)
      .filter(
        (u) =>
          (u.owner === 0) !== (actor.owner === 0) && E.seen(s, s.active, u),
      )
      .sort((a, b) => E.distance(actor, a) - E.distance(actor, b))
      .slice(0, 2),
  ];
  const unit = candidates.find(
    (u) =>
      !combatWarmKeys.has(
        JSON.stringify([
          u.classId,
          u.gender,
          u.activeWeaponId,
          u.bearForm,
          u.fortified,
          u.combatSkinId,
          E.colorForUnit(s.teamColors, u),
        ]),
      ),
  );
  if (!unit) return;
  const key = JSON.stringify([
    unit.classId,
    unit.gender,
    unit.activeWeaponId,
    unit.bearForm,
    unit.fortified,
    unit.combatSkinId,
    E.colorForUnit(s.teamColors, unit),
  ]);
  combatWarmPending = true;
  const work = async () => {
    try {
      if (state !== s || screen !== "battle" || busy) return;
      await Promise.all([
        new CombatSceneV2([unit], [], s.teamColors).prepare(true),
        preloadBattleArt(battleArtIndex(unit)),
      ]);
      combatWarmKeys.add(key);
    } finally {
      combatWarmPending = false;
    }
    warmUpcomingCombat();
  };
  if ("requestIdleCallback" in window)
    window.requestIdleCallback(() => void work(), { timeout: 2000 });
  else setTimeout(() => void work(), 50);
}
function battleUI() {
  if (!state) return;
  const s = state;
  if (network.active) s.active = network.owner;
  E.upgradeCampaignEquipment(s);
  syncTrophies(s);
  checkpointCampaign();
  if (s.campBattle && s.phase === "battle" && !preparedCampDisplays.has(s)) {
    void prepareCampDisplay(s);
    return;
  }
  if (s.phase === "summary") {
    summary();
    return;
  }
  if (s.scene) {
    cinematic();
    return;
  }
  if (s.phase === "defeat") {
    defeat();
    return;
  }

  screen = "battle";
  const u = E.current(s),
    sel = s.units.find((u) => u.id === selected),
    own = u?.owner === s.active && !u.campAlly;
  const token = `${s.active}:${u?.id}:${E.front(s).round}`;
  if (token !== focusToken) {
    focusToken = token;
    const follow =
      u && E.seen(s, s.active, u)
        ? u
        : E.alive(s).find((t) => t.owner === s.active);
    if (follow) {
      const c = s.players[s.active - 1].camera;
      if (
        follow.x < c.x + 1 ||
        follow.x > c.x + viewCols - 2 ||
        follow.y < c.y + 1 ||
        follow.y > c.y + viewRows - 2
      )
        focusUnit(follow);
    }
  }
  clampCamera(s.active);
  initiativeCleanup?.();
  app.innerHTML = `<main class="battle-screen compact-battle" ${s.unitReview ? `data-unit-review="${s.unitReview.faction}"` : ""}>
  <div class="mission-objective">${s.unitReview ? `Essai temporaire · ${s.unitReview.faction === "north" ? "Vikings" : "Chevaliers"} · Niveau 1${s.unitReview.finished ? " · Combat terminé" : ""} <span class="unit-review-controls">${button("Recommencer", "review-restart", "", busy)}${button(s.unitReview.faction === "north" ? "Jouer les Chevaliers" : "Jouer les Vikings", "review-swap", "", busy)}</span>` : s.campBattle ? (s.campBattle.stage === "cleared" ? "Camp sécurisé · Rejoignez la porte de la prison" : "Sécurisez le camp · Empêchez l’incendie de la prison") : s.mapId === "castle" ? "Sécurisez le château · Éliminez les Sans-Repos" : s.forestChapter ? "Éliminer tous les ennemis" : s.merged ? (E.chapterEnabled(s) ? (E.preparedExpeditions(s).length ? "Tenez l’entrée sécurisée" : "Sécurisez l’entrée · Préparez-vous à rentrer") : "Repoussez les morts-vivants") : E.chapterEnabled(s) ? (E.chapterBeacon(s, s.active) ? "Rejoignez le sanctuaire en ruines" : "Trouvez un abri") : "Rejoignez le village des Veilleurs"}</div>
  ${initiativeMarkup(s)}<div class="battle-layout"><section class="map-section">
  <div class="canvas-wrap ${observer ? "observing" : ""}"><canvas id="map" width="1920" height="1280" aria-label="Carte tactique. Glissez pour explorer, cliquez pour sélectionner ou déplacer." tabindex="0"></canvas>${observer ? '<canvas id="map2" width="1920" height="1280" aria-label="Vue de l’autre expédition en observation"></canvas>' : ""}
  <div id="map-tooltip" class="map-tooltip" hidden></div>
  ${cardOpen && sel && E.seen(s, s.active, sel) ? `<section class="unit-window character-window" aria-label="Personnage · ${esc(characterHeading(sel))}"><button class="close-unit" data-action="close-unit" aria-label="Fermer le personnage">×</button>${unitCard(sel)}${sel.owner !== 0 ? promotionMarkup(sel) : ""}</section>` : ""}
  ${sel && own && sel.id === u?.id && moved && !busy && !targetingAttack && !cardOpen ? contextActions(u) : ""}
  </div></section></div></main>`;
  bindDraggableCharacter(app.querySelector<HTMLElement>(".character-window"));
  initiativeCleanup = bindInitiative(app, s, () => {});
  bindCanvas();
  positionContextMenu();
  document
    .querySelector('[data-action="toggle-grid"]')
    ?.setAttribute("aria-pressed", String(showGrid));
  document
    .querySelector('[data-action="toggle-fog"]')
    ?.setAttribute("aria-pressed", String(!fogEnabled));
  if (!busy && (s.campBattle?.visit || E.salvageQueue(s).length)) {
    showCampLoot();
    return;
  }
  if (!busy && showLeaderChoice()) return;
  if (u && E.isAutomaticUnit(u) && !busy && !s.unitReview?.finished)
    void enemyTurn();
  else warmUpcomingCombat();
}
function showLeaderChoice() {
  const s = state!,
    owner = E.leadershipVacancies(s)[0];
  if (!owner) return false;
  const modal = document.createElement("div");
  modal.className = "modal-back leader-choice";
  const own = E.controlsOwner(owner);
  modal.innerHTML = `<section class="modal wood-sheet" role="dialog" aria-modal="true" aria-label="Choisir le nouveau chef"><h2>Un nouveau chef</h2><p>${own ? `Joueur ${owner} · Qui prend le commandement ?` : "L’autre expédition choisit son nouveau chef…"}</p>${
    own
      ? s.units
          .filter(
            (u) =>
              u.owner === owner && u.hp > 0 && !u.summonedBy && !u.campAlly,
          )
          .map((u) =>
            button(
              `${esc(u.name)} · ${E.className(u)}`,
              `choose-leader-${u.id}`,
            ),
          )
          .join("")
      : ""
  }<small>Bonus de commandement : +1 Initiative. Le tour en cours est conservé.</small></section>`;
  app.append(modal);
  return true;
}
/** Apply a validated peer snapshot without replacing this player's camera. */
export function applyCooperativeSnapshot(snapshot: Campaign, owner: 1 | 2) {
  if (
    castleTravelLoading &&
    snapshot.chapter3?.stage === "journey" &&
    state?.chapter3?.stage === "journey"
  ) {
    state = snapshot;
    state.active = owner;
    return;
  }
  if (
    journeyInProgress &&
    snapshot.chapter1?.pending &&
    `${snapshot.trophyJournal?.runId ?? snapshot.seed}:${snapshot.chapter1.pending.id}` ===
      journeyInProgress &&
    app.querySelector(".campaign-journey")
  ) {
    E.setSessionView({ mode: "coop", owner });
    state = E.decode(JSON.stringify(snapshot));
    state.active = owner;
    E.visibility(state);
    busy = true;
    return;
  }

  if (network.active && localReading && sameReadingScene(state, snapshot)) {
    const camera = state?.players[owner - 1].camera;
    state = snapshot;
    state.active = owner;
    if (camera) state.players[owner - 1].camera = camera;
    return;
  }
  localReading = undefined;
  introductionScene?.dispose();
  introductionScene = undefined;
  onlineLobby = undefined;
  ownCreatorStarted = false;
  ownDepartureStarted = false;
  const camera = state?.players[owner - 1].camera;
  chapterDirector?.dispose();
  chapterDirector = undefined;
  chapterFrame = null;
  prologueToken++;
  E.setSessionView({ mode: "coop", owner });
  state = E.decode(JSON.stringify(snapshot));
  remoteMove = undefined;
  state.active = owner;
  E.visibility(state);
  if (camera) state.players[owner - 1].camera = camera;
  selected = null;
  origin = null;
  aim = null;
  targetingAttack = false;
  moved = state.committedMove === E.current(state)?.id;
  busy = false;
  observer = false;
  battleUI();
  if (armyOpen) armyMenu();
}
function updateHover(c: { x: number; y: number } | null) {
  hover = c ? E.key(c.x, c.y) : null;
  const info = document.querySelector<HTMLElement>("#map-tooltip");
  if (!info || !state) return;
  const p = state.active,
    k = hover;
  if (k === null || (fogEnabled && !state.players[p - 1].visible.includes(k))) {
    info.hidden = true;
    info.innerHTML = "";
    return;
  }
  const t = E.map[k],
    unit = E.at(state, t.x, t.y);
  info.hidden = false;
  if (unit && (!fogEnabled || E.seen(state, p, unit))) {
    info.innerHTML = `<strong>${esc(characterHeading(unit))}</strong><small>${E.className(unit)}</small><span>${unit.hp} / ${unit.maxHp} PV</span><div class="bar hp"><i style="width:${(100 * unit.hp) / unit.maxHp}%"></i></div>`;
  } else
    info.innerHTML = `<strong>${E.wreckName(t) ?? terrainNames[t.terrain]}</strong><span>${t.walk ? `MVT ${t.cost} · Défense +${t.defense}` : "Infranchissable"}</span>`;
}
function previousAction() {
  if (busy) return;
  if (document.querySelector(".forecast-back")) {
    document.querySelector(".forecast-back")?.remove();
    return;
  }
  if (aim || targetingAttack) {
    targetingAttack = false;
    if (state && previousHealWeapon) {
      const u = E.current(state)!;
      u.activeWeaponId = previousHealWeapon;
      E.syncWeapon(u);
    }
    previousHealWeapon = undefined;
    aim = null;
    battleUI();
    return;
  }
  if (moved) {
    cancel();
    return;
  }
  selected = null;
  cardOpen = false;
  battleUI();
}
app.addEventListener("contextmenu", (e) => {
  if (screen !== "battle") return;
  e.preventDefault();
  previousAction();
});
function bindCanvas() {
  for (const [id, p] of [
    ["map", state!.active],
    ["map2", 3 - state!.active],
  ] as const) {
    const canvas = document.querySelector<HTMLCanvasElement>(`#${id}`);
    if (!canvas) continue;
    canvas.addEventListener(
      "wheel",
      (e) => {
        if (!state || screen !== "battle" || state.chapter1?.pending) return;
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
        const fx = (e.clientX - r.left) / r.width,
          fy = (e.clientY - r.top) / r.height;
        const oldCols = viewCols,
          oldRows = viewRows;
        zoom = Math.max(
          0.8,
          Math.min(
            3,
            zoom * Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0015),
          ),
        );
        const cols = Math.min(E.W, 30 / zoom, (E.H * r.width) / r.height);
        const rows = (cols * r.height) / r.width;
        for (const player of state.players) {
          player.camera.x += (oldCols - cols) * fx;
          player.camera.y += (oldRows - rows) * fy;
        }
        viewCols = cols;
        viewRows = rows;
        clampCamera(1);
        clampCamera(2);
      },
      { passive: false },
    );
    let drag: {
      id: number;
      x: number;
      y: number;
      cx: number;
      cy: number;
      moved: boolean;
    } | null = null;
    canvas.onpointerdown = (e) => {
      if (e.button !== 0) return;
      const c = state!.players[p - 1].camera;
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        cx: c.x,
        cy: c.y,
        moved: false,
      };
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = (e) => {
      const r = canvas.getBoundingClientRect();
      if (drag) {
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) > 5) drag.moved = true;
        if (drag.moved) {
          const c = state!.players[p - 1].camera;
          c.x = drag.cx - (dx / r.width) * viewCols;
          c.y = drag.cy - (dy / r.height) * viewRows;
          clampCamera(p as 1 | 2);
          isPanning = true;
          canvas.classList.add("dragging");
          updateHover(null);
          return;
        }
      }
      if (id === "map")
        updateHover(
          canvasCoords(
            e.clientX - r.left,
            e.clientY - r.top,
            r.width,
            r.height,
            p as 1 | 2,
          ),
        );
    };
    canvas.onpointerup = (e) => {
      isPanning = false;
      const was = drag;
      drag = null;
      isPanning = false;
      canvas.classList.remove("dragging");
      if (canvas.hasPointerCapture(e.pointerId))
        canvas.releasePointerCapture(e.pointerId);
      if (!was || was.moved || id !== "map") return;
      const r = canvas.getBoundingClientRect(),
        c = canvasCoords(
          e.clientX - r.left,
          e.clientY - r.top,
          r.width,
          r.height,
          p as 1 | 2,
        );
      if (c) void clickCell(c.x, c.y);
    };
    canvas.onpointercancel = () => {
      drag = null;
      isPanning = false;
      canvas.classList.remove("dragging");
    };
    canvas.onpointerleave = () => {
      if (!drag) updateHover(null);
    };
  }
}
const terrainNames: Record<E.Terrain, string> = {
  grass: "Prairie",
  earth: "Terre",
  road: "Route",
  sand: "Sable",
  water: "Mer",
  forest: "Sous-bois",
  tree: "Forêt dense",
  rock: "Montagnes",
  wall: "Mur de pierre",
  ruin: "Ruines",
  floor: "Entrée sud du village",
  debris: "Débris",
  wagon: "Chariot renversé",
  stairs: "Escaliers",
  altar: "Ancien autel",
  arrival: "Vestiges",
  hill: "Collines",
  village: "Village détruit · bâtiments infranchissables",
};
function canvasCoords(x: number, y: number, w: number, h: number, p: 1 | 2) {
  const c = state!.players[p - 1].camera,
    xx = Math.floor((x / w) * viewCols + c.x),
    yy = Math.floor((y / h) * viewRows + c.y);
  return E.cell(xx, yy) ? { x: xx, y: yy } : null;
}
function drawSprite(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  x: number,
  y: number,
  size: number,
  frame = 0,
  flip = false,
  attack = false,
  animation = attack ? "attack" : "idle",
  profileOverride?: SpriteProfile,
) {
  const profile = profileOverride ?? unitSpriteProfile(u);
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  if (flip) ctx.scale(-1, 1);
  const sway = groundedIdle(profile)
    ? 0
    : tacticalIdleSway(
        u.classId,
        u.gender,
        animation,
        frame,
        resolveClip(profile, "idle")?.frames.length,
      );
  if (sway) ctx.transform(1, 0, sway, 1, -sway * (size * 0.384), 0);
  if (
    !drawResourceFrame(
      ctx,
      profile,
      resolveClip(profile, animation) ? animation : "idle",
      frame,
      -size / 2,
      -size * 0.72,
      size,
      size * 1.15,
      true,
      E.colorForUnit(state?.teamColors, u),
      "world",
      { idleTime: performance.now() },
    )
  ) {
    ctx.fillStyle = "#e8d4ad";
    ctx.font = `${Math.max(8, size * 0.08)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("Sprite indisponible", 0, 0);
  }
  ctx.restore();
}
let remoteMove: NonNullable<typeof moveAnim> | undefined;
let moveAnim: {
    id: string;
    steps: number[];
    start: number;
    duration: number;
  } | null = null,
  combatAnim: {
    battle: Battle;
    scene: CombatSceneV2;
    start: number;
    pausedAt?: number;
    done: () => void;
  } | null = null;
let mist = new Mist(E.W, E.H);
let mistSize = `${E.W}:${E.H}`;
let tacticalAction: {
  sprite: Unit;
  profile?: SpriteProfile;
  visualAnimation?: string;
  animation: string;
  start: number;
  fps: number;
  durationMs?: number;
  restored?: number;
  summonedId?: string;
  target?: { x: number; y: number; hp: number; maxHp: number; before: number };
} | null = null;
/** Presentation of an already validated action; never advances initiative itself. */
async function playTacticalAction(
  sprite: Unit,
  animation: string,
  target?: Unit,
  restored?: number,
  hpBefore?: number,
) {
  // The effect is already committed: cancellation must never refund movement.
  origin = null;
  if (state) state.committedMove = sprite.id;
  document.querySelector("#unit-actions")?.remove();
  const profile = combatSkin(unitSpriteProfile(sprite))?.profile;
  if (animation === "heal" && E.hasSkill(sprite, "bandage"))
    animation = "bandage";
  const visualAnimation = resolveClip(profile, animation) ? animation : "idle";
  const clip = resolveClip(profile, visualAnimation);
  if (!clip) return;
  const previousBusy = busy;
  busy = true;
  tacticalAction = {
    sprite,
    profile,
    visualAnimation: "idle",
    animation: "idle",
    start: performance.now(),
    fps: 2,
    summonedId: animation === "summon" ? target?.id : undefined,
  };
  positionContextMenu();
  try {
    // Keep the actor in guard while its atlas loads; loading must not consume
    // the animation's only playback, or leave a committed action interactive.
    try {
      await Promise.all([
        warmSprites([sprite, ...(target ? [target] : [])], state?.teamColors, [
          "idle",
          animation,
        ]),
        preloadEffects(),
        new CombatSceneV2([sprite], [], state?.teamColors).prepare(),
      ]);
    } catch {
      return;
    }
    const durationMs =
      Math.max(
        (clip.frames.length / Math.max(1, clip.fps)) * 1000,
        ["heal", "bandage"].includes(animation)
          ? 1100
          : ["banner", "fortify", "transform"].includes(animation)
            ? 1100
            : animation === "summon"
              ? 1650
              : 0,
      ) / speed;
    tacticalAction = {
      sprite,
      profile,
      visualAnimation,
      animation,
      durationMs,
      start: performance.now(),
      fps: clip.fps * speed,
      target: target && {
        x: target.x,
        y: target.y,
        hp: target.hp,
        maxHp: target.maxHp,
        before: hpBefore ?? target.hp - (restored ?? 0),
      },
      restored,
      summonedId: animation === "summon" ? target?.id : undefined,
    };
    const stopSound = ["heal", "bandage"].includes(animation)
      ? gameAudio.play("heal", 0.5)
      : undefined;
    await new Promise((resolve) => setTimeout(resolve, durationMs));
    stopSound?.();
  } finally {
    tacticalAction = null;
    busy = previousBusy;
  }
}
const terrain = new TerrainRenderer(regional);
let reachSignature = "",
  reachCache = new Map<number, { cost: number; steps: number[] }>();
function movementField(s: Campaign, u: Unit) {
  const signature =
    s.units.map((t) => `${t.id}:${t.x},${t.y},${t.hp}`).join("|") +
    u.id +
    u.classId +
    u.move +
    JSON.stringify(s.players[u.owner === 2 ? 1 : 0].visible) +
    JSON.stringify(s.players[u.owner === 2 ? 1 : 0].explored);
  if (signature !== reachSignature) {
    reachSignature = signature;
    reachCache = E.reachable(s, u, true);
  }
  return reachCache;
}
let attackSignature = "",
  attackCache = new Set<number>();
function attackField(
  u: Unit,
  reach: Map<number, { cost: number; steps: number[] }>,
) {
  const signature =
    reachSignature +
    u.id +
    u.x +
    "," +
    u.y +
    ":" +
    moved +
    u.activeWeaponId +
    u.crossbowLoaded +
    u.range;
  if (signature !== attackSignature) {
    attackSignature = signature;
    attackCache = E.attackCells(
      u,
      reach.keys(),
      new Set([
        ...state!.players[u.owner === 2 ? 1 : 0].visible,
        ...state!.players[u.owner === 2 ? 1 : 0].explored,
      ]),
    );
  }
  return attackCache;
}
function renderMap(canvas: HTMLCanvasElement, p: 1 | 2, time: number) {
  if (!state) return;
  E.activateMap(state.mapId ?? "prologue");
  if (mistSize !== `${E.W}:${E.H}`) {
    mistSize = `${E.W}:${E.H}`;
    mist = new Mist(E.W, E.H);
  }
  canvas.dataset.mapId = state.mapId ?? "prologue";
  if (state.campBattle) {
    canvas.dataset.campRound = String(state.common.round);
    canvas.dataset.campBurned = state.campBattle.burned.join(",");
  }
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const cols = Math.min(
      E.W,
      30 /
        ((canvas.id.startsWith("story-map") ? 1.65 : zoom) *
          (canvas.id.startsWith("story-map") ? (chapterFrame?.zoom ?? 1) : 1)),
      (E.H * bounds.width) / bounds.height,
    ),
    rows = (cols * bounds.height) / bounds.width;
  if (
    canvas.id === "map" &&
    (Math.abs(cols - viewCols) > 0.001 || Math.abs(rows - viewRows) > 0.001)
  ) {
    for (const player of state.players) {
      player.camera.x += (viewCols - cols) / 2;
      player.camera.y += (viewRows - rows) / 2;
    }
    viewCols = cols;
    viewRows = rows;
    clampCamera(1);
    clampCamera(2);
  }
  if (canvas.id.startsWith("story-map") || canvas.id === "waiting-map") {
    viewCols = cols;
    viewRows = rows;
  }
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.round(bounds.width * ratio),
    height = Math.round(bounds.height * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const logicalHeight = (960 * bounds.height) / bounds.width;
  const s = state,
    ctx = canvas.getContext("2d")!,
    story = canvas.id.startsWith("story-map") ? chapterFrame : null,
    visible = new Set([...s.players[p - 1].visible, ...(story?.reveal ?? [])]),
    explored = new Set(s.players[p - 1].explored),
    cam = story
      ? {
          x: Math.max(
            0,
            Math.min(E.W - viewCols, story.center.x - viewCols / 2),
          ),
          y: Math.max(
            0,
            Math.min(E.H - viewRows, story.center.y - viewRows / 2),
          ),
        }
      : s.players[p - 1].camera;
  if (story && !s.merged) {
    for (const actor of story.actors.filter((a) => a.unit.owner === p)) {
      const pos = { x: Math.round(actor.x), y: Math.round(actor.y) },
        r = E.campVision(actor.unit);
      for (
        let y = Math.max(0, pos.y - r);
        y <= Math.min(E.H - 1, pos.y + r);
        y++
      )
        for (
          let x = Math.max(0, pos.x - r);
          x <= Math.min(E.W - 1, pos.x + r);
          x++
        )
          if (E.distance(pos, { x, y }) <= r && E.los(pos, { x, y }))
            visible.add(E.key(x, y));
    }
  }
  canvas.dataset.perspective = String(p);
  canvas.dataset.storyPositions = JSON.stringify(
    story?.actors.map((a) => ({
      id: a.unit.id,
      x: a.x,
      y: a.y,
      animation: a.animation,
    })) ?? [],
  );
  canvas.dataset.storyReveal = String(story?.reveal.length ?? 0);
  canvas.dataset.storyActors = (story?.actors ?? [])
    .map((a) => a.unit.id)
    .join(",");
  const motion = moveAnim ?? remoteMove;
  canvas.dataset.movingUnit = motion?.id ?? "";
  canvas.dataset.cameraX = String(cam.x);
  canvas.dataset.cameraY = String(cam.y);
  canvas.dataset.viewCols = String(viewCols);
  canvas.dataset.viewRows = String(viewRows);
  ctx.setTransform(
    canvas.width / 960,
    0,
    0,
    canvas.height / logicalHeight,
    0,
    0,
  );
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#71858a";
  ctx.fillRect(0, 0, 960, logicalHeight);
  ctx.save();
  ctx.scale(30 / viewCols, 30 / viewCols);
  ctx.translate(-cam.x * 32, -cam.y * 32);
  const surface =
    s.mapId === "castle" && s.chapter3
      ? campaignCastleLayer(s.chapter3.opened)
      : s.campBattle
        ? campBattleLayer(s)
        : terrain.layer(terrainStyle, s.factions);
  canvas.dataset.terrainReady = String(!!surface);
  if (surface) {
    const x = cam.x * 32,
      y = cam.y * 32,
      w = Math.min(viewCols * 32, E.W * 32 - x),
      h = Math.min(viewRows * 32, E.H * 32 - y);
    const factor = surface.width / (E.W * 32);
    ctx.drawImage(
      surface,
      x * factor,
      y * factor,
      w * factor,
      h * factor,
      x,
      y,
      w,
      h,
    );
  }
  if (showGrid) {
    ctx.strokeStyle = "#e4d9bb35";
    ctx.lineWidth = 0.5;
    for (const c of E.map)
      if (!fogEnabled || visible.has(E.key(c.x, c.y)))
        ctx.strokeRect(c.x * 32, c.y * 32, 32, 32);
  }
  const hoveredAlly =
    !aim && hover !== null && canvas.id === "map" && screen === "battle"
      ? E.at(s, E.map[hover].x, E.map[hover].y)
      : undefined;
  const previewingAlly =
    !!hoveredAlly?.owner && (!fogEnabled || E.seen(s, p, hoveredAlly));
  if (canvas.id === "map" && screen === "battle") {
    const hovered =
      hover === null ? undefined : E.at(s, E.map[hover].x, E.map[hover].y);
    const ids = dangerAll[p - 1]
      ? undefined
      : hovered?.owner === 0
        ? [hovered.id]
        : [];
    const signature = JSON.stringify([
      p,
      ids,
      !fogEnabled,
      s.players[p - 1].visible,
      s.players[p - 1].explored,
      s.units.map((u) => [
        u.id,
        u.x,
        u.y,
        u.hp,
        E.effectiveMove(u),
        u.enemyAI?.awakened,
        u.range,
        u.minRange,
        u.classId,
        u.activeWeaponId,
      ]),
    ]);
    if (signature !== dangerSignature) {
      dangerSignature = signature;
      dangerFields = E.enemyFields(s, p, ids, !fogEnabled);
    }
    canvas.dataset.enemyMoveCount = String(dangerFields.moves.size);
    canvas.dataset.enemyAttackCount = String(dangerFields.attacks.size);
    canvas.dataset.enemyRanges = String(dangerFields.ids.length);
    canvas.dataset.enemyRangeMode = dangerAll[p - 1] ? "all" : "hover";
    for (const k of dangerFields.attacks) {
      const c = E.map[k];
      ctx.fillStyle = "#c83d4045";
      ctx.fillRect(c.x * 32 + 1, c.y * 32 + 1, 30, 30);
      ctx.strokeStyle = "#e1706688";
      ctx.lineWidth = 0.5;
      ctx.strokeRect(c.x * 32 + 2, c.y * 32 + 2, 28, 28);
    }
    for (const k of dangerFields.moves) {
      const c = E.map[k];
      ctx.fillStyle = "#d9a34a3c";
      ctx.fillRect(c.x * 32 + 2, c.y * 32 + 2, 28, 28);
      ctx.strokeStyle = "#e8bd7280";
      ctx.lineWidth = 0.6;
      ctx.strokeRect(c.x * 32 + 2, c.y * 32 + 2, 28, 28);
    }
  }
  if (previewingAlly && hoveredAlly) {
    const signature =
      dangerSignature +
      hoveredAlly.id +
      s.committedMove +
      JSON.stringify(hoveredAlly.carriedWeapons);
    if (signature !== allyFieldSignature) {
      allyFieldSignature = signature;
      allyPreview = E.alliedFields(s, p, hoveredAlly, !fogEnabled);
    }
    canvas.dataset.allyMoveCount = String(allyPreview!.moves.size);
    canvas.dataset.allyAttackCount = String(allyPreview!.attacks.size);
    canvas.dataset.allyHealCount = String(allyPreview!.heals.size);
    for (const [cells, color] of [
      [allyPreview!.attacks, "#e6535848"],
      [allyPreview!.heals, "#58b97c66"],
      [allyPreview!.moves, "#4bade34a"],
    ] as const)
      for (const k of cells) {
        const c = E.map[k];
        if (cells !== allyPreview!.moves && allyPreview!.moves.has(k)) continue;
        if (cells === allyPreview!.heals && allyPreview!.attacks.has(k)) {
          ctx.strokeStyle = "#6add91cc";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(c.x * 32 + 2, c.y * 32 + 2, 28, 28);
        } else {
          ctx.fillStyle = color;
          ctx.fillRect(c.x * 32 + 1, c.y * 32 + 1, 30, 30);
        }
      }
  } else {
    canvas.dataset.allyMoveCount =
      canvas.dataset.allyAttackCount =
      canvas.dataset.allyHealCount =
        "0";
  }
  const sel = s.units.find((u) => u.id === selected),
    cur = E.current(s);
  if (
    sel &&
    sel.owner === p &&
    sel.id === cur?.id &&
    !busy &&
    !previewingAlly
  ) {
    const reach = moved
      ? new Map([[E.key(sel.x, sel.y), { cost: 0, steps: [] }]])
      : movementField(s, sel);
    for (const [k] of reach) {
      const c = E.map[k];
      if (moved || !visible.has(k)) continue;
      ctx.fillStyle = "#4bade34a";
      ctx.fillRect(c.x * 32 + 1, c.y * 32 + 1, 30, 30);
      ctx.strokeStyle = "#72ceee70";
      if (c.x !== sel.x || c.y !== sel.y)
        ctx.strokeRect(c.x * 32 + 1, c.y * 32 + 1, 30, 30);
    }
    for (const k of aim === "heal" ? [] : attackField(sel, reach)) {
      if (!visible.has(k) || reach.has(k)) continue;
      const c = E.map[k];
      ctx.fillStyle = "#e6535837";
      ctx.fillRect(c.x * 32 + 1, c.y * 32 + 1, 30, 30);
      ctx.strokeStyle = "#d77b6860";
      ctx.strokeRect(c.x * 32 + 1, c.y * 32 + 1, 30, 30);
    }
    if (hover !== null && reach.has(hover)) {
      const route = reach.get(hover)!.steps;
      ctx.beginPath();
      ctx.strokeStyle = "#c2e3db";
      ctx.lineWidth = 2;
      route.forEach((k, i) => {
        const c = E.map[k];
        i
          ? ctx.lineTo(c.x * 32 + 16, c.y * 32 + 16)
          : ctx.moveTo(c.x * 32 + 16, c.y * 32 + 16);
      });
      ctx.stroke();
    }
  }
  if (
    sel &&
    !previewingAlly &&
    sel.id === cur?.id &&
    sel.owner === p &&
    (aim === "heal" || (!aim && E.activeWeapon(sel).category === "healing"))
  ) {
    const origins = moved
      ? [E.key(sel.x, sel.y)]
      : movementField(s, sel).keys();
    const cells = E.healingCells(
      sel,
      origins,
      new Set([...visible, ...explored]),
    );
    const blue = moved ? new Map() : movementField(s, sel);
    for (const k of cells) {
      if (!visible.has(k) || (!moved && blue.has(k))) continue;
      const c = E.map[k];
      ctx.fillStyle = "#58b97c66";
      ctx.fillRect(c.x * 32 + 1, c.y * 32 + 1, 30, 30);
    }
  }
  if (aim && sel && sel.owner === p) {
    const cells =
      aim === "heal"
        ? E.alive(s).filter((t) => E.canHealTarget(s, sel, t))
        : aim === "summon"
          ? E.summonCells(s, sel)
          : hover !== null && E.canCastAreaAt(s, sel, E.map[hover])
            ? E.map.filter(
                (c) => E.distance(c, E.map[hover!]) <= E.tuning.area.radius,
              )
            : [];
    for (const c of cells)
      if (visible.has(E.key(c.x, c.y))) {
        ctx.fillStyle =
          aim === "heal"
            ? "#6bb57e66"
            : aim === "summon"
              ? "#e2c26766"
              : "#d67a7166";
        ctx.fillRect(c.x * 32 + 1, c.y * 32 + 1, 30, 30);
      }
  }
  for (const b of s.banners ?? [])
    if (
      (!fogEnabled || visible.has(E.key(b.x, b.y))) &&
      !(
        tacticalAction?.animation === "banner" &&
        tacticalAction.sprite.x === b.x &&
        tacticalAction.sprite.y === b.y &&
        time - tacticalAction.start < (tacticalAction.durationMs ?? 1100) * 0.8
      )
    ) {
      ctx.strokeStyle = "#cab677";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x * 32 + 25, b.y * 32 + 28);
      ctx.lineTo(b.x * 32 + 25, b.y * 32 + 3);
      ctx.stroke();
      ctx.fillStyle = `rgb(${E.teamPalette[E.colorForOwner(s.teamColors, b.owner)].rgb.join(",")})`;
      ctx.beginPath();
      ctx.moveTo(b.x * 32 + 25, b.y * 32 + 3);
      ctx.lineTo(b.x * 32 + 12, b.y * 32 + 9);
      ctx.lineTo(b.x * 32 + 25, b.y * 32 + 14);
      ctx.fill();
    }
  const downed = s.units.filter((u) => u.campDowned);
  canvas.dataset.downedUnits = downed.map((u) => u.id).join(",");
  for (const u of downed) {
    const profile =
      combatSkin(unitSpriteProfile(u))?.profile ?? unitSpriteProfile(u);
    const death = resolveClip(profile, "death");
    drawSprite(
      ctx,
      u,
      u.x * 32 - 3,
      u.y * 32 - 7,
      38,
      Math.max(0, (death?.frames.length ?? 1) - 1),
      false,
      false,
      "death",
      profile,
    );
  }
  for (const u of E.alive(s).sort((a, b) => a.y - b.y)) {
    if (story?.hideUnits) continue;
    if (
      fogEnabled &&
      !(story && s.campBattle ? visible.has(E.key(u.x, u.y)) : E.seen(s, p, u))
    )
      continue;
    const displayUnit = motion?.id === u.id ? { ...u, fortified: false } : u;
    let x = u.x * 32,
      y = u.y * 32,
      frame = idleAnimationFrame(unitSpriteProfile(displayUnit), time);
    if (u.classId === "shaman" && u.gender === "female") {
      canvas.dataset.idleFrame = String(frame);
      canvas.dataset.idleTime = String(time);
    }
    if (motion?.id === u.id) {
      const f =
          Math.max(
            0,
            Math.min(0.999, (time - motion.start) / motion.duration),
          ) *
          (motion.steps.length - 1),
        i = Math.floor(f),
        a = E.map[motion.steps[i]],
        b = E.map[motion.steps[Math.min(i + 1, motion.steps.length - 1)]];
      x = (a.x + (b.x - a.x) * (f - i)) * 32;
      y = (a.y + (b.y - a.y) * (f - i)) * 32;
      const movement = resolveClip(unitSpriteProfile(displayUnit), "move");
      frame = Math.floor((time * (movement?.fps ?? 8)) / 1000);
    }
    const action = tacticalAction?.sprite.id === u.id ? tacticalAction : null;
    if (action)
      frame = Math.min(
        (resolveClip(action.profile, action.visualAnimation ?? action.animation)
          ?.frames.length ?? 1) - 1,
        Math.floor(((time - action.start) * action.fps) / 1000),
      );
    const finalCapability =
      !!action &&
      ["banner", "fortify", "transform"].includes(action.animation) &&
      time - action.start > (action.durationMs ?? 1100) * 0.8;
    const mounted =
      E.unitClass(u).mounted ||
      unitSpriteProfile(displayUnit)?.classId === "sans_rider";
    const spriteSize = mounted ? 52 : 38;
    const paintUnit = () =>
      drawSprite(
        ctx,
        finalCapability ? u : (action?.sprite ?? displayUnit),
        x + 16 - spriteSize / 2,
        y + 12 - spriteSize / 2 - 0.384 * (spriteSize - 38),
        spriteSize,
        finalCapability
          ? idleAnimationFrame(unitSpriteProfile(displayUnit), time)
          : frame,
        false,
        false,
        finalCapability
          ? "idle"
          : (action?.visualAnimation ??
              action?.animation ??
              (motion?.id === u.id ? "move" : "idle")),
        finalCapability
          ? combatSkin(unitSpriteProfile(displayUnit))?.profile
          : action?.profile,
      );
    if (tacticalAction?.summonedId === u.id) {
      drawSummoning(
        ctx,
        tacticalAction.animation === "summon"
          ? (time - tacticalAction.start) * speed
          : 0,
        x + 16,
        y + 32,
        38,
        paintUnit,
      );
    } else paintUnit();
    if (u.id === cur?.id || selected === u.id) {
      ctx.strokeStyle = selected === u.id ? "#ecddac99" : "#ecd5a066";
      ctx.lineWidth = 0.7;
      for (const [xx, yy, dx, dy] of [
        [x + 1, y + 1, 1, 1],
        [x + 31, y + 1, -1, 1],
        [x + 1, y + 31, 1, -1],
        [x + 31, y + 31, -1, -1],
      ]) {
        ctx.beginPath();
        ctx.moveTo(xx + dx * 5, yy);
        ctx.lineTo(xx, yy);
        ctx.lineTo(xx, yy + dy * 5);
        ctx.stroke();
      }
    }
  }
  if (fogEnabled && !s.campBattle && !E.isForestMap(s.mapId))
    mist.draw(ctx, visible, p, time, {
      x: cam.x * 32,
      y: cam.y * 32,
      width: viewCols * 32 + 1,
      height: viewRows * 32 + 1,
    });
  if (story?.glow || E.chapterBeacon(s, p)) {
    const x = E.ruinsCenter.x * 32,
      y = E.ruinsCenter.y * 32,
      r = 34 + Math.sin(time / 600) * 4;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, "#fff2b9ed");
    glow.addColorStop(0.22, "#f7d686c0");
    glow.addColorStop(0.6, "#e6ba5a55");
    glow.addColorStop(1, "#e1bb6a00");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const actor of story?.actors ?? []) {
    if (
      fogEnabled &&
      !visible.has(E.key(Math.round(actor.x), Math.round(actor.y)))
    )
      continue;
    ctx.save();
    ctx.globalAlpha = actor.alpha ?? 1;
    drawSprite(
      ctx,
      actor.unit,
      actor.x * 32 - 3,
      actor.y * 32 - 7,
      E.unitClass(actor.unit).mounted ? 52 : 38,
      actor.frame,
      actor.flip,
      false,
      actor.animation,
    );
    ctx.restore();
  }
  if (
    story?.flash &&
    (!fogEnabled ||
      visible.has(E.key(Math.round(story.flash.x), Math.round(story.flash.y))))
  ) {
    const f = story.flash;
    ctx.save();
    ctx.globalAlpha = f.strength;
    ctx.fillStyle = "#fff4cf";
    ctx.beginPath();
    ctx.arc(f.x * 32 + 16, f.y * 32, 24 * f.strength, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (sel && sel.owner === p && sel.id === cur?.id && !busy && !moved) {
    for (const [k] of movementField(s, sel)) {
      if (visible.has(k)) continue;
      const c = E.map[k];
      ctx.fillStyle = explored.has(k) ? "#6daedc38" : "#6daedc16";
      ctx.fillRect(c.x * 32 + 1, c.y * 32 + 1, 30, 30);
      ctx.strokeStyle = explored.has(k) ? "#83b7d966" : "#83b7d933";
      ctx.lineWidth = 0.6;
      ctx.strokeRect(c.x * 32 + 2, c.y * 32 + 2, 28, 28);
    }
  }
  if (sel && sel.owner === p && sel.id === cur?.id && !busy) {
    const reach = moved
      ? new Map([[E.key(sel.x, sel.y), { cost: 0, steps: [] }]])
      : movementField(s, sel);
    const healing =
      aim === "heal" || (!aim && E.activeWeapon(sel).category === "healing");
    const cells = healing
      ? E.healingCells(sel, reach.keys(), new Set([...visible, ...explored]))
      : attackField(sel, reach);
    for (const k of cells) {
      if (visible.has(k) || (!moved && reach.has(k))) continue;
      const c = E.map[k];
      ctx.strokeStyle = healing ? "#64c38a44" : "#df6b6644";
      ctx.lineWidth = 0.6;
      ctx.strokeRect(c.x * 32 + 2, c.y * 32 + 2, 28, 28);
    }
  }
  if (
    !s.forestChapter &&
    (!fogEnabled || visible.has(E.key(E.village.entry.x, E.village.entry.y)))
  ) {
    const x = E.village.entry.x * 32,
      y = E.village.entry.y * 32;
    ctx.strokeStyle = "#dec48c";
    ctx.lineWidth = 1.1;
    ctx.strokeRect(x + 3, y + 3, 26, 26);
    ctx.fillStyle = "#ead5a2";
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 28);
    ctx.lineTo(x + 16, y + 24);
    ctx.lineTo(x + 20, y + 28);
    ctx.fill();
  }
  if (
    tacticalAction &&
    ["heal", "bandage"].includes(tacticalAction.animation) &&
    tacticalAction.target &&
    (!fogEnabled ||
      visible.has(E.key(tacticalAction.target.x, tacticalAction.target.y)))
  ) {
    const target = tacticalAction.target;
    if (tacticalAction.animation === "heal")
      drawHealing(
        ctx,
        (time - tacticalAction.start) * speed,
        (target.x + 0.5) * 32,
        (target.y + 1) * 32,
        60,
      );
    if (tacticalAction.restored) {
      const p = Math.max(
          0,
          Math.min(1, ((time - tacticalAction.start) * speed) / 900),
        ),
        v = target.before + (target.hp - target.before) * (p * p * (3 - 2 * p));
      ctx.fillStyle = "#203324";
      ctx.fillRect(target.x * 32 - 5, target.y * 32 - 6, 42, 4);
      ctx.fillStyle = "#a8dda0";
      ctx.fillRect(
        target.x * 32 - 5,
        target.y * 32 - 6,
        (42 * v) / target.maxHp,
        4,
      );
      ctx.font = "6px Manrope";
      ctx.textAlign = "center";
      ctx.fillText(
        `${Math.round(v)}/${target.maxHp}`,
        target.x * 32 + 16,
        target.y * 32 - 8,
      );
      ctx.fillStyle = "#b6f4bd";
      ctx.font = "bold 12px Manrope";
      ctx.textAlign = "center";
      ctx.fillText(
        `+${tacticalAction.restored} PV`,
        (target.x + 0.5) * 32,
        target.y * 32 - 12,
      );
    }
  }
  if (hover !== null && (!fogEnabled || visible.has(hover))) {
    const c = E.map[hover];
    ctx.strokeStyle = "#f0ead190";
    ctx.lineWidth = 1;
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = "#ecddac66";
    for (const [dx, dy, sx, sy] of [
      [1, 1, 1, 1],
      [31, 1, -1, 1],
      [1, 31, 1, -1],
      [31, 31, -1, -1],
    ]) {
      const x = c.x * 32 + dx,
        y = c.y * 32 + dy;
      ctx.beginPath();
      ctx.moveTo(x + sx * 4, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + sy * 4);
      ctx.stroke();
    }
  }
  ctx.restore();
}
let lastMapFrame = 0;
function animation(time: number) {
  requestAnimationFrame(animation);
  if (
    screen === "battle" &&
    time - lastMapFrame >= 1000 / (moveAnim || remoteMove ? 30 : 15)
  ) {
    lastMapFrame = time;
    const a = document.querySelector<HTMLCanvasElement>("#map"),
      b = document.querySelector<HTMLCanvasElement>("#map2");
    if (a) {
      renderMap(a, state!.active, time);
      positionContextMenu();
    }
    if (b) renderMap(b, (3 - state!.active) as 1 | 2, time);
  }
  if (screen === "chapter" && network.canPlay) chapterDirector?.tick(time);
  if (screen === "chapter-wait") {
    const view = E.sessionView(),
      canvas = document.querySelector<HTMLCanvasElement>("#waiting-map");
    if (view.mode === "coop" && canvas) renderMap(canvas, view.owner, time);
  }
  if (combatAnim) {
    if (!network.active || network.connected) {
      if (combatAnim.pausedAt !== undefined) {
        combatAnim.start += time - combatAnim.pausedAt;
        combatAnim.pausedAt = undefined;
      }
      renderCombat(time);
    } else combatAnim.pausedAt ??= time;
  }
  gameAudio.setScene(
    combatAnim ||
      screen === "battle" ||
      document.querySelector(".remote-combat, .story-ambush-duel:not([hidden])")
      ? "battle"
      : screen === "journey"
        ? "explore-ambient"
        : screen === "developer" && !!app.querySelector(".journey-preview")
          ? "explore"
          : [
                "config",
                "online-lobby",
                "online-wait",
                "online-party-wait",
                "departure",
              ].includes(screen)
            ? "mystery"
            : [
                  "chapter",
                  "departure",
                  "chapter-wait",
                  "online-party-wait",
                ].includes(screen)
              ? isTenseDialogue(
                  state?.chapter1?.pending?.id,
                  state?.campBattle?.dialogue,
                )
                ? "tension"
                : "story"
              : "title",
  );
}
requestAnimationFrame(animation);
async function animateMove(u: Unit, x: number, y: number) {
  const s = state!,
    plan = E.path(s, u, x, y, false, true);
  if (!plan || plan.cost > E.effectiveMove(u)) return false;
  const p = E.movementPrefix(s, u, plan);
  busy = true;
  // The move clip can live on a different sheet from idle (notably lancers).
  // Decode it before starting the clock, including for AI-controlled enemies.
  await warmSprites([{ ...u, fortified: false }], s.teamColors, [
    "idle",
    "move",
  ]);
  if (state !== s) return false;
  moveAnim = {
    id: u.id,
    steps: p.steps,
    start: performance.now(),
    duration: Math.max(160, (p.steps.length * 130) / speed),
  };
  if (
    network.active &&
    s.merged &&
    u.owner === network.owner &&
    p.steps.length > 1 &&
    p.steps.every((step) =>
      s.players[network.host ? 1 : 0].visible.includes(step),
    )
  ) {
    network.presentation({
      type: "move",
      unit: u.id,
      steps: p.steps,
      duration: moveAnim.duration,
    });
  }
  if (screen === "battle") battleUI();
  gameAudio.footsteps(u);
  const stepsSound = setInterval(
    () => gameAudio.footsteps(u),
    Math.max(180, 260 / speed),
  );
  try {
    await new Promise((r) => setTimeout(r, moveAnim!.duration));
  } finally {
    clearInterval(stepsSound);
  }
  while (state === s && network.active && !network.connected)
    await new Promise((resolve) => setTimeout(resolve, 250));
  if (state !== s) return false;
  E.move(s, u, p.destination.x, p.destination.y);
  u.movedDistance = p.steps.length - 1;
  if (p.interrupted) {
    origin = null;
    s.committedMove = u.id;
    toast(
      "Progression interrompue : le passage découvert ne permet pas de continuer.",
    );
  }
  moveAnim = null;
  busy = false;
  return true;
}
async function clickCell(x: number, y: number) {
  if (
    !state ||
    (network.active && !network.canPlay) ||
    busy ||
    pendingReward ||
    state.scene ||
    !E.controlsOwner(state.active) ||
    E.leadershipVacancies(state).length
  )
    return;
  const s = state,
    u = E.current(s),
    target = E.at(s, x, y);

  if (
    s.mapId === "castle" &&
    !aim &&
    u?.owner === s.active &&
    !u.campAlly &&
    E.cell(x, y)?.interactive?.startsWith("door:") &&
    !E.cell(x, y)?.walk
  ) {
    const modal = document.createElement("div");
    modal.className = "modal-back";
    modal.innerHTML = `<section class="modal"><h2>Porte fermée</h2><p>Une unité adjacente peut forcer le passage en dépensant son activation.</p><button class="primary" data-castle-break>Forcer la porte</button>${button("Annuler", "close-modal")}</section>`;
    app.append(modal);
    modal
      .querySelector("[data-castle-break]")!
      .addEventListener("click", () => {
        if (state !== s || !network.canPlay || busy || E.current(s) !== u)
          return;
        if (!breakCastleDoor(s, u, x, y)) {
          toast("Approchez-vous de la porte pour la forcer.");
          return;
        }
        modal.remove();
        finishTurn();
      });
    return;
  }

  if (u && u.owner === s.active && aim) {
    try {
      if (aim === "buff" && target) {
        const sprite = structuredClone(u);
        E.improveAlly(s, u, target);
        aim = null;
        await playTacticalAction(sprite, "buff");
        finishTurn();
        return;
      }
      if (aim === "heal" && target) {
        const sprite = structuredClone(u);
        const oldTargetHp = target.hp;
        const restored = E.healTarget(s, u, target);
        aim = null;
        await playTacticalAction(sprite, "heal", target, restored, oldTargetHp);
        const amount =
          sprite.level < E.unitClass(u).maxLevel ? E.tuning.healingXp : 0;
        const healResult: Battle = {
          strikes: [],
          xp: [
            {
              id: u.id,
              amount,
              before: sprite.xp,
              level: u.level > sprite.level,
            },
          ],
          levelGains:
            u.level > sprite.level ? { [u.id]: u.lastLevelGains ?? {} } : {},
        };
        await rewards(
          healResult,
          new Map([
            [
              u.id,
              {
                hp: sprite.hp,
                xp: sprite.xp,
                level: sprite.level,
                stats: statSnapshot(sprite),
              },
            ],
          ]),
          { restored, target: target.name },
        );
        finishTurn();
        return;
      }
      if (aim === "summon") {
        const sprite = structuredClone(u);
        const summoned = E.summon(s, u, x, y);
        aim = null;
        await playTacticalAction(sprite, "summon", summoned);
        finishTurn();
        return;
      }
      if (aim === "area" && E.canCastAreaAt(s, u, { x, y })) {
        const m = document.createElement("div");
        m.className = "modal-back";
        m.innerHTML = `<section class="modal forecast"><h2>Attaque de zone</h2><p>Zone de ${E.tuning.area.radius} case autour de la cible. Les alliés sont épargnés.</p>${button("Engager le combat", `confirm-area-${x}-${y}`, "primary")}${button("Annuler", "close-modal")}</section>`;
        app.append(m);
        return;
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "Action impossible");
      return;
    }
    return;
  }
  if (target && E.seen(s, s.active, target)) {
    if (
      selected === u?.id &&
      u.owner === s.active &&
      !u.campAlly &&
      target.owner === 0 &&
      E.canAttack(u, target)
    ) {
      preview(u, target);
      return;
    }
    if (
      target.id === u?.id &&
      selected === u.id &&
      u.owner === s.active &&
      !u.campAlly &&
      !cardOpen &&
      !moved
    ) {
      origin = {
        x: u.x,
        y: u.y,
        fortified: u.fortified,
        movedDistance: u.movedDistance,
      };
      moved = true;
      battleUI();
      return;
    }
    selected = target.id;
    aim = null;
    cardOpen = cardOpen || !(target.id === u?.id && u.owner === s.active);
    battleUI();
    return;
  }
  if (selected === u?.id && u?.owner === s.active && !u.campAlly) {
    const p = E.path(s, u, x, y, false, true);
    if (
      !moved &&
      s.committedMove !== u.id &&
      p &&
      p.cost <= E.effectiveMove(u)
    ) {
      origin = {
        x: u.x,
        y: u.y,
        fortified: u.fortified,
        movedDistance: u.movedDistance,
      };
      await animateMove(u, x, y);
      moved = true;
      if (E.encounter(s)) {
        origin = null;
        s.committedMove = u.id;
        selected = u.id;
        cinematic();
      } else battleUI();
    } else toast("Cette case n’est pas accessible pendant cette activation.");
  }
}
function cancel() {
  if (
    busy ||
    pendingReward ||
    state?.campBattle?.visit ||
    document.querySelector("[data-camp-loot]")
  )
    return;
  targetingAttack = false;
  if (state && previousHealWeapon) {
    const u = E.current(state);
    if (u && u.owner === state.active) {
      u.activeWeaponId = previousHealWeapon;
      E.syncWeapon(u);
    }
  }
  previousHealWeapon = undefined;
  aim = null;
  if (origin && state && state.committedMove !== E.current(state)?.id) {
    const u = E.current(state)!;
    Object.assign(u, origin);
    E.visibility(state);
  }
  origin = null;
  moved = !!state && state.committedMove === E.current(state)?.id;
  selected = state
    ? E.current(state)?.owner === state.active
      ? E.current(state)!.id
      : null
    : null;
  document.querySelector(".modal-back")?.remove();
  if (state?.phase === "battle") battleUI();
}
function showCampLoot() {
  const s = state!,
    queue = E.salvageQueue(s);
  for (let i = queue.length - 1; i >= 0; i--)
    if (!s.units.some((u) => u.id === queue[i].actor && u.hp > 0))
      queue.splice(i, 1);
  const salvage = !s.campBattle?.visit,
    pending = s.campBattle?.visit ?? queue[0];
  if (!pending) {
    battleUI();
    return;
  }
  if (!pending.items.length) {
    E.confirmCampLoot(s, [], salvage);
    finishTurn();
    return;
  }
  screen = "battle";
  const u = s.units.find((u) => u.id === pending.actor)!;
  document.querySelector("[data-camp-loot]")?.remove();
  showLootSelection(app, s, u, pending.items, salvage, () => finishTurn());
}
function showCampBag() {
  const s = state!,
    u = E.current(s);
  if (!u || u.owner === 0) return;
  const modal = document.createElement("div");
  modal.className = "modal-back";
  modal.innerHTML = `<section class="modal" role="dialog" aria-label="Sac"><h2>${esc(u.name)} · ${E.campInventory(u).length}/${E.INVENTORY_CAPACITY}</h2>${E.campInventory(
    u,
  )
    .map(
      (item) =>
        `<p>${inventoryIcon(item.id)} ${esc(item.id === "torch" ? "Torche · vision +2 une fois équipée" : item.id === "bandages" ? "Bandages" : E.isGearId(item.id) ? E.gearName(item, u) : item.id)}</p>`,
    )
    .join(
      "",
    )}${u.campTorch ? "<button data-torch>" + (u.campTorchEquipped ? "Ranger la torche" : "Équiper la torche") + "</button>" : ""}<button data-bag-close>Fermer</button></section>`;
  app.append(modal);
  modal.querySelector<HTMLButtonElement>("[data-bag-close]")!.onclick = () =>
    modal.remove();
  const torch = modal.querySelector<HTMLButtonElement>("[data-torch]");
  if (torch)
    torch.onclick = () => {
      E.equipCampTorch(s, u);
      E.visibility(s);
      modal.remove();
      showCampBag();
    };
}
function finishTurn() {
  if (!state || busy) return;
  if (E.campDownedEncounter(state)) {
    state.encounterContinuation = { actorId: E.current(state)?.id ?? "" };
    battleUI();
    return;
  }
  const queue = E.salvageQueue(state);
  for (let i = queue.length - 1; i >= 0; i--)
    if (!state.units.some((u) => u.id === queue[i].actor && u.hp > 0))
      queue.splice(i, 1);
  if (queue.length) {
    showCampLoot();
    return;
  }
  aim = null;
  targetingAttack = false;
  previousHealWeapon = undefined;
  origin = null;
  moved = false;
  selected = null;
  E.advance(state);
  battleUI();
}
function preview(a: Unit, b: Unit) {
  if (a.campAlly || !E.controlsOwner(a.owner) || a.owner !== state?.active)
    return;
  const p = E.forecast(a, b, state!),
    q = E.forecast(b, a, state!, { counter: true });
  const modal = document.createElement("div");
  modal.className = "modal-back";
  modal.className = "modal-back forecast-back";
  const color = (u: Unit) =>
    E.teamPalette[E.colorForUnit(state!.teamColors, u)].rgb.join(",");
  const value = (v: string | number, double = 1) =>
    `<b><span class="forecast-number">${v}${double > 1 ? `<small class="forecast-double">×${double}</small>` : ""}</span></b>`;
  const weapon = (u: Unit, advantage: number) =>
    `<span class="fe-weapon">${esc(E.weaponName(u))}${weaponAdvantageMarkup(advantage)}</span>`;
  modal.innerHTML = `<section class="modal forecast compact-forecast fe-forecast" aria-label="Prévision de combat" style="--forecast-left:${color(a)};--forecast-right:${color(b)}"><div class="fe-names"><header><strong>${esc(a.name)}</strong>${weapon(a, p.advantage)}</header><header><strong>${esc(b.name)}</strong>${weapon(b, q.advantage)}</header></div><div class="fe-stat-grid">${value(`${a.hp}/${a.maxHp}`)}<span>PV</span>${value(`${b.hp}/${b.maxHp}`)}${value(p.damage, p.strikes)}<span title="Dégâts">Dég.</span>${value(p.counter ? q.damage : "—", p.counter ? q.strikes : 1)}${value(`${p.hit}%`)}<span title="Précision">Préc.</span>${value(p.counter ? `${q.hit}%` : "—")}${value(`${p.crit}%`)}<span title="Critique">Crit.</span>${value(p.counter ? `${q.crit}%` : "—")}</div><div class="modal-actions">${button("Annuler", "close-modal")}${button("Attaquer", "confirm-attack-" + b.id, "primary")}</div></section>`;
  app.append(modal);
}
function gameCombatHud(left: Unit, right: Unit, battle: Battle) {
  const panels = [left, right].map((u, i) => {
    const target = i === 0 ? right : left,
      actual = battle.strikes.find((t) => t.attacker === u.id)?.forecast,
      p = actual ?? E.forecast(u, target, state!, { counter: i === 1 }),
      ready = !!actual || E.canAttack(u, target);
    return {
      id: u.id,
      name: u.name,
      weapon: E.weaponName(u),
      advantage: E.triangle(u, target),
      hp: u.hp,
      maxHp: u.maxHp,
      hit: ready ? p.hit : null,
      damage: ready ? p.damage : null,
      crit: ready ? p.crit : null,
      color: E.teamPalette[E.colorForUnit(state?.teamColors, u)].rgb,
    };
  });
  return combatHud([panels[0], panels[1]]);
}
async function fight(a: Unit, b: Unit, area?: { x: number; y: number }) {
  if (busy) return;
  busy = true;
  origin = null;
  moved = false;
  const beforeUnits = new Map(
    state!.units.map((u) => [
      u.id,
      { hp: u.hp, xp: u.xp, level: u.level, stats: statSnapshot(u) },
    ]),
  );
  const result = area
    ? E.resolveArea(state!, a, area)
    : E.resolve(state!, a, b);
  const participants = [
    a,
    b,
    ...state!.units.filter(
      (u) =>
        u.id !== a.id &&
        u.id !== b.id &&
        result.strikes.some((t) => t.attacker === u.id || t.defender === u.id),
    ),
  ];
  if (
    network.active &&
    participants.every((u) => E.seen(state!, network.host ? 2 : 1, u))
  )
    network.presentation({
      type: "combat",
      participants: structuredClone(participants),
      result,
      backdrop: battleArtIndex(a),
      speed,
      colors: state!.teamColors,
    });
  if (
    !E.seen(state!, state!.active, a) ||
    !E.seen(state!, state!.active, b) ||
    result.strikes.some((t) =>
      [t.attacker, t.defender].some((id) => {
        const u = state!.units.find((u) => u.id === id);
        return !u || !E.seen(state!, state!.active, u);
      }),
    )
  ) {
    for (const strike of result.strikes) E.applyStrike(state!, strike);
    E.applyXp(state!, result);
    E.visibility(state!);
    // Even an unseen attacker can award XP to the allied unit that defended.
    if (result.xp.length)
      await rewards(
        result,
        beforeUnits,
        undefined,
        a.owner === 0 ? b.owner : a.owner,
      );
    busy = false;
    finishTurn();
    return;
  }
  initiativeCleanup?.();
  initiativeCleanup = undefined;
  const scene = new CombatSceneV2(
    participants,
    result.strikes,
    state!.teamColors,
  );
  const backdropIndex = battleArtIndex(a);
  await Promise.all([scene.prepare(), preloadBattleArt(backdropIndex)]);
  scene.groundedStage = true;
  screen = "combat";
  document.querySelector(".toast")?.remove();
  await new Promise<void>((r) =>
    requestAnimationFrame(() => requestAnimationFrame(() => r())),
  );
  const tactical =
    document.querySelector<HTMLCanvasElement>("#map, #story-map");
  const tacticalBackground = tactical?.toDataURL() ?? "";
  app.innerHTML = `<main class="combat-screen"><div class="combat-tactical-background" aria-hidden="true"></div><section class="duel-stage game-duel" style="--battle-art:url('${assetBase}assets/battle-${backdropIndex}.png')"><div class="combat-hud">${gameCombatHud(a, b, result)}</div><canvas id="combat" width="960" height="600"></canvas><div id="combat-result" aria-live="polite"></div></section></main>`;
  if (tacticalBackground)
    app.querySelector<HTMLElement>(
      ".combat-tactical-background",
    )!.style.backgroundImage = `url("${tacticalBackground}")`;

  await new Promise<void>((done) => {
    combatAnim = {
      battle: result,
      scene,
      start: performance.now() + 350 / speed,
      done,
    };
  });
  E.applyXp(state!, result);
  E.visibility(state!);
  // The entire cinematic (including the final HP tween) has ended.
  selected = null;
  aim = null;
  targetingAttack = false;
  cardOpen = false;
  battleUI();
  await rewards(
    result,
    beforeUnits,
    undefined,
    a.owner === 0 ? b.owner : a.owner,
  );
  busy = false;
  E.log(state!, `${a.name} affronte ${b.name}.`);
  finishTurn();
}
function gainText(gains?: Record<string, number>) {
  const labels: Record<string, string> = {
    maxHp: "PV",
    strength: "Force / Puissance",
    defense: "Défense",
    agility: "Agilité",
    initiative: "Initiative",
    parryPoints: "Parade",
  };
  return Object.entries(gains ?? {})
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `${labels[k] ?? k} +${v}`)
    .join(" · ");
}
async function rewards(
  result: Battle,
  before = new Map<
    string,
    { hp: number; xp: number; level: number; stats?: StatSnapshot }
  >(),
  healing?: { restored: number; target: string },
  actingOwner = state!.active as number,
): Promise<void> {
  result = {
    ...result,
    xp: result.xp.filter((e) => {
      const u = state!.units.find((u) => u.id === e.id);
      return !!u && !u.campAlly && E.rewardVisible(state!, u, actingOwner);
    }),
  };
  if (!E.controlsOwner(actingOwner) || actingOwner !== state!.active) return;
  if (!result.xp.length && !healing) return;

  const levels = result.xp.filter((e) => {
    const u = state!.units.find((u) => u.id === e.id)!;
    return (before.get(u.id)?.level ?? u.level - (e.level ? 1 : 0)) < u.level;
  });
  const show = (
    html: string,
    label: string,
    animate = false,
    levelAnimation = false,
  ) =>
    new Promise<void>((done) => {
      pendingReward = done;
      const modal = document.createElement("div");
      modal.className =
        "modal-back rewards" +
        (levels.length
          ? levelAnimation
            ? " level-reward-side"
            : " xp-reward-pending"
          : "");
      modal.innerHTML = `<section class="modal compact-rewards v5-wood ${healing ? "healing-reward" : ""}" aria-label="${label}">${html}${animate && levels.length ? "" : button("Continuer", "close-reward", "primary", animate || levelAnimation)}</section>`;
      app.append(modal);
      if (levelAnimation)
        void animateLevelGains(modal, () =>
          gameAudio.play("stat-gain", 0.4),
        ).then(() => {
          const b = modal.querySelector<HTMLButtonElement>("button");
          if (b) b.disabled = false;
        });
      if (animate)
        Promise.all(
          result.xp.map((e) => {
            const u = state!.units.find((u) => u.id === e.id)!;
            if (e === result.xp[0]) gameAudio.play("xp-fill", 0.22);
            return animateExperience(
              modal.querySelector<HTMLElement>(`[data-reward-id="${u.id}"]`)!,
              {
                before: e.before,
                after: u.xp,
                levelBefore:
                  before.get(u.id)?.level ?? u.level - (e.level ? 1 : 0),
                levelAfter: u.level,
              },
            );
          }),
        ).then(() => {
          if (levels.length) {
            modal.classList.replace("xp-reward-pending", "xp-reward-side");
            pendingReward = null;
            done();
            return;
          }
          const b = modal.querySelector<HTMLButtonElement>("button");
          if (b) b.disabled = false;
        });
    });
  await show(
    `<h2>${healing ? "Soins" : "Expérience gagnée"}</h2>${healing ? `<p class="restored-hp">${esc(healing.target)} · +${healing.restored} PV</p>` : ""}${result.xp
      .map((e) => {
        const u = state!.units.find((u) => u.id === e.id)!,
          level = before.get(u.id)?.level ?? u.level - (e.level ? 1 : 0);
        return `<div class="reward-unit" data-reward-id="${u.id}"><strong>${esc(u.name)} <span>+${e.amount} EXP</span></strong><div class="bar xp"><i style="width:${e.before}%"></i></div><small><span data-xp-value>${e.before} / 100 EXP</span> · <span data-xp-level>Niveau ${level}</span></small></div>`;
      })
      .join("")}`,
    healing ? "Résultats du soin" : "Résultats de l’affrontement",
    true,
  );
  if (levels.length)
    await show(
      `<h2>Niveau supérieur</h2>${levels
        .map((e) => {
          const u = state!.units.find((u) => u.id === e.id)!;
          return `<div class="level-gains"><strong>${esc(u.name)} · Niveau ${u.level}</strong><p>${gainText(result.levelGains?.[u.id]).replace("Force / Puissance", E.powerLabel(u)) || "Aucun gain de caractéristique."}</p>${levelRows(u, before.get(u.id)?.stats, result.levelGains?.[u.id])}</div>`;
        })
        .join("")}`,
      "Gains de niveau",
      false,
      true,
    );
}

function renderCombat(time: number) {
  const anim = combatAnim!,
    canvas = document.querySelector<HTMLCanvasElement>("#combat");
  if (!canvas) return;
  const bounds = canvas.getBoundingClientRect();
  const targetWidth = Math.max(
    960,
    Math.round((600 * bounds.width) / Math.max(1, bounds.height)),
  );
  if (canvas.width !== targetWidth) canvas.width = targetWidth;
  anim.scene.presentationWidth = targetWidth;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  anim.scene.draw(
    ctx,
    Math.max(0, (time - anim.start) * speed),
    (index) => {
      const strike = anim.battle.strikes[index];
      const oldHp = state!.units.find((u) => u.id === strike.defender)!.hp;
      E.applyStrike(state!, strike);
      gameAudio.impact(
        state!.units.find((u) => u.id === strike.attacker),
        strike,
      );
      const attacker = state!.units.find((u) => u.id === strike.attacker)!,
        defender = state!.units.find((u) => u.id === strike.defender)!;
      const side =
        anim.scene.actors.find((a) => a.unit.id === attacker.id)?.side ?? 0;
      const left = side === 0 ? attacker : defender,
        right = side === 0 ? defender : attacker;
      const hud = document.querySelector(".combat-hud");
      if (hud) {
        if (
          !hud.querySelector(`#value-${CSS.escape(defender.id)}`) ||
          !hud.querySelector(`#value-${CSS.escape(attacker.id)}`)
        )
          hud.innerHTML = gameCombatHud(left, right, anim.battle);
        animateHp(hud, defender.id, oldHp, defender.hp, defender.maxHp, 650);
      }
      const r = document.querySelector("#combat-result");
      if (r)
        r.textContent = strike.hit
          ? strike.blocked
            ? "PARADE"
            : `${strike.critical ? "CRITIQUE · " : ""}−${strike.damage}`
          : "ESQUIVE";
    },
    () => {
      if (anim.scene.missing.size)
        console.info("Ressources de combat à compléter", [
          ...anim.scene.missing,
        ]);
      combatAnim = null;
      setTimeout(anim.done, 700);
    },
    (index) =>
      gameAudio.launch(
        anim.scene.actors.find(
          (a) => a.unit.id === anim.battle.strikes[index].attacker,
        )?.unit,
      ),
  );
}

async function enemyTurn() {
  if (
    !state ||
    busy ||
    state.scene ||
    state.unitReview?.finished ||
    (network.active && (!network.host || !network.canPlay))
  )
    return;
  const s = state,
    u = E.current(s);
  if (!u || !E.isAutomaticUnit(u)) return;
  busy = true;
  await new Promise((r) => setTimeout(r, 400 / speed));
  if (state !== s) return;
  busy = false;
  if (!network.canPlay) return;
  if (s.mapId === "castle" && !E.cell(u.x, u.y)?.walk) {
    finishTurn();
    return;
  }
  const plan = E.ai(s, u);
  if (u.x !== plan.x || u.y !== plan.y) await animateMove(u, plan.x, plan.y);
  if (network.active && !network.canPlay) {
    busy = true;
    while (state === s && network.active && !network.canPlay)
      await new Promise((resolve) => setTimeout(resolve, 250));
    if (state !== s) return;
    busy = false;
  }
  if (E.encounter(s)) {
    s.encounterContinuation = { actorId: u.id, targetId: plan.target };
    cinematic();
    return;
  }
  if (state !== s) return;
  busy = true;
  await new Promise((r) =>
    setTimeout(r, 450 / Math.max(1, Math.min(speed, 2))),
  );
  if (state !== s) return;
  while (state === s && network.active && !network.canPlay)
    await new Promise((resolve) => setTimeout(resolve, 250));
  if (state !== s) return;
  busy = false;
  const target = s.units.find((t) => t.id === plan.target);
  if (target && E.canAttack(u, target)) await fight(u, target);
  else finishTurn();
}
function loadCampaign(loaded: Campaign) {
  chapterDirector?.dispose();
  chapterDirector = undefined;
  prologueToken++;
  state = loaded;
  E.upgradeCampaignEquipment(state);
  E.beginTrophyJournal(state, E.legacyTrophyRunId(state));
  configureReviewFog(!!loaded.unitReview);
  if (loaded.unitReview) observer = false;
  selected = null;
  aim = null;
  origin = null;
  busy = false;
  moved = state.committedMove === E.current(state)?.id;
  if (state.phase === "summary" || state.phase === "camp") summary();
  else battleUI();
}
function save() {
  if (!state || busy || origin) {
    toast("Terminez ou annulez l’action avant de sauvegarder.");
    return;
  }
  openSaveManager(state, loadCampaign);
}
function resume() {
  openSaveManager(null, loadCampaign);
}
let castleTravelLoading = false;
let castleTravelFinished = false;
function chapterThreeReady() {
  const stage = state?.chapter3?.stage;
  if (!stage || !network.canPlay) {
    toast("En attente de votre partenaire.");
    if (state?.chapter3?.stage === "journey") summary();
    return;
  }
  if (network.active) network.story({ kind: "chapter3", stage });
  else if (advanceChapterThree(state!, stage)) {
    if (state!.phase === "battle") {
      E.visibility(state!);
      battleUI();
    } else summary();
  }
}
function chapterThreeView(s: Campaign) {
  const progress = s.chapter3!;
  const waiting = network.active && progress.ready.includes(network.owner);
  if (progress.stage === "journey" && !waiting && !castleTravelFinished) {
    screen = "journey";
    if (castleTravelLoading) return;
    castleTravelLoading = true;
    app.innerHTML =
      '<main class="summary-screen"><section><p role="status">Préparation du voyage…</p></section></main>';
    void showCampaignJourney(
      app,
      "c3-arrival",
      () => {
        castleTravelLoading = false;
        castleTravelFinished = true;
        chapterThreeReady();
      },
      () => state?.chapter3?.stage === "journey",
    ).catch(() => {
      castleTravelLoading = false;
      if (state?.chapter3?.stage === "journey")
        app.innerHTML = `<main class="summary-screen"><section><p role="alert">La carte du voyage n’a pas pu être chargée.</p>${button("Réessayer", "castle-retry")}${button("Retour au menu principal", "title")}</section></main>`;
    });
    return;
  }
  if (progress.stage !== "journey") castleTravelFinished = false;
  app.innerHTML = chapterThreeMarkup(s, waiting, checkpointWriteFailed);
}
function summary() {
  if (state) {
    E.upgradeCampaignEquipment(state);
    syncTrophies(state);
  }
  initiativeCleanup?.();
  initiativeCleanup = undefined;
  screen = "summary";
  const s = state!;
  s.phase = "summary";
  if (!network.active || network.host) {
    upgradeAlliancePostlude(s);
    beginAlliancePostlude(s);
  }
  if (!network.active || network.host) startChapterThree(s);
  checkpointCampaign();
  if (s.chapter3 && s.chapter3.stage !== "battle") {
    developerCleanup?.();
    developerCleanup = null;
    chapterThreeView(s);
    return;
  }
  if (s.alliancePostlude && s.alliancePostlude.stage !== "complete") {
    developerCleanup?.();
    developerCleanup = renderAlliancePostlude(
      app,
      s,
      network.active ? network.owner : undefined,
      (owner, intent) => {
        const p = state!.alliancePostlude!;
        if (network.active)
          network.story({ kind: "postlude", revision: p.revision, intent });
        else if (applyPostludeIntent(state!, owner, p.revision, intent))
          summary();
      },
      save,
    );
    return;
  }
  developerCleanup?.();
  developerCleanup = null;
  app.innerHTML = `<main class="summary-screen"><header class="brand">${mark}<span>LES TERRES ÉGARÉES<small>PROTOTYPE · BILAN TACTIQUE</small></span></header><section><h1>${s.chapter2 ? "Chapitre II — Un ennemi commun" : s.forestChapter?.stage === "complete" ? "Chapitre 1 — Pour ne pas oublier" : s.chapter1?.complete ? "Prologue — Les Terres Égarées" : "Fin du test tactique"}</h1><p>${s.campBattle ? (s.campBattle.prison === "freed" ? "Le camp est sécurisé. Votre alliance se dirige vers le château indiqué par Rodéric, qui poursuit de son côté le rassemblement de sa résistance." : "Le camp est sécurisé, mais la prison a brûlé. Les prisonniers sont perdus.") : s.chapter2 ? "Le groupe a quitté la grotte avec ses alliés Écorcheurs. Ensemble, ils prennent la route du camp du Royaume. À suivre. Votre progression est conservée." : s.forestChapter?.stage === "complete" ? "Les recherches de la sorcière sont à l’abri. Les survivants ont récupéré leurs PV et se préparent à rencontrer les Écorcheurs. À suivre au chapitre 2." : s.chapter1?.complete ? "Les expéditions suivent la sorcière vers un autre lieu. Leur alliance reste fragile ; leur objectif est commun : comprendre les tempêtes rouges et trouver le chemin du retour. La route vers sa cachette forestière est ouverte." : "Les unités et leur progression sont conservées. Enregistrez ce bilan ou retournez au menu."}</p><div class="summary-units">${s.units
    .filter((u) => u.owner !== 0 && !u.summonedBy)
    .map(
      (u) =>
        `<article>${portrait(u)}<h2>${esc(u.name)}</h2><p>${E.className(u)} · Nv. ${u.level}</span><small>${esc(unitVisualNote(u))}</small><span> · ${u.hp} / ${u.maxHp} PV</p>${promotionMarkup(u)}</article>`,
    )
    .join(
      "",
    )}</div>${s.forestChapter?.stage === "complete" && !s.chapter2 ? button("Poursuivre · Chapitre II", "continue-chapter-two", "primary") : ""}${s.chapter1?.complete && !s.forestChapter ? button("Poursuivre · Chapitre 1", "continue-chapter-one", "primary") : ""}${s.developmentTest ? button("Recommencer la rencontre (test)", "restart-chapter-one") : ""}${s.chapter2?.stage === "awaiting-battle" && !s.campBattle ? button("Commencer la bataille du chapitre 2", "camp-battle-start", "primary") : ""}${button("Armée et réserve", "army")}${button("Sauvegarder", "save", "primary")}${button("Menu principal", "title")}</section></main>`;
}
function playerKnowledge() {
  const s = state!,
    d = E.discoveries(s);
  return `<div class="knowledge"><h3>Connaissances découvertes</h3><p>Classes : ${
    d.classes
      .map((id) => E.classes[id]?.name)
      .filter(Boolean)
      .join(" · ") || "Aucune"
  }</p><p>Faiblesses observées : ${
    (d.weaknesses ?? [])
      .map((value) => {
        const [weapon, id] = value.split(":");
        return `${E.classes[id]?.name ?? id} face à ${E.categoryNames[weapon as keyof typeof E.categoryNames]}`;
      })
      .join(" · ") || "Aucune"
  }</p><p>Capacités connues : ${d.skills.map((id) => E.skillNames[id]).join(" · ") || "Aucune capacité particulière observée"}</p>${E.weaponTriangles
    .map((r) =>
      r
        .map((cat, i) => [cat, r[(i + 1) % r.length]])
        .filter((pair) => pair.every((cat) => d.weapons.includes(cat)))
        .map(
          (pair) =>
            `<p>${pair.map((cat) => E.categoryNames[cat]).join(" > ")}</p>`,
        )
        .join(""),
    )
    .join("")}</div>`;
}
function defeat() {
  initiativeCleanup?.();
  initiativeCleanup = undefined;
  screen = "defeat";
  app.innerHTML = `<main class="defeat"><span class="eyebrow">LA BRUME A REPRIS SES DROITS</span><h1>Le dernier feu<br>s’est éteint.</h1><p>Une expédition a été anéantie. La partie est terminée.</p>${button("Reprendre la sauvegarde", "continue", "primary")}${button("Nouvelle aventure", "new")}</main>`;
}
let lastSoloCheckpoint = "";
let autoSaveWarning = false;
let checkpointWriteFailed = false;
function saveCheckpoint(campaign: Campaign, scope: string, revision = 0) {
  if (
    campaign.unitReview ||
    campaign.developmentTest ||
    campaign.phase === "intro" ||
    campaign.phase === "defeat" ||
    (campaign.scene && !campaign.scene.startsWith("chapter1:"))
  )
    return;
  try {
    storeAutomaticSave(campaign, scope, revision);
    checkpointWriteFailed = false;
  } catch {
    checkpointWriteFailed = true;
    if (!autoSaveWarning) {
      autoSaveWarning = true;
      toast("Sauvegarde automatique impossible dans ce navigateur.");
    }
  }
}
function checkpointCampaign() {
  if (!state || !stableCampaign()) return;
  if (network.active) {
    network.flush();
    return;
  }
  const fingerprint = campaignFingerprint(state);
  if (fingerprint === lastSoloCheckpoint) return;
  lastSoloCheckpoint = fingerprint;
  saveCheckpoint(state, "solo");
}
function stableCampaign() {
  return (
    !origin &&
    !pendingReward &&
    !combatAnim &&
    (!busy ||
      (!!state?.scene?.startsWith("chapter1:") && !moveAnim && !tacticalAction))
  );
}
function coopSaveScope(code: string, owner: number) {
  return `coop:${code}:${owner}`;
}
function diagnosticReport() {
  if (!state) return;
  const scope = network.room
    ? coopSaveScope(network.room.code, network.owner)
    : "solo";
  const backup = automaticSaves().find((s) => s.scope === scope);
  exportDiagnostic({
    version: gameBuild,
    role: network.active ? (network.host ? "hôte" : "invité") : "solo",
    chapter: state.chapter2 ? 2 : state.forestChapter ? 1 : 0,
    battle: state.mapId ?? "prologue",
    scene: state.scene,
    round: state.common.round,
    activeUnit: E.current(state)?.id,
    synchronization: {
      revision: network.revision,
      pending: network.pending,
      connected: network.connected,
    },
    recentActions: state.players.map((player) => player.journal.slice(-20)),
    campaign: state,
    save: backup && {
      time: backup.time,
      revision: backup.revision,
      campaign: JSON.parse(backup.payload),
    },
  });
}
function pause() {
  const modal = document.createElement("div");
  if (!state || document.querySelector(".pause-menu")) return;
  modal.className = "modal-back pause-menu";
  modal.innerHTML = `<section class="modal"><span class="eyebrow">UNE HALTE DANS LA BRUME</span><h2>Votre aventure</h2><p>Version ${esc(gameBuild.slice(0, 7))}</p><div class="pause-actions">${button("Reprendre", "close-modal", "primary")}<div class="pause-map-controls"><span>Carte · Joueur ${state!.active}</span>${!state!.unitReview && E.canSwitchExpedition() ? [1, 2].map((p) => button(`Joueur ${p}`, `perspective-${p}`, state!.active === p ? "active" : "", busy)).join("") + button(observer ? "Vue simple" : "Deux expéditions côte à côte", "observer", "", busy) : ""}${state!.unitReview ? "" : !state!.campBattle ? button(fogEnabled ? "Retirer la brume (test)" : "Rétablir la brume", "toggle-fog", "", busy) : ""}${state!.developmentTest && state!.forestChapter ? button("Recommencer la rencontre (test)", "restart-chapter-one") : ""}${button("Recentrer la carte", "recenter")}${E.canFinishBattleForTest(state!) ? button("Terminer le combat (test)", "finish-battle-test", "", busy) : ""}</div>${button("Coopération · 2 joueurs", "coop-menu", "", busy || !!origin)}${button("Armée et réserve", "army")}${button("Sauvegarder", "save", "", busy || !!origin)}${button("Exporter un rapport de diagnostic", "diagnostic")}${network.active && !network.host ? button("Resynchroniser la partie", "resync", "", busy || !network.connected) : ""}${button("Options", "options")}${button("Trophées", "trophies")}${button("Couleurs des équipes", "team-colors")}${button("Menu principal", "title")}</div><section class="pause-commands"><h3>Commandes</h3><dl><dt>Échap</dt><dd>Ouvrir / fermer ce menu</dd><dt>D</dt><dd>Afficher / masquer les déplacements et attaques des ennemis visibles</dd><dt>Souris</dt><dd>Survoler un ennemi pour voir ses portées</dd><dt>Glisser</dt><dd>Déplacer la carte</dd><dt>Flèches</dt><dd>Déplacer la caméra</dd>${!state!.unitReview && E.canSwitchExpedition() ? "<dt>Tab</dt><dd>Changer d’expédition</dd>" : ""}</dl></section></section>`;
  app.append(modal);
}
app.addEventListener("click", async (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>("[data-action]");
  if (!el || el.hasAttribute("disabled")) return;
  const action = el.dataset.action!;
  traceDiagnostic(
    `Interface : ${action.replace(/-.*/, "")}`,
    network.active ? network.revision : undefined,
  );
  if (action === "castle-continue") {
    chapterThreeReady();
    return;
  }
  if (action === "castle-retry") {
    summary();
    return;
  }
  if (action === "diagnostic") {
    diagnosticReport();
    return;
  }
  if (action === "resync") {
    if (busy || pendingReward || !network.connected) return;
    if (origin) cancel();
    network.requestSync();
    toast("Demande de resynchronisation envoyée à l’hôte.");
    return;
  }
  if (action === "army") {
    armyMenu();
    return;
  }
  if (action === "editor-menu") {
    if (editorUnlocked) editorHome();
    else openEditorGate();
    return;
  }
  if (
    (editorActions.has(action) || action.startsWith("dev-")) &&
    !editorUnlocked
  ) {
    openEditorGate();
    return;
  }
  if (screen !== "battle" && screen !== "developer")
    gameAudio.play("menu-confirm", 0.35);
  if (action.startsWith("coop-")) {
    handleCoopAction(action);
    return;
  }
  if (
    network.active &&
    !network.canPlay &&
    /^(wait$|prepare-entry$|confirm-|skill-|gear-|equip-|quick-weapon-|heal$|promote-|continue-chapter|camp-battle-start|choose-leader-)/.test(
      action,
    )
  ) {
    toast("En attente de la synchronisation avec votre partenaire.");
    return;
  }
  if (
    network.active &&
    !network.host &&
    /^(continue-chapter|camp-battle-start)/.test(action)
  ) {
    toast("L’hôte poursuit vers le chapitre suivant.");
    return;
  }
  if (action === "trophies") {
    if (state) syncTrophies(state);
    openTrophies(app, trophyStore);
    return;
  }
  if (pendingReward && action !== "close-reward") return;
  if (action === "story-save") {
    if (state) openSaveManager(state, loadCampaign);
    return;
  }
  if (action === "future-terrain") {
    if (screen !== "editor") return;
    await menuLoad(el, async () => {
      const request = ++developerRequest;
      const { openFutureTerrain } = await import("./ui/future-terrain");
      if (request !== developerRequest) return;
      screen = "developer";
      developerCleanup = openFutureTerrain(app, () => {
        developerCleanup?.();
        developerCleanup = null;
        editorHome();
      });
    });
    return;
  }
  if (action === "kingdom-camp" || action === "camp-autotiling") {
    if (
      screen !== "editor" &&
      !(action === "kingdom-camp" && screen === "summary" && state?.chapter2)
    )
      return;
    await menuLoad(el, async () => {
      const fromSummary = screen === "summary";
      const request = ++developerRequest;
      const { openKingdomCamp } = await import("./ui/kingdom-camp");
      if (request !== developerRequest) return;
      screen = "developer";
      developerCleanup = openKingdomCamp(
        app,
        () => {
          developerCleanup?.();
          developerCleanup = null;
          if (fromSummary && state) summary();
          else editorHome();
        },
        action === "camp-autotiling",
      );
    });
    return;
  }
  if (action === "chapter-two-review") {
    if (screen !== "editor") return;
    if (app.querySelector("#chapter-two-review-title")) return;
    const modal = document.createElement("div");
    modal.className = "modal-back";
    modal.innerHTML = `<section class="modal" role="dialog" aria-modal="true" aria-labelledby="chapter-two-review-title"><h2 id="chapter-two-review-title">Tester chapitre 2</h2><p>Commencez après la victoire du chapitre 1 : dialogues de fin, puis chapitre 2 jusqu’au départ de la grotte.</p><p>Une équipe de test est créée. Vos sauvegardes restent intactes.</p>${button("Tempêtes rouges · avec Géraud", "chapter-two-review-storm", "primary")}${button("Vagabonds", "chapter-two-review-travelers")}${button("Annuler", "close-modal")}</section>`;
    app.append(modal);
    modal.querySelector<HTMLButtonElement>("button")?.focus();
    return;
  }
  if (
    action === "chapter-two-review-storm" ||
    action === "chapter-two-review-travelers"
  ) {
    if (screen !== "editor") return;
    await menuLoad(el, async () => {
      const request = ++developerRequest;
      const { createChapterTwoReview } =
        await import("./game/chapter-two-review");
      if (request !== developerRequest) return;
      E.setSessionView({ mode: "local" });
      try {
        const preview = createChapterTwoReview(
          action === "chapter-two-review-storm" ? "storm" : "travelers",
        );
        preview.teamColors = readTeamPreferences();
        chapterFrame = null;
        observer = false;
        cardOpen = false;
        targetingAttack = false;
        focusToken = "";
        loadCampaign(preview);
      } catch (error) {
        toast((error as Error).message);
      }
    });
    return;
  }
  if (action === "narrative-plan") {
    screen = "plan";
    openNarrativePlan(app, editorHome);
    return;
  }
  if (
    action === "dev-chapter-one" ||
    action === "restart-chapter-one" ||
    action === "resume-chapter-one"
  ) {
    if (!prototypeTools) return;
    chapterDirector?.dispose();
    chapterDirector = undefined;
    chapterFrame = null;
    initiativeCleanup?.();
    if (action === "resume-chapter-one")
      state = E.decode(localStorage.getItem("lte-chapter-one-test") || "");
    else if (action === "restart-chapter-one" && chapterTestStart)
      state = E.decode(chapterTestStart!);
    else state = E.prepareChapterOneTest(E.createCampaign(["north", "knight"]));
    E.activateMap(state.mapId ?? "prologue");
    busy = false;
    origin = null;
    moved = false;
    selected = null;
    aim = null;
    cardOpen = false;
    if (state.scene) cinematic();
    else battleUI();
    return;
  }
  if (action === "camp-load-retry") {
    if (state?.campBattle) void prepareCampDisplay(state);
    return;
  }
  if (action === "alliance-review") {
    if (network.active) {
      toast("Quittez le salon pour ouvrir cet essai indépendant.");
      return;
    }
    await menuLoad(el, async () => {
      const { createAllianceReview } = await import("./game/alliance-review");
      loadCampaign(createAllianceReview());
    });
    return;
  }
  if (action === "camp-battle-test" || action === "camp-battle-start") {
    if (busy) return;
    if (action === "camp-battle-test") {
      const { createChapterTwoReview } =
        await import("./game/chapter-two-review");
      state = createChapterTwoReview("travelers");
      for (
        let i = 0;
        i < 400 && state.chapter2?.stage !== "awaiting-battle";
        i++
      ) {
        if (state.chapter1?.pending) E.advanceChapterLine(state);
        else if (!state.chapter2) E.beginChapterTwo(state);
      }
    }
    if (!state || !E.beginCampBattle(state)) return;
    hover = null;
    focusToken = "";
    origin = null;
    moved = false;
    selected = null;
    aim = null;
    cardOpen = false;
    E.visibility(state);
    battleUI();
    return;
  }
  if (action === "search-wreck") {
    if (!state || busy || !E.controlsOwner(state.active)) return;
    const u = E.current(state);
    if (!u) return;
    try {
      const message = E.searchWreck(state, u);
      origin = null;
      moved = false;
      toast(message);
      finishTurn();
    } catch (error) {
      toast((error as Error).message);
    }
    return;
  }
  if (action === "camp-pillage") {
    if (!state || busy || !E.controlsOwner(state.active)) return;
    const u = E.current(state);
    if (!u) return;
    E.requestPillage(state, u);
    origin = null;
    moved = false;
    battleUI();
    return;
  }
  if (action === "camp-torch") {
    if (state && !busy) {
      const u = E.current(state);
      if (u) {
        E.equipCampTorch(state, u);
        E.visibility(state);
        battleUI();
      }
    }
    return;
  }
  if (action === "camp-bag") {
    if (state && !busy) showCampBag();
    return;
  }
  if (action === "continue-chapter-two") {
    if (!state || state.forestChapter?.stage !== "complete" || state.chapter2)
      return;
    E.beginChapterTwo(state);
    busy = false;
    cinematic();
    return;
  }
  if (action === "continue-chapter-one") {
    if (!state || !state.chapter1?.complete || state.forestChapter) return;
    E.beginForestChapter(state);
    origin = null;
    busy = false;
    cinematic();
    return;
  }
  if (action === "talk-geraud") {
    if (!state || busy || !E.controlsOwner(state.active)) return;
    const u = E.current(state);
    if (!u || !E.canTalkGeraud(state, u)) return;
    E.talkGeraud(state, u);
    origin = null;
    aim = null;
    cinematic();
    return;
  }
  if (tacticalAction) return;
  if (action.startsWith("choose-leader-")) {
    const owner = E.leadershipVacancies(state!)[0];
    if (!owner || !E.controlsOwner(owner)) return;
    try {
      E.appointLeader(state!, owner, action.slice(14));

      battleUI();
    } catch (error) {
      toast((error as Error).message);
    }
    return;
  }
  if (document.querySelector(".leader-choice")) return;
  if (action.startsWith("creator-")) {
    if (screen !== "config") return;
    const owner = Number(action.split("-").at(-1));
    if (action === "creator-factions-ready") {
      creationFlow.step = 2;
      configure();
      return;
    }
    if (action === "creator-back") {
      if (onlineLobby && network.active) {
        toast("Votre faction est confirmée. Préparez votre personnage.");
        return;
      }
      if (creationFlow.step === 3) {
        creationFlow.step = 2;
        creationFlow.heroReady = [false, false];
        creationFlow.faceStage = ["details", "details"];
        creationFlow.partyReady = [false, false];
      } else creationFlow = E.newCreationFlow();
      configure();
      return;
    }
    if (![0, 1].includes(owner) || !E.controlsOwner(owner + 1)) return;
    if (action.startsWith("creator-hero-ready-")) {
      const h = heroDrafts[owner];
      if (
        creationFlow.step !== 2 ||
        !h.name.trim() ||
        h.name.length > 32 ||
        !E.startingHeroClasses(h.faction).some((c) => c.id === h.classId)
      ) {
        toast("Choisissez un personnage de départ valide.");
        return;
      }
      creationFlow.faceStage[owner] = "choose";
      creationFlow.activeScene = owner as 0 | 1;
    } else if (
      action.startsWith("creator-face-prev-") ||
      action.startsWith("creator-face-next-")
    ) {
      if (creationFlow.step !== 2 || creationFlow.faceStage[owner] !== "choose")
        return;
      const h = heroDrafts[owner];
      h.portraitId = E.cycleFace(
        h.faction,
        h.gender,
        h.portraitId,
        action.includes("-prev-") ? -1 : 1,
        [heroDrafts[1 - owner].portraitId ?? ""],
      );
    } else if (action.startsWith("creator-face-confirm-")) {
      if (creationFlow.step !== 2 || creationFlow.faceStage[owner] !== "choose")
        return;
      const h = heroDrafts[owner];
      if (
        !compatiblePortraits(h.faction, h.gender, [
          heroDrafts[1 - owner].portraitId ?? "",
        ]).some((p) => p.id === h.portraitId)
      )
        return;
      creationFlow.faceStage[owner] = "confirmed";
      creationFlow.introPage[owner] = 1;
    } else if (action.startsWith("creator-face-continue-")) {
      if (
        creationFlow.step !== 2 ||
        creationFlow.faceStage[owner] !== "confirmed"
      )
        return;
      creationFlow.heroReady[owner] = true;
      if (creationFlow.heroReady.every(Boolean)) creationFlow.step = 3;
    } else if (action.startsWith("creator-intro-")) {
      if (creationFlow.step !== 3) return;
      creationFlow.introPage[owner] = Math.min(
        2,
        creationFlow.introPage[owner] + 1,
      );
    } else if (action.startsWith("creator-party-ready-")) {
      if (creationFlow.step !== 3 || creationFlow.introPage[owner] < 2) return;
      try {
        E.validateCompanions(heroDrafts[owner].faction, companionDrafts[owner]);
        creationFlow.partyReady[owner] = true;
      } catch (error) {
        toast((error as Error).message);
        return;
      }
    }
    configure();
    return;
  }

  if (
    state &&
    screen === "battle" &&
    /^(wait$|prepare-entry$|attack-mode$|confirm-attack-|confirm-area-|skill-|gear-|equip-|quick-weapon-|heal$|promote-)/.test(
      action,
    ) &&
    !E.controlsOwner(E.current(state)?.owner ?? 0)
  )
    return;
  if (["unit-review", "review-restart", "review-swap"].includes(action)) {
    if ((state && busy) || (action !== "unit-review" && !state?.unitReview))
      return;
    await menuLoad(el, async () => {
      const faction =
        action === "review-swap"
          ? state!.unitReview!.faction === "north"
            ? "knight"
            : "north"
          : (state?.unitReview?.faction ?? "north");
      const request = ++developerRequest;
      const { createUnitReview } = await import("./game/unit-review");
      if (request !== developerRequest) return;
      introductionScene?.dispose();
      introductionScene = undefined;
      developerCleanup?.();
      developerCleanup = null;
      initiativeCleanup?.();
      chapterFrame = null;
      observer = false;
      cardOpen = false;
      targetingAttack = false;
      focusToken = "";
      E.setSessionView({ mode: "local" });
      loadCampaign(createUnitReview(faction));
    });
    return;
  }
  if (action === "world-journey-trial") {
    await menuLoad(el, async () => {
      developerCleanup?.();
      const preview = await import("./ui/world-journey-preview");
      screen = "developer";
      developerCleanup = await preview.openWorldJourney(
        app,
        editorHome,
        state?.allianceName,
      );
    });
    return;
  }
  if (action === "audio-trial") {
    await menuLoad(el, async () => {
      developerCleanup?.();
      const preview = await import("./ui/audio-preview");
      screen = "developer";
      developerCleanup = preview.openAudioPreview(app, editorHome, gameAudio);
    });
    return;
  }
  if (action === "spell-trial") {
    await menuLoad(el, async () => {
      developerCleanup?.();
      const preview = await import("./ui/spell-preview");
      screen = "developer";
      developerCleanup = preview.openSpellPreview(app, editorHome);
    });
    return;
  }
  if (action === "vote-trial") {
    screen = "developer";
    const votes: Partial<Record<1 | 2, 0 | 1>> = {};
    const render = () => {
      renderScaleVote(app, {
        question: "Que répondez-vous ?",
        answers: [
          "Nous sommes de simples vagabonds.",
          "Nous sommes arrivés par une tempête rouge.",
        ],
        votes,
        names: ["Loup", "Ours"],
        onVote: (owner, choice) => {
          votes[owner] = choice;
          gameAudio.play("war-cheer", 0.55);
          render();
        },
        onConfirm: () => editorHome(),
      });
      app
        .querySelector(".scale-vote")!
        .insertAdjacentHTML(
          "beforeend",
          '<button class="vote-test-back" data-action="editor-menu">← Éditeur</button>',
        );
    };
    render();
    return;
  }
  if (action === "contact-trial" || action === "trainee-trial") {
    await menuLoad(el, async () => {
      const request = ++developerRequest;
      developerCleanup?.();
      const preview = await import("./ui/contact-preview");
      if (request !== developerRequest) return;
      screen = "developer";
      developerCleanup = preview.openContactPreview(
        app,
        editorHome,
        action === "trainee-trial",
      );
    });
    return;
  }
  if (
    prototypeTools &&
    (action === "dev-sprites" ||
      action === "dev-systems" ||
      action.startsWith("dev-workshop") ||
      action === "dev-tests" ||
      action === "dev-map-workshop" ||
      action === "dev-material-lab" ||
      action === "dev-comparator" ||
      action === "dev-arena" ||
      action === "dev-parries" ||
      action === "dev-initiative" ||
      action === "dev-combat-preview")
  ) {
    const request = ++developerRequest;
    developerCleanup?.();
    developerCleanup = null;
    screen = "developer";
    app.innerHTML = `<main class="dev-screen"><p role="status">Chargement du test…</p>${button("Menu principal", "title")}</main>`;
    if (action === "dev-tests") {
      const hub = await import("./dev/test-hub");
      if (request !== developerRequest) return;
      developerCleanup = hub.openTestHub(app, editorHome);
      return;
    }
    if (action === "dev-material-lab") {
      const view = await import("./dev/material-lab");
      if (request !== developerRequest) return;
      developerCleanup = view.openMaterialLab(app, () => {
        developerCleanup?.();
        void import("./dev/test-hub").then((h) => {
          developerCleanup = h.openTestHub(app, editorHome);
        });
      });
      return;
    }
    if (action === "dev-map-workshop") {
      const view = await import("./dev/map-workshop");
      if (request !== developerRequest) return;
      developerCleanup = view.openMapWorkshop(app, () => {
        developerCleanup?.();
        void import("./dev/test-hub").then((h) => {
          developerCleanup = h.openTestHub(app, editorHome);
        });
      });
      return;
    }
    if (action === "dev-comparator") {
      const view = await import("./dev/combat-comparator");
      if (request !== developerRequest) return;
      developerCleanup = view.openCombatComparator(app, () => {
        developerCleanup?.();
        void import("./dev/test-hub").then((h) => {
          developerCleanup = h.openTestHub(app, editorHome);
        });
      });
      return;
    }
    if (action === "dev-arena" || action === "dev-parries") {
      const view = await import("./dev/combat-arena");
      if (request !== developerRequest) return;
      developerCleanup = view.openCombatArena(
        app,
        () => {
          developerCleanup?.();
          void import("./dev/test-hub").then((h) => {
            developerCleanup = h.openTestHub(app, editorHome);
          });
        },
        action === "dev-parries" ? "parry" : "arena",
      );
      return;
    }
    if (action === "dev-initiative") {
      const view = await import("./dev/initiative-preview");
      if (request !== developerRequest) return;
      developerCleanup = view.openInitiativePreview(app, () => {
        void import("./dev/test-hub").then((h) => {
          developerCleanup?.();
          developerCleanup = h.openTestHub(app, editorHome);
        });
      });
      return;
    }
    if (action === "dev-combat-preview") {
      const preview = await import("./dev/combat-preview");
      if (request !== developerRequest) return;
      developerCleanup = preview.openCombatPreview(app, editorHome);
      return;
    }
    if (action.startsWith("dev-workshop")) {
      const workshop = await import("./dev/workshop");
      if (request !== developerRequest) return;
      developerCleanup = workshop.openWorkshop(
        app,
        title,
        action.slice("dev-workshop-".length),
      );
      return;
    }
    const tools = await import("./dev/tools");
    if (request !== developerRequest) return;
    developerCleanup =
      action === "dev-sprites"
        ? tools.openGallery(app, editorHome)
        : tools.openSystems(app, editorHome);
  } else if (action.startsWith("focus-")) {
    const u = state?.units.find((u) => u.id === action.slice(6));
    if (u && !busy && E.seen(state!, state!.active, u)) {
      selected = u.id;
      aim = null;
      cardOpen = true;
      focusUnit(u);
      battleUI();
    }
  } else if (action.startsWith("quick-weapon-")) {
    const u = state && E.current(state);
    if (u)
      try {
        E.equipWeapon(state!, u, action.slice(13));
        battleUI();
      } catch (error) {
        toast((error as Error).message);
      }
  } else if (action === "skill-transform") {
    const u = state && E.current(state);
    if (u) {
      try {
        const sprite = structuredClone(u);
        E.transformBear(state!, u);
        await playTacticalAction(sprite, "transform");
        finishTurn();
      } catch (e) {
        toast((e as Error).message);
      }
    }
  } else if (action === "skill-buff") {
    aim = "buff";
    battleUI();
  } else if (action === "team-colors") {
    if (onlineLobby && network.active) ownColorModal();
    else teamColorsModal();
  } else if (action === "apply-team-colors") {
    const colors = Object.fromEntries(
      ["player1", "player2"].map((key) => [
        key,
        (document.querySelector("#team-" + key) as HTMLSelectElement).value,
      ]),
    ) as E.TeamColors;
    colors.enemies = E.defaultTeamColors.enemies;
    try {
      const target = state ?? {};
      E.setPlayableTeamColors(target, colors);
      writeTeamPreferences(colors);
      document.querySelector(".team-colors-modal")?.remove();
      if (state && screen === "battle") {
        battleUI();
      } else if (screen === "config")
        void paintCreatorSprites(app, heroDrafts, colors);
    } catch (error) {
      document.querySelector("#team-color-error")!.textContent = (
        error as Error
      ).message;
    }
  } else if (
    action === "character-tab" ||
    action.startsWith("character-item-")
  ) {
    const root = el.closest<HTMLElement>(".character-sheet");
    const u = state?.units.find((u) => u.id === root?.dataset.characterUnit);
    if (!root || !u) return;
    let tab = root.dataset.characterTab as CharacterTab;
    if (action === "character-tab")
      tab = tab === "inventory" ? "stats" : "inventory";
    else root.dataset.characterItem = action.slice("character-item-".length);
    characterTab = tab;
    root.dataset.characterTab = tab;
    root.querySelector(".character-pages")!.innerHTML = characterPage(
      u,
      tab,
      root.dataset.characterItem,
      canManageCharacter(u),
      state ?? undefined,
    );
  } else if (["character", "equipment", "unit-sheet"].includes(action)) {
    const u = E.current(state!);
    if (!u || u.owner !== state!.active || busy) return;
    cardOpen = true;
    selected = u.id;
    battleUI();
  } else if (action.startsWith("gear-")) {
    if (busy || !state) return;
    try {
      const u = E.current(state);
      if (!u || !E.controlsOwner(u.owner)) return;
      E.requireOwnTurn(state, u);
      if (action.startsWith("gear-equip-")) {
        const [hand, key] = action.slice(11).split(":");
        E.setGearHand(u, key, Number(hand) as 0 | 1);
      } else if (action.startsWith("gear-stow-"))
        E.stowGear(u, action.slice(10));
      else if (action.startsWith("gear-discard-")) {
        const key = action.slice(13);
        if (E.discardNeedsUnarmedConfirmation(u, key)) {
          const ownerState = state,
            modal = document.createElement("div");
          modal.className = "modal-back gear-discard-confirm";
          modal.innerHTML = `<section class="modal" role="alertdialog" aria-modal="true" aria-label="Jeter la dernière arme"><h2>Jeter cette arme ?</h2><p>${esc(u.name)} n’aura plus d’arme utilisable. Êtes-vous sûr ?</p><button data-discard-cancel>Annuler</button><button data-discard-confirm>Jeter quand même</button></section>`;
          modal.querySelector<HTMLButtonElement>(
            "[data-discard-cancel]",
          )!.onclick = () => modal.remove();
          modal.querySelector<HTMLButtonElement>(
            "[data-discard-confirm]",
          )!.onclick = () => {
            try {
              if (
                state !== ownerState ||
                busy ||
                E.current(state)?.id !== u.id ||
                !E.controlsOwner(u.owner)
              )
                throw Error(
                  "L’activation a changé. Sélectionnez à nouveau l’unité.",
                );
              E.requireOwnTurn(state, u);
              E.discardGear(u, key, true);
              modal.remove();
              aim = null;
              battleUI();
            } catch (error) {
              modal.remove();
              toast((error as Error).message);
            }
          };
          app.append(modal);
          modal
            .querySelector<HTMLButtonElement>("[data-discard-cancel]")!
            .focus();
          return;
        }
        E.discardGear(u, key);
      }
      aim = null;
      battleUI();
    } catch (error) {
      toast((error as Error).message);
    }
  } else if (action.startsWith("equip-")) {
    try {
      E.equipWeapon(state!, E.current(state!)!, action.slice(6));
      aim = null;
      battleUI();
    } catch (error) {
      toast((error as Error).message);
    }
  } else if (action.startsWith("promote-")) {
    try {
      const [unitId, classId] = action.slice(8).split(":");
      const u = state!.units.find((u) => u.id === unitId);
      if (
        u &&
        (state!.phase === "summary" ||
          (E.current(state!)?.id === u.id && u.owner === state!.active))
      )
        E.promote(state!, u, classId);
      if (state!.phase === "summary") summary();
      else battleUI();
    } catch (error) {
      toast((error as Error).message);
    }
  } else if (action.startsWith("skill-")) {
    const u = E.current(state!);
    if (!u || busy || u.owner !== state!.active) return;
    try {
      if (action === "skill-heal") {
        if (!E.healingTargets(state!, u).length) return;
        aim = "heal";
        battleUI();
        toast("Choisissez une unité blessée à portée.");
      } else if (action === "skill-summon") {
        aim = "summon";
        toast("Choisissez une case adjacente libre.");
      } else if (action === "skill-area") {
        aim = "area";
        toast("Choisissez le centre de la zone.");
      } else if (action === "skill-reload") {
        const sprite = structuredClone(u);
        E.reloadWeapon(state!, u);
        await playTacticalAction(sprite, "reload");
        battleUI();
      } else {
        const sprite = structuredClone(u);
        if (action === "skill-banner") E.plantBanner(state!, u);
        else E.fortify(state!, u);
        await playTacticalAction(
          sprite,
          action === "skill-banner" ? "banner" : "fortify",
        );
        finishTurn();
      }
    } catch (error) {
      toast((error as Error).message);
    }
  } else if (action.startsWith("confirm-area-")) {
    const [x, y] = action.slice(13).split("-").map(Number),
      u = E.current(state!)!,
      target = E.alive(state!).find(
        (t) => t.owner === 0 && E.distance(t, { x, y }) <= E.tuning.area.radius,
      )!;
    document.querySelector(".modal-back")?.remove();
    aim = null;
    await fight(u, target, { x, y });
  } else if (action === "finish-battle-test") {
    if (busy || !state || !E.canFinishBattleForTest(state)) return;
    origin = null;
    moved = false;
    selected = null;
    cardOpen = false;
    E.finishBattleForTest(state);
    cinematic();
  } else if (action === "toggle-fog") {
    if (state?.unitReview) return;
    fogEnabled = !fogEnabled;
    battleUI();
  } else if (action === "toggle-grid") {
    showGrid = !showGrid;
    battleUI();
  } else if (action === "close-reward") {
    document.querySelectorAll(".rewards").forEach((el) => el.remove());
    const done = pendingReward;
    pendingReward = null;
    done?.();
  } else if (action === "new") {
    state = null;
    creationFlow = E.newCreationFlow();
    soloLobby = undefined;
    modeChoice();
  } else if (action === "solo") {
    observer = false;
    E.setSessionView({ mode: "local" });
    configure();
  } else if (action === "title") {
    if (busy) return;

    title();
  } else if (action === "continue") {
    observer = false;
    E.setSessionView({ mode: "local" });
    resume();
  } else if (action === "options") options();
  else if (action === "close-options") {
    speed = Number(
      (document.querySelector("#speed") as HTMLSelectElement).value,
    );
    sound = (document.querySelector("#sound") as HTMLInputElement).checked;
    showGrid = (document.querySelector("#grid-option") as HTMLInputElement)
      .checked;
    localStorage.setItem("lte-speed", String(speed));
    localStorage.setItem("lte-animation-v2-speed", String(speed));
    localStorage.setItem("lte-sound", sound ? "on" : "off");
    gameAudio.configure(
      sound,
      Number(
        (document.querySelector("#music-volume") as HTMLInputElement).value,
      ) / 100,
      Number(
        (document.querySelector("#effects-volume") as HTMLInputElement).value,
      ) / 100,
    );
    el.closest(".modal-back")?.remove();
  } else if (action.startsWith("faction-")) {
    if (screen !== "config" || creationFlow.step !== 1) return;
    const [, p, f] = action.split("-");
    const index = Number(p) - 1;
    factions[index] = f as Faction;
    factions[1 - index] = f === "north" ? "knight" : "north";
    factions.forEach((f, i) => {
      heroDrafts[i].faction = f;
      heroDrafts[i].classId = E.startingHeroClasses(f)[0].id;
      delete heroDrafts[i].weaponId;
    });
    companionDrafts = [[], []];
    configure();
  } else if (action === "begin") {
    startConfiguredCampaign();
  } else if (action === "next-scene") nextScene();
  else if (action.startsWith("perspective-")) {
    if (busy || state?.unitReview || !E.canSwitchExpedition()) return;
    cancel();
    state!.active = Number(action.split("-")[1]) as 1 | 2;
    battleUI();
  } else if (action === "close-unit") {
    cardOpen = false;
    battleUI();
  } else if (action === "recenter") {
    document.querySelector(".pause-menu")?.remove();
    const u = E.current(state!);
    if (u && E.seen(state!, state!.active, u)) focusUnit(u);
    else {
      const friend = E.alive(state!).find((t) => t.owner === state!.active);
      if (friend) focusUnit(friend);
    }
  } else if (action === "observer") {
    if (state?.unitReview || !E.canSwitchExpedition()) return;
    observer = !observer;
    battleUI();
  } else if (action === "prepare-entry") {
    const u = E.current(state!);
    if (!u || u.owner !== state!.active || !E.controlsOwner(u.owner) || busy)
      return;
    try {
      E.prepareEntry(state!, u);
      origin = null;
      state!.committedMove = u.id;
      if (state!.scene) cinematic();
      else {
        toast("Le seuil est sécurisé. Gardons nos positions.");
        finishTurn();
      }
    } catch (error) {
      toast((error as Error).message);
    }
  } else if (action === "wait") {
    const u = E.current(state!);
    if (!busy && u?.owner === state!.active && !u.campAlly) finishTurn();
  } else if (action === "cancel") cancel();
  else if (action === "heal") {
    const u = state && E.current(state);
    if (!state || busy || !u || !canManageCharacter(u)) return;
    const targets = E.bandageTargets(state, u);
    if (!targets.length) {
      toast("Aucun allié blessé à portée.");
      return;
    }
    const modal = document.createElement("div");
    modal.className = "modal-back bandage-targets";
    modal.dataset.bandageActor = u.id;
    modal.innerHTML = `<section class="modal" role="dialog" aria-label="Utiliser un bandage"><h2>Utiliser un bandage</h2>${targets.map((t) => button(`${esc(t.name)}${t.id === u.id ? " · Vous" : ""} · ${t.hp}/${t.maxHp} PV`, `use-bandage-${t.id}`)).join("")}${button("Annuler", "close-modal")}</section>`;
    app.append(modal);
  } else if (action.startsWith("use-bandage-")) {
    const u = state && E.current(state),
      modal = el.closest<HTMLElement>(".bandage-targets");
    if (
      !state ||
      busy ||
      !u ||
      modal?.dataset.bandageActor !== u.id ||
      !canManageCharacter(u)
    )
      return;
    const target = state.units.find(
      (t) => t.id === action.slice("use-bandage-".length),
    );
    if (!target) return;
    try {
      const sprite = structuredClone(u),
        oldHp = target.hp,
        restored = E.heal(state, u, target);
      modal.remove();
      cardOpen = false;
      aim = null;
      battleUI();
      await playTacticalAction(sprite, "bandage", target, restored, oldHp);
      finishTurn();
    } catch (error) {
      toast((error as Error).message);
    }
  } else if (action === "attack-mode") {
    const u = E.current(state!);
    if (u?.owner === state!.active) {
      targetingAttack = true;
      selected = u.id;
      cardOpen = false;
      battleUI();
      toast(
        "Cliquez un ennemi dans les cases rouges pour prévisualiser l’attaque.",
      );
    }
  } else if (action.startsWith("confirm-attack-")) {
    const u = E.current(state!),
      b = state!.units.find(
        (u) => u.id === action.replace("confirm-attack-", ""),
      );
    if (u && b && u.owner === state!.active && E.seen(state!, state!.active, b))
      void fight(u, b);
  } else if (action.startsWith("inspect-")) {
    const u = state!.units.find((u) => u.id === action.replace("inspect-", ""));
    if (u && E.seen(state!, state!.active, u)) {
      selected = u.id;
      cardOpen = true;
      battleUI();
    }
  } else if (action === "close-modal") el.closest(".modal-back")?.remove();
  else if (action === "save") save();
  else if (action === "pause") pause();
  else if (action === "rules") {
    const modal = document.createElement("div");
    modal.className = "modal-back";
    modal.innerHTML = `<section class="modal"><span class="eyebrow">LES LOIS DE CES TERRES</span><h2>Règles du combat</h2><p>Une activation par unité et par round, par initiative décroissante. En cas d’égalité : identifiant stable.</p><p>Dégâts = Force − Défense − couvert (minimum 1). Précision = précision de l’attaquant − 2 × agilité adverse, entre 25 et 98 %. Critique : moitié de l’agilité, minimum 2 %, dégâts ×3.</p><p>Un écart d’agilité de 4 permet une seconde frappe. Une contre-attaque exige une cible vivante, la bonne portée et une ligne de vue libre.</p><p>Après la rencontre, les champs de vision sont partagés ; le cycle d’initiative en cours continue.</p>${playerKnowledge()}${button("Compris", "close-modal", "primary")}</section>`;
    app.append(modal);
  } else if (action.startsWith("sheet-")) {
    const u = state!.units.find((u) => u.id === action.slice(6))!;
    const m = document.createElement("div");
    m.className = "modal-back";
    m.innerHTML = `<section class="modal sheet character-modal"><button class="close-unit" data-action="close-modal" aria-label="Fermer le personnage">×</button>${unitCard(u)}</section>`;
    app.append(m);
  }
});
window.addEventListener("keydown", (e) => {
  if (document.querySelector(".leader-choice")) {
    if (e.key === "Escape") e.preventDefault();
    return;
  }
  if ((e.target as HTMLElement)?.matches("input,select,textarea")) return;
  if (
    e.key.toLowerCase() === "d" &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !e.repeat &&
    screen === "battle" &&
    state &&
    !state.scene &&
    !document.querySelector(".modal-back")
  ) {
    e.preventDefault();
    dangerAll[state.active - 1] = !dangerAll[state.active - 1];
    return;
  }
  if (e.code === "Space" && screen === "transition") {
    e.preventDefault();
    nextScene();
  }
  if (
    e.key === "Tab" &&
    !state?.unitReview &&
    E.canSwitchExpedition() &&
    screen === "battle" &&
    !busy &&
    !document.querySelector(".modal-back")
  ) {
    e.preventDefault();
    cancel();
    state!.active = (3 - state!.active) as 1 | 2;
    battleUI();
  }
  if (e.key === "Escape") {
    if (pendingReward) return;
    if (document.querySelector(".modal-back")) {
      const modal = document.querySelector(".modal-back:last-child");
      if (modal?.classList.contains("army-modal")) armyOpen = false;
      modal?.remove();
    } else if (
      state &&
      ["battle", "chapter", "chapter-wait", "summary", "journey"].includes(
        screen,
      )
    ) {
      pause();
    }
    e.preventDefault();
  }
  if (
    screen === "battle" &&
    e.key.startsWith("Arrow") &&
    !document.querySelector(".modal-back")
  ) {
    e.preventDefault();
    const c = state!.players[state!.active - 1].camera;
    if (e.key === "ArrowLeft") c.x = c.x - 1;
    if (e.key === "ArrowRight") c.x = c.x + 1;
    if (e.key === "ArrowUp") c.y = c.y - 1;
    if (e.key === "ArrowDown") c.y = c.y + 1;
    clampCamera(state!.active);
    updateHover(null);
  }
});

const releaseUpdates = installReleaseUpdates({
  revision: import.meta.env.VITE_APP_REVISION || "local",
  base: import.meta.env.BASE_URL,
  canReload: () => screen === "title" && !state && !network.active,
});
let onlineCreation = false;
let onlineLobby: LobbyState | undefined;
let ownCreatorStarted = false;
let ownDepartureStarted = false;
let onlinePlayerName = "";
function creationColors() {
  return onlineLobby?.colors ?? readTeamPreferences();
}
function ownColorModal() {
  const lobby = onlineLobby;
  if (!lobby) return;
  const color = lobby.colors[network.owner === 1 ? "player1" : "player2"],
    other = lobby.colors[network.owner === 1 ? "player2" : "player1"];
  const modal = document.createElement("div");
  modal.className = "modal-back team-colors-modal";
  modal.innerHTML = `<section class="modal" role="dialog" aria-label="Couleur de votre équipe"><h2>Votre couleur</h2><label>Couleur de votre équipe<select id="coop-own-color">${Object.entries(
    E.teamPalette,
  )
    .filter(([id]) => id !== other && id !== "pink")
    .map(
      ([id, p]) =>
        `<option value="${id}" ${id === color ? "selected" : ""}>${p.name}</option>`,
    )
    .join(
      "",
    )}</select></label><p>Votre partenaire conserve sa propre couleur.</p><button class="primary" data-own-color-confirm>Appliquer</button><button data-action="close-modal">Fermer</button></section>`;
  app.append(modal);
  modal.querySelector<HTMLButtonElement>("[data-own-color-confirm]")!.onclick =
    () => {
      const value = modal.querySelector<HTMLSelectElement>("#coop-own-color")!
        .value as E.TeamColor;
      modal.remove();
      sendLobbyIntent({ kind: "color", color: value });
    };
}
function sendLobbyIntent(intent: LobbyIntent) {
  if (intent.kind === "choose" && intent.faction)
    gameAudio.play("war-cheer", 0.65);
  if (
    !network.connected &&
    !(
      network.host &&
      onlineLobby &&
      ["choose", "pawn-drag"].includes(intent.kind)
    )
  ) {
    toast("Attendez que votre partenaire rejoigne le salon.");
    return;
  }
  if (network.host) {
    try {
      if (onlineLobby) {
        onlineLobby = applyLobbyIntent(onlineLobby, 1, intent);
        publishOnlineLobby();
        if (intent.kind === "color") configure();
      }
    } catch (error) {
      toast((error as Error).message);
    }
  } else network.sendLobby({ type: "intent", intent });
}
function publishOnlineLobby() {
  if (!onlineLobby) return;
  network.sendLobby({
    type: "state",
    build: import.meta.env.VITE_APP_REVISION,
    lobby: onlineLobby,
  });
  renderOnlineLobby();
}
function receiveLobbyPacket(sender: 1 | 2, value: unknown) {
  const packet = value as {
    type?: string;
    build?: string;
    lobby?: LobbyState;
    intent?: LobbyIntent;
    message?: string;
  };
  if (!packet) return;
  if (network.host && sender === 2 && packet.type === "intent") {
    if (!onlineLobby) {
      if (state && packet.intent?.kind === "join") {
        state.playerNames ??= [onlinePlayerName, "Joueur 2"];
        state.playerNames[1] = playerName(packet.intent.name);
        network.beginCampaign();
      }
      return;
    }
    try {
      onlineLobby = applyLobbyIntent(onlineLobby, 2, packet.intent!);
      publishOnlineLobby();
    } catch (error) {
      // A rejected drop must never leave the remote piece held.
      if (
        onlineLobby &&
        packet.intent?.kind === "choose" &&
        onlineLobby.pawnDrags?.[1]
      ) {
        onlineLobby = applyLobbyIntent(onlineLobby, 2, {
          kind: "pawn-drag",
          position: null,
        });
        publishOnlineLobby();
      }
      network.sendLobby({ type: "error", message: (error as Error).message });
    }
  } else if (!network.host && sender === 1 && packet.type === "state") {
    if (packet.build !== import.meta.env.VITE_APP_REVISION) {
      toast("Actualisez les deux jeux : les versions sont différentes.");
      return;
    }
    const next = packet.lobby;
    if (
      !next ||
      next.version !== 1 ||
      !Array.isArray(next.names) ||
      !Array.isArray(next.choices) ||
      (onlineLobby && next.revision < onlineLobby.revision)
    )
      return;
    const oldColor =
      onlineLobby?.colors[network.owner === 1 ? "player1" : "player2"];
    onlineLobby = next;
    renderOnlineLobby();
    if (
      ownCreatorStarted &&
      next.stage === "creation" &&
      oldColor !== undefined &&
      oldColor !== next.colors[network.owner === 1 ? "player1" : "player2"] &&
      screen === "config" &&
      !creationFlow.activeScene
    )
      configure();
  } else if (packet.type === "error") {
    toast(packet.message ?? "Choix refusé.");
  }
}
function renderOwnCreationWait() {
  if (!onlineLobby || state) return;
  if (
    onlineLobby.stage === "departure" &&
    !onlineLobby.departed[network.owner - 1]
  )
    return;
  screen = "online-party-wait";
  app.innerHTML = `<main class="own-creation-wait poster-screen"><section><span class="eyebrow">${esc(onlinePlayerName)}</span><h1>En attente de votre partenaire…</h1><h2>${onlineLobby.stage === "departure" ? "Votre traversée est terminée" : "Votre groupe est prêt"}</h2><p>${esc(onlineLobby.names[2 - network.owner] ?? "Votre partenaire")} ${onlineLobby.stage === "departure" ? "termine son introduction." : "prépare son groupe."}</p><p>${onlineLobby.stage === "departure" ? "Le prologue commencera lorsque les deux introductions seront terminées." : "Les cinématiques commenceront lorsque les deux groupes seront prêts."}</p></section><footer class="own-wait-exit">${button("Quitter la partie", "coop-confirm-leave", "quiet")}</footer></main>`;
}
function renderOnlineLobby() {
  const lobby = onlineLobby;
  if (!lobby) return;
  if (lobby.stage === "departure") {
    if (lobby.departed[network.owner - 1]) {
      renderOwnCreationWait();
      return;
    }
    if (!ownDepartureStarted) {
      ownDepartureStarted = true;
      screen = "departure";
      showDeparture(app, lobby.choices[network.owner - 1]!, () => {
        sendLobbyIntent({
          kind: "departure-complete",
          assignment: lobby.assignment,
        });
        renderOwnCreationWait();
      });
    }
    return;
  }
  if (lobby.stage === "starting") {
    if (network.host) {
      heroDrafts = lobby.parties.map((p) => p!.hero) as [
        E.HeroConfig,
        E.HeroConfig,
      ];
      companionDrafts = lobby.parties.map((p) => p!.companions) as [
        string[],
        string[],
      ];
      factions = lobby.choices as [Faction, Faction];
      creationFlow = {
        ...E.newCreationFlow(),
        step: 3,
        heroReady: [true, true],
        partyReady: [true, true],
        faceStage: ["confirmed", "confirmed"],
      };
      startConfiguredCampaign();
    } else renderOwnCreationWait();
    return;
  }
  if (lobby.stage === "creation") {
    if (lobby.parties[network.owner - 1]) {
      renderOwnCreationWait();
      return;
    }
    if (!ownCreatorStarted) {
      ownCreatorStarted = true;
      factions = lobby.choices as [Faction, Faction];
      heroDrafts = factions.map((f, i) => ({
        faction: f,
        name: E.capitaliseGivenName(lobby.names[i]!),
        gender: "male",
        classId: f === "north" ? "raider" : "man_at_arms",
      })) as [E.HeroConfig, E.HeroConfig];
      companionDrafts = [[], []];
      creationFlow = { ...E.newCreationFlow(), step: 2 };
      E.setSessionView({ mode: "coop", owner: network.owner });
      configure();
    }
    return;
  }
  screen = "online-lobby";
  renderCooperativeLobby(
    app,
    lobby,
    network.owner,
    network.room!.code,
    network.connected,
    sendLobbyIntent,
  );
}

let networkText = "";
export function cooperativeSessionStatus() {
  return {
    owner: network.owner,
    connected: network.connected,
    revision: network.revision,
    pending: network.pending,
    snapshot: state ? structuredClone(state) : null,
    lobby: onlineLobby ? structuredClone(onlineLobby) : null,
  };
}
function removeNetworkBanner() {
  document.querySelector(".coop-banner")?.remove();
}
function updateNetworkBanner() {
  if (!network.active) {
    removeNetworkBanner();
    return;
  }
  let banner = document.querySelector<HTMLElement>(".coop-banner");
  if (!banner) {
    banner = document.createElement("aside");
    banner.className = "coop-banner";
    banner.setAttribute("role", "status");
    document.body.append(banner);
    banner.onclick = () => openCoopMenu();
  }
  banner.dataset.connected = String(network.connected);
  banner.textContent = `Coop · ${onlinePlayerName || `Joueur ${network.owner}`} · ${network.room?.code} · ${networkText}`;
  const feedback = document.querySelector<HTMLElement>("[data-coop-status]");
  if (feedback) feedback.textContent = networkText;
}
type RemoteCombat = {
  type: "combat";
  participants: Unit[];
  result: Battle;
  backdrop: number;
  speed: number;
  colors: Campaign["teamColors"];
};
let spectatorSequence = Promise.resolve();
async function presentRemoteMovement(event: {
  type: unknown;
  unit?: unknown;
  steps?: unknown;
  duration?: unknown;
}) {
  const s = state;
  if (
    !s ||
    screen !== "battle" ||
    moveAnim ||
    typeof event.unit !== "string" ||
    !Array.isArray(event.steps) ||
    event.steps.length < 2 ||
    event.steps.length > 40 ||
    typeof event.duration !== "number" ||
    !Number.isFinite(event.duration)
  )
    return;
  const unit = s.units.find(
    (u) =>
      u.id === event.unit && u.hp > 0 && u.owner === (network.host ? 2 : 1),
  );
  if (
    !unit ||
    !event.steps.every(
      (step, index, steps) =>
        Number.isInteger(step) &&
        E.map[step] &&
        s.players[s.active - 1].visible.includes(step) &&
        (!index || E.distance(E.map[step], E.map[steps[index - 1]]) === 1),
    )
  )
    return;
  await warmSprites([{ ...unit, fortified: false }], s.teamColors, ["move"]);
  if (
    !network.connected ||
    state?.mapId !== s.mapId ||
    screen !== "battle" ||
    moveAnim
  )
    return;
  const first = E.map[event.steps[0]];
  focusUnit({ ...unit, x: first.x, y: first.y });
  const animation = {
    id: unit.id,
    steps: event.steps,
    start: performance.now(),
    duration: Math.max(160, Math.min(6000, event.duration)),
  };
  remoteMove = animation;
  await new Promise((resolve) => setTimeout(resolve, animation.duration));
  setTimeout(() => {
    if (remoteMove === animation) remoteMove = undefined;
  }, 2500);
}
async function presentRemoteCombat(event: unknown) {
  const e = event as RemoteCombat;
  if (
    !e ||
    e.type !== "combat" ||
    !Array.isArray(e.participants) ||
    e.participants.length < 2 ||
    e.participants.length > 12 ||
    !Array.isArray(e.result?.strikes) ||
    e.result.strikes.length > 30
  )
    return;
  const scene = new CombatSceneV2(e.participants, e.result.strikes, e.colors);
  const index = Math.max(0, Math.min(3, Math.floor(e.backdrop)));
  const layer = document.createElement("div");
  layer.className = "remote-combat modal-back";
  layer.innerHTML = `<main class="combat-screen"><section class="duel-stage game-duel" style="--battle-art:url('${assetBase}assets/battle-${index}.png')"><div class="combat-hud">${gameCombatHud(e.participants[0], e.participants[1], e.result)}</div><canvas width="960" height="600" aria-label="Combat de votre partenaire"></canvas><p class="remote-combat-status">Combat partagé · Votre partenaire joue</p></section></main>`;
  layer.style.visibility = "hidden";
  document.body.append(layer);
  try {
    await Promise.all([scene.prepare(), preloadBattleArt(index)]);
    layer.style.visibility = "visible";
    await new Promise<void>((r) =>
      requestAnimationFrame(() => requestAnimationFrame(() => r())),
    );
    scene.groundedStage = true;
    const canvas = layer.querySelector("canvas")!,
      ctx = canvas.getContext("2d")!;
    const started = performance.now(),
      rate = Math.max(1, Math.min(5, e.speed));
    await new Promise<void>((resolve) => {
      let finished = false;
      const frame = (now: number) => {
        if (!layer.isConnected || !network.active) {
          resolve();
          return;
        }
        canvas.width = Math.max(
          960,
          Math.round(
            (600 * canvas.clientWidth) / Math.max(1, canvas.clientHeight),
          ),
        );
        scene.presentationWidth = canvas.width;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        scene.draw(
          ctx,
          Math.max(0, (now - started) * rate),
          (i) => {
            const strike = e.result.strikes[i],
              defender = e.participants.find((u) => u.id === strike.defender);
            gameAudio.impact(
              e.participants.find((u) => u.id === strike.attacker),
              strike,
            );
            if (defender && strike.hit)
              defender.hp = Math.max(0, defender.hp - strike.damage);
            layer.querySelector(".combat-hud")!.innerHTML = gameCombatHud(
              e.participants[0],
              e.participants[1],
              e.result,
            );
          },
          () => {
            finished = true;
            setTimeout(resolve, 700);
          },
          (index) =>
            gameAudio.launch(
              e.participants.find(
                (u) => u.id === e.result.strikes[index].attacker,
              ),
            ),
        );
        if (!finished) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  } finally {
    layer.remove();
  }
}
const network = new CooperativeSession({
  connected: (resuming) => {
    if (network.host && onlineLobby)
      network.sendLobby({
        type: "state",
        build: import.meta.env.VITE_APP_REVISION,
        lobby: onlineLobby,
      });
    if (!network.host && !resuming && !restoringRelay)
      network.sendLobby({
        type: "intent",
        intent: { kind: "join", name: onlinePlayerName },
      });
  },
  lobby: (sender, data) => receiveLobbyPacket(sender, data),
  get: () => state,
  presentation: (event) => {
    spectatorSequence = spectatorSequence
      .then(() => {
        if (
          event &&
          typeof event === "object" &&
          "type" in event &&
          event.type === "move"
        )
          return presentRemoteMovement(event);
        return presentRemoteCombat(event);
      })
      .catch(() => {
        document.querySelector(".remote-combat")?.remove();
      });
  },
  stable: stableCampaign,
  canApply: () =>
    !combatAnim &&
    !moveAnim &&
    !pendingReward &&
    (!busy || !!state?.scene?.startsWith("chapter1:")),
  synchronized: () => {
    const local = localReading?.chapter1?.pending,
      shared = state?.chapter1?.pending;
    if (
      shared &&
      local?.readBy?.includes(network.owner) &&
      !shared.sceneReadBy?.includes(network.owner)
    )
      network.story({ kind: "scene-read", id: shared.id, page: shared.page });
  },
  checkpoint: (campaign, revision) => {
    if (network.room)
      saveCheckpoint(
        campaign,
        coopSaveScope(network.room.code, network.owner),
        revision,
      );
  },
  trace: traceDiagnostic,
  apply: (raw, owner) => applyCooperativeSnapshot(E.decode(raw), owner),
  story: (owner, command) => {
    if (command.kind === "chapter3") {
      if (state && advanceChapterThree(state, command.stage, owner)) {
        if (state.phase === "battle") {
          E.visibility(state);
          battleUI();
        } else summary();
      }
      return;
    }
    if (command.kind === "army") {
      if (
        state &&
        setArmyReserve(state, owner, command.unit, command.reserve)
      ) {
        const keep = armyOpen;
        summary();
        if (keep) armyMenu();
      }
      return;
    }
    if (command.kind === "postlude") {
      if (
        state &&
        applyPostludeIntent(state, owner, command.revision, command.intent)
      )
        summary();
      return;
    }
    if (!state?.chapter1?.pending) return;
    if (command.kind === "scene-read") {
      if (!acknowledgeScene(state, owner, command.id, command.page)) return;
      const finish = (id: string) => {
        while (state?.chapter1?.pending?.id === id) {
          const p = state.chapter1.pending;
          if (p.page + 1 >= E.chapterLines(state, p.id).length) {
            advanceNetworkChapter();
            break;
          }
          E.advanceChapterLine(state);
        }
      };
      localReading = undefined;
      finish(command.id);
      if (command.id === "arrival-1") finish("arrival-2");
      return;
    }
    if (command.kind === "next")
      advanceNetworkChapter(owner, {
        id: command.id as ChapterSceneId,
        page: command.page,
      });
    else {
      const done =
        command.kind === "vote"
          ? E.votePatrol(state, owner, command.choice)
          : E.confirmPatrol(state, owner, command);
      if (done) cinematic();
      else chapterDirector?.refresh();
    }
  },
  status: (text, connected) => {
    if (text !== networkText)
      traceDiagnostic(
        connected
          ? "Réseau : partenaire connecté"
          : "Réseau : partenaire indisponible",
        network.revision,
      );
    networkText = text;
    updateNetworkBanner();
    if (onlineLobby && ["online-lobby", "online-wait"].includes(screen))
      renderOnlineLobby();
    else if (connected && network.host && screen === "online-wait" && state)
      battleUI();
    else if (connected && network.host && screen === "battle") void enemyTurn();
  },
});
let restoringRelay = false;
function startOnlineHost(recovery?: RecoverySeat, revision = 0) {
  if (!state || origin || pendingReward) {
    toast("Terminez votre action avant d’ouvrir le salon.");
    return;
  }
  E.setSessionView({ mode: "coop", owner: 1 });
  state.playerNames ??= [onlinePlayerName || "Joueur 1", "Joueur 2"];
  state.active = 1;
  chapterDirector?.dispose();
  chapterDirector = undefined;
  prologueToken++;
  screen = "online-wait";
  busy = false;
  const code = network.start(true, recovery?.code, recovery, revision);
  app.innerHTML = `<main class="mode-screen coop-lobby"><section><h1>Votre salon coopératif</h1><p>Vous jouez l’équipe 1. Votre partenaire jouera l’équipe 2.</p><p>Dans l’autre onglet ou sur l’autre PC, ouvrez Coopération puis Rejoindre.</p><strong class="coop-code">${code}</strong><p data-coop-status>En attente du joueur 2…</p>${button("Copier le code", "coop-copy", "primary")}${button("Quitter le salon", "coop-leave")}</section></main>`;
  updateNetworkBanner();
}
function openCoopMenu(view: "choose" | "host" | "join" = "choose") {
  document.querySelector(".coop-dialog")?.remove();
  const modal = document.createElement("div");
  modal.className = "modal-back coop-dialog";
  const settings = `<details class="coop-server-settings"><summary>Connexion entre deux PC</summary><label><input id="coop-local-only" type="checkbox" ${localRelayOnly() ? "checked" : ""}> Test local : deux onglets du même navigateur</label><label>Adresse du serveur<input id="coop-relay" type="url" value="${esc(relayAddress())}" placeholder="Serveur du jeu préconfiguré"></label></details>`;
  const identity = `<label>Votre nom de joueur<input id="coop-player-name" maxlength="32" value="${esc(localStorage.getItem("lte-player-name") ?? "")}" autocomplete="nickname" required></label>`;
  modal.innerHTML = `<section class="modal" role="dialog" aria-modal="true" aria-label="Coopération à deux"><h2>Coop</h2>${network.active ? `<p>Salon <strong>${network.room?.code}</strong></p><p data-coop-status>${esc(networkText)}</p>${!network.connected && state ? "<p>Si la reconnexion échoue, l’hôte peut ouvrir un nouveau salon et charger une sauvegarde automatique.</p>" : ""}${button("Copier le code", "coop-copy")}${button("Quitter le salon", "coop-leave")}` : view === "choose" ? `${button("Héberger", "coop-host", "primary")}${button("Rejoindre", "coop-join-menu")}${recoverySeat() ? button("Reprendre mon salon", "coop-resume") : ""}` : view === "host" ? `${identity}${button("Nouvelle partie", "coop-new", "primary")}${button("Charger une partie coop", "coop-load")}${state ? button("Partager cette partie", "coop-current", "", busy || !!origin) : ""}${settings}${button("← Coop", "coop-menu")}` : `${identity}<label>Code du salon<input id="coop-code" maxlength="10" autocomplete="off" placeholder="4 lettres"></label>${button("Rejoindre la partie", "coop-join", "primary")}${settings}${button("← Coop", "coop-menu")}`}${button("Fermer", "close-modal")}</section>`;
  app.append(modal);
}
function readOnlineIdentity() {
  const name = playerName(
    document.querySelector<HTMLInputElement>("#coop-player-name")?.value ??
      onlinePlayerName,
  );
  const relay = document.querySelector<HTMLInputElement>("#coop-relay");
  if (relay) saveRelayAddress(relay.value);
  const local = document.querySelector<HTMLInputElement>("#coop-local-only");
  if (local) saveLocalRelayOnly(local.checked);
  onlinePlayerName = name;
  localStorage.setItem("lte-player-name", name);
  return name;
}
function resumeRelay() {
  const seat = recoverySeat();
  if (!seat || network.active) return false;
  const checkpoints = automaticSaves().filter(
    (s) => s.scope === coopSaveScope(seat.code, seat.owner),
  );
  if (seat.build !== gameBuild || (seat.owner === 1 && !checkpoints.length)) {
    toast(
      "Ce salon ne peut pas être repris ici. L’hôte peut charger une sauvegarde automatique dans un nouveau salon.",
    );
    return false;
  }
  restoringRelay = true;
  if (seat.owner === 1) {
    for (const checkpoint of checkpoints) {
      try {
        state = E.decode(checkpoint.payload);
        startOnlineHost(seat, checkpoint.revision);
        return true;
      } catch {}
    }
    restoringRelay = false;
    toast(
      "Reprise impossible. Chargez une sauvegarde valide dans un nouveau salon.",
    );
    return false;
  }
  E.setSessionView({ mode: "coop", owner: 2 });
  screen = "online-wait";
  network.start(false, seat.code, seat);
  app.innerHTML = `<main class="mode-screen coop-lobby"><section><h1>Reprise du salon</h1><p data-coop-status></p>${button("Quitter le salon", "coop-leave")}</section></main>`;
  updateNetworkBanner();
  return true;
}
function handleCoopAction(action: string) {
  if (action === "coop-resume") {
    resumeRelay();
    return;
  }
  if (action === "coop-host") {
    openCoopMenu("host");
    return;
  }
  if (action === "coop-join-menu") {
    openCoopMenu("join");
    return;
  }
  if (action === "coop-menu") {
    openCoopMenu();
    return;
  }
  if (action === "coop-copy") {
    void navigator.clipboard?.writeText(network.room?.code ?? "").then(
      () => toast("Code copié."),
      () => toast("Copiez le code affiché dans le salon."),
    );
    return;
  }
  if (action === "coop-confirm-leave") {
    const modal = document.createElement("div");
    modal.className = "modal-back";
    modal.innerHTML = `<section class="modal" role="alertdialog" aria-modal="true" aria-label="Quitter la partie"><h2>Quitter la partie ?</h2><p>Votre partenaire sera déconnecté de cette partie.</p>${button("Rester", "close-modal", "primary")}${button("Quitter la partie", "coop-leave")}</section>`;
    app.append(modal);
    modal
      .querySelector<HTMLButtonElement>('[data-action="close-modal"]')
      ?.focus();
    return;
  }
  if (action === "coop-leave") {
    restoringRelay = false;
    network.close();
    E.setSessionView({ mode: "local" });
    removeNetworkBanner();
    title();
    return;
  }
  if (network.active) return;
  try {
    const name = readOnlineIdentity();
    if (action === "coop-new") {
      document.querySelector(".coop-dialog")?.remove();
      state = null;
      onlineCreation = false;
      onlineLobby = newLobby(name, readTeamPreferences());
      ownCreatorStarted = false;
      ownDepartureStarted = false;
      screen = "online-lobby";
      busy = false;
      E.setSessionView({ mode: "coop", owner: 1 });
      network.start(true);
      renderOnlineLobby();
      return;
    }
    if (action === "coop-current") {
      document.querySelector(".coop-dialog")?.remove();
      startOnlineHost();
      return;
    }
    if (action === "coop-load") {
      document.querySelector(".coop-dialog")?.remove();
      openSaveManager(null, (loaded) => {
        state = loaded;
        startOnlineHost();
      });
      return;
    }
    if (action === "coop-join") {
      const code =
        document.querySelector<HTMLInputElement>("#coop-code")?.value ?? "";
      onlineLobby = undefined;
      ownCreatorStarted = false;
      ownDepartureStarted = false;
      state = null;
      screen = "online-wait";
      busy = false;
      network.start(false, code);
      E.setSessionView({ mode: "coop", owner: 2 });
      document.querySelector(".coop-dialog")?.remove();
      app.innerHTML = `<main class="mode-screen coop-lobby"><section><h1>Connexion au salon</h1><p>${esc(name)}</p><strong class="coop-code">${network.room?.code}</strong><p data-coop-status>Recherche de l’hôte…</p>${button("Annuler", "coop-leave")}</section></main>`;
      updateNetworkBanner();
    }
  } catch (error) {
    toast((error as Error).message);
  }
}
document.addEventListener(
  "click",
  (e) => {
    if (!network.active || network.canPlay) return;
    const target = e.target as HTMLElement;
    if (
      target.closest(
        "[data-camp-confirm],[data-discard-confirm],[data-story-next],[data-patrol-confirm]",
      ) ||
      (!network.connected && target.closest("[data-action=close-reward]"))
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      toast("En attente de votre partenaire.");
    }
  },
  true,
);
window.addEventListener("pagehide", (e) => {
  if (!e.persisted) network.suspend();
});
installDiagnostics();
title();
if (recoverySeat()) resumeRelay();

let creatorResizeFrame = 0;
window.addEventListener("resize", () => {
  if (screen !== "config") return;
  cancelAnimationFrame(creatorResizeFrame);
  creatorResizeFrame = requestAnimationFrame(() => {
    if (screen === "config")
      void paintCreatorSprites(app, heroDrafts, readTeamPreferences());
  });
});
