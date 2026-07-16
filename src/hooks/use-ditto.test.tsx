import { act, renderHook } from '@testing-library/react-native';

import { DittoProvider, useDittoContext } from '@/context/ditto-context';
import { useTodos } from '@/hooks/use-ditto';
import { mockDittoInstance } from '@/test-utils/ditto-mock';

describe('useTodos', () => {
  it('subscribes to the todos collection ordered by createdAt DESC', async () => {
    const { result } = await renderHook(
      () => {
        const context = useDittoContext();
        const todos = useTodos();
        return { context, todos };
      },
      { wrapper: DittoProvider }
    );

    await act(async () => {
      await result.current.context.connect();
    });

    expect(mockDittoInstance.sync.registerSubscription).toHaveBeenCalledWith(
      'SELECT * FROM todos',
      undefined
    );
    expect(mockDittoInstance.store.registerObserver).toHaveBeenCalledWith(
      'SELECT * FROM todos ORDER BY createdAt DESC',
      expect.any(Function),
      undefined
    );
    expect(result.current.todos.items).toEqual([]);
  });
});
