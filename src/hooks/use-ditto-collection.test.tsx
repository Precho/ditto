import { act, renderHook } from '@testing-library/react-native';

import { DittoProvider, useDittoContext } from '@/context/ditto-context';
import type { UseDittoCollectionOptions } from '@/hooks/use-ditto-collection';
import { useDittoCollection } from '@/hooks/use-ditto-collection';
import { mockDittoInstance } from '@/test-utils/ditto-mock';
import type { DittoCollectionName, Todo } from '@/types/ditto';

const renderConnectedCollection = async <T extends { _id: string }>(
  collection: DittoCollectionName,
  options?: UseDittoCollectionOptions<T>
) => {
  const rendered = await renderHook(
    () => {
      const context = useDittoContext();
      const query = useDittoCollection<T>(collection, options);
      return { context, query };
    },
    { wrapper: DittoProvider }
  );

  await act(async () => {
    await rendered.result.current.context.connect();
  });

  return rendered;
};

const fakeTodo: Todo = {
  _id: '1',
  title: 'Buy milk',
  completed: false,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('useDittoCollection', () => {
  it('does not subscribe before Ditto is connected', async () => {
    const { result } = await renderHook(
      () => useDittoCollection<Todo>('todos', { orderBy: 'createdAt DESC' }),
      { wrapper: DittoProvider }
    );

    expect(result.current.items).toEqual([]);
    expect(mockDittoInstance.sync.registerSubscription).not.toHaveBeenCalled();
    expect(mockDittoInstance.store.registerObserver).not.toHaveBeenCalled();
  });

  it('subscribes with the built query once connected', async () => {
    await renderConnectedCollection<Todo>('todos', {
      orderBy: 'createdAt DESC',
    });

    expect(mockDittoInstance.sync.registerSubscription).toHaveBeenCalledWith(
      'SELECT * FROM todos',
      undefined
    );
    expect(mockDittoInstance.sync.start).toHaveBeenCalled();
    expect(mockDittoInstance.store.registerObserver).toHaveBeenCalledWith(
      'SELECT * FROM todos ORDER BY createdAt DESC',
      expect.any(Function),
      undefined
    );
  });

  it('builds a parameterized WHERE clause from filter, skipping undefined keys', async () => {
    await renderConnectedCollection<Todo>('todos', {
      filter: { completed: false, title: undefined },
    });

    expect(mockDittoInstance.store.registerObserver).toHaveBeenCalledWith(
      'SELECT * FROM todos WHERE completed = :completed',
      expect.any(Function),
      { completed: false }
    );
  });

  it('builds a multi-key ORDER BY clause preserving insertion order', async () => {
    await renderConnectedCollection<Todo>('todos', {
      orderBy: { completed: 'asc', createdAt: 'desc' },
    });

    expect(mockDittoInstance.store.registerObserver).toHaveBeenCalledWith(
      'SELECT * FROM todos ORDER BY completed ASC, createdAt DESC',
      expect.any(Function),
      undefined
    );
  });

  it('still supports raw where/args for advanced queries', async () => {
    await renderConnectedCollection<Todo>('todos', {
      where: 'title = :title',
      args: { title: 'Buy milk' },
    });

    expect(mockDittoInstance.store.registerObserver).toHaveBeenCalledWith(
      'SELECT * FROM todos WHERE title = :title',
      expect.any(Function),
      { title: 'Buy milk' }
    );
  });

  it('throws when filter is combined with where/args', async () => {
    await expect(
      renderHook(
        () =>
          useDittoCollection<Todo>('todos', {
            filter: { completed: false },
            where: 'ownerId = :ownerId',
          }),
        { wrapper: DittoProvider }
      )
    ).rejects.toThrow(
      'useDittoCollection: pass either `filter` or `where`/`args`, not both.'
    );
  });

  it('updates items when the observer fires', async () => {
    const { result } = await renderConnectedCollection<Todo>('todos', {
      orderBy: 'createdAt DESC',
    });

    const observerCallback = (
      mockDittoInstance.store.registerObserver as jest.Mock
    ).mock.calls[0][1];

    await act(() => {
      observerCallback({ items: [{ value: fakeTodo }] });
    });

    expect(result.current.query.items).toEqual([fakeTodo]);
    expect(result.current.query.error).toBeNull();
  });

  it('sets an error when subscribing throws', async () => {
    (
      mockDittoInstance.sync.registerSubscription as jest.Mock
    ).mockImplementationOnce(() => {
      throw new Error('bad query');
    });

    const { result } = await renderConnectedCollection<Todo>('todos', {
      orderBy: 'createdAt DESC',
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.query.error).toBe('bad query');
  });

  it('cancels the subscription and observer on unmount', async () => {
    const { result, unmount } = await renderConnectedCollection<Todo>('todos', {
      orderBy: 'createdAt DESC',
    });

    // Read the result so this test still exercises a connected hook, even
    // though the assertions below only care about the cancel() calls.
    expect(result.current.query.items).toEqual([]);

    const subscriptionMock = (
      mockDittoInstance.sync.registerSubscription as jest.Mock
    ).mock.results[0].value;
    const observerMock = (mockDittoInstance.store.registerObserver as jest.Mock)
      .mock.results[0].value;

    await act(async () => {
      await unmount();
    });

    expect(subscriptionMock.cancel).toHaveBeenCalledTimes(1);
    expect(observerMock.cancel).toHaveBeenCalledTimes(1);
  });

  it('insertOne inserts and returns the new document id', async () => {
    const { result } = await renderConnectedCollection<Todo>('todos', {
      orderBy: 'createdAt DESC',
    });

    let id = '';
    await act(async () => {
      id = await result.current.query.insertOne({
        title: 'New todo',
        completed: false,
        createdAt: '2026-01-01T00:00:00.000Z',
      });
    });

    expect(mockDittoInstance.store.execute).toHaveBeenCalledWith(
      'INSERT INTO todos DOCUMENTS (:newDoc)',
      {
        newDoc: {
          title: 'New todo',
          completed: false,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      }
    );
    expect(id).toBe('mock-id');
  });

  it('insertOne throws when Ditto is not connected yet', async () => {
    const { result } = await renderHook(
      () => useDittoCollection<Todo>('todos', { orderBy: 'createdAt DESC' }),
      { wrapper: DittoProvider }
    );

    await expect(
      result.current.insertOne({
        title: 'x',
        completed: false,
        createdAt: '2026-01-01T00:00:00.000Z',
      })
    ).rejects.toThrow(
      'Cannot insert into "todos": Ditto is not connected yet.'
    );
  });
});
