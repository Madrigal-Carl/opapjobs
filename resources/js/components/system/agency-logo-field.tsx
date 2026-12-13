import { Upload } from 'lucide-react';
import { useEffect, useState } from 'react';

type AgencyLogoFieldProps = {
    /** The agency's current logo, shown until a new file is picked. */
    currentUrl?: string | null;
    /** Shown on the navy tile when there is no logo at all. */
    initials: string;
    file: File | null;
    onChange: (file: File | null) => void;
    error?: string;
};

/** A temporary browser link for a picked file, released when it changes. */
export function useFilePreview(file: File | null): string | null {
    const [preview, setPreview] = useState<string | null>(null);

    useEffect(() => {
        if (!file) {
            setPreview(null);

            return;
        }

        const url = URL.createObjectURL(file);
        setPreview(url);

        return () => URL.revokeObjectURL(url);
    }, [file]);

    return preview;
}

/** Pick a logo for an agency: a preview tile, the size rules and a file button. */
export function AgencyLogoField({
    currentUrl = null,
    initials,
    file,
    onChange,
    error,
}: AgencyLogoFieldProps) {
    const preview = useFilePreview(file);
    // Checked here so an oversized photo gets a message instead of the server's "too large" page.
    const [pickError, setPickError] = useState<string | undefined>();
    const shownError = pickError ?? error;

    function pick(selected: File | undefined) {
        if (!selected) {
            return;
        }

        if (!/^image\/(png|jpeg|webp)$/.test(selected.type)) {
            setPickError('Choose a PNG, JPG or WebP image.');

            return;
        }

        if (selected.size > 2 * 1024 * 1024) {
            setPickError('Choose an image no larger than 2 MB.');

            return;
        }

        setPickError(undefined);
        onChange(selected);
    }

    const shown = preview ?? currentUrl;

    return (
        <div className="flex flex-col gap-2">
            <span className="text-base font-semibold text-[#17334B]">
                Logo{' '}
                <span className="text-[13px] font-medium text-[#5D7180]">
                    (optional)
                </span>
            </span>
            <div className="flex flex-wrap items-center gap-4 rounded-[10px] border-2 border-dashed border-[#C9D3D8] bg-[#F9FBFB] p-4">
                {shown ? (
                    <img
                        src={shown}
                        alt="Logo preview"
                        className="size-[88px] rounded-xl border border-[#DBE3E5] bg-white object-contain p-1"
                    />
                ) : (
                    <span
                        aria-hidden="true"
                        className="flex size-[88px] shrink-0 items-center justify-center rounded-xl bg-[#183B56] font-serif text-[28px] font-extrabold text-[#F3B344]"
                    >
                        {initials}
                    </span>
                )}
                <span className="min-w-0 flex-[1_1_220px]">
                    <b className="block text-base text-[#102A43]">
                        {file ? file.name : 'Choose a logo'}
                    </b>
                    <span className="text-sm text-[#5D7180]">
                        Square PNG, JPG or WebP, at least 256 px, up to 2 MB.
                        {!shown && (
                            <>
                                <br />
                                Until then, the OPAP mark shows.
                            </>
                        )}
                    </span>
                </span>
                <label className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-lg border border-[#C9D3D8] bg-white px-4 text-base font-semibold text-[#102A43] focus-within:outline-3 focus-within:outline-[#A9DDD8] hover:border-[#379F9A]">
                    <Upload
                        className="size-[18px]"
                        strokeWidth={1.8}
                        aria-hidden="true"
                    />
                    Choose file
                    <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(event) => {
                            pick(event.target.files?.[0]);
                            event.target.value = '';
                        }}
                        data-testid="input-agency-logo"
                    />
                </label>
            </div>
            {shownError && (
                <p role="alert" className="text-sm font-medium text-[#C4373C]">
                    {shownError}
                </p>
            )}
        </div>
    );
}
