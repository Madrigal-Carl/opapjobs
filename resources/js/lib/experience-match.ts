import { formatMonths, plural } from '@/lib/format';

export type ExperienceMatch = {
    /** 0–100: months worked as a share of the job's minimum. */
    score: number;
    met: boolean;
    /** Label and value for the Strengths or To prepare list. */
    line: [string, string];
};

/** The applicant's months worked against the job's minimum years. */
export function experienceMatch(
    months: number,
    minYears: number | null,
): ExperienceMatch {
    if (!minYears) {
        return {
            score: 100,
            met: true,
            line: ['Experience', `${formatMonths(months)} · none required`],
        };
    }

    const score = Math.min(100, Math.round((months / (minYears * 12)) * 100));

    return {
        score,
        met: score === 100,
        line: [
            'Experience',
            `${formatMonths(months)} of ${plural(minYears, 'year')}`,
        ],
    };
}
