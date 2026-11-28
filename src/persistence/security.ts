export const FORBIDDEN_KEYS = new Set<string>([
  'userId',
  'email',
  'password',
  'passwordHash',
  'authToken',
  'refreshToken',
  'passkey',
  'oauthProvider',
  'subscriptionTier',
  'isPremium',
  'isSubscribed',
  'billingId',
]);

export const PROTOTYPE_POLLUTION_KEYS = new Set<string>([
  '__proto__',
  'constructor',
  'prototype',
]);

export function assertNoForbiddenKeys(value: unknown, path = 'root'): void {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      assertNoForbiddenKeys(value[i], `${path}[${i}]`);
    }
    return;
  }
  if (value && typeof value === 'object') {
    for (const key of Object.getOwnPropertyNames(value)) {
      if (PROTOTYPE_POLLUTION_KEYS.has(key)) {
        throw new Error(
          `Forbidden prototype-pollution key "${key}" detected at ${path}.${key}`,
        );
      }
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(
          `Forbidden auth/paywall key "${key}" detected at ${path}.${key}`,
        );
      }
      const desc = Object.getOwnPropertyDescriptor(value, key);
      if (desc) {
        assertNoForbiddenKeys(desc.value, `${path}.${key}`);
      }
    }
  }
}
