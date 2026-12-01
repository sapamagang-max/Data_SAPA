import {
  archivedCategory, validateCondition, validateReport, yesterday,
  type Condition, type ExpectedTask, type ReportInput, type Task,
} from '../../src/domain/reporting.ts';

export const stores = [
  { id: 'T-DEMO-01', name: 'MELATI', branch: 'Cabang Demo Barat', type: 'DS' },
  { id: 'T-DEMO-02', name: 'MELATI', branch: 'Cabang Demo Timur', type: 'REG' },
  { id: 'T-DEMO-03', name: 'ANGGREK', branch: 'Cabang Demo Utara', type: 'REG' },
];
const startTime = '2026-12-01T10:00:00+07:00';

export interface StoreRepository {
  readonly today: string;
  listTasks(store: string, date: string): Task[];
  getCondition(store: string): Condition | undefined;
  saveCondition(store: string, input: Condition): void;
  submit(store: string, items: ExpectedTask[], input: ReportInput, key: string, revisionReason?: string): void;
}

export class MockRepository implements StoreRepository {
  now = startTime;
  mandatory = true;
  offline = false;
  fail = false;
  sla45 = true;
  denied = false;
  snapshotTime = '10:00';
  tasks: Task[] = [];
  conditions: Record<string, Condition[]> = {};
  private retries = new Map<string, string>();

  constructor() { this.reset(); }

  get today() { return this.now.slice(0, 10); }

  reset() {
    this.now = startTime;
    this.snapshotTime = '10:00';
    this.tasks = [];
    this.conditions = {};
    this.retries.clear();
    this.offline = false;
    this.fail = false;
    this.mandatory = true;
    this.sla45 = true;
    this.denied = false;
    for (let index = 1; index <= 5; index++) this.add(index);
    this.add(1, yesterday(this.today));
    this.tasks.push({
      ...this.tasks[1], id: 'reg-1', store: 'T-DEMO-02', shipment: 'SHP-DEMO-REG-001', revisions: [], version: 1,
      report: {
        position: 'Packing', category: archivedCategory, reason: '', note: 'Fixture demo.',
        firstAt: this.now, updatedAt: this.now, group: 'DEMO-HISTORY', conditionVersion: 0, revisionReason: '',
      },
    });
  }

  private add(index: number, date = this.today) {
    const id = `${date}-${index}`;
    if (this.tasks.some(task => task.id === id)) return;
    this.tasks.push({
      id, shipment: `SHP-DEMO-${String(index).padStart(3, '0')}`, store: 'T-DEMO-01',
      date, version: 0, missing: false, carry: index === 1 && date === this.today,
      sla: index === 1 ? '>12 jam' : index % 2 ? '>45 menit' : '>1 jam', revisions: [],
    });
  }

  refresh() {
    this.check();
    this.add(6);
    if (this.sla45) this.add(7);
    this.snapshotTime = '11:00';
    const tasks = this.tasks.filter(task => task.store === 'T-DEMO-01' && task.date === this.today);
    tasks.forEach((task, index) => { task.missing = index < 2; });
  }

  private check() {
    if (this.denied) throw Error('Akses toko tidak tersedia dalam simulasi.');
    if (this.offline) throw Error('Koneksi terputus. Draft dipertahankan.');
    if (this.fail) {
      this.fail = false;
      throw Error('Simulasi gagal. Coba lagi. Draft belum dihapus.');
    }
  }

  listTasks(store: string, date: string) {
    if (this.denied || ![this.today, yesterday(this.today)].includes(date)) return [];
    return structuredClone(this.tasks.filter(task => task.store === store && task.date === date));
  }

  getCondition(store: string) {
    if (this.denied) return undefined;
    const condition = this.conditions[store + this.today]?.at(-1);
    return condition && { ...condition };
  }

  saveCondition(store: string, condition: Condition) {
    this.check();
    if (!stores.some(item => item.id === store)) throw Error('Toko tidak terdaftar.');
    validateCondition(condition);
    const key = store + this.today;
    const history = this.conditions[key] ?? [];
    if (condition.version !== history.length) throw Error('Kondisi sudah berubah. Pilih ulang toko sebelum memperbarui.');
    this.conditions[key] = [...history, {
      ...condition, officer: condition.officer.trim(), version: history.length + 1,
      broken: condition.motor === 'Rusak' ? condition.broken : null,
    }];
  }

  submit(store: string, items: ExpectedTask[], input: ReportInput, key: string, revisionReason = '') {
    this.check();
    const fingerprint = JSON.stringify({ store, items, input, revisionReason });
    if (this.retries.has(key)) {
      if (this.retries.get(key) !== fingerprint) throw Error('Isi laporan sudah berubah sejak pengiriman sebelumnya.');
      return;
    }
    if (!items.length || items.length > 50 || new Set(items.map(item => item.id)).size !== items.length) throw Error('Pilih 1–50 tugas unik.');
    const selected = items.map(item => {
      const task = this.tasks.find(candidate => candidate.id === item.id);
      if (!task || task.store !== store || task.version !== item.version) throw Error('Data berubah atau di luar toko. Tutup formulir dan muat ulang pilihan.');
      if (![this.today, yesterday(this.today)].includes(task.date)) throw Error('Di luar jendela edit.');
      if (task.report && !revisionReason.trim()) throw Error('Isi alasan perubahan.');
      return task;
    });

    if (new Set(selected.map(task => task.date)).size !== 1) throw Error('Tanggal batch harus sama.');
    if (selected.length > 1 && selected.some(task => task.report)) throw Error('Revisi harus dilakukan per tugas.');
    if (this.now.slice(11, 16) >= '21:00' && selected.some(task => !task.report && task.date === this.today)) throw Error('Cutoff 21.00 WIB. Pelaporan hari ini ditutup.');
    const conditionVersion = this.getCondition(store)?.version ?? 0;
    if (this.mandatory && !conditionVersion && selected.some(task => !task.report)) throw Error('Simpan kondisi toko hari ini terlebih dahulu.');
    selected.forEach(task => validateReport(input, this.now, task.report?.category));

    // Validate the whole batch before changing any task.
    selected.forEach(task => {
      if (task.report) task.revisions.push({ ...task.report });
      task.report = {
        position: input.position, category: input.category, note: input.note,
        reason: input.position === 'Pengajuan pembatalan' ? input.reason : '',
        arrival: input.arrival, slaClaim: input.slaClaim,
        firstAt: task.report?.firstAt ?? this.now, updatedAt: this.now, group: task.report?.group ?? key,
        conditionVersion: task.report?.conditionVersion ?? conditionVersion, revisionReason: revisionReason.trim(),
      };
      task.version++;
    });
    this.retries.set(key, fingerprint);
  }
}
