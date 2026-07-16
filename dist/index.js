import { Fragment as e, Teleport as t, computed as n, createBlock as r, createCommentVNode as i, createElementBlock as a, createElementVNode as o, createSlots as s, createStaticVNode as c, createTextVNode as l, createVNode as u, defineComponent as d, getCurrentScope as f, h as p, nextTick as m, normalizeClass as h, normalizeStyle as g, onBeforeUnmount as _, onMounted as v, onScopeDispose as y, onUnmounted as b, openBlock as x, reactive as S, ref as C, renderList as w, renderSlot as T, toDisplayString as E, toRef as D, unref as O, useSlots as k, vModelText as A, vShow as ee, watch as j, withCtx as M, withDirectives as N, withModifiers as P } from "vue";
import { useRouter as F } from "vue-router";
import { NButton as I, NConfigProvider as L, NDrawer as te, NDrawerContent as ne, NDropdown as R, NIcon as z, NInput as B, NInputNumber as V, NLayout as H, NLayoutContent as U, NLayoutSider as W, NMenu as G, NMessageProvider as re, NModal as K, NPopconfirm as ie, NProgress as ae, NSelect as oe, NSpace as q, NSpin as se, NTag as ce, NTooltip as le, darkTheme as ue, useMessage as de } from "naive-ui";
import { AddOutline as fe, AppsOutline as pe, BarChartOutline as me, BodyOutline as he, BriefcaseOutline as ge, CalendarOutline as _e, CheckmarkOutline as ve, ChevronBackOutline as ye, ChevronForwardOutline as be, CloseOutline as xe, CloudUploadOutline as Se, CopyOutline as Ce, CubeOutline as we, DocumentTextOutline as J, EllipsisVerticalOutline as Te, EyeOffOutline as Y, EyeOutline as Ee, FilmOutline as De, FlashOutline as Oe, FolderOutline as ke, GlobeOutline as Ae, GridOutline as je, HeartOutline as Me, HomeOutline as Ne, KeyOutline as Pe, LayersOutline as Fe, ListOutline as Ie, LogOutOutline as Le, MailOutline as Re, MenuOutline as ze, OptionsOutline as Be, PeopleOutline as Ve, PersonOutline as He, PricetagsOutline as Ue, PulseOutline as We, ScaleOutline as Ge, SearchOutline as X, ServerOutline as Ke, SettingsOutline as qe, StatsChartOutline as Je, SwapHorizontalOutline as Ye, ThermometerOutline as Xe, TrashOutline as Ze, WalletOutline as Qe } from "@vicons/ionicons5";
//#region src/composables/useMediaQuery.ts
function $e(e) {
	let t = C(!1);
	if (typeof window > "u") return t;
	let n = null, r = (e) => {
		t.value = e.matches;
	};
	return v(() => {
		n = window.matchMedia(e), t.value = n.matches, n.addEventListener("change", r);
	}), b(() => {
		n?.removeEventListener("change", r);
	}), t;
}
//#endregion
//#region src/components/PullToRefresh.vue?vue&type=script&setup=true&lang.ts
var et = {
	key: 0,
	class: "ak-pull-refresh__debug"
}, tt = .86, nt = /* @__PURE__ */ d({
	__name: "PullToRefresh",
	props: {
		disabled: {
			type: Boolean,
			default: !1
		},
		scrollTarget: {},
		indicatorTop: {},
		threshold: { default: 72 },
		maxDistance: { default: 168 },
		debug: { type: Boolean },
		pullLabel: { default: "Pull to refresh" },
		releaseLabel: { default: "Release to refresh" },
		refreshLabel: { default: "Refreshing..." }
	},
	emits: ["refresh"],
	setup(s, { emit: c }) {
		let l = s, u = c, d = C(null), f = C(0), p = C(0), m = C(0), y = C(0), b = C(0), S = C(0), D = C(!1), O = C(!1), k = C(!1), A = C(!1), ee = C(!1), j = C([]), M = null, N = !1, P = n(() => Math.min(1, y.value / l.threshold)), F = n(() => y.value >= l.threshold), I = n(() => A.value || y.value > 0), L = n(() => A.value ? l.refreshLabel : F.value ? l.releaseLabel : l.pullLabel), te = n(() => {
			let e = A.value ? 0 : Math.min(54, y.value * .42);
			return {
				top: typeof l.indicatorTop == "number" ? `${l.indicatorTop}px` : l.indicatorTop,
				opacity: A.value ? "1" : I.value ? `${Math.min(1, P.value + .14)}` : "0",
				transform: `translate3d(-50%, ${I.value ? e : -48}px, 0)`,
				transition: O.value ? "opacity 60ms linear, color 120ms ease" : void 0
			};
		}), ne = n(() => ({
			transform: `translate3d(0, ${A.value ? 88 : y.value}px, 0)`,
			transition: O.value ? "none" : "transform 180ms ease"
		}));
		function R(e) {
			return e instanceof HTMLElement ? !!e.closest("input, textarea, select, button, [contenteditable=\"true\"], .n-slider") : !1;
		}
		function z(e) {
			if (!(e instanceof HTMLElement)) return null;
			let t = e.closest("[data-pull-refresh-ignore], .n-data-table, .n-scrollbar");
			if (t instanceof HTMLElement) return t;
			let n = l.scrollTarget ?? d.value, r = e;
			for (; r && r !== n && r !== document.body;) {
				let e = window.getComputedStyle(r), t = e.overflowX, n = e.overflowY, i = /(auto|scroll|overlay)/.test(t) && r.scrollWidth > r.clientWidth + 1, a = /(auto|scroll|overlay)/.test(n) && r.scrollHeight > r.clientHeight + 1;
				if (i || a) return r;
				r = r.parentElement;
			}
			return null;
		}
		function B(e) {
			if (!(e instanceof HTMLElement)) return String(e);
			let t = e.tagName.toLowerCase(), n = e.id ? `#${e.id}` : "", r = String(e.className || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).join(".");
			return `${t}${n}${r ? `.${r}` : ""}`;
		}
		function V(e) {
			ee.value && (j.value = [...j.value.slice(-7), `${(/* @__PURE__ */ new Date()).toLocaleTimeString()} ${e}`]);
		}
		function H() {
			if (l.scrollTarget) return l.scrollTarget;
			let e = d.value?.parentElement ?? null;
			for (; e && e !== document.body;) {
				let t = window.getComputedStyle(e).overflowY;
				if (t === "auto" || t === "scroll" || t === "overlay") return e;
				e = e.parentElement;
			}
			return document.scrollingElement ?? document.documentElement;
		}
		function U(e) {
			return !e || e === document.documentElement || e === document.body ? window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0 : e.scrollTop;
		}
		function W() {
			D.value = !1, O.value = !1, k.value = !1, m.value = 0, y.value = 0, b.value = 0, S.value = 0;
		}
		function G(e) {
			f.value = e.clientX, p.value = e.clientY, O.value = !1, m.value = 0, y.value = 0, b.value = 0, S.value = 0;
		}
		function re() {
			A.value || (V("refresh: emit"), A.value = !0, D.value = !1, O.value = !1, m.value = l.threshold, y.value = l.threshold, b.value = l.threshold, S.value = l.threshold, u("refresh"));
		}
		function K(e) {
			return e instanceof Node ? !!(d.value?.contains(e) || l.scrollTarget?.contains(e)) : !1;
		}
		function ie(e) {
			D.value = !1;
			let t = K(e.target), n = R(e.target), r = z(e.target);
			if (V(`start target=${B(e.target)} touches=${e.touches.length} inside=${t} interactive=${n} nested=${B(r)}`), l.disabled || A.value || e.touches.length !== 1 || n || r || !t) {
				V(`start: ignored disabled=${l.disabled} refreshing=${A.value}`);
				return;
			}
			M = H();
			let i = U(M);
			if (i > 0) {
				V(`start: ignored scrollTop=${Math.round(i)}`);
				return;
			}
			f.value = e.touches[0].clientX, p.value = e.touches[0].clientY, D.value = !0, O.value = !1, k.value = !1, m.value = 0, y.value = 0, b.value = 0, S.value = 0, V(`start: tracking scrollTop=${Math.round(i)}`);
		}
		function ae(e) {
			if (!D.value) {
				V("move: ignored no tracking");
				return;
			}
			if (l.disabled || A.value || e.touches.length !== 1) {
				V(`move: reset disabled=${l.disabled} refreshing=${A.value} touches=${e.touches.length}`), W();
				return;
			}
			let t = e.touches[0];
			k.value && e.cancelable && e.preventDefault();
			let n = U(M);
			if (n > 0) {
				G(t), V(`move: wait scrollTop=${Math.round(n)} pulled=${k.value}`);
				return;
			}
			let r = t.clientX - f.value, i = t.clientY - p.value;
			if (i <= 0) {
				G(t), V(`move: rearm dy=${Math.round(i)}`);
				return;
			}
			if (Math.abs(r) > i) {
				V(`move: horizontal dx=${Math.round(r)} dy=${Math.round(i)}`);
				return;
			}
			O.value = !0, k.value = !0, e.cancelable && e.preventDefault(), m.value = i;
			let a = Math.min(l.maxDistance, i * tt);
			if (i >= b.value) b.value = i, S.value = a, y.value = a;
			else {
				let e = b.value - i;
				y.value = Math.max(0, S.value - e * tt);
			}
			V(`move: dy=${Math.round(i)} visual=${Math.round(y.value)} peak=${Math.round(b.value)} ready=${F.value} threshold=${l.threshold}`);
		}
		function oe() {
			if (D.value) {
				if (!O.value) {
					W();
					return;
				}
				if (F.value) {
					re();
					return;
				}
				W();
			}
		}
		function q() {
			W();
		}
		function se() {
			N || (N = !0, document.addEventListener("touchstart", ie, {
				passive: !0,
				capture: !0
			}), document.addEventListener("touchmove", ae, {
				passive: !1,
				capture: !0
			}), document.addEventListener("touchend", oe, !0), document.addEventListener("touchcancel", q, !0), V("listeners: touchstart document capture"));
		}
		function ce() {
			N &&= (document.removeEventListener("touchstart", ie, !0), document.removeEventListener("touchmove", ae, !0), document.removeEventListener("touchend", oe, !0), document.removeEventListener("touchcancel", q, !0), !1);
		}
		return v(() => {
			ee.value = !!(l.debug || window.location.search.includes("ptrDebug=1") || window.localStorage?.getItem("akPullRefreshDebug") === "1"), se(), V(`mounted scrollTarget=${!!l.scrollTarget} root=${!!d.value}`);
		}), _(() => {
			ce();
		}), (n, s) => (x(), a("div", {
			ref_key: "root",
			ref: d,
			class: "ak-pull-refresh"
		}, [(x(), r(t, { to: "body" }, [o("div", {
			class: h(["ak-pull-refresh__indicator", {
				"ak-pull-refresh__indicator--ready": F.value,
				"ak-pull-refresh__indicator--refreshing": A.value
			}]),
			style: g(te.value),
			"aria-hidden": "true"
		}, [s[0] ||= o("span", { class: "ak-pull-refresh__spinner" }, null, -1), o("span", null, E(L.value), 1)], 6), ee.value ? (x(), a("div", et, [s[1] ||= o("div", null, [o("strong", null, "pull refresh debug")], -1), (x(!0), a(e, null, w(j.value, (e) => (x(), a("div", { key: e }, E(e), 1))), 128))])) : i("", !0)])), o("div", {
			class: "ak-pull-refresh__content",
			style: g(ne.value)
		}, [T(n.$slots, "default")], 4)], 512));
	}
}), rt = { style: {
	display: "flex",
	"flex-direction": "column",
	height: "100%",
	"min-height": "0",
	overflow: "hidden"
} }, it = [
	"src",
	"alt",
	"width",
	"height"
], at = {
	key: 1,
	style: {
		padding: "8px 12px",
		"text-align": "center",
		"font-size": "var(--inator-font-caption)",
		color: "#555",
		"line-height": "1.6"
	}
}, ot = { style: {
	display: "flex",
	"align-items": "center",
	gap: "12px",
	padding: "10px 14px",
	"border-bottom": "1px solid #2a2a2e",
	background: "#18181c",
	"flex-shrink": "0"
} }, st = { style: {
	display: "flex",
	"flex-direction": "column",
	height: "100%",
	"min-height": "0",
	overflow: "hidden"
} }, ct = { style: {
	padding: "12px",
	"text-align": "center",
	"font-size": "var(--inator-font-caption)",
	color: "#555",
	"line-height": "1.6"
} }, lt = /* @__PURE__ */ d({
	__name: "AppLayout",
	props: {
		menuOptions: {},
		bottomMenuOptions: {},
		menuValue: {},
		menuExpandedKeys: {},
		siderWidth: {},
		collapsedWidth: {},
		contentMaxWidth: {},
		themeOverrides: {},
		mobileBreakpoint: {},
		pullToRefresh: {
			type: Boolean,
			default: !0
		},
		faviconSrc: { default: "/favicon.svg" },
		faviconAlt: { default: "App icon" },
		faviconSize: { default: 32 },
		persistSidebar: {
			type: Boolean,
			default: !0
		},
		sidebarStorageKey: { default: "inator:app-layout:sidebar-collapsed" }
	},
	emits: ["menu-select"],
	setup(e, { emit: t }) {
		let s = e, c = t, l = F();
		function d() {
			if (!s.persistSidebar || typeof window > "u") return !1;
			try {
				return window.localStorage.getItem(s.sidebarStorageKey) === "1";
			} catch {
				return !1;
			}
		}
		let f = C(d()), p = C(!1), m = C(null), h = $e(`(max-width: ${n(() => s.mobileBreakpoint ?? 767).value}px)`), _ = C([]), v = n(() => {
			let e = s.menuExpandedKeys || [];
			return [...new Set([...e, ..._.value])];
		});
		function y(e) {
			_.value = e;
		}
		function b(e) {
			p.value = !1, c("menu-select", e);
		}
		function S(e) {
			if (f.value = e, !(!s.persistSidebar || typeof window > "u")) try {
				window.localStorage.setItem(s.sidebarStorageKey, e ? "1" : "0");
			} catch {}
		}
		let w = {
			common: {
				bodyColor: "#18181c",
				cardColor: "#1d1d20",
				modalColor: "#1d1d20",
				popoverColor: "#1d1d20",
				tableColor: "#18181c",
				baseColor: "#18181c"
			},
			Layout: {
				color: "#18181c",
				siderColor: "#131316"
			}
		}, E = n(() => {
			let e = s.themeOverrides ?? {};
			return {
				...w,
				...e,
				common: {
					...w.common,
					...e.common ?? {}
				},
				Layout: {
					...w.Layout,
					...e.Layout ?? {}
				}
			};
		}), D = {
			height: "100dvh",
			maxHeight: "100dvh",
			minHeight: "0"
		}, k = {
			...D,
			overflow: "hidden",
			position: "relative"
		}, A = {
			...D,
			overflow: "hidden"
		}, ee = {
			...D,
			overflow: "visible",
			position: "relative",
			zIndex: "20"
		}, j = {
			flex: "1",
			minHeight: "0",
			overflowY: "auto",
			overflowX: "hidden",
			display: "flex",
			flexDirection: "column",
			WebkitOverflowScrolling: "touch"
		}, N = { flex: "0 0 auto" }, P = {
			marginTop: "auto",
			flexShrink: "0"
		}, I = {
			padding: "24px",
			minHeight: "0",
			position: "relative",
			zIndex: "0"
		}, R = {
			flex: "1",
			minHeight: "0",
			position: "relative"
		}, B = {
			flex: "1",
			minHeight: "0",
			boxSizing: "border-box",
			overflowY: "auto",
			overflowX: "hidden",
			padding: "16px",
			WebkitOverflowScrolling: "touch",
			overscrollBehaviorY: "contain"
		};
		function V() {
			window.requestAnimationFrame(() => {
				window.setTimeout(() => window.location.reload(), 180);
			});
		}
		return (t, n) => (x(), r(O(L), {
			theme: O(ue),
			"theme-overrides": E.value
		}, {
			default: M(() => [u(O(re), null, {
				default: M(() => [O(h) ? (x(), a("div", {
					key: 1,
					style: g({
						...D,
						display: "flex",
						flexDirection: "column",
						overflow: "hidden"
					})
				}, [
					o("header", ot, [o("button", {
						type: "button",
						"aria-label": "Open menu",
						onClick: n[5] ||= (e) => p.value = !0,
						style: {
							display: "inline-flex",
							"align-items": "center",
							"justify-content": "center",
							width: "36px",
							height: "36px",
							border: "0",
							background: "transparent",
							color: "inherit",
							cursor: "pointer",
							"border-radius": "8px"
						}
					}, [u(O(z), {
						component: O(ze),
						size: 22
					}, null, 8, ["component"])]), o("div", {
						onClick: n[6] ||= (e) => O(l).push("/"),
						style: {
							cursor: "pointer",
							flex: "1",
							"min-width": "0"
						}
					}, [T(t.$slots, "brand", { collapsed: !1 })])]),
					o("div", {
						ref_key: "mobileScrollRef",
						ref: m,
						class: "ak-app-mobile-content-scroll",
						style: g({
							...R,
							...B
						})
					}, [u(nt, {
						disabled: e.pullToRefresh === !1,
						"scroll-target": m.value,
						"indicator-top": "64px",
						onRefresh: V
					}, {
						default: M(() => [o("div", { style: g({
							maxWidth: typeof e.contentMaxWidth == "number" ? e.contentMaxWidth + "px" : e.contentMaxWidth ?? "1200px",
							margin: "0 auto"
						}) }, [T(t.$slots, "default")], 4)]),
						_: 3
					}, 8, ["disabled", "scroll-target"])], 4),
					u(O(te), {
						show: p.value,
						"onUpdate:show": n[8] ||= (e) => p.value = e,
						width: 280,
						placement: "left",
						"auto-focus": !1
					}, {
						default: M(() => [u(O(ne), {
							"native-scrollbar": !1,
							"body-style": {
								padding: "0",
								...A
							}
						}, {
							default: M(() => [o("div", st, [o("div", {
								onClick: n[7] ||= () => {
									p.value = !1, O(l).push("/");
								},
								style: {
									padding: "20px 16px",
									"text-align": "center",
									cursor: "pointer",
									"user-select": "none"
								}
							}, [T(t.$slots, "brand", { collapsed: !1 })]), o("div", { style: j }, [u(O(G), {
								options: e.menuOptions,
								value: e.menuValue,
								"expanded-keys": v.value,
								"root-indent": 16,
								indent: 16,
								"onUpdate:value": b,
								"onUpdate:expandedKeys": y,
								style: N
							}, null, 8, [
								"options",
								"value",
								"expanded-keys"
							]), o("div", { style: P }, [e.bottomMenuOptions && e.bottomMenuOptions.length ? (x(), r(O(G), {
								key: 0,
								options: e.bottomMenuOptions,
								value: e.menuValue,
								"root-indent": 16,
								indent: 16,
								"onUpdate:value": b
							}, null, 8, ["options", "value"])) : i("", !0), o("div", ct, [T(t.$slots, "footer")])])])])]),
							_: 3
						}, 8, ["body-style"])]),
						_: 3
					}, 8, ["show"])
				], 4)) : (x(), r(O(H), {
					key: 0,
					class: "ak-app-layout",
					"has-sider": "",
					style: k
				}, {
					default: M(() => [u(O(W), {
						class: "ak-app-sider",
						bordered: "",
						"collapse-mode": "width",
						width: e.siderWidth ?? 200,
						"collapsed-width": e.collapsedWidth ?? 64,
						collapsed: f.value,
						"content-style": A,
						"show-trigger": "",
						onCollapse: n[3] ||= (e) => S(!0),
						onExpand: n[4] ||= (e) => S(!1),
						style: ee
					}, {
						default: M(() => [o("div", rt, [o("div", {
							onClick: n[0] ||= (e) => O(l).push("/"),
							style: {
								display: "block",
								padding: "20px 16px",
								"text-align": "center",
								"user-select": "none",
								cursor: "pointer",
								color: "inherit"
							}
						}, [f.value ? (x(), a("img", {
							key: 0,
							src: e.faviconSrc,
							alt: e.faviconAlt,
							width: e.faviconSize,
							height: e.faviconSize,
							class: "ak-app-sider__favicon"
						}, null, 8, it)) : T(t.$slots, "brand", {
							key: 1,
							collapsed: !1
						})]), o("div", { style: j }, [u(O(G), {
							options: e.menuOptions,
							value: e.menuValue,
							"expanded-keys": v.value,
							collapsed: f.value,
							"collapsed-width": e.collapsedWidth ?? 64,
							"collapsed-icon-size": 22,
							"onUpdate:value": n[1] ||= (e) => c("menu-select", e),
							"onUpdate:expandedKeys": y,
							style: N
						}, null, 8, [
							"options",
							"value",
							"expanded-keys",
							"collapsed",
							"collapsed-width"
						]), o("div", { style: P }, [e.bottomMenuOptions && e.bottomMenuOptions.length ? (x(), r(O(G), {
							key: 0,
							options: e.bottomMenuOptions,
							value: e.menuValue,
							collapsed: f.value,
							"collapsed-width": e.collapsedWidth ?? 64,
							"collapsed-icon-size": 22,
							"onUpdate:value": n[2] ||= (e) => c("menu-select", e)
						}, null, 8, [
							"options",
							"value",
							"collapsed",
							"collapsed-width"
						])) : i("", !0), f.value ? i("", !0) : (x(), a("div", at, [T(t.$slots, "footer")]))])])])]),
						_: 3
					}, 8, [
						"width",
						"collapsed-width",
						"collapsed"
					]), u(O(U), {
						"native-scrollbar": !1,
						style: I
					}, {
						default: M(() => [o("div", { style: g({
							maxWidth: typeof e.contentMaxWidth == "number" ? e.contentMaxWidth + "px" : e.contentMaxWidth ?? "1200px",
							margin: "0 auto"
						}) }, [T(t.$slots, "default")], 4)]),
						_: 3
					})]),
					_: 3
				}))]),
				_: 3
			})]),
			_: 3
		}, 8, ["theme", "theme-overrides"]));
	}
}), ut = {
	dashboard: Ne,
	home: Ne,
	settings: qe,
	stats: Je,
	logout: Le,
	search: X,
	add: fe,
	profile: He,
	accounts: Ve,
	providers: Ke,
	proxies: Se,
	services: pe,
	domains: Ae,
	mail: Re,
	secrets: Pe,
	envelopes: Qe,
	wallets: Qe,
	transactions: Ye,
	categories: Ue,
	buckets: ke,
	projects: ge,
	year: _e,
	people: Ve,
	library: De,
	movies: De,
	watchlist: Ie,
	reviews: J,
	inventory: we,
	trades: Ye,
	pipeline: Oe,
	farm: Fe,
	logs: J,
	tasks: Ie,
	servers: je,
	reports: me
};
function dt(e, t) {
	let n = [(t.replace(/^\/+|\/+$/g, "").split("/").pop() || "").toLowerCase(), e.toLowerCase().trim()];
	for (let e of n) if (e && e in ut) return ut[e];
	return null;
}
//#endregion
//#region src/components/menuHelper.ts
function ft(e, t, n) {
	let r = n === null ? null : n ?? dt(e, t);
	return {
		label: e,
		key: t,
		...r ? { icon: () => p(z, null, { default: () => p(r) }) } : {}
	};
}
function pt(e, t, n, r) {
	let i = n === null ? null : n ?? dt(e, t);
	return {
		label: e,
		key: t,
		...i ? { icon: () => p(z, null, { default: () => p(i) }) } : {},
		children: r
	};
}
function mt() {
	return {
		type: "divider",
		key: `divider-${Date.now()}-${Math.random()}`
	};
}
//#endregion
//#region src/components/VersionFooter.vue?vue&type=script&setup=true&lang.ts
var ht = ["title"], gt = /* @__PURE__ */ d({
	__name: "VersionFooter",
	props: { display: { default: "full" } },
	setup(e) {
		let t = e, n = C(""), r = C("");
		return v(async () => {
			try {
				let e = await (await fetch("/api/version")).json();
				if (t.display === "semver-count") {
					let t = String(e.tag || e.version || "dev").replace(/^v(?=\d)/, ""), i = t === "dev" ? t : `v${t}`, a = Number(e.commits_since_tag || 0);
					n.value = a > 0 ? `${i}+${a}` : i, r.value = e.commit && e.commit !== "unknown" && e.commit !== "dev" ? String(e.commit) : "";
				} else n.value = e.full, r.value = `${e.tag} (${e.commit}) +${e.commits_since_tag} commits`;
			} catch {}
		}), (e, t) => n.value ? (x(), a("div", {
			key: 0,
			title: r.value,
			style: { cursor: "default" }
		}, E(n.value), 9, ht)) : i("", !0);
	}
}), _t = /* @__PURE__ */ d({
	__name: "BrandFooter",
	props: {
		misakaColor: { default: "var(--color-brand, #ffffff)" },
		asukaColor: { default: "#f2c97d" },
		versionDisplay: { default: "full" }
	},
	setup(t) {
		return (n, r) => (x(), a(e, null, [u(gt, { display: t.versionDisplay }, null, 8, ["display"]), o("div", null, [
			r[0] ||= l(" built by ", -1),
			o("a", {
				href: "https://t.me/misakaeth",
				target: "_blank",
				rel: "noopener",
				style: g({
					color: t.misakaColor,
					textDecoration: "none"
				})
			}, "misaka", 4),
			r[1] ||= l(" & ", -1),
			o("a", {
				href: "https://t.me/openclaw_misakaeth_bot",
				target: "_blank",
				rel: "noopener",
				style: g({
					color: t.asukaColor,
					textDecoration: "none"
				})
			}, "asuka", 4)
		])], 64));
	}
});
//#endregion
//#region src/composables/useTimeAgo.ts
function vt(e) {
	if (!e) return "";
	let t = Math.floor((Date.now() - new Date(e).getTime()) / 1e3), n = Math.abs(t), r = t >= 0 ? "ago" : "", i = t < 0 ? "in " : "";
	if (n < 60) return `${i}${n}s${r ? ` ${r}` : ""}`;
	let a = Math.floor(n / 60);
	if (a < 60) return `${i}${a}m${r ? ` ${r}` : ""}`;
	let o = Math.floor(a / 60);
	return o < 24 ? `${i}${o}h${r ? ` ${r}` : ""}` : `${i}${Math.floor(o / 24)}d${r ? ` ${r}` : ""}`;
}
//#endregion
//#region src/composables/useNowTick.ts
var yt = 1e4, bt = null, xt = null, St = 0;
function Ct() {
	return bt ||= C(Date.now()), St++, xt ||= setInterval(() => {
		bt && (bt.value = Date.now());
	}, yt), f() && y(() => {
		St--, St <= 0 && xt && (clearInterval(xt), xt = null, St = 0);
	}), bt;
}
//#endregion
//#region src/components/TimeAgo.vue
var wt = /* @__PURE__ */ d({
	__name: "TimeAgo",
	props: {
		value: {},
		placeholder: { default: "—" },
		muted: {
			type: Boolean,
			default: !1
		},
		live: {
			type: Boolean,
			default: !0
		}
	},
	setup(e) {
		let t = e, i = t.live ? Ct() : null, s = n(() => (i && i.value, t.value ? vt(t.value) : t.placeholder)), c = n(() => t.value ? new Date(t.value).toLocaleString() : t.placeholder), u = n(() => {
			let e = "cursor: help;";
			return t.muted ? `${e} color: #999; font-size: var(--inator-font-body);` : e;
		});
		return (t, n) => e.value ? (x(), r(O(le), { key: 0 }, {
			trigger: M(() => [o("span", { style: g(u.value) }, E(s.value), 5)]),
			default: M(() => [l(" " + E(c.value), 1)]),
			_: 1
		})) : (x(), a("span", {
			key: 1,
			style: g(u.value)
		}, E(e.placeholder), 5));
	}
}), Tt = {
	key: 0,
	style: {
		"font-family": "monospace",
		"letter-spacing": "1px"
	}
}, Et = /* @__PURE__ */ d({
	__name: "CopyButton",
	props: {
		value: {},
		label: { default: "Value" },
		display: {},
		mask: {
			type: Boolean,
			default: !1
		},
		size: { default: "tiny" },
		quaternary: {
			type: Boolean,
			default: !0
		},
		mono: {
			type: Boolean,
			default: !1
		}
	},
	setup(t) {
		let n = t, i = de();
		async function o() {
			if (n.value) try {
				await navigator.clipboard.writeText(n.value), i.success(`${n.label} copied`);
			} catch {
				i.error("Copy failed");
			}
		}
		return (n, i) => (x(), r(O(I), {
			size: t.size,
			quaternary: t.quaternary,
			disabled: !t.value,
			onClick: o
		}, {
			default: M(() => [t.mono ? (x(), a("span", Tt, E(t.mask ? "****" : t.display ?? t.value ?? ""), 1)) : (x(), a(e, { key: 1 }, [l(E(t.mask ? "****" : t.display ?? t.value ?? ""), 1)], 64))]),
			_: 1
		}, 8, [
			"size",
			"quaternary",
			"disabled"
		]));
	}
}), Dt = [
	"type",
	"disabled",
	"aria-busy"
], Ot = {
	key: 0,
	class: "ak-action-button__spinner",
	"aria-hidden": "true"
}, kt = {
	key: 1,
	class: "ak-action-button__icon"
}, At = { class: "ak-action-button__label" }, jt = /* @__PURE__ */ d({
	__name: "ActionButton",
	props: {
		disabled: { type: Boolean },
		loading: { type: Boolean },
		htmlType: { default: "button" },
		size: { default: "medium" }
	},
	emits: ["click"],
	setup(e, { emit: t }) {
		let n = t;
		return (t, r) => (x(), a("button", {
			class: h(["ak-action-button", [`ak-action-button--${e.size}`, { "ak-action-button--loading": e.loading }]]),
			type: e.htmlType,
			disabled: e.disabled || e.loading,
			"aria-busy": e.loading || void 0,
			onClick: r[0] ||= (e) => n("click", e)
		}, [e.loading ? (x(), a("span", Ot)) : t.$slots.icon ? (x(), a("span", kt, [T(t.$slots, "icon", {}, void 0, !0)])) : i("", !0), o("span", At, [T(t.$slots, "default", {}, void 0, !0)])], 10, Dt));
	}
}), Z = (e, t) => {
	let n = e.__vccOpts || e;
	for (let [e, r] of t) n[e] = r;
	return n;
}, Q = /* @__PURE__ */ Z(jt, [["__scopeId", "data-v-000918a4"]]), Mt = [
	"type",
	"disabled",
	"aria-label",
	"aria-busy"
], Nt = {
	key: 0,
	class: "ak-soft-button__spinner",
	"aria-hidden": "true"
}, Pt = {
	key: 1,
	class: "ak-soft-button__icon"
}, Ft = {
	key: 2,
	class: "ak-soft-button__label"
}, $ = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "SoftButton",
	props: {
		ariaLabel: {},
		disabled: { type: Boolean },
		iconOnly: { type: Boolean },
		loading: { type: Boolean },
		htmlType: { default: "button" },
		size: { default: "small" },
		tone: { default: "neutral" }
	},
	emits: ["click"],
	setup(e, { emit: t }) {
		let n = t;
		return (t, r) => (x(), a("button", {
			class: h(["ak-soft-button", [
				`ak-soft-button--${e.size}`,
				`ak-soft-button--${e.tone}`,
				{
					"ak-soft-button--icon-only": e.iconOnly,
					"ak-soft-button--loading": e.loading
				}
			]]),
			type: e.htmlType,
			disabled: e.disabled || e.loading,
			"aria-label": e.iconOnly ? e.ariaLabel : void 0,
			"aria-busy": e.loading || void 0,
			onClick: r[0] ||= (e) => n("click", e)
		}, [e.loading ? (x(), a("span", Nt)) : t.$slots.icon ? (x(), a("span", Pt, [T(t.$slots, "icon", {}, void 0, !0)])) : i("", !0), e.iconOnly ? i("", !0) : (x(), a("span", Ft, [T(t.$slots, "default", {}, void 0, !0)]))], 10, Mt));
	}
}), [["__scopeId", "data-v-b46d9382"]]), It = { class: "ak-file-dropzone-wrap" }, Lt = { class: "ak-file-dropzone__copy" }, Rt = ["accept", "multiple"], zt = {
	key: 0,
	class: "ak-file-dropzone__files"
}, Bt = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "FileDropzone",
	props: {
		modelValue: {},
		accept: { default: "" },
		multiple: {
			type: Boolean,
			default: !1
		},
		title: { default: "Drop or choose a file" },
		activeTitle: { default: "Drop files here" },
		hint: { default: "" }
	},
	emits: ["update:modelValue"],
	setup(t, { emit: r }) {
		let s = t, c = r, l = C(null), d = C(0), f = n(() => d.value > 0);
		function p(e) {
			return e < 1024 ? `${e} B` : e < 1024 ** 2 ? `${(e / 1024).toFixed(1)} KB` : `${(e / 1024 ** 2).toFixed(1)} MB`;
		}
		function m(e) {
			return s.accept.trim() ? s.accept.split(",").some((t) => {
				let n = t.trim().toLowerCase();
				return n ? n.startsWith(".") ? e.name.toLowerCase().endsWith(n) : n.endsWith("/*") ? e.type.toLowerCase().startsWith(n.slice(0, -1)) : e.type.toLowerCase() === n : !1;
			}) : !0;
		}
		function g(e) {
			let t = e.filter(m);
			t.length && c("update:modelValue", s.multiple ? [...s.modelValue, ...t] : [t[0]]);
		}
		function _(e) {
			let t = e.target;
			g(Array.from(t.files ?? [])), t.value = "";
		}
		function v() {
			d.value += 1;
		}
		function y() {
			d.value = Math.max(0, d.value - 1);
		}
		function b(e) {
			d.value = 0, g(Array.from(e.dataTransfer?.files ?? []));
		}
		function S(e) {
			c("update:modelValue", s.modelValue.filter((t, n) => n !== e));
		}
		return (n, r) => (x(), a("div", It, [o("button", {
			type: "button",
			class: h(["ak-file-dropzone", { "ak-file-dropzone--dragging": f.value }]),
			onClick: r[0] ||= (e) => l.value?.click(),
			onDragenter: P(v, ["prevent"]),
			onDragover: r[1] ||= P(() => {}, ["prevent"]),
			onDragleave: P(y, ["prevent"]),
			onDrop: P(b, ["prevent"])
		}, [
			u(O(z), {
				component: O(Se),
				size: "28"
			}, null, 8, ["component"]),
			o("span", Lt, [o("b", null, E(f.value ? t.activeTitle : t.modelValue.length && t.multiple ? "Add more files" : t.title), 1), o("small", null, E(t.hint), 1)]),
			o("input", {
				ref_key: "input",
				ref: l,
				tabindex: "-1",
				type: "file",
				accept: t.accept,
				multiple: t.multiple,
				onChange: _
			}, null, 40, Rt)
		], 34), t.modelValue.length ? (x(), a("div", zt, [(x(!0), a(e, null, w(t.modelValue, (e, t) => (x(), a("div", {
			key: `${e.name}-${e.size}-${e.lastModified}-${t}`,
			class: "ak-file-dropzone__file"
		}, [
			u(O(z), { component: O(J) }, null, 8, ["component"]),
			o("div", null, [o("strong", null, E(e.name), 1), o("small", null, E(e.type || "file") + " · " + E(p(e.size)), 1)]),
			u($, {
				"icon-only": "",
				size: "tiny",
				tone: "danger",
				"aria-label": `Remove ${e.name}`,
				onClick: (e) => S(t)
			}, {
				icon: M(() => [u(O(z), { component: O(Ze) }, null, 8, ["component"])]),
				_: 1
			}, 8, ["aria-label", "onClick"])
		]))), 128))])) : i("", !0)]));
	}
}), [["__scopeId", "data-v-b600fb83"]]), Vt = { class: "ak-page-header__copy" }, Ht = {
	key: 0,
	class: "ak-page-header__eyebrow"
}, Ut = { class: "ak-page-header__title-row" }, Wt = { class: "ak-page-header__title" }, Gt = {
	key: 0,
	class: "ak-page-header__mobile-actions"
}, Kt = {
	key: 1,
	class: "ak-page-header__subtitle"
}, qt = {
	key: 2,
	class: "ak-page-header__meta"
}, Jt = {
	key: 0,
	class: "ak-page-header__actions"
}, Yt = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "PageHeader",
	props: {
		title: { default: "" },
		subtitle: { default: "" },
		eyebrow: { default: "" }
	},
	setup(e) {
		return (t, n) => (x(), a("header", { class: h(["ak-page-header", { "ak-page-header--has-mobile-actions": t.$slots["mobile-actions"] }]) }, [o("div", Vt, [
			e.eyebrow ? (x(), a("div", Ht, E(e.eyebrow), 1)) : i("", !0),
			o("div", Ut, [o("h1", Wt, [T(t.$slots, "title", {}, () => [l(E(e.title), 1)], !0)]), t.$slots["mobile-actions"] ? (x(), a("div", Gt, [T(t.$slots, "mobile-actions", {}, void 0, !0)])) : i("", !0)]),
			e.subtitle || t.$slots.subtitle ? (x(), a("p", Kt, [T(t.$slots, "subtitle", {}, () => [l(E(e.subtitle), 1)], !0)])) : i("", !0),
			t.$slots.meta ? (x(), a("div", qt, [T(t.$slots, "meta", {}, void 0, !0)])) : i("", !0)
		]), t.$slots.actions || t.$slots.default ? (x(), a("div", Jt, [T(t.$slots, "actions", {}, () => [T(t.$slots, "default", {}, void 0, !0)], !0)])) : i("", !0)], 2));
	}
}), [["__scopeId", "data-v-3a5a71c1"]]), Xt = /* @__PURE__ */ d({
	__name: "MobileActionMenu",
	props: {
		options: {},
		ariaLabel: { default: "Page actions" },
		disabled: {
			type: Boolean,
			default: !1
		}
	},
	emits: ["select"],
	setup(e, { emit: t }) {
		let i = e, a = t, o = n(() => i.options);
		return (t, n) => (x(), r(O(R), {
			options: o.value,
			trigger: "click",
			placement: "bottom-end",
			disabled: e.disabled,
			onSelect: n[0] ||= (e) => a("select", e)
		}, {
			default: M(() => [u($, {
				"icon-only": "",
				"aria-label": e.ariaLabel,
				disabled: e.disabled
			}, {
				icon: M(() => [u(O(z), { component: O(Te) }, null, 8, ["component"])]),
				_: 1
			}, 8, ["aria-label", "disabled"])]),
			_: 1
		}, 8, ["options", "disabled"]));
	}
}), Zt = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "FloatingActionButton",
	props: {
		label: {},
		ariaLabel: { default: "" },
		hidden: {
			type: Boolean,
			default: !1
		},
		disabled: {
			type: Boolean,
			default: !1
		},
		collapseAfter: { default: 96 }
	},
	emits: ["click"],
	setup(e, { emit: n }) {
		let i = e, a = n, o = C(!1), s = null;
		function c() {
			o.value = (s instanceof HTMLElement ? s.scrollTop : window.scrollY) > i.collapseAfter;
		}
		function d() {
			s?.removeEventListener("scroll", c), s = document.querySelector(".ak-app-mobile-content-scroll") ?? window, s.addEventListener("scroll", c, { passive: !0 }), c();
		}
		function f() {
			m(d);
		}
		return v(() => {
			window.addEventListener("resize", f, { passive: !0 }), m(d);
		}), _(() => {
			s?.removeEventListener("scroll", c), window.removeEventListener("resize", f);
		}), (n, i) => (x(), r(t, { to: "body" }, [N(u(Q, {
			class: h(["ak-floating-action", { "ak-floating-action--compact": o.value }]),
			disabled: e.disabled,
			"aria-label": e.ariaLabel || e.label,
			title: o.value ? e.label : void 0,
			onClick: i[0] ||= (e) => a("click", e)
		}, {
			icon: M(() => [T(n.$slots, "icon", {}, void 0, !0)]),
			default: M(() => [l(" " + E(e.label), 1)]),
			_: 3
		}, 8, [
			"class",
			"disabled",
			"aria-label",
			"title"
		]), [[ee, !e.hidden]])]));
	}
}), [["__scopeId", "data-v-73b95daf"]]), Qt = {
	key: 0,
	class: "measurement-explorer"
}, $t = {
	class: "measurement-groups",
	"aria-label": "Measurement groups"
}, en = ["aria-pressed", "onClick"], tn = {
	key: 0,
	class: "measurement-panel"
}, nn = { class: "measurement-panel__header" }, rn = { class: "measurement-eyebrow" }, an = {
	key: 0,
	class: "measurement-selection",
	"aria-live": "polite",
	"aria-atomic": "true"
}, on = { class: "measurement-selection__mode" }, sn = {
	key: 0,
	class: "measurement-members"
}, cn = ["aria-pressed", "onClick"], ln = {
	key: 0,
	class: "measurement-member__value"
}, un = {
	key: 1,
	class: "measurement-member__value"
}, dn = { class: "measurement-chart-card" }, fn = { class: "measurement-chart-title" }, pn = {
	key: 0,
	class: "measurement-legend"
}, mn = { key: 0 }, hn = ["viewBox", "aria-label"], gn = [
	"x",
	"y",
	"width",
	"height",
	"fill"
], _n = [
	"x1",
	"x2",
	"y1",
	"y2",
	"stroke"
], vn = [
	"x1",
	"x2",
	"y1",
	"y2",
	"stroke"
], yn = [
	"x1",
	"x2",
	"y1",
	"y2"
], bn = ["x", "y"], xn = {
	key: 0,
	x: 4,
	y: 12,
	class: "measurement-axis-label"
}, Sn = [
	"x",
	"y",
	"text-anchor"
], Cn = ["d", "stroke"], wn = [
	"cx",
	"cy",
	"stroke"
], Tn = [
	"cx",
	"cy",
	"fill"
], En = [
	"x1",
	"x2",
	"y1",
	"y2"
], Dn = ["x", "y"], On = { class: "measurement-history" }, kn = { class: "measurement-history__title" }, An = {
	key: 0,
	class: "measurement-history__list"
}, jn = { class: "measurement-history-values" }, Mn = {
	key: 0,
	class: "measurement-history-values__more"
}, Nn = {
	key: 1,
	class: "measurement-history__empty"
}, Pn = {
	key: 1,
	class: "measurement-repository-empty",
	role: "status",
	"aria-live": "polite"
}, Fn = {
	key: 2,
	class: "measurement-repository-empty",
	role: "status"
}, In = { class: "measurement-history-drawer" }, Ln = { class: "measurement-history__list" }, Rn = { class: "measurement-history-values" }, zn = 4, Bn = 864e5, Vn = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "MeasurementExplorer",
	props: {
		repository: {},
		loading: {
			type: Boolean,
			default: !1
		},
		deletingId: { default: null },
		allowDelete: {
			type: Boolean,
			default: !0
		},
		seriesColors: { default: () => [
			"var(--color-brand, var(--primary-color, #ff805d))",
			"var(--color-accent, #67c6ff)",
			"#9b8cff",
			"#7fd8a8",
			"#f5c76a",
			"#ee82bd"
		] },
		initialGroupId: { default: null },
		initialEventId: { default: null }
	},
	emits: ["delete"],
	setup(t, { emit: s }) {
		let c = t, d = s, f = C(null), p = C(null), y = C([]), b = C(null), S = C(null), T = C(""), D = C(!1), k = C(null), A = C(null), ee = C(!1), N = C(760), P = null, F = null, L = null, R = n(() => c.repository.groups.filter((e) => e.members.some((e) => !e.definition.hidden)).sort((e, t) => e.sort_order - t.sort_order)), B = n(() => R.value.find((e) => e.id === f.value) ?? R.value[0] ?? null), V = n(() => (B.value?.members ?? []).filter((e) => !e.definition.hidden).sort((e, t) => (e.definition.display_order ?? e.sort_order) - (t.definition.display_order ?? t.sort_order))), H = n(() => V.value.find((e) => e.definition.id === p.value) ?? V.value.find((e) => e.is_primary) ?? V.value[0] ?? null), U = n(() => c.repository.events.filter((e) => e.group_id === B.value?.id).sort((e, t) => e.measured_at.localeCompare(t.measured_at)));
		function W(e) {
			return V.value.flatMap((t) => {
				let n = e.values.find((e) => e.definition_id === t.definition.id);
				return n ? [{
					value: n,
					definition: t.definition
				}] : [];
			});
		}
		let G = n(() => [...U.value].filter((e) => W(e).length > 0).reverse()), re = n(() => G.value.slice(0, 3)), K = n(() => G.value.length > re.value.length || re.value.some((e) => W(e).length > zn)), ae = n(() => {
			let e = /* @__PURE__ */ new Map();
			return G.value.forEach((t) => {
				let n = new Intl.DateTimeFormat(void 0, {
					month: "long",
					year: "numeric"
				}).format(new Date(t.measured_at)), r = e.get(n) ?? [];
				r.push(t), e.set(n, r);
			}), [...e].map(([e, t]) => ({
				label: e,
				events: t
			}));
		}), oe = n(() => y.value.flatMap((e) => {
			let t = V.value.find((t) => t.definition.id === e);
			return t && t.definition.id !== H.value?.definition.id && t.definition.canonical_unit === H.value?.definition.canonical_unit ? [t] : [];
		})), q = n(() => B.value?.chart_mode === "all" ? V.value : H.value ? [H.value, ...oe.value] : []), ce = n(() => B.value?.chart_mode === "all" || q.value.length > 1 ? B.value?.name : H.value?.definition.name), le = n(() => b.value !== null || S.value !== null), ue = n(() => b.value === null ? S.value === null ? "Latest" : "Snapshot" : "Preview");
		j([R, () => c.initialGroupId], ([e, t]) => {
			let n = e.find((e) => e.id === t);
			n ? f.value = n.id : e.some((e) => e.id === f.value) || (f.value = e[0]?.id ?? null);
		}, { immediate: !0 }), j(B, (e) => {
			D.value = !1, y.value = [], X();
			let t = (e?.members ?? []).filter((e) => !e.definition.hidden);
			p.value = (t.find((e) => e.is_primary) ?? t[0])?.definition.id ?? null;
		}, { immediate: !0 });
		function de(e, t = B.value) {
			let n = c.repository.events.filter((e) => e.group_id === t?.id).sort((e, t) => t.measured_at.localeCompare(e.measured_at));
			for (let t of n) {
				let n = t.values.find((t) => t.definition_id === e.definition.id);
				if (n) return {
					event: t,
					value: n
				};
			}
			return null;
		}
		function fe(e) {
			return e.members.find((e) => e.is_primary && !e.definition.hidden) ?? e.members.find((e) => !e.definition.hidden) ?? null;
		}
		function pe(e) {
			let t = (e.chart_mode === "all" ? e.members.filter((e) => !e.definition.hidden) : [fe(e)].filter((e) => !!e)).map((t) => {
				let n = de(t, e);
				return n ? me(n.value.value, t.definition) : null;
			}).filter(Boolean);
			return t.length ? t.join(" / ") : "No data";
		}
		function me(e, t) {
			return `${e.toFixed(t.decimals)}${t.display_unit ? ` ${t.display_unit}` : ""}`;
		}
		function he(e) {
			return new Intl.DateTimeFormat(void 0, {
				dateStyle: "medium",
				timeStyle: "short"
			}).format(new Date(e));
		}
		function ge(e, t) {
			let n = Math.abs(e).toFixed(t.decimals);
			return `${e > 0 ? "+" : e < 0 ? "−" : ""}${n}${t.display_unit ? ` ${t.display_unit}` : ""}`;
		}
		function _e(e) {
			return e.source === "xiaomi-scale" ? "Xiaomi scale" : e.source === "xiaomi-profile" ? "Xiaomi profile" : e.source || "manual";
		}
		function ve(e) {
			return W(e).slice(0, zn);
		}
		function ye(e) {
			return Math.max(0, W(e).length - zn);
		}
		function be(e) {
			if (!Number.isFinite(e) || e <= 0) return 1;
			let t = 10 ** Math.floor(Math.log10(e)), n = e / t;
			return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * t;
		}
		function xe(e) {
			for (let t = 0; t <= 4; t += 1) if (Math.abs(e * 10 ** t - Math.round(e * 10 ** t)) < 1e-7) return t;
			return 4;
		}
		function Se(e, t) {
			let n = t > Bn * 540 ? {
				month: "short",
				year: "numeric"
			} : t > Bn * 2 ? {
				day: "numeric",
				month: "short",
				year: t > Bn * 300 ? "2-digit" : void 0
			} : {
				day: "numeric",
				month: "short",
				hour: "2-digit",
				minute: "2-digit"
			};
			return new Intl.DateTimeFormat(void 0, n).format(new Date(e));
		}
		function Ce(e) {
			return typeof e == "number" && Number.isFinite(e);
		}
		function we(e, t, n, r = !1) {
			let i = r ? `${e.short_name || e.name} · ` : "", a = e.display_unit ? ` ${e.display_unit}` : "";
			return t !== null && n !== null ? `${i}Target ${t.toFixed(e.decimals)}–${n.toFixed(e.decimals)}${a}` : t === null ? `${i}Target ≤ ${n.toFixed(e.decimals)}${a}` : `${i}Target ≥ ${t.toFixed(e.decimals)}${a}`;
		}
		let J = n(() => {
			let e = Math.max(N.value, 280), t = e < 560, n = t ? 225 : 270, r = {
				left: t ? 46 : 58,
				right: e - (t ? 10 : 18),
				top: 20,
				bottom: n - 40
			}, i = q.value.map((e, t) => ({
				definition: e.definition,
				color: c.seriesColors[t % c.seriesColors.length],
				rows: U.value.flatMap((t) => {
					let n = t.values.find((t) => t.definition_id === e.definition.id);
					return n ? [{
						event: t,
						value: n.value,
						timestamp: Date.parse(t.measured_at)
					}] : [];
				})
			})), a = U.value.map((e) => Date.parse(e.measured_at)).filter((e) => Number.isFinite(e)), o = a.length ? Math.min(...a) : 0, s = a.length ? Math.max(...a) : 0, l = s - o, u = (e) => r.left + (l ? (e - o) / l : .5) * (r.right - r.left), d = l === 0 ? 1 : t ? 3 : 5, f = a.length ? Array.from({ length: d }, (e, t) => {
				let n = d === 1 ? .5 : t / (d - 1), i = o + l * n;
				return {
					x: r.left + n * (r.right - r.left),
					label: Se(i, l),
					anchor: t === 0 ? "start" : t === d - 1 ? "end" : "middle"
				};
			}) : [], p = i.flatMap((e) => e.rows).filter((e) => Number.isFinite(e.timestamp));
			if (!p.length) return {
				width: e,
				height: n,
				plot: r,
				series: [],
				targets: [],
				xTicks: f,
				yTicks: [],
				minTime: o,
				maxTime: s
			};
			let m = p.map((e) => e.value), h = i.flatMap((e) => {
				let t = Ce(e.definition.target_low) ? e.definition.target_low : null, n = Ce(e.definition.target_high) ? e.definition.target_high : null;
				return t === null && n === null ? [] : [{
					definition: e.definition,
					color: e.color,
					low: t,
					high: n
				}];
			}), g = h.flatMap((e) => [e.low, e.high].filter((e) => e !== null)), _ = [...m, ...g], v = Math.min(..._), y = Math.max(..._), b = y - v || Math.max(Math.abs(y) * .08, 1), x = be(b * 1.24 / 4), S = Math.floor((v - b * .12) / x) * x, C = Math.ceil((y + b * .12) / x) * x, w = C - S || 1, T = (e) => r.bottom - (e - S) / w * (r.bottom - r.top), E = i.map((e) => {
				let t = e.rows.map((e) => ({
					x: u(e.timestamp),
					y: T(e.value),
					value: e.value,
					eventId: e.event.id,
					measuredAt: e.event.measured_at
				}));
				return {
					definition: e.definition,
					color: e.color,
					points: t,
					path: t.map((e, t) => `${t ? "L" : "M"} ${e.x} ${e.y}`).join(" ")
				};
			}), D = h.map((e) => ({
				definitionId: e.definition.id,
				top: T(e.high ?? C),
				bottom: T(e.low ?? S),
				lowY: e.low === null ? null : T(e.low),
				highY: e.high === null ? null : T(e.high),
				color: e.color,
				label: we(e.definition, e.low, e.high, i.length > 1)
			})), O = xe(x);
			return {
				width: e,
				height: n,
				plot: r,
				series: E,
				targets: D,
				xTicks: f,
				yTicks: Array.from({ length: Math.round(w / x) + 1 }, (e, t) => {
					let n = S + x * t;
					return {
						y: T(n),
						label: n.toFixed(O)
					};
				}),
				minTime: o,
				maxTime: s
			};
		}), Te = n(() => [...U.value].reverse().find((e) => q.value.some((t) => e.values.some((e) => e.definition_id === t.definition.id))) ?? null), Y = n(() => {
			let e = b.value ?? S.value;
			return U.value.find((t) => t.id === e) ?? Te.value;
		}), Ee = n(() => q.value.map((e) => ({
			definition: e.definition,
			value: Y.value?.values.find((t) => t.definition_id === e.definition.id) ?? null
		}))), De = n(() => Ee.value.map((e) => `${e.definition.short_name || e.definition.name} ${e.value ? me(e.value.value, e.definition) : "—"}`).join(" · "));
		function Oe() {
			let e = A.value;
			ee.value = !!(e && e.scrollWidth > e.clientWidth + 1);
		}
		function ke(e) {
			if (!le.value) return de(e);
			let t = Y.value, n = t?.values.find((t) => t.definition_id === e.definition.id);
			return t && n ? {
				event: t,
				value: n
			} : null;
		}
		function Ae(e) {
			return U.value.flatMap((t) => {
				let n = t.values.find((t) => t.definition_id === e.definition.id);
				return n ? [{
					event: t,
					value: n
				}] : [];
			});
		}
		function je(e, t) {
			let n = Ae(e), r = n.findIndex((e) => e.event.id === t);
			return r > 0 ? n[r - 1] : null;
		}
		function Me(e) {
			let t = Ce(e.target_low) ? e.target_low : null, n = Ce(e.target_high) ? e.target_high : null;
			return t !== null && n !== null ? (t + n) / 2 : t ?? n;
		}
		function Ne(e, t, n) {
			let r = Me(n);
			if (r === null) return "neutral";
			let i = .5 * 10 ** -n.decimals, a = Math.abs(e - r) - Math.abs(t - r);
			return Math.abs(a) < i ? "neutral" : a < 0 ? "toward-target" : "away-from-target";
		}
		function Pe(e) {
			let t = ke(e);
			if (!t) return {
				label: le.value ? "Not measured" : "No measurements",
				tone: "neutral"
			};
			let n = de(e), r = le.value && n?.event.id !== t.event.id, i = r ? n : je(e, t.event.id), a = r ? " vs latest" : "";
			if (!i) return {
				label: "No previous value",
				tone: "neutral"
			};
			let o = t.value.value - i.value.value, s = .5 * 10 ** -e.definition.decimals;
			return Math.abs(o) < s ? {
				label: `No change${a}`,
				tone: "neutral"
			} : {
				label: `${ge(o, e.definition)}${a}`,
				tone: Ne(t.value.value, i.value.value, e.definition)
			};
		}
		let Fe = n(() => new Map(V.value.map((e) => [e.definition.id, Pe(e)])));
		function Ie(e) {
			return Fe.value.get(e.definition.id) ?? {
				label: "No measurements",
				tone: "neutral"
			};
		}
		function Le(e) {
			return Y.value?.values.find((t) => t.definition_id === e.id) ?? null;
		}
		let Re = n(() => {
			let e = Y.value, t = e ? Date.parse(e.measured_at) : NaN;
			if (!Number.isFinite(t) || !J.value.xTicks.length) return null;
			let n = J.value.maxTime - J.value.minTime;
			return J.value.plot.left + (n ? (t - J.value.minTime) / n : .5) * (J.value.plot.right - J.value.plot.left);
		});
		j(U, (e) => {
			let t = new Set(e.map((e) => e.id));
			b.value !== null && !t.has(b.value) && (b.value = null), S.value !== null && !t.has(S.value) && (S.value = null);
		}, { immediate: !0 }), j([() => c.initialEventId, U], ([e, t]) => {
			e !== null && t.some((t) => t.id === e) && (b.value = null, S.value = e);
		}, { immediate: !0 });
		function ze(e) {
			let t = e.currentTarget.getBoundingClientRect(), n = J.value.series.flatMap((e) => e.points);
			if (!t.width || !n.length) return null;
			let r = (e.clientX - t.left) / t.width * J.value.width;
			return n.reduce((e, t) => Math.abs(t.x - r) < Math.abs(e.x - r) ? t : e).eventId;
		}
		function Be(e) {
			e.pointerType === "touch" || S.value !== null || (b.value = ze(e));
		}
		function Ve(e) {
			if (S.value !== null) {
				Ue();
				return;
			}
			let t = ze(e);
			t !== null && (S.value = t, b.value = null);
		}
		function He() {
			b.value = null;
		}
		function Ue() {
			b.value = null, S.value = null;
		}
		function We(e) {
			if (e.key === "Escape") {
				Ue();
				return;
			}
			if (![
				"ArrowLeft",
				"ArrowRight",
				"Home",
				"End"
			].includes(e.key)) return;
			let t = U.value.filter((e) => q.value.some((t) => e.values.some((e) => e.definition_id === t.definition.id)));
			if (!t.length) return;
			e.preventDefault();
			let n = Math.max(0, t.findIndex((e) => e.id === Y.value?.id)), r = e.key === "Home" ? 0 : e.key === "End" ? t.length - 1 : e.key === "ArrowLeft" ? Math.max(0, n - 1) : Math.min(t.length - 1, n + 1);
			b.value = null, S.value = t[r].id;
		}
		function Ge(e) {
			Ue(), f.value = e.id;
		}
		function X() {
			T.value = "", L !== null && clearTimeout(L), L = null;
		}
		function Ke(e) {
			X(), T.value = e, L = setTimeout(X, 2800);
		}
		function qe(e) {
			return q.value.some((t) => t.definition.id === e.definition.id);
		}
		function Je(e) {
			let t = q.value.findIndex((t) => t.definition.id === e.definition.id);
			return t < 0 ? void 0 : { "--measurement-member-active-color": c.seriesColors[t % c.seriesColors.length] };
		}
		function Ye(e, t) {
			let n = H.value;
			if (!t.shiftKey || B.value?.chart_mode === "all" || !n) {
				X(), y.value = [], p.value = e.definition.id;
				return;
			}
			let r = e.definition.id;
			if (r === n.definition.id) {
				let [e, ...t] = y.value;
				e !== void 0 && (p.value = e, y.value = t), X();
				return;
			}
			if (y.value.includes(r)) {
				y.value = y.value.filter((e) => e !== r), X();
				return;
			}
			if (e.definition.canonical_unit !== n.definition.canonical_unit) {
				Ke("Only parameters with the same unit can share one graph");
				return;
			}
			y.value = [...y.value, r], X();
		}
		function Xe() {
			let e = k.value?.getBoundingClientRect().width;
			e && Math.abs(e - N.value) >= 1 && (N.value = Math.round(e));
		}
		return v(() => {
			P = new ResizeObserver(Xe), k.value && P.observe(k.value), F = new ResizeObserver(Oe), A.value && F.observe(A.value), Xe(), Oe();
		}), _(() => {
			P?.disconnect(), F?.disconnect(), X();
		}), j(k, (e, t) => {
			t && P?.unobserve(t), e && P?.observe(e), Xe();
		}), j(A, (e, t) => {
			t && F?.unobserve(t), e && F?.observe(e), m(Oe);
		}), j(De, () => {
			m(Oe);
		}, { flush: "post" }), (n, s) => (x(), r(O(se), { show: t.loading }, {
			default: M(() => [R.value.length ? (x(), a("div", Qt, [o("nav", $t, [(x(!0), a(e, null, w(R.value, (e) => (x(), a("button", {
				key: e.id,
				type: "button",
				class: h(["measurement-group-card", { "measurement-group-card--active": e.id === B.value?.id }]),
				"aria-pressed": e.id === B.value?.id,
				onClick: (t) => Ge(e)
			}, [o("span", null, E(e.name), 1), o("strong", null, E(pe(e)), 1)], 10, en))), 128))]), B.value ? (x(), a("section", tn, [
				o("header", nn, [o("div", null, [o("div", rn, E(B.value.kind), 1), o("h2", null, E(B.value.name), 1)]), Y.value ? (x(), a("div", an, [
					o("div", on, [o("span", null, E(ue.value), 1), S.value === null ? i("", !0) : (x(), a("button", {
						key: 0,
						type: "button",
						onClick: Ue
					}, "Back to latest"))]),
					o("strong", {
						ref_key: "selectionValueEl",
						ref: A,
						class: h(["measurement-selection__value", { "measurement-selection__value--overflowing": ee.value }])
					}, E(De.value), 3),
					o("span", null, E(he(Y.value.measured_at)) + " · " + E(_e(Y.value)), 1)
				])) : i("", !0)]),
				B.value.chart_mode !== "all" && V.value.length > 1 ? (x(), a("div", sn, [(x(!0), a(e, null, w(V.value, (e) => (x(), a("button", {
					key: e.definition.id,
					type: "button",
					class: h(["measurement-member", {
						"measurement-member--active": qe(e),
						"measurement-member--missing": le.value && !ke(e)
					}]),
					style: g(Je(e)),
					"aria-pressed": qe(e),
					title: "Select parameter · Shift-click to compare matching units",
					onClick: (t) => Ye(e, t)
				}, [
					o("span", null, E(e.definition.name), 1),
					ke(e) ? (x(), a("strong", ln, E(me(ke(e).value.value, e.definition)), 1)) : (x(), a("strong", un, "—")),
					o("small", { class: h(["measurement-member__comparison", `measurement-member__comparison--${Ie(e).tone}`]) }, E(Ie(e).label), 3)
				], 14, cn))), 128))])) : i("", !0),
				o("div", dn, [o("div", fn, [o("div", null, [
					s[2] ||= o("span", { class: "measurement-eyebrow" }, "Trend", -1),
					o("strong", null, E(ce.value), 1),
					B.value.chart_mode !== "all" && V.value.length > 1 ? (x(), a("small", {
						key: 0,
						class: h(["measurement-compare-hint", { "measurement-compare-hint--error": T.value }])
					}, E(T.value || "Shift-click matching units to compare"), 3)) : i("", !0)
				]), J.value.series.length > 1 || J.value.targets.length ? (x(), a("div", pn, [(x(!0), a(e, null, w(J.value.series, (e) => (x(), a("span", { key: e.definition.id }, [
					o("i", { style: g({ background: e.color }) }, null, 4),
					l(E(e.definition.short_name || e.definition.name) + " ", 1),
					J.value.series.length > 1 && Y.value ? (x(), a("b", mn, E(Le(e.definition) ? me(Le(e.definition).value, e.definition) : "—"), 1)) : i("", !0)
				]))), 128)), (x(!0), a(e, null, w(J.value.targets, (e) => (x(), a("span", {
					key: `target-${e.definitionId}`,
					class: "measurement-target-label"
				}, [o("i", { style: g({ background: e.color }) }, null, 4), l(E(e.label), 1)]))), 128))])) : i("", !0)]), (x(), a("svg", {
					ref_key: "chartSvg",
					ref: k,
					class: "measurement-chart",
					viewBox: `0 0 ${J.value.width} ${J.value.height}`,
					role: "img",
					tabindex: "0",
					"aria-label": `${B.value.name} trend. Hover to preview, click to pin, click again to resume preview, and use arrow keys to move between events.`,
					onPointermove: Be,
					onPointerleave: He,
					onClick: Ve,
					onKeydown: We
				}, [
					(x(!0), a(e, null, w(J.value.targets, (t) => (x(), a(e, { key: `target-range-${t.definitionId}` }, [
						o("rect", {
							x: J.value.plot.left,
							y: Math.min(t.top, t.bottom),
							width: J.value.plot.right - J.value.plot.left,
							height: Math.abs(t.bottom - t.top),
							fill: t.color,
							class: "measurement-target-band"
						}, null, 8, gn),
						t.lowY === null ? i("", !0) : (x(), a("line", {
							key: 0,
							x1: J.value.plot.left,
							x2: J.value.plot.right,
							y1: t.lowY,
							y2: t.lowY,
							stroke: t.color,
							class: "measurement-target-boundary"
						}, null, 8, _n)),
						t.highY === null ? i("", !0) : (x(), a("line", {
							key: 1,
							x1: J.value.plot.left,
							x2: J.value.plot.right,
							y1: t.highY,
							y2: t.highY,
							stroke: t.color,
							class: "measurement-target-boundary"
						}, null, 8, vn))
					], 64))), 128)),
					(x(!0), a(e, null, w(J.value.yTicks, (t) => (x(), a(e, { key: `y-${t.y}` }, [o("line", {
						x1: J.value.plot.left,
						x2: J.value.plot.right,
						y1: t.y,
						y2: t.y,
						class: "measurement-grid-line"
					}, null, 8, yn), o("text", {
						x: J.value.plot.left - 8,
						y: t.y + 4,
						"text-anchor": "end",
						class: "measurement-axis-label"
					}, E(t.label), 9, bn)], 64))), 128)),
					q.value[0]?.definition.display_unit ? (x(), a("text", xn, E(q.value[0].definition.display_unit), 1)) : i("", !0),
					(x(!0), a(e, null, w(J.value.xTicks, (e) => (x(), a("text", {
						key: `x-${e.x}`,
						x: e.x,
						y: J.value.height - 10,
						"text-anchor": e.anchor,
						class: "measurement-axis-label"
					}, E(e.label), 9, Sn))), 128)),
					(x(!0), a(e, null, w(J.value.series, (t) => (x(), a(e, { key: t.definition.id }, [t.points.length > 1 ? (x(), a("path", {
						key: 0,
						d: t.path,
						fill: "none",
						stroke: t.color,
						"stroke-width": "2.5",
						"stroke-linecap": "round",
						"stroke-linejoin": "round"
					}, null, 8, Cn)) : i("", !0), (x(!0), a(e, null, w(t.points, (e) => (x(), a("g", { key: `${t.definition.id}-${e.eventId}` }, [e.eventId === Y.value?.id ? (x(), a("circle", {
						key: 0,
						cx: e.x,
						cy: e.y,
						r: "6",
						fill: "var(--card-color, var(--color-surface-1, #1d1d20))",
						stroke: t.color,
						"stroke-width": "2",
						class: "measurement-selected-point"
					}, null, 8, wn)) : i("", !0), o("circle", {
						cx: e.x,
						cy: e.y,
						r: "3",
						fill: t.color
					}, null, 8, Tn)]))), 128))], 64))), 128)),
					Re.value === null ? i("", !0) : (x(), a("line", {
						key: 1,
						x1: Re.value,
						x2: Re.value,
						y1: J.value.plot.top,
						y2: J.value.plot.bottom,
						class: "measurement-cursor"
					}, null, 8, En)),
					J.value.series.length ? i("", !0) : (x(), a("text", {
						key: 2,
						x: J.value.width / 2,
						y: J.value.height / 2,
						"text-anchor": "middle",
						class: "measurement-empty-chart"
					}, "No measurements yet", 8, Dn))
				], 40, hn))]),
				o("div", On, [o("div", kn, [s[3] ||= o("span", { class: "measurement-eyebrow" }, "History", -1), o("strong", null, E(G.value.length) + " events", 1)]), G.value.length ? (x(), a("div", An, [(x(!0), a(e, null, w(re.value, (n) => (x(), a("article", {
					key: n.id,
					class: "measurement-history-row"
				}, [
					o("div", null, [o("strong", null, E(he(n.measured_at)), 1), o("span", null, [l(E(_e(n)), 1), n.notes ? (x(), a(e, { key: 0 }, [l(" · " + E(n.notes), 1)], 64)) : i("", !0)])]),
					o("div", jn, [(x(!0), a(e, null, w(ve(n), (e) => (x(), a("span", { key: e.value.id }, [l(E(e.definition.short_name || e.definition.name) + " ", 1), o("strong", null, E(me(e.value.value, e.definition)), 1)]))), 128)), ye(n) ? (x(), a("span", Mn, "+" + E(ye(n)) + " more", 1)) : i("", !0)]),
					t.allowDelete ? (x(), r(O(ie), {
						key: 0,
						onPositiveClick: (e) => d("delete", n)
					}, {
						trigger: M(() => [u(O(I), {
							quaternary: "",
							circle: "",
							size: "small",
							type: "error",
							loading: t.deletingId === n.id,
							"aria-label": "Delete measurement event"
						}, {
							icon: M(() => [u(O(z), { component: O(Ze) }, null, 8, ["component"])]),
							_: 1
						}, 8, ["loading"])]),
						default: M(() => [s[4] ||= l(" Delete this complete measurement event? ", -1)]),
						_: 2
					}, 1032, ["onPositiveClick"])) : i("", !0)
				]))), 128)), K.value ? (x(), a("button", {
					key: 0,
					type: "button",
					class: "measurement-history__view-all",
					onClick: s[0] ||= (e) => D.value = !0
				}, " View all · " + E(G.value.length), 1)) : i("", !0)])) : (x(), a("div", Nn, "No events in this group yet."))])
			])) : i("", !0)])) : t.loading ? (x(), a("div", Pn, "Loading measurements…")) : (x(), a("div", Fn, "No measurement groups available.")), u(O(te), {
				show: D.value,
				"onUpdate:show": s[1] ||= (e) => D.value = e,
				placement: "right",
				width: "min(620px, 100vw)"
			}, {
				default: M(() => [u(O(ne), {
					title: `${B.value?.name ?? "Measurement"} history`,
					closable: ""
				}, {
					default: M(() => [o("div", In, [(x(!0), a(e, null, w(ae.value, (n) => (x(), a("section", {
						key: n.label,
						class: "measurement-history-month"
					}, [o("header", null, E(n.label), 1), o("div", Ln, [(x(!0), a(e, null, w(n.events, (n) => (x(), a("article", {
						key: n.id,
						class: "measurement-history-row"
					}, [
						o("div", null, [o("strong", null, E(he(n.measured_at)), 1), o("span", null, [l(E(_e(n)), 1), n.notes ? (x(), a(e, { key: 0 }, [l(" · " + E(n.notes), 1)], 64)) : i("", !0)])]),
						o("div", Rn, [(x(!0), a(e, null, w(W(n), (e) => (x(), a("span", { key: e.value.id }, [l(E(e.definition.short_name || e.definition.name) + " ", 1), o("strong", null, E(me(e.value.value, e.definition)), 1)]))), 128))]),
						t.allowDelete ? (x(), r(O(ie), {
							key: 0,
							onPositiveClick: (e) => d("delete", n)
						}, {
							trigger: M(() => [u(O(I), {
								quaternary: "",
								circle: "",
								size: "small",
								type: "error",
								loading: t.deletingId === n.id,
								"aria-label": "Delete measurement event"
							}, {
								icon: M(() => [u(O(z), { component: O(Ze) }, null, 8, ["component"])]),
								_: 1
							}, 8, ["loading"])]),
							default: M(() => [s[5] ||= l(" Delete this complete measurement event? ", -1)]),
							_: 2
						}, 1032, ["onPositiveClick"])) : i("", !0)
					]))), 128))])]))), 128))])]),
					_: 1
				}, 8, ["title"])]),
				_: 1
			}, 8, ["show"])]),
			_: 1
		}, 8, ["show"]));
	}
}), [["__scopeId", "data-v-be72631d"]]), Hn = {
	key: 0,
	class: "ak-measurement-event-form"
}, Un = { class: "ak-measurement-event-section" }, Wn = { class: "ak-measurement-group-shell" }, Gn = ["disabled"], Kn = [
	"aria-selected",
	"title",
	"onClick"
], qn = ["disabled"], Jn = { key: 0 }, Yn = { class: "ak-measurement-unit-input" }, Xn = ["onUpdate:modelValue", "step"], Zn = ["aria-expanded"], Qn = { key: 0 }, $n = { class: "ak-measurement-event-meta" }, er = {
	key: 1,
	class: "ak-measurement-event-empty"
}, tr = { class: "ak-measurement-event-actions" }, nr = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "MeasurementEventModal",
	props: {
		show: { type: Boolean },
		repository: {},
		saving: {
			type: Boolean,
			default: !1
		},
		initialGroupId: { default: null }
	},
	emits: ["update:show", "submit"],
	setup(t, { emit: s }) {
		let c = t, d = s, f = C(null), p = C(!1), g = S({}), y = S({
			measured_at: "",
			source: "manual",
			notes: ""
		}), b = C(null), T = C(!1), D = C(!1), k = {
			weight: {
				label: "Weight",
				icon: Ge
			},
			body_dimensions: {
				label: "Body",
				icon: he
			},
			blood_pressure: {
				label: "BP",
				icon: Me
			},
			resting_heart_rate: {
				label: "Resting HR",
				icon: We
			},
			temperature: {
				label: "Temperature",
				icon: Xe
			}
		};
		function ee(e) {
			return e.members.filter((e) => !e.definition.hidden).sort((e, t) => (e.definition.display_order ?? e.sort_order) - (t.definition.display_order ?? t.sort_order));
		}
		let P = n(() => c.repository.groups.filter((e) => {
			let t = ee(e), n = e.members.some((e) => e.required && e.definition.hidden);
			return t.length > 0 && !n;
		}).sort((e, t) => e.sort_order - t.sort_order)), F = n(() => P.value.find((e) => e.id === f.value) ?? P.value[0] ?? null), I = n(() => F.value ? ee(F.value) : []), L = n(() => I.value.filter((e) => e.required)), te = n(() => I.value.filter((e) => !e.required)), ne = n(() => L.value.length && !p.value ? L.value : I.value);
		function R() {
			let e = /* @__PURE__ */ new Date();
			return (/* @__PURE__ */ new Date(e.getTime() - e.getTimezoneOffset() * 6e4)).toISOString().slice(0, 16);
		}
		function B(e) {
			if (e == null) return null;
			let t = typeof e == "string" ? e.trim() : e;
			if (t === "") return null;
			let n = Number(t);
			return Number.isFinite(n) ? n : null;
		}
		function V() {
			return I.value.flatMap((e) => {
				let t = B(g[e.definition.id]);
				return t === null ? [] : [{
					definition_id: e.definition.id,
					value: t,
					provenance: "manual"
				}];
			});
		}
		let H = n(() => {
			let e = V();
			return !!(F.value && y.measured_at && e.length && L.value.every((t) => e.some((e) => e.definition_id === t.definition.id)));
		});
		function U() {
			Object.keys(g).forEach((e) => delete g[Number(e)]);
		}
		function W() {
			f.value = (P.value.find((e) => e.id === c.initialGroupId) ?? P.value.find((e) => e.key === "weight") ?? P.value[0])?.id ?? null, U(), y.measured_at = R(), y.source = "manual", y.notes = "", p.value = !1;
		}
		function G(e) {
			f.value = e, U(), p.value = !1;
		}
		function re() {
			d("update:show", !1);
		}
		function ie() {
			!F.value || !H.value || d("submit", {
				group_id: F.value.id,
				values: V(),
				measured_at: new Date(y.measured_at).toISOString(),
				source: y.source.trim() || "manual",
				notes: y.notes.trim() || null
			});
		}
		function ae(e) {
			return k[e.key] ?? {
				label: e.name,
				icon: Be
			};
		}
		function oe() {
			let e = b.value;
			if (!e) {
				T.value = !1, D.value = !1;
				return;
			}
			let t = Math.max(0, e.scrollWidth - e.clientWidth);
			T.value = e.scrollLeft > 2, D.value = e.scrollLeft < t - 2;
		}
		function q(e) {
			let t = b.value;
			t && t.scrollBy({
				left: e * Math.max(180, t.clientWidth * .72),
				behavior: "smooth"
			});
		}
		let se = null;
		return j(() => c.show, async (e) => {
			e && (W(), await m(), b.value?.querySelector("[aria-selected=\"true\"]")?.scrollIntoView({
				behavior: "auto",
				block: "nearest",
				inline: "nearest"
			}), oe());
		}), j(P, (e) => {
			e.some((e) => e.id === f.value) || (f.value = e[0]?.id ?? null, U(), p.value = !1);
		}), j(b, (e, t) => {
			t && se?.unobserve(t), e && se?.observe(e), m(oe);
		}), v(() => {
			se = new ResizeObserver(oe), b.value && se.observe(b.value);
		}), _(() => se?.disconnect()), (n, s) => (x(), r(O(K), {
			show: t.show,
			preset: "card",
			closable: "",
			title: "Log measurement event",
			class: "ak-measurement-event-modal",
			"onUpdate:show": s[6] ||= (e) => d("update:show", e)
		}, {
			default: M(() => [P.value.length ? (x(), a("div", Hn, [
				o("section", Un, [s[7] ||= o("span", { class: "ak-measurement-event-label" }, "Group", -1), o("div", Wn, [
					o("button", {
						type: "button",
						class: "ak-measurement-group-nav",
						disabled: !T.value,
						"aria-label": "Previous measurement groups",
						onClick: s[0] ||= (e) => q(-1)
					}, [u(O(z), { component: O(ye) }, null, 8, ["component"])], 8, Gn),
					o("div", {
						ref_key: "groupScroller",
						ref: b,
						class: "ak-measurement-group-picker",
						role: "tablist",
						"aria-label": "Measurement group",
						onScroll: oe
					}, [(x(!0), a(e, null, w(P.value, (e) => (x(), a("button", {
						key: e.id,
						type: "button",
						role: "tab",
						class: h(["ak-measurement-group-option", { "ak-measurement-group-option--active": e.id === f.value }]),
						"aria-selected": e.id === f.value,
						title: e.name,
						onClick: (t) => G(e.id)
					}, [u(O(z), { component: ae(e).icon }, null, 8, ["component"]), o("span", null, E(ae(e).label), 1)], 10, Kn))), 128))], 544),
					o("button", {
						type: "button",
						class: "ak-measurement-group-nav",
						disabled: !D.value,
						"aria-label": "Next measurement groups",
						onClick: s[1] ||= (e) => q(1)
					}, [u(O(z), { component: O(be) }, null, 8, ["component"])], 8, qn)
				])]),
				o("div", { class: h(["ak-measurement-event-values", { "ak-measurement-event-values--single": ne.value.length === 1 }]) }, [(x(!0), a(e, null, w(ne.value, (e) => (x(), a("label", { key: e.definition.id }, [o("span", null, [l(E(e.definition.name), 1), e.required ? (x(), a("b", Jn, " *")) : i("", !0)]), o("div", Yn, [N(o("input", {
					"onUpdate:modelValue": (t) => g[e.definition.id] = t,
					class: "ak-measurement-native-input ak-measurement-native-input--mono",
					type: "number",
					step: 10 ** -e.definition.decimals
				}, null, 8, Xn), [[A, g[e.definition.id]]]), o("small", null, E(e.definition.display_unit), 1)])]))), 128))], 2),
				L.value.length && te.value.length ? (x(), a("button", {
					key: 0,
					type: "button",
					class: "ak-measurement-more",
					"aria-expanded": p.value,
					onClick: s[2] ||= (e) => p.value = !p.value
				}, [
					u(O(z), {
						component: O(fe),
						class: h({ "ak-measurement-more__icon--open": p.value })
					}, null, 8, ["component", "class"]),
					o("span", null, E(p.value ? "Show only required" : "Add more parameters"), 1),
					p.value ? i("", !0) : (x(), a("small", Qn, E(te.value.length), 1))
				], 8, Zn)) : i("", !0),
				o("div", $n, [o("label", null, [s[8] ||= o("span", null, "Date & time", -1), N(o("input", {
					"onUpdate:modelValue": s[3] ||= (e) => y.measured_at = e,
					class: "ak-measurement-native-input ak-measurement-native-input--mono",
					type: "datetime-local"
				}, null, 512), [[A, y.measured_at]])]), o("label", null, [s[9] ||= o("span", null, "Source", -1), N(o("input", {
					"onUpdate:modelValue": s[4] ||= (e) => y.source = e,
					class: "ak-measurement-native-input",
					placeholder: "manual"
				}, null, 512), [[A, y.source]])])]),
				o("label", null, [s[10] ||= o("span", null, "Notes", -1), N(o("input", {
					"onUpdate:modelValue": s[5] ||= (e) => y.notes = e,
					class: "ak-measurement-native-input",
					placeholder: "Optional context"
				}, null, 512), [[A, y.notes]])])
			])) : (x(), a("p", er, "No visible measurement groups are available.")), o("div", tr, [u($, { onClick: re }, {
				default: M(() => [...s[11] ||= [l("Cancel", -1)]]),
				_: 1
			}), u(Q, {
				loading: t.saving,
				disabled: !H.value,
				onClick: ie
			}, {
				icon: M(() => [u(O(z), { component: O(fe) }, null, 8, ["component"])]),
				default: M(() => [s[12] ||= l(" Log ", -1)]),
				_: 1
			}, 8, ["loading", "disabled"])])]),
			_: 1
		}, 8, ["show"]));
	}
}), [["__scopeId", "data-v-4fc0e0a4"]]), rr = {
	key: 0,
	style: {
		"margin-bottom": "8px",
		padding: "6px 10px",
		background: "rgba(99, 226, 183, 0.05)",
		border: "1px solid #2a3a2a",
		"border-radius": "6px"
	}
}, ir = {
	key: 0,
	style: {
		"font-size": "var(--inator-font-control)",
		color: "#ccc"
	}
}, ar = /* @__PURE__ */ d({
	__name: "BatchActionBar",
	props: {
		selected: {},
		items: {},
		keyField: { default: "id" },
		loginField: { default: "login" },
		results: { default: () => [] },
		busy: {
			type: Boolean,
			default: !1
		}
	},
	emits: ["update:selected", "show-log"],
	setup(t, { emit: s }) {
		let c = t, d = s, f = de(), p = n(() => c.selected.length);
		function m(e) {
			d("update:selected", e);
		}
		function h() {
			m(c.items.map((e) => e[c.keyField]));
		}
		function g() {
			m([]);
		}
		async function _(e, t) {
			try {
				await navigator.clipboard.writeText(e), f.success(`${t} (${e.split("\n").filter(Boolean).length}) copied`);
			} catch {
				let n = document.createElement("textarea");
				n.value = e, document.body.appendChild(n), n.select(), document.execCommand("copy"), document.body.removeChild(n), f.success(`${t} copied`);
			}
		}
		function v() {
			let e = new Map(c.items.map((e) => [e[c.keyField], e])), t = c.selected.map((t) => e.get(t)?.[c.loginField]).filter(Boolean).sort();
			if (!t.length) {
				f.warning("Nothing to copy");
				return;
			}
			_(t.join("\n"), "Logins");
		}
		function y(e) {
			let t = c.results.filter((t) => t.type === e).map((e) => e.account_id).filter((e) => e != null);
			if (!t.length) {
				f.info(`No ${e === "success" ? "OK" : "failed"} results`);
				return;
			}
			m(t), f.info(`Selected ${t.length} ${e === "success" ? "OK" : "failed"}`);
		}
		function b(e) {
			let t = c.results.filter((t) => t.type === e).map((e) => e.login || (e.account_id ? `ID ${e.account_id}` : "")).filter(Boolean).sort();
			if (!t.length) {
				f.info(`No ${e === "success" ? "OK" : "failed"} results`);
				return;
			}
			_(t.join("\n"), `${e === "success" ? "OK" : "Failed"} logins`);
		}
		let S = n(() => (c.results?.length ?? 0) > 0);
		return (n, s) => p.value > 0 || S.value ? (x(), a("div", rr, [u(O(q), {
			size: "small",
			align: "center",
			"wrap-item": !1,
			wrap: ""
		}, {
			default: M(() => [
				p.value > 0 ? (x(), a("span", ir, E(p.value) + " selected", 1)) : i("", !0),
				p.value < t.items.length ? (x(), r(O(I), {
					key: 1,
					size: "small",
					quaternary: "",
					disabled: t.busy || t.items.length === 0,
					onClick: h
				}, {
					default: M(() => [...s[4] ||= [l(" Select All ", -1)]]),
					_: 1
				}, 8, ["disabled"])) : i("", !0),
				p.value > 0 ? (x(), r(O(I), {
					key: 2,
					size: "small",
					quaternary: "",
					disabled: t.busy,
					onClick: v
				}, {
					default: M(() => [...s[5] ||= [l(" Copy Logins ", -1)]]),
					_: 1
				}, 8, ["disabled"])) : i("", !0),
				p.value > 0 ? (x(), r(O(I), {
					key: 3,
					size: "small",
					quaternary: "",
					disabled: t.busy,
					onClick: g
				}, {
					default: M(() => [...s[6] ||= [l(" Clear ", -1)]]),
					_: 1
				}, 8, ["disabled"])) : i("", !0),
				T(n.$slots, "default", {
					selected: t.selected,
					busy: t.busy
				}),
				S.value ? (x(), a(e, { key: 4 }, [
					s[10] ||= o("span", { style: {
						"border-left": "1px solid #444",
						height: "18px",
						margin: "0 4px"
					} }, null, -1),
					u(O(I), {
						size: "small",
						quaternary: "",
						disabled: t.busy,
						onClick: s[0] ||= (e) => n.$emit("show-log")
					}, {
						default: M(() => [l(" Show Log (" + E(t.results.length) + ") ", 1)]),
						_: 1
					}, 8, ["disabled"]),
					u(O(I), {
						size: "small",
						quaternary: "",
						disabled: t.busy,
						onClick: s[1] ||= (e) => y("success")
					}, {
						default: M(() => [...s[7] ||= [l(" Select OK ", -1)]]),
						_: 1
					}, 8, ["disabled"]),
					u(O(I), {
						size: "small",
						quaternary: "",
						disabled: t.busy,
						onClick: s[2] ||= (e) => y("fail")
					}, {
						default: M(() => [...s[8] ||= [l(" Select Failed ", -1)]]),
						_: 1
					}, 8, ["disabled"]),
					u(O(I), {
						size: "small",
						quaternary: "",
						disabled: t.busy,
						onClick: s[3] ||= (e) => b("fail")
					}, {
						default: M(() => [...s[9] ||= [l(" Copy Failed ", -1)]]),
						_: 1
					}, 8, ["disabled"])
				], 64)) : i("", !0)
			]),
			_: 3
		})])) : i("", !0);
	}
}), or = {
	key: 0,
	style: { "margin-top": "12px" }
}, sr = { style: { "font-size": "var(--inator-font-control)" } }, cr = { style: { color: "#18a058" } }, lr = {
	key: 0,
	style: { color: "#d03050" }
}, ur = /* @__PURE__ */ d({
	__name: "BatchRunner",
	props: {
		selected: {},
		action: {},
		concurrency: { default: void 0 },
		items: {},
		actions: {},
		running: {
			type: Boolean,
			default: !1
		},
		progress: { default: null },
		lastResult: { default: null },
		results: { default: () => [] },
		showSelectByLogin: {
			type: Boolean,
			default: !1
		},
		showConfigure: {
			type: Boolean,
			default: !1
		},
		keyField: { default: "id" },
		loginField: { default: "login" },
		minConcurrency: { default: 1 },
		maxConcurrency: { default: 20 }
	},
	emits: [
		"update:selected",
		"update:action",
		"update:concurrency",
		"run",
		"cancel",
		"configure-actions",
		"show-log"
	],
	setup(e, { emit: t }) {
		let s = e, c = t, d = de(), f = () => c("update:selected", s.items.map((e) => e[s.keyField])), p = n(() => !s.action || s.selected.length === 0), m = n(() => {
			let e = s.progress;
			return !e || e.total === 0 ? 0 : Math.round(e.current / e.total * 100);
		}), h = n(() => !!s.running || s.progress && s.progress.total > 0), _ = C(!1), v = C("");
		function y() {
			let e = new Set(s.selected);
			v.value = s.items.filter((t) => e.has(t[s.keyField])).map((e) => e[s.loginField]).join("\n"), _.value = !0;
		}
		function b() {
			let e = v.value.split("\n").map((e) => e.trim()).filter(Boolean), t = new Set(e.map((e) => e.split(":")[0].toLowerCase())), n = s.items.filter((e) => t.has(String(e[s.loginField] ?? "").toLowerCase()));
			c("update:selected", n.map((e) => e[s.keyField])), _.value = !1, v.value = "", n.length > 0 ? d.success(`Selected ${n.length} accounts`) : d.warning("No matching accounts found");
		}
		async function S(e, t) {
			try {
				await navigator.clipboard.writeText(e), d.success(`${t} copied`);
			} catch {
				let n = document.createElement("textarea");
				n.value = e, document.body.appendChild(n), n.select(), document.execCommand("copy"), document.body.removeChild(n), d.success(`${t} copied`);
			}
		}
		function w() {
			let e = s.results.filter((e) => e.type === "fail").map((e) => e.login || (e.account_id ? `ID ${e.account_id}` : "")).filter(Boolean).sort();
			if (!e.length) {
				d.info("No failed results");
				return;
			}
			S(e.join("\n"), `Failed logins (${e.length})`);
		}
		function T(e) {
			let t = s.results.filter((t) => t.type === e).map((e) => e.account_id).filter((e) => e != null);
			if (!t.length) {
				d.info(`No ${e === "success" ? "OK" : "failed"} results`);
				return;
			}
			c("update:selected", t), d.info(`Selected ${t.length} ${e === "success" ? "OK" : "failed"}`);
		}
		let D = n(() => s.results.filter((e) => e.type === "fail").length), k = n(() => s.results.filter((e) => e.type === "success").length);
		return (t, n) => (x(), a("div", null, [
			u(O(q), {
				align: "center",
				size: "small",
				style: {
					padding: "12px",
					border: "1px solid #333",
					"border-radius": "8px",
					background: "rgba(255,255,255,0.02)"
				}
			}, {
				default: M(() => [
					u(O(I), {
						size: "small",
						disabled: e.running,
						onClick: f
					}, {
						default: M(() => [...n[10] ||= [l("Select All", -1)]]),
						_: 1
					}, 8, ["disabled"]),
					e.showSelectByLogin ? (x(), r(O(I), {
						key: 0,
						size: "small",
						disabled: e.running,
						title: "Select by pasting logins",
						onClick: y
					}, {
						default: M(() => [...n[11] ||= [l(" 📋 ", -1)]]),
						_: 1
					}, 8, ["disabled"])) : i("", !0),
					u(O(ce), { size: "small" }, {
						default: M(() => [l(E(e.selected.length) + " selected", 1)]),
						_: 1
					}),
					u(O(oe), {
						value: e.action,
						options: e.actions,
						disabled: e.running,
						filterable: "",
						placeholder: "Action",
						size: "small",
						style: { width: "220px" },
						"max-tag-count": 1,
						"onUpdate:value": n[0] ||= (e) => t.$emit("update:action", e)
					}, null, 8, [
						"value",
						"options",
						"disabled"
					]),
					e.showConfigure ? (x(), r(O(I), {
						key: 1,
						size: "small",
						quaternary: "",
						title: "Configure visible actions",
						onClick: n[1] ||= (e) => t.$emit("configure-actions")
					}, {
						default: M(() => [...n[12] ||= [l(" ⚙ ", -1)]]),
						_: 1
					})) : i("", !0),
					e.concurrency === void 0 ? i("", !0) : (x(), r(O(V), {
						key: 2,
						value: e.concurrency,
						min: e.minConcurrency,
						max: e.maxConcurrency,
						size: "small",
						style: { width: "100px" },
						disabled: e.running,
						"onUpdate:value": n[2] ||= (e) => t.$emit("update:concurrency", e)
					}, {
						prefix: M(() => [...n[13] ||= [l("×", -1)]]),
						_: 1
					}, 8, [
						"value",
						"min",
						"max",
						"disabled"
					])),
					u(O(I), {
						type: "warning",
						size: "small",
						loading: e.running,
						disabled: p.value,
						onClick: n[3] ||= (e) => t.$emit("run")
					}, {
						default: M(() => [...n[14] ||= [l(" Run Batch ", -1)]]),
						_: 1
					}, 8, ["loading", "disabled"]),
					e.running ? (x(), r(O(I), {
						key: 3,
						type: "error",
						size: "small",
						onClick: n[4] ||= (e) => t.$emit("cancel")
					}, {
						default: M(() => [...n[15] ||= [l(" Cancel ", -1)]]),
						_: 1
					})) : i("", !0)
				]),
				_: 1
			}),
			h.value ? (x(), a("div", or, [
				u(O(q), {
					align: "center",
					size: "small"
				}, {
					default: M(() => [o("span", sr, [
						l(E(e.progress?.current ?? 0) + "/" + E(e.progress?.total ?? 0) + " — ", 1),
						o("span", cr, E(e.progress?.succeeded ?? 0) + " ok", 1),
						(e.progress?.failed ?? 0) > 0 ? (x(), a("span", lr, " / " + E(e.progress?.failed) + " failed ", 1)) : i("", !0)
					]), (e.progress?.total ?? 0) > 0 ? (x(), r(O(ae), {
						key: 0,
						type: "line",
						percentage: m.value,
						"show-indicator": !1,
						style: {
							flex: "1",
							"min-width": "200px"
						}
					}, null, 8, ["percentage"])) : i("", !0)]),
					_: 1
				}),
				e.lastResult ? (x(), a("div", {
					key: 0,
					style: g([{
						"margin-top": "4px",
						"font-size": "var(--inator-font-body)",
						overflow: "hidden",
						"text-overflow": "ellipsis",
						"white-space": "nowrap"
					}, { color: e.lastResult.type === "success" ? "#18a058" : "#d03050" }])
				}, E(e.lastResult.login || `ID ${e.lastResult.account_id}`) + ": " + E(e.lastResult.type === "success" ? "✓" : `✗ ${e.lastResult.error || ""}`), 5)) : i("", !0),
				e.results.length > 0 ? (x(), r(O(q), {
					key: 1,
					size: "small",
					style: { "margin-top": "6px" }
				}, {
					default: M(() => [
						u(O(I), {
							size: "tiny",
							quaternary: "",
							onClick: n[5] ||= (e) => t.$emit("show-log")
						}, {
							default: M(() => [l(" Full Log (" + E(e.results.length) + ") ", 1)]),
							_: 1
						}),
						!e.running && D.value > 0 ? (x(), r(O(le), { key: 0 }, {
							trigger: M(() => [u(O(I), {
								size: "tiny",
								quaternary: "",
								onClick: w
							}, {
								default: M(() => [...n[16] ||= [l("📋", -1)]]),
								_: 1
							})]),
							default: M(() => [n[17] ||= l(" Copy failed logins ", -1)]),
							_: 1
						})) : i("", !0),
						!e.running && D.value > 0 ? (x(), r(O(le), { key: 1 }, {
							trigger: M(() => [u(O(I), {
								size: "tiny",
								quaternary: "",
								onClick: n[6] ||= (e) => T("fail")
							}, {
								default: M(() => [...n[18] ||= [l("✗", -1)]]),
								_: 1
							})]),
							default: M(() => [n[19] ||= l(" Select failed ", -1)]),
							_: 1
						})) : i("", !0),
						!e.running && k.value > 0 ? (x(), r(O(le), { key: 2 }, {
							trigger: M(() => [u(O(I), {
								size: "tiny",
								quaternary: "",
								onClick: n[7] ||= (e) => T("success")
							}, {
								default: M(() => [...n[20] ||= [l("✓", -1)]]),
								_: 1
							})]),
							default: M(() => [n[21] ||= l(" Select succeeded ", -1)]),
							_: 1
						})) : i("", !0)
					]),
					_: 1
				})) : i("", !0)
			])) : i("", !0),
			u(O(K), {
				show: _.value,
				"onUpdate:show": n[9] ||= (e) => _.value = e,
				preset: "card",
				title: "Select by login",
				style: { width: "420px" }
			}, {
				default: M(() => [u(O(B), {
					value: v.value,
					"onUpdate:value": n[8] ||= (e) => v.value = e,
					type: "textarea",
					placeholder: "login\nlogin:password\nlogin2:password2",
					rows: 10,
					style: { "font-family": "monospace" }
				}, null, 8, ["value"]), u(O(I), {
					type: "primary",
					size: "small",
					onClick: b,
					style: { "margin-top": "8px" },
					block: ""
				}, {
					default: M(() => [...n[22] ||= [l(" Select matching ", -1)]]),
					_: 1
				})]),
				_: 1
			}, 8, ["show"])
		]));
	}
}), dr = /* @__PURE__ */ d({
	__name: "InatorLogo",
	props: {
		name: {},
		color: { default: "var(--color-brand, #ffffff)" },
		size: { default: 18 },
		sup: { default: "3000" },
		supColor: { default: "#f2c97d" }
	},
	setup(e) {
		let t = Math.max(9, Math.round(e.size * .55));
		return (n, r) => (x(), a("span", {
			class: "inator-logo",
			style: g({
				fontFamily: "'JetBrains Mono', 'Courier New', Courier, ui-monospace, monospace",
				fontWeight: 700,
				fontSize: e.size + "px",
				letterSpacing: "-0.5px",
				lineHeight: 1.1,
				display: "inline-flex",
				alignItems: "flex-start",
				gap: 0
			})
		}, [
			o("span", { style: g({ color: e.color }) }, E(e.name), 5),
			r[0] ||= o("span", { style: { color: "#e2e3e5" } }, "inator", -1),
			o("sup", { style: g({
				fontSize: O(t) + "px",
				color: e.supColor,
				marginLeft: "2px",
				marginTop: "1px"
			}) }, E(e.sup), 5)
		], 4));
	}
}), fr = { class: "ak-card" }, pr = { class: "ak-card-head" }, mr = {
	key: 0,
	class: "ak-eyebrow"
}, hr = {
	key: 1,
	class: "ak-headline"
}, gr = {
	key: 2,
	class: "ak-tagline"
}, _r = {
	key: 0,
	class: "ak-card-footer"
}, vr = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "AuthCard",
	props: {
		eyebrow: {},
		headline: {},
		tagline: {}
	},
	setup(e) {
		return (t, n) => (x(), a("section", fr, [
			o("header", pr, [
				T(t.$slots, "brand", {}, void 0, !0),
				e.eyebrow ? (x(), a("div", mr, E(e.eyebrow), 1)) : i("", !0),
				e.headline ? (x(), a("h1", hr, E(e.headline), 1)) : i("", !0),
				e.tagline ? (x(), a("p", gr, E(e.tagline), 1)) : i("", !0)
			]),
			T(t.$slots, "default", {}, void 0, !0),
			t.$slots.footer ? (x(), a("footer", _r, [T(t.$slots, "footer", {}, void 0, !0)])) : i("", !0)
		]));
	}
}), [["__scopeId", "data-v-84121c08"]]), yr = { class: "stage" }, br = { class: "card-wrap" }, xr = { class: "brand-footer-wrap" }, Sr = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "AuthLayout",
	setup(e) {
		return (e, t) => (x(), a("div", yr, [o("div", br, [T(e.$slots, "default", {}, void 0, !0)]), o("footer", xr, [u(_t)])]));
	}
}), [["__scopeId", "data-v-1a8b5e70"]]), Cr = {
	key: 0,
	class: "ak-auth-backdrop__field ak-auth-backdrop__money"
}, wr = {
	key: 1,
	class: "ak-auth-backdrop__field ak-auth-backdrop__mail"
}, Tr = {
	key: 2,
	class: "ak-auth-backdrop__field ak-auth-backdrop__movie"
}, Er = {
	key: 3,
	class: "ak-auth-backdrop__field ak-auth-backdrop__todo"
}, Dr = {
	key: 4,
	class: "ak-auth-backdrop__field ak-auth-backdrop__steam"
}, Or = {
	key: 5,
	class: "ak-auth-backdrop__field ak-auth-backdrop__dash"
}, kr = {
	key: 6,
	class: "ak-auth-backdrop__trace",
	viewBox: "0 0 1440 900",
	preserveAspectRatio: "none"
}, Ar = {
	key: 0,
	d: "M0 492h205l46-86 62 176 57-244 66 154h210l52-65 60 118 55-190 61 137h566"
}, jr = {
	key: 1,
	d: "M0 492h300l38-48 42 97 48-168 54 119h222l42-61 47 110 51-190 55 141h541"
}, Mr = {
	key: 7,
	class: "ak-auth-backdrop__network",
	viewBox: "0 0 1440 900",
	preserveAspectRatio: "none"
}, Nr = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "AuthBackdrop",
	props: { variant: {} },
	setup(t) {
		let n = Array.from({ length: 30 }, (e, t) => t);
		return (r, i) => (x(), a("div", {
			class: h(["ak-auth-backdrop", `ak-auth-backdrop--${t.variant}`]),
			"aria-hidden": "true"
		}, [
			i[7] ||= o("div", { class: "ak-auth-backdrop__glow" }, null, -1),
			t.variant === "money" ? (x(), a("div", Cr, [(x(), a(e, null, w(/* @__PURE__ */ "$.€.₴.¥.₿.₮.£.₪.₩.¢.$.€.₴.¥.₿.₮.£.₪.₩.¢.$.€.₴.¥.₿.₮.£.₪.₩.¢".split("."), (e, t) => o("span", { key: t }, E(e), 1)), 64))])) : t.variant === "mail" ? (x(), a("div", wr, [(x(!0), a(e, null, w(O(n), (e) => (x(), a("span", { key: e }, [...i[0] ||= [o("i", null, null, -1)]]))), 128))])) : t.variant === "movie" ? (x(), a("div", Tr, [(x(!0), a(e, null, w(O(n), (e) => (x(), a("span", { key: e }, [...i[1] ||= [o("i", null, null, -1)]]))), 128))])) : t.variant === "todo" ? (x(), a("div", Er, [(x(!0), a(e, null, w(O(n).slice(0, 16), (e) => (x(), a("span", { key: e }, [...i[2] ||= [
				o("i", null, null, -1),
				l(),
				o("b", null, null, -1)
			]]))), 128))])) : t.variant === "steam" ? (x(), a("div", Dr, [(x(!0), a(e, null, w(O(n).slice(0, 24), (e) => (x(), a("span", { key: e }, [...i[3] ||= [o("i", null, null, -1)]]))), 128))])) : t.variant === "dash" ? (x(), a("div", Or, [(x(!0), a(e, null, w(O(n).slice(0, 20), (e) => (x(), a("span", { key: e }, [...i[4] ||= [
				o("i", null, null, -1),
				o("b", null, null, -1),
				o("em", null, null, -1)
			]]))), 128))])) : t.variant === "fitness" || t.variant === "health" ? (x(), a("svg", kr, [t.variant === "fitness" ? (x(), a("path", Ar)) : (x(), a("path", jr)), i[5] ||= o("path", {
				class: "ak-auth-backdrop__trace-ghost",
				d: "M0 620h250l30-25h190l38 42h210l42-31h230l35 22h415"
			}, null, -1)])) : (x(), a("svg", Mr, [...i[6] ||= [c("<g class=\"ak-auth-backdrop__network-lines\" data-v-0705a3f9><path d=\"M60 170 320 305 520 150 770 340 1010 150 1370 270\" data-v-0705a3f9></path><path d=\"M120 720 350 570 590 730 820 560 1110 720 1350 545\" data-v-0705a3f9></path><path d=\"M320 305 350 570M520 150 590 730M770 340 820 560M1010 150 1110 720\" data-v-0705a3f9></path></g><g class=\"ak-auth-backdrop__network-nodes\" data-v-0705a3f9><circle cx=\"60\" cy=\"170\" r=\"8\" data-v-0705a3f9></circle><circle cx=\"320\" cy=\"305\" r=\"11\" data-v-0705a3f9></circle><circle cx=\"520\" cy=\"150\" r=\"7\" data-v-0705a3f9></circle><circle cx=\"770\" cy=\"340\" r=\"12\" data-v-0705a3f9></circle><circle cx=\"1010\" cy=\"150\" r=\"9\" data-v-0705a3f9></circle><circle cx=\"1370\" cy=\"270\" r=\"7\" data-v-0705a3f9></circle><circle cx=\"120\" cy=\"720\" r=\"7\" data-v-0705a3f9></circle><circle cx=\"350\" cy=\"570\" r=\"10\" data-v-0705a3f9></circle><circle cx=\"590\" cy=\"730\" r=\"8\" data-v-0705a3f9></circle><circle cx=\"820\" cy=\"560\" r=\"11\" data-v-0705a3f9></circle><circle cx=\"1110\" cy=\"720\" r=\"9\" data-v-0705a3f9></circle><circle cx=\"1350\" cy=\"545\" r=\"7\" data-v-0705a3f9></circle></g>", 2)]])),
			i[8] ||= o("div", { class: "ak-auth-backdrop__vignette" }, null, -1)
		], 2));
	}
}), [["__scopeId", "data-v-0705a3f9"]]), Pr = { class: "stage" }, Fr = { class: "card-wrap" }, Ir = { class: "brand-footer-wrap" }, Lr = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "AuthPageTemplate",
	props: {
		logoName: {},
		logoSize: { default: 22 },
		logoColor: { default: void 0 },
		mode: { default: void 0 },
		eyebrow: { default: void 0 },
		headline: { default: void 0 },
		tagline: { default: void 0 },
		versionDisplay: { default: "full" },
		backdrop: { default: void 0 }
	},
	setup(e) {
		let t = e, c = n(() => t.eyebrow ?? (t.mode === "register" ? "create account" : t.mode === "login" ? "sign in" : void 0)), l = n(() => t.headline ?? (t.mode === "register" ? "Create your account" : t.mode === "login" ? "Welcome back" : void 0));
		return (t, n) => (x(), a("div", Pr, [
			T(t.$slots, "background", {}, () => [e.backdrop ? (x(), r(Nr, {
				key: 0,
				variant: e.backdrop
			}, null, 8, ["variant"])) : i("", !0)], !0),
			o("div", Fr, [u(vr, {
				eyebrow: c.value,
				headline: l.value,
				tagline: e.tagline
			}, s({
				brand: M(() => [T(t.$slots, "brand", {}, () => [u(dr, {
					name: e.logoName,
					size: e.logoSize,
					color: e.logoColor
				}, null, 8, [
					"name",
					"size",
					"color"
				])], !0)]),
				default: M(() => [T(t.$slots, "default", {}, void 0, !0)]),
				_: 2
			}, [t.$slots.footer ? {
				name: "footer",
				fn: M(() => [T(t.$slots, "footer", {}, void 0, !0)]),
				key: "0"
			} : void 0]), 1032, [
				"eyebrow",
				"headline",
				"tagline"
			])]),
			o("footer", Ir, [u(_t, { "version-display": e.versionDisplay }, null, 8, ["version-display"])])
		]));
	}
}), [["__scopeId", "data-v-b76da6cf"]]), Rr = [
	"type",
	"value",
	"autocomplete",
	"placeholder"
], zr = { class: "ak-float-label" }, Br = ["title"], Vr = { class: "ak-hint" }, Hr = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "FloatingField",
	props: {
		modelValue: {},
		label: {},
		type: { default: "text" },
		autocomplete: {},
		autoFocus: { type: Boolean },
		mono: { type: Boolean },
		invalid: { type: Boolean },
		hint: {},
		error: {},
		action: {},
		placeholder: {}
	},
	emits: ["update:modelValue"],
	setup(e, { emit: t }) {
		let r = e, s = t, c = k(), l = C(!1), d = C(null), f = n(() => r.modelValue !== "" && r.modelValue != null), p = n(() => !!c.suffix || r.type === "password"), m = n(() => r.type === "password" ? l.value ? "text" : "password" : r.type);
		function _(e) {
			s("update:modelValue", e.target.value);
		}
		return v(() => {
			r.autoFocus && d.value?.focus();
		}), (t, n) => (x(), a("div", null, [o("div", { class: h(["ak-floating", [
			f.value && "ak-has-value",
			e.invalid && "ak-invalid",
			p.value && "ak-has-suffix"
		]]) }, [
			o("input", {
				ref_key: "inputEl",
				ref: d,
				class: h(["ak-float-input", { "ak-mono": e.mono }]),
				type: m.value,
				value: e.modelValue ?? "",
				autocomplete: e.autocomplete,
				placeholder: e.placeholder ?? " ",
				style: g(e.mono ? { letterSpacing: "1px" } : null),
				onInput: _
			}, null, 46, Rr),
			o("span", zr, E(e.label), 1),
			t.$slots.suffix ? T(t.$slots, "suffix", { key: 0 }, void 0, !0) : e.type === "password" ? (x(), a("button", {
				key: 1,
				type: "button",
				class: "ak-float-suffix",
				title: l.value ? "Hide password" : "Show password",
				tabindex: "-1",
				onClick: n[0] ||= (e) => l.value = !l.value
			}, [u(O(z), {
				component: l.value ? O(Y) : O(Ee),
				size: 16
			}, null, 8, ["component"])], 8, Br)) : i("", !0)
		], 2), e.hint || e.error || e.action ? (x(), a("div", {
			key: 0,
			class: h(["ak-field-meta", { "ak-error": e.invalid && e.error }])
		}, [o("span", Vr, E(e.invalid && e.error ? e.error : e.hint), 1), e.action ? (x(), a("a", {
			key: 0,
			class: "ak-action",
			onClick: n[1] ||= (...t) => e.action.onClick && e.action.onClick(...t)
		}, E(e.action.label), 1)) : i("", !0)], 2)) : i("", !0)]));
	}
}), [["__scopeId", "data-v-ff4eb37c"]]), Ur = {
	key: 0,
	class: "ak-generic-error"
}, Wr = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "SignInForm",
	props: {
		loading: {
			type: Boolean,
			default: !1
		},
		error: { default: null },
		submitLabel: { default: "Sign in" }
	},
	emits: ["submit"],
	setup(e, { emit: t }) {
		let r = e, o = t, s = C(""), c = C(""), d = n(() => !!s.value && !!c.value), f = ["wrong-password", "unknown-user"], p = n(() => r.error && !f.includes(r.error) ? r.error : null);
		function m() {
			!d.value || r.loading || o("submit", {
				username: s.value,
				password: c.value
			});
		}
		return (t, n) => (x(), a("form", {
			class: "ak-form",
			onSubmit: P(m, ["prevent"])
		}, [
			u(Hr, {
				modelValue: s.value,
				"onUpdate:modelValue": n[0] ||= (e) => s.value = e,
				label: "Username",
				autocomplete: "username",
				"auto-focus": "",
				invalid: e.error === "unknown-user",
				error: e.error === "unknown-user" ? "No account with that username." : void 0
			}, null, 8, [
				"modelValue",
				"invalid",
				"error"
			]),
			u(Hr, {
				modelValue: c.value,
				"onUpdate:modelValue": n[1] ||= (e) => c.value = e,
				label: "Password",
				type: "password",
				autocomplete: "current-password",
				invalid: e.error === "wrong-password",
				error: e.error === "wrong-password" ? "Wrong password. Try again." : void 0
			}, null, 8, [
				"modelValue",
				"invalid",
				"error"
			]),
			p.value ? (x(), a("div", Ur, E(p.value), 1)) : i("", !0),
			u(Q, {
				class: "ak-form__submit",
				"html-type": "submit",
				disabled: !d.value,
				loading: e.loading
			}, {
				default: M(() => [l(E(e.loading ? "Signing in…" : e.submitLabel), 1)]),
				_: 1
			}, 8, ["disabled", "loading"])
		], 32));
	}
}), [["__scopeId", "data-v-e944cd85"]]);
//#endregion
//#region src/composables/usePasswordStrength.ts
function Gr(e) {
	return n(() => {
		let t = e.value;
		if (!t) return null;
		let n = 0;
		return t.length >= 6 && n++, t.length >= 10 && n++, /[A-Z]/.test(t) && /[a-z]/.test(t) && n++, (/\d/.test(t) || /[^A-Za-z0-9]/.test(t)) && n++, {
			score: n,
			label: [
				"too short",
				"okay",
				"good",
				"strong",
				"great"
			][n],
			color: [
				"var(--ak-danger)",
				"var(--ak-warn)",
				"var(--ak-brand)",
				"var(--ak-success)",
				"var(--ak-success)"
			][n]
		};
	});
}
//#endregion
//#region src/components/auth/PasswordStrengthMeter.vue?vue&type=script&setup=true&lang.ts
var Kr = {
	key: 0,
	class: "ak-strength"
}, qr = { class: "ak-strength-bar" }, Jr = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "PasswordStrengthMeter",
	props: { password: {} },
	setup(e) {
		let t = Gr(D(e, "password"));
		return (e, n) => O(t) ? (x(), a("div", Kr, [o("div", qr, [o("div", {
			class: "ak-strength-bar-fill",
			style: g({
				width: O(t).score / 4 * 100 + "%",
				background: O(t).color
			})
		}, null, 4)]), o("span", {
			class: "ak-strength-label",
			style: g({ color: O(t).color })
		}, E(O(t).label), 5)])) : i("", !0);
	}
}), [["__scopeId", "data-v-3cfc0f70"]]), Yr = {
	key: 2,
	class: "ak-generic-error"
}, Xr = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "SignUpForm",
	props: {
		loading: {
			type: Boolean,
			default: !1
		},
		error: { default: null },
		showInvite: {
			type: Boolean,
			default: !0
		},
		invitePlaceholder: { default: "WI-XXXX-XX" },
		inviteHint: { default: "Ask whoever runs this for one — no public signups." },
		initialInvite: { default: "" },
		showEmail: {
			type: Boolean,
			default: !0
		},
		requireEmail: {
			type: Boolean,
			default: !1
		},
		minPasswordLength: { default: 6 },
		submitLabel: { default: "Create account" }
	},
	emits: ["submit"],
	setup(e, { emit: t }) {
		let s = e, c = t, d = C(s.initialInvite), f = C(""), p = C(""), m = C(""), h = n(() => !(s.showInvite && !d.value || !f.value || s.showEmail && s.requireEmail && !p.value || m.value.length < s.minPasswordLength)), g = [
			"bad-invite",
			"username-taken",
			"invalid-email",
			"weak-password"
		], _ = n(() => s.error && !g.includes(s.error) ? s.error : null);
		function v() {
			!h.value || s.loading || c("submit", {
				invite: d.value,
				username: f.value,
				email: p.value,
				password: m.value
			});
		}
		return (t, n) => (x(), a("form", {
			class: "ak-form",
			onSubmit: P(v, ["prevent"])
		}, [
			e.showInvite ? (x(), r(Hr, {
				key: 0,
				modelValue: d.value,
				"onUpdate:modelValue": n[0] ||= (e) => d.value = e,
				label: "Invite code",
				mono: "",
				invalid: e.error === "bad-invite",
				hint: e.error === "bad-invite" ? void 0 : e.inviteHint,
				error: e.error === "bad-invite" ? "That invite code doesn't exist or has been used already." : void 0
			}, null, 8, [
				"modelValue",
				"invalid",
				"hint",
				"error"
			])) : i("", !0),
			u(Hr, {
				modelValue: f.value,
				"onUpdate:modelValue": n[1] ||= (e) => f.value = e,
				label: "Username",
				autocomplete: "username",
				"auto-focus": !e.showInvite,
				invalid: e.error === "username-taken",
				error: e.error === "username-taken" ? "Already taken — pick another." : void 0
			}, null, 8, [
				"modelValue",
				"auto-focus",
				"invalid",
				"error"
			]),
			e.showEmail ? (x(), r(Hr, {
				key: 1,
				modelValue: p.value,
				"onUpdate:modelValue": n[2] ||= (e) => p.value = e,
				label: "Email",
				type: "email",
				autocomplete: "email",
				invalid: e.error === "invalid-email",
				hint: e.error === "invalid-email" || e.requireEmail ? void 0 : "Optional — only used for password recovery.",
				error: e.error === "invalid-email" ? "That email looks malformed." : void 0
			}, null, 8, [
				"modelValue",
				"invalid",
				"hint",
				"error"
			])) : i("", !0),
			o("div", null, [u(Hr, {
				modelValue: m.value,
				"onUpdate:modelValue": n[3] ||= (e) => m.value = e,
				label: "Password",
				type: "password",
				autocomplete: "new-password",
				invalid: e.error === "weak-password",
				error: e.error === "weak-password" ? `Pick something stronger — at least ${e.minPasswordLength} characters.` : void 0
			}, null, 8, [
				"modelValue",
				"invalid",
				"error"
			]), m.value ? (x(), r(Jr, {
				key: 0,
				password: m.value
			}, null, 8, ["password"])) : i("", !0)]),
			_.value ? (x(), a("div", Yr, E(_.value), 1)) : i("", !0),
			u(Q, {
				class: "ak-form__submit",
				"html-type": "submit",
				disabled: !h.value,
				loading: e.loading
			}, {
				default: M(() => [l(E(e.loading ? "Creating account…" : e.submitLabel), 1)]),
				_: 1
			}, 8, ["disabled", "loading"])
		], 32));
	}
}), [["__scopeId", "data-v-0e4a2414"]]), Zr = { class: "ak-masked" }, Qr = { class: "ak-masked-prefix" }, $r = { class: "ak-masked-bullets" }, ei = { class: "ak-masked-last4" }, ti = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "MaskedToken",
	props: {
		prefix: {},
		last4: {},
		mask: { default: 24 }
	},
	setup(e) {
		let t = e, r = n(() => "•".repeat(t.mask));
		return (t, n) => (x(), a("span", Zr, [
			o("span", Qr, E(e.prefix), 1),
			o("span", $r, E(r.value), 1),
			o("span", ei, E(e.last4), 1)
		]));
	}
}), [["__scopeId", "data-v-d5079ddf"]]), ni = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "StatusChip",
	props: { status: {} },
	setup(e) {
		let t = e, r = {
			active: {
				background: "rgba(91,231,169,.12)",
				color: "var(--color-success, #5be7a9)",
				dotColor: "#5be7a9"
			},
			expired: {
				background: "rgba(255,255,255,.04)",
				color: "var(--color-text, #cccccc)",
				dotColor: "#666666"
			},
			revoked: {
				background: "rgba(255,107,129,.12)",
				color: "var(--color-danger, #ff8fa1)",
				dotColor: "#ff6b81"
			}
		}, i = n(() => r[t.status]);
		return (t, n) => (x(), a("span", {
			class: "ak-chip",
			style: g(i.value)
		}, [o("span", {
			class: "ak-chip-dot",
			style: g({ background: i.value.dotColor })
		}, null, 4), l(" " + E(e.status), 1)], 4));
	}
}), [["__scopeId", "data-v-a4b6b3cd"]]), ri = { class: "ak-list-card" }, ii = { class: "ak-list-head" }, ai = { class: "ak-list-title" }, oi = {
	key: 0,
	class: "ak-list-count"
}, si = { class: "ak-list-sub" }, ci = {
	key: 0,
	class: "ak-skeleton"
}, li = {
	key: 1,
	class: "ak-empty"
}, ui = { class: "ak-empty-icon" }, di = {
	key: 2,
	class: "ak-table"
}, fi = { class: "ak-name" }, pi = { class: "ak-row-sub" }, mi = { class: "ak-col-token" }, hi = { class: "ak-meta ak-col-used" }, gi = { class: "ak-meta ak-col-created" }, _i = { class: "ak-actions" }, vi = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "TokenList",
	props: {
		tokens: {},
		title: { default: "API tokens" },
		subtitle: { default: "Long-lived bearer tokens for CLI tools, scripts, and integrations." },
		loading: {
			type: Boolean,
			default: !1
		}
	},
	emits: ["create", "revoke"],
	setup(t, { emit: s }) {
		let c = t, d = s, f = n(() => c.tokens.filter((e) => e.status === "active").length);
		function p(e) {
			if (!e) return "never";
			let t = (Date.now() - (/* @__PURE__ */ new Date(e.replace(" ", "T") + (e.includes("T") || e.includes(" ") ? "" : "T00:00:00") + (e.endsWith("Z") ? "" : "Z"))).getTime()) / 1e3;
			return t < 60 ? "just now" : t < 3600 ? Math.round(t / 60) + "m ago" : t < 86400 ? Math.round(t / 3600) + "h ago" : t < 86400 * 30 ? Math.round(t / 86400) + "d ago" : e.slice(0, 10);
		}
		return (n, s) => (x(), a("section", ri, [o("header", ii, [o("div", null, [o("div", ai, [o("h2", null, E(t.title), 1), t.tokens.length ? (x(), a("span", oi, " (" + E(f.value) + " active) ", 1)) : i("", !0)]), o("p", si, E(t.subtitle), 1)]), u(Q, {
			size: "small",
			onClick: s[0] ||= (e) => n.$emit("create")
		}, {
			default: M(() => [...s[2] ||= [l("+ New token", -1)]]),
			_: 1
		})]), t.loading ? (x(), a("div", ci, [(x(), a(e, null, w(3, (e) => o("div", {
			key: e,
			class: "ak-skeleton-row"
		}, [...s[3] ||= [
			o("div", { class: "ak-skel ak-skel-name" }, null, -1),
			o("div", { class: "ak-skel ak-skel-mono" }, null, -1),
			o("div", { class: "ak-skel ak-skel-chip" }, null, -1)
		]])), 64))])) : t.tokens.length ? (x(), a("table", di, [s[8] ||= o("thead", null, [o("tr", null, [
			o("th", null, "Name"),
			o("th", { class: "ak-col-token" }, "Token"),
			o("th", { class: "ak-col-used" }, "Last used"),
			o("th", { class: "ak-col-created" }, "Created"),
			o("th", null, "Status"),
			o("th")
		])], -1), o("tbody", null, [(x(!0), a(e, null, w(t.tokens, (e) => (x(), a("tr", { key: e.id }, [
			o("td", fi, [l(E(e.name) + " ", 1), o("div", pi, [u(ti, {
				prefix: e.prefix,
				last4: e.last4,
				mask: 8
			}, null, 8, ["prefix", "last4"])])]),
			o("td", mi, [u(ti, {
				prefix: e.prefix,
				last4: e.last4,
				mask: 12
			}, null, 8, ["prefix", "last4"])]),
			o("td", hi, E(p(e.last_used)), 1),
			o("td", gi, E(p(e.created)), 1),
			o("td", null, [u(ni, { status: e.status }, null, 8, ["status"])]),
			o("td", _i, [e.status === "active" ? (x(), r($, {
				key: 0,
				size: "tiny",
				tone: "danger",
				onClick: (t) => d("revoke", e)
			}, {
				default: M(() => [...s[7] ||= [l("Revoke", -1)]]),
				_: 1
			}, 8, ["onClick"])) : i("", !0)])
		]))), 128))])])) : (x(), a("div", li, [
			o("div", ui, [u(O(z), {
				component: O(Pe),
				size: 24
			}, null, 8, ["component"])]),
			s[5] ||= o("div", { class: "ak-empty-title" }, "No tokens yet", -1),
			s[6] ||= o("p", { class: "ak-empty-desc" }, " Tokens let CLIs, scripts, and integrations talk to your instance. Create one per integration — and revoke it the moment it's compromised. ", -1),
			u(Q, {
				size: "small",
				onClick: s[1] ||= (e) => n.$emit("create")
			}, {
				default: M(() => [...s[4] ||= [l("+ Create first token", -1)]]),
				_: 1
			})
		]))]));
	}
}), [["__scopeId", "data-v-1ff11335"]]), yi = { class: "ak-modal" }, bi = { class: "ak-modal-head" }, xi = { class: "ak-field" }, Si = { class: "ak-field" }, Ci = { class: "ak-segmented" }, wi = ["onClick"], Ti = { class: "ak-modal-foot" }, Ei = { class: "ak-foot-actions" }, Di = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "CreateTokenModal",
	props: {
		presetExpiries: { default: () => [
			["7d", "7 days"],
			["30d", "30 days"],
			["90d", "90 days"],
			["1y", "1 year"],
			["never", "never"]
		] },
		defaultExpiry: { default: "90d" },
		loading: {
			type: Boolean,
			default: !1
		}
	},
	emits: ["close", "submit"],
	setup(t, { emit: i }) {
		let s = t, c = i, d = C(""), f = C(s.defaultExpiry), p = n(() => !!d.value.trim());
		function m() {
			!p.value || s.loading || c("submit", {
				name: d.value.trim(),
				expiresIn: f.value
			});
		}
		function g(e) {
			e || c("close");
		}
		return (n, i) => (x(), r(O(K), {
			show: !0,
			"onUpdate:show": g,
			"mask-closable": "",
			"auto-focus": !1
		}, {
			default: M(() => [o("div", yi, [
				o("header", bi, [i[3] ||= o("h2", null, "New API token", -1), u($, {
					"icon-only": "",
					size: "tiny",
					"aria-label": "Close",
					onClick: i[0] ||= (e) => n.$emit("close")
				}, {
					icon: M(() => [u(O(z), {
						component: O(xe),
						size: 14
					}, null, 8, ["component"])]),
					_: 1
				})]),
				i[11] ||= o("p", { class: "ak-modal-sub" }, "long-lived bearer credential", -1),
				o("div", xi, [
					i[4] ||= o("label", { for: "ak-token-name" }, "Name", -1),
					u(O(B), {
						id: "ak-token-name",
						value: d.value,
						"onUpdate:value": i[1] ||= (e) => d.value = e,
						placeholder: "e.g. home-server sync",
						autofocus: ""
					}, null, 8, ["value"]),
					i[5] ||= o("div", { class: "ak-hint" }, "you'll see this in the list — pick something memorable.", -1)
				]),
				o("div", Si, [
					i[6] ||= o("label", null, "Expires in", -1),
					o("div", Ci, [(x(!0), a(e, null, w(t.presetExpiries, (e) => (x(), a("button", {
						key: e[0],
						type: "button",
						class: h(["ak-seg", { active: f.value === e[0] }]),
						onClick: (t) => f.value = e[0]
					}, E(e[1]), 11, wi))), 128))]),
					i[7] ||= o("div", { class: "ak-hint" }, "shorter expiries are safer. you can always rotate later.", -1)
				]),
				o("footer", Ti, [i[10] ||= o("span", { class: "ak-kbd" }, "esc to close", -1), o("div", Ei, [u($, { onClick: i[2] ||= (e) => n.$emit("close") }, {
					default: M(() => [...i[8] ||= [l("Cancel", -1)]]),
					_: 1
				}), u(Q, {
					disabled: !p.value,
					loading: t.loading,
					onClick: m
				}, {
					default: M(() => [...i[9] ||= [l(" Create token ", -1)]]),
					_: 1
				}, 8, ["disabled", "loading"])])])
			])]),
			_: 1
		}));
	}
}), [["__scopeId", "data-v-46cfbb92"]]), Oi = { class: "ak-modal" }, ki = { class: "ak-modal-head" }, Ai = { class: "ak-modal-title-group" }, ji = { class: "ak-modal-sub" }, Mi = { class: "ak-token-box" }, Ni = { class: "ak-token-text" }, Pi = { class: "ak-quickstart" }, Fi = { class: "ak-code" }, Ii = { class: "ak-modal-foot ak-foot-end" }, Li = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "TokenRevealModal",
	props: {
		token: {},
		meta: {}
	},
	emits: ["close"],
	setup(t, { emit: s }) {
		let c = t, d = s, f = C(!1), p = n(() => c.token.slice(0, 8) + "…");
		async function m() {
			try {
				await navigator.clipboard.writeText(c.token), f.value = !0, setTimeout(() => f.value = !1, 2e3);
			} catch {}
		}
		function h(e) {
			e || d("close");
		}
		return (n, s) => (x(), r(O(K), {
			show: !0,
			"onUpdate:show": h,
			"auto-focus": !1,
			"mask-closable": !1
		}, {
			default: M(() => [o("div", Oi, [
				o("header", ki, [o("div", Ai, [s[2] ||= o("h2", null, "Token created", -1), u(ni, { status: "active" })]), u($, {
					"icon-only": "",
					size: "tiny",
					"aria-label": "Close",
					onClick: s[0] ||= (e) => n.$emit("close")
				}, {
					icon: M(() => [u(O(z), {
						component: O(xe),
						size: 14
					}, null, 8, ["component"])]),
					_: 1
				})]),
				o("p", ji, [l(E(t.meta.name), 1), t.meta.expires ? (x(), a(e, { key: 0 }, [l(" · expires " + E(t.meta.expires), 1)], 64)) : i("", !0)]),
				s[5] ||= o("div", { class: "ak-warn" }, [o("span", { class: "ak-warn-icon" }, "!"), o("div", { class: "ak-warn-text" }, [o("b", null, "Copy this token now."), l(" It's the only time we'll show it. If you lose it, you'll need to revoke and create a new one. ")])], -1),
				o("div", Mi, [o("code", Ni, E(t.token), 1), u($, {
					size: "small",
					onClick: m
				}, {
					icon: M(() => [u(O(z), {
						component: f.value ? O(ve) : O(Ce),
						size: 14
					}, null, 8, ["component"])]),
					default: M(() => [l(" " + E(f.value ? "Copied" : "Copy"), 1)]),
					_: 1
				})]),
				o("div", Pi, [s[3] ||= o("div", { class: "ak-eyebrow" }, "quick start", -1), T(n.$slots, "quickStart", {}, () => [o("pre", Fi, "curl https://your.host/api/example \\\n  -H \"Authorization: Bearer " + E(p.value) + "\"", 1)], !0)]),
				o("footer", Ii, [u(Q, { onClick: s[1] ||= (e) => n.$emit("close") }, {
					default: M(() => [...s[4] ||= [l("I've saved it — done", -1)]]),
					_: 1
				})])
			])]),
			_: 3
		}));
	}
}), [["__scopeId", "data-v-742356bf"]]), Ri = { class: "ak-modal ak-modal-narrow" }, zi = { class: "ak-modal-head" }, Bi = { class: "ak-revoke-copy" }, Vi = { class: "ak-token-summary" }, Hi = { class: "ak-token-row" }, Ui = { class: "ak-token-meta" }, Wi = { class: "ak-token-name" }, Gi = { class: "ak-token-info" }, Ki = { class: "ak-field" }, qi = { class: "ak-confirm-word" }, Ji = { class: "ak-modal-foot" }, Yi = { class: "ak-foot-actions" }, Xi = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "RevokeTokenModal",
	props: {
		token: {},
		loading: {
			type: Boolean,
			default: !1
		},
		confirmWord: { default: "revoke" }
	},
	emits: ["close", "confirm"],
	setup(e, { emit: t }) {
		let i = e, a = t, s = C(""), c = n(() => s.value.trim().toLowerCase() === i.confirmWord.toLowerCase());
		function d(e) {
			e || a("close");
		}
		function f(e) {
			if (!e) return "never";
			let t = (Date.now() - (/* @__PURE__ */ new Date(e.replace(" ", "T") + (e.includes("T") || e.includes(" ") ? "" : "T00:00:00") + (e.endsWith("Z") ? "" : "Z"))).getTime()) / 1e3;
			return t < 60 ? "just now" : t < 3600 ? Math.round(t / 60) + "m ago" : t < 86400 ? Math.round(t / 3600) + "h ago" : t < 86400 * 30 ? Math.round(t / 86400) + "d ago" : e.slice(0, 10);
		}
		return (t, n) => (x(), r(O(K), {
			show: !0,
			"onUpdate:show": d,
			"mask-closable": "",
			"auto-focus": !1
		}, {
			default: M(() => [o("div", Ri, [
				o("header", zi, [n[4] ||= o("h2", null, "Revoke token?", -1), u($, {
					"icon-only": "",
					size: "tiny",
					"aria-label": "Close",
					onClick: n[0] ||= (e) => t.$emit("close")
				}, {
					icon: M(() => [u(O(z), {
						component: O(xe),
						size: 14
					}, null, 8, ["component"])]),
					_: 1
				})]),
				o("p", Bi, [
					o("b", null, E(e.token.name), 1),
					n[5] ||= l(" will stop working immediately. Anything using it will start failing with ", -1),
					n[6] ||= o("code", { class: "ak-code-inline" }, "401 Unauthorized", -1),
					n[7] ||= l(". ", -1)
				]),
				o("div", Vi, [o("div", Hi, [u(O(z), {
					component: O(Pe),
					size: 16,
					class: "ak-key-icon"
				}, null, 8, ["component"]), o("div", Ui, [o("div", Wi, E(e.token.name), 1), u(ti, {
					prefix: e.token.prefix,
					last4: e.token.last4,
					mask: 12
				}, null, 8, ["prefix", "last4"])])]), o("div", Gi, " last used " + E(f(e.token.last_used)) + " · created " + E(e.token.created), 1)]),
				o("div", Ki, [o("label", null, [
					n[8] ||= l(" Type ", -1),
					o("code", qi, E(e.confirmWord), 1),
					n[9] ||= l(" to confirm ", -1)
				]), u(O(B), {
					value: s.value,
					"onUpdate:value": n[1] ||= (e) => s.value = e,
					placeholder: e.confirmWord,
					"input-props": { style: "font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; letter-spacing: .4px" }
				}, null, 8, ["value", "placeholder"])]),
				o("footer", Ji, [n[12] ||= o("span", { class: "ak-kbd" }, "esc to cancel", -1), o("div", Yi, [u($, { onClick: n[2] ||= (e) => t.$emit("close") }, {
					default: M(() => [...n[10] ||= [l("Cancel", -1)]]),
					_: 1
				}), u($, {
					tone: "danger",
					disabled: !c.value,
					loading: e.loading,
					onClick: n[3] ||= (e) => t.$emit("confirm")
				}, {
					default: M(() => [...n[11] ||= [l(" Revoke token ", -1)]]),
					_: 1
				}, 8, ["disabled", "loading"])])])
			])]),
			_: 1
		}));
	}
}), [["__scopeId", "data-v-9d852044"]]), Zi = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "InviteCodeChip",
	props: {
		code: {},
		selectable: {
			type: Boolean,
			default: !0
		}
	},
	setup(e) {
		return (t, n) => (x(), a("span", { class: h(["ak-code-chip", { "ak-selectable": e.selectable }]) }, E(e.code), 3));
	}
}), [["__scopeId", "data-v-561f4087"]]), Qi = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "InviteStatusChip",
	props: { status: {} },
	setup(e) {
		let t = e, r = {
			unused: {
				background: "rgba(255,255,255,.04)",
				color: "var(--color-text, #cccccc)",
				dotColor: "#888888"
			},
			redeemed: {
				background: "rgba(91,231,169,.12)",
				color: "var(--color-success, #5be7a9)",
				dotColor: "#5be7a9"
			},
			expired: {
				background: "rgba(255,255,255,.04)",
				color: "var(--color-text, #cccccc)",
				dotColor: "#666666"
			},
			revoked: {
				background: "rgba(255,107,129,.12)",
				color: "var(--color-danger, #ff8fa1)",
				dotColor: "#ff6b81"
			}
		}, i = n(() => r[t.status]);
		return (t, n) => (x(), a("span", {
			class: "ak-chip",
			style: g(i.value)
		}, [o("span", {
			class: "ak-chip-dot",
			style: g({ background: i.value.dotColor })
		}, null, 4), l(" " + E(e.status), 1)], 4));
	}
}), [["__scopeId", "data-v-687fbc84"]]), $i = { class: "ak-list-card" }, ea = { class: "ak-list-head" }, ta = { class: "ak-list-title" }, na = {
	key: 0,
	class: "ak-list-count"
}, ra = { class: "ak-list-sub" }, ia = {
	key: 0,
	class: "ak-empty"
}, aa = { class: "ak-empty-icon" }, oa = {
	key: 1,
	class: "ak-table"
}, sa = { class: "ak-col-code" }, ca = { class: "ak-for" }, la = {
	key: 0,
	class: "ak-redeemed-as"
}, ua = { class: "ak-row-sub" }, da = { class: "ak-meta ak-col-created" }, fa = { class: "ak-meta ak-col-expires" }, pa = { class: "ak-actions" }, ma = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "InviteList",
	props: {
		invites: {},
		baseUrl: {},
		title: { default: "Invites" },
		subtitle: { default: "This is an invite-only instance — there are no public signups." }
	},
	emits: [
		"generate",
		"revoke",
		"copy-code",
		"copy-link"
	],
	setup(t, { emit: n }) {
		let r = t, s = n;
		function c(e) {
			let t = [{
				label: "Copy code",
				key: "copy-code"
			}];
			return r.baseUrl && e.status === "unused" && t.push({
				label: "Copy share link",
				key: "copy-link"
			}), e.status === "unused" && (t.push({
				type: "divider",
				key: "d1"
			}), t.push({
				label: () => p("span", { style: { color: "var(--color-danger, #ff8fa1)" } }, "Revoke"),
				key: "revoke"
			})), t;
		}
		async function l(e) {
			try {
				return await navigator.clipboard.writeText(e), !0;
			} catch {
				return !1;
			}
		}
		function d(e, t = !1) {
			if (!e) return "never";
			let n = Date.now(), r = (/* @__PURE__ */ new Date(e.replace(" ", "T") + (e.includes("T") || e.includes(" ") ? "" : "T00:00:00") + (e.endsWith("Z") ? "" : "Z"))).getTime(), i = t ? (r - n) / 1e3 : (n - r) / 1e3, a = t ? "" : " ago", o = t ? "in " : "";
			return i < -60 ? "expired" : Math.abs(i) < 60 ? t ? "soon" : "just now" : Math.abs(i) < 3600 ? `${o}${Math.round(Math.abs(i) / 60)}m${a}` : Math.abs(i) < 86400 ? `${o}${Math.round(Math.abs(i) / 3600)}h${a}` : Math.abs(i) < 86400 * 30 ? `${o}${Math.round(Math.abs(i) / 86400)}d${a}` : e.slice(0, 10);
		}
		function f(e, t) {
			if (e === "copy-code" && (l(t.code), s("copy-code", t.code)), e === "copy-link") {
				let e = `${r.baseUrl}/register?invite=${t.code}`;
				l(e), s("copy-link", e);
			}
			e === "revoke" && s("revoke", t);
		}
		return (n, r) => (x(), a("section", $i, [o("header", ea, [o("div", null, [o("div", ta, [o("h2", null, E(t.title), 1), t.invites.length ? (x(), a("span", na, "(" + E(t.invites.length) + ")", 1)) : i("", !0)]), o("p", ra, E(t.subtitle), 1)]), o("button", {
			class: "ak-btn-primary",
			onClick: r[0] ||= (e) => n.$emit("generate")
		}, "+ Generate invite")]), t.invites.length ? (x(), a("table", oa, [r[5] ||= o("thead", null, [o("tr", null, [
			o("th", { class: "ak-col-code" }, "Code"),
			o("th", null, "For"),
			o("th", { class: "ak-col-created" }, "Created"),
			o("th", { class: "ak-col-expires" }, "Expires"),
			o("th", null, "Status"),
			o("th")
		])], -1), o("tbody", null, [(x(!0), a(e, null, w(t.invites, (e) => (x(), a("tr", { key: e.code }, [
			o("td", sa, [u(Zi, { code: e.code }, null, 8, ["code"])]),
			o("td", ca, [
				o("span", { class: h(e.note ? "ak-text" : "ak-text-mute") }, E(e.note || "unassigned"), 3),
				e.status === "redeemed" && e.redeemed_as ? (x(), a("span", la, " → " + E(e.redeemed_as), 1)) : i("", !0),
				o("div", ua, [u(Zi, { code: e.code }, null, 8, ["code"])])
			]),
			o("td", da, E(d(e.created)), 1),
			o("td", fa, E(e.status === "redeemed" ? "—" : e.expires ? d(e.expires, !0) : "never"), 1),
			o("td", null, [u(Qi, { status: e.status }, null, 8, ["status"])]),
			o("td", pa, [u(O(R), {
				options: c(e),
				trigger: "click",
				placement: "bottom-end",
				onSelect: (t) => f(t, e)
			}, {
				default: M(() => [...r[4] ||= [o("button", { class: "ak-row-menu" }, "⋯", -1)]]),
				_: 1
			}, 8, ["options", "onSelect"])])
		]))), 128))])])) : (x(), a("div", ia, [
			o("div", aa, [u(O(z), {
				component: O(Re),
				size: 24
			}, null, 8, ["component"])]),
			r[2] ||= o("div", { class: "ak-empty-title" }, "No invites yet", -1),
			r[3] ||= o("p", { class: "ak-empty-desc" }, " Generate one per person you want to give access to. Each invite is good for a single signup — once used, it stays in the list as redeemed. ", -1),
			o("button", {
				class: "ak-btn-primary",
				onClick: r[1] ||= (e) => n.$emit("generate")
			}, "+ Generate first invite")
		]))]));
	}
}), [["__scopeId", "data-v-87f34eef"]]), ha = { class: "ak-modal" }, ga = { class: "ak-modal-head" }, _a = { class: "ak-field" }, va = { class: "ak-field" }, ya = { class: "ak-segmented" }, ba = ["onClick"], xa = { class: "ak-modal-foot" }, Sa = { class: "ak-foot-actions" }, Ca = ["disabled"], wa = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "GenerateInviteModal",
	props: {
		presetExpiries: { default: () => [
			["1d", "1 day"],
			["7d", "7 days"],
			["30d", "30 days"],
			["never", "never"]
		] },
		defaultExpiry: { default: "7d" },
		loading: {
			type: Boolean,
			default: !1
		}
	},
	emits: ["close", "submit"],
	setup(t, { emit: n }) {
		let i = t, s = n, c = C(""), d = C(i.defaultExpiry);
		function f() {
			i.loading || s("submit", {
				note: c.value.trim(),
				expiresIn: d.value
			});
		}
		function p(e) {
			e || s("close");
		}
		return (n, i) => (x(), r(O(K), {
			show: !0,
			"onUpdate:show": p,
			"mask-closable": "",
			"auto-focus": !1
		}, {
			default: M(() => [o("div", ha, [
				o("header", ga, [i[3] ||= o("h2", null, "Generate invite", -1), o("button", {
					class: "ak-x",
					onClick: i[0] ||= (e) => n.$emit("close"),
					"aria-label": "Close"
				}, [u(O(z), {
					component: O(xe),
					size: 14
				}, null, 8, ["component"])])]),
				i[9] ||= o("p", { class: "ak-modal-sub" }, "single-use code · self-hosted access", -1),
				o("div", _a, [
					i[4] ||= o("label", { for: "ak-invite-note" }, [l(" For "), o("span", { class: "ak-field-optional" }, "optional")], -1),
					u(O(B), {
						id: "ak-invite-note",
						value: c.value,
						"onUpdate:value": i[1] ||= (e) => c.value = e,
						placeholder: "e.g. asuka",
						autofocus: ""
					}, null, 8, ["value"]),
					i[5] ||= o("div", { class: "ak-hint" }, " just a note for yourself — the recipient picks their own username on signup. ", -1)
				]),
				o("div", va, [
					i[6] ||= o("label", null, "Expires in", -1),
					o("div", ya, [(x(!0), a(e, null, w(t.presetExpiries, (e) => (x(), a("button", {
						key: e[0],
						type: "button",
						class: h(["ak-seg", { active: d.value === e[0] }]),
						onClick: (t) => d.value = e[0]
					}, E(e[1]), 11, ba))), 128))]),
					i[7] ||= o("div", { class: "ak-hint" }, "after this, the code stops working even if unused.", -1)
				]),
				o("footer", xa, [i[8] ||= o("span", { class: "ak-kbd" }, "esc to close", -1), o("div", Sa, [o("button", {
					class: "ak-btn-ghost",
					onClick: i[2] ||= (e) => n.$emit("close")
				}, "Cancel"), o("button", {
					class: "ak-btn-primary",
					disabled: t.loading,
					onClick: f
				}, E(t.loading ? "Generating…" : "Generate invite"), 9, Ca)])])
			])]),
			_: 1
		}));
	}
}), [["__scopeId", "data-v-9a10a8fc"]]), Ta = { class: "ak-modal" }, Ea = { class: "ak-modal-head" }, Da = { class: "ak-modal-sub" }, Oa = { class: "ak-code-block" }, ka = { class: "ak-code-text" }, Aa = { class: "ak-link-block" }, ja = { class: "ak-link-text" }, Ma = { class: "ak-modal-foot ak-foot-end" }, Na = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "InviteRevealModal",
	props: {
		code: {},
		meta: {},
		baseUrl: {}
	},
	emits: ["close"],
	setup(t, { emit: s }) {
		let c = t, d = s, f = C(null), p = n(() => c.baseUrl ? `${c.baseUrl.replace(/\/$/, "")}/register?invite=${c.code}` : ""), m = n(() => {
			let e = [];
			return c.meta.note && e.push(`for ${c.meta.note}`), c.meta.expiresIn && e.push(c.meta.expiresIn === "never" ? "never expires" : `expires in ${h(c.meta.expiresIn)}`), e.join(" · ");
		});
		function h(e) {
			if (e.endsWith("d")) {
				let t = parseInt(e, 10);
				return t === 1 ? "1 day" : `${t} days`;
			}
			return e.endsWith("y") ? e.replace("y", " year") : e;
		}
		async function g(e, t) {
			try {
				await navigator.clipboard.writeText(e), f.value = t, setTimeout(() => f.value = null, 2e3);
			} catch {}
		}
		function _(e) {
			e || d("close");
		}
		return (n, s) => (x(), r(O(K), {
			show: !0,
			"onUpdate:show": _,
			"auto-focus": !1,
			"mask-closable": !0
		}, {
			default: M(() => [o("div", Ta, [
				o("header", Ea, [s[4] ||= o("h2", null, "Invite generated", -1), o("button", {
					class: "ak-x",
					onClick: s[0] ||= (e) => n.$emit("close")
				}, [u(O(z), {
					component: O(xe),
					size: 14
				}, null, 8, ["component"])])]),
				o("p", Da, E(m.value), 1),
				s[6] ||= o("div", { class: "ak-eyebrow" }, "code", -1),
				o("div", Oa, [o("code", ka, E(t.code), 1), o("button", {
					class: "ak-btn-primary ak-copy-btn",
					onClick: s[1] ||= (e) => g(t.code, "code")
				}, [u(O(z), {
					component: f.value === "code" ? O(ve) : O(Ce),
					size: 14
				}, null, 8, ["component"]), l(" " + E(f.value === "code" ? "Copied" : "Copy"), 1)])]),
				t.baseUrl ? (x(), a(e, { key: 0 }, [s[5] ||= o("div", { class: "ak-eyebrow ak-eyebrow-mt" }, "or send a link", -1), o("div", Aa, [o("code", ja, E(p.value), 1), o("button", {
					class: "ak-btn-ghost ak-copy-btn-sm",
					onClick: s[2] ||= (e) => g(p.value, "link")
				}, [u(O(z), {
					component: f.value === "link" ? O(ve) : O(Ce),
					size: 13
				}, null, 8, ["component"]), l(" " + E(f.value === "link" ? "Copied" : "Copy link"), 1)])])], 64)) : i("", !0),
				s[7] ||= o("div", { class: "ak-soft-hint" }, " Share this however you like — Signal, paper note, carrier pigeon. It works exactly once. ", -1),
				o("footer", Ma, [o("button", {
					class: "ak-btn-primary",
					onClick: s[3] ||= (e) => n.$emit("close")
				}, "Done")])
			])]),
			_: 1
		}));
	}
}), [["__scopeId", "data-v-2bff9b9b"]]), Pa = { class: "ak-modal ak-modal-narrow" }, Fa = { class: "ak-modal-head" }, Ia = { class: "ak-revoke-copy" }, La = { class: "ak-code-inline" }, Ra = { class: "ak-summary" }, za = { class: "ak-summary-strong" }, Ba = { class: "ak-modal-foot" }, Va = { class: "ak-foot-actions" }, Ha = ["disabled"], Ua = /* @__PURE__ */ Z(/* @__PURE__ */ d({
	__name: "RevokeInviteModal",
	props: {
		invite: {},
		loading: { type: Boolean }
	},
	emits: ["close", "confirm"],
	setup(t, { emit: n }) {
		let s = n;
		function c(e) {
			e || s("close");
		}
		function d(e, t = !1) {
			if (!e) return "never";
			let n = Date.now(), r = (/* @__PURE__ */ new Date(e.replace(" ", "T") + (e.includes("T") || e.includes(" ") ? "" : "T00:00:00") + (e.endsWith("Z") ? "" : "Z"))).getTime(), i = t ? (r - n) / 1e3 : (n - r) / 1e3, a = t ? "" : " ago", o = t ? "in " : "";
			return i < -60 ? "expired" : Math.abs(i) < 60 ? t ? "soon" : "just now" : Math.abs(i) < 3600 ? `${o}${Math.round(Math.abs(i) / 60)}m${a}` : Math.abs(i) < 86400 ? `${o}${Math.round(Math.abs(i) / 3600)}h${a}` : Math.abs(i) < 86400 * 30 ? `${o}${Math.round(Math.abs(i) / 86400)}d${a}` : e.slice(0, 10);
		}
		return (n, s) => (x(), r(O(K), {
			show: !0,
			"onUpdate:show": c,
			"mask-closable": "",
			"auto-focus": !1
		}, {
			default: M(() => [o("div", Pa, [
				o("header", Fa, [s[3] ||= o("h2", null, "Revoke invite?", -1), o("button", {
					class: "ak-x",
					onClick: s[0] ||= (e) => n.$emit("close")
				}, [u(O(z), {
					component: O(xe),
					size: 14
				}, null, 8, ["component"])])]),
				o("p", Ia, [
					s[4] ||= l(" The code ", -1),
					o("code", La, E(t.invite.code), 1),
					s[5] ||= l(" will stop working immediately. If someone is mid-signup with it, they'll get an error. ", -1)
				]),
				o("div", Ra, [
					o("span", za, E(t.invite.note || "unassigned"), 1),
					s[7] ||= o("span", { class: "ak-summary-sep" }, "·", -1),
					l(" created " + E(d(t.invite.created)) + " ", 1),
					t.invite.expires ? (x(), a(e, { key: 0 }, [s[6] ||= o("span", { class: "ak-summary-sep" }, "·", -1), l(" expires " + E(d(t.invite.expires, !0)), 1)], 64)) : i("", !0)
				]),
				o("footer", Ba, [s[8] ||= o("span", { class: "ak-kbd" }, "esc to cancel", -1), o("div", Va, [o("button", {
					class: "ak-btn-ghost",
					onClick: s[1] ||= (e) => n.$emit("close")
				}, "Cancel"), o("button", {
					class: "ak-btn-danger",
					disabled: t.loading,
					onClick: s[2] ||= (e) => n.$emit("confirm")
				}, E(t.loading ? "Revoking…" : "Revoke invite"), 9, Ha)])])
			])]),
			_: 1
		}));
	}
}), [["__scopeId", "data-v-f16c0409"]]);
//#endregion
//#region src/composables/useTableHeight.ts
function Wa(e = 320) {
	let t = C(600);
	function n() {
		t.value = Math.max(300, window.innerHeight - e);
	}
	return v(() => {
		n(), window.addEventListener("resize", n);
	}), b(() => {
		window.removeEventListener("resize", n);
	}), t;
}
//#endregion
//#region src/auth.ts
function Ga({ clearTokens: e, loginPath: t = "/login", preserveLocation: n = !0 }) {
	if (e(), typeof window < "u" && window.location.pathname !== t) {
		let e = `${window.location.pathname}${window.location.search}${window.location.hash}`, r = n ? `?next=${encodeURIComponent(e)}` : "";
		window.location.replace(`${t}${r}`);
	}
	return new Promise(() => {});
}
//#endregion
//#region src/assets/fonts/Inter-Variable.woff2?url
var Ka = "data:font/woff2;base64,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", qa = "data:font/woff2;base64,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";
//#endregion
//#region src/fonts.ts
function Ja() {
	if (typeof document > "u") return;
	let e = "inator-ui-kit-fonts";
	if (document.getElementById(e)) return;
	let t = document.createElement("style");
	t.id = e, t.textContent = `
    @font-face {
      font-family: 'Inter';
      font-style: normal;
      font-weight: 100 900;
      font-display: swap;
      src: url('${Ka}') format('woff2-variations'),
           url('${Ka}') format('woff2');
    }
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 100 800;
      font-display: swap;
      src: url('${qa}') format('woff2-variations'),
           url('${qa}') format('woff2');
    }
  `, document.head.appendChild(t);
}
Ja();
//#endregion
export { Q as ActionButton, lt as AppLayout, Nr as AuthBackdrop, vr as AuthCard, Sr as AuthLayout, Lr as AuthPageTemplate, ar as BatchActionBar, ur as BatchRunner, _t as BrandFooter, Et as CopyButton, Di as CreateTokenModal, Bt as FileDropzone, Zt as FloatingActionButton, Hr as FloatingField, wa as GenerateInviteModal, dr as InatorLogo, Zi as InviteCodeChip, ma as InviteList, Na as InviteRevealModal, Qi as InviteStatusChip, ti as MaskedToken, nr as MeasurementEventModal, Vn as MeasurementExplorer, Xt as MobileActionMenu, Yt as PageHeader, Jr as PasswordStrengthMeter, nt as PullToRefresh, Ua as RevokeInviteModal, Xi as RevokeTokenModal, Wr as SignInForm, Xr as SignUpForm, $ as SoftButton, wt as TimeAgo, vi as TokenList, Li as TokenRevealModal, ni as TokenStatusChip, gt as VersionFooter, Ga as handleAuthExpiry, mt as menuDivider, pt as menuGroup, ft as menuItem, ut as navIcons, dt as resolveNavIcon, vt as timeAgo, $e as useMediaQuery, Ct as useNowTick, Gr as usePasswordStrength, Wa as useTableHeight };
