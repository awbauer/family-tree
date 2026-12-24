import { type ReactNode } from "react";
import { Link } from "react-router";
import { useData } from "../../data";
import { documentType } from "../../documents";
import { isUnknown, PersonLink, years } from "../../lib";
import { homeFirst, initials, mediaUrl, parentsOf, spousesOf } from "../../tree";
import { childrenOf, siblingsOf, type OtherParent } from "../../relatives";
import type { Person } from "../../types";
import { S } from "../../../../strings/index.ts";

const T = S.person.page;
type RenderPerson = (id: string) => ReactNode;
const defaultPersonLink: RenderPerson = (id) => <PersonLink id={id} />;

export function PersonPortrait({ p }: { p: Person }) {
  const { D, tree } = useData();
  const media = (D.research.media as Record<string, { file: string; portrait?: boolean }[]> | undefined)?.[p.id] || [];
  const images = media.filter((m) => !documentType(m.file) && !/\.pdf$/i.test(m.file));
  const portrait = images.find((m) => m.portrait) || images[0];
  return <div className="portrait">{portrait ? <img referrerPolicy="no-referrer" src={mediaUrl(portrait.file, tree, D.previewView)} alt={p.name} /> : initials(p)}</div>;
}

export function PersonLife({ p }: { p: Person }) {
  return <>{p.birth?.date || "?"} – {p.death ? p.death.date || "?" : p.living ? T.living : "?"}</>;
}

export function RelationText({ p, personLink = defaultPersonLink }: { p: Person; personLink?: RenderPerson }) {
  const { D } = useData();
  const first = homeFirst(D);
  if (p.id === D.home) return <>{T.relation.thisIs(first)}</>;
  if (p.relation) return <>{T.relation.relativeOf(first, p.relation)}</>;
  if (p.relationVia && D.people[p.relationVia]) return <>{T.relation.byMarriageVia} {personLink(p.relationVia)} ({D.people[p.relationVia].relation || ""})</>;
  return <>{T.relation.notEstablished}</>;
}

function RelLine({ pid, extra, personLink }: { pid?: string | null; extra?: string; personLink: RenderPerson }) {
  const { D } = useData();
  if (!pid || !D.people[pid]) return <li><span className="muted">{T.unknown}</span></li>;
  return <li><span>{personLink(pid)}{extra && <> <span className="muted small">{extra}</span></>}</span><span className="yrs">{years(D.people[pid])}</span></li>;
}

export function PersonFacts({ p, personLink }: { p: Person; personLink?: RenderPerson }) {
  const { D } = useData();
  const { id } = p;
  const Heading = personLink ? "h3" : "h4";
  const link = personLink ?? defaultPersonLink;
  const parents = parentsOf(D, id), families = spousesOf(D, id), children = childrenOf(D, id), sibs = siblingsOf(D, id);
  const spouses = families.filter((f) => f.spouse && D.people[f.spouse]);
  const otherParent = (o: OtherParent) => o.id && !isUnknown(D.people[o.id]) ? T.facts.childWith(D.people[o.id].name)
    : (o.partial && !o.id ? T.facts.childParentHidden : T.facts.childNoParent)[o.missing];
  return (
    <div className={personLink ? "facts" : "card facts side side-facts"}>
      <Heading>{T.facts.title}</Heading>
      <dl>
        <dt>{T.facts.born}</dt><dd>{p.birth ? <>{p.birth.date || T.facts.dateUnknown}{p.birth.place && <><br /><span className="muted">{p.birth.place}</span></>}</> : <span className="muted">{T.unknown}</span>}</dd>
        {p.death && <><dt>{T.facts.died}</dt><dd>{p.death.date || T.facts.dateUnknown}{p.death.place && <><br /><span className="muted">{p.death.place}</span></>}</dd></>}
        {p.burial && <><dt>{T.facts.buried}</dt><dd>{p.burial.place}{p.burial.note && <><br /><span className="muted">{p.burial.note}</span></>}</dd></>}
        <dt>{T.facts.sex}</dt><dd>{p.sex === "M" ? T.facts.male : p.sex === "F" ? T.facts.female : <span className="sev-warn">{T.facts.sexNotRecorded}</span>}{p.sexOriginal && <> <span className="small muted">{T.facts.sexCorrected(p.sexOriginal || "—")}</span></>}</dd>
      </dl>
      <Heading>{T.facts.parents}</Heading>
      {parents.length ? parents.map(({ father, mother }, i) => (
        <ul className="rel-list" key={i}>{parents.length > 1 && <li className="small sev-err">{T.facts.parentSet(i + 1, parents.length)}</li>}<RelLine personLink={link} pid={father} /><RelLine personLink={link} pid={mother} /></ul>
      )) : <p className="muted small">{T.facts.parentsNone}</p>}
      {spouses.length > 0 && <><Heading>{spouses.length > 1 ? T.facts.spouses : T.facts.spouse}</Heading><ul className="rel-list">{spouses.map(({ fam, spouse }) => {
        const m = (fam.events || []).find((e) => e.type === "Marriage");
        return <RelLine personLink={link} key={fam.id} pid={spouse} extra={m && m.dateDisplay ? T.facts.married(m.dateDisplay) : ""} />;
      })}</ul></>}
      {children.length > 0 && <><Heading>{T.facts.children}</Heading><ul className="rel-list">{children.map((c) => <RelLine personLink={link} key={c.id} pid={c.id} extra={families.length > 1 ? c.others.map(otherParent).join(", ") : ""} />)}</ul></>}
      {sibs.length > 0 && <><Heading>{T.facts.siblings}</Heading><ul className="rel-list">{sibs.map((s) => <RelLine personLink={link} key={s.id} pid={s.id} extra={s.half ? T.facts.half : ""} />)}</ul></>}
      {!personLink && <div className="btn-row" style={{ marginTop: 14 }}><Link className="btn" to={`/tree/${id}`}>{T.facts.ancestors}</Link><Link className="btn" to={`/tree/${id}?mode=desc`}>{T.facts.descendants}</Link></div>}
    </div>
  );
}
