<?php

use App\Models\Agency;
use App\Models\AuditLog;
use App\Models\JobCategory;
use App\Models\JobPost;
use App\Models\JobSubcategory;
use App\Models\User;
use Database\Seeders\JobCategorySeeder;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\JobPostInput;

beforeEach(function () {
    $this->superadmin = User::factory()->superadmin()->create();
    $this->category = JobCategory::factory()->create(['category_name' => 'Construction', 'sort_order' => 3]);
    $this->subcategory = JobSubcategory::factory()->for($this->category, 'category')->create(['subcategory_name' => 'Welder', 'sort_order' => 2]);
});

/** @return array{action: string, changes: array<string, string>} */
function lastCategoryAudit(): array
{
    return AuditLog::query()->latest('id')->firstOrFail()->only(['action', 'changes']);
}

test('lists active and archived rows with how many job posts use them, without extra queries per row', function () {
    $archived = JobSubcategory::factory()->for($this->category, 'category')->create(['sort_order' => 5, 'deleted_at' => now()]);
    JobPost::factory()->count(2)->create(['job_subcategory_id' => $this->subcategory->id]);
    JobPost::factory()->create(['job_subcategory_id' => $archived->id]);
    $visit = function (): int {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->actingAs($this->superadmin)->get(route('dashboard.system.categories'))->assertOk();

        return count(DB::getQueryLog());
    };
    $visit();
    $queries = $visit();

    $this->get(route('dashboard.system.categories'))->assertInertia(fn (Assert $page) => $page
        ->component('dashboard/system/categories')
        ->where('categories', fn ($categories) => collect($categories)->firstWhere('id', $this->category->id) == [
            'id' => $this->category->id, 'pathway' => 'landbased', 'name' => 'Construction', 'archived' => false, 'job_posts_count' => 3,
            'subcategories' => [
                ['id' => $this->subcategory->id, 'name' => 'Welder', 'archived' => false, 'job_posts_count' => 2],
                ['id' => $archived->id, 'name' => $archived->subcategory_name, 'archived' => true, 'job_posts_count' => 1],
            ],
        ]));

    JobSubcategory::factory()->count(5)->create();
    expect($visit())->toBe($queries);
});

test('a new category is trimmed, goes last in its pathway and is audited', function () {
    $this->actingAs($this->superadmin)->post(route('dashboard.system.categories.store'), ['pathway' => 'landbased', 'name' => '  Health   care '])
        ->assertRedirect()->assertSessionHasNoErrors()->assertInertiaFlash('toast.message', 'Category added.');

    $category = JobCategory::query()->where('category_name', 'Health care')->sole();
    expect($category->sort_order)->toBe(4)
        ->and(lastCategoryAudit())->toBe(['action' => 'category.created', 'changes' => ['name' => 'Health care']]);
    $this->assertDatabaseHas('audit_logs', ['subject_type' => JobCategory::class, 'subject_id' => $category->id, 'actor_user_id' => $this->superadmin->id]);

    // The other pathway has its own names and its own order.
    $this->post(route('dashboard.system.categories.store'), ['pathway' => 'seabased', 'name' => 'Construction'])->assertSessionHasNoErrors();
    expect(JobCategory::query()->where('pathway', 'seabased')->sole()->sort_order)->toBe(0);
});

test('a new subcategory goes last in its category and is audited', function () {
    $this->actingAs($this->superadmin)->post(route('dashboard.system.subcategories.store', $this->category), ['name' => 'Mason'])
        ->assertRedirect()->assertSessionHasNoErrors();

    $subcategory = JobSubcategory::query()->where('subcategory_name', 'Mason')->sole();
    expect($subcategory->job_category_id)->toBe($this->category->id)
        ->and($subcategory->sort_order)->toBe(3)
        ->and(lastCategoryAudit())->toBe(['action' => 'subcategory.created', 'changes' => ['name' => 'Mason']]);
});

test('rows are renamed, archived and restored with an audit entry each', function (string $type) {
    $row = $type === 'category' ? $this->category : $this->subcategory;
    $column = $type.'_name';
    $old = $row->{$column};
    $routes = $type === 'category' ? 'dashboard.system.categories.' : 'dashboard.system.subcategories.';

    // Changing only the letter case of its own name is not a duplicate.
    $this->actingAs($this->superadmin)->put(route($routes.'update', $row), ['name' => strtoupper($old)])->assertSessionHasNoErrors();
    expect($row->fresh()->{$column})->toBe(strtoupper($old))
        ->and(lastCategoryAudit())->toEqual(['action' => $type.'.renamed', 'changes' => ['from' => $old, 'to' => strtoupper($old)]]);

    // Saving the same name, or archiving twice, changes and records nothing.
    $this->put(route($routes.'update', $row), ['name' => strtoupper($old)])->assertSessionHasNoErrors();
    $this->post(route($routes.'archive', $row))->assertSessionHasNoErrors();
    $this->post(route($routes.'archive', $row))->assertSessionHasNoErrors();
    $this->assertSoftDeleted($row);
    expect(lastCategoryAudit())->toBe(['action' => $type.'.archived', 'changes' => ['name' => strtoupper($old)]]);
    $this->assertDatabaseCount('audit_logs', 2);

    $this->put(route($routes.'update', $row), ['name' => 'Other'])->assertSessionHasErrors('name');

    $this->post(route($routes.'restore', $row))->assertSessionHasNoErrors();
    $this->assertNotSoftDeleted($row);
    expect(lastCategoryAudit())->toBe(['action' => $type.'.restored', 'changes' => ['name' => strtoupper($old)]]);
})->with(['category', 'subcategory']);

test('missing, too long and duplicate names are refused', function (mixed $name, string $message) {
    $category = JobCategory::factory()->create();
    $subcategory = JobSubcategory::factory()->for($this->category, 'category')->create();
    $name = $name === 'taken' ? ['construction', 'WELDER'] : [$name, $name];

    $this->actingAs($this->superadmin);
    $this->post(route('dashboard.system.categories.store'), ['pathway' => 'landbased', 'name' => $name[0]])->assertSessionHasErrors('name');
    $this->put(route('dashboard.system.categories.update', $category), ['name' => $name[0]])->assertSessionHasErrors('name');
    $this->post(route('dashboard.system.subcategories.store', $this->category), ['name' => $name[1]])->assertSessionHasErrors('name');
    $this->put(route('dashboard.system.subcategories.update', $subcategory), ['name' => $name[1]])->assertSessionHasErrors(['name' => $message]);

    expect(JobCategory::query()->count())->toBe(2)
        ->and(JobSubcategory::query()->count())->toBe(2);
    $this->assertDatabaseCount('audit_logs', 0);
})->with([
    'blank' => ['   ', 'Enter a name.'],
    'not text' => [['x'], 'The name field must be a string.'],
    'too long' => [str_repeat('a', 256), 'Keep this to 255 characters or fewer.'],
    'taken in another case' => ['taken', 'A sub-category named WELDER already exists here.'],
]);

test('a category needs a real pathway', function () {
    $this->actingAs($this->superadmin)->post(route('dashboard.system.categories.store'), ['pathway' => 'airbased', 'name' => 'Pilots'])
        ->assertSessionHasErrors('pathway');
});

test('a name can be reused once archived, and then the archived row cannot come back', function () {
    $this->category->delete();
    $this->subcategory->delete();
    $this->actingAs($this->superadmin)->post(route('dashboard.system.categories.store'), ['pathway' => 'landbased', 'name' => 'CONSTRUCTION'])->assertSessionHasNoErrors();

    $this->post(route('dashboard.system.categories.restore', $this->category))
        ->assertSessionHasErrors(['name' => 'A category named Construction already exists in Land-based.']);
    $this->assertSoftDeleted($this->category);

    JobCategory::withTrashed()->findOrFail($this->category->id)->update(['category_name' => 'Building']);
    $this->post(route('dashboard.system.categories.restore', $this->category))->assertSessionHasNoErrors();
    JobSubcategory::factory()->for($this->category, 'category')->create(['subcategory_name' => 'welder']);
    $this->post(route('dashboard.system.subcategories.restore', $this->subcategory))
        ->assertSessionHasErrors(['name' => 'A sub-category named Welder already exists here.']);
    $this->assertSoftDeleted($this->subcategory);
});

test('an archived category takes no new or restored subcategories', function () {
    $this->subcategory->delete();
    $this->category->delete();
    $error = ['name' => 'This category is archived. Restore it first.'];

    $this->actingAs($this->superadmin)->post(route('dashboard.system.subcategories.store', $this->category), ['name' => 'Mason'])->assertSessionHasErrors($error);
    $this->post(route('dashboard.system.subcategories.restore', $this->subcategory))->assertSessionHasErrors($error);

    $this->assertSoftDeleted($this->subcategory);
    $this->assertDatabaseCount('audit_logs', 0);
});

test('only a superadmin can change categories', function (string $role) {
    $user = $role === 'applicant'
        ? User::factory()->applicant()->create()
        : User::factory()->{$role}()->forAgency(Agency::factory()->create())->create();
    $this->actingAs($user);

    foreach ([
        ['get', route('dashboard.system.categories')],
        ['post', route('dashboard.system.categories.store')],
        ['put', route('dashboard.system.categories.update', $this->category)],
        ['post', route('dashboard.system.categories.archive', $this->category)],
        ['post', route('dashboard.system.categories.restore', $this->category)],
        ['post', route('dashboard.system.subcategories.store', $this->category)],
        ['put', route('dashboard.system.subcategories.update', $this->subcategory)],
        ['post', route('dashboard.system.subcategories.archive', $this->subcategory)],
        ['post', route('dashboard.system.subcategories.restore', $this->subcategory)],
    ] as [$method, $url]) {
        $response = $this->{$method}($url, ['pathway' => 'landbased', 'name' => 'Sneaky']);
        $role === 'applicant' ? $response->assertRedirect(route('home', absolute: false)) : $response->assertForbidden();
    }

    expect($this->category->fresh()->category_name)->toBe('Construction')
        ->and(JobCategory::withTrashed()->count())->toBe(1)
        ->and($this->subcategory->fresh()->trashed())->toBeFalse();
})->with(['agency', 'admin', 'applicant']);

test('archived rows are left out of the new job post forms', function (string $archived) {
    $agency = Agency::factory()->create(['pathway' => 'landbased']);
    $other = JobSubcategory::factory()->create();
    $archived === 'category' ? $this->category->delete() : $this->subcategory->delete();
    $offered = fn ($categories): bool => collect($categories)->pluck('subcategories')->flatten(1)->pluck('id')->all() === [$other->id];

    $this->actingAs(User::factory()->agency()->forAgency($agency)->create())->get('/dashboard/jobs/new')
        ->assertInertia(fn (Assert $page) => $page->where('categories', $offered));
    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts.create'))
        ->assertInertia(fn (Assert $page) => $page->where("formData.{$agency->id}.categories", $offered));
})->with(['category', 'subcategory']);

test('an existing post keeps its archived subcategory when edited, but cannot move to another archived one', function (string $archived) {
    $agency = Agency::factory()->create(['pathway' => 'landbased']);
    $user = User::factory()->agency()->forAgency($agency)->create();
    $post = JobPost::factory()->forPoster($user)->create(['job_subcategory_id' => $this->subcategory->id]);
    $sibling = JobSubcategory::factory()->for($this->category, 'category')->create(['deleted_at' => $archived === 'subcategory' ? now() : null]);
    $archived === 'category' ? $this->category->delete() : $this->subcategory->delete();
    $keepsOnlyItsOwn = fn ($categories): bool => collect($categories)->firstWhere('id', $this->category->id)['subcategories']
        === [['id' => $this->subcategory->id, 'name' => 'Welder']];
    $input = JobPostInput::for($user);

    $this->actingAs($user)->get("/dashboard/jobs/{$post->id}/edit")->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('categories', $keepsOnlyItsOwn));
    $this->put("/dashboard/jobs/{$post->id}", [...$input, 'job_title' => 'Senior welder', 'job_subcategory_id' => $this->subcategory->id])
        ->assertRedirect(route('dashboard.jobs'));
    expect($post->fresh()->job_title)->toBe('Senior welder');

    $this->put("/dashboard/jobs/{$post->id}", [...$input, 'job_subcategory_id' => $sibling->id])
        ->assertInertiaFlash('toast.message', 'Choose an active subcategory from your agency’s pathway.');
    expect($post->fresh()->job_subcategory_id)->toBe($this->subcategory->id);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.job-posts.edit', $post))
        ->assertInertia(fn (Assert $page) => $page->where('categories', $keepsOnlyItsOwn));
    $this->get(route('dashboard.system.job-posts.show', $post))
        ->assertInertia(fn (Assert $page) => $page->where('jobPost.category', 'Construction')->where('jobPost.subcategory', 'Welder'));
})->with(['category', 'subcategory']);

test('running the category seeder again does not bring back renamed or archived rows', function () {
    $this->seed(JobCategorySeeder::class);

    expect(JobCategory::withTrashed()->count())->toBe(1);
});
