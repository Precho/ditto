export const mockDittoInstance = {
  auth: {
    loginSupported: true,
    login: jest.fn(async () => ({ clientInfo: null, error: null })),
    setExpirationHandler: jest.fn(async () => undefined),
  },
  sync: {
    registerSubscription: jest.fn(() => ({ cancel: jest.fn() })),
    start: jest.fn(),
  },
  store: {
    registerObserver: jest.fn(() => ({ cancel: jest.fn() })),
    execute: jest.fn(async () => ({
      mutatedDocumentIDsV2: () => ['mock-id'],
    })),
  },
  close: jest.fn(async () => undefined),
};
