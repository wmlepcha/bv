import { usePage } from '@inertiajs/react';
import { ScrollProgressIndicator } from '@marketing/components/animations/progress';
import { CraftingSection } from '@marketing/components/crafting-section';
import { HeroSection } from '@marketing/components/hero-section';
import { LearnMoreInquiryModal } from '@marketing/components/learn-more-inquiry-modal';
import { ProgramsSection } from '@marketing/components/programs-section';
import { RecruitersSection } from '@marketing/components/recruiters-section';
import { ServicesSection } from '@marketing/components/services-section';
import { useInquiryModal } from '@marketing/hooks/use-inquiry-modal';
import { usePublicSiteTool } from '@marketing/hooks/use-public-site-tool';
import type { HomePageProps } from '@marketing/types/home-page';
import { SeoHead } from '@shared/components/seo-head';

export default function Home() {
    const { open, initialRole, openModal, onOpenChange } = useInquiryModal();
    const { homePage, homeJsonLd, homeDescription } = usePage<{
        homePage: HomePageProps;
        homeJsonLd: Record<string, unknown>;
        homeDescription: string;
    }>().props;
    usePublicSiteTool(homePage);

    return (
        <>
            <SeoHead
                title={homePage.seo.title}
                description={homeDescription}
                canonical="/"
                jsonLd={homeJsonLd}
            />
            <ScrollProgressIndicator />
            <main>
                <HeroSection hero={homePage.hero} />
                <CraftingSection crafting={homePage.crafting} onRegisterNow={() => openModal()} />
                <RecruitersSection recruiters={homePage.recruiters} onRegisterNow={() => openModal()} />
                <ServicesSection services={homePage.services} />
                <ProgramsSection programs={homePage.programs} />
            </main>
            <LearnMoreInquiryModal open={open} onOpenChange={onOpenChange} initialRole={initialRole} />
        </>
    );
}
