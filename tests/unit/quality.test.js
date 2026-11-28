import assert from "node:assert/strict";
import { test } from "node:test";
import { parseM2 } from "../../scripts/quality/falko-merlin.js";
import { reviewFindings } from "../../scripts/quality/review.js";
import { score } from "../../scripts/quality/scoring.js";

test("benchmark credits equivalent compact edits and counts each finding once", () => {
  const rows = [
    { id: "relative", text: "Der Mann der wartet", edits: [
      { start: 8, end: 8, replacements: [","], category: "punctuation" }
    ] },
    { id: "overlap", text: "The", edits: [
      { start: 0, end: 3, replacements: ["Der"], category: "spelling" },
      { start: 0, end: 3, replacements: ["Das"], category: "spelling" }
    ] },
    { id: "clean", text: "Das passt", edits: [] }
  ];
  const scores = score(rows, [
    [{ start: 4, end: 8, suggestions: ["Mann,"] }, { start: 8, end: 8, suggestions: [","] }],
    [{ start: 0, end: 3, suggestions: ["Das", "Der"] }],
    [{ start: 4, end: 9, suggestions: ["paßt"] }]
  ]);
  assert.equal(scores.found, 2);
  assert.equal(scores.first, 2);
  assert.equal(scores.findings, 3);
  assert.equal(scores.cleanFindings, 1);
  assert.equal(scores.cleanWords, 2);
});

test("M2 loader reconstructs German punctuation and uses one annotator", () => {
  const rows = parseM2("S Wir gehen weil es passt .\nA 2 2|||PUNCT|||,|||REQUIRED|||-NONE-|||0\n"
    + "A 1 2|||VERB|||laufen|||REQUIRED|||-NONE-|||1\n\nS Das passt .\nA -1 -1|||noop|||-NONE-|||REQUIRED|||-NONE-|||0\n");
  assert.equal(rows[0].text, "Wir gehen weil es passt.");
  assert.deepEqual(rows[0].edits, [{ start: 9, end: 9, replacements: [","], category: "Zeichensetzung" }]);
  assert.deepEqual(rows[1].edits, []);
});

test("manual review counts confirmed false alarms only after every unmatched finding is reviewed", () => {
  const rows = [
    { id: "mail", genre: "E-Mail", text: "Das läuft gutt.", edits: [
      { start: 10, end: 14, replacements: ["gut"], category: "Rechtschreibung" }
    ] },
    { id: "form", genre: "Webformular", text: "Der Link funktioniert.", edits: [] }
  ];
  const candidates = [];
  const scores = score(rows, [
    [{ id: "typo", start: 10, end: 14, suggestions: ["gut"] }, { id: "case", start: 0, end: 3, suggestions: ["das"] }],
    [{ ruleId: "word", start: 4, end: 8, suggestions: [] }]
  ], candidates);
  const initial = reviewFindings(candidates, scores.words);
  assert.deepEqual(initial.findings.map(({ rowId, ruleId }) => [rowId, ruleId]), [["mail", "case"], ["form", "word"]]);
  const [mail, form] = initial.findings;
  const falseAlarm = { id: mail.id, falseAlarm: true };
  const partial = reviewFindings(candidates, scores.words, [falseAlarm]);
  assert.equal(partial.metrics.pending, 1);
  assert.equal(partial.metrics.falseAlarmsPerThousandWords, null);
  const complete = reviewFindings(candidates, scores.words, [falseAlarm, { id: form.id, falseAlarm: false, note: "Real issue" }]);
  assert.equal(complete.metrics.falseAlarms, 1);
  assert.equal(complete.metrics.falseAlarmsPerThousandWords, 1000 / 6);
  assert.equal(complete.findings[1].note, "Real issue");
  assert.throws(() => reviewFindings(candidates.slice(1), scores.words, [falseAlarm]), /absent from this run/u);
});
