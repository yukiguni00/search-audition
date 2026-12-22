const test = require('node:test');
const assert = require('node:assert/strict');
const { readJSON, loadApp } = require('./helpers/app.cjs');

const cases = readJSON('tests/fixtures/site-notice-cases.json');

test('本番のお知らせJSONは現行のデータ形式に従う（文言や表示状態は固定しない）', () => {
  const notice = readJSON('data/site-notice.json');
  assert.ok(notice && typeof notice === 'object' && !Array.isArray(notice));
  assert.equal(typeof notice.enabled, 'boolean');
  assert.ok(Array.isArray(notice.items), 'itemsは配列');
  for (const [i, item] of notice.items.entries()) {
    const field = key => `items[${i}].${key}`;
    assert.ok(item && typeof item === 'object' && !Array.isArray(item), `items[${i}]はオブジェクト`);
    assert.equal(typeof item.message, 'string', field('message'));
    assert.ok(item.message.trim(), field('message') + 'は空文字不可');
    // ラベルと補足は任意表示。空文字で省略できる。
    assert.equal(typeof item.label, 'string', field('label'));
    assert.equal(typeof item.detail, 'string', field('detail'));
    assert.equal(typeof item.updatedAt, 'string', field('updatedAt'));
    assert.match(item.updatedAt, /^\d{4}-\d{2}-\d{2}$/, field('updatedAt'));
  }
});

for (const { name, notice, expectedText } of cases) {
  test('固定のお知らせ: ' + name, () => {
    const app = loadApp([]);
    const wrapper = app.element('siteNotice');
    const track = app.element('siteNoticeTrack');
    // 毎回、既に表示されている状態から更新する。非表示時の残存も検出する。
    wrapper.hidden = false;
    track.innerHTML = '<span>以前の案内</span>';
    app.context.renderSiteNotice(notice);
    assert.equal(wrapper.hidden, expectedText === null);
    assert.equal(track.innerHTML, expectedText === null ? '' : `<span>${expectedText}</span><span>${expectedText}</span>`);
  });
}
