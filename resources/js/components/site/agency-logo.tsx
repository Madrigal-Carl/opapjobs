import { AppLogo } from '@/components/site/app-logo';
import { cn } from '@/lib/utils';

type AgencyLogoProps = {
    /** The uploaded logo's link; without one the app's own mark shows instead. */
    logoUrl: string | null | undefined;
    name: string;
    /** Avatar container classes from the call site, so each keeps its own sizing. */
    className?: string;
    tone?: 'amber' | 'navy';
};

/** An agency's uploaded logo on a white tile, or the app mark when it has none. */
export function AgencyLogo({
    logoUrl,
    name,
    className,
    tone,
}: AgencyLogoProps) {
    if (!logoUrl) {
        return <AppLogo className={className} tone={tone} />;
    }

    return (
        <img
            src={logoUrl}
            alt={`${name} logo`}
            className={cn(
                className,
                'border border-[#DBE3E5] bg-white! object-contain p-1',
            )}
        />
    );
}
