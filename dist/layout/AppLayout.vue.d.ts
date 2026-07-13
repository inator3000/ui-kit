import { GlobalThemeOverrides, MenuOption } from 'naive-ui';
type __VLS_Props = {
    menuOptions: MenuOption[];
    /** Secondary nav rendered at the bottom of the sider — settings,
     *  sign-out, etc. Use this instead of a `menuDivider()` + extra items
     *  in `menuOptions` to push utility actions visually below the primary
     *  nav. Optional; if omitted, only the main menu is rendered. */
    bottomMenuOptions?: MenuOption[];
    menuValue?: string;
    menuExpandedKeys?: string[];
    siderWidth?: number;
    collapsedWidth?: number;
    contentMaxWidth?: number | string;
    themeOverrides?: GlobalThemeOverrides;
    /** Viewport width at or below which the sider becomes a drawer. */
    mobileBreakpoint?: number;
    /** Enables mobile pull-down page refresh inside the content area. */
    pullToRefresh?: boolean;
    /** Icon shown in place of the full brand while the desktop sider is collapsed. */
    faviconSrc?: string;
    faviconAlt?: string;
    faviconSize?: number;
    /** Persists the desktop sidebar's collapsed state across reloads. */
    persistSidebar?: boolean;
    sidebarStorageKey?: string;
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
    refs: {
        mobileScrollRef: HTMLDivElement;
    };
    rootEl: any;
};
type __VLS_TemplateResult = ReturnType<typeof __VLS_template>;
declare const __VLS_component: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {} & {
    "menu-select": (key: string) => any;
}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onMenu-select"?: ((key: string) => any) | undefined;
}>, {
    pullToRefresh: boolean;
    faviconSrc: string;
    faviconAlt: string;
    faviconSize: number;
    persistSidebar: boolean;
    sidebarStorageKey: string;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {
    mobileScrollRef: HTMLDivElement;
}, any>;
declare const _default: __VLS_WithTemplateSlots<typeof __VLS_component, __VLS_TemplateResult["slots"]>;
export default _default;
type __VLS_WithTemplateSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
//# sourceMappingURL=AppLayout.vue.d.ts.map