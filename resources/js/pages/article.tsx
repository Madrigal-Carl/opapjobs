import { Head, Link } from '@inertiajs/react';
import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ARTICLES } from '@/data/articles';
import { contact } from '@/routes';
import { index as guidesIndex } from '@/routes/guides';

/** Pages people agree to when they sign up, so they carry a version date. */
const DATED = ['privacy', 'terms'];
const NOT_GUIDES = [...DATED, 'accessibility'];

/** One guide or legal page. */
export default function Article({
    slug,
    title,
    description,
    version,
}: {
    slug: string;
    title: string;
    description: string;
    /** `YYYY-MM-DD` */
    version: string;
}) {
    return (
        <>
            <Head title={title} />
            <section className="px-[clamp(16px,4vw,32px)] pt-8 pb-16">
                <article className="mx-auto max-w-[800px] rounded-lg border border-[#DBE3E5] bg-white p-[clamp(20px,5vw,56px)] text-[18px] leading-relaxed text-[#17334B]">
                    {!NOT_GUIDES.includes(slug) && (
                        <Link
                            href={guidesIndex()}
                            className="mb-4 inline-flex min-h-11 items-center gap-1 text-base font-bold text-[#1F6F66]"
                        >
                            <ChevronLeft size={18} aria-hidden="true" /> All
                            guides
                        </Link>
                    )}
                    <h1 className="m-0 font-serif text-[clamp(32px,5vw,46px)] leading-[1.1] font-extrabold tracking-[-0.04em] text-[#102A43]">
                        {title}
                    </h1>
                    <p className="mt-4 mb-0 text-[#3E5466]">{description}</p>
                    {DATED.includes(slug) && (
                        <p className="mt-2 mb-0 text-base text-[#5D7180]">
                            Last updated{' '}
                            {new Date(version).toLocaleDateString('en-US', {
                                dateStyle: 'long',
                                timeZone: 'UTC',
                            })}
                        </p>
                    )}

                    {(ARTICLES[slug] ?? []).map(
                        ({ heading, paragraphs = [], list = [] }) => (
                            <section key={heading} className="mt-9">
                                <h2 className="m-0 font-serif text-[24px] leading-tight font-bold text-[#102A43]">
                                    {heading}
                                </h2>
                                {paragraphs.map((paragraph) => (
                                    <p key={paragraph} className="mt-3 mb-0">
                                        {paragraph}
                                    </p>
                                ))}
                                {list.length > 0 && (
                                    <ul className="mt-3 mb-0 flex list-disc flex-col gap-2 pl-6 marker:text-[#379F9A]">
                                        {list.map((item) => (
                                            <li key={item}>{item}</li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        ),
                    )}

                    <div className="mt-10 border-t border-[#E7ECEC] pt-7">
                        <p className="mt-0 mb-4 font-bold text-[#102A43]">
                            Still have a question?
                        </p>
                        <Button asChild size="lg">
                            <Link href={contact()}>Contact us</Link>
                        </Button>
                    </div>
                </article>
            </section>
        </>
    );
}
