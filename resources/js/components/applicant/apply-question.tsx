import { ChevronDown } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import { ApplyError } from '@/components/applicant/apply-field';
import { YES_NO_OPTIONS } from '@/data/application-questions';
import type { ApplicationAnswer } from '@/types/application-draft';
import type { JobQuestion } from '@/types/job';

const controlClass =
    'box-border w-full rounded-lg border bg-white text-base! text-[#17334B] outline-none! placeholder:text-[#5D7180] focus:border-[#379F9A] focus:ring-2 focus:ring-[#379F9A]/25';

export function ApplyQuestion({
    question,
    number,
    total,
    answer,
    invalid = false,
    onAnswer,
}: {
    question: JobQuestion;
    number: number;
    total?: number;
    answer?: ApplicationAnswer;
    invalid?: boolean;
    onAnswer: (questionId: string, value: ApplicationAnswer) => void;
}) {
    const value = typeof answer === 'string' ? answer : '';
    const id = `question-${question.id}`;
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useLayoutEffect(() => {
        const textarea = textareaRef.current;

        if (!textarea) {
            return;
        }

        const resize = () => {
            textarea.style.height = 'auto';
            textarea.style.height = `${textarea.scrollHeight}px`;
        };

        resize();
        let width = textarea.clientWidth;
        let frame = 0;
        const observer = new ResizeObserver(() => {
            if (textarea.clientWidth !== width) {
                width = textarea.clientWidth;
                cancelAnimationFrame(frame);
                frame = requestAnimationFrame(resize);
            }
        });

        observer.observe(textarea);

        return () => {
            observer.disconnect();
            cancelAnimationFrame(frame);
        };
    }, [value]);

    const errorId = invalid ? `${id}-error` : undefined;
    const border = invalid ? 'border-2 border-[#C4373C]' : 'border-[#C9D3D6]';
    const meta = (
        <span className="flex items-center gap-2.5 text-sm text-[#5D7180]">
            <b className="text-[#183B56]">
                {number} of {total ?? number}
            </b>
            {question.required ? (
                <span className="rounded-full bg-[#FDF5E3] px-2.5 py-[3px] font-bold text-[#A86A0C]">
                    Required
                </span>
            ) : (
                'Optional'
            )}
        </span>
    );
    const labelClass = 'text-lg leading-[1.4] font-bold text-[#102A43]';
    const error = invalid && (
        <ApplyError id={errorId}>Answer to continue.</ApplyError>
    );

    if (question.type === 'yesno') {
        return (
            <fieldset
                id={id}
                className="m-0 flex min-w-0 flex-col gap-2.5 border-0 p-0"
                aria-invalid={invalid || undefined}
                aria-describedby={errorId}
                data-testid={`question-block-${question.id}`}
            >
                <legend className="float-left flex w-full flex-col gap-2.5 p-0">
                    {meta}
                    <span className={labelClass}>{question.label}</span>
                </legend>
                <div className="grid max-w-[400px] grid-cols-2 gap-3">
                    {YES_NO_OPTIONS.map((option) => (
                        <label
                            key={option}
                            className={`box-border flex h-14 cursor-pointer items-center gap-3 rounded-lg px-4 text-[17px] font-bold text-[#102A43] ${value === option ? 'border-2 border-[#379F9A] bg-[#F3F7F5]' : invalid ? 'border-2 border-[#C4373C] bg-white' : 'border border-[#C9D3D6] bg-white hover:border-[#9FC9C5]'}`}
                        >
                            <input
                                type="radio"
                                name={id}
                                value={option}
                                checked={value === option}
                                aria-invalid={invalid || undefined}
                                aria-describedby={errorId}
                                onChange={() => onAnswer(question.id, option)}
                                className="m-0 size-[22px] shrink-0 accent-[#1F6F66]"
                                data-testid={`button-answer-${question.id}-${option.toLowerCase()}`}
                            />
                            {option}
                        </label>
                    ))}
                </div>
                {error}
            </fieldset>
        );
    }

    return (
        <div
            id={`${id}-block`}
            className="flex flex-col gap-2.5"
            data-testid={`question-block-${question.id}`}
        >
            <p className="m-0">{meta}</p>
            <label className={labelClass} htmlFor={id}>
                {question.label}
            </label>
            {question.type === 'selection' ? (
                <div className="relative max-w-[400px]">
                    <select
                        id={id}
                        value={value}
                        aria-required={question.required || undefined}
                        aria-invalid={invalid || undefined}
                        aria-describedby={errorId}
                        onChange={(event) =>
                            onAnswer(question.id, event.target.value)
                        }
                        className={`${controlClass} ${border} h-[52px] appearance-none truncate pr-12 pl-4 ${value ? '' : 'text-[#5D7180]!'}`}
                        data-testid={`select-answer-${question.id}`}
                    >
                        <option value="">Choose one</option>
                        {(question.options ?? []).map((option) => (
                            <option key={option} value={option}>
                                {option}
                            </option>
                        ))}
                    </select>
                    <ChevronDown
                        size={20}
                        strokeWidth={2.2}
                        aria-hidden="true"
                        className="pointer-events-none absolute top-4 right-4 text-[#5D7180]"
                    />
                </div>
            ) : question.type === 'short' || question.type === 'number' ? (
                <input
                    id={id}
                    type={question.type === 'number' ? 'number' : 'text'}
                    step={question.type === 'number' ? 'any' : undefined}
                    inputMode={
                        question.type === 'number' ? 'decimal' : undefined
                    }
                    className={`${controlClass} ${border} h-[52px] max-w-60 truncate px-4`}
                    value={value}
                    aria-required={question.required || undefined}
                    aria-invalid={invalid || undefined}
                    aria-describedby={errorId}
                    placeholder={
                        question.type === 'number' ? 'e.g. 5' : 'Your answer'
                    }
                    onChange={(event) =>
                        onAnswer(question.id, event.target.value)
                    }
                    data-testid={`input-answer-${question.id}`}
                />
            ) : (
                <>
                    <textarea
                        ref={textareaRef}
                        id={id}
                        className={`${controlClass} ${border} min-h-[140px] resize-y px-4 py-3.5 leading-[1.6]`}
                        rows={4}
                        value={value}
                        aria-required={question.required || undefined}
                        aria-invalid={invalid || undefined}
                        aria-describedby={[errorId, `${id}-count`]
                            .filter(Boolean)
                            .join(' ')}
                        placeholder="Your answer"
                        onChange={(event) =>
                            onAnswer(question.id, event.target.value)
                        }
                        data-testid={`input-answer-${question.id}`}
                    />
                    <div className="flex justify-between gap-3 text-sm">
                        {error}
                        <span
                            id={`${id}-count`}
                            className="ml-auto text-[#5D7180]"
                        >
                            {value.length.toLocaleString()} characters
                        </span>
                    </div>
                </>
            )}
            {question.type !== 'paragraph' && error}
        </div>
    );
}
