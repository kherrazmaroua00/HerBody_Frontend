"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  ApiError,
  login,
  register,
  verifyEmail,
  resendVerificationOtp,
  forgotPassword,
  resetPassword,
} from "@/lib/api/auth";

type FormMode = "login" | "register" | "verify" | "forgot" | "reset";

const config: Record<
  FormMode,
  { title: string; subtitle: string; button: string }
> = {
  login: {
    title: "Welcome back to yourself.",
    subtitle:
      "Sign in to explore your personalized anatomical journey and synchronized biological cadence.",
    button: "Enter HerBody →",
  },
  register: {
    title: "Create your confidential account",
    subtitle: "Join HerBody and start exploring your body with clinical accuracy.",
    button: "Create account →",
  },
  verify: {
    title: "Verify your email",
    subtitle: "Enter the 6-digit code we sent to your email address.",
    button: "Verify email",
  },
  forgot: {
    title: "Forgot your password?",
    subtitle: "Enter your email and we'll send you a reset code.",
    button: "Send reset code",
  },
  reset: {
    title: "Choose a new password",
    subtitle:
      "Enter the code we emailed you and pick a new password (12+ characters).",
    button: "Reset password",
  },
};

export default function AuthForm({ mode }: { mode: FormMode }) {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Pre-fill the email from the URL (?email=...) without useSearchParams,
  // so no <Suspense> is needed.
  useEffect(() => {
    const emailFromUrl = new URLSearchParams(window.location.search).get("email");
    if (emailFromUrl) setEmail(emailFromUrl);
  }, []);

  const isNewPassword = mode === "register" || mode === "reset";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (isNewPassword && password.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }
    if (isNewPassword && password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if ((mode === "verify" || mode === "reset") && otp.length !== 6) {
      setError("Enter the 6-digit code.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "login") {
        await login(email, password, rememberMe);
        sessionStorage.setItem("herbody_user_email", email);
        router.push("/health-journey");
      } else if (mode === "register") {
        await register(fullName.trim(), email, password);
        router.push(`/verify-email?email=${encodeURIComponent(email)}`);
      } else if (mode === "verify") {
        await verifyEmail(email, otp);
        setMessage("Email verified! Redirecting to sign in…");
        setTimeout(() => router.push("/login"), 1200);
      } else if (mode === "forgot") {
        await forgotPassword(email);
        router.push(`/reset-password?email=${encodeURIComponent(email)}`);
      } else if (mode === "reset") {
        await resetPassword(email, otp, password);
        setMessage("Password updated. Redirecting to sign in…");
        setTimeout(() => router.push("/login"), 1200);
      }
    } catch (caught) {
      // Account not verified yet -> send the user to the code screen
      if (mode === "login" && caught instanceof ApiError && caught.status === 403) {
        router.push(`/verify-email?email=${encodeURIComponent(email)}`);
        return;
      }
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to complete this request.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    if (!email) {
      setError("Enter your email first.");
      return;
    }
    setError("");
    setMessage("");
    setResending(true);
    try {
      await resendVerificationOtp(email);
      setMessage("A new code has been sent.");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to resend the code.",
      );
    } finally {
      setResending(false);
    }
  }

  const content = config[mode];

  return (
    <section className="auth-card">
      <Image
        src="/herbody_logo.png"
        alt=""
        width={32}
        height={32}
        className="auth-card-logo"
      />
      <h2>{content.title}</h2>
      <p className="form-subtitle">{content.subtitle}</p>

      <form onSubmit={submit}>
        {mode === "register" && (
          <label>
            <span className="auth-field-heading">
              <span>Full name</span>
            </span>
            <span className="auth-input-wrap">
              <input
                required
                type="text"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                autoComplete="name"
                placeholder="Sarah Ahmed"
              />
            </span>
          </label>
        )}

        <label>
          <span className="auth-field-heading">
            <span>Email Address</span>
            {mode === "login" && (
              <span className="field-note">Medical ID / Personal</span>
            )}
          </span>
          <span className="auth-input-wrap">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m4 7 8 6 8-6" />
            </svg>
            <input
              required
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              placeholder="sophie@example.com"
            />
          </span>
        </label>

        {(mode === "verify" || mode === "reset") && (
          <label>
            <span className="auth-field-heading">
              <span>Verification code</span>
              {mode === "verify" && (
                <button
                  type="button"
                  className="field-link"
                  onClick={resend}
                  disabled={resending}
                >
                  {resending ? "Sending…" : "Resend code"}
                </button>
              )}
            </span>
            <span className="auth-input-wrap">
              <input
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(event) =>
                  setOtp(event.target.value.replace(/\D/g, ""))
                }
                placeholder="123456"
              />
            </span>
          </label>
        )}

        {mode !== "verify" && mode !== "forgot" && (
          <label>
            <span className="auth-field-heading">
              <span>{mode === "reset" ? "New password" : "Password"}</span>
              {mode === "login" && (
                <Link className="field-link" href="/forgot-password">
                  Forgot password?
                </Link>
              )}
            </span>
            <span className="auth-input-wrap">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="8" cy="15" r="4" />
                <path d="m11 12 8-8 2 2-2 2 2 2-3 3-2-2-2 2" />
              </svg>
              <input
                required
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder="••••••••••"
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" />
                  <circle cx="12" cy="12" r="2.5" />
                </svg>
              </button>
            </span>
          </label>
        )}

        {isNewPassword && (
          <label>
            <span className="auth-field-heading">
              <span>Confirm password</span>
            </span>
            <span className="auth-input-wrap">
              <input
                required
                type={showPassword ? "text" : "password"}
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                autoComplete="new-password"
                placeholder="••••••••••"
              />
            </span>
          </label>
        )}

        {mode === "login" && (
          <label className="remember-row">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
            />
            <span>Remember me on this private device</span>
          </label>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="form-success" role="status">
            {message}
          </p>
        )}

        <button className="primary-button" disabled={loading}>
          {loading ? "Please wait…" : content.button}
        </button>
      </form>

      <p className="switch-text">
        {mode === "login" ? (
          <>
            New to HerBody?{" "}
            <Link href="/register">Create your confidential account</Link>
          </>
        ) : mode === "register" ? (
          <>
            Already have an account? <Link href="/login">Sign in</Link>
          </>
        ) : (
          <Link href="/login">← Back to sign in</Link>
        )}
      </p>
    </section>
  );
}