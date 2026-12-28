/** Asks Gumroad if a license key was really bought, and not refunded since. */
export async function checkLicense(key, { env = process.env, ask = fetch } = {}) {
  if (!env.GUMROAD_PRODUCT_ID) return { ok: false, status: 503, reason: 'The full report is not for sale yet.' };
  let data;
  try {
    const response = await ask('https://api.gumroad.com/v2/licenses/verify', {
      method: 'POST',
      // Opening a report again is not a new use of the key.
      body: new URLSearchParams({ product_id: env.GUMROAD_PRODUCT_ID, license_key: key, increment_uses_count: 'false' }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.status >= 500) throw new Error(`Gumroad answered ${response.status}`);
    data = await response.json();
  } catch (error) {
    console.error('Gumroad check failed:', error);
    return { ok: false, status: 502, reason: 'The key can\'t be checked right now. Please try again in a minute.' };
  }
  const { refunded, chargebacked, disputed, dispute_won: won } = data.purchase ?? {};
  if (!data.success) return { ok: false, status: 402, reason: 'That license key didn\'t verify. Double check it and try again.' };
  if (refunded || chargebacked || (disputed && !won)) return { ok: false, status: 402, reason: 'This purchase was refunded, so the key no longer works.' };
  return { ok: true };
}
