import { X } from 'lucide-react';
import { useState } from 'react';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { PROFICIENCY_FORM_LABELS } from '@/data/job-attributes';
import type { JobLanguage, LanguageProficiency } from '@/types/job';

const rowClass =
    'flex min-h-12 items-center gap-3 rounded-md border border-[#DBE3E5] bg-[#F8FAFB] py-0 pr-1 pl-3.5';
const removeClass =
    'flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#C4373C] hover:bg-[#FCEDEC]';
const controlClass =
    'h-11! w-full min-w-0 border-[#DBE3E5] bg-white text-[15px] text-[#17334B] focus-visible:ring-2 focus-visible:ring-[#379F9A]/40';

/** The chosen languages as rows, with a language / level add row underneath. */
export function LanguageChipsField({
    value,
    onChange,
    options,
    proficiencies,
}: {
    value: JobLanguage[];
    onChange: (value: JobLanguage[]) => void;
    options: string[];
    proficiencies?: LanguageProficiency[];
}) {
    const [language, setLanguage] = useState('');
    const [proficiency, setProficiency] =
        useState<LanguageProficiency>('basic');
    const available = options.filter(
        (option) => !value.some((entry) => entry.language === option),
    );

    return (
        <div
            className="flex flex-col gap-2"
            role="group"
            aria-label="Required languages"
        >
            {value.map((entry) => (
                <div key={entry.language} className={rowClass}>
                    <b className="text-[15px] text-[#102A43]">
                        {entry.language}
                    </b>
                    <span className="flex-1 text-sm text-[#3E5466]">
                        {PROFICIENCY_FORM_LABELS[entry.proficiency]}
                    </span>
                    <button
                        type="button"
                        className={removeClass}
                        aria-label={`Remove ${entry.language}`}
                        onClick={() =>
                            onChange(
                                value.filter(
                                    (item) => item.language !== entry.language,
                                ),
                            )
                        }
                        data-testid={`button-remove-language-${entry.language}`}
                    >
                        <X className="size-4" aria-hidden="true" />
                    </button>
                </div>
            ))}
            {available.length > 0 && (
                <div
                    className="flex flex-wrap gap-2"
                    data-testid="language-add-row"
                >
                    <div className="min-w-0 flex-[1_1_180px]">
                        <Select value={language} onValueChange={setLanguage}>
                            <SelectTrigger
                                className={controlClass}
                                aria-label="Language"
                                data-testid="select-new-language"
                            >
                                <SelectValue placeholder="Choose a language" />
                            </SelectTrigger>
                            <SelectContent>
                                {available.map((option) => (
                                    <SelectItem
                                        value={option}
                                        key={option}
                                        data-testid={`language-option-${option}`}
                                    >
                                        {option}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="min-w-0 flex-[1_1_240px]">
                        <Select
                            value={proficiency}
                            onValueChange={(next) =>
                                setProficiency(next as LanguageProficiency)
                            }
                        >
                            <SelectTrigger
                                className={controlClass}
                                aria-label="Language proficiency"
                                data-testid="select-new-proficiency"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {Object.entries(PROFICIENCY_FORM_LABELS)
                                    .filter(
                                        ([key]) =>
                                            !proficiencies ||
                                            proficiencies.includes(
                                                key as LanguageProficiency,
                                            ),
                                    )
                                    .map(([key, label]) => (
                                        <SelectItem
                                            key={key}
                                            value={key}
                                            data-testid={`proficiency-option-${key}`}
                                        >
                                            {label}
                                        </SelectItem>
                                    ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <button
                        type="button"
                        disabled={!available.includes(language)}
                        onClick={() => {
                            onChange([...value, { language, proficiency }]);
                            setLanguage('');
                        }}
                        className="h-11 shrink-0 cursor-pointer rounded-md border border-[#DBE3E5] bg-white px-3.5 text-sm! text-[#3E5466] hover:border-[#379F9A] disabled:cursor-not-allowed disabled:opacity-60"
                        data-testid="button-add-language"
                    >
                        + Add language
                    </button>
                </div>
            )}
        </div>
    );
}
