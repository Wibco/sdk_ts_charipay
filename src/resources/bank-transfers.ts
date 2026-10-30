import type { components } from '../generated/api.js';
import type { RequestOptions } from '../http.js';
import type { PagePromise, PaginationParams } from '../pagination.js';
import type { WithMetadata } from '../types/metadata.js';
import { BaseResource } from './base.js';

export type BankTransfer = components['schemas']['MerchantTransferResponse'];
export type CreateBankTransferParams = WithMetadata<components['schemas']['CreateMerchantTransferRequest']>;
export type BankTransferQuote = components['schemas']['MerchantTransferQuoteResponse'];
export type PayoutLimits = components['schemas']['PayoutLimitsResponse'];

export type BankTransferStatus =
  | 'PENDING_APPROVAL' | 'PENDING' | 'COMPLETED' | 'FAILED' | 'REJECTED' | 'CANCELLED';

export interface ListBankTransfersParams extends PaginationParams {
  status?: BankTransferStatus;
  beneficiaryId?: string;
  /** Free-text search across reference, beneficiary and reason. */
  search?: string;
  /** Where the transfer was created from. */
  origin?: 'API' | 'DASHBOARD';
  /** ISO-8601 lower bound, inclusive. */
  from?: string;
  /** ISO-8601 upper bound, inclusive. */
  to?: string;
}

/** Either a saved beneficiary, or a raw RIB plus the account holder's name. */
export interface BankTransferQuoteParams {
  amount: number;
  beneficiaryId?: string;
  rib?: string;
  beneficiaryName?: string;
}

const BASE = '/v1/bank-transfers';

/**
 * Payouts from your wallet to a bank account.
 *
 * Send to a saved, approved beneficiary (`beneficiaryId`) or, when the
 * account allows it (`limits().allowDirectRib`), straight to a `rib` with a
 * `beneficiaryName`. Transfers above the account's approval threshold wait
 * as `PENDING_APPROVAL` until a portal user decides; `cancel` withdraws one
 * that has not executed yet.
 *
 * Every `create` carries an Idempotency-Key (or your own `transferReference`),
 * so a retried call after a timeout returns the original transfer with
 * `replayed: true` instead of paying twice.
 */
export class BankTransfersResource extends BaseResource {
  create(params: CreateBankTransferParams, options?: RequestOptions): Promise<BankTransfer> {
    return this.http.request<BankTransfer>({
      method: 'POST', path: BASE, body: params, autoIdempotency: true, options,
    });
  }

  list(params: ListBankTransfersParams = {}, options?: RequestOptions): PagePromise<BankTransfer> {
    return this.paginate<BankTransfer>(BASE, params as Record<string, unknown>, options);
  }

  retrieve(reference: string, options?: RequestOptions): Promise<BankTransfer> {
    return this.http.request<BankTransfer>({
      method: 'GET', path: `${BASE}/${encodeURIComponent(reference)}`, options,
    });
  }

  /** Withdraws a transfer that has not executed yet. */
  cancel(reference: string, options?: RequestOptions): Promise<BankTransfer> {
    return this.http.request<BankTransfer>({
      method: 'POST', path: `${BASE}/${encodeURIComponent(reference)}/cancel`, options,
    });
  }

  /** The fee and total that `create` would debit for this transfer, without creating it. */
  quote(params: BankTransferQuoteParams, options?: RequestOptions): Promise<BankTransferQuote> {
    return this.http.request<BankTransferQuote>({
      method: 'GET', path: `${BASE}/quote`, query: params as unknown as Record<string, unknown>, options,
    });
  }

  /** Per-payout and daily caps, how much of them is used today, and the approval threshold. */
  limits(options?: RequestOptions): Promise<PayoutLimits> {
    return this.http.request<PayoutLimits>({ method: 'GET', path: `${BASE}/limits`, options });
  }
}
