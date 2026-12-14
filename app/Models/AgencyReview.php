<?php

namespace App\Models;

use App\Models\Scopes\VisibleReviewScope;
use Illuminate\Database\Eloquent\Attributes\ScopedBy;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property Carbon|null $created_at
 * @property Carbon|null $hidden_at
 * @property Carbon|null $edited_at
 * @property string|null $hidden_reason
 */
#[ScopedBy(VisibleReviewScope::class)]
class AgencyReview extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'agency_id', 'applicant_user_id', 'rating', 'review_text',
        'hidden_at', 'hidden_by_user_id', 'hidden_reason', 'edited_at', 'edited_by_user_id',
    ];

    protected function casts(): array
    {
        return ['rating' => 'integer', 'hidden_at' => 'datetime', 'edited_at' => 'datetime'];
    }

    /** @return BelongsTo<Agency, $this> */
    public function agency(): BelongsTo
    {
        return $this->belongsTo(Agency::class)->withTrashed();
    }

    /** @return BelongsTo<User, $this> */
    public function applicant(): BelongsTo
    {
        return $this->belongsTo(User::class, 'applicant_user_id')->withTrashed();
    }

    /** @return BelongsTo<User, $this> */
    public function hiddenBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'hidden_by_user_id')->withTrashed();
    }

    /** @return BelongsTo<User, $this> */
    public function editedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'edited_by_user_id')->withTrashed();
    }
}
