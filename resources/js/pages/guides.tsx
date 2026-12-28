import { Head, Link } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import { show as guide } from '@/routes/guides';

export default function Guides({
    guides,
}: {
    guides: { slug: string; title: string; description: string }[];
}) {
    return (
        <>
            <Head title="Guides" />
            <section className="px-[clamp(16px,4vw,32px)] pt-10 pb-16">
                <div className="mx-auto max-w-[800px]">
                    <h1 className="m-0 font-serif text-[clamp(32px,5vw,46px)] leading-[1.1] font-extrabold tracking-[-0.04em] text-[#102A43]">
                        Guides for working abroad
                    </h1>
                    <p className="mt-3 mb-0 text-[18px] text-[#3E5466]">
                        Short and simple. Read one before you apply.
                    </p>
                    <ul className="mt-8 mb-0 flex list-none flex-col gap-4 p-0">
                        {guides.map(({ slug, title, description }) => (
                            <li key={slug}>
                                <Link
                                    href={guide(slug)}
                                    className="flex items-center gap-4 rounded-lg border border-[#DBE3E5] bg-white p-6 text-[#17334B] hover:border-[#379F9A]"
                                    data-testid={`link-guide-${slug}`}
                                >
                                    <span className="flex-1">
                                        <span className="block font-serif text-[22px] leading-tight font-bold text-[#102A43]">
                                            {title}
                                        </span>
                                        <span className="mt-1.5 block text-[17px]">
                                            {description}
                                        </span>
                                    </span>
                                    <ChevronRight
                                        size={24}
                                        className="shrink-0 text-[#379F9A]"
                                        aria-hidden="true"
                                    />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
        </>
    );
}
