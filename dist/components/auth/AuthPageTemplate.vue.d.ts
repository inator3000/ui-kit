import { AuthBackdropVariant } from './AuthBackdrop.vue';
type __VLS_Props = {
    logoName: string;
    logoSize?: number;
    logoColor?: string;
    mode?: 'login' | 'register';
    eyebrow?: string;
    headline?: string;
    tagline?: string;
    versionDisplay?: 'full' | 'semver-count';
    backdrop?: AuthBackdropVariant;
};
declare function __VLS_template(): {
    attrs: Partial<{}>;
    slots: {
        background?(_: {}): any;
        brand?(_: {}): any;
        default?(_: {}): any;
        footer?(_: {}): any;
    };
    refs: {};
    rootEl: HTMLDivElement;
};
type __VLS_TemplateResult = ReturnType<typeof __VLS_template>;
declare const __VLS_component: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    mode: "login" | "register";
    versionDisplay: "full" | "semver-count";
    eyebrow: string;
    headline: string;
    tagline: string;
    logoSize: number;
    logoColor: string;
    backdrop: AuthBackdropVariant;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {}, HTMLDivElement>;
declare const _default: __VLS_WithTemplateSlots<typeof __VLS_component, __VLS_TemplateResult["slots"]>;
export default _default;
type __VLS_WithTemplateSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
//# sourceMappingURL=AuthPageTemplate.vue.d.ts.map