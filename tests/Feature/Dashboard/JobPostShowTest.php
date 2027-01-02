<?php

use App\Models\Agency;
use App\Models\Application;
use App\Models\JobPost;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('the job detail page shows the post and its applicants to staff in scope', function () {
    $poster = User::factory()->agency()->forAgency(Agency::factory()->create())->create();
    $post = JobPost::factory()->forPoster($poster)->create(['job_title' => 'Welder']);
    $application = Application::factory()->for($post)->create();

    $this->actingAs($poster)->get(route('dashboard.jobs.show', $post))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('dashboard/jobs/show')
        ->where('jobPost.id', $post->id)
        ->where('jobPost.job_title', 'Welder')
        ->has('applicants', 1)
        ->where('applicants.0.id', $application->id)
        ->where('canManage', true));
});

test('job posts outside the viewer scope return not found', function () {
    $viewer = User::factory()->agency()->forAgency(Agency::factory()->create())->create();
    $foreignPoster = User::factory()->agency()->forAgency(Agency::factory()->create())->create();
    $post = JobPost::factory()->forPoster($foreignPoster)->create();

    $this->actingAs($viewer)->get(route('dashboard.jobs.show', $post))->assertNotFound();
    $this->actingAs($viewer)->get(route('dashboard.jobs.show', 999999))->assertNotFound();
});

test('the applicant preview is loaded only when asked for, with the saved job values', function () {
    $poster = User::factory()->agency()->forAgency(Agency::factory()->create())->create();
    $post = JobPost::factory()->forPoster($poster)->create(['job_title' => 'Welder']);

    $this->actingAs($poster)->get(route('dashboard.jobs.show', $post))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->missing('preview')
        ->reloadOnly('preview', fn (Assert $reload) => $reload
            ->where('preview.jobPost.id', $post->id)
            ->where('preview.jobPost.job_title', 'Welder')
            ->has('preview.agency')
            ->has('preview.categories')
            ->has('preview.employers')));
});

test('the list and the job page say when the closing date has passed in local time', function (?string $closingDate, bool $passed) {
    // Already December 21 in Manila.
    $this->travelTo('2026-12-20 17:00:00');
    $poster = User::factory()->agency()->forAgency(Agency::factory()->create())->create();
    $post = JobPost::factory()->forPoster($poster)->create(['status' => 'closed', 'closing_date' => $closingDate]);

    $this->actingAs($poster)->get(route('dashboard.jobs.show', $post))
        ->assertInertia(fn (Assert $page) => $page->where('jobPost.closing_date_passed', $passed));
    $this->get(route('dashboard.jobs'))
        ->assertInertia(fn (Assert $page) => $page->where('jobPosts.data.0.closing_date_passed', $passed));
})->with([
    'yesterday' => ['2026-12-20', true],
    'today' => ['2026-12-21', false],
    'no closing date' => [null, false],
]);
