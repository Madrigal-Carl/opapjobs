import AppLogoIcon from '@/components/app-logo-icon';

export default function AppLogo() {
    return (
        <>
            <span className="flex size-8 shrink-0 items-center justify-center">
                <AppLogoIcon className="size-8" />
            </span>
            <span className="brand-name truncate">OPAP Jobs Abroad</span>
        </>
    );
}
