import { isRecordId } from "../owned-records.mjs";
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const id = value => typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(value);
export const plays = Object.freeze([Object.freeze({ id: 'doorway-demo', title: 'Doorway demonstration' })]);
export const validPlayId = value => plays.some(play => play.id === value) ||
  (typeof value === 'string' && value.startsWith('game-') && isRecordId(value.slice(5)));
const orientationFor = playId => playId === plays[0].id ? 'Demonstration play continuity visit.' : 'Theater game continuity visit.';
export function validEntry(value) {
  return Boolean(exact(value, ['schema', 'operation', 'playId', 'resumeRef']) &&
    value.schema === 'theater-entry@1' && value.operation === 'open' && value.resumeRef === null &&
    (value.playId === null || validPlayId(value.playId)));
}
export function validReceipt(value) {
  return Boolean(exact(value, ['schema', 'source', 'playId', 'visitId', 'orientation', 'resumeRef']) &&
    value.schema === 'theater-visit-receipt@1' && value.source === 'rpg@1' &&
    validPlayId(value.playId) && id(value.visitId) &&
    value.orientation === orientationFor(value.playId) &&
    (value.resumeRef === null || typeof value.resumeRef === 'string' && value.resumeRef.startsWith('theater:' + value.playId + ':') && /^[1-9][0-9]{0,5}$/.test(value.resumeRef.split(':').at(-1)) && value.resumeRef.split(':').length === 3));
}
export function finishVisit(entry, visitId, resumeRef = null) {
  if (!validEntry(entry) || entry.playId === null) throw new Error('Select a valid Theater game.');
  const receipt = { schema: 'theater-visit-receipt@1', source: 'rpg@1', playId: entry.playId,
    visitId, orientation: orientationFor(entry.playId), resumeRef };
  if (!validReceipt(receipt)) throw new Error('Invalid Theater receipt.');
  return receipt;
}
