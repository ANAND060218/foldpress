"use client";
import React from "react";
import { ArrowLeft, ShieldCheck, BookOpen, HelpCircle, FileText } from "lucide-react";

const sections = {
  about: {
    title: "About FoldPress",
    icon: BookOpen,
    body: (
      <>
        <p className="muted">
          FoldPress is a collaborative 8-page pocket zine, photo-comic, and
          storytelling studio built on AWS Amplify Gen 3.
        </p>
        <h3>One story, five formats</h3>
        <ul>
          <li>Animated 3D digital booklet &amp; upright mobile reader</li>
          <li>Unfolded 8-page connected sheet with guided folding tutorial</li>
          <li>Millimeter-accurate printable A4 PDF booklet</li>
          <li>Narrated 9:16 vertical video with subtitles &amp; QR end card</li>
          <li>Collaborative rooms with private Blind Relay &amp; creator approvals</li>
        </ul>
        <h3>Built for privacy and creators</h3>
        <p>
          You can read, remix, draw, convert photos into comic styles, record
          browser drafts, and export PDFs or videos completely signed out. An
          account is only required when syncing collaborative rooms or
          publishing an edition link.
        </p>
      </>
    ),
  },
  privacy: {
    title: "Privacy Policy",
    icon: ShieldCheck,
    body: (
      <>
        <p className="muted">Last updated: January 1, 2027</p>
        <h3>1. What stays in your browser</h3>
        <p>
          Local drafts, drawing layers, photo-comic crops, and temporary exports
          are stored on your device (browser storage / IndexedDB). Photo-to-comic
          filtering and PDF/video rendering run client-side in your browser —
          unshared photos are not uploaded to external AI services.
        </p>
        <h3>2. Account &amp; Google sign-in data</h3>
        <p>
          If you choose to sign in with email or Google OAuth, FoldPress stores
          only basic identity details (name, email address, and optional profile
          photo URL returned by Google) inside AWS Amplify Gen 3 authentication.
          Your Google profile photo is shown only inside your own header and
          account menu — it is never embedded into public books, PDFs, or shared
          rooms.
        </p>
        <h3>3. Collaborative rooms &amp; published editions</h3>
        <p>
          Shared pages, chat messages, and private voice notes inside a room are
          isolated by PostgreSQL Row-Level Security (RLS) so only invited room
          members can access them. Only an approved 8-page snapshot becomes
          publicly readable at its edition link, and the host can withdraw an
          edition at any time.
        </p>
        <h3>4. Deletion &amp; contact</h3>
        <p>
          You can delete local drafts from <strong>My studio</strong>, remove
          room notes you posted, withdraw published editions as host, and sign
          out anytime. For account deletion requests or abuse reports, use the
          support contact listed on the Google OAuth consent screen for this
          app.
        </p>
      </>
    ),
  },
  terms: {
    title: "Terms of Use",
    icon: FileText,
    body: (
      <>
        <p className="muted">Last updated: January 1, 2027</p>
        <h3>Your content stays yours</h3>
        <p>
          You retain full ownership of every drawing, photograph, script, and
          voice recording you create or upload in FoldPress. Only upload content
          you have permission to share and publish.
        </p>
        <h3>Acceptable use</h3>
        <p>
          Do not upload unlawful, abusive, infringing, or harmful material, and
          do not attempt to access another contributor&apos;s private room or
          bypass approval controls.
        </p>
        <h3>Availability &amp; backups</h3>
        <p>
          FoldPress is provided &ldquo;as is&rdquo; on the AWS Amplify Basic
          preview environment. Always download a project JSON backup or printed
          PDF for work you want to keep permanently.
        </p>
      </>
    ),
  },
  help: {
    title: "Help & FAQ",
    icon: HelpCircle,
    body: (
      <>
        <h3>Where do I add an image description (alt text)?</h3>
        <p>
          Open the <strong>Photo</strong> tab in the editor and scroll just
          below <em>Choose photo</em> — you can enter the accessible description
          right there (it also stays synced with the <strong>Layout</strong>{" "}
          tab).
        </p>
        <h3>How do I convert a normal photo to comic style?</h3>
        <p>
          In the regular editor&apos;s <strong>Photo</strong> tab, select your
          photo and pick any of the 10 built-in finishes (Comic, Newsprint, Two
          inks, Noir, Sepia, Sunset, Cyber, Pencil, Watercolor). Or use{" "}
          <strong>Photo Comic Studio</strong> from <em>Create a zine</em> to
          turn 1–8 photos into a full 8-page comic in one click.
        </p>
        <h3>How do I fold the printed A4 sheet?</h3>
        <p>
          Print at <strong>100% / Actual Size</strong> in landscape. Open{" "}
          <strong>Unfold</strong> in the reader and press <strong>Play</strong>{" "}
          to step through: (1) fold lengthwise, (2) fold in quarters, (3) cut
          between the two centre ticks only, and (4) pinch into a cross and wrap
          to page 1.
        </p>
        <h3>Does Read aloud use paid AI?</h3>
        <p>
          No. Read aloud plays recorded artist narration when present, or falls
          back to your browser&apos;s built-in speech voices at zero cost.
        </p>
      </>
    ),
  },
} as const;

export type InfoKey = keyof typeof sections;

export function InfoPage({ page }: { page: InfoKey }) {
  const s = sections[page];
  const Icon = s.icon;
  return (
    <main className="shell infoPage">
      <div className="bar">
        <a className="bare" href="#home">
          <ArrowLeft />
          Back to FoldPress
        </a>
      </div>
      <article className="infoCard">
        <div className="row">
          <Icon />
          <h1>{s.title}</h1>
        </div>
        <div className="infoBody">{s.body}</div>
      </article>
    </main>
  );
}
