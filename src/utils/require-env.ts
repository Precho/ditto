export const requireEnv = (name: string, value: string | undefined): string => {
  if (!value) {
    throw new Error(
      `Missing required environment variable "${name}". Copy .env.example to .env, fill in your Ditto credentials, and restart the dev server.`
    );
  }

  return value;
};
