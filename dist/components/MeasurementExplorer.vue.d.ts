import { BodyCompositionRecord, MeasurementMetric, MeasurementRecord } from './measurementTypes';
type __VLS_Props = {
    metrics: MeasurementMetric[];
    measurements: MeasurementRecord[];
    bodyComposition?: BodyCompositionRecord[];
    loading?: boolean;
    deletingId?: number | null;
    allowDelete?: boolean;
};
declare const _default: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {
    delete: (measurement: MeasurementRecord) => any;
}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{
    onDelete?: ((measurement: MeasurementRecord) => any) | undefined;
}>, {
    loading: boolean;
    bodyComposition: BodyCompositionRecord[];
    deletingId: number | null;
    allowDelete: boolean;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {
    compositionGrid: HTMLDivElement;
    chartSvg: SVGSVGElement;
}, any>;
export default _default;
//# sourceMappingURL=MeasurementExplorer.vue.d.ts.map