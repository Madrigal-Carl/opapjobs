<?php

use App\Models\Agency;
use App\Models\AgencyReview;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\AuditLog;
use App\Models\ContactMessage;
use App\Models\JobCategory;
use App\Models\JobSubcategory;
use App\Models\User;
use App\Repositories\AuditLogRepository;
use App\Support\AuditLogWording;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\PublicCatalog;

beforeEach(function () {
    $this->superadmin = User::factory()->superadmin()->create(['name' => 'Olivia Reyes']);
    $this->entry = function (string $action, Model $subject, array $changes = [], array $attributes = []): AuditLog {
        $actor = $attributes['actor'] ?? $this->superadmin;
        app(AuditLogRepository::class)->record($actor, $action, $subject, $changes, $attributes['ip'] ?? '203.0.113.7');
        $entry = AuditLog::query()->latest('id')->firstOrFail();
        if (isset($attributes['at'])) {
            $entry->forceFill(['created_at' => $attributes['at']])->save();
        }

        return $entry;
    };
    $this->rows = fn (array $query = []): array => $this->actingAs($this->superadmin)
        ->get(route('dashboard.system.audit-log', $query))->assertOk()->inertiaProps('entries.data');
});

test('lists entries newest first, ten to a page, in plain English', function () {
    $agency = Agency::factory()->create(['agency_name' => 'Harbour Crew']);
    ($this->entry)('agency.suspended', $agency, ['from' => 'Active', 'to' => 'Suspended'], ['at' => now()->subHour()]);
    foreach (range(1, 10) as $hours) {
        ($this->entry)('agency.verified', $agency, [], ['at' => now()->subHours($hours + 1)]);
    }

    $this->actingAs($this->superadmin)->get(route('dashboard.system.audit-log'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard/system/audit-log')
            ->where('filters', ['q' => null, 'subject' => 'all', 'action' => 'all', 'from' => null, 'to' => null])
            ->where('entries.meta.total', 11)->where('entries.meta.last_page', 2)->has('entries.data', 10)
            ->where('entries.data.0.actor', ['name' => 'Olivia Reyes', 'role' => 'Superadmin'])
            ->where('entries.data.0.action', 'Suspended an agency')
            ->where('entries.data.0.action_group', 'status')
            ->where('entries.data.0.subject', ['type' => 'Agency', 'id' => $agency->id, 'name' => 'Harbour Crew', 'url' => route('dashboard.system.agencies.show', $agency)])
            ->where('entries.data.0.changes', [['label' => 'Status', 'from' => 'Active', 'to' => 'Suspended']])
            ->where('entries.data.0.ip_address', '203.0.113.7'));
    expect(($this->rows)(['page' => 2]))->toHaveCount(1);
});

test('filters by search, record type and action', function (array $query, array $expected) {
    $agency = Agency::factory()->create(['agency_name' => 'Harbour Crew']);
    $post = PublicCatalog::post($agency, ['job_title' => 'Pipe Welder']);
    $post->poster->update(['name' => 'Jun Santos']);
    ($this->entry)('agency.updated', $agency, ['changed' => ['about']]);
    ($this->entry)('job_post.created', $post, ['status' => 'pending'], ['actor' => $post->poster]);
    ($this->entry)('account.archived', $post->poster);
    ($this->entry)('category.renamed', JobCategory::factory()->create(['category_name' => 'Deck 100%']), ['from' => 'A', 'to' => 'B']);
    ($this->entry)('system.job_retried', $this->superadmin, ['job' => 'SendMail']);

    expect(array_column(($this->rows)($query), 'action'))->toEqualCanonicalizing($expected);
})->with([
    'the person who acted, or was changed' => [['q' => 'jun san'], ['Added a job post', 'Archived an account']],
    'an agency name' => [['q' => 'HARBOUR'], ['Edited an agency']],
    'a job title' => [['q' => 'welder'], ['Added a job post']],
    'a % is matched as typed' => [['q' => '100%'], ['Renamed a category']],
    'no match' => [['q' => 'nobody'], []],
    'accounts, without the background jobs' => [['subject' => 'account'], ['Archived an account']],
    'job posts' => [['subject' => 'job_post'], ['Added a job post']],
    'edited' => [['action' => 'edited'], ['Edited an agency', 'Renamed a category']],
    'other' => [['action' => 'other'], ['Retried a failed background job']],
    'two filters together' => [['action' => 'edited', 'subject' => 'category'], ['Renamed a category']],
]);

test('the date filter uses whole Manila days', function (array $query, array $expected) {
    $agency = Agency::factory()->create();
    // Manila is UTC+8, so 10 December runs from 9 December 16:00 to 10 December 16:00 UTC.
    foreach (['before' => '2026-12-09 15:59:59', 'first' => '2026-12-09 16:00:00', 'last' => '2026-12-10 15:59:59', 'after' => '2026-12-10 16:00:00'] as $name => $at) {
        ($this->entry)("test.{$name}", $agency, [], ['at' => $at]);
    }

    expect(array_column(($this->rows)($query), 'action'))->toBe($expected);
})->with([
    'one day' => [['from' => '2026-12-10', 'to' => '2026-12-10'], ['Test last', 'Test first']],
    'from' => [['from' => '2026-12-10'], ['Test after', 'Test last', 'Test first']],
    'to' => [['to' => '2026-12-10'], ['Test last', 'Test first', 'Test before']],
]);

test('every kind of record shows its name, and one that is gone does not break the page', function () {
    $post = PublicCatalog::post(Agency::factory()->create(['agency_name' => 'Harbour Crew']), ['job_title' => 'Welder']);
    $applicant = User::factory()->applicant()->create(['name' => 'Rosa Cruz']);
    $application = Application::factory()->forInterview()->for($post, 'jobPost')->for($applicant, 'applicant')->create();
    $interview = ApplicationInterview::factory()->for($application)->create();
    $review = AgencyReview::query()->create(['agency_id' => $post->agency_id, 'applicant_user_id' => $applicant->id, 'rating' => 2, 'review_text' => 'Slow']);
    $review->forceFill(['hidden_at' => now()])->save();
    $category = JobCategory::factory()->create(['category_name' => 'Deck']);
    $subcategory = JobSubcategory::factory()->for($category, 'category')->create(['subcategory_name' => 'Bosun']);
    $archived = User::factory()->agency()->forAgency($post->agency)->create(['name' => 'Gone Staff']);
    $message = ContactMessage::factory()->create(['name' => 'Jun Villanueva']);

    ($this->entry)('application.stage_changed', $application, ['from' => 'shortlisted', 'to' => 'for_interview']);
    ($this->entry)('interview.scheduled', $interview, ['application_id' => $application->id, 'status' => 'scheduled', 'scheduled_at' => '2026-12-10T16:30:00.000000Z']);
    ($this->entry)('review.hidden', $review, ['reason' => 'Rude']);
    ($this->entry)('category.archived', $category);
    ($this->entry)('subcategory.archived', $subcategory);
    ($this->entry)('account.archived', $archived);
    ($this->entry)('contact_message.opened', $message);
    $lost = ($this->entry)('contact_message.closed', $message);
    $lost->forceFill(['subject_id' => 999999])->save();
    $category->delete();
    $subcategory->delete();
    $archived->delete();

    $rows = array_reverse(($this->rows)());

    expect(array_column(array_column($rows, 'subject'), 'name'))->toBe([
        'Rosa Cruz for Welder', 'Rosa Cruz for Welder', 'Review of Harbour Crew', 'Deck', 'Bosun', 'Gone Staff', 'Jun Villanueva', null,
    ])
        ->and(array_column(array_column($rows, 'subject'), 'type'))->toBe(['Application', 'Interview', 'Review', 'Category', 'Subcategory', 'Account', 'Contact message', 'Contact message'])
        ->and($rows[0]['changes'])->toBe([['label' => 'Stage', 'from' => 'Shortlisted', 'to' => 'For Interview']])
        ->and($rows[1]['changes'])->toContain(['label' => 'Interview time', 'from' => null, 'to' => 'Dec 11, 2026 12:30 AM'])
        ->and($rows[5]['subject']['url'])->toBe(route('dashboard.system.accounts', ['q' => $archived->email, 'status' => 'archived']))
        ->and($rows[7]['subject']['url'])->toBeNull();

    foreach (array_filter(array_column(array_column($rows, 'subject'), 'url')) as $url) {
        expect(parse_url($url, PHP_URL_PATH))->toStartWith('/dashboard/system/');
    }
});

test('the number of queries does not grow with the number of entries', function () {
    $count = function (): int {
        DB::flushQueryLog();
        DB::enableQueryLog();
        ($this->rows)();
        DB::disableQueryLog();

        return count(DB::getQueryLog());
    };
    $add = function (): void {
        $staff = User::factory()->agency()->create();
        ($this->entry)('account.updated', $staff, ['changed' => ['name']], ['actor' => $staff]);
        ($this->entry)('interview.replied', ApplicationInterview::factory()->create(), [], ['actor' => $staff]);
    };

    $add();
    ($this->rows)();
    $before = $count();
    $add();
    $add();

    expect($count())->toBe($before);
});

test('changes are readable for every stored shape and never show a secret', function (string $action, array $changes, array $expected) {
    expect(AuditLogWording::changes($action, $changes))->toBe($expected);
})->with([
    'field names' => ['account.updated', ['changed' => ['name', 'dmw_license_number']], [['label' => 'Details changed', 'from' => null, 'to' => 'Name, DMW licence number']]],
    'nothing' => ['account.suspended', ['changed' => []], []],
    'review edit' => ['review.edited', ['reason' => 'Typo', 'rating' => ['from' => 2, 'to' => 4], 'review_text' => ['from' => 'Bad', 'to' => null]], [
        ['label' => 'Reason', 'from' => null, 'to' => 'Typo'], ['label' => 'Rating', 'from' => '2', 'to' => '4'], ['label' => 'Review', 'from' => 'Bad', 'to' => null],
    ]],
    'new agency admin' => ['agency.admin_changed', ['from' => null, 'to' => 'Jun Santos'], [['label' => 'Agency admin', 'from' => null, 'to' => 'Jun Santos']]],
    'rename' => ['subcategory.renamed', ['from' => 'Cook', 'to' => 'Chief cook'], [['label' => 'Name', 'from' => 'Cook', 'to' => 'Chief cook']]],
    'job post status' => ['job_post.created', ['status' => 'pending'], [['label' => 'Status', 'from' => null, 'to' => 'Open']]],
    'before and after' => ['closed', ['before' => ['status' => 'pending'], 'after' => ['status' => 'closed']], [['label' => 'Status', 'from' => 'Open', 'to' => 'Closed']]],
    'secrets and unknown nesting' => ['x.y', ['new_password' => 'hunter2', 'two_factor_secret' => ['from' => 'abc', 'to' => 'def'], 'extra' => ['api' => ['token' => 'zzz']]], [
        ['label' => 'New password', 'from' => null, 'to' => 'Hidden'], ['label' => 'Two factor secret', 'from' => 'Hidden', 'to' => 'Hidden'], ['label' => 'Extra', 'from' => null, 'to' => 'Not shown'],
    ]],
]);

test('an unknown action still reads as words', function () {
    ($this->entry)('payroll.batch_sent', $this->superadmin, [], ['ip' => '0.0.0.0']);

    expect(($this->rows)()[0])->action->toBe('Payroll batch sent')->action_group->toBe('other')->ip_address->toBeNull();
});

test('the export holds the filtered entries in Manila time, with formulas made harmless, and is recorded', function () {
    $agency = Agency::factory()->create(['agency_name' => '=HYPERLINK("http://evil")']);
    ($this->entry)('agency.suspended', $agency, ['from' => 'Active', 'to' => 'Suspended'], ['at' => '2026-12-10 16:30:00']);
    ($this->entry)('account.updated', $this->superadmin, ['changed' => ['name']]);

    $csv = $this->actingAs($this->superadmin)->get(route('dashboard.system.audit-log.export', ['subject' => 'agency']))
        ->assertOk()->assertDownload()->streamedContent();

    expect($csv)->toStartWith("\xEF\xBB\xBF")
        ->toContain('2026-12-11 00:30:00', 'Olivia Reyes', 'Superadmin', 'Suspended an agency', "\"'=HYPERLINK(", 'Status: Active → Suspended', '203.0.113.7')
        ->not->toContain('Edited an account')
        ->and(substr_count(trim($csv), "\n"))->toBe(1);
    expect(AuditLog::query()->firstWhere('action', 'audit_log.exported'))
        ->actor_user_id->toBe($this->superadmin->id)->changes->toBe(['changed' => ['subject']]);
});

test('a bad filter goes back to the full list', function (array $query) {
    $this->actingAs($this->superadmin)->get(route('dashboard.system.audit-log', $query))
        ->assertRedirect(route('dashboard.system.audit-log'))->assertSessionHasErrors(array_key_first($query));
})->with([[['subject' => 'nope']], [['action' => 'nope']], [['from' => '10/12/2026']], [['to' => ['x']]]]);

test('only a superadmin may read or export the log', function (string $role, int $status) {
    $user = User::factory()->{$role}()->create();

    $this->actingAs($user)->get(route('dashboard.system.audit-log'))->assertStatus($status);
    $this->get(route('dashboard.system.audit-log.export'))->assertStatus($status);
    expect(AuditLog::query()->count())->toBe(0);
})->with([
    'agency admin' => ['admin', 403],
    'agency staff' => ['agency', 403],
    'an applicant is sent back to their own pages' => ['applicant', 302],
]);
