// Names are supplied by the author. This does not infer identities from audio.
export function speakerBeats(input: string, prepared = false) {
  const colors = ["#fff0bd", "#dcefee", "#ffdce4", "#eee3ff"];
  const cast = new Map<string, string>();
  const tag = /^([\p{L}\p{M}][\p{L}\p{M} .'-]{0,24})\s*[:：]\s*(.+)$/u;
  return input
    .split(/\n+|\bnext panel\b/iu)
    .flatMap((raw) => {
      const s = raw.trim();
      if (!s) return [];
      return prepared || tag.test(s) ? [s] : s.split(/(?<=[.!?।])\s+/u);
    })
    .map((s) => {
      const match = s.match(tag),
        speaker = match?.[1].trim() || "";
      if (speaker && !cast.has(speaker))
        cast.set(speaker, colors[cast.size % colors.length]);
      return {
        text: match ? speaker + ": " + match[2].trim() : s,
        speaker,
        tint: cast.get(speaker),
      };
    });
}
