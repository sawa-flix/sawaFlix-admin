'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Film, ImageIcon, Info, Link2, ListVideo, Loader2, Lock, Music2, Tag } from 'lucide-react';
import { listOrganizationContent, type StudioContentItem } from '@/app/actions/studio';
import { organizationName, useStudio } from '@/components/Studio/StudioShell';
import {
  Field,
  Notice,
  PageHeader,
  Pill,
  SectionCard,
  Segmented,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
  studioApi,
} from '@/components/Studio/ui';

const CATEGORIES = ['Culture', 'Music', 'Sport', 'Comedy', 'News', 'Geography/Nature'];

type ContentType = 'video' | 'audio';
type Format = 'short' | 'standard' | 'long';
type Visibility = 'public' | 'unlisted' | 'private';

const emptyForm = {
  title: '',
  description: '',
  category: CATEGORIES[0],
  contentType: 'video' as ContentType,
  format: 'standard' as Format,
  visibility: 'public' as Visibility,
  mediaUrl: '',
  mediaPath: '',
  coverUrl: '',
  minutes: '',
  seconds: '',
  tags: '',
};

function isUrl(value: string, httpsOnly = false) {
  try {
    const url = new URL(value);
    return httpsOnly ? url.protocol === 'https:' : url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

/** Storage path suggested from the media URL: its path without the leading slash. */
function pathFromUrl(value: string) {
  try {
    return decodeURIComponent(new URL(value).pathname).replace(/^\/+/, '');
  } catch {
    return '';
  }
}

function formatDate(value: string | null) {
  if (!value) return '';
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function StudioUploadPage() {
  const { organization, canPublish } = useStudio();
  const [form, setForm] = useState(emptyForm);
  const [pathEdited, setPathEdited] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);
  const [recent, setRecent] = useState<StudioContentItem[] | null>(null);

  const set = <K extends keyof typeof emptyForm>(key: K, value: (typeof emptyForm)[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const loadRecent = useCallback(async () => {
    const result = await listOrganizationContent(organization.id);
    setRecent(result.items);
  }, [organization.id]);

  useEffect(() => {
    loadRecent();
  }, [loadRecent]);

  const onMediaUrlChange = (value: string) => {
    setForm(prev => ({ ...prev, mediaUrl: value, mediaPath: pathEdited ? prev.mediaPath : pathFromUrl(value) }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFeedback(null);

    const tags = form.tags.split(',').map(t => t.trim()).filter(Boolean);
    const duration = (Number(form.minutes) || 0) * 60 + (Number(form.seconds) || 0);
    const problems = [
      !form.title.trim() && 'a title',
      !isUrl(form.mediaUrl.trim(), true) && 'a media URL starting with https://',
      !form.mediaPath.trim() && 'a storage path',
      form.coverUrl.trim() && !isUrl(form.coverUrl.trim()) && 'a valid cover image URL',
      duration <= 0 && 'a duration',
    ].filter(Boolean) as string[];
    if (problems.length) {
      const list = problems.length > 1 ? `${problems.slice(0, -1).join(', ')} and ${problems.at(-1)}` : problems[0];
      setFeedback({ tone: 'error', message: `Please add ${list}.` });
      return;
    }

    setSubmitting(true);
    try {
      await studioApi(`/api/organizations/${organization.id}/content`, {
        method: 'POST',
        body: {
          title: form.title.trim(),
          description: form.description.trim(),
          category: form.category,
          content_type: form.contentType,
          format: form.format,
          media_url: form.mediaUrl.trim(),
          media_path: form.mediaPath.trim(),
          ...(form.coverUrl.trim() ? { cover_url: form.coverUrl.trim() } : {}),
          duration,
          visibility: form.visibility,
          tags,
        },
      });
      setFeedback({ tone: 'success', message: `“${form.title.trim()}” was published to ${organizationName(organization)}.` });
      setForm(emptyForm);
      setPathEdited(false);
      loadRecent();
    } catch (err) {
      setFeedback({ tone: 'error', message: err instanceof Error ? err.message : 'Publishing failed. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (!canPublish) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-slate-200/90 bg-white p-8 text-center shadow-xs">
        <span className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500">
          <Lock size={18} />
        </span>
        <h1 className="text-sm font-bold text-slate-900">Viewers can&apos;t publish</h1>
        <p className="mt-1 text-xs text-slate-500">Ask your organization owner to make you an editor or manager.</p>
        <Link href="/studio/team" className={`${secondaryButtonClass} mt-5`}>View team</Link>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Upload Content"
        description={`Publish videos and audio to the SawaFlix catalog as ${organizationName(organization)}.`}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <form onSubmit={handleSubmit} className="space-y-6 xl:col-span-2" noValidate>
          <SectionCard title="Media" description="Where the file is hosted. It must already be uploaded." icon={<Link2 size={16} />}>
            <div className="space-y-4">
              <Field label="Content type">
                <Segmented
                  label="Content type"
                  value={form.contentType}
                  onChange={value => set('contentType', value)}
                  options={[
                    { value: 'video', label: 'Video' },
                    { value: 'audio', label: 'Audio' },
                  ]}
                />
              </Field>

              <Field label="Media URL" htmlFor="media-url" required hint="Public HTTPS link to the video or audio file.">
                <input
                  id="media-url"
                  type="url"
                  inputMode="url"
                  value={form.mediaUrl}
                  onChange={e => onMediaUrlChange(e.target.value)}
                  placeholder="https://cdn.example.com/videos/episode-01.mp4"
                  className={inputClass}
                />
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Storage path" htmlFor="media-path" required hint="Filled in from the URL. Edit it if your storage uses another key.">
                  <input
                    id="media-path"
                    value={form.mediaPath}
                    onChange={e => {
                      setPathEdited(true);
                      set('mediaPath', e.target.value);
                    }}
                    placeholder="videos/episode-01.mp4"
                    className={`${inputClass} font-mono`}
                  />
                </Field>
                <Field label="Duration" required>
                  <div className="flex items-center gap-2">
                    <input
                      aria-label="Minutes"
                      type="number"
                      min={0}
                      value={form.minutes}
                      onChange={e => set('minutes', e.target.value)}
                      placeholder="0"
                      className={`${inputClass} text-center`}
                    />
                    <span className="text-[11px] font-semibold text-slate-400">min</span>
                    <input
                      aria-label="Seconds"
                      type="number"
                      min={0}
                      max={59}
                      value={form.seconds}
                      onChange={e => set('seconds', e.target.value)}
                      placeholder="00"
                      className={`${inputClass} text-center`}
                    />
                    <span className="text-[11px] font-semibold text-slate-400">sec</span>
                  </div>
                </Field>
              </div>

              <Field label="Cover image URL" htmlFor="cover-url" hint="Optional thumbnail shown in the catalog.">
                <div className="flex gap-3">
                  <div className="flex h-[42px] w-[74px] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-slate-300">
                    {isUrl(form.coverUrl.trim()) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={form.coverUrl.trim()} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <ImageIcon size={16} />
                    )}
                  </div>
                  <input
                    id="cover-url"
                    type="url"
                    inputMode="url"
                    value={form.coverUrl}
                    onChange={e => set('coverUrl', e.target.value)}
                    placeholder="https://cdn.example.com/covers/episode-01.jpg"
                    className={inputClass}
                  />
                </div>
              </Field>
            </div>
          </SectionCard>

          <SectionCard title="Details" description="How the content appears to viewers." icon={<Tag size={16} />}>
            <div className="space-y-4">
              <Field label="Title" htmlFor="title" required>
                <input
                  id="title"
                  value={form.title}
                  maxLength={255}
                  onChange={e => set('title', e.target.value)}
                  placeholder="Title shown on the platform"
                  className={inputClass}
                />
              </Field>

              <Field label="Description" htmlFor="description">
                <textarea
                  id="description"
                  rows={4}
                  value={form.description}
                  maxLength={10000}
                  onChange={e => set('description', e.target.value)}
                  placeholder="What is this about?"
                  className={`${inputClass} resize-y`}
                />
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Category" htmlFor="category" required>
                  <select id="category" value={form.category} onChange={e => set('category', e.target.value)} className={inputClass}>
                    {CATEGORIES.map(c => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Tags" htmlFor="tags" hint="Separate with commas.">
                  <input
                    id="tags"
                    value={form.tags}
                    onChange={e => set('tags', e.target.value)}
                    placeholder="makossa, live, douala"
                    className={inputClass}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Format">
                  <Segmented
                    label="Format"
                    value={form.format}
                    onChange={value => set('format', value)}
                    options={[
                      { value: 'short', label: 'Short' },
                      { value: 'standard', label: 'Standard' },
                      { value: 'long', label: 'Long' },
                    ]}
                  />
                </Field>
                <Field label="Visibility">
                  <Segmented
                    label="Visibility"
                    value={form.visibility}
                    onChange={value => set('visibility', value)}
                    options={[
                      { value: 'public', label: 'Public' },
                      { value: 'unlisted', label: 'Unlisted' },
                      { value: 'private', label: 'Private' },
                    ]}
                  />
                </Field>
              </div>
            </div>
          </SectionCard>

          <div className="space-y-3">
            {feedback && <Notice tone={feedback.tone}>{feedback.message}</Notice>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setForm(emptyForm);
                  setPathEdited(false);
                  setFeedback(null);
                }}
                disabled={submitting}
                className={secondaryButtonClass}
              >
                Clear form
              </button>
              <button type="submit" disabled={submitting} className={primaryButtonClass}>
                {submitting && <Loader2 size={14} className="animate-spin" />}
                {submitting ? 'Publishing…' : 'Publish now'}
              </button>
            </div>
          </div>
        </form>

        <div className="space-y-6">
          <SectionCard title="Recently published" description="Latest content from your organization." icon={<ListVideo size={16} />}>
            {recent === null ? (
              <div className="flex justify-center py-6">
                <Loader2 size={18} className="animate-spin text-slate-300" />
              </div>
            ) : recent.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-[11px] text-slate-400">
                Nothing published yet.
              </p>
            ) : (
              <ul className="-my-2 divide-y divide-slate-100">
                {recent.map(item => (
                  <li key={item.id} className="flex items-center gap-3 py-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
                      {item.content_type === 'audio' ? <Music2 size={14} /> : <Film size={14} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900">{item.title}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {[item.category, formatDate(item.created_at)].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <Pill tone={item.visibility === 'public' ? 'emerald' : 'slate'}>{item.visibility ?? 'public'}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-start gap-2.5">
              <Info size={15} className="mt-px shrink-0 text-slate-400" />
              <div className="space-y-1.5 text-[11px] leading-relaxed text-slate-500">
                <p>Owners, managers and editors can publish. Content is added to the catalog with the visibility you choose.</p>
                <p>Publishing is checked against your current membership every time, so removed members lose access immediately.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
