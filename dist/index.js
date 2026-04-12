import { createBlock as e, createCommentVNode as t, createElementBlock as n, createElementVNode as r, createVNode as i, defineComponent as a, h as o, normalizeStyle as s, onMounted as c, onUnmounted as l, openBlock as u, ref as d, renderSlot as f, toDisplayString as p, unref as m, withCtx as h } from "vue";
import { NConfigProvider as g, NIcon as _, NLayout as v, NLayoutContent as y, NLayoutSider as b, NMenu as x, NMessageProvider as S, darkTheme as C } from "naive-ui";
//#region src/layout/AppLayout.vue?vue&type=script&setup=true&lang.ts
var w = { style: {
	display: "flex",
	"flex-direction": "column",
	height: "100%"
} }, T = { style: {
	padding: "20px 16px",
	"text-align": "center",
	"user-select": "none"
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
		siderWidth: {},
		collapsedWidth: {},
		contentMaxWidth: {}
	},
	emits: ["menu-select"],
	setup(a, { emit: o }) {
		let c = o, l = d(!1);
		return (o, d) => (u(), e(m(g), { theme: m(C) }, {
			default: h(() => [i(m(S), null, {
				default: h(() => [i(m(v), {
					"has-sider": "",
					style: { height: "100vh" }
				}, {
					default: h(() => [i(m(b), {
						bordered: "",
						"collapse-mode": "width",
						width: a.siderWidth ?? 200,
						"collapsed-width": a.collapsedWidth ?? 64,
						collapsed: l.value,
						"show-trigger": "",
						onCollapse: d[1] ||= (e) => l.value = !0,
						onExpand: d[2] ||= (e) => l.value = !1
					}, {
						default: h(() => [r("div", w, [
							r("div", T, [f(o.$slots, "brand", { collapsed: l.value })]),
							i(m(x), {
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
							l.value ? t("", !0) : (u(), n("div", E, [f(o.$slots, "footer")]))
						])]),
						_: 3
					}, 8, [
						"width",
						"collapsed-width",
						"collapsed"
					]), i(m(y), {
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
		icon: () => o(_, null, { default: () => o(n) })
	};
}
//#endregion
//#region src/components/VersionFooter.vue?vue&type=script&setup=true&lang.ts
var k = ["title"], A = /* @__PURE__ */ a({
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
		}, p(r.value), 9, k)) : t("", !0);
	}
});
//#endregion
//#region src/composables/useTableHeight.ts
function j(e = 320) {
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
function M(e) {
	if (!e) return "";
	let t = Math.floor((Date.now() - new Date(e).getTime()) / 1e3);
	if (t < 60) return `${t}s ago`;
	let n = Math.floor(t / 60);
	if (n < 60) return `${n}m ago`;
	let r = Math.floor(n / 60);
	return r < 24 ? `${r}h ago` : `${Math.floor(r / 24)}d ago`;
}
//#endregion
export { D as AppLayout, A as VersionFooter, O as menuItem, M as timeAgo, j as useTableHeight };
