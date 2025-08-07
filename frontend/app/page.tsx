"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import { useNavigation } from "@/app/components/navigation";
import { LoginModal } from "./components/login-modal";
import { supabase } from "@/lib/supabaseClient";
import type { User } from "@supabase/supabase-js";

export default function Component() {
  const {
    navigateToSignup,
    navigateToMindmaps,
    navigateToChat,
    navigateToAIMentor,
  } = useNavigation();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const openLoginModal = () => setIsLoginModalOpen(true);
  const closeLoginModal = () => setIsLoginModalOpen(false);

  useEffect(() => {
    const getUser = async () => {
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();

      if (error) {
        console.error("Error fetching session:", error.message);
        return;
      }

      if (session?.user) {
        setUser(session.user);
      } else {
        setUser(null);
      }
    };

    getUser();

    // ✅ Listen for login/logout
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const handleSwitchToSignup = () => {
    closeLoginModal();
    navigateToSignup();
  };

  const handleLoginSuccess = () => {
    // Handle successful login here
    console.log("Login successful!");
    // You can navigate to dashboard or update user state
  };
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#90e0ef] via-[#0077b6] to-[#03045e]">
      {/* Header */}
      <header className="flex flex-col sm:flex-row justify-between items-center p-6 lg:p-10 gap-4">
        <div className="flex flex-col sm:flex-row items-center gap-4 lg:gap-6">
          <p className="text-2xl lg:text-3xl font-bold text-gray-800 select-none">
            SparkSpace
          </p>
          <nav className="flex gap-4 lg:gap-6">
            <a
              href="#"
              className="text-gray-700 font-semibold sm:text-[18px] hover:text-gray-900 hover:underline transition-all duration-300"
            >
              Home
            </a>
            <a
              href="#features"
              className="text-gray-700 font-semibold sm:text-[18px] hover:text-gray-900 hover:underline transition-all duration-300"
            >
              Features
            </a>
            <a
              href="#"
              className="text-gray-700 font-semibold sm:text-[18px] hover:text-gray-900 hover:underline transition-all duration-300"
            >
              How it works
            </a>
          </nav>
        </div>
        <div className="flex gap-3 lg:gap-4">
          {user ? (
            <div className="bg-blue-600 text-white w-10 h-10 flex items-center justify-center rounded-full font-bold cursor-pointer">
              {/* Show display_name if available, else name, else email initial */}
              {user.user_metadata?.display_name
                ? user.user_metadata.display_name.charAt(0).toUpperCase()
                : user.user_metadata?.name
                ? user.user_metadata.name.charAt(0).toUpperCase()
                : user.email?.charAt(0).toUpperCase() ?? ""}
            </div>
          ) : (
            <>
              <button
                onClick={() => openLoginModal()}
                className="bg-sky-100 text-gray-800 border-gray-300 hover:bg-gray-800 hover:text-sky-100 transition-all duration-300 rounded-full px-6 py-3 font-semibold cursor-pointer"
              >
                Log In
              </button>
              <button
                onClick={() => navigateToSignup()}
                className="bg-blue-500 hover:bg-blue-600 text-white rounded-full px-6 py-3 font-medium transition-all duration-300 hover:opacity-90 cursor-pointer"
              >
                Sign Up
              </button>
            </>
          )}
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="flex flex-col lg:flex-row justify-between items-center px-6 lg:px-10 mt-8 lg:mt-16 gap-8 lg:gap-12">
          <div className="flex-1 max-w-lg lg:max-w-xl">
            <h1 className="text-4xl lg:text-6xl font-bold text-gray-800 leading-tight lg:leading-[1.2] mb-6">
              Your Shortcut to Smarter, Faster Learning
            </h1>
            <p className="text-lg lg:text-xl text-gray-600 mb-8 leading-relaxed">
              Transform your study materials into interactive mindmaps, get
              AI-powered guidance, and connect with learners worldwide
            </p>
            <button className="bg-blue-500 hover:bg-blue-600 text-white rounded-full px-10 py-5 text-lg font-medium transition-all duration-300 hover:opacity-90 cursor-pointer">
              Start Learning
            </button>
          </div>
          <div className="flex-1 max-w-md lg:max-w-2xl">
            <Image
              src="/title.jpg"
              alt="SparkSpace Learning Platform"
              width={800}
              height={500}
              className="w-full h-auto rounded-2xl drop-shadow-2xl shadow-[0_0_100px_rgba(173,216,230,0.9)] hover:shadow-[0_0_150px_rgba(173,216,230,1)] transition-all duration-500"
            />
          </div>
        </section>

        {/* Study Style Section */}
        <section className="mt-16 lg:mt-24">
          <h2 className="text-3xl lg:text-5xl font-semibold text-center text-gray-800 mb-12 lg:mb-16">
            Choose your Study Style
          </h2>
          <div className="mx-6 lg:mx-24 p-6 lg:p-8 bg-white/60 rounded-3xl shadow-xl shadow-black/5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
              {/* Mind Map Card */}
              <div className="relative bg-gradient-to-br from-purple-300 to-purple-400 rounded-3xl h-80 lg:h-96 overflow-hidden shadow-[0_10px_30px_rgba(147,51,234,0.3),0_0_50px_rgba(147,51,234,0.2)] hover:shadow-[0_20px_50px_rgba(147,51,234,0.4),0_0_80px_rgba(147,51,234,0.3)] transition-all duration-500 hover:scale-105">
                <p className="text-white text-xl lg:text-2xl font-semibold text-center pt-6 relative z-10">
                  Mind map
                </p>
                <div className="absolute bottom-0 right-0 w-4/5 h-4/5">
                  <Image
                    src="/study.jpg"
                    alt="Mind mapping feature"
                    width={250}
                    height={300}
                    className="w-full h-full object-cover rounded-tl-3xl rounded-br-3xl"
                  />
                </div>
              </div>

              {/* Study Chat Card */}
              <div className="relative bg-gradient-to-br from-green-300 to-green-400 rounded-3xl h-80 lg:h-96 overflow-hidden shadow-[0_10px_30px_rgba(34,197,94,0.3),0_0_50px_rgba(34,197,94,0.2)] hover:shadow-[0_20px_50px_rgba(34,197,94,0.4),0_0_80px_rgba(34,197,94,0.3)] transition-all duration-500 hover:scale-105">
                <p className="text-white text-xl lg:text-2xl font-semibold text-center pt-6 relative z-10">
                  Study Chat
                </p>
                <div className="absolute bottom-0 right-0 w-4/5 h-4/5">
                  <Image
                    src="/study.jpg"
                    alt="Study chat feature"
                    width={250}
                    height={300}
                    className="w-full h-full object-cover rounded-tl-3xl rounded-br-3xl"
                  />
                </div>
              </div>

              {/* AI Mentor Card */}
              <div className="relative bg-gradient-to-br from-blue-300 to-blue-400 rounded-3xl h-80 lg:h-96 overflow-hidden shadow-[0_10px_30px_rgba(59,130,246,0.3),0_0_50px_rgba(59,130,246,0.2)] hover:shadow-[0_20px_50px_rgba(59,130,246,0.4),0_0_80px_rgba(59,130,246,0.3)] transition-all duration-500 hover:scale-105">
                <p className="text-white text-xl lg:text-2xl font-semibold text-center pt-6 relative z-10">
                  AI Mentor
                </p>
                <div className="absolute bottom-0 right-0 w-4/5 h-4/5">
                  <Image
                    src="/study.jpg"
                    alt="AI mentor feature"
                    width={250}
                    height={300}
                    className="w-full h-full object-cover rounded-tl-3xl rounded-br-3xl"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Detail Section */}
        <section id="features" className="mt-16 lg:mt-24">
          <h2 className="text-3xl lg:text-5xl font-semibold text-center text-gray-800 mb-12 lg:mb-16">
            SparkSpace makes learning fast, smart and effortless.
          </h2>

          {/* Feature 1 - Mind Maps */}
          <div className="bg-gradient-to-r from-purple-100 to-pink-100 p-6 lg:p-12">
            <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-12">
              <div className="flex-1 text-center">
                <h3 className="text-2xl lg:text-3xl font-semibold text-gray-800 mb-4">
                  Visualize your ideas
                </h3>
                <p className="text-lg lg:text-xl text-gray-600 mb-6 leading-relaxed">
                  Turn notes, PDFs, and videos into interactive mind maps that
                  connect everything you are learning.
                </p>
                <button
                  onClick={navigateToMindmaps}
                  className="bg-blue-500 hover:bg-blue-600 text-white rounded-full px-10 py-4 font-medium transition-all duration-300 hover:opacity-90 cursor-pointer"
                >
                  Create Mind Maps
                </button>
              </div>
              <div className="flex-1 max-w-md lg:max-w-lg">
                <div className="bg-white/80 backdrop-blur-sm rounded-3xl p-6 lg:p-8 shadow-lg shadow-black/10">
                  <p className="text-2xl lg:text-3xl font-semibold text-gray-800 text-center mb-8">
                    Upload Files From:
                  </p>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                    <div className="flex flex-col items-center">
                      <Image
                        src="/chrome.svg"
                        alt="Chrome icon"
                        width={64}
                        height={64}
                        className="w-12 h-12 lg:w-16 lg:h-16 mb-2"
                      />
                      <p className="text-lg lg:text-xl font-semibold text-gray-700">
                        Chrome
                      </p>
                    </div>
                    <div className="flex flex-col items-center">
                      <Image
                        src="/pdf.svg"
                        alt="PDF icon"
                        width={64}
                        height={64}
                        className="w-12 h-12 lg:w-16 lg:h-16 mb-2"
                      />
                      <p className="text-lg lg:text-xl font-semibold text-gray-700">
                        PDF
                      </p>
                    </div>
                    <div className="flex flex-col items-center">
                      <Image
                        src="/yt.svg"
                        alt="Youtube icon"
                        width={64}
                        height={64}
                        className="w-12 h-12 lg:w-16 lg:h-16 mb-2"
                      />
                      <p className="text-lg lg:text-xl font-semibold text-gray-700">
                        Youtube
                      </p>
                    </div>
                    <div className="flex flex-col items-center">
                      <Image
                        src="/files.svg"
                        alt="Files icon"
                        width={64}
                        height={64}
                        className="w-12 h-12 lg:w-16 lg:h-16 mb-2"
                      />
                      <p className="text-lg lg:text-xl font-semibold text-gray-700">
                        Files
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Feature 2 - Chat */}
          <div className="bg-gradient-to-r from-green-100 to-emerald-100 p-6 lg:p-12">
            <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-12">
              <div className="flex-1 text-center">
                <h3 className="text-2xl lg:text-3xl font-semibold text-gray-800 mb-4">
                  Chat Without Language Barriers
                </h3>
                <p className="text-lg lg:text-xl text-gray-600 mb-6 leading-relaxed">
                  Talk to Students around the world - messages are translated
                  automatically into your language.
                </p>
                <button
                  onClick={navigateToChat}
                  className="bg-blue-500 hover:bg-blue-600 text-white rounded-full px-10 py-4 font-medium transition-all duration-300 hover:opacity-90 cursor-pointer"
                >
                  Start Chatting
                </button>
              </div>
              <div className="flex-1 max-w-md lg:max-w-lg">
                <Image
                  src="/study.jpg"
                  alt="Global chat feature"
                  width={500}
                  height={280}
                  className="w-full h-70 object-cover rounded-3xl shadow-lg shadow-black/10"
                />
              </div>
            </div>
          </div>

          {/* Feature 3 - AI Mentor */}
          <div className="bg-gradient-to-r from-blue-100 to-indigo-100 p-6 lg:p-12">
            <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-12">
              <div className="flex-1 text-center">
                <h3 className="text-2xl lg:text-3xl font-semibold text-gray-800 mb-4">
                  Guidance, Not Just Answers
                </h3>
                <p className="text-lg lg:text-xl text-gray-600 mb-6 leading-relaxed">
                  An AI mentor that helps you think - choose from guide-only,
                  full answers, or learning mode.
                </p>
                <button
                  onClick={() => {
                    if (!user) {
                      openLoginModal();
                      return;
                    }
                    navigateToAIMentor();
                  }}
                  className="bg-blue-500 hover:bg-blue-600 text-white rounded-full px-10 py-4 font-medium transition-all duration-300 hover:opacity-90 cursor-pointer"
                >
                  Ask AI Mentor
                </button>
              </div>
              <div className="flex-1 max-w-md lg:max-w-lg">
                <Image
                  src="/study.jpg"
                  alt="AI mentor feature"
                  width={500}
                  height={280}
                  className="w-full h-70 object-cover rounded-3xl shadow-lg shadow-black/10"
                />
              </div>
            </div>
          </div>

          {/* Final CTA */}
          <div className="text-center mt-12 lg:mt-16 mb-20 lg:mb-32">
            <button className="bg-blue-500 hover:bg-blue-600 text-white rounded-2xl px-16 py-5 text-xl lg:text-2xl font-medium transition-all duration-300 hover:opacity-90 hover:scale-105 cursor-pointer">
              Start Learning
            </button>
          </div>
        </section>
      </main>

      {/* Login Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={closeLoginModal}
        onLoginClick={handleLoginSuccess}
        switchToSignup={handleSwitchToSignup}
      />
    </div>
  );
}
