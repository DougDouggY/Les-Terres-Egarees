import {
  complementaryFactions,
  type LobbyState,
  type LobbyIntent,
} from "../network/lobby";
import art from "../assets/ui/cooperative-factions.png";
import cheerArt from "../assets/ui/cooperative-factions-cheer.png";
import wolf from "../assets/ui/lobby-pawns/wolf.png";
import bear from "../assets/ui/lobby-pawns/bear.png";
import dais from "../assets/ui/lobby-dais.png";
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
const reactionDuration = 1600;
const reactions = new WeakMap<
  HTMLElement,
  {
    code: string;
    choices: LobbyState["choices"];
    started: { north: number; knight: number };
  }
>();
function factionReactions(root: HTMLElement, s: LobbyState, code: string) {
  const previous = reactions.get(root);
  const started =
    previous?.code === code
      ? { ...previous.started }
      : { north: -Infinity, knight: -Infinity };
  if (previous?.code === code)
    for (const i of [0, 1] as const) {
      const faction = s.choices[i];
      if (faction && faction !== previous.choices[i])
        started[faction] = performance.now();
    }
  reactions.set(root, { code, choices: [...s.choices], started });
  return started;
}
function showReactions(
  root: HTMLElement,
  started: { north: number; knight: number },
) {
  for (const f of ["north", "knight"] as const) {
    const el = root.querySelector<SVGElement>(`.faction-${f} .faction-cheer`);
    if (!el) continue;
    const elapsed = performance.now() - started[f];
    const active = elapsed < reactionDuration;
    if (!active) el.classList.remove("is-cheering");
    else if (el.dataset.reactionStart !== String(started[f])) {
      if (el.classList.contains("is-cheering")) {
        el.classList.remove("is-cheering");
        el.getBoundingClientRect();
      }
      el.dataset.reactionStart = String(started[f]);
      el.style.setProperty("--cheer-delay", `-${Math.max(0, elapsed)}ms`);
      el.classList.add("is-cheering");
    }
  }
}

let draggingRoot: HTMLElement | undefined;
let deferredRender: (() => void) | undefined;
function piece(seat: 1 | 2) {
  return `<img class="pawn-figure" src="${seat === 1 ? wolf : bear}" alt="">`;
}
export function renderCooperativeLobby(
  root: HTMLElement,
  s: LobbyState,
  owner: 1 | 2,
  code: string,
  connected: boolean,
  send: (i: LobbyIntent, seat?: 1 | 2) => void,
  local = false,
) {
  const cheers = factionReactions(root, s, code);
  const prior = latest.get(root);
  const peerBefore = root
    .querySelector<HTMLElement>(`[data-pawn="${3 - owner}"]`)
    ?.getBoundingClientRect();
  latest.set(root, s);
  if (draggingRoot === root && root.querySelector(".dragging-pawn")) {
    showReactions(root, cheers);
    deferredRender = () =>
      renderCooperativeLobby(root, s, owner, code, connected, send, local);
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
    previous = landings.get(root);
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
  const landing = (seat: 1 | 2) => now - started[seat - 1] < 750;
  const pawn = (seat: 1 | 2) => {
    const f = s.choices[seat - 1],
      p = s.pawnDrags?.[seat - 1],
      remote = seat !== owner && p;
    return `<div class="pawn-slot ${f ? `chosen-${f}` : "neutral-pawn"}" data-slot="${seat}"><button class="lobby-pawn pawn-${seat} variant-animals${landing(seat) ? " pawn-landing" : ""}${remote ? " remote-drag" : ""}" style="--pawn-landing-delay:-${Number.isFinite(started[seat - 1]) ? Math.max(0, now - started[seat - 1]) : 0}ms;${remote ? `left:${p.x * 100}vw;top:${p.y * 100}vh;` : ""}" data-pawn="${seat}" ${!local && seat !== owner ? 'aria-disabled="true"' : ""} aria-label="${seat === 1 ? "Loup" : "Ours"} de ${esc(s.names[seat - 1] ?? "votre partenaire")}${seat === owner ? ", votre pion" : ""}"><span class="pawn-model">${piece(seat)}</span><span>${esc(s.names[seat - 1] ?? "")}</span></button></div>`;
  };
  root.innerHTML = `<main class="shared-faction-lobby" data-pawn-variant="animals"><header><h1>Choisissez votre camp</h1></header><div class="lobby-factions">${(["north", "knight"] as const).map((f) => `<section class="lobby-faction faction-${f}" data-drop-faction="${f}" data-lobby-choose="${f}" tabindex="0" role="button" aria-label="Choisir ${factionName(f)}"><div class="faction-group-art" aria-hidden="true"><svg class="faction-rest" viewBox="0 0 768 1024" preserveAspectRatio="xMidYMin slice"><defs><clipPath id="faction-art-${f}"><rect width="768" height="1024"/></clipPath></defs><g clip-path="url(#faction-art-${f})"><image href="${art}" x="${f === "north" ? 0 : -768}" width="1536" height="1024"/></g></svg><svg class="faction-cheer" viewBox="0 0 768 1024" preserveAspectRatio="xMidYMin slice"><g clip-path="url(#faction-art-${f})"><image href="${cheerArt}" x="${f === "north" ? 0 : -768}" width="1536" height="1024"/></g></svg></div><div class="lobby-faction-heading"><h2>${f === "north" ? "Les Vikings" : "Les Chevaliers"}</h2></div></section>`).join("")}</div><div class="lobby-pieces">${pawn(1)}${pawn(2)}</div><footer class="lobby-dais" data-drop-neutral aria-label="Estrade des joueurs"><img class="lobby-dais-art" src="${dais}" alt=""><div class="dais-rests"><button data-lobby-rest="1" aria-label="Replacer le loup sur l’estrade" ${!local && owner !== 1 ? "disabled" : ""}></button><button data-lobby-rest="2" aria-label="Replacer l’ours sur l’estrade" ${!local && owner !== 2 ? "disabled" : ""}></button></div><div class="dais-controls"><div class="lobby-room" ${local ? "hidden" : ""}>Salon <strong>${esc(code)}</strong><button data-action="coop-copy">Copier</button></div><button class="primary lobby-next" data-lobby-next ${!connected || !complementaryFactions(s) || s.ready[owner - 1] ? "disabled" : ""}>${s.ready[owner - 1] ? "En attente…" : "Suivant"}</button></div>${s.choices[0] && s.choices[0] === s.choices[1] ? '<p class="lobby-conflict" role="status">Choisissez chacun une équipe différente.</p>' : ""}</footer>${s.stage === "confirm" ? `<div class="faction-confirm-overlay"><section class="modal" role="dialog" aria-modal="true" aria-label="Confirmer les factions"><h2>Cette répartition vous convient ?</h2>${([1, 2] as const).map((n) => `<p><strong>${esc(s.names[n - 1]!)}</strong> prendra ${factionName(s.choices[n - 1])}.${s.confirmed[n - 1] ? " ✓" : ""}</p>`).join("")}<button class="primary" data-lobby-confirm ${s.confirmed[owner - 1] ? "disabled" : ""}>${s.confirmed[owner - 1] ? "En attente…" : "Valider les factions"}</button><button data-lobby-back>Modifier la répartition</button></section></div>` : ""}</main>`;
  showReactions(root, cheers);
  root.querySelectorAll<HTMLElement>("[data-lobby-choose]").forEach((el) => {
    const choose = () => {
      if (s.stage === "factions")
        send({
          kind: "choose",
          faction: el.dataset.lobbyChoose as "north" | "knight",
        });
    };
    el.onclick = choose;
    el.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        choose();
      }
    };
  });
  root
    .querySelector(`[data-lobby-rest="${owner}"]`)
    ?.addEventListener("click", () => send({ kind: "choose", faction: null }));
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
  const bindPawn = (owner: 1 | 2) => {
    const dispatch = (i: LobbyIntent) => send(i, owner);
    const own = root.querySelector<HTMLButtonElement>(`[data-pawn="${owner}"]`);
    if (!own || s.stage !== "factions") return;
    let dragging = false,
      lastSent = 0,
      origin: { x: number; y: number } | undefined;
    const publish = (e: PointerEvent) => {
      lastSent = performance.now();
      dispatch({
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
        .forEach((z) => z.classList.toggle("pawn-hover", z === over));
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
      const neutral =
        drop &&
        document
          .elementsFromPoint(e.clientX, e.clientY)
          .some((el) => el.closest("[data-drop-neutral]"));
      root
        .querySelectorAll(".pawn-hover")
        .forEach((z) => z.classList.remove("pawn-hover"));
      if (own.hasPointerCapture(e.pointerId))
        own.releasePointerCapture(e.pointerId);
      if (f || neutral) {
        own.classList.remove("dragging-pawn");
        draggingRoot = undefined;
        const pending = deferredRender;
        deferredRender = undefined;
        pending?.();
        dispatch({ kind: "choose", faction: neutral ? null : f! });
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
          dispatch({ kind: "pawn-drag", position: null });
        }, 180);
      }
    };
    own.onpointerup = (e) => stop(e, true);
    own.onpointercancel = (e) => stop(e, false);
  };
  bindPawn(owner);
  if (local) {
    bindPawn((3 - owner) as 1 | 2);
    root
      .querySelector(`[data-lobby-rest="${3 - owner}"]`)
      ?.addEventListener("click", () =>
        send({ kind: "choose", faction: null }, (3 - owner) as 1 | 2),
      );
  }
}
