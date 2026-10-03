import { getVercelOidcToken } from "@vercel/oidc";
import { ExternalAccountClient, type IdentityPoolClientOptions } from "google-auth-library";
import { getApps, initializeApp, type Credential } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

function requiredEnvironmentVariable(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required to initialize Firebase Admin.`);
  return value;
}

const projectId = requiredEnvironmentVariable("GCP_PROJECT_ID");
const projectNumber = requiredEnvironmentVariable("GCP_PROJECT_NUMBER");
const serviceAccountEmail = requiredEnvironmentVariable("GCP_SERVICE_ACCOUNT_EMAIL");
const poolId = requiredEnvironmentVariable("GCP_WORKLOAD_IDENTITY_POOL_ID");
const providerId = requiredEnvironmentVariable("GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID");

const audience =
  `//iam.googleapis.com/projects/${projectNumber}` +
  `/locations/global/workloadIdentityPools/${poolId}` +
  `/providers/${providerId}`;

const credentialOptions: IdentityPoolClientOptions = {
  type: "external_account",
  audience,
  subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
  token_url: "https://sts.googleapis.com/v1/token",
  service_account_impersonation_url:
    `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/` +
    `${serviceAccountEmail}:generateAccessToken`,
  subject_token_supplier: {
    getSubjectToken: async () => getVercelOidcToken(),
  },
};

const googleCredential = ExternalAccountClient.fromJSON(credentialOptions);

if (!googleCredential) {
  throw new Error("Failed to create Google WIF credential");
}

const firebaseCredential: Credential = {
  async getAccessToken() {
    const { token } = await googleCredential.getAccessToken();
    const expiryDate = googleCredential.credentials.expiry_date;
    if (!token || !expiryDate) {
      throw new Error("Google Workload Identity did not return a valid access token.");
    }
    return {
      access_token: token,
      expires_in: Math.max(0, Math.floor((expiryDate - Date.now()) / 1000)),
    };
  },
};

const app =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        projectId,
        credential: firebaseCredential,
      });

export const firebaseAdminAuth = getAuth(app);
