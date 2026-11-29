
const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";
const ACCESS_TOKEN_KEY = "herbody_access_token";

type ApiRecord = Record<string, unknown>;

function isRecord(value: unknown): value is ApiRecord {
  return typeof value === "object" && value !== null;
}

function getAccessTokenPayload(payload: unknown): string | null {
  if (!isRecord(payload)) return null;

  const data = isRecord(payload.data) ? payload.data : null;

  const candidates = [
    payload.accessToken,
    payload.access_token,
    payload.jwt,
    payload.token,
    data?.accessToken,
    data?.access_token,
    data?.jwt,
    data?.token,
  ];

  return (
    candidates.find(
      (value): value is string =>
        typeof value === "string" && value.length > 0,
    ) ?? null
  );
}

export function getAccessToken(): string | null {
  return (
    sessionStorage.getItem(ACCESS_TOKEN_KEY) ??
    localStorage.getItem(ACCESS_TOKEN_KEY)
  );
}

export function clearAccessToken(): void {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(ACCESS_TOKEN_KEY);
}

export async function login(
  email: string,
  password: string,
  rememberMe = false,
): Promise<void> {
  if (!API_URL) throw new Error("API configuration is missing.");

  let response: Response;

  try {
    response = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new Error(
      "Unable to reach the server. Check your connection and try again.",
    );
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("Invalid email or password.");
    }

    if (response.status === 403) {
      throw new Error("Please verify your email before signing in.");
    }

    throw new Error("Unable to sign in. Please try again.");
  }

  const accessToken = getAccessTokenPayload(payload);

  if (!accessToken) {
    throw new Error(
      "Sign-in succeeded, but no access token was returned.",
    );
  }

  const storage = rememberMe ? localStorage : sessionStorage;
  const otherStorage = rememberMe ? sessionStorage : localStorage;

  storage.setItem(ACCESS_TOKEN_KEY, accessToken);
  otherStorage.removeItem(ACCESS_TOKEN_KEY);
}

export async function register(
  fullName: string,
  email: string,
  password: string,
): Promise<void> {
  if (!API_URL) throw new Error("API configuration is missing.");

  let response: Response;

  try {
    response = await fetch(`${API_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, email, password }),
    });
  } catch {
    throw new Error(
      "Unable to reach the server. Check your connection and try again.",
    );
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 409) {
      throw new Error("An account with this email already exists.");
    }

    if (response.status === 400) {
      throw new Error("Please check your registration information.");
    }

    throw new Error(
      "Unable to create your account. Please try again.",
    );
  }
}

export async function verifyEmail(
  email: string,
  otp: string,
): Promise<void> {
  if (!API_URL) throw new Error("API configuration is missing.");

  let response: Response;

  try {
    response = await fetch(`${API_URL}/api/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, otp }),
    });
  } catch {
    throw new Error(
      "Unable to reach the server. Check your connection and try again.",
    );
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 400) {
      throw new Error("Invalid or expired verification code.");
    }

    if (response.status === 404) {
      throw new Error("No account was found for this email.");
    }

    throw new Error(
      "Unable to verify your email. Please try again.",
    );
  }
}

export async function resendVerificationOtp(
  email: string,
): Promise<void> {
  if (!API_URL) throw new Error("API configuration is missing.");

  let response: Response;

  try {
    response = await fetch(
      `${API_URL}/api/auth/resend-verification-otp`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      },
    );
  } catch {
    throw new Error(
      "Unable to reach the server. Check your connection and try again.",
    );
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      "Unable to resend the verification code. Please try again.",
    );
  }
}
