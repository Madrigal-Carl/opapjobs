<?php

use App\Enums\Availability;
use App\Models\Agency;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

function directoryApplicant(string $name, array $profile = [], array $skills = [], ?string $startedOn = null): User
{
    $user = User::factory()->applicant()->create(['name' => $name]);
    $user->applicantProfile()->create(array_merge([
        'headline' => 'Welder', 'current_location' => 'Cebu', 'is_visible_to_agencies' => true,
        'availability' => Availability::Immediately, 'preferred_pathway' => 'landbased',
    ], $profile));

    foreach ($skills as $order => $skill) {
        $user->skills()->create(['skill_name' => $skill, 'skill_level' => 'advanced', 'sort_order' => $order]);
    }

    if ($startedOn !== null) {
        $user->experiences()->create([
            'job_role' => 'Welder', 'company_name' => 'Acme', 'started_on' => $startedOn,
            'ended_on' => null, 'work_location' => 'Cebu', 'responsibilities' => 'Welding', 'sort_order' => 1,
        ]);
    }

    return $user;
}

function directoryViewer(): User
{
    return User::factory()->agency()->forAgency(Agency::factory()->create())->create();
}

test('only visible applicant accounts are listed, with row fields', function () {
    $visible = directoryApplicant('Ana Cruz', skills: ['TIG welding', 'Rigging', 'Blueprints', 'Safety'], startedOn: now()->subYears(5)->toDateString());
    directoryApplicant('Hidden Person', ['is_visible_to_agencies' => false]);
    directoryApplicant('Archived Person')->delete();
    User::factory()->agency()->forAgency(Agency::factory()->create())->create(['name' => 'Staff Person']);

    $this->actingAs(directoryViewer())->get(route('dashboard.applicants'))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('dashboard/applicants')
        ->has('applicants.data', 1)
        ->where('applicants.meta.total', 1)
        ->where('applicants.data.0', [
            'id' => $visible->id,
            'name' => 'Ana Cruz',
            'initials' => 'AC',
            'headline' => 'Welder',
            'location' => 'Cebu',
            'pathway' => 'landbased',
            'availability' => 'immediately',
            'experience_months' => 60,
            'skills' => ['TIG welding', 'Rigging', 'Blueprints'],
            'is_saved' => false,
        ])
        ->where('filters', ['q' => null, 'availability' => null, 'sort' => 'experience', 'status' => null]));
});

test('search matches skills without duplicating rows', function () {
    directoryApplicant('Ana Cruz', skills: ['Welding', 'Welding inspection']);
    directoryApplicant('Ben Reyes', ['headline' => 'Cook'], ['Baking']);

    $this->actingAs(directoryViewer())->get(route('dashboard.applicants', ['q' => 'weld']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('applicants.data', 1)
            ->where('applicants.data.0.name', 'Ana Cruz'));
});

test('availability filters the list', function () {
    directoryApplicant('Ana Cruz');
    directoryApplicant('Ben Reyes', ['availability' => Availability::Within1Month]);

    $this->actingAs(directoryViewer())->get(route('dashboard.applicants', ['availability' => 'within_1_month']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('applicants.data', 1)
            ->where('applicants.data.0.name', 'Ben Reyes'));
});

test('sorts by experience, by name, and with this staff member\'s saved applicants first', function () {
    $junior = directoryApplicant('Ana Cruz', startedOn: now()->subYear()->toDateString());
    directoryApplicant('Ben Reyes', startedOn: now()->subYears(9)->toDateString());
    $none = directoryApplicant('Carla Diaz');
    $viewer = directoryViewer();
    $colleague = directoryViewer();
    $this->actingAs($viewer)->post(route('dashboard.applicants.save', $none))->assertRedirect();
    $this->actingAs($colleague)->post(route('dashboard.applicants.save', $junior))->assertRedirect();

    $names = fn (array $query) => collect($this->actingAs($viewer)->get(route('dashboard.applicants', $query))
        ->inertiaProps('applicants.data'))->pluck('name')->all();

    expect($names([]))->toBe(['Ben Reyes', 'Ana Cruz', 'Carla Diaz'])
        ->and($names(['sort' => 'name']))->toBe(['Ana Cruz', 'Ben Reyes', 'Carla Diaz'])
        ->and($names(['sort' => 'saved', 'status' => null]))->toBe(['Carla Diaz', 'Ben Reyes', 'Ana Cruz']);
});

test('kpis count visible profiles and this staff member\'s saved applicants', function () {
    $ana = directoryApplicant('Ana Cruz');
    directoryApplicant('Ben Reyes', ['availability' => Availability::Within2Weeks, 'preferred_pathway' => 'seabased']);
    $hidden = directoryApplicant('Hidden Person', ['is_visible_to_agencies' => false]);
    $viewer = directoryViewer();
    $this->actingAs($viewer)->post(route('dashboard.applicants.save', $ana));
    $this->actingAs(directoryViewer())->post(route('dashboard.applicants.save', $ana));
    unset($hidden);

    $this->actingAs($viewer)->get(route('dashboard.applicants'))
        ->assertInertia(fn (Assert $page) => $page
            ->missing('kpis')
            ->loadDeferredProps(fn (Assert $reload) => $reload
                ->where('kpis', ['profiles' => 2, 'available_now' => 1, 'landbased' => 1, 'seabased' => 1, 'saved' => 1])));
});

test('applicants are turned away from the directory', function () {
    $this->actingAs(User::factory()->applicant()->create())
        ->get(route('dashboard.applicants'))
        ->assertRedirect();
});

test('suspended applicants are not listed', function () {
    directoryApplicant('Ana Cruz');
    directoryApplicant('Suspended Person')->forceFill(['suspended_at' => now()])->save();

    $this->actingAs(directoryViewer())->get(route('dashboard.applicants'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('applicants.data', 1)
            ->where('applicants.data.0.name', 'Ana Cruz'));
});

test('staff save and unsave visible applicants only', function () {
    $ana = directoryApplicant('Ana Cruz');
    $hidden = directoryApplicant('Hidden Person', ['is_visible_to_agencies' => false]);
    $viewer = directoryViewer();

    $this->actingAs($viewer)->post(route('dashboard.applicants.save', $ana))->assertRedirect();
    $this->actingAs($viewer)->post(route('dashboard.applicants.save', $ana))->assertRedirect();
    $this->assertDatabaseCount('saved_applicants', 1);
    $this->actingAs($viewer)->get(route('dashboard.applicants'))
        ->assertInertia(fn (Assert $page) => $page->where('applicants.data.0.is_saved', true));

    $this->actingAs($viewer)->post(route('dashboard.applicants.save', $hidden))->assertNotFound();

    $this->actingAs($viewer)->delete(route('dashboard.applicants.unsave', $ana))->assertRedirect();
    $this->assertDatabaseCount('saved_applicants', 0);
});

test('most experience ranks by time actually worked, counting overlapping roles once', function () {
    $longAgo = directoryApplicant('Ana Cruz');
    $longAgo->experiences()->create([
        'job_role' => 'Welder', 'company_name' => 'Acme', 'started_on' => now()->subYears(10)->startOfMonth(),
        'ended_on' => now()->subYears(9)->startOfMonth(), 'work_location' => 'Cebu', 'responsibilities' => 'Welding', 'sort_order' => 1,
    ]);
    $steady = directoryApplicant('Ben Reyes', startedOn: now()->subYears(5)->startOfMonth()->toDateString());
    $steady->experiences()->create([
        'job_role' => 'Rigger', 'company_name' => 'Acme', 'started_on' => now()->subYears(4)->startOfMonth(),
        'ended_on' => now()->subYears(3)->startOfMonth(), 'work_location' => 'Cebu', 'responsibilities' => 'Rigging', 'sort_order' => 2,
    ]);

    $rows = $this->actingAs(directoryViewer())->get(route('dashboard.applicants'))->inertiaProps('applicants.data');

    expect(collect($rows)->map(fn (array $row) => [$row['name'], $row['experience_months']])->all())
        ->toBe([['Ben Reyes', 60], ['Ana Cruz', 12]]);
});

test('search treats % and _ as plain characters', function () {
    directoryApplicant('Ana Cruz');

    foreach (['_', '%'] as $term) {
        $this->actingAs(directoryViewer())->get(route('dashboard.applicants', ['q' => $term]))
            ->assertInertia(fn (Assert $page) => $page->has('applicants.data', 0));
    }
});

test('the superadmin gets the same directory, filters and saved list', function () {
    $this->actingAs(User::factory()->superadmin()->create());
    $ana = directoryApplicant('Ana Cruz', skills: ['TIG welding']);
    directoryApplicant('Ben Diaz', ['availability' => Availability::Within1Month]);
    directoryApplicant('Hidden Person', ['is_visible_to_agencies' => false]);
    $this->post(route('dashboard.applicants.save', $ana))->assertRedirect();

    $this->get(route('dashboard.system.applicants', ['q' => 'tig', 'availability' => 'immediately', 'sort' => 'saved', 'status' => null]))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('dashboard/applicants')
        ->has('applicants.data', 1)
        ->where('applicants.data.0.id', $ana->id)
        ->where('applicants.data.0.is_saved', true)
        ->where('filters', ['q' => 'tig', 'availability' => 'immediately', 'sort' => 'saved', 'status' => null])
        ->loadDeferredProps(fn (Assert $reload) => $reload->where('kpis', [
            'profiles' => 2, 'available_now' => 1, 'landbased' => 2, 'seabased' => 0, 'saved' => 1,
        ])));
    $this->get(route('dashboard.applicants.show', $ana))->assertOk();
});

test('an invalid filter returns each viewer to their own list', function (string $role, string $route) {
    $user = $role === 'superadmin' ? User::factory()->superadmin()->create() : directoryViewer();

    $this->actingAs($user)->get(route($route, ['sort' => 'bogus']))
        ->assertRedirect(route($route))->assertSessionHasErrors('sort');
})->with([['agency', 'dashboard.applicants'], ['superadmin', 'dashboard.system.applicants']]);
