import type { ChariPayFile } from '../file.js';
import type { RequestOptions } from '../http.js';
import type { PagePromise, PaginationParams } from '../pagination.js';
import type { Transaction, TransactionProviderStatus, TransactionTimelineEntry } from '../types/gaps.js';
import { BaseResource } from './base.js';

export interface ListTransactionsParams extends PaginationParams {
  status?: Transaction['status'];
  type?: Transaction['type'];
  method?: string;
  channel?: string;
  settlementId?: string;
  /** Free-text search across reference, customer, and description. */
  search?: string;
  /** ISO-8601 lower bound, inclusive. */
  from?: string;
  /** ISO-8601 upper bound, inclusive. */
  to?: string;
  cursor?: string;
  limit?: number;
  /** Restrict to one sub-merchant, by its reference. */
  subMerchantReference?: string;
  /** Restrict to one sub-merchant wallet. */
  walletId?: string;
}

/** Money movements on your wallet: payments, refunds, transfers. */
export class TransactionsResource extends BaseResource {
  /** Lists transactions. Await for one page, or `for await` to walk them all. */
  list(params: ListTransactionsParams = {}, options?: RequestOptions): PagePromise<Transaction> {
    return this.paginate<Transaction>('/v1/transactions', params as Record<string, unknown>, options);
  }

  retrieve(operationId: string | number, options?: RequestOptions): Promise<Transaction> {
    return this.http.request<Transaction>({
      method: 'GET',
      path: `/v1/transactions/${encodeURIComponent(String(operationId))}`,
      options,
    });
  }

  /** Every state change the transaction went through, oldest first. */
  timeline(operationId: string | number, options?: RequestOptions): Promise<TransactionTimelineEntry[]> {
    return this.http.request<TransactionTimelineEntry[]>({
      method: 'GET',
      path: `/v1/transactions/${encodeURIComponent(String(operationId))}/timeline`,
      options,
    });
  }

  /**
   * Chari Pay's status plus the card provider's live state for the same order,
   * read at `checkedAt`. Read-only: it never changes the transaction. When the
   * provider is unreachable the call still succeeds with
   * `provider.available === false`.
   */
  providerStatus(operationId: string | number, options?: RequestOptions): Promise<TransactionProviderStatus> {
    return this.http.request<TransactionProviderStatus>({
      method: 'GET',
      path: `/v1/transactions/${encodeURIComponent(String(operationId))}/provider-status`,
      options,
    });
  }

  /**
   * A printable PDF receipt for one transaction. Unlike `retrieve` and
   * `timeline`, this is addressed by the transaction's `reference`, not its
   * `operationId`.
   */
  receipt(reference: string, options?: RequestOptions): Promise<ChariPayFile> {
    return this.http.requestBinary({
      method: 'GET',
      path: `/v1/transactions/${encodeURIComponent(reference)}/receipt`,
      options,
    });
  }

  /** The same filters as `list`, delivered as a CSV file (up to 10,000 rows). */
  exportCsv(params: ListTransactionsParams = {}, options?: RequestOptions): Promise<ChariPayFile> {
    return this.http.requestBinary({
      method: 'GET',
      path: '/v1/transactions/export.csv',
      query: params as Record<string, unknown>,
      options,
    });
  }

  /** The same rows and columns as `exportCsv`, as a styled Excel workbook. */
  exportXlsx(params: ListTransactionsParams = {}, options?: RequestOptions): Promise<ChariPayFile> {
    return this.http.requestBinary({
      method: 'GET',
      path: '/v1/transactions/export.xlsx',
      query: params as Record<string, unknown>,
      options,
    });
  }
}
