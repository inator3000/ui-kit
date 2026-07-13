export interface AuthExpiryOptions {
    clearTokens: () => void;
    loginPath?: string;
    preserveLocation?: boolean;
}
/**
 * Clear the local session and perform a hard redirect after both access and
 * refresh credentials have expired. A hard redirect also resets app-local
 * Pinia state, so every inator app gets identical behavior without coupling
 * the API client to its router or auth store.
 */
export declare function handleAuthExpiry({ clearTokens, loginPath, preserveLocation, }: AuthExpiryOptions): Promise<never>;
//# sourceMappingURL=auth.d.ts.map