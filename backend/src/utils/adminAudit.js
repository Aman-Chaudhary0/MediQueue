import AdminAuditLog from "../models/adminAuditLog.model.js";

export const recordAdminAudit = async ({
  actorId,
  action,
  targetType,
  targetId,
  outcome = "success",
}) => {
  await AdminAuditLog.create({
    actor: actorId,
    action,
    targetType,
    targetId,
    outcome,
  });
};
