/** Context trims preserve the player's volume setting and the approved footsteps. */
export const musicSceneGain = {
  title: 1,
  explore: 0.45,
  story: 0.35,
  battle: 0.4,
  tension: 0.3,
  mystery: 0.3,
  "explore-ambient": 0.35,
} as const;
export const soundCueGain: Readonly<Record<string, number>> = {
  "menu-confirm": 0.06,
  "armor-impact": 0.68,
  "shield-alternative": 0.75,
  "arrow-alternative": 0.8,
  sword: 0.68,
  axe: 0.72,
  shield: 0.75,
  swing: 0.55,
  arrow: 0.8,
  "arrow-impact": 0.7,
  fire: 0.65,
  "fire-whoosh": 0.7,
  heal: 0.65,
  thunder: 0.65,
  step: 1,
  "step-armor": 1,
};
export function mixedMusicVolume(
  volume: number,
  scene: keyof typeof musicSceneGain,
) {
  return Math.max(0, Math.min(1, volume * musicSceneGain[scene]));
}
export function mixedEffectVolume(volume: number, cue: string, gain = 1) {
  return Math.max(
    0,
    Math.min(
      1,
      volume *
        (soundCueGain[cue] ?? 1) *
        gain *
        (cue === "menu-confirm" ? 1 : 0.4),
    ),
  );
}

export function isTenseDialogue(
  id: string | undefined,
  lines: readonly { text: string }[] = [],
) {
  return (
    !!id &&
    ([
      "c1-captain",
      "c1-choice",
      "c1-travelers",
      "c1-storm",
      "c1-ambush",
      "c2-camp-officer",
    ].includes(id) ||
      (id === "c2-camp" &&
        lines.some((l) =>
          /porte une torche|prison brûle|on se fait attaquer/i.test(l.text),
        )))
  );
}
