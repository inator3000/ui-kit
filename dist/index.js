import { Fragment as e, computed as t, createBlock as n, createCommentVNode as r, createElementBlock as i, createElementVNode as a, createTextVNode as o, createVNode as s, defineComponent as c, getCurrentScope as l, h as u, normalizeStyle as d, onMounted as f, onScopeDispose as p, onUnmounted as m, openBlock as h, ref as g, renderSlot as _, toDisplayString as v, unref as y, withCtx as b } from "vue";
import { useRouter as x } from "vue-router";
import { NButton as S, NConfigProvider as C, NIcon as w, NInput as T, NInputNumber as E, NLayout as D, NLayoutContent as O, NLayoutSider as k, NMenu as A, NMessageProvider as j, NModal as ee, NProgress as te, NSelect as ne, NSpace as M, NTag as re, NTooltip as N, darkTheme as P, useMessage as F } from "naive-ui";
import { AppsOutline as I, CloudUploadOutline as ie, CubeOutline as ae, DocumentTextOutline as oe, FlashOutline as L, GlobeOutline as R, GridOutline as z, HomeOutline as B, KeyOutline as V, ListOutline as H, MailOutline as U, PeopleOutline as W, ServerOutline as G, SettingsOutline as K, StatsChartOutline as q, SwapHorizontalOutline as se } from "@vicons/ionicons5";
//#region src/layout/AppLayout.vue?vue&type=script&setup=true&lang.ts
var ce = { style: {
	display: "flex",
	"flex-direction": "column",
	height: "100%"
} }, le = {
	key: 0,
	style: {
		padding: "8px 12px",
		"text-align": "center",
		"font-size": "11px",
		color: "#555",
		"line-height": "1.6"
	}
}, ue = /* @__PURE__ */ c({
	__name: "AppLayout",
	props: {
		menuOptions: {},
		menuValue: {},
		menuExpandedKeys: {},
		siderWidth: {},
		collapsedWidth: {},
		contentMaxWidth: {},
		themeOverrides: {}
	},
	emits: ["menu-select"],
	setup(e, { emit: o }) {
		let c = e, l = o, u = x(), f = g(!1), p = g([]), m = t(() => {
			let e = c.menuExpandedKeys || [];
			return [...new Set([...e, ...p.value])];
		});
		function v(e) {
			p.value = e;
		}
		return (t, o) => (h(), n(y(C), {
			theme: y(P),
			"theme-overrides": e.themeOverrides
		}, {
			default: b(() => [s(y(j), null, {
				default: b(() => [s(y(D), {
					"has-sider": "",
					style: { height: "100vh" }
				}, {
					default: b(() => [s(y(k), {
						bordered: "",
						"collapse-mode": "width",
						width: e.siderWidth ?? 200,
						"collapsed-width": e.collapsedWidth ?? 64,
						collapsed: f.value,
						"show-trigger": "",
						onCollapse: o[2] ||= (e) => f.value = !0,
						onExpand: o[3] ||= (e) => f.value = !1
					}, {
						default: b(() => [a("div", ce, [
							a("div", {
								onClick: o[0] ||= (e) => y(u).push("/"),
								style: {
									display: "block",
									padding: "20px 16px",
									"text-align": "center",
									"user-select": "none",
									cursor: "pointer",
									color: "inherit"
								}
							}, [_(t.$slots, "brand", { collapsed: f.value })]),
							s(y(A), {
								options: e.menuOptions,
								value: e.menuValue,
								"expanded-keys": m.value,
								collapsed: f.value,
								"collapsed-width": e.collapsedWidth ?? 64,
								"collapsed-icon-size": 22,
								"onUpdate:value": o[1] ||= (e) => l("menu-select", e),
								"onUpdate:expandedKeys": v,
								style: { flex: "1" }
							}, null, 8, [
								"options",
								"value",
								"expanded-keys",
								"collapsed",
								"collapsed-width"
							]),
							f.value ? r("", !0) : (h(), i("div", le, [_(t.$slots, "footer")]))
						])]),
						_: 3
					}, 8, [
						"width",
						"collapsed-width",
						"collapsed"
					]), s(y(O), {
						"native-scrollbar": !1,
						style: { padding: "24px" }
					}, {
						default: b(() => [a("div", { style: d({
							maxWidth: typeof e.contentMaxWidth == "number" ? e.contentMaxWidth + "px" : e.contentMaxWidth ?? "1200px",
							margin: "0 auto"
						}) }, [_(t.$slots, "default")], 4)]),
						_: 3
					})]),
					_: 3
				})]),
				_: 3
			})]),
			_: 3
		}, 8, ["theme", "theme-overrides"]));
	}
});
//#endregion
//#region src/components/menuHelper.ts
function de(e, t, n) {
	return {
		label: e,
		key: t,
		icon: () => u(w, null, { default: () => u(n) })
	};
}
function fe(e, t, n, r) {
	return {
		label: e,
		key: t,
		icon: () => u(w, null, { default: () => u(n) }),
		children: r
	};
}
function pe() {
	return {
		type: "divider",
		key: `divider-${Date.now()}-${Math.random()}`
	};
}
//#endregion
//#region src/components/VersionFooter.vue?vue&type=script&setup=true&lang.ts
var me = ["title"], he = /* @__PURE__ */ c({
	__name: "VersionFooter",
	setup(e) {
		let t = g(""), n = g("");
		return f(async () => {
			try {
				let e = await (await fetch("/api/version")).json();
				t.value = e.full, n.value = `${e.tag} (${e.commit}) +${e.commits_since_tag} commits`;
			} catch {}
		}), (e, a) => t.value ? (h(), i("div", {
			key: 0,
			title: n.value,
			style: { cursor: "default" }
		}, v(t.value), 9, me)) : r("", !0);
	}
});
//#endregion
//#region src/composables/useTimeAgo.ts
function J(e) {
	if (!e) return "";
	let t = Math.floor((Date.now() - new Date(e).getTime()) / 1e3);
	if (t < 60) return `${t}s ago`;
	let n = Math.floor(t / 60);
	if (n < 60) return `${n}m ago`;
	let r = Math.floor(n / 60);
	return r < 24 ? `${r}h ago` : `${Math.floor(r / 24)}d ago`;
}
//#endregion
//#region src/composables/useNowTick.ts
var ge = 1e4, Y = null, X = null, Z = 0;
function Q() {
	return Y ||= g(Date.now()), Z++, X ||= setInterval(() => {
		Y && (Y.value = Date.now());
	}, ge), l() && p(() => {
		Z--, Z <= 0 && X && (clearInterval(X), X = null, Z = 0);
	}), Y;
}
//#endregion
//#region src/components/TimeAgo.vue
var _e = /* @__PURE__ */ c({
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
		let r = e, s = r.live ? Q() : null, c = t(() => (s && s.value, r.value ? J(r.value) : r.placeholder)), l = t(() => r.value ? new Date(r.value).toLocaleString() : r.placeholder), u = t(() => {
			let e = "cursor: help;";
			return r.muted ? `${e} color: #999; font-size: 12px;` : e;
		});
		return (t, r) => e.value ? (h(), n(y(N), { key: 0 }, {
			trigger: b(() => [a("span", { style: d(u.value) }, v(c.value), 5)]),
			default: b(() => [o(" " + v(l.value), 1)]),
			_: 1
		})) : (h(), i("span", {
			key: 1,
			style: d(u.value)
		}, v(e.placeholder), 5));
	}
}), ve = {
	key: 0,
	style: {
		"font-family": "monospace",
		"letter-spacing": "1px"
	}
}, ye = /* @__PURE__ */ c({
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
		let r = t, a = F();
		async function s() {
			if (r.value) try {
				await navigator.clipboard.writeText(r.value), a.success(`${r.label} copied`);
			} catch {
				a.error("Copy failed");
			}
		}
		return (r, a) => (h(), n(y(S), {
			size: t.size,
			quaternary: t.quaternary,
			disabled: !t.value,
			onClick: s
		}, {
			default: b(() => [t.mono ? (h(), i("span", ve, v(t.mask ? "****" : t.display ?? t.value ?? ""), 1)) : (h(), i(e, { key: 1 }, [o(v(t.mask ? "****" : t.display ?? t.value ?? ""), 1)], 64))]),
			_: 1
		}, 8, [
			"size",
			"quaternary",
			"disabled"
		]));
	}
}), be = {
	key: 0,
	style: {
		"margin-bottom": "8px",
		padding: "6px 10px",
		background: "rgba(99, 226, 183, 0.05)",
		border: "1px solid #2a3a2a",
		"border-radius": "6px"
	}
}, $ = {
	key: 0,
	style: {
		"font-size": "13px",
		color: "#ccc"
	}
}, xe = /* @__PURE__ */ c({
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
	setup(c, { emit: l }) {
		let u = c, d = l, f = F(), p = t(() => u.selected.length);
		function m(e) {
			d("update:selected", e);
		}
		function g() {
			m(u.items.map((e) => e[u.keyField]));
		}
		function x() {
			m([]);
		}
		async function C(e, t) {
			try {
				await navigator.clipboard.writeText(e), f.success(`${t} (${e.split("\n").filter(Boolean).length}) copied`);
			} catch {
				let n = document.createElement("textarea");
				n.value = e, document.body.appendChild(n), n.select(), document.execCommand("copy"), document.body.removeChild(n), f.success(`${t} copied`);
			}
		}
		function w() {
			let e = new Map(u.items.map((e) => [e[u.keyField], e])), t = u.selected.map((t) => e.get(t)?.[u.loginField]).filter(Boolean).sort();
			if (!t.length) {
				f.warning("Nothing to copy");
				return;
			}
			C(t.join("\n"), "Logins");
		}
		function T(e) {
			let t = u.results.filter((t) => t.type === e).map((e) => e.account_id).filter((e) => e != null);
			if (!t.length) {
				f.info(`No ${e === "success" ? "OK" : "failed"} results`);
				return;
			}
			m(t), f.info(`Selected ${t.length} ${e === "success" ? "OK" : "failed"}`);
		}
		function E(e) {
			let t = u.results.filter((t) => t.type === e).map((e) => e.login || (e.account_id ? `ID ${e.account_id}` : "")).filter(Boolean).sort();
			if (!t.length) {
				f.info(`No ${e === "success" ? "OK" : "failed"} results`);
				return;
			}
			C(t.join("\n"), `${e === "success" ? "OK" : "Failed"} logins`);
		}
		let D = t(() => (u.results?.length ?? 0) > 0);
		return (t, l) => p.value > 0 || D.value ? (h(), i("div", be, [s(y(M), {
			size: "small",
			align: "center",
			"wrap-item": !1,
			wrap: ""
		}, {
			default: b(() => [
				p.value > 0 ? (h(), i("span", $, v(p.value) + " selected", 1)) : r("", !0),
				p.value < c.items.length ? (h(), n(y(S), {
					key: 1,
					size: "small",
					quaternary: "",
					disabled: c.busy || c.items.length === 0,
					onClick: g
				}, {
					default: b(() => [...l[4] ||= [o(" Select All ", -1)]]),
					_: 1
				}, 8, ["disabled"])) : r("", !0),
				p.value > 0 ? (h(), n(y(S), {
					key: 2,
					size: "small",
					quaternary: "",
					disabled: c.busy,
					onClick: w
				}, {
					default: b(() => [...l[5] ||= [o(" Copy Logins ", -1)]]),
					_: 1
				}, 8, ["disabled"])) : r("", !0),
				p.value > 0 ? (h(), n(y(S), {
					key: 3,
					size: "small",
					quaternary: "",
					disabled: c.busy,
					onClick: x
				}, {
					default: b(() => [...l[6] ||= [o(" Clear ", -1)]]),
					_: 1
				}, 8, ["disabled"])) : r("", !0),
				_(t.$slots, "default", {
					selected: c.selected,
					busy: c.busy
				}),
				D.value ? (h(), i(e, { key: 4 }, [
					l[10] ||= a("span", { style: {
						"border-left": "1px solid #444",
						height: "18px",
						margin: "0 4px"
					} }, null, -1),
					s(y(S), {
						size: "small",
						quaternary: "",
						disabled: c.busy,
						onClick: l[0] ||= (e) => t.$emit("show-log")
					}, {
						default: b(() => [o(" Show Log (" + v(c.results.length) + ") ", 1)]),
						_: 1
					}, 8, ["disabled"]),
					s(y(S), {
						size: "small",
						quaternary: "",
						disabled: c.busy,
						onClick: l[1] ||= (e) => T("success")
					}, {
						default: b(() => [...l[7] ||= [o(" Select OK ", -1)]]),
						_: 1
					}, 8, ["disabled"]),
					s(y(S), {
						size: "small",
						quaternary: "",
						disabled: c.busy,
						onClick: l[2] ||= (e) => T("fail")
					}, {
						default: b(() => [...l[8] ||= [o(" Select Failed ", -1)]]),
						_: 1
					}, 8, ["disabled"]),
					s(y(S), {
						size: "small",
						quaternary: "",
						disabled: c.busy,
						onClick: l[3] ||= (e) => E("fail")
					}, {
						default: b(() => [...l[9] ||= [o(" Copy Failed ", -1)]]),
						_: 1
					}, 8, ["disabled"])
				], 64)) : r("", !0)
			]),
			_: 3
		})])) : r("", !0);
	}
}), Se = {
	key: 0,
	style: { "margin-top": "12px" }
}, Ce = { style: { "font-size": "13px" } }, we = { style: { color: "#18a058" } }, Te = {
	key: 0,
	style: { color: "#d03050" }
}, Ee = /* @__PURE__ */ c({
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
	setup(e, { emit: c }) {
		let l = e, u = c, f = F(), p = () => u("update:selected", l.items.map((e) => e[l.keyField])), m = t(() => !l.action || l.selected.length === 0), _ = t(() => {
			let e = l.progress;
			return !e || e.total === 0 ? 0 : Math.round(e.current / e.total * 100);
		}), x = t(() => !!l.running || l.progress && l.progress.total > 0), C = g(!1), w = g("");
		function D() {
			let e = new Set(l.selected);
			w.value = l.items.filter((t) => e.has(t[l.keyField])).map((e) => e[l.loginField]).join("\n"), C.value = !0;
		}
		function O() {
			let e = w.value.split("\n").map((e) => e.trim()).filter(Boolean), t = new Set(e.map((e) => e.split(":")[0].toLowerCase())), n = l.items.filter((e) => t.has(String(e[l.loginField] ?? "").toLowerCase()));
			u("update:selected", n.map((e) => e[l.keyField])), C.value = !1, w.value = "", n.length > 0 ? f.success(`Selected ${n.length} accounts`) : f.warning("No matching accounts found");
		}
		async function k(e, t) {
			try {
				await navigator.clipboard.writeText(e), f.success(`${t} copied`);
			} catch {
				let n = document.createElement("textarea");
				n.value = e, document.body.appendChild(n), n.select(), document.execCommand("copy"), document.body.removeChild(n), f.success(`${t} copied`);
			}
		}
		function A() {
			let e = l.results.filter((e) => e.type === "fail").map((e) => e.login || (e.account_id ? `ID ${e.account_id}` : "")).filter(Boolean).sort();
			if (!e.length) {
				f.info("No failed results");
				return;
			}
			k(e.join("\n"), `Failed logins (${e.length})`);
		}
		function j(e) {
			let t = l.results.filter((t) => t.type === e).map((e) => e.account_id).filter((e) => e != null);
			if (!t.length) {
				f.info(`No ${e === "success" ? "OK" : "failed"} results`);
				return;
			}
			u("update:selected", t), f.info(`Selected ${t.length} ${e === "success" ? "OK" : "failed"}`);
		}
		let P = t(() => l.results.filter((e) => e.type === "fail").length), I = t(() => l.results.filter((e) => e.type === "success").length);
		return (t, c) => (h(), i("div", null, [
			s(y(M), {
				align: "center",
				size: "small",
				style: {
					padding: "12px",
					border: "1px solid #333",
					"border-radius": "8px",
					background: "rgba(255,255,255,0.02)"
				}
			}, {
				default: b(() => [
					s(y(S), {
						size: "small",
						disabled: e.running,
						onClick: p
					}, {
						default: b(() => [...c[10] ||= [o("Select All", -1)]]),
						_: 1
					}, 8, ["disabled"]),
					e.showSelectByLogin ? (h(), n(y(S), {
						key: 0,
						size: "small",
						disabled: e.running,
						title: "Select by pasting logins",
						onClick: D
					}, {
						default: b(() => [...c[11] ||= [o(" 📋 ", -1)]]),
						_: 1
					}, 8, ["disabled"])) : r("", !0),
					s(y(re), { size: "small" }, {
						default: b(() => [o(v(e.selected.length) + " selected", 1)]),
						_: 1
					}),
					s(y(ne), {
						value: e.action,
						options: e.actions,
						disabled: e.running,
						filterable: "",
						placeholder: "Action",
						size: "small",
						style: { width: "220px" },
						"max-tag-count": 1,
						"onUpdate:value": c[0] ||= (e) => t.$emit("update:action", e)
					}, null, 8, [
						"value",
						"options",
						"disabled"
					]),
					e.showConfigure ? (h(), n(y(S), {
						key: 1,
						size: "small",
						quaternary: "",
						title: "Configure visible actions",
						onClick: c[1] ||= (e) => t.$emit("configure-actions")
					}, {
						default: b(() => [...c[12] ||= [o(" ⚙ ", -1)]]),
						_: 1
					})) : r("", !0),
					e.concurrency === void 0 ? r("", !0) : (h(), n(y(E), {
						key: 2,
						value: e.concurrency,
						min: e.minConcurrency,
						max: e.maxConcurrency,
						size: "small",
						style: { width: "100px" },
						disabled: e.running,
						"onUpdate:value": c[2] ||= (e) => t.$emit("update:concurrency", e)
					}, {
						prefix: b(() => [...c[13] ||= [o("×", -1)]]),
						_: 1
					}, 8, [
						"value",
						"min",
						"max",
						"disabled"
					])),
					s(y(S), {
						type: "warning",
						size: "small",
						loading: e.running,
						disabled: m.value,
						onClick: c[3] ||= (e) => t.$emit("run")
					}, {
						default: b(() => [...c[14] ||= [o(" Run Batch ", -1)]]),
						_: 1
					}, 8, ["loading", "disabled"]),
					e.running ? (h(), n(y(S), {
						key: 3,
						type: "error",
						size: "small",
						onClick: c[4] ||= (e) => t.$emit("cancel")
					}, {
						default: b(() => [...c[15] ||= [o(" Cancel ", -1)]]),
						_: 1
					})) : r("", !0)
				]),
				_: 1
			}),
			x.value ? (h(), i("div", Se, [
				s(y(M), {
					align: "center",
					size: "small"
				}, {
					default: b(() => [a("span", Ce, [
						o(v(e.progress?.current ?? 0) + "/" + v(e.progress?.total ?? 0) + " — ", 1),
						a("span", we, v(e.progress?.succeeded ?? 0) + " ok", 1),
						(e.progress?.failed ?? 0) > 0 ? (h(), i("span", Te, " / " + v(e.progress?.failed) + " failed ", 1)) : r("", !0)
					]), (e.progress?.total ?? 0) > 0 ? (h(), n(y(te), {
						key: 0,
						type: "line",
						percentage: _.value,
						"show-indicator": !1,
						style: {
							flex: "1",
							"min-width": "200px"
						}
					}, null, 8, ["percentage"])) : r("", !0)]),
					_: 1
				}),
				e.lastResult ? (h(), i("div", {
					key: 0,
					style: d([{
						"margin-top": "4px",
						"font-size": "12px",
						overflow: "hidden",
						"text-overflow": "ellipsis",
						"white-space": "nowrap"
					}, { color: e.lastResult.type === "success" ? "#18a058" : "#d03050" }])
				}, v(e.lastResult.login || `ID ${e.lastResult.account_id}`) + ": " + v(e.lastResult.type === "success" ? "✓" : `✗ ${e.lastResult.error || ""}`), 5)) : r("", !0),
				e.results.length > 0 ? (h(), n(y(M), {
					key: 1,
					size: "small",
					style: { "margin-top": "6px" }
				}, {
					default: b(() => [
						s(y(S), {
							size: "tiny",
							quaternary: "",
							onClick: c[5] ||= (e) => t.$emit("show-log")
						}, {
							default: b(() => [o(" Full Log (" + v(e.results.length) + ") ", 1)]),
							_: 1
						}),
						!e.running && P.value > 0 ? (h(), n(y(N), { key: 0 }, {
							trigger: b(() => [s(y(S), {
								size: "tiny",
								quaternary: "",
								onClick: A
							}, {
								default: b(() => [...c[16] ||= [o("📋", -1)]]),
								_: 1
							})]),
							default: b(() => [c[17] ||= o(" Copy failed logins ", -1)]),
							_: 1
						})) : r("", !0),
						!e.running && P.value > 0 ? (h(), n(y(N), { key: 1 }, {
							trigger: b(() => [s(y(S), {
								size: "tiny",
								quaternary: "",
								onClick: c[6] ||= (e) => j("fail")
							}, {
								default: b(() => [...c[18] ||= [o("✗", -1)]]),
								_: 1
							})]),
							default: b(() => [c[19] ||= o(" Select failed ", -1)]),
							_: 1
						})) : r("", !0),
						!e.running && I.value > 0 ? (h(), n(y(N), { key: 2 }, {
							trigger: b(() => [s(y(S), {
								size: "tiny",
								quaternary: "",
								onClick: c[7] ||= (e) => j("success")
							}, {
								default: b(() => [...c[20] ||= [o("✓", -1)]]),
								_: 1
							})]),
							default: b(() => [c[21] ||= o(" Select succeeded ", -1)]),
							_: 1
						})) : r("", !0)
					]),
					_: 1
				})) : r("", !0)
			])) : r("", !0),
			s(y(ee), {
				show: C.value,
				"onUpdate:show": c[9] ||= (e) => C.value = e,
				preset: "card",
				title: "Select by login",
				style: { width: "420px" }
			}, {
				default: b(() => [s(y(T), {
					value: w.value,
					"onUpdate:value": c[8] ||= (e) => w.value = e,
					type: "textarea",
					placeholder: "login\nlogin:password\nlogin2:password2",
					rows: 10,
					style: { "font-family": "monospace" }
				}, null, 8, ["value"]), s(y(S), {
					type: "primary",
					size: "small",
					onClick: O,
					style: { "margin-top": "8px" },
					block: ""
				}, {
					default: b(() => [...c[22] ||= [o(" Select matching ", -1)]]),
					_: 1
				})]),
				_: 1
			}, 8, ["show"])
		]));
	}
}), De = {
	accounts: W,
	providers: G,
	proxies: ie,
	services: I,
	domains: R,
	dashboard: B,
	inventory: ae,
	logs: oe,
	pipeline: L,
	trades: se,
	settings: K,
	tasks: H,
	servers: z,
	stats: q,
	mail: U,
	secrets: V
}, Oe = /* @__PURE__ */ c({
	__name: "InatorLogo",
	props: {
		name: {},
		color: {},
		size: { default: 18 },
		sup: { default: "3000" },
		supColor: { default: "#f2c97d" }
	},
	setup(e) {
		let t = Math.max(9, Math.round(e.size * .55));
		return (n, r) => (h(), i("span", {
			class: "inator-logo",
			style: d({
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
			a("span", { style: d({ color: e.color }) }, v(e.name), 5),
			r[0] ||= a("span", { style: { color: "#e2e3e5" } }, "inator", -1),
			a("sup", { style: d({
				fontSize: y(t) + "px",
				color: e.supColor,
				marginLeft: "2px",
				marginTop: "1px"
			}) }, v(e.sup), 5)
		], 4));
	}
});
//#endregion
//#region src/composables/useTableHeight.ts
function ke(e = 320) {
	let t = g(600);
	function n() {
		t.value = Math.max(300, window.innerHeight - e);
	}
	return f(() => {
		n(), window.addEventListener("resize", n);
	}), m(() => {
		window.removeEventListener("resize", n);
	}), t;
}
//#endregion
export { ue as AppLayout, xe as BatchActionBar, Ee as BatchRunner, ye as CopyButton, Oe as InatorLogo, _e as TimeAgo, he as VersionFooter, pe as menuDivider, fe as menuGroup, de as menuItem, De as navIcons, J as timeAgo, Q as useNowTick, ke as useTableHeight };
