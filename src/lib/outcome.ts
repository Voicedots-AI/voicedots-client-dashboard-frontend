/** What to call a conversation's outcome on screen. "Not Assessable" says nothing
 *  about why, so it is replaced with the reason. */
export function outcomeLabel(c: { category?: string | null; analysed?: boolean; analysis_due?: boolean; spoke?: boolean }) {
  if (c.analysed === false) return c.analysis_due ? "Analysing" : "Not analysed";
  if (c.category && c.category !== "Not Assessable") return c.category;
  return c.spoke === false ? "No reply from caller" : "Too little speech";
}
