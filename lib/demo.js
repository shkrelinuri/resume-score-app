// The live demo has no server and no payments. Everything runs in the visitor's browser.
export const DEMO = process.env.NEXT_PUBLIC_DEMO === 'true';
export const BUY = process.env.NEXT_PUBLIC_GUMROAD_URL || '';
