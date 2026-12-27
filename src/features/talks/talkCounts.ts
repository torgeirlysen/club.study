/** "1 recorded talk, 2 listed talks", or "" when there are none. */
export function formatTalkCounts(recorded: number, listed: number) {
  const parts = [
    [recorded, "recorded"],
    [listed, "listed"],
  ] as const;

  return parts
    .filter(([count]) => count > 0)
    .map(([count, kind]) => `${count} ${kind} ${count === 1 ? "talk" : "talks"}`)
    .join(", ");
}
