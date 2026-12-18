import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

export async function POST(request: Request) {
  // 1. Strict auth guard
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // 2. If GEMINI_API_KEY is not configured, instruct client to use built-in local OCR
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({
      configured: false,
      mode: 'local_ocr_fallback',
    });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('receipt');
    const categoriesRaw = formData.get('categories');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Missing receipt image file.' },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: 'Unsupported image type. Use JPEG, PNG, WebP, or HEIC.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: 'Image is too large (max 5 MB).' },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const base64Data = Buffer.from(bytes).toString('base64');

    const categoryNames =
      typeof categoriesRaw === 'string' ? categoriesRaw.slice(0, 400) : '';

    const prompt = `Extract receipt details as strict JSON with keys:
- "amount": number or null (final total paid)
- "merchantName": string or null (store/merchant name)
- "date": string or null (YYYY-MM-DD format)
- "suggestedCategoryName": string or null (pick the closest match from: ${categoryNames || 'Food, Transport, Utilities, Entertainment, Rent'})
Return ONLY valid JSON without markdown fences.`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: file.type,
                    data: base64Data,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      return NextResponse.json({
        configured: true,
        mode: 'local_ocr_fallback',
        warning: 'Gemini API request failed; falling back to local OCR.',
      });
    }

    const payload = await geminiRes.json();
    const rawText: string | undefined =
      payload?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      return NextResponse.json({
        configured: true,
        mode: 'local_ocr_fallback',
      });
    }

    const parsed = JSON.parse(rawText);
    return NextResponse.json({
      configured: true,
      mode: 'gemini',
      amount: typeof parsed.amount === 'number' ? parsed.amount : null,
      merchantName:
        typeof parsed.merchantName === 'string' ? parsed.merchantName : null,
      date: typeof parsed.date === 'string' ? parsed.date : null,
      suggestedCategoryName:
        typeof parsed.suggestedCategoryName === 'string'
          ? parsed.suggestedCategoryName
          : null,
    });
  } catch {
    return NextResponse.json({
      configured: true,
      mode: 'local_ocr_fallback',
      warning: 'Could not parse receipt via server; falling back to local OCR.',
    });
  }
}
