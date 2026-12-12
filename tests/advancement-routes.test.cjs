const test = require('node:test');
const assert = require('node:assert/strict');
const {readJSON, loadApp} = require('./helpers/app.cjs');
const {checkAdvancementRoutes} = require('./helpers/advancement-routes.cjs');
const all = readJSON('data/events.json');
const routes = readJSON('tests/audit/advancement-routes.json');

test('対象の進出経路を現行データ全件で照合（未割当は許容・未登録経路と重複は拒否）', () => {
  const key = name => app.context.normalizeText(name);
  const app = loadApp(all);
  checkAdvancementRoutes(all, routes, key);
});

const second = 'audition-2nd-east';
const kakeru = 'kakeru-challenge-east';
const grand = 'kiwami-grand-battle-east';
const first = 'audition-1st-east';
const day = '2099-03-12';
const next = '2099-04-01';
const start = '2099-05-01';
const end = '2099-05-02';
const scope = [{type:second,start:day},{type:kakeru,start:next,sourceStart:day},
  {type:grand,start,end,sourceStart:day}];
const show = (id,eventType,date,performers=[],extra={}) => ({id,eventType,date,performers,...extra});
const make = () => [
  show('first',first,'2099-02-01',['竹迫ゆうじ','乙','Ａ'],{qualifiedPerformers:['竹迫ゆうじ','乙'],additionalQualifiedPerformers:['Ａ'],qualifiedNextStageDate:day}),
  show('first2',first,'2099-02-02',['丁'],{qualifiedPerformers:['丁'],qualifiedNextStageDate:day}),
  show('part1',second,day,[],{mc:'丁'}),
  show('part2',second,day),
  show('part3',second,day),
  show('next',kakeru,next),
  show('grand',grand,start,[],{dateEnd:end,sessions:[{date:start,time:'17:00',performers:[]},{date:end,time:'20:15',performers:[]}]}),
  show('unrelated','agari-stage',day,['乙']),
  show('old',kakeru,'2026-09-04',['過去の未照合者']),
];
function verify(events, definitions=scope) {
  const app = loadApp(events);
  return checkAdvancementRoutes(events,definitions,name=>app.context.normalizeText(name));
}
const find = (es,id) => es.find(e=>e.id===id);
const advance = (type,date,names,extra={}) => ({status:'advanced',nextEventType:type,nextDate:date,performers:names,...extra});

test('1st→2nd: 空・部分・欠落・全員を許容し、部間重複・別経路・未登録を拒否', () => {
  const es=make();
  assert.deepEqual(verify(es)[0],{type:second,start:day,end:day,qualified:4,published:0,unassigned:4});
  find(es,'part1').performers=['竹迫ゆうじだ！！！'];
  assert.equal(verify(es)[0].unassigned,3);
  find(es,'part2').performers=['a','乙'];
  assert.equal(verify(es)[0].unassigned,1);
  find(es,'part3').performers=['丁'];
  assert.equal(verify(es)[0].unassigned,0);
  for (const name of ['竹迫ゆうじ','Ａ']) {
    const bad=structuredClone(es);
    find(bad,'part3').performers.push(name);
    assert.throws(()=>verify(bad),/出演部重複/);
  }
  const wrong=structuredClone(es);
  find(wrong,'part3').performers=['未合格'];
  assert.throws(()=>verify(wrong),/進出元にいない出演者/);
  const later=structuredClone(es);
  later.push(show('new-second',second,'2099-06-01',[]));
  assert.throws(()=>verify(later),/進出経路未登録/);
  assert.doesNotThrow(()=>verify(later,[...scope,{type:second,start:'2099-06-01'}]));
  assert.throws(()=>verify(es,scope.slice(1)),/進出経路未登録/);
  assert.throws(()=>verify(es,[...scope,{type:grand,start:end,sourceStart:day}]),/日付範囲重複/);
});

test('2nd→翔・極: 進出元未登録・別日・香盤外を拒否し、複数日sessionsと部分確定を照合', () => {
  const es=make();
  find(es,'part1').performers=['竹迫ゆうじ','乙'];
  find(es,'part2').performers=['Ａ','丁'];
  find(es,'next').performers=['乙'];
  assert.throws(()=>verify(es),/進出元にいない出演者/);
  find(es,'part1').stageResults=[advance(kakeru,next,['乙']),advance(grand,start,['竹迫ゆうじ'],{nextDateEnd:end})];
  find(es,'part2').stageResults=[advance(grand,start,['Ａ','丁'],{nextDateEnd:end})];
  find(es,'grand').sessions[0].performers=['竹迫ゆうじだ！！！'];
  assert.deepEqual(verify(es).map(g=>[g.qualified,g.published,g.unassigned]),[[4,4,0],[1,1,0],[3,1,2]]);
  find(es,'grand').sessions[1].performers=['a','丁'];
  assert.equal(verify(es)[2].unassigned,0);
  find(es,'grand').performers=['竹迫ゆうじ','Ａ','丁']; // parent summary, not an extra appearance
  assert.equal(verify(es)[2].published,3);
  const dup=structuredClone(es);
  find(dup,'grand').sessions[1].performers.push('竹迫ゆうじ');
  assert.throws(()=>verify(dup),/出演部重複/);
  const bad=structuredClone(es);
  find(bad,'part1').stageResults[0].performers=['丁'];
  assert.throws(()=>verify(bad),/元の2nd出演者にいない進出者/);
  const wrong=structuredClone(es);
  find(wrong,'part1').stageResults[0].nextDate='2099-04-02';
  assert.throws(()=>verify(wrong),/進出経路未登録/);
  const other=structuredClone(es);
  other.push(show('other-first',first,'2099-03-15',['乙'],{qualifiedPerformers:['乙'],qualifiedNextStageDate:'2099-03-22'}),
    show('other-second',second,'2099-03-22',['乙'],{stageResults:[advance(kakeru,next,['乙'])]}));
  assert.throws(()=>verify(other,[...scope,{type:second,start:'2099-03-22'}]),/進出元と不一致/);
  assert.throws(()=>verify(es,scope.filter(r=>r.type!==kakeru)),/進出経路未登録/);
});
