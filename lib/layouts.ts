import { layer, type Layer } from "./book";
// Twelve columns and sixteen rows. Each entry places a photo well, line of type,
// speech panel or illustration in the safe print area. Order is back to front.
type Card = [string, string, string];
export const cards: Card[] = [
  ["Comics", "Arrival strip", "p0065 p6065 p05c6 s0b44bolt t4b84The arrival"],
  ["Comics", "Second thoughts", "p0089 p8049 b0984Really? s8944cloud"],
  ["Comics", "Long pause", "p00c3 p03c8 p0bc5 b1473Wait."],
  ["Comics", "Big entrance", "p00c9 p0947 p4947 p8947 s8044boom"],
  ["Comics", "Three windows", "p004a p414a p824a t0ca4Three stops"],
  ["Comics", "Flashback", "p00cf p7046 b1974Before that"],
  [
    "Photo Memories",
    "Two photos side by side",
    "p006c p606c t0cc4Side by side",
  ],
  ["Photo Memories", "Stacked split", "p00c7 p07c7 t0ec2Morning and night"],
  ["Photo Memories", "Hero and inset", "p00cb p6657 t0c64Up close"],
  [
    "Photo Memories",
    "Four panel grid",
    "p0067 p6067 p0767 p6767 t0ec2Small joys",
  ],
  ["Photo Memories", "Tape collage", "p0168 p5268 p2867 s4042tape s5942tape"],
  [
    "Photo Memories",
    "Family album",
    "p00c8 p0845 p4845 p8845 t0dc3A long weekend",
  ],
  [
    "College",
    "Class of tomorrow",
    "t00c3Class of 27 p0368 p6368 t0bc4We made it",
  ],
  ["College", "Dorm wall", "p0056 p6068 p0668 p7855 s4c44pin"],
  [
    "College",
    "Campus timetable",
    "t00c3Day one t034409:00 t4384The studio t074412:00 t4784The canteen p0bc5",
  ],
  [
    "College",
    "Club flyer",
    "s8044spark t0085Open mic p05c8 t0dc3Friday at six",
  ],
  ["College", "Last lecture", "p007f t7055Notes t7556Stay curious s7b54leaf"],
  ["College", "Yearbook", "p0046 p4046 p8046 t06c3Our class p0946 p4946 p8946"],
  [
    "Travel",
    "Rail ticket",
    "s0033ticket t3093On the train p03cb t0ec2Platform seven",
  ],
  ["Travel", "Headland", "p00c6 t0684Looking west s8644compass p0ac6"],
  ["Travel", "Folded map", "p009a s9034pin s9534sparkline t0ac5Lost again"],
  ["Travel", "Three panel strip", "p004c p404c p804c t0cc3Postcards"],
  ["Travel", "Sea crossing", "p00c9 s09c3waves t1c94The last ferry"],
  ["Travel", "Field journal", "t00c3Field notes p0376 t7356Rain p0967 p6967"],
  [
    "Poetry",
    "Margin notes",
    "t008bAfter the rain t8048Note 1 s8844rain t0cc4The path shines",
  ],
  ["Poetry", "Dusk refrain", "s0077moon t5774Dusk t2b84Again"],
  ["Poetry", "Concrete stairs", "t0043I t2353climb t4663into t5963light"],
  ["Poetry", "Quiet water", "t10b4I wait s04c5waves t5874for you"],
  [
    "Poetry",
    "Morning sonnet",
    "s9034sun t0095Morning t1586A window opens s0cc2divider",
  ],
  ["Poetry", "Haiku garden", "p0086 s8046leaf t16a4First frost t2a94Last rose"],
  [
    "Recipes",
    "Recipe card",
    "p00c6 t0663Serves 2 t6663Ten min t0967Rice t6967Steam",
  ],
  [
    "Recipes",
    "Ingredients list",
    "t00c3The pantry p035b t5374Salt t5774Pepper t5b74Chilli",
  ],
  [
    "Recipes",
    "Four steps",
    "t00c3Bake with me p0365 t6365Mix t0865Bake p6865 t0dc3Leave to cool",
  ],
  [
    "Recipes",
    "Kitchen timer",
    "s0034sparkline t3094Prep time p04c7 t0bc4Rest for five",
  ],
  [
    "Recipes",
    "Family table",
    "p0078 t7058Spice mix t0887Amma taught me s8846heart",
  ],
  ["Recipes", "Taste test", "p0069 p6069 t0965Sweet t6965Sour s0ec2divider"],
  ["Posters", "Midnight gig", "t00c4Live at 12 s14a8moon t0cc4Roof garden"],
  ["Posters", "Power cut", "s0069bolt t6065No t6565Power t0ac5Bring a torch"],
  ["Posters", "Film society", "s00c5film t05c5Cinema night p0a85 t8a45Gate 2"],
  ["Posters", "Sale notice", "s3098burst t08c4Book fair t1ca4One day only"],
  ["Posters", "Sun festival", "s00c9sun t19a3Harvest t3c63Noon"],
  ["Posters", "Art market", "p00c4 t04c4Make it s0855tape t5875Sunday"],
  [
    "Columns",
    "One column",
    "t00c4A single voice t04caWrite the story here s0ec2divider",
  ],
  ["Columns", "Two columns", "t00c3Two views t036dMy story t636dYour story"],
  [
    "Columns",
    "Magazine editorial",
    "p00c5 t05c4Feature t0967Story t6967Interview",
  ],
  ["Columns", "Sidebar", "t0085Dispatch t058bMain story p8047 t8748Aside"],
  ["Columns", "Photo essay", "p005a t5075A detail p5576 t0bc4At the fair"],
  [
    "Columns",
    "Interview",
    "t00c4Q and A b0484Why now? b4884Why wait? s0c44callout",
  ],
  [
    "Relay",
    "A line of flight",
    "s8034cloud t0074Take off s3584sparkline t0b94Over the roofs",
  ],
  [
    "Relay",
    "A shared rhythm",
    "t00c4Your beat s05c3sparkline s18a3sparkline t5c74My echo",
  ],
  ["Relay", "Follow the road", "s00c6city t0644Go s4654pin t5974Home"],
  [
    "Relay",
    "Passing a secret",
    "b0084Psst s4444callout b4884Your turn t0cc3Pass it on",
  ],
  ["Relay", "River bend", "t0084I followed s04c4waves p4877 s0855leaf"],
  ["Relay", "Star chain", "s0033spark s3355spark s8544moon t0ac4Our night sky"],
  ["Minimal", "Title leaf", "s0022divider t04c6First edition t0c94Volume one"],
  ["Minimal", "Last word", "t109bEnough s8c43divider"],
  ["Minimal", "Single frame", "p12a9 t2c83One thing"],
  ["Minimal", "Ink and paper", "s0098halftone t3894In print t0d93Issue two"],
  [
    "Minimal",
    "Colophon card",
    "s00c2divider t02c4Made by t06c4Printed in s0cc2divider",
  ],
  ["Minimal", "Tiny dedication", "s4144heart t16a6For you"],
];
export function compose(plan: string) {
  const out: Layer[] = [];
  for (const part of plan.split(/ (?=[ptsb][0-9a-f]{4})/)) {
    const [x, y, w, h] = [...part.slice(1, 5)].map((n) => parseInt(n, 16));
    const at = { x: 36 + x * 29, y: 72 + y * 29, w: w * 29 - 6, h: h * 29 - 6 };
    const label = part.slice(5);
    const kind = part[0];
    if (kind === "p") out.push(layer("photo", { ...at, text: "", weight: 2 }));
    else if (kind === "s")
      out.push(
        layer("star", {
          ...at,
          stamp: label as Layer["stamp"],
          color: "#c04a2c",
        }),
      );
    else {
      const size = Math.min(
        kind === "b" ? 22 : 38,
        Math.max(13, Math.floor(((at.w - 26) * 1.58) / label.length)),
        Math.floor((at.h - 10) / 1.4),
      );
      out.push(
        layer(kind === "b" ? "bubble" : "text", {
          ...at,
          text: label,
          size,
          font:
            kind === "b"
              ? "DM Sans"
              : out.length
                ? "Space Grotesk"
                : "Fraunces",
          bold: out.length === 0,
          color: "#183733",
        }),
      );
    }
  }
  return out;
}
