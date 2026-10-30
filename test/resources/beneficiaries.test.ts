import { describe, expect, it, vi } from 'vitest';
import { ChariPay } from '../../src/index.js';

const ben = { id: 'b_1', beneficiaryType: 'RIB', firstName: 'Mohamed', lastName: 'El Amrani', isFavorite: false };

function client(body: unknown = { success: true, status: 200, data: ben }) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchMock = vi.fn(async (url: string | URL, init: RequestInit = {}) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  });
  const chari = new ChariPay({ apiKey: 'chari_sk_test_EXAMPLE', fetch: fetchMock as unknown as typeof fetch });
  return { chari, calls };
}

describe('beneficiaries', () => {
  it('POST /v1/beneficiaries unwraps the { success, data } envelope', async () => {
    const { chari, calls } = client();
    const created = await chari.beneficiaries.create({
      beneficiaryType: 'RIB', firstName: 'Mohamed', lastName: 'El Amrani', rib: '007780000123456789012345',
    });

    expect(calls[0]!.url).toContain('/v1/beneficiaries');
    expect(calls[0]!.init.method).toBe('POST');
    expect((calls[0]!.init.headers as Record<string, string>)['Idempotency-Key']).toBeTruthy();
    expect(created).toEqual(ben);
  });

  it('GET /v1/beneficiaries returns a bare array, filtered by type', async () => {
    const { chari, calls } = client({ success: true, data: [ben, { ...ben, id: 'b_2' }] });
    const all = await chari.beneficiaries.list({ type: 'RIB' });

    expect(calls[0]!.url).toContain('/v1/beneficiaries?type=RIB');
    expect(all.map((b) => b.id)).toEqual(['b_1', 'b_2']);
  });

  it('list tolerates an envelope without data, and a bare array', async () => {
    const empty = client({ success: true, data: null });
    expect(await empty.chari.beneficiaries.list()).toEqual([]);
    const bare = client([ben]);
    expect(await bare.chari.beneficiaries.list()).toEqual([ben]);
  });

  it('GET /v1/beneficiaries/favorites', async () => {
    const { chari, calls } = client({ success: true, data: [ben] });
    const favorites = await chari.beneficiaries.favorites();
    expect(calls[0]!.url).toContain('/v1/beneficiaries/favorites');
    expect(favorites).toHaveLength(1);
  });

  it('retrieve, update (PUT), toggleFavorite (PATCH) and del address the beneficiary by id', async () => {
    const { chari, calls } = client();
    await chari.beneficiaries.retrieve('b_1');
    await chari.beneficiaries.update('b_1', { alias: 'Mon ami' });
    await chari.beneficiaries.toggleFavorite('b_1');
    await chari.beneficiaries.del('b_1');

    expect(calls[0]!.url).toContain('/v1/beneficiaries/b_1');
    expect(calls[0]!.init.method).toBe('GET');
    expect(calls[1]!.init.method).toBe('PUT');
    expect(JSON.parse(calls[1]!.init.body as string)).toEqual({ alias: 'Mon ami' });
    expect(calls[2]!.url).toContain('/v1/beneficiaries/b_1/favorite');
    expect(calls[2]!.init.method).toBe('PATCH');
    expect(calls[3]!.init.method).toBe('DELETE');
  });
});
