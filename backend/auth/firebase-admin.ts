import { getVercelOidcToken } from "@vercel/oidc";
import { ExternalAccountClient } from "google-auth-library";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const projectId = process.env.GCP_PROJECT_ID!;
const projectNumber = process.env.GCP_PROJECT_NUMBER!;
const serviceAccountEmail = process.env.GCP_SERVICE_ACCOUNT_EMAIL!;
const poolId = process.env.GCP_WORKLOAD_IDENTITY_POOL_ID!;
const providerId = process.env.GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID!;

const audience =
  `//iam.googleapis.com/projects/${projectNumber}` +
  `/locations/global/workloadIdentityPools/${poolId}` +
  `/providers/${providerId}`;

const googleCredential = ExternalAccountClient.fromJSON({
  type: "external_account",
  audience,
  subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
  token_url: "https://sts.googleapis.com/v1/token",
  service_account_impersonation_url:
    `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/` +
    `${serviceAccountEmail}:generateAccessToken`,
});

if (!googleCredential) {
  throw new Error("Failed to create Google WIF credential");
}

googleCredential.subjectTokenSupplier = {
  getSubjectToken: async () => getVercelOidcToken(),
};

const app =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        projectId,
        credential: googleCredential as any,
      });

export const firebaseAdminAuth = getAuth(app);
