import { readFile } from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Partner photos are written to disk by the pms service; this serves them.
const UPLOAD_DIR = process.env.UPLOAD_DIR || '/home/awsclint/Naploo-uploads';
const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export async function GET(_req: Request, { params }: { params: { file: string } }) {
  const m = /^[a-f0-9]{32}\.(jpg|png|webp)$/.exec(params.file);
  if (!m) return new NextResponse('Not found', { status: 404 });
  try {
    const data = await readFile(path.join(UPLOAD_DIR, params.file));
    return new NextResponse(data, {
      headers: {
        'Content-Type': TYPES[m[1]],
        'Cache-Control': 'public, max-age=31536000, immutable', // names are random and never reused
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}
