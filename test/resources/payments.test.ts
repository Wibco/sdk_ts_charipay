import { describe, expect, it, vi } from 'vitest';
import { ChariPay } from '../../src/index.js';

function client(body: unknown = {}, status = 200) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchMock = vi.fn(async (url: string | URL, init: RequestInit = {}) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  });
  const chari = new ChariPay({ apiKey: 'chari_sk_test_EXAMPLE', fetch: fetchMock as unknown as typeof fetch });
  return { chari, calls };
}

describe('payments (deferred capture)', () => {
  it('POST /v1/payments/capture sends the body and an Idempotency-Key', async () => {
    const { chari, calls } = client({ operationId: 884213, status: 'SUCCESS', replayed: false });
    const payment = await chari.payments.capture({ operationId: 884213, captureReference: 'cap-1' });

    expect(calls[0]!.url).toContain('/v1/payments/capture');
    expect(calls[0]!.init.method).toBe('POST');
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({ operationId: 884213, captureReference: 'cap-1' });
    expect((calls[0]!.init.headers as Record<string, string>)['Idempotency-Key']).toBeTruthy();
    expect(payment.status).toBe('SUCCESS');
    expect(payment.replayed).toBe(false);
  });

  it('honours a caller-supplied idempotency key', async () => {
    const { chari, calls } = client();
    await chari.payments.capture({ externalId: 'resa-90412' }, { idempotencyKey: 'cap-resa-90412' });
    expect((calls[0]!.init.headers as Record<string, string>)['Idempotency-Key']).toBe('cap-resa-90412');
  });

  it('POST /v1/payments/void releases by externalId', async () => {
    const { chari, calls } = client({ externalId: 'resa-90412', status: 'VOIDED' });
    const payment = await chari.payments.void({ externalId: 'resa-90412', voidReference: 'void-1' });

    expect(calls[0]!.url).toContain('/v1/payments/void');
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({ externalId: 'resa-90412', voidReference: 'void-1' });
    expect(payment.status).toBe('VOIDED');
  });

  it('treats a 202 (gateway still pending) as success', async () => {
    const { chari } = client({ operationId: 1, status: 'PENDING' }, 202);
    const payment = await chari.payments.capture({ operationId: 1 });
    expect(payment.status).toBe('PENDING');
  });
});
