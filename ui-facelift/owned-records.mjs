import { createDriveClient } from "./memory.mjs";

export const newRecordId = () => crypto.randomUUID();
export const isRecordId = value => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);

export function createOwnedRecords(folderId, token, namespace, validate, fetchRequest) {
  if (!/^[a-z0-9-]+$/.test(namespace)) throw Error("Invalid record namespace.");
  const drive = createDriveClient(folderId, token, fetchRequest);
  const reserved = new Map();
  const name = id => namespace + "-" + id + ".json";
  const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

  async function filePage(id, cursor, limit) {
    const query = new URLSearchParams({
      q: "'" + folderId + "' in parents and trashed = false and appProperties has { key='aidaCollection' and value='" + namespace + "' }" +
        (id ? " and name = '" + name(id) + "'" : ""),
      fields: "files(id,name,parents,appProperties),nextPageToken,incompleteSearch", pageSize: String(limit)
    });
    if (cursor) query.set("pageToken", cursor);
    const page = await drive.list(query);
    if (page.incompleteSearch || !Array.isArray(page.files) || (cursor && page.nextPageToken === cursor))
      throw Error("Drive listing was incomplete.");
    const found = page.files.map(file => {
      const recordId = file.appProperties?.recordId;
      if (!isRecordId(recordId) || file.appProperties.aidaCollection !== namespace || file.name !== name(recordId) ||
          !file.parents?.includes(folderId) || (id && recordId !== id)) throw Error("Unexpected Drive record.");
      return { ...file, recordId };
    });
    unique(found);
    return { found, next: page.nextPageToken ?? null };
  }
  function unique(found) {
    if (new Set(found.map(file => file.recordId)).size !== found.length) throw Error("Duplicate Drive records. Changes stopped.");
  }
  async function files(id) {
    await drive.verifyFolder();
    const found = [];
    const cursors = new Set();
    let cursor = null;
    do {
      const page = await filePage(id, cursor, 100);
      if (cursors.has(page.next)) throw Error("Drive listing was incomplete.");
      found.push(...page.found);
      cursor = page.next;
      if (cursor) cursors.add(cursor);
    } while (cursor);
    unique(found);
    return found;
  }

  function checked(record, expectedId) {
    if (!isRecordId(record?.id) || record.id !== expectedId || !validate(record)) throw Error("Invalid saved collection record.");
    return record;
  }
  return {
    async readPage(cursor = null) {
      await drive.verifyFolder();
      const { found, next } = await filePage(null, cursor, 20);
      const records = await Promise.all(found.map(async file => checked(await drive.readJson(file.id), file.recordId)));
      return { records, next };
    },
    // A caller can select record IDs before any content is downloaded.
    async listSelected(selectIds) {
      const entries = await files();
      const selected = await selectIds(entries.map(file => file.recordId));
      return Promise.all(entries.filter(file => selected.has(file.recordId))
        .map(async file => checked(await drive.readJson(file.id), file.recordId)));
    },
    async list() {
      return Promise.all((await files()).map(async file => checked(await drive.readJson(file.id), file.recordId)));
    },
    async save(record, previous = null) {
      checked(record, record?.id);
      const [file] = await files(record.id);
      let fileId = file?.id;
      if (file) {
        const current = await drive.readVersioned(fileId);
        checked(current.record, record.id);
        if (!same(record, current.record)) {
          if (!previous || !same(previous, current.record)) throw Error("This item changed in Drive. Reload it before editing.");
          await drive.replaceVersioned(fileId, record, current.etag);
        }
      } else {
        if (previous) throw Error("This item could not be found. Reload the collection.");
        fileId = reserved.get(record.id) ?? await drive.generateId();
        reserved.set(record.id, fileId);
        await drive.uploadJson(fileId, name(record.id), { aidaCollection: namespace, recordId: record.id }, record);
      }
      const saved = checked(await drive.readJson(fileId), record.id);
      if (!same(saved, record) || (await files(record.id))[0]?.id !== fileId) throw Error("Drive could not verify this save. Retry or reload.");
      reserved.delete(record.id);
      return saved;
    }
  };
}
