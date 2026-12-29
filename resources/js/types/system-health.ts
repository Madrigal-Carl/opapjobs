export type HealthStatus = 'ok' | 'attention' | 'not_set_up' | 'no_record';

export type SystemHealth = {
    checks: {
        key: string;
        label: string;
        status: HealthStatus;
        message: string;
    }[];
    tasks: {
        name: string;
        purpose: string;
        status: HealthStatus;
        message: string;
        last_ran_at: string | null;
    }[];
};

/** Already cleaned on the server: no payload, stack trace, address or path. */
export type FailedJobRow = {
    uuid: string;
    job: string;
    error: string;
    failed_at: string;
};
