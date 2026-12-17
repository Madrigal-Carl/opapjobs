import { useForm } from '@inertiajs/react';
import { Star } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { FormTextarea } from '@/components/form/form-textarea';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { review as saveReview } from '@/routes/agencies';

export type OwnReview = {
    /** Only applicants who applied to one of the agency's jobs can review it. */
    canReview: boolean;
    /** A moderator hid it, so it can't be changed. */
    hidden: boolean;
    rating: number | null;
    comment: string | null;
};

const cardClasses =
    'mt-7 rounded-md border border-[var(--line)] bg-white p-6 shadow-sm sm:p-8';

/** The applicant's one review of an agency: write it, change it, or see why they can't. */
export function AgencyReviewForm({
    slug,
    ownReview,
    onSeeJobs,
}: {
    slug: string;
    ownReview: OwnReview;
    onSeeJobs: () => void;
}) {
    const form = useForm({
        rating: ownReview.rating ?? 0,
        comment: ownReview.comment ?? '',
    });
    const [hoverRating, setHoverRating] = useState(0);
    const shownRating = hoverRating || form.data.rating;
    const isNew = ownReview.rating === null;

    if (ownReview.hidden || !ownReview.canReview) {
        return (
            <div className={cardClasses} data-testid="review-unavailable">
                <p className="text-base leading-7 text-[var(--navy)]">
                    {ownReview.hidden
                        ? 'Our team has hidden your review, so other people can’t see it and it can’t be changed.'
                        : 'You can review this agency after you apply to one of its jobs.'}
                </p>
                {!ownReview.hidden && (
                    <Button
                        variant="secondary"
                        size="md"
                        type="button"
                        className="mt-4"
                        onClick={onSeeJobs}
                    >
                        See jobs
                    </Button>
                )}
            </div>
        );
    }

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        form.put(saveReview.url(slug), {
            preserveScroll: true,
            preserveState: true,
        });
    };

    return (
        <form className={cardClasses} onSubmit={submit} noValidate>
            <h3 className="font-serif text-2xl font-bold tracking-[-0.04em] text-[var(--navy)]">
                {isNew ? 'Rate this agency' : 'Your review'}
            </h3>
            <p className="mt-2 text-base leading-7 text-[var(--slate)]">
                Others will see your first name and last initial.
            </p>
            <fieldset className="mt-4">
                <legend className="sr-only">Your rating</legend>
                <div
                    className="flex items-center gap-1"
                    onMouseLeave={() => setHoverRating(0)}
                >
                    {[1, 2, 3, 4, 5].map((star) => (
                        <label
                            key={star}
                            className="cursor-pointer rounded-sm p-1.5 text-[var(--amber)] focus-within:ring-2 focus-within:ring-[var(--teal)]"
                            onMouseEnter={() => setHoverRating(star)}
                            data-testid={`star-rating-${star}`}
                        >
                            <input
                                type="radio"
                                name="rating"
                                value={star}
                                checked={form.data.rating === star}
                                onChange={() => {
                                    form.setData('rating', star);
                                    form.clearErrors('rating');
                                }}
                                className="sr-only"
                                aria-label={`${star} star${star === 1 ? '' : 's'}`}
                            />
                            <Star
                                size={32}
                                fill={
                                    star <= shownRating
                                        ? 'currentColor'
                                        : 'none'
                                }
                                aria-hidden="true"
                            />
                        </label>
                    ))}
                </div>
                <InputError message={form.errors.rating} className="mt-2" />
            </fieldset>
            <FormTextarea
                id="review-comment"
                label="Your experience"
                required
                maxLength={1000}
                className="mt-5"
                textareaClassName="min-h-32 resize-y text-base"
                placeholder="What was it like to deal with this agency?"
                value={form.data.comment}
                onChange={(event) => {
                    form.setData('comment', event.target.value);
                    form.clearErrors('comment');
                }}
                error={form.errors.comment}
                data-testid="textarea-review-comment"
            />
            <Button
                variant="primary"
                size="md"
                className="mt-6"
                type="submit"
                loading={form.processing}
                data-testid="button-submit-review"
            >
                {isNew ? 'Post review' : 'Save changes'}
            </Button>
        </form>
    );
}
