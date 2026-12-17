<?php

namespace App\Services\Review;

use App\Models\AgencyReview;
use App\Models\User;
use App\Notifications\ReviewEditedNotification;
use App\Repositories\AuditLogRepository;
use App\Repositories\Review\SystemReviewRepository;
use App\Support\ReviewIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Validation\ValidationException;

class SystemReviewService
{
    public function __construct(private SystemReviewRepository $reviews, private AuditLogRepository $audit) {}

    /** @return LengthAwarePaginator<int, AgencyReview> */
    public function list(ReviewIndexFilters $filters): LengthAwarePaginator
    {
        return $this->reviews->paginate($filters);
    }

    /** @return array{average: ?float, live: int, five_star_share: int, hidden: int} */
    public function kpis(): array
    {
        return $this->reviews->kpis();
    }

    public function update(User $actor, int $id, int $rating, ?string $text, string $reason, bool $notify, string $ipAddress): AgencyReview
    {
        $review = $this->reviews->findForModeration($id);
        if ($review->trashed()) {
            throw ValidationException::withMessages(['reason' => __('Restore the review first.')]);
        }

        $changes = array_filter([
            'rating' => $review->rating === $rating ? null : ['from' => $review->rating, 'to' => $rating],
            'review_text' => $review->review_text === $text ? null : ['from' => $review->review_text, 'to' => $text],
        ]);
        if ($changes === []) {
            throw ValidationException::withMessages(['reason' => __('Nothing to save.')]);
        }

        $this->reviews->save($review, [
            'rating' => $rating, 'review_text' => $text, 'edited_at' => now(), 'edited_by_user_id' => $actor->id,
        ]);
        $this->audit->recordReviewChange($actor, 'edited', $review, ['reason' => $reason, ...$changes], $ipAddress);

        if ($notify && $review->applicant !== null && ! $review->applicant->trashed()) {
            $review->applicant->notify(new ReviewEditedNotification($review, $reason));
        }

        return $review;
    }

    public function changeStatus(User $actor, int $id, string $action, ?string $reason, string $ipAddress): AgencyReview
    {
        $review = $this->reviews->findForModeration($id);
        $archived = $review->trashed();
        $hidden = $review->hidden_at !== null;
        $hiddenReason = $review->hidden_reason;

        if ($archived && in_array($action, ['hide', 'unhide'], true)) {
            throw ValidationException::withMessages(['action' => __('Restore the review first.')]);
        }

        if ($action === 'restore' && $archived && $this->reviews->hasNewerReview($review)) {
            throw ValidationException::withMessages(['action' => __('This applicant has written a newer review. Archive that one first.')]);
        }

        match (true) {
            $action === 'hide' && ! $hidden => $this->reviews->save($review, [
                'hidden_at' => now(), 'hidden_by_user_id' => $actor->id, 'hidden_reason' => $reason,
            ]),
            $action === 'unhide' && $hidden => $this->reviews->save($review, [
                'hidden_at' => null, 'hidden_by_user_id' => null, 'hidden_reason' => null,
            ]),
            $action === 'archive' && ! $archived => $this->reviews->archive($review),
            $action === 'restore' && $archived => $this->reviews->restore($review),
            default => throw ValidationException::withMessages(['action' => __('That change doesn’t fit this review’s status.')]),
        };

        $this->audit->recordReviewChange($actor, match ($action) {
            'hide' => 'hidden', 'unhide' => 'unhidden', 'archive' => 'archived', default => 'restored',
        }, $review, match ($action) {
            'hide' => ['reason' => $reason],
            'unhide' => ['was_hidden_for' => $hiddenReason],
            default => [],
        }, $ipAddress);

        return $review;
    }
}
