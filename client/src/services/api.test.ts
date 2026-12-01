import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendAnswer } from './api';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sendAnswer', () => {
  it('marks the API error as retryable only when the response explicitly allows retry', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ error: 'STT temporarily unavailable', retryable: true }),
      { status: 503, headers: { 'Content-Type': 'application/json' } },
    )));

    await expect(sendAnswer('interview-1', new Blob(['audio'])))
      .rejects.toMatchObject({ message: 'STT temporarily unavailable', retryable: true });
  });

  it('does not mark other API errors as retryable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ error: 'Answer already processed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    )));

    await expect(sendAnswer('interview-1', new Blob(['audio'])))
      .rejects.toMatchObject({ message: 'Answer already processed', retryable: false });
  });
});
