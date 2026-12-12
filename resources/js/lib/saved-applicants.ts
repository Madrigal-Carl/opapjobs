import { router } from '@inertiajs/react';
import { toast } from 'sonner';
import { save, unsave } from '@/routes/dashboard/applicants';

/**
 * Adds or removes an applicant on the signed-in staff member's saved list,
 * then reloads only the given props.
 */
export function setApplicantSaved(
    applicant: { id: number; name: string },
    saved: boolean,
    only: string[],
) {
    const route = saved ? save(applicant.id) : unsave(applicant.id);

    router.visit(route.url, {
        method: route.method,
        preserveScroll: true,
        preserveState: true,
        only,
        onSuccess: () =>
            toast.success(
                saved
                    ? `${applicant.name} saved.`
                    : `${applicant.name} removed from saved applicants.`,
            ),
    });
}
