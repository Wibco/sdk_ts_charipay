# @chari-pay/sdk — Reference

A complete, lookup-oriented map of the TypeScript SDK for the Chari Pay PSP API.
It is written so that a developer or an AI agent can find the right call, its
HTTP route, its parameters and its return type without reading the source.
`README.md` is the narrative guide; this file is the table of facts.

Source of truth for the surface: `test/coverage-map.test.ts` (81 HTTP operations across 16 namespaces, plus the local `chari.webhooks` verifier).

---

## 1. At a glance

| Fact | Value |
| --- | --- |
| Package | `@chari-pay/sdk` (ESM + CJS, Node ≥ 18, TypeScript types included) |
| Entry points | `@chari-pay/sdk` (client), `@chari-pay/sdk/webhooks`, `@chari-pay/sdk/express`, `@chari-pay/sdk/nestjs` |
| Client | `new ChariPay(apiKey)` or `new ChariPay({ apiKey \| accessToken, baseUrl?, timeout?, maxRetries?, webhookSecret?, fetch?, debug?, onRequest?, onResponse? })` |
| Auth | Exactly one of `apiKey` (`X-CHARI-PAY-API-KEY` header) or `accessToken` (`Authorization: Bearer`). Both or neither throws `TypeError`. |
| Environment | Inferred from the credential prefix: `chari_sk_test_` / `chari_at_test_` → sandbox, `chari_sk_live_` / `chari_at_live_` → production. Any other prefix requires `baseUrl`. |
| Hosts | Sandbox and production both resolve to `https://api-psp.charipay.ma` (the sandbox constant carries a trailing slash). The key decides the environment, not the host. |
| Money | MAD, major units (`149.9` = 149.90 MAD). |
| Timestamps | ISO-8601 UTC strings. Dates (`startDate`) are `YYYY-MM-DD`. |
| Defaults | `timeout` 30 000 ms, `maxRetries` 2, `debug` from `CHARI_DEBUG=1`. |
| Retries | GET / PUT / DELETE always; POST / PATCH only when an `Idempotency-Key` is present. Retried on 429, 5xx and connection errors, with backoff and `Retry-After`. |
| Idempotency | Methods marked **auto** below mint a UUID `Idempotency-Key` before the first attempt. Pass `options.idempotencyKey` to control replay yourself. |
| Errors | Every failure is a `ChariPayError` subclass with `status`, `code`, `message`, `correlationId`, `requestId`, `raw`. |
| Pagination | `PagePromise<T>`: `await` for one page, `for await` for all, `.autoPagingToArray({ limit })` to collect. |
| Files | QR, poster, RIB document, receipt, CSV and XLSX come back as `ChariPayFile { data: Buffer, contentType, filename?, toStream() }`. |

```ts
import { ChariPay } from '@chari-pay/sdk';

const chari = new ChariPay(process.env.CHARI_PAY_API_KEY!);
const link = await chari.paymentLinks.create({ amount: 149.9, description: 'Order #1234' });
console.log(link.payUrl);
```

---

## 2. Conventions

- **Naming.** `create`, `list`, `retrieve`, `update`, `del` (because `delete` is reserved), `cancel`, plus domain verbs. `chari.payments.void` is a legal method name.
- **Last argument** of every method is `options?: RequestOptions`:

  | Field | Effect |
  | --- | --- |
  | `idempotencyKey` | Sent as `Idempotency-Key`; replaces the auto-minted one. |
  | `requestId` | Sent as `X-Request-Id`; echoed back as `correlationId`. |
  | `timeout` | Per-call override, ms. |
  | `maxRetries` | Per-call override. |
  | `signal` | `AbortSignal`; an abort is never retried. |

- **Return kinds.** `Promise<T>` for one resource, `PagePromise<T>` for lists, `Promise<ChariPayFile>` for binaries, `Promise<void>` for deletes and sends.
- **Pagination params** (`PaginationParams`): zero-based `page`, `size`, `sort` (string or string[]). The page you pass is the starting offset when iterating. `autoPagingToArray` throws without a positive `limit`.
- **Path parameters** are URL-encoded by the SDK. Numeric `operationId` values are accepted as `string | number`.
- **`metadata`** is `ChariPayMetadata = Record<string, string | number | boolean | null>`: flat scalars only, 4 KB serialized cap. Nested objects are rejected at the type level.
- **Enum fields** are typed from the spec where it defines them. Hand-modelled types (section 8) make every field optional and carry an index signature, so unknown fields are reachable but untyped.

---

## 3. Namespaces and methods

Column key: **HTTP** is the route the SDK calls. **Idem** = the SDK adds an `Idempotency-Key` automatically. **Page** = returns `PagePromise`. **File** = returns `ChariPayFile`.

### `chari.account`

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `get` | `get(options?)` | `GET /v1/account` | `Account` | `livemode` reflects the credential. `captureMode` (`AUTO`/`MANUAL`), `captureWindowHours`, `deadlineAction` (`VOID`/`CAPTURE`) are the deferred-capture settings. |

### `chari.wallet`

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `balance` | `balance(options?)` | `GET /v1/wallet` | `WalletBalance` | Hand-modelled type. |
| `account` | `account(options?)` | `GET /v1/wallet/account` | `WalletAccount` | RIB / IBAN / BIC. Hand-modelled type. |
| `ribDocument` | `ribDocument(options?)` | `GET /v1/wallet/account/rib-document` | **File** (PDF) | |
| `cashIn` | `cashIn({ amount }, options?)` | `POST /v1/wallet/cash-ins` | `WalletCashInResponse` | **Idem.** Sandbox only. Returns a `paymentUrl` unless the sandbox credits the ledger immediately. |

### `chari.transactions`

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `list` | `list(params?, options?)` | `GET /v1/transactions` | **Page** of `Transaction` | Filters: `status`, `type`, `method`, `channel`, `settlementId`, `search`, `from`, `to`, `cursor`, `limit`, `subMerchantReference`, `walletId`. |
| `retrieve` | `retrieve(operationId, options?)` | `GET /v1/transactions/{operationId}` | `Transaction` | |
| `timeline` | `timeline(operationId, options?)` | `GET /v1/transactions/{operationId}/timeline` | `TransactionTimelineEntry[]` | Oldest first. |
| `providerStatus` | `providerStatus(operationId, options?)` | `GET /v1/transactions/{operationId}/provider-status` | `TransactionProviderStatus` | Read-only. `provider` is `null` if the card provider was never involved; `provider.available === false` when it cannot be reached. |
| `receipt` | `receipt(reference, options?)` | `GET /v1/transactions/{reference}/receipt` | **File** (PDF) | Addressed by `reference`, not `operationId`. |
| `exportCsv` | `exportCsv(params?, options?)` | `GET /v1/transactions/export.csv` | **File** (CSV) | Same filters as `list`. Up to 10 000 rows. Needs the `transaction:export` scope. |
| `exportXlsx` | `exportXlsx(params?, options?)` | `GET /v1/transactions/export.xlsx` | **File** (XLSX) | Same rows and columns as the CSV. |

`Transaction.status`: `PENDING | PENDING_3DS | AUTHORIZED | SUCCESS | FAILED | CANCELED | VOIDED`. `Transaction.type`: `PAYMENT | REFUND | BILL_PAYMENT | BANK_TRANSFER`.

### `chari.payments` (deferred capture)

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `capture` | `capture({ operationId? \| externalId?, captureReference? }, options?)` | `POST /v1/payments/capture` | `CapturedPayment` | **Idem.** Full amount only. Identify by `operationId` or `externalId`. A replay returns `replayed: true`. 409 `PAYMENT_NOT_AUTHORIZED` once captured, voided or expired. 202 while the gateway is pending. |
| `void` | `void({ operationId? \| externalId?, voidReference? }, options?)` | `POST /v1/payments/void` | `CapturedPayment` | **Idem.** Releases the hold without fee. Same rules as `capture`. |

A payment is only AUTHORIZED when the account is in `captureMode: 'MANUAL'` or the checkout session was created with `autoCapture: false`.

### `chari.paymentLinks`

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `create` | `create(params, options?)` | `POST /v1/payment-links` | `PaymentLink` | **Idem.** Required: `amount`, `description`. |
| `list` | `list(params?, options?)` | `GET /v1/payment-links` | **Page** of `PaymentLink` | Filters: `status`, `search`, `from`, `to`, `subMerchantReference`, `walletId`. |
| `retrieve` | `retrieve(reference, options?)` | `GET /v1/payment-links/{reference}` | `PaymentLink` | |
| `cancel` | `cancel(reference, options?)` | `POST /v1/payment-links/{reference}/cancel` | `PaymentLink` | **Idem.** |
| `send` | `send(reference, { email? }, options?)` | `POST /v1/payment-links/{reference}/send` | `void` | **Idem.** E-mails the link; falls back to the stored customer e-mail. |
| `qr` | `qr(reference, options?)` | `GET /v1/payment-links/{reference}/qr` | **File** (PNG) | |
| `poster` | `poster(reference, options?)` | `GET /v1/payment-links/{reference}/poster` | **File** (PDF) | |

`PaymentLink.payUrl` is the buyer-facing page. `singleUse` defaults to `true`.

### `chari.checkoutSessions`

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `create` | `create(params, options?)` | `POST /v1/payment-sessions` | `CheckoutSession` | **Idem.** Required: `amount`, `orderId`, `config.customer { email, phone, firstName, lastName }`. `autoCapture: false` makes the payment stop at AUTHORIZED. Response adds `checkoutUrl` (hand-modelled). |
| `list` | `list(params?, options?)` | `GET /v1/payment-sessions` | **Page** of `CheckoutSession` | Filters: `status`, `from`, `to`, `subMerchantReference`, `walletId`. |
| `retrieve` | `retrieve(sessionId, options?)` | `GET /v1/payment-sessions/{sessionId}` | `CheckoutSession` | |
| `cancel` | `cancel(sessionId, options?)` | `POST /v1/payment-sessions/{sessionId}/cancel` | `CheckoutSession` | **Idem.** |

### `chari.checkout` (direct API, no API key sent)

These four calls are public: the SDK omits the auth header. Access is gated by the session's single-use `vk`. Handling raw card data puts you in PCI DSS scope; prefer the hosted page unless you must.

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `verify` | `verify({ sessionId, vk }, options?)` | `POST /checkout/verify` | `CheckoutSessionView` | Must precede `submit`. `vk` burns on single-use sessions. |
| `submit` | `submit({ sessionId, card, savePaymentMethodConsent? }, options?)` | `POST /checkout/submit` | `CheckoutSubmitResult` | **Idem.** `card { firstName, lastName, pan, expiryDate 'MM/YY', cvv, cardName? }`. `status === 'PENDING_3DS'` → redirect the buyer to `redirectionUrl`. |
| `confirmReturn` | `confirmReturn({ sessionId, operationId }, options?)` | `POST /checkout/return` | `CheckoutReturnResult` | Call after the buyer returns from 3-D Secure. |
| `paymentStatus` | `paymentStatus(reference, options?)` | `GET /checkout/payments/{reference}` | `PublicPaymentStatus` | Safe to poll from a buyer-facing page. |

### `chari.clients`

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `create` | `create({ name, email?, phone? }, options?)` | `POST /v1/clients` | `Client` | **Idem.** |
| `list` | `list({ search? }, options?)` | `GET /v1/clients` | **Page** of `Client` | |
| `retrieve` | `retrieve(id, options?)` | `GET /v1/clients/{id}` | `Client` | |
| `update` | `update(id, { name?, email?, phone? }, options?)` | `PUT /v1/clients/{id}` | `Client` | Only present fields are applied. |
| `del` | `del(id, options?)` | `DELETE /v1/clients/{id}` | `void` | |
| `listPaymentMethods` | `listPaymentMethods(id, options?)` | `GET /v1/clients/{id}/payment-methods` | `ClientPaymentMethod[]` | Masked PAN only. |
| `setDefaultPaymentMethod` | `setDefaultPaymentMethod(id, paymentMethodId, options?)` | `POST /v1/clients/{id}/payment-methods/{paymentMethodId}/default` | `ClientPaymentMethod` | **Idem.** |
| `deletePaymentMethod` | `deletePaymentMethod(id, paymentMethodId, options?)` | `DELETE /v1/clients/{id}/payment-methods/{paymentMethodId}` | `void` | |

### `chari.products`

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `create` | `create(params, options?)` | `POST /v1/products` | `Product` | **Idem.** Required: `name`, `price`. |
| `list` | `list({ active?, search? }, options?)` | `GET /v1/products` | **Page** of `Product` | |
| `retrieve` | `retrieve(reference, options?)` | `GET /v1/products/{reference}` | `Product` | |
| `update` | `update(reference, params, options?)` | `PATCH /v1/products/{reference}` | `Product` | Only present fields are applied; `clearExpiration: true` removes the expiry. |
| `deactivate` | `deactivate(reference, options?)` | `DELETE /v1/products/{reference}` | `Product` | Soft: products are never hard-deleted. |
| `orders` | `orders(reference, params?, options?)` | `GET /v1/products/{reference}/orders` | **Page** of `ProductOrder` | Hand-modelled item type. |

### `chari.subscriptions`

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `create` | `create(params, options?)` | `POST /v1/subscriptions` | `Subscription` | **Idem.** Required: `clientId`, `amount`, `description`, `frequency` (`DAILY\|WEEKLY\|MONTHLY\|YEARLY`), `startDate`, `channels[]` (`EMAIL\|PUSH\|SMS\|WHATSAPP\|IN_APP`). `billingTime` is an `HH:mm` string. |
| `list` | `list(params?, options?)` | `GET /v1/subscriptions` | **Page** of `Subscription` | Filters: `status`, `clientId`, `search`. |
| `retrieve` | `retrieve(reference, options?)` | `GET /v1/subscriptions/{reference}` | `Subscription` | `currentCharge` carries the open period's `payUrl`. |
| `charges` | `charges(reference, params?, options?)` | `GET /v1/subscriptions/{reference}/charges` | **Page** of `SubscriptionCharge` | Most recent first. Hand-modelled item type. |
| `pause` | `pause(reference, options?)` | `POST /v1/subscriptions/{reference}/pause` | `Subscription` | **Idem.** |
| `resume` | `resume(reference, options?)` | `POST /v1/subscriptions/{reference}/resume` | `Subscription` | **Idem.** |
| `cancel` | `cancel(reference, options?)` | `POST /v1/subscriptions/{reference}/cancel` | `Subscription` | **Idem.** |
| `selectPaymentMethod` | `selectPaymentMethod(reference, { paymentMethodId }, options?)` | `PUT /v1/subscriptions/{reference}/payment-method` | `Subscription` | Which stored method auto-pay charges. |
| `testAutoPay` | `testAutoPay(reference, options?)` | `POST /v1/subscriptions/{reference}/test-auto-pay` | `SubscriptionAutoPayTestResult` | **Idem.** Sandbox only. |

`Subscription.status`: `INCOMPLETE | ACTIVE | PAST_DUE | PAUSED | COMPLETED | CANCELED`. New subscriptions stay `INCOMPLETE` until the first payment succeeds.

### `chari.refunds`

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `create` | `create(params, options?)` | `POST /v1/refunds` | `Refund` | **Idem.** Required: `refundReference`. Identify the payment by `operationId` or `externalId`. `refundAmount` omitted = full refund. `reason` is optional, one of `MERCHANT_CANCELLATION \| CUSTOMER_CANCELLATION \| PLATFORM_ORCHESTRATION \| OTHER` (default `CUSTOMER_CANCELLATION`); free text goes in `note` (≤ 128 chars). |
| `list` | `list({ status?, from?, to? }, options?)` | `GET /v1/refunds` | **Page** of `Refund` | Hand-modelled item type. |
| `retrieve` | `retrieve(reference, options?)` | `GET /v1/refunds/{reference}` | `Refund` | |

### `chari.beneficiaries`

The API wraps these answers in a `{ success, data }` envelope. The SDK unwraps it, so every method returns the beneficiary itself. `list` and `favorites` return plain arrays, not pages.

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `create` | `create(params, options?)` | `POST /v1/beneficiaries` | `Beneficiary` | **Idem.** Required: `beneficiaryType` (`PHONE\|RIB`), `firstName`, `lastName`; plus `phoneNumber` for PHONE or `rib` for RIB. A RIB beneficiary created via the API starts `PENDING_APPROVAL`. |
| `list` | `list({ type? }, options?)` | `GET /v1/beneficiaries` | `Beneficiary[]` | No `type`: the caller's phone beneficiaries plus the account's RIB beneficiaries. |
| `favorites` | `favorites(options?)` | `GET /v1/beneficiaries/favorites` | `Beneficiary[]` | |
| `retrieve` | `retrieve(id, options?)` | `GET /v1/beneficiaries/{id}` | `Beneficiary` | |
| `update` | `update(id, params, options?)` | `PUT /v1/beneficiaries/{id}` | `Beneficiary` | Fields: `firstName`, `lastName`, `phoneNumber`, `rib`, `alias`, `isFavorite`. |
| `del` | `del(id, options?)` | `DELETE /v1/beneficiaries/{id}` | `void` | Soft delete. |
| `toggleFavorite` | `toggleFavorite(id, options?)` | `PATCH /v1/beneficiaries/{id}/favorite` | `Beneficiary` | |

`Beneficiary.approvalStatus`: `PENDING_APPROVAL | APPROVED | REJECTED`. Only an APPROVED RIB beneficiary, past its `activeFrom` instant, can receive a payout.

### `chari.bankTransfers` (payouts)

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `create` | `create(params, options?)` | `POST /v1/bank-transfers` | `BankTransfer` | **Idem.** Required: `amount`. Destination: `beneficiaryId`, or `rib` + `beneficiaryName` when `limits().allowDirectRib`. Optional `reason`, `transferReference` (your idempotency key), `otpChallengeId`, `otpCodes`, `metadata`. |
| `list` | `list(params?, options?)` | `GET /v1/bank-transfers` | **Page** of `BankTransfer` | Filters: `status`, `beneficiaryId`, `search`, `origin` (`API\|DASHBOARD`), `from`, `to`. |
| `retrieve` | `retrieve(reference, options?)` | `GET /v1/bank-transfers/{reference}` | `BankTransfer` | |
| `cancel` | `cancel(reference, options?)` | `POST /v1/bank-transfers/{reference}/cancel` | `BankTransfer` | Only before execution. |
| `quote` | `quote({ amount, beneficiaryId?, rib?, beneficiaryName? }, options?)` | `GET /v1/bank-transfers/quote` | `BankTransferQuote` | `feeAmount` and `totalAmount` without creating anything. |
| `limits` | `limits(options?)` | `GET /v1/bank-transfers/limits` | `PayoutLimits` | Per-payout cap, daily caps and consumption, `approvalThreshold`, `allowDirectRib`, `resetsAt`. |

`BankTransfer.status`: `PENDING_APPROVAL | PENDING | COMPLETED | FAILED | REJECTED | CANCELLED`.

### `chari.analytics`

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `journeySummary` | `journeySummary(resourceType, resourceId, options?)` | `GET /v1/analytics/journeys/{type}/{id}/summary` | `JourneySummary` | `resourceType`: `payment-link \| payment-session \| subscription`. Hand-modelled. |
| `journeyEvents` | `journeyEvents(resourceType, resourceId, params?, options?)` | `GET /v1/analytics/journeys/{type}/{id}/events` | **Page** of `JourneyEvent` | Hand-modelled item type. |

### `chari.webhookEndpoints`

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `create` | `create(params, options?)` | `POST /v1/webhook-endpoints` | `WebhookEndpoint` | **Idem.** Required: `url` (public HTTPS, port 443). `enabledEvents` empty = every event; an explicit allowlist is recommended. `signingSecret` is returned **only** here and on rotation. |
| `list` | `list(params?, options?)` | `GET /v1/webhook-endpoints` | **Page** of `WebhookEndpoint` | |
| `retrieve` | `retrieve(id, options?)` | `GET /v1/webhook-endpoints/{id}` | `WebhookEndpoint` | |
| `update` | `update(id, params, options?)` | `PATCH /v1/webhook-endpoints/{id}` | `WebhookEndpoint` | Partial `WebhookEndpointParams`. |
| `del` | `del(id, options?)` | `DELETE /v1/webhook-endpoints/{id}` | `void` | |
| `activate` | `activate(id, options?)` | `POST /v1/webhook-endpoints/{id}/activate` | `WebhookEndpoint` | **Idem.** Re-enables a `DISABLED`/`SUSPENDED` endpoint. |
| `rotateSecret` | `rotateSecret(id, options?)` | `POST /v1/webhook-endpoints/{id}/rotate-secret` | `WebhookEndpoint` | **Idem.** Both secrets verify until `previousSecretExpiresAt`; pass `[newSecret, oldSecret]` to the verifier meanwhile. |
| `sendTestEvent` | `sendTestEvent(id, { eventType? }, options?)` | `POST /v1/webhook-endpoints/{id}/test` | `unknown` | **Idem.** Synthetic delivery. |

### `chari.webhookEvents` (delivery log)

Note the different prefix: this namespace talks to the partner API, not `/v1`.

| Method | Signature | HTTP | Returns | Notes |
| --- | --- | --- | --- | --- |
| `list` | `list(params?, options?)` | `GET /api/v1/partner/webhooks/events` | **Page** of `WebhookDelivery` | Filters: `eventType`, `endpointId`, `status`, `from`, `to`. |
| `retrieve` | `retrieve(deliveryId, options?)` | `GET /api/v1/partner/webhooks/events/{deliveryId}` | `WebhookDelivery` | Includes `payload`, the exact signed body, for local replay. |
| `listTypes` | `listTypes(options?)` | `GET /api/v1/partner/webhooks/event-types` | `WebhookEventType[]` | |

`WebhookDelivery.status`: `pending | sending | delivered | failed | retrying | exhausted | …`.

### `chari.webhooks` (local verification, no HTTP)

| Method | Signature | Returns | Notes |
| --- | --- | --- | --- |
| `constructEvent` | `constructEvent(rawBody, headers, secret?)` | `ChariPayEvent` | Verifies then parses. Uses the client's `webhookSecret` when `secret` is omitted; throws `ChariPaySignatureVerificationError` with no secret at all. |
| `verify` | `verify(rawBody, headers, secret?)` | `void` | Verification only. |

---

## 4. Request shapes for the main creates

Fields marked `*` are required by the spec.

| Call | Fields |
| --- | --- |
| `paymentLinks.create` | `amount*`, `description*`, `singleUse` (default true), `paymentMethod` (`CARD\|CASH`), `customerName`, `customerEmail`, `customerPhone` (E.164), `expiresAt`, `acceptUrl`, `declineUrl`, `notificationUrl` (all https), `externalId` (unique per merchant; a duplicate replays), `metadata`, `settlement { walletId?, subMerchantReference? }` |
| `checkoutSessions.create` | `amount*`, `orderId*`, `config*` → `customer* { email*, phone*, firstName*, lastName*, phoneClient? }`, `urls { accept, decline, notification, externalReference }`, `keepAlive`, `frontend { theme, logo, companyName }`, `settlement`; plus `singleUse`, `externalId`, `metadata`, `expiresAt` (default +72 h), `notifyOnFailure`, `autoCapture`, `captureWindowHours` |
| `clients.create` | `name*`, `email`, `phone` |
| `products.create` | `name*`, `price*`, `description`, `imageUrl`, `currency` (default MAD), `stockQuantity`, `expiresAt`, `externalId`, `metadata` |
| `subscriptions.create` | `clientId*`, `amount*`, `description*`, `frequency*`, `startDate*`, `channels*`, `endDate`, `externalId`, `metadata`, `autoPay`, `billingTime` (`HH:mm`, Africa/Casablanca), `reminderDaysBefore` (0–30), `paymentMethodId` |
| `refunds.create` | `refundReference*`, `operationId` or `externalId`, `refundAmount`, `reason`, `note`, `metadata` |
| `payments.capture` | `operationId` or `externalId`, `captureReference` (≤ 64 chars, must not start with `auto-capture-`/`auto-void-`) |
| `payments.void` | `operationId` or `externalId`, `voidReference` (same rules) |
| `beneficiaries.create` | `beneficiaryType*`, `firstName*`, `lastName*`, `phoneNumber` (PHONE), `rib` (RIB, ≤ 30), `alias` |
| `bankTransfers.create` | `amount*`, `beneficiaryId` or `rib` + `beneficiaryName`, `reason`, `transferReference` (≤ 64), `otpChallengeId`, `otpCodes[]`, `metadata` |
| `webhookEndpoints.create` | `url*`, `description`, `enabledEvents[]`, `customHeaders` (no Host/Authorization/Cookie/Chari-*), `apiVersion`, `enabled` |
| `wallet.cashIn` | `amount*` |
| `checkout.verify` | `sessionId*`, `vk*` |
| `checkout.submit` | `sessionId*`, `card* { firstName*, lastName*, pan*, expiryDate* (MM/YY), cvv*, cardName }`, `savePaymentMethodConsent` |
| `checkout.confirmReturn` | `sessionId*`, `operationId*` |

---

## 5. Errors

All classes are exported from `@chari-pay/sdk` and extend `ChariPayError`. `instanceof` works even across duplicate copies of the package (the classes are branded).

| Class | When | Extra fields |
| --- | --- | --- |
| `ChariPayAuthenticationError` | 401: key missing, malformed or revoked | |
| `ChariPayPermissionError` | 403: authenticated but not allowed (e.g. production not enabled, missing scope) | |
| `ChariPayValidationError` | 400 / 422: validation or business rule | `field` |
| `ChariPayRateLimitError` | 429 | `retryAfter` (seconds) |
| `ChariPayConnectionError` | No HTTP response: DNS, socket, timeout | `status` is 0, `code` is `CONNECTION_ERROR` |
| `ChariPayAPIError` | 5xx or unclassified | |
| `ChariPaySignatureVerificationError` | Webhook signature or secret problem | `status` 400, `code` `INVALID_SIGNATURE` |
| `ChariPayWebhookSetupError` | Adapter mounted without access to the raw body | `status` 500 |

Common fields on every error: `status`, `code` (Chari Pay's error code, e.g. `PAYMENT_NOT_AUTHORIZED`, `REFERENCE_CONFLICT`, `MISSING_PARAMETER`), `message`, `correlationId` (quote it to support), `requestId` (your `X-Request-Id`), `raw` (the decoded body).

```ts
import { ChariPayError, ChariPayValidationError } from '@chari-pay/sdk';

try {
  await chari.refunds.create({ refundReference: 'rf-1', operationId: 884213 });
} catch (err) {
  if (err instanceof ChariPayValidationError) console.warn(err.field, err.code);
  else if (err instanceof ChariPayError) console.error(err.status, err.code, err.correlationId);
  else throw err;
}
```

---

## 6. Webhooks

**Signature.** HMAC-SHA256, hex encoded, over the string `"<timestamp>.<rawBody>"` where the timestamp is epoch **milliseconds**. Tolerance 300 000 ms (`SIGNATURE_TOLERANCE_MS`). The verifier reads these headers (case-insensitive):

| Purpose | Header names the SDK accepts |
| --- | --- |
| Signature | `chari-webhook-signature`, `x-chari-signature`, `x-chari-signature-next` |
| Timestamp | `chari-webhook-timestamp`, `x-chari-timestamp` |
| Event type | `chari-event-type` (falls back to `type` / `event` / `eventType` in the body) |

Every present signature header is checked against every supplied secret, and verification succeeds if any pair matches. During a secret rotation a delivery carries both `x-chari-signature` (old secret) and `x-chari-signature-next` (new secret); pass `secret: [newSecret, oldSecret]` and either match is enough. Deduplicate deliveries on the `Chari-Event-Id` header, which the SDK does not check for you.

**The untouched request bytes are mandatory.** Re-serialising a parsed JSON body changes the digest; every adapter refuses rather than guess.

| Framework | Import | Mount |
| --- | --- | --- |
| Any | `@chari-pay/sdk/webhooks` → `verifyWebhookSignature({ rawBody, headers, secret, toleranceMs?, now? })`, `parseEvent(rawBody, headers)` | Get the raw text (e.g. `await request.text()`), verify, then parse. |
| Express | `@chari-pay/sdk/express` → `chariPayWebhook({ secret, toleranceMs?, onError?, maxBodyBytes? (1 MiB), bodyTimeoutMs? (10 s) })`, `captureRawBody` | Mount the handler **before** `express.json()`, or use `express.json({ verify: captureRawBody })`. The event lands on `req.chariPayEvent`. |
| NestJS | `@chari-pay/sdk/nestjs` → `ChariPayModule.forRoot(config)` / `forRootAsync`, `@ChariPayWebhook()`, `@ChariPayEventPayload()`, `ChariPayWebhookGuard`, `CHARI_PAY_OPTIONS` | Create the app with `NestFactory.create(AppModule, { rawBody: true })`. The module is global and injects `ChariPay`. |

**Event typing.** `ChariPayEvent` is `{ type, data, raw }` narrowed on `type` over **21** names (`payment.*`, `refund.*`, `payment_link.*`, `subscription.*`, `wallet.*`, `security.*`; the list is `CHARI_PAY_EVENT_TYPES`). The API spec enumerates **54** event names, including `payment.authorized`, `payment.captured`, `payment.voided`, `merchant_transfer.*`, `beneficiary.*`, `payout.*`, `topup.*`, `bill_payment.*`, `voucher.*`, `savings.*`, `order.paid`. Deliveries with a type outside the 21 are still returned, not thrown, but arrive typed as if known. Always keep a `default` branch, never rely on exhaustiveness checks, and use `isKnownEventType(type)` or `ChariPayUnknownEvent` for a sound check. Per-event `data` shapes are hand-modelled (`PaymentEventData`, `RefundEventData`, …) and every field is optional.

---

## 7. Task → call lookup

| Goal | Calls |
| --- | --- |
| Collect a one-off payment with a hosted page | `paymentLinks.create` → share `payUrl`, or `qr` / `poster` / `send` |
| Collect a payment with your own checkout UI | `checkoutSessions.create` → `checkout.verify` → `checkout.submit` → (3-DS) `checkout.confirmReturn` → `checkout.paymentStatus` |
| Hold funds now, settle later | `checkoutSessions.create({ autoCapture: false })` or account `captureMode: 'MANUAL'` → `payments.capture` / `payments.void` |
| Refund | `refunds.create({ refundReference, operationId \| externalId, refundAmount? })` |
| Bill a customer every month | `clients.create` → `subscriptions.create({ clientId, frequency: 'MONTHLY', … })`; auto-pay via `selectPaymentMethod` |
| Pay out to a bank account | `beneficiaries.create` (RIB) → wait for `approvalStatus: 'APPROVED'` → `bankTransfers.quote` → `bankTransfers.create` |
| Check a payout budget | `bankTransfers.limits` |
| Reconcile the books | `transactions.list` / `exportCsv` / `exportXlsx`; `transactions.timeline` for one; `providerStatus` when a card status is in doubt |
| Give a customer a receipt | `transactions.receipt(reference)` |
| Receive events | `webhookEndpoints.create` → store `signingSecret` → mount an adapter → `webhooks.constructEvent` |
| Debug a missing webhook | `webhookEvents.list({ endpointId })` → `webhookEvents.retrieve(id)` for the payload; `webhookEndpoints.sendTestEvent` |
| Rotate a webhook secret | `webhookEndpoints.rotateSecret` → verify with `[new, old]` until `previousSecretExpiresAt` |
| Fund the sandbox wallet | `wallet.cashIn({ amount })` |
| Know which environment and capture mode you are in | `chari.isSandbox`, `account.get()` |

---

## 8. Type provenance

Most types are generated from the OpenAPI spec (`api-1.yaml` → `src/generated/api.ts`, exported as `components`). Treat those as the contract. The following are **hand-modelled** because the spec gives no response schema; every field is optional and each carries an index signature, so read them as a best reading, not a guarantee:

| Type | Used by |
| --- | --- |
| `WalletBalance`, `WalletAccount` | `wallet.balance`, `wallet.account` |
| `Transaction`, `TransactionTimelineEntry`, `TransactionProviderStatus`, `TransactionProviderView` | `transactions.*` |
| `CapturedPayment` | `payments.capture`, `payments.void` |
| `Refund` | `refunds.*` |
| `ProductOrder` | `products.orders` |
| `SubscriptionCharge` | `subscriptions.charges` |
| `JourneySummary`, `JourneyEvent` | `analytics.*` |
| `CheckoutSessionExtras` (`checkoutUrl`) | merged into `CheckoutSession` |
| `PaymentEventData`, `RefundEventData`, `PaymentLinkEventData`, `SubscriptionEventData`, `WalletEventData`, `SecurityEventData` | webhook `event.data` |

Three deliberate SDK-level overrides of the generated types (see `docs/DECISIONS.md`):

- `metadata` is `ChariPayMetadata` (flat scalars), not the spec's unusable `Record<string, object>`.
- `billingTime` is an `HH:mm` string, not the generated `LocalTime` object.
- `refunds.create`'s `reason` is optional, as the spec's prose says, although the generator marked it required because it has a default.

---

## 9. Repository map and maintenance

| Path | Contents |
| --- | --- |
| `src/client.ts` | `ChariPay` class, config resolution, `resolveBaseUrl`, namespace wiring |
| `src/http.ts` | Auth headers, idempotency minting, retries, error translation, binary downloads |
| `src/resources/*.ts` | One file per namespace; each owns its paths |
| `src/generated/api.ts` | Generated by `npm run codegen`; never hand-edit |
| `src/types/gaps.ts` | Hand-modelled response types |
| `src/types/events.ts` | Webhook event names and payload types |
| `src/types/metadata.ts` | `ChariPayMetadata`, `WithMetadata`, `WithLocalTime` |
| `src/webhooks.ts`, `adapters/express.ts`, `adapters/nestjs.ts` | Verification and framework adapters |
| `test/coverage-map.test.ts` | Asserts every namespace and method exists; update it when the surface changes |
| `api-1.yaml` | The OpenAPI spec the types are generated from |
| `docs/DECISIONS.md`, `docs/design.md`, `CONTRIBUTING.md`, `MIGRATION.md` | Rationale, design, contribution rules, migration from a hand-rolled client |

After a spec change: replace `api-1.yaml`, run `npm run codegen`, add or adjust resources, extend the coverage map, then `npm run lint && npm test && npm run build`. `npm run codegen:check` fails CI when the generated file is stale.
