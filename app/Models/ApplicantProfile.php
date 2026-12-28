<?php

namespace App\Models;

use App\Enums\Availability;
use App\Enums\Pathway;
use App\Support\ExperienceSpan;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property Availability|null $availability
 * @property Pathway|null $preferred_pathway
 * @property int $experience_months Months worked in finished stretches (see ExperienceSpan)
 * @property int|null $experience_open_from Month index the current stretch started, or null
 */
class ApplicantProfile extends Model
{
    public $incrementing = false;

    protected $primaryKey = 'user_id';

    protected $fillable = [
        'user_id', 'headline', 'phone_number', 'current_location', 'avatar_path',
        'professional_summary', 'default_cover_letter', 'is_visible_to_agencies',
        'availability', 'preferred_pathway',
    ];

    protected function casts(): array
    {
        return [
            'is_visible_to_agencies' => 'boolean',
            'availability' => Availability::class,
            'preferred_pathway' => Pathway::class,
            'experience_months' => 'integer',
            'experience_open_from' => 'integer',
        ];
    }

    /** Recounts the owner's time worked from their roles. Leaves updated_at alone: this is derived data. */
    public static function syncExperience(int $userId): void
    {
        $span = ExperienceSpan::measure(ApplicantExperience::query()->where('applicant_user_id', $userId)
            ->get(['started_on', 'ended_on'])
            ->map(fn (ApplicantExperience $role): array => [$role->started_on, $role->ended_on]));

        static::query()->whereKey($userId)->toBase()
            ->update(['experience_months' => $span['months'], 'experience_open_from' => $span['open_from']]);
    }

    /** Months worked up to today. */
    public function experienceMonths(): int
    {
        return ExperienceSpan::total($this->experience_months, $this->experience_open_from, now(config('app.local_timezone')));
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class)->withTrashed();
    }

    /**
     * Where the signed-in owner's photo is served, or null without one. The
     * version query busts the browser cache when the photo changes.
     */
    public function avatarUrl(): ?string
    {
        return $this->avatar_path ? route('profile.avatar', ['v' => $this->updated_at?->timestamp]) : null;
    }
}
