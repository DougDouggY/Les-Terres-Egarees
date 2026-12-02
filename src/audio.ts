import { mixedMusicVolume, mixedEffectVolume } from "./audio-mix";
import type { Unit } from "./game/types";
import { activeWeapon, unitClass } from "./game/classes";
import { attackEffect } from "./ui/combat-effects";
export type MusicScene =
  | "title"
  | "explore"
  | "story"
  | "battle"
  | "tension"
  | "mystery"
  | "explore-ambient";
export type SoundCue =
  | "war-cheer"
  | "xp-fill"
  | "stat-gain"
  | "menu-confirm"
  | "sword"
  | "shield"
  | "arrow"
  | "step"
  | "step-armor"
  | "fire"
  | "heal"
  | "thunder"
  | "axe"
  | "swing"
  | "arrow-impact"
  | "fire-whoosh";
/** Local licensed recordings. No remote requests or oscillator stand-ins at runtime. */
export class GameAudio {
  private lastRetry = 0;
  private unlocked = false;
  private previewDepth = 0;
  private scene?: MusicScene;
  private music?: HTMLAudioElement;
  private fading: HTMLAudioElement[] = [];
  private voices = new Set<HTMLAudioElement>();
  private warmed = new Map<string, HTMLAudioElement>();
  private enabled = localStorage.getItem("lte-sound") !== "off";
  private musicVolume = this.volume("music", 0.28);
  private effectsVolume = this.volume("effects", 0.65);
  private desired: MusicScene = "title";
  constructor() {
    for (const cue of [
      "heal",
      "sword",
      "shield",
      "war-cheer",
      "xp-fill",
      "stat-gain",
    ]) {
      const a = new Audio(
        `${import.meta.env.BASE_URL}audio/${cue}.ogg?v=${import.meta.env.VITE_APP_REVISION || "local"}`,
      );
      a.preload = "auto";
      a.load();
      this.warmed.set(cue, a);
    }
    const unlock = () => {
      this.unlocked = true;
      this.setScene(this.desired);
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.music?.pause();
      else if (this.enabled && this.unlocked && !this.previewDepth)
        void this.music?.play().catch(() => {});
    });
  }
  private volume(kind: string, fallback: number) {
    const raw = localStorage.getItem(`lte-volume-${kind}`);
    const value = raw === null ? fallback : Number(raw);
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
  }
  settings() {
    return { music: this.musicVolume, effects: this.effectsVolume };
  }
  configure(enabled: boolean, music: number, effects: number) {
    this.enabled = enabled;
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.effectsVolume = Math.max(0, Math.min(1, effects));
    localStorage.setItem("lte-volume-music", String(this.musicVolume));
    localStorage.setItem("lte-volume-effects", String(this.effectsVolume));
    if (!enabled) {
      this.music?.pause();
      for (const voice of this.voices) voice.pause();
    } else if (this.previewDepth) {
      return;
    } else if (this.music) {
      this.music.volume = mixedMusicVolume(
        this.musicVolume,
        this.scene ?? this.desired,
      );
      if (this.unlocked) void this.music.play().catch(() => {});
    } else this.setScene(this.desired);
  }
  pauseForPreview() {
    this.previewDepth++;
    this.music?.pause();
    this.fading.forEach((a) => a.pause());
    this.voices.forEach((a) => a.pause());
    this.voices.clear();
    let resumed = false;
    return () => {
      if (resumed) return;
      resumed = true;
      this.previewDepth--;
      if (
        !this.previewDepth &&
        this.enabled &&
        this.unlocked &&
        !document.hidden
      ) {
        this.scene = undefined;
        this.setScene(this.desired);
      }
    };
  }
  setScene(scene: MusicScene) {
    this.desired = scene;
    if (
      scene === this.scene &&
      this.music?.paused &&
      this.enabled &&
      this.unlocked &&
      !this.previewDepth &&
      !document.hidden &&
      performance.now() - this.lastRetry > 1500
    ) {
      this.lastRetry = performance.now();
      void this.music.play().catch(() => {});
    }
    if (
      !this.enabled ||
      !this.unlocked ||
      this.previewDepth ||
      scene === this.scene
    )
      return;
    this.scene = scene;
    if (this.music) {
      const old = this.music,
        start = performance.now(),
        volume = old.volume;
      this.fading.push(old);
      const fade = () => {
        const t = Math.min(1, (performance.now() - start) / 700);
        old.volume = volume * (1 - t);
        if (t < 1 && this.enabled && !this.previewDepth)
          requestAnimationFrame(fade);
        else {
          old.pause();
          this.fading = this.fading.filter((x) => x !== old);
        }
      };
      requestAnimationFrame(fade);
    }
    this.music = new Audio(
      `${import.meta.env.BASE_URL}audio/music-${scene === "mystery" ? "story-mystery" : scene}.ogg?v=${import.meta.env.VITE_APP_REVISION || "local"}`,
    );
    this.music.loop = true;
    this.music.volume = mixedMusicVolume(
      this.musicVolume,
      this.scene ?? this.desired,
    );
    void this.music.play().catch(() => {});
  }
  play(cue: SoundCue, gain = 1) {
    if (
      !this.enabled ||
      this.previewDepth > 0 ||
      !this.unlocked ||
      document.hidden ||
      this.voices.size >= 12
    )
      return () => {};
    const warm = this.warmed.get(cue);
    const voice =
      warm && !this.voices.has(warm)
        ? warm
        : warm
          ? (warm.cloneNode(true) as HTMLAudioElement)
          : new Audio(
              `${import.meta.env.BASE_URL}audio/${cue}.ogg?v=${import.meta.env.VITE_APP_REVISION || "local"}`,
            );
    voice.currentTime = 0;
    voice.volume = mixedEffectVolume(this.effectsVolume, cue, gain);
    this.voices.add(voice);
    const done = () => this.voices.delete(voice);
    voice.onended = done;
    voice.onerror = done;
    void voice.play().catch(done);
    return () => {
      voice.pause();
      done();
    };
  }
  footsteps(unit: Unit) {
    const armored =
      unitClass(unit).armored ||
      [
        "man_at_arms",
        "spearman",
        "crossbowman",
        "skeleton",
        "sans_spear",
      ].includes(unit.classId ?? "");
    this.play(armored ? "step-armor" : "step", 0.48);
  }
  launch(unit?: Unit) {
    if (!unit) return;
    const category = activeWeapon(unit).category;
    if (["bow", "crossbow"].includes(category)) this.play("arrow", 0.8);
    else if (attackEffect(unit) === "fire") this.play("fire-whoosh", 0.65);
    else if (category !== "magic") this.play("swing", 0.45);
  }
  impact(
    unit: Unit | undefined,
    strike: { hit: boolean; blocked: boolean; critical?: boolean },
  ) {
    if (!unit || !strike.hit) return;
    if (strike.blocked) {
      this.play("shield");
      return;
    }
    const magic = attackEffect(unit);
    if (magic) this.play(magic === "fire" ? "fire" : "thunder", 0.75);
    else if (["bow", "crossbow"].includes(activeWeapon(unit).category))
      this.play("arrow-impact", 0.8);
    else
      this.play(
        activeWeapon(unit).category === "axe" ? "axe" : "sword",
        strike.critical ? 1 : 0.8,
      );
  }
}
