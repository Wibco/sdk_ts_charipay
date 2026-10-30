import { describe, expect, it, vi } from 'vitest';
import { ChariPay } from '../src/index.js';

function client() {
  const calls: string[] = [];
  const fetchMock = vi.fn(async (url: string | URL, _init?: RequestInit) => {
    calls.push(String(url));
    return new Response(
      JSON.stringify({
        id: 'x', companyId: 'ENT-1', name: 'Atlas', currency: 'MAD', status: 'ACTIVE', liveEnabled: true, livemode: false,
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  });
  const chari = new ChariPay({
    accessToken: 'chari_at_test_T',
    baseUrl: 'https://api.test',
    fetch: fetchMock as unknown as typeof fetch,
  });
  return { chari, calls };
}

describe('resources reachable with an OAuth token', () => {
  it('manages webhook endpoints under /v1/webhook-endpoints', async () => {
    const { chari, calls } = client();
    await chari.webhookEndpoints.list({});
    await chari.webhookEndpoints.rotateSecret('wep_1');
    expect(calls[0]).toBe('https://api.test/v1/webhook-endpoints?page=0');
    expect(calls[1]).toBe('https://api.test/v1/webhook-endpoints/wep_1/rotate-secret');
  });

  it('describes the calling account', async () => {
    const { chari, calls } = client();
    const account = await chari.account.get();
    expect(calls[0]).toBe('https://api.test/v1/account');
    expect(account.companyId).toBe('ENT-1');
    expect(account.livemode).toBe(false);
  });
});
