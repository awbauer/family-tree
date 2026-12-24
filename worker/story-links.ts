// Links to people in story text: [[I12|label]] or [[I12]]. Any person id counts: an import's (I12) and those the app
// gives people added in it (NI…). Shared by the Worker and the site (web/src/storyLinks.ts).

/** One link; group 1 is the id, group 2 the label. A source string, so that each user makes its own RegExp. */
export const STORY_LINK = String.raw`\[\[([^|\]]+)(?:\|([^\]]+))?\]\]`;

/** The ids linked in a story, in order. */
export const storyLinkIds = (body: unknown) => [...String(body ?? "").matchAll(new RegExp(STORY_LINK, "g"))].map((m) => m[1].trim());

/** Links replaced by the words they show: the label, or else the person's name. */
export const unlinkStory = (body: unknown, name: (id: string) => string | null | undefined = () => undefined) =>
  String(body ?? "").replace(new RegExp(STORY_LINK, "g"), (_, id: string, label?: string) => label || name(id.trim()) || id.trim());

/** The first paragraph as plain text, for cards. Links become text before it is cut, so none is cut in half. */
export function storyExcerpt(body: unknown, name: (id: string) => string | null | undefined, max = 220) {
  const first = unlinkStory(String(body ?? "").split(/\n\n/)[0], name).replace(/\*\*?([^*]+)\*\*?/g, "$1");
  return first.length > max ? first.slice(0, max - 3) + "…" : first;
}
