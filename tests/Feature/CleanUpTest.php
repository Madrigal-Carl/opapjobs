<?php

use App\Enums\ApplicationStage;
use App\Enums\ContactMessageStatus;
use App\Models\ApplicantDocument;
use App\Models\Application;
use App\Models\AuditLog;
use App\Models\ContactMessage;
use App\Models\User;
use Illuminate\Support\Facades\Storage;

test('deletes only what is past its time', function () {
    Storage::fake('local');
    $user = User::factory()->superadmin()->create();
    $log = fn (string $action, $at) => AuditLog::query()->create(['actor_user_id' => $user->id, 'action' => $action, 'subject_type' => User::class, 'subject_id' => $user->id, 'changes' => [], 'ip_address' => '127.0.0.1', 'created_at' => $at]);
    $log('account.signed_in', now()->subMonths(13));
    $kept = [$log('account.signed_in', now()->subMonths(11))->id, $log('account.suspended', now()->subYears(5))->id];

    $old = ['status' => ContactMessageStatus::Resolved, 'resolved_at' => now()->subMonths(25)];
    ContactMessage::factory()->create($old)->replies()->create(['body' => 'Hi']);
    $messages = [
        ContactMessage::factory()->create(['status' => ContactMessageStatus::Resolved, 'resolved_at' => now()->subMonths(23)])->id,
        ContactMessage::factory()->create(['created_at' => now()->subYears(4)])->id,
    ];

    $file = function (ApplicationStage $stage, ?string $removed): ApplicantDocument {
        $application = Application::factory()->create(['stage' => $stage]);
        $document = ApplicantDocument::query()->create([
            'applicant_user_id' => $application->applicant_user_id, 'document_type' => 'resume', 'original_file_name' => 'cv.pdf',
            'storage_path' => "applicants/{$application->id}.pdf", 'mime_type' => 'application/pdf', 'file_size_bytes' => 1, 'is_primary' => false, 'uploaded_at' => now(),
        ]);
        Storage::disk('local')->put($document->storage_path, 'x');
        $application->forceFill(['resume_document_id' => $document->id])->save();
        $application->supportingDocuments()->attach($document->id, ['requirement_name' => 'CV']);
        $document->forceFill(['deleted_at' => $removed])->save();

        return $document;
    };
    $gone = $file(ApplicationStage::NotSelected, now()->subMonths(25));
    $stays = [
        $file(ApplicationStage::NotSelected, now()->subMonths(23)),
        $file(ApplicationStage::NotSelected, null),
        $file(ApplicationStage::ForInterview, now()->subMonths(25)),
    ];

    $this->artisan('opap:clean-up')->expectsOutput('1 old messages, 1 sign-in and viewing records and 1 removed files deleted.')->assertSuccessful();

    expect(AuditLog::query()->orderBy('id')->pluck('id')->all())->toBe($kept)
        ->and(ContactMessage::query()->orderBy('id')->pluck('id')->all())->toBe($messages)
        ->and(ApplicantDocument::withTrashed()->orderBy('id')->pluck('id')->all())->toBe(array_column($stays, 'id'))
        ->and(Application::query()->count())->toBe(4);
    Storage::disk('local')->assertMissing($gone->storage_path);
    Storage::disk('local')->assertExists(array_column($stays, 'storage_path'));
});
