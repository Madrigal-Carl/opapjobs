<?php

use App\Enums\ApplicationStage;
use App\Enums\Pathway;
use App\Models\Agency;
use App\Models\Application;
use App\Models\AuditLog;
use App\Models\JobCategory;
use App\Models\JobPost;
use App\Models\JobSubcategory;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\JobPostInput;

beforeEach(function () {
    $this->superadmin = User::factory()->superadmin()->create();
    $this->agency = Agency::factory()->create(['agency_name' => 'Harbor Crewing']);
    $this->agencyAdmin = User::factory()->admin()->forAgency($this->agency)->create();
});

test('the add page lists only active agencies with their form data', function () {
    Agency::factory()->create(['suspended_at' => now()]);
    Agency::factory()->create()->delete();

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts.create'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard/system/job-posts/create')
            ->has('agencies', 1)
            ->where('agencies.0.id', $this->agency->id)
            ->has("formData.{$this->agency->id}.categories")
            ->has("formData.{$this->agency->id}.options"));
});

test('superadmin creates a job post for an active agency and is recorded as poster', function () {
    $input = [...JobPostInput::for($this->agencyAdmin), 'agency_id' => $this->agency->id];

    $response = $this->actingAs($this->superadmin)->post(route('dashboard.system.job-posts.store'), $input);

    $post = JobPost::sole();
    $response->assertRedirect(route('dashboard.system.job-posts.show', $post->id));
    expect($post->agency_id)->toBe($this->agency->id)
        ->and($post->posted_by_user_id)->toBe($this->superadmin->id)
        ->and($post->status->value)->toBe('pending')
        ->and($post->languages)->toHaveCount(1);
    $this->assertDatabaseHas('audit_logs', ['actor_user_id' => $this->superadmin->id, 'subject_id' => $post->id, 'action' => 'job_post.created']);
});

test('creating rejects a suspended or archived agency', function (string $state) {
    $other = Agency::factory()->create();
    $state === 'suspended' ? $other->update(['suspended_at' => now()]) : $other->delete();
    $input = [...JobPostInput::for($this->agencyAdmin), 'agency_id' => $other->id];

    $this->actingAs($this->superadmin)->post(route('dashboard.system.job-posts.store'), $input)
        ->assertInvalid(['agency_id']);
    expect(JobPost::count())->toBe(0);
})->with(['suspended', 'archived']);

test('creating rejects a category from the other pathway', function () {
    $sea = JobSubcategory::factory()->for(JobCategory::factory()->state(['pathway' => Pathway::Seabased]), 'category')->create();
    $this->agency->update(['pathway' => Pathway::Landbased]);
    $input = [...JobPostInput::for($this->agencyAdmin), 'agency_id' => $this->agency->id, 'job_subcategory_id' => $sea->id];

    $this->actingAs($this->superadmin)->post(route('dashboard.system.job-posts.store'), $input)
        ->assertInvalid(['job_subcategory_id']);
    expect(JobPost::count())->toBe(0);
});

test('the edit page has the saved values and locks the agency', function () {
    $post = JobPost::factory()->forPoster($this->agencyAdmin)->create(['job_title' => 'Welder']);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts.edit', $post->id))
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard/system/job-posts/create')
            ->where('jobPost.job_title', 'Welder')
            ->where('agencyLocked.id', $this->agency->id)
            ->has('categories')
            ->has('options'));
});

test('update saves the changes and writes job_post.updated', function () {
    $post = JobPost::factory()->forPoster($this->agencyAdmin)->create();
    $input = [...JobPostInput::for($this->agencyAdmin), 'job_title' => 'Senior Welder'];
    $input['job_subcategory_id'] = $post->job_subcategory_id;

    $this->actingAs($this->superadmin)->put(route('dashboard.system.job-posts.update', $post->id), $input)
        ->assertRedirect(route('dashboard.system.job-posts.show', $post->id));

    expect($post->fresh()->job_title)->toBe('Senior Welder')
        ->and($post->fresh()->posted_by_user_id)->toBe($this->agencyAdmin->id);
    $this->assertDatabaseHas('audit_logs', ['actor_user_id' => $this->superadmin->id, 'subject_id' => $post->id, 'action' => 'job_post.updated']);
});

test('an archived job post cannot be edited', function () {
    $post = JobPost::factory()->forPoster($this->agencyAdmin)->archived()->create();
    $input = JobPostInput::for($this->agencyAdmin);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts.edit', $post->id))->assertForbidden();
    $this->actingAs($this->superadmin)->put(route('dashboard.system.job-posts.update', $post->id), $input)->assertForbidden();
});

test('the detail page shows the post, its hiring progress, latest applications and changes', function () {
    $post = JobPost::factory()->forPoster($this->agencyAdmin)->neverExpires()->create(['job_title' => 'Welder']);
    Application::factory()->count(2)->create(['job_post_id' => $post->id, 'stage' => ApplicationStage::Pending]);
    Application::factory()->create(['job_post_id' => $post->id, 'stage' => ApplicationStage::Endorsed]);
    Application::factory()->create(['job_post_id' => $post->id, 'applicant_archived_at' => now()]);
    AuditLog::query()->create([
        'actor_user_id' => $this->agencyAdmin->id, 'action' => 'job_post.created', 'subject_type' => JobPost::class,
        'subject_id' => $post->id, 'changes' => ['status' => 'pending'], 'ip_address' => '127.0.0.1', 'created_at' => now(),
    ]);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts.show', $post->id))
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard/system/job-posts/show')
            ->where('post.job_title', 'Welder')
            ->where('post.display_status', 'active')
            ->where('post.agency.name', 'Harbor Crewing')
            ->where('post.poster.id', $this->agencyAdmin->id)
            ->where('post.category', $post->subcategory->category->category_name.' · '.$post->subcategory->subcategory_name)
            ->where('post.poster.email', $this->agencyAdmin->email)
            ->where('post.stage_counts.endorsed', 1)
            ->where('post.archived_applications', 1)
            ->has('post.recent_applications', 3)
            ->has('post.recent_applications.0', fn (Assert $row) => $row
                ->hasAll(['id', 'applicant_user_id', 'applicant_name', 'applicant_email', 'availability', 'stage', 'submitted_at']))
            ->has('post.audit', 1)
            ->where('post.audit.0.action', 'job_post.created'));
});

test('unknown job posts return 404', function (string $method, string $route) {
    $this->actingAs($this->superadmin)->{$method}(route($route, 999999), JobPostInput::for($this->agencyAdmin))
        ->assertNotFound();
})->with([
    ['get', 'dashboard.system.job-posts.show'],
    ['get', 'dashboard.system.job-posts.edit'],
    ['put', 'dashboard.system.job-posts.update'],
]);

test('the console duplicate check looks in the chosen agency, also for a suspended agency post', function () {
    $input = JobPostInput::for($this->agencyAdmin);
    $post = JobPost::factory()->forPoster($this->agencyAdmin)->create(['job_title' => 'Ship Electrician', 'job_subcategory_id' => $input['job_subcategory_id']]);
    JobPost::factory()->create(['job_title' => 'Ship Electrician', 'job_subcategory_id' => $input['job_subcategory_id']]);
    $query = ['job_title' => ' ship  electrician ', 'job_subcategory_id' => $input['job_subcategory_id']];

    $this->actingAs($this->superadmin)
        ->getJson(route('dashboard.system.job-posts.duplicates', [...$query, 'agency_id' => $this->agency->id]))
        ->assertOk()->assertJsonCount(1, 'duplicates')->assertJsonPath('duplicates.0.id', $post->id);

    $this->agency->update(['suspended_at' => now()]);
    $this->actingAs($this->superadmin)
        ->getJson(route('dashboard.system.job-posts.duplicates', [...$query, 'exclude_job_post_id' => $post->id]))
        ->assertOk()->assertJsonCount(0, 'duplicates');

    $this->actingAs($this->superadmin)->getJson(route('dashboard.system.job-posts.duplicates', $query))
        ->assertUnprocessable()->assertJsonValidationErrors('agency_id');
    $this->actingAs($this->agencyAdmin)
        ->getJson(route('dashboard.system.job-posts.duplicates', [...$query, 'agency_id' => $this->agency->id]))
        ->assertForbidden();
});
