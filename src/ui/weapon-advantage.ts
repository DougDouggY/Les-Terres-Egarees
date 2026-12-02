import arrow from "../assets/ui/weapon-advantage.webp?url";
export function weaponAdvantageMarkup(n: number) {
  return n
    ? `<img class="weapon-advantage ${n < 0 ? "inferior" : "superior"}" src="${arrow}" alt="${n > 0 ? "Avantage" : "Désavantage"} d’arme" title="${n > 0 ? "Avantage" : "Désavantage"} d’arme">`
    : "";
}
