import { GlobalThemeOverrides, MenuOption } from 'naive-ui';
type __VLS_Props = {
    menuOptions: MenuOption[];
    menuValue?: string;
    menuExpandedKeys?: string[];
    siderWidth?: number;
    collapsedWidth?: number;
    contentMaxWidth?: number | string;
    themeOverrides?: GlobalThemeOverrides;
    /** Viewport width at or below which the sider becomes a drawer. */
    mobileBreakpoint?: number;
};
declare function __VLS_template(): {
    attrs: Partial<{}>;
    slots: {
        brand?(_: {
            collapsed: boolean;
        }): any;
        brand?(_: {
            collapsed: boolean;
        }): any;
        brand?(_: {
            collapsed: boolean;
        }): any;
        footer?(_: {}): any;
        footer?(_: {}): any;
        default?(_: {}): any;
        default?(_: {}): any;
    };
    refs: {};
    rootEl: any;
};
type __VLS_TemplateResult = ReturnType<typeof __VLS_template>;
declare const __VLS_component: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {} & {
    "menu-select": (key: string) => any;
}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onMenu-select"?: ((key: string) => any) | undefined;
}>, {}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {}, any>;
declare const _default: __VLS_WithTemplateSlots<typeof __VLS_component, __VLS_TemplateResult["slots"]>;
export default _default;
type __VLS_WithTemplateSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
//# sourceMappingURL=AppLayout.vue.d.ts.map