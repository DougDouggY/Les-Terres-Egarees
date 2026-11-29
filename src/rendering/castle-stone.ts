const textures = new WeakMap<HTMLImageElement, HTMLCanvasElement[]>();
function materials(atlas: HTMLImageElement) {
  let cached = textures.get(atlas);
  if (cached) return cached;
  const vertical = document.createElement("canvas"),
    horizontal = document.createElement("canvas"),
    face = document.createElement("canvas");
  vertical.width = 64;
  vertical.height = 128;
  vertical.getContext("2d")!.drawImage(atlas, 340, 0, 96, 256, 0, 0, 64, 128);
  horizontal.width = 128;
  horizontal.height = 64;
  const h = horizontal.getContext("2d")!;
  h.translate(0, 64);
  h.rotate(-Math.PI / 2);
  h.drawImage(vertical, 0, 0);
  face.width = 128;
  face.height = 84;
  face.getContext("2d")!.drawImage(atlas, 0, 104, 192, 112, 0, 0, 128, 84);
  cached = [vertical, horizontal, face];
  textures.set(atlas, cached);
  return cached;
}
/** Chapter-II materials. A two-cell wall has one cap and a continuous lower facade. */
export function paintCastleStone(
  c: CanvasRenderingContext2D,
  atlas: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  coping = false,
) {
  const [vertical, horizontal, face] = materials(atlas);
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.translate(x, y);
  c.scale(w / 64, w / 64);
  c.fillStyle = c.createPattern(coping ? vertical : face, "repeat")!;
  c.fillRect(0, 0, 64, (h * 64) / w);
  if (!coping) {
    c.drawImage(
      horizontal,
      (Math.round(x / w) % 2) * 64,
      0,
      64,
      46,
      0,
      0,
      64,
      16,
    );
    c.fillStyle = "#e2d2aa90";
    c.fillRect(0, 0, 64, 2);
    c.fillStyle = "#343b3190";
    c.fillRect(0, 16, 64, 1);
  }
  c.restore();
}
