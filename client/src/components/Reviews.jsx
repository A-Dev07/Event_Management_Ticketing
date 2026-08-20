import { useState } from 'react';
import { toast } from 'react-toastify';
import { FiStar, FiTrash2, FiCheckCircle } from 'react-icons/fi';
import { Spinner } from '@/components/Loader';
import { reviewService } from '@/services/social.service';
import { useApi } from '@/hooks/useApi';
import { useAuth } from '@/context/AuthContext';
import { formatDate, initials } from '@/utils/format';

function Stars({ value, size = 'size-4' }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <FiStar
          key={n}
          aria-hidden="true"
          className={`${size} ${n <= value ? 'fill-warning-500 text-warning-500' : 'text-slate-300 dark:text-white/20'}`}
        />
      ))}
    </span>
  );
}

/** Interactive star picker with keyboard support. */
function StarPicker({ value, onChange }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n === 1 ? '' : 's'}`}
          onClick={() => onChange(n)}
          onMouseEnter={() => setHover(n)}
          onMouseLeave={() => setHover(0)}
          className="p-0.5"
        >
          <FiStar
            className={`size-7 transition-colors ${
              n <= shown ? 'fill-warning-500 text-warning-500' : 'text-slate-300 dark:text-white/20'
            }`}
          />
        </button>
      ))}
    </div>
  );
}

/**
 * Review list and submission form for an event.
 *
 * The form only appears for people who can actually review — the API refuses
 * anyone without a confirmed booking, so showing it to everyone would invite
 * a rejection after they'd typed a paragraph.
 */
export default function Reviews({ eventId, canReview }) {
  const { user } = useAuth();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data, loading, refetch } = useApi(() => reviewService.list(eventId, { limit: 20 }), [eventId]);

  const reviews = data?.reviews ?? [];
  const breakdown = data?.meta?.breakdown ?? {};
  const total = data?.meta?.total ?? 0;
  const alreadyReviewed = reviews.some((r) => r.user?._id === user?._id);

  const average = total > 0
    ? Object.entries(breakdown).reduce((sum, [star, n]) => sum + Number(star) * n, 0) / total
    : 0;

  const submit = async (e) => {
    e.preventDefault();

    if (rating === 0) {
      toast.error('Please choose a rating');
      return;
    }

    setSubmitting(true);
    try {
      await reviewService.create(eventId, { rating, comment: comment.trim() || undefined });
      toast.success('Thanks for your review');
      setRating(0);
      setComment('');
      refetch();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not post your review');
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (review) => {
    if (!window.confirm('Delete your review?')) return;

    try {
      await reviewService.remove(review._id);
      toast.success('Review deleted');
      refetch();
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not delete the review');
    }
  };

  return (
    <div className="space-y-6">
      {total > 0 && (
        <div className="card flex flex-wrap items-center gap-8">
          <div className="text-center">
            <p className="text-4xl font-semibold gradient-text">{average.toFixed(1)}</p>
            <Stars value={Math.round(average)} />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {total} review{total === 1 ? '' : 's'}
            </p>
          </div>

          <div className="min-w-48 flex-1 space-y-1">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = breakdown[star] ?? 0;
              const pct = total > 0 ? (count / total) * 100 : 0;

              return (
                <div key={star} className="flex items-center gap-2 text-xs">
                  <span className="w-3 text-slate-500 dark:text-slate-400">{star}</span>
                  <FiStar className="size-3 fill-warning-500 text-warning-500" aria-hidden="true" />
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <div className="h-full rounded-full bg-warning-500" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-6 text-right text-slate-400">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {canReview && !alreadyReviewed && (
        <form onSubmit={submit} className="card space-y-4">
          <h3 className="text-lg">Write a review</h3>

          <StarPicker value={rating} onChange={setRating} />

          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={4}
            maxLength={1000}
            placeholder="How was it? (optional)"
            aria-label="Your review"
            className="input resize-y"
          />

          <div className="flex items-center gap-3">
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? <><Spinner size="sm" className="border-white" /> Posting…</> : 'Post review'}
            </button>
            <span className="text-xs text-slate-400">{comment.length}/1000</span>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-8"><Spinner /></div>
      ) : reviews.length === 0 ? (
        <div className="card text-center text-sm text-slate-500 dark:text-slate-400">
          No reviews yet. {canReview ? 'Be the first to leave one.' : 'Attendees can review after booking.'}
        </div>
      ) : (
        <ul className="space-y-4">
          {reviews.map((r) => (
            <li key={r._id} className="card">
              <div className="mb-2 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {r.user?.avatar ? (
                    <img src={r.user.avatar} alt="" className="size-9 rounded-full object-cover" />
                  ) : (
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-600 to-accent-500 text-xs font-semibold text-white">
                      {initials(r.user?.name ?? '?')}
                    </span>
                  )}

                  <div>
                    <p className="flex items-center gap-2 text-sm font-medium">
                      {r.user?.name}
                      {r.verifiedAttendee && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-success-500/15 px-1.5 py-0.5 text-xs text-success-500">
                          <FiCheckCircle className="size-3" aria-hidden="true" /> Attended
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-400">{formatDate(r.createdAt)}</p>
                  </div>
                </div>

                {r.user?._id === user?._id && (
                  <button
                    type="button" onClick={() => remove(r)}
                    className="btn-ghost p-1.5 text-danger-500" aria-label="Delete your review"
                  >
                    <FiTrash2 className="size-4" />
                  </button>
                )}
              </div>

              <Stars value={r.rating} />

              {r.comment && (
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{r.comment}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
