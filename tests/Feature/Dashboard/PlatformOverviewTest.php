<?php

use App\Enums\ApplicationStage;
use App\Models\Agency;
use App\Models\Application;
use App\Models\ApplicationStageHistory;
use App\Models\JobPost;
use App\Models\User;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;

afterEach(fn () => Carbon::setTestNow());

test('the overview reports real numbers scoped to the admin agency', function () {
    Carbon::setTestNow('2026-06-20 12:00:00');

    $agency = Agency::factory()->create();
    $admin = User::factory()->admin()->forAgency($agency)->create();

    $nurse = JobPost::factory()->forPoster($admin)->create(['job_title' => 'Registered Nurse — Riyadh, Saudi Arabia', 'work_location' => 'Riyadh, Saudi Arabia', 'vacant_positions' => 3]);
    $chef = JobPost::factory()->forPoster($admin)->create(['job_title' => 'Sous Chef']);

    $pending = Application::factory()->for($nurse)->count(3)->create(['submitted_at' => '2026-06-12 09:00:00']);
    Application::factory()->for($nurse)->endorsed()->create(['submitted_at' => '2026-06-15 09:00:00']);
    Application::factory()->for($chef)->notSelected()->create(['submitted_at' => '2026-06-18 09:00:00']);

    // A rejected application still counts up to the furthest stage it reached.
    ApplicationStageHistory::create([
        'application_id' => Application::query()->where('stage', ApplicationStage::NotSelected)->value('id'),
        'from_stage' => ApplicationStage::Pending,
        'to_stage' => ApplicationStage::Shortlisted,
        'changed_by_user_id' => $admin->id,
        'created_at' => '2026-06-19 10:00:00',
    ]);

    // Another agency's application never reaches this overview.
    Application::factory()->create(['submitted_at' => '2026-06-19 09:00:00']);

    $this->actingAs($admin)
        ->get(route('dashboard.overview', ['period' => 7]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard/overview/platform')
            ->where('overview.is_admin', true)
            ->where('overview.period', 7)
            ->where('overview.kpis.new_applications', 3)
            ->has('overview.trend', 7)
            ->where('overview.funnel', [
                'applied' => 2,
                'reviewed' => 2,
                'shortlisted' => 2,
                'interviewed' => 1,
                'endorsed' => 1,
            ])
            ->has('overview.queue', 3)
            ->where('overview.queue.0.id', $pending->first()->id)
            ->where('overview.queue.0.job', 'Registered Nurse')
            ->where('overview.queue.0.place', 'Riyadh')
            ->has('overview.open_jobs', 2)
            ->has('overview.team.members', 1)
            ->where('overview.rating.total', 0)
        );
});

test('agency staff get the overview without team or rating', function () {
    $this->actingAs(User::factory()->agency()->create())
        ->get(route('dashboard.overview'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard/overview/hiring')
            ->where('overview.is_admin', false)
            ->where('overview.team', null)
            ->where('overview.rating', null));
});

test('the overview opens on the last 90 days, and an unknown period falls back to it', function (array $query) {
    $this->actingAs(User::factory()->admin()->forAgency(Agency::factory()->create())->create())
        ->get(route('dashboard.overview', $query))
        ->assertInertia(fn (Assert $page) => $page->where('overview.period', 90)->has('overview.trend', 90));
})->with(['no period' => [[]], 'unknown period' => [['period' => 12]]]);

test('the superadmin platform overview counts every agency, user, post and application', function () {
    $agency = Agency::factory()->create(['verified_at' => now()]);
    Agency::factory()->create(['suspended_at' => now(), 'verified_at' => null]);
    $poster = User::factory()->agency()->forAgency($agency)->create();
    $post = JobPost::factory()->forPoster($poster)->create();
    Application::factory()->for($post)->pending()->create();
    Application::factory()->for($post)->endorsed()->create();

    $this->actingAs(User::factory()->superadmin()->create())
        ->get(route('dashboard.overview'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard/overview/system')
            ->where('overview.agencies', ['total' => 2, 'active' => 1, 'suspended' => 1])
            ->where('overview.job_posts.total', 1)
            ->where('overview.applications.total', 2)
            ->where('overview.applications.hired', 1)
            ->where('overview.applications.stages.pending', 1)
            ->where('overview.attention.unverified_agencies', 1)
            ->has('overview.agency_rows', 2));
});

test('withdrawn applications count apart from the pipeline and not as agency reviews', function () {
    Carbon::setTestNow('2026-06-20 12:00:00');
    $admin = User::factory()->admin()->forAgency(Agency::factory()->create())->create();
    $application = Application::factory()->for(JobPost::factory()->forPoster($admin)->create())->create([
        'stage' => ApplicationStage::Withdrawn, 'submitted_at' => '2026-06-18 09:00:00',
    ]);
    ApplicationStageHistory::create([
        'application_id' => $application->id, 'from_stage' => ApplicationStage::Pending, 'to_stage' => ApplicationStage::Withdrawn,
        'changed_by_user_id' => $application->applicant_user_id, 'created_at' => '2026-06-19 09:00:00',
    ]);

    $this->actingAs($admin)->get(route('dashboard.overview'))->assertInertia(fn (Assert $page) => $page
        ->where('overview.review_speed', fn ($weeks) => collect($weeks)->every(fn ($week) => $week['days'] === null)));

    $this->actingAs(User::factory()->superadmin()->create())->get(route('dashboard.overview'))->assertInertia(fn (Assert $page) => $page
        ->where('overview.applications.total', 1)
        ->where('overview.applications.withdrawn', 1)
        ->missing('overview.applications.stages.withdrawn'));
});
