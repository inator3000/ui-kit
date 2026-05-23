interface Action {
    label: string;
    onClick: (e?: MouseEvent) => void;
}
type __VLS_Props = {
    modelValue?: string | null;
    label: string;
    type?: 'text' | 'password' | 'email' | 'tel' | 'url';
    autocomplete?: string;
    autoFocus?: boolean;
    mono?: boolean;
    invalid?: boolean;
    hint?: string;
    error?: string;
    action?: Action;
    placeholder?: string;
};
declare function __VLS_template(): {
    attrs: Partial<{}>;
    slots: {
        suffix?(_: {}): any;
    };
    refs: {
        inputEl: HTMLInputElement;
    };
    rootEl: HTMLDivElement;
};
type __VLS_TemplateResult = ReturnType<typeof __VLS_template>;
declare const __VLS_component: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {} & {
    "update:modelValue": (value: string) => any;
}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((value: string) => any) | undefined;
}>, {
    type: "text" | "password" | "email" | "tel" | "url";
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {
    inputEl: HTMLInputElement;
}, HTMLDivElement>;
declare const _default: __VLS_WithTemplateSlots<typeof __VLS_component, __VLS_TemplateResult["slots"]>;
export default _default;
type __VLS_WithTemplateSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
//# sourceMappingURL=FloatingField.vue.d.ts.map