<?php

use App\Enums\Permission;
use App\Enums\Role;
use App\Models\Agency;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\JobPost;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role as RoleModel;

beforeEach(function () {
    $this->poster = User::factory()->agency()->forAgency(Agency::factory()->create())->create();
    $this->post = JobPost::factory()->forPoster($this->poster)->create(['job_title' => 'Welder', 'job_order_number' => 'JO-2026-0001']);
});

function scheduledInterview(JobPost $post, array $attributes = [], string $applicantName = 'Maria Santos'): ApplicationInterview
{
    $application = Application::factory()->for($post)->forInterview()
        ->for(User::factory()->applicant()->state(['name' => $applicantName]), 'applicant')->create();

    return ApplicationInterview::factory()->for($application)->create($attributes);
}

test('the schedule lists only interviews in scope with the row fields', function () {
    $this->travelTo(new DateTimeImmutable('2026-12-01 00:00:00'));

    $interview = scheduledInterview($this->post, [
        'scheduled_at' => '2026-12-10 01:30:00', 'location' => 'Makati office', 'contact_phone' => '+63 917 123 4567',
    ]);
    scheduledInterview(JobPost::factory()->create());

    $this->actingAs($this->poster)->get(route('dashboard.schedule'))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('dashboard/schedule')
        ->where('filters', ['q' => null, 'status' => null, 'sort' => 'upcoming', 'per_page' => 10])
        ->where('canManageApplications', true)
        ->where('interviews.data', [[
            'id' => $interview->id, 'application_id' => $interview->application_id,
            'scheduled_at' => '2026-12-10T01:30:00.000000Z', 'timezone' => 'Asia/Manila', 'duration_minutes' => 60,
            'mode' => 'in_person', 'location' => 'Makati office', 'meeting_link' => null,
            'interviewer_name' => null, 'contact_person_name' => null, 'contact_phone' => '+63 917 123 4567', 'notes' => null, 'cancellation_reason' => null,
            'status' => 'scheduled', 'applicant_reply' => null, 'applicant_reply_note' => null, 'can_update' => true,
            'applicant_name' => 'Maria Santos', 'job_title' => 'Welder', 'job_order_number' => 'JO-2026-0001',
            'can_reschedule' => true,
        ]])
        ->missing('kpis')
        ->loadDeferredProps(fn (Assert $reload) => $reload
            ->where('kpis', ['today' => 0, 'upcoming' => 1, 'attended' => 0, 'not_attended' => 0])));
});

test('schedule search matches applicant names, job titles and job order numbers', function (string $field) {
    $post = JobPost::factory()->forPoster($this->poster)->create([
        'job_title' => $field === 'title' ? 'Needle welder' : 'Cook',
        'job_order_number' => $field === 'job order' ? 'JO-NEEDLE-0001' : 'JO-2026-0002',
    ]);
    $match = scheduledInterview($post, applicantName: $field === 'name' ? 'Needle applicant' : 'Juan Dela Cruz');
    scheduledInterview($this->post);

    $this->actingAs($this->poster)->get(route('dashboard.schedule', ['q' => 'nEeDlE']))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('interviews.data', 1)->where('interviews.data.0.id', $match->id));
})->with(['name', 'title', 'job order']);

test('the schedule filters by status and puts scheduled interviews first, soonest first', function () {
    $later = scheduledInterview($this->post, ['scheduled_at' => now()->addDays(5)]);
    $sooner = scheduledInterview($this->post, ['scheduled_at' => now()->addDay()]);
    $attended = scheduledInterview($this->post, ['scheduled_at' => now()->addDays(9), 'status' => 'attended']);

    $this->actingAs($this->poster)->get(route('dashboard.schedule'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('interviews.data', fn ($rows) => $rows->pluck('id')->all() === [$sooner->id, $later->id, $attended->id]));

    $this->get(route('dashboard.schedule', ['status' => 'attended']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.status', 'attended')
            ->has('interviews.data', 1)->where('interviews.data.0.id', $attended->id));
});

test('invalid schedule filters are rejected', function (string $key, mixed $value) {
    $this->actingAs($this->poster)->get(route('dashboard.schedule', [$key => $value]))->assertSessionHasErrors($key);
})->with([
    'unknown status' => ['status', 'lost'],
    'unknown sort' => ['sort', 'random'],
    'long search' => ['q', str_repeat('x', 101)],
]);

test('view only staff see the schedule without update capabilities', function () {
    RoleModel::findByName(Role::Agency->value)->revokePermissionTo(Permission::ManageApplications->value);
    scheduledInterview($this->post);

    $this->actingAs($this->poster)->get(route('dashboard.schedule'))
        ->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('canManageApplications', false)
        ->where('interviews.data.0.can_update', false)
        ->where('interviews.data.0.can_reschedule', false));
});

test('staff without the view applications permission cannot open the schedule', function () {
    RoleModel::findByName(Role::Agency->value)->revokePermissionTo(Permission::ViewApplications->value);

    $this->actingAs($this->poster)->get(route('dashboard.schedule'))->assertForbidden();
});
