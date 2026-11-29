const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";
const ACCESS_TOKEN_KEY = "herbody_access_token";

type ApiRecord = Record<string, unknown>;

export class ApiError extends Error {
  status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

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
      (value): value is string => typeof value === "string" && value.length > 0,
    ) ?? null
  );
}

// Reads the error message sent by the backend (string or array of strings)
function getErrorMessage(payload: unknown, fallback: string): string {
  if (!isRecord(payload)) return fallback;
  const message = payload.message;
  if (typeof message === "string" && message) return message;
  if (Array.isArray(message) && typeof message[0] === "string") return message[0];
  if (typeof payload.error === "string" && payload.error) return payload.error;
  return fallback;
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

// Generic POST helper used by every endpoint except login
async function post(
  path: string,
  body: unknown,
  fallback: string,
): Promise<unknown> {
  if (!API_URL) throw new ApiError("API configuration is missing.");

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      "Unable to reach the server. Check your connection and try again.",
    );
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(getErrorMessage(payload, fallback), response.status);
  }
  return payload;
}

export async function login(
  email: string,
  password: string,
  rememberMe = false,
): Promise<void> {
  if (!API_URL) throw new ApiError("API configuration is missing.");

  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new ApiError(
      "Unable to reach the server. Check your connection and try again.",
    );
  }
  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401)
      throw new ApiError("Invalid email or password.", 401);
    if (response.status === 403)
      throw new ApiError("Please verify your email before signing in.", 403);
    throw new ApiError("Unable to sign in. Please try again.", response.status);
  }

  const accessToken = getAccessTokenPayload(payload);
  if (!accessToken)
    throw new ApiError("Sign-in succeeded, but no access token was returned.");
  const storage = rememberMe ? localStorage : sessionStorage;
  const otherStorage = rememberMe ? sessionStorage : localStorage;
  storage.setItem(ACCESS_TOKEN_KEY, accessToken);
  otherStorage.removeItem(ACCESS_TOKEN_KEY);
}

export const register = (fullName: string, email: string, password: string) =>
  post(
    "/api/auth/register",
    { fullName, email, password },
    "Unable to create your account.",
  );

export const verifyEmail = (email: string, otp: string) =>
  post("/api/auth/verify-email", { email, otp }, "Invalid or expired code.");

export const resendVerificationOtp = (email: string) =>
  post(
    "/api/auth/resend-verification-otp",
    { email },
    "Unable to resend the code.",
  );

export const forgotPassword = (email: string) =>
  post("/api/auth/forgot-password", { email }, "Unable to send the reset code.");

// Body fields are a guess (no schema was shown for this endpoint).
// If Swagger says "password" or "code" instead, change it here only.
export const resetPassword = (email: string, otp: string, newPassword: string) =>
  post(
    "/api/auth/reset-password",
    { email, otp, newPassword },
    "Unable to reset your password.",
  );
