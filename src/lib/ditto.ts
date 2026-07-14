import { Authenticator, Ditto, DittoConfig } from '@dittolive/ditto';

let dittoPromise: Promise<Ditto> | null = null;

async function openDitto(): Promise<Ditto> {
  const config = new DittoConfig(process.env.EXPO_PUBLIC_DITTO_APP_ID!, {
    mode: 'server',
    url: process.env.EXPO_PUBLIC_DITTO_AUTH_URL!,
  });

  const ditto = await Ditto.open(config);
  const token = process.env.EXPO_PUBLIC_DITTO_PLAYGROUND_TOKEN!;

  await ditto.auth.setExpirationHandler(async (instance, expiresIn) => {
    console.log('Ditto token expires in:', expiresIn);

    if (!instance.auth.loginSupported) return;

    const result = await instance.auth.login(
      token,
      Authenticator.DEVELOPMENT_PROVIDER
    );

    if (result.error) {
      console.error('Ditto token refresh failed:', result.error);
    }
  });

  const login = await ditto.auth.login(token, Authenticator.DEVELOPMENT_PROVIDER);

  if (login.error) {
    throw login.error;
  }

  return ditto;
}

/**
 * Opens and logs in to the shared Ditto instance, reusing the same
 * connection (and in-flight connection attempt) across callers.
 */
export function connectDitto(): Promise<Ditto> {
  if (!dittoPromise) {
    dittoPromise = openDitto().catch((error) => {
      dittoPromise = null;
      throw error;
    });
  }

  return dittoPromise;
}
