<?php

namespace App\Services\Agency;

use App\Enums\Role;
use App\Events\StaffAccountCreated;
use App\Models\Agency;
use App\Models\AgencyReview;
use App\Models\AuditLog;
use App\Models\JobPost;
use App\Models\User;
use App\Notifications\AgencyProfileChangedNotification;
use App\Repositories\Agency\SystemAgencyRepository;
use App\Repositories\AuditLogRepository;
use App\Support\AgencyIndexFilters;
use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/** The superadmin console's agency management. */
class SystemAgencyService
{
    public const STATUS_VERBS = ['suspend', 'reactivate', 'archive', 'restore'];

    /** The watchlist: a licence this close to its end, or a rating this low from at least this many people. */
    public const WATCH_LICENCE_DAYS = 30;

    public const WATCH_MIN_REVIEWS = 3;

    public const WATCH_RATING_BELOW = 3.0;

    public function __construct(
        private SystemAgencyRepository $agencies,
        private AuditLogRepository $auditLogs,
    ) {}

    /** @return LengthAwarePaginator<int, Agency> */
    public function list(AgencyIndexFilters $filters): LengthAwarePaginator
    {
        return $this->agencies->paginate($filters);
    }

    /** @return array{total: int, verified: int, suspended: int, seatsUsed: int, seatsLimit: int} */
    public function kpis(): array
    {
        return $this->agencies->kpis();
    }

    public function logoPath(int $agencyId): ?string
    {
        return $this->agencies->logoPath($agencyId);
    }

    /** Applies one status verb; a verb that changes nothing writes no audit row. */
    public function changeStatus(User $actor, int $agencyId, string $verb, ?string $ipAddress): void
    {
        $this->apply($actor, $this->agencies->findForUpdate($agencyId), $verb, $ipAddress);
    }

    /** @param list<int> $agencyIds */
    public function bulkArchive(User $actor, array $agencyIds, ?string $ipAddress): void
    {
        foreach ($this->agencies->lockCurrent($agencyIds) as $agency) {
            $this->apply($actor, $agency, 'archive', $ipAddress);
        }
    }

    /**
     * Creates the agency and its admin, who is emailed a link to set a password.
     *
     * @param  array<string, mixed>  $attributes
     */
    public function create(User $actor, array $attributes, string $adminName, string $adminEmail, bool $verified, bool $active, ?UploadedFile $logo, ?string $ipAddress): Agency
    {
        $agency = $this->agencies->create([
            ...$attributes,
            'verified_at' => $verified ? now() : null,
            'suspended_at' => $active ? null : now(),
            'created_by_user_id' => $actor->id,
        ]);
        $admin = $this->agencies->createAdmin($agency, $actor, $adminName, $adminEmail);
        $agency->forceFill(['admin_user_id' => $admin->id, 'logo_path' => $logo ? $this->storeLogo($agency, $logo) : null])->save();

        $this->auditLogs->recordAgencyChange($actor, 'created', $agency, ['changed' => array_keys(array_filter($attributes, fn ($value) => $value !== null))], $ipAddress);
        StaffAccountCreated::dispatch($admin);

        return $agency;
    }

    /** @param array<string, mixed> $attributes */
    public function update(User $actor, int $agencyId, array $attributes, ?UploadedFile $logo, ?string $ipAddress): Agency
    {
        $agency = $this->agencies->findForUpdate($agencyId);
        $seats = $this->agencies->seatCount($agency->id);

        if ((int) $attributes['agency_user_limit'] < $seats) {
            throw ValidationException::withMessages(['agency_user_limit' => "{$seats} seats are already in use, including the admin."]);
        }

        $agency->fill($attributes);

        // Posting locks the same agency row, so no job post can slip in between this check and the save.
        if ($agency->isDirty('pathway') && $this->agencies->hasJobPosts($agency->id)) {
            throw ValidationException::withMessages(['pathway' => __('This agency already has job posts, so its pathway can no longer change.')]);
        }

        $changed = array_keys($agency->getDirty());
        $oldLogo = $agency->logo_path;

        if ($logo !== null) {
            $agency->logo_path = $this->storeLogo($agency, $logo);
            $changed[] = 'logo';
        }

        if ($changed === []) {
            return $agency;
        }

        $agency->save();
        $this->auditLogs->recordAgencyChange($actor, 'updated', $agency, ['changed' => $changed], $ipAddress);

        if ($logo !== null && $oldLogo !== null) {
            DB::afterCommit(fn () => Storage::disk('local')->delete($oldLogo));
        }

        return $agency;
    }

    /**
     * The agency admin's own agency, for the Agency profile page.
     *
     * @return array<string, mixed>
     */
    public function profile(User $admin): array
    {
        $agency = $this->agencies->findWithTrashed((int) $admin->agency_id);

        return [
            'agency' => [
                'slug' => $agency->slug, 'agencyName' => $agency->agency_name, 'pathway' => $agency->pathway->value,
                'dmwLicenseNumber' => $agency->dmw_license_number, 'verifiedAt' => $agency->isLicenceVerified() ? $agency->verified_at?->format(DATE_ATOM) : null,
                'agencyUserLimit' => $agency->agency_user_limit, 'logoUrl' => $agency->logoUrl(),
                'about' => $agency->about, 'headquartersCity' => $agency->headquarters_city,
                'yearEstablished' => $agency->year_established, 'agencySize' => $agency->agency_size,
                'publicEmail' => $agency->public_email, 'publicPhone' => $agency->public_phone,
                'publicAddress' => $agency->public_address, 'websiteUrl' => $agency->website_url,
                'facebookUrl' => $agency->facebook_url, 'instagramUrl' => $agency->instagram_url, 'xUrl' => $agency->x_url,
            ],
            'seatsUsed' => $this->agencies->seatCount($agency->id),
        ];
    }

    /**
     * Saves the agency admin's edits. They go live at once; the change is logged and superadmins see it in the bell.
     *
     * @param  array<string, mixed>  $attributes
     */
    public function updateProfile(User $admin, array $attributes, ?UploadedFile $logo, bool $removeLogo, ?string $ipAddress): void
    {
        $agency = $this->agencies->findForUpdate((int) $admin->agency_id);
        $agency->fill($attributes);
        $changed = array_keys($agency->getDirty());
        $oldLogo = $agency->logo_path;

        if ($logo !== null) {
            $agency->logo_path = $this->storeLogo($agency, $logo);
            $changed[] = 'logo';
        } elseif ($removeLogo && $oldLogo !== null) {
            $agency->logo_path = null;
            $changed[] = 'logo';
        }

        if ($changed === []) {
            return;
        }

        $agency->save();
        $this->auditLogs->recordAgencyChange($admin, 'updated', $agency, ['changed' => $changed], $ipAddress);

        DB::afterCommit(function () use ($agency, $changed, $oldLogo): void {
            if ($oldLogo !== null && $agency->logo_path !== $oldLogo) {
                Storage::disk('local')->delete($oldLogo);
            }

            Notification::send(User::activeSuperadmins(), new AgencyProfileChangedNotification($agency, $changed));
        });
    }

    public function verify(User $actor, int $agencyId, ?string $ipAddress): void
    {
        $agency = $this->agencies->findForUpdate($agencyId);

        if ($agency->isLicenceExpired()) {
            throw ValidationException::withMessages(['licence_expires_on' => __('This licence has expired. Update its expiry date first.')]);
        }

        if ($agency->verified_at === null) {
            $agency->forceFill(['verified_at' => now()])->save();
            $this->auditLogs->recordAgencyChange($actor, 'verified', $agency, [], $ipAddress);
        }
    }

    public function unverify(User $actor, int $agencyId, ?string $ipAddress): void
    {
        $agency = $this->agencies->findForUpdate($agencyId);

        if ($agency->verified_at !== null) {
            $agency->forceFill(['verified_at' => null])->save();
            $this->auditLogs->recordAgencyChange($actor, 'unverified', $agency, [], $ipAddress);
        }
    }

    /** The new admin must be one of the agency's own active staff; the old admin becomes staff. */
    public function changeAdmin(User $actor, int $agencyId, int $userId, ?string $ipAddress): void
    {
        $agency = $this->agencies->findForUpdate($agencyId);
        $next = $this->agencies->findAdminCandidate($agency->id, $userId);

        if ($next === null) {
            throw ValidationException::withMessages(['user_id' => 'Pick an active staff member of this agency.']);
        }

        $previous = $agency->adminUser;
        $previous?->syncRoles([Role::Agency->value]);
        $next->syncRoles([Role::Admin->value]);
        $agency->forceFill(['admin_user_id' => $next->id])->save();

        $this->auditLogs->recordAgencyChange($actor, 'admin_changed', $agency, ['from' => $previous?->name, 'to' => $next->name], $ipAddress);
    }

    /** @return array<string, mixed> */
    public function show(int $agencyId): array
    {
        $agency = $this->agencies->findWithTrashed($agencyId);
        $details = $this->agencies->details($agency);
        $labels = $this->agencies->subjectLabels($details['activity']);
        $iso = fn (?\DateTimeInterface $date): ?string => $date?->format(DATE_ATOM);

        return [
            'agency' => [
                'id' => $agency->id, 'slug' => $agency->slug, 'agencyName' => $agency->agency_name,
                'pathway' => $agency->pathway->value, 'dmwLicenseNumber' => $agency->dmw_license_number,
                'agencySize' => $agency->agency_size, 'headquartersCity' => $agency->headquarters_city,
                'about' => $agency->about, 'logoUrl' => $agency->logoUrl(), 'yearEstablished' => $agency->year_established,
                'publicPhone' => $agency->public_phone, 'publicEmail' => $agency->public_email,
                'publicAddress' => $agency->public_address, 'facebookUrl' => $agency->facebook_url,
                'instagramUrl' => $agency->instagram_url, 'xUrl' => $agency->x_url, 'websiteUrl' => $agency->website_url,
                'verifiedAt' => $iso($agency->verified_at), 'licenceExpiresOn' => $agency->licence_expires_on?->toDateString(),
                'licenceVerified' => $agency->isLicenceVerified(), 'agencyUserLimit' => $agency->agency_user_limit,
                'suspendedAt' => $iso($agency->suspended_at), 'deletedAt' => $iso($agency->deleted_at),
                'createdAt' => $iso($agency->created_at), 'updatedAt' => $iso($agency->updated_at),
            ],
            'admin' => $details['admin'] === null ? null : [
                'id' => $details['admin']->id, 'name' => $details['admin']->name,
                'email' => $details['admin']->email, 'lastActiveAt' => $iso($details['admin']->last_login_at),
            ],
            'createdBy' => $details['createdBy'] === null ? null : ['name' => $details['createdBy']->name],
            'staff' => $details['staff']->map(fn (User $user): array => [
                'id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'suspendedAt' => $iso($user->suspended_at),
            ])->values()->all(),
            'seatsUsed' => $this->agencies->seatCount($agency->id),
            'pathwayLocked' => $this->agencies->hasJobPosts($agency->id),
            'posts' => $details['posts']->map(fn (JobPost $post): array => [
                'id' => $post->id, 'jobTitle' => $post->job_title,
                'closingDate' => $post->closing_date?->toDateString(), 'status' => (string) $post->getAttribute('listed_status'),
            ])->values()->all(),
            'applicationCount' => $details['applicationCount'],
            'rating' => $details['rating'],
            'reviews' => $details['reviews']->map(fn (AgencyReview $review): array => [
                'id' => $review->id, 'rating' => $review->rating, 'reviewText' => $review->review_text, 'createdAt' => $iso($review->created_at),
            ])->values()->all(),
            'activity' => $details['activity']->map(fn (AuditLog $entry): array => [
                'id' => $entry->id,
                'createdAt' => $entry->created_at->toIso8601String(),
                'subjectType' => match ($entry->subject_type) {
                    Agency::class => 'agency',
                    JobPost::class => 'job_post',
                    default => 'user',
                },
                'text' => sprintf('%s %s %s',
                    $entry->actor->name ?? 'Someone',
                    $entry->action === 'account.two_factor_reset'
                        ? 'reset two-factor sign-in for'
                        : str_replace('_', ' ', Str::afterLast($entry->action, '.')),
                    match (true) {
                        $entry->action === 'applications.exported' => 'the applications list',
                        $entry->subject_type === Agency::class => $agency->agency_name,
                        $entry->subject_type === JobPost::class => $labels['job_posts'][$entry->subject_id] ?? 'a job post',
                        default => $labels['users'][$entry->subject_id] ?? 'an account',
                    },
                ),
            ])->values()->all(),
        ];
    }

    /**
     * Agencies OPAP should look at, the ones with the most reasons first.
     *
     * @return list<array{id: int, name: string, reasons: list<array{kind: 'licence'|'reports'|'rating', text: string}>}>
     */
    public function watchlist(): array
    {
        $today = CarbonImmutable::parse(now(config('app.local_timezone'))->toDateString());

        return array_values($this->agencies->forWatchlist()->map(function (Agency $agency) use ($today): array {
            $reasons = [];
            $expires = $agency->licence_expires_on;

            if ($expires !== null && $expires->lte($today->addDays(self::WATCH_LICENCE_DAYS))) {
                $reasons[] = ['kind' => 'licence', 'text' => $agency->isLicenceExpired()
                    ? __('Licence expired on :date', ['date' => $expires->format('M j, Y')])
                    : __('Licence expires on :date', ['date' => $expires->format('M j, Y')])];
            }

            if (($reports = (int) $agency->getAttribute('open_reports')) > 0) {
                $reasons[] = ['kind' => 'reports', 'text' => trans_choice('{1} 1 open job report|[2,*] :count open job reports', $reports)];
            }

            $rating = (float) $agency->getAttribute('reviews_avg_rating');
            $reviews = (int) $agency->getAttribute('reviews_count');
            if ($reviews >= self::WATCH_MIN_REVIEWS && $rating < self::WATCH_RATING_BELOW) {
                $reasons[] = ['kind' => 'rating', 'text' => __('Rated :rating of 5 by :count people', ['rating' => number_format($rating, 1), 'count' => $reviews])];
            }

            return ['id' => $agency->id, 'name' => $agency->agency_name, 'reasons' => $reasons];
        })->filter(fn (array $agency): bool => $agency['reasons'] !== [])
            ->sortByDesc(fn (array $agency): int => count($agency['reasons']))->all());
    }

    private function storeLogo(Agency $agency, UploadedFile $logo): string
    {
        // getPathname, not putFile's getRealPath: realpath fails on PHP's Windows upload temp files.
        $path = Storage::disk('local')->putFileAs("agencies/{$agency->id}/logo", $logo->getPathname(), $logo->hashName());

        if ($path === false) {
            throw new RuntimeException('Could not store the agency logo.');
        }

        return $path;
    }

    private function apply(User $actor, Agency $agency, string $verb, ?string $ipAddress): void
    {
        $from = $agency->statusLabel();

        $changed = match ($verb) {
            'suspend' => ! $agency->trashed() && $agency->suspended_at === null && $agency->forceFill(['suspended_at' => now()])->save(),
            'reactivate' => ! $agency->trashed() && $agency->suspended_at !== null && $agency->forceFill(['suspended_at' => null])->save(),
            'archive' => ! $agency->trashed() && (bool) $agency->delete(),
            'restore' => $agency->trashed() && $agency->restore(),
            default => throw new \InvalidArgumentException("Unknown agency status verb [{$verb}]."),
        };

        if ($changed) {
            $action = ['suspend' => 'suspended', 'reactivate' => 'reactivated', 'archive' => 'archived', 'restore' => 'restored'][$verb];
            $this->auditLogs->recordAgencyChange($actor, $action, $agency, ['from' => $from, 'to' => $agency->statusLabel()], $ipAddress);
        }
    }
}
