'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {checkUpdateScope} = require('../tests/helpers/update-scope.cjs');
const root = path.resolve(__dirname, '..');
const git = (...args) => execFileSync('git', args, {cwd:root,encoding:'utf8',maxBuffer:64*1024*1024}).trim();
const read = file => JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const readBase = (base,file) => JSON.parse(git('show',base+':'+file));

function main() {
  const base = process.argv[2] || process.env.PR_BASE_SHA;
  if (!/^[a-f0-9]{40}$/.test(base || '')) throw new Error('比較基準のmain SHA（40桁）が必要');
  if (process.env.GITHUB_ACTIONS === 'true') {
    // Checkout uses the PR merge commit with both parents fetched at depth 2.
    if (git('rev-parse','HEAD^1') !== base || git('rev-parse','HEAD^2') !== process.env.PR_HEAD_SHA) {
      throw new Error('PRの比較基準またはHEADが変化しました。最新mainで再確認してください');
    }
  }
  const data = 'data/events.json', audit = 'tests/audit/announcements.json';
  const before = {events:readBase(base,data),audit:readBase(base,audit)};
  const after = {events:read(data),audit:read(audit)};
  let scope;
  try { scope=read('tests/audit/update-scope.json'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const result=checkUpdateScope(before,after,scope,base);
  console.log('更新対象差分確認OK: 公演 '+result.events+' / 監査公演 '+result.auditEvents+' / 監査日程 '+result.auditSchedules);
}
try { main(); } catch(error) { console.error(error.message); process.exitCode=1; }
