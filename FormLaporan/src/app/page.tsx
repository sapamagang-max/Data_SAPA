'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { ReportForm } from '../features/store-portal/report-form';
import { MockRepository, stores } from '../repositories/mock';
import { yesterday, type Condition, type Task } from '../domain/reporting';

const blankCondition: Condition = { officer: '', staff: 1, motor: '', broken: null, note: '', zeroConfirmed: false, version: 0 };
const slaLevels = ['>12 jam', '>1 jam', '>45 menit'];
const dateLabel = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' });
function readableDate(date: string) {
  return dateLabel.format(new Date(date + 'T00:00:00+07:00'));
}
function dueTime(task: Task) {
  return task.carry ? '09:00' : task.store === 'T-DEMO-01' ? '10:30' : '11:00';
}

export default function Page() {
  const [repo] = useState(() => new MockRepository());
  const [, render] = useState(0);
  const [query, setQuery] = useState('');
  const [store, setStore] = useState('');
  const [tab, setTab] = useState<'pending' | 'history'>('pending');
  const [date, setDate] = useState(repo.today);
  const [search, setSearch] = useState('');
  const [sla, setSla] = useState('');
  const [historyStatus, setHistoryStatus] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [draft, setDraft] = useState<{ tasks: Task[]; key: string }>();
  const [condition, setCondition] = useState(blankCondition);
  const [conditionDirty, setConditionDirty] = useState(false);
  const [conditionOpen, setConditionOpen] = useState(true);
  const [message, setMessage] = useState<{ text: string; error: boolean }>();
  const [busy, setBusy] = useState(false);
  const [disconnected, setDisconnected] = useState(false);
  const [partial, setPartial] = useState(false);
  const submitLock = useRef(false);
  const reportTrigger = useRef<HTMLButtonElement>(null);
  const conditionToggle = useRef<HTMLButtonElement>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    function updateConnection() { setDisconnected(!navigator.onLine); }
    updateConnection();
    window.addEventListener('online', updateConnection);
    window.addEventListener('offline', updateConnection);
    return () => {
      window.removeEventListener('online', updateConnection);
      window.removeEventListener('offline', updateConnection);
    };
  }, []);
  useEffect(() => {
    if (!conditionDirty && !draft) return;
    function preventReload(event: BeforeUnloadEvent) { event.preventDefault(); }
    window.addEventListener('beforeunload', preventReload);
    return () => window.removeEventListener('beforeunload', preventReload);
  }, [conditionDirty, draft]);

  const current = stores.find(item => item.id === store);
  const suggestions = query.trim() ? stores.filter(item => `${item.id} ${item.name}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 10) : [];
  const all = repo.listTasks(store, date);
  const reported = all.filter(task => task.report).length;
  const offline = repo.offline || disconnected;
  const cutoff = date === repo.today && repo.now.slice(11, 16) >= '21:00';
  const stale = repo.now.slice(11, 16) > repo.snapshotTime && Date.parse(repo.now) - Date.parse(repo.today + 'T' + repo.snapshotTime + ':00+07:00') >= 3_600_000;
  const savedCondition = repo.getCondition(store);
  const needsCondition = repo.mandatory && !savedCondition && all.some(task => !task.report);
  const visible = all.filter(task => {
    if (!task.shipment.toLowerCase().includes(search.trim().toLowerCase()) || (sla && task.sla !== sla)) return false;
    if (tab === 'pending') return !task.report;
    return !historyStatus || (historyStatus === 'reported' ? !!task.report : !task.report);
  }).sort((a, b) => dueTime(a).localeCompare(dueTime(b)) || Number(b.carry) - Number(a.carry) || slaLevels.indexOf(a.sla) - slaLevels.indexOf(b.sla) || a.id.localeCompare(b.id));
  const canReport = !busy && !offline && !needsCondition && !cutoff;
  const selectable = visible.filter(task => !task.report);
  const chosen = selectable.filter(task => selected.includes(task.id));

  function updateDemo(change: () => void) {
    change();
    render(value => value + 1);
  }
  async function action(work: () => string, isRefresh = false) {
    if (submitLock.current || offline) return;
    submitLock.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      await new Promise(resolve => setTimeout(resolve, 180));
      setMessage({ text: work(), error: false });
      if (isRefresh) setPartial(false);
      render(value => value + 1);
    } catch (error) {
      if (isRefresh) setPartial(true);
      setMessage({ text: error instanceof Error ? error.message : 'Terjadi kesalahan.', error: true });
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  }
  function resetView(nextStore: string) {
    setStore(nextStore);
    setTab('pending');
    setDate(repo.today);
    setSelected([]);
    setSearch('');
    setSla('');
    setHistoryStatus('');
    const storedCondition = repo.getCondition(nextStore);
    setCondition(storedCondition ?? blankCondition);
    setConditionOpen(!storedCondition);
    setConditionDirty(false);
    setMessage(undefined);
    setQuery('');
  }
  function changeCondition(values: Partial<Condition>) {
    setConditionDirty(true);
    setCondition(previous => ({ ...previous, ...values }));
  }
  function discardCondition() {
    return !conditionDirty || window.confirm('Buang perubahan pada draft kondisi toko?');
  }
  function openReport(tasks: Task[], trigger: HTMLButtonElement) {
    reportTrigger.current = trigger;
    setMessage(undefined);
    setDraft({ tasks, key: crypto.randomUUID() });
  }
  function closeReport() {
    setDraft(undefined);
    requestAnimationFrame(() => {
      if (reportTrigger.current?.isConnected && !reportTrigger.current.disabled) reportTrigger.current.focus();
      else resultsHeading.current?.focus();
    });
  }
  function showToday(shipment: string) {
    setDate(repo.today);
    setTab('pending');
    setSearch(shipment);
    setSla('');
    setSelected([]);
    resultsHeading.current?.focus();
  }

  return <>
    <header className="site-header">
      <div className="header-inner">
        <div className="brand">
          <Image src="/brand/alfamart.png" alt="Alfamart" width={330} height={106} unoptimized className="brand-logo"/>
          <div className="brand-title"><strong>FormSAPA</strong><small>Digital Store Support</small></div>
        </div>
        <span className="demo-label" aria-label="Demo, data sintetis">DEMO</span>
      </div>
    </header>
    <main className={chosen.length && tab === 'pending' ? 'has-bulk' : undefined}>
      <div className="intro">
        <p className="eyebrow">Pelaporan operasional toko</p>
        <h1>Pantau pesanan toko</h1>
        <p className="intro-date">{readableDate(repo.today)} <span>·</span> Pembaruan {repo.snapshotTime} WIB</p>
      </div>
      <section className="store-search" aria-label="Cari toko">
        <label htmlFor="store">Cari kode atau nama toko</label>
        <div className="search-input">
          <span className="search-icon" aria-hidden="true"/>
          <input id="store" type="search" placeholder="Contoh: MELATI" autoComplete="off" value={query} onChange={event => setQuery(event.target.value)}/>
        </div>
        {query.trim() && <div className="results">
          {suggestions.map(item => <button key={item.id} disabled={busy} onClick={() => { if (discardCondition()) resetView(item.id); }}>
            <span><strong>{item.name}</strong><small>{item.id} · {item.branch}</small></span>
            <span className="badge">{item.type}</span>
          </button>)}
          {!suggestions.length && <p role="status">Toko belum terdaftar. Hubungi Korwil.</p>}
        </div>}
        {!current && !query.trim() && <div className="quick-stores">
          <p>Coba toko demo</p>
          <div className="actions">
            <button type="button" onClick={() => resetView('T-DEMO-01')}>Melati · DS</button>
            <button type="button" onClick={() => resetView('T-DEMO-02')}>Melati · REG</button>
          </div>
        </div>}
      </section>
      {offline && <p className="warning" role="status">Koneksi terputus. Pengiriman dijeda dan draft tetap tersedia.</p>}
      {stale && !partial && <p className="warning" role="status">Data belum diperbarui selama satu jam atau lebih. Periksa waktu pembaruan sebelum melapor.</p>}
      {partial && <p className="warning" role="status">Pembaruan gagal. Daftar tetap menampilkan data terakhir yang tersedia.</p>}
      {message && !draft && <p role={message.error ? 'alert' : 'status'} className={message.error ? 'warning' : 'notice'}>{message.text}</p>}
      {!current && <p className="demo-note">Demo menggunakan data sintetis. Perubahan dihapus saat halaman dimuat ulang.</p>}
      {current && repo.denied && <section><h2>Akses toko tidak tersedia</h2><p role="alert">Hubungi Korwil jika toko yang dipilih seharusnya dapat diakses.</p></section>}
      {current && !repo.denied && <>
        <div className="storehead"><div><p className="eyebrow">Toko terpilih</p><h2>{current.name}</h2><p>{current.id} · {current.branch}</p></div><span className="badge">{current.type}</span></div>
        <section className="condition-panel" aria-labelledby="condition-title">
          <div className="section-heading">
            <div><h2 id="condition-title">Kondisi toko hari ini</h2>
              <p>{savedCondition ? `Tersimpan · Versi ${savedCondition.version}` : needsCondition ? 'Wajib disimpan sebelum melapor.' : 'Belum diisi.'}</p></div>
            {savedCondition && <button type="button" ref={conditionToggle} aria-controls="condition-form" aria-expanded={conditionOpen} onClick={() => setConditionOpen(!conditionOpen)}>{conditionOpen ? 'Tutup form' : 'Ubah kondisi'}</button>}
          </div>
          <form id="condition-form" hidden={!conditionOpen} onSubmit={event => {
            event.preventDefault();
            void action(() => {
              repo.saveCondition(store, condition);
              setCondition(repo.getCondition(store) ?? blankCondition);
              setConditionDirty(false);
              setConditionOpen(false);
              requestAnimationFrame(() => conditionToggle.current?.focus({ preventScroll: true }));
              return 'Kondisi toko tersimpan.';
            });
          }}>
            <fieldset disabled={busy} className="grid">
              <label>Nama pejabat (dummy)<input required minLength={2} maxLength={100} value={condition.officer} onChange={event => changeCondition({ officer: event.target.value })} onBlur={event => event.target.setCustomValidity(condition.officer && condition.officer.trim().length < 2 ? 'Isi minimal dua karakter.' : '')} onInput={event => event.currentTarget.setCustomValidity('')}/></label>
              <label>Jumlah personil<input required type="number" min={0} max={200} step={1} value={Number.isNaN(condition.staff) ? '' : condition.staff} onChange={event => changeCondition({ staff: event.target.valueAsNumber, zeroConfirmed: false })}/></label>
              <fieldset className="motor"><legend>Kondisi motor</legend>{['Baik', 'Rusak', 'Tidak tersedia'].map(value => <label key={value}><input type="radio" name="motor" required checked={condition.motor === value} onChange={() => changeCondition({ motor: value, broken: null })}/>{value}</label>)}</fieldset>
              {condition.motor === 'Rusak' && <label>Jumlah motor rusak (opsional)<input type="number" min={0} step={1} value={condition.broken ?? ''} onChange={event => changeCondition({ broken: event.target.value === '' ? null : event.target.valueAsNumber })}/></label>}
            </fieldset>
            {condition.staff === 0 && <label><input type="checkbox" required checked={condition.zeroConfirmed} onChange={event => changeCondition({ zeroConfirmed: event.target.checked })}/> Konfirmasi tidak ada personil</label>}
            <label>Keterangan kondisi<textarea maxLength={500} value={condition.note} onChange={event => changeCondition({ note: event.target.value })}/></label>
            <button className="primary condition-save" disabled={busy || offline}>{busy ? 'Mohon tunggu…' : savedCondition ? 'Perbarui kondisi' : 'Simpan kondisi'}</button>
          </form>
        </section>
        <div className="stats" aria-label="Ringkasan tugas"><div className="total"><strong>{all.length}</strong>Total tugas</div><div className="pending"><strong>{all.length - reported}</strong>Belum lapor</div><div className="reported"><strong>{reported}</strong>Sudah lapor</div></div>
        <section className="orders-panel">
          <h2 tabIndex={-1} ref={resultsHeading}>Daftar pesanan</h2>
          <div className="toolbar">
            <div className="segmented" aria-label="Tampilan pesanan">{(['pending', 'history'] as const).map((value, index) => <button key={value} aria-pressed={tab === value} onClick={() => { setTab(value); setSelected([]); }}>{index === 0 ? 'Belum lapor' : 'Riwayat'}</button>)}</div>
            <label>Tanggal monitoring<select value={date} onChange={event => { setDate(event.target.value); setSelected([]); }}><option value={repo.today}>Hari ini</option><option value={yesterday(repo.today)}>Kemarin</option></select></label>
          </div>
          <div className="grid">
            <label>Cari shipment<input value={search} onChange={event => { setSearch(event.target.value); setSelected([]); }} placeholder="SHP-DEMO-…"/></label>
            <label>Filter SLA<select value={sla} onChange={event => { setSla(event.target.value); setSelected([]); }}><option value="">Semua SLA</option>{slaLevels.map(level => <option key={level}>{level}</option>)}</select></label>
            {tab === 'history' && <label>Status laporan<select value={historyStatus} onChange={event => { setHistoryStatus(event.target.value); setSelected([]); }}><option value="">Semua status</option><option value="reported">Sudah lapor</option><option value="pending">Belum lapor</option></select></label>}
          </div>
          {cutoff && <p className="warning" role="status">Cutoff 21.00 WIB. Tugas hari ini ditutup untuk laporan baru.</p>}
          {tab === 'pending' && selectable.length > 0 && <button type="button" className="select-all" disabled={!canReport} onClick={() => setSelected(chosen.length === selectable.length ? [] : selectable.map(task => task.id))}>
            {chosen.length === selectable.length ? 'Hapus semua pilihan' : 'Pilih semua yang tampil'}
          </button>}
          {!visible.length && <p className="welcome">Tidak ada pesanan yang cocok.</p>}
          {visible.map(task => {
            const late = task.report ? task.report.firstAt.slice(0, 16) > `${task.date}T${dueTime(task)}` : `${task.date}T${dueTime(task)}` < repo.now.slice(0, 16);
            return <article key={task.id}>
              <div className="task"><label>{!task.report && tab === 'pending' && <input type="checkbox" disabled={!canReport} checked={selected.includes(task.id)} onChange={event => setSelected(event.target.checked ? [...selected, task.id] : selected.filter(id => id !== task.id))}/>}<b>{task.shipment}</b></label><span className="sla-badge">SLA {task.sla}</span></div>
              <p className="task-meta">{readableDate(task.carry && task.date === repo.today ? yesterday(task.date) : task.date)} · Sumber: pending · Batas {dueTime(task)} WIB</p>
              <div className="task-status"><span className={task.report ? 'status-pill done' : late ? 'status-pill late' : 'status-pill'}>{task.report ? 'Sudah lapor' : 'Belum lapor'}</span>{late && <span className="status-pill late">Lewat batas</span>}{task.carry && <span className="status-pill">Dari kemarin</span>}</div>
              {task.missing && <p className="warning">Terakhir terlihat 10.00 WIB. Tugas tetap berlaku.</p>}
              {task.report && <p>{task.report.position} · {task.report.category}<br/>Laporan pertama {task.report.firstAt.slice(0, 16).replace('T', ' ')} WIB · Revisi {task.revisions.length}</p>}
              <div className="actions task-actions"><button disabled={task.report ? busy || offline : !canReport} onClick={event => openReport([task], event.currentTarget)}>{task.report ? 'Edit laporan' : 'Laporkan'}</button>
              {date !== repo.today && repo.listTasks(store, repo.today).some(today => today.shipment === task.shipment && !today.report) && <button onClick={() => showToday(task.shipment)}>Lihat tugas hari ini</button>}</div>
            </article>;
          })}
        </section>
        {tab === 'pending' && chosen.length > 0 && <div className="bulk-bar"><div className="bulk-inner"><span><strong>{chosen.length}</strong> pesanan dipilih</span><button className="primary" disabled={!canReport} onClick={event => openReport(chosen, event.currentTarget)}>Laporkan pilihan</button></div></div>}
      </>}
      {draft && <ReportForm tasks={draft.tasks} busy={busy} offline={offline} now={repo.now} error={message?.error ? message.text : ''} onClose={() => { closeReport(); setMessage(undefined); }}
        onSave={(input, reason) => void action(() => {
          repo.submit(store, draft.tasks.map(({ id, version }) => ({ id, version })), input, draft.key, reason);
          closeReport();
          setSelected([]);
          return `${draft.tasks.length} laporan tersimpan · ${draft.tasks.map(task => task.shipment).join(', ')}`;
        })}/>}
      <details className="demo-controls">
        <summary>Kontrol demo dan bantuan</summary>
        <p>Gunakan data rekaan. Muat ulang menghapus perubahan demo. Untuk bantuan operasional hubungi Korwil.</p>
        <div className="actions"><button disabled={busy || offline} onClick={() => void action(() => { repo.refresh(); return 'Snapshot diperbarui. Dua pesanan yang tidak muncul tetap tercatat.'; }, true)}>Simulasi 5 → 7</button>
        <button disabled={busy} onClick={() => { if (discardCondition()) { updateDemo(() => repo.reset()); resetView(''); setPartial(false); } }}>Reset demo</button>
        <button disabled={busy} onClick={() => updateDemo(() => { repo.fail = true; setMessage({ text: 'Operasi berikutnya akan gagal sekali.', error: false }); })}>Simulasi gagal sekali</button></div>
        <fieldset disabled={busy} className="demo-options">
          <label><input type="checkbox" checked={repo.offline} onChange={event => updateDemo(() => { repo.offline = event.target.checked; })}/> Simulasi offline</label>
          <label><input type="checkbox" checked={repo.mandatory} onChange={event => updateDemo(() => { repo.mandatory = event.target.checked; })}/> Kondisi wajib</label>
          <label><input type="checkbox" checked={repo.sla45} onChange={event => updateDemo(() => { repo.sla45 = event.target.checked; })}/> SLA 45 menit untuk tugas baru</label>
          <label><input type="checkbox" checked={repo.denied} onChange={event => updateDemo(() => { repo.denied = event.target.checked; setSelected([]); })}/> Simulasi akses ditolak</label>
          <label>Jam simulasi<select value={repo.now.slice(11, 16)} onChange={event => updateDemo(() => { repo.now = `${repo.today}T${event.target.value}:00+07:00`; setSelected([]); })}><option>10:00</option><option>11:00</option><option>21:00</option></select></label>
        </fieldset>
      </details>
    </main>
    <footer>FormSAPA · Digital Store Support</footer>
  </>;
}
