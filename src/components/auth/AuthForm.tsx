
"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  login,
  register,
  verifyEmail,
  resendVerificationOtp,
} from "@/lib/api/auth";

type FormMode = "login" | "register" | "verify" | "forgot" | "reset";

const config: Record<FormMode, { title: string; subtitle: string }> = {
  login: {
    title: "Welcome back to yourself.",
    subtitle:
      "Sign in to explore your personalized anatomical journey and synchronized biological cadence.",
  },
  register: {
    title: "Begin your journey with HerBody.",
    subtitle:
      "Create your confidential account and start exploring your personalized anatomical journey.",
  },
  verify: {
    title: "Verify your email address.",
    subtitle:
      "Enter the six-digit verification code we sent to your email address.",
  },
  forgot: {
    title: "Password recovery unavailable",
    subtitle: "Password recovery is not connected to the backend yet.",
  },
  reset: {
    title: "Password reset unavailable",
    subtitle: "Password reset is not connected to the backend yet.",
  },
};

export default function AuthForm({ mode }: { mode: FormMode }) {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Recover the email used during registration.
  useEffect(() => {
    if (mode === "verify") {
      const pendingEmail = sessionStorage.getItem(
        "herbody_pending_email",
      );

      if (pendingEmail) {
        setEmail(pendingEmail);
      }
    }
  }, [mode]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }

    setLoading(true);

    try {
      await login(email, password, rememberMe);

      sessionStorage.setItem("herbody_user_email", email);

      router.push("/health-journey");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to complete this request.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function submitRegistration(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!fullName.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (password.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const normalizedEmail = email.trim();

      await register(fullName.trim(), normalizedEmail, password);

      sessionStorage.setItem(
        "herbody_pending_email",
        normalizedEmail,
      );

      router.push("/verify-email");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to create your account.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function submitVerification(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!email) {
      setError("Registration email not found. Please register again.");
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid six-digit verification code.");
      return;
    }

    setLoading(true);

    try {
      await verifyEmail(email, otp);

      sessionStorage.removeItem("herbody_pending_email");

      router.push("/login?verified=true");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to verify your email.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    setError("");
    setSuccess("");

    if (!email) {
      setError("Registration email not found. Please register again.");
      return;
    }

    setLoading(true);

    try {
      await resendVerificationOtp(email);

      setSuccess("A new verification code has been sent to your email.");
      setOtp("");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to resend the verification code.",
      );
    } finally {
      setLoading(false);
    }
  }

  const content = config[mode];
  const isRegister = mode === "register";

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

      {(mode === "login" || isRegister) && (
        <>
          <form onSubmit={isRegister ? submitRegistration : submit}>
            {isRegister && (
              <label>
                <span className="auth-field-heading">
                  <span>Full Name</span>
                </span>

                <span className="auth-input-wrap">
                  <input
                    required
                    type="text"
                    value={fullName}
                    onChange={(event) =>
                      setFullName(event.target.value)
                    }
                    autoComplete="name"
                    placeholder="Sarah Ahmed"
                  />
                </span>
              </label>
            )}

            <label>
              <span className="auth-field-heading">
                <span>Email Address</span>

                {!isRegister && (
                  <span className="field-note">
                    Medical ID / Personal
                  </span>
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

            <label>
              <span className="auth-field-heading">
                <span>Password</span>

                {!isRegister && (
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
                  autoComplete={
                    isRegister ? "new-password" : "current-password"
                  }
                  minLength={12}
                  placeholder="••••••••••"
                />

                <button
                  type="button"
                  className="password-toggle"
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                  aria-pressed={showPassword}
                  onClick={() =>
                    setShowPassword((visible) => !visible)
                  }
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

            {isRegister && (
              <label>
                <span className="auth-field-heading">
                  <span>Confirm Password</span>
                </span>

                <span className="auth-input-wrap">
                  <input
                    required
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(event) =>
                      setConfirmPassword(event.target.value)
                    }
                    autoComplete="new-password"
                    minLength={12}
                    placeholder="Re-enter your password"
                  />
                </span>
              </label>
            )}

            {!isRegister && (
              <label className="remember-row">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) =>
                    setRememberMe(event.target.checked)
                  }
                />

                <span>Remember me on this private device</span>
              </label>
            )}

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <button className="primary-button" disabled={loading}>
              {loading
                ? "Please wait…"
                : isRegister
                  ? "Create My Account →"
                  : "Enter HerBody →"}
            </button>
          </form>

          <p className="switch-text">
            {isRegister ? (
              <>
                Already have an account?{" "}
                <Link href="/login">Sign in</Link>
              </>
            ) : (
              <>
                New to HerBody?{" "}
                <Link href="/register">
                  Create your confidential account
                </Link>
              </>
            )}
          </p>
        </>
      )}

      {mode === "verify" && (
        <>
          <form onSubmit={submitVerification}>
            <label>
              <span className="auth-field-heading">
                <span>Email Address</span>
              </span>

              <span className="auth-input-wrap">
                <input
                  type="email"
                  value={email}
                  readOnly
                  placeholder="Your registration email"
                />
              </span>
            </label>

            <label>
              <span className="auth-field-heading">
                <span>Verification Code</span>
              </span>

              <span className="auth-input-wrap">
                <input
                  required
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={otp}
                  onChange={(event) =>
                    setOtp(
                      event.target.value.replace(/\D/g, "").slice(0, 6),
                    )
                  }
                  placeholder="Enter 6-digit code"
                />
              </span>
            </label>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            {success && (
              <p className="switch-text" role="status">
                {success}
              </p>
            )}

            <button
              className="primary-button"
              disabled={loading || !email}
            >
              {loading ? "Verifying…" : "Verify My Email →"}
            </button>
          </form>

          <p className="switch-text">
            Didn't receive the code?{" "}
            <button
              type="button"
              className="field-link"
              disabled={loading || !email}
              onClick={handleResendOtp}
            >
              Resend OTP
            </button>
          </p>
        </>
      )}

      {mode !== "login" &&
        mode !== "register" &&
        mode !== "verify" && (
          <p className="switch-text" role="status">
            <Link href="/login">← Back to sign in</Link>
          </p>
        )}
    </section>
  );
}
