import { Check, ChevronDown, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DIAL_CODES } from '@/data/countries';

/** Most users are in the Philippines, so the picker leads with it. */
const PH_FIRST_DIAL_CODES = [
    ...DIAL_CODES.filter(({ iso }) => iso === 'PH'),
    ...DIAL_CODES.filter(({ iso }) => iso !== 'PH'),
];

function CountryFlag({ flag }: { flag: string }) {
    return (
        <span
            aria-hidden="true"
            className="h-4 w-6 shrink-0 rounded-[3px] shadow-[inset_0_0_0_1px_rgba(16,42,67,.18)]"
            style={{ background: flag }}
        />
    );
}

/** Country-code picker with flags joined to the number, stored as one "+63 900 000 2000" string like `PhoneField`. */
export function FlagPhoneField({
    value,
    onChange,
    labelledBy,
    testIdPrefix,
}: {
    value: string;
    onChange: (value: string) => void;
    /** Id of the visible label for the number input. */
    labelledBy: string;
    /** e.g. `profile-phone` gives `button-profile-phone-code`, `input-profile-phone`. */
    testIdPrefix: string;
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const rootRef = useRef<HTMLDivElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const country =
        PH_FIRST_DIAL_CODES.find(
            ({ dial }) => value === dial || value.startsWith(`${dial} `),
        ) ?? PH_FIRST_DIAL_CODES[0];
    const number = value.startsWith(country.dial)
        ? value.slice(country.dial.length).trimStart()
        : value;
    const needle = query.trim().toLowerCase();
    const matches = PH_FIRST_DIAL_CODES.filter(
        ({ name, dial }) =>
            name.toLowerCase().includes(needle) || dial.includes(needle),
    );

    useEffect(() => {
        if (!open) {
            return;
        }

        // The field sits low in the drawer, so bring the whole list above the action bar.
        listRef.current?.scrollIntoView({ block: 'nearest' });

        const closeOnOutsideClick = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('pointerdown', closeOnOutsideClick);

        return () =>
            document.removeEventListener('pointerdown', closeOnOutsideClick);
    }, [open]);

    const toggle = () => {
        setQuery('');
        setOpen((current) => !current);
    };

    return (
        <div
            ref={rootRef}
            data-popup-open={open || undefined}
            onKeyDown={(event) => {
                if (open && event.key === 'Escape') {
                    setOpen(false);
                }
            }}
        >
            <div className="relative">
                <div
                    className={`flex h-[52px] items-stretch rounded-lg border bg-white focus-within:border-[#379F9A] focus-within:shadow-[0_0_0_3px_rgba(55,159,154,.16)] ${open ? 'border-[#379F9A]' : 'border-[#C9D3D6]'}`}
                >
                    <button
                        type="button"
                        aria-haspopup="listbox"
                        aria-expanded={open}
                        aria-label={`Country code ${country.dial}, ${country.name}`}
                        onClick={toggle}
                        className="inline-flex shrink-0 items-center gap-2 rounded-l-lg pr-2.5 pl-3.5 font-bold! text-[#17334B] outline-none! focus-visible:bg-[#F3F7F5]"
                        data-testid={`button-${testIdPrefix}-code`}
                    >
                        <CountryFlag flag={country.flag} />
                        {country.dial}
                        <ChevronDown
                            size={16}
                            className="text-[#5D7180]"
                            aria-hidden="true"
                        />
                    </button>
                    <span
                        aria-hidden="true"
                        className="my-3 w-px shrink-0 bg-[#C9D3D6]"
                    />
                    <input
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel-national"
                        aria-labelledby={labelledBy}
                        value={number}
                        onChange={(event) =>
                            onChange(
                                `${country.dial} ${event.target.value}`.trimEnd(),
                            )
                        }
                        className="min-w-0 flex-1 rounded-r-lg bg-transparent px-4 text-base text-[#17334B] outline-none!"
                        data-testid={`input-${testIdPrefix}`}
                    />
                </div>
                {open && (
                    <div
                        ref={listRef}
                        className="absolute top-[58px] left-0 z-10 flex w-80 max-w-full flex-col gap-1.5 rounded-lg border border-[#DBE3E5] bg-white p-2 shadow-[0_18px_40px_-16px_rgba(16,42,67,.35)]"
                    >
                        <label className="flex h-11 items-center gap-2.5 rounded-md border border-[#DBE3E5] px-3 text-[#5D7180] focus-within:border-[#379F9A]">
                            <Search size={16} aria-hidden="true" />
                            <input
                                autoFocus
                                aria-label="Search countries"
                                placeholder="Search country or code"
                                value={query}
                                onChange={(event) =>
                                    setQuery(event.target.value)
                                }
                                className="min-w-0 flex-1 bg-transparent text-[15px] text-[#17334B] outline-none!"
                                data-testid={`input-${testIdPrefix}-search`}
                            />
                        </label>
                        <div
                            role="listbox"
                            aria-label="Country code"
                            className="flex max-h-[264px] flex-col gap-0.5 overflow-y-auto"
                        >
                            {matches.map((option) => {
                                const selected = option.iso === country.iso;

                                return (
                                    <button
                                        key={option.iso}
                                        type="button"
                                        role="option"
                                        aria-selected={selected}
                                        onClick={() => {
                                            onChange(
                                                `${option.dial} ${number}`.trimEnd(),
                                            );
                                            setOpen(false);
                                        }}
                                        className={`flex min-h-11 shrink-0 items-center gap-3 rounded-md px-2.5 text-left text-[15px]! text-[#17334B] hover:bg-[#F3F7F5] ${selected ? 'bg-[#E8F3F1]' : ''}`}
                                        data-testid={`option-${testIdPrefix}-${option.iso}`}
                                    >
                                        <CountryFlag flag={option.flag} />
                                        <span className="min-w-0 flex-1">
                                            {option.name}
                                        </span>
                                        <span className="text-[#5D7180]">
                                            {option.dial}
                                        </span>
                                        <span className="w-4 shrink-0 font-bold text-[#1F6F66]">
                                            {selected && (
                                                <Check
                                                    size={16}
                                                    aria-hidden="true"
                                                />
                                            )}
                                        </span>
                                    </button>
                                );
                            })}
                            {matches.length === 0 && (
                                <p className="px-2.5 py-3 text-[15px] text-[#5D7180]">
                                    No country matches “{query}”.
                                </p>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
