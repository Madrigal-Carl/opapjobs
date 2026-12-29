<?php

use App\Models\Agency;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->travelTo('2026-12-29 04:00:00');
    $this->superadmin = User::factory()->superadmin()->create();
});

test('a notice shows to everyone until its Manila end time', function () {
    $this->actingAs($this->superadmin)->put(route('dashboard.system.notice.update'), ['message' => 'Offline tonight', 'until' => '2026-12-29T23:00'])->assertSessionHasNoErrors();
    app('auth')->forgetGuards();

    $this->get(route('contact'))->assertInertia(fn (Assert $page) => $page->where('siteNotice', ['message' => 'Offline tonight', 'until' => '2026-12-29T15:00:00+00:00']));
    $this->travelTo('2026-12-29 15:00:01');
    $this->get(route('contact'))->assertInertia(fn (Assert $page) => $page->where('siteNotice', null));
});

test('it can be removed early', function () {
    $this->actingAs($this->superadmin)->put(route('dashboard.system.notice.update'), ['message' => 'Offline tonight', 'until' => '2026-12-29T23:00']);
    $this->delete(route('dashboard.system.notice.destroy'));

    $this->get(route('dashboard.system.health'))->assertInertia(fn (Assert $page) => $page->where('siteNotice', null));
});

test('refuses a bad notice', function (array $input, string $field) {
    $this->actingAs($this->superadmin)->put(route('dashboard.system.notice.update'), ['message' => 'Hi', 'until' => '2026-12-29T23:00', ...$input])->assertSessionHasErrors($field);
})->with([
    'no text' => [['message' => ''], 'message'],
    'already over in Manila' => [['until' => '2026-12-29T11:59'], 'until'],
    'too far away' => [['until' => '2027-03-01T10:00'], 'until'],
    'not a time' => [['until' => 'tomorrow'], 'until'],
]);

test('agency staff can not set one', function () {
    $this->actingAs(User::factory()->agency()->forAgency(Agency::factory()->create())->create())
        ->put(route('dashboard.system.notice.update'), ['message' => 'Hi', 'until' => '2026-12-29T23:00'])->assertForbidden();
});
