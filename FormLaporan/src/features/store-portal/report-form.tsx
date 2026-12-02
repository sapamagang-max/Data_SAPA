import { useEffect, useRef, useState } from 'react';
import { cancellationReasons, positions, slaClaims, type ReportInput, type Task } from '../../domain/reporting';

export function ReportForm({ categories, tasks, busy, offline, now, error, onSave, onClose }: {
  categories: string[];
  tasks: Task[];
  busy: boolean;
  offline: boolean;
  now: string;
  error: string;
  onSave: (input: ReportInput, reason: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const previous = tasks[0].report;
  const [input, setInput] = useState<ReportInput>({
    position: previous?.position ?? 'Tidak diketahui', category: previous?.category ?? '',
    reason: previous?.reason ?? '', note: previous?.note ?? '',
    arrival: previous?.arrival ?? '', slaClaim: previous?.slaClaim ?? '',
  });
  const [revision, setRevision] = useState('');
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function change(values: Partial<ReportInput>) {
    setDirty(true);
    setInput(current => ({ ...current, ...values }));
  }
  function close() {
    if (!busy && (!dirty || window.confirm('Buang perubahan pada draft laporan?'))) onClose();
  }
  const choices = previous && !categories.includes(previous.category)
    ? [...categories, previous.category] : categories;

  return <dialog ref={dialog} aria-labelledby="report-title" onCancel={event => { event.preventDefault(); close(); }}>
    <h2 id="report-title">{previous ? 'Edit laporan' : `Laporkan ${tasks.length} pesanan`}</h2>
    <p className="report-ids">{tasks.map(task => task.shipment).join(', ')}</p>
    <form onSubmit={event => {
      event.preventDefault();
      onSave(input, revision);
    }}>
      <fieldset disabled={busy}>
        <label>Alasan keterlambatan<select required value={input.category} onChange={event => change({ category: event.target.value })}>
          <option value="">Pilih alasan keterlambatan</option>{choices.map(category => <option key={category} value={category}>{category}{!categories.includes(category) && ' (arsip)'}</option>)}
        </select></label>
        <label>Posisi pesanan (opsional)<select required value={input.position} onChange={event => change({
          position: event.target.value, reason: '', arrival: '', slaClaim: '',
        })}><option value="">Pilih posisi</option>{positions.map(position => <option key={position}>{position}</option>)}</select></label>
        {input.position === 'Pengajuan pembatalan' && <label>Alasan pembatalan<select required value={input.reason} onChange={event => change({ reason: event.target.value })}>
          <option value="">Pilih alasan</option>{cancellationReasons.map(reason => <option key={reason}>{reason}</option>)}
        </select><small>Pengajuan ini dicatat untuk ditinjau.</small></label>}
        {input.position === 'Sudah diterima pelanggan' && <>
          <label>Waktu sampai (WIB, opsional)<input type="datetime-local" max={now.slice(0, 16)} value={input.arrival} onChange={event => change({ arrival: event.target.value })}/></label>
          <label>Klaim SLA (opsional)<select value={input.slaClaim} onChange={event => change({ slaClaim: event.target.value })}><option value="">Pilih klaim</option>{slaClaims.map(claim => <option key={claim}>{claim}</option>)}</select></label>
        </>}
        <label>Keterangan (tanpa data pelanggan)<textarea maxLength={1000} required={input.category === 'Lainnya'} value={input.note} onChange={event => {
          event.target.setCustomValidity('');
          change({ note: event.target.value });
        }}/></label>
        {previous && <label>Alasan perubahan<input required maxLength={500} value={revision} onChange={event => { setDirty(true); setRevision(event.target.value); }}/></label>}
        {tasks.length > 1 && <label><input type="checkbox" required onChange={() => setDirty(true)}/> Semua pesanan mengalami kendala yang sama.</label>}
      </fieldset>
      {error && <p role="alert" className="warning">{error}</p>}
      {offline && <p role="status" className="warning">Koneksi terputus. Draft masih tersedia.</p>}
      <div className="actions"><button className="primary" disabled={busy || offline}>{busy ? 'Menyimpan…' : 'Simpan laporan'}</button>
      <button type="button" disabled={busy} onClick={close}>Tutup</button></div>
    </form>
  </dialog>;
}
