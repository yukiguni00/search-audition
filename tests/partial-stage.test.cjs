const test = require('node:test');
const assert = require('node:assert/strict');
const {loadApp, assertVMEqual} = require('./helpers/app.cjs');

test('進出先の部分確定を出演者単位で検索・総数・追加合格・お気に入りに反映する', () => {
  const type = 'audition-2nd-east';
  const date = '2099-03-12';
  const slot = (id, time) => ({id, eventType:type, date, month:3, day:12, time, timeMinutes:Number(time.slice(0,2))*60, performers:[]});
  const first = slot('first', '13:00');
  const late = slot('late', '19:00');
  const source = {id:'source', eventType:'audition-1st-east', date:'2099-02-01',
    qualifiedPerformers:['竹迫ゆうじ','乙'], additionalQualifiedPerformers:['Ａ','丁'], qualifiedNextStageDate:date};
  const app = loadApp([source, first, late, {...late,id:'other-day',date:'2099-03-13',performers:['乙']},
    {...late,id:'other-type',eventType:'agari-stage',performers:['丁']}]);
  const filters = {nameQuery:'',eventType:type,month:'all',day:'all',hour:'all'};
  const groups = (overrides = {}, options = {}) => app.context.getPendingStageGroups({...filters,...overrides},options);
  assertVMEqual(groups()[0].names,['竹迫ゆうじ','乙','Ａ','丁']);
  first.performers = ['竹迫ゆうじだ！！！','a'];
  first.mc = '乙';
  const remaining = groups()[0];
  assertVMEqual(remaining.names,['乙','丁']);
  assertVMEqual(remaining.additionalQualifiedNames,['丁']);
  assert.equal(remaining.totalCount,2);
  const pendingHTML = app.context.buildPendingStageCardHTML(remaining, []);
  assert.match(pendingHTML, /追加合格 \(1組\)/);
  assert.equal((pendingHTML.match(/class="additional-qualified-badge">追加合格</g) || []).length, 1);
  const confirmedHTML = app.context.buildEventCardHTML(first, 'results', []);
  assert.equal((confirmedHTML.match(/class="additional-qualified-badge">追加合格</g) || []).length, 1);
  assert.doesNotMatch(pendingHTML + confirmedHTML, /追加合格者/);
  const later = {month:'3',day:'12',hour:'19'};
  for (const [name,expected] of [['竹迫ゆうじ',[]],['乙',['乙']],['丁',['丁']]]) {
    const found = groups({...later,nameQuery:name});
    assertVMEqual(found.flatMap(group => group.names),expected);
    app.set('favorite',name);
    app.run('saveFavorites([normalizeText(favorite)])');
    assertVMEqual(groups(later,{favoritesOnly:true}).flatMap(group => group.names),expected);
    if (found.length) {
      assert.equal(found[0].totalCount,2);
      assert.match(app.context.buildPendingStageCardHTML(found[0], []), /検索条件に一致：1組（出演部未定：2組）/);
    }
  }
  late.performers = ['乙','丁'];
  assert.equal(groups().length,0);
  delete source.qualifiedNextStageDate;
  assertVMEqual(groups()[0].names,['竹迫ゆうじ','乙','Ａ','丁']);
  const undated = groups({nameQuery:'乙'})[0];
  assert.match(app.context.buildPendingStageCardHTML(undated, []), /検索条件に一致：1組（進出者全4組）/);
  assert.doesNotMatch(app.context.buildPendingStageCardHTML(undated, []), /出演部未定：/);
});

test('複数日の進出先は別日の検索でも掲載済みの組を未割当に戻さない', () => {
  const type = 'kiwami-grand-battle-east';
  const result = {status:'advanced',nextEventType:type,nextDate:'2099-03-12',
    nextDateEnd:'2099-03-13',performers:['甲','乙']};
  const slots = [12,13].map(day => ({id:'slot-'+day,eventType:type,date:'2099-03-'+day,
    month:3,day,time:'17:00',timeMinutes:1020,performers:day === 12 ? ['甲'] : []}));
  const app = loadApp([{id:'source',stageResults:[result]}, ...slots]);
  const filters = {eventType:type,month:'3',day:'13',hour:'all',nameQuery:''};
  assertVMEqual(app.context.getPendingStageGroups(filters)[0].names,['乙']);
  assert.equal(app.context.getPendingStageGroups({...filters,nameQuery:'甲'}).length,0);
});
