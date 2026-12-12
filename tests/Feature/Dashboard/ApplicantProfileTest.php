<?php

use App\Models\Agency;
use App\Models\Application;
use App\Models\JobPost;
use App\Models\User;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

function profileViewer(): User
{
    return User::factory()->agency()->forAgency(Agency::factory()->create())->create();
}

function profiledApplicant(bool $visible = true): User
{
    $user = User::factory()->applicant()->create(['name' => 'Ana Cruz']);
    $user->applicantProfile()->create([
        'headline' => 'Certified welder', 'professional_summary' => 'Ten years welding.',
        'default_cover_letter' => 'Private template', 'is_visible_to_agencies' => $visible,
        'avatar_path' => 'avatars/ana.jpg',
    ]);
    $user->skills()->create(['skill_name' => 'TIG welding', 'skill_level' => 'expert', 'sort_order' => 1]);

    return $user;
}

test('staff see a visible applicant profile without private fields', function () {
    $applicant = profiledApplicant();

    $this->actingAs(profileViewer())->get(route('dashboard.applicants.show', $applicant))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('dashboard/applicants/show')
        ->where('profile.name', 'Ana Cruz')
        ->where('profile.headline', 'Certified welder')
        ->where('profile.skills.0.name', 'TIG welding')
            // The photo route serves only the signed-in applicant's own photo.
        ->where('profile.avatarUrl', '')
        ->missing('profile.coverLetter')
        ->missing('profile.documents')
        ->missing('profile.visibleToEmployers'));
});

test('hidden, archived, suspended and non-applicant profiles are not found', function () {
    $hidden = profiledApplicant(visible: false);
    $archived = profiledApplicant();
    $archived->delete();
    $staff = profileViewer();
    $suspended = profiledApplicant();
    $suspended->forceFill(['suspended_at' => now()])->save();
    $viewer = profileViewer();

    foreach ([$hidden->id, $archived->id, $suspended->id, $staff->id, 999999] as $id) {
        $this->actingAs($viewer)->get(route('dashboard.applicants.show', $id))->assertNotFound();
    }
});

test('application detail says whether the applicant profile can be opened', function (bool $visible) {
    $poster = profileViewer();
    $post = JobPost::factory()->forPoster($poster)->create();
    $application = Application::factory()->for($post)->for(profiledApplicant($visible), 'applicant')->create();

    $this->actingAs($poster)->get(route('dashboard.applications.show', $application))
        ->assertInertia(fn (Assert $page) => $page->where('application.applicant.profile_visible', $visible));
})->with([true, false]);

test('application detail hides the profile link for a suspended applicant', function () {
    $poster = profileViewer();
    $post = JobPost::factory()->forPoster($poster)->create();
    $applicant = profiledApplicant();
    $applicant->forceFill(['suspended_at' => now()])->save();
    $application = Application::factory()->for($post)->for($applicant, 'applicant')->create();

    $this->actingAs($poster)->get(route('dashboard.applications.show', $application))
        ->assertInertia(fn (Assert $page) => $page->where('application.applicant.profile_visible', false));
});

test('the profile links to its neighbours in the directory order', function () {
    $first = profiledApplicant();
    $first->experiences()->create(['job_role' => 'Welder', 'company_name' => 'Acme', 'started_on' => now()->subYears(9), 'work_location' => 'Cebu', 'responsibilities' => 'Welding', 'sort_order' => 1]);
    $middle = profiledApplicant();
    $middle->experiences()->create(['job_role' => 'Welder', 'company_name' => 'Acme', 'started_on' => now()->subYears(3), 'work_location' => 'Cebu', 'responsibilities' => 'Welding', 'sort_order' => 1]);
    $last = profiledApplicant();
    $viewer = profileViewer();

    $this->actingAs($viewer)->get(route('dashboard.applicants.show', $middle))
        ->assertInertia(fn (Assert $page) => $page
            ->where('neighbours', ['previous' => $first->id, 'next' => $last->id])
            ->where('isSaved', false));
    $this->actingAs($viewer)->get(route('dashboard.applicants.show', $first))
        ->assertInertia(fn (Assert $page) => $page->where('neighbours.previous', null));
});

test('the profile page never reads the applicant\'s uploaded files', function () {
    $applicant = profiledApplicant();
    $viewer = profileViewer();
    $fileQueries = 0;
    DB::listen(function (QueryExecuted $query) use (&$fileQueries) {
        $fileQueries += str_contains($query->sql, 'applicant_documents') ? 1 : 0;
    });

    $this->actingAs($viewer)->get(route('dashboard.applicants.show', $applicant))->assertOk();

    expect($fileQueries)->toBe(0);
});
