type __VLS_Props = {
    loading?: boolean;
    error?: string | null;
    submitLabel?: string;
};
declare const _default: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {} & {
    submit: (payload: {
        username: string;
        password: string;
    }) => any;
}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSubmit?: ((payload: {
        username: string;
        password: string;
    }) => any) | undefined;
}>, {
    error: string | null;
    loading: boolean;
    submitLabel: string;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {}, HTMLFormElement>;
export default _default;
//# sourceMappingURL=SignInForm.vue.d.ts.map