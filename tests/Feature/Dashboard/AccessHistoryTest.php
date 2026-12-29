<?php

use App\Models\ApplicantDocument;
use App\Models\ApplicantProfile;
use App\Models\Application;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Events\TwoFactorAuthenticationFailed;

function accessHistory(): array
{
    return AuditLog::query()->orderBy('id')->get(['actor_user_id', 'action', 'subject_id'])->toArray();
}

test('a sign-in and a wrong password are recorded, and the wrong one names nobody', function () {
    $user = User::factory()->applicant()->create(['password' => 'right-password']);

    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'wrong-password']);
    $this->post(route('login.store'), ['email' => 'nobody@example.test', 'password' => 'wrong-password']);
    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'right-password']);

    $this->assertAuthenticatedAs($user);
    expect(accessHistory())->toBe([
        ['actor_user_id' => null, 'action' => 'account.sign_in_failed', 'subject_id' => $user->id],
        ['actor_user_id' => $user->id, 'action' => 'account.signed_in', 'subject_id' => $user->id],
    ]);
});

test('a wrong two-factor code and a suspended account count as failed', function () {
    $user = User::factory()->applicant()->create(['password' => 'right-password', 'suspended_at' => now()]);

    event(new TwoFactorAuthenticationFailed($user));
    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'right-password']);

    $this->assertGuest();
    expect(AuditLog::query()->orderBy('id')->get()->map(fn (AuditLog $log) => [$log->action, $log->changes['reason']])->all())->toBe([
        ['account.sign_in_failed', 'Wrong two-factor code'],
        ['account.sign_in_failed', 'Account is suspended'],
    ]);
});

test('opening a profile, an application and a file is recorded, once an hour for pages', function () {
    Storage::fake('local');
    $superadmin = User::factory()->superadmin()->create();
    $application = Application::factory()->create();
    $applicant = $application->applicant;
    ApplicantProfile::query()->updateOrCreate(['user_id' => $applicant->id], ['is_visible_to_agencies' => true]);
    $document = ApplicantDocument::query()->create([
        'applicant_user_id' => $applicant->id, 'document_type' => 'resume', 'original_file_name' => 'maria.pdf',
        'storage_path' => 'applicants/maria.pdf', 'mime_type' => 'application/pdf', 'file_size_bytes' => 4, 'is_primary' => true, 'uploaded_at' => now(),
    ]);
    $application->forceFill(['resume_document_id' => $document->id])->save();
    Storage::disk('local')->put('applicants/maria.pdf', 'file');
    $this->actingAs($superadmin);

    $this->get(route('dashboard.applicants.show', $applicant))->assertOk();
    $this->get(route('dashboard.applicants.show', $applicant))->assertOk();
    $this->get(route('dashboard.applications.show', $application))->assertOk();
    $this->get(route('dashboard.applications.documents', [$application, $document]))->assertOk();

    expect(accessHistory())->toBe([
        ['actor_user_id' => $superadmin->id, 'action' => 'applicant.viewed', 'subject_id' => $applicant->id],
        ['actor_user_id' => $superadmin->id, 'action' => 'application.viewed', 'subject_id' => $application->id],
        ['actor_user_id' => $superadmin->id, 'action' => 'application.document_opened', 'subject_id' => $application->id],
    ])->and(AuditLog::query()->latest('id')->first()->changes)->toBe(['document' => 'resume']);

    $this->travel(61)->minutes();
    $this->get(route('dashboard.applicants.show', $applicant));
    expect(AuditLog::query()->where('action', 'applicant.viewed')->count())->toBe(2);
});

test('the audit log keeps sign-ins and opened profiles out of the changes, under their own filters', function () {
    $superadmin = User::factory()->superadmin()->create();
    foreach ([['account.suspended', $superadmin->id], ['account.sign_in_failed', null], ['applicant.viewed', $superadmin->id]] as [$action, $actor]) {
        AuditLog::query()->create(['actor_user_id' => $actor, 'action' => $action, 'subject_type' => User::class, 'subject_id' => $superadmin->id, 'changes' => [], 'ip_address' => '127.0.0.1', 'created_at' => now()]);
    }
    $actions = fn (array $query): array => array_column($this->actingAs($superadmin)->get(route('dashboard.system.audit-log', $query))->inertiaProps('entries.data'), 'action');

    expect($actions([]))->toBe(['Suspended an account'])
        ->and($actions(['action' => 'sign_ins']))->toBe(['Failed sign-in'])
        ->and($actions(['action' => 'views']))->toBe(['Opened an applicant’s profile']);

    $this->get(route('dashboard.system.audit-log', ['action' => 'sign_ins']))
        ->assertInertia(fn (Assert $page) => $page->where('entries.data.0.actor', ['name' => 'Not known', 'role' => null]));
});
