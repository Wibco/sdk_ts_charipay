import { describe, expect, it, vi } from 'vitest';
import { ChariPay } from '../../src/index.js';

function client(body: unknown = {}) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchMock = vi.fn(async (url: string | URL, init: RequestInit = {}) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  });
  const chari = new ChariPay({ apiKey: 'chari_sk_test_EXAMPLE', fetch: fetchMock as unknown as typeof fetch });
  return { chari, calls };
}

describe('bankTransfers', () => {
  it('POST /v1/bank-transfers sends the body and an Idempotency-Key', async () => {
    const { chari, calls } = client({ transferReference: 'mt_1', status: 'PENDING', replayed: false });
    const transfer = await chari.bankTransfers.create({
      amount: 3500, beneficiaryId: 'b_1', reason: 'Invoice 42', metadata: { invoiceId: '42' },
    });

    expect(calls[0]!.url).toContain('/v1/bank-transfers');
    expect(calls[0]!.init.method).toBe('POST');
    expect((calls[0]!.init.headers as Record<string, string>)['Idempotency-Key']).toBeTruthy();
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({
      amount: 3500, beneficiaryId: 'b_1', reason: 'Invoice 42', metadata: { invoiceId: '42' },
    });
    expect(transfer.transferReference).toBe('mt_1');
  });

  it('GET /v1/bank-transfers is a page with filters', async () => {
    const { chari, calls } = client({ content: [{ transferReference: 'mt_1' }], totalPages: 1, number: 0 });
    const page = await chari.bankTransfers.list({ status: 'PENDING_APPROVAL', origin: 'API', size: 10 });

    expect(calls[0]!.url).toContain('/v1/bank-transfers?');
    expect(calls[0]!.url).toContain('status=PENDING_APPROVAL');
    expect(calls[0]!.url).toContain('origin=API');
    expect(calls[0]!.url).toContain('size=10');
    expect(page.content).toHaveLength(1);
  });

  it('retrieve and cancel address the transfer by reference', async () => {
    const { chari, calls } = client({ transferReference: 'mt_1' });
    await chari.bankTransfers.retrieve('mt_1');
    await chari.bankTransfers.cancel('mt_1');

    expect(calls[0]!.url).toContain('/v1/bank-transfers/mt_1');
    expect(calls[0]!.init.method).toBe('GET');
    expect(calls[1]!.url).toContain('/v1/bank-transfers/mt_1/cancel');
    expect(calls[1]!.init.method).toBe('POST');
  });

  it('GET /v1/bank-transfers/quote passes the amount and destination as query', async () => {
    const { chari, calls } = client({ amount: 3500, feeAmount: 10, totalAmount: 3510, currency: 'MAD' });
    const quote = await chari.bankTransfers.quote({ amount: 3500, beneficiaryId: 'b_1' });

    expect(calls[0]!.url).toContain('/v1/bank-transfers/quote?');
    expect(calls[0]!.url).toContain('amount=3500');
    expect(calls[0]!.url).toContain('beneficiaryId=b_1');
    expect(quote.totalAmount).toBe(3510);
  });

  it('GET /v1/bank-transfers/limits', async () => {
    const { chari, calls } = client({ enabled: true, maxAmountPerPayout: 50000, allowDirectRib: false });
    const limits = await chari.bankTransfers.limits();
    expect(calls[0]!.url).toContain('/v1/bank-transfers/limits');
    expect(limits.allowDirectRib).toBe(false);
  });
});
