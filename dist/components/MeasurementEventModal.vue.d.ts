import { MeasurementEventDraft, MeasurementRepository } from './measurementTypes';
type __VLS_Props = {
    show: boolean;
    repository: MeasurementRepository;
    saving?: boolean;
    initialGroupId?: number | null;
};
declare const _default: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {
    submit: (draft: MeasurementEventDraft) => any;
    "update:show": (show: boolean) => any;
}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSubmit?: ((draft: MeasurementEventDraft) => any) | undefined;
    "onUpdate:show"?: ((show: boolean) => any) | undefined;
}>, {
    initialGroupId: number | null;
    saving: boolean;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {
    groupScroller: HTMLDivElement;
}, any>;
export default _default;
//# sourceMappingURL=MeasurementEventModal.vue.d.ts.map