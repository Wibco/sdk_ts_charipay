import type { components } from '../generated/api.js';
import type { RequestOptions } from '../http.js';
import type { CapturedPayment } from '../types/gaps.js';
import { BaseResource } from './base.js';

export type CapturePaymentParams = components['schemas']['CapturePaymentRequest'];
export type VoidPaymentParams = components['schemas']['VoidPaymentRequest'];

/**
 * Deferred capture: settle or release a payment that was only authorized.
 *
 * An account in `captureMode: 'MANUAL'` (see `chari.account.get()`) holds
 * each card payment as AUTHORIZED until you capture it, for up to
 * `captureWindowHours`; after that `deadlineAction` decides. Identify the
 * payment by `operationId` or by your own `externalId`.
 *
 * Both calls are idempotent on the reference in the body
 * (`captureReference` / `voidReference`), or on the `Idempotency-Key` header
 * when the body carries none — the SDK always sends one, so a retried call
 * returns the same payment with `replayed: true` instead of acting twice.
 */
export class PaymentsResource extends BaseResource {
  /** Debits the full authorized amount. There is no partial capture. */
  capture(params: CapturePaymentParams, options?: RequestOptions): Promise<CapturedPayment> {
    return this.http.request<CapturedPayment>({
      method: 'POST', path: '/v1/payments/capture', body: params, autoIdempotency: true, options,
    });
  }

  /** Releases the authorization in full, without any fee. */
  void(params: VoidPaymentParams, options?: RequestOptions): Promise<CapturedPayment> {
    return this.http.request<CapturedPayment>({
      method: 'POST', path: '/v1/payments/void', body: params, autoIdempotency: true, options,
    });
  }
}
