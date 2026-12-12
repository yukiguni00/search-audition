'use strict';

function checkAdvancementRoutes(events, routes, key) {
  const cutoff = '2026-12-23';
  const second = 'audition-2nd-east';
  const downstream = ['kakeru-challenge-east', 'kiwami-grand-battle-east'];
  const types = [second, ...downstream];
  const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
  const validDate = date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
  const interval = (start, end = start) => {
    requireThat(validDate(start) && validDate(end) && start <= end, '進出経路の日付範囲が不正');
    return [start, end];
  };
  const contains = (start, end, a, b) => start <= a && b <= end;
  requireThat(Array.isArray(routes), '進出経路定義は配列');
  const groups = routes.map(route => {
    requireThat(types.includes(route.type), '進出経路の種別が不正');
    const [start, end] = interval(route.start, route.end);
    let sourceStart, sourceEnd;
    if (route.type === second) {
      requireThat(route.sourceStart === undefined && route.sourceEnd === undefined, '2ndの進出元は1st合格日程');
    } else {
      [sourceStart, sourceEnd] = interval(route.sourceStart, route.sourceEnd);
      requireThat(sourceEnd < start, '進出元は進出先より前');
    }
    return {type: route.type, start, end, sourceStart, sourceEnd,
      label: `${route.type} ${start}〜${end}`, qualified: new Set(), published: new Map()};
  });
  for (const [i, g] of groups.entries()) {
    requireThat(!groups.slice(0, i).some(h => h.type === g.type && h.start <= g.end && g.start <= h.end),
      `${g.label}: 進出経路の日付範囲重複`);
  }
  function destination(type, start, end = start) {
    const matches = groups.filter(g => g.type === type && g.start <= end && start <= g.end);
    if (!matches.length && end < cutoff) return undefined;
    requireThat(matches.length === 1 && contains(matches[0].start, matches[0].end, start, end),
      `${type} ${start}〜${end}: 進出経路未登録または範囲不一致`);
    return matches[0];
  }
  function eventNames(ev) {
    return [...(ev.performers || []), ...(ev.sessions || []).flatMap(s => s.performers || [])];
  }
  for (const ev of events) {
    if (ev.eventType === 'audition-1st-east' && ev.qualifiedNextStageDate) {
      const date = ev.qualifiedNextStageDate;
      const g = destination(second, date);
      if (g) for (const name of [...(ev.qualifiedPerformers || []), ...(ev.additionalQualifiedPerformers || [])]) g.qualified.add(key(name));
    }
    if (ev.eventType !== second) continue;
    const sourceEnd = ev.dateEnd || ev.date;
    const strictSource = sourceEnd >= cutoff || groups.some(g => g.type === second && contains(g.start, g.end, ev.date, sourceEnd));
    const sourceNames = new Set(eventNames(ev).map(key));
    for (const result of ev.stageResults || []) {
      if ((result.status || 'advanced') !== 'advanced' || !downstream.includes(result.nextEventType)) continue;
      const names = result.performers || [];
      const g = result.nextDate ? destination(result.nextEventType, result.nextDate, result.nextDateEnd || result.nextDate) : undefined;
      if (strictSource || g) for (const name of names) requireThat(sourceNames.has(key(name)),
        `${ev.id}: 元の2nd出演者にいない進出者 ${name}`);
      if (!g) continue; // A still-undated advancement is not a confirmed destination roster.
      requireThat(contains(g.sourceStart, g.sourceEnd, ev.date, sourceEnd),
        `${g.label}: 指定された進出元と不一致 ${ev.id}`);
      for (const name of names) g.qualified.add(key(name));
    }
  }
  for (const ev of events) {
    if (!types.includes(ev.eventType)) continue;
    const g = destination(ev.eventType, ev.date, ev.dateEnd || ev.date);
    if (!g) continue;
    const sessions = ev.sessions || [];
    function add(names, slot) {
      for (const name of names || []) {
        const k = key(name);
        requireThat(g.qualified.has(k), `${g.label}: 進出元にいない出演者 ${name} (${slot})`);
        requireThat(!g.published.has(k), `${g.label}: 出演部重複 ${name} (${g.published.get(k)} / ${slot})`);
        g.published.set(k, slot);
      }
    }
    if (!sessions.length) {
      add(ev.performers, ev.id);
    } else {
      const sessionNames = new Set(sessions.flatMap(s => (s.performers || []).map(key)));
      // A parent list may be empty or a summary of the session lists, not an extra slot.
      const parent = new Set((ev.performers || []).map(key));
      requireThat(!parent.size || (parent.size === sessionNames.size && [...parent].every(k => sessionNames.has(k))),
        `${ev.id}: 親名簿と部別名簿が不一致`);
      for (const [i, session] of sessions.entries()) {
        requireThat(validDate(session.date) && contains(ev.date, ev.dateEnd || ev.date, session.date, session.date),
          `${ev.id}: 部別日付が開催範囲外`);
        add(session.performers, `${ev.id}#${i + 1}`);
      }
    }
  }
  // A missing qualifier is intentionally allowed: absence or the assignment may be unannounced.
  return groups.map(g => ({type:g.type, start:g.start, end:g.end, qualified:g.qualified.size,
    published:g.published.size, unassigned:[...g.qualified].filter(k => !g.published.has(k)).length}));
}

module.exports = { checkAdvancementRoutes };
