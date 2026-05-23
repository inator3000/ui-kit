import { Ref } from 'vue';
export interface PasswordStrength {
    score: 0 | 1 | 2 | 3 | 4;
    label: string;
    color: string;
}
/**
 * Reactive password-strength scorer.
 * 5 buckets: too short → okay → good → strong → great.
 * Plug your own scoring rules if you have policy requirements.
 */
export declare function usePasswordStrength(password: Ref<string>): import('vue').ComputedRef<PasswordStrength | null>;
//# sourceMappingURL=usePasswordStrength.d.ts.map