"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { trackedFetch } from "@/app/lib/trackedFetch";
import { LoginSchema, getZodFieldErrors } from "@/app/lib/validation";
import { useNavProgress } from "@/app/components/NavigationProgress";

export default function LoginPage() {
  const [authMode, setAuthMode] = useState<"otp" | "password">("otp");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const { navigate } = useNavProgress();

  useEffect(() => {
    const urlError = new URLSearchParams(window.location.search).get("error");
    if (urlError) {
      setError(urlError);
      toast.error(urlError);
    }
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleSendOtp = async () => {
    setError("");
    setFieldErrors({});
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFieldErrors({ Email: "Please enter a valid registered email address." });
      return;
    }

    try {
      setLoading(true);
      const res = await trackedFetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        const errMsg = data.message || "Unable to send OTP.";
        setError(errMsg);
        if (data.retryAfterSeconds) {
          setResendCooldown(Number(data.retryAfterSeconds));
        }
        toast.error(errMsg);
        return;
      }

      setOtpSent(true);
      setOtpCode("");
      setResendCooldown(data.cooldownSeconds ?? 60);
      toast.success("6-digit OTP sent to your email.");
    } catch {
      setError("Something went wrong. Please try again.");
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError("");
    setFieldErrors({});
    const trimmedOtp = otpCode.trim();
    if (!/^\d{6}$/.test(trimmedOtp)) {
      setFieldErrors({ Otp: "Please enter the 6-digit OTP sent to your email." });
      return;
    }

    try {
      setLoading(true);
      const res = await trackedFetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), otp: trimmedOtp }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        const errMsg = data.message || "Invalid or expired OTP.";
        setError(errMsg);
        toast.error(errMsg);
        return;
      }

      toast.success("Login successful! Redirecting...");
      const userRole = data.user?.Role;
      if (userRole === "SUPER_ADMIN") navigate("/super-admin/dashboard");
      else if (userRole === "ADMIN") navigate("/admin/dashboard");
      else if (userRole === "STUDENT") navigate("/student/dashboard");
      else if (userRole === "MENTOR") navigate("/mentor/dashboard");
      else navigate(data.redirectTo || "/");
    } catch {
      setError("Something went wrong. Please try again.");
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    setError("");
    setFieldErrors({});

    const parsed = LoginSchema.safeParse({ Email: email, Password: password });
    if (!parsed.success) {
      setFieldErrors(getZodFieldErrors(parsed.error));
      return;
    }

    try {
      setLoading(true);
      const res = await trackedFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = await res.json();

      if (!res.ok) {
        const errMsg = data.error || "Login failed";
        setError(errMsg);
        toast.error(errMsg);
        return;
      }

      const userRole = data.user.Role;
      toast.success("Login successful! Redirecting...");
      if (userRole === "SUPER_ADMIN") navigate("/super-admin/dashboard");
      else if (userRole === "ADMIN") navigate("/admin/dashboard");
      else if (userRole === "STUDENT") navigate("/student/dashboard");
      else if (userRole === "MENTOR") navigate("/mentor/dashboard");
      else setError("Unknown role. Please contact support.");
    } catch (err) {
      setError("Something went wrong");
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="font-sans bg-background text-foreground antialiased">

      <div className="flex min-h-screen w-full flex-row overflow-hidden">
        {/* Left Side: Visual/Branding */}
        <div className="hidden lg:flex lg:w-1/2 relative bg-neutral-900 items-center justify-center overflow-hidden">
          <div
            className="absolute inset-0 z-0 bg-cover bg-center"
            style={{
              backgroundImage:
                'url("https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80")',
            }}
          />
          <div className="absolute inset-0 z-10 bg-neutral-900/75" />
          <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/70 to-transparent" />

          <div className="relative z-20 flex flex-col items-start justify-end h-full w-full p-16 pb-24 max-w-2xl">
            <div className="mb-6 rounded-full bg-card/10 backdrop-blur-sm px-4 py-1.5 border border-white/20">
              <span className="text-xs font-bold uppercase tracking-wider text-white">
                Mentora Portal
              </span>
            </div>
            <h1 className="text-4xl font-black text-white leading-tight tracking-tight mb-4">
              Structured mentoring, built for modern campuses.
            </h1>
            <p className="text-lg text-white/70 font-medium leading-relaxed max-w-lg">
              Manage mentorship programs, track student progress, and foster
              academic growth from one central hub.
            </p>
          </div>
        </div>

        {/* Right Side: Login Form */}
        <div className="flex w-full lg:w-1/2 flex-col justify-center items-center bg-card px-6 py-12 lg:px-20 relative">
          <div className="w-full max-w-[440px] flex flex-col gap-8">
            {/* Logo */}
            <Link href="/" className="flex items-center">
              <img src="/Mentora.png" alt="Mentora" className="h-12 w-auto object-contain" />
            </Link>

            <Card className="border-0 shadow-none">
              <CardHeader className="px-0">
                <CardTitle className="text-3xl font-black tracking-tight">
                  Welcome back to Mentora
                </CardTitle>
                <CardDescription>
                  New or invited account? Activate with Google or Email OTP. Already have a password? Sign in with Password.
                </CardDescription>
              </CardHeader>

              <CardContent className="px-0 space-y-5">
                <a
                  href="/api/auth/google?mode=login"
                  className="inline-flex h-11 w-full items-center justify-center gap-3 rounded-md border border-border bg-background px-4 text-sm font-semibold text-foreground shadow-xs transition-colors hover:bg-muted"
                >
                  <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  Continue with Google
                </a>

                <div className="relative my-2 flex items-center">
                  <div className="flex-grow border-t border-border" />
                  <span className="mx-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    OR
                  </span>
                  <div className="flex-grow border-t border-border" />
                </div>

                {/* Mode Switcher */}
                <div className="grid grid-cols-2 rounded-lg bg-muted p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setFieldErrors({});
                      setAuthMode("otp");
                    }}
                    className={`rounded-md px-3 py-2 text-xs font-bold transition-colors ${
                      authMode === "otp"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Activate / Email OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setFieldErrors({});
                      setAuthMode("password");
                    }}
                    className={`rounded-md px-3 py-2 text-xs font-bold transition-colors ${
                      authMode === "password"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Password Login
                  </button>
                </div>

                {authMode === "otp" ? (
                  <form
                    noValidate
                    className="flex flex-col gap-5 w-full"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (otpSent) {
                        void handleVerifyOtp();
                      } else {
                        void handleSendOtp();
                      }
                    }}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="email">
                          Email address<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                        </Label>
                        {otpSent && (
                          <button
                            type="button"
                            onClick={() => {
                              setOtpSent(false);
                              setOtpCode("");
                              setError("");
                            }}
                            className="text-xs font-semibold text-primary hover:underline"
                          >
                            Change email
                          </button>
                        )}
                      </div>
                      <Input
                        id="email"
                        className={`h-12 ${fieldErrors.Email ? "border-destructive" : ""}`}
                        placeholder="Enter your registered email"
                        type="email"
                        maxLength={255}
                        readOnly={otpSent}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                      {fieldErrors.Email && <p className="text-xs text-destructive font-medium">{fieldErrors.Email}</p>}
                    </div>

                    {otpSent && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="otp">
                            6-Digit OTP<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                          </Label>
                          <button
                            type="button"
                            disabled={loading || resendCooldown > 0}
                            onClick={() => void handleSendOtp()}
                            className="text-xs font-semibold text-primary hover:underline disabled:text-muted-foreground disabled:no-underline"
                          >
                            {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend OTP"}
                          </button>
                        </div>
                        <Input
                          id="otp"
                          inputMode="numeric"
                          maxLength={6}
                          className={`h-12 tracking-[0.35em] font-mono text-center text-lg ${fieldErrors.Otp ? "border-destructive" : ""}`}
                          placeholder="000000"
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        />
                        {fieldErrors.Otp && <p className="text-xs text-destructive font-medium">{fieldErrors.Otp}</p>}
                        <p className="text-xs text-muted-foreground">
                          Code expires in 5 minutes.
                        </p>
                      </div>
                    )}

                    {error && (
                      <p className="text-destructive text-sm font-medium bg-destructive/10 p-3 rounded-lg">{error}</p>
                    )}

                    <Button type="submit" disabled={loading} size="lg" className="w-full">
                      {loading
                        ? otpSent
                          ? "Verifying..."
                          : "Sending OTP..."
                        : otpSent
                          ? "Verify & Sign In"
                          : "Send OTP"}
                    </Button>

                    <p className="text-xs text-center text-muted-foreground">
                      New accounts are automatically activated on your first Google sign-in or Email OTP verification.
                    </p>
                  </form>
                ) : (
                  <form
                    noValidate
                    className="flex flex-col gap-5 w-full"
                    onSubmit={(e) => { e.preventDefault(); handleLogin(); }}
                  >
                    <div className="space-y-2">
                      <Label htmlFor="email">
                        Email Address<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                      </Label>
                      <Input
                        id="email"
                        className={`h-12 ${fieldErrors.Email ? "border-destructive" : ""}`}
                        placeholder="name@college.edu"
                        type="email"
                        maxLength={255}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                      {fieldErrors.Email && <p className="text-xs text-destructive font-medium">{fieldErrors.Email}</p>}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="password">
                        Password<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                      </Label>
                      <div className="relative">
                        <Input
                          id="password"
                          className={`h-12 pr-12 ${fieldErrors.Password ? "border-destructive" : ""}`}
                          placeholder="Enter your password"
                          type={showPassword ? "text" : "password"}
                          maxLength={128}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-0 top-0 h-full px-3 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                      {fieldErrors.Password && <p className="text-xs text-destructive font-medium">{fieldErrors.Password}</p>}
                    </div>

                    <div className="flex justify-end">
                      <Link
                        href="/forgot-password"
                        className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                      >
                        Forgot Password?
                      </Link>
                    </div>

                    {error && (
                      <p className="text-destructive text-sm font-medium bg-destructive/10 p-3 rounded-lg">{error}</p>
                    )}

                    <Button type="submit" disabled={loading} size="lg" className="w-full">
                      {loading ? "Signing in..." : "Sign In"}
                    </Button>

                    <p className="text-xs text-center text-muted-foreground">
                      New or invited account without a password?{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setError("");
                          setFieldErrors({});
                          setAuthMode("otp");
                        }}
                        className="font-semibold text-primary hover:underline"
                      >
                        Activate with Email OTP
                      </button>
                    </p>
                  </form>
                )}
              </CardContent>
            </Card>

            {/* Footer */}
            <div className="mt-4 pt-6 border-t border-border flex flex-col gap-4 items-center text-center">
              <p className="text-sm text-muted-foreground">
                Having trouble?{" "}
                <span className="text-foreground font-medium">Contact Support</span>
              </p>
              <p className="text-xs text-muted-foreground/50">
                © 2026 Mentora System. All rights reserved.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}