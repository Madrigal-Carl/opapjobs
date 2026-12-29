import { router, useForm, usePage } from '@inertiajs/react';
import { Megaphone, Trash2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { DetailCard } from '@/components/dashboard/detail-card';
import {
    ModalField,
    modalInputClasses,
    modalTextareaClasses,
} from '@/components/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { destroy, update } from '@/routes/dashboard/system/notice';

const manilaTime = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
});

/** Warn everyone before planned work. The notice goes away by itself. */
export function SiteNoticeCard() {
    const notice = usePage().props.siteNotice;
    const form = useForm({ message: '', until: '' });

    function submit(event: FormEvent) {
        event.preventDefault();
        form.put(update().url, {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    }

    return (
        <DetailCard
            title="Site notice"
            subtitle="Shown on every page, for example before planned work."
        >
            <div className="flex flex-col gap-5 p-5">
                {notice && (
                    <div
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5C98A] bg-[#FDF3DC] px-4 py-3 text-[#4A3200]"
                        data-testid="current-notice"
                    >
                        <div className="min-w-0 flex-1 basis-60">
                            <p className="m-0 text-base break-words">
                                {notice.message}
                            </p>
                            <p className="m-0 text-[15px]">
                                Showing until{' '}
                                {manilaTime.format(new Date(notice.until))}.
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="secondary"
                            size="md"
                            onClick={() =>
                                router.delete(destroy().url, {
                                    preserveScroll: true,
                                })
                            }
                            data-testid="button-remove-notice"
                        >
                            <Trash2 aria-hidden="true" />
                            Remove
                        </Button>
                    </div>
                )}
                <form
                    onSubmit={submit}
                    noValidate
                    className="flex flex-col gap-4"
                >
                    <ModalField
                        label={notice ? 'New notice' : 'Notice'}
                        htmlFor="notice-message"
                        error={form.errors.message}
                    >
                        <Textarea
                            id="notice-message"
                            maxLength={200}
                            placeholder="e.g. The site will be offline tonight from 11 PM to 12 AM."
                            value={form.data.message}
                            onChange={(event) =>
                                form.setData('message', event.target.value)
                            }
                            aria-invalid={Boolean(form.errors.message)}
                            className={modalTextareaClasses}
                            data-testid="input-notice-message"
                        />
                    </ModalField>
                    <ModalField
                        label="Show until (Manila time)"
                        htmlFor="notice-until"
                        error={form.errors.until}
                    >
                        <Input
                            id="notice-until"
                            type="datetime-local"
                            value={form.data.until}
                            onChange={(event) =>
                                form.setData('until', event.target.value)
                            }
                            aria-invalid={Boolean(form.errors.until)}
                            className={`${modalInputClasses} sm:max-w-xs`}
                            data-testid="input-notice-until"
                        />
                    </ModalField>
                    <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        loading={form.processing}
                        className="self-start"
                        data-testid="button-show-notice"
                    >
                        {!form.processing && <Megaphone aria-hidden="true" />}
                        Show notice
                    </Button>
                </form>
            </div>
        </DetailCard>
    );
}
