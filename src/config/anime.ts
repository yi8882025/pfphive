export const animeStyles = [
  {
    id: "chibi",
    name: "Chibi",
    prompt:
      "Chibi illustration, cute compact proportions, large expressive eyes, soft pastel colors.",
  },
  {
    id: "cyberpunk",
    name: "Cyberpunk",
    prompt:
      "Cyberpunk anime portrait, neon violet and cyan lighting, futuristic city, detailed cel shading.",
  },
  {
    id: "manga",
    name: "Manga",
    prompt:
      "Black and white Japanese manga portrait, expressive clean ink lines, screentone shading.",
  },
  {
    id: "fantasy",
    name: "Fantasy",
    prompt:
      "Fantasy anime portrait, enchanted surroundings, elegant magical details, luminous painterly light.",
  },
  {
    id: "pastel",
    name: "Soft Pastel",
    prompt:
      "Soft pastel anime portrait, gentle pink and lavender palette, dreamy cherry blossom background.",
  },
  {
    id: "retro",
    name: "Retro Anime",
    prompt:
      "Retro 1990s anime portrait, hand drawn cel animation aesthetic, warm sunset palette, subtle film grain.",
  },
] as const;
export const animeRatios = ["1:1", "4:5", "16:9"] as const;
export const ANIME_SCENE = "anime-avatar";
export function parseAnimeSettings(value: any) {
  const style = animeStyles.find((s) => s.id === value?.style);
  const ratio = animeRatios.find((r) => r === value?.ratio);
  if (!style || !ratio) throw new Error("invalid_settings");
  return { style: style.id, ratio };
}
export function animePrompt(style: string) {
  const selected = animeStyles.find((s) => s.id === style);
  if (!selected) throw new Error("invalid_settings");
  return `Transform the person in the reference photo into an anime avatar. Preserve their recognizable facial features, hairstyle, skin tone, expression and identity. Keep the original clothing coverage. One person, polished portrait composition, no text, no watermark. ${selected.prompt}`;
}
export const validId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f0-9-]{36}$/.test(id);
export function ownInput(key: unknown, userId: string): key is string {
  return (
    typeof key === "string" &&
    key.startsWith(`anime/${userId}/input/`) &&
    validId(key.slice(`anime/${userId}/input/`.length).replace(/\.jpg$/, "")) &&
    key.endsWith(".jpg")
  );
}
