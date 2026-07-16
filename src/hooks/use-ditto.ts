import { useDittoCollection } from '@/hooks/use-ditto-collection';
import type { Todo } from '@/types/ditto';

export const useTodos = () => {
  return useDittoCollection<Todo>('todos', { orderBy: 'createdAt DESC' });
};
