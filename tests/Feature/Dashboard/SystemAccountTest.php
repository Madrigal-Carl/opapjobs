<?php

use App\Enums\Role;
use App\Events\StaffAccountCreated;
use App\Models\Agency;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Support\Facades\Event;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    Event::fake([StaffAccountCreated::class]);
    $this->agency = Agency::factory()->create(['agency_name' => 'Harbor Crewing', 'agency_user_limit' => 5]);
    $this->admin = User::factory()->admin()->forAgency($this->agency)->create(['name' => 'Ana Admin']);
    $this->agency->forceFill(['admin_user_id' => $this->admin->id])->save();
    $this->staff = User::factory()->agency()->forAgency($this->agency)->create(['name' => 'Sam Staff']);
    $this->staff->staffProfile()->create(['notes' => 'Private to the agency']);
    $this->actingAs(User::factory()->superadmin()->create(['name' => 'Root']));
});

function newAccount(array $overrides = []): array
{
    return [...['name' => 'New Person', 'email' => 'new@example.test', 'phone' => null, 'role' => 'agency'], ...$overrides];
}

test('the superadmin list shows admins and staff of every agency, without internal notes', function () {
    User::factory()->applicant()->create();
    $other = User::factory()->agency()->forAgency(Agency::factory()->create())->create();

    $this->get(route('dashboard.system.accounts'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('dashboard/accounts')
        ->where('canManageAccounts', true)
        ->where('seats', null)
        ->where('staff.data', function ($rows) use ($other) {
            $admin = $rows->firstWhere('id', $this->admin->id);

            return $rows->pluck('id')->sort()->values()->all() === [$this->admin->id, $this->staff->id, $other->id]
                && $admin['role'] === 'admin' && $admin['is_agency_admin'] === true
                && $admin['agency'] === ['id' => $this->agency->id, 'name' => 'Harbor Crewing']
                && $rows->every(fn ($row) => ! array_key_exists('notes', $row));
        })
        ->where('agencies', fn ($agencies) => $agencies->firstWhere('id', $this->agency->id) === [
            'id' => $this->agency->id, 'name' => 'Harbor Crewing', 'admin' => 'Ana Admin', 'seats' => ['used' => 2, 'limit' => 5],
        ])
        ->loadDeferredProps(fn (Assert $reload) => $reload->where('kpis.total_staff', 3)));
});

test('the superadmin filters by role, agency name and archived', function (array $query, string $expected) {
    User::factory()->agency()->forAgency(Agency::factory()->create())->create(['name' => 'Archived Person'])->delete();
    User::factory()->agency()->forAgency(Agency::factory()->create())->create(['name' => 'Other Person']);

    $this->get(route('dashboard.system.accounts', $query))->assertInertia(fn (Assert $page) => $page
        ->has('staff.data', 1)->where('staff.data.0.name', $expected));
})->with([
    'role' => [['role' => 'admin'], 'Ana Admin'],
    'agency name' => [['q' => 'harbor', 'role' => 'agency'], 'Sam Staff'],
    'archived' => [['status' => 'archived'], 'Archived Person'],
]);

test('the superadmin adds staff to the chosen agency', function () {
    $this->post(route('dashboard.accounts.store'), newAccount(['agency_id' => $this->agency->id]))
        ->assertRedirect()->assertSessionHasNoErrors();

    $user = User::query()->where('email', 'new@example.test')->sole();
    expect($user->agency_id)->toBe($this->agency->id)
        ->and($user->getRoleNames()->all())->toBe([Role::Agency->value])
        ->and($this->agency->fresh()->admin_user_id)->toBe($this->admin->id);
    Event::assertDispatched(StaffAccountCreated::class);
});

test('a new admin takes over and the old admin becomes staff', function () {
    $this->post(route('dashboard.accounts.store'), newAccount(['role' => 'admin', 'agency_id' => $this->agency->id]))
        ->assertRedirect()->assertSessionHasNoErrors();

    $user = User::query()->where('email', 'new@example.test')->sole();
    expect($user->getRoleNames()->all())->toBe([Role::Admin->value])
        ->and($this->agency->fresh()->admin_user_id)->toBe($user->id)
        ->and($this->admin->fresh()->getRoleNames()->all())->toBe([Role::Agency->value])
        ->and(AuditLog::query()->where('action', 'agency.admin_changed')->sole()->changes)->toEqual(['from' => 'Ana Admin', 'to' => 'New Person']);
});

test('superadmin and applicant accounts cannot be created, nor accounts without a live agency', function (array $overrides, string $field) {
    $archived = Agency::factory()->create();
    $archived->delete();
    $overrides = array_map(fn ($value) => $value === 'archived' ? $archived->id : $value, $overrides);

    $this->post(route('dashboard.accounts.store'), newAccount([...['agency_id' => $this->agency->id], ...$overrides]))
        ->assertSessionHasErrors($field);

    $this->assertDatabaseMissing('users', ['email' => 'new@example.test']);
})->with([
    'superadmin' => [['role' => 'superadmin'], 'role'],
    'applicant' => [['role' => 'applicant'], 'role'],
    'no role' => [['role' => null], 'role'],
    'no agency' => [['agency_id' => null], 'agency_id'],
    'archived agency' => [['agency_id' => 'archived'], 'agency_id'],
]);

test('a full agency refuses a new account on the agency field and keeps its admin', function () {
    $this->agency->update(['agency_user_limit' => 2]);

    $this->post(route('dashboard.accounts.store'), newAccount(['role' => 'admin', 'agency_id' => $this->agency->id]))
        ->assertSessionHasErrors('agency_id');

    $this->assertDatabaseMissing('users', ['email' => 'new@example.test']);
    expect($this->agency->fresh()->admin_user_id)->toBe($this->admin->id);
});

test('editing changes the contact details and keeps the role, agency and internal notes', function () {
    $this->put(route('dashboard.accounts.update', $this->staff), newAccount([
        'name' => 'Sam Renamed', 'role' => 'admin', 'agency_id' => Agency::factory()->create()->id, 'notes' => 'Overwritten',
    ]))->assertRedirect()->assertSessionHasNoErrors();

    $staff = $this->staff->fresh();
    expect($staff->name)->toBe('Sam Renamed')
        ->and($staff->email)->toBe('new@example.test')
        ->and($staff->agency_id)->toBe($this->agency->id)
        ->and($staff->getRoleNames()->all())->toBe([Role::Agency->value])
        ->and($staff->staffProfile->notes)->toBe('Private to the agency');
});

test('the superadmin suspends, archives and restores staff of any agency', function () {
    $this->patch(route('dashboard.accounts.status', $this->staff), ['status' => 'suspended'])->assertRedirect();
    expect($this->staff->fresh()->suspended_at)->not->toBeNull();

    $this->patch(route('dashboard.accounts.archive', $this->staff))->assertRedirect();
    $this->assertSoftDeleted($this->staff);

    $this->patch(route('dashboard.accounts.restore', $this->staff))->assertRedirect();
    $this->assertNotSoftDeleted($this->staff);
});

test('the superadmin suspends an agency admin once a staff member takes over', function () {
    $suspended = User::factory()->agency()->forAgency($this->agency)->create(['suspended_at' => now()]);

    $this->get(route('dashboard.system.accounts'))->assertInertia(fn (Assert $page) => $page
        ->where('staff.data', fn ($rows) => $rows->firstWhere('id', $this->admin->id)['admin_candidates'] === [['id' => $this->staff->id, 'name' => 'Sam Staff']]
            && $rows->firstWhere('id', $suspended->id)['admin_candidates'] === []));

    $this->patch(route('dashboard.accounts.status', $this->admin), ['status' => 'suspended', 'user_id' => $this->staff->id])
        ->assertRedirect()->assertSessionHasNoErrors();

    expect($this->agency->fresh()->admin_user_id)->toBe($this->staff->id)
        ->and($this->staff->fresh()->getRoleNames()->all())->toBe([Role::Admin->value])
        ->and($this->admin->fresh()->getRoleNames()->all())->toBe([Role::Agency->value])
        ->and($this->admin->fresh()->suspended_at)->not->toBeNull()
        ->and(AuditLog::query()->whereIn('action', ['agency.admin_changed', 'account.suspended'])->count())->toBe(2);
});

test('the admin of an archived agency also needs a successor before being suspended', function () {
    $this->agency->delete();

    $this->patch(route('dashboard.accounts.status', $this->admin), ['status' => 'suspended'])->assertRedirect();
    expect($this->admin->fresh()->suspended_at)->toBeNull();

    $this->patch(route('dashboard.accounts.status', $this->admin), ['status' => 'suspended', 'user_id' => $this->staff->id])
        ->assertRedirect()->assertSessionHasNoErrors();
    expect($this->admin->fresh()->suspended_at)->not->toBeNull()
        ->and(Agency::withTrashed()->find($this->agency->id)->admin_user_id)->toBe($this->staff->id);
});

test('the person taking over must be active staff of the same agency', function (string $who) {
    $next = match ($who) {
        'other agency' => User::factory()->agency()->forAgency(Agency::factory()->create())->create(),
        'suspended' => User::factory()->agency()->forAgency($this->agency)->create(['suspended_at' => now()]),
        'the admin' => $this->admin,
    };

    $this->patch(route('dashboard.accounts.status', $this->admin), ['status' => 'suspended', 'user_id' => $next->id])
        ->assertSessionHasErrors('user_id');

    expect($this->admin->fresh()->suspended_at)->toBeNull()
        ->and($this->agency->fresh()->admin_user_id)->toBe($this->admin->id);
})->with(['other agency', 'suspended', 'the admin']);

test('an agency\'s only admin cannot be suspended or archived without a successor', function () {
    $this->patch(route('dashboard.accounts.status', $this->admin), ['status' => 'suspended'])
        ->assertInertiaFlash('toast.message', 'This is the agency’s only admin. Choose another admin first.');
    $this->patch(route('dashboard.accounts.archive', $this->admin))
        ->assertInertiaFlash('toast.message', 'This is the agency’s only admin. Choose another admin first.');

    $this->assertNotSoftDeleted($this->admin);
    expect($this->admin->fresh()->suspended_at)->toBeNull();
});

test('applicant and superadmin accounts cannot be changed from accounts', function (string $role) {
    $target = User::factory()->{$role}()->create();

    $this->put(route('dashboard.accounts.update', $target), newAccount())->assertNotFound();
    $this->patch(route('dashboard.accounts.archive', $target))->assertNotFound();
    $this->assertNotSoftDeleted($target);
})->with(['applicant', 'superadmin']);
