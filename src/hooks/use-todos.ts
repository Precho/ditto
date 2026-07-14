import { useEffect, useRef, useState } from 'react';
import type { StoreObserver, SyncSubscription } from '@dittolive/ditto';

import { connectDitto } from '@/lib/ditto';

export type Todo = {
  _id: string;
  title: string;
  completed: boolean;
  createdAt: string;
};

const TODOS_QUERY = 'SELECT * FROM todos';

export function useTodos() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const subscriptionRef = useRef<SyncSubscription | null>(null);
  const observerRef = useRef<StoreObserver | null>(null);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      observerRef.current?.cancel();
      subscriptionRef.current?.cancel();
    };
  }, []);

  const connect = async () => {
    try {
      const ditto = await connectDitto();
      if (!isMountedRef.current) return;

      subscriptionRef.current = ditto.sync.registerSubscription(TODOS_QUERY);
      ditto.sync.start();

      observerRef.current = ditto.store.registerObserver<Todo>(
        TODOS_QUERY,
        (response) => {
          if (!isMountedRef.current) return;

          setTodos(response.items.map((item) => item.value));
        }
      );

      setConnected(true);
    } catch (e) {
      console.error('Ditto init error:', e);
      if (isMountedRef.current) {
        setError(e instanceof Error ? e.message : String(e));
      }
    }
  };

  return { todos, connected, error, connect };
}
