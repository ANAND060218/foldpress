import assert from "node:assert/strict";
import test from "node:test";
import { speakerBeats } from "../lib/speech";
test("Tagged speakers retain identity and colour across sentences in four panels", () => {
  const beats = speakerBeats(
    "Mira: Wait. Stop!\nరవి: హాయ్\nMira: Go. next panel मीरा: चलो",
  );
  assert.equal(beats.length, 4);
  assert.equal(beats[2].tint, beats[0].tint);
  assert.notEqual(beats[0].tint, beats[1].tint);
  assert.equal(beats[1].speaker, "రవి");
  assert.equal(beats[3].speaker, "मीरा");
  assert.equal(speakerBeats("This is one. This is two.").length, 2);
});
