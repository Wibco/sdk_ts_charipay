/**
 * Response shapes `api-1.yaml` leaves undefined.
 *
 * Every type in this file is a best reading of the endpoint's documentation,
 * not a spec-derived contract. When Chari Pay publishes a schema, delete the
 * type here and use the generated one instead.
 */

import type { components } from '../generated/api.js';

/** `GET /checkout/payments/{reference}` — the spec defines this one. */
export type PublicPaymentStatus = components['schemas']['PublicPaymentStatusResponse'];

/**
 * `GET /v1/wallet`
 * @remarks Not defined in api-1.yaml; modelled from the endpoint description.
 * Verify against sandbox before 1.0.0.
 */
export interface WalletBalance {
  balance: number;
  currency?: string;
  availableBalance?: number;
  pendingBalance?: number;
  [key: string]: unknown;
}

/**
 * `GET /v1/wallet/account`
 * @remarks Not defined in api-1.yaml; modelled from the endpoint description.
 * Verify against sandbox before 1.0.0.
 */
export interface WalletAccount {
  rib?: string;
  iban?: string;
  bic?: string;
  accountHolder?: string;
  bankName?: string;
  [key: string]: unknown;
}

/**
 * `GET /v1/transactions` item.
 * @remarks Not defined in api-1.yaml; modelled from the endpoint description.
 * Verify against sandbox before 1.0.0.
 */
export interface Transaction {
  operationId?: string | number;
  reference?: string;
  amount?: number;
  currency?: string;
  status?: 'PENDING' | 'PENDING_3DS' | 'AUTHORIZED' | 'SUCCESS' | 'FAILED' | 'CANCELED' | 'VOIDED';
  type?: 'PAYMENT' | 'REFUND' | 'BILL_PAYMENT' | 'BANK_TRANSFER';
  method?: string;
  channel?: string;
  settlementId?: string;
  createdAt?: string;
  [key: string]: unknown;
}

/**
 * `GET /v1/transactions/{operationId}/timeline` entry.
 * @remarks Not defined in api-1.yaml; modelled from the endpoint description.
 * Verify against sandbox before 1.0.0.
 */
export interface TransactionTimelineEntry {
  at?: string;
  status?: string;
  message?: string;
  [key: string]: unknown;
}

/**
 * `GET /v1/products/{reference}/orders` item.
 * @remarks Not defined in api-1.yaml; modelled from the endpoint description.
 * Verify against sandbox before 1.0.0.
 */
export interface ProductOrder {
  reference?: string;
  productReference?: string;
  quantity?: number;
  amount?: number;
  status?: string;
  customerName?: string;
  createdAt?: string;
  [key: string]: unknown;
}

/**
 * `GET /v1/refunds` item and `POST /v1/refunds` result.
 * @remarks Not defined in api-1.yaml; modelled from the endpoint description.
 * Verify against sandbox before 1.0.0.
 */
export interface Refund {
  reference?: string;
  transactionReference?: string;
  amount?: number;
  currency?: string;
  status?: 'PENDING' | 'SUCCESS' | 'FAILED';
  reason?: string;
  createdAt?: string;
  [key: string]: unknown;
}

/**
 * `GET /v1/subscriptions/{reference}/charges` item.
 * @remarks Not defined in api-1.yaml; modelled from the endpoint description.
 * Verify against sandbox before 1.0.0.
 */
export interface SubscriptionCharge {
  reference?: string;
  periodStart?: string;
  periodEnd?: string;
  amount?: number;
  status?: string;
  paymentLinkReference?: string;
  [key: string]: unknown;
}

/**
 * `GET /v1/analytics/journeys/{type}/{id}/summary`.
 * @remarks Not defined in api-1.yaml; modelled from the endpoint description.
 * Verify against sandbox before 1.0.0.
 */
export interface JourneySummary {
  views?: number;
  starts?: number;
  completions?: number;
  conversionRate?: number;
  [key: string]: unknown;
}

/**
 * `GET /v1/analytics/journeys/{type}/{id}/events` item.
 * @remarks Not defined in api-1.yaml; modelled from the endpoint description.
 * Verify against sandbox before 1.0.0.
 */
export interface JourneyEvent {
  at?: string;
  step?: string;
  channel?: string;
  metadata?: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * Fields `POST /v1/payment-sessions` returns that `CheckoutSessionView` in
 * `api-1.yaml` omits. `checkoutUrl` is the hosted page the buyer is sent to;
 * the WooCommerce gateway has relied on it since 1.0.
 * @remarks Not defined in api-1.yaml. Verify against sandbox before 1.0.0.
 */
export interface CheckoutSessionExtras {
  checkoutUrl?: string;
}

/**
 * `GET /v1/account` — the merchant behind the calling credential. The spec
 * defines `AccountResponse`; this narrows the capture settings it documents
 * in prose (`captureMode` AUTO|MANUAL, `deadlineAction` VOID|CAPTURE).
 * `livemode` reflects the credential, not the merchant.
 */
type AccountSchema = components['schemas']['AccountResponse'];

export type Account = Omit<AccountSchema, 'status' | 'captureMode' | 'deadlineAction'> &
  Required<Pick<AccountSchema, 'id' | 'companyId' | 'name' | 'currency' | 'liveEnabled' | 'livemode'>> & {
    status: 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED' | string;
    /** Whether authorized payments are captured automatically or need `chari.payments.capture`. */
    captureMode?: 'AUTO' | 'MANUAL' | string;
    /** What happens to an authorization still open when `captureWindowHours` runs out. */
    deadlineAction?: 'VOID' | 'CAPTURE' | string;
  };

/**
 * `POST /v1/payments/capture` and `POST /v1/payments/void` result: the
 * payment after the capture or release.
 * @remarks Not defined in api-1.yaml; modelled from the endpoint description.
 * Verify against sandbox before 1.0.0.
 */
export interface CapturedPayment {
  operationId?: string | number;
  /** The merchant's `externalReference` of the payment. */
  externalId?: string;
  reference?: string;
  amount?: number;
  currency?: string;
  status?: Transaction['status'];
  captureReference?: string;
  voidReference?: string;
  /** True when this call replayed an earlier capture/void with the same reference. */
  replayed?: boolean;
  capturedAt?: string;
  voidedAt?: string;
  [key: string]: unknown;
}

/**
 * `GET /v1/transactions/{operationId}/provider-status`.
 * @remarks Not defined in api-1.yaml; modelled from the endpoint description.
 * Verify against sandbox before 1.0.0.
 */
export interface TransactionProviderStatus {
  operationId?: string | number;
  reference?: string;
  /** Chari Pay's own status for the transaction. */
  status?: Transaction['status'];
  /** When the provider's state was read. */
  checkedAt?: string;
  /** `null` when the transaction never reached the card provider. */
  provider?: TransactionProviderView | null;
  [key: string]: unknown;
}

/** The card provider's live view of a transaction, as reported by `provider-status`. */
export interface TransactionProviderView {
  /** False when the provider could not be reached; `error` is then `PROVIDER_UNAVAILABLE`. */
  available?: boolean;
  error?: 'PROVIDER_UNAVAILABLE' | string;
  status?: string;
  orderId?: string;
  [key: string]: unknown;
}
