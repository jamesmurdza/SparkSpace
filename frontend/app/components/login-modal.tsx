"use client"

import type React from "react"

interface LoginModalProps {
  isOpen: boolean
  onClose: () => void
  onLoginClick: () => void
  switchToSignup: () => void
}

export function LoginModal({ isOpen, onClose, onLoginClick, switchToSignup }: LoginModalProps) {
  if (!isOpen) return null

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault()
    console.log("Login submitted")
    onLoginClick()
    onClose()
  }

  const handleGoogleLogin = () => {
    console.log("Google login clicked")
    onLoginClick()
    onClose()
  }

  return (
    <>
      {/* Transparent backdrop - shows background content */}
      <div className="fixed inset-0 bg-black/25 flex items-center justify-center p-4 z-30" onClick={onClose}>
        {/* White login modal with specific dimensions */}
        <div
          className="bg-white w-full max-w-[550px] h-auto max-h-[90vh] overflow-y-auto rounded-2xl p-6 sm:p-8 md:p-10 text-black relative"
          onClick={(e) => e.stopPropagation()} // Prevent closing when clicking inside modal
        >
          {/* Close button - top right corner */}
          <img
            src="/cross.svg"
            className="absolute top-4 right-4 w-6 h-6 cursor-pointer hover:opacity-70 transition-opacity duration-200"
            alt="Close"
            onClick={onClose}
          />

          <form onSubmit={handleLogin} className="space-y-4">
            <p className="text-3xl font-semibold">Log In</p>

            <input
              id="email"
              type="email"
              placeholder="Email Address"
              required
              className="w-full p-3 border border-gray-300 rounded-xl shadow-sm focus:outline-none focus:ring focus:ring-blue-700 focus:border-blue-400 focus:border-2"
            />

            <input
              id="password"
              type="password"
              placeholder="Password"
              required
              className="w-full p-3 border border-gray-300 rounded-xl shadow-sm focus:outline-none focus:ring focus:ring-blue-700 focus:border-blue-400 focus:border-2"
            />

            <p className="text-sm text-blue-600 hover:text-blue-700 hover:underline transition-colors duration-200 cursor-pointer">
              Forgot Password?
            </p>

            <button
              type="submit"
              className="w-full bg-blue-500 hover:bg-blue-600 text-white rounded-full px-6 py-3 font-medium transition-all duration-300 hover:opacity-90 cursor-pointer shadow-md hover:shadow-lg"
            >
              Log in
            </button>

            <div className="text-center text-sm text-gray-600">
              {"Don't have an account yet? "}
              <button
                type="button"
                onClick={() => {
                  onClose()
                  switchToSignup(); 
                }}
                className="text-blue-600 hover:text-blue-700 hover:underline font-medium transition-colors duration-200"
              >
                Sign up
              </button>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full bg-gray-900 text-white border border-gray-900 hover:bg-gray-800 hover:border-gray-800 transition-all duration-300 rounded-full px-6 py-3 font-semibold cursor-pointer relative shadow-md hover:shadow-lg"
            >
              <img src="/google_icon.svg" className="w-6 absolute left-6" alt="Google" />
              Sign in with google
            </button>
          </form>
        </div>
      </div>
    </>
  )
}
