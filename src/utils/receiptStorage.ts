import { supabase } from '../lib/supabase';

const MAX_WIDTH = 1280;
const JPEG_QUALITY = 0.75;

async function compressReceiptImage(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = img.width > MAX_WIDTH ? MAX_WIDTH / img.width : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Gagal memproses gambar nota'));
        return;
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Gagal mengompresi gambar nota'));
        },
        'image/jpeg',
        JPEG_QUALITY
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('File gambar tidak valid'));
    };

    img.src = objectUrl;
  });
}

export async function uploadReceiptFile(
  file: File,
  familyId: string,
  type: 'income' | 'expense'
): Promise<string> {
  const compressedBlob = await compressReceiptImage(file);
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  const filePath = `${familyId}/${type}_${Date.now()}_${randomSuffix}.jpg`;

  const { error } = await supabase.storage
    .from('receipts')
    .upload(filePath, compressedBlob, {
      contentType: 'image/jpeg',
      upsert: false,
    });

  if (error) throw error;
  return filePath;
}

export async function deleteReceiptFile(filePath?: string | null): Promise<void> {
  if (!filePath || !filePath.trim()) return;
  const { error } = await supabase.storage.from('receipts').remove([filePath]);
  if (error) {
    console.warn('Gagal menghapus file nota lama:', error.message);
  }
}

export async function getReceiptSignedUrl(
  filePath: string,
  expiresInSeconds = 3600
): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from('receipts')
    .createSignedUrl(filePath, expiresInSeconds);

  if (error) {
    console.error('Gagal mengambil URL nota:', error.message);
    return null;
  }
  return data.signedUrl;
}

export async function getBatchReceiptSignedUrls(
  paths: (string | null | undefined)[],
  expiresInSeconds = 604800
): Promise<Record<string, string>> {
  const validPaths = Array.from(
    new Set(paths.filter((p): p is string => Boolean(p && p.trim())))
  );

  if (validPaths.length === 0) return {};

  const { data, error } = await supabase.storage
    .from('receipts')
    .createSignedUrls(validPaths, expiresInSeconds);

  if (error || !data) {
    console.error('Gagal membuat batch signed URL:', error?.message);
    return {};
  }

  const urlMap: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) {
      urlMap[item.path] = item.signedUrl;
    }
  }
  return urlMap;
}
