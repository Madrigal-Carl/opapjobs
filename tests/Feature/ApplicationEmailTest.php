<?php

use App\Enums\ApplicationStage;
use App\Enums\InterviewStatus;
use App\Events\ApplicationStageChanged;
use App\Listeners\SendApplicationStageChangedEmail;
use App\Listeners\SendApplicationSubmittedEmail;
use App\Listeners\SendInterviewUpdatedEmail;
use App\Models\Agency;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\JobPost;
use App\Models\User;
use App\Notifications\ApplicationStageChangedNotification;
use App\Notifications\ApplicationSubmittedNotification;
use App\Notifications\InterviewUpdatedNotification;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;
use Illuminate\Events\CallQueuedListener;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\Support\PublicCatalog;

beforeEach(function () {
    $this->agency = Agency::factory()->create(['agency_name' => 'Bright Horizons Manpower']);
    $this->poster = User::factory()->agency()->forAgency($this->agency)->create();
    $this->post = JobPost::factory()->forPoster($this->poster)->create(['job_title' => 'Welder']);
    $this->applicant = User::factory()->applicant()->create(['name' => 'Maria Santos']);
});

/** Each call applies to a new job by the same poster: an applicant applies to a job only once. */
function emailedApplication(ApplicationStage $stage = ApplicationStage::Pending): Application
{
    $post = Application::query()->exists()
        ? JobPost::factory()->forPoster(test()->poster)->create(['job_title' => 'Welder'])
        : test()->post;

    return Application::factory()->for($post)->for(test()->applicant, 'applicant')->create(['stage' => $stage]);
}

test('submitting an application emails the applicant once', function () {
    Notification::fake();
    Storage::fake('local');
    $post = PublicCatalog::post(PublicCatalog::agency());
    Storage::disk('local')->put('resumes/maria.pdf', '%PDF-1.4 resume');
    $resume = $this->applicant->documents()->create([
        'document_type' => 'resume', 'original_file_name' => 'resume.pdf', 'storage_path' => 'resumes/maria.pdf',
        'mime_type' => 'application/pdf', 'file_size_bytes' => 15, 'is_primary' => true, 'uploaded_at' => now(),
    ]);

    $this->actingAs($this->applicant)->post("/job/{$post->id}/apply", ['resume_document_id' => $resume->id])
        ->assertSessionHasNoErrors();

    Notification::assertSentToTimes($this->applicant, ApplicationSubmittedNotification::class, 1);
    Notification::assertSentTo($this->applicant, ApplicationSubmittedNotification::class,
        fn (ApplicationSubmittedNotification $notification): bool => $notification->application->is(Application::sole()));
    Notification::assertNotSentTo($this->applicant, ApplicationStageChangedNotification::class);
});

test('every staff stage change emails the applicant once with the new stage', function () {
    Notification::fake();
    $application = emailedApplication();
    $rejected = emailedApplication();

    $this->actingAs($this->poster)->patch(route('dashboard.applications.review', $application));
    $this->patch(route('dashboard.applications.proceed', $application));
    $this->post(route('dashboard.applications.interviews.store', $application), interviewPayload());
    $this->patch(route('dashboard.applications.proceed', $application));
    $this->patch(route('dashboard.applications.reject', $rejected), ['note' => 'Internal staff note.']);

    $sent = Notification::sent($this->applicant, ApplicationStageChangedNotification::class);
    expect($sent->map(fn (ApplicationStageChangedNotification $notification): array => [
        $notification->application->id, $notification->stage,
    ])->all())->toBe([
        [$application->id, ApplicationStage::Reviewed],
        [$application->id, ApplicationStage::Shortlisted],
        [$application->id, ApplicationStage::ForInterview],
        [$application->id, ApplicationStage::Endorsed],
        [$rejected->id, ApplicationStage::NotSelected],
    ]);
});

test('ignored auto-reviews and refused transitions send no email', function () {
    Notification::fake();
    $reviewed = emailedApplication(ApplicationStage::Reviewed);
    $hired = emailedApplication(ApplicationStage::Endorsed);

    $this->actingAs($this->poster)->patch(route('dashboard.applications.review', $reviewed));
    $this->patch(route('dashboard.applications.proceed', $hired));
    $this->patch(route('dashboard.applications.reject', $hired));

    Notification::assertNothingSent();
});

test('stage emails are queued and only after the transition commits', function () {
    Queue::fake();
    $application = emailedApplication();

    $this->actingAs($this->poster)->patch(route('dashboard.applications.proceed', $application));

    Queue::assertPushed(CallQueuedListener::class, fn (CallQueuedListener $job): bool => $job->class === SendApplicationStageChangedEmail::class);
    expect(new SendApplicationSubmittedEmail)->toBeInstanceOf(ShouldQueueAfterCommit::class)
        ->and(new SendApplicationStageChangedEmail)->toBeInstanceOf(ShouldQueueAfterCommit::class);
});

test('a rolled back stage change sends no email', function () {
    Notification::fake();
    $application = emailedApplication();

    try {
        DB::transaction(function () use ($application): void {
            ApplicationStageChanged::dispatch($application, ApplicationStage::Shortlisted);

            throw new RuntimeException('Rolled back.');
        });
    } catch (RuntimeException) {
    }

    Notification::assertNothingSent();
});

test('archived applicants are not emailed', function () {
    Notification::fake();
    $application = emailedApplication();
    $this->applicant->delete();

    $this->actingAs($this->poster)->patch(route('dashboard.applications.proceed', $application));

    expect($application->fresh()->stage)->toBe(ApplicationStage::Shortlisted);
    Notification::assertNothingSent();
});

test('the submission email confirms the job and agency', function () {
    $mail = (new ApplicationSubmittedNotification(emailedApplication()))->toMail($this->applicant);

    expect($mail->subject)->toBe('Application sent: Welder')
        ->and($mail->greeting)->toBe('Hello Maria Santos,')
        ->and($mail->introLines[0])->toBe('Your application for Welder with Bright Horizons Manpower was sent successfully.')
        ->and($mail->actionUrl)->toBe(route('applications'));
});

test('each stage email explains the new stage to the applicant', function (ApplicationStage $stage, string $subject, string $firstLine, string $actionRoute) {
    $mail = (new ApplicationStageChangedNotification(emailedApplication($stage), $stage))->toMail($this->applicant);

    expect($mail->subject)->toBe($subject)
        ->and($mail->greeting)->toBe('Hello Maria Santos,')
        ->and($mail->introLines[0])->toBe($firstLine)
        ->and($mail->actionUrl)->toBe(route($actionRoute));
})->with([
    'reviewed' => [ApplicationStage::Reviewed, 'Your application is being reviewed',
        'Your application for Welder is now being reviewed by Bright Horizons Manpower.', 'applications'],
    'shortlisted' => [ApplicationStage::Shortlisted, 'You have been shortlisted for Welder',
        'Good news! You have been shortlisted for Welder by Bright Horizons Manpower.', 'applications'],
    'for interview' => [ApplicationStage::ForInterview, 'You have been selected for an interview for Welder',
        'Good news! You have been selected for an interview for Welder by Bright Horizons Manpower.', 'applications'],
    'endorsed' => [ApplicationStage::Endorsed, 'Congratulations! You have been endorsed for Welder',
        'Congratulations! Bright Horizons Manpower has endorsed you to the employer for Welder.', 'applications'],
    'not selected' => [ApplicationStage::NotSelected, 'Update on your application for Welder',
        'Thank you for your interest in Welder with Bright Horizons Manpower.', 'jobs.index'],
]);

test('the not selected email says the agency is not proceeding and leaves out the staff note', function () {
    $application = emailedApplication(ApplicationStage::NotSelected);
    $application->stageHistory()->create([
        'from_stage' => ApplicationStage::Pending, 'to_stage' => ApplicationStage::NotSelected,
        'note' => 'Internal staff note.', 'created_at' => now(),
    ]);

    $rendered = (string) (new ApplicationStageChangedNotification($application, ApplicationStage::NotSelected))
        ->toMail($this->applicant)->render();

    expect($rendered)->toContain('decided not to proceed with your application')
        ->not->toContain('Internal staff note.');
});

test('pending is never sent as a stage change email', function () {
    new ApplicationStageChangedNotification(emailedApplication(), ApplicationStage::Pending);
})->throws(InvalidArgumentException::class);

test('the for interview email carries the booked interview details in its own timezone', function () {
    $application = emailedApplication(ApplicationStage::ForInterview);
    ApplicationInterview::factory()->for($application)->create([
        'scheduled_at' => '2026-12-10 01:30:00', 'timezone' => 'Asia/Manila', 'duration_minutes' => 45,
        'location' => 'Makati office', 'interviewer_name' => 'Ana Cruz',
        'contact_person_name' => 'Ben Reyes', 'contact_phone' => '+63 917 123 4567', 'notes' => 'Bring your passport.',
    ]);

    $mail = (new ApplicationStageChangedNotification($application, ApplicationStage::ForInterview))->toMail($this->applicant);

    expect($mail->introLines)->toBe([
        'Good news! You have been selected for an interview for Welder by Bright Horizons Manpower.',
        'Here are your interview details:',
        'Date and time: Thursday, December 10, 2026 at 9:30 AM (Asia/Manila)',
        'Duration: 45 minutes',
        'Interview type: In person',
        'Location: Makati office',
        'Interviewer: Ana Cruz',
        'Contact: Ben Reyes · +63 917 123 4567',
        'Notes from the agency: Bring your passport.',
    ]);
});

test('rescheduling, cancelling and missing an interview email the applicant; attending does not', function () {
    Notification::fake();
    $application = emailedApplication(ApplicationStage::ForInterview);
    $first = ApplicationInterview::factory()->for($application)->create();

    $this->actingAs($this->poster)->post(route('dashboard.applications.interviews.store', $application), interviewPayload());
    $second = ApplicationInterview::query()->latest('id')->first();
    $this->patch(route('dashboard.interviews.status', $second), ['status' => 'cancelled', 'reason' => 'The employer paused hiring.']);

    $missed = ApplicationInterview::factory()->for(emailedApplication(ApplicationStage::ForInterview))->create();
    $this->patch(route('dashboard.interviews.status', $missed), ['status' => 'not_attended']);
    $attended = ApplicationInterview::factory()->for(emailedApplication(ApplicationStage::ForInterview))->create();
    $this->patch(route('dashboard.interviews.status', $attended), ['status' => 'attended']);

    $sent = Notification::sent($this->applicant, InterviewUpdatedNotification::class);
    expect($first->fresh()->status)->toBe(InterviewStatus::Rescheduled)
        ->and($sent->map(fn (InterviewUpdatedNotification $notification): array => [
            $notification->interview->id, $notification->status,
        ])->all())->toBe([
            [$second->id, InterviewStatus::Rescheduled],
            [$second->id, InterviewStatus::Cancelled],
            [$missed->id, InterviewStatus::NotAttended],
        ]);
    Notification::assertNotSentTo($this->applicant, ApplicationStageChangedNotification::class);
});

test('rejecting an application with a scheduled interview sends only the not selected email', function () {
    Notification::fake();
    $application = emailedApplication(ApplicationStage::ForInterview);
    ApplicationInterview::factory()->for($application)->create();

    $this->actingAs($this->poster)->patch(route('dashboard.applications.reject', $application));

    Notification::assertNotSentTo($this->applicant, InterviewUpdatedNotification::class);
    Notification::assertSentToTimes($this->applicant, ApplicationStageChangedNotification::class, 1);
});

test('each interview update email explains the change', function (InterviewStatus $status, string $subject, string $firstLine) {
    $interview = ApplicationInterview::factory()->for(emailedApplication(ApplicationStage::ForInterview))->create([
        'scheduled_at' => '2026-12-10 01:30:00', 'contact_person_name' => 'Ben Reyes', 'contact_phone' => null,
        'cancellation_reason' => $status === InterviewStatus::Cancelled ? 'The employer paused hiring.' : null,
    ]);

    $mail = (new InterviewUpdatedNotification($interview, $status))->toMail($this->applicant);

    expect($mail->subject)->toBe($subject)
        ->and($mail->greeting)->toBe('Hello Maria Santos,')
        ->and($mail->introLines[0])->toBe($firstLine)
        ->and($mail->actionUrl)->toBe(route('applications'));
    if ($status === InterviewStatus::Rescheduled) {
        expect($mail->introLines)->toContain('Date and time: Thursday, December 10, 2026 at 9:30 AM (Asia/Manila)');
    }
    if ($status === InterviewStatus::Cancelled) {
        expect($mail->introLines)->toContain('Reason: The employer paused hiring.');
    }
    if ($status === InterviewStatus::NotAttended) {
        expect($mail->introLines)->toContain('Contact: Ben Reyes');
    }
})->with([
    'rescheduled' => [InterviewStatus::Rescheduled, 'Your interview for Welder has been rescheduled',
        'Bright Horizons Manpower has rescheduled your interview for Welder. Here are the new details:'],
    'cancelled' => [InterviewStatus::Cancelled, 'Your interview for Welder has been cancelled',
        'Bright Horizons Manpower has cancelled your interview for Welder.'],
    'not attended' => [InterviewStatus::NotAttended, 'You missed your interview for Welder',
        'Bright Horizons Manpower has marked you as not attending your interview for Welder.'],
]);

test('interview update emails are queued after commit and attended is never emailed', function () {
    expect(new SendInterviewUpdatedEmail)->toBeInstanceOf(ShouldQueueAfterCommit::class);

    new InterviewUpdatedNotification(ApplicationInterview::factory()->create(), InterviewStatus::Attended);
})->throws(InvalidArgumentException::class);
