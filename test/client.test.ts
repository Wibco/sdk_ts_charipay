import { describe, expect, it, vi } from 'vitest';
import { ChariPay, PRODUCTION_BASE_URL, SANDBOX_BASE_URL, resolveBaseUrl } from '../src/index.js';

describe('ChariPay configuration', () => {
  it('accepts a bare API key', () => {
    const chari = new ChariPay('chari_sk_test_EXAMPLE');
    expect(chari.wallet).toBeDefined();
  });

  it('infers sandbox from a test key', () => {
    expect(resolveBaseUrl('chari_sk_test_EXAMPLE')).toBe(SANDBOX_BASE_URL);
  });

  it('infers production from a live key', () => {
    expect(resolveBaseUrl('chari_sk_live_EXAMPLE')).toBe(PRODUCTION_BASE_URL);
  });

  it('throws on an unrecognised key prefix, naming baseUrl', () => {
    expect(() => resolveBaseUrl('psp_EXAMPLE')).toThrow(/baseUrl/);
    expect(() => new ChariPay('psp_EXAMPLE')).toThrow(/baseUrl/);
  });

  it('constructs fine with an unrecognised key when baseUrl is given explicitly', async () => {
    const fetchMock = vi.fn(
      async (_input?: string | URL | Request, _init?: RequestInit) =>
        new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }),
    );
    const chari = new ChariPay({
      apiKey: 'psp_EXAMPLE',
      baseUrl: 'http://localhost:9999',
      fetch: fetchMock as unknown as typeof fetch,
    });

    expect(chari.config.baseUrl).toBe('http://localhost:9999');
    await chari.wallet.balance();
    expect(String(fetchMock.mock.calls[0]![0])).toBe('http://localhost:9999/v1/wallet');
  });

  it('lets an explicit baseUrl win', async () => {
    const fetchMock = vi.fn(
      async (_input?: string | URL | Request, _init?: RequestInit) =>
        new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }),
    );
    const chari = new ChariPay({
      apiKey: 'chari_sk_test_EXAMPLE',
      baseUrl: 'http://localhost:9999',
      fetch: fetchMock as unknown as typeof fetch,
    });

    await chari.wallet.balance();

    expect(String(fetchMock.mock.calls[0]![0])).toBe('http://localhost:9999/v1/wallet');
  });

  it('rejects a missing API key with an actionable message', () => {
    expect(() => new ChariPay({})).toThrow(/apiKey/);
  });

  it('defaults timeout and retries', () => {
    const chari = new ChariPay('chari_sk_test_EXAMPLE');
    expect(chari.config.timeout).toBe(30000);
    expect(chari.config.maxRetries).toBe(2);
  });
  it('infers the environment from an OAuth access token prefix', () => {
    expect(resolveBaseUrl('chari_at_test_EXAMPLE')).toBe(SANDBOX_BASE_URL);
    expect(resolveBaseUrl('chari_at_live_EXAMPLE')).toBe(PRODUCTION_BASE_URL);
  });

  it('accepts an access token instead of an API key', async () => {
    const fetchMock = vi.fn(
      async (_input?: string | URL | Request, _init?: RequestInit) =>
        new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }),
    );
    const chari = new ChariPay({
      accessToken: 'chari_at_test_EXAMPLE',
      fetch: fetchMock as unknown as typeof fetch,
    });
    await chari.wallet.balance();
    const headers = (fetchMock.mock.calls[0]![1] as RequestInit).headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer chari_at_test_EXAMPLE');
    expect(headers['X-CHARI-PAY-API-KEY']).toBeUndefined();
  });

  it('refuses both credentials at once, and neither', () => {
    expect(
      () => new ChariPay({ apiKey: 'chari_sk_test_A', accessToken: 'chari_at_test_B' }),
    ).toThrow(/one of/);
    expect(() => new ChariPay({} as never)).toThrow(/apiKey.*accessToken|accessToken.*apiKey/);
  });
});
