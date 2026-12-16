
"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ArrowRight,
    BriefcaseBusiness,
    CheckCircle2,
    Eye,
    EyeOff,
    LockKeyhole,
    Mail,
    Loader2,
    Layers3,
} from "lucide-react";
import CopyrightYear from "@/components/CopyrightYear";

export default function LoginPage() {
    const router = useRouter();

    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const [form, setForm] = useState({
        email: "",
        password: "",
    });

    function handleChange(e) {
        setForm({
            ...form,
            [e.target.name]: e.target.value,
        });
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const response = await fetch("/api/auth/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(form),
            });

            const data = await response.json();

            if (!response.ok) {
                setError(data.message || "Login failed.");
                return;
            }

            router.push("/dashboard");
            router.refresh();

        } catch {
            setError("Unable to connect to the server. Please try again.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="min-h-screen bg-[#fafafa] flex items-center justify-center px-4 py-10">

            <div className="w-full max-w-[460px]">

                {/* Logo */}
                <Link
                    href="/"
                    className="flex items-center justify-center gap-2.5 mb-8"
                >
                    <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white">
                        <Layers3 size={22} />
                    </div>

                    <span className="text-2xl font-bold tracking-tight text-gray-900">
                        LeadFlow<span className="text-indigo-600">.</span>
                    </span>
                </Link>

                {/* Login Card */}
                <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-sm">

                    <div className="mb-7">
                        <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                            <BriefcaseBusiness size={23} />
                        </div>

                        <h1 className="text-2xl font-bold text-gray-900">
                            Welcome back
                        </h1>

                        <p className="text-sm text-gray-500 mt-2">
                            Sign in to your LeadFlow account and manage your business.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-5">

                        {/* Email */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                Email address
                            </label>

                            <div className="relative">
                                <Mail
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                                    size={18}
                                />

                                <input
                                    type="email"
                                    name="email"
                                    value={form.email}
                                    onChange={handleChange}
                                    placeholder="you@example.com"
                                    autoComplete="email"
                                    required
                                    maxLength={255}
                                    className="w-full h-11 pl-10 pr-4 rounded-lg border border-gray-200 bg-white text-sm text-gray-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 placeholder:text-gray-400"
                                />
                            </div>
                        </div>

                        {/* Password */}
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label className="block text-sm font-medium text-gray-700">
                                    Password
                                </label>
                            </div>

                            <div className="relative">
                                <LockKeyhole
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                                    size={18}
                                />

                                <input
                                    type={showPassword ? "text" : "password"}
                                    name="password"
                                    value={form.password}
                                    onChange={handleChange}
                                    placeholder="Enter your password"
                                    autoComplete="current-password"
                                    required
                                    maxLength={72}
                                    className="w-full h-11 pl-10 pr-11 rounded-lg border border-gray-200 bg-white text-sm text-gray-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 placeholder:text-gray-400"
                                />

                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                >
                                    {showPassword ? (
                                        <EyeOff size={18} />
                                    ) : (
                                        <Eye size={18} />
                                    )}
                                </button>
                            </div>
                        </div>

                        {/* Error */}
                        {error && (
                            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-600">
                                {error}
                            </div>
                        )}

                        {/* Submit */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full h-11 flex items-center justify-center gap-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold transition hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            {loading ? (
                                <>
                                    <Loader2 size={18} className="animate-spin" />
                                    Signing in...
                                </>
                            ) : (
                                <>
                                    Sign in
                                    <ArrowRight size={18} />
                                </>
                            )}
                        </button>

                    </form>

                    {/* Security message */}
                    <div className="mt-6 flex items-center justify-center gap-2 text-xs text-gray-500">
                        <CheckCircle2 size={15} className="text-green-600" />
                        Your account is protected with secure authentication.
                    </div>

                </div>

                {/* Register */}
                <p className="text-center text-sm text-gray-500 mt-6">
                    Don't have an account?{" "}
                    <Link
                        href="/register"
                        className="font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                        Create account
                    </Link>
                </p>

                {/* Footer */}
                <p className="text-center text-xs text-gray-400 mt-5">
                    © <Suspense fallback="2026">
            <CopyrightYear />
          </Suspense> LeadFlow. All rights reserved.
                </p>

            </div>
        </main>
    );
}
