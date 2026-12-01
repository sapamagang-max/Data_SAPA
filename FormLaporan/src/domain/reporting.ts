export const positions = [
  'Belum diproses', 'Packing', 'Siap kirim', 'Dalam pengiriman',
  'Sudah diterima pelanggan', 'Pengajuan pembatalan', 'Pengajuan penundaan', 'Tidak diketahui',
] as const;
export const categories = ['Operasional toko', 'Kendala pengiriman', 'Lainnya'];
export const archivedCategory = 'Kendala perangkat lama';
export const cancellationReasons = ['Stok kosong', 'Permintaan pembatalan', 'Kendala operasional'];
export const slaClaims = ['Sebelum batas', 'Setelah batas', 'Tidak diketahui'];

export type ReportInput = {
  position: string;
  category: string;
  reason: string;
  note: string;
  arrival?: string;
  slaClaim?: string;
};
export type Report = ReportInput & {
  firstAt: string;
  updatedAt: string;
  group: string;
  conditionVersion: number;
  revisionReason: string;
};
export type Task = {
  id: string;
  shipment: string;
  store: string;
  date: string;
  version: number;
  missing: boolean;
  carry: boolean;
  sla: string;
  report?: Report;
  revisions: Report[];
};
export type Condition = {
  officer: string;
  staff: number;
  motor: string;
  broken: number | null;
  note: string;
  zeroConfirmed: boolean;
  version: number;
};
export type ExpectedTask = Pick<Task, 'id' | 'version'>;

export function validateCondition(condition: Condition) {
  const nameLength = condition.officer.trim().length;
  if (nameLength < 2 || nameLength > 100) throw Error('Nama pejabat harus 2–100 karakter. Gunakan nama dummy.');
  if (!Number.isInteger(condition.staff) || condition.staff < 0 || condition.staff > 200) throw Error('Jumlah personil harus berupa bilangan bulat 0–200.');
  if (condition.staff === 0 && !condition.zeroConfirmed) throw Error('Konfirmasi jika tidak ada personil.');
  if (!['Baik', 'Rusak', 'Tidak tersedia'].includes(condition.motor)) throw Error('Pilih kondisi motor.');
  if (condition.motor === 'Rusak' && condition.broken !== null && (!Number.isInteger(condition.broken) || condition.broken < 0)) throw Error('Jumlah motor rusak harus berupa bilangan bulat positif atau nol.');
  if (condition.note.length > 500) throw Error('Keterangan maksimal 500 karakter.');
}

export function validateReport(input: ReportInput, now: string, previousCategory?: string) {
  if (!positions.some(position => position === input.position)) throw Error('Pilih posisi pesanan.');
  if (!categories.includes(input.category) && input.category !== previousCategory) throw Error('Pilih kategori aktif.');
  if (input.position === 'Pengajuan pembatalan' && !cancellationReasons.includes(input.reason)) throw Error('Pilih alasan pembatalan.');
  if (input.arrival) {
    const arrivalTime = Date.parse(input.arrival + '+07:00');
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input.arrival) || !Number.isFinite(arrivalTime) || arrivalTime > Date.parse(now)) {
      throw Error('Waktu sampai harus valid dan tidak boleh melebihi jam simulasi.');
    }
  }
  if ((input.arrival || input.slaClaim) && input.position !== 'Sudah diterima pelanggan') throw Error('Klaim sampai hanya berlaku untuk pesanan diterima.');
  if (input.slaClaim && !slaClaims.includes(input.slaClaim)) throw Error('Klaim SLA tidak valid.');
  if (input.note.length > 1000 || (input.category === 'Lainnya' && !input.note.trim())) throw Error('Lainnya wajib keterangan dengan panjang maksimal 1.000 karakter.');
}

export function yesterday(date: string) {
  return new Date(Date.parse(date + 'T00:00:00Z') - 86_400_000).toISOString().slice(0, 10);
}
