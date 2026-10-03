/**
 * FrashionCart S.A. — Backend Package
 * Server-only services, payment processing, email delivery, and webhook utilities.
 */

export * from "./payments/index";
export * from "./email/index";
export * from "./auth/firebase-admin";
export {
  verifyFirebaseRequest,
  exchangeFirebaseToken,
  resolveProfileFromRequest,
  verifyAdminRoleForFirebaseUid,
  type AppIdentity,
} from "./auth/identity";
