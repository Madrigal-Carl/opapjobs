import { X } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

/**
 * The documents an applicant has to hand in for this posting.
 *
 * Deliberately free text rather than a fixed list: what an employer asks for
 * varies per vacancy ("COC", "PSNC", "NBI clearance"), and the applicant side
 * has no vocabulary of its own to validate against. The list is stored as a
 * plain array of names, which is why this is a simple list rather than the
 * shaped row editor the screening questions use.
 */
export function JobPostDocumentsField({
    value,
    onChange,
    error,
}: {
    value: string[];
    onChange: (value: string[]) => void;
    error?: string;
}) {
    const [draft, setDraft] = useState('');

    const add = () => {
        const name = draft.trim();

        // Ignored rather than rejected: an accidental empty entry or a repeat
        // is not worth a validation error, and silently dropping it keeps the
        // list in the shape the schema expects.
        if (name === '' || value.includes(name)) {
            setDraft('');

            return;
        }

        onChange([...value, name]);
        setDraft('');
    };

    return (
        <div className="flex min-w-0 flex-col gap-2">
            {value.length > 0 && (
                <ol
                    className="flex flex-col gap-2"
                    data-testid="list-required-documents"
                >
                    {value.map((document, index) => (
                        <li
                            key={document}
                            className="flex min-h-12 items-center gap-3 rounded-md border border-[#DBE3E5] bg-[#F8FAFB] py-0 pr-1 pl-3.5"
                        >
                            <span className="w-6 text-sm font-semibold text-[#5D7180]">
                                {index + 1}.
                            </span>
                            <span className="flex-1 text-[15px] text-[#17334B] wrap-anywhere">
                                {document}
                            </span>
                            <button
                                type="button"
                                className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#C4373C] hover:bg-[#FCEDEC]"
                                aria-label={`Remove ${document}`}
                                onClick={() =>
                                    onChange(
                                        value.filter(
                                            (item) => item !== document,
                                        ),
                                    )
                                }
                                data-testid={`button-remove-document-${document}`}
                            >
                                <X className="size-4" aria-hidden="true" />
                            </button>
                        </li>
                    ))}
                </ol>
            )}

            <div className="flex gap-2">
                <Input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key !== 'Enter') {
                            return;
                        }

                        // Keep the Enter key from submitting the whole posting.
                        event.preventDefault();
                        add();
                    }}
                    placeholder="e.g. COC, PSNC, NBI clearance"
                    aria-label="Add a required document"
                    className="h-11 min-w-0 flex-1 border-[#DBE3E5] px-3 text-[15px]!"
                    data-testid="input-add-document"
                />
                <Button
                    variant="secondary"
                    size="md"
                    className="shrink-0"
                    type="button"
                    onClick={add}
                    disabled={draft.trim() === ''}
                    data-testid="button-add-document"
                >
                    + Add document
                </Button>
            </div>

            <InputError
                message={error}
                role="alert"
                data-testid="error-required-documents"
            />
        </div>
    );
}
