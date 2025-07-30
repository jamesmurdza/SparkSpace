"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginClick: () => void;
  switchToSignup: () => void;
}

export function LoginModal({
  isOpen,
  onClose,
  onLoginClick,
  switchToSignup,
}: LoginModalProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (error) {
      setError(error.message);
    } else {
      console.log("Login successful", data);
      onLoginClick();
      onClose();
    }
  };

  const handleGoogleLogin = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });

    if (error) setError(error.message);
  };

  return (
    <div
      className="fixed inset-0 bg-black/25 flex items-center justify-center p-4 z-30"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-[550px] h-auto max-h-[90vh] overflow-y-auto rounded-2xl p-6 sm:p-8 md:p-10 text-black relative"
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={handleLogin} className="space-y-4">
          <p className="text-3xl font-semibold">Log In</p>

          <input
            type="email"
            placeholder="Email Address"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-xl"
          />

          <input
            type="password"
            placeholder="Password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-xl"
          />

          {error && <p className="text-red-600 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-500 hover:bg-blue-600 text-white rounded-full px-6 py-3 font-medium"
          >
            {loading ? "Logging in..." : "Log in"}
          </button>

          <div className="text-center text-sm text-gray-600">
            Don't have an account yet?{" "}
            <button
              type="button"
              onClick={() => {
                onClose();
                switchToSignup();
              }}
              className="text-blue-600 hover:underline font-medium"
            >
              Sign up
            </button>
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full bg-gray-900 text-white border border-gray-900 rounded-full px-6 py-3 font-semibold"
          >
            Sign in with Google
          </button>
        </form>
      </div>
    </div>
  );
}
