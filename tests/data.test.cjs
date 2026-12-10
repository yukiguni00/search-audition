const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root, readJSON, loadApp } = require('./helpers/app.cjs');
const { checkEvents } = require('./helpers/integrity.cjs');
const all = readJSON('data/events.json');
const exceptions = readJSON('tests/fixtures/known-qualifier-exceptions.json');
const app = loadApp();
const key = name => app.context.normalizeText(name);

test('月別JSON、索引、集約JSONが一致し、公演は対応月に属する', () => {
  const files = fs.readdirSync(path.join(root, 'data/events')).filter(n => /^\d{4}-\d{2}\.json$/.test(n)).sort();
  assert.deepEqual(readJSON('data/events-index.json').files, files.map(n => `events/${n}`));
  const monthly = files.flatMap(file => {
    const list = readJSON(`data/events/${file}`);
    assert.ok(Array.isArray(list), file);
    for (const ev of list) assert.equal(ev.date.slice(0, 7), file.slice(0, 7), ev.id);
    return list;
  });
  assert.deepEqual(all, monthly);
});
test('掲載済みの公演IDと公式発表の結果・進出日時を独立に照合する', () => {
  const {auditAnnouncements} = require('./helpers/results-audit.cjs');
  auditAnnouncements(all, readJSON('tests/audit/announcements.json'));
});

test('公演ID・正規化/改名後の出演者重複・合格区分を確認', () => {
  checkEvents(all, key, exceptions);
});
test('整合性チェックは重複ID、表記揺れ、合格区分混在を拒否する', () => {
  const ev = { id: 'synthetic', performers: ['Ａ', 'B'], qualifiedPerformers: ['Ａ'], additionalQualifiedPerformers: ['B'] };
  assert.throws(() => checkEvents([ev, ev]), /公演ID重複/);
  assert.throws(() => checkEvents([{ ...ev, performers: ['Ａ', 'a'] }]), /出演者名重複/);
  assert.throws(() => checkEvents([{ ...ev, additionalQualifiedPerformers: ['a'] }]), /通常・追加合格の重複/);
  assert.throws(() => checkEvents([{ ...ev, qualifiedPerformers: ['C'] }]), /出演者にいない合格者/);
  assert.doesNotThrow(() => checkEvents([ev, { ...ev, id: 'another-date' }]));
});
test('2026-10-30だけの香盤: 23/24/23、計70、通常53・追加17、全員が一致', () => {
  const stages = all.filter(e => e.date === '2026-10-30' && e.eventType === 'audition-2nd-east').sort((a,b) => a.timeMinutes-b.timeMinutes);
  assert.deepEqual(stages.map(e => [e.time, e.performers.length]), [['13:30',23],['16:30',24],['19:30',23]]);
  const sources = all.filter(e => e.eventType === 'audition-1st-east' && e.qualifiedNextStageDate === '2026-10-30');
  const regular = sources.flatMap(e => e.qualifiedPerformers || []).map(key);
  const additional = sources.flatMap(e => e.additionalQualifiedPerformers || []).map(key);
  const lineup = stages.flatMap(e => e.performers).map(key);
  assert.equal(regular.length, 53); assert.equal(additional.length, 17);
  assert.equal(new Set([...regular, ...additional]).size, 70, '通常・追加は排他的で重複なし');
  assert.equal(lineup.length, 70); assert.equal(new Set(lineup).size, 70);
  assert.deepEqual([...lineup].sort(), [...regular, ...additional].sort());
});
test('2026-10-30の開場時刻、発売情報と各部FANYリンクの対応を保持', () => {
  const expected = [
    ['2026-10-30-1330-audition-2nd-east-1','13:15','53893'],
    ['2026-10-30-1630-audition-2nd-east-2','16:15','53894'],
    ['2026-10-30-1930-audition-2nd-east-3','19:15','53895'],
  ];
  for (const [id, openTime, reception] of expected) {
    const ev = all.find(e => e.id === id);
    assert.ok(ev, id); assert.equal(ev.openTime, openTime); assert.equal(ev.hideOpenTime, true);
    assert.equal(ev.ticket.saleInfo, '一般発売開始：10月24日(土)10:00');
    assert.equal(ev.ticket.url, `https://ticket.fany.lol/reception/67769/${reception}`);
  }
});

test('既知例外は指定4組だけ。例外なしではFAIL、指定した場合だけPASS', () => {
  assert.deepEqual(exceptions.map(({eventId, performerName, field}) => [eventId, performerName, field]), [
    ['2026-10-15-1600-audition-1st-east', 'ZAZY', 'qualifiedPerformers'],
    ['2026-10-19-1830-audition-1st-east', '烏骨鶏', 'qualifiedPerformers'],
    ['2026-10-20-1830-audition-1st-east', 'つつがないね', 'qualifiedPerformers'],
    ['2026-12-10-1830-audition-1st-east', 'りとるハーツ', 'qualifiedPerformers'],
  ]);
  for (const rule of exceptions) {
    const ev = all.find(ev => ev.id === rule.eventId);
    assert.throws(() => checkEvents([ev], key), /出演者にいない合格者/);
    assert.doesNotThrow(() => checkEvents([ev], key, [rule]));
    assert.throws(() => checkEvents([ev], key, [{...rule, reason:''}]), /reasonが必要/);
    assert.throws(() => checkEvents([ev], key, [rule, rule]), /既知例外の重複/);
    const resolved = {...ev, performers:[...ev.performers, rule.performerName]};
    assert.throws(() => checkEvents([resolved], key, [rule]), /未使用の既知例外/);
  }
});
test('架空の新規合格者不一致は、既知例外と同じ公演でも別公演でもFAIL', () => {
  for (const eventId of [exceptions[0].eventId, '2026-10-15-1830-audition-1st-east', '2026-12-10-1830-audition-1st-east']) {
    for (const field of ['qualifiedPerformers', 'additionalQualifiedPerformers']) {
      const fixture = structuredClone(all);
      fixture.find(ev => ev.id === eventId)[field] ??= [];
      fixture.find(ev => ev.id === eventId)[field].push('架空の未登録合格者_TEST_ONLY');
      assert.throws(() => checkEvents(fixture, key, exceptions), /出演者にいない合格者 架空の未登録合格者_TEST_ONLY/);
    }
  }
  const rule = exceptions[0];
  const original = all.find(ev => ev.id === rule.eventId);
  assert.throws(() => checkEvents([{...original, id:'different-event'}], key, [rule]), /出演者にいない合格者 ZAZY/);
  assert.throws(() => checkEvents([{...original, qualifiedPerformers:['zazy']}], key, [rule]), /出演者にいない合格者 zazy/);
  assert.throws(() => checkEvents([{...original, qualifiedPerformers:[], additionalQualifiedPerformers:[rule.performerName]}], key, [rule]), /出演者にいない合格者 ZAZY/);
  const overlap = {...original, additionalQualifiedPerformers:[rule.performerName]};
  assert.throws(() => checkEvents([overlap], key, [rule]), /通常・追加合格の重複/);
});

test('VM境界で入れ子・未定義を保持し、値やフィールドの違いは検出する', () => {
  const {assertVMEqual} = require('./helpers/app.cjs');
  const result = app.run('([{names:["対象"], date:undefined}])');
  assertVMEqual(result, [{names:['対象'], date:undefined}]);
  assert.throws(() => assertVMEqual(result, [{names:['別'], date:undefined}]), assert.AssertionError);
  assert.throws(() => assertVMEqual(result, [{names:['対象']}]), assert.AssertionError);
});

test('月別と集約が一緒に誤っていても独立監査が結果と既存公演を守る', () => {
  const {auditAnnouncements} = require('./helpers/results-audit.cjs');
  const audit = readJSON('tests/audit/announcements.json');
  // Synthetic additional show keeps the negative controls independent of future real announcements.
  const show = {eventType:'audition-1st-east', title:'検証用', date:'2099-01-01', time:'16:00'};
  const id = 'audit-test-only';
  const result = {qualifiedPerformers:['甲'], qualifiedNextStageDate:'2099-02-01'};
  const event = {id, ...show, performers:['甲','乙'], ...result};
  audit.events[id] = {show, ...result};
  auditAnnouncements([...all, event], audit);
  for (const change of [{qualifiedPerformers:['乙']}, {qualifiedNextStageDate:'2099-02-02'}]) {
    assert.throws(() => auditAnnouncements([...all, {...event, ...change}], audit), /audit-test-only 公式発表/);
  }
  assert.throws(() => auditAnnouncements(all, audit), /audit-test-only 既存公演の欠落/);
  assert.throws(() => checkEvents([{...event, qualifiedNextStageDate:'2099-02-30'}]), /進出日/);
});

test('アガり！の発表が2位までの場合も独立監査で順位と進出を厳密に確認する', () => {
  const {auditAnnouncements, agariResults} = require('./helpers/results-audit.cjs');
  const audit = readJSON('tests/audit/announcements.json');
  const id = 'audit-agari-two-ranks-test-only';
  const show = {eventType:'agari-stage', title:'検証用', date:'2099-01-01', time:'17:00'};
  audit.events[id] = {show, ranks:[['甲'], ['乙','丙']]};
  const stageResults = [
    {status:'ranked', displayStyle:'qualified', performers:['甲'], label:'最優秀者'},
    {status:'ranked', displayStyle:'qualified', performers:['乙','丙'], label:'2位'},
    {status:'pending', displayStyle:'qualified', performers:[], label:'3位'},
    {status:'advanced', displayStyle:'next-stage', performers:['甲'], nextEventType:'sarani-agari-stage', label:'サラに！アガり！ステージ出場権', nextEventTitle:'サラに！アガり！ステージ'},
  ];
  const event = {id, ...show, performers:['甲','乙','丙','丁'], stageResults};
  auditAnnouncements([...all, event], audit);
  const html = app.context.getStageResultsHTML(event, []);
  assert.equal((html.match(/class="qualified-performers /g) || []).length, 2);
  assert.ok(!html.includes('>3位</div>') && !html.includes('該当者なし'));
  assert.match(html, /サラに！アガり！ステージ出場権/);
  for (const [index, change] of [
    [1, {performers:['乙']}],
    [2, {status:'ranked', performers:['丁']}],
    [2, {status:'none'}],
    [3, {performers:['乙']}],
  ]) {
    const wrong = stageResults.map((r,i) => i === index ? {...r, ...change} : r);
    assert.throws(() => auditAnnouncements([...all, {...event, stageResults:wrong}], audit), /audit-agari-two-ranks-test-only 公式発表/);
  }
  for (const ranks of [[], [['甲']], [[], ['乙']], [['甲'], []], [['甲'], ['乙'], []], [['甲'], ['乙'], ['丙'], ['丁']]]) {
    assert.throws(() => agariResults(ranks));
  }
  assert.deepEqual(agariResults([['甲'], ['乙','丙'], ['丁']]).slice(0,3).map(r=>r.performers), [['甲'], ['乙','丙'], ['丁']]);
});
