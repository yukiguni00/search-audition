const test = require('node:test');
const assert = require('node:assert/strict');
const {loadApp, readJSON, assertVMEqual} = require('./helpers/app.cjs');
const {scenarioEvents} = require('./helpers/november-scenario.cjs');
const historical = readJSON('tests/fixtures/2026-nov-dec-audition-path.json');
const expected = [
  ['2026-12-12-1700-kiwami-grand-battle-east-1','2026-12-12','17:00','16:45','19:00',['コロネケン','そいそ〜す']],
  ['2026-12-12-2015-kiwami-grand-battle-east-2','2026-12-12','20:15','20:00','22:15',['ジェーン']],
  ['2026-12-13-1700-kiwami-grand-battle-east-3','2026-12-13','17:00','16:45','19:00',['パピヨン']],
  ['2026-12-13-2015-kiwami-grand-battle-east-4','2026-12-13','20:15','20:00','22:15',['ZAZY','スーズ']],
];
const eventType = 'kiwami-grand-battle-east';
const filters = {nameQuery:'', eventType, month:'12', day:'all', hour:'all'};
const live = readJSON('data/events.json');
const slots = live.filter(e => e.eventType === eventType && ['2026-12-12','2026-12-13'].includes(e.date));

test('12/12–13本番: 極6組の出演部・開場・開演・終演・各部チケットを発表と厳密照合', () => {
  assert.deepEqual(slots.map(e => [e.id,e.date,e.time,e.openTime,e.endTime,e.performers]), expected);
  assert.deepEqual(slots.map(e => e.ticket.url), historical.decemberTicketURLs);
  assert.ok(slots.every(e => e.lineupOrder === false && e.venue === '渋谷よしもと漫才劇場'));
  const qualifiers = live.filter(e=>e.eventType==='audition-2nd-east' && e.date==='2026-10-30')
    .flatMap(e=>(e.stageResults||[]).filter(r=>r.nextEventType===eventType && r.status==='advanced').flatMap(r=>r.performers));
  const published = slots.flatMap(e=>e.performers);
  assert.equal(published.length,6);
  assert.equal(new Set(published).size,6);
  assert.deepEqual([...published].sort(),[...qualifiers].sort());
  assert.deepEqual([...published].sort(),[...historical.auditionKiwami].sort());
  const replay = scenarioEvents().filter(e=>historical.decemberEventIds.includes(e.id));
  assert.deepEqual(replay.map(e=>[e.id,e.performers,e.openTime,e.endTime]),expected.map(([id])=>[id,[],undefined,undefined]));
});

test('12/12–13本番: 未割当カード解消、名前・日付検索・お気に入り・各部表示が一致', () => {
  // Replay this completed cycle only. Later 2nd results can legitimately add
  // another favorite entry for the same performer; they were not published
  // at the simulated date of this historical regression.
  const a=loadApp(live.filter(e=>e.date<='2026-12-13'));
  a.run('todayString=()=>"2026-12-12"');
  assert.equal(a.context.getPendingStageGroups(filters).length,0);
  for (const [id,date,time,open,end,names] of expected) {
    const ev=slots.find(e=>e.id===id);
    const html=a.context.buildEventCardHTML(ev,'results',[]);
    assert.ok(html.includes('開場'+open+'｜終演'+end),id);
    assert.ok(!html.includes('出演部は更新時点では未定です'),id);
    for(const name of names) {
      const query=a.context.normalizeText(name);
      assert.deepEqual(slots.filter(e=>a.context.eventMatchesFilters(e,{...filters,nameQuery:query})).map(e=>e.id),[id]);
      assert.deepEqual(slots.filter(e=>a.context.eventMatchesFilters(e,{...filters,nameQuery:query,day:date.slice(-2)})).map(e=>e.id),[id]);
      assert.equal(slots.filter(e=>a.context.eventMatchesFilters(e,{...filters,nameQuery:query,day:date.endsWith('12')?'13':'12'})).length,0);
      assert.ok(html.includes('data-name="'+a.context.escapeHTML(name)+'"'),name);
      a.set('favoriteName',name);
      a.run('saveFavorites([normalizeText(favoriteName)])');
      assertVMEqual(a.context.getFavoriteScheduleData().eventGroups.filter(g=>g.event.eventType===eventType).map(g=>g.event.id),[id]);
    }
  }
});

test('同じ芸人が極の別サイクルに進出: 確定枠と日程未定の進出予定を分離し、過去公演を除外', () => {
  // Synthetic two-cycle scenario. Do not bind an unknown real schedule to a date.
  const name='検証用の芸人', eventType='kiwami-grand-battle-east';
  const slot={id:'test-confirmed-grand',eventType,title:'グランドバトルEAST',
    date:'2099-02-01',month:2,day:1,time:'17:00',timeMinutes:1020,
    venue:'検証会場',performers:[name]};
  const advance=(id,date,details)=>({id,eventType:'audition-2nd-east',date,
    performers:[name],stageResults:[{status:'advanced',displayStyle:'qualified',
      label:'極グランドバトルEAST進出者',performers:[name],nextEventType:eventType,
      nextEventTitle:'グランドバトルEAST（出演部未定）',...details}]});
  const a=loadApp([
    advance('test-source-confirmed','2099-01-01',{nextDate:slot.date,nextTime:slot.time,nextVenue:slot.venue}),
    slot,
    advance('test-source-undated','2099-01-11',{}),
  ]);
  const allFilters={nameQuery:'',eventType,month:'all',day:'all',hour:'all'};
  const pendingId='pending-kiwami-grand-battle-east-undecided-undecided';
  a.run('todayString=()=>"2099-01-15"');
  const groups=a.context.getPendingStageGroups(allFilters);
  assertVMEqual(groups.map(g=>[g.id,g.nextDate,g.names]),[[pendingId,'',[name]]]);
  assert.equal(a.context.getPendingStageGroups({...allFilters,month:'2'}).length,0,'日程未定を既知の月に割り当てない');
  a.set('testName',name);
  a.run('saveFavorites([normalizeText(testName)])');
  const favorites=()=>a.context.getFavoriteScheduleData().eventGroups.filter(g=>g.event.eventType===eventType);
  assertVMEqual(favorites().map(g=>[g.event.id,g.event.date,g.names]),[[slot.id,slot.date,[name]],[pendingId,'',[name]]]);
  a.run('todayString=()=>"2099-02-02"');
  assertVMEqual(favorites().map(g=>[g.event.id,g.event.date,g.names]),[[pendingId,'',[name]]]);
});
