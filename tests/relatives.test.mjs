// Children and siblings across several families (web/src/relatives.ts), the family graph's siblings, and story links
// as text (worker/story-links.ts). Invented people only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { childrenOf, siblingsOf } from "../web/src/relatives.ts";
import { familyLayout, rels } from "../web/src/familyLayout.ts";
import { storyExcerpt, storyLinkIds, unlinkStory } from "../worker/story-links.ts";

/** A tree from {family: [husband, wife, children, more]} and birth years; people's famc and fams follow. */
function tree(families, born = {}, sex = {}) {
  const D = { people: {}, families: {}, research: {}, home: "PAT" };
  const person = (id) => (D.people[id] ||= { id, name: `Example ${id}`, sex: sex[id], famc: [], fams: [], birth: born[id] ? { sort: born[id] * 10000 } : null });
  for (const [id, [husband, wife, children, more]] of Object.entries(families)) {
    D.families[id] = { id, husband, wife, children, ...more };
    for (const x of [husband, wife]) if (x) person(x).fams.push(id);
    for (const c of children) person(c).famc.push(id);
  }
  return D;
}
const M = { PAT: "M" };
const kids = (D, id = "PAT") => childrenOf(D, id).map((c) => [c.id, ...c.others.map((o) => o.id || `no ${o.missing}`)].join(" "));
const sibs = (D, id) => siblingsOf(D, id).map((s) => `${s.id}${s.half ? " half" : ""}`);

test("children: one family", () => {
  assert.deepEqual(kids(tree({ F1: ["PAT", "ANN", ["B", "A"]] }, { A: 1900, B: 1902 }, M)), ["A ANN", "B ANN"]);
});
test("children: two known spouses, in one list by birth", () => {
  const D = tree({ F1: ["PAT", "ANN", ["A", "C"]], F2: ["PAT", "SUE", ["B"]] }, { A: 1900, B: 1902, C: 1904 }, M);
  assert.deepEqual(kids(D), ["A ANN", "B SUE", "C ANN"]);
});
test("children: one known and one unknown spouse", () => {
  const D = tree({ F1: ["PAT", "ANN", ["B", "C"]], F2: ["PAT", null, ["A"]] }, { A: 1896, B: 1900, C: 1904 }, M);
  assert.deepEqual(kids(D), ["A no mother", "B ANN", "C ANN"], "the eldest comes first, though their family is listed second");
});
test("children: only an unknown spouse; the missing parent is named by the person's sex", () => {
  assert.deepEqual(kids(tree({ F1: ["PAT", null, ["A"]] }, {}, M)), ["A no mother"]);
  assert.deepEqual(kids(tree({ F1: [null, "PAT", ["A"]] }, {}, { PAT: "F" })), ["A no father"]);
  assert.deepEqual(kids(tree({ F1: ["PAT", null, ["A"]] })), ["A no parent"]);
});
test("children: no birth year comes last, in the recorded order", () => {
  const D = tree({ F1: ["PAT", "ANN", ["X", "B"]], F2: ["PAT", null, ["Y", "A"]] }, { A: 1896, B: 1900 }, M);
  assert.deepEqual(kids(D), ["A no mother", "B ANN", "X ANN", "Y no mother"]);
});
test("children: listed once when in two families, and a parent this view hides is marked", () => {
  assert.deepEqual(kids(tree({ F1: ["PAT", "ANN", ["A"]], F2: ["PAT", "SUE", ["A"]] }, {}, M)), ["A ANN SUE"]);
  const D = tree({ F1: ["PAT", null, ["A"], { partial: true }] }, {}, M);
  assert.equal(childrenOf(D, "PAT")[0].others[0].partial, true);
});

test("siblings: half-siblings are listed with full ones and marked, both ways", () => {
  const D = tree({ F1: ["PAT", "ANN", ["B", "C"]], F2: ["PAT", null, ["A"]], F3: ["TOM", "ANN", ["E"]] }, { A: 1896, B: 1900, C: 1904, E: 1910 }, M);
  assert.deepEqual(sibs(D, "C"), ["A half", "B", "E half"]);
  assert.deepEqual(sibs(D, "A"), ["B half", "C half"]);
});
test("siblings: the same couple recorded as two families has full siblings", () => {
  assert.deepEqual(sibs(tree({ F1: ["PAT", "ANN", ["A"]], F2: ["PAT", "ANN", ["B"]] }), "A"), ["B"]);
});
test("family graph: half-siblings are drawn, linked to the parent they share", () => {
  const D = tree({ F1: ["PAT", "ANN", ["B"]], F2: ["PAT", null, ["A"]] }, { A: 1896, B: 1900 }, M);
  const g = familyLayout(D, rels(D), "B", { up: 1, down: 0, sibs: true });
  assert.ok(g.placed.has("A"));
  assert.deepEqual(g.edges.filter((e) => e.b === "A"), [{ a: "PAT", b: "A", kind: "pc" }]);
});

test("story links become their text, whatever the kind of id, before an excerpt is cut", () => {
  const names = (id) => ({ I5: "Ann Example" })[id];
  const body = "a son was born to [[NIabc123|Pat Example]] and [[I5]].\n\nMore.";
  assert.equal(storyExcerpt(body, names), "a son was born to Pat Example and Ann Example.");
  assert.deepEqual(storyLinkIds(body), ["NIabc123", "I5"]);
  assert.equal(unlinkStory("[[NIabc123|Pat]] and [[I9]]"), "Pat and I9");
  for (let n = 150; n < 225; n++) {
    const cut = storyExcerpt(`${"x".repeat(n)} [[NIabc123|Pat Example]] ${"y".repeat(100)}`, names);
    assert.ok(cut.length <= 220 && !/[[\]|]|NIabc/.test(cut), cut);
  }
});
