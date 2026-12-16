
"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ArrowRight,
    BriefcaseBusiness,
    Building2,
    CheckCircle2,
    Eye,
    EyeOff,
    LockKeyhole,
    Mail,
    User,
    Loader2,
    Layers3,
} from "lucide-react";
import CopyrightYear from "@/components/CopyrightYear";

export default function RegisterPage() {
    const router = useRouter();

    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const [form, setForm] = useState({
        name: "",
        email: "",
        password: "",
        businessName: "",
        industry: "",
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
            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(form),
            });

            const data = await response.json();

            if (!response.ok) {
                setError(data.message || "Registration failed.");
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
                <Link href="/" className="flex items-center justify-center gap-2.5 mb-8">
                    <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white">
                        <Layers3 size={22} />
                    </div>

                    <span className="text-2xl font-bold tracking-tight text-gray-900">
                        LeadFlow<span className="text-indigo-600">.</span>
                    </span>
                </Link>

                {/* Card */}
                <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-sm">

                    <div className="mb-7">
                        <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                            <BriefcaseBusiness size={23} />
                        </div>

                        <h1 className="text-2xl font-bold text-gray-900">
                            Create your account
                        </h1>

                        <p className="text-sm text-gray-500 mt-2">
                            Get started with LeadFlow and manage your leads in one place.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-5">

                        {/* Full name */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                Full name
                            </label>

                            <div className="relative">
                                <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />

                                <input
                                    type="text"
                                    name="name"
                                    value={form.name}
                                    onChange={handleChange}
                                    placeholder="Enter your name"
                                    autoComplete="name"
                                    required
                                    maxLength={255}
                                    className="w-full h-11 pl-10 pr-4 rounded-lg border border-gray-200 bg-white text-sm text-gray-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 placeholder:text-gray-400"
                                />
                            </div>
                        </div>

                        {/* Email */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                Email address
                            </label>

                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />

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

                        {/* Business name */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                Business name
                            </label>

                            <div className="relative">
                                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />

                                <input
                                    type="text"
                                    name="businessName"
                                    value={form.businessName}
                                    onChange={handleChange}
                                    placeholder="Your company name"
                                    autoComplete="organization"
                                    required
                                    maxLength={255}
                                    className="w-full h-11 pl-10 pr-4 rounded-lg border border-gray-200 bg-white text-sm text-gray-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 placeholder:text-gray-400"
                                />
                            </div>
                        </div>

                        {/* Industry */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                Industry <span className="text-gray-400 font-normal">(Optional)</span>
                            </label>

                            <select
                                name="industry"
                                value={form.industry}
                                onChange={handleChange}
                                className="w-full h-11 px-3 rounded-lg border border-gray-200 bg-white text-sm text-gray-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                            >
                                <option value="">Select your industry</option>
                                <option value="Technology">Technology</option>
                                <option value="Real Estate">Real Estate</option>
                                <option value="Education">Education</option>
                                <option value="Healthcare">Healthcare</option>
                                <option value="Finance">Finance</option>
                                <option value="Marketing">Marketing</option>
                                <option value="Retail">Retail</option>
                                <option value="Other">Other</option>
                            </select>
                        </div>

                        {/* Password */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                Password
                            </label>

                            <div className="relative">
                                <LockKeyhole className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />

                                <input
                                    type={showPassword ? "text" : "password"}
                                    name="password"
                                    value={form.password}
                                    onChange={handleChange}
                                    placeholder="At least 8 characters"
                                    autoComplete="new-password"
                                    required
                                    minLength={8}
                                    maxLength={72}
                                    className="w-full h-11 pl-10 pr-11 rounded-lg border border-gray-200 bg-white text-sm text-gray-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 placeholder:text-gray-400"
                                />

                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                >
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>

                            <p className="text-xs text-gray-400 mt-1.5">
                                Use at least 8 characters.
                            </p>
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
                                    Creating account...
                                </>
                            ) : (
                                <>
                                    Create account
                                    <ArrowRight size={18} />
                                </>
                            )}
                        </button>
                    </form>

                    {/* Free plan */}
                    <div className="mt-6 flex items-center justify-center gap-2 text-xs text-gray-500">
                        <CheckCircle2 size={15} className="text-green-600" />
                        Free plan included. No payment required.
                    </div>
                </div>

                {/* Login */}
                <p className="text-center text-sm text-gray-500 mt-6">
                    Already have an account?{" "}
                    <Link
                        href="/login"
                        className="font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                        Sign in
                    </Link>
                </p>

                <p className="text-center text-xs text-gray-400 mt-5">
                    © <Suspense fallback="2026">
            <CopyrightYear />
          </Suspense> LeadFlow. All rights reserved.
                </p>
            </div>
        </main>
    );
}
