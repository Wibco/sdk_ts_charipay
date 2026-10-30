import {
  HttpClient,
  type ChariPayRequestInfo,
  type ChariPayResponseInfo,
  type ResolvedConfig,
} from './http.js';
import { AccountResource } from './resources/account.js';
import { AnalyticsResource } from './resources/analytics.js';
import { BankTransfersResource } from './resources/bank-transfers.js';
import { BeneficiariesResource } from './resources/beneficiaries.js';
import { CheckoutResource } from './resources/checkout.js';
import { CheckoutSessionsResource } from './resources/checkout-sessions.js';
import { ClientsResource } from './resources/clients.js';
import { PaymentLinksResource } from './resources/payment-links.js';
import { PaymentsResource } from './resources/payments.js';
import { ProductsResource } from './resources/products.js';
import { RefundsResource } from './resources/refunds.js';
import { SubscriptionsResource } from './resources/subscriptions.js';
import { TransactionsResource } from './resources/transactions.js';
import { WalletResource } from './resources/wallet.js';
import { WebhookEndpointsResource } from './resources/webhook-endpoints.js';
import { WebhookEventsResource } from './resources/webhook-events.js';
import { Webhooks } from './webhooks.js';

export const SANDBOX_BASE_URL = 'https://api-psp.charipay.ma/';
export const PRODUCTION_BASE_URL = 'https://api-psp.charipay.ma';

const SANDBOX_PREFIXES = ['chari_sk_test_', 'chari_at_test_'];
const PRODUCTION_PREFIXES = ['chari_sk_live_', 'chari_at_live_'];

/**
 * Infers the base URL from a recognised credential prefix: `chari_sk_` API
 * keys and `chari_at_` OAuth access tokens, test ⇒ sandbox, live ⇒ production.
 *
 * Chari Pay's server — not the credential's shape — is the actual source of
 * truth for which environment it belongs to, so this can only be sound for
 * the prefixes it knows about. Any other prefix throws a `TypeError` rather
 * than guessing — silently resolving to production for an unrecognised
 * credential would risk routing real traffic somewhere the caller never chose.
 *
 * @throws {TypeError} if `credential` has none of the four prefixes. Pass
 *   `baseUrl` explicitly in that case.
 */
export function resolveBaseUrl(credential: string): string {
  if (SANDBOX_PREFIXES.some((prefix) => credential.startsWith(prefix))) return SANDBOX_BASE_URL;
  if (PRODUCTION_PREFIXES.some((prefix) => credential.startsWith(prefix))) return PRODUCTION_BASE_URL;

  throw new TypeError(
    `ChariPay could not infer the environment from this credential. ` +
      `Only 'chari_sk_test_' / 'chari_at_test_' (sandbox) and 'chari_sk_live_' / 'chari_at_live_' (production) prefixes are recognised. ` +
      `Pass the base URL explicitly instead: new ChariPay({ apiKey, baseUrl: '${SANDBOX_BASE_URL}' }) ` +
      `for sandbox, or new ChariPay({ apiKey, baseUrl: '${PRODUCTION_BASE_URL}' }) for production.`,
  );
}

export interface ChariPayConfig {
  /**
   * Your secret key. For `chari_sk_test_…` / `chari_sk_live_…` keys, the
   * prefix decides sandbox vs production. Any other key format requires
   * `baseUrl` to be set explicitly — see {@link resolveBaseUrl}. Set either
   * this or `accessToken`.
   */
  apiKey?: string;
  /**
   * An OAuth access token (`chari_at_test_…` / `chari_at_live_…`) obtained
   * through Chari Pay Connect. Sent as `Authorization: Bearer`. Set either
   * this or `apiKey`, never both.
   */
  accessToken?: string;
  /**
   * Overrides the inferred base URL. Useful for a local mock, and required
   * when `apiKey` isn't a recognised `chari_sk_test_…` / `chari_sk_live_…` key.
   */
  baseUrl?: string;
  /** Per-request timeout in ms. Default 30000. */
  timeout?: number;
  /** Retries for retryable failures. Default 2. */
  maxRetries?: number;
  /** Default secret for `chari.webhooks.constructEvent`. */
  webhookSecret?: string | string[];
  /** Custom fetch, for tests, proxies, or tracing. */
  fetch?: typeof fetch;
  /** Log requests and responses to stderr, credentials redacted. */
  debug?: boolean;
  onRequest?: (info: ChariPayRequestInfo) => void;
  onResponse?: (info: ChariPayResponseInfo) => void;
}

/**
 * The Chari Pay client.
 *
 * ```ts
 * const chari = new ChariPay(process.env.CHARI_PAY_API_KEY!);
 * const link = await chari.paymentLinks.create({ amount: 149.9, description: 'Order #1234' });
 * ```
 */
export class ChariPay {
  readonly config: ResolvedConfig;
  protected readonly http: HttpClient;

  readonly account: AccountResource;
  readonly wallet: WalletResource;
  readonly transactions: TransactionsResource;
  readonly payments: PaymentsResource;
  readonly paymentLinks: PaymentLinksResource;
  readonly checkoutSessions: CheckoutSessionsResource;
  readonly checkout: CheckoutResource;
  readonly clients: ClientsResource;
  readonly products: ProductsResource;
  readonly subscriptions: SubscriptionsResource;
  readonly refunds: RefundsResource;
  readonly beneficiaries: BeneficiariesResource;
  readonly bankTransfers: BankTransfersResource;
  readonly analytics: AnalyticsResource;
  readonly webhookEndpoints: WebhookEndpointsResource;
  readonly webhookEvents: WebhookEventsResource;
  readonly webhooks: Webhooks;

  constructor(config: ChariPayConfig | string) {
    const input: ChariPayConfig =
      typeof config === 'string' ? { apiKey: config } : (config ?? ({} as ChariPayConfig));

    const hasKey = typeof input.apiKey === 'string' && input.apiKey.length > 0;
    const hasToken = typeof input.accessToken === 'string' && input.accessToken.length > 0;
    if (hasKey && hasToken) {
      throw new TypeError('ChariPay takes exactly one of `apiKey` or `accessToken`, not both.');
    }
    if (!hasKey && !hasToken) {
      throw new TypeError(
        'ChariPay requires an `apiKey` or an `accessToken`. Pass the key directly — new ChariPay(process.env.CHARI_PAY_API_KEY!).',
      );
    }
    const credential = (hasToken ? input.accessToken : input.apiKey) as string;

    this.config = {
      ...(hasToken ? { accessToken: credential } : { apiKey: credential }),
      baseUrl: input.baseUrl ?? resolveBaseUrl(credential),
      timeout: input.timeout ?? 30000,
      maxRetries: input.maxRetries ?? 2,
      fetch: input.fetch ?? globalThis.fetch,
      debug: input.debug ?? process.env.CHARI_DEBUG === '1',
      webhookSecret: input.webhookSecret,
      onRequest: input.onRequest,
      onResponse: input.onResponse,
    };

    if (typeof this.config.fetch !== 'function') {
      throw new TypeError('No global fetch found. Use Node 18+, or pass a `fetch` implementation.');
    }

    this.http = new HttpClient(this.config);
    this.account = new AccountResource(this.http);
    this.wallet = new WalletResource(this.http);
    this.transactions = new TransactionsResource(this.http);
    this.payments = new PaymentsResource(this.http);
    this.paymentLinks = new PaymentLinksResource(this.http);
    this.checkoutSessions = new CheckoutSessionsResource(this.http);
    this.checkout = new CheckoutResource(this.http);
    this.clients = new ClientsResource(this.http);
    this.products = new ProductsResource(this.http);
    this.subscriptions = new SubscriptionsResource(this.http);
    this.refunds = new RefundsResource(this.http);
    this.beneficiaries = new BeneficiariesResource(this.http);
    this.bankTransfers = new BankTransfersResource(this.http);
    this.analytics = new AnalyticsResource(this.http);
    this.webhookEndpoints = new WebhookEndpointsResource(this.http);
    this.webhookEvents = new WebhookEventsResource(this.http);
    this.webhooks = new Webhooks(this.config.webhookSecret);
  }

  /** True when the key resolved to the sandbox environment. */
  get isSandbox(): boolean {
    return this.config.baseUrl === SANDBOX_BASE_URL;
  }
}
