<?php

use App\Models\Agency;
use App\Models\AuditLog;
use Illuminate\Support\Facades\Storage;

test('the demo seeder gives every agency some recent activity', function () {
    app()->detectEnvironment(fn () => 'local');
    Storage::fake('local');

    $this->seed();

    $withoutActivity = Agency::withTrashed()->get()
        ->reject(fn (Agency $agency): bool => AuditLog::query()
            ->where('subject_type', Agency::class)->where('subject_id', $agency->id)
            ->where('action', 'agency.created')->exists())
        ->pluck('slug')->all();

    expect(Agency::withTrashed()->count())->toBeGreaterThan(0)
        ->and($withoutActivity)->toBe([]);
});
