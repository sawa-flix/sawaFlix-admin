'use client';

import React, { useState } from 'react';
import { 
  fetchOEmbed, 
  saveAdminContent,
  presignAdminUpload,
  confirmAdminUpload
} from '@/services/adminContentService';
import { useAdminNotifications } from '@/contexts/AdminNotificationContext';
import { 
  Youtube, 
  FileVideo, 
  UploadCloud,
  Check, 
  Loader2, 
  MapPin, 
  Tags,
  Play
} from 'lucide-react';

const REGIONS = [
  'National', 'Douala', 'Yaoundé', 'Bamenda', 'Garoua', 
  'Bafoussam', 'Limbe', 'Buea', 'Maroua', 'Ngaoundéré', 'Kumba'
];

export default function ContentUploadForm({ onSaved }: { onSaved?: () => void }) {
  // Toggle State
  const [uploadType, setUploadType] = useState<'youtube' | 'native'>('youtube');

  // Form State
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<'Music' | 'Video' | 'Comedy' | 'Documentary'>('Music');
  const [genre, setGenre] = useState('');
  const [region, setRegion] = useState('National');

  // UI / Logic State
  const [oembedLoading, setOembedLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  
  // YouTube details preview
  const [youtubePreview, setYoutubePreview] = useState<{
    title: string;
    author_name: string;
    thumbnail_url: string;
  } | null>(null);

  const { addNotification } = useAdminNotifications();

  const getYouTubeId = (url: string) => {
    const regExp = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/(watch\?v=|embed\/|v\/)?([a-zA-Z0-9_-]{11})/;
    const match = url.match(regExp);
    return match ? match[5] : null;
  };

  const handleUrlChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setYoutubeUrl(val);
    setError(null);
    setYoutubePreview(null);

    const videoId = getYouTubeId(val);
    if (videoId) {
      setOembedLoading(true);
      try {
        const data = await fetchOEmbed(val);
        setTitle(data.title);
        setYoutubePreview({
          title: data.title,
          author_name: data.author_name,
          thumbnail_url: data.thumbnail_url
        });
      } catch (err: any) {
        setError(err.message || 'Failed to auto-fetch details. You can still fill title manually.');
      } finally {
        setOembedLoading(false);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setVideoFile(file);
      setTitle(file.name.split('.')[0]); // auto-fill title
      setError(null);
    }
  };

  const handleSubmit = async (status: 'draft' | 'published') => {
    setError(null);
    setSuccess(false);

    if (!title.trim()) {
      setError('Please specify a title.');
      return;
    }
    if (!genre.trim()) {
      setError('Please provide a genre.');
      return;
    }

    if (uploadType === 'youtube') {
      if (!youtubeUrl || !getYouTubeId(youtubeUrl)) {
        setError('Please provide a valid YouTube URL.');
        return;
      }
      
      setSaving(true);
      try {
        await saveAdminContent({
          youtube_url: youtubeUrl,
          title,
          thumbnail_url: youtubePreview?.thumbnail_url || 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=320&h=180&fit=crop',
          author_name: youtubePreview?.author_name || 'Admin Curated',
          category,
          genre,
          region,
          status
        });
        finishSubmit(status);
      } catch (err: any) {
        setError(err.message || 'Failed to save content.');
        setSaving(false);
      }

    } else {
      // Native File Upload Flow
      if (!videoFile) {
        setError('Please select a video file to upload.');
        return;
      }

      setSaving(true);
      try {
        // 1. Get Presigned URL
        addNotification({ type: 'info', title: 'Upload Starting', message: 'Generating secure upload URL...' });
        const { videoId, uploadUrl } = await presignAdminUpload(videoFile.name, videoFile.type);

        // 2. Upload direct to Cloudflare R2
        addNotification({ type: 'info', title: 'Uploading', message: 'Uploading video file to Sawaflix servers...' });
        const uploadRes = await fetch(uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': videoFile.type },
          body: videoFile
        });

        if (!uploadRes.ok) throw new Error('Direct file upload to Cloudflare failed');

        // 3. Confirm metadata
        await confirmAdminUpload(videoId, {
          title,
          category,
          genre,
          region,
          status,
          source_type: 'native'
        });

        finishSubmit(status);
      } catch (err: any) {
        setError(err.message || 'Upload failed.');
        setSaving(false);
      }
    }
  };

  const finishSubmit = (status: string) => {
    setSuccess(true);
    addNotification({
      type: 'approved',
      title: status === 'published' ? 'Content Published Successfully' : 'Draft Saved Successfully',
      message: `"${title}" has been successfully added to Sawaflix.`
    });

    setYoutubeUrl('');
    setVideoFile(null);
    setTitle('');
    setGenre('');
    setRegion('National');
    setYoutubePreview(null);
    setSaving(false);
    
    if (onSaved) onSaved();
  };

  const inputClass = 'w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-red-300 focus:ring-2 focus:ring-red-100 transition-all';
  const labelClass = 'block text-xs font-semibold text-slate-700 mb-1.5';

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-5 sm:p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center text-red-600">
          <FileVideo size={18} />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">Upload Curated Content</h2>
          <p className="text-xs text-slate-500">Add YouTube links or upload native video files</p>
        </div>
      </div>

      {success && (
        <div className="mb-5 px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-2xl text-xs font-semibold flex items-center gap-2">
          <Check className="shrink-0" size={14} />
          <span>Content has been saved successfully.</span>
        </div>
      )}

      {error && (
        <div className="mb-5 px-3.5 py-2.5 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-xs flex items-start gap-1.5">
          <span className="font-semibold shrink-0">Error:</span>
          <span>{error}</span>
        </div>
      )}

      {/* Upload Type Toggle */}
      <div className="inline-flex w-full sm:w-auto gap-1 mb-6 bg-slate-100 p-1 rounded-xl border border-slate-200">
        {([
          { value: 'youtube', label: 'YouTube Link', icon: <Youtube size={15} /> },
          { value: 'native', label: 'Native Upload', icon: <UploadCloud size={15} /> },
        ] as const).map(opt => (
          <button
            key={opt.value}
            onClick={() => { setUploadType(opt.value); setError(null); }}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              uploadType === opt.value ? 'bg-white text-slate-900 shadow-xs border border-slate-200' : 'text-slate-500 hover:text-slate-900 border border-transparent'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        ))}
      </div>

      <div className="space-y-5">
        {/* URL or File Input based on mode */}
        {uploadType === 'youtube' ? (
          <div>
            <label className={labelClass}>
              YouTube URL <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="https://www.youtube.com/watch?v=..."
                value={youtubeUrl}
                onChange={handleUrlChange}
                className={`${inputClass} pl-10`}
              />
              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                {oembedLoading ? <Loader2 className="animate-spin" size={16} /> : <Youtube size={16} />}
              </div>
            </div>

            {/* Preview */}
            {youtubePreview && (
              <div className="mt-3 flex gap-3 p-3 rounded-2xl border border-slate-200 bg-slate-50/60 max-w-lg">
                <img src={youtubePreview.thumbnail_url} alt="Thumbnail" className="w-36 aspect-video object-cover rounded-xl border border-slate-200 shrink-0" />
                <div className="min-w-0">
                  <a href={youtubeUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-slate-900 hover:text-red-600 line-clamp-2">
                    {youtubePreview.title}
                  </a>
                  <p className="text-xs text-slate-500 mt-0.5">{youtubePreview.author_name}</p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div>
            <label className={labelClass}>
              Video File (MP4) <span className="text-red-500">*</span>
            </label>
            <input
              type="file"
              accept="video/mp4,video/x-m4v,video/*"
              onChange={handleFileChange}
              className="hidden"
              id="file-upload"
            />
            <label
              htmlFor="file-upload"
              className="cursor-pointer w-full flex flex-col items-center justify-center bg-slate-50/60 border border-dashed border-slate-300 hover:border-red-300 hover:bg-red-50/30 rounded-2xl px-4 py-8 text-center transition-all"
            >
              <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 text-slate-400 flex items-center justify-center mb-3">
                <UploadCloud size={20} />
              </div>
              <span className="text-xs font-semibold text-slate-700 bg-white border border-slate-200 px-3.5 py-1.5 rounded-xl hover:bg-slate-50">Browse Files</span>
              <span className="text-xs text-slate-500 mt-2">
                {videoFile ? videoFile.name : 'No file selected yet'}
              </span>
            </label>
          </div>
        )}

        {/* Title */}
        <div>
          <label className={labelClass}>
            Display Title <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            placeholder="Title shown on the platform"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputClass}
          />
        </div>

        {/* Categorization */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className={labelClass}>
              Category <span className="text-red-500">*</span>
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as any)}
              className={`${inputClass} cursor-pointer`}
            >
              <option value="Music">Music</option>
              <option value="Video">Video</option>
              <option value="Comedy">Comedy</option>
              <option value="Documentary">Documentary</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>
              Genre <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="e.g. Makossa, Gospel"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className={`${inputClass} pl-9`}
              />
              <Tags size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          <div>
            <label className={labelClass}>
              Region Tag <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className={`${inputClass} pl-9 cursor-pointer`}
              >
                {REGIONS.map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <MapPin size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex flex-col sm:flex-row justify-end items-center gap-2 pt-5 border-t border-slate-100">
          <button
            onClick={() => handleSubmit('draft')}
            disabled={saving}
            className="w-full sm:w-auto px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            Save as Draft
          </button>
          <button
            onClick={() => handleSubmit('published')}
            disabled={saving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl transition-colors shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="animate-spin" size={14} />
                <span>{uploadType === 'native' ? 'Uploading...' : 'Saving...'}</span>
              </>
            ) : (
              <span>Publish Now</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
