import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { Authenticator, Ditto, DittoConfig } from '@dittolive/ditto';
import type { LoginResult } from '@dittolive/ditto';

import { requireEnv } from '@/utils/require-env';

export type DittoStatus = 'idle' | 'connecting' | 'connected' | 'error';

type DittoContextValue = {
  ditto: Ditto | null;
  status: DittoStatus;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
};

const DittoContext = createContext<DittoContextValue | null>(null);

// Resolved once at module load, so a missing/misconfigured .env fails
// immediately on app startup rather than only when connect() is tapped.
const env = {
  appId: requireEnv(
    'EXPO_PUBLIC_DITTO_APP_ID',
    process.env.EXPO_PUBLIC_DITTO_APP_ID
  ),
  authUrl: requireEnv(
    'EXPO_PUBLIC_DITTO_AUTH_URL',
    process.env.EXPO_PUBLIC_DITTO_AUTH_URL
  ),
  token: requireEnv(
    'EXPO_PUBLIC_DITTO_PLAYGROUND_TOKEN',
    process.env.EXPO_PUBLIC_DITTO_PLAYGROUND_TOKEN
  ),
};

const loginWithToken = (ditto: Ditto, token: string): Promise<LoginResult> =>
  ditto.auth.login(token, Authenticator.DEVELOPMENT_PROVIDER);

const openDittoInstance = async (): Promise<Ditto> => {
  const config = new DittoConfig(env.appId, {
    mode: 'server',
    url: env.authUrl,
  });
  const ditto = await Ditto.open(config);

  await ditto.auth.setExpirationHandler(async (instance, expiresIn) => {
    console.log('Ditto token expires in:', expiresIn);

    if (!instance.auth.loginSupported) return;

    const result = await loginWithToken(instance, env.token);

    if (result.error) {
      console.error('Ditto token refresh failed:', result.error);
    }
  });

  const login = await loginWithToken(ditto, env.token);

  if (login.error) {
    throw login.error;
  }

  return ditto;
};

export const DittoProvider = ({ children }: { children: ReactNode }) => {
  const [ditto, setDitto] = useState<Ditto | null>(null);
  const [status, setStatus] = useState<DittoStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  // Live source of truth for "is there a connection right now" — reads via
  // this ref (not the `ditto` state closure) stay correct even when connect/
  // disconnect race with renders or with unmount.
  const dittoRef = useRef<Ditto | null>(null);
  const inFlightRef = useRef<Promise<Ditto> | null>(null);

  const disconnect = async () => {
    const instance = dittoRef.current;
    if (!instance) return;

    dittoRef.current = null;
    setDitto(null);
    setStatus('idle');
    setError(null);

    await instance
      .close()
      .catch((e) => console.error('Error closing Ditto:', e));
  };

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, []);

  const connect = async () => {
    if (dittoRef.current || inFlightRef.current) return;

    setStatus('connecting');
    setError(null);

    const attempt = openDittoInstance();
    inFlightRef.current = attempt;

    // No `finally` here — a try/finally currently defeats React Compiler's
    // memoization for this component, so `inFlightRef` is reset on both paths instead.
    try {
      const instance = await attempt;
      dittoRef.current = instance;
      setDitto(instance);
      setStatus('connected');
      inFlightRef.current = null;
    } catch (e) {
      console.error('Ditto init error:', e);
      setStatus('error');
      setError(e instanceof Error ? e.message : String(e));
      inFlightRef.current = null;
    }
  };

  const value: DittoContextValue = {
    ditto,
    status,
    error,
    connect,
    disconnect,
  };

  return (
    <DittoContext.Provider value={value}>{children}</DittoContext.Provider>
  );
};

export const useDittoContext = (): DittoContextValue => {
  const value = useContext(DittoContext);

  if (!value) {
    throw new Error('useDittoContext must be used within a <DittoProvider>.');
  }

  return value;
};
