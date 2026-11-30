import {
  complementaryFactions,
  type LobbyState,
  type LobbyIntent,
} from "../network/lobby";
const esc = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const factionName = (f: string | null) =>
  f === "north"
    ? "les Vikings"
    : f === "knight"
      ? "les Chevaliers"
      : "aucune faction";
function piece(owner: 1 | 2) {
  return owner === 1
    ? `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="crown-metal"><stop stop-color="#fff5bd"/><stop offset=".45" stop-color="#d4a84e"/><stop offset=".75" stop-color="#825521"/><stop offset="1" stop-color="#f3d37e"/></linearGradient></defs><ellipse cx="50" cy="84" rx="41" ry="12" fill="#24190f"/><ellipse cx="50" cy="78" rx="39" ry="12" fill="url(#crown-metal)"/><path d="M18 37L34 47L50 22L67 47L83 36L75 68Q50 79 25 68Z" fill="url(#crown-metal)" stroke="#513819" stroke-width="3"/><path d="M26 61Q50 72 75 61V71Q50 82 25 71Z" fill="#bd8a38" stroke="#513819" stroke-width="2"/><path d="M28 66Q50 76 72 66" fill="none" stroke="#fff0ab" stroke-width="3"/><circle cx="50" cy="53" r="5" fill="#477887" stroke="#ffe2a1" stroke-width="2"/></svg>`
    : `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="ring-metal"><stop stop-color="#f3f5ef"/><stop offset=".4" stop-color="#a3b5bb"/><stop offset=".7" stop-color="#526673"/><stop offset="1" stop-color="#d9e3df"/></linearGradient></defs><ellipse cx="50" cy="84" rx="41" ry="12" fill="#17212b"/><ellipse cx="50" cy="78" rx="39" ry="12" fill="url(#ring-metal)"/><ellipse cx="50" cy="53" rx="24" ry="30" fill="none" stroke="#32424d" stroke-width="15"/><ellipse cx="48" cy="51" rx="24" ry="29" fill="none" stroke="url(#ring-metal)" stroke-width="10"/><path d="M30 22L50 13L69 25L66 43L46 50L28 38Z" fill="url(#ring-metal)" stroke="#344b58" stroke-width="3"/><path d="M37 24L51 19L62 28L59 38L46 43L35 35Z" fill="#748697" stroke="#d7e5df" stroke-width="2"/><path d="M39 28L56 35M56 25L43 37" stroke="#ebeddd" stroke-width="2"/></svg>`;
}
const landingDuration = 520;
const landings = new WeakMap<
  HTMLElement,
  { code: string; choices: LobbyState["choices"]; started: [number, number] }
>();
let draggingRoot: HTMLElement | undefined;
let deferredRender: (() => void) | undefined;
export function renderCooperativeLobby(
  root: HTMLElement,
  s: LobbyState,
  owner: 1 | 2,
  code: string,
  connected: boolean,
  send: (i: LobbyIntent) => void,
) {
  if (draggingRoot === root && root.querySelector(".dragging-pawn")) {
    deferredRender = () =>
      renderCooperativeLobby(root, s, owner, code, connected, send);
    return;
  }
  if (draggingRoot === root) {
    draggingRoot = undefined;
    deferredRender = undefined;
  }
  const now = performance.now(),
    previous = landings.get(root);
  const started: [number, number] =
    previous?.code === code ? [...previous.started] : [-Infinity, -Infinity];
  for (const seat of [0, 1] as const)
    if (
      previous?.code === code &&
      s.choices[seat] !== null &&
      previous.choices[seat] !== s.choices[seat]
    )
      started[seat] = now;
  landings.set(root, { code, choices: [...s.choices], started });
  const isLanding = (seat: 1 | 2) =>
    s.choices[seat - 1] !== null && now - started[seat - 1] < landingDuration;
  const landingStyle = (seat: 1 | 2) =>
    isLanding(seat)
      ? `style="--pawn-landing-delay:-${Math.max(0, now - started[seat - 1])}ms"`
      : "";
  const zoneLanding = (f: string) =>
    ([1, 2] as const).some(
      (seat) => s.choices[seat - 1] === f && isLanding(seat),
    );
  const pawn = (seat: 1 | 2) =>
    `<button class="lobby-pawn pawn-${seat}${isLanding(seat) ? " pawn-landing" : ""}" ${landingStyle(seat)} data-pawn="${seat}" ${seat !== owner ? 'aria-disabled="true"' : ""} aria-label="${seat === 1 ? "Couronne" : "Chevalière"} de ${esc(s.names[seat - 1] ?? "votre partenaire")}${seat === owner ? ", votre pion" : ""}">${piece(seat)}<span>${esc(s.names[seat - 1] ?? "En attente…")}</span>${seat === owner ? "<small>Votre pion</small>" : ""}</button>`;
  root.innerHTML = `<main class="shared-faction-lobby"><header><div><span class="eyebrow">VOTRE AVENTURE À DEUX</span><h1>Choisissez votre camp</h1></div><div class="lobby-room">Salon <strong>${code}</strong><button data-action="coop-copy">Copier</button><button data-action="coop-menu">Salon</button></div></header><div class="lobby-factions">${(
    ["north", "knight"] as const
  )
    .map(
      (f) =>
        `<section class="lobby-faction faction-${f}${zoneLanding(f) ? " faction-landing" : ""}" data-drop-faction="${f}" aria-label="${factionName(f)}"><div class="faction-group-art" aria-hidden="true"></div><div class="lobby-faction-heading"><h2>${f === "north" ? "Les Vikings" : "Les Chevaliers"}</h2><button data-lobby-choose="${f}" ${s.stage !== "factions" || !connected ? "disabled" : ""}>Placer mon pion ici</button></div><div class="faction-pawns">${(
          [1, 2] as const
        )
          .filter((n) => s.choices[n - 1] === f)
          .map(pawn)
          .join("")}</div></section>`,
    )
    .join(
      "",
    )}</div><footer><div class="pawn-tray" aria-label="Pions à placer">${(
    [1, 2] as const
  )
    .filter((n) => s.choices[n - 1] === null)
    .map(pawn)
    .join(
      "",
    )}</div><p class="lobby-help" role="status">${!connected ? "Partagez le code pour accueillir votre partenaire." : !s.names[1] ? "Votre partenaire rejoint le salon…" : complementaryFactions(s) ? "Chacun a son camp. Appuyez tous les deux sur Suivant." : s.choices[0] && s.choices[1] ? "Vous avez choisi le même camp. Placez vos pions dans deux factions différentes." : "Maintenez votre pion pour le glisser vers une faction, ou utilisez les boutons."}</p><div class="lobby-readiness">${([1, 2] as const).map((n) => `<span class="${s.ready[n - 1] ? "is-ready" : ""}">${esc(s.names[n - 1] ?? "Partenaire")} · ${s.ready[n - 1] ? "Prêt ✓" : "Choix en cours"}</span>`).join("")}</div><button class="primary lobby-next" data-lobby-next ${!connected || !complementaryFactions(s) || s.ready[owner - 1] ? "disabled" : ""}>${s.ready[owner - 1] ? "En attente de votre partenaire…" : "Suivant"}</button></footer>${s.stage === "confirm" ? `<div class="faction-confirm-overlay"><section class="modal" role="dialog" aria-modal="true" aria-label="Confirmer les factions"><span class="eyebrow">RÉPARTITION DES ÉQUIPES</span><h2>Cette répartition vous convient ?</h2>${([1, 2] as const).map((n) => `<p><strong>${esc(s.names[n - 1]!)}</strong> prendra ${factionName(s.choices[n - 1])}.${s.confirmed[n - 1] ? " ✓" : ""}</p>`).join("")}<p>Les deux joueurs doivent valider.</p><button class="primary" data-lobby-confirm ${s.confirmed[owner - 1] ? "disabled" : ""}>${s.confirmed[owner - 1] ? "En attente de l’autre validation…" : "Valider les factions"}</button><button data-lobby-back>Modifier la répartition</button></section></div>` : ""}</main>`;
  root.querySelectorAll<HTMLButtonElement>("[data-lobby-choose]").forEach(
    (b) =>
      (b.onclick = () =>
        send({
          kind: "choose",
          faction: b.dataset.lobbyChoose as "north" | "knight",
        })),
  );
  root.querySelector<HTMLButtonElement>("[data-lobby-next]")!.onclick = () =>
    send({ kind: "ready", assignment: s.assignment });
  root
    .querySelector<HTMLButtonElement>("[data-lobby-confirm]")
    ?.addEventListener("click", () =>
      send({ kind: "confirm", assignment: s.assignment }),
    );
  root
    .querySelector<HTMLButtonElement>("[data-lobby-back]")
    ?.addEventListener("click", () => send({ kind: "back" }));
  const own = root.querySelector<HTMLButtonElement>(`[data-pawn="${owner}"]`);
  if (!own || s.stage !== "factions" || !connected) return;
  let dragging = false;
  own.onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragging = true;
    draggingRoot = root;
    own.setPointerCapture(e.pointerId);
    own.classList.add("dragging-pawn");
    own.style.left = `${e.clientX - 65}px`;
    own.style.top = `${e.clientY - 62}px`;
  };
  own.onpointermove = (e) => {
    if (dragging) {
      own.style.left = `${e.clientX - 65}px`;
      own.style.top = `${e.clientY - 62}px`;
      const over = document
        .elementsFromPoint(e.clientX, e.clientY)
        .map((el) => el.closest<HTMLElement>("[data-drop-faction]"))
        .find(Boolean);
      root
        .querySelectorAll("[data-drop-faction]")
        .forEach((zone) => zone.classList.toggle("pawn-hover", zone === over));
    }
  };
  const stop = (e: PointerEvent, drop: boolean) => {
    if (!dragging) return;
    dragging = false;
    const zone = drop
      ? document
          .elementsFromPoint(e.clientX, e.clientY)
          .map((el) => el.closest<HTMLElement>("[data-drop-faction]"))
          .find(Boolean)
      : undefined;
    root
      .querySelectorAll(".pawn-hover")
      .forEach((zone) => zone.classList.remove("pawn-hover"));
    own.classList.remove("dragging-pawn");
    own.style.removeProperty("left");
    own.style.removeProperty("top");
    if (own.hasPointerCapture(e.pointerId))
      own.releasePointerCapture(e.pointerId);
    draggingRoot = undefined;
    const pending = deferredRender;
    deferredRender = undefined;
    pending?.();
    if (drop)
      send({
        kind: "choose",
        faction:
          (zone?.dataset.dropFaction as "north" | "knight" | undefined) ?? null,
      });
  };
  own.onpointerup = (e) => stop(e, true);
  own.onpointercancel = (e) => stop(e, false);
}
