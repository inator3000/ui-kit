<template>
  <h1>Migration status</h1>
  <p class="lead">
    What of the root has a v2 replacement, what is next, and what still lives only in the root.
    The source of truth is <code>docs/v2.md</code>; <code>npm run v2:status -- &lt;app&gt;/frontend/src</code>
    counts an application's imports from each layer.
  </p>
  <table>
    <thead>
      <tr><th>Root component</th><th>v2</th><th>State</th><th>Notes</th></tr>
    </thead>
    <tbody>
      <tr>
        <td><code>PageCard</code> + <code>SectionHeader</code> + <code>.inator-page-card__body</code></td>
        <td><code>Card</code>, <code>CardHeader</code>, <code>CardContent</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>The three were assembled by hand in every card and no two came out the same. A form or a search alone in its card is a <code>CardContent</code> with <code>padding</code>; a heading outside a card is the v2 <code>SectionHeader</code>.</td>
      </tr>
      <tr>
        <td><code>PageCard</code> (a form card), <code>PageCard compact</code> (a search card)</td>
        <td><code>Card</code> + <code>CardContent</code> <code>padding="even"</code>, <code>padding="compact"</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>The root's padding to the pixel: <code>even</code> the inset on every side (20px, 16px on a phone), <code>compact</code> 10px by 14px (8px by 10px up to 560px).</td>
      </tr>
      <tr>
        <td><code>SectionHeader</code> outside a card</td>
        <td><code>SectionHeader</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>The heading of the cards that follow it: <code>title</code>, <code>hint</code>, <code>size</code>, <code>#actions</code>, nothing around it. The band inside a card is a <code>CardHeader</code>.</td>
      </tr>
      <tr>
        <td><code>InteractiveRow</code> in a flush card</td>
        <td><code>CardRows</code> + <code>Row</code> + <code>RowTile</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>No line between rows, hover underlay seen, actions always shown on a touch screen. <code>actionMode="replace-trailing"</code> not ported until something needs it.</td>
      </tr>
      <tr>
        <td><code>CardAction</code></td>
        <td><code>CardAction</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>The browser's own tooltip instead of naive's; the icon in the default slot.</td>
      </tr>
      <tr>
        <td>the five empty-card rows (per app)</td>
        <td><code>CardEmpty</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>One row for every empty card.</td>
      </tr>
      <tr>
        <td><code>SectionHeader</code> hint, a <code>ToneChip</code> beside a title</td>
        <td><code>CardHeader</code> <code>hint</code>, <code>badge</code>, <code>description</code>, <code>#icon</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td></td>
      </tr>
      <tr>
        <td><code>ModalCard</code> + <code>useDiscardGuard</code> (its <code>dirty</code>)</td>
        <td><code>Modal</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>A native <code>&lt;dialog&gt;</code>: the browser keeps the page inert and the focus inside. Card or phone sheet, <code>busy</code>, <code>dirty</code> asks through a <code>ConfirmDialog</code> inside it, <code>tall</code>, rows edge to edge. naive popovers inside are not supported (inert): v2 controls draw theirs inside.</td>
      </tr>
      <tr>
        <td><code>ModalFooter</code>, <code>useConfirmAction</code>, <code>SoftButton</code> + <code>ActionButton</code>, <code>FormField</code>, <code>FormStack</code></td>
        <td><code>ModalFooter</code>, <code>ConfirmDialog</code>, <code>Button</code>, <code>Field</code>, <code>FormStack</code> + <code>FormGrid</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>One <code>Button</code> for both looks. <code>Field</code> without <code>surface</code>. <code>FormGrid</code> for the two-column rows every form drew itself.</td>
      </tr>
      <tr>
        <td><code>useConfirmAction</code> (asked from code)</td>
        <td><code>useConfirmAction</code> + <code>ConfirmHost</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>The root's function and options, resolving true or false; the question a <code>ConfirmDialog</code> with the root's words, tones and button order. No naive provider: the module's own queue, shown one at a time by a <code>ConfirmHost</code> (<code>AppScaffold</code> renders one; an application on no scaffold mounts one). With no host, the browser's <code>confirm()</code>.</td>
      </tr>
      <tr>
        <td><code>useDiscardGuard</code> (a full-page editor, <code>route: true</code>)</td>
        <td><code>useDiscardGuard</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>The root's options, API and words; asks through <code>useConfirmAction</code>, so under <code>AppScaffold</code> it is the kit's dialog, not the browser's <code>confirm()</code>. The router guard and the reload warning as on the root. An application switches the import.</td>
      </tr>
      <tr>
        <td><code>NInput</code>, <code>NInputNumber</code>, <code>NDatePicker</code> (a date), <code>NSelect</code> (one choice), <code>NSwitch</code>, <code>NCheckbox</code>, <code>NRadio</code>, <code>NumberStepper</code>, <code>SegmentedPicker</code>, <code>ToggleField</code></td>
        <td><code>TextInput</code>, <code>TextArea</code>, <code>NumberInput</code>, <code>DateInput</code>, <code>Select</code>, <code>Toggle</code>, <code>Checkbox</code>, <code>RadioGroup</code> + <code>Radio</code>, <code>SegmentedPicker</code>, <code>ToggleField</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>Native elements in one look; a select and a date are the browser's own, so they open inside a <code>Modal</code>. Nothing changes on hover.</td>
      </tr>
      <tr>
        <td><code>NSelect</code> filterable, multiple, tag (<code>FormSelect</code>)</td>
        <td><code>ComboBox</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>Its list is a popover on the top layer: opens inside a <code>Modal</code>, never clipped. <code>creatable</code> for tags, <code>search</code> for a server-side filter.</td>
      </tr>
      <tr>
        <td>per-app form section cards (thinginator <code>FormBlock</code>), <code>SearchInput</code>, <code>LoadingState</code>, per-app picker groups</td>
        <td><code>FormSection</code>, <code>SearchInput</code>, <code>Loading</code>, <code>ListSection</code> + <code>Row selected</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>A long form's sections with a band, an × and a folded Undo strip; a picker's search, groups and check.</td>
      </tr>
      <tr>
        <td>naive <code>useMessage</code>, <code>NProgress</code>, <code>NIcon</code></td>
        <td><code>Toaster</code> + <code>useToast()</code>, <code>Progress</code>, <code>Icon</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>A toast queue of the module's own (no provider), shown by one <code>Toaster</code> on the top layer; a progress rail with the sheen and an unknown-length band; an icon box that is decorative unless named.</td>
      </tr>
      <tr>
        <td>the messages of <code>BatchRunner</code>, <code>BatchActionBar</code>, <code>CopyButton</code>, <code>SignUpPage</code></td>
        <td><code>useToast()</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>The four root components that said something after an action raise it as a v2 toast, the same words and tones. <code>AppScaffold</code>'s own <code>Toaster</code> shows them on either branch, so an application needs no <code>NMessageProvider</code> for them and no change.</td>
      </tr>
      <tr>
        <td><code>InlineNotice</code>, <code>ToneChip</code>, <code>EmptyState</code></td>
        <td><code>InlineNotice</code>, <code>ToneChip</code>, <code>EmptyState</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>Four edits when the import path changes, since Vue drops an unknown slot or attribute without a word: add <code>tone="warning"</code> to a notice that had no <code>tone</code> (the v2 default is <code>info</code>); rename <code>#action</code> to <code>#actions</code> (else the button is gone); turn <code>&lt;ToneChip as="button" @click&gt;</code> into a small <code>Button</code> (else it is a span that answers a mouse click and nothing else); replace <code>size="compact"</code> on an empty state with <code>compact</code>, and its <code>as</code> / <code>interactive</code> with a <code>Button</code> in <code>#actions</code>. A notice is 36px tall for one line and is an <code>alert</code> for a warning as for an error. A chip is a label, not a control. The empty state fills a <code>Card</code> with no dashed frame of its own.</td>
      </tr>
      <tr>
        <td><code>PageShell</code>, <code>PageHeader</code>, <code>ResponsivePageAction</code> (+ <code>FloatingActionButton</code>), <code>DashboardHeader</code></td>
        <td><code>PageShell</code>, <code>PageHeader</code>, <code>PageAction</code>, <code>DashboardHeader</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>The shell owns the page's margins: <code>padding-bottom</code>, <code>max-width</code> and <code>content-class</code> are gone (the room under a floating action is the shell's own: 96px on a phone while a <code>PageAction</code> stands, 48px otherwise). The header renders <code>#actions</code> once, in a box the title's line tall, and keeps them on the title's line whenever they fit beside the copy's natural width (the floor is the smaller of 55% and that, measured); <code>#mobile-actions</code> and <code>collapse-actions-on-mobile</code> are gone, a phone-only control is <code>v-if="isPhone"</code>; <code>subtitle</code> is <code>description</code> (prop and slot), as on every v2 component. <code>ResponsivePageAction</code> is <code>PageAction</code>: <code>floating-hidden</code> (a <code>Modal</code> on the top layer covers it), <code>floating-compact</code>, <code>collapse-after</code> and <code>size</code> are gone. The dashboard's <code>range</code> and <code>range-label</code> (steaminator3000's and todoinator3000's dashboards) are gone: a <code>SegmentedPicker</code> the page binds in <code>#actions</code>, under the greeting on a phone, since v2 has no chip and sheet yet; its date is the browser's long form for <code>locale</code>.</td>
      </tr>
      <tr>
        <td><code>ActionMenu</code></td>
        <td><code>ActionMenu</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>The trigger is the kit's <code>Button</code> (a ⋮, or <code>label</code>'s words; <code>variant</code>, <code>size</code>, <code>#icon</code>), the menu a popover of the kit's list panel on the top layer, an action sheet on a native dialog on a phone; <code>select(key, item)</code> as on the root, after the menu has closed and focus is back on the button. Options: items (<code>key</code>, <code>label</code>, <code>icon</code>, <code>tone: 'danger'</code>, <code>disabled</code>, <code>to</code>, <code>onSelect</code>), <code>type: 'divider'</code>, <code>type: 'group'</code> with <code>children</code>. Not ported: the <code>#trigger</code> slot (the look is the props: thinginator's quiet small ⋮ is <code>variant="quiet" size="small"</code>), <code>trigger</code>, <code>placement</code>, <code>v-model:show</code>, naive-ui's option fields (a function <code>label</code>, <code>show</code>, <code>type: 'render'</code>, a submenu).</td>
      </tr>
      <tr>
        <td><code>MetricCard</code>, <code>MetricGrid</code>, <code>RankedBarRow</code></td>
        <td><code>MetricCard</code>, <code>MetricGrid</code>, <code>RankedBarRow</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>The card is a <code>Card</code>: <code>label</code>, <code>value</code> (grouped, null an em dash), <code>tone</code> in the kit's six (<code>positive</code> → <code>success</code>, <code>negative</code> → <code>danger</code>), <code>color</code>, <code>value-size</code> small · medium · large, <code>compact</code>, <code>#label</code>, <code>#value</code>, the default slot, <code>#meta</code>; <code>to</code> makes it a link, <code>interactive</code> a button (the root's <code>as="button"</code>). The grid's gap is the card step (16px; the root's 14px): columns at least <code>min</code> wide (140px), as many as fit, capped by <code>columns</code>; a phone shows two when two fit. The row's rail is a <code>meter</code> named by the label; <code>tone</code> is one of the kit's six and a colour of the row's own is <code>color</code> (the root took a CSS colour as <code>tone</code>); <code>value-label</code> for the figure in words; <code>to</code> makes it a link; rows 10px apart on their own. Not ported: <code>as</code>, <code>surface</code>, <code>#trend</code>, <code>mobile-columns</code>.</td>
      </tr>
      <tr>
        <td><code>FilterToolbar</code> (+ <code>FilterPopover</code>), <code>FilterField</code>, <code>SelectChip</code>, <code>AutoLoadMore</code>, <code>InfoTip</code></td>
        <td><code>FilterToolbar</code>, <code>FilterField</code>, <code>SelectChip</code>, <code>AutoLoadMore</code>, <code>InfoTip</code></td>
        <td><span class="st st--ported">ported</span></td>
        <td>The toolbar renders <code>#trailing</code> once, at the right end on a desktop and on a line under the search on a phone (the root hid it there): a sort drawn twice for the two widths goes. Its panel is a popover under the button on a desktop and a <code>Modal</code> sheet with Reset and Done on a phone; <code>search-input-props</code>, <code>popover-width</code>, <code>button-size</code> and <code>placement</code> are gone (the search says <code>enterkeyhint="search"</code> itself, the panel is 320px, the button the search's height). <code>FilterField</code> is a label over one control, <code>group</code> for several; <code>columns</code> is gone. <code>SelectChip</code> keeps <code>v-model</code>, <code>options</code> (with <code>menuLabel</code>), <code>aria-label</code>, <code>disabled</code>; its list is a <code>listbox</code> of its own, not a menu. <code>AutoLoadMore</code> keeps <code>pager</code> and the labels, on the v2 <code>Button</code>; <code>usePageAutoLoad</code> is exported from v2 as well. <code>InfoTip</code> keeps <code>#trigger</code> and the tip; <code>placement</code> and <code>width</code> are gone; <code>class</code> lands on the box, <code>id</code> on the trigger. A <code>FilterPopover</code> without a search is not offered yet.</td>
      </tr>
      <tr>
        <td><code>SettingsSection</code>, <code>SettingsRow</code>, <code>AccountSettingsCard</code>, <code>PasswordChangeButton</code>, <code>TokenSettingsPanel</code>, <code>InviteSettingsPanel</code>, the token and invite lists, dialogs and chips</td>
        <td>the same names</td>
        <td><span class="st st--ported">ported</span></td>
        <td>The section is a <code>Card</code> with a <code>CardHeader</code> (<code>subtitle</code> is <code>description</code>; <code>eyebrow</code> and <code>#subtitle</code> are gone), its rows in a <code>CardRows</code>, <code>padded</code> a <code>CardContent</code>. The lists are cards of <code>Row</code>s, not tables (<code>extra-column-title</code> is gone; <code>#extraColumn</code> is a line of the row); the dialogs are native <code>Modal</code>s; a copy toasts itself. The composables (<code>useTokenManager</code>, <code>useInviteManager</code>, <code>usePasswordChange</code>, <code>requestFailureMessage</code>, <code>ApiError</code>) moved under v2, the root re-exporting them. <code>DateTimeFormatSettings</code> is not ported: no application renders it.</td>
      </tr>
      <tr>
        <td><code>SignInPage</code>, <code>SignUpPage</code>, <code>AuthPageTemplate</code>, <code>AuthBackdrop</code>, <code>SignInForm</code>, <code>SignUpForm</code>, <code>PasswordStrengthMeter</code>, <code>InatorLogo</code>, <code>BrandFooter</code></td>
        <td>the same names</td>
        <td><span class="st st--ported">ported</span></td>
        <td>On the v2 <code>Card</code>, <code>Field</code>, <code>TextInput</code> (with its new eye), <code>Button</code> and <code>InlineNotice</code>. <code>tagline</code> is <code>description</code> and <code>headline</code> is <code>title</code>; the backdrop takes the application's art only (<code>art</code> field · lines · trace; the nine kit arts behind <code>backdrop</code> / <code>variant</code> are gone); <code>FloatingField</code> is a <code>Field floating</code> with a <code>TextInput</code> (1.42.0: the caption inside the box, rising on focus; the auth forms use it); <code>AuthLayout</code> and <code>AuthCard</code> are the template. The props nobody passed are gone (<code>submit-label</code>, <code>show-invite</code>, <code>show-email</code>, <code>require-email</code>, <code>email-hint</code>, <code>min-password-length</code>, <code>created-message</code>, <code>error-options</code>, <code>logo-size</code>, <code>logo-color</code>, <code>#brand</code>). <code>useAuthPageController</code>, <code>signInError</code>, <code>registrationError</code>, <code>safeNextPath</code> and the form types moved under v2, the root re-exporting them.</td>
      </tr>
      <tr>
        <td><code>AppScaffold</code> (and <code>AppLayout</code> under it), <code>menuItem</code>, <code>menuGroup</code>, <code>menuDivider</code>, <code>navIcons</code>, <code>NotFoundPage</code>, <code>installInatorRouterLifecycle</code>, <code>activeMenuKey</code></td>
        <td>the same names</td>
        <td><span class="st st--ported">ported</span></td>
        <td>The frame on native elements, no naive provider around the page. <code>menu-options</code> is <code>nav</code>, <code>bottom-menu-options</code> <code>bottom-nav</code>, <code>menu-value</code> <code>current</code>, <code>menu-expanded-keys</code> <code>expanded</code>; a route entry is a link the scaffold follows, so <code>@menu-select</code> is <code>@select</code> and only for actions; <code>theme-overrides</code> is <code>brand-colors</code> (the colours <code>createInatorTheme</code> took, which is not ported); <code>locale</code> and <code>date-locale</code> are gone. The nav helpers return plain data. The router lifecycle moved under v2 unchanged.</td>
      </tr>
      <tr>
        <td><code>useScopedLoader</code>, <code>useRequestGate</code>, <code>useCursorPager</code>, <code>usePolling</code>, <code>useStoredChoice</code>, <code>localDateKey</code>, <code>parseLocalDate</code> and their kin</td>
        <td>the same names</td>
        <td><span class="st st--moved">moved</span></td>
        <td>The same modules, now under <code>src/v2</code>; the root re-exports them. With these, an application whose code imports only <code>/v2</code>, <code>/api</code>, <code>/runtime</code> and the stylesheets needs no naive-ui (an optional peer since 1.45.0; <code>docs/v2.md</code>, "Leaving naive-ui").</td>
      </tr>
      <tr>
        <td>everything else</td>
        <td>—</td>
        <td><span class="st st--pending">pending</span></td>
        <td></td>
      </tr>
    </tbody>
  </table>
  <p>
    <strong>mixed</strong> marks a root composite that renders v2 inside; none yet.
  </p>
</template>

<style>
.st { display: inline-block; padding: 1px 8px; border-radius: 999px; font-family: var(--ik-font-mono); font-size: 11.5px; }
.st--ported { background: rgba(91, 231, 169, .14); color: #5be7a9; }
.st--moved { background: rgba(91, 231, 169, .08); color: #5be7a9; }
.st--pending { background: var(--color-surface-2); color: var(--color-text-muted); }
.st--mixed { background: color-mix(in srgb, var(--color-brand) 16%, transparent); color: var(--color-brand); }
</style>
