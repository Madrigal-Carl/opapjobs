import type { Pathway } from '@/types/agency';
import type { JobPostDisplayStatus } from '@/types/job-post';

export type AgencyStatus = 'active' | 'suspended' | 'archived';

/** One row of the superadmin Agencies list. */
export type SystemAgencyRow = {
    id: number;
    name: string;
    slug: string;
    city: string;
    pathway: Pathway;
    licence: string;
    verified: boolean;
    status: AgencyStatus;
    /** Accounts holding a seat: the admin and each staff member. */
    staff: number;
    seats: number;
    /** Job posts that are not archived. */
    posts: number;
    /** Average stars to one decimal; null until the first review. */
    rating: number | null;
    reviewCount: number;
    logoUrl: string | null;
    createdAt: string | null;
};

export type SystemAgencyKpis = {
    total: number;
    verified: number;
    suspended: number;
    seatsUsed: number;
    seatsLimit: number;
};

export type SystemAgencyFilters = {
    q: string | null;
    pathway: Pathway | null;
    status: 'all' | AgencyStatus;
    sort: 'name' | 'newest' | 'staff' | 'posts' | 'rating';
};

/** The full agency record on Agency detail. */
export type SystemAgency = {
    id: number;
    slug: string;
    agencyName: string;
    pathway: Pathway;
    dmwLicenseNumber: string;
    agencySize: string | null;
    headquartersCity: string;
    about: string | null;
    logoUrl: string | null;
    yearEstablished: number | null;
    publicPhone: string | null;
    publicEmail: string | null;
    publicAddress: string | null;
    facebookUrl: string | null;
    instagramUrl: string | null;
    xUrl: string | null;
    websiteUrl: string | null;
    verifiedAt: string | null;
    /** `YYYY-MM-DD`; null when nobody entered it. */
    licenceExpiresOn: string | null;
    /** Checked by OPAP and not expired. */
    licenceVerified: boolean;
    agencyUserLimit: number;
    suspendedAt: string | null;
    deletedAt: string | null;
    createdAt: string | null;
    updatedAt: string | null;
};

export type SystemAgencyShowProps = {
    agency: SystemAgency;
    admin: {
        id: number;
        name: string;
        email: string;
        lastActiveAt: string | null;
    } | null;
    createdBy: { name: string } | null;
    staff: {
        id: number;
        name: string;
        email: string;
        suspendedAt: string | null;
    }[];
    seatsUsed: number;
    posts: {
        id: number;
        jobTitle: string;
        closingDate: string | null;
        status: JobPostDisplayStatus;
    }[];
    applicationCount: number;
    rating: number | null;
    reviews: {
        id: number;
        rating: number;
        reviewText: string | null;
        createdAt: string | null;
    }[];
    activity: {
        id: number;
        createdAt: string;
        subjectType: 'agency' | 'job_post' | 'user';
        text: string;
    }[];
};
