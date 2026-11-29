import { trophyEvent } from "./trophy-events";
import { campSlots } from "./camp-battle";
import type { Campaign, Unit, Cell } from "./types";
import { arrivalFootprints, currentMapId } from "./active-map";
import { requireOwnTurn } from "./equipment";
export function wreckName(cell: Pick<Cell, "terrain" | "prop">) {
  return cell.terrain === "arrival"
    ? cell.prop?.sector === 1
      ? "Épave de Drakkar"
      : "Convoi détruit"
    : undefined;
}
function site(u: Unit) {
  return arrivalFootprints.find((f) => f.x === u.x && f.y === u.y);
}
export function canSearchWreck(s: Campaign, u: Unit) {
  const f = site(u);
  return (
    !!f &&
    currentMapId === "prologue" &&
    !s.sandbox &&
    !s.unitReview &&
    !s.forestChapter &&
    s.phase === "battle" &&
    !s.scene &&
    u.hp > 0 &&
    u.owner !== 0 &&
    !u.campAlly &&
    !s.events.includes(`wreck-searched-${f.sector}`)
  );
}
export function searchWreck(s: Campaign, u: Unit) {
  requireOwnTurn(s, u);
  if (!canSearchWreck(s, u)) throw Error("Rien à fouiller ici.");
  if (campSlots(u) === 0)
    throw Error("Inventaire plein : aucune place pour ce bandage.");
  const f = site(u)!;
  s.events.push(`wreck-searched-${f.sector}`);
  u.potions++;
  trophyEvent(s, "wreck", 1, u.owner);
  s.committedMove = u.id;
  return "Vous trouvez un bandage encore utilisable.";
}
