import { usePage } from '@inertiajs/react';
import { SeoHead } from '@shared/components/seo-head';

export default function Terms() {
    const { registrationTermsHtml } = usePage().props;
    return (
        <>
            <SeoHead title="Terms and Policy" description="Registration and subscription payment terms published by Bilingual Vitae." canonical="/terms" />
            <main className="relative px-4 pt-[calc(var(--marketing-header-height,5.5rem)+3rem)] pb-16 sm:px-6">
                <div className="mx-auto max-w-4xl">
                    <h1 className="changa-one-regular text-4xl tracking-tight md:text-5xl">Terms and Policy</h1>
                    <div className="mt-8 space-y-4 text-base leading-relaxed [&_p]:my-4 [&_a]:text-primary [&_a]:underline" dangerouslySetInnerHTML={{ __html: registrationTermsHtml }} />
                </div>
            </main>
        </>
    );
}
