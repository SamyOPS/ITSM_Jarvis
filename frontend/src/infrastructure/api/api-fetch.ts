import {
  demoAccessToken,
  handleDemoRequest,
  isDemoActive,
} from '../demo/demo-api';

export function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const authorization = new Headers(init?.headers).get('Authorization');
  if (isDemoActive() || authorization === `Bearer ${demoAccessToken}`) {
    return handleDemoRequest(url, init);
  }

  return fetch(url, init);
}
