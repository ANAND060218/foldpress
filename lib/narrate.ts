import { z } from "zod";
export const voices = [
  ["Kajal", "en-IN", "neural", "English · India · woman"],
  ["Kiara", "en-IN", "generative", "English · India · woman"],
  ["Arjun", "en-IN", "generative", "English · India · man"],
  ["Joanna", "en-US", "neural", "English · US · woman"],
  ["Matthew", "en-US", "neural", "English · US · man"],
  ["Ivy", "en-US", "neural", "English · US · girl"],
  ["Justin", "en-US", "neural", "English · US · boy"],
  ["Kajal", "hi-IN", "neural", "Hindi · woman"],
  ["Kiara", "hi-IN", "generative", "Hindi · woman"],
  ["Arjun", "hi-IN", "generative", "Hindi · man"],
  ["Lupe", "es-US", "neural", "Spanish · woman"],
  ["Pedro", "es-US", "neural", "Spanish · man"],
  ["Lea", "fr-FR", "neural", "French · woman"],
  ["Remi", "fr-FR", "neural", "French · man"],
  ["Vicki", "de-DE", "neural", "German · woman"],
  ["Daniel", "de-DE", "neural", "German · man"],
  ["Camila", "pt-BR", "neural", "Portuguese · woman"],
  ["Thiago", "pt-BR", "neural", "Portuguese · man"],
  ["Tomoko", "ja-JP", "neural", "Japanese · woman"],
  ["Takumi", "ja-JP", "neural", "Japanese · man"],
  ["Seoyeon", "ko-KR", "neural", "Korean · woman"],
] as const;
export const voiceKey = (v: (typeof voices)[number]) => v[0] + "-" + v[1];
export const narration = z
  .object({
    voice: z.string().refine((s) => voices.some((v) => voiceKey(v) === s)),
    text: z.string().trim().min(1).max(500),
  })
  .strict();
