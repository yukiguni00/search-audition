'use strict';
const {isDeepStrictEqual} = require('node:util');

function checkUpdateScope(before, after, scope, base) {
  const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const own = (value, key) => Object.hasOwn(value, key);
  const sorted = list => [...list].sort();
  function byId(events, label) {
    requireThat(Array.isArray(events), `${label}: 公演配列が必要`);
    const map = new Map();
    for (const event of events) {
      requireThat(record(event) && typeof event.id === 'string' && event.id.length && !map.has(event.id),
        `${label}: 不正または重複の公演ID ${event?.id}`);
      map.set(event.id, event);
    }
    return map;
  }
  function changedKeys(a, b) {
    requireThat(record(a) && record(b), '監査または公演フィールドがオブジェクトではありません');
    return sorted([...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k =>
      own(a, k) !== own(b, k) || !isDeepStrictEqual(a[k], b[k])));
  }
  const old = byId(before.events, '変更前'), current = byId(after.events, '変更後');
  const changed = new Map();
  for (const id of sorted(new Set([...old.keys(), ...current.keys()]))) {
    const fields = !old.has(id) ? ['@add'] : !current.has(id) ? ['@remove'] : changedKeys(old.get(id), current.get(id));
    if (fields.length) changed.set(id, fields);
  }
  const unchangedOrder = map => [...map.keys()].filter(id => !changed.has(id));
  requireThat(isDeepStrictEqual(unchangedOrder(old), unchangedOrder(current)), '対象外公演の順序変更');
  const auditEvents = changedKeys(before.audit.events, after.audit.events);
  const auditSchedules = changedKeys(before.audit.schedules, after.audit.schedules);
  const otherAudit = changedKeys(before.audit, after.audit).filter(k => !['events','schedules'].includes(k));
  requireThat(!otherAudit.length, `未対応の監査構造変更: ${otherAudit.join(', ')}`);
  if (!changed.size && !auditEvents.length && !auditSchedules.length) return {events:0,auditEvents:0,auditSchedules:0};

  requireThat(record(scope), '公演・監査更新には tests/audit/update-scope.json が必要');
  requireThat(/^[a-f0-9]{40}$/.test(base) && scope.base === base,
    '更新対象のbase SHAが現在のPR基準と一致しません');
  requireThat(isDeepStrictEqual(sorted(Object.keys(scope)), sorted(['base','events','auditEvents','auditSchedules'])),
    '更新対象定義の項目が不正');
  requireThat(record(scope.events), '更新対象 events は公演IDと変更フィールドのオブジェクト');
  function uniqueStrings(value, label) {
    requireThat(Array.isArray(value) && value.every(s => typeof s === 'string' && s.length) &&
      new Set(value).size === value.length, `${label}: 重複のない文字列配列が必要`);
    return sorted(value);
  }
  function compareList(actual, declared, label) {
    const expected = uniqueStrings(declared, label);
    const unexpected = actual.filter(x => !expected.includes(x));
    const unused = expected.filter(x => !actual.includes(x));
    requireThat(!unexpected.length && !unused.length,
      `${label}: 対象外 ${unexpected.join(', ') || 'なし'} / 指定したが変更なし ${unused.join(', ') || 'なし'}`);
  }
  compareList([...changed.keys()], Object.keys(scope.events), '公演ID');
  for (const [id, fields] of changed) compareList(fields, scope.events[id], `${id} 変更フィールド`);
  compareList(auditEvents, scope.auditEvents, '独立監査 公演ID');
  compareList(auditSchedules, scope.auditSchedules, '独立監査 日程キー');
  return {events:changed.size,auditEvents:auditEvents.length,auditSchedules:auditSchedules.length};
}

module.exports = { checkUpdateScope };
