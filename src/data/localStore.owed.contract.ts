import { beforeEach, describe, expect, it } from 'vitest';
import type { Attachment } from '@/models.ts';
import type { LocalStore } from './LocalStore.ts';
import type { Live } from './live.ts';
import { attachment, link, note, syncAll, tag } from './localStore.sync.contract.ts';

function firstValue<T>(live: Live<T>): Promise<T> {
  return new Promise((resolve) => {
    const unsubscribe = live.subscribe((value) => {
      queueMicrotask(() => unsubscribe());
      resolve(value);
    });
  });
}

type Case = {
  after: string;
  arrange: (store: LocalStore, id: string) => Promise<unknown>;
  owed: boolean;
};

/** A Note with an Attachment the server has just been told about, bytes not yet moved. */
async function withPushedAttachment(store: LocalStore, row: Attachment) {
  await store.attachments.add(row);
  await syncAll(store, 2);
}

const CASES: Case[] = [
  { after: 'a Note the server has accepted', arrange: async () => {}, owed: false },
  {
    after: 'an edit since',
    arrange: (store, id) => store.notes.update(id, () => ({ header: 'edited' })),
    owed: true,
  },
  {
    after: "another Note's edit",
    arrange: async (store) => {
      const other = note();
      await store.notes.add(other);
      await syncAll(store, 2);
      await store.notes.update(other.id, () => ({ header: 'edited' }));
    },
    owed: false,
  },
  {
    after: 'a label linked since',
    arrange: async (store, id) => {
      const t = tag();
      await store.tags.add(t);
      await syncAll(store, 2);
      await store.tags.link(link(id, t.id));
    },
    owed: true,
  },
  {
    after: 'a label removed since',
    arrange: async (store, id) => {
      const t = tag();
      await store.tags.add(t);
      await store.tags.link(link(id, t.id));
      await syncAll(store, 2);
      await store.tags.unlink(id, t.id);
    },
    owed: true,
  },
  {
    after: 'an Attachment whose bytes have not gone up',
    arrange: (store, id) => withPushedAttachment(store, attachment(id)),
    owed: true,
  },
  {
    after: 'an Attachment whose bytes are on the server',
    arrange: async (store, id) => {
      const row = attachment(id);
      await withPushedAttachment(store, row);
      await store.sync.onServer(row.id, row.thumbnailId!);
      await store.sync.onServer(row.id, row.id);
    },
    owed: false,
  },
  {
    after: 'an Attachment refused as too large',
    arrange: async (store, id) => {
      const row = attachment(id);
      await withPushedAttachment(store, row);
      await store.sync.tooLarge(row.id);
    },
    owed: false,
  },
  {
    after: 'an Attachment known only by its metadata',
    arrange: (store, id) => {
      const { blob: _, thumbnail: __, thumbnailId: ___, ...meta } = attachment(id);
      return withPushedAttachment(store, meta);
    },
    owed: false,
  },
];

/**
 * `notes.owed`: whether the server is still owed anything of one Note (ADR 0029). Run from
 * `describeLocalStoreContract`.
 */
export function describeNoteOwedContract(makeStore: () => Promise<LocalStore>) {
  describe('LocalStore notes.owed contract', () => {
    let store: LocalStore;
    let id: string;
    beforeEach(async () => {
      store = await makeStore();
      const n = note();
      id = n.id;
      await store.notes.add(n);
      await syncAll(store);
    });

    it.each(CASES)('after $after, owed is $owed', async ({ arrange, owed }) => {
      await arrange(store, id);
      expect(await firstValue(store.notes.owed(id))).toBe(owed);
    });

    it('is false for a Note it does not hold', async () => {
      expect(await firstValue(store.notes.owed(crypto.randomUUID()))).toBe(false);
    });

    it('follows the Note live, from owed to accepted and back', async () => {
      const fresh = note();
      const values: boolean[] = [];
      const unsubscribe = store.notes.owed(fresh.id).subscribe((value) => values.push(value));
      const settled = async (expected: boolean) => {
        const deadline = Date.now() + 2000;
        while (values.at(-1) !== expected) {
          if (Date.now() > deadline) throw new Error(`owed never became ${expected}`);
          await new Promise((resolve) => setTimeout(resolve, 5));
        }
      };

      await store.notes.add(fresh);
      await settled(true);
      await syncAll(store, 2);
      await settled(false);
      await store.notes.update(fresh.id, () => ({ header: 'edited' }));
      await settled(true);
      unsubscribe();
    });
  });
}
