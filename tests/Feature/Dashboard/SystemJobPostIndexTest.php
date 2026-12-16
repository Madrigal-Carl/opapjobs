<?php

use App\Models\Agency;
use App\Models\Application;
use App\Models\JobPost;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->superadmin = User::factory()->superadmin()->create();
});

test('superadmin sees job posts from every agency', function () {
    JobPost::factory()->create(['job_title' => 'Welder', 'agency_id' => Agency::factory()->create(['agency_name' => 'Alpha'])->id]);
    JobPost::factory()->create(['job_title' => 'Nurse', 'agency_id' => Agency::factory()->create(['agency_name' => 'Bravo'])->id]);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard/system/job-posts/index')
            ->where('jobPosts.meta.total', 2)
            ->where('filters', ['q' => null, 'status' => null, 'recruitment_type' => null, 'sort' => 'newest', 'per_page' => 10])
            ->where('canManageJobs', true)
            ->where('jobPosts.data', fn ($rows) => $rows->pluck('agency.name', 'job_title')->sortKeys()->all() === ['Nurse' => 'Bravo', 'Welder' => 'Alpha'])
            ->has('jobPosts.data.0', fn (Assert $row) => $row
                ->hasAll(['applicants_count', 'hired_count', 'vacant_positions', 'display_status', 'agency.id'])
                ->etc())
            ->missing('agencies'));
});

test('archived posts show only under the archived filter and each status filters by display status', function (string $status, string $title) {
    JobPost::factory()->neverExpires()->create(['job_title' => 'Active post']);
    JobPost::factory()->expiredByDate()->create(['job_title' => 'Expired post']);
    JobPost::factory()->closed()->create(['job_title' => 'Closed post']);
    JobPost::factory()->archived()->create(['job_title' => 'Archived post']);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts'))
        ->assertInertia(fn (Assert $page) => $page->where('jobPosts.meta.total', 3)
            ->where('jobPosts.data', fn ($rows) => ! $rows->contains('job_title', 'Archived post')));

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts', ['status' => $status]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('jobPosts.meta.total', 1)
            ->where('jobPosts.data.0.job_title', $title)
            ->where('jobPosts.data.0.display_status', $status));
})->with([
    ['active', 'Active post'],
    ['expired', 'Expired post'],
    ['closed', 'Closed post'],
    ['archived', 'Archived post'],
]);

test('search matches title, job order number and agency name', function (string $q) {
    JobPost::factory()->create([
        'job_title' => 'Ship Electrician', 'job_order_number' => 'JO-2026-777001',
        'agency_id' => Agency::factory()->create(['agency_name' => 'Harbor Crewing'])->id,
    ]);
    JobPost::factory()->create(['job_title' => 'Cook']);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts', ['q' => $q]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('jobPosts.meta.total', 1)
            ->where('jobPosts.data.0.job_title', 'Ship Electrician'));
})->with(['electrician', '777001', 'harbor']);

test('search treats % and _ literally', function () {
    JobPost::factory()->create(['job_title' => 'Cook']);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts', ['q' => '_']))
        ->assertInertia(fn (Assert $page) => $page->where('jobPosts.meta.total', 0));
    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts', ['q' => '%']))
        ->assertInertia(fn (Assert $page) => $page->where('jobPosts.meta.total', 0));
});

test('sorts newest first by default', function () {
    JobPost::factory()->create(['job_title' => 'Bravo', 'created_at' => now()->subDays(2)]);
    JobPost::factory()->create(['job_title' => 'Charlie', 'created_at' => now()->subDay()]);
    JobPost::factory()->create(['job_title' => 'Alpha', 'created_at' => now()->subDays(3)]);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('jobPosts.data.0.job_title', 'Charlie')
            ->where('jobPosts.data.2.job_title', 'Alpha'));
});

test('paginates 10 per page', function () {
    $agency = Agency::factory()->create();
    JobPost::factory()->count(11)->create(['agency_id' => $agency->id]);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts', ['page' => 2]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('jobPosts.meta.per_page', 10)
            ->where('jobPosts.meta.last_page', 2)
            ->has('jobPosts.data', 1));
});

test('invalid filters are rejected', function () {
    $this->actingAs($this->superadmin)->from(route('dashboard.system.job-posts'))
        ->get(route('dashboard.system.job-posts', ['status' => 'bogus', 'sort' => 'bogus']))
        ->assertRedirect(route('dashboard.system.job-posts'))->assertSessionHasErrors(['status', 'sort']);
});

test('kpis cover job posts and applications of every agency', function () {
    JobPost::factory()->neverExpires()->count(2)->create(['recruitment_type' => 'joborder'])
        ->each(fn (JobPost $post) => Application::factory()->endorsed()->create(['job_post_id' => $post->id]));
    JobPost::factory()->closed()->create(['recruitment_type' => 'manpooling']);
    JobPost::factory()->archived()->create(['recruitment_type' => 'joborder']);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts'))
        ->assertInertia(fn (Assert $page) => $page
            ->missing('kpis')
            ->loadDeferredProps(fn (Assert $reload) => $reload
                ->where('kpis', ['active_jobs' => 2, 'total_applicants' => 2, 'with_job_order' => 2, 'successful_placements' => 2])));
});

test('admin and agency staff cannot open it', function (string $role) {
    $this->actingAs(User::factory()->{$role}()->forAgency(Agency::factory()->create())->create())
        ->get(route('dashboard.system.job-posts'))
        ->assertForbidden();
})->with(['admin', 'agency']);
