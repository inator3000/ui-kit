export interface MeasurementDefinition {
    id: number;
    key: string;
    name: string;
    short_name?: string | null;
    value_type: string;
    canonical_unit: string;
    display_unit: string;
    decimals: number;
    code_system?: string | null;
    code?: string | null;
    origin: 'system' | 'provider' | 'user';
    provider_key?: string | null;
    target_low?: number | null;
    target_high?: number | null;
    hidden: boolean;
    display_order?: number | null;
    editable: boolean;
}
export interface MeasurementGroupMember {
    sort_order: number;
    is_primary: boolean;
    required: boolean;
    chart_axis: 'left' | 'right';
    definition: MeasurementDefinition;
}
export interface MeasurementGroup {
    id: number;
    key: string;
    name: string;
    kind: 'panel' | 'section';
    chart_mode: 'primary' | 'all';
    code_system?: string | null;
    code?: string | null;
    origin: 'system' | 'provider' | 'user';
    sort_order: number;
    metadata?: Record<string, unknown>;
    members: MeasurementGroupMember[];
}
export interface MeasurementValue {
    id: number;
    definition_id: number;
    key: string;
    value: number;
    provenance: 'measured' | 'manual' | 'imported' | 'derived';
    algorithm_version?: string | null;
    metadata?: Record<string, unknown>;
}
export interface MeasurementEvent {
    id: number;
    group_id: number;
    group_key?: string | null;
    measured_at: string;
    source: string;
    notes?: string | null;
    external_id?: string | null;
    metadata?: Record<string, unknown>;
    created_at?: string | null;
    values: MeasurementValue[];
}
export interface MeasurementRepository {
    connected?: boolean;
    groups: MeasurementGroup[];
    events: MeasurementEvent[];
}
export interface MeasurementEventDraft {
    group_id: number;
    values: Array<{
        definition_id: number;
        value: number;
        provenance: 'manual';
    }>;
    measured_at: string;
    source: string;
    notes: string | null;
}
//# sourceMappingURL=measurementTypes.d.ts.map