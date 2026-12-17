<?php

use App\Enums\ApplicationStage;
use App\Enums\InterviewStatus;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\AuditLog;
use App\Models\User;
use App\Notifications\ApplicationStageChangedNotification;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\PublicCatalog;

beforeEach(function () {
    Notification::fake();
    $this->applicant = User::factory()->applicant()->create();
    $this->post = PublicCatalog::post(PublicCatalog::agency());
    $this->application = Application::factory()->for($this->post, 'jobPost')->for($this->applicant, 'applicant')->create();
});

test('applicants withdraw an application that is still in progress', function (ApplicationStage $stage) {
    $this->application->update(['stage' => $stage]);

    $this->actingAs($this->applicant)->from(route('applications'))
        ->patch(route('jobs.withdraw', $this->post->id))
        ->assertRedirect(route('applications'))
        ->assertInertiaFlash('toast', ['type' => 'success', 'message' => 'Application withdrawn.']);

    $this->assertDatabaseHas('application_stage_history', [
        'application_id' => $this->application->id, 'from_stage' => $stage->value, 'to_stage' => 'withdrawn',
        'changed_by_user_id' => $this->applicant->id,
    ]);
    expect(AuditLog::query()->where('action', 'application.stage_changed')->sole()->actor_user_id)->toBe($this->applicant->id);
    $this->get(route('applications'))->assertInertia(fn (Assert $page) => $page
        ->has('applied', 1)->where('applied.0.applicationStage', 'withdrawn'));
    Notification::assertNotSentTo($this->applicant, ApplicationStageChangedNotification::class);
})->with([
    'pending' => ApplicationStage::Pending,
    'reviewed' => ApplicationStage::Reviewed,
    'shortlisted' => ApplicationStage::Shortlisted,
    'for interview' => ApplicationStage::ForInterview,
]);

test('withdrawing cancels the booked interview', function () {
    $this->application->update(['stage' => ApplicationStage::ForInterview]);
    $interview = ApplicationInterview::factory()->for($this->application)->create();

    $this->actingAs($this->applicant)->patch(route('jobs.withdraw', $this->post->id))->assertRedirect();

    expect($interview->fresh()->status)->toBe(InterviewStatus::Cancelled);
});

test('finished applications cannot be withdrawn', function (ApplicationStage $stage, string $label) {
    $this->application->update(['stage' => $stage]);

    $this->actingAs($this->applicant)->patch(route('jobs.withdraw', $this->post->id))
        ->assertInertiaFlash('toast', ['type' => 'error', 'message' => "Applications in the {$label} stage can no longer change."]);

    expect($this->application->fresh()->stage)->toBe($stage);
    $this->assertDatabaseCount('application_stage_history', 0);
})->with([
    'endorsed' => [ApplicationStage::Endorsed, 'Endorsed'],
    'not selected' => [ApplicationStage::NotSelected, 'Not Selected'],
    'already withdrawn' => [ApplicationStage::Withdrawn, 'Withdrawn'],
]);

test('nobody can withdraw an application that is not their own', function () {
    $this->actingAs(User::factory()->applicant()->create())
        ->patch(route('jobs.withdraw', $this->post->id))->assertNotFound();

    $this->actingAs($this->post->poster)->patch(route('jobs.withdraw', $this->post->id));

    expect($this->application->fresh()->stage)->toBe(ApplicationStage::Pending);
});

test('guests are sent to sign in before withdrawing', function () {
    $this->patch(route('jobs.withdraw', $this->post->id))->assertRedirect(route('login'));
});

test('staff see a withdrawn application but can no longer move it', function () {
    $this->application->update(['stage' => ApplicationStage::Withdrawn]);

    $this->actingAs($this->post->poster)->get(route('dashboard.applications', ['stage' => 'withdrawn']))
        ->assertInertia(fn (Assert $page) => $page->has('applications.data', 1)
            ->where('applications.data.0.can_proceed', false)->where('applications.data.0.can_reject', false));
    $this->patch(route('dashboard.applications.proceed', $this->application));
    $this->patch(route('dashboard.applications.reject', $this->application));

    expect($this->application->fresh()->stage)->toBe(ApplicationStage::Withdrawn);
});
