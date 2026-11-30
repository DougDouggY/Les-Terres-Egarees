/** A browser may throttle background timers to a minute or suspend them entirely. */
export class PeerLiveness {
  private lastSeen: number;
  private lastTick: number;
  private probeAt: number | undefined;
  constructor(now = Date.now()) {
    this.lastSeen = now;
    this.lastTick = now;
  }
  observe(now = Date.now()) {
    this.lastSeen = now;
    this.probeAt = undefined;
  }
  resume(now = Date.now()) {
    this.lastTick = now;
    this.observe(now);
  }
  tick(now = Date.now(), hidden = false): "wait" | "probe" | "lost" {
    const suspended = now - this.lastTick > 15000;
    this.lastTick = now;
    if (suspended) {
      this.resume(now);
      return "probe";
    }
    if (now - this.lastSeen < 180000) return "wait";
    if (hidden) return "probe";
    if (this.probeAt === undefined) {
      this.probeAt = now;
      return "probe";
    }
    return now - this.probeAt >= 20000 ? "lost" : "wait";
  }
}
