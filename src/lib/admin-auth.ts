export const ADMIN_PASS_KEY = 'lab-admin-passcode-session';

export function getSavedAdminPasscode(): string {
  try {
    return sessionStorage.getItem(ADMIN_PASS_KEY) || '';
  } catch {
    return '';
  }
}

export function saveAdminPasscode(pass: string) {
  try {
    if (pass) sessionStorage.setItem(ADMIN_PASS_KEY, pass);
    else sessionStorage.removeItem(ADMIN_PASS_KEY);
  } catch {
    // ignore storage errors
  }
}

export function buildWriteHeaders(authHeaders: () => Record<string, string>): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json', ...authHeaders() };
  const adminPass = getSavedAdminPasscode();
  if (adminPass) h['X-Admin-Passcode'] = adminPass;
  return h;
}
