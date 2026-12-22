const test = require('node:test');
const assert = require('node:assert/strict');
const {assertVMEqual, loadApp, readJSON } = require('./helpers/app.cjs');
const all = readJSON('data/events.json');
const stages = all.filter(e => e.date === '2026-10-30' && e.eventType === 'audition-2nd-east');

test('全公演: カード会場・発売情報・チケットURLを元データから描画', () => {
  const a = loadApp();
  for (const ev of all) {
    a.set('ev', ev);
    const html = a.run('buildEventCardHTML(ev, "results", [])');
    const escaped = s => a.context.escapeHTML(s);
    assert.ok(html.includes(`会場：${escaped(ev.venueDisplayName || ev.venue || '')}`), ev.id);
    const ticket = a.context.getTicketInfo(ev);
    if (ticket.saleInfo) {
      const unified = (ev.eventType === 'agari-stage' && ev.date >= '2026-11-01' && ticket.url && !ticket.links.length && !ticket.streamingUrl && !ticket.presaleInfo && !ticket.priceInfo && ticket.purchaseNote === '※出演者からのチケット取り置き可能' && ['※配信はございません', '※配信はありません'].includes(ticket.streamingNote)) ||
        (ev.eventType === 'audition-1st-east' && ev.date >= '2026-11-24' && ev.date <= '2026-12-17') ||
        (ev.eventType === 'sarani-agari-stage' && ticket.url && ticket.purchaseNote && ticket.streamingNote);
      const expected = unified ? ticket.saleInfo.replace(
        /^(?:一般発売：\d{4}年|※\s*FANY一般(?:販売|発売)：)(\d+月\d+日)[（(](.)[）)]\s*(\d+:\d+)[～〜]$/,
        '※FANY一般発売：$1($2)$3〜'
      ) : ticket.saleInfo;
      assert.ok(html.includes(escaped(expected)), ev.id);
    }
    if (ticket.presaleInfo) assert.ok(html.includes(escaped(ticket.presaleInfo)), ev.id);
    for (const url of [ticket.url, ...ticket.links.map(l => l.url)].filter(Boolean)) {
      // A links array takes precedence over the single-URL representation.
      if (ticket.links.length && url === ticket.url) continue;
      assert.ok(html.includes(`href="${escaped(url)}"`), `${ev.id}: ${url}`);
    }
  }
});
test('チャレンジの先行受付つきチケットは共通書式・取り置きと配信は元データどおり', () => {
  const a = loadApp();
  const ev = {eventType:'kakeru-challenge-east', date:'2099-01-08', ticket:{
    url:'https://example.com/ticket', linkLabel:'FANYチケット',
    presaleInfo:'先行受付 <確認>', saleInfo:'一般発売', streamingNote:'※配信あり',
  }};
  const html = a.context.getTicketLinkHTML(ev, 'results');
  assert.ok(html.includes('class="ticket-note ticket-note-unified"'));
  assert.match(html, /チケットの購入は .*?>FANY<\/a>/);
  const fragments = ['先行受付 &lt;確認&gt;', '一般発売', '※配信あり'];
  assert.ok(fragments.every(x => html.includes(x)));
  assert.ok(fragments.every((x, i) => i === 0 || html.indexOf(x) > html.indexOf(fragments[i-1])));
  assert.doesNotMatch(html, /取り置き|配信はありません/);
  const noStreaming = {...ev, ticket:{...ev.ticket, streamingNote:''}};
  assert.doesNotMatch(a.context.getTicketLinkHTML(noStreaming, 'results'), /配信あり|配信はありません/);
  const legacy = {...ev, ticket:{...ev.ticket, presaleInfo:''}};
  assert.doesNotMatch(a.context.getTicketLinkHTML(legacy, 'results'), /ticket-note-unified/);
  assert.equal(a.context.getTicketLinkHTML(ev, 'archive'), '');
});

test('会場短縮名と未設定時の正式名はカードで表示、お気に入りは会場を省略', () => {
  for (const display of ["短い会場名", undefined, '']) {
    const a = loadApp();
    const ev = { ...stages[0], venueDisplayName: display };
    a.set('fixture', ev);
    a.run('events = [fixture]; saveFavorites([normalizeText(fixture.performers[0])]); renderFavoriteSchedule()');
    const expected = a.context.escapeHTML(display || ev.venue);
    assert.ok(a.run('buildEventCardHTML(fixture, "results", getFavorites())').includes(`会場：${expected}`));
    assert.ok(!a.element('favoriteSchedule').innerHTML.includes(expected));
    assert.ok(a.element('favoriteSchedule').innerHTML.includes(ev.title));
  }
});
test('10/30の70チップを個別確認: 追加17だけに「追加合格」、通常53はなし', () => {
  const a = loadApp();
  let badges = 0;
  const additional = new Set(all.filter(e => e.qualifiedNextStageDate === '2026-10-30').flatMap(e => e.additionalQualifiedPerformers || []).map(a.context.normalizeText));
  for (const ev of stages) {
    a.set('ev', ev);
    const keys = a.run('getAdditionalQualifiedKeysForSecondStage(ev)');
    for (const name of ev.performers) {
      const html = a.context.buildPerformerChipsHTML([name], [], keys);
      const present = html.includes('class="additional-qualified-badge">追加合格</span>');
      assert.equal(present, additional.has(a.context.normalizeText(name)), name);
      badges += Number(present);
    }
  }
  assert.equal(badges, 17);
  a.set('other', { ...stages[0], date: '2026-11-30' });
  assert.equal(a.run('getAdditionalQualifiedKeysForSecondStage(other).size'), 0, '別日へ漏らさない');
  a.set('other', { ...stages[0], eventType: 'standup' });
  assert.equal(a.run('getAdditionalQualifiedKeysForSecondStage(other).size'), 0, '別種別へ漏らさない');
});
test('開場非表示はtrueだけ。元時刻を残し、未指定/falseは従来表示', () => {
  const a = loadApp();
  for (const hideOpenTime of [true, false, undefined]) {
    const ev = { ...stages[0], hideOpenTime };
    const before = JSON.stringify(ev);
    const html = a.context.buildEventCardHTML(ev, 'results', []);
    assert.equal(html.includes(`開場${ev.openTime}`), hideOpenTime !== true);
    assert.equal(JSON.stringify(ev), before);
    assert.ok(html.includes(`開演${ev.time}`));
  }
});
test('検索: 名前・日付・時間・種別・お気に入りのAND、アーカイブ境界', () => {
  const a = loadApp();
  const filters = { nameQuery: a.context.normalizeText(stages[0].performers[0]), month:'10', day:'30', hour:'13', eventType:'audition-2nd-east' };
  assert.equal(a.context.eventMatchesFilters(stages[0], filters), true);
  for (const delta of [{nameQuery:'存在しない出演者'}, {day:'29'}, {hour:'14'}, {eventType:'standup'}]) {
    assert.equal(a.context.eventMatchesFilters(stages[0], {...filters, ...delta}), false);
  }
  a.set('selected', filters.nameQuery);
  a.run('favoritesOnlyMode = true; saveFavorites([selected])');
  assert.equal(a.context.eventMatchesFilters(stages[0], filters), true);
  a.run('saveFavorites([])');
  assert.equal(a.context.eventMatchesFilters(stages[0], filters), false);
  const past = {...stages[0], date:'2026-10-23', day:23};
  a.run('favoritesOnlyMode = false');
  assert.equal(a.context.eventMatchesFilters(past, filters), false);
  assert.equal(a.context.eventMatchesFilters(past, {...filters, day:"23"}, true), true);
});
test('セッション内の名前と日時を同じ公演として検索、お気に入り保存の正規化', () => {
  const a = loadApp();
  const ev = { date:'2026-11-01', eventType:'standup', sessions:[
    {date:'2026-11-01', time:'13:00', performers:['Ａ']},
    {date:'2026-11-02', time:'19:00', performers:['B']},
  ] };
  const filters = {nameQuery:'a', month:'11',day:'1',hour:'13',eventType:'all'};
  assert.equal(a.context.eventMatchesFilters(ev, filters), true);
  assert.equal(a.context.eventMatchesFilters(ev, {...filters,day:'2'}), false);
  a.run('saveFavorites(["Ａ", "a", " B "]);');
  assertVMEqual(a.context.getFavorites(), ['a','b']);
  a.set('aliasData', readJSON('data/performer-aliases.json'));
  for (const group of a.context.aliasData.aliases) for (const oldName of group.aliases) {
    assert.equal(a.context.normalizeText(oldName), a.context.normalizeText(group.currentName));
  }
});

test('2027年1月のアガり！: 1/4〜8の10公演は12月と同じ4行の案内', () => {
  const a = loadApp();
  const jan = all.filter(e => e.eventType === 'agari-stage' && e.date >= '2027-01-04' && e.date <= '2027-01-08');
  assert.equal(jan.length, 10);
  for (const e of jan) {
    const html = a.context.getTicketLinkHTML(e, 'results');
    assert.match(html, /ticket-note-unified/);
    assert.ok(html.includes('href="https://ticket.fany.lol/event/detail/24558"'));
    assert.match(html, /チケットの購入は .*?>FANY<\/a>/);
    assert.ok(html.includes('もしくは出演者への取り置きも可能です'));
    assert.ok(html.includes('※FANY一般発売：12月22日(火)10:00〜'));
    assert.ok(html.includes('※配信はありません'));
  }
});

test('今後のアガり！: 明示された条件のときのみ共通4行を適用し、配信・先行受付・料金等を失わない', () => {
  const a = loadApp();
  const ev = {eventType:'agari-stage',date:'2099-02-01',ticket:{
    url:'https://example.com/ticket',linkLabel:'FANYチケット',
    purchaseNote:'※出演者からのチケット取り置き可能',streamingNote:'※配信はございません',
    saleInfo:'一般発売：2099年1月22日（木）10:00～',
  }};
  assert.match(a.context.getTicketLinkHTML(ev,'results'),/ticket-note-unified/);
  for (const change of [
    {streamingNote:'※配信あり'}, {streamingUrl:'https://example.com/stream'},
    {purchaseNote:''}, {presaleInfo:'先行受付'}, {priceInfo:'前売1,500円'},
    {links:[{url:'https://example.com/other',label:'1部',date:'2099-02-01',time:'17:00'}]},
  ]) {
    const html = a.context.getTicketLinkHTML({...ev,ticket:{...ev.ticket,...change}},'results');
    assert.doesNotMatch(html,/ticket-note-unified/);
    for (const [key,value] of Object.entries(change)) {
      if (typeof value === 'string' && value) assert.ok(html.includes(value), key);
    }
  }
});
