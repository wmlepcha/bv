import { gsap } from '@marketing/animations/gsap/register-plugins';
import type { ScrollAnimationProps } from '@marketing/animations/types/animation-props';
import { resolveScrollVars } from '@marketing/utils/animation-helpers';

export interface PresetOptions extends ScrollAnimationProps {
    y?: number;
    x?: number;
    scale?: number;
    rotation?: number;
    from?: gsap.TweenVars;
    to?: gsap.TweenVars;
}

/** Tablets (768-1279px): shorter, earlier reveals so text is not still waiting when you reach it. */
const isTablet = (): boolean =>
    typeof window !== 'undefined' &&
    window.matchMedia('(min-width: 768px) and (max-width: 1279px)').matches;

function baseTween(
    target: gsap.TweenTarget,
    from: gsap.TweenVars,
    to: gsap.TweenVars,
    options: PresetOptions,
) {
    const tablet = isTablet();
    const { ease = 'power3.out' } = options;
    const duration = tablet ? Math.min(options.duration ?? 1, 0.55) : (options.duration ?? 1);
    const delay = tablet ? (options.delay ?? 0) * 0.4 : (options.delay ?? 0);
    const scrollTrigger = resolveScrollVars(
        tablet ? { ...options, start: options.start ?? 'top 95%' } : options,
    );

    return gsap.fromTo(target, from, {
        ...to,
        duration,
        delay,
        ease,
        scrollTrigger: {
            trigger: target as Element,
            ...scrollTrigger,
        },
    });
}

export const presets = {
    fadeIn(target: gsap.TweenTarget, options: PresetOptions = {}) {
        return baseTween(target, { opacity: 0 }, { opacity: 1 }, options);
    },

    fadeUp(target: gsap.TweenTarget, options: PresetOptions = {}) {
        const y = options.y ?? (isTablet() ? 32 : 60);

        return baseTween(
            target,
            { opacity: 0, y },
            { opacity: 1, y: 0 },
            options,
        );
    },

    scaleIn(target: gsap.TweenTarget, options: PresetOptions = {}) {
        const scale = options.scale ?? 0.85;

        return baseTween(
            target,
            { opacity: 0, scale },
            { opacity: 1, scale: 1 },
            options,
        );
    },

    rotateIn(target: gsap.TweenTarget, options: PresetOptions = {}) {
        const rotation = options.rotation ?? 12;

        return baseTween(
            target,
            { opacity: 0, rotation },
            { opacity: 1, rotation: 0 },
            options,
        );
    },

    staggerChildren(
        targets: gsap.TweenTarget,
        options: PresetOptions & { stagger?: number; trigger?: Element } = {},
    ) {
        const tablet = isTablet();
        const stagger = options.stagger ?? (tablet ? 0.07 : 0.12);
        const { ease = 'power3.out' } = options;
        const duration = tablet ? Math.min(options.duration ?? 0.8, 0.5) : (options.duration ?? 0.8);
        const delay = tablet ? (options.delay ?? 0) * 0.4 : (options.delay ?? 0);
        const scrollTrigger = resolveScrollVars(
            tablet ? { ...options, start: options.start ?? 'top 95%' } : options,
        );
        const trigger =
            options.trigger ??
            (targets instanceof Element
                ? targets
                : (targets as Element[])[0]?.parentElement);

        return gsap.fromTo(
            targets,
            { opacity: 0, y: options.y ?? 40 },
            {
                opacity: 1,
                y: 0,
                duration,
                delay,
                ease,
                stagger,
                scrollTrigger: {
                    trigger: trigger ?? undefined,
                    ...scrollTrigger,
                },
            },
        );
    },

    countUp(
        target: HTMLElement,
        endValue: number,
        options: PresetOptions & { suffix?: string; prefix?: string } = {},
    ) {
        const obj = { value: 0 };
        const { duration = 2, delay = 0, ease = 'power2.out', suffix = '', prefix = '' } = options;
        const scrollTrigger = resolveScrollVars(options);

        return gsap.to(obj, {
            value: endValue,
            duration,
            delay,
            ease,
            scrollTrigger: {
                trigger: target,
                ...scrollTrigger,
            },
            onUpdate: () => {
                target.textContent = `${prefix}${Math.round(obj.value)}${suffix}`;
            },
        });
    },

    parallax(
        target: gsap.TweenTarget,
        speed = 0.5,
        options: PresetOptions = {},
    ) {
        const yPercent = (speed - 1) * 100;
        const scrollTrigger = resolveScrollVars({
            ...options,
            scrub: options.scrub ?? true,
            start: options.start ?? 'top bottom',
            end: options.end ?? 'bottom top',
            once: false,
        });

        return gsap.to(target, {
            yPercent,
            ease: 'none',
            scrollTrigger: {
                trigger: target as Element,
                ...scrollTrigger,
            },
        });
    },
};
