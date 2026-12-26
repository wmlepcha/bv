import { usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import type { HomePageProps } from '@marketing/types/home-page';

type ModelContext = {
    registerTool: (tool: {
        name: string;
        description: string;
        inputSchema: Record<string, unknown>;
        annotations: { readOnlyHint: boolean };
        execute: (input: { section?: string }) => Promise<unknown>;
    }) => void;
    unregisterTool?: (name: string) => void;
};

export function usePublicSiteTool(home: HomePageProps) {
    const { siteLayout, seo, appUrl } = usePage().props;

    useEffect(() => {
        const context = (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
        if (!context || typeof context.registerTool !== 'function') {
            return;
        }

        const sections = {
            overview: { name: seo.siteName, headline: home.hero.headline, description: home.hero.subtitle },
            programs: home.programs.cards.map(({ title, description, href }) => ({ title, description, href })),
            contact: siteLayout.footer,
            pages: ['/', '/about', '/services', '/success-stories', '/contact', '/terms'].map((path) => `${appUrl}${path}`),
        };
        let registered = false;
        try {
            context.registerTool({
                name: 'read_public_site',
                description: 'Read Bilingual Vitae public homepage information, program summaries, published contact details, or key page links. Does not submit forms, access accounts, or make payments.',
                inputSchema: {
                    type: 'object',
                    properties: { section: { type: 'string', enum: ['overview', 'programs', 'contact', 'pages'] } },
                    required: ['section'],
                    additionalProperties: false,
                },
                annotations: { readOnlyHint: true },
                execute: async (input) => {
                    const section = input?.section;
                    if (!section || !Object.hasOwn(sections, section)) {
                        return { content: [{ type: 'text', text: 'Choose overview, programs, contact, or pages.' }], isError: true };
                    }
                    return { content: [{ type: 'text', text: JSON.stringify(sections[section as keyof typeof sections]) }] };
                },
            });
            registered = true;
        } catch {
            // Experimental browser support must never affect the normal site.
        }
        return () => {
            if (registered) {
                try { context.unregisterTool?.('read_public_site'); } catch { /* Optional browser API. */ }
            }
        };
    }, [home, siteLayout, seo.siteName, appUrl]);
}
