/** "Presented 3 times, 1 recorded", or "" when no talk is known. */
export function formatTalkCounts(recorded: number, listed: number) {
  const total = recorded + listed;
  if (total === 0) {
    return "";
  }

  const times = total === 1 ? "once" : `${total} times`;
  if (recorded === 0) {
    return `Presented ${times}`;
  }
  return `Presented ${times}, ${recorded === total ? (total === 1 ? "recorded" : "all recorded") : `${recorded} recorded`}`;
}
