import {test} from 'node:test';import assert from 'node:assert/strict';import {MockRepository} from '../src/repositories/mock.ts';
const input={position:'Packing',category:'Operasional toko',reason:'',note:''};
function ready(){const r=new MockRepository();r.mandatory=false;return r}
const items=(r:MockRepository)=>r.tasks.filter(t=>t.store==='T-DEMO-01'&&t.date===r.today).map(t=>({id:t.id,version:t.version}));
test('5 → 7 retains missing and bulk retry creates exactly seven',()=>{const r=ready();r.refresh();const batch=items(r);r.submit('T-DEMO-01',batch,input,'key');r.submit('T-DEMO-01',batch,input,'key');assert.equal(r.tasks.filter(t=>t.store==='T-DEMO-01'&&t.report).length,7);assert.equal(r.tasks.filter(t=>t.missing).length,2)});
test('mixed scope and stale batches are atomic',()=>{const r=ready();assert.throws(()=>r.submit('T-DEMO-01',[...items(r),{id:'reg-1',version:0}],input,'a'));assert.equal(r.tasks.filter(t=>t.store==='T-DEMO-01'&&t.report).length,0);const batch=items(r);r.submit('T-DEMO-01',batch,input,'b');assert.throws(()=>r.submit('T-DEMO-01',batch,input,'c','edit'));assert.equal(r.tasks[0].version,1)});
test('mandatory, offline, cutoff and cancellation validation',()=>{const r=new MockRepository();assert.throws(()=>r.submit('T-DEMO-01',items(r),input,'a'));r.mandatory=false;r.offline=true;assert.throws(()=>r.submit('T-DEMO-01',items(r),input,'a'));r.offline=false;r.now='2026-12-01T21:00:00+07:00';assert.throws(()=>r.submit('T-DEMO-01',items(r),input,'a'));r.now='2026-12-01T10:00:00+07:00';assert.throws(()=>r.submit('T-DEMO-01',items(r),{...input,position:'Pengajuan pembatalan'},'a'))});
test('yesterday revision preserves first submission and older edits blocked',()=>{const r=ready();const t=r.tasks.find(t=>t.date==='2026-11-30')!;r.submit(t.store,[{id:t.id,version:0}],input,'a');const first=t.report!.firstAt;r.now='2026-12-01T11:00:00+07:00';r.submit(t.store,[{id:t.id,version:1}],input,'b','Koreksi');assert.equal(t.report!.firstAt,first);assert.equal(t.revisions.length,1);r.now='2026-12-02T10:00:00+07:00';assert.throws(()=>r.submit(t.store,[{id:t.id,version:2}],input,'c','Koreksi'))});

test('kondisi nol perlu konfirmasi, revisi menjaga satu kondisi aktif dan menangkal versi usang', () => {
  const repo = new MockRepository();
  const store = 'T-DEMO-01';
  const initial = { officer: 'Petugas Demo', staff: 0, motor: 'Rusak', broken: null, note: '', zeroConfirmed: false, version: 0 };
  assert.throws(() => repo.saveCondition(store, initial), /Konfirmasi/);
  repo.saveCondition(store, { ...initial, zeroConfirmed: true });
  const saved = repo.getCondition(store)!;
  repo.saveCondition(store, { ...saved, staff: 2 });
  assert.throws(() => repo.saveCondition(store, saved), /sudah berubah/);
  assert.equal(repo.getCondition(store)?.version, 2);
  assert.equal(repo.getCondition(store)?.staff, 2);
});

test('kebijakan SLA membatasi tugas baru dan kategori arsip tetap historis', () => {
  const repo = ready();
  repo.sla45 = false;
  repo.refresh();
  assert.equal(items(repo).length, 6);
  repo.sla45 = true;
  repo.refresh();
  repo.sla45 = false;
  repo.refresh();
  assert.equal(items(repo).length, 7);
  const archived = repo.listTasks('T-DEMO-02', repo.today)[0];
  assert.throws(() => repo.submit('T-DEMO-01', items(repo), { ...input, category: archived.report!.category }, 'archived'), /kategori aktif/);
  repo.submit(archived.store, [archived], archived.report!, 'revise', 'Koreksi');
  assert.equal(repo.listTasks(archived.store, repo.today)[0].report?.category, archived.report!.category);
});

test('batch tanggal campur dan klaim waktu masa depan ditolak tanpa perubahan', () => {
  const repo = ready();
  const yesterdayTask = repo.listTasks('T-DEMO-01', '2026-11-30')[0];
  assert.throws(() => repo.submit('T-DEMO-01', [...items(repo), yesterdayTask], input, 'mixed'), /Tanggal batch/);
  assert.throws(() => repo.submit('T-DEMO-01', items(repo), {
    ...input, position: 'Sudah diterima pelanggan', arrival: '2026-12-01T10:01',
  }, 'future'), /Waktu sampai/);
  assert.equal(repo.listTasks('T-DEMO-01', repo.today).filter(task => task.report).length, 0);
});
