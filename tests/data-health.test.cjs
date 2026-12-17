const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../missing-data.js');
const vars = [{ name: 'id', type: 'cat' }, { name: 'a', type: 'num' }, { name: 'b', type: 'num' }];
const rows = [
  { __id: 'r1', id: 'A', a: '1', b: '2' },
  { __id: 'r2', id: 'B', a: '', b: 'NA' },
  { __id: 'r3', id: 'C', a: '-99', b: 'bad' },
  { __id: 'r4', id: 'D', a: '0', b: '.' },
  { __id: 'r5', id: 'A', a: '1', b: '2' }
];
test('missing cells and rows use distinct denominators; numeric errors are separate', () => {
  const a = D.audit(rows, vars);
  assert.equal(a.totalCells, 15); assert.equal(a.missing, 3); assert.equal(a.missingRate, 20);
  assert.equal(a.invalid, 1); assert.equal(a.completeRows, 2);
  assert.deepEqual(a.issues.missing.rows, [1, 3]);
  assert.deepEqual(a.issues.sentinel.cells, [{ rowIndex: 2, column: 'a' }]);
  assert.deepEqual(a.issues.duplicate.rows, [4]);
  assert.equal(D.kind('0', 'num'), 'valid'); assert.equal(D.kind('Infinity', 'num'), 'invalid');
  for (const x of [null, undefined, '  ', 'n/a', 'NaN', 'NULL', '.']) assert.equal(D.kind(x, 'num'), 'missing');
});
test('explicit custom codes change interpretation without changing raw data', () => {
  const before = structuredClone(rows);
  const a = D.audit(rows, vars, new Set(['-99']));
  assert.equal(a.missing, 4); assert.equal(a.issues.sentinel.cells.length, 0); assert.equal(a.invalid, 1);
  assert.deepEqual(rows, before); assert.equal(D.audit(rows, vars).missing, 3);
});
test('delete any vs all selected fields removes exactly the intended complete cases', () => {
  const a = D.audit(rows, vars);
  const any = D.plan(a, 'missing', ['a', 'b'], 'delete', 'any');
  const all = D.plan(a, 'missing', ['a', 'b'], 'delete', 'all');
  assert.deepEqual(any.indices, [1, 3]); assert.deepEqual(all.indices, [1]);
  assert.deepEqual(D.apply(rows, any).map(r => r.__id), ['r1', 'r3', 'r5']);
  assert.deepEqual(D.plan(a, 'missing', [], 'delete').indices, []);
});
test('marking an issue preserves other columns, original row IDs and the input snapshot', () => {
  const a = D.audit(rows, vars), before = structuredClone(rows);
  const plan = D.plan(a, 'sentinel', ['a'], 'mark');
  const after = D.apply(rows, plan);
  assert.equal(after.length, rows.length); assert.equal(after[2].a, ''); assert.equal(after[2].b, 'bad'); assert.equal(after[2].__id, 'r3');
  assert.equal(D.audit(after, vars).missing, 4); assert.deepEqual(rows, before);
  assert.deepEqual(D.plan(a, 'missing', ['a'], 'mark').indices, []);
});
test('duplicate cleaning preserves the first occurrence and does not compare internal IDs', () => {
  const a = D.audit(rows, vars), plan = D.plan(a, 'duplicate', vars.map(v => v.name), 'delete');
  assert.deepEqual(D.apply(rows, plan).map(r => r.__id), ['r1', 'r2', 'r3', 'r4']);
  assert.deepEqual(D.plan(a, 'duplicate', ['id'], 'mark').indices, []);
  // A delimiter inside a value must not create a false duplicate.
  assert.equal(D.audit([{a:'x\u0001y',b:'z'}, {a:'x',b:'y\u0001z'}], vars.slice(1)).issues.duplicate.rows.length, 0);
});
test('outlier processing remains opt-in and only affects selected columns', () => {
  const a = D.audit(rows, vars, new Set(), { a: [0, 2], b: [0] });
  assert.deepEqual(a.issues.outlier.rows, [0, 2]);
  const p = D.plan(a, 'outlier', ['a', 'b'], 'mark', 'all');
  assert.deepEqual(p.indices, [0]); const after = D.apply(rows, p);
  assert.equal(after[0].a, ''); assert.equal(after[0].b, ''); assert.equal(after[2].a, '-99');
});
test('empty and all-missing data do not produce NaN or delete unrelated rows', () => {
  const empty = D.audit([], vars); assert.equal(empty.totalCells, 0); assert.equal(empty.missingRate, 0); assert.equal(empty.completeRows, 0);
  const all = [{ __id:'z', id:'', a:'NA', b:null }], audit = D.audit(all, vars);
  assert.equal(audit.missingRate, 100); assert.equal(audit.completeRows, 0);
  assert.deepEqual(D.apply(all, D.plan(audit, 'missing', vars.map(v => v.name))), []);
});
test('an entirely missing column can be dropped without deleting one observation or changing its neighbours', () => {
  const data = rows.map(r => ({ ...r, a:'NA' })), original = structuredClone(data);
  const a = D.audit(data,vars);
  const issue = D.review(a,data).find(x=>x.column==='a');
  assert.deepEqual(issue.indices,[0,1,2,3,4]);
  assert.equal(D.safeToDelete(data,issue.indices),false);
  assert.equal(D.safeToDelete(data,[1,2]),true);
  const dropped = D.changeColumn(data,vars,'a','drop');
  assert.deepEqual(dropped.rows,data.map(({a,...rest})=>rest));
  assert.deepEqual(dropped.vars,[vars[0],vars[2]]);
  assert.deepEqual(data,original);
  assert.equal(D.changeColumn(data,[vars[0]],'id','drop'),null);
  assert.equal(D.safeToDelete([data[0]],[0]),false);
});
test('exclusion is reversible without changing values and removes only associated issues', () => {
  const x=D.changeColumn(rows,vars,'b','exclude');
  assert.equal(x.rows,rows);
  assert.equal(D.review(D.audit(rows,x.vars),rows).some(i=>i.column==='b'),false);
  assert.deepEqual(D.changeColumn(rows,x.vars,'b','include'),{rows,vars});
});
test('one decision per cell even for a sentinel which also appears in the IQR scan', () => {
  const audit=D.audit(rows,vars,new Set(),{a:[0,2]});
  const queue=D.review(audit,rows);
  assert.deepEqual(queue.filter(x=>x.column==='a').map(x=>[x.issue,x.indices]),[['missing',[1]],['sentinel',[2]],['outlier',[0]]]);
  const p=D.plan(D.reviewAudit(audit),'outlier',['a'],'mark');
  assert.deepEqual(p.indices,[0]);
  assert.equal(D.apply(rows,p)[2].a,'-99');
  assert.deepEqual(audit.issues.outlier.rows,[0,2]);
});
test('a new value in the same problem location does not inherit a previous flag', () => {
  const token = data => D.review(D.audit(data,vars),data).find(x=>x.issue==='invalid').token;
  assert.notEqual(token(rows),token(rows.map(r=>r.b==='bad'?{...r,b:'oops'}:r)));
  assert.equal(token(rows),token(rows.slice(1)));
});
