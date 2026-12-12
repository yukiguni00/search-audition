// Independent DOM expectation: work from the published result fields and lineups.
const {normalize} = require('./integrity.cjs');
const aliases = new Map(require('../../data/performer-aliases.json').aliases.flatMap(group =>
  group.aliases.map(alias => [normalize(alias), normalize(group.currentName)])));
const key = name => aliases.get(normalize(name)) ?? normalize(name);

function expectedPendingCards(events, today) {
  const pending = new Map();
  for (const event of events) {
    const qualifiers = [event.qualifiedResult === 'none' ? [] : event.qualifiedPerformers, event.additionalQualifiedPerformers];
    const advances = event.stageResults ?? qualifiers.map(performers => ({
      status:'advanced', nextEventType:'audition-2nd-east', nextDate:event.qualifiedNextStageDate, performers,
    }));
    for (const result of advances) {
      const {nextEventType, nextDate, performers} = result;
      const end = result.nextDateEnd || nextDate;
      if (result.status !== 'advanced' || !nextEventType || !performers?.length || (end && end < today)) continue;
      const assigned = new Set(events.filter(slot => nextDate && slot.eventType === nextEventType &&
        slot.date <= end && (slot.dateEnd || slot.date) >= nextDate).flatMap(slot =>
        [slot, ...(slot.sessions ?? [])].flatMap(part => (part.performers ?? []).map(key))));
      const id = `event-pending-${nextEventType}-${nextDate || 'undecided'}-${end || 'undecided'}`;
      for (const name of performers) {
        const identity = key(name);
        if (assigned.has(identity)) continue;
        if (!pending.has(id)) pending.set(id, new Map());
        const names = pending.get(id);
        if (!names.has(identity)) names.set(identity, name);
      }
    }
  }
  return pending;
}
module.exports = {expectedPendingCards};
