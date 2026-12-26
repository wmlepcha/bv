import type { Page } from '@inertiajs/core';
import { toast } from 'sonner';

type Flash = { success?: string; error?: string };

/** Spread into router visit options so every action confirms itself. */
export const flashToast = {
    onSuccess: (page: Page) => {
        const flash = (page.props.flash ?? {}) as Flash;

        if (flash.error) {
            toast.error(flash.error);
        } else if (flash.success) {
            toast.success(flash.success);
        }
    },
    onError: (errors: Record<string, string>) => {
        toast.error(Object.values(errors)[0] ?? 'Something went wrong.');
    },
};
