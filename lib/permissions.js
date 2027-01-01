// lib/permissions.js
export const ROLE_RANK = {
    owner: 3,
    admin: 2,
    agent: 1,
    affiliate: 0,
};

export function canManageTeam(user) {
    return user && (user.role === "owner" || user.role === "admin");
}

export function canChangeRole(actor, target) {
    if (!actor || !target) return false;
    if (actor.role === "owner") return true;
    if (actor.role === "admin") return target.role === "agent";
    return false;
}

export function canDeleteMember(actor, target) {
    if (!actor || !target) return false;
    if (actor.id === target.id) return false;
    if (actor.role !== "owner") return false;
    return true;
}

export function canDeactivateMember(actor, target) {
    if (!actor || !target) return false;
    if (actor.id === target.id) return false;
    if (actor.role === "owner") return true;
    if (actor.role === "admin") return target.role !== "owner";
    return false;
}

export function isAdmin(user) {
    return user && (user.role === "owner" || user.role === "admin");
}

export function isOwner(user) {
    return user && user.role === "owner";
}