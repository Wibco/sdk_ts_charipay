import { describe, it, expect, expectTypeOf } from 'vitest';
import type { CheckoutSession } from '../src/index.js';

describe('CheckoutSession', () => {
  it('models the hosted page URL the API returns', () => {
    const session: CheckoutSession = { sessionId: 's_1', checkoutUrl: 'https://pay.test/s_1' };
    expectTypeOf(session.checkoutUrl).toEqualTypeOf<string | undefined>();
    expect(session.checkoutUrl).toBe('https://pay.test/s_1');
  });
});
