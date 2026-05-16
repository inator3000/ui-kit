import { SelectGroupOption, SelectOption } from 'naive-ui';
declare const _default: <T extends Record<string, any>>(__VLS_props: NonNullable<Awaited<typeof __VLS_setup>>["props"], __VLS_ctx?: __VLS_PrettifyLocal<Pick<NonNullable<Awaited<typeof __VLS_setup>>, "attrs" | "emit" | "slots">>, __VLS_expose?: NonNullable<Awaited<typeof __VLS_setup>>["expose"], __VLS_setup?: Promise<{
    props: __VLS_PrettifyLocal<Pick<Partial<{}> & Omit<{
        readonly onCancel?: (() => any) | undefined;
        readonly "onShow-log"?: (() => any) | undefined;
        readonly "onUpdate:selected"?: ((v: (string | number)[]) => any) | undefined;
        readonly "onUpdate:action"?: ((v: string | null) => any) | undefined;
        readonly "onUpdate:concurrency"?: ((v: number | null) => any) | undefined;
        readonly onRun?: (() => any) | undefined;
        readonly "onConfigure-actions"?: (() => any) | undefined;
    } & import('vue').VNodeProps & import('vue').AllowedComponentProps & import('vue').ComponentCustomProps, never>, "onCancel" | "onShow-log" | "onUpdate:selected" | "onUpdate:action" | "onUpdate:concurrency" | "onRun" | "onConfigure-actions"> & {
        /** v-model:selected — currently checked row keys */
        selected: (number | string)[];
        /** v-model:action — currently picked action id */
        action: string | null;
        /** v-model:concurrency — parallelism for the run (omit input if undefined) */
        concurrency?: number | null;
        /** Whole list (for Select All / select-by-login). */
        items: T[];
        /** Available actions for the dropdown (n-select options, supports groups). */
        actions: (SelectOption | SelectGroupOption)[];
        /** Run is in flight — disables inputs, swaps Run for Cancel. */
        running?: boolean;
        /** Progress totals for the in-flight batch. */
        progress?: {
            current: number;
            total: number;
            succeeded: number;
            failed: number;
        } | null;
        /** Most recent result for the inline last-row line. */
        lastResult?: {
            login?: string;
            account_id?: number | string;
            type?: string;
            error?: string;
        } | null;
        /** Full results array — enables the Show Log + Select OK/Failed + Copy failed buttons under the progress block. */
        results?: {
            account_id?: number | string;
            login?: string;
            type?: string;
            [k: string]: any;
        }[];
        /** Show the small 📋 (select-by-login) button. Pops a built-in paste modal. */
        showSelectByLogin?: boolean;
        /** Show the ⚙ (configure visible actions) button. Caller handles the click. */
        showConfigure?: boolean;
        /** Field on item that holds the unique key, default 'id'. */
        keyField?: keyof T & string;
        /** Field on item that holds the user-visible login, default 'login'. */
        loginField?: keyof T & string;
        /** Min/max concurrency for the input. */
        minConcurrency?: number;
        maxConcurrency?: number;
    } & Partial<{}>> & import('vue').PublicProps;
    expose(exposed: import('vue').ShallowUnwrapRef<{}>): void;
    attrs: any;
    slots: {};
    emit: {
        (e: "update:selected", v: (number | string)[]): void;
        (e: "update:action", v: string | null): void;
        (e: "update:concurrency", v: number | null): void;
        (e: "run"): void;
        (e: "cancel"): void;
        (e: "configure-actions"): void;
        (e: "show-log"): void;
    };
}>) => import('vue').VNode & {
    __ctx?: Awaited<typeof __VLS_setup>;
};
export default _default;
type __VLS_PrettifyLocal<T> = {
    [K in keyof T]: T[K];
} & {};
//# sourceMappingURL=BatchRunner.vue.d.ts.map