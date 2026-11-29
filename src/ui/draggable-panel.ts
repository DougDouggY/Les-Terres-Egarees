type Position = { x: number; y: number };
let position: Position | undefined;
/** Border-only dragging keeps inventory buttons and portrait tooltips interactive. */
export function bindDraggableCharacter(panel: HTMLElement | null) {
  if (!panel) return;
  const place = (p: Position) => {
    const r = panel.getBoundingClientRect();
    position = {
      x: Math.max(0, Math.min(innerWidth - r.width, p.x)),
      y: Math.max(0, Math.min(innerHeight - r.height, p.y)),
    };
    panel.style.left = `${position.x}px`;
    panel.style.top = `${position.y}px`;
    panel.style.right = "auto";
    panel.style.bottom = "auto";
    panel.style.transform = "none";
  };
  if (position) place(position);
  let drag: { id: number; x: number; y: number; origin: Position } | undefined;
  panel.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || (e.target as Element).closest("button,input,select"))
      return;
    const r = panel.getBoundingClientRect();
    if (
      Math.min(
        e.clientX - r.left,
        r.right - e.clientX,
        e.clientY - r.top,
        r.bottom - e.clientY,
      ) > 14
    )
      return;
    e.preventDefault();
    e.stopPropagation();
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      origin: { x: r.left, y: r.top },
    };
    panel.setPointerCapture(e.pointerId);
    panel.classList.add("dragging");
  });
  panel.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    place({
      x: drag.origin.x + e.clientX - drag.x,
      y: drag.origin.y + e.clientY - drag.y,
    });
  });
  const end = () => {
    drag = undefined;
    panel.classList.remove("dragging");
  };
  panel.addEventListener("pointerup", end);
  panel.addEventListener("pointercancel", end);
}
