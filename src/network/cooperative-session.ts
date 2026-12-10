import { gameBuild as BUILD, type RecoverySeat } from "./recovery";
import type { PostludeIntent } from "../game/alliance-postlude";
import { CoopRoom, type RoomMessage } from "./room";
import type { Campaign } from "../game/types";
import { isAutomaticUnit } from "../game/team-colors";
import { leadershipVacancies } from "../game/leadership";
import { current } from "../game/campaign";
import { sharedChapterScene } from "../game/cooperation";
export type StoryCommand =
  | { kind: "chapter3"; stage: NonNullable<Campaign["chapter3"]>["stage"] }
  | { kind: "army"; unit: string; reserve: boolean }
  | { kind: "postlude"; revision: number; intent: PostludeIntent }
  | { kind: "next"; id: string; page: number }
  | { kind: "scene-read"; id: string; page: number }
  | { kind: "vote"; choice: "storm" | "travelers" }
  | { kind: "confirm"; choice: "storm" | "travelers"; revision: number };
export function campaignFingerprint(s: Campaign) {
  const copy = structuredClone(s);
  copy.active = 1;
  copy.players.forEach((p) => {
    p.camera = { x: 0, y: 0 };
  });
  return JSON.stringify(copy);
}
export function turnAuthority(s: Campaign): 1 | 2 {
  if (s.scene || s.phase !== "battle") return 1;
  const loot =
    s.campBattle?.visit ?? (s.campBattle?.salvage ?? s.equipmentSalvage)?.[0];
  const chooser = loot && s.units.find((u) => u.id === loot.actor)?.owner;
  const choiceOwner = leadershipVacancies(s)[0] ?? chooser;
  if (choiceOwner === 1 || choiceOwner === 2) return choiceOwner;
  const actor = current(s);
  return actor && !isAutomaticUnit(actor) && actor.owner === 2 ? 2 : 1;
}
export class CooperativeSession {
  room?: CoopRoom;
  owner: 1 | 2 = 1;
  revision = 0;
  pending = false;
  private last = "";
  private initialized = false;
  private applying = false;
  private official = "";
  private reconnecting = false;
  private syncAt = 0;
  private timer?: ReturnType<typeof setInterval>;
  constructor(
    private hooks: {
      get: () => Campaign | null;
      stable: () => boolean;
      canApply?: () => boolean;
      synchronized?: () => void;
      apply: (raw: string, owner: 1 | 2) => void;
      story: (owner: 1 | 2, command: StoryCommand) => void;
      status: (text: string, connected: boolean) => void;
      presentation?: (event: unknown) => void;
      connected?: (resuming: boolean) => void;
      checkpoint?: (campaign: Campaign, revision: number) => void;
      trace?: (kind: string, revision: number) => void;
      lobby?: (sender: 1 | 2, data: unknown) => void;
    },
  ) {}
  get active() {
    return !!this.room;
  }
  get connected() {
    return !!this.room?.connected;
  }
  get host() {
    return this.owner === 1;
  }
  get canPlay() {
    return (
      !this.active || (this.connected && !this.pending && this.initialized)
    );
  }
  start(host: boolean, code?: string, recovery?: RecoverySeat, revision = 0) {
    this.close();
    this.owner = host ? 1 : 2;
    this.revision = revision;
    this.room = new CoopRoom(
      host,
      code,
      (m) => this.receive(m),
      (text, connected) => {
        if (!this.host && this.initialized && !connected) {
          this.pending = true;
          this.reconnecting = true;
          this.syncAt = Date.now();
        }
        this.hooks.status(text, connected);
      },
      recovery,
    );
    this.last =
      host && this.hooks.get() ? campaignFingerprint(this.hooks.get()!) : "";
    this.initialized = host;
    if (host && this.hooks.get()) {
      this.authority = turnAuthority(this.hooks.get()!);
      this.capture(this.hooks.get()!);
    }
    this.timer = setInterval(() => this.flush(), 100);
    void this.room.open();
    return this.room.code;
  }
  sendLobby(data: unknown) {
    if (this.connected) this.room?.send({ kind: "lobby", data });
  }
  beginCampaign() {
    if (!this.host || !this.hooks.get()) return;
    this.initialized = true;
    this.authority = turnAuthority(this.hooks.get()!);
    this.last = campaignFingerprint(this.hooks.get()!);
    this.capture(this.hooks.get()!);
    this.snapshot();
  }
  private capture(s: Campaign) {
    this.official = JSON.stringify(s);
    this.hooks.checkpoint?.(s, this.revision);
  }
  private snapshot(force = false) {
    if (this.official)
      this.room?.send({
        kind: "snapshot",
        build: BUILD,
        revision: this.revision,
        raw: this.official,
        force,
      });
  }
  flush() {
    if (this.applying) return;
    if (
      !this.host &&
      this.pending &&
      this.connected &&
      Date.now() - this.syncAt > 2500
    ) {
      this.requestSync();
      return;
    }
    if ((!this.connected && !this.host) || !this.initialized || this.pending)
      return;
    const s = this.hooks.get();
    if (!s || !this.hooks.stable()) return;
    const next = campaignFingerprint(s);
    if (next === this.last) return;
    // A guest may hand the activation back by submitting its completed action.
    // Authority is based on the last accepted state, never the submitted actor.
    if (!this.host && this.authority !== 2) return;
    if (this.host && this.authority === 2 && !s.scene) return;
    this.last = next;
    if (this.host) {
      this.revision++;
      this.authority = turnAuthority(s);
      this.capture(s);
      this.snapshot();
    } else {
      this.pending = true;
      this.syncAt = Date.now();
      this.room?.send({
        kind: "submit",
        base: this.revision,
        raw: JSON.stringify(s),
      });
    }
  }
  requestSync() {
    if (this.host || !this.connected || this.hooks.canApply?.() === false)
      return;
    this.pending = true;
    this.syncAt = Date.now();
    this.room?.send({ kind: "sync-request" });
  }
  presentation(event: unknown) {
    if (this.canPlay)
      this.room?.send({ kind: "presentation", base: this.revision, event });
  }
  private authority: 1 | 2 = 1;
  story(command: StoryCommand) {
    if (!this.canPlay) return;
    if (this.host) {
      this.hooks.story(1, command);
      this.flush();
    } else this.room?.send({ kind: "story", command });
  }
  private receive(m: RoomMessage) {
    try {
      if (
        m.kind === "presentation" &&
        m.base === this.revision &&
        this.authority === (this.host ? 2 : 1)
      ) {
        this.hooks.presentation?.(m.event);
        return;
      }
      if (m.kind === "lobby") {
        this.hooks.lobby?.(this.host ? 2 : 1, m.data);
        return;
      }
      if (m.kind === "connected") {
        const resuming = this.host
          ? !!this.official
          : this.initialized || this.pending;
        if (resuming && !this.host) {
          this.pending = true;
          this.syncAt = Date.now();
        }
        this.hooks.connected?.(resuming);
        if (!this.host) return;
        this.flush();
        this.snapshot(true);
        return;
      }
      if (m.kind === "sync-request" && this.host) {
        this.flush();
        this.snapshot(true);
        return;
      }
      if (m.kind === "snapshot" && !this.host) {
        if (m.build !== BUILD) {
          this.hooks.status(
            "Versions différentes : actualisez les deux jeux avant de rejoindre.",
            false,
          );
          this.room?.close("version");
          return;
        }
        if (
          typeof m.raw !== "string" ||
          m.raw.length > 3000000 ||
          !Number.isInteger(m.revision) ||
          (Number(m.revision) < this.revision &&
            !(this.reconnecting && m.force === true))
        )
          return;
        // A redundant host snapshot must not erase a guest's tentative move.
        // Its origin belongs to the local UI until the action is committed.
        if (
          this.initialized &&
          !this.pending &&
          m.force !== true &&
          Number(m.revision) === this.revision &&
          campaignFingerprint(JSON.parse(m.raw) as Campaign) === this.last
        )
          return;
        if (this.initialized && this.hooks.canApply?.() === false) {
          this.pending = true;
          this.syncAt = Date.now();
          return;
        }
        this.applying = true;
        this.hooks.apply(m.raw, 2);
        const s = this.hooks.get()!;
        this.revision = Number(m.revision);
        this.authority = turnAuthority(s);
        this.last = campaignFingerprint(s);
        this.pending = false;
        this.reconnecting = false;
        this.initialized = true;
        this.capture(s);
        this.hooks.trace?.("État officiel reçu", this.revision);
        this.hooks.synchronized?.();
        return;
      }
      if (m.kind === "submit" && this.host) {
        const s = this.hooks.get();
        if (
          !s ||
          this.authority !== 2 ||
          s.scene ||
          !this.hooks.stable() ||
          m.base !== this.revision ||
          typeof m.raw !== "string" ||
          m.raw.length > 3000000
        ) {
          this.snapshot(true);
          return;
        }
        this.applying = true;
        this.hooks.apply(m.raw, 1);
        this.last = campaignFingerprint(this.hooks.get()!);
        this.authority = turnAuthority(this.hooks.get()!);
        this.revision++;
        this.capture(this.hooks.get()!);
        this.snapshot();
        this.hooks.trace?.("Action invitée validée", this.revision);
        return;
      }
      if (
        m.kind === "story" &&
        this.host &&
        ((this.hooks.get()?.alliancePostlude &&
          (m.command as StoryCommand)?.kind === "postlude") ||
          (m.command as StoryCommand)?.kind === "army" ||
          (m.command as StoryCommand)?.kind === "chapter3")
      ) {
        const command = m.command as StoryCommand;
        this.hooks.story(2, command);
        this.flush();
        return;
      }
      if (
        m.kind === "story" &&
        this.host &&
        this.hooks.get()?.chapter1?.pending
      ) {
        const c = m.command as StoryCommand;
        if (!c || !["next", "scene-read", "vote", "confirm"].includes(c.kind))
          return;
        if (c.kind === "postlude" || c.kind === "army" || c.kind === "chapter3")
          return;
        const p = this.hooks.get()!.chapter1!.pending!;
        if (
          (c.kind === "next" || c.kind === "scene-read") &&
          (c.id !== p.id ||
            c.page !== p.page ||
            (!sharedChapterScene(p.id) &&
              p.owner !== 2 &&
              !(c.kind === "scene-read" && p.id === "arrival-1")))
        )
          return;
        if (
          c.kind !== "next" &&
          c.kind !== "scene-read" &&
          (p.id !== "c1-choice" || !["storm", "travelers"].includes(c.choice))
        )
          return;
        this.hooks.story(2, c);
        this.flush();
      }
    } catch {
      this.hooks.trace?.(
        "Message de synchronisation interrompu",
        this.revision,
      );
      this.hooks.status(
        "La synchronisation a été interrompue. Quittez le salon puis reprenez la dernière sauvegarde de l’hôte.",
        false,
      );
      this.room?.close("sync-error");
    } finally {
      this.applying = false;
    }
  }
  suspend() {
    this.room?.suspend();
  }
  close() {
    clearInterval(this.timer);
    this.room?.close();
    this.room = undefined;
    this.revision = 0;
    this.pending = false;
    this.initialized = false;
    this.last = "";
    this.official = "";
    this.reconnecting = false;
    this.syncAt = 0;
    this.authority = 1;
  }
}
