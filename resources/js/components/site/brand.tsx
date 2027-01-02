import type { MouseEventHandler } from 'react';
import { AppLogo } from '@/components/site/app-logo';
import { useIsStaff } from '@/hooks/use-is-staff';
import { overview } from '@/routes/dashboard';

type BrandProps = {
    /** Extra classes on the anchor (e.g. `brand-footer` in the footer). */
    className?: string;
    testId?: string;
    onClick?: MouseEventHandler<HTMLAnchorElement>;
};

export function Brand({
    className,
    testId = 'link-brand',
    onClick,
}: BrandProps) {
    const isStaff = useIsStaff();

    return (
        <a
            className={className ? `brand ${className}` : 'brand'}
            href={isStaff ? overview.url() : '/#top'}
            aria-label={
                isStaff
                    ? 'OPAP Jobs Abroad dashboard overview'
                    : 'OPAP Jobs Abroad home'
            }
            data-testid={testId}
            onClick={onClick}
        >
            <AppLogo className="brand-logo" />
            <span className="brand-name">OPAP Jobs Abroad</span>
        </a>
    );
}
