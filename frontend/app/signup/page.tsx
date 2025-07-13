"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SignUpPage() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setError("");
    console.log("Sign up submitted");

    // TODO: Add API call for sign up here

    router.push("/"); // Redirect to home
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#90e0ef] via-[#0077b6] to-[#03045e] flex flex-col items-center justify-center px-4 py-6">
      {/* Top App Branding and Back Button */}
      <div className="absolute top-6 left-6 right-6 flex justify-between items-center px-4">
        <p className="text-black text-3xl font-bold">SparkSpace</p>
        <button
          onClick={() => router.push("/")}
          className="text-lg  hover:underline mt-1 bg-blue-700 text-white px-2 py-1 rounded-full transition"
        >
           Back to Home
        </button>
      </div>

      {/* Sign Up Form */}
      <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md mt-20">
        <h2 className="text-3xl font-bold text-center text-gray-800 mb-6">Create Your Account</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            placeholder="Full Name"
            required
            className="w-full p-3 border border-gray-300 rounded-xl focus:outline-none focus:ring focus:ring-blue-400"
          />
          <input
            type="email"
            placeholder="Email Address"
            required
            className="w-full p-3 border border-gray-300 rounded-xl focus:outline-none focus:ring focus:ring-blue-400"
          />
          <input
            type="password"
            placeholder="Password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-xl focus:outline-none focus:ring focus:ring-blue-400"
          />
          <input
            type="password"
            placeholder="Confirm Password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-xl focus:outline-none focus:ring focus:ring-blue-400"
          />

          {error && <p className="text-red-600 text-sm text-center">{error}</p>}

          <button
            type="submit"
            className="w-full bg-blue-500 hover:bg-blue-600 text-white rounded-full py-3 font-semibold transition"
          >
            Sign Up
          </button>

          <p className="text-center text-sm text-gray-600 mt-4">
            Already have an account?{" "}
            <span
              onClick={() => router.push("/")}
              className="text-blue-600 hover:underline cursor-pointer"
            >
              Log In
            </span>
          </p>
        </form>
      </div>
    </div>
  );
}
