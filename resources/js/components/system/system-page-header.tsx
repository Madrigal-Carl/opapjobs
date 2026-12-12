import type { ComponentProps } from 'react';
import {
    PageHeader,
    type PageHeaderAction,
} from '@/components/dashboard/page-header';
import { SuperAdminChip } from '@/components/system/super-admin-chip';

export type SystemPageAction = PageHeaderAction;

/** The dashboard page header in its console form: a card with the SUPER ADMIN chip first. */
export function SystemPageHeader({
    actions,
    ...props
}: Omit<ComponentProps<typeof PageHeader>, 'card' | 'tone'>) {
    return (
        <PageHeader
            {...props}
            card
            tone="console"
            actions={
                <>
                    <SuperAdminChip />
                    {actions}
                </>
            }
        />
    );
}
