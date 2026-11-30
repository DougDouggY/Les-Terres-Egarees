import {
  complementaryFactions,
  type LobbyState,
  type LobbyIntent,
  type PawnVariant,
} from "../network/lobby";
import art from "../assets/ui/cooperative-factions.png";
import bronze from "../assets/ui/lobby-pawns/base-bronze.png";
import silver from "../assets/ui/lobby-pawns/base-silver.png";
import sword from "../assets/ui/lobby-pawns/sword.png";
import axe from "../assets/ui/lobby-pawns/axe.png";
import wolf from "../assets/ui/lobby-pawns/wolf.png";
import bear from "../assets/ui/lobby-pawns/bear.png";
import ochre from "../assets/ui/lobby-pawns/standard-ochre.png";
import slate from "../assets/ui/lobby-pawns/standard-slate.png";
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
const landings = new WeakMap<
  HTMLElement,
  { code: string; choices: LobbyState["choices"]; started: [number, number] }
>();
const latest = new WeakMap<HTMLElement, LobbyState>();
let draggingRoot: HTMLElement | undefined;
let deferredRender: (() => void) | undefined;
function piece(seat: 1 | 2, variant: PawnVariant, faction: string | null) {
  if (variant === "bases")
    return `<img class="pawn-base" src="${seat === 1 ? bronze : silver}" alt=""><img class="pawn-weapon" src="${faction === "north" ? axe : sword}" alt="" ${faction ? "" : "hidden"}>`;
  return `<img class="pawn-figure" src="${variant === "animals" ? (seat === 1 ? wolf : bear) : seat === 1 ? ochre : slate}" alt="">`;
}
export function renderCooperativeLobby(
  root: HTMLElement,
  s: LobbyState,
  owner: 1 | 2,
  code: string,
  connected: boolean,
  send: (i: LobbyIntent) => void,
) {
  const prior = latest.get(root);
  const peerBefore = root
    .querySelector<HTMLElement>(`[data-pawn="${3 - owner}"]`)
    ?.getBoundingClientRect();
  latest.set(root, s);
  if (draggingRoot === root && root.querySelector(".dragging-pawn")) {
    deferredRender = () =>
      renderCooperativeLobby(root, s, owner, code, connected, send);
    // Keep the partner's live position visible even during simultaneous dragging.
    const peer = root.querySelector<HTMLElement>(`[data-pawn="${3 - owner}"]`),
      p = s.pawnDrags?.[2 - owner];
    if (peer && p) {
      peer.classList.add("remote-drag");
      peer.style.left = `${p.x * 100}vw`;
      peer.style.top = `${p.y * 100}vh`;
    } else if (peer) {
      peer.classList.remove("remote-drag");
      peer.style.removeProperty("left");
      peer.style.removeProperty("top");
    }
    return;
  }
  draggingRoot = undefined;
  deferredRender = undefined;
  const now = performance.now(),
    previous = landings.get(root),
    variant = s.pawnVariant ?? "bases";
  const started: [number, number] =
    previous?.code === code ? [...previous.started] : [-Infinity, -Infinity];
  for (const i of [0, 1] as const)
    if (
      previous?.code === code &&
      (previous.choices[i] !== s.choices[i] ||
        (prior?.pawnDrags?.[i] && !s.pawnDrags?.[i]))
    )
      started[i] = now;
  landings.set(root, { code, choices: [...s.choices], started });
  const landing = (seat: 1 | 2) =>
    s.choices[seat - 1] !== null && now - started[seat - 1] < 650;
  const pawn = (seat: 1 | 2) => {
    const f = s.choices[seat - 1],
      retiring =
        !f &&
        previous?.code === code &&
        !!previous.choices[seat - 1] &&
        now - started[seat - 1] < 650,
      p = s.pawnDrags?.[seat - 1],
      remote = seat !== owner && p;
    const label =
      variant === "bases"
        ? "Socle"
        : variant === "animals"
          ? seat === 1
            ? "Loup"
            : "Ours"
          : "Étendard";
    return `<div class="pawn-slot ${f ? `chosen-${f}` : "neutral-pawn"}" data-slot="${seat}"><button class="lobby-pawn pawn-${seat} variant-${variant}${landing(seat) ? " pawn-landing" : ""}${remote ? " remote-drag" : ""}${retiring ? " pawn-retiring" : ""}" style="--pawn-landing-delay:-${Number.isFinite(started[seat - 1]) ? Math.max(0, now - started[seat - 1]) : 0}ms;${remote ? `left:${p.x * 100}vw;top:${p.y * 100}vh;` : ""}" data-pawn="${seat}" ${seat !== owner ? 'aria-disabled="true"' : ""} aria-label="${label} de ${esc(s.names[seat - 1] ?? "votre partenaire")}${seat === owner ? ", votre pion" : ""}"><span class="pawn-model">${piece(seat, variant, f ?? (retiring ? previous!.choices[seat - 1] : null))}</span><span>${esc(s.names[seat - 1] ?? "En attente…")}</span><small>${seat === owner ? "Votre pion" : "Partenaire"}${f ? ` · ${factionName(f)}` : ""}</small></button>${seat === owner && f && s.stage === "factions" ? '<button class="pawn-remove" data-pawn-remove>Retirer mon pion</button>' : ""}</div>`;
  };
  const blocked = (f: string) => s.choices[2 - owner] === f;
  root.innerHTML = `<main class="shared-faction-lobby" data-pawn-variant="${variant}"><header><span class="eyebrow">VOTRE AVENTURE À DEUX</span><h1>Choisissez votre camp</h1></header><div class="lobby-factions">${(["north", "knight"] as const).map((f) => `<section class="lobby-faction faction-${f}" data-drop-faction="${f}" aria-label="${factionName(f)}"><div class="faction-group-art" aria-hidden="true"><svg viewBox="0 0 768 1024" preserveAspectRatio="${f === "north" ? "xMaxYMid" : "xMinYMid"} meet"><defs><clipPath id="faction-art-${f}"><rect width="768" height="1024"/></clipPath></defs><g clip-path="url(#faction-art-${f})"><image href="${art}" x="${f === "north" ? 0 : -768}" width="1536" height="1024"/></g></svg></div><div class="lobby-faction-heading"><h2>${f === "north" ? "Les Vikings" : "Les Chevaliers"}</h2><button data-lobby-choose="${f}" ${s.stage !== "factions" || !connected || blocked(f) ? "disabled" : ""}>${blocked(f) ? "Camp réservé" : "Placer mon pion ici"}</button></div></section>`).join("")}</div><div class="lobby-pieces">${pawn(1)}${pawn(2)}</div><footer><div class="lobby-room">Salon <strong>${esc(code)}</strong><button data-action="coop-copy">Copier</button><button data-action="coop-menu">Salon</button></div><p class="lobby-help" role="status">${!connected ? "Partagez le code pour accueillir votre partenaire." : !s.names[1] ? "Votre partenaire rejoint le salon…" : complementaryFactions(s) ? "Chacun a son camp. Appuyez tous les deux sur Suivant." : "Glissez votre pion vers un camp libre, ou utilisez les boutons."}</p><div class="lobby-readiness">${([1, 2] as const).map((n) => `<span class="${s.ready[n - 1] ? "is-ready" : ""}">${esc(s.names[n - 1] ?? "Partenaire")} · ${s.ready[n - 1] ? "Prêt ✓" : "Choix en cours"}</span>`).join("")}</div><button class="primary lobby-next" data-lobby-next ${!connected || !complementaryFactions(s) || s.ready[owner - 1] ? "disabled" : ""}>${s.ready[owner - 1] ? "En attente de votre partenaire…" : "Suivant"}</button><label class="pawn-variant-picker">Essai des pions <select data-pawn-variant ${s.stage !== "factions" ? "disabled" : ""}>${(
    [
      ["bases", "A · Socles évolutifs"],
      ["animals", "B · Loup et ours"],
      ["standards", "C · Étendards"],
    ] as const
  )
    .map(
      ([v, n]) =>
        `<option value="${v}" ${variant === v ? "selected" : ""}>${n}</option>`,
    )
    .join(
      "",
    )}</select></label></footer>${s.stage === "confirm" ? `<div class="faction-confirm-overlay"><section class="modal" role="dialog" aria-modal="true" aria-label="Confirmer les factions"><span class="eyebrow">RÉPARTITION DES ÉQUIPES</span><h2>Cette répartition vous convient ?</h2>${([1, 2] as const).map((n) => `<p><strong>${esc(s.names[n - 1]!)}</strong> prendra ${factionName(s.choices[n - 1])}.${s.confirmed[n - 1] ? " ✓" : ""}</p>`).join("")}<p>Les deux joueurs doivent valider.</p><button class="primary" data-lobby-confirm ${s.confirmed[owner - 1] ? "disabled" : ""}>${s.confirmed[owner - 1] ? "En attente de l’autre validation…" : "Valider les factions"}</button><button data-lobby-back>Modifier la répartition</button></section></div>` : ""}</main>`;
  root.querySelectorAll<HTMLButtonElement>("[data-lobby-choose]").forEach(
    (b) =>
      (b.onclick = () =>
        send({
          kind: "choose",
          faction: b.dataset.lobbyChoose as "north" | "knight",
        })),
  );
  root.querySelector<HTMLSelectElement>("select[data-pawn-variant]")!.onchange =
    (e) =>
      send({
        kind: "pawn-variant",
        variant: (e.target as HTMLSelectElement).value as PawnVariant,
      });
  if (
    peerBefore &&
    prior?.pawnDrags?.[2 - owner] &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    const peer = root.querySelector<HTMLElement>(`[data-pawn="${3 - owner}"]`);
    if (peer) {
      const target = peer.getBoundingClientRect();
      const dx = peerBefore.x - target.x,
        dy = peerBefore.y - target.y;
      peer.animate(
        [{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }],
        { duration: 160, easing: "ease-out" },
      );
    }
  }
  root
    .querySelector("[data-pawn-remove]")
    ?.addEventListener("click", () => send({ kind: "choose", faction: null }));
  root
    .querySelector("[data-lobby-next]")!
    .addEventListener("click", () =>
      send({ kind: "ready", assignment: s.assignment }),
    );
  root
    .querySelector("[data-lobby-confirm]")
    ?.addEventListener("click", () =>
      send({ kind: "confirm", assignment: s.assignment }),
    );
  root
    .querySelector("[data-lobby-back]")
    ?.addEventListener("click", () => send({ kind: "back" }));
  const own = root.querySelector<HTMLButtonElement>(`[data-pawn="${owner}"]`);
  if (!own || s.stage !== "factions" || !connected) return;
  let dragging = false,
    lastSent = 0,
    origin: { x: number; y: number } | undefined;
  const publish = (e: PointerEvent) => {
    lastSent = performance.now();
    send({
      kind: "pawn-drag",
      position: {
        x: Math.max(0, Math.min(1, e.clientX / innerWidth)),
        y: Math.max(0, Math.min(1, e.clientY / innerHeight)),
      },
    });
  };
  own.onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const r = own.getBoundingClientRect();
    origin = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    dragging = true;
    draggingRoot = root;
    own.setPointerCapture(e.pointerId);
    own.classList.add("dragging-pawn");
    own.style.left = `${e.clientX}px`;
    own.style.top = `${e.clientY}px`;
    publish(e);
  };
  own.onpointermove = (e) => {
    if (!dragging) return;
    own.style.left = `${e.clientX}px`;
    own.style.top = `${e.clientY}px`;
    const over = document
      .elementsFromPoint(e.clientX, e.clientY)
      .map((el) => el.closest<HTMLElement>("[data-drop-faction]"))
      .find(Boolean);
    root
      .querySelectorAll<HTMLElement>("[data-drop-faction]")
      .forEach((z) =>
        z.classList.toggle(
          "pawn-hover",
          z === over && !blocked(z.dataset.dropFaction!),
        ),
      );
    if (performance.now() - lastSent > 180) publish(e);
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
    const f = zone?.dataset.dropFaction as "north" | "knight" | undefined;
    // Read the latest partner choice after simultaneous drags, rather than a stale render.
    const current = latest.get(root);
    const reserved = f && current?.choices[2 - owner] === f;
    root
      .querySelectorAll(".pawn-hover")
      .forEach((z) => z.classList.remove("pawn-hover"));
    if (own.hasPointerCapture(e.pointerId))
      own.releasePointerCapture(e.pointerId);
    if (f && !blocked(f) && !reserved) {
      own.classList.remove("dragging-pawn");
      draggingRoot = undefined;
      const pending = deferredRender;
      deferredRender = undefined;
      pending?.();
      send({ kind: "choose", faction: f });
    } else {
      own.classList.add("pawn-returning");
      if (origin) {
        own.style.left = `${origin.x}px`;
        own.style.top = `${origin.y}px`;
      }
      setTimeout(() => {
        own.classList.remove("dragging-pawn", "pawn-returning");
        draggingRoot = undefined;
        const pending = deferredRender;
        deferredRender = undefined;
        pending?.();
        send({ kind: "pawn-drag", position: null });
      }, 180);
    }
  };
  own.onpointerup = (e) => stop(e, true);
  own.onpointercancel = (e) => stop(e, false);
}
