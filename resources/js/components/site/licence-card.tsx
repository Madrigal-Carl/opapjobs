import { ExternalLink, ShieldAlert, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

/** The DMW home page; shortcut: swap in its licence lookup page once OPAP confirms the address. */
const DMW_URL = 'https://dmw.gov.ph';

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });

/**
 * Whether OPAP checked the agency's DMW licence. Unverified agencies get a
 * warning to check before paying or sending documents. `compact` is the
 * smaller version for the agency box on job pages.
 */
export function LicenceCard({
    license,
    verifiedAt,
    compact = false,
}: {
    license: string;
    verifiedAt: string | null;
    compact?: boolean;
}) {
    const verified = verifiedAt !== null;
    const Icon = verified ? ShieldCheck : ShieldAlert;
    const tone = verified
        ? 'border-[#BFE3D9] bg-[#F2FAF8]'
        : 'border-[#F1D9A6] bg-[#FDF8EC]';
    const ink = verified ? 'text-[#1F6F66]' : 'text-[#8A5A00]';
    const link = (
        <a
            href={DMW_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
                'inline-flex min-h-11 items-center gap-1.5 self-start font-bold text-[#1F6F66] hover:text-[#102A43]',
                compact ? 'text-sm' : 'text-[15px]',
            )}
        >
            {compact
                ? 'Check on the DMW website'
                : 'Check it on the DMW website'}
            <ExternalLink size={15} aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
        </a>
    );

    if (compact) {
        return (
            <div
                className={cn(
                    'flex flex-col gap-0.5 rounded border px-3.5 py-3',
                    tone,
                )}
                data-testid="licence-card"
            >
                <span
                    className={cn(
                        'flex items-center gap-2 text-[15px] font-bold',
                        ink,
                    )}
                >
                    <Icon size={18} aria-hidden="true" />
                    {verified ? 'DMW verified' : 'Licence not checked yet'}
                </span>
                <span className="text-sm text-[#3E5466]">
                    Licence {license}
                </span>
                {link}
            </div>
        );
    }

    return (
        <section
            aria-label="DMW licence"
            className={cn(
                'flex items-start gap-3.5 rounded border px-5 py-[18px]',
                tone,
            )}
            data-testid="licence-card"
        >
            <span
                aria-hidden="true"
                className={cn(
                    'flex size-11 flex-none items-center justify-center rounded-full',
                    verified ? 'bg-[#D9EEEB]' : 'bg-[#FDF0D5]',
                    ink,
                )}
            >
                <Icon size={22} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h3 className="m-0 font-['Manrope',sans-serif] text-lg font-extrabold tracking-[-0.02em] text-[#183B56]">
                    {verified
                        ? 'DMW licence verified'
                        : 'Licence not checked by OPAP yet'}
                </h3>
                <p className="m-0 text-[15px] text-[#3E5466]">
                    {verified
                        ? `Licence ${license}. OPAP checked it on ${dateFormat.format(new Date(verifiedAt))}.`
                        : `The agency gave licence ${license}. Check it yourself before you pay anything or send documents.`}
                </p>
                {link}
            </div>
        </section>
    );
}
