import { SeatMeter } from '@/components/system/seat-meter';
import type { AccountSeats } from '@/types/account';

/** A limit of 0 means the agency has no seat limit. */
export const seatsAreFull = (seats?: AccountSeats | null) =>
    Boolean(seats && seats.limit > 0 && seats.used >= seats.limit);

/** How many of an agency's staff seats are taken, shown in the account modals. */
export function AccountSeatsCard({ seats }: { seats?: AccountSeats | null }) {
    if (!seats || seats.limit <= 0) {
        return null;
    }

    return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-[#E6ECEE] bg-[#F9FBFB] px-4 py-3">
            <span className="text-[15px] font-semibold text-[#102A43]">
                Staff seats used
            </span>
            <SeatMeter
                used={seats.used}
                limit={seats.limit}
                className="min-w-40 flex-1 [&>span:first-child]:text-[15px]"
                data-testid="account-seats"
            />
        </div>
    );
}
