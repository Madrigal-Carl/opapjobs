<?php

namespace App\Models;

use App\Enums\Permission;
use App\Enums\Role;
use App\Notifications\QueuedResetPassword;
use App\Notifications\QueuedVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\TwoFactorAuthenticatable;
use SensitiveParameter;
use Spatie\Permission\Traits\HasRoles;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property int|null $agency_id
 * @property int|null $created_by_user_id
 * @property Carbon|null $suspended_at
 * @property Carbon|null $last_login_at
 * @property Carbon|null $terms_accepted_at
 * @property string|null $terms_version
 * @property bool $jobs_for_you_email
 * @property Carbon|null $deleted_at
 */
#[Fillable(['name', 'email', 'password', 'agency_id', 'created_by_user_id', 'suspended_at', 'last_login_at', 'terms_accepted_at', 'terms_version'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasRoles, Notifiable, SoftDeletes, TwoFactorAuthenticatable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
            'suspended_at' => 'datetime',
            'last_login_at' => 'datetime',
            'terms_accepted_at' => 'datetime',
            'jobs_for_you_email' => 'boolean',
        ];
    }

    public function sendEmailVerificationNotification(): void
    {
        $this->notify(new QueuedVerifyEmail);
    }

    /** @param  string  $token */
    public function sendPasswordResetNotification(#[SensitiveParameter] $token): void
    {
        $this->notify(new QueuedResetPassword($token));
    }

    /**
     * Superadmins who can act on a bell notification: not suspended or archived.
     *
     * @return Collection<int, User>
     */
    public static function activeSuperadmins(): Collection
    {
        return User::query()->role(Role::Superadmin->value)->whereNull('suspended_at')->get();
    }

    /** Applicants and superadmins open any agency's public page; agency staff only their own. */
    public function canOpenAgencyPage(string $slug): bool
    {
        return $this->can(Permission::ViewAgencyProfile->value) || $this->agency?->slug === $slug;
    }

    /** Staff whose agency is missing, archived or suspended can look but not change anything. */
    public function agencyUnavailable(): bool
    {
        return $this->agency_id !== null
            && ($this->agency === null || $this->agency->trashed() || $this->agency->suspended_at !== null);
    }

    /** @return BelongsTo<Agency, $this> */
    public function agency(): BelongsTo
    {
        return $this->belongsTo(Agency::class)->withTrashed();
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id')->withTrashed();
    }

    /** @return HasMany<User, $this> */
    public function createdUsers(): HasMany
    {
        return $this->hasMany(User::class, 'created_by_user_id');
    }

    /** @return HasMany<Agency, $this> */
    public function createdAgencies(): HasMany
    {
        return $this->hasMany(Agency::class, 'created_by_user_id');
    }

    /** @return HasOne<Agency, $this> */
    public function administeredAgency(): HasOne
    {
        return $this->hasOne(Agency::class, 'admin_user_id');
    }

    /** @return HasOne<ApplicantProfile, $this> */
    public function applicantProfile(): HasOne
    {
        return $this->hasOne(ApplicantProfile::class);
    }

    /** @return HasMany<ApplicantExperience, $this> */
    public function experiences(): HasMany
    {
        return $this->hasMany(ApplicantExperience::class, 'applicant_user_id');
    }

    /** @return HasMany<ApplicantEducation, $this> */
    public function education(): HasMany
    {
        return $this->hasMany(ApplicantEducation::class, 'applicant_user_id');
    }

    /** @return HasMany<ApplicantCertification, $this> */
    public function certifications(): HasMany
    {
        return $this->hasMany(ApplicantCertification::class, 'applicant_user_id');
    }

    /** @return HasMany<ApplicantSkill, $this> */
    public function skills(): HasMany
    {
        return $this->hasMany(ApplicantSkill::class, 'applicant_user_id');
    }

    /** @return HasMany<ApplicantDocument, $this> */
    public function documents(): HasMany
    {
        return $this->hasMany(ApplicantDocument::class, 'applicant_user_id');
    }

    /** @return BelongsToMany<JobPost, $this, SavedJobPost> */
    public function savedJobPosts(): BelongsToMany
    {
        return $this->belongsToMany(JobPost::class, 'saved_job_posts', 'applicant_user_id', 'job_post_id')
            ->using(SavedJobPost::class)->withPivot('created_at');
    }

    /** @return HasMany<SavedApplicant, $this> Staff bookmarks on this applicant. */
    public function savedByStaff(): HasMany
    {
        return $this->hasMany(SavedApplicant::class, 'applicant_user_id');
    }

    /** @return HasMany<Application, $this> */
    public function applications(): HasMany
    {
        return $this->hasMany(Application::class, 'applicant_user_id');
    }

    /** @return HasMany<AgencyReview, $this> */
    public function reviewsWritten(): HasMany
    {
        return $this->hasMany(AgencyReview::class, 'applicant_user_id');
    }

    /** @return HasMany<JobPost, $this> */
    public function jobPostsPosted(): HasMany
    {
        return $this->hasMany(JobPost::class, 'posted_by_user_id');
    }

    /** @return HasMany<ApplicationStageHistory, $this> */
    public function stageChanges(): HasMany
    {
        return $this->hasMany(ApplicationStageHistory::class, 'changed_by_user_id');
    }

    /** @return HasMany<AuditLog, $this> */
    public function auditLogs(): HasMany
    {
        return $this->hasMany(AuditLog::class, 'actor_user_id');
    }

    /** @return HasOne<StaffProfile, $this> */
    public function staffProfile(): HasOne
    {
        return $this->hasOne(StaffProfile::class);
    }
}
