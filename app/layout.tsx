import "./styles.css";
import { Offline } from "./offline";
import "./interface.css";
import "./finish.css";
import "./photoComic.css";
import "./community.css";
import "@fontsource/bangers/latin-400.css";
import "@fontsource/space-grotesk/latin-400.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/fraunces/latin-600.css";
import "@fontsource/fraunces/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/caveat/latin-600.css";
export const metadata = {
  manifest: "/manifest.webmanifest",
  title: "FoldPress — Pocket stories",
  description:
    "Create, illustrate and fold a little book. Invite your friends to draw the next page.",
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Offline />
      </body>
    </html>
  );
}
