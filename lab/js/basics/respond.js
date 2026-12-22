/** What a step says about the code they have at this moment. before: it was right at some point. stuck: it's in a loop that never ends. */
export function respond(step, now, {before = false, was = now, stuck = false} = {}) {
  const good = !!(before && step.holds ? step.holds(now) : step.done(now, was));
  if (good) return {good, html: typeof step.end === "function" ? step.end(now) : step.end};
  if (stuck) return {good, html: step.whenStuck?.(now) || step.text};
  const gone = !now.error && step.needs?.find(v => !(v in now.values));
  if (gone) return {good, html: `You need a variable called <code>${gone}</code> with something stored in it. Put it back, or press Start over.`};
  return {good, html: step.oops?.(now, was) || (before && step.after?.(now)) || step.text};
}
