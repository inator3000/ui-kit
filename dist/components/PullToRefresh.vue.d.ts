type __VLS_Props = {
    disabled?: boolean;
    scrollTarget?: HTMLElement | null;
    indicatorTop?: number | string;
    threshold?: number;
    maxDistance?: number;
    debug?: boolean;
    pullLabel?: string;
    releaseLabel?: string;
    refreshLabel?: string;
};
declare function __VLS_template(): {
    attrs: Partial<{}>;
    slots: {
        default?(_: {}): any;
    };
    refs: {
        root: HTMLDivElement;
    };
    rootEl: HTMLDivElement;
};
type __VLS_TemplateResult = ReturnType<typeof __VLS_template>;
declare const __VLS_component: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {} & {
    refresh: () => any;
}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{
    onRefresh?: (() => any) | undefined;
}>, {
    disabled: boolean;
    threshold: number;
    maxDistance: number;
    pullLabel: string;
    releaseLabel: string;
    refreshLabel: string;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {
    root: HTMLDivElement;
}, HTMLDivElement>;
declare const _default: __VLS_WithTemplateSlots<typeof __VLS_component, __VLS_TemplateResult["slots"]>;
export default _default;
type __VLS_WithTemplateSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
//# sourceMappingURL=PullToRefresh.vue.d.ts.map