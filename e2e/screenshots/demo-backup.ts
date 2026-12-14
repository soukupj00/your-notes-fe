import { strToU8, type Zippable, zipSync } from 'fflate';
import { gardenPlanScene } from './fixtures/garden-plan';

/**
 * The demo wall as a Backup .zip, in the layout `src/lib/backup.ts` reads, so the screenshots are
 * seeded through the app's own Import. Built here rather than committed, so the Notes stay readable.
 */

const LAKE_PHOTO = { width: 800, height: 520 };

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const at = (day: number) => `2026-12-0${day}T09:00:00.000Z`;

const TAG = { home: id(101), travel: id(102), shopping: id(103) };
const NOTE = {
  bookClub: id(1),
  library: id(2),
  soup: id(3),
  birthday: id(4),
  garden: id(5),
  lake: id(6),
  groceries: id(7),
};
const ATTACHMENT = { lake: id(201), garden: id(202) };

const task = (text: string, checked = false) =>
  `<li data-checked="${checked}" data-type="taskItem"><label><input type="checkbox"${checked ? ' checked="checked"' : ''}><span></span></label><div><p>${text}</p></div></li>`;
const list = (tag: 'ul' | 'ol', items: string[]) =>
  `<${tag}>${items.map((item) => `<li><p>${item}</p></li>`).join('')}</${tag}>`;

/** Later `updatedAt` sits higher on the wall, which sorts by last change. */
const notes = [
  {
    id: NOTE.bookClub,
    header: 'Book club',
    body: '<p>Thursday the 24th at Jana’s, 7 pm. Finish The Remains of the Day and bring two questions for the group.</p>',
    color: 'purple',
    pinnedAt: at(1),
  },
  {
    id: NOTE.library,
    header: 'Library',
    body: '<p>Return the library books by Friday. The renewal limit is reached on two of them.</p>',
    color: 'blue',
    remindAt: '2026-12-11T17:00',
    repeat: 'weekly',
  },
  {
    id: NOTE.soup,
    header: 'Lentil soup',
    body: list('ol', [
      'Fry an onion and garlic',
      'Add red lentils and stock',
      'Simmer for 20 minutes',
      'Blend half, add lemon',
    ]),
    color: 'orange',
  },
  {
    id: NOTE.birthday,
    header: 'Birthday ideas for Dad',
    body: list('ul', [
      'Abbey Road on vinyl',
      'Pottery class for two',
      'Good hiking socks, size 44',
    ]),
    color: 'yellow',
  },
  {
    id: NOTE.garden,
    header: 'Garden plan',
    body: `<excalidraw-drawing data-attachment-id="${ATTACHMENT.garden}"></excalidraw-drawing><p>Build the two raised beds before the first frost.</p>`,
  },
  {
    id: NOTE.lake,
    header: 'Lake weekend',
    body: `<img data-attachment-id="${ATTACHMENT.lake}"><p>Sunset from the jetty on Saturday. Book the same cabin for next September and ask for the one with the rowing boat.</p>`,
  },
  {
    id: NOTE.groceries,
    header: 'Groceries',
    body: `<ul data-type="taskList">${[
      task('Cherry tomatoes'),
      task('Sourdough loaf', true),
      task('Fresh basil'),
      task('Oat milk', true),
      task('Free-range eggs', true),
      task('Coffee beans', true),
    ].join('')}</ul>`,
    color: 'green',
  },
].map((note, index, all) => ({
  state: 'active',
  createdAt: at(1),
  updatedAt: at(all.length - index + 1),
  ...note,
}));

const tags = [
  { id: TAG.home, name: 'Home', color: 'orange' },
  { id: TAG.travel, name: 'Travel', color: 'teal' },
  { id: TAG.shopping, name: 'Shopping', color: 'green' },
].map((tag) => ({ ...tag, createdAt: at(1), updatedAt: at(1) }));

const noteTags = [
  [NOTE.garden, TAG.home],
  [NOTE.lake, TAG.travel],
  [NOTE.groceries, TAG.shopping],
].map(([noteId, tagId]) => ({ noteId, tagId, createdAt: at(1), updatedAt: at(1) }));

/** `lakePhoto` is a PNG of `fixtures/lake.svg`; the caller rasterises it, as Node has no renderer. */
export function demoBackup(lakePhoto: Buffer): Buffer {
  const scene = strToU8(JSON.stringify(gardenPlanScene));
  const attachments = [
    {
      id: ATTACHMENT.lake,
      noteId: NOTE.lake,
      kind: 'image',
      mime: 'image/png',
      name: 'lake-weekend.png',
      size: lakePhoto.byteLength,
      ...LAKE_PHOTO,
    },
    {
      id: ATTACHMENT.garden,
      noteId: NOTE.garden,
      kind: 'excalidraw',
      mime: 'application/json',
      name: 'drawing.excalidraw.json',
      size: scene.byteLength,
    },
  ].map((row) => ({
    ...row,
    hasBlob: true,
    hasThumbnail: false,
    createdAt: at(1),
    updatedAt: at(1),
  }));

  const manifest = { version: 1, exportedAt: at(8), notes, tags, noteTags, attachments };
  const files: Zippable = {
    'manifest.json': strToU8(JSON.stringify(manifest)),
    [`attachments/${ATTACHMENT.lake}`]: new Uint8Array(lakePhoto),
    [`attachments/${ATTACHMENT.garden}`]: scene,
  };
  return Buffer.from(zipSync(files));
}

export { LAKE_PHOTO };
