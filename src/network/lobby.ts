import {
  defaultTeamColors,
  normalizeTeamColors,
  isTeamColor,
  type TeamColors,
  type TeamColor,
} from "../game/team-colors";
import type { Faction } from "../game/types";
import type { HeroConfig } from "../game/classes";
import { startingHeroClasses } from "../game/creation";
import { validateCompanions } from "../data/companions";
import { compatiblePortraits } from "../data/portraits";
export type PawnVariant = "bases" | "animals" | "standards";
export type PawnDrag = { x: number; y: number };
export type PartySetup = { hero: HeroConfig; companions: string[] };
export type LobbyState = {
  version: 1;
  revision: number;
  assignment: number;
  stage: "factions" | "confirm" | "creation" | "starting";
  names: [string, string | null];
  choices: [Faction | null, Faction | null];
  ready: [boolean, boolean];
  confirmed: [boolean, boolean];
  parties: [PartySetup | null, PartySetup | null];
  colors: TeamColors;
  pawnVariant?: PawnVariant;
  pawnDrags?: [PawnDrag | null, PawnDrag | null];
};
export type LobbyIntent =
  | { kind: "join"; name: string }
  | { kind: "choose"; faction: Faction | null }
  | { kind: "ready" | "confirm"; assignment: number }
  | { kind: "back" }
  | { kind: "pawn-variant"; variant: PawnVariant }
  | { kind: "pawn-drag"; position: PawnDrag | null }
  | { kind: "color"; color: TeamColor }
  | { kind: "party"; assignment: number; party: PartySetup };
export function playerName(value: unknown): string {
  if (typeof value !== "string") throw Error("Indiquez votre nom de joueur.");
  const name = value.trim().replace(/[\u0000-\u001f\u007f]/g, "");
  if (!name || name.length > 32)
    throw Error("Votre nom doit comporter entre 1 et 32 caractères.");
  return name;
}
export function newLobby(
  name: string,
  colors: TeamColors = defaultTeamColors,
): LobbyState {
  return {
    version: 1,
    revision: 0,
    assignment: 0,
    stage: "factions",
    names: [playerName(name), null],
    choices: [null, null],
    ready: [false, false],
    confirmed: [false, false],
    parties: [null, null],
    colors: normalizeTeamColors(colors),
    pawnVariant: "bases",
    pawnDrags: [null, null],
  };
}
export function complementaryFactions(s: LobbyState) {
  return (
    !!s.names[1] &&
    !!s.choices[0] &&
    !!s.choices[1] &&
    s.choices[0] !== s.choices[1]
  );
}
function validateParty(
  s: LobbyState,
  index: 0 | 1,
  incoming: PartySetup,
): PartySetup {
  const h = incoming?.hero,
    faction = s.choices[index];
  if (
    !h ||
    h.faction !== faction ||
    !["male", "female"].includes(h.gender) ||
    !startingHeroClasses(faction!).some((c) => c.id === h.classId)
  )
    throw Error("Personnage de départ invalide.");
  const name = playerName(h.name);
  if (
    !compatiblePortraits(faction!, h.gender).some((p) => p.id === h.portraitId)
  )
    throw Error("Portrait incompatible avec votre personnage.");
  if (
    h.weaponId &&
    (h.classId !== "raider" ||
      !["axe_shield", "sword_shield"].includes(h.weaponId))
  )
    throw Error("Arme initiale incompatible.");
  if (
    !Array.isArray(incoming.companions) ||
    incoming.companions.some((c) => typeof c !== "string")
  )
    throw Error("Compagnons invalides.");
  validateCompanions(faction!, incoming.companions);
  return {
    hero: {
      faction: faction!,
      name,
      gender: h.gender,
      classId: h.classId,
      portraitId: h.portraitId,
      ...(h.weaponId ? { weaponId: h.weaponId } : {}),
    },
    companions: [...incoming.companions],
  };
}
/** Only the transport's authenticated seat is passed as owner; never trust an owner in a packet. */
export function applyLobbyIntent(
  previous: LobbyState,
  owner: 1 | 2,
  intent: LobbyIntent,
): LobbyState {
  const s = structuredClone(previous),
    i = (owner - 1) as 0 | 1;
  if (!intent || ![1, 2].includes(owner))
    throw Error("Commande du salon invalide.");
  if (intent.kind === "join") {
    if (owner !== 2 || s.stage !== "factions" || s.names[1]) return previous;
    s.names[1] = playerName(intent.name);
  } else {
    if (!s.names[i]) throw Error("Rejoignez d’abord le salon avec votre nom.");
    if (intent.kind === "pawn-variant") {
      if (
        s.stage !== "factions" ||
        !["bases", "animals", "standards"].includes(intent.variant)
      )
        throw Error("Variante de pion indisponible.");
      if (s.pawnVariant === intent.variant) return previous;
      s.pawnVariant = intent.variant;
    } else if (intent.kind === "pawn-drag") {
      if (s.stage !== "factions") return previous;
      const p = intent.position;
      if (
        p &&
        (!Number.isFinite(p.x) ||
          !Number.isFinite(p.y) ||
          p.x < 0 ||
          p.x > 1 ||
          p.y < 0 ||
          p.y > 1)
      )
        throw Error("Position du pion invalide.");
      (s.pawnDrags ??= [null, null])[i] = p ? { x: p.x, y: p.y } : null;
    } else if (intent.kind === "choose") {
      if (s.stage !== "factions")
        throw Error("Le choix des factions est verrouillé.");
      if (
        intent.faction !== null &&
        intent.faction !== "north" &&
        intent.faction !== "knight"
      )
        throw Error("Faction inconnue.");
      if (intent.faction && s.choices[i === 0 ? 1 : 0] === intent.faction)
        throw Error("Ce camp est déjà réservé par votre partenaire.");
      const wasDragging = !!s.pawnDrags?.[i];
      (s.pawnDrags ??= [null, null])[i] = null;
      if (s.choices[i] === intent.faction) {
        if (!wasDragging) return previous;
        s.revision++;
        return s;
      }
      s.choices[i] = intent.faction;
      s.assignment++;
      s.ready = [false, false];
      s.confirmed = [false, false];
    } else if (intent.kind === "ready") {
      if (
        s.stage !== "factions" ||
        intent.assignment !== s.assignment ||
        !complementaryFactions(s)
      )
        throw Error(
          "Choisissez chacun une faction différente avant de continuer.",
        );
      s.ready[i] = true;
      if (s.ready.every(Boolean)) s.stage = "confirm";
    } else if (intent.kind === "confirm") {
      if (
        s.stage !== "confirm" ||
        intent.assignment !== s.assignment ||
        !complementaryFactions(s)
      )
        throw Error(
          "La répartition a changé. Vérifiez à nouveau les factions.",
        );
      s.confirmed[i] = true;
      if (s.confirmed.every(Boolean)) s.stage = "creation";
    } else if (intent.kind === "back") {
      if (s.stage !== "confirm") throw Error("Retour indisponible.");
      s.stage = "factions";
      s.assignment++;
      s.ready = [false, false];
      s.confirmed = [false, false];
    } else if (intent.kind === "color") {
      if (s.stage !== "creation" || s.parties[i])
        throw Error("Votre groupe est déjà validé.");
      if (
        !isTeamColor(intent.color) ||
        intent.color === s.colors[i === 0 ? "player2" : "player1"]
      )
        throw Error(
          "Les deux joueurs doivent choisir des couleurs différentes.",
        );
      s.colors = normalizeTeamColors({
        ...s.colors,
        [i === 0 ? "player1" : "player2"]: intent.color,
      });
    } else if (intent.kind === "party") {
      if (s.stage !== "creation" || intent.assignment !== s.assignment)
        throw Error("La création de cette équipe n’est plus disponible.");
      if (s.parties[i]) return previous;
      s.parties[i] = validateParty(s, i, intent.party);
      if (s.parties.every(Boolean)) s.stage = "starting";
    } else throw Error("Commande du salon inconnue.");
  }
  s.revision++;
  return s;
}
