const test = require('node:test');
const assert = require('node:assert/strict');
const {checkUpdateScope} = require('./helpers/update-scope.cjs');
const base = '0123456789012345678901234567890123456789';
const original = () => ({
  events:[{id:'one',performers:['甲'],sourceAccount:'official',ticket:{url:'example'}},{id:'two',performers:['乙']},{id:'three',performers:[]}],
  audit:{events:{one:{show:{performers:['甲']}}},schedules:{}}
});
const expected = {base,events:{one:['qualifiedPerformers']},auditEvents:['one'],auditSchedules:[]};
const normal = () => {
  const data=original();data.events[0].qualifiedPerformers=['甲'];data.audit.events.one.qualifiedPerformers=['甲'];return data;
};
const check = (after,scope=expected) => checkUpdateScope(original(),after,scope,base);

test('更新対象差分: 通常・新規公演・日程・変更なしを許容し、古い対象指定は拒否する',()=>{
  assert.deepEqual(check(normal()),{events:1,auditEvents:1,auditSchedules:0});
  assert.deepEqual(check(original(),undefined),{events:0,auditEvents:0,auditSchedules:0});
  assert.doesNotThrow(()=>check({...original(),events:original().events.map(e=>Object.fromEntries(Object.entries(e).reverse()))},null));
  assert.throws(()=>check(normal(),null),/update-scope.json が必要/);
  assert.throws(()=>check(normal(),{...expected,base:'a'.repeat(40)}),/base SHA/);
  const added=original();
  added.events.push({id:'new',performers:[]});
  added.audit.events.new={show:{performers:[]}};
  assert.doesNotThrow(()=>check(added,{base,events:{new:['@add']},auditEvents:['new'],auditSchedules:[]}));
  const schedule=original();schedule.audit.schedules.next={nextDate:'2099-01-01'};
  assert.doesNotThrow(()=>check(schedule,{base,events:{},auditEvents:[],auditSchedules:['next']}));
});

test('更新対象差分: 対象外ID・対象内の別フィールド・独立監査の意図しない変更を拒否する',()=>{
  const unrelated=normal();unrelated.events[1].sourceAccount='wrong';
  assert.throws(()=>check(unrelated),/公演ID: 対象外 two/);
  const wrongField=normal();wrongField.events[0].ticket.url='wrong';
  assert.throws(()=>check(wrongField),/one 変更フィールド: 対象外 ticket/);
  const wrongAudit=normal();wrongAudit.audit.events.two={show:{performers:['乙']}};
  assert.throws(()=>check(wrongAudit),/独立監査 公演ID: 対象外 two/);
  const wrongSchedule=normal();wrongSchedule.audit.schedules.unrelated={nextDate:'2099-01-01'};
  assert.throws(()=>check(wrongSchedule),/独立監査 日程キー: 対象外 unrelated/);
  assert.throws(()=>check(normal(),{...expected,events:{one:['qualifiedPerformers','sourceAccount']}}),/指定したが変更なし sourceAccount/);
  assert.throws(()=>check(normal(),{...expected,events:{one:['qualifiedPerformers','qualifiedPerformers']}}),/重複のない文字列配列/);
});

test('更新対象差分: 欠落・重複・対象外の並び替えを検知し、意図した削除のみ指定できる',()=>{
  const missing=normal();missing.events.splice(1,1);
  assert.throws(()=>check(missing),/公演ID: 対象外 two/);
  const duplicate=normal();duplicate.events.push(duplicate.events[1]);
  assert.throws(()=>check(duplicate),/不正または重複の公演ID two/);
  const reordered=normal();[reordered.events[1],reordered.events[2]]=[reordered.events[2],reordered.events[1]];
  assert.throws(()=>check(reordered),/対象外公演の順序変更/);
  const removed=original();removed.events.shift();delete removed.audit.events.one;
  assert.doesNotThrow(()=>check(removed,{base,events:{one:['@remove']},auditEvents:['one'],auditSchedules:[]}));
});
