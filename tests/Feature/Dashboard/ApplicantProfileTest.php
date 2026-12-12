<?php

use App\Models\Agency;
use App\Models\Application;
use App\Models\JobPost;
use App\Models\User;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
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
        ->where('profile.avatarUrl', fn (string $url) => str_starts_with($url, route('dashboard.applicants.photo', $applicant)))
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

test('previous and next follow the list the profile was opened from', function () {
    $ana = profiledApplicant();
    $ben = profiledApplicant();
    $ben->update(['name' => 'Ben Diaz']);
    $carla = profiledApplicant();
    $carla->update(['name' => 'Carla Reyes']);
    $carla->skills()->update(['skill_name' => 'Plumbing']);
    $dino = profiledApplicant();
    $dino->update(['name' => 'Dino Santos']);
    $viewer = profileViewer();

    // Welders by name: Ana, Ben, Dino. Carla doesn't match the search, so she is skipped.
    $this->actingAs($viewer)->get(route('dashboard.applicants.show', ['applicant' => $ben, 'q' => 'TIG', 'sort' => 'name']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('neighbours', ['previous' => $ana->id, 'next' => $dino->id])
            ->where('listQuery', ['q' => 'TIG', 'sort' => 'name']));
    $this->actingAs($viewer)->get(route('dashboard.applicants.show', ['applicant' => $ben, 'sort' => 'bogus']))
        ->assertInertia(fn (Assert $page) => $page->where('listQuery', []));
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

test('staff load a visible applicant\'s photo, and nothing for hidden ones or missing photos', function () {
    Storage::fake('local');
    Storage::disk('local')->put('avatars/ana.jpg', 'photo-bytes');
    $visible = profiledApplicant();
    $hidden = profiledApplicant(visible: false);
    $noPhoto = profiledApplicant();
    $noPhoto->applicantProfile()->update(['avatar_path' => null]);
    $viewer = profileViewer();

    $this->actingAs($viewer)->get(route('dashboard.applicants.photo', $visible))
        ->assertOk()->assertStreamedContent('photo-bytes');
    $this->actingAs($viewer)->get(route('dashboard.applicants.photo', $hidden))->assertNotFound();
    $this->actingAs($viewer)->get(route('dashboard.applicants.photo', $noPhoto))->assertNotFound();
    $this->actingAs($viewer)->get(route('dashboard.applicants.show', $noPhoto))
        ->assertInertia(fn (Assert $page) => $page->where('profile.avatarUrl', ''));
});
