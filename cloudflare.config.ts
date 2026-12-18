import { bindings, defineConfig } from 'cf/config';

// in.portuguese on Inês's Cloudflare account.
// Secret values are never in this file or in Git: they are uploaded separately.
export default defineConfig({
  accountId: '14576bb56f7f1a35bd7a234e09af1677',
  worker: {
    name: 'inportuguese',
    compatibilityDate: '2026-12-18',
    env: {
      SITE_URL: bindings.text('https://inportuguese.inesolivia11.workers.dev'),
      MAIL_FROM: bindings.text('Inês · in.portuguese <olivia@mail.inportuguese.com>'),
      REPLY_TO: bindings.text('olivia@inportuguese.com'),
      KIT_TAG_FREE_PDF: bindings.text('27550644'),
      KIT_TAG_WAITLIST: bindings.text('27550645'),
      KIT_TAG_COURSES: bindings.text('27558650'),
      DB: bindings.d1({ id: '75a11070-d49d-4be8-92ca-66d31a1ea852', name: 'inportuguese' }),
      FILES: bindings.r2({ name: 'inportuguese-files' }),
      KIT_API_KEY: bindings.secret(),
      RESEND_API_KEY: bindings.secret(),
      SESSION_SECRET: bindings.secret(),
      STRIPE_SECRET_KEY: bindings.secret(),
      STRIPE_WEBHOOK_SECRET: bindings.secret(),
      // 'on' = Stripe shows the required consent box (needs a Terms of service URL in Stripe > Settings > Public details)
      STRIPE_TOS: bindings.text('on'),
    },
  },
});
