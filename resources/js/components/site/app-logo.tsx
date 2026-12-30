import AppLogoIcon from '@/components/app-logo-icon';
import { cn } from '@/lib/utils';

type AppLogoProps = {
    /** Tile classes from the call site, so each keeps its own sizing. */
    className?: string;
};

/**
 * The OPAP icon on a white tile, so its navy parts stay visible on navy
 * backgrounds. Also stands in for any agency without an uploaded logo.
 */
export function AppLogo({ className }: AppLogoProps) {
    return (
        <span
            className={cn(
                'app-logo-mark',
                className,
                'border border-[#DBE3E5] bg-white!',
            )}
            aria-hidden="true"
        >
            <AppLogoIcon />
        </span>
    );
}
