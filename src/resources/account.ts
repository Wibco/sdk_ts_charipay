import type { RequestOptions } from '../http.js';
import type { Account } from '../types/gaps.js';
import { BaseResource } from './base.js';

/** The merchant account behind the calling API key or OAuth token. */
export class AccountResource extends BaseResource {
  get(options?: RequestOptions): Promise<Account> {
    return this.http.request<Account>({ method: 'GET', path: '/v1/account', options });
  }
}
