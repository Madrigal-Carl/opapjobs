<?php

use App\Models\Agency;
use App\Models\AgencyReview;
use App\Models\AuditLog;
use App\Models\Scopes\VisibleReviewScope;
use App\Models\User;
use App\Notifications\ReviewEditedNotification;
use App\Repositories\AuditLogRepository;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    $this->superadmin = User::factory()->superadmin()->create(['name' => 'Platform Owner']);
    $this->agency = Agency::factory()->create(['agency_name' => 'Kalinaw Staffing']);
    $this->reviewer = User::factory()->applicant()->create(['name' => 'Jomar Padilla']);
    $this->review = AgencyReview::query()->create([
        'agency_id' => $this->agency->id, 'applicant_user_id' => $this->reviewer->id,
        'rating' => 4, 'review_text' => 'Call Ana at 0917 123 4567 for updates.',
    ]);
});

function moderatedReview(int $id): AgencyReview
{
    return AgencyReview::query()->withoutGlobalScope(VisibleReviewScope::class)->withTrashed()->findOrFail($id);
}

function lastReviewAudit(): AuditLog
{
    return AuditLog::query()->where('subject_type', AgencyReview::class)->latest('id')->firstOrFail();
}

test('editing saves the rating and text, marks it edited and audits the reason', function () {
    Notification::fake();

    $this->actingAs($this->superadmin)->put(route('dashboard.system.reviews.update', $this->review->id), [
        'rating' => 3, 'review_text' => 'Call the agency for updates.', 'reason' => 'Removed a phone number.', 'notify' => true,
    ])->assertRedirect()->assertSessionHasNoErrors();

    $review = moderatedReview($this->review->id);
    expect($review->rating)->toBe(3)
        ->and($review->review_text)->toBe('Call the agency for updates.')
        ->and($review->edited_at)->not->toBeNull()
        ->and($review->edited_by_user_id)->toBe($this->superadmin->id);

    $audit = lastReviewAudit();
    expect($audit->action)->toBe('review.edited')
        ->and($audit->actor_user_id)->toBe($this->superadmin->id)
        ->and($audit->changes)->toEqual([
            'reason' => 'Removed a phone number.',
            'rating' => ['from' => 4, 'to' => 3],
            'review_text' => ['from' => 'Call Ana at 0917 123 4567 for updates.', 'to' => 'Call the agency for updates.'],
        ]);

    Notification::assertSentTo($this->reviewer, ReviewEditedNotification::class,
        fn (ReviewEditedNotification $notification) => $notification->reason === 'Removed a phone number.');
});

test('editing without notify sends no email', function () {
    Notification::fake();

    $this->actingAs($this->superadmin)->put(route('dashboard.system.reviews.update', $this->review->id), [
        'rating' => 4, 'review_text' => 'Clean text.', 'reason' => 'Removed a phone number.', 'notify' => false,
    ])->assertSessionHasNoErrors();

    Notification::assertNothingSent();
});

test('an archived reviewer is not emailed but the edit still saves', function () {
    Notification::fake();
    $this->reviewer->delete();

    $this->actingAs($this->superadmin)->put(route('dashboard.system.reviews.update', $this->review->id), [
        'rating' => 4, 'review_text' => 'Clean text.', 'reason' => 'Removed a phone number.', 'notify' => true,
    ])->assertSessionHasNoErrors();

    expect(moderatedReview($this->review->id)->review_text)->toBe('Clean text.');
    Notification::assertNothingSent();
});

test('an edit needs a reason and a real change', function () {
    $this->actingAs($this->superadmin)->put(route('dashboard.system.reviews.update', $this->review->id), [
        'rating' => 6, 'review_text' => str_repeat('a', 1001), 'reason' => '',
    ])->assertSessionHasErrors(['rating', 'review_text', 'reason']);

    $this->actingAs($this->superadmin)->put(route('dashboard.system.reviews.update', $this->review->id), [
        'rating' => 4, 'review_text' => 'Call Ana at 0917 123 4567 for updates.', 'reason' => 'No change.',
    ])->assertSessionHasErrors(['reason' => 'Nothing to save.']);
});

test('hiding stores who, when and why and drops the review from the public rating', function () {
    $this->actingAs($this->superadmin)->post(route('dashboard.system.reviews.status', $this->review->id), [
        'action' => 'hide', 'reason' => 'Mentions a staff member by full name.',
    ])->assertRedirect()->assertSessionHasNoErrors();

    $review = moderatedReview($this->review->id);
    expect($review->hidden_at)->not->toBeNull()
        ->and($review->hidden_by_user_id)->toBe($this->superadmin->id)
        ->and($review->hidden_reason)->toBe('Mentions a staff member by full name.')
        ->and(AgencyReview::query()->where('agency_id', $this->agency->id)->count())->toBe(0)
        ->and(lastReviewAudit()->action)->toBe('review.hidden')
        ->and(lastReviewAudit()->changes)->toBe(['reason' => 'Mentions a staff member by full name.']);
});

test('hiding needs a reason', function () {
    $this->actingAs($this->superadmin)->post(route('dashboard.system.reviews.status', $this->review->id), ['action' => 'hide'])
        ->assertSessionHasErrors('reason');
});

test('unhiding clears the hidden fields and audits the old reason', function () {
    $this->review->update(['hidden_at' => now(), 'hidden_by_user_id' => $this->superadmin->id, 'hidden_reason' => 'Mentions a name.']);

    $this->actingAs($this->superadmin)->post(route('dashboard.system.reviews.status', $this->review->id), ['action' => 'unhide'])
        ->assertSessionHasNoErrors();

    $review = moderatedReview($this->review->id);
    expect($review->hidden_at)->toBeNull()
        ->and($review->hidden_by_user_id)->toBeNull()
        ->and($review->hidden_reason)->toBeNull()
        ->and(lastReviewAudit()->action)->toBe('review.unhidden')
        ->and(lastReviewAudit()->changes)->toBe(['was_hidden_for' => 'Mentions a name.']);
});

test('an archived review must be restored before it is edited or hidden', function () {
    $this->review->delete();

    $this->actingAs($this->superadmin)->post(route('dashboard.system.reviews.status', $this->review->id), ['action' => 'hide', 'reason' => 'Spam.'])
        ->assertSessionHasErrors(['action' => 'Restore the review first.']);
    $this->actingAs($this->superadmin)->put(route('dashboard.system.reviews.update', $this->review->id), [
        'rating' => 2, 'review_text' => 'x', 'reason' => 'Spam.',
    ])->assertSessionHasErrors(['reason' => 'Restore the review first.']);
});

test('archive then restore', function () {
    $this->actingAs($this->superadmin)->post(route('dashboard.system.reviews.status', $this->review->id), ['action' => 'archive'])
        ->assertSessionHasNoErrors();
    expect(moderatedReview($this->review->id)->trashed())->toBeTrue()
        ->and(lastReviewAudit()->action)->toBe('review.archived');

    $this->actingAs($this->superadmin)->post(route('dashboard.system.reviews.status', $this->review->id), ['action' => 'restore'])
        ->assertSessionHasNoErrors();
    expect(moderatedReview($this->review->id)->trashed())->toBeFalse()
        ->and(lastReviewAudit()->action)->toBe('review.restored');
});

test('an archived review cannot come back beside a newer one from the same applicant', function () {
    $this->review->delete();
    AgencyReview::query()->create(['agency_id' => $this->agency->id, 'applicant_user_id' => $this->reviewer->id, 'rating' => 5]);

    $this->actingAs($this->superadmin)->post(route('dashboard.system.reviews.status', $this->review->id), ['action' => 'restore'])
        ->assertSessionHasErrors(['action' => 'This applicant has written a newer review. Archive that one first.']);

    expect(moderatedReview($this->review->id)->trashed())->toBeTrue();
});

test('a change that does not fit the review state is refused', function () {
    $this->actingAs($this->superadmin)->post(route('dashboard.system.reviews.status', $this->review->id), ['action' => 'unhide'])
        ->assertSessionHasErrors('action');
    $this->actingAs($this->superadmin)->post(route('dashboard.system.reviews.status', $this->review->id), ['action' => 'restore'])
        ->assertSessionHasErrors('action');
});

test('agency staff cannot moderate reviews and a missing review is not found', function () {
    $this->actingAs(User::factory()->admin()->create())->post(route('dashboard.system.reviews.status', $this->review->id), ['action' => 'archive'])
        ->assertForbidden();
    $this->actingAs($this->superadmin)->post(route('dashboard.system.reviews.status', 999999), ['action' => 'archive'])
        ->assertNotFound();
});

test('a failed audit entry rolls the edit back', function () {
    Notification::fake();
    $this->mock(AuditLogRepository::class)
        ->shouldReceive('recordReviewChange')->andThrow(new RuntimeException('audit down'));

    $this->withoutExceptionHandling();
    expect(fn () => $this->actingAs($this->superadmin)->put(route('dashboard.system.reviews.update', $this->review->id), [
        'rating' => 2, 'review_text' => 'Changed.', 'reason' => 'Removed a phone number.', 'notify' => false,
    ]))->toThrow(RuntimeException::class);

    expect(moderatedReview($this->review->id)->rating)->toBe(4)
        ->and(moderatedReview($this->review->id)->edited_at)->toBeNull();
});

test('a failed audit entry rolls a hide back', function () {
    $this->mock(AuditLogRepository::class)
        ->shouldReceive('recordReviewChange')->andThrow(new RuntimeException('audit down'));

    $this->withoutExceptionHandling();
    expect(fn () => $this->actingAs($this->superadmin)->post(route('dashboard.system.reviews.status', $this->review->id), [
        'action' => 'hide', 'reason' => 'Names a staff member.',
    ]))->toThrow(RuntimeException::class);

    expect(moderatedReview($this->review->id)->hidden_at)->toBeNull();
});

test('the edited email is queued until the edit is saved', function () {
    $notification = new ReviewEditedNotification($this->review, 'Removed a phone number.');

    expect($notification)->toBeInstanceOf(ShouldQueue::class)
        ->and($notification->afterCommit)->toBeTrue()
        ->and($notification->tries)->toBe(3);
});
