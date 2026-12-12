'use client';

import { useEffect, useState } from 'react';
import { Loader2, ImageIcon, Plus, X, Star, Trash2 } from 'lucide-react';
import PortalShell from '../_lib/PortalShell';
import { pmsQloApi, type HotelImage } from '../_lib/pms-api-qlo';
import { cn } from '@/lib/utils';

const CATEGORIES = ['room', 'exterior', 'restaurant', 'amenity', 'other'] as const;

export default function GalleryPage() {
  return <PortalShell><Body /></PortalShell>;
}

function Body() {
  const [images, setImages] = useState<HotelImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [filterCat, setFilterCat] = useState<string>('all');

  async function load() {
    setLoading(true);
    const r = await pmsQloApi.listGallery();
    setLoading(false);
    if (r.data?.images) setImages(r.data.images);
  }
  useEffect(() => { load(); }, []);

  const filtered = filterCat === 'all' ? images : images.filter((i) => i.category === filterCat);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] leading-tight">Photo gallery</h1>
          <p className="text-[15px] text-slate-500 mt-1">Photos shown on your property page. Star one as the cover image.</p>
        </div>
        <button onClick={() => setShowModal(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary-600 to-teal-600 text-white text-[15px] font-semibold">
          <Plus className="w-4 h-4" /> Add photo
        </button>
      </div>

      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setFilterCat('all')} className={cn('px-3.5 py-2.5 rounded-lg text-[14px] font-medium', filterCat === 'all' ? 'bg-primary-600 text-white' : 'bg-white border border-gray-200 text-slate-600')}>All ({images.length})</button>
        {CATEGORIES.map((c) => {
          const count = images.filter((i) => i.category === c).length;
          return (
            <button key={c} onClick={() => setFilterCat(c)} className={cn('px-3.5 py-2.5 rounded-lg text-[14px] font-medium capitalize', filterCat === c ? 'bg-primary-600 text-white' : 'bg-white border border-gray-200 text-slate-600')}>
              {c} ({count})
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center"><Loader2 className="w-6 h-6 animate-spin text-primary-600 mx-auto" /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
          <ImageIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-[15px] text-slate-500">No photos yet. Add your first one: it becomes the cover on your property page.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {filtered.map((img) => (
            <div key={img.id} className="bg-white border border-gray-200 rounded-2xl overflow-hidden group relative">
              <div className="aspect-video bg-slate-100 overflow-hidden">
                <img src={img.url} alt={img.alt_text || img.caption || 'Hotel image'} className="w-full h-full object-cover" />
              </div>
              {img.is_cover && (
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-amber-400 text-white text-[13px] font-bold flex items-center gap-1"><Star className="w-4 h-4 fill-white" />Cover</span>
              )}
              <div className="p-3">
                <div className="text-[14px] font-semibold text-slate-900 truncate">{img.caption || '—'}</div>
                <div className="text-[13px] text-slate-500 mt-0.5 capitalize">{img.category || 'other'}</div>
                <div className="flex gap-2 mt-2">
                  {!img.is_cover && (
                    <button onClick={async () => { await pmsQloApi.setCover(img.id); load(); }} className="text-[14px] py-2 text-amber-700 hover:underline">Set cover</button>
                  )}
                  <button onClick={async () => { if (confirm('Delete this image?')) { await pmsQloApi.deleteImage(img.id); load(); } }} className="p-2.5 text-red-600 hover:underline ml-auto" aria-label="Delete image"><Trash2 className="w-4 h-4 inline" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && <UploadModal onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); load(); }} />}
    </div>
  );
}

// Shrink a photo in the browser before upload: max 1600 px on the long side, JPEG. Keeps uploads small and fast on mobile data.
async function shrinkPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

function UploadModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [preview, setPreview] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<typeof CATEGORIES[number]>('room');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function pick(file: File | undefined) {
    setError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Choose a photo (JPG, PNG or WebP).'); return; }
    try {
      setPreview(await shrinkPhoto(file));
    } catch {
      setError('This photo could not be read. Try a JPG or PNG.');
    }
  }

  async function save() {
    if (!preview) { setError('Choose a photo first.'); return; }
    setBusy(true);
    const r = await pmsQloApi.uploadPhoto({ dataUrl: preview, caption, category });
    setBusy(false);
    if (!r.data?.success) { setError(r.error || r.data?.message || 'Upload failed. Please try again.'); return; }
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl p-5 w-full max-w-md shadow-xl max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-slate-900">Add photo</h3>
          <button onClick={onClose} aria-label="Close"><X className="w-5 h-5 text-slate-500" /></button>
        </div>
        <div className="space-y-3">
          <label className="block">
            <span className="block text-[13px] text-slate-500 font-semibold mb-1">Photo</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(e.target.files?.[0])} className="block w-full text-[15px] file:mr-3 file:px-4 file:py-2.5 file:rounded-lg file:border-0 file:bg-primary-50 file:text-primary-700 file:font-semibold" />
            <p className="text-[13px] text-slate-500 mt-1">Pick a clear, well-lit photo. It is resized before upload.</p>
          </label>
          {preview && (
            <div className="aspect-video bg-slate-100 rounded-lg overflow-hidden">
              <img src={preview} alt="Preview" className="w-full h-full object-cover" />
            </div>
          )}
          <label className="block">
            <span className="block text-[13px] text-slate-500 font-semibold mb-1">Caption (optional)</span>
            <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={120} placeholder="Lower pod with reading light" className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-[15px] focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </label>
          <div>
            <span className="block text-[13px] text-slate-500 font-semibold mb-1">Category</span>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORIES.map((c) => (
                <button key={c} onClick={() => setCategory(c)} className={cn('p-2.5 rounded-lg text-[14px] border capitalize', category === c ? 'border-primary-500 bg-primary-50' : 'border-gray-200')}>{c}</button>
              ))}
            </div>
          </div>
          {error && <p className="text-[13px] text-red-600" role="alert">{error}</p>}
        </div>
        <button onClick={save} disabled={busy || !preview} className="w-full mt-4 px-5 py-3 rounded-xl bg-gradient-to-r from-primary-600 to-teal-600 text-white font-semibold disabled:opacity-60">
          {busy ? 'Uploading' : 'Upload photo'}
        </button>
      </div>
    </div>
  );
}
