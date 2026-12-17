const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const context = vm.createContext({ addEventListener() {}, console });
for (const name of ['stat-engine.js', 'missing-data.js', 'workspace.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', name), 'utf8'), context);
const validate = x => { context.payload = x; return JSON.parse(vm.runInContext('JSON.stringify(validateWorkspace(payload))', context)); };
function fixture() {
  return { format:'bionova-workspace',version:1,id:'test',name:'續作測試',updatedAt:'2026-12-17T00:00:00Z',state:{
    source:'test.csv', rows:[{__id:'b0',a:'1'},{__id:'b1',a:'NA'}],vars:[{name:'a',type:'num'}],missCodes:['-99'],results:[],log:[],history:[],formState:{method:'desc',p:{vars:['a']}}
  }};
}
test('workspace JSON round-trip preserves raw data, variable types, missing codes and analysis parameters', () => {
  const p = fixture(), restored = validate(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(restored.state.rows, p.state.rows); assert.deepEqual(restored.state.vars,p.state.vars);
  assert.deepEqual(restored.state.missCodes,['-99']); assert.deepEqual(restored.state.formState,p.state.formState);
  assert.equal(restored.state.baseline.missing,1);
});
test('invalid imports are rejected before any workspace is replaced', () => {
  const bad = [null, {}, {...fixture(),version:99}, {...fixture(),format:'team-report'}];
  for (const p of bad) assert.throws(() => validate(p));
  const p = fixture(); p.state.formState.method='__proto__'; assert.throws(() => validate(p));
  const q = fixture(); q.state.vars.push({name:'a',type:'cat'}); assert.throws(() => validate(q));
  const r = fixture(); r.state.vars[0].name='__id'; assert.throws(() => validate(r));
});
test('untrusted counts and history are normalized before report rendering', () => {
  const p=fixture(); p.state.baseline={rows:'<img onerror=x>',missing:-3};
  p.state.history=[{at:'2026-12-17T00:00:00Z',text:'test',before:{rows:'bad',missing:Infinity},after:{rows:2,missing:1},columns:['a']}];
  const v=validate(p); assert.deepEqual(v.state.baseline,{rows:0,missing:0});
  assert.deepEqual(v.state.history[0].before,{rows:0,missing:0}); assert.equal(v.state.history[0].after.rows,2);
});
test('all-deleted projects remain resumable with their column definitions', () => {
  const p=fixture(); p.state.rows=[];
  const v=validate(p); assert.deepEqual(v.state.rows,[]); assert.equal(v.state.vars[0].name,'a');
});
test('workspace retains exclusion, flags and current item, ignored values stay in the raw export', () => {
  const p=fixture(); p.state.vars[0].excluded=true; p.state.flags=['saved',null]; p.state.reviewKey='test';
  const v=validate(p);
  assert.equal(v.state.vars[0].excluded,true); assert.deepEqual(v.state.flags,['saved']); assert.equal(v.state.reviewKey,'test');
  context.saved=v.state;
  vm.runInContext('S.vars=saved.vars; S.rows=saved.rows',context);
  assert.equal(vm.runInContext('numVars().length',context),0);
  assert.equal(vm.runInContext('toCSV()',context),'a\n1\n');
  assert.throws(()=>vm.runInContext('requireAnalysisVars("desc",{vars:["a"]})',context),/暫不分析/);
  assert.throws(()=>vm.runInContext('requireAnalysisVars("cfa",{factors:[{items:["a"]}]})',context),/暫不分析/);
  assert.throws(()=>vm.runInContext('requireAnalysisVars("ttest",{y:"lost"})',context),/已刪除/);
});
