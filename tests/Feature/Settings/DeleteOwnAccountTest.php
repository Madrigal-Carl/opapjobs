<?php

use App\Enums\ApplicationStage;
use App\Enums\InterviewStatus;
use App\Models\ApplicantDocument;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\ContactMessage;
use App\Models\User;
use App\Notifications\AgencyApplicationNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Tests\Support\PublicCatalog;

beforeEach(function () {
    Notification::fake();
    Storage::fake('local');
});

test('deleting an account withdraws open applications and erases personal data and files', function () {
    $user = User::factory()->applicant()->create(['email' => 'maria@example.com', 'name' => 'Maria Santos']);
    $post = PublicCatalog::post(PublicCatalog::agency());
    Storage::disk('local')->put("applicants/{$user->id}/documents/cv.pdf", 'cv');
    $resume = ApplicantDocument::query()->create([
        'applicant_user_id' => $user->id, 'document_type' => 'resume', 'original_file_name' => 'Maria CV.pdf',
        'storage_path' => "applicants/{$user->id}/documents/cv.pdf", 'mime_type' => 'application/pdf', 'file_size_bytes' => 2, 'uploaded_at' => now(),
    ]);
    $resume->delete();
    $application = Application::factory()->for($post, 'jobPost')->for($user, 'applicant')->create([
        'stage' => ApplicationStage::ForInterview, 'resume_document_id' => $resume->id, 'cover_letter' => 'I am Maria.',
    ]);
    $interview = ApplicationInterview::factory()->for($application)->create(['applicant_reply_note' => 'Call my home.']);
    $user->applicantProfile()->updateOrCreate([], ['headline' => 'Welder', 'phone_number' => '+639170000000']);
    ContactMessage::factory()->create(['user_id' => $user->id, 'name' => $user->name, 'email' => $user->email]);

    $this->actingAs($user)->delete(route('profile.destroy'), ['password' => 'password'])->assertRedirect(route('home'));

    $this->assertGuest();
    $erased = User::withTrashed()->findOrFail($user->id);
    expect($erased->trashed())->toBeTrue()
        ->and($erased->name)->toBe('Deleted account')
        ->and($erased->email)->toMatch("/^deleted-{$user->id}-\w+@deleted\.invalid$/")
        ->and($application->refresh()->only('stage', 'cover_letter', 'resume_document_id'))
        ->toBe(['stage' => ApplicationStage::Withdrawn, 'cover_letter' => null, 'resume_document_id' => null])
        ->and($interview->refresh()->status)->toBe(InterviewStatus::Cancelled)
        ->and($interview->applicant_reply_note)->toBeNull()
        ->and(ContactMessage::sole()->only('name', 'email', 'user_id'))
        ->toBe(['name' => null, 'email' => $erased->email, 'user_id' => null]);
    $this->assertDatabaseMissing('applicant_profiles', ['user_id' => $user->id]);
    $this->assertDatabaseCount('applicant_documents', 0);
    Storage::disk('local')->assertMissing("applicants/{$user->id}/documents/cv.pdf");
    Notification::assertSentTo($post->poster, AgencyApplicationNotification::class);

    // The email is free again, and the agency still sees that someone applied.
    expect(User::withTrashed()->where('email', 'maria@example.com')->exists())->toBeFalse();
    $this->actingAs($post->poster)->get(route('dashboard.applications.show', $application))->assertOk();
});

test('an erased staff account cannot be listed as archived or restored', function () {
    $agency = PublicCatalog::agency();
    $admin = User::factory()->admin()->forAgency($agency)->create();
    $agency->update(['admin_user_id' => $admin->id]);
    $staff = User::factory()->agency()->forAgency($agency)->create();

    $this->actingAs($staff)->delete(route('profile.destroy'), ['password' => 'password'])->assertSessionHasNoErrors();

    $this->actingAs($admin)->patch(route('dashboard.accounts.restore', $staff->id))->assertNotFound();
    expect(DB::table('audit_logs')->where('action', 'account.erased')->count())->toBe(1);
});
