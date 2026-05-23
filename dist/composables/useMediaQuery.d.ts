import { Ref } from 'vue';
/**
 * Reactive matchMedia. Returns a Ref<boolean> that updates when the query
 * matches or unmatches. SSR-safe (returns false on the server).
 *
 *   const isNarrow = useMediaQuery('(max-width: 767px)')
 */
export declare function useMediaQuery(query: string): Ref<boolean>;
//# sourceMappingURL=useMediaQuery.d.ts.map