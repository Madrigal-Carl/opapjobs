<?php

use App\Models\Agency;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\JobPost;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->superadmin = User::factory()->superadmin()->create();
    $this->agency = Agency::factory()->create(['agency_name' => 'Kalinaw Staffing']);
    $this->poster = User::factory()->agency()->forAgency($this->agency)->create();
    $this->interview = ApplicationInterview::factory()
        ->for(Application::factory()->for(JobPost::factory()->forPoster($this->poster))->state(['stage' => 'for_interview']))->create();
    $this->other = ApplicationInterview::factory()->for(
        Application::factory()->for(JobPost::factory()->for(Agency::factory()->state(['agency_name' => 'Other Agency']))),
    )->create();
});

test('the superadmin schedule shows every interview with its agency', function () {
    $this->actingAs($this->superadmin)->get(route('dashboard.system.schedule'))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('dashboard/system/schedule')
        ->where('interviews.meta.total', 2)
        ->where('interviews.data', function ($rows) {
            $row = $rows->firstWhere('id', $this->interview->id);

            return $row['agency'] === ['id' => $this->agency->id, 'name' => 'Kalinaw Staffing']
                && $row['can_update'] === true && $row['can_reschedule'] === true;
        })
        ->missing('kpis')
        ->loadDeferredProps(fn (Assert $reload) => $reload->where('kpis.upcoming', 2)));
});

test('only the superadmin schedule search matches the agency name', function () {
    $this->actingAs($this->superadmin)->get(route('dashboard.system.schedule', ['q' => 'kalinaw']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('interviews.data', 1)->where('interviews.data.0.id', $this->interview->id));
    $this->actingAs($this->poster)->get(route('dashboard.schedule', ['q' => 'kalinaw']))
        ->assertInertia(fn (Assert $page) => $page->has('interviews.data', 0));
});

test('the superadmin records an interview outcome for any agency', function () {
    $this->actingAs($this->superadmin)->patch(route('dashboard.interviews.status', $this->interview), ['status' => 'attended'])
        ->assertRedirect();

    expect($this->interview->fresh()->status->value)->toBe('attended');
});
