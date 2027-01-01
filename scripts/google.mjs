// Prepare this environment only after configuring its backend secret.
import { readFileSync, writeFileSync } from "node:fs";
const id = process.env.GOOGLE_CLIENT_ID;
if (!id || !/^[\w-]+\.apps\.googleusercontent\.com$/.test(id))
  throw Error("Set GOOGLE_CLIENT_ID to the public OAuth web client ID.");
const config = readFileSync("amplify.jsonc", "utf8");
const marker = "// GOOGLE_PROVIDER_SLOT";
if (!config.includes(marker))
  throw Error("Provider already configured. Review amplify.jsonc.");
const provider = {
  google: { clientId: id, clientSecret: "${env:GOOGLE_CLIENT_SECRET}" },
};
const next = config.replace(
  marker,
  '"socialProviders": ' + JSON.stringify(provider) + ",",
);
if (process.argv.includes("--check"))
  console.log("Google configuration validates. File unchanged.");
else writeFileSync("amplify.jsonc", next);
