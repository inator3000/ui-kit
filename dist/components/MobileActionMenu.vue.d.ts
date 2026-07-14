type MobileActionOption = {
    key: string | number;
    label?: unknown;
    icon?: () => unknown;
    disabled?: boolean;
    [key: string]: unknown;
};
type __VLS_Props = {
    options: MobileActionOption[];
    ariaLabel?: string;
    disabled?: boolean;
};
declare const _default: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {
    select: (key: string | number) => any;
}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSelect?: ((key: string | number) => any) | undefined;
}>, {
    disabled: boolean;
    ariaLabel: string;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {}, any>;
export default _default;
//# sourceMappingURL=MobileActionMenu.vue.d.ts.map