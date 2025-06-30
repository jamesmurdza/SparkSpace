"use client"

import type React from "react"

import { useState, useRef } from "react"
import AutoTranslateMessage from "./auto-translate"
import { useChatMessages } from "./use-chat-msgs"
import EmojiPicker from "./emoji-picker"

export default function SparkSpaceChat() {
  const [autoTranslate, setAutoTranslate] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showChat, setShowChat] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Use the custom hook for message handling
  const { messages, inputMessage, setInputMessage, sendMessage, handleKeyPress, messagesEndRef } = useChatMessages()

  const handleFileSelect = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (files && files.length > 0) {
      const file = files[0]
      console.log("Selected file:", file.name)
      // Here you can handle the file upload logic
      // For now, we'll just log the file name
      alert(`File selected: ${file.name}`)
    }
  }

  const handleEmojiSelect = (emoji: string) => {
    setInputMessage((prev) => prev + emoji)
    setShowEmojiPicker(false)
  }

  const handleEmojiToggle = () => {
    setShowEmojiPicker(!showEmojiPicker)
  }

  return (
    <div className="h-screen flex flex-col font-sans overflow-hidden relative">
      {/* Beautiful Background */}
      <div className="absolute inset-0 bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(120,119,198,0.1),transparent_50%)]"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(147,197,253,0.1),transparent_50%)]"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_90%_10%,rgba(196,181,253,0.1),transparent_50%)]"></div>
      </div>

      {/* Header */}
      <header className="bg-gradient-to-br from-[#90e0ef] to-[##0077b6] backdrop-blur-md border-b border-gray-200/50 relative z-10 shadow-sm">
        <div className="flex items-center justify-between h-16 ml-0 md:ml-20 mr-4 md:mr-8 px-4">
          {/* Mobile menu button */}
          <button
            className="md:hidden p-2 hover:bg-gray-100/50 rounded-lg transition-colors"
            onClick={() => setSidebarOpen((prev) => !prev)}
          >
            <img src="/menu.svg" alt="menu" className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-3 pl-0 md:pl-4">
            <img src="/globe1.svg" alt="globe" className="w-6 h-6 md:w-8 md:h-8" />
            <h1 className="text-lg md:text-2xl lg:text-3xl font-semibold text-gray-800">SparkSpace Chat</h1>
          </div>
          <div className="flex items-center gap-3 md:gap-6">
            <img
              src="/settings.svg"
              alt="settings"
              className="w-8 h-8 md:w-11 md:h-11 cursor-pointer hover:opacity-80 transition-opacity"
            />
            <img
              src="/profile.svg"
              alt="profile"
              className="w-9 h-9 md:w-12 md:h-12 cursor-pointer hover:opacity-80 transition-opacity"
            />
          </div>
        </div>
      </header>

      <main className="flex flex-1 overflow-hidden relative">
        {/* Sidebar */}
        <nav
          className={`fixed top-0 bottom-0 left-0 w-20 bg-gradient-to-br from-[#90e0ef] to-[##0077b6] backdrop-blur-md z-30 transition-transform duration-300 border-r border-blue-200/50 shadow-lg ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
          }`}
        >
          <div className="flex flex-col h-full">
            {/* Menu icon at top of sidebar */}
            <div className="pt-6 pl-5.5">
              <img src="/menu.svg" alt="menu" className="w-9 h-9" />
            </div>
            <div className="flex-1 flex flex-col items-center pt-3">
              <div className="space-y-1">
                <div className="flex flex-col items-center py-12 px-4 hover:bg-blue-200/60 cursor-pointer transition-colors h-20 justify-center rounded-lg mx-2">
                  <img src="/homeopt.svg" alt="home" className="w-10 h-10 mb-1" />
                  <span className="text-xs text-gray-700">Home</span>
                </div>
                <div className="flex flex-col items-center py-12 px-4 hover:bg-blue-200/60 cursor-pointer transition-colors h-20 justify-center rounded-lg mx-2">
                  <img src="/aiopt1.svg" alt="AI" className="w-10 h-10 mb-1" />
                  <span className="text-xs text-gray-700">AI Mentor</span>
                </div>
                <div className="flex flex-col items-center py-12 px-4 hover:bg-blue-200/60 cursor-pointer transition-colors h-20 justify-center rounded-lg mx-2">
                  <img src="/fileopt1.svg" alt="Files" className="w-10 h-10 mb-1" />
                  <span className="text-xs text-gray-700">Files</span>
                </div>
              </div>
            </div>
          </div>
        </nav>

        {/* Mobile overlay - only show when sidebar is open */}
        {sidebarOpen && (
          <div className="fixed inset-0 bg-transparent z-20 md:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        {/* Side Content - Chat List */}
        <div
          className={`ml-0 md:ml-20 w-full md:w-96 bg-yellow-50/90 backdrop-blur-md border-r border-yellow-200/50 flex flex-col h-full relative z-10 transition-all duration-300 shadow-lg ${
            showChat ? "hidden md:flex" : "flex"
          }`}
        >
          {/* Top Section */}
          <div className="p-3 md:p-5 border-b border-yellow-200/50">
            {/* Auto Translate */}
            <div className="flex items-center justify-between w-full md:w-72 h-12 mb-4 px-2 border border-gray-200/50 rounded-lg bg-white/80 backdrop-blur-sm shadow-sm">
              <div className="flex items-center gap-1 pl-2">
                <img src="/language.svg" alt="languages" className="w-5 h-5 md:w-6 md:h-6" />
                <span className="text-sm md:text-lg font-medium text-gray-700">Auto Translate</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer mr-2">
                <input
                  type="checkbox"
                  checked={autoTranslate}
                  onChange={(e) => setAutoTranslate(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="relative w-12 h-7 md:w-14 md:h-8 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-5 md:peer-checked:after:translate-x-6 peer-checked:after:border-white after:content-[''] after:absolute after:top-1 after:left-1 after:bg-white after:rounded-full after:h-5 after:w-5 md:after:h-6 md:after:w-6 after:transition-all peer-checked:bg-blue-500"></div>
              </label>
            </div>

            {/* Search Bar */}
            <div className="relative w-full md:w-72">
              <img
                src="/search.svg"
                alt="search"
                className="absolute left-3 top-1/2 -translate-y-1/2 w-6 h-6 md:w-7 md:h-7 z-10"
              />
              <input
                type="text"
                placeholder="Search group or friends"
                className="w-full h-12 pl-10 md:pl-12 pr-4 border border-gray-200/50 rounded-lg text-sm md:text-lg text-gray-700 placeholder-gray-500 bg-white/80 backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-blue-400/50 shadow-sm"
              />
            </div>
          </div>

          {/* Chats Section */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Study Groups */}
            <div className="border-b border-yellow-200/50 pt-2">
              <div className="flex items-center justify-between px-3 md:px-5 py-2">
                <h2 className="text-xl md:text-2xl font-semibold text-gray-800">Study Groups</h2>
                <div className="w-9 h-9 md:w-11 md:h-11 bg-gray-200/60 backdrop-blur-sm rounded-full flex items-center justify-center cursor-pointer hover:bg-gray-300/60 mr-3 md:mr-5 transition-colors shadow-sm">
                  <img src="/plus.svg" alt="plus" className="w-5 h-5 md:w-7 md:h-7" />
                </div>
              </div>
              <div className="space-y-0">
                <div
                  className="flex items-center justify-between p-2 md:p-3 hover:bg-yellow-100/60 cursor-pointer transition-colors rounded-lg mx-2"
                  onClick={() => setShowChat(true)}
                >
                  <div className="flex items-center gap-2">
                    <img src="/p1.svg" alt="profile" className="w-12 h-12 md:w-16 md:h-16 pr-1 md:pr-2" />
                    <div className="flex-1 min-w-0">
                      <p className="text-lg md:text-xl font-medium text-gray-800 truncate">Programming</p>
                      <p className="text-sm md:text-base text-gray-600 truncate">3/5 persons. Rabia</p>
                    </div>
                  </div>
                  <div className="relative flex-shrink-0">
                    <img src="/msg.svg" alt="message-icon" className="w-8 h-8 md:w-10 md:h-10" />
                    <div className="absolute top-0 left-4 md:left-5 w-4 h-4 md:w-5 md:h-5 bg-red-500 rounded-full flex items-center justify-center text-white text-xs font-medium shadow-sm">
                      1
                    </div>
                  </div>
                </div>
                <div
                  className="flex items-center justify-between p-2 md:p-3 hover:bg-yellow-100/60 cursor-pointer transition-colors rounded-lg mx-2"
                  onClick={() => setShowChat(true)}
                >
                  <div className="flex items-center gap-2">
                    <img src="/p1.svg" alt="profile" className="w-12 h-12 md:w-16 md:h-16 pr-1 md:pr-2" />
                    <div className="flex-1 min-w-0">
                      <p className="text-lg md:text-xl font-medium text-gray-800 truncate">Leetcode</p>
                      <p className="text-sm md:text-base text-gray-600 truncate">10/10 persons. Hamza</p>
                    </div>
                  </div>
                  <div className="relative flex-shrink-0">
                    <img src="/msg.svg" alt="message-icon" className="w-8 h-8 md:w-10 md:h-10" />
                    <div className="absolute top-0 left-4 md:left-5 w-4 h-4 md:w-5 md:h-5 bg-red-500 rounded-full flex items-center justify-center text-white text-xs font-medium shadow-sm">
                      1
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Friends */}
            <div className="border-b border-yellow-200/50 flex-1 overflow-y-auto">
              <div className="flex items-center justify-between px-3 md:px-5 py-2">
                <h2 className="text-xl md:text-2xl font-semibold text-gray-800">Friends</h2>
                <div className="w-9 h-9 md:w-11 md:h-11 bg-gray-200/60 backdrop-blur-sm rounded-full flex items-center justify-center cursor-pointer hover:bg-gray-300/60 mr-3 md:mr-5 transition-colors shadow-sm">
                  <img src="/plus.svg" alt="plus" className="w-5 h-5 md:w-7 md:h-7" />
                </div>
              </div>
              <div className="space-y-0">
                {["Iqra", "Hira", "Hina"].map((name, index) => (
                  <div
                    key={name}
                    className="flex items-center justify-between p-2 md:p-3 hover:bg-yellow-100/60 cursor-pointer transition-colors rounded-lg mx-2"
                    onClick={() => setShowChat(true)}
                  >
                    <div className="flex items-center gap-2">
                      <img src="/p2.svg" alt="profile" className="w-12 h-12 md:w-16 md:h-16 pr-1 md:pr-2" />
                      <div className="flex-1 min-w-0">
                        <p className="text-lg md:text-xl font-medium text-gray-800 truncate">{name}</p>
                        <p className="text-sm md:text-base text-gray-600 truncate">
                          {index === 0 ? "Hey!" : index === 1 ? "Need help with math" : "Hello"}
                        </p>
                      </div>
                    </div>
                    <div className="relative flex-shrink-0">
                      <img src="/msg.svg" alt="message-icon" className="w-8 h-8 md:w-10 md:h-10" />
                      <div className="absolute top-0 left-4 md:left-5 w-4 h-4 md:w-5 md:h-5 bg-red-500 rounded-full flex items-center justify-center text-white text-xs font-medium shadow-sm">
                        1
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Main Content - Chat View */}
        <div
          className={`flex-1 flex flex-col bg-white/80 backdrop-blur-md relative z-10 min-w-0 shadow-lg ${showChat ? "flex" : "hidden md:flex"}`}
        >
          {/* Chat Header */}
          <div className="flex items-center gap-2 md:gap-3 p-2 border-b border-gray-200/50 bg-white/90 backdrop-blur-md shadow-sm">
            {/* Back button for mobile */}
            <button
              className="md:hidden p-2 hover:bg-gray-100/50 rounded-lg mr-2 transition-colors"
              onClick={() => setShowChat(false)}
            >
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <img src="/p1.svg" alt="profile" className="w-12 h-12 md:w-16 md:h-16 pr-1 md:pr-2 flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-lg md:text-xl font-medium text-gray-800 truncate">Leetcode</p>
              <p className="text-sm md:text-base text-gray-600 truncate">10/10 persons. Hamza</p>
            </div>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 flex flex-col justify-end overflow-hidden">
            <div className="flex-1 p-3 md:p-5 overflow-y-auto">
              <div className="flex flex-col justify-end min-h-full">
                <div className="space-y-4 md:space-y-5">
                  {messages.map((msg) => (
                    <AutoTranslateMessage
                      key={msg.id}
                      message={msg.message}
                      originalMessage={msg.originalMessage}
                      isTranslated={msg.isTranslated}
                      autoTranslateEnabled={autoTranslate}
                      sender={msg.sender}
                      time={msg.time}
                      language={msg.language}
                      isOwn={msg.isOwn}
                      profileImage={msg.profileImage}
                    />
                  ))}
                  <div ref={messagesEndRef} />
                </div>
              </div>
            </div>
          </div>

          {/* Message Input */}
          <div className="p-3 md:p-5 bg-white/90 backdrop-blur-md border-t border-gray-200/50 relative">
            {/* Hidden file input */}
            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="*/*" />

            {/* Emoji Picker */}
            {showEmojiPicker && (
              <EmojiPicker onEmojiSelect={handleEmojiSelect} onClose={() => setShowEmojiPicker(false)} />
            )}

            <div className="relative">
              <img
                src="/link.svg"
                alt="link"
                className="absolute left-3 top-1/2 -translate-y-1/2 w-6 h-6 md:w-7 md:h-7 cursor-pointer hover:opacity-80 transition-opacity z-10"
                onClick={handleFileSelect}
              />
              <img
                src="/emoji.svg"
                alt="emoji"
                className="absolute left-11 md:left-12 top-1/2 -translate-y-1/2 w-6 h-6 md:w-7 md:h-7 cursor-pointer hover:opacity-80 transition-opacity z-10"
                onClick={handleEmojiToggle}
              />
              <img
                src="/send.svg"
                alt="send"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 md:w-8 md:h-8 cursor-pointer hover:opacity-80 transition-opacity z-10"
                onClick={sendMessage}
              />
              <input
                type="text"
                placeholder="Type a message....."
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                className="w-full h-10 md:h-12 pl-20 md:pl-24 pr-12 md:pr-14 border border-gray-200/50 rounded-full text-sm md:text-lg text-gray-700 placeholder-gray-500 bg-white/80 backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-blue-400/50 shadow-sm"
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
