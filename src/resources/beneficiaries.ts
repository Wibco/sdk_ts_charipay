import type { components } from '../generated/api.js';
import type { RequestOptions } from '../http.js';
import { BaseResource } from './base.js';

export type Beneficiary = components['schemas']['BeneficiaryResponse'];
export type CreateBeneficiaryParams = components['schemas']['CreateBeneficiaryRequest'];
export type UpdateBeneficiaryParams = components['schemas']['UpdateBeneficiaryRequest'];
export type BeneficiaryType = NonNullable<Beneficiary['beneficiaryType']>;

export interface ListBeneficiariesParams {
  /**
   * `RIB` for every RIB beneficiary of the account, `PHONE` for the calling
   * user's phone beneficiaries. Omit it for both.
   */
  type?: BeneficiaryType;
}

/** The `{ success, data, ... }` envelope these endpoints answer with. */
type Envelope<T> = { success?: boolean; data?: T };

/** Unwraps `data`; tolerates a server that answers with the bare resource. */
function unwrap<T>(raw: unknown): T {
  if (raw && typeof raw === 'object' && 'data' in raw && 'success' in raw) {
    return (raw as Envelope<T>).data as T;
  }
  return raw as T;
}

const BASE = '/v1/beneficiaries';

/**
 * Saved destinations for bank transfers.
 *
 * A RIB beneficiary belongs to the whole account. One created through the
 * API starts as `PENDING_APPROVAL` and cannot receive a payout until a portal
 * user approves it; `activeFrom` adds a safety delay on top of that.
 *
 * Unlike the other namespaces, the API wraps every answer in a
 * `{ success, data }` envelope. The SDK unwraps it, so each method returns
 * the beneficiary (or array of beneficiaries) directly. `list` and
 * `favorites` are not paginated.
 */
export class BeneficiariesResource extends BaseResource {
  create(params: CreateBeneficiaryParams, options?: RequestOptions): Promise<Beneficiary> {
    return this.http
      .request<unknown>({ method: 'POST', path: BASE, body: params, autoIdempotency: true, options })
      .then(unwrap<Beneficiary>);
  }

  list(params: ListBeneficiariesParams = {}, options?: RequestOptions): Promise<Beneficiary[]> {
    return this.http
      .request<unknown>({ method: 'GET', path: BASE, query: params as Record<string, unknown>, options })
      .then((raw) => unwrap<Beneficiary[]>(raw) ?? []);
  }

  /** The calling user's favorite phone beneficiaries plus the account's favorite RIB beneficiaries. */
  favorites(options?: RequestOptions): Promise<Beneficiary[]> {
    return this.http
      .request<unknown>({ method: 'GET', path: `${BASE}/favorites`, options })
      .then((raw) => unwrap<Beneficiary[]>(raw) ?? []);
  }

  retrieve(id: string, options?: RequestOptions): Promise<Beneficiary> {
    return this.http
      .request<unknown>({ method: 'GET', path: `${BASE}/${encodeURIComponent(id)}`, options })
      .then(unwrap<Beneficiary>);
  }

  update(id: string, params: UpdateBeneficiaryParams, options?: RequestOptions): Promise<Beneficiary> {
    return this.http
      .request<unknown>({ method: 'PUT', path: `${BASE}/${encodeURIComponent(id)}`, body: params, options })
      .then(unwrap<Beneficiary>);
  }

  /** Soft-deletes the beneficiary. */
  del(id: string, options?: RequestOptions): Promise<void> {
    return this.http.request<void>({ method: 'DELETE', path: `${BASE}/${encodeURIComponent(id)}`, options });
  }

  /** Flips `isFavorite` and returns the updated beneficiary. */
  toggleFavorite(id: string, options?: RequestOptions): Promise<Beneficiary> {
    return this.http
      .request<unknown>({ method: 'PATCH', path: `${BASE}/${encodeURIComponent(id)}/favorite`, options })
      .then(unwrap<Beneficiary>);
  }
}
