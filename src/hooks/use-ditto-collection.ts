import { useEffect, useState } from 'react';

import type {
  DQLQueryArguments,
  StoreObserver,
  SyncSubscription,
} from '@dittolive/ditto';

import { useDittoContext } from '@/context/ditto-context';
import type { DittoCollectionName } from '@/types/ditto';

export type DittoFilterValue = string | number | boolean | null;

/** Equality filter over T's own primitive fields — `foo` is a type error unless `foo: DittoFilterValue` is a key of T. */
export type DittoFilter<T> = {
  [K in keyof T as T[K] extends DittoFilterValue ? K : never]?: T[K];
};

export type DittoOrderDirection = 'asc' | 'desc';
export type DittoOrderBy = Record<string, DittoOrderDirection>;

export type UseDittoCollectionOptions<T> = {
  /** Raw DQL WHERE fragment for advanced queries, e.g. 'ownerId = :ownerId'. Developer-controlled literal only — never build this from raw user input. Mutually exclusive with `filter`. */
  where?: string;
  /** Values bound to :placeholders referenced in `where`. Ignored when `filter` is set — `filter` derives its own args. */
  args?: DQLQueryArguments;
  /** Simple equality filter for the common case, e.g. `{ ownerId, completed: false }` — generates a parameterized `WHERE`/`args` pair automatically. Keys with an `undefined` value are skipped. Only supports flat equality (no nesting, arrays, OR, or comparison operators) — fall back to `where`/`args` for anything more advanced. */
  filter?: DittoFilter<T>;
  /** `'createdAt DESC'` raw fragment, or a typed map like `{ completed: 'asc', createdAt: 'desc' }` (multiple keys preserve insertion order). */
  orderBy?: string | DittoOrderBy;
};

export type UseDittoCollectionResult<T> = {
  items: T[];
  error: string | null;
  insertOne: (doc: Omit<T, '_id'>) => Promise<string>;
};

const buildWhereClause = (
  filter: Record<string, DittoFilterValue | undefined>
): { where?: string; args?: DQLQueryArguments } => {
  const entries = Object.entries(filter).filter(
    (entry): entry is [string, DittoFilterValue] => entry[1] !== undefined
  );

  if (entries.length === 0) return {};

  return {
    where: entries.map(([key]) => `${key} = :${key}`).join(' AND '),
    args: Object.fromEntries(entries),
  };
};

const buildOrderByClause = (orderBy: DittoOrderBy): string =>
  Object.entries(orderBy)
    .map(([key, direction]) => `${key} ${direction.toUpperCase()}`)
    .join(', ');

// Converts the ergonomic `filter`/object-`orderBy` options into the raw
// `where`/`args`/`orderBy` shape, so buildSelectQuery never needs to know
// which form the caller used.
const normalizeOptions = <T>(
  options: UseDittoCollectionOptions<T>
): { where?: string; args?: DQLQueryArguments; orderBy?: string } => {
  const { where, args, filter, orderBy } = options;

  if (filter && (where !== undefined || args !== undefined)) {
    throw new Error(
      'useDittoCollection: pass either `filter` or `where`/`args`, not both.'
    );
  }

  const fromFilter = filter
    ? buildWhereClause(filter as Record<string, DittoFilterValue | undefined>)
    : undefined;

  return {
    where: fromFilter ? fromFilter.where : where,
    args: fromFilter ? fromFilter.args : args,
    orderBy:
      typeof orderBy === 'string'
        ? orderBy
        : orderBy && buildOrderByClause(orderBy),
  };
};

const buildSelectQuery = (
  collection: DittoCollectionName,
  where?: string,
  orderBy?: string
): string => {
  let query = `SELECT * FROM ${collection}`;
  if (where) query += ` WHERE ${where}`;
  if (orderBy) query += ` ORDER BY ${orderBy}`;
  return query;
};

/**
 * Subscribes to a Ditto collection with real-time sync and exposes an insert helper.
 * Requires a <DittoProvider> ancestor and its connect() to have completed —
 * until then `items` stays empty (there is no auto-connect).
 */
export const useDittoCollection = <T extends { _id: string }>(
  collection: DittoCollectionName,
  options: UseDittoCollectionOptions<T> = {}
): UseDittoCollectionResult<T> => {
  const { ditto } = useDittoContext();

  const normalized = normalizeOptions(options);
  const query = buildSelectQuery(
    collection,
    normalized.where,
    normalized.orderBy
  );
  // Sync subscriptions only determine which documents replicate to this peer —
  // ORDER BY/LIMIT are meaningless there and rejected by the SDK ("Unsupported
  // feature: Limit or Order by"). Only `query` above orders results locally.
  const subscriptionQuery = buildSelectQuery(collection, normalized.where);
  const { args } = normalized;

  const [items, setItems] = useState<T[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ditto) return;

    let subscription: SyncSubscription | null = null;
    let observer: StoreObserver | null = null;

    try {
      subscription = ditto.sync.registerSubscription(subscriptionQuery, args);
      ditto.sync.start();

      observer = ditto.store.registerObserver<T>(
        query,
        (result) => {
          setItems(result.items.map((item) => item.value));
          setError(null);
        },
        args
      );
    } catch (e) {
      console.error(`Ditto subscribe error for "${collection}":`, e);
      const message = e instanceof Error ? e.message : String(e);
      // Registration errors are thrown synchronously, but setState must happen
      // from a callback rather than the effect body itself (react-hooks/set-state-in-effect).
      queueMicrotask(() => setError(message));
    }

    return () => {
      observer?.cancel();
      subscription?.cancel();
    };
  }, [ditto, collection, query, subscriptionQuery, args]);

  const insertOne = async (doc: Omit<T, '_id'>): Promise<string> => {
    if (!ditto) {
      throw new Error(
        `Cannot insert into "${collection}": Ditto is not connected yet.`
      );
    }

    const result = await ditto.store.execute(
      `INSERT INTO ${collection} DOCUMENTS (:newDoc)`,
      {
        newDoc: doc as DQLQueryArguments[string],
      }
    );
    return String(result.mutatedDocumentIDsV2()[0]);
  };

  return { items, error, insertOne };
};
