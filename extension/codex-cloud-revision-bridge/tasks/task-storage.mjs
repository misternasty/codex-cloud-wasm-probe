export const WATCH_STORAGE_KEY = "codexTaskWatchRecords";

export class TaskStorage {
  constructor({ chromeApi = globalThis.chrome } = {}) {
    this.chrome = chromeApi;
  }

  async listRecords() {
    const stored = await this.chrome.storage.local.get(WATCH_STORAGE_KEY);
    const records = stored?.[WATCH_STORAGE_KEY];
    return Array.isArray(records) ? records : [];
  }

  async saveRecords(records) {
    await this.chrome.storage.local.set({ [WATCH_STORAGE_KEY]: records });
  }

  async upsertRecord(record) {
    const records = await this.listRecords();
    const index = records.findIndex((candidate) => candidate.watchId === record.watchId);
    if (index >= 0) {
      records[index] = record;
    } else {
      records.push(record);
    }
    await this.saveRecords(records);
    return record;
  }

  async getRecord(watchId) {
    const records = await this.listRecords();
    return records.find((record) => record.watchId === watchId) ?? null;
  }

  async cancelRecord(watchId) {
    const record = await this.getRecord(watchId);
    if (!record) return null;
    const updated = {
      ...record,
      status: "cancelled",
      terminalAt: new Date().toISOString(),
      nextPollAfter: null
    };
    await this.upsertRecord(updated);
    return updated;
  }
}
