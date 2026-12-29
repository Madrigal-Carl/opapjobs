<?php

namespace App\Support;

use App\Models\Agency;
use App\Models\AgencyReview;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\ContactMessage;
use App\Models\JobCategory;
use App\Models\JobPost;
use App\Models\JobSubcategory;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Str;

/** Plain-English wording for what audit_logs stores: action names, record types and changes. */
final class AuditLogWording
{
    /** Filter value => model. */
    public const SUBJECTS = [
        'account' => User::class,
        'agency' => Agency::class,
        'job_post' => JobPost::class,
        'application' => Application::class,
        'interview' => ApplicationInterview::class,
        'review' => AgencyReview::class,
        'category' => JobCategory::class,
        'subcategory' => JobSubcategory::class,
        'contact_message' => ContactMessage::class,
    ];

    /** Filter value => the verbs (last part of the action name) in that group. */
    public const ACTION_GROUPS = [
        'added' => ['created', 'superadmin_created', 'scheduled'],
        'edited' => ['updated', 'edited', 'renamed', 'rescheduled', 'admin_changed'],
        'status' => [
            'stage_changed', 'status_changed', 'replied', 'suspended', 'reactivated', 'verified', 'unverified',
            'hidden', 'unhidden', 'closed', 'opened', 'reopened', 'resolved', 'answered',
        ],
        'archived' => ['archived', 'restored', 'erased'],
        'sign_ins' => ['signed_in', 'sign_in_failed'],
        'views' => ['viewed', 'document_opened'],
        'other' => ['two_factor_reset', 'verification_resent', 'notice_set', 'notice_removed', 'exported', 'job_retried', 'job_deleted'],
    ];

    /** These store the person who acted as the subject only because the column can't be empty. */
    public const ACTIONS_WITHOUT_SUBJECT = ['applications.exported', 'audit_log.exported', 'system.job_retried', 'system.job_deleted', 'system.notice_set', 'system.notice_removed'];

    private const ACTIONS = [
        'account.created' => 'Created an account',
        'account.updated' => 'Edited an account',
        'account.suspended' => 'Suspended an account',
        'account.reactivated' => 'Reactivated an account',
        'account.archived' => 'Archived an account',
        'account.restored' => 'Restored an account',
        'account.erased' => 'Deleted their own account',
        'account.superadmin_created' => 'Created a superadmin account',
        'account.two_factor_reset' => 'Reset two-factor sign-in',
        'account.verification_resent' => 'Resent a confirmation email',
        'account.signed_in' => 'Signed in',
        'account.sign_in_failed' => 'Failed sign-in',
        'applicant.viewed' => 'Opened an applicant’s profile',
        'application.viewed' => 'Opened an application',
        'application.document_opened' => 'Downloaded an applicant’s file',
        'contact_message.resolved' => 'Resolved a Contact Us message',
        'contact_message.reopened' => 'Reopened a Contact Us message',
        'contact_message.answered' => 'Replied to a Contact Us message',
        'agency.created' => 'Added an agency',
        'agency.updated' => 'Edited an agency',
        'agency.verified' => 'Verified an agency’s licence',
        'agency.unverified' => 'Removed an agency’s verification',
        'agency.admin_changed' => 'Changed an agency’s admin',
        'agency.suspended' => 'Suspended an agency',
        'agency.reactivated' => 'Reactivated an agency',
        'agency.archived' => 'Archived an agency',
        'agency.restored' => 'Restored an agency',
        'job_post.created' => 'Added a job post',
        'job_post.updated' => 'Edited a job post',
        'job_post.closed' => 'Closed a job post',
        'job_post.opened' => 'Reopened a job post',
        'job_post.archived' => 'Archived a job post',
        'job_post.restored' => 'Restored a job post',
        'application.stage_changed' => 'Moved an application',
        'applications.exported' => 'Downloaded the applications list',
        'interview.scheduled' => 'Scheduled an interview',
        'interview.rescheduled' => 'Rescheduled an interview',
        'interview.status_changed' => 'Updated an interview',
        'interview.replied' => 'Replied to an interview',
        'review.edited' => 'Edited a review',
        'review.hidden' => 'Hid a review',
        'review.unhidden' => 'Showed a hidden review',
        'review.archived' => 'Archived a review',
        'review.restored' => 'Restored a review',
        'category.created' => 'Added a category',
        'category.renamed' => 'Renamed a category',
        'category.archived' => 'Archived a category',
        'category.restored' => 'Restored a category',
        'subcategory.created' => 'Added a subcategory',
        'subcategory.renamed' => 'Renamed a subcategory',
        'subcategory.archived' => 'Archived a subcategory',
        'subcategory.restored' => 'Restored a subcategory',
        'system.job_retried' => 'Retried a failed background job',
        'system.job_deleted' => 'Deleted a failed background job',
        'system.notice_set' => 'Showed a site notice',
        'system.notice_removed' => 'Removed the site notice',
        'audit_log.exported' => 'Downloaded the audit log',
    ];

    private const FIELDS = [
        'agency_user_limit' => 'Staff seats',
        'application_id' => 'Application number',
        'dmw_license_number' => 'DMW licence number',
        'facebook_url' => 'Facebook link',
        'instagram_url' => 'Instagram link',
        'q' => 'Search',
        'review_text' => 'Review',
        'scheduled_at' => 'Interview time',
        'slug' => 'Web address',
        'website_url' => 'Website',
        'x_url' => 'X link',
    ];

    public static function action(string $action): string
    {
        return self::ACTIONS[$action] ?? self::words($action);
    }

    public static function actionGroup(string $action): string
    {
        $verb = Str::afterLast($action, '.');

        return array_find_key(self::ACTION_GROUPS, fn (array $verbs): bool => in_array($verb, $verbs, true)) ?? 'other';
    }

    public static function subjectType(string $class): string
    {
        return self::words(array_search($class, self::SUBJECTS, true) ?: Str::snake(class_basename($class)));
    }

    /**
     * One line per change. `from` is null when only the new value was stored.
     *
     * @param  array<string, mixed>|null  $changes
     * @return list<array{label: string, from: ?string, to: ?string}>
     */
    public static function changes(string $action, ?array $changes): array
    {
        $changes ??= [];

        if (is_array($changes['before'] ?? null) && is_array($changes['after'] ?? null)) {
            ['before' => $before, 'after' => $after] = $changes;
            $changes = [];
            foreach (array_keys($before + $after) as $field) {
                $changes[$field] = ['from' => $before[$field] ?? null, 'to' => $after[$field] ?? null];
            }
        } elseif (array_key_exists('from', $changes) && array_key_exists('to', $changes)) {
            $changes = [match (true) {
                str_ends_with($action, '.renamed') => 'name',
                $action === 'application.stage_changed' => 'stage',
                $action === 'agency.admin_changed' => 'agency_admin',
                str_starts_with($action, 'agency.') => 'status',
                default => 'value',
            } => $changes];
        }

        $lines = [];
        foreach ($changes as $field => $value) {
            if ($field === 'changed' && is_array($value)) {
                // Only the names of the fields were stored, never their values.
                $label = str_ends_with($action, '.exported') ? 'Filters used' : (str_ends_with($action, 'created') ? 'Details filled in' : 'Details changed');
                $from = null;
                $to = implode(', ', array_map(self::field(...), array_filter($value, is_string(...)))) ?: null;
            } else {
                $label = self::field((string) $field);
                $isPair = is_array($value) && (array_key_exists('from', $value) || array_key_exists('to', $value));
                $from = $isPair ? self::value((string) $field, $value['from'] ?? null) : null;
                $to = self::value((string) $field, $isPair ? $value['to'] ?? null : $value);
            }

            if ($from !== null || $to !== null) {
                $lines[] = ['label' => $label, 'from' => $from, 'to' => $to];
            }
        }

        return $lines;
    }

    private static function field(string $field): string
    {
        return self::FIELDS[$field] ?? self::words($field);
    }

    private static function value(string $field, mixed $value): ?string
    {
        if ($value === null || $value === '' || $value === []) {
            return null;
        }

        return match (true) {
            preg_match('/password|secret|token|recovery/i', $field) === 1 => 'Hidden',
            is_bool($value) => $value ? 'Yes' : 'No',
            is_array($value) => array_is_list($value) && array_all($value, is_scalar(...)) ? implode(', ', $value) : 'Not shown',
            ! is_scalar($value) => 'Not shown',
            // A job post is stored as pending while it takes applications.
            $field === 'status' && $value === 'pending' => 'Open',
            in_array($field, ['status', 'stage', 'document'], true) && preg_match('/^[a-z_]+$/', (string) $value) === 1 => Str::headline((string) $value),
            str_ends_with($field, '_at') && strtotime((string) $value) !== false => CarbonImmutable::parse((string) $value)
                ->setTimezone(config('app.local_timezone'))->format('M j, Y g:i A'),
            default => (string) $value,
        };
    }

    private static function words(string $name): string
    {
        return Str::ucfirst(trim(str_replace(['.', '_'], ' ', $name)));
    }
}
