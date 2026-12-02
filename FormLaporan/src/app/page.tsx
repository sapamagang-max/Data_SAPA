'use client';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PublicPortal, useTasks, type Access, type Item } from '../lib/access';
import { ReportForm } from '../features/store-portal/report-form';
import { yesterday, type Task, type Report } from '../domain/reporting';

type Daily = {
  officer: string;
  staff: number;
  motor: string;
  broken: number | null;
  note: string;
  version: number;
};
const blank: Daily = {
  officer: '',
  staff: 1,
  motor: '',
  broken: null,
  note: '',
  version: 0,
};
function Portal({ db, access }: { db: SupabaseClient; access: Access }) {
  const [date, setDate] = useState(access.today);
  const [query, setQuery] = useState('');
  const [condition, setCondition] = useState(blank);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  async function openReport(rows: Item[]) {
    setBusy(true);
    setMsg('');
    try {
      const {data,error} = await db.rpc('sapa_delay_reasons');
      if (error || !data?.labels?.length) {
        setMsg('Alasan keterlambatan gagal dimuat. Buka kembali laporan untuk mencoba lagi.');
        return;
      }
      setCategories(data.labels);
      setDraft({rows, key: crypto.randomUUID()});
    } finally { setBusy(false); }
  }
  const [picked, setPicked] = useState<Item[]>([]);
  const [draft, setDraft] = useState<{ rows: Item[]; key: string }>();
  const [history, setHistory] = useState(false);
  const tasks = useTasks(db, date, query, history, access.scope);
  useEffect(() => {
    let active = true;
    db.rpc('sapa_open_condition', { p_store: access.scope }).then(
      ({ data, error }) => {
        if (active) {
          if (error) setMsg('Kondisi gagal dimuat.');
          else {
            setCondition(data ?? blank);
            setReady(true);
          }
        }
      },
    );
    return () => {
      active = false;
    };
  }, [db, access.scope]);
  const visible = tasks.rows;
  const blocked =
    busy ||
    !ready ||
    (access.require_condition && !condition.version && !history);
  const asTask = (r: Item): Task => ({
    id: String(r.id),
    shipment: r.shipment,
    store: r.store,
    date: r.day,
    version: r.version ?? 0,
    missing: !r.visible,
    carry: r.carry,
    sla: String(r.sla),
    report: r.payload
      ? ({ ...r.payload, firstAt: r.first_at } as Report)
      : undefined,
    revisions: [],
  });
  return (
    <>
      <div className="intro">
        <h1>Pelaporan toko</h1>
        <p className="intro-date">
          {access.scope} · {access.today} WIB
        </p>
      </div>
      <section>
        <h2>Kondisi toko hari ini</h2>
        <p>
          {condition.version
            ? 'Tersimpan · versi ' + condition.version
            : 'Belum diisi'}
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const data = new FormData(e.currentTarget);
            try {
              const { data: v, error } = await db.rpc(
                'sapa_open_save_condition',
                {
                  p_store: access.scope,
                  p_version: condition.version,
                  p_officer: condition.officer,
                  p_staff: condition.staff,
                  p_motor: condition.motor,
                  p_broken: condition.broken,
                  p_note: condition.note,
                  p_zero: data.has('zero'),
                },
              );
              if (error)
                setMsg(
                  'Gagal menyimpan kondisi. Muat ulang bila versi berubah.',
                );
              else {
                setCondition({ ...condition, version: v });
                setMsg('Kondisi tersimpan.');
              }
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy || !ready}>
            <label>
              Pejabat bertugas
              <input
                required
                minLength={2}
                maxLength={100}
                value={condition.officer}
                onChange={(e) =>
                  setCondition({ ...condition, officer: e.target.value })
                }
              />
            </label>
            <label>
              Jumlah personil
              <input
                type="number"
                required
                min={0}
                max={200}
                value={condition.staff}
                onChange={(e) =>
                  setCondition({ ...condition, staff: Number(e.target.value) })
                }
              />
            </label>
            {condition.staff === 0 && (
              <label>
                <input required name="zero" type="checkbox" />
                Konfirmasi tidak ada personil
              </label>
            )}
            <label>
              Kondisi motor
              <select
                required
                value={condition.motor}
                onChange={(e) =>
                  setCondition({ ...condition, motor: e.target.value })
                }
              >
                <option value="">Pilih kondisi</option>
                {['Baik', 'Rusak', 'Tidak tersedia'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            {condition.motor === 'Rusak' && (
              <label>
                Jumlah rusak
                <input
                  type="number"
                  min={0}
                  value={condition.broken ?? ''}
                  onChange={(e) =>
                    setCondition({
                      ...condition,
                      broken: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </label>
            )}
            <label>
              Keterangan
              <textarea
                maxLength={500}
                value={condition.note}
                onChange={(e) =>
                  setCondition({ ...condition, note: e.target.value })
                }
              />
            </label>
            <button className="primary">Simpan kondisi</button>
          </fieldset>
        </form>
      </section>
      {msg && !draft && (
        <p className="notice" role="status">
          {msg}
        </p>
      )}
      <section>
        <h2>Tugas toko</h2>
        <label>
          Tanggal
          <select
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPicked([]);
              tasks.setAfter(0);
            }}
          >
            <option>{access.today}</option>
            <option>{yesterday(access.today)}</option>
          </select>
        </label>
        <label>
          Cari shipment
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPicked([]);
              tasks.setAfter(0);
            }}
          />
        </label>
        <div className="actions">
          <button
            aria-pressed={!history}
            onClick={() => {
              setHistory(false);
              tasks.setAfter(0);
              setPicked([]);
            }}
          >
            Belum lapor
          </button>
          <button
            aria-pressed={history}
            onClick={() => {
              setHistory(true);
              tasks.setAfter(0);
              setPicked([]);
            }}
          >
            Riwayat
          </button>
        </div>
        {tasks.error ? (
          <p role="alert">Data gagal dimuat.</p>
        ) : tasks.loading ? (
          <p>Memuat…</p>
        ) : !visible.length ? (
          <p>Tidak ada tugas pada halaman ini.</p>
        ) : (
          visible.map((row) => (
            <article key={row.id}>
              <h3>{row.shipment}</h3>
              <p>
                {row.name} · {row.status}
                {row.carry ? ' · Pesanan dari hari sebelumnya' : ''} ·{' '}
                {row.visible
                  ? 'Terlihat'
                  : 'Tidak terlihat di snapshot terbaru'}
              </p>
              {row.payload && (
                <p>
                  {row.payload.position} · {row.payload.category}
                </p>
              )}
              {!history && (
                <label>
                  <input
                    type="checkbox"
                    disabled={blocked}
                    checked={picked.some((p) => p.id === row.id)}
                    onChange={(e) =>
                      setPicked(
                        e.target.checked
                          ? [...picked, row]
                          : picked.filter((p) => p.id !== row.id),
                      )
                    }
                  />
                  Pilih pesanan
                </label>
              )}
              <button
                disabled={blocked}
                onClick={() => {
                  setMsg('');
                  void openReport([row]);
                }}
              >
                {history ? 'Edit laporan' : 'Isi alasan keterlambatan'}
              </button>
            </article>
          ))
        )}
        <div className="actions">
          <button
            disabled={!tasks.after}
            onClick={() => {
              tasks.setAfter(0);
              setPicked([]);
            }}
          >
            Halaman pertama
          </button>
          <button
            disabled={!tasks.more}
            onClick={() => {
              tasks.setAfter(tasks.rows.at(-1)!.id);
              setPicked([]);
            }}
          >
            Berikutnya
          </button>
          {!!picked.length && (
            <button
              className="primary"
              disabled={blocked}
              onClick={() => {
                setMsg('');
                void openReport(picked);
              }}
            >
              Laporkan {picked.length} pilihan
            </button>
          )}
        </div>
      </section>
      {draft && (
        <ReportForm
          categories={categories}
          tasks={draft.rows.map(asTask)}
          busy={busy}
          offline={false}
          now={access.now}
          error={msg}
          onClose={() => {
            setDraft(undefined);
            setMsg('');
          }}
          onSave={async (input, reason) => {
            setBusy(true);
            try {
              const { error } = await db.rpc('sapa_open_report', {
                p_store: access.scope,
                p_tasks: draft.rows.map((r) => ({
                  id: r.id,
                  version: r.version ?? 0,
                })),
                p_payload: input,
                p_key: draft.key,
                p_reason: reason,
              });
              if (error) {
                setMsg(
                  error.message.includes('Inactive delay reason') ? 'Pilihan alasan telah berubah. Tutup lalu buka kembali laporan.' : 'Gagal menyimpan. Periksa kondisi, batas waktu, atau versi laporan.',
                );
                return;
              }
              setMsg(draft.rows.length + ' laporan tersimpan.');
              setDraft(undefined);
              setPicked([]);
              tasks.refresh();
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
    </>
  );
}
export default function Page() {
  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <div className="brand">
            <Image
              src="/brand/alfamart.png"
              alt="Alfamart"
              width={330}
              height={106}
              unoptimized
              className="brand-logo"
            />
            <div className="brand-title">
              <strong>FormSAPA</strong>
              <small>Digital Store Support</small>
            </div>
          </div>
        </div>
      </header>
      <main>
        <PublicPortal store>
          {(db, access) => (
            <Portal key={access.scope + access.today} db={db} access={access} />
          )}
        </PublicPortal>
      </main>
    </>
  );
}
