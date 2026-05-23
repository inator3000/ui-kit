export interface Token {
    id: string;
    name: string;
    prefix: string;
    last4: string;
    created: string;
    last_used: string | null;
    status: 'active' | 'expired' | 'revoked';
}
type __VLS_Props = {
    tokens: Token[];
    title?: string;
    subtitle?: string;
    loading?: boolean;
};
declare const _default: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {} & {
    create: () => any;
    revoke: (token: Token) => any;
}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{
    onCreate?: (() => any) | undefined;
    onRevoke?: ((token: Token) => any) | undefined;
}>, {
    loading: boolean;
    title: string;
    subtitle: string;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {}, HTMLElement>;
export default _default;
//# sourceMappingURL=TokenList.vue.d.ts.map