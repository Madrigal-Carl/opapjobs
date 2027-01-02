import { Link, router, usePage } from '@inertiajs/react';
import {
    BriefcaseBusiness,
    CircleHelp,
    LogOut,
    Settings,
    UserRound,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useIsStaff } from '@/hooks/use-is-staff';
import { getNameInitials } from '@/lib/name-initials';
import { applications, contact, profile } from '@/routes';
import { edit as profileEdit } from '@/routes/profile';

/** Where an applicant goes next, in the order they use it. */
const accountLinks = [
    { label: 'Profile', icon: UserRound, href: profile.url() },
    { label: 'My Jobs', icon: BriefcaseBusiness, href: applications.url() },
];

const accountSupportLinks = [
    { label: 'Settings', icon: Settings, href: profileEdit.url() },
    { label: 'Help', icon: CircleHelp, href: contact.url() },
];

export function SignedInMenu({
    compact = false,
    open,
    onToggle,
}: {
    compact?: boolean;
    open: boolean;
    onToggle: () => void;
}) {
    const { user } = usePage().props.auth;
    const isStaff = useIsStaff();

    if (!user) {
        return null;
    }

    return (
        <div
            className={`nav-dropdown-wrap ${
                compact ? 'nav-user-menu-compact' : ''
            }`}
        >
            <button
                className={`nav-user-trigger ${compact ? 'nav-user-trigger-compact' : ''}`}
                type="button"
                onClick={onToggle}
                aria-expanded={open}
                aria-haspopup="menu"
                aria-label={`Open account menu for ${user.name}`}
                data-testid={
                    compact
                        ? 'button-mobile-account-menu'
                        : 'button-account-menu'
                }
            >
                <Avatar className="nav-user-avatar">
                    {user.avatar && (
                        <AvatarImage
                            src={user.avatar}
                            alt=""
                            className="object-cover"
                        />
                    )}
                    <AvatarFallback
                        className="bg-[var(--teal)] font-semibold text-white"
                        aria-hidden="true"
                    >
                        {getNameInitials(user.name)}
                    </AvatarFallback>
                </Avatar>
            </button>
            {open && (
                <div
                    className="nav-dropdown nav-dropdown-account"
                    role="menu"
                    data-testid="menu-account"
                >
                    <div className="account-menu-user">
                        <span>{user.name}</span>
                        <small>{user.email}</small>
                    </div>
                    {!isStaff && (
                        <>
                            {accountLinks.map(({ label, icon: Icon, href }) => (
                                <Link
                                    className="account-menu-item"
                                    href={href}
                                    key={label}
                                    role="menuitem"
                                    onClick={onToggle}
                                    data-testid={`link-account-${label.toLowerCase().replaceAll(' ', '-')}`}
                                >
                                    <Icon aria-hidden="true" />
                                    {label}
                                </Link>
                            ))}
                            <div
                                className="account-menu-divider"
                                role="separator"
                            />
                        </>
                    )}
                    {accountSupportLinks.map(({ label, icon: Icon, href }) => (
                        <a
                            className="account-menu-item"
                            href={href}
                            key={label}
                            role="menuitem"
                            onClick={onToggle}
                            data-testid={`link-account-${label.toLowerCase()}`}
                        >
                            <Icon aria-hidden="true" />
                            {label}
                        </a>
                    ))}
                    <div className="account-menu-divider" role="separator" />
                    <button
                        className="account-menu-item"
                        type="button"
                        role="menuitem"
                        onClick={() => {
                            onToggle();
                            router.post('/logout');
                        }}
                        data-testid="button-account-sign-out"
                    >
                        <LogOut aria-hidden="true" />
                        Sign out
                    </button>
                </div>
            )}
        </div>
    );
}
