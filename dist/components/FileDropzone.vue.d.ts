type __VLS_Props = {
    modelValue: File[];
    accept?: string;
    multiple?: boolean;
    title?: string;
    activeTitle?: string;
    hint?: string;
};
declare const _default: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {} & {
    "update:modelValue": (value: File[]) => any;
}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((value: File[]) => any) | undefined;
}>, {
    title: string;
    multiple: boolean;
    accept: string;
    activeTitle: string;
    hint: string;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {
    input: HTMLInputElement;
}, HTMLDivElement>;
export default _default;
//# sourceMappingURL=FileDropzone.vue.d.ts.map