export const voiceLanguages = ["en", "uk", "cs"] as const;
export type VoiceLanguage = (typeof voiceLanguages)[number];

const phrases = {
  en: {
    point: "point for ",
    suffix: [" one", " 1"],
    undo: "undo point",
    redo: ["redo point", "restore point"],
  },
  uk: {
    point: "бал для ",
    suffix: [" один", " 1"],
    undo: "скасуй бал",
    redo: ["поверни бал"],
  },
  cs: {
    point: "bod pro ",
    suffix: [" jedna", " 1"],
    undo: "vrať bod",
    redo: ["obnov bod"],
  },
};

export type VoiceCommand =
  | { kind: "point"; playerId: string }
  | { kind: "undo" | "redo" };

function normalized(text: string) {
  return text
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

function pointForForm(first: string, language: VoiceLanguage) {
  if (language === "cs" && first.endsWith("a")) return `${first.slice(0, -1)}u`;
  if (language !== "uk") return undefined;
  if (first.endsWith("ія")) return `${first.slice(0, -1)}ї`;
  if (first.endsWith("я")) return `${first.slice(0, -1)}і`;
  if (first.endsWith("а"))
    return `${first.slice(0, -1)}${/[жчшщ]а$/u.test(first) ? "і" : "и"}`;
}

export function matchVoiceCommand(
  transcript: string,
  language: VoiceLanguage,
  players: readonly { id: string; name: string }[],
  aliases: readonly { playerId: string; names: string }[],
  requirePrefix: boolean,
): VoiceCommand | undefined {
  const grammar = phrases[language];
  let text = normalized(transcript);
  if (requirePrefix) {
    const prefix = /^(?:ping pong|pingpong|пінг понг|пінгпонг) /u.exec(text);
    if (!prefix) return undefined;
    text = text.slice(prefix[0].length);
  }
  if (text === grammar.undo) return { kind: "undo" };
  if (grammar.redo.includes(text)) return { kind: "redo" };

  const prefixName = text.startsWith(grammar.point)
    ? text.slice(grammar.point.length)
    : undefined;
  const suffix = grammar.suffix.find((word) => text.endsWith(word));
  const suffixName = suffix ? text.slice(0, -suffix.length) : undefined;
  if (!prefixName && !suffixName) return undefined;
  const matching = players.filter(({ id, name }) => {
    const full = normalized(name);
    const first = full.split(" ")[0] ?? "";
    const forms = [
      full,
      first,
      ...aliases
        .filter((alias) => alias.playerId === id)
        .flatMap((alias) => alias.names.split(",").map(normalized)),
    ];
    return Boolean(
      (prefixName &&
        (forms.includes(prefixName) ||
          pointForForm(first, language) === prefixName)) ||
        (suffixName && forms.includes(suffixName)),
    );
  });
  return matching.length === 1 && matching[0]
    ? { kind: "point", playerId: matching[0].id }
    : undefined;
}
