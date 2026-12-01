const MAX_ATTEMPTS = 4;
const RETRY_DELAY_MS = 250;

export class SttCertificateError extends Error {
  constructor(cause: unknown) {
    super('Не удалось проверить сертификат сервиса распознавания речи', { cause });
    this.name = 'SttCertificateError';
  }
}

function isCertificateSignatureFailure(error: unknown): boolean {
  if (!(error instanceof Error) || !error.cause || typeof error.cause !== 'object') {
    return false;
  }
  return 'code' in error.cause && error.cause.code === 'CERT_SIGNATURE_FAILURE';
}

// A TLS handshake failure occurs before the audio is sent; other failures must
// not be retried because the provider may already have processed the request.
export async function fetchStt(url: string, options: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(url, options);
    } catch (error) {
      if (!isCertificateSignatureFailure(error)) throw error;
      if (attempt >= MAX_ATTEMPTS) throw new SttCertificateError(error);
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
}
