import { mockDittoInstance } from '@/test-utils/ditto-mock';

export class DittoConfig {
  constructor(
    public appId: string,
    public options: unknown
  ) {}
}

export class Authenticator {
  static get DEVELOPMENT_PROVIDER() {
    return 'development';
  }
}

export class Ditto {
  static open = jest.fn(async () => mockDittoInstance);
}
