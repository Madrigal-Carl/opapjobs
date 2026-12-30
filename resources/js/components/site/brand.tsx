import type { MouseEventHandler } from 'react';
import { AppLogo } from '@/components/site/app-logo';

type BrandProps = {
    /** Extra classes on the anchor (e.g. `brand-footer` in the footer). */
    className?: string;
    href?: string;
    testId?: string;
    onClick?: MouseEventHandler<HTMLAnchorElement>;
};

export function Brand({
    className,
    href = '/#top',
    testId = 'link-brand',
    onClick,
}: BrandProps) {
    return (
        <a
            className={className ? `brand ${className}` : 'brand'}
            href={href}
            aria-label="OPAP Jobs Abroad home"
            data-testid={testId}
            onClick={onClick}
        >
            <AppLogo className="brand-logo" />
            <span className="brand-name">OPAP Jobs Abroad</span>
        </a>
    );
}
