import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CATEGORIES } from './CategoryFields';

// Field names deliberately match two existing contracts so this doesn't
// need remapping later:
//  - sawaflix-app's `Movie` type (seriesTitle, seasonNumber, episodeNumber,
//    episodeTitle) — components/Movie/types.ts
//  - the proposed managed_seasons.season_number / managed_episodes
//    (episode_number, title) schema in sawaflix-app/docs/movie-page-design.md
//
// `category` lives here, once per series, instead of in the per-episode
// CategoryFields step — a series has one cultural classification (tribe,
// region, event type, etc.), and re-asking every episode to re-select it
// was the single biggest source of redundant fields admins were hitting.
// The deep taxonomy fields themselves stay in CategoryFields for
// standalone movies/videos, where there's no series to inherit from.
const seriesDetailsSchema = z.object({
  seriesTitle: z.string().trim().min(1, 'Series title is required').max(100),
  category: z.enum(CATEGORIES, { message: 'Required' }),
  seasonNumber: z.number().int('Season must be a whole number').min(1, 'Season must be 1 or higher'),
  episodeNumber: z.number().int('Episode must be a whole number').min(1, 'Episode must be 1 or higher'),
  episodeTitle: z.string().trim().min(1, 'Episode title is required').max(100),
});

export type SeriesDetailsFormData = z.infer<typeof seriesDetailsSchema>;

interface SeriesDetailsFormProps {
  initialData: Partial<SeriesDetailsFormData>;
  /** Mock stand-in for a real "existing series" lookup — matches the
   * cultural-heritage content already used elsewhere in this wizard. */
  existingSeries?: string[];
  onNext: (data: SeriesDetailsFormData) => void;
  onBack: () => void;
}

const DEFAULT_EXISTING_SERIES = [
  'Ancestral Masks of the Grassfields',
  'Royal Drums of Bamum',
  'Highlanders of Oku',
];

export const SeriesDetailsForm: React.FC<SeriesDetailsFormProps> = ({
  initialData,
  existingSeries = DEFAULT_EXISTING_SERIES,
  onNext,
  onBack,
}) => {
  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<SeriesDetailsFormData>({
    resolver: zodResolver(seriesDetailsSchema),
    defaultValues: {
      seriesTitle: initialData.seriesTitle || '',
      category: initialData.category || 'Culture',
      seasonNumber: initialData.seasonNumber || 1,
      episodeNumber: initialData.episodeNumber || 1,
      episodeTitle: initialData.episodeTitle || '',
    },
    mode: 'onChange',
  });

  return (
    <form onSubmit={handleSubmit(onNext)} className="space-y-6 animate-in fade-in zoom-in-95 duration-200">
      <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 shadow-xs text-left space-y-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Series &amp; Episode Details</h2>
          <p className="text-xs text-slate-500 mt-1">
            This groups the upload under a series so viewers see it in the right season and order.
          </p>
        </div>

        {/* Series title */}
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1.5">Series Title *</label>
          <input
            type="text"
            list="existing-series"
            placeholder="e.g. Ancestral Masks of the Grassfields"
            className={`w-full px-3.5 py-2.5 rounded-xl border ${
              errors.seriesTitle ? 'border-rose-400 ring-1 ring-rose-400/20' : 'border-slate-200 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10'
            } bg-white text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none transition-all`}
            {...register('seriesTitle')}
          />
          <datalist id="existing-series">
            {existingSeries.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <p className="text-[11px] text-slate-400 mt-1">
            Matches an existing series automatically, or starts a new one if it&apos;s not in the list.
          </p>
          {errors.seriesTitle && <p className="text-[11px] text-rose-500 mt-1">{errors.seriesTitle.message}</p>}
        </div>

        {/* Category — asked once per series, not per episode */}
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1.5">Category *</label>
          <select
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-all cursor-pointer"
            {...register('category')}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <p className="text-[11px] text-slate-400 mt-1">
            Applies to every episode in this series — you won&apos;t be asked again per episode.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1.5">Season Number *</label>
            <input
              type="number"
              min={1}
              className={`w-full px-3.5 py-2.5 rounded-xl border ${
                errors.seasonNumber ? 'border-rose-400 ring-1 ring-rose-400/20' : 'border-slate-200 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10'
              } bg-white text-slate-900 text-sm focus:outline-none transition-all`}
              {...register('seasonNumber', { valueAsNumber: true })}
            />
            {errors.seasonNumber && <p className="text-[11px] text-rose-500 mt-1">{errors.seasonNumber.message}</p>}
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1.5">Episode Number *</label>
            <input
              type="number"
              min={1}
              className={`w-full px-3.5 py-2.5 rounded-xl border ${
                errors.episodeNumber ? 'border-rose-400 ring-1 ring-rose-400/20' : 'border-slate-200 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10'
              } bg-white text-slate-900 text-sm focus:outline-none transition-all`}
              {...register('episodeNumber', { valueAsNumber: true })}
            />
            {errors.episodeNumber && <p className="text-[11px] text-rose-500 mt-1">{errors.episodeNumber.message}</p>}
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1.5">Episode Title *</label>
          <input
            type="text"
            placeholder="e.g. The Return of the Elders"
            className={`w-full px-3.5 py-2.5 rounded-xl border ${
              errors.episodeTitle ? 'border-rose-400 ring-1 ring-rose-400/20' : 'border-slate-200 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10'
            } bg-white text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none transition-all`}
            {...register('episodeTitle')}
          />
          <p className="text-[11px] text-slate-400 mt-1">
            Shown in the episode guide — separate from the file title you&apos;ll set next.
          </p>
          {errors.episodeTitle && <p className="text-[11px] text-rose-500 mt-1">{errors.episodeTitle.message}</p>}
        </div>
      </div>

      <div className="flex justify-between items-center pt-2">
        <button
          type="button"
          className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
          onClick={onBack}
        >
          ← Back
        </button>
        <button
          type="submit"
          className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          disabled={!isValid}
        >
          Continue to File →
        </button>
      </div>
    </form>
  );
};
