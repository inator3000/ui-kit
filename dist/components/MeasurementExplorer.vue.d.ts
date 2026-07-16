import { MeasurementEvent, MeasurementRepository } from './measurementTypes';
type __VLS_Props = {
    repository: MeasurementRepository;
    loading?: boolean;
    deletingId?: number | null;
    allowDelete?: boolean;
    seriesColors?: string[];
    initialGroupId?: number | null;
    initialEventId?: number | null;
};
declare const _default: import('vue').DefineComponent<__VLS_Props, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {
    delete: (event: MeasurementEvent) => any;
}, string, import('vue').PublicProps, Readonly<__VLS_Props> & Readonly<{
    onDelete?: ((event: MeasurementEvent) => any) | undefined;
}>, {
    loading: boolean;
    deletingId: number | null;
    allowDelete: boolean;
    seriesColors: string[];
    initialGroupId: number | null;
    initialEventId: number | null;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, false, {
    selectionValueEl: HTMLElement;
    chartSvg: SVGSVGElement;
}, any>;
export default _default;
//# sourceMappingURL=MeasurementExplorer.vue.d.ts.map