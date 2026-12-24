// Someone's children and siblings across all of their families, as the person page and the family graph list them.
// Pure, with no imports but types, so that Node can test it directly (tests/relatives.test.mjs).
import type { Family, Tree } from "./types";

const birth = (D: Tree, id: string) => (D.people[id]?.birth as any)?.sort || 99999999; // undated last
const byBirth = (D: Tree) => (a: { id: string }, b: { id: string }) => birth(D, a.id) - birth(D, b.id);
const familiesOf = (D: Tree, ids: string[] | undefined) => (ids || []).map((f) => D.families[f]).filter((f): f is Family => !!f);

/**
 * A child's other parent in one family. When there is none, `missing` says which parent that is, and `partial` that
 * this view leaves someone out of the family, so the parent may be recorded but not shown.
 */
export interface OtherParent { id: string | null; missing: "father" | "mother" | "parent"; partial: boolean }
export interface Child { id: string; others: OtherParent[] }

/** All of a person's children, each once, by birth. `others` has an entry for each of the person's families they're in. */
export function childrenOf(D: Tree, id: string): Child[] {
  const out = new Map<string, Child>(), sex = D.people[id]?.sex;
  for (const f of familiesOf(D, D.people[id]?.fams)) {
    const other = (f.husband === id ? f.wife : f.husband) || null;
    const o: OtherParent = { id: other && D.people[other] ? other : null, missing: sex === "M" ? "mother" : sex === "F" ? "father" : "parent", partial: !!f.partial };
    for (const c of f.children || []) {
      if (!D.people[c]) continue;
      const child = out.get(c) || { id: c, others: [] };
      if (!child.others.some((x) => x.id === o.id && x.partial === o.partial)) child.others.push(o);
      out.set(c, child);
    }
  }
  return [...out.values()].sort(byBirth(D));
}

/** Full and half siblings together, by birth. Half: they share one recorded parent, in another of that parent's families. */
export function siblingsOf(D: Tree, id: string): { id: string; half: boolean }[] {
  const out = new Map<string, { id: string; half: boolean }>(), own = familiesOf(D, D.people[id]?.famc);
  const add = (f: Family, half: boolean) => { for (const c of f.children || []) if (c !== id && D.people[c] && !out.has(c)) out.set(c, { id: c, half }); };
  for (const f of own) add(f, false);
  for (const f of own) for (const parent of [f.husband, f.wife]) if (parent) {
    for (const g of familiesOf(D, D.people[parent]?.fams)) if (!own.includes(g)) {
      // the same couple recorded as two families: their children are full siblings
      add(g, !own.some((x) => x.husband && x.wife && x.husband === g.husband && x.wife === g.wife));
    }
  }
  return [...out.values()].sort(byBirth(D));
}
