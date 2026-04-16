import { computed as e, createBlock as t, createCommentVNode as n, createElementBlock as r, createElementVNode as i, createVNode as a, defineComponent as o, h as s, normalizeStyle as c, onMounted as l, onUnmounted as u, openBlock as d, ref as f, renderSlot as p, toDisplayString as m, unref as h, withCtx as g } from "vue";
import { useRouter as _ } from "vue-router";
import { NConfigProvider as v, NIcon as y, NLayout as b, NLayoutContent as x, NLayoutSider as S, NMenu as C, NMessageProvider as w, darkTheme as T } from "naive-ui";
//#region src/layout/AppLayout.vue?vue&type=script&setup=true&lang.ts
var E = { style: {
	display: "flex",
	"flex-direction": "column",
	height: "100%"
} }, D = {
	key: 0,
	style: {
		padding: "8px 12px",
		"text-align": "center",
		"font-size": "11px",
		color: "#555",
		"line-height": "1.6"
	}
}, O = /* @__PURE__ */ o({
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
	setup(o, { emit: s }) {
		let l = o, u = s, m = _(), y = f(!1), O = f([]), k = e(() => {
			let e = l.menuExpandedKeys || [];
			return [...new Set([...e, ...O.value])];
		});
		function A(e) {
			O.value = e;
		}
		return (e, s) => (d(), t(h(v), { theme: h(T) }, {
			default: g(() => [a(h(w), null, {
				default: g(() => [a(h(b), {
					"has-sider": "",
					style: { height: "100vh" }
				}, {
					default: g(() => [a(h(S), {
						bordered: "",
						"collapse-mode": "width",
						width: o.siderWidth ?? 200,
						"collapsed-width": o.collapsedWidth ?? 64,
						collapsed: y.value,
						"show-trigger": "",
						onCollapse: s[2] ||= (e) => y.value = !0,
						onExpand: s[3] ||= (e) => y.value = !1
					}, {
						default: g(() => [i("div", E, [
							i("div", {
								onClick: s[0] ||= (e) => h(m).push("/"),
								style: {
									display: "block",
									padding: "20px 16px",
									"text-align": "center",
									"user-select": "none",
									cursor: "pointer",
									color: "inherit"
								}
							}, [p(e.$slots, "brand", { collapsed: y.value })]),
							a(h(C), {
								options: o.menuOptions,
								value: o.menuValue,
								"expanded-keys": k.value,
								collapsed: y.value,
								"collapsed-width": o.collapsedWidth ?? 64,
								"collapsed-icon-size": 22,
								"onUpdate:value": s[1] ||= (e) => u("menu-select", e),
								"onUpdate:expandedKeys": A,
								style: { flex: "1" }
							}, null, 8, [
								"options",
								"value",
								"expanded-keys",
								"collapsed",
								"collapsed-width"
							]),
							y.value ? n("", !0) : (d(), r("div", D, [p(e.$slots, "footer")]))
						])]),
						_: 3
					}, 8, [
						"width",
						"collapsed-width",
						"collapsed"
					]), a(h(x), {
						"native-scrollbar": !1,
						style: { padding: "24px" }
					}, {
						default: g(() => [i("div", { style: c({
							maxWidth: typeof o.contentMaxWidth == "number" ? o.contentMaxWidth + "px" : o.contentMaxWidth ?? "1200px",
							margin: "0 auto"
						}) }, [p(e.$slots, "default")], 4)]),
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
function k(e, t, n) {
	return {
		label: e,
		key: t,
		icon: () => s(y, null, { default: () => s(n) })
	};
}
function A(e, t, n, r) {
	return {
		label: e,
		key: t,
		icon: () => s(y, null, { default: () => s(n) }),
		children: r
	};
}
function j() {
	return {
		type: "divider",
		key: `divider-${Date.now()}-${Math.random()}`
	};
}
//#endregion
//#region src/components/VersionFooter.vue?vue&type=script&setup=true&lang.ts
var M = ["title"], N = /* @__PURE__ */ o({
	__name: "VersionFooter",
	setup(e) {
		let t = f(""), i = f("");
		return l(async () => {
			try {
				let e = await (await fetch("/api/version")).json();
				t.value = e.full, i.value = `${e.tag} (${e.commit}) +${e.commits_since_tag} commits`;
			} catch {}
		}), (e, a) => t.value ? (d(), r("div", {
			key: 0,
			title: i.value,
			style: { cursor: "default" }
		}, m(t.value), 9, M)) : n("", !0);
	}
});
//#endregion
//#region src/composables/useTableHeight.ts
function P(e = 320) {
	let t = f(600);
	function n() {
		t.value = Math.max(300, window.innerHeight - e);
	}
	return l(() => {
		n(), window.addEventListener("resize", n);
	}), u(() => {
		window.removeEventListener("resize", n);
	}), t;
}
//#endregion
//#region src/composables/useTimeAgo.ts
function F(e) {
	if (!e) return "";
	let t = Math.floor((Date.now() - new Date(e).getTime()) / 1e3);
	if (t < 60) return `${t}s ago`;
	let n = Math.floor(t / 60);
	if (n < 60) return `${n}m ago`;
	let r = Math.floor(n / 60);
	return r < 24 ? `${r}h ago` : `${Math.floor(r / 24)}d ago`;
}
//#endregion
export { O as AppLayout, N as VersionFooter, j as menuDivider, A as menuGroup, k as menuItem, F as timeAgo, P as useTableHeight };
