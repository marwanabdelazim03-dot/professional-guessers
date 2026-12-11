/** Public (browser) Firebase config. These values are not secrets. */
export function firebaseClientConfig() {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
  };
}

export function firebaseClientStatus() {
  const c = firebaseClientConfig();
  return {
    apiKeyPresent: Boolean(c.apiKey),
    authDomainPresent: Boolean(c.authDomain),
    projectIdPresent: Boolean(c.projectId),
    storageBucketPresent: Boolean(c.storageBucket),
    appIdPresent: Boolean(c.appId),
    configured: Boolean(c.apiKey && c.authDomain && c.projectId && c.appId),
  };
}
