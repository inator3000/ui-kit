import { createBlock as e, createCommentVNode as t, createElementBlock as n, createElementVNode as r, createVNode as i, defineComponent as a, h as o, normalizeStyle as s, onMounted as c, onUnmounted as l, openBlock as u, ref as d, renderSlot as f, unref as p, withCtx as m } from "vue";
import { NConfigProvider as h, NIcon as g, NLayout as _, NLayoutContent as v, NLayoutSider as y, NMenu as b, NMessageProvider as x, darkTheme as S } from "naive-ui";
//#region src/layout/AppLayout.vue?vue&type=script&setup=true&lang.ts
var C = { style: {
	display: "flex",
	"flex-direction": "column",
	height: "100%"
} }, w = { style: {
	padding: "20px 16px",
	"text-align": "center",
	"user-select": "none"
} }, T = {
	key: 0,
	style: {
		padding: "8px 12px",
		"text-align": "center",
		"font-size": "11px",
		color: "#555",
		"line-height": "1.6"
	}
}, E = /* @__PURE__ */ a({
	__name: "AppLayout",
	props: {
		menuOptions: {},
		menuValue: {},
		siderWidth: {},
		collapsedWidth: {},
		contentMaxWidth: {}
	},
	emits: ["menu-select"],
	setup(a, { emit: o }) {
		let c = o, l = d(!1);
		return (o, d) => (u(), e(p(h), { theme: p(S) }, {
			default: m(() => [i(p(x), null, {
				default: m(() => [i(p(_), {
					"has-sider": "",
					style: { height: "100vh" }
				}, {
					default: m(() => [i(p(y), {
						bordered: "",
						"collapse-mode": "width",
						width: a.siderWidth ?? 200,
						"collapsed-width": a.collapsedWidth ?? 64,
						collapsed: l.value,
						"show-trigger": "",
						onCollapse: d[1] ||= (e) => l.value = !0,
						onExpand: d[2] ||= (e) => l.value = !1
					}, {
						default: m(() => [r("div", C, [
							r("div", w, [f(o.$slots, "brand", { collapsed: l.value })]),
							i(p(b), {
								options: a.menuOptions,
								value: a.menuValue,
								collapsed: l.value,
								"collapsed-width": a.collapsedWidth ?? 64,
								"collapsed-icon-size": 22,
								"onUpdate:value": d[0] ||= (e) => c("menu-select", e),
								style: { flex: "1" }
							}, null, 8, [
								"options",
								"value",
								"collapsed",
								"collapsed-width"
							]),
							l.value ? t("", !0) : (u(), n("div", T, [f(o.$slots, "footer")]))
						])]),
						_: 3
					}, 8, [
						"width",
						"collapsed-width",
						"collapsed"
					]), i(p(v), {
						"native-scrollbar": !1,
						style: { padding: "24px" }
					}, {
						default: m(() => [r("div", { style: s({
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
function D(e, t, n) {
	return {
		label: e,
		key: t,
		icon: () => o(g, null, { default: () => o(n) })
	};
}
//#endregion
//#region src/composables/useTableHeight.ts
function O(e = 320) {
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
function k(e) {
	if (!e) return "";
	let t = Math.floor((Date.now() - new Date(e).getTime()) / 1e3);
	if (t < 60) return `${t}s ago`;
	let n = Math.floor(t / 60);
	if (n < 60) return `${n}m ago`;
	let r = Math.floor(n / 60);
	return r < 24 ? `${r}h ago` : `${Math.floor(r / 24)}d ago`;
}
//#endregion
export { E as AppLayout, D as menuItem, k as timeAgo, O as useTableHeight };
