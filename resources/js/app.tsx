import { createInertiaApp } from '@inertiajs/react';
// No components are defined in this entry file: React Fast Refresh makes such a
// module import itself, and after an edit the dev server serves that import as
// a second copy that would mount the app twice.
import { ProfilePageSkeletonLoader } from '@/components/applicant/profile-page-skeleton';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import AccountLayout from '@/layouts/account-layout';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import PublicLayout from '@/layouts/public-layout';
import { holdPageWhileLocked } from '@/lib/hold-page-while-locked';
import SettingsLayout from '@/layouts/settings/layout';
import { jobs } from '@/routes/dashboard';
import { jobPosts } from '@/routes/dashboard/system';
import { configureEcho } from '@laravel/echo-react';

configureEcho({
    broadcaster: 'reverb',
});

const SITE_NAME = 'OPAP Jobs Abroad';

const fullBleedAuthPages = [
    'auth/login',
    'auth/register',
    'auth/forgot-password',
    'auth/verify-email',
];

holdPageWhileLocked();

void createInertiaApp({
    title: (title) =>
        title === '' || title.includes(SITE_NAME)
            ? title || SITE_NAME
            : `${title} | ${SITE_NAME}`,
    defaults: {
        visitOptions: (href, options) => {
            // A late deferred KPI response must not undo a newer Jobs filter URL.
            const isJobPostKpiReload =
                [jobs().url, jobPosts().url].includes(
                    new URL(href, window.location.href).pathname,
                ) &&
                options.only?.length === 1 &&
                options.only[0] === 'kpis';

            return isJobPostKpiReload ? { preserveUrl: true } : {};
        },
    },
    layout: (name) => {
        switch (true) {
            case fullBleedAuthPages.includes(name):
                return null;
            case name === 'auth/confirm-password':
                return AccountLayout;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AccountLayout, SettingsLayout];
            case name === 'home':
                return PublicLayout;
            case name === 'agencies/index':
                // Matches the jobs pages: the directory is a starting point
                // applicants leave from, not somewhere they stay.
                return [
                    PublicLayout,
                    { className: 'agencies-page', footer: false },
                ];
            case name === 'agencies/show':
                return [
                    PublicLayout,
                    { className: 'agency-profile-page', footer: false },
                ];
            case name === 'jobs/index':
                // The list grows under the reader as they scroll, so the
                // footer would only ever appear at the very end of a
                // scroll that has no natural end. Same reasoning as the
                // job listing page.
                return [
                    PublicLayout,
                    { className: 'jobs-page', footer: false },
                ];
            case name === 'jobs/show':
                // A listing is read to the end and then replaced by the next
                // one, so the marketing footer is dropped here rather than
                // sitting below four rows nobody scrolls to.
                return [
                    PublicLayout,
                    { className: 'job-detail-page', footer: false },
                ];
            case name === 'jobs/apply':
                // The wizard ends in a submitted state that links onwards, so
                // there is nothing under it to reach. The footer would only
                // ever sit below an action bar the applicant has already
                // used.
                return [
                    PublicLayout,
                    { className: 'applicant-page', footer: false },
                ];
            case name === 'applicant/applications':
                // My Jobs is an applicant workspace, not a page read to the
                // end, so the marketing footer has no place under it.
                return [
                    PublicLayout,
                    { className: 'applicant-page', footer: false },
                ];
            case name === 'applicant/profile':
                // An editor, not a page read to the end: the marketing
                // footer would only sit below the last profile section.
                return [
                    PublicLayout,
                    { className: 'applicant-page', footer: false },
                ];
            case name === 'contact':
            case name === 'guides':
            case name === 'article':
                return [PublicLayout, { className: 'contact-page' }];
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                {app}
                {/* Outside the page so it survives the swap it covers. */}
                <ProfilePageSkeletonLoader />
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        color: '#4B5563',
    },
});
