/**
 * InatorLogo — shared logo for all *inator3000 projects.
 *
 * Renders the project prefix + "inator" + a "3000" superscript in
 * JetBrains Mono Bold. The font is registered globally by
 * the `@inator/ui-kit` entry point on first import — no per-project
 * setup needed.
 *
 * Props:
 *   name:  string — project prefix (e.g. "Steam", "Money", "Movie")
 *   color: string — CSS color for the name part
 *   size:  number — font-size in px (default 18)
 *   sup:   string — superscript text (default "3000")
 *   supColor: string — superscript color (default "#f2c97d")
 */
type __VLS_Props = {
    name: string;
    color?: string;
    size?: number;
    sup?: string;
    supColor?: string;
};
declare const _default: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    sup: string;
    color: string;
    size: number;
    supColor: string;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {}, HTMLSpanElement>;
export default _default;
//# sourceMappingURL=InatorLogo.vue.d.ts.map