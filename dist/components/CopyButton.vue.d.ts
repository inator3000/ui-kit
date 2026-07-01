type __VLS_Props = {
    /** Text to copy. Falsy disables the button. */
    value: string | null | undefined;
    /** Label used in success message ("X copied"). Defaults to "Value". */
    label?: string;
    /** Display text. If omitted, uses value (use mask=true to show "****"). */
    display?: string;
    /** Show "****" instead of the actual value (for secrets like passwords). */
    mask?: boolean;
    /** naive-ui button size. */
    size?: 'tiny' | 'small' | 'medium' | 'large';
    /** Apply quaternary style (no border, transparent background). */
    quaternary?: boolean;
    /** Use monospace font for the displayed text. */
    mono?: boolean;
};
declare const _default: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    label: string;
    mask: boolean;
    size: "tiny" | "small" | "medium" | "large";
    quaternary: boolean;
    mono: boolean;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {}, any>;
export default _default;
//# sourceMappingURL=CopyButton.vue.d.ts.map