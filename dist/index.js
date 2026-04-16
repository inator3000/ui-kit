import { createBlock as e, createCommentVNode as t, createElementBlock as n, createElementVNode as r, createVNode as i, defineComponent as a, h as o, normalizeStyle as s, onMounted as c, onUnmounted as l, openBlock as u, ref as d, renderSlot as f, toDisplayString as p, unref as m, withCtx as h } from "vue";
import { useRouter as g } from "vue-router";
import { NConfigProvider as _, NIcon as v, NLayout as y, NLayoutContent as b, NLayoutSider as x, NMenu as S, NMessageProvider as C, darkTheme as w } from "naive-ui";
//#region src/layout/AppLayout.vue?vue&type=script&setup=true&lang.ts
var T = { style: {
	display: "flex",
	"flex-direction": "column",
	height: "100%"
} }, E = {
	key: 0,
	style: {
		padding: "8px 12px",
		"text-align": "center",
		"font-size": "11px",
		color: "#555",
		"line-height": "1.6"
	}
}, D = /* @__PURE__ */ a({
	__name: "AppLayout",
	props: {
		menuOptions: {},
		menuValue: {},
		menuExpandedKeys: {},
		siderWidth: {},
		collapsedWidth: {},
		contentMaxWidth: {}
	},
	emits: ["menu-select"],
	setup(a, { emit: o }) {
		let c = o, l = g(), p = d(!1);
		return (o, d) => (u(), e(m(_), { theme: m(w) }, {
			default: h(() => [i(m(C), null, {
				default: h(() => [i(m(y), {
					"has-sider": "",
					style: { height: "100vh" }
				}, {
					default: h(() => [i(m(x), {
						bordered: "",
						"collapse-mode": "width",
						width: a.siderWidth ?? 200,
						"collapsed-width": a.collapsedWidth ?? 64,
						collapsed: p.value,
						"show-trigger": "",
						onCollapse: d[2] ||= (e) => p.value = !0,
						onExpand: d[3] ||= (e) => p.value = !1
					}, {
						default: h(() => [r("div", T, [
							r("div", {
								onClick: d[0] ||= (e) => m(l).push("/"),
								style: {
									display: "block",
									padding: "20px 16px",
									"text-align": "center",
									"user-select": "none",
									cursor: "pointer",
									color: "inherit"
								}
							}, [f(o.$slots, "brand", { collapsed: p.value })]),
							i(m(S), {
								options: a.menuOptions,
								value: a.menuValue,
								"default-expanded-keys": a.menuExpandedKeys,
								collapsed: p.value,
								"collapsed-width": a.collapsedWidth ?? 64,
								"collapsed-icon-size": 22,
								"onUpdate:value": d[1] ||= (e) => c("menu-select", e),
								style: { flex: "1" }
							}, null, 8, [
								"options",
								"value",
								"default-expanded-keys",
								"collapsed",
								"collapsed-width"
							]),
							p.value ? t("", !0) : (u(), n("div", E, [f(o.$slots, "footer")]))
						])]),
						_: 3
					}, 8, [
						"width",
						"collapsed-width",
						"collapsed"
					]), i(m(b), {
						"native-scrollbar": !1,
						style: { padding: "24px" }
					}, {
						default: h(() => [r("div", { style: s({
							maxWidth: typeof a.contentMaxWidth == "number" ? a.contentMaxWidth + "px" : a.contentMaxWidth ?? "1200px",
							margin: "0 auto"
						}) }, [f(o.$slots, "default")], 4)]),
						_: 3
					})]),
					_: 3
				})]),
				_: 3
			})]),
			_: 3
		}, 8, ["theme"]));
	}
});
//#endregion
//#region src/components/menuHelper.ts
function O(e, t, n) {
	return {
		label: e,
		key: t,
		icon: () => o(v, null, { default: () => o(n) })
	};
}
function k(e, t, n, r) {
	return {
		label: e,
		key: t,
		icon: () => o(v, null, { default: () => o(n) }),
		children: r
	};
}
function A() {
	return {
		type: "divider",
		key: `divider-${Date.now()}-${Math.random()}`
	};
}
//#endregion
//#region src/components/VersionFooter.vue?vue&type=script&setup=true&lang.ts
var j = ["title"], M = /* @__PURE__ */ a({
	__name: "VersionFooter",
	setup(e) {
		let r = d(""), i = d("");
		return c(async () => {
			try {
				let e = await (await fetch("/api/version")).json();
				r.value = e.full, i.value = `${e.tag} (${e.commit}) +${e.commits_since_tag} commits`;
			} catch {}
		}), (e, a) => r.value ? (u(), n("div", {
			key: 0,
			title: i.value,
			style: { cursor: "default" }
		}, p(r.value), 9, j)) : t("", !0);
	}
});
//#endregion
//#region src/composables/useTableHeight.ts
function N(e = 320) {
	let t = d(600);
	function n() {
		t.value = Math.max(300, window.innerHeight - e);
	}
	return c(() => {
		n(), window.addEventListener("resize", n);
	}), l(() => {
		window.removeEventListener("resize", n);
	}), t;
}
//#endregion
//#region src/composables/useTimeAgo.ts
function P(e) {
	if (!e) return "";
	let t = Math.floor((Date.now() - new Date(e).getTime()) / 1e3);
	if (t < 60) return `${t}s ago`;
	let n = Math.floor(t / 60);
	if (n < 60) return `${n}m ago`;
	let r = Math.floor(n / 60);
	return r < 24 ? `${r}h ago` : `${Math.floor(r / 24)}d ago`;
}
//#endregion
export { D as AppLayout, M as VersionFooter, A as menuDivider, k as menuGroup, O as menuItem, P as timeAgo, N as useTableHeight };
