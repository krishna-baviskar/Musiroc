const cues = {
  heartbreak: "heartbreak broken sad lonely tears goodbye pain miss crying alone judaai dard tanha bewafa yaadein दर्द तन्हा आँसू",
  party: "party dance upbeat club nach nacho groove celebration bhangra नाच",
  romantic: "romantic love kiss darling sweetheart pyaar pyar ishq mohabbat sanam aashiqui प्यार इश्क मोहब्बत",
  chill: "chill mellow acoustic calm dreamy peaceful sukoon soothing relaxing",
  energetic: "energetic hype workout hustle grind power anthem aggressive gym",
  devotional: "devotional prayer bhajan bhakti mantra spiritual aarti",
};
export type Mood = keyof typeof cues;

export function inferMood(title: string, context = "", lyrics = ""): Mood | undefined {
  const words = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{M}]+/gu));
  const sources = [words(title), words(context), words(lyrics)];
  let best = 0;
  let mood: Mood | undefined;
  for (const key of Object.keys(cues) as Mood[]) {
    const terms = cues[key].split(" ");
    const score = sources.reduce((total, tokens, i) =>
      total + Math.min(3, terms.filter(term => tokens.has(term)).length) * [5, 3, 1][i], 0);
    if (score > best) {
      best = score;
      mood = key;
    }
  }
  return mood;
}
