// The person page's family lists and story cards in a browser, with people added in the app (their ids start with NI,
// not I): children of a family with no spouse recorded, half-siblings, and links in stories. Invented people only.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { startDevServer } from "../tools/dev_server.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let srv, browser, page, id;

before(async () => {
  srv = await startDevServer({ port: 0, site: resolve(ROOT, process.env.E2E_SITE || "dist/site"), quiet: true });
  const post = async (path, body) => {
    const r = await fetch(`${srv.url}/api/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tree: "all", reason: "test", ...body }) });
    assert.ok(r.ok, `${path}: ${r.status} ${await r.clone().text()}`);
    return r.json();
  };
  const person = (key, given, sex, born) => ({ op: "person.create", id: `$${key}`, names: [{ given, surname: "Testcase" }], sex, events: born ? [{ type: "Birth", date: String(born) }] : [] });
  await post("edit", { ops: [
    person("pat", "Pat", "M", 1870), person("ann", "Ann", "F", 1875), person("bo", "Bo", "M", 1900), person("cy", "Cy", "M"), person("tess", "Tess", "F", 1896),
    { op: "family.create", husband: "$pat", wife: "$ann", children: ["$cy", "$bo"] },
    { op: "family.create", husband: "$pat", children: ["$tess"] },
  ] });
  const people = Object.values((await (await fetch(`${srv.url}/api/tree?tree=all`)).json()).people);
  id = Object.fromEntries(people.filter((p) => p.surname === "Testcase").map((p) => [p.given, p.id]));
  assert.match(id.Pat, /^NI/);
  await post("stories", { title: "The Testcase family", people: [id.Bo], sources: [{ title: "An example register", note: "Example archive" }],
    body: `In 1900 a son was born to [[${id.Pat}|Pat Testcase]] and his wife [[${id.Ann}|Ann]].` });
  browser = await chromium.launch();
  page = await browser.newPage();
}, { timeout: 90_000 });
after(async () => { await browser?.close(); await srv?.close(); }, { timeout: 30_000 });

const open = async (hash, selector) => { await page.goto(`${srv.url}/#${hash}`); await page.waitForSelector(selector, { timeout: 15000 }); };
/** Open a person's page and wait until it is theirs (moving between people keeps the same document). */
const openPerson = async (given) => {
  await open(`/person/${id[given]}`, ".facts");
  await page.waitForFunction((name) => document.querySelector("h1")?.textContent.includes(name), `${given} Testcase`, { timeout: 8000 });
};
/** The rows under a heading of the facts card. */
const list = async (heading) => {
  const rows = await page.locator(".facts h4").getByText(heading, { exact: true }).locator("xpath=following-sibling::ul[1]/li").allInnerTexts();
  return rows.map((r) => r.replace(/\s+/g, " ").trim());
};

test("one Children list across families, by birth, each with the other parent", async () => {
  await openPerson("Pat");
  const kids = await list("Children");
  assert.deepEqual(kids.map((k) => k.split(" ")[0]), ["Tess", "Bo", "Cy"]);
  assert.match(kids[0], /mother not recorded/);
  assert.match(kids[1], /with Ann Testcase/);
  assert.equal((await list("Spouse")).length, 1);
  const headings = await page.locator(".facts h4").allTextContents();
  assert.equal(headings.filter((h) => h === "Children").length, 1);
  assert.ok(!headings.includes("Family"));
});
test("half-siblings are in the list, marked, and in the family graph", async () => {
  await openPerson("Bo");
  const sibs = await list("Siblings");
  assert.match(sibs[0], /^Tess Testcase half/);
  assert.doesNotMatch(sibs[1], /half/);
  assert.equal(await page.locator(`.family-graph a[href="#/person/${id.Tess}"]`).count(), 1);
});
test("story cards show link text, and stories link people added in the app", async () => {
  const text = "a son was born to Pat Testcase and his wife Ann.";
  for (const hash of ["/stories", `/person/${id.Bo}`]) {
    await open(hash, ".story-card");
    const cards = (await page.locator(".story-card").allInnerTexts()).join("\n");
    assert.ok(cards.includes(text), cards);
    assert.ok(!cards.includes("[["));
  }
  await open("/story/the-testcase-family", ".prose");
  await page.waitForSelector(`.prose a[href="#/person/${id.Pat}"]`, { timeout: 8000 });
  await openPerson("Pat");
  await page.getByText("Mentioned in").first().waitFor({ timeout: 8000 });
});
