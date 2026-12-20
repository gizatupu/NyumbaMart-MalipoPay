import * as paystack from './paystack.js';

// One switch decides whether the storefront talks to a real processor or to the
// built-in sandbox: set PAYSTACK_SECRET_KEY and checkout moves to Paystack's
// hosted page. Everything else in the app reads the same interface.
export const provider = paystack.isConfigured()
  ? {
    name: 'paystack',
    mode: paystack.keyMode(),
    currency: process.env.PAYSTACK_CURRENCY || 'KES',
    publicKey: process.env.PAYSTACK_PUBLIC_KEY || '',
    channels: (process.env.PAYSTACK_CHANNELS || 'card,mobile_money')
      .split(',').map((c) => c.trim()).filter(Boolean),
    initialize: paystack.initialize,
    verify: paystack.verify,
    refund: paystack.refund,
    balance: paystack.balance,
    verifySignature: paystack.verifySignature,
  }
  : null;

export const providerSummary = () => ({
  name: provider ? provider.name : 'malipo-sandbox',
  label: provider ? 'Paystack' : 'Malipo Pay',
  mode: provider ? provider.mode : 'sandbox',
  live_money: provider ? provider.mode === 'live' : false,
  currency: provider ? provider.currency : 'KES',
  public_key: provider ? provider.publicKey : null,
  channels: provider ? provider.channels : ['card', 'mobile_money'],
  webhook_path: provider ? '/api/webhooks/paystack' : '/api/webhooks/malipo',
});
