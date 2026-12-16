import { Head, setLayoutProps, usePage } from '@inertiajs/react';
import { Bookmark } from 'lucide-react';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import { RecordNav } from '@/components/dashboard/record-nav';
import { Button } from '@/components/ui/button';
import { ApplicantProfileProvider } from '@/contexts/applicant-profile-context';
import { setApplicantSaved } from '@/lib/saved-applicants';
import { cn } from '@/lib/utils';
import { ApplicantProfileView } from '@/pages/applicant/profile';
import { applicants } from '@/routes/dashboard';
import { applicants as systemApplicants } from '@/routes/dashboard/system';
import { show } from '@/routes/dashboard/applicants';
import type { ApplicantProfile } from '@/types/applicant-profile';

type SharedProfile = Omit<
    ApplicantProfile,
    'coverLetter' | 'documents' | 'visibleToEmployers'
>;

export default function DashboardApplicantShow({
    profile,
    applicantId,
    neighbours,
    listQuery,
    isSaved,
}: {
    profile: SharedProfile;
    applicantId: number;
    neighbours: { previous: number | null; next: number | null };
    /** The search and sort of the list this profile was opened from. */
    listQuery: { q?: string; availability?: string; sort?: string };
    isSaved: boolean;
}) {
    const { auth } = usePage().props;
    // A superadmin works from the console's list, not the Agency one.
    const listRoute = auth.permissions.includes('view system overview')
        ? systemApplicants
        : applicants;
    const inList = { query: listQuery };

    setLayoutProps({
        breadcrumbs: [
            { title: 'Applicants', href: listRoute(inList) },
            { title: profile.name, href: show(applicantId) },
        ],
    });

    return (
        <>
            <Head title={`${profile.name} · Applicant`} />
            <DashboardPage className="gap-0 px-0 pt-5">
                <div className="grid gap-4 px-[clamp(16px,2.4vw,32px)]">
                    <RecordNav
                        backHref={listRoute(inList)}
                        backLabel="Back to applicants"
                        backTestId="button-back-to-applicants"
                        label={`Applicant #${applicantId}`}
                        previous={
                            neighbours.previous
                                ? show(neighbours.previous, inList)
                                : null
                        }
                        next={
                            neighbours.next
                                ? show(neighbours.next, inList)
                                : null
                        }
                        previousLabel="Previous applicant"
                        nextLabel="Next applicant"
                    >
                        <Button
                            type="button"
                            variant="outline"
                            size="md"
                            aria-pressed={isSaved}
                            data-testid="button-save-applicant"
                            onClick={() =>
                                setApplicantSaved(
                                    { id: applicantId, name: profile.name },
                                    !isSaved,
                                    ['isSaved'],
                                )
                            }
                        >
                            <Bookmark
                                className={cn(
                                    'size-[18px]',
                                    isSaved && 'fill-[#379F9A] text-[#379F9A]',
                                )}
                                strokeWidth={2}
                                aria-hidden="true"
                            />
                            {isSaved ? 'Saved' : 'Save'}
                        </Button>
                    </RecordNav>
                    <PageHeader
                        title="Applicant profile"
                        subtitle="Read-only. Shared by the applicant with accredited agencies."
                    />
                </div>
                {/* The provider reads the page's `profile` prop. */}
                <ApplicantProfileProvider owner={null} readOnly>
                    <ApplicantProfileView />
                </ApplicantProfileProvider>
            </DashboardPage>
        </>
    );
}
