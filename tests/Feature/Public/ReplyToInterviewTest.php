<?php

use App\Enums\ApplicationStage;
use App\Enums\InterviewReply;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\User;
use App\Notifications\InterviewReplyNotification;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\PublicCatalog;

beforeEach(function () {
    Notification::fake();
    $this->applicant = User::factory()->applicant()->create();
    $this->post = PublicCatalog::post(PublicCatalog::agency());
    $application = Application::factory()->for($this->post, 'jobPost')->for($this->applicant, 'applicant')->create(['stage' => ApplicationStage::ForInterview]);
    $this->interview = ApplicationInterview::factory()->for($application)->create(['location' => '12 Taft Avenue']);
});

test('My Jobs shows the booked interview and takes an answer the agency is told about', function () {
    $this->actingAs($this->applicant)->get(route('applications'))->assertInertia(fn (Assert $page) => $page
        ->where('applied.0.interview.location', '12 Taft Avenue')->where('applied.0.interview.canReply', true)->where('applied.0.interview.reply', null));

    $this->patch(route('interviews.reply', $this->interview), ['reply' => 'move_requested', 'note' => 'Friday afternoon'])
        ->assertInertiaFlash('toast.type', 'success');

    expect($this->interview->refresh()->applicant_reply)->toBe(InterviewReply::MoveRequested)
        ->and($this->interview->applicant_reply_note)->toBe('Friday afternoon');
    Notification::assertSentTo($this->post->poster, InterviewReplyNotification::class,
        fn (InterviewReplyNotification $sent) => $sent->reply === InterviewReply::MoveRequested && $sent->note === 'Friday afternoon');
});

test('asking to move an interview needs a note', function () {
    $this->actingAs($this->applicant)->patch(route('interviews.reply', $this->interview), ['reply' => 'move_requested'])
        ->assertSessionHasErrors('note');
});

test('only the applicant can answer, and only while the interview is booked and ahead', function () {
    $this->actingAs(User::factory()->applicant()->create())
        ->patch(route('interviews.reply', $this->interview), ['reply' => 'confirmed'])->assertNotFound();

    $this->interview->update(['scheduled_at' => now()->subHour()]);
    $this->actingAs($this->applicant)->patch(route('interviews.reply', $this->interview), ['reply' => 'confirmed'])
        ->assertInertiaFlash('toast.type', 'error');

    expect($this->interview->refresh()->applicant_reply)->toBeNull();
    Notification::assertNothingSent();
});
