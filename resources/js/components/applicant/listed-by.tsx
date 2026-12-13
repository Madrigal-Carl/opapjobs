import { BadgeCheck, ChevronRight, Mail, Phone } from 'lucide-react';
import { AgencyLogo } from '@/components/site/agency-logo';
import { show as agencyShow } from '@/routes/agencies';
import type {
    PublicAgencyListedBy,
    PublicJobPostDetail,
} from '@/types/public-catalog';

/** The named person an agency nominated for this specific job post. */
type JobPostContact = PublicJobPostDetail['contact'];

/**
 * Who posted this listing.
 *
 * The three figures under the description are the ones that decide whether
 * an applicant can trust the posting — licence number, how long the agency
 * has been operating, and its size — so they sit on the listing rather than
 * behind a link.
 *
 * The per-listing contact is the one thing the agency profile cannot show,
 * so it sits at the foot of the same band instead of in a competing card.
 */
export function ListedBy({
    agency,
    contact,
}: {
    agency: PublicAgencyListedBy;
    contact?: JobPostContact;
}) {
    const hasContact = Boolean(
        contact?.name || contact?.email || contact?.phone,
    );

    return (
        <>
            <section
                className="flex flex-col gap-4 rounded-lg border border-[#DBE3E5] bg-white p-6"
                aria-labelledby="job-listed-by-title"
                data-testid="section-job-listed-by"
            >
                <span className="text-sm text-[#5D7180]">Listed by</span>
                <div className="flex items-center gap-3.5">
                    <AgencyLogo
                        logoUrl={agency.logoUrl}
                        name={agency.name}
                        className="inline-flex size-[52px] shrink-0 items-center justify-center rounded-lg bg-[#102A43]"
                        tone="amber"
                    />
                    <div>
                        <h2
                            id="job-listed-by-title"
                            className="m-0 font-serif text-[19px] leading-tight font-bold text-[#102A43]"
                        >
                            <a
                                href={agencyShow.url(agency.slug)}
                                data-testid="link-listed-by-agency"
                            >
                                {agency.name}
                            </a>
                        </h2>
                        <span
                            className="text-sm text-[#5D7180]"
                            data-testid="rating-listed-by"
                        >
                            {agency.rating === null ? (
                                'No reviews yet'
                            ) : (
                                <>
                                    <span className="text-[#C98A12]">★</span>{' '}
                                    {agency.rating.toFixed(1)} ·{' '}
                                    {agency.reviewCount}{' '}
                                    {agency.reviewCount === 1
                                        ? 'review'
                                        : 'reviews'}
                                </>
                            )}
                        </span>
                    </div>
                </div>
                {(agency.verified || agency.topHirer) && (
                    <div className="flex flex-wrap gap-1.5">
                        {agency.verified && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#D9EEEB] px-2.5 py-1 text-[13px] font-bold text-[#1F6F66]">
                                <BadgeCheck size={14} aria-hidden="true" />
                                DMW verified
                            </span>
                        )}
                        {agency.topHirer && (
                            <span className="rounded-full bg-[#FDF0D5] px-2.5 py-1 text-[13px] font-bold text-[#A86A0C]">
                                Top hirer · {agency.hiredCount} hired
                            </span>
                        )}
                    </div>
                )}
                <dl className="m-0 flex flex-col text-[15px]">
                    <div className="flex justify-between gap-3 border-b border-[#EEF1F1] py-2.5 last:border-b-0">
                        <dt className="text-[#5D7180]">Licence</dt>
                        <dd className="m-0 text-right font-bold text-[#102A43]">
                            {agency.license}
                        </dd>
                    </div>
                    <div className="flex justify-between gap-3 border-b border-[#EEF1F1] py-2.5 last:border-b-0">
                        <dt className="text-[#5D7180]">In operation</dt>
                        <dd className="m-0 text-right font-bold text-[#102A43]">
                            {agency.yearsInOperation
                                ? `${agency.yearsInOperation} years`
                                : 'Not published'}
                        </dd>
                    </div>
                    <div className="flex justify-between gap-3 border-b border-[#EEF1F1] py-2.5 last:border-b-0">
                        <dt className="text-[#5D7180]">Team</dt>
                        <dd className="m-0 text-right font-bold text-[#102A43]">
                            {agency.size ?? 'Not published'}
                        </dd>
                    </div>
                </dl>
                <a
                    className="inline-flex min-h-12 items-center gap-1 text-base font-bold text-[#183B56]"
                    href={agencyShow.url(agency.slug)}
                    data-testid="link-listed-by-view-profile"
                >
                    View agency
                    <ChevronRight size={18} aria-hidden="true" />
                </a>
            </section>

            {hasContact && (
                <section
                    className="flex flex-col gap-3 rounded-lg border border-[#DBE3E5] bg-white p-6 text-[15px]"
                    data-testid="job-listed-by-contact"
                >
                    <h2 className="m-0 font-serif text-[19px] font-bold text-[#102A43]">
                        Questions about this job?
                    </h2>
                    {contact?.name && (
                        <span className="text-[#5D7180]">{contact.name}</span>
                    )}
                    {contact?.email && (
                        <a
                            className="flex min-h-11 items-center gap-2.5 [overflow-wrap:anywhere] text-[#17334B]"
                            href={`mailto:${contact.email}`}
                            data-testid="link-job-contact-email"
                        >
                            <Mail
                                size={18}
                                className="shrink-0 text-[#379F9A]"
                                aria-hidden="true"
                            />
                            <span className="min-w-0">{contact.email}</span>
                        </a>
                    )}
                    {contact?.phone && (
                        <a
                            className="flex min-h-11 items-center gap-2.5 text-[#17334B]"
                            href={`tel:${contact.phone.replaceAll(' ', '')}`}
                            data-testid="link-job-contact-phone"
                        >
                            <Phone
                                size={18}
                                className="shrink-0 text-[#379F9A]"
                                aria-hidden="true"
                            />
                            {contact.phone}
                        </a>
                    )}
                </section>
            )}

            <p className="m-0 rounded-lg bg-[#D9EEEB] px-[18px] py-4 text-sm text-[#1F6F66]">
                Confirm fees and next steps with the agency before paying
                anything.
            </p>
        </>
    );
}
