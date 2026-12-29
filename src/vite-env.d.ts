/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: string;
  error?: string;
}

interface GoogleTokenClientConfig {
  client_id: string;
  scope: string;
  callback: (tokenResponse: GoogleTokenResponse) => void;
  error_callback?: (err: { message?: string }) => void;
}

interface Window {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: GoogleTokenClientConfig) => {
          requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
        };
        revoke?: (token: string, done?: () => void) => void;
      };
    };
  };
}
