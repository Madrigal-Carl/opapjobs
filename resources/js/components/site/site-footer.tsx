import { Clock3, Linkedin, Mail, MapPin, Phone, Youtube } from 'lucide-react';
import { Brand } from '@/components/site/brand';
import { CONTACT_DETAILS } from '@/data/contact';
import { applications, contact } from '@/routes';
import { index as agenciesIndex } from '@/routes/agencies';
import { index as jobsIndex } from '@/routes/jobs';

const linkColumns = [
    {
        heading: 'Explore',
        links: [
            { label: 'Find a job', href: jobsIndex.url() },
            { label: 'Agencies', href: agenciesIndex.url() },
            { label: 'Resources', href: '/#resources' },
        ],
    },
    {
        heading: 'For jobseekers',
        links: [
            { label: 'Applicant guide', href: '/#resources' },
            { label: 'Know your rights', href: '/#resources' },
            { label: 'My Jobs', href: applications.url() },
        ],
    },
    {
        heading: 'About OPAP',
        links: [
            { label: 'Why OPAP', href: '/#trust' },
            { label: 'Accreditation', href: agenciesIndex.url() },
            { label: 'Contact us', href: contact.url() },
        ],
    },
];

const trustChips = [
    ['DMW-aware', 'listings'],
    ['Private', 'by default'],
    ['Made for', 'Filipino jobseekers'],
    ['Work', 'across borders'],
];

const contactIconClass = 'shrink-0 text-[#7FD0C9]';

export function SiteFooter() {
    return (
        <footer
            className="border-t border-[#2C4A66] bg-[#102A43] pt-14 pb-6 text-[15px] leading-normal text-[#E3EBF1]"
            id="saved"
        >
            <div className="mx-auto flex max-w-[1104px] flex-col gap-9 px-[clamp(16px,4vw,32px)]">
                <div className="flex flex-wrap justify-between gap-x-16 gap-y-10">
                    <div className="flex max-w-[380px] flex-[1_1_300px] flex-col gap-[18px]">
                        <Brand
                            className="brand-footer"
                            testId="link-footer-brand"
                        />
                        <p className="m-0 text-[#B7C6D2]">
                            Verified work abroad for Filipino jobseekers.
                        </p>
                        <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-sm text-white">
                            <li className="flex items-center gap-2.5">
                                <MapPin
                                    size={18}
                                    className={contactIconClass}
                                    aria-hidden="true"
                                />
                                Manila, Philippines
                            </li>
                            <li className="flex items-center gap-2.5">
                                <Phone
                                    size={18}
                                    className={contactIconClass}
                                    aria-hidden="true"
                                />
                                <a
                                    href={`tel:${CONTACT_DETAILS.phone.replaceAll(' ', '')}`}
                                >
                                    {CONTACT_DETAILS.phone}
                                </a>
                            </li>
                            <li className="flex items-center gap-2.5">
                                <Mail
                                    size={18}
                                    className={contactIconClass}
                                    aria-hidden="true"
                                />
                                <a href={`mailto:${CONTACT_DETAILS.email}`}>
                                    {CONTACT_DETAILS.email}
                                </a>
                            </li>
                            <li className="flex items-center gap-2.5">
                                <Clock3
                                    size={18}
                                    className={contactIconClass}
                                    aria-hidden="true"
                                />
                                {CONTACT_DETAILS.hours}
                            </li>
                        </ul>
                    </div>
                    <nav
                        aria-label="Footer"
                        className="flex flex-wrap gap-x-16 gap-y-6"
                    >
                        {linkColumns.map(({ heading, links }) => (
                            <div
                                key={heading}
                                className="flex min-w-[130px] flex-col gap-1"
                            >
                                <div className="mb-1.5 font-mono text-[11px] font-bold tracking-[.14em] text-[#7FD0C9] uppercase">
                                    {heading}
                                </div>
                                {links.map(({ label, href }) => (
                                    <a
                                        key={label}
                                        href={href}
                                        className="flex min-h-10 items-center text-white hover:text-[#F3B344]"
                                    >
                                        {label}
                                    </a>
                                ))}
                            </div>
                        ))}
                    </nav>
                </div>
                <ul
                    aria-label="Why OPAP"
                    className="m-0 flex list-none flex-wrap gap-2.5 p-0"
                >
                    {trustChips.map(([strong, rest]) => (
                        <li
                            key={strong}
                            className="rounded-full border border-[#2C4A66] bg-[#183B56] px-3.5 py-2 text-[13px] text-[#B7C6D2]"
                        >
                            <b className="text-white">{strong}</b> {rest}
                        </li>
                    ))}
                </ul>
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-[#2C4A66] pt-5 text-[13px] text-[#B7C6D2]">
                    <span>© 2025 OPAP Jobs Abroad</span>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                        {['Privacy', 'Terms', 'Accessibility'].map((label) => (
                            <a
                                key={label}
                                href="/#top"
                                className="inline-flex min-h-10 items-center hover:text-white"
                            >
                                {label}
                            </a>
                        ))}
                        <span className="ml-2 flex gap-1">
                            <a
                                href="/#top"
                                aria-label="OPAP on LinkedIn"
                                data-testid="link-social-linkedin"
                                className="inline-flex size-11 items-center justify-center text-[#7FD0C9] hover:text-white"
                            >
                                <Linkedin size={18} aria-hidden="true" />
                            </a>
                            <a
                                href="/#top"
                                aria-label="OPAP on YouTube"
                                data-testid="link-social-youtube"
                                className="inline-flex size-11 items-center justify-center text-[#7FD0C9] hover:text-white"
                            >
                                <Youtube size={18} aria-hidden="true" />
                            </a>
                        </span>
                    </div>
                </div>
            </div>
        </footer>
    );
}
