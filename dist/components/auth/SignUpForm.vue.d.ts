type __VLS_Props = {
    loading?: boolean;
    error?: string | null;
    showInvite?: boolean;
    invitePlaceholder?: string;
    inviteHint?: string;
    initialInvite?: string;
    showEmail?: boolean;
    requireEmail?: boolean;
    minPasswordLength?: number;
    submitLabel?: string;
};
declare const _default: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {} & {
    submit: (payload: {
        invite: string;
        username: string;
        email: string;
        password: string;
    }) => any;
}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSubmit?: ((payload: {
        invite: string;
        username: string;
        email: string;
        password: string;
    }) => any) | undefined;
}>, {
    error: string | null;
    loading: boolean;
    submitLabel: string;
    showInvite: boolean;
    invitePlaceholder: string;
    inviteHint: string;
    initialInvite: string;
    showEmail: boolean;
    requireEmail: boolean;
    minPasswordLength: number;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {}, HTMLFormElement>;
export default _default;
//# sourceMappingURL=SignUpForm.vue.d.ts.map