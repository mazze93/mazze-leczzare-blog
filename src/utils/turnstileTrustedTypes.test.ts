import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  TURNSTILE_SCRIPT_SRC,
  TURNSTILE_TT_POLICY_NAME,
  allowTurnstileScriptUrlOnly,
  createTurnstileScriptUrlPolicy,
  type TrustedTypesFactoryLike,
} from './turnstileTrustedTypes';

// Stand-in for window.trustedTypes: records the policy name and wraps the
// rule's output the way a real factory wraps it in a TrustedScriptURL.
function fakeFactory() {
  const names: string[] = [];
  const factory: TrustedTypesFactoryLike = {
    createPolicy(name, rules) {
      names.push(name);
      return { createScriptURL: (input) => ({ toString: () => rules.createScriptURL(input) }) };
    },
  };
  return { factory, names };
}

describe('turnstile Trusted Types policy', () => {
  it('passes the exact Turnstile URL through', () => {
    expect(allowTurnstileScriptUrlOnly(TURNSTILE_SCRIPT_SRC)).toBe(TURNSTILE_SCRIPT_SRC);
  });

  it.each([
    'https://evil.example/turnstile/v0/api.js',
    'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=x',
    'https://challenges.cloudflare.com/turnstile/v1/api.js',
    'http://challenges.cloudflare.com/turnstile/v0/api.js',
    '//challenges.cloudflare.com/turnstile/v0/api.js',
    'data:text/javascript,alert(1)',
    'javascript:alert(1)',
    '',
  ])('rejects non-Turnstile URL %j', (url) => {
    expect(() => allowTurnstileScriptUrlOnly(url)).toThrow(TypeError);
  });

  it('registers one narrowly named policy that enforces the allowlist', () => {
    const { factory, names } = fakeFactory();
    const policy = createTurnstileScriptUrlPolicy(factory);
    expect(names).toEqual([TURNSTILE_TT_POLICY_NAME]);
    expect(String(policy?.createScriptURL(TURNSTILE_SCRIPT_SRC))).toBe(TURNSTILE_SCRIPT_SRC);
    expect(() => String(policy?.createScriptURL('https://evil.example/x.js'))).toThrow(TypeError);
  });

  it('returns null where Trusted Types is unsupported', () => {
    expect(createTurnstileScriptUrlPolicy(undefined)).toBeNull();
  });
});

// turnstileScriptUrl() is what ContactForm calls. Its policy cache is module
// state, so each test loads a fresh copy of the module.
describe('turnstileScriptUrl', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  async function freshModule() {
    vi.resetModules();
    return import('./turnstileTrustedTypes');
  }

  it('creates the policy once per page and reuses it', async () => {
    const { factory, names } = fakeFactory();
    vi.stubGlobal('trustedTypes', factory);
    const m = await freshModule();

    const first = m.turnstileScriptUrl();
    const second = m.turnstileScriptUrl();

    // A second createPolicy() with the same name throws under a
    // `trusted-types` allowlist without 'allow-duplicates'.
    expect(names).toEqual([TURNSTILE_TT_POLICY_NAME]);
    expect(typeof first).toBe('object');
    expect(String(first)).toBe(TURNSTILE_SCRIPT_SRC);
    expect(String(second)).toBe(TURNSTILE_SCRIPT_SRC);
  });

  it('falls back to the plain URL string where Trusted Types is unsupported', async () => {
    vi.stubGlobal('trustedTypes', undefined);
    const m = await freshModule();

    expect(m.turnstileScriptUrl()).toBe(TURNSTILE_SCRIPT_SRC);
    expect(m.turnstileScriptUrl()).toBe(TURNSTILE_SCRIPT_SRC);
  });
});
