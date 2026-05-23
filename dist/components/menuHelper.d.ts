import { Component } from 'vue';
import { MenuOption } from 'naive-ui';
/**
 * Build a menu entry. Icon is optional — when omitted, ui-kit looks up
 * `navIcons` by the key's last path segment, then by lowercased label.
 *
 *   menuItem('Dashboard', '/')                       // → HomeOutline
 *   menuItem('Envelopes', '/envelopes')              // → WalletOutline
 *   menuItem('Custom', '/x', SomeIcon)               // explicit
 *   menuItem('No icon', '/y', null)                  // skip lookup, no icon
 */
export declare function menuItem(label: string, key: string, icon?: Component | null): MenuOption;
export declare function menuGroup(label: string, key: string, icon: Component | null, children: MenuOption[]): MenuOption;
export declare function menuDivider(): MenuOption;
//# sourceMappingURL=menuHelper.d.ts.map