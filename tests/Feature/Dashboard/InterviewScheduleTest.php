<?php

use App\Enums\ApplicationStage;
use App\Enums\InterviewStatus;
use App\Enums\Permission;
use App\Enums\Role;
use App\Events\InterviewUpdated;
use App\Models\Agency;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\AuditLog;
use App\Models\JobPost;
use App\Models\User;
use Illuminate\Support\Facades\Event;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role as RoleModel;

beforeEach(function () {
    $this->poster = User::factory()->agency()->forAgency(Agency::factory()->create())->create();
    $this->post = JobPost::factory()->forPoster($this->poster)->create();
});

test('scheduling a shortlisted application books the interview and moves it to for interview', function () {
    $application = Application::factory()->for($this->post)->shortlisted()->create();
    $payload = interviewPayload();

    $this->actingAs($this->poster)->from(route('dashboard.applications'))
        ->post(route('dashboard.applications.interviews.store', $application), $payload)
        ->assertRedirect(route('dashboard.applications'))
        ->assertInertiaFlash('toast', ['type' => 'success', 'message' => 'Interview scheduled.']);

    $interview = ApplicationInterview::sole();
    expect($application->fresh()->stage)->toBe(ApplicationStage::ForInterview)
        ->and($interview->application_id)->toBe($application->id)
        ->and($interview->status)->toBe(InterviewStatus::Scheduled)
        ->and($interview->scheduled_at->toISOString())->toBe($payload['scheduled_at'])
        ->and($interview->timezone)->toBe('Asia/Manila')
        ->and($interview->location)->toBe('OPAP Office, Makati')
        ->and($interview->meeting_link)->toBeNull()
        ->and($interview->scheduled_by_user_id)->toBe($this->poster->id);
    $this->assertDatabaseHas('application_stage_history', [
        'application_id' => $application->id, 'from_stage' => 'shortlisted', 'to_stage' => 'for_interview',
    ]);
    expect(AuditLog::query()->where('action', 'interview.scheduled')->where('subject_id', $interview->id)->exists())->toBeTrue();
});

test('a plain proceed cannot skip the interview booking', function () {
    $application = Application::factory()->for($this->post)->shortlisted()->create();

    $this->actingAs($this->poster)
        ->patchJson(route('dashboard.applications.proceed', $application))
        ->assertStatus(422)
        ->assertJson(['message' => 'Schedule the interview to move this application to For Interview.']);

    expect($application->fresh()->stage)->toBe(ApplicationStage::Shortlisted);
});

test('interview bookings are validated', function (array $overrides, string $field) {
    $application = Application::factory()->for($this->post)->shortlisted()->create();

    $this->actingAs($this->poster)
        ->post(route('dashboard.applications.interviews.store', $application), interviewPayload($overrides))
        ->assertSessionHasErrors($field);

    expect($application->fresh()->stage)->toBe(ApplicationStage::Shortlisted)
        ->and(ApplicationInterview::count())->toBe(0);
})->with([
    'past date' => [['scheduled_at' => now()->subHour()->toISOString()], 'scheduled_at'],
    'unknown timezone' => [['timezone' => 'Mars/Olympus'], 'timezone'],
    'in person without location' => [['location' => '  '], 'location'],
    'online without link' => [['mode' => 'online', 'location' => null], 'meeting_link'],
    'online with a non-web link' => [['mode' => 'online', 'meeting_link' => 'javascript:alert(1)'], 'meeting_link'],
    'too short' => [['duration_minutes' => 5], 'duration_minutes'],
    'bad phone' => [['contact_phone' => 'call me'], 'contact_phone'],
    'long notes' => [['notes' => str_repeat('x', 1001)], 'notes'],
]);

test('only the field matching the mode is stored', function () {
    $application = Application::factory()->for($this->post)->shortlisted()->create();

    $this->actingAs($this->poster)->post(route('dashboard.applications.interviews.store', $application), interviewPayload([
        'mode' => 'online', 'meeting_link' => 'https://meet.example.test/xyz',
    ]))->assertSessionHasNoErrors();

    expect(ApplicationInterview::sole())
        ->location->toBeNull()
        ->meeting_link->toBe('https://meet.example.test/xyz');
});

test('rescheduling keeps the old slot as rescheduled and books a new one', function () {
    $old = ApplicationInterview::factory()->for(Application::factory()->for($this->post)->forInterview())->create();

    $this->actingAs($this->poster)
        ->post(route('dashboard.applications.interviews.store', $old->application_id), interviewPayload())
        ->assertSessionHasNoErrors();

    expect($old->fresh()->status)->toBe(InterviewStatus::Rescheduled)
        ->and($old->fresh()->status_changed_by_user_id)->toBe($this->poster->id)
        ->and(ApplicationInterview::query()->where('status', 'scheduled')->count())->toBe(1)
        ->and($old->application->fresh()->stage)->toBe(ApplicationStage::ForInterview)
        ->and($old->application->stageHistory()->count())->toBe(0);
    expect(AuditLog::query()->where('action', 'interview.rescheduled')->count())->toBe(1);
});

test('interviews cannot be booked for other stages', function (ApplicationStage $stage) {
    $application = Application::factory()->for($this->post)->create(['stage' => $stage]);

    $this->actingAs($this->poster)
        ->postJson(route('dashboard.applications.interviews.store', $application), interviewPayload())
        ->assertStatus(422);

    expect(ApplicationInterview::count())->toBe(0)
        ->and($application->fresh()->stage)->toBe($stage);
})->with([ApplicationStage::Pending, ApplicationStage::Reviewed, ApplicationStage::Endorsed, ApplicationStage::NotSelected]);

test('view only staff cannot book or update interviews', function () {
    RoleModel::findByName(Role::Agency->value)->revokePermissionTo(Permission::ManageApplications->value);
    $application = Application::factory()->for($this->post)->shortlisted()->create();
    $interview = ApplicationInterview::factory()->for(Application::factory()->for($this->post)->forInterview())->create();

    $this->actingAs($this->poster)
        ->post(route('dashboard.applications.interviews.store', $application), interviewPayload())->assertForbidden();
    $this->patch(route('dashboard.interviews.status', $interview), ['status' => 'attended'])->assertForbidden();

    expect($interview->fresh()->status)->toBe(InterviewStatus::Scheduled);
});

test('staff cannot touch interviews outside their scope', function () {
    $foreign = JobPost::factory()->forPoster(User::factory()->agency()->forAgency(Agency::factory()->create())->create());
    $application = Application::factory()->for($foreign)->shortlisted()->create();
    $interview = ApplicationInterview::factory()->for(Application::factory()->for($foreign)->forInterview())->create();

    $this->actingAs($this->poster)
        ->post(route('dashboard.applications.interviews.store', $application), interviewPayload())->assertNotFound();
    $this->patch(route('dashboard.interviews.status', $interview), ['status' => 'attended'])->assertNotFound();

    expect($interview->fresh()->status)->toBe(InterviewStatus::Scheduled);
});

test('staff record the interview outcome once', function (string $status) {
    $interview = ApplicationInterview::factory()->for(Application::factory()->for($this->post)->forInterview())->create();

    $this->actingAs($this->poster)->from(route('dashboard.schedule'))
        ->patch(route('dashboard.interviews.status', $interview), ['status' => $status, 'reason' => '  Employer paused hiring.  '])
        ->assertRedirect(route('dashboard.schedule'))
        ->assertInertiaFlash('toast', ['type' => 'success', 'message' => 'Interview marked '.InterviewStatus::from($status)->label().'.']);

    expect($interview->fresh())
        ->status->toBe(InterviewStatus::from($status))
        ->status_changed_by_user_id->toBe($this->poster->id)
        // Only a cancellation keeps the reason.
        ->cancellation_reason->toBe($status === 'cancelled' ? 'Employer paused hiring.' : null);
    expect(AuditLog::query()->where('action', 'interview.status_changed')->count())->toBe(1);

    $this->patchJson(route('dashboard.interviews.status', $interview), ['status' => 'attended'])
        ->assertStatus(422)
        ->assertJson(['message' => 'This interview is already marked '.InterviewStatus::from($status)->label().'.']);
})->with(['attended', 'not_attended', 'cancelled']);

test('cancelling an interview needs a reason', function (array $payload, string $message) {
    $interview = ApplicationInterview::factory()->for(Application::factory()->for($this->post)->forInterview())->create();

    $this->actingAs($this->poster)
        ->patch(route('dashboard.interviews.status', $interview), ['status' => 'cancelled', ...$payload])
        ->assertSessionHasErrors(['reason' => $message]);

    expect($interview->fresh()->status)->toBe(InterviewStatus::Scheduled);
})->with([
    'missing' => [[], 'Enter why the interview is cancelled.'],
    'blank' => [['reason' => '   '], 'Enter why the interview is cancelled.'],
    'too long' => [['reason' => str_repeat('a', 501)], 'Keep the reason to 500 characters or fewer.'],
]);

test('rescheduled and unknown statuses cannot be set by hand', function (string $status) {
    $interview = ApplicationInterview::factory()->for(Application::factory()->for($this->post)->forInterview())->create();

    $this->actingAs($this->poster)
        ->patch(route('dashboard.interviews.status', $interview), ['status' => $status])
        ->assertSessionHasErrors('status');

    expect($interview->fresh()->status)->toBe(InterviewStatus::Scheduled);
})->with(['rescheduled', 'scheduled', 'unknown']);

test('rejecting an application cancels its scheduled interview', function () {
    $interview = ApplicationInterview::factory()->for(Application::factory()->for($this->post)->forInterview())->create();
    $past = ApplicationInterview::factory()->rescheduled()->create(['application_id' => $interview->application_id]);

    $this->actingAs($this->poster)->patch(route('dashboard.applications.reject', $interview->application_id))
        ->assertSessionHasNoErrors();

    expect($interview->fresh()->status)->toBe(InterviewStatus::Cancelled)
        ->and($past->fresh()->status)->toBe(InterviewStatus::Rescheduled);
});

test('the application detail page lists its interviews newest first', function () {
    $application = Application::factory()->for($this->post)->forInterview()->create();
    $old = ApplicationInterview::factory()->rescheduled()->for($application)->create(['scheduled_at' => now()->addDay()]);
    $current = ApplicationInterview::factory()->online()->for($application)->create(['scheduled_at' => now()->addDays(4)]);

    $this->actingAs($this->poster)->get(route('dashboard.applications.show', $application))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('application.can_schedule_interview', true)
        ->has('application.interviews', 2)
        ->where('application.interviews.0.id', $current->id)
        ->where('application.interviews.0.mode', 'online')
        ->where('application.interviews.0.meeting_link', 'https://meet.example.test/abc')
        ->where('application.interviews.0.can_update', true)
        ->where('application.interviews.1.id', $old->id)
        ->where('application.interviews.1.can_update', false));
});

test('endorsing closes the scheduled interview by whether its time has passed', function (string $when, InterviewStatus $status, bool $emailed) {
    Event::fake([InterviewUpdated::class]);
    $application = Application::factory()->for($this->post)->forInterview()->create();
    $interview = ApplicationInterview::factory()->for($application)->create(['scheduled_at' => now()->modify($when)]);

    $this->actingAs($this->poster)->patch(route('dashboard.applications.proceed', $application))->assertRedirect();

    expect($application->fresh()->stage)->toBe(ApplicationStage::Endorsed)
        ->and($interview->fresh()->status)->toBe($status);
    Event::assertDispatchedTimes(InterviewUpdated::class, $emailed ? 1 : 0);
})->with([
    'already held' => ['-1 day', InterviewStatus::Attended, false],
    'still ahead' => ['+1 day', InterviewStatus::Cancelled, true],
]);
