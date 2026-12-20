import type { AuthUser } from '@/types';

type AuthorisationRequired = string | string[] | null | undefined;

export function hasAuthorisations(
    required: AuthorisationRequired,
    user: AuthUser | null,
): boolean {
    if (required === null || required === undefined) {
        return true;
    }

    const requiredRoles = Array.isArray(required) ? required : [required];

    if (requiredRoles.length === 0) {
        return true;
    }

    if (user === null) {
        return false;
    }

    return requiredRoles.some(
        (role) => role === user.role,
    ) as boolean;
}
