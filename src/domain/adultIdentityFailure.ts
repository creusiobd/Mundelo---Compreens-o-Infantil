export type IdentityFailureCode =
  | 'INVALID_INPUT' | 'INVALID_CREDENTIALS' | 'EMAIL_UNCONFIRMED'
  | 'RATE_LIMITED' | 'SERVICE_UNAVAILABLE' | 'LINK_EXPIRED'
  | 'INVALID_LINK' | 'SESSION_EXPIRED' | 'ACCESS_DENIED' | 'OPERATION_FAILED';

// Provider messages, credentials and callback URLs never become presentation data.
export class IdentityFailure extends Error {
  constructor(readonly code: IdentityFailureCode) {
    super(code);
    this.name = 'IdentityFailure';
  }
}

export function identityFailureCode(error: unknown): IdentityFailureCode {
  if (error instanceof IdentityFailure) return error.code;
  const value = error as {code?: unknown; status?: unknown; name?: unknown} | null;
  if (value?.code === 'invalid_credentials') return 'INVALID_CREDENTIALS';
  if (value?.code === 'email_not_confirmed') return 'EMAIL_UNCONFIRMED';
  if (value?.status === 403 || value?.code === 'signup_disabled') return 'ACCESS_DENIED';
  if (value?.status === 429 || ['over_request_rate_limit', 'over_email_send_rate_limit'].includes(String(value?.code))) return 'RATE_LIMITED';
  if (['flow_state_expired', 'otp_expired'].includes(String(value?.code))) return 'LINK_EXPIRED';
  if (['bad_code_verifier', 'flow_state_not_found', 'otp_disabled'].includes(String(value?.code))) return 'INVALID_LINK';
  if (value?.code === 'weak_password') return 'INVALID_INPUT';
  if (error instanceof TypeError || value?.name === 'AuthRetryableFetchError' || value?.status === 0 || (typeof value?.status === 'number' && value.status >= 500)) return 'SERVICE_UNAVAILABLE';
  return 'OPERATION_FAILED';
}
