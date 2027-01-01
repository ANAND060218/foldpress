import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  readdirSync,
  existsSync,
} from "node:fs";
import { gzipSync } from "node:zlib";
// Serve the installed vision runtime locally. Only cutout users load WebAssembly.
const wasm = "node_modules/@mediapipe/tasks-vision/wasm";
if (existsSync(wasm)) {
  mkdirSync("public/vision", { recursive: true });
  for (const file of readdirSync(wasm))
    if (/\.(js|wasm)$/.test(file)) {
      copyFileSync(wasm + "/" + file, "public/vision/" + file);
      if (file.endsWith(".wasm"))
        writeFileSync(
          "public/vision/" + file + ".bin",
          gzipSync(readFileSync(wasm + "/" + file)),
        );
    }
}
const config = readFileSync("amplify.jsonc", "utf8");
export default {
  devIndicators: false,
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_CLOUD: process.env.AMPLIFY_BACKEND_URL || "",
    NEXT_PUBLIC_GOOGLE:
      /"clientId"\s*:\s*"[^"]+\.apps\.googleusercontent\.com"/.test(config)
        ? "on"
        : "",
    NEXT_PUBLIC_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY || "",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "microphone=(self), camera=(), geolocation=()",
          },
        ],
      },
    ];
  },
};
