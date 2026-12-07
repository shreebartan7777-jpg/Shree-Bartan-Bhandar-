// Supabase Edge Function: send-push
// Deploy via Supabase CLI or Supabase Dashboard -> Edge Functions -> New Function ("send-push")
// Required Secrets in Supabase Edge Function settings:
//   VAPID_PUBLIC_KEY    = BIBwaw8ucXOZtMHOtJCvKwpbL3IKfo1vVIN_uyiaxpYN8iaQrGaIJcz_jXRdzPC9n4e9ABE1vKfpX6TMPupPibs
//   VAPID_PRIVATE_KEY   = <your private key>
//   VAPID_SUBJECT       = mailto:shreebartan@example.com
//   PUSH_WEBHOOK_SECRET = <strong random secret sent via x-webhook-secret header>
// (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are auto-injected by Supabase)

import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY')!;
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY')!;
const VAPID_SUBJECT =
  Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@shreebartan.in';
const PUSH_WEBHOOK_SECRET = Deno.env.get('PUSH_WEBHOOK_SECRET') || '';

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

interface WebhookPayload {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  table: string;
  schema: string;
  record: Record<string, unknown> | null;
}

function formatINR(amount: unknown): string {
  const num = Number(amount || 0);
  return `₹${new Intl.NumberFormat('en-IN', {maximumFractionDigits: 2}).format(
    Math.abs(num)
  )}`;
}

function buildPayload(webhook: WebhookPayload): {
  customerId: number | null;
  title: string;
  body: string;
  tag: string;
  url: string;
} | null {
  const rec = webhook.record;
  if (!rec || typeof rec !== 'object') return null;

  if (webhook.table === 'transactions' && webhook.type === 'INSERT') {
    const customerId = Number(rec.customer_id);
    if (!Number.isFinite(customerId) || customerId <= 0) return null;
    const amt = formatINR(rec.total_amount);
    const desc = String(rec.item_description || '').trim();
    const txType = String(rec.type || '');

    let title = `खाते में नई प्रविष्टि — ${amt}`;
    let body = desc || 'आपकी खाता बही में नया लेन-देन दर्ज किया गया है।';

    if (txType === 'GOODS_PROVIDED') {
      title = `नई खरीदारी दर्ज हुई — ${amt}`;
      body = `${desc || 'नया बिल'} · श्री बर्तन भंडार`;
    } else if (txType === 'PAYMENT_DEPOSIT') {
      title = `भुगतान जमा हुआ — ${amt}`;
      body = `${desc || 'भुगतान प्राप्त'} · धन्यवाद!`;
    } else if (txType === 'GOODS_RETURNED') {
      title = `सामान वापसी दर्ज हुई — ${amt}`;
      body = `${desc || 'वापसी प्रविष्टि'} · खाता अपडेट हो गया है।`;
    }

    return {
      customerId,
      title,
      body,
      tag: `tx-${rec.id ?? Date.now()}`,
      url: '/',
    };
  }

  if (webhook.table === 'products' && webhook.type === 'INSERT') {
    if (rec.in_stock === false) return null;
    const price = formatINR(rec.selling_price || rec.price);
    const productId = Number(rec.id);
    return {
      customerId: null, // broadcast to all customers
      title: 'नया बर्तन कैटलॉग में जुड़ा!',
      body: `${String(rec.name || 'नया उत्पाद')} — ${price}`,
      tag: `prod-${rec.id ?? Date.now()}`,
      url: Number.isFinite(productId) && productId > 0 ? `/#product-${productId}` : '/',
    };
  }

  if (webhook.table === 'shop_profile' && webhook.type === 'UPDATE') {
    const shopName = String(rec.shop_name || 'श्री बर्तन भंडार');
    const announcement = String(
      rec.announcement || rec.announcement_text || rec.notice || ''
    ).trim();
    return {
      customerId: null, // broadcast to all customers
      title: `${shopName} — नया ऑफर / अपडेट`,
      body: announcement || 'दुकान का नया ऑफर बैनर या सूचना अपडेट हुई है।',
      tag: `shop-${Date.now()}`,
      url: '/',
    };
  }

  return null;
}

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') {
      return new Response('Method Not Allowed', {status: 405});
    }

    if (PUSH_WEBHOOK_SECRET) {
      const headerSecret =
        req.headers.get('x-webhook-secret') ||
        (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      if (!headerSecret || !timingSafeEqual(headerSecret, PUSH_WEBHOOK_SECRET)) {
        return new Response(JSON.stringify({error: 'Unauthorized'}), {
          status: 401,
          headers: {'Content-Type': 'application/json'},
        });
      }
    }

    const webhook = (await req.json()) as WebhookPayload;
    if (!webhook || typeof webhook !== 'object' || typeof webhook.table !== 'string') {
      return new Response(JSON.stringify({error: 'Invalid payload'}), {
        status: 400,
        headers: {'Content-Type': 'application/json'},
      });
    }

    const notif = buildPayload(webhook);

    if (!notif) {
      return new Response(JSON.stringify({skipped: true}), {
        headers: {'Content-Type': 'application/json'},
      });
    }

    let query = supabase
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth');

    if (notif.customerId !== null) {
      query = query.eq('customer_id', notif.customerId);
    }

    const {data: subs, error} = await query;
    if (error) {
      return new Response(JSON.stringify({error: error.message}), {
        status: 500,
        headers: {'Content-Type': 'application/json'},
      });
    }

    const payloadJson = JSON.stringify({
      title: notif.title,
      body: notif.body,
      tag: notif.tag,
      url: notif.url,
    });

    let sent = 0;
    const staleIds: number[] = [];

    await Promise.all(
      (subs || []).map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            payloadJson
          );
          sent += 1;
        } catch (pushErr: unknown) {
          const statusCode = (pushErr as {statusCode?: number})?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id);
          }
        }
      })
    );

    if (staleIds.length > 0) {
      await supabase.from('push_subscriptions').delete().in('id', staleIds);
    }

    return new Response(
      JSON.stringify({
        ok: true,
        sent,
        cleaned: staleIds.length,
      }),
      {
        headers: {'Content-Type': 'application/json'},
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Unknown error',
      }),
      {
        status: 500,
        headers: {'Content-Type': 'application/json'},
      }
    );
  }
});
