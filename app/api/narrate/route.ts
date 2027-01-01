import { PollyClient, SynthesizeSpeechCommand } from "@aws-sdk/client-polly";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { createHash } from "node:crypto";
import { voices, voiceKey, narration } from "@/lib/narrate";
export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };
const fail = (status: number, message: string) =>
  Response.json({ message }, { status, headers });
const cache = new Map<string, { expires: number; clip: Promise<Uint8Array> }>();
const polly = new PollyClient({ region: "us-east-1", maxAttempts: 1 });
const quota = Error("quota"),
  ledger = Error("ledger");
export async function POST(req: Request) {
  const jwt = req.headers
    .get("authorization")
    ?.match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/)?.[1];
  if (!jwt || jwt.length > 8192)
    return fail(401, "Sign in for Polly narration.");
  const size = Number(req.headers.get("content-length"));
  if (
    !size ||
    size > 4096 ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return fail(400, "Use a short narration script.");
  const input = narration.safeParse(await req.json().catch(() => null));
  if (!input.success)
    return fail(400, "Choose a supported voice and 1–500 characters.");
  const url = process.env.NEXT_PUBLIC_CLOUD?.trim(),
    key = process.env.NEXT_PUBLIC_KEY?.trim();
  if (!url || !key) return fail(503, "Narration needs a cloud connection.");
  const [VoiceId, LanguageCode, Engine] = voices.find(
    (v) => voiceKey(v) === input.data.voice,
  )!;
  let id = "";
  try {
    const who = await createClient(url, key, {
      webTokenProvider: () => jwt,
    }).rpc("assist_caller");
    if (who.error || typeof who.data !== "string" || !who.data)
      return fail(401, "Please sign in again.");
    id = createHash("sha256")
      .update(JSON.stringify([who.data, input.data]))
      .digest("hex");
    const now = Date.now();
    for (const [k, v] of cache) if (v.expires <= now) cache.delete(k);
    let hit = cache.get(id);
    if (!hit) {
      const synthesize = async () => {
        const db = createClient(url, {
          awsCredentialsProvider: fromNodeProviderChain(),
        });
        const result = await db.rpc("reserve_narration", { caller: who.data });
        if (result.error) throw ledger;
        if (result.data !== true) throw quota;
        const res = await polly.send(
          new SynthesizeSpeechCommand({
            Text: input.data.text,
            TextType: "text",
            OutputFormat: "mp3",
            VoiceId,
            Engine,
            LanguageCode,
          }),
          { abortSignal: AbortSignal.timeout(30000) },
        );
        const bytes = await res.AudioStream?.transformToByteArray();
        if (!bytes?.length) throw Error("Missing audio");
        return bytes;
      };
      if (cache.size >= 48) cache.delete(cache.keys().next().value!);
      hit = { expires: now + 600000, clip: synthesize() };
      cache.set(id, hit);
    }
    return new Response(new Uint8Array(await hit.clip), {
      headers: { ...headers, "Content-Type": "audio/mpeg" },
    });
  } catch (e) {
    if (id) cache.delete(id);
    if (e === quota)
      return fail(429, "Polly allowance reached. Use your own recording.");
    if (e === ledger) return fail(503, "Narration counter unavailable.");
    return fail(
      503,
      "Polly could not synthesize this clip. Try a different voice or record a take.",
    );
  }
}
