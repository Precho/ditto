import { Ditto } from '@dittolive/ditto';
import { act, renderHook } from '@testing-library/react-native';

import { DittoProvider, useDittoContext } from '@/context/ditto-context';
import { mockDittoInstance } from '@/test-utils/ditto-mock';

const renderDittoContext = () =>
  renderHook(() => useDittoContext(), { wrapper: DittoProvider });

describe('useDittoContext', () => {
  it('throws when used outside a DittoProvider', async () => {
    await expect(renderHook(() => useDittoContext())).rejects.toThrow(
      'useDittoContext must be used within a <DittoProvider>.'
    );
  });

  it('starts idle and disconnected', async () => {
    const { result } = await renderDittoContext();

    expect(result.current.status).toBe('idle');
    expect(result.current.ditto).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it('connects successfully', async () => {
    const { result } = await renderDittoContext();

    await act(async () => {
      await result.current.connect();
    });

    expect(result.current.status).toBe('connected');
    expect(result.current.ditto).toBe(mockDittoInstance);
    expect(result.current.error).toBeNull();
    expect(Ditto.open).toHaveBeenCalledTimes(1);
    expect(mockDittoInstance.auth.login).toHaveBeenCalledWith(
      'test-playground-token',
      'development'
    );
  });

  it('surfaces a login failure as an error status', async () => {
    (mockDittoInstance.auth.login as jest.Mock).mockResolvedValueOnce({
      clientInfo: null,
      error: new Error('bad token'),
    });

    const { result } = await renderDittoContext();

    await act(async () => {
      await result.current.connect();
    });

    expect(result.current.status).toBe('error');
    expect(result.current.error).toBe('bad token');
    expect(result.current.ditto).toBeNull();
  });

  it('surfaces a Ditto.open() failure as an error status', async () => {
    (Ditto.open as jest.Mock).mockRejectedValueOnce(
      new Error('native init failed')
    );

    const { result } = await renderDittoContext();

    await act(async () => {
      await result.current.connect();
    });

    expect(result.current.status).toBe('error');
    expect(result.current.error).toBe('native init failed');
  });

  it('dedupes concurrent connect() calls', async () => {
    const { result } = await renderDittoContext();

    await act(async () => {
      await Promise.all([result.current.connect(), result.current.connect()]);
    });

    expect(Ditto.open).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('connected');
  });

  it('is a no-op to connect() again once already connected', async () => {
    const { result } = await renderDittoContext();

    await act(async () => {
      await result.current.connect();
    });
    await act(async () => {
      await result.current.connect();
    });

    expect(Ditto.open).toHaveBeenCalledTimes(1);
  });

  it('disconnect() closes the instance and resets state', async () => {
    const { result } = await renderDittoContext();

    await act(async () => {
      await result.current.connect();
    });
    await act(async () => {
      await result.current.disconnect();
    });

    expect(mockDittoInstance.close).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('idle');
    expect(result.current.ditto).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it('disconnect() is a no-op when not connected', async () => {
    const { result } = await renderDittoContext();

    await act(async () => {
      await result.current.disconnect();
    });

    expect(mockDittoInstance.close).not.toHaveBeenCalled();
  });

  it('closes the instance on unmount', async () => {
    const { result, unmount } = await renderDittoContext();

    await act(async () => {
      await result.current.connect();
    });

    await act(async () => {
      await unmount();
    });

    expect(mockDittoInstance.close).toHaveBeenCalledTimes(1);
  });
});
