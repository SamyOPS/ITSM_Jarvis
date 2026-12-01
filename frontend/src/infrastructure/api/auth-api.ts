import { apiFetch } from './api-fetch';
import type { AdminUserSummary } from '../../domain/auth/admin-user-summary';
import type { AuthenticatedUser } from '../../domain/auth/authenticated-user';
import type { ProtectedApiResult } from '../../domain/auth/protected-api-result';
import type { AuthSessionSnapshot } from '../../domain/auth/auth-session';
import type { AuthSetupSnapshot } from '../../domain/auth/auth-setup';
import type { UserRole } from '../../domain/auth/user-role';
import { getFrontendRuntimeConfig } from '../config/env';
import { getFrontendSupabaseConfig } from '../config/supabase-env';
import { encodeStoragePath } from './ticketing-api.helpers';

export const PROFILE_PHOTO_BUCKET_ID = 'profile-photos';

export async function fetchAuthSetup(): Promise<AuthSetupSnapshot> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(`${apiUrl}/auth/setup`, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Auth setup failed with status ${response.status}`);
  }

  return (await response.json()) as AuthSetupSnapshot;
}

export async function loginWithPassword(
  email: string,
  password: string,
): Promise<AuthSessionSnapshot> {
  const response = await fetchSupabaseToken('password', { email, password });

  if (!response.ok) {
    throw new Error(
      await readApiErrorMessage(
        response,
        `Supabase login failed with status ${response.status}`,
      ),
    );
  }

  return buildAuthSessionFromTokenResponse(response);
}

export async function refreshAuthSession(
  refreshToken: string,
): Promise<AuthSessionSnapshot> {
  const response = await fetchSupabaseToken('refresh_token', {
    refresh_token: refreshToken,
  });

  if (!response.ok) {
    throw new Error(
      await readApiErrorMessage(
        response,
        `Supabase refresh failed with status ${response.status}`,
      ),
    );
  }

  return buildAuthSessionFromTokenResponse(response);
}

export async function requestPasswordReset(email: string): Promise<void> {
  const supabaseConfig = getFrontendSupabaseConfig();
  const redirectTo = `${window.location.origin}/auth/reset-password`;
  const response = await apiFetch(
    `${supabaseConfig.url}/auth/v1/recover?redirect_to=${encodeURIComponent(
      redirectTo,
    )}`,
    {
      method: 'POST',
      headers: {
        apikey: supabaseConfig.anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email }),
    },
  );

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `Password reset request failed with status ${response.status}`,
    );
  }
}

export async function updatePasswordWithRecoveryToken(
  accessToken: string,
  password: string,
): Promise<void> {
  return updateCurrentUserPassword(accessToken, password);
}

export async function updateCurrentUserPassword(
  accessToken: string,
  password: string,
): Promise<void> {
  const supabaseConfig = getFrontendSupabaseConfig();
  const response = await apiFetch(`${supabaseConfig.url}/auth/v1/user`, {
    method: 'PUT',
    headers: {
      apikey: supabaseConfig.anonKey,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password }),
  });

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `Password update failed with status ${response.status}`,
    );
  }
}

export async function fetchCurrentUser(
  accessToken: string,
): Promise<AuthenticatedUser> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(`${apiUrl}/auth/me`, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `Current user lookup failed with status ${response.status}`,
    );
  }

  return (await response.json()) as AuthenticatedUser;
}

export async function fetchProtectedAgentArea(
  accessToken: string,
): Promise<ProtectedApiResult> {
  return fetchProtectedArea('/auth/agent-area', accessToken);
}

export async function fetchProtectedAdminArea(
  accessToken: string,
): Promise<ProtectedApiResult> {
  return fetchProtectedArea('/auth/admin-area', accessToken);
}

export async function fetchAdminUsers(
  accessToken: string,
): Promise<AdminUserSummary[]> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(`${apiUrl}/auth/admin/users`, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `Admin users lookup failed with status ${response.status}`,
    );
  }

  return (await response.json()) as AdminUserSummary[];
}

export type CreateAdminUserPayload = {
  canManageAssets?: boolean | null;
  canManageKnowledgeBase?: boolean | null;
  canValidateKnowledgeBase?: boolean | null;
  email: string;
  firstName: string | null;
  groupId?: string | null;
  groupIds?: string[] | null;
  isVip?: boolean | null;
  lastName: string | null;
  password: string;
  role: UserRole;
};

export type RegisterRequesterPayload = {
  email: string;
  firstName: string | null;
  lastName: string | null;
  password: string;
};

export type UpdateAdminUserPayload = {
  canManageAssets?: boolean | null;
  canManageKnowledgeBase?: boolean | null;
  canValidateKnowledgeBase?: boolean | null;
  email: string;
  firstName: string | null;
  groupId?: string | null;
  groupIds?: string[] | null;
  isVip?: boolean | null;
  lastName: string | null;
  role: UserRole;
};

export type UpdateProfilePhotoPayload = {
  bucketId: string;
  mimeType: string;
  publicUrl: string;
  sizeBytes: number;
  storagePath: string;
};

export type UserLicenseSnapshot = {
  billableActiveUsers: number;
  maxBillableUsers: number | null;
  remainingBillableUsers: number | null;
};

export async function createAdminUser(
  accessToken: string,
  payload: CreateAdminUserPayload,
): Promise<AdminUserSummary> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(`${apiUrl}/auth/admin/users`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `Admin user creation failed with status ${response.status}`,
    );
  }

  return (await response.json()) as AdminUserSummary;
}

export async function registerRequester(
  payload: RegisterRequesterPayload,
): Promise<AdminUserSummary> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(`${apiUrl}/auth/register`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `Requester registration failed with status ${response.status}`,
    );
  }

  return (await response.json()) as AdminUserSummary;
}

export async function updateAdminUser(
  accessToken: string,
  userId: string,
  payload: UpdateAdminUserPayload,
): Promise<AdminUserSummary> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(`${apiUrl}/auth/admin/users/${userId}`, {
    method: 'PATCH',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `Admin user update failed with status ${response.status}`,
    );
  }

  return (await response.json()) as AdminUserSummary;
}

export async function uploadProfilePhotoBinary(
  accessToken: string,
  storagePath: string,
  file: Blob,
): Promise<string> {
  const supabaseConfig = getFrontendSupabaseConfig();
  const encodedPath = encodeStoragePath(storagePath);
  const response = await apiFetch(
    `${supabaseConfig.url}/storage/v1/object/${PROFILE_PHOTO_BUCKET_ID}/${encodedPath}`,
    {
      method: 'POST',
      headers: {
        apikey: supabaseConfig.anonKey,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': file.type || 'image/png',
        'x-upsert': 'false',
      },
      body: file,
    },
  );

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `Profile photo upload failed with status ${response.status}`,
    );
  }

  return `${supabaseConfig.url}/storage/v1/object/public/${PROFILE_PHOTO_BUCKET_ID}/${encodedPath}`;
}

export async function deleteProfilePhotoBinary(
  accessToken: string,
  storagePaths: string[],
): Promise<void> {
  if (storagePaths.length === 0) {
    return;
  }

  const supabaseConfig = getFrontendSupabaseConfig();
  const response = await apiFetch(
    `${supabaseConfig.url}/storage/v1/object/${PROFILE_PHOTO_BUCKET_ID}`,
    {
      method: 'DELETE',
      headers: {
        apikey: supabaseConfig.anonKey,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prefixes: storagePaths }),
    },
  );

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `Profile photo deletion failed with status ${response.status}`,
    );
  }
}

export async function updateProfilePhoto(
  accessToken: string,
  payload: UpdateProfilePhotoPayload,
): Promise<AdminUserSummary> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(`${apiUrl}/auth/me/profile-photo`, {
    method: 'PATCH',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `Profile photo update failed with status ${response.status}`,
    );
  }

  return (await response.json()) as AdminUserSummary;
}

export async function deleteProfilePhoto(
  accessToken: string,
): Promise<AdminUserSummary> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(`${apiUrl}/auth/me/profile-photo`, {
    method: 'DELETE',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message ||
        `Profile photo metadata deletion failed with status ${response.status}`,
    );
  }

  return (await response.json()) as AdminUserSummary;
}

export async function updateAdminUserStatus(
  accessToken: string,
  userId: string,
  isActive: boolean,
): Promise<AdminUserSummary> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(
    `${apiUrl}/auth/admin/users/${userId}/status`,
    {
      method: 'PATCH',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ isActive }),
    },
  );

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message ||
        `Admin user status update failed with status ${response.status}`,
    );
  }

  return (await response.json()) as AdminUserSummary;
}

export async function updateAdminUserGroups(
  accessToken: string,
  userId: string,
  groupIds: string[],
): Promise<AdminUserSummary> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(
    `${apiUrl}/auth/admin/users/${userId}/groups`,
    {
      method: 'PATCH',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ groupIds }),
    },
  );

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message ||
        `Admin user groups update failed with status ${response.status}`,
    );
  }

  return (await response.json()) as AdminUserSummary;
}

export async function deleteAdminUser(
  accessToken: string,
  userId: string,
): Promise<void> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(`${apiUrl}/auth/admin/users/${userId}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `Admin user deletion failed with status ${response.status}`,
    );
  }
}

export async function fetchUserLicense(
  accessToken: string,
): Promise<UserLicenseSnapshot> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(`${apiUrl}/auth/admin/license`, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `User license lookup failed with status ${response.status}`,
    );
  }

  return (await response.json()) as UserLicenseSnapshot;
}

export async function updateUserLicense(
  accessToken: string,
  maxBillableUsers: number | null,
): Promise<UserLicenseSnapshot> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(`${apiUrl}/auth/admin/license`, {
    method: 'PATCH',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ maxBillableUsers }),
  });

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `User license update failed with status ${response.status}`,
    );
  }

  return (await response.json()) as UserLicenseSnapshot;
}

export async function fetchUserDirectory(
  accessToken: string,
): Promise<AdminUserSummary[]> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(`${apiUrl}/auth/users`, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `Users directory lookup failed with status ${response.status}`,
    );
  }

  return (await response.json()) as AdminUserSummary[];
}

async function fetchProtectedArea(
  path: '/auth/agent-area' | '/auth/admin-area',
  accessToken: string,
): Promise<ProtectedApiResult> {
  const { apiUrl } = getFrontendRuntimeConfig();
  const response = await apiFetch(`${apiUrl}${path}`, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      message || `Protected API call failed with ${response.status}`,
    );
  }

  return (await response.json()) as ProtectedApiResult;
}

async function buildAuthSessionFromTokenResponse(
  response: Response,
): Promise<AuthSessionSnapshot> {
  const payload = (await response.json()) as {
    access_token: string;
    refresh_token: string;
  };
  const user = await fetchCurrentUser(payload.access_token);

  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    user,
  };
}

function fetchSupabaseToken(
  grantType: 'password' | 'refresh_token',
  payload: Record<string, string>,
): Promise<Response> {
  const supabaseConfig = getFrontendSupabaseConfig();

  return apiFetch(
    `${supabaseConfig.url}/auth/v1/token?grant_type=${grantType}`,
    {
      method: 'POST',
      headers: {
        apikey: supabaseConfig.anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );
}

async function readApiErrorMessage(
  response: Response,
  fallbackMessage: string,
): Promise<string> {
  const rawMessage = await response.text();

  if (!rawMessage) {
    return fallbackMessage;
  }

  try {
    const payload = JSON.parse(rawMessage) as {
      error_description?: string;
      message?: string;
      msg?: string;
    };

    return (
      payload.error_description ?? payload.message ?? payload.msg ?? rawMessage
    );
  } catch {
    return rawMessage;
  }
}
