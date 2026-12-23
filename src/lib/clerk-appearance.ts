import type { ComponentProps } from "react";
import type { ClerkProvider } from "@clerk/nextjs";

type ClerkAppearance = NonNullable<ComponentProps<typeof ClerkProvider>["appearance"]>;

/**
 * Custom Clerk appearance aligned with Wayfound's warm editorial design tokens
 * in `src/app/globals.css` (supports live light & `data-theme="dark"` switching).
 *
 * We intentionally avoid `@clerk/ui/themes`'s `shadcn` theme because this project
 * defines `--muted` as a text color rather than a surface token, which caused
 * Clerk's footer/inputs/buttons to render transparently.
 */
export const wayfoundClerkAppearance: ClerkAppearance = {
  options: {
    socialButtonsPlacement: "top",
    socialButtonsVariant: "blockButton",
    animations: true,
    shimmer: false,
  },
  variables: {
    colorPrimary: "var(--clerk-primary)",
    colorPrimaryForeground: "var(--clerk-primary-fg)",
    colorBackground: "var(--clerk-bg)",
    colorForeground: "var(--clerk-fg)",
    colorMuted: "var(--clerk-muted)",
    colorMutedForeground: "var(--clerk-muted-fg)",
    colorNeutral: "var(--clerk-fg)",
    colorInput: "var(--clerk-input)",
    colorInputForeground: "var(--clerk-fg)",
    colorBorder: "var(--clerk-border)",
    colorDanger: "var(--clerk-danger)",
    colorRing: "var(--clerk-ring)",
    colorModalBackdrop: "rgba(20, 18, 16, 0.56)",
    fontFamily: '"Manrope", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontFamilyButtons: '"Manrope", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontSize: "0.9375rem",
    borderRadius: "0.75rem",
    spacing: "1rem",
  },
  elements: {
    modalBackdrop: "wf-clerk-backdrop",
    modalContent: "wf-clerk-modal",
    modalCloseButton: "wf-clerk-close",
    cardBox: "wf-clerk-card-box",
    card: "wf-clerk-card",
    header: "wf-clerk-header",
    headerTitle: "wf-clerk-title",
    headerSubtitle: "wf-clerk-subtitle",
    socialButtonsBlockButton: "wf-clerk-social-btn",
    socialButtonsBlockButtonText: "wf-clerk-social-btn-text",
    dividerLine: "wf-clerk-divider-line",
    dividerText: "wf-clerk-divider-text",
    formFieldLabel: "wf-clerk-label",
    formFieldInput: "wf-clerk-input",
    formFieldInputShowPasswordButton: "wf-clerk-password-toggle",
    formButtonPrimary: "wf-clerk-primary-btn",
    footer: "wf-clerk-footer",
    footerAction: "wf-clerk-footer-action",
    footerActionText: "wf-clerk-footer-text",
    footerActionLink: "wf-clerk-footer-link",
    identityPreview: "wf-clerk-identity-preview",
    identityPreviewEditButton: "wf-clerk-footer-link",
    otpCodeFieldInput: "wf-clerk-input",
    alert: "wf-clerk-alert",
    userButtonAvatarBox: "wf-clerk-avatar-box",
    userButtonTrigger: "wf-clerk-user-trigger",
    userButtonPopoverCard: "wf-clerk-popover",
    userButtonPopoverActionButton: "wf-clerk-popover-action",
    userButtonPopoverFooter: "wf-clerk-footer",
  },
};
