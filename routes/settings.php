<?php

use App\Http\Controllers\RedirectController;
use App\Http\Controllers\Settings\EmailSettingsController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Support\Facades\Route;

// Shared by staff and applicants, so no `dashboard.access` here.
Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('settings', [RedirectController::class, 'settings']);

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    Route::get('settings/profile/download', [ProfileController::class, 'download'])
        ->middleware([RequirePassword::class, 'throttle:5,1'])
        ->name('profile.download');

    Route::get('settings/security', [SecurityController::class, 'edit'])
        ->middleware(RequirePassword::class)
        ->name('security.edit');

    Route::put('settings/password', [SecurityController::class, 'update'])
        ->middleware('throttle:6,1')
        ->name('user-password.update');

    Route::get('settings/emails', [EmailSettingsController::class, 'edit'])->name('settings.emails');
    Route::patch('settings/emails', [EmailSettingsController::class, 'update'])
        ->middleware('throttle:30,1')
        ->name('settings.emails.update');
});

// The "Stop these emails" link in Jobs for you; signed, so no sign-in needed.
Route::get('emails/jobs-for-you/stop/{user}', [EmailSettingsController::class, 'stop'])
    ->whereNumber('user')
    ->middleware(['signed', 'throttle:10,1'])
    ->name('jobs-for-you.stop');
