<?php

namespace App\Models;

use App\Enums\Pathway;
use Database\Factories\AgencyFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property Pathway $pathway
 * @property Carbon|null $verified_at
 * @property Carbon|null $licence_expires_on The licence is valid through this day, Philippine time
 * @property Carbon|null $suspended_at
 */
class Agency extends Model
{
    /** @use HasFactory<AgencyFactory> */
    use HasFactory;

    use SoftDeletes;

    protected $fillable = [
        'slug', 'agency_name', 'pathway', 'dmw_license_number', 'agency_size',
        'headquarters_city', 'about', 'logo_path', 'year_established',
        'public_phone', 'public_email', 'public_address', 'facebook_url',
        'instagram_url', 'x_url', 'website_url', 'verified_at', 'licence_expires_on',
        'agency_user_limit', 'admin_user_id', 'suspended_at', 'created_by_user_id',
    ];

    protected function casts(): array
    {
        return [
            'pathway' => Pathway::class,
            'year_established' => 'integer',
            'agency_user_limit' => 'integer',
            'verified_at' => 'datetime',
            'licence_expires_on' => 'date',
            'suspended_at' => 'datetime',
        ];
    }

    /** @return HasMany<User, $this> */
    public function staffUsers(): HasMany
    {
        return $this->hasMany(User::class);
    }

    /** @return BelongsTo<User, $this> */
    public function adminUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'admin_user_id')->withTrashed();
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id')->withTrashed();
    }

    /** @return HasMany<Employer, $this> */
    public function employers(): HasMany
    {
        return $this->hasMany(Employer::class);
    }

    /** @return HasMany<AgencyReview, $this> */
    public function reviews(): HasMany
    {
        return $this->hasMany(AgencyReview::class);
    }

    /** @return HasMany<JobPost, $this> */
    public function jobPosts(): HasMany
    {
        return $this->hasMany(JobPost::class);
    }

    /**
     * Applications on any of this Agency's job posts, whatever the job
     * post's status. Drives the derived hired count (never stored).
     *
     * @return HasManyThrough<Application, JobPost, $this>
     */
    public function applications(): HasManyThrough
    {
        return $this->hasManyThrough(Application::class, JobPost::class);
    }

    /** OPAP checked the DMW licence and it hasn't expired. */
    public function isLicenceVerified(): bool
    {
        return $this->verified_at !== null && ! $this->isLicenceExpired();
    }

    public function isLicenceExpired(): bool
    {
        return $this->licence_expires_on !== null && $this->licence_expires_on->toDateString() < self::licenceDay();
    }

    /** @param Builder<$this> $query */
    #[Scope]
    protected function licenceVerified(Builder $query): void
    {
        $query->whereNotNull('agencies.verified_at')->where(fn (Builder $date) => $date
            ->whereNull('agencies.licence_expires_on')->orWhere('agencies.licence_expires_on', '>=', self::licenceDay()));
    }

    /**
     * Never checked, or checked but expired since.
     *
     * @param  Builder<$this>  $query
     */
    #[Scope]
    protected function licenceNotVerified(Builder $query): void
    {
        $query->where(fn (Builder $either) => $either
            ->whereNull('agencies.verified_at')->orWhere('agencies.licence_expires_on', '<', self::licenceDay()));
    }

    private static function licenceDay(): string
    {
        return now(config('app.local_timezone'))->toDateString();
    }

    /** `archived`, `suspended` or `active`, in that order of precedence. */
    public function statusLabel(): string
    {
        return match (true) {
            $this->trashed() => 'archived',
            $this->suspended_at !== null => 'suspended',
            default => 'active',
        };
    }

    /** Public link to the uploaded logo; the `v` stamp busts caches when it changes. */
    public function logoUrl(): ?string
    {
        return $this->logo_path === null
            ? null
            : route('agencies.logo', ['agency' => $this->id, 'v' => $this->updated_at?->timestamp]);
    }
}
