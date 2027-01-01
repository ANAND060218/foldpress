"use client";
import React from "react";
import {
  ArrowLeft,
  ShieldCheck,
  BookOpen,
  HelpCircle,
  FileText,
} from "lucide-react";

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
          <li>
            Collaborative rooms with private Blind Relay &amp; creator approvals
          </li>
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
        <p className="muted">
          Updated January 1, 2027 · Applies to the FoldPress studio, shelf,
          reader and rooms.
        </p>
        <h3>Drafts and devices</h3>
        <p>
          Projects, photos and voice takes you save locally live in this
          browser’s IndexedDB. Signing out leaves them here. Other people using
          this browser profile may see them. My studio lets you delete drafts.
          Back up before clearing site data or changing devices. The offline
          cache stores the app shell and static assets. Install only on a device
          you trust.
        </p>
        <h3>Accounts and pen names</h3>
        <p>
          Amplify Auth handles email sign-in and Google login. Google can
          provide an account ID, email, display name and profile image URL. We
          use these to identify your account and show your avatar to you.
          Loading that image contacts Google. We do not show your account email
          on the shelf. Your creator profile is private by default. Only if you
          publish it can visitors see your handle, pen name, bio, badges and
          public contributions. Showing your photo and like total each require
          separate settings. Hiding the total leaves individual story counts
          visible.
        </p>
        <h3>Sharing and storage</h3>
        <p>
          AWS Amplify Gen 3 PostgreSQL stores room memberships, artwork, inline
          images, recordings, messages, invitations, publication snapshots,
          likes, profiles, requests and recent revisions. Private links are
          unlisted. Anyone with one can read and copy the edition. Public
          editions also appear on the shelf. Approved page credits and narration
          can be public even when your profile is private. Never put a personal
          address in your artwork, credit or bio. A public story can be remixed
          if the host allows it. Likes require an account. Remix counts measure
          actions, not unique readers.
        </p>
        <p>
          Open boards expose their prompt and vacant slots. Claiming requires
          sign-in and gives the artist room access, including previous chat.
          Some boards limit each person to one page. Artists approve their own
          pages. On community boards the host must review all eight too. Blind
          Relay hides fellow artists’ drawings until all pages are approved.
          Voice notes are saved. Live calls use direct WebRTC connections, which
          may share network information with peers. The service exchanges
          connection details and does not record calls.
        </p>
        <h3>AI and speech</h3>
        <p>
          Cloud suggestions run on request in Ask AI, Voice and Living Comic.
          Amazon Bedrock Mantle uses google.gemma-3-4b-it on this preview.
          Depending on the tool, the request contains a prompt and page context,
          selected text, a visible page image for description or visible story
          text for translation or rewriting. Never include sensitive material.
          FoldPress records usage slots separately from drafts. Your private
          messages and login details are outside the story input. Local
          templates and filters run in your browser. Dictation and synthetic
          voices may use a browser provider’s servers.
        </p>
        <h3>Art, live sketches and video voices</h3>
        <p>
          Saved cast presets stay in this browser, even after sign-out.{" "}
          <a href="/credits/art.txt">Art credits</a>. Portrait cutout runs on
          your device. In regular rooms, members on the same page can see your
          pointer and live strokes. The server holds each member's latest
          overlay. It becomes hidden from peers after inactivity and may remain
          in the database after an interrupted session. Only the page artist can
          merge strokes.
        </p>
        <p>
          Preview voice and Narrate all pages send the selected lines, voice and
          language to Amazon Polly in US East (N. Virginia). A server cache can
          reuse generated clips for ten minutes. The usage ledger stores account
          and slot information. Review the voices and obtain permission before
          sharing your video.
        </p>
        <h3>Control your data</h3>
        <p>
          Withdraw a release to remove its live reader. Copies, recordings or
          remixes already saved by others can remain. Rooms and private records
          persist until removed. Up to five earlier saves per artist and page
          are retained. In <a href="/#settings">Settings</a>, back up your data,
          hide your profile or submit a private deletion or access request.
          Requests are reviewed manually by the project operator. Deletion is
          not automatic. If locked out, use the support contact on the Google
          consent screen. You can also{" "}
          <a href="https://myaccount.google.com/connections" rel="noreferrer">
            disconnect Google
          </a>{" "}
          separately.
        </p>
      </>
    ),
  },
  terms: {
    title: "Terms of Use",
    icon: FileText,
    body: (
      <>
        <h3>Your work and permissions</h3>
        <p>
          You retain your rights. Share only original work or material you have
          permission to use, including art, photographs, names and voices. By
          sharing, you permit FoldPress to store and display your work as
          selected. A public release may include everyone’s visible art,
          narration, translations and page credits. Obtain each contributor’s
          permission for the selected distribution before publishing. When
          remixing is enabled, you permit readers to adapt that edition in
          FoldPress. Respect attribution and third-party rights.
        </p>
        <h3>Community boards and responsible content</h3>
        <p>
          Sign in to claim a vacant slot. Follow board prompts, respect the
          one-page limit where enabled and keep other people’s work private
          until approved. No harassment, hateful, harmful, infringing,
          exploitative or non-consensual content. Do not impersonate others,
          publish private details, vandalise boards or manipulate likes. Review
          AI suggestions and translations for accuracy and rights.
        </p>
        <p>
          Artists approve each page before release. Hosts must also review all
          eight pages on community boards. Hosts can archive a bad slot. Authors
          can remove their notes. Hosts and current contributors can withdraw
          editions in the room.{" "}
          <a href="/#settings/report">Send a private report</a> with the edition
          link or board prompt. Avoid confidential content and invitation links.
          Requests are queued for manual review.
        </p>
        <h3>Access and backups</h3>
        <p>
          Book, print and video choices determine which tools readers see. They
          cannot prevent screenshots or copying. Unlisted links can be
          forwarded. Browser features and preview availability vary. Keep local
          backups of important work.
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
        <a className="bare" href="/">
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
