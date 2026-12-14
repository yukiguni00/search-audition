const test=require('node:test');
const assert=require('node:assert/strict');
const {assertVMEqual, readJSON}=require('./helpers/app.cjs');
const {scenarioEvents, loadScenarioApp}=require('./helpers/november-scenario.cjs');
const all=scenarioEvents('data/events.json');
const winter=all.filter(e=>e.eventType==='audition-1st-east' && e.date>='2026-11-24' && e.date<='2026-12-17');
const counts=[
  [
    "2026-11-24",
    "16:00",
    25
  ],
  [
    "2026-11-24",
    "18:30",
    25
  ],
  [
    "2026-11-25",
    "16:00",
    26
  ],
  [
    "2026-11-25",
    "18:30",
    26
  ],
  [
    "2026-11-26",
    "16:00",
    26
  ],
  [
    "2026-11-26",
    "18:30",
    26
  ],
  [
    "2026-11-30",
    "16:00",
    27
  ],
  [
    "2026-12-01",
    "16:00",
    26
  ],
  [
    "2026-12-01",
    "18:30",
    25
  ],
  [
    "2026-12-02",
    "16:00",
    26
  ],
  [
    "2026-12-02",
    "18:30",
    25
  ],
  [
    "2026-12-03",
    "16:00",
    26
  ],
  [
    "2026-12-03",
    "18:30",
    25
  ],
  [
    "2026-12-04",
    "16:00",
    26
  ],
  [
    "2026-12-04",
    "18:30",
    25
  ],
  [
    "2026-12-07",
    "16:00",
    26
  ],
  [
    "2026-12-07",
    "18:30",
    25
  ],
  [
    "2026-12-08",
    "16:00",
    25
  ],
  [
    "2026-12-08",
    "18:30",
    24
  ],
  [
    "2026-12-09",
    "16:00",
    26
  ],
  [
    "2026-12-09",
    "18:30",
    25
  ],
  [
    "2026-12-10",
    "16:00",
    26
  ],
  [
    "2026-12-10",
    "18:30",
    25
  ],
  [
    "2026-12-11",
    "16:00",
    26
  ],
  [
    "2026-12-11",
    "18:30",
    24
  ],
  [
    "2026-12-14",
    "16:00",
    25
  ],
  [
    "2026-12-14",
    "18:30",
    26
  ],
  [
    "2026-12-15",
    "16:00",
    24
  ],
  [
    "2026-12-15",
    "18:30",
    26
  ],
  [
    "2026-12-16",
    "16:00",
    26
  ],
  [
    "2026-12-16",
    "18:30",
    26
  ],
  [
    "2026-12-17",
    "16:00",
    26
  ],
  [
    "2026-12-17",
    "18:30",
    25
  ]
];
const fixes=[
  [
    "2026-11-24",
    "16:00",
    6,
    "ビィワゴン"
  ],
  [
    "2026-11-25",
    "16:00",
    19,
    "バチョフ"
  ],
  [
    "2026-11-30",
    "16:00",
    4,
    "松田じめん"
  ],
  [
    "2026-12-01",
    "16:00",
    20,
    "御番菜"
  ],
  [
    "2026-12-01",
    "18:30",
    5,
    "毛極蜂空芯蝶々虻火鉢"
  ],
  [
    "2026-12-02",
    "16:00",
    5,
    "世紀連盟"
  ],
  [
    "2026-12-02",
    "16:00",
    22,
    "城ヶ崎綺羅"
  ],
  [
    "2026-12-02",
    "18:30",
    1,
    "Hey日"
  ],
  [
    "2026-12-02",
    "18:30",
    20,
    "ランデヴー"
  ],
  [
    "2026-12-03",
    "16:00",
    1,
    "軟弱者"
  ],
  [
    "2026-12-03",
    "16:00",
    7,
    "烏骨鶏"
  ],
  [
    "2026-12-04",
    "16:00",
    4,
    "焼肉末"
  ],
  [
    "2026-12-04",
    "16:00",
    11,
    "原山ッテルゼ"
  ],
  [
    "2026-12-04",
    "18:30",
    6,
    "思わず触れたくなるよぴぴ"
  ],
  [
    "2026-12-07",
    "16:00",
    21,
    "佐々木啓祐"
  ],
  [
    "2026-12-08",
    "16:00",
    8,
    "帝国タクシー"
  ],
  [
    "2026-12-09",
    "16:00",
    25,
    "〆のスキップ"
  ],
  [
    "2026-12-10",
    "16:00",
    26,
    "なかおきアンシコースケー"
  ],
  [
    "2026-12-11",
    "16:00",
    11,
    "渥美朝陽"
  ],
  [
    "2026-12-11",
    "18:30",
    24,
    "ミシガンサック"
  ],
  [
    "2026-12-14",
    "16:00",
    25,
    "ロリポップキャンディたけお"
  ],
  [
    "2026-12-16",
    "18:30",
    26,
    "楽しいスポーツぷるぷるつんつん"
  ]
];
const targetNotice="🆕 12月アガり！ステージの香盤を掲載しました（出演者名は目視確認中です）　⚠️ 吉本のタレント検索サービスのリニューアル後、一部のプロフィールリンクから情報を確認できない場合があります";

test('11/24〜12/17 1st新規33公演・841出演記録と開催時刻・欠場枠',()=>{
  assert.equal(winter.length,33);
  assert.deepEqual(winter.map(e=>[e.date,e.time,e.performers.length]),counts);
  assert.equal(winter.reduce((n,e)=>n+e.performers.length,0),841);
  assert.equal(winter.filter(e=>e.date==='2026-11-30').length,1);
  assert.equal(winter.find(e=>e.date==='2026-11-30').time,'16:00');
  assert.equal(new Set(winter.map(e=>e.id)).size,33);
  for(const e of winter){
    assert.equal(e.id,e.date+'-'+e.time.replace(':','')+'-audition-1st-east');
    assert.equal(e.title,'オーディション1stステージ EAST');
    assert.equal(e.sourceAccount,'@jimbo_audition');
    assert.equal(e.venue,e.date==='2026-11-30'?'歌舞伎町Sparkle':'LEFKADA新宿');
    assert.equal(e.ticket.url,'https://ticket.fany.lol/event/detail/'+(e.date==='2026-11-30'?'23161':'23168'));
    assert.equal(e.stageResults,undefined,'結果を推測で登録しない');
    if(e.id==='2026-11-24-1600-audition-1st-east'){
      assert.deepEqual(e.qualifiedPerformers,['サクラダ前線'],'11/24 16:00発表済みの合格者');
      assert.equal(e.qualifiedNextStageDate,'2026-12-23','12/23の2nd進出日');
    } else {
      assert.equal(e.qualifiedPerformers,undefined,'未発表公演の進出者を推測で登録しない');
      assert.equal(e.qualifiedNextStageDate,undefined,'未発表公演の進出日を推測しない');
    }
    assert.equal(e.mc,undefined,'MCを推測で登録しない');
    assert.ok(e.performers.every(n=>n&&n.trim()));
  }
});
test('11/24 16:00のサクラダ前線が12/23 2ndへ進出。未確定の公演時間・会場は作らない',()=>{
  const target=winter.find(e=>e.id==='2026-11-24-1600-audition-1st-east');
  assert.ok(target);
  assert.equal(target.performers.length,25);
  assert.equal(target.performers[23],'サクラダ前線','元の香盤位置');
  assert.deepEqual(target.qualifiedPerformers,['サクラダ前線']);
  assert.equal(target.qualifiedNextStageDate,'2026-12-23');
  assert.equal(target.stageResults,undefined,'1st結果は既存の合格者フィールドで表現');
  assert.equal(all.filter(e=>e.date==='2026-12-23'&&e.eventType==='audition-2nd-east').length,0,'未発表の2nd詳細公演は作らない');
  const app=loadScenarioApp();
  app.run('todayString=()=>"2026-11-24"');
  const results=app.context.getStageResults(target);
  assert.equal(results.length,1);
  assertVMEqual(results[0].performers,['サクラダ前線']);
  assert.equal(results[0].nextEventType,'audition-2nd-east');
  assert.equal(results[0].nextDate,'2026-12-23');
  assert.equal(results[0].nextTime,undefined,'開演時刻は未発表');
  const sourceHtml=app.context.buildEventCardHTML(target,'results',[]);
  assert.match(sourceHtml,/2nd進出者 \(12月23日\(水\)出演予定\)/);
  assert.match(sourceHtml,/サクラダ前線/);
  const filters={nameQuery:app.context.normalizeText('サクラダ前線'),eventType:'audition-2nd-east',month:'12',day:'23',hour:'all'};
  const groups=app.context.getPendingStageGroups(filters);
  assert.equal(groups.length,1);
  assertVMEqual(groups[0].names,['サクラダ前線']);
  assert.equal(groups[0].totalCount,1);
  assert.equal(groups[0].nextDate,'2026-12-23');
  assert.equal(groups[0].nextTime,'','未確認の開演時刻を作らない');
  assert.equal(groups[0].venue,'詳細未定','未確認の2nd会場を作らない');
  const pendingHtml=app.context.buildPendingStageCardHTML(groups[0],[]);
  assert.match(pendingHtml,/12月23日\(水\) 開演時間未定/);
  assert.match(pendingHtml,/会場：詳細未定/);
  assert.equal(app.context.getPendingStageGroups({...filters,day:'22'}).length,0);
  assert.equal(app.context.getPendingStageGroups({...filters,nameQuery:app.context.normalizeText('別の芸人')}).length,0);
  app.context.saveFavorites([app.context.normalizeText('サクラダ前線')]);
  const scheduled=app.context.getFavoriteScheduleData().eventGroups;
  assert.ok(scheduled.some(g=>g.event.eventType==='audition-2nd-east'&&g.event.date==='2026-12-23'&&g.event.isPendingStage),'お気に入りの進出予定にも追加');
  assert.ok(!winter.some(e=>e.id!==target.id&&e.qualifiedPerformers!==undefined),'残り32公演の未発表結果を保持');
});

test('冬期1st全33公演の11/18一般販売・配信なし／アガり全30公演の10/19発売を混同しない',()=>{
  const app=loadScenarioApp();
  assert.equal(winter.length,33);
  for(const e of winter){
    assert.equal(e.ticket.streamingNote,'※配信はありません',e.id);
    assert.equal(e.ticket.saleInfo,'※ FANY一般販売：11月18日(水) 10:00〜',e.id);
    const html=app.context.buildEventCardHTML(e,'results',[]);
    assert.ok(html.includes('class="ticket-streaming-note">※配信はありません</div>'),e.id);
    assert.ok(html.includes('class="ticket-sale-info">※FANY一般発売：11月18日(水)10:00〜</div>'),e.id);
    assert.ok(!html.includes('10月19日(月)'),e.id);
  }
  const agari=all.filter(e=>e.eventType==='agari-stage'&&e.date.startsWith('2026-11'));
  assert.equal(agari.length,30);
  for(const e of agari){
    assert.equal(e.ticket.saleInfo,'一般発売：2026年10月19日（月）10:00～',e.id);
    const html=app.context.buildEventCardHTML(e,'results',[]);
    assert.ok(html.includes('※FANY一般発売：10月19日(月)10:00〜'),e.id);
    assert.ok(!html.includes('class="ticket-sale-info">※FANY一般発売：11月18日(水)10:00〜'),e.id);
  }
});
test('目視修正済みの22件を1-based香盤位置へそのまま反映（自動同一化なし）',()=>{
  assert.equal(fixes.length,22);
  for(const [date,time,index,name] of fixes){
    const e=winter.find(x=>x.date===date&&x.time===time);
    assert.ok(e,date+time);
    assert.equal(e.performers[index-1],name,date+time+' #'+index);
  }
});
test('12月アガり初稿の目視確認中告知とプロフィール案内を表示',()=>{
  const notice=readJSON('data/site-notice.json');
  assert.equal(notice.enabled,true);
  assert.equal(notice.items.length,1);
  const item=notice.items[0];
  const shown=(item.label?item.label+' ':'')+item.message+(item.detail?'　'+item.detail:'');
  assert.equal(shown,targetNotice);
  const a=loadScenarioApp();
  assert.equal(item.label,'🆕');
  assert.ok(shown.includes('吉本のタレント検索サービス'));
  assert.equal(a.context.eventMatchesFilters(winter[0],{nameQuery:'',eventType:'audition-1st-east',month:'11',day:'24',hour:'16'}),true);
});

test('11月1st香盤のユーザー目視校正12件を同じ位置で保持し月別・集約で一致',()=>{
  const monthly=scenarioEvents('data/events/2026-11.json');
  const aggregate=scenarioEvents('data/events.json');
  const corrections=[
    [
      "2026-11-24",
      "16:00",
      2,
      "シャープペンソー"
    ],
    [
      "2026-11-24",
      "16:00",
      17,
      "中邨世代"
    ],
    [
      "2026-11-24",
      "16:00",
      19,
      "ファニーアズヘル"
    ],
    [
      "2026-11-24",
      "18:30",
      21,
      "ゲラゲラ星人"
    ],
    [
      "2026-11-25",
      "16:00",
      17,
      "怪獣マンダウエ"
    ],
    [
      "2026-11-25",
      "18:30",
      12,
      "ばばちゃり"
    ],
    [
      "2026-11-25",
      "18:30",
      16,
      "鷗外"
    ],
    [
      "2026-11-25",
      "18:30",
      20,
      "ういに田ぷぅ"
    ],
    [
      "2026-11-26",
      "16:00",
      26,
      "かいりき"
    ],
    [
      "2026-11-26",
      "18:30",
      14,
      "ナッケンパデン"
    ],
    [
      "2026-11-30",
      "16:00",
      20,
      "蹴王"
    ],
    [
      "2026-11-30",
      "16:00",
      27,
      "俊ちゃん賢ちゃん"
    ]
  ];
  assert.equal(monthly.length,38);
  assert.deepEqual(aggregate.filter(e=>e.date.startsWith('2026-11')),monthly);
  assert.equal(corrections.length,12);
  for(const [date,time,position,name] of corrections){
    const e=monthly.find(x=>x.eventType==='audition-1st-east'&&x.date===date&&x.time===time);
    assert.ok(e,date+' '+time);
    assert.equal(e.performers[position-1],name,date+' '+time+' #'+position);
  }
  assert.equal(monthly.find(e=>e.date==='2026-11-25'&&e.time==='18:30'&&e.eventType==='audition-1st-east').performers[9],'バネンカ','未確定の表記は勝手に変更しない');
});
