export type InviteStatus = 'unused' | 'redeemed' | 'expired' | 'revoked';
export interface Invite {
    code: string;
    note: string;
    status: InviteStatus;
    created: string;
    expires: string | null;
    redeemed_at?: string | null;
    redeemed_as?: string | null;
}
type __VLS_Props = {
    invites: Invite[];
    baseUrl?: string;
    title?: string;
    subtitle?: string;
};
declare const _default: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {} & {
    revoke: (inv: Invite) => any;
    generate: () => any;
    "copy-code": (code: string) => any;
    "copy-link": (url: string) => any;
}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{
    onRevoke?: ((inv: Invite) => any) | undefined;
    onGenerate?: (() => any) | undefined;
    "onCopy-code"?: ((code: string) => any) | undefined;
    "onCopy-link"?: ((url: string) => any) | undefined;
}>, {
    title: string;
    subtitle: string;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {}, HTMLElement>;
export default _default;
//# sourceMappingURL=InviteList.vue.d.ts.map