export interface MeasurementMetric {
    id: string;
    name: string;
    short_name?: string | null;
    unit: string;
    decimals: number;
    target_low?: number | null;
    target_high?: number | null;
    target2_low?: number | null;
    target2_high?: number | null;
    dual_value: boolean;
    default_source?: string | null;
    sort_order: number;
}
export interface MeasurementRecord {
    id: number;
    metric_id: string;
    value: number;
    value2?: number | null;
    measured_at: string;
    source?: string | null;
    notes?: string | null;
    external_id?: string | null;
    metadata?: Record<string, unknown>;
}
export interface BodyCompositionRecord {
    id: number;
    measurement_id: number;
    measured_at: string;
    weight: number | null;
    impedance_ohm?: number | null;
    height_cm?: number | null;
    bmi?: number | null;
    body_fat_pct?: number | null;
    muscle_mass_kg?: number | null;
    bone_mass_kg?: number | null;
    lean_body_mass_kg?: number | null;
    water_pct?: number | null;
    metabolism_kcal?: number | null;
    visceral_fat?: number | null;
    protein_pct?: number | null;
    body_score?: number | null;
    muscle_age?: number | null;
    algorithm_version?: string | null;
    source?: string | null;
    notes?: string | null;
}
//# sourceMappingURL=measurementTypes.d.ts.map