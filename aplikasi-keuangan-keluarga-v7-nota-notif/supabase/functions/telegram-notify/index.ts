import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface WebhookPayload {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  table: 'incomes' | 'expenses';
  schema: string;
  record: Record<string, any>;
}

const formatRupiah = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);

Deno.serve(async (req) => {
  try {
    const webhookSecret = Deno.env.get('WEBHOOK_SECRET');
    if (webhookSecret && req.headers.get('x-webhook-secret') !== webhookSecret) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }

    const payload: WebhookPayload = await req.json();
    if (payload.type !== 'INSERT' || !payload.record) {
      return new Response(JSON.stringify({ ok: true, skipped: true }), { status: 200 });
    }

    const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
    const defaultChatId = Deno.env.get('TELEGRAM_CHAT_ID');
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    if (!botToken) {
      throw new Error('TELEGRAM_BOT_TOKEN belum dikonfigurasi');
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const rec = payload.record;

    const { data: family } = await supabaseAdmin
      .from('families')
      .select('name, telegram_chat_id')
      .eq('id', rec.family_id)
      .maybeSingle();

    const targetChatId = family?.telegram_chat_id || defaultChatId;
    if (!targetChatId) {
      return new Response(JSON.stringify({ ok: true, reason: 'No chat_id configured' }), {
        status: 200,
      });
    }

    const isIncome = payload.table === 'incomes';
    const amountFormatted = formatRupiah(Number(rec.amount || 0));
    const dateStr = rec.date || new Date().toISOString().slice(0, 10);

    let detailLine = '';
    if (isIncome) {
      detailLine = `📌 <b>Sumber:</b> ${rec.source || '-'}${rec.notes ? `\n📝 <b>Catatan:</b> ${rec.notes}` : ''}`;
    } else {
      let bucketName = '-';
      if (rec.bucket_id) {
        const { data: bucket } = await supabaseAdmin
          .from('buckets')
          .select('name')
          .eq('id', rec.bucket_id)
          .maybeSingle();
        if (bucket?.name) bucketName = bucket.name;
      }
      detailLine = `🗂 <b>Pos Anggaran:</b> ${bucketName}\n📝 <b>Keterangan:</b> ${rec.description || '-'}`;
    }

    const header = isIncome ? `💚 <b>PEMASUKAN BARU</b>` : `❤️ <b>PENGELUARAN BARU</b>`;

    const caption = [
      header,
      family?.name ? `🏠 <b>Keluarga:</b> ${family.name}` : '',
      `💰 <b>Nominal:</b> ${amountFormatted}`,
      `📅 <b>Tanggal:</b> ${dateStr}`,
      detailLine,
      rec.receipt_url ? `📎 <i>Bukti nota terlampir</i>` : `📎 <i>Tanpa bukti nota</i>`,
    ]
      .filter(Boolean)
      .join('\n');

    let signedPhotoUrl: string | null = null;
    if (rec.receipt_url) {
      const { data: signed } = await supabaseAdmin.storage
        .from('receipts')
        .createSignedUrl(rec.receipt_url, 3600);
      signedPhotoUrl = signed?.signedUrl || null;
    }

    const telegramEndpoint = signedPhotoUrl
      ? `https://api.telegram.org/bot${botToken}/sendPhoto`
      : `https://api.telegram.org/bot${botToken}/sendMessage`;

    const telegramBody = signedPhotoUrl
      ? {
          chat_id: targetChatId,
          photo: signedPhotoUrl,
          caption,
          parse_mode: 'HTML',
        }
      : {
          chat_id: targetChatId,
          text: caption,
          parse_mode: 'HTML',
        };

    const tgRes = await fetch(telegramEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(telegramBody),
    });

    const tgJson = await tgRes.json();
    if (!tgRes.ok) {
      console.error('Telegram API Error:', tgJson);
      return new Response(JSON.stringify({ ok: false, telegram: tgJson }), { status: 500 });
    }

    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  } catch (err: any) {
    console.error('Edge function error:', err.message);
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
});
