import wolf from "../assets/ui/lobby-pawns/wolf.png?url";
import bear from "../assets/ui/lobby-pawns/bear.png?url";
import art from "../assets/ui/council-hall.webp?url";
import scale from "../assets/ui/council-scale.webp?url";
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function renderScaleVote(
  root: HTMLElement,
  options: {
    question: string;
    answers: [string, string];
    votes: Partial<Record<1 | 2, 0 | 1>>;
    names: [string, string];
    owner?: 1 | 2;
    confirmed?: boolean;
    onVote: (owner: 1 | 2, choice: 0 | 1) => void;
    onConfirm: () => void;
  },
) {
  const priorBalance = Number(
    root.querySelector<HTMLElement>(".scale-vote")?.dataset.balance ?? 0,
  );
  const { votes, owner } = options;
  const agreed = votes[1] !== undefined && votes[1] === votes[2];
  const counts = [0, 0];
  for (const v of Object.values(votes)) counts[v]++;
  const difference = counts[0] - counts[1];
  root.innerHTML = `<section class="scale-vote" role="dialog" aria-label="Vote commun" style="--vote-art:url('${art}');--scale-art:url('${scale}');--balance:${difference}" data-balance="${difference}"><div class="scale-apparatus"><div class="scale-paint scale-pedestal" aria-hidden="true"></div><div class="scale-paint scale-pan-left" aria-hidden="true"></div><div class="scale-paint scale-pan-right" aria-hidden="true"></div><div class="scale-paint scale-beam" aria-hidden="true"></div>${options.answers
    .map(
      (answer, i) =>
        `<article class="scale-answer scale-answer-${i}" data-vote-answer="${i === 0 ? "travelers" : "storm"}" data-scale-drop="${i}"><div class="scale-pawns">${([1, 2] as const).map((n) => (votes[n] === i ? pawn(n) : "")).join("")}</div></article>`,
    )
    .join("")}</div><h2>${esc(options.question)}</h2>${options.answers
    .map(
      (answer, i) =>
        `<div class="scale-caption scale-caption-${i}"><h3>${esc(answer)}</h3>${(
          [1, 2] as const
        )
          .filter((n) => !owner || n === owner)
          .map(
            (n) =>
              `<button data-patrol-owner="${n}" data-patrol-choice="${i === 0 ? "travelers" : "storm"}" data-scale-choose="${i}" aria-pressed="${votes[n] === i}">${esc(options.names[n - 1])} · Choisir</button>`,
          )
          .join("")}</div>`,
    )
    .join(
      "",
    )}<div class="scale-rest">${([1, 2] as const).map((n) => (votes[n] === undefined ? pawn(n) : "")).join("")}</div><footer><p role="status">${agreed ? "Accord trouvé." : votes[1] !== undefined && votes[2] !== undefined ? "Vous avez choisi deux réponses différentes." : "Déposez vos socles sur les plateaux."}</p><button class="primary patrol-confirm" data-patrol-confirm ${!agreed || options.confirmed ? "disabled" : ""}>${options.confirmed ? "En attente…" : "Valider"}</button></footer></section>`;
  if (
    priorBalance !== difference &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    for (const [selector, factor] of [
      [".scale-pan-left, .scale-answer-0 .scale-pawns", 1.25],
      [".scale-pan-right, .scale-answer-1 .scale-pawns", -1.25],
    ] as const) {
      root
        .querySelectorAll<HTMLElement>(selector)
        .forEach((el) =>
          el.animate(
            [
              { transform: `translateY(${priorBalance * factor}vh)` },
              { transform: `translateY(${difference * factor}vh)` },
            ],
            { duration: 650, easing: "cubic-bezier(.22,.7,.25,1)" },
          ),
        );
    }
    root
      .querySelector<HTMLElement>(".scale-beam")!
      .animate(
        [
          { transform: `rotate(${priorBalance * -1.5}deg)` },
          { transform: `rotate(${difference * -1.5}deg)` },
        ],
        { duration: 650, easing: "cubic-bezier(.22,.7,.25,1)" },
      );
  }
  function pawn(n: 1 | 2) {
    return `<button class="scale-pawn" data-vote-player="${n}" draggable="${!owner || owner === n}" ${owner && owner !== n ? "disabled" : ""} aria-label="Socle ${n === 1 ? "loup" : "ours"} de ${esc(options.names[n - 1])}"><img draggable="false" src="${n === 1 ? wolf : bear}" alt=""><span>${esc(options.names[n - 1])}</span></button>`;
  }
  root.querySelectorAll<HTMLElement>("[data-scale-choose]").forEach(
    (b) =>
      (b.onclick = (e) => {
        e.stopPropagation();
        options.onVote(
          Number(b.dataset.patrolOwner) as 1 | 2,
          Number(b.dataset.scaleChoose) as 0 | 1,
        );
      }),
  );
  root.querySelector<HTMLButtonElement>("[data-patrol-confirm]")!.onclick = (
    e,
  ) => {
    e.stopPropagation();
    if (agreed && !options.confirmed) options.onConfirm();
  };
  root.querySelectorAll<HTMLElement>("[data-scale-drop]").forEach((z) => {
    z.ondragover = (e) => e.preventDefault();
    z.ondrop = (e) => {
      e.preventDefault();
      const n = Number(e.dataTransfer?.getData("text/plain")) as 1 | 2;
      if ([1, 2].includes(n) && (!owner || owner === n))
        options.onVote(n, Number(z.dataset.scaleDrop) as 0 | 1);
    };
  });
  root.querySelectorAll<HTMLElement>("[data-vote-player]").forEach((p) => {
    const n = Number(p.dataset.votePlayer) as 1 | 2;
    if (owner && owner !== n) return;
    p.ondragstart = (e) => e.dataTransfer?.setData("text/plain", String(n));
    let active = false;
    p.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      active = true;
      p.setPointerCapture(e.pointerId);
      p.classList.add("dragging");
    };
    p.onpointermove = (e) => {
      if (!active) return;
      p.style.position = "fixed";
      p.style.left = e.clientX + "px";
      p.style.top = e.clientY + "px";
      p.style.transform = "translate(-50%,-50%)";
    };
    p.onpointerup = (e) => {
      if (!active) return;
      active = false;
      const z = document
        .elementsFromPoint(e.clientX, e.clientY)
        .map((x) => x.closest<HTMLElement>("[data-scale-drop]"))
        .find(Boolean);
      p.classList.remove("dragging");
      p.removeAttribute("style");
      if (p.hasPointerCapture(e.pointerId))
        p.releasePointerCapture(e.pointerId);
      if (z) options.onVote(n, Number(z.dataset.scaleDrop) as 0 | 1);
    };
    p.onpointercancel = () => {
      active = false;
      p.classList.remove("dragging");
      p.removeAttribute("style");
    };
  });
}
