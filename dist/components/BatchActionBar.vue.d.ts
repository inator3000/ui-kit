declare const _default: <T extends Record<string, any>>(__VLS_props: NonNullable<Awaited<typeof __VLS_setup>>["props"], __VLS_ctx?: __VLS_PrettifyLocal<Pick<NonNullable<Awaited<typeof __VLS_setup>>, "attrs" | "emit" | "slots">>, __VLS_expose?: NonNullable<Awaited<typeof __VLS_setup>>["expose"], __VLS_setup?: Promise<{
    props: __VLS_PrettifyLocal<Pick<Partial<{}> & Omit<{
        readonly "onShow-log"?: (() => any) | undefined;
        readonly "onUpdate:selected"?: ((value: (string | number)[]) => any) | undefined;
    } & import('vue').VNodeProps & import('vue').AllowedComponentProps & import('vue').ComponentCustomProps, never>, "onShow-log" | "onUpdate:selected"> & {
        /** Currently selected row keys (usually IDs). v-model:selected. */
        selected: (number | string)[];
        /** Whole list — used for Select All and to map ids → logins for Copy Logins. */
        items: T[];
        /** Field on item that holds the unique key, default 'id'. */
        keyField?: keyof T & string;
        /** Field on item that holds the user-visible login/name, default 'login'. */
        loginField?: keyof T & string;
        /** Optional batch results array (per-row {account_id, login, type: 'success'|'fail'}). */
        results?: {
            account_id?: number | string;
            login?: string;
            type?: string;
            [k: string]: any;
        }[];
        /** Disable all built-in buttons (e.g. while a batch is running). */
        busy?: boolean;
    } & Partial<{}>> & import('vue').PublicProps;
    expose(exposed: import('vue').ShallowUnwrapRef<{}>): void;
    attrs: any;
    slots: {
        default?(_: {
            selected: (string | number)[];
            busy: boolean;
        }): any;
    };
    emit: {
        (e: "update:selected", value: (number | string)[]): void;
        (e: "show-log"): void;
    };
}>) => import('vue').VNode & {
    __ctx?: Awaited<typeof __VLS_setup>;
};
export default _default;
type __VLS_PrettifyLocal<T> = {
    [K in keyof T]: T[K];
} & {};
//# sourceMappingURL=BatchActionBar.vue.d.ts.map