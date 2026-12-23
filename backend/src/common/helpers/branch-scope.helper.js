/**
 * Branch data-scoping helper.
 * - SUPER_ADMIN: can view all branches or filter to a specific branch via ?branchId= or X-Branch-Id header.
 * - Non-Super-Admin (BRANCH_MANAGER, CASHIER, etc.): strictly scoped to req.user.branchIds.
 */
export function resolveBranchScope(req) {
  const user = req?.user;
  const isSuperAdmin = user?.roleCode === 'SUPER_ADMIN';
  const assignedIds = Array.isArray(user?.branchIds) ? user.branchIds.filter(Boolean) : [];
  const rawRequested = String(req?.query?.branchId || req?.headers?.['x-branch-id'] || '').trim();
  const requested = rawRequested === 'all' ? '' : rawRequested;

  if (isSuperAdmin) {
    return {
      isSuperAdmin: true,
      allowedBranchIds: null, // unrestricted
      activeBranchId: requested || '',
      matches(rowBranchId) {
        if (!requested) return true;
        return rowBranchId === requested;
      },
      cacheKey() {
        return requested || 'all';
      },
    };
  }

  // Non-super-admin: only allowed to see assigned branchIds
  const activeBranchId = requested && assignedIds.includes(requested)
    ? requested
    : assignedIds.length === 1
      ? assignedIds[0]
      : '';

  return {
    isSuperAdmin: false,
    allowedBranchIds: assignedIds,
    activeBranchId,
    matches(rowBranchId) {
      if (assignedIds.length === 0) return false;
      if (activeBranchId) return rowBranchId === activeBranchId;
      return assignedIds.includes(rowBranchId);
    },
    cacheKey() {
      return activeBranchId || `scope:${assignedIds.slice().sort().join(',') || 'none'}`;
    },
  };
}
