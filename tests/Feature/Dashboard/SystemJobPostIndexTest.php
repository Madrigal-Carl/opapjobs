<?php

use App\Enums\Pathway;
use App\Models\Agency;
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
            ->where('posts.meta.total', 2)
            ->where('filters.status', 'all')
            ->where('filters.sort', 'newest')
            ->has('posts.data.0', fn (Assert $row) => $row
                ->hasAll(['id', 'job_title', 'work_location', 'job_order_number', 'recruitment_type', 'salary_currency',
                    'monthly_salary_min', 'monthly_salary_max', 'closing_date', 'created_at', 'display_status', 'status', 'applications_count', 'agency'])
                ->etc())
            ->has('agencies', 2));
});

test('status all includes archived and each status filters by display status', function (string $status, string $title) {
    JobPost::factory()->neverExpires()->create(['job_title' => 'Active post']);
    JobPost::factory()->expiredByDate()->create(['job_title' => 'Expired post']);
    JobPost::factory()->closed()->create(['job_title' => 'Closed post']);
    JobPost::factory()->archived()->create(['job_title' => 'Archived post']);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts'))
        ->assertInertia(fn (Assert $page) => $page->where('posts.meta.total', 4));

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts', ['status' => $status]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('posts.meta.total', 1)
            ->where('posts.data.0.job_title', $title)
            ->where('posts.data.0.display_status', $status));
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
            ->where('posts.meta.total', 1)
            ->where('posts.data.0.job_title', 'Ship Electrician'));
})->with(['electrician', '777001', 'harbor']);

test('search treats % and _ literally', function () {
    JobPost::factory()->create(['job_title' => 'Cook']);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts', ['q' => '_']))
        ->assertInertia(fn (Assert $page) => $page->where('posts.meta.total', 0));
    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts', ['q' => '%']))
        ->assertInertia(fn (Assert $page) => $page->where('posts.meta.total', 0));
});

test('agency and pathway filters', function () {
    $land = Agency::factory()->create(['pathway' => Pathway::Landbased]);
    $sea = Agency::factory()->create(['pathway' => Pathway::Seabased]);
    JobPost::factory()->create(['job_title' => 'Land job', 'agency_id' => $land->id]);
    JobPost::factory()->create(['job_title' => 'Sea job', 'agency_id' => $sea->id]);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts', ['agency' => $sea->id]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('posts.meta.total', 1)
            ->where('posts.data.0.job_title', 'Sea job')
            ->where('filters.agency', $sea->id));

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts', ['pathway' => 'landbased']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('posts.meta.total', 1)
            ->where('posts.data.0.job_title', 'Land job'));
});

test('sorts newest first by default and by title', function () {
    JobPost::factory()->create(['job_title' => 'Bravo', 'created_at' => now()->subDays(2)]);
    JobPost::factory()->create(['job_title' => 'Charlie', 'created_at' => now()->subDay()]);
    JobPost::factory()->create(['job_title' => 'Alpha', 'created_at' => now()->subDays(3)]);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('posts.data.0.job_title', 'Charlie')
            ->where('posts.data.2.job_title', 'Alpha'));

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts', ['sort' => 'title']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('posts.data.0.job_title', 'Alpha')
            ->where('posts.data.2.job_title', 'Charlie'));
});

test('paginates 10 per page', function () {
    $agency = Agency::factory()->create();
    JobPost::factory()->count(11)->create(['agency_id' => $agency->id]);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts', ['page' => 2]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('posts.meta.per_page', 10)
            ->where('posts.meta.last_page', 2)
            ->has('posts.data', 1));
});

test('invalid filters fall back to the defaults', function () {
    JobPost::factory()->create();

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts', ['status' => 'bogus', 'sort' => 'bogus', 'pathway' => 'air']))
        ->assertRedirect(route('dashboard.system.job-posts'));
});

test('kpis count job posts by display status', function () {
    JobPost::factory()->neverExpires()->count(2)->create();
    JobPost::factory()->closed()->create();
    JobPost::factory()->archived()->create();

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts'))
        ->assertInertia(fn (Assert $page) => $page
            ->missing('kpis')
            ->loadDeferredProps(fn (Assert $reload) => $reload
                ->where('kpis', ['total' => 4, 'active' => 2, 'expired' => 0, 'closed' => 1, 'archived' => 1])));
});

test('admin and agency staff cannot open it', function (string $role) {
    $this->actingAs(User::factory()->{$role}()->forAgency(Agency::factory()->create())->create())
        ->get(route('dashboard.system.job-posts'))
        ->assertForbidden();
})->with(['admin', 'agency']);
