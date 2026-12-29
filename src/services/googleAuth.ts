/**
 * Google Identity Services (GIS) OAuth 2.0 Token Client Integration
 * 
 * Uses client-side token flow with minimal scope: 'https://www.googleapis.com/auth/drive.appdata'
 * Access tokens are held IN-MEMORY ONLY for security (never saved in localStorage or IndexedDB).
 */

import { PREF_KEYS, getPrefRaw, removePref, setPrefRaw } from '../utils/preferencesStorage';

const DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata email profile openid';

interface TokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface UserProfile {
  email?: string;
  name?: string;
  picture?: string;
}

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: string | number;
  error?: string;
  error_description?: string;
  error_uri?: string;
  scope?: string;
  token_type?: string;
}

interface GoogleTokenError {
  type?: string;
  message?: string;
}

class GoogleAuthService {
  private clientId: string = '';
  private tokenClient: TokenClient | null = null;
  private accessToken: string | null = null;
  private tokenExpiresAt: number | null = null;
  private userProfile: UserProfile | null = null;
  private authStateListeners: Array<(connected: boolean, profile: UserProfile | null) => void> = [];
  private pendingRequests: Array<{ resolve: (token: string) => void; reject: (error: Error) => void }> = [];
  private isConnecting: boolean = false;
  private connectionTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private lastSilentRefreshAttempt: number = 0;

  constructor() {
    // Load Client ID from Vite env if available
    const envClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (envClientId && typeof envClientId === 'string' && envClientId.trim()) {
      this.clientId = envClientId.trim();
    } else {
      // Fallback check local override in preferences storage
      const localClientId = getPrefRaw(PREF_KEYS.GOOGLE_CLIENT_ID);
      if (localClientId && localClientId.trim()) {
        this.clientId = localClientId.trim();
      }
    }
  }

  public getClientId(): string {
    return this.clientId;
  }

  public setCustomClientId(clientId: string) {
    this.clientId = clientId.trim();
    if (this.clientId) {
      setPrefRaw(PREF_KEYS.GOOGLE_CLIENT_ID, this.clientId);
    } else {
      removePref(PREF_KEYS.GOOGLE_CLIENT_ID);
    }
    this.tokenClient = null; // Re-initialize with new client ID
  }

  public hasClientId(): boolean {
    return Boolean(this.clientId && this.clientId.includes('.apps.googleusercontent.com'));
  }

  /**
   * Dynamically injects the Google Identity Services script on-demand if window.google is not present.
   */
  private async loadGsiScript(): Promise<void> {
    if (typeof window === 'undefined') return;
    if (window.google?.accounts?.oauth2) return;

    const GSI_URL = 'https://accounts.google.com/gsi/client';
    const existingScript = document.querySelector<HTMLScriptElement>(`script[src="${GSI_URL}"]`);
    if (existingScript) {
      if (window.google?.accounts?.oauth2) return;
      return new Promise<void>((resolve) => {
        existingScript.addEventListener('load', () => resolve(), { once: true });
        existingScript.addEventListener('error', () => resolve(), { once: true });
        setTimeout(resolve, 500);
      });
    }

    return new Promise<void>((resolve) => {
      const script = document.createElement('script');
      script.src = GSI_URL;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => resolve();
      document.head.appendChild(script);
    });
  }

  /**
   * Initializes the GIS Token Client if the google script has loaded.
   */
  public async ensureTokenClient(): Promise<boolean> {
    if (this.tokenClient) return true;
    if (!this.hasClientId()) return false;

    // Dynamically inject Google Identity Services script on-demand if window.google is not present
    if (typeof window !== 'undefined' && !window.google?.accounts?.oauth2) {
      await this.loadGsiScript();
    }

    // Wait up to 5 seconds for google.accounts.oauth2 to be available
    let attempts = 0;
    while (attempts < 50) {
      if (typeof window !== 'undefined' && window.google?.accounts?.oauth2) {
        break;
      }
      await new Promise(res => setTimeout(res, 100));
      attempts++;
    }

    if (!window.google?.accounts?.oauth2) {
      console.warn('[GoogleAuth] Google Identity Services script not yet loaded or blocked by browser.');
      return false;
    }

    try {
      this.tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: this.clientId,
        scope: DRIVE_APPDATA_SCOPE,
        callback: (tokenResponse: GoogleTokenResponse) => {
          this.handleTokenCallback(tokenResponse);
        },
        error_callback: (err: GoogleTokenError) => {
          console.error('[GoogleAuth] Token client error:', err);
          this.isConnecting = false;
          if (this.connectionTimeoutTimer) {
            clearTimeout(this.connectionTimeoutTimer);
            this.connectionTimeoutTimer = null;
          }
          const errorObj = new Error(err?.message || 'Google Auth Error');
          const toReject = [...this.pendingRequests];
          this.pendingRequests = [];
          toReject.forEach(r => r.reject(errorObj));
        },
      });
      return true;
    } catch (err) {
      console.error('[GoogleAuth] Failed to initialize GIS Token Client:', err);
      return false;
    }
  }

  public clearCachedToken(): void {
    this.accessToken = null;
    this.tokenExpiresAt = null;
  }

  private async handleTokenCallback(tokenResponse: GoogleTokenResponse) {
    this.isConnecting = false;
    if (this.connectionTimeoutTimer) {
      clearTimeout(this.connectionTimeoutTimer);
      this.connectionTimeoutTimer = null;
    }

    if (tokenResponse.error) {
      console.error('[GoogleAuth] Token response error:', tokenResponse.error);
      const err = new Error(tokenResponse.error);
      const toReject = [...this.pendingRequests];
      this.pendingRequests = [];
      toReject.forEach(r => r.reject(err));
      return;
    }

    if (tokenResponse.access_token) {
      this.accessToken = tokenResponse.access_token;
      // Expires in tokenResponse.expires_in seconds (usually 3599s), convert to ms timestamp
      const expiresInSeconds = parseInt(String(tokenResponse.expires_in ?? ''), 10) || 3500;
      this.tokenExpiresAt = Date.now() + expiresInSeconds * 1000;

      // Mark connected in session flag (so app knows to prompt silent refresh on next reload)
      setPrefRaw(PREF_KEYS.DRIVE_SYNC_ENABLED, 'true');

      // Fetch user profile for UI
      try {
        await this.fetchUserProfile(this.accessToken!);
      } catch (e) {
        console.warn('[GoogleAuth] Failed to load user profile:', e);
      }

      this.notifyListeners(true, this.userProfile);

      const toResolve = [...this.pendingRequests];
      this.pendingRequests = [];
      toResolve.forEach(r => r.resolve(this.accessToken!));
    }
  }

  /**
   * Request an access token.
   * @param interactive If true, opens Google popup prompt; if false, attempts silent prompt
   */
  public async requestAccessToken(interactive: boolean = true): Promise<string> {
    const ready = await this.ensureTokenClient();
    if (!ready || !this.tokenClient) {
      throw new Error('Google Drive API Client ID is not configured or GIS script unavailable.');
    }

    // If we already have a valid token that hasn't expired (with 2m buffer), return it
    if (this.accessToken && this.tokenExpiresAt && Date.now() < this.tokenExpiresAt - 120000) {
      return this.accessToken;
    }

    if (this.isConnecting) {
      // Already a pending request
      return new Promise((resolve, reject) => {
        this.pendingRequests.push({ resolve, reject });
      });
    }

    this.isConnecting = true;

    return new Promise((resolve, reject) => {
      this.pendingRequests.push({ resolve, reject });

      // 45s safety timeout for interactive/silent prompt
      this.connectionTimeoutTimer = setTimeout(() => {
        if (this.isConnecting) {
          this.isConnecting = false;
          const timeoutErr = new Error('Google authentication request timed out.');
          const toReject = [...this.pendingRequests];
          this.pendingRequests = [];
          toReject.forEach(r => r.reject(timeoutErr));
        }
      }, 45000);

      try {
        // 'select_account' or empty prompt
        this.tokenClient!.requestAccessToken({
          prompt: interactive ? 'consent' : '',
        });
      } catch (err: unknown) {
        this.isConnecting = false;
        if (this.connectionTimeoutTimer) {
          clearTimeout(this.connectionTimeoutTimer);
          this.connectionTimeoutTimer = null;
        }
        const errorObj = err instanceof Error ? err : new Error(String(err));
        const toReject = [...this.pendingRequests];
        this.pendingRequests = [];
        toReject.forEach(r => r.reject(errorObj));
      }
    });
  }

  /**
   * Returns a valid access token or null if not authenticated.
   * Attempts silent refresh if sync was previously enabled.
   */
  public async getValidAccessToken(): Promise<string | null> {
    // 1. In-memory token still valid
    if (this.accessToken && this.tokenExpiresAt && Date.now() < this.tokenExpiresAt - 120000) {
      return this.accessToken;
    }

    // 2. If offline, don't attempt network call
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return null;
    }

    // 3. Silent refresh with cooldown to prevent rapid retry loops
    const now = Date.now();
    if (this.isSyncEnabled() && now - this.lastSilentRefreshAttempt > 60000) {
      this.lastSilentRefreshAttempt = now;
      try {
        return await this.requestAccessToken(false);
      } catch (err) {
        console.warn('[GoogleAuth] Silent token refresh failed, user may need interactive sign-in:', err);
      }
    }

    return null;
  }

  public isConnected(): boolean {
    return Boolean(this.accessToken && this.tokenExpiresAt && Date.now() < this.tokenExpiresAt);
  }

  public isSyncEnabled(): boolean {
    return getPrefRaw(PREF_KEYS.DRIVE_SYNC_ENABLED) === 'true';
  }

  public getUserProfile(): UserProfile | null {
    return this.userProfile;
  }

  public async fetchUserProfile(token: string): Promise<UserProfile> {
    const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch userinfo: ${response.statusText}`);
    }

    const data = await response.json();
    this.userProfile = {
      email: data.email,
      name: data.name,
      picture: data.picture,
    };
    return this.userProfile;
  }

  /**
   * Disconnects Google Drive sync: revokes access token and clears in-memory state.
   * NEVER deletes local data.
   */
  public async disconnect(): Promise<void> {
    if (this.accessToken && window.google?.accounts?.oauth2?.revoke) {
      try {
        window.google.accounts.oauth2.revoke(this.accessToken, () => {
          console.log('[GoogleAuth] Access token revoked.');
        });
      } catch (e) {
        console.warn('[GoogleAuth] Revoke error:', e);
      }
    }

    this.accessToken = null;
    this.tokenExpiresAt = null;
    this.userProfile = null;
    removePref(PREF_KEYS.DRIVE_SYNC_ENABLED);
    this.notifyListeners(false, null);
  }

  public subscribe(listener: (connected: boolean, profile: UserProfile | null) => void): () => void {
    this.authStateListeners.push(listener);
    // Initial emission
    listener(this.isConnected(), this.userProfile);
    return () => {
      this.authStateListeners = this.authStateListeners.filter(l => l !== listener);
    };
  }

  private notifyListeners(connected: boolean, profile: UserProfile | null) {
    this.authStateListeners.forEach(listener => listener(connected, profile));
  }
}

export const googleAuthService = new GoogleAuthService();
