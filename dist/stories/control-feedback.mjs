// Some settings alter a bill, cost or delivery figure without changing the headline.
export function controlFeedback(current, previous) {
  if (!previous || current.headline !== previous.headline) return current.headline;

  const changed = current.metrics.find((metric, index) => {
    const prior = previous.metrics[index];
    return metric.label !== prior?.label || metric.value !== prior?.value;
  });
  if (changed) return changed.label + ' · ' + changed.value;

  // Moving a trading-day clock can change who is working while the day's totals stay fixed.
  if (current.body !== previous.body) {
    const sentences = text => text.split(/(?<=[.!?])\s+/);
    const prior = sentences(previous.body);
    const changedSentence = sentences(current.body).find((sentence, index) => sentence !== prior[index]);
    if (changedSentence) return changedSentence;
  }
  return current.headline;
}
