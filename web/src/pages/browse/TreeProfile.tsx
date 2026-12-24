import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { useData } from "../../data";
import { mentionsFor, storiesFor } from "../../tree";
import type { Person } from "../../types";
import { useBranchStyle } from "../../ui";
import { PersonFacts, PersonLife, PersonPortrait, RelationText } from "../person/Summary";
import { S } from "../../../../strings/index.ts";

const T = S.browse.tree.panel;

export function TreeProfile({ p, onPick, onClose, onCentre }: {
  p: Person; onPick: (id: string) => void; onClose: () => void; onCentre: () => void;
}) {
  const { D } = useData();
  const bstyle = useBranchStyle();
  const body = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [p.id]);
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [onClose]);

  const stories = p.private ? [] : [...storiesFor(D, p.id), ...mentionsFor(D, p.id)].slice(0, 3);
  const personLink = (id: string) => <button type="button" className="tree-name" onClick={() => onPick(id)}>{D.people[id].name}</button>;
  return (
    <aside className="tree-profile" role="dialog" aria-labelledby="tree-profile-name">
      <div className="tree-profile-head" style={bstyle(p.branch)}>
        <button type="button" className="btn tree-profile-close" aria-label={T.close} onClick={onClose}>×</button>
        {!p.private && D.scope?.view.media !== false && <PersonPortrait p={p} />}
        <div>
          <h2 id="tree-profile-name" ref={heading} tabIndex={-1}>{p.name}</h2>
          {!p.private && <><div className="small"><PersonLife p={p} /></div><div className="small muted"><RelationText p={p} personLink={personLink} /></div></>}
        </div>
      </div>
      <div className="tree-profile-body" ref={body}>
        <div className="btn-row tree-profile-actions">
          <Link className="btn primary" to={`/person/${p.id}`}>{T.fullProfile}</Link>
          <button type="button" className="btn" onClick={onCentre}>{T.centre}</button>
        </div>
        {!p.private && <PersonFacts p={p} personLink={personLink} />}
        {stories.length > 0 && <><h3>{T.stories}</h3><ul className="rel-list">{stories.map((story) => (
          <li key={story.slug}><Link to={`/story/${story.slug}`}>{story.title}</Link></li>
        ))}</ul></>}
      </div>
    </aside>
  );
}
