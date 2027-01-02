# FoldPress

[Open the public preview](https://preview-2yt4--foldpress.amplify.app) · [Read The Way Home](https://preview-2yt4--foldpress.amplify.app/#read/home) · [Toolkit evidence](docs/agent-toolkit-proof.md)

An eight-page illustration studio and pocket-book reader built with Next.js, React, TypeScript and AWS Amplify Gen 3. One line joins the illustrations when you unfold the book. The line can also be turned off for a free-layout zine.

## Make a book at a workshop

Start without an account. Remix an illustrated story, try a template from the 104 page starters or create a blank book. **Voice** records page narration and turns dictated or typed words into editable speech bubbles. Readers can play the eight original synthetic narration clips for *The Way Home* or choose an installed browser voice. Artist recordings take precedence. The supplied clips are for the sample only, so a rewritten draft never reads the old story.

**Unfold** includes a manually controlled fold guide and a play button. In **Print**, compare colour, monochrome and simulated two-ink halftone. The proof estimates the fraction of dark pixels per page and flags heavy coverage or photos near folds. It cannot predict physical ink absorption. The Story export creates a 1080 × 1920 PNG. Sample and published links include a reader QR. Device drafts and private rooms never embed their URLs.

## Try it

1. Open **The Way Home**. Drag a page corner, swipe, or use the arrow keys. Try Scroll, Page and Unfold. Choose a tile to read it upright.
2. Select **Remix**. Change the bend on page 3, add ink or choose a page template. Move added objects directly on the canvas. Under Layers, edit text, opacity, order and size. Download a project from Settings before clearing browser data.
3. Open Voice. Type or dictate one sentence per panel. Preview and accept. Command mode supports the displayed phrases. Try **Draft four panels**, **Shorten caption** or **Describe this page**. The local tools use rules and editable prompts. Browsers with an already installed compatible model can optionally draft in English on device, with no API key. An optional Amazon Nova integration supports the same tasks when enabled.
4. Print a one-sided sheet at actual size. Crease four columns and two rows. Cut only the centre two columns along the middle crease. Fold lengthwise with ink outside, push the short edges together to form a cross, and wrap the pages until the cover is on top. Verify the result on your own printer before making copies.
5. To work with other people, choose **Collaborate** and sign in. Create a room and privately share its invitation. Contributors claim different pages, edit, exchange text and short voice notes, and approve each revision for public use. The host publishes a frozen edition after all eight approvals. A second signed-out browser can open the edition URL. The local development URL only works on the development machine.

## Studio workflows

- **Create a zine** offers Connected 8-Page Line, Free Book, Pass the Line, Blind Relay and Photo Comic. Pass the Line saves a local handoff. Drag between the fixed green edge markers, add a caption and select Finish & pass. This mode assumes everyone can see the shared screen.
- **Blind Relay** creates a new blank signed-in room. Save your drawing before approving. The status board holds no private artwork. Postgres row-level policies on blind_frames return only your assigned drawings until all eight approvals. A shared approval clock coordinates the reveal. Polling and background tabs may delay it. Other members can still read room chat. Unclaiming archives a blind page under its previous artist. Reclaim it as the same artist to recover that work. Ordinary rooms preserve the page for the next artist.
- **Photo Comic** turns one to eight local photos into eight editable page compositions. Select Photo, Comic, Newsprint or Two inks. Review repeated crops, reorder frames and type captions and image descriptions. Opening the editor saves the final crops. Keep the originals for reframing.
- **Templates** include 104 page recipes. Search within packs, select a photo frame and choose Fill photo frame in Layers. There are 28 vector stamps and scenes alongside four geometric tools, twelve callout styles and six packaged Latin typefaces. Other scripts use device font fallback.
- **Voice** accepts typed or dictated text. Start each speaker on a new line with a name and colon. A name gets the same colour within one proposal. Check the panel preview, then Accept or Discard. This is deterministic tag parsing. It does not identify people by their voices.
- **Print & export → Living Comic** animates a full eight-page book. Choose seconds per page and Fade or Slide. Review page-level subtitle text against your recordings. Keep the tab visible. After export, download the WebVTT file separately. Video format depends on MediaRecorder support. Open a published reader or sample for a QR end card. There is no link to a private room in a draft video.

## Community and creator settings

Open **Shelf** to explore public releases. Its highlights count current likes added since Monday 00:00 UTC, total successful remix actions and the newest board with a vacancy. A remix count measures actions, so repeated remixes can count more than once. With no qualifying rows the shelf shows an empty state. There are no public comments.

- **Create a release.** From a draft, select Collaborate. Invite friends or enable an open board, then use the eight claim and approval controls. The host chooses the theme, private link or public shelf and the permitted reader tools. Print and video are separate modes. These settings cannot stop copying. Public remixes can be switched off. An unlisted edition uses its random UUID as a bearer link. Anyone who receives it can read it. Withdrawal removes the snapshot and its likes.
- **Open a board.** The directory shows prompts and vacant slots. Claiming grants room access including old chat. Never open a room containing confidential work. Closing rotates access, so re-invite contributors. Rooms opened to the community keep a separate host review requirement for all eight pages. Artists can inspect their last five prior revisions per page and restore with a revision check. Host moderation can release another artist's slot.
- **Settings.** Choose a unique handle and display name. Profiles start private. A public profile shows pen name, bio, published titles, contributions and earned milestones. Like totals and the Google photo are separate choices. Published page bylines are snapshot credits. Account settings can download local drafts and the signed-in artist's accessible cloud data, withdraw releases and submit a private request.
- **Operator duty.** Check public.account_requests in the Amplify operator console for the target environment. It is protected by row-level policies despite the schema name. Review reports privately, verify ownership and resolve requests manually. Delete the resolved request only after review. This queue has no outbound mail automation. Avoid including user details, invitation links or tokens in logs and public issues.
- **Offline.** Use a production build over HTTPS or localhost. Open it online once to install the service worker. Only the shell and static resources are cached. Offline device drafts use IndexedDB. Collaboration, cloud AI, login, and uncached exports need a connection.
- **Formats.** Full export produces a ZIP with one folded PDF (A4 or US Letter), a reading PDF, story cover PNG, vertical Webtoon PNG, editable project and A4 flyer. A draft uses a proof without a QR. Sample and published reader links can enable the QR. The reader respects publication format settings. Living Comic generates a video separately in the browser with optional synthesised music, voice takes and music ducking.
- **Sign-in and disclosures.** The Google web client ID is public. Supply GOOGLE_CLIENT_SECRET only in the appropriate Amplify backend secret store. If the provider is already present in amplify.jsonc, skip the initial configuration script. A local OAuth-enabled stack also requires the ignored local backend secret file. Use separate OAuth projects for test and production. Keep the OAuth privacy URL and website current. Google sign-in artwork is from the [approved button collection](https://developers.google.com/identity/branding-guidelines). Google branding is excluded from the project MIT license.

## AI configuration

The preview uses Amazon Bedrock Mantle with google.gemma-3-4b-it. The server reads BEDROCK_MANTLE_BASE_URL, BEDROCK_MANTLE_MODEL, AWS_BEDROCK_API_KEY and FOLDPRESS_AI_LIMIT from deployment settings. Keep credentials in server secrets. Without configured cloud assistance the story director supplies labelled local storyboard prompts. Translation requires a successful model response. Both use a preview step. A single translation accepts up to 64 visible strings and 4,200 characters. Check names, wording, descriptions and line breaks before publication. AI calls use the same bounded per-branch and per-account ledger as page assistance.

## Additional release checks

On a dedicated local stack run the commands below. Browser tests use Playwright with Chrome. Media validation also needs PyAV.

```sh
node --import tsx tests/community.ts
python tests/community_ui.py
```

With a built site on localhost port 3100 run `python tests/media_release.py`. The live AI test uses two metered calls and an isolated preview account. Run it only with the preview URL explicitly selected through FP_TEST and budget approval. The community UI test creates a short-lived public story, then withdraws it. Do not run on production.

## Optional Google sign-in

Email sign-in is the default. Register the backend URL reported by the CLI with /auth/callback/google appended as an authorized redirect. Store GOOGLE_CLIENT_SECRET as an Amplify backend secret. Set only the public OAuth client ID in GOOGLE_CLIENT_ID and run `node scripts/google.mjs --check`, followed by `node scripts/google.mjs` to prepare amplify.jsonc. The script writes the public client ID and a secret reference. It never reads the secret. The Google button stays hidden unless a client ID has been configured at build time. Verify the callback after a preview deployment before sharing sign-in links. See the [AWS social provider guide](https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-social.html).

## Setup

Use Node.js 24, npm, a recent [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) with `amplifygen3`, and Docker Desktop for the full local stack. The CLI creates the local state and database volumes. Do not commit the local config or secrets.

```sh
npm ci
aws amplifygen3 local run
```

Open the frontend URL printed by the CLI. It supplies the backend URL and publishable client key, starts local Postgres, runs migrations, provides sign-in and starts the dev server. Reopen the same hostname to recover device drafts. After new migrations run `aws amplifygen3 local migration apply`. Add migrations with `aws amplifygen3 local migration create --description "your change"`. Never edit an applied migration. To stop the dev process use Ctrl+C, then `aws amplifygen3 local stop` to stop the stack and keep its data.

For the browser-only experience run `npm run dev` instead. Sign-in, invitations, rooms and cloud editions require the full stack. `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` are the only client configuration values inlined by next.config.mjs. There are no service-role keys in the frontend.

## Verification

```sh
npm run check
npm test
npm run build
# With the full local backend running
npm run test:rooms
```

Optional end-to-end tests require Python 3, Playwright, PyMuPDF, OpenCV and installed Chrome. Set FP_TEST to the CLI's local frontend URL if the port differs from 3000. These tests create disposable local accounts, notes and issues. Use only a dedicated development stack. The audio test uses synthetic input with muted output.

```sh
python -m pip install playwright pymupdf opencv-python-headless scikit-image
python tests/browser.py
python tests/mobile.py
python tests/showcase.py
python tests/room.py
python tests/upgrade.py
python tests/voice_studio.py
python tests/photo_compare.py
python tests/living.py
python tests/collaboration.py
python tests/relay_room.py
npx tsx tests/blind.ts
npx tsx tests/workshop.ts
```

## Architecture

- lib/book.ts defines the document contract, eight-page transforms, shared endpoints and original fictional sample stories. lib/art.ts renders the same SVG scene for the editor, thumbnails and reader. lib/export.ts rasterises at three times logical resolution before embedding PDF pages. The HTML reader provides text separately. Print output is not a tagged accessible PDF.
- app/editor.tsx handles drawing, object changes, local history, guided templates and device recovery. The desktop book view uses page-flip. The Unfold view positions eight rigid page faces in 3D. Scrub through the lengthwise fold, the split at the centre cut and the final wrap. This is a folding guide, with no simulation of paper stiffness or collisions.
- lib/cloud.ts uses the Amplify client SDK. Public Postgres tables have roles, grants and row-level policies. Issue creation runs in a database function. Updates check the prior revision, and page changes clear approval. Publication assembles visible layers from eight approved pages. Public readers do not need private room access.
- The original stories, sample bylines and vector illustrations are demonstration content. Fonts are self-hosted through Fontsource. The code licence is MIT. Third-party packages and fonts retain their respective licences. A software licence does not grant rights to user artwork or recordings.

## Operating limits

- Local drafts use IndexedDB on this device and origin. They are not private across users of one browser profile. Use a separate profile on a shared machine. Signing out does not clear device projects.
- Room collaboration is per page with explicit Save and optimistic conflict checks. Participants see other changes via polling while the room is visible. Two artists cannot edit one stroke together. The host can reset the invite, invalidating current guest access. A former artist must rejoin to edit a claimed page. Room links are bearer invitations. Never post one as a reader link.
- Anyone can access a published edition, including its source artwork and selected narration. Do not publish without rights. Hosts and current contributors can withdraw editions. Offline or printed copies cannot be recalled. On Discover, Browse samples opens the built-in sample zines. Shelf lists public community editions and open boards.
- Room calls use browser WebRTC with direct peer connections and no external TURN relay. They work best on a shared network. Audio media is peer-to-peer. Voice notes and page narration are different stored clips with a 20-second recording limit and an encoded size limit. Recognition may send speech to a browser provider. Speech support varies. Typed commands and scripts remain available.
- Each shared page is capped at approximately 700 KB including inline images and audio. Media is stored inline. Cloud inference may have separate costs. Test account limits, use rates, privacy, moderation, deletion, abuse controls and physical print output before a broad launch. Live usage cost has not been measured.

## Optional Amazon Bedrock assistance

A new deployment without configuration defaults to off. All editing and publishing flows work without it. For an authorised cloud environment, pin a multimodal Nova model with a managed Bedrock integration. Only the server should receive BEDROCK_MODEL_ID, BEDROCK_REGION and FOLDPRESS_AI_LIMIT. The last value must be an integer from 1 to 100. Keep the budget on one stable database branch. A separate branch has a separate ledger. Any deployed branch configured with its own limit adds to the total.

The POST route at /api/assist requires a valid user token. The backend derives identity from the token, then server credentials reserve a slot in a transaction before inference. A slot is consumed even if the provider fails. There are eight slots per identity and a hard database maximum of 100 per branch. The server does not log or store input stories or images. Only an explicit request sends text or the rendered visible page to Bedrock. Review every suggestion before accepting it. The route caps output at 220 tokens and disables SDK retries. If the service is off or unavailable the local tools label their output. Enabling Bedrock incurs separate AWS usage charges.

## Amplify

See [Toolkit evidence](docs/agent-toolkit-proof.md). For authorised cloud testing use `aws amplifygen3 app list`, verify the app name is available, then `aws amplifygen3 deploy` from this directory for a preview. Check the CLI-provided URL, actual sign-up flow, availability, room permissions and costs on that environment before considering production. A website rollback does not revert database migrations.

## Illustration and narration studio

- Open Shapes for a searchable library of 300 illustrations and 12 original characters. Layers controls color, pose, expression, shade and cast presets. Save a character, photo, cutout or illustration with Save to cast. Photos can keep their original appearance or use Comic Ink, Pop-Art, Sketch or White Sticker Border. Tag a person, pet, object or prop. Insert, rename or delete entries from Shapes → My cast.
- My cast stores up to 48 presets in IndexedDB in this browser profile. Photos and thumbnails are resized and compressed. Clearing site data removes the library. A placed copy becomes part of the page, including in exported projects, shared rooms and published copies. Deleting a preset leaves those copies intact. In Ask AI → Story Director, choose a recurring character to place that artwork locally on all eight pages. Its image is excluded from the generation request.
- In Living Comic, filter 54 original tracks by genre, audition a track, set the volume and lower the music during narration. Web Audio synthesizes the arrangements locally. Preview the first two pages with one of 20 effects, three intensities and ten transitions, then export in vertical, square or landscape format. Flash Cut and Lightning Flash include light flashes.
- Run `python tests/avatar_ui.py` and `python tests/media_release.py` against a build on localhost port 3100 for cast, Webtoon, QR and video checks. Run `python tests/transition_matrix.py` to encode and decode all 30 transition and format combinations with Chrome, Playwright and PyAV. The contact sheet is written to `tmp/transition-matrix.png`.
- Choose Remove background on a selected photo. The wand, erase, restore and MediaPipe portrait mask operate locally. MediaPipe Tasks Vision WebAssembly is copied from the installed package by the Next config. The bundled [Selfie Segmenter](https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite) is the float16 v1 model, SHA-256 191ac9529ae506ee0beefa6b2c945a172dab9d07d1e802a290a4e4038226658b.
- In a regular room, choose a claimed page → Live sketch. Each participant can add ten temporary strokes. The assigned artist can save the current group drawing. Cursor updates use authenticated database calls, throttle movement and expire from peers after inactivity. Blind rooms exclude this feature.
- Ask AI → Rewrite book edits the existing visible text. Use Dictate prompt on supported browsers or type. Check all eight pages before accepting. Rewrites clear old translated tracks and keep recordings for manual review.
- In Export → Living Comic choose the video language, subtitles, voice and scene effects. Preview voice creates one clip and Narrate all pages generates the remaining nonempty lines. Selecting a matching voice and script reuses the clip. A microphone take overrides a generated clip. Video clips stay separate from the book. Use recording for Telugu and Tamil.
- The server authenticates each Polly request, reserves one of 24 per account and 100 per database branch, then requests plain text synthesis in us-east-1. Up to 500 characters per clip. A failed request after reservation can use a slot. No automatic reset. Billing depends on the selected engine. Server credentials need polly:SynthesizeSpeech in addition to the existing backend access. Keep keys out of project files.
- Run node scripts/stock.mjs to rebuild lib/stock.json from the pinned Noto set. [Credits](public/credits/art.txt) and [Apache 2.0](public/credits/apache-2.txt) apply to those illustrations and MediaPipe. The original FoldPress code and cast keep the repository license.
