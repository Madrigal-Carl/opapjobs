import { CircleHelp } from 'lucide-react';
import type { ReactNode } from 'react';

/** A listing fact in the match report's role summary. */
export function ApplyRailRow({
    label,
    value,
}: {
    label: string;
    value: ReactNode;
}) {
    return (
        <div className="apply-rail-row">
            <span>{label}</span>
            <strong>{value}</strong>
        </div>
    );
}

/** Explains why a field cannot be left blank. */
export function FieldError({
    children,
    id,
}: {
    children: ReactNode;
    id?: string;
}) {
    return (
        <p className="field-error" role="alert" id={id}>
            <CircleHelp size={13} aria-hidden="true" />
            {children}
        </p>
    );
}
