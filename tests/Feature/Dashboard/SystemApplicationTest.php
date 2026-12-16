<?php

use App\Enums\ApplicationStage;
use App\Models\Agency;
use App\Models\Application;
use App\Models\JobPost;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->superadmin = User::factory()->superadmin()->create();
    $this->agency = Agency::factory()->create(['agency_name' => 'Kalinaw Staffing']);
    $this->poster = User::factory()->agency()->forAgency($this->agency)->create();
    $this->application = Application::factory()->for(JobPost::factory()->forPoster($this->poster))->create([
        'stage' => ApplicationStage::Reviewed,
    ]);
});

test('the superadmin list shows every agency with the agency', function () {
    Application::factory()->create();

    $this->actingAs($this->superadmin)->get(route('dashboard.system.applications'))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('dashboard/system/applications')
        ->where('applications.meta.total', 2)
        ->where('canManageApplications', true)
        ->where('applications.data', function ($rows) {
            $row = $rows->firstWhere('id', $this->application->id);

            return $row['agency'] === ['id' => $this->agency->id, 'name' => 'Kalinaw Staffing']
                && $row['can_proceed'] === true;
        })
        ->missing('kpis')
        ->loadDeferredProps(fn (Assert $reload) => $reload->where('kpis.total_applicants', 2)));
});

test('only the superadmin search matches the agency name', function () {
    Application::factory()->for(JobPost::factory()->for(Agency::factory()->state(['agency_name' => 'Other Agency'])))->create();

    $this->actingAs($this->superadmin)->get(route('dashboard.system.applications', ['q' => 'kalinaw']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('applications.data', 1)->where('applications.data.0.id', $this->application->id));
    $this->actingAs($this->poster)->get(route('dashboard.applications', ['q' => 'kalinaw']))
        ->assertInertia(fn (Assert $page) => $page->has('applications.data', 0));
});
