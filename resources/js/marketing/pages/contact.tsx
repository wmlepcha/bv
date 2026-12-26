import { usePage } from '@inertiajs/react';
import { SeoHead } from '@shared/components/seo-head';

export default function Contact() {
    const { siteLayout } = usePage().props;
    const { contactEmail, contactPhone } = siteLayout.footer;
    return (
        <>
            <SeoHead title="Contact" description="Contact Bilingual Vitae by email or phone. Published office locations and social media links are listed below." canonical="/contact" />
            <main className="relative px-4 pt-[calc(var(--marketing-header-height,5.5rem)+3rem)] pb-16 sm:px-6">
                <div className="mx-auto max-w-7xl">
                    <h1 className="changa-one-regular text-4xl tracking-tight md:text-5xl">Contact</h1>
                    <div className="mt-8 space-y-4">
                        {contactEmail && <p><a className="text-primary underline" href={`mailto:${contactEmail}`}>{contactEmail}</a></p>}
                        {contactPhone && <p><a className="text-primary underline" href={`tel:${contactPhone.replace(/\s/g, '')}`}>{contactPhone}</a></p>}
                    </div>
                </div>
            </main>
        </>
    );
}
