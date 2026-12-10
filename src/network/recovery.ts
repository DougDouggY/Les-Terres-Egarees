const key = "lte-coop-recovery";
export const gameBuild =
  typeof window === "undefined"
    ? "test"
    : import.meta.env.VITE_APP_REVISION || "local";

export type RecoverySeat = {
  code: string;
  owner: 1 | 2;
  member: string;
  token: string;
  relay: string;
  build: string;
};

export function recoverySeat(): RecoverySeat | undefined {
  try {
    const seat = JSON.parse(localStorage.getItem(key) ?? "null");
    if (
      seat &&
      /^[A-Z0-9]{4,10}$/.test(seat.code) &&
      (seat.owner === 1 || seat.owner === 2) &&
      /^[a-f0-9-]{36}$/.test(seat.member) &&
      /^[a-f0-9-]{36}$/.test(seat.token) &&
      typeof seat.relay === "string" &&
      typeof seat.build === "string"
    )
      return seat;
  } catch {}
}

export function rememberSeat(seat: RecoverySeat) {
  try {
    localStorage.setItem(key, JSON.stringify(seat));
  } catch {}
}

export function forgetSeat(member: string) {
  try {
    if (recoverySeat()?.member === member) localStorage.removeItem(key);
  } catch {}
}
