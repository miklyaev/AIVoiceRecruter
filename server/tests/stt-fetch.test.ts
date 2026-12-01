import { afterEach, describe, expect, it, vi } from 'vitest';
import { audioTranscriptions } from '../src/services/routerai';
import { SttCertificateError } from '../src/services/stt-fetch';

function certificateError() {
  return new TypeError('fetch failed', {
    cause: Object.assign(new Error('certificate signature failure'), { code: 'CERT_SIGNATURE_FAILURE' }),
  });
}

describe('STT TLS retry', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('retries a failed TLS handshake with the original audio', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(certificateError())
      .mockResolvedValueOnce(new Response(JSON.stringify({ text: 'ответ' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = audioTranscriptions(
      { apiKey: 'test', baseUrl: 'https://example.test' },
      'test-model',
      Buffer.from('audio'),
      'audio/webm'
    );
    await vi.runAllTimersAsync();

    expect(await result).toBe('ответ');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const firstBody = fetchMock.mock.calls[0][1].body as FormData;
    const secondBody = fetchMock.mock.calls[1][1].body as FormData;
    expect(secondBody).toBe(firstBody);
    expect(await (secondBody.get('file') as Blob).text()).toBe('audio');
  });

  it('reports persistent certificate failures after four attempts', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockRejectedValue(certificateError());
    vi.stubGlobal('fetch', fetchMock);

    const result = audioTranscriptions(
      { apiKey: 'test', baseUrl: 'https://example.test' },
      'test-model',
      Buffer.from('audio'),
      'audio/webm'
    );
    const assertion = expect(result).rejects.toBeInstanceOf(SttCertificateError);
    await vi.runAllTimersAsync();
    await assertion;
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('does not retry other network errors or HTTP errors', async () => {
    const failure = new TypeError('fetch failed', { cause: { code: 'ECONNRESET' } });
    const fetchMock = vi.fn().mockRejectedValueOnce(failure)
      .mockResolvedValueOnce(new Response('unavailable', { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    const config = { apiKey: 'test', baseUrl: 'https://example.test' };

    await expect(audioTranscriptions(config, 'test-model', Buffer.from('audio'), 'audio/webm'))
      .rejects.toBe(failure);
    await expect(audioTranscriptions(config, 'test-model', Buffer.from('audio'), 'audio/webm'))
      .rejects.toThrow('RouterAI STT error 503');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
