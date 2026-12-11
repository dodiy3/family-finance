import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface WebhookPayload {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  table: 'incomes' | 'expenses';
  schema: string;
  record?: Record<string, any> | null;
  old_record?: Record<string, any> | null;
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
    const rec = payload.type === 'DELETE' ? payload.old_record : payload.record;
    if (!rec) {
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
      let modeInfo = 'Bagi Otomatis Sesuai Persentase';
      if (rec.allocation_mode === 'single' && rec.target_bucket_id) {
        const { data: targetB } = await supabaseAdmin
          .from('buckets')
          .select('name')
          .eq('id', rec.target_bucket_id)
          .maybeSingle();
        modeInfo = `100% ke Pos ${targetB?.name || 'Pilihan'}`;
      } else if (rec.allocation_mode === 'custom') {
        modeInfo = 'Alokasi Custom Manual';
      }
      detailLine = `📌 <b>Sumber:</b> ${rec.source || '-'}\n📊 <b>Alokasi:</b> ${modeInfo}${
        rec.notes ? `\n📝 <b>Catatan:</b> ${rec.notes}` : ''
      }`;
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

    let header = '';
    if (payload.type === 'INSERT') {
      header = isIncome ? `💚 <b>PEMASUKAN BARU</b>` : `❤️ <b>PENGELUARAN BARU</b>`;
    } else if (payload.type === 'UPDATE') {
      header = isIncome ? `✏️ <b>PEMASUKAN DIEDIT</b>` : `✏️ <b>PENGELUARAN DIEDIT</b>`;
    } else {
      header = isIncome ? `🗑️ <b>PEMASUKAN DIHAPUS</b>` : `🗑️ <b>PENGELUARAN DIHAPUS</b>`;
    }

    const caption = [
      header,
      family?.name ? `🏠 <b>Keluarga:</b> ${family.name}` : '',
      `💰 <b>Nominal:</b> ${amountFormatted}`,
      `📅 <b>Tanggal:</b> ${dateStr}`,
      detailLine,
      payload.type !== 'DELETE'
        ? rec.receipt_url
          ? `📎 <i>Bukti nota terlampir</i>`
          : `📎 <i>Tanpa bukti nota</i>`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    let signedPhotoUrl: string | null = null;
    if (payload.type !== 'DELETE' && rec.receipt_url) {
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
