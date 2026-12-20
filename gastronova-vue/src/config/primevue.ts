import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/**
 * Application-wide PrimeVue theme.
 *
 * PrimeVue components are used directly throughout the app. Branding, radius,
 * spacing, surfaces and data-display styling are configured here instead of
 * being re-implemented in wrapper components.
 */
export const GastroNovaPreset = definePreset(Aura, {
    primitive: {
        borderRadius: {
            none: '0',
            xs: '4px',
            sm: '7px',
            md: '10px',
            lg: '14px',
            xl: '18px',
        },
    },
    semantic: {
        // Warm metallic gold / amber palette inspired by the GastroNova mark
        primary: {
            50: '#fffbeb',
            100: '#fef3c7',
            200: '#fde68a',
            300: '#fcd34d',
            400: '#fbbf24',
            500: '#f59e0b',
            600: '#d97706',
            700: '#b45309',
            800: '#92400e',
            900: '#78350f',
            950: '#451a03',
        },
        focusRing: {
            width: '2px',
            style: 'solid',
            color: '{primary.color}',
            offset: '2px',
        },
        colorScheme: {
            light: {
                surface: {
                    0: '#ffffff',    // Pure white (cards / active surfaces)
                    50: '#fbfaf8',   // App background (warm ivory)
                    100: '#f3f1ed',  // Hover / subtle fill (warm alabaster)
                    200: '#e5e1d8',  // Hairline borders / dividers (warm sand)
                    300: '#d1cbc0',  // Stronger borders / disabled outlines
                    400: '#a8a093',  // Muted icons / placeholders
                    500: '#7c7467',  // Secondary / muted text
                    600: '#5c554a',  // Body secondary text
                    700: '#423d35',  // Strong labels
                    800: '#2b2722',  // Dark charcoal accents
                    900: '#1a1714',  // Primary dark text
                    950: '#110f0d',  // Deepest ink
                },
                primary: {
                    color: '{primary.600}',
                    contrastColor: '#ffffff',
                    hoverColor: '{primary.700}',
                    activeColor: '{primary.800}',
                },
                text: {
                    color: '#18181b',
                    hoverColor: '#09090b',
                    mutedColor: '#71717a',
                    hoverMutedColor: '#52525b',
                },
                content: {
                    background: '#ffffff',
                    hoverBackground: '#fafaf9',
                    borderColor: '#e4e4e7',
                    color: '#18181b',
                    hoverColor: '#09090b',
                },
                formField: {
                    background: '#ffffff',
                    disabledBackground: '#fafaf9',
                    filledBackground: '#fafaf9',
                    filledHoverBackground: '#f4f4f5',
                    filledFocusBackground: '#f4f4f5',
                    borderColor: '#d4d4d8',
                    hoverBorderColor: '#a1a1aa',
                    focusBorderColor: '{primary.color}',
                    color: '#18181b',
                    disabledColor: '#a1a1aa',
                    placeholderColor: '#a1a1aa',
                    floatLabelColor: '#71717a',
                    floatLabelFocusColor: '{primary.color}',
                    iconColor: '#71717a',
                },
            },
            dark: {
                surface: {
                    0: '#ffffff',
                    50: '#fafaf9',
                    100: '#f4f4f5',
                    200: '#e4e4e7',
                    300: '#d4d4d8',
                    400: '#a1a1aa',
                    500: '#71717a',
                    600: '#52525b',
                    700: '#3f3f46',
                    800: '#27272a',
                    900: '#18181b',
                    950: '#09090b',
                },
                primary: {
                    color: '{primary.400}',
                    contrastColor: '#1c1303',
                    hoverColor: '{primary.300}',
                    activeColor: '{primary.200}',
                },
                text: {
                    color: '#f4f4f5',
                    hoverColor: '#ffffff',
                    mutedColor: '#a1a1aa',
                    hoverMutedColor: '#d4d4d8',
                },
                content: {
                    background: '#121316',
                    hoverBackground: '#181a1f',
                    borderColor: '#272a30',
                    color: '#f4f4f5',
                    hoverColor: '#ffffff',
                },
                formField: {
                    background: '#181a1f',
                    disabledBackground: '#111215',
                    filledBackground: '#181a1f',
                    filledHoverBackground: '#1f2229',
                    filledFocusBackground: '#1f2229',
                    borderColor: '#2d3139',
                    hoverBorderColor: '#3f444f',
                    focusBorderColor: '{primary.color}',
                    color: '#f4f4f5',
                    disabledColor: '#71717a',
                    placeholderColor: '#71717a',
                    iconColor: '#a1a1aa',
                },
            },
        },
    },
    components: {
        button: {
            root: {
                borderRadius: '{borderRadius.sm}',
                paddingX: '1rem',
                paddingY: '0.625rem',
                gap: '0.5rem',
                transitionDuration: '0.18s',
                label: {
                    fontWeight: '600',
                },
            },
        },
        sidebar: {
            layout: {
                background: 'light-dark(var(--p-surface-100), var(--p-surface-900))',
            },
            menuButton: {
                fontWeight: '600',
                activeBackground: 'light-dark(var(--p-surface-200), var(--p-surface-800))',
                focusBackground: 'light-dark(var(--p-surface-200), var(--p-surface-800))',
            },
        },
        card: {
            root: {
                borderRadius: '{borderRadius.md}',
                shadow: 'none',
            },
            title: {
                fontSize: '1rem',
                fontWeight: '650',
            },
        },
        inputtext: {
            root: {
                borderRadius: '{borderRadius.sm}',
                paddingX: '0.875rem',
                paddingY: '0.625rem',
            },
        },
        tag: {
            root: {
                borderRadius: '999px',
                padding: '0.22rem 0.58rem',
                fontSize: '0.72rem',
                fontWeight: '650',
            },
        },
    },
});

export const primevueOptions = {
    ripple: true,
    inputVariant: 'outlined',
    theme: {
        preset: GastroNovaPreset,
        options: {
            darkModeSelector: '.app-dark',
            cssLayer: {
                // name: 'primevue',
                // order: 'primevue, base, components, utilities',
            },
        },
    },
} as const;
