"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Card, CardContent } from "@/app/components/ui/card";
import { Eye, EyeOff, ArrowLeft } from "lucide-react";
import { trackedFetch } from "@/app/lib/trackedFetch";
import { SetupAdminSchema, getZodFieldErrors } from "@/app/lib/validation";
import { useNavProgress } from "@/app/components/NavigationProgress";

export default function SetupAdminForm() {
  const { navigate } = useNavProgress();
  const searchParams = useSearchParams();
  const collegeSidUrl = searchParams.get("CollegeSID");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const urlError = searchParams.get("error");
    if (urlError) {
      setError(urlError);
    }
  }, [searchParams]);
  const [form, setForm] = useState({
    Name: "",
    Email: "",
    Password: "",
    ConfirmPassword: "",
    CollegeSID: collegeSidUrl || "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFieldErrors({});

    const parsed = SetupAdminSchema.safeParse({
      Name: form.Name,
      Email: form.Email,
      Password: form.Password,
      CollegeSID: form.CollegeSID,
    });

    if (!parsed.success) {
      const errs = getZodFieldErrors(parsed.error);
      if (errs.CollegeSID) {
        setError("Invalid registration link");
        delete errs.CollegeSID;
      }
      setFieldErrors(errs);
      return;
    }

    if (form.Password !== form.ConfirmPassword) {
      setFieldErrors({ ConfirmPassword: "Passwords do not match" });
      return;
    }

    if (!agreedTerms) {
      setError("Please agree to the Terms and Privacy Policy.");
      return;
    }

    setLoading(true);
    try {
      const res = await trackedFetch("/api/auth/setup-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Account Creation failed");
        setLoading(false);
        return;
      }

      navigate("/success");
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="bg-background text-foreground font-sans min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8">

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center items-center">
          <img src="/Mentora.png" alt="Mentora" className="h-12 w-auto object-contain" />
        </div>
        <h2 className="mt-6 text-center text-3xl font-bold tracking-tight text-foreground">
          Set up your admin account
        </h2>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          Complete your registration details below to start managing your mentorship program.
        </p>
      </div>

      <div className="mt-10 sm:mx-auto sm:w-full sm:max-w-[540px]">
        <Card>
          <CardContent className="p-6 sm:p-10">
            <form noValidate className="space-y-6" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="name">
                  Full Name<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                </Label>
                <Input
                  id="name"
                  maxLength={100}
                  className={`h-12 ${fieldErrors.Name ? "border-destructive" : ""}`}
                  placeholder="Dr. John Doe"
                  value={form.Name}
                  onChange={(e) => setForm({ ...form, Name: e.target.value })}
                />
                {fieldErrors.Name && <p className="text-xs text-destructive font-medium">{fieldErrors.Name}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">
                  Email Address<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  maxLength={255}
                  className={`h-12 ${fieldErrors.Email ? "border-destructive" : ""}`}
                  placeholder="admin@college.edu"
                  value={form.Email}
                  onChange={(e) => setForm({ ...form, Email: e.target.value })}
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
                    type={showPassword ? "text" : "password"}
                    maxLength={128}
                    className={`h-12 pr-12 ${fieldErrors.Password ? "border-destructive" : ""}`}
                    placeholder="At least 8 characters with letters & numbers"
                    value={form.Password}
                    onChange={(e) => setForm({ ...form, Password: e.target.value })}
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3.5 text-muted-foreground hover:text-foreground">
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {fieldErrors.Password && <p className="text-xs text-destructive font-medium">{fieldErrors.Password}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirm-password">
                  Confirm Password<span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
                </Label>
                <div className="relative">
                  <Input
                    id="confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    maxLength={128}
                    className={`h-12 pr-12 ${fieldErrors.ConfirmPassword ? "border-destructive" : ""}`}
                    placeholder="••••••••"
                    value={form.ConfirmPassword}
                    onChange={(e) => setForm({ ...form, ConfirmPassword: e.target.value })}
                  />
                  <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-3.5 text-muted-foreground hover:text-foreground">
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {fieldErrors.ConfirmPassword && <p className="text-xs text-destructive font-medium">{fieldErrors.ConfirmPassword}</p>}
              </div>

              <div className="flex items-start">
                <input type="checkbox" className="h-4 w-4 rounded border-input mt-1"
                  checked={agreedTerms} onChange={(e) => setAgreedTerms(e.target.checked)} />
                <label className="ml-3 text-sm text-muted-foreground">
                  I agree to the{" "}
                  <span className="font-semibold text-foreground">Terms</span>{" "}
                  and{" "}
                  <span className="font-semibold text-foreground">Privacy Policy</span>.
                </label>
              </div>

              {error && (
                <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg font-medium">{error}</p>
              )}

              <Button type="submit" disabled={loading} size="lg" className="w-full">
                {loading ? "Creating..." : "Create Account"}
              </Button>

              {form.CollegeSID && (
                <>
                  <div className="relative flex items-center">
                    <div className="flex-grow border-t border-border" />
                    <span className="mx-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Or
                    </span>
                    <div className="flex-grow border-t border-border" />
                  </div>

                  <a
                    href={`/api/auth/google?mode=setup-admin&collegeSid=${encodeURIComponent(form.CollegeSID)}`}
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
                    Sign up with Google
                  </a>
                </>
              )}

              <div className="text-center pt-4 border-t border-border">
                <Link href="/register"
                  className="flex items-center justify-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors">
                  <ArrowLeft size={14} />
                  Back to Registration
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
