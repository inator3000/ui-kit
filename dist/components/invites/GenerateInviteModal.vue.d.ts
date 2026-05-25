type __VLS_Props = {
    presetExpiries?: [string, string][];
    defaultExpiry?: string;
    loading?: boolean;
};
declare const _default: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {} & {
    submit: (payload: {
        note: string;
        expiresIn: string;
    }) => any;
    close: () => any;
}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSubmit?: ((payload: {
        note: string;
        expiresIn: string;
    }) => any) | undefined;
    onClose?: (() => any) | undefined;
}>, {
    loading: boolean;
    presetExpiries: [string, string][];
    defaultExpiry: string;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {}, any>;
export default _default;
//# sourceMappingURL=GenerateInviteModal.vue.d.ts.map