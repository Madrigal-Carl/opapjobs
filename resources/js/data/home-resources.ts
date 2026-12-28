import { Compass, FileCheck2, Landmark, type LucideIcon } from 'lucide-react';
import { show as guide } from '@/routes/guides';

/** The guide cards on the landing page; the guides themselves are in `articles.ts`. */
export type HomeResource = {
    icon: LucideIcon;
    eyebrow: string;
    title: string;
    body: string;
    href: string;
};

export const homeResources: HomeResource[] = [
    {
        icon: FileCheck2,
        eyebrow: 'BEFORE YOU APPLY',
        title: 'How to spot a real job offer',
        body: 'The five checks every overseas applicant should make before sending documents or paying a fee.',
        href: guide.url('spot-a-real-job-offer'),
    },
    {
        icon: Landmark,
        eyebrow: 'KNOW YOUR RIGHTS',
        title: 'Placement fees and your rights',
        body: 'Understand what agencies can charge, what employers cover, and when to walk away.',
        href: guide.url('placement-fees-and-your-rights'),
    },
    {
        icon: Compass,
        eyebrow: 'PLAN THE MOVE',
        title: 'Your first 30 days abroad',
        body: 'A practical checklist for contracts, arrival, remittance, and staying connected to home.',
        href: guide.url('first-30-days-abroad'),
    },
];
