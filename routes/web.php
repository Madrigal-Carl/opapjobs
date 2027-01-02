<?php

use App\Enums\Permission;
use App\Http\Controllers\AgencyLogoController;
use App\Http\Controllers\AgencyReviewController;
use App\Http\Controllers\ApplicantApplicationController;
use App\Http\Controllers\ApplicantProfileController;
use App\Http\Controllers\ContactMessageController;
use App\Http\Controllers\Dashboard\AccountController;
use App\Http\Controllers\Dashboard\AgencyProfileController;
use App\Http\Controllers\Dashboard\ApplicantController;
use App\Http\Controllers\Dashboard\ApplicationController;
use App\Http\Controllers\Dashboard\EmployerController;
use App\Http\Controllers\Dashboard\InterviewController;
use App\Http\Controllers\Dashboard\JobPostController;
use App\Http\Controllers\Dashboard\OverviewController;
use App\Http\Controllers\Dashboard\SystemAgencyController;
use App\Http\Controllers\Dashboard\SystemApplicationController;
use App\Http\Controllers\Dashboard\SystemAuditLogController;
use App\Http\Controllers\Dashboard\SystemCategoryController;
use App\Http\Controllers\Dashboard\SystemContactMessageController;
use App\Http\Controllers\Dashboard\SystemHealthController;
use App\Http\Controllers\Dashboard\SystemInterviewController;
use App\Http\Controllers\Dashboard\SystemJobPostController;
use App\Http\Controllers\Dashboard\SystemNoticeController;
use App\Http\Controllers\Dashboard\SystemReviewController;
use App\Http\Controllers\Dashboard\SystemSubcategoryController;
use App\Http\Controllers\Dashboard\SystemSuperadminController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\RedirectController;
use App\Http\Controllers\SavedJobPostController;
use App\Http\Controllers\SitemapController;
use App\Http\Controllers\ViewController;
use Illuminate\Support\Facades\Route;

Route::middleware('redirect.staff')->group(function () {
    Route::get('/', [ViewController::class, 'home'])->name('home');
    Route::get('agencies', [ViewController::class, 'agencies'])->name('agencies.index');
    Route::get('jobs', [ViewController::class, 'jobs'])->name('jobs.index');
});

// Staff write to OPAP here too, so it stays outside `redirect.staff`.
Route::get('contact', [ViewController::class, 'contact'])->name('contact');
Route::post('contact', [ContactMessageController::class, 'store'])->middleware('throttle:5,1')->name('contact.store');

// Open to everyone, signed in or not: the sign-up form links the first two.
Route::get('privacy', [ViewController::class, 'privacy'])->name('privacy');
Route::get('terms', [ViewController::class, 'terms'])->name('terms');
Route::get('accessibility', [ViewController::class, 'accessibility'])->name('accessibility');
Route::get('guides', [ViewController::class, 'guides'])->name('guides.index');
Route::get('guides/{slug}', [ViewController::class, 'guide'])->where('slug', '[a-z0-9-]+')->name('guides.show');
Route::get('sitemap.xml', [SitemapController::class, 'sitemap'])->name('sitemap');
Route::get('robots.txt', [SitemapController::class, 'robots'])->name('robots');

Route::get('agency/{slug}', [ViewController::class, 'agency'])
    ->where('slug', '[a-z0-9-]+')
    ->middleware(['redirect.staff', 'auth', 'verified'])
    ->name('agencies.show');

// Agency logos are public branding, shown to visitors and staff alike.
Route::get('agency-logos/{agency}', AgencyLogoController::class)
    ->whereNumber('agency')
    ->name('agencies.logo');

Route::get('job/{job}', [ViewController::class, 'job'])
    ->where('job', '[a-z0-9-]+')
    ->middleware('redirect.staff')
    ->name('jobs.show');

/**
 * Applicant-only pages. `redirect.staff` sends the agency side back to the
 * overview; `auth` sends guests to sign in and back again afterwards.
 */
Route::middleware(['auth', 'verified', 'redirect.staff'])->group(function () {
    Route::get('job/{job}/apply', [ViewController::class, 'jobApply'])
        ->where('job', '[a-z0-9-]+')
        ->name('jobs.apply');

    Route::post('job/{job}/apply', [ApplicantApplicationController::class, 'store'])
        ->whereNumber('job')->middleware('throttle:10,1')->name('jobs.submit');
    Route::patch('job/{job}/withdraw', [ApplicantApplicationController::class, 'withdraw'])
        ->whereNumber('job')->middleware('throttle:10,1')->name('jobs.withdraw');

    Route::patch('interviews/{interview}/reply', [ApplicantApplicationController::class, 'replyToInterview'])
        ->whereNumber('interview')->middleware('throttle:10,1')->name('interviews.reply');

    Route::get('profile', [ViewController::class, 'profile'])->name('profile');
    Route::put('profile', [ApplicantProfileController::class, 'update'])->middleware('throttle:30,1')->name('profile.save');
    Route::post('profile/documents', [ApplicantProfileController::class, 'storeDocuments'])
        ->middleware('throttle:20,1')->name('profile.documents.store');
    Route::delete('profile/documents/{document}', [ApplicantProfileController::class, 'destroyDocument'])
        ->whereNumber('document')->name('profile.documents.destroy');
    Route::get('profile/avatar', [ApplicantProfileController::class, 'avatar'])->name('profile.avatar');
    Route::post('profile/avatar', [ApplicantProfileController::class, 'updateAvatar'])
        ->middleware('throttle:20,1')->name('profile.avatar.update');

    Route::post('job/{job}/save', [SavedJobPostController::class, 'store'])
        ->whereNumber('job')->middleware('throttle:60,1')->name('jobs.save');
    Route::delete('job/{job}/save', [SavedJobPostController::class, 'destroy'])
        ->whereNumber('job')->middleware('throttle:60,1')->name('jobs.unsave');

    Route::get('applications', [ViewController::class, 'applications'])->name('applications');

    Route::put('agency/{slug}/review', [AgencyReviewController::class, 'update'])
        ->where('slug', '[a-z0-9-]+')->middleware('throttle:10,1')->name('agencies.review');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', [RedirectController::class, 'dashboard'])->name('dashboard');

    // The notifications bell, for every signed-in user.
    Route::get('notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('notifications/read', [NotificationController::class, 'readAll'])->name('notifications.read-all');
    Route::post('notifications/{notification}/read', [NotificationController::class, 'read'])
        ->whereUuid('notification')->name('notifications.read');

    Route::middleware(['dashboard.access', 'staff.two-factor', 'agency.changes'])
        ->prefix('dashboard')
        ->group(function () {
            Route::get('overview', [OverviewController::class, 'index'])->name('dashboard.overview');

            // The agency admin's own public profile. Name, licence, pathway and seats stay with OPAP.
            Route::get('agency-profile', [AgencyProfileController::class, 'show'])
                ->middleware('can:'.Permission::ViewPlatformOverview->value)
                ->name('dashboard.agency-profile');
            Route::post('agency-profile', [AgencyProfileController::class, 'update'])
                ->middleware('can:'.Permission::ViewPlatformOverview->value)
                ->name('dashboard.agency-profile.update');

            Route::get('jobs/new', [JobPostController::class, 'create'])
                ->middleware('can:'.Permission::ManageJob->value)
                ->name('dashboard.jobs.create');

            Route::post('jobs', [JobPostController::class, 'store'])
                ->middleware('can:'.Permission::ManageJob->value)
                ->name('dashboard.jobs.store');

            Route::get('jobs/duplicates', [JobPostController::class, 'duplicates'])
                ->middleware('can:'.Permission::ManageJob->value)
                ->name('dashboard.jobs.duplicates');

            Route::middleware('can:'.Permission::ManageJob->value)->group(function () {
                Route::get('jobs/{jobPost}/edit', [JobPostController::class, 'edit'])->whereNumber('jobPost')->name('dashboard.jobs.edit');
                Route::put('jobs/{jobPost}', [JobPostController::class, 'update'])->whereNumber('jobPost')->name('dashboard.jobs.update');
                Route::patch('jobs/{jobPost}/status', [JobPostController::class, 'status'])->whereNumber('jobPost')->name('dashboard.jobs.status');
                Route::patch('jobs/{jobPost}/archive', [JobPostController::class, 'archive'])->whereNumber('jobPost')->name('dashboard.jobs.archive');
            });

            Route::middleware('can:'.Permission::ManageJob->value)->group(function () {
                Route::get('employers', [EmployerController::class, 'index'])->name('dashboard.employers');
                Route::post('employers', [EmployerController::class, 'store'])->name('dashboard.employers.store');
                Route::put('employers/{employer}', [EmployerController::class, 'update'])->whereNumber('employer')->name('dashboard.employers.update');
                Route::patch('employers/{employer}/archive', [EmployerController::class, 'archive'])->whereNumber('employer')->name('dashboard.employers.archive');
            });

            Route::get('jobs', [JobPostController::class, 'index'])
                ->middleware('can:'.Permission::ViewJobs->value)
                ->name('dashboard.jobs');

            Route::get('jobs/{jobPost}', [JobPostController::class, 'show'])
                ->whereNumber('jobPost')
                ->middleware('can:'.Permission::ViewJobs->value)
                ->name('dashboard.jobs.show');

            Route::get('applications/export', [ApplicationController::class, 'export'])
                ->middleware(['can:'.Permission::ViewApplications->value, 'throttle:10,1'])
                ->name('dashboard.applications.export');

            Route::get('applications/{application}', [ApplicationController::class, 'show'])
                ->whereNumber('application')
                ->middleware('can:'.Permission::ViewApplications->value)
                ->name('dashboard.applications.show');

            Route::get('applications/{application}/documents/{document}', [ApplicationController::class, 'document'])
                ->whereNumber('application')->whereNumber('document')
                ->middleware('can:'.Permission::ViewApplications->value)
                ->name('dashboard.applications.documents');

            Route::middleware('can:'.Permission::ManageApplications->value)->group(function () {
                Route::patch('applications/{application}/proceed', [ApplicationController::class, 'proceed'])
                    ->whereNumber('application')->name('dashboard.applications.proceed');

                Route::patch('applications/{application}/review', [ApplicationController::class, 'review'])
                    ->whereNumber('application')->name('dashboard.applications.review');

                Route::patch('applications/{application}/reject', [ApplicationController::class, 'reject'])
                    ->whereNumber('application')->name('dashboard.applications.reject');

                Route::post('applications/{application}/interviews', [ApplicationController::class, 'scheduleInterview'])
                    ->whereNumber('application')->name('dashboard.applications.interviews.store');

                Route::patch('interviews/{interview}/status', [InterviewController::class, 'status'])
                    ->whereNumber('interview')->name('dashboard.interviews.status');
            });

            Route::get('schedule', [InterviewController::class, 'index'])
                ->middleware('can:'.Permission::ViewApplications->value)
                ->name('dashboard.schedule');

            Route::get('applications', [ApplicationController::class, 'index'])
                ->middleware('can:'.Permission::ViewApplications->value)
                ->name('dashboard.applications');

            Route::get('applicants', [ApplicantController::class, 'index'])
                ->middleware('can:'.Permission::ViewApplicants->value)
                ->name('dashboard.applicants');

            Route::get('applicants/{applicant}', [ApplicantController::class, 'show'])
                ->whereNumber('applicant')
                ->middleware('can:'.Permission::ViewApplicants->value)
                ->name('dashboard.applicants.show');

            Route::get('applicants/{applicant}/photo', [ApplicantController::class, 'photo'])
                ->whereNumber('applicant')
                ->middleware('can:'.Permission::ViewApplicants->value)
                ->name('dashboard.applicants.photo');

            Route::post('applicants/{applicant}/save', [ApplicantController::class, 'save'])
                ->whereNumber('applicant')
                ->middleware(['can:'.Permission::ViewApplicants->value, 'throttle:60,1'])
                ->name('dashboard.applicants.save');

            Route::delete('applicants/{applicant}/save', [ApplicantController::class, 'unsave'])
                ->whereNumber('applicant')
                ->middleware(['can:'.Permission::ViewApplicants->value, 'throttle:60,1'])
                ->name('dashboard.applicants.unsave');

            Route::get('accounts', [AccountController::class, 'index'])
                ->middleware('can:'.Permission::ViewAccounts->value)
                ->name('dashboard.accounts');

            Route::post('accounts', [AccountController::class, 'store'])
                ->middleware('can:'.Permission::ManageAccounts->value)
                ->name('dashboard.accounts.store');

            Route::put('accounts/{account}', [AccountController::class, 'update'])
                ->whereNumber('account')
                ->middleware('can:'.Permission::ManageAccounts->value)
                ->name('dashboard.accounts.update');

            Route::patch('accounts/{account}/status', [AccountController::class, 'status'])
                ->whereNumber('account')
                ->middleware('can:'.Permission::ManageAccounts->value)
                ->name('dashboard.accounts.status');

            Route::patch('accounts/{account}/archive', [AccountController::class, 'archive'])
                ->whereNumber('account')
                ->middleware('can:'.Permission::ManageAccounts->value)
                ->name('dashboard.accounts.archive');

            Route::patch('accounts/{account}/restore', [AccountController::class, 'restore'])
                ->whereNumber('account')
                ->middleware('can:'.Permission::ManageAccounts->value)
                ->name('dashboard.accounts.restore');

            /**
             * Super Admin console. Every screen is gated on the one
             * superadmin-only capability (docs §2.3).
             */
            Route::prefix('system')
                ->middleware('can:'.Permission::ViewSystemOverview->value)
                ->group(function () {
                    Route::get('agencies/new', [SystemAgencyController::class, 'create'])->name('dashboard.system.agencies.create');
                    Route::post('agencies', [SystemAgencyController::class, 'store'])->name('dashboard.system.agencies.store');
                    Route::get('agencies/{agency}', [SystemAgencyController::class, 'show'])->whereNumber('agency')->name('dashboard.system.agencies.show');
                    // POST, not PUT: the form uploads a logo as multipart data.
                    Route::get('agencies/{agency}/edit', [SystemAgencyController::class, 'edit'])->whereNumber('agency')->name('dashboard.system.agencies.edit');
                    Route::post('agencies/{agency}', [SystemAgencyController::class, 'update'])->whereNumber('agency')->name('dashboard.system.agencies.update');
                    Route::post('agencies/{agency}/verify', [SystemAgencyController::class, 'verify'])->whereNumber('agency')->name('dashboard.system.agencies.verify');
                    Route::post('agencies/{agency}/unverify', [SystemAgencyController::class, 'unverify'])->whereNumber('agency')->name('dashboard.system.agencies.unverify');
                    Route::post('agencies/{agency}/admin', [SystemAgencyController::class, 'changeAdmin'])->whereNumber('agency')->name('dashboard.system.agencies.admin');
                    Route::get('agencies', [SystemAgencyController::class, 'index'])->name('dashboard.system.agencies');
                    Route::post('agencies/archive', [SystemAgencyController::class, 'bulkArchive'])->name('dashboard.system.agencies.bulk-archive');
                    Route::post('agencies/{agency}/suspend', [SystemAgencyController::class, 'suspend'])->whereNumber('agency')->name('dashboard.system.agencies.suspend');
                    Route::post('agencies/{agency}/reactivate', [SystemAgencyController::class, 'reactivate'])->whereNumber('agency')->name('dashboard.system.agencies.reactivate');
                    Route::post('agencies/{agency}/archive', [SystemAgencyController::class, 'archive'])->whereNumber('agency')->name('dashboard.system.agencies.archive');
                    Route::post('agencies/{agency}/restore', [SystemAgencyController::class, 'restore'])->whereNumber('agency')->name('dashboard.system.agencies.restore');

                    Route::get('accounts', [AccountController::class, 'index'])->name('dashboard.system.accounts');
                    Route::post('accounts/{account}/reset-two-factor', [AccountController::class, 'resetTwoFactor'])->whereNumber('account')->name('dashboard.system.accounts.reset-two-factor');

                    // These accounts can do everything, so a borrowed browser isn't enough to add one.
                    Route::middleware('password.confirm')->group(function () {
                        Route::get('superadmins', [SystemSuperadminController::class, 'index'])->name('dashboard.system.superadmins');
                        Route::post('superadmins', [SystemSuperadminController::class, 'store'])->middleware('throttle:10,1')->name('dashboard.system.superadmins.store');
                        Route::patch('superadmins/{superadmin}/status', [SystemSuperadminController::class, 'status'])->whereNumber('superadmin')->name('dashboard.system.superadmins.status');
                    });

                    Route::get('job-posts/new', [SystemJobPostController::class, 'create'])->name('dashboard.system.job-posts.create');
                    Route::get('job-posts/duplicates', [SystemJobPostController::class, 'duplicates'])->name('dashboard.system.job-posts.duplicates');
                    Route::post('job-posts', [SystemJobPostController::class, 'store'])->name('dashboard.system.job-posts.store');
                    Route::get('job-posts/{jobPost}/edit', [SystemJobPostController::class, 'edit'])->whereNumber('jobPost')->name('dashboard.system.job-posts.edit');
                    Route::put('job-posts/{jobPost}', [SystemJobPostController::class, 'update'])->whereNumber('jobPost')->name('dashboard.system.job-posts.update');
                    Route::post('job-posts/{jobPost}/status', [SystemJobPostController::class, 'status'])->whereNumber('jobPost')->name('dashboard.system.job-posts.status');
                    Route::get('job-posts/{jobPost}', [SystemJobPostController::class, 'show'])->whereNumber('jobPost')->name('dashboard.system.job-posts.show');
                    Route::get('job-posts', [SystemJobPostController::class, 'index'])->name('dashboard.system.job-posts');

                    Route::get('applications', [SystemApplicationController::class, 'index'])->name('dashboard.system.applications');

                    Route::get('schedule', [SystemInterviewController::class, 'index'])->name('dashboard.system.schedule');

                    Route::get('applicants', [ApplicantController::class, 'index'])->name('dashboard.system.applicants');
                    Route::patch('applicants/{applicant}/status', [ApplicantController::class, 'status'])->whereNumber('applicant')->name('dashboard.system.applicants.status');
                    Route::post('applicants/{applicant}/verification-email', [ApplicantController::class, 'resendVerification'])->whereNumber('applicant')->middleware('throttle:10,1')->name('dashboard.system.applicants.verification-email');

                    Route::get('reviews', [SystemReviewController::class, 'index'])->name('dashboard.system.reviews');
                    Route::put('reviews/{review}', [SystemReviewController::class, 'update'])->whereNumber('review')->name('dashboard.system.reviews.update');
                    Route::post('reviews/{review}/status', [SystemReviewController::class, 'status'])->whereNumber('review')->name('dashboard.system.reviews.status');

                    Route::get('contact-messages', [SystemContactMessageController::class, 'index'])->name('dashboard.system.contact-messages');
                    Route::post('contact-messages/{message}/status', [SystemContactMessageController::class, 'status'])->whereNumber('message')->name('dashboard.system.contact-messages.status');
                    Route::post('contact-messages/{message}/reply', [SystemContactMessageController::class, 'reply'])->whereNumber('message')->middleware('throttle:20,1')->name('dashboard.system.contact-messages.reply');

                    Route::get('watchlist', [SystemAgencyController::class, 'watchlist'])->name('dashboard.system.watchlist');

                    Route::get('categories', [SystemCategoryController::class, 'index'])->name('dashboard.system.categories');
                    Route::post('categories', [SystemCategoryController::class, 'store'])->name('dashboard.system.categories.store');
                    Route::put('categories/{category}', [SystemCategoryController::class, 'update'])->whereNumber('category')->name('dashboard.system.categories.update');
                    Route::post('categories/{category}/archive', [SystemCategoryController::class, 'archive'])->whereNumber('category')->name('dashboard.system.categories.archive');
                    Route::post('categories/{category}/restore', [SystemCategoryController::class, 'restore'])->whereNumber('category')->name('dashboard.system.categories.restore');
                    Route::post('categories/{category}/subcategories', [SystemSubcategoryController::class, 'store'])->whereNumber('category')->name('dashboard.system.subcategories.store');
                    Route::put('subcategories/{subcategory}', [SystemSubcategoryController::class, 'update'])->whereNumber('subcategory')->name('dashboard.system.subcategories.update');
                    Route::post('subcategories/{subcategory}/archive', [SystemSubcategoryController::class, 'archive'])->whereNumber('subcategory')->name('dashboard.system.subcategories.archive');
                    Route::post('subcategories/{subcategory}/restore', [SystemSubcategoryController::class, 'restore'])->whereNumber('subcategory')->name('dashboard.system.subcategories.restore');

                    Route::get('audit-log', [SystemAuditLogController::class, 'index'])->name('dashboard.system.audit-log');
                    Route::get('audit-log/export', [SystemAuditLogController::class, 'export'])->middleware('throttle:10,1')->name('dashboard.system.audit-log.export');

                    Route::get('health', [SystemHealthController::class, 'index'])->name('dashboard.system.health');
                    Route::put('notice', [SystemNoticeController::class, 'update'])->name('dashboard.system.notice.update');
                    Route::delete('notice', [SystemNoticeController::class, 'destroy'])->name('dashboard.system.notice.destroy');
                    Route::post('health/failed-jobs/{uuid}/retry', [SystemHealthController::class, 'retry'])->whereUuid('uuid')->name('dashboard.system.health.retry');
                    Route::delete('health/failed-jobs/{uuid}', [SystemHealthController::class, 'destroy'])->whereUuid('uuid')->name('dashboard.system.health.destroy');
                });
        });
});

require __DIR__.'/settings.php';
