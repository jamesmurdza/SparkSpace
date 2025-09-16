"use client"
import { useState, useEffect, useRef} from "react"
import type React from "react"

import { supabase } from "@/lib/supabaseClient"
import { v4 as uuidv4 } from "uuid"

interface Message {
  id?: number
  type: "human" | "ai" | "system"
  content: string
  timestamp?: string
  source?: string  
}

interface Document {
  document_id: string
  filename: string
  file_type: string
  file_size: number
  chunk_count: number
  created_at: string
  is_web_page: boolean
}

const Chat = () => {
  const [messages, setMessages] = useState<Message[]>([])
  const [inputValue, setInputValue] = useState<string>("")
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [sessionId, setSessionId] = useState<string>("")
  // const [documents, setDocuments] = useState<Document[]>([])
  const [documents, setDocuments] = useState<Document | null>(null)
  const [isUploadingDoc, setIsUploadingDoc] = useState<boolean>(false)
  const [dragActive, setDragActive] = useState<boolean>(false)
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true)
  const [authReady, setAuthReady] = useState<boolean>(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const urlInputRef = useRef<HTMLInputElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Wait for Supabase auth to initialize
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setAuthReady(true)
    })

    // Also check current session
    supabase.auth.getSession().then(() => {
      setAuthReady(true)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!authReady) return // Wait for auth to be ready
    const initializeSession = async () => {
      try {
        setIsInitialLoading(true)
        const existing = localStorage.getItem("chat_session_id")
        let currentSessionId = ""
        
        if (existing) {
          currentSessionId = existing
          setSessionId(existing)
          // Load user's message history for display
          await Promise.all([
            loadMessages(existing).catch(() => setMessages([])),   // fallback empty
            // loadDocuments(existing).catch(() => setDocuments([])) // fallback empty
          ])
        } else {
          const newId = uuidv4()
          localStorage.setItem("chat_session_id", newId)
          currentSessionId = newId
          setSessionId(newId)

          await Promise.all([
            loadMessages(currentSessionId).catch(() => setMessages([])),
            // loadDocuments(currentSessionId).catch(() => setDocuments([]))
          ])
        }
      } catch (error) {
        console.error("Failed to initialize session:", error)
        setMessages([])
        // setDocuments([])
      } finally {
        setIsInitialLoading(false)
      }
    }
    
    initializeSession()
  }, [authReady])

  const loadMessages = async (sessionId: string) => {
    try {
      const response = await fetch(`http://localhost:8000/api/messages/${sessionId}?limit=50`)
      if (response.ok) {
        const messageHistory = await response.json()
        setMessages(messageHistory)
      } else {
        console.error("Failed to load messages, status:", response.status)
        setMessages([])
      }
    } catch (error) {
      console.error("Failed to load message history:", error)
      setMessages([])
    }
  }

  // const loadDocuments = async (sessionId: string): Promise<void> => {
  //   try {
  //     const {
  //       data: { session },
  //     } = await supabase.auth.getSession()
  //     const res = await fetch(`http://localhost:8000/api/documents/list/${sessionId}`, {
  //       headers: {
  //         Authorization: `Bearer ${session?.access_token}`,
  //         "Content-Type": "application/json",
  //       },
  //     })
  //     if (res.ok) {
  //       const data = await res.json()
  //       setDocuments(data.documents || [])
  //     }
  //   } catch (error) {
  //     console.error("Failed to load documents:", error)
  //   }
  // }

  const uploadFile = async (file: File): Promise<void> => {
    const {
      data: { session },
    } = await supabase.auth.getSession()
    const formData = new FormData()
    formData.append("file", file)
    formData.append("session_id", sessionId)

    try {
      const res = await fetch("http://localhost:8000/api/documents/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: formData,
      })

      const data = await res.json()
      if (res.ok) {
        setMessages((prev: Message[]) => [
          ...prev,
          {
            type: "system",
            content: `✅ Document "${data.document.filename}" uploaded successfully (${data.document.chunk_count} chunks processed)`,
            timestamp: new Date().toISOString(),
          },
        ])
        setDocuments(data.document || null)
      } else {
        throw new Error(data.detail || "Upload failed")
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error"
      setMessages((prev: Message[]) => [
        ...prev,
        {
          type: "system",
          content: `❌ Upload failed: ${errorMessage}`,
          timestamp: new Date().toISOString(),
        },
      ])
    }
  }

  const uploadUrl = async (url: string): Promise<void> => {
    const {
      data: { session },
    } = await supabase.auth.getSession()
    const formData = new FormData()
    formData.append("url", url)
    formData.append("session_id", sessionId)

    try {
      const res = await fetch("http://localhost:8000/api/documents/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: formData,
      })

      const data = await res.json()
      if (res.ok) {
        setMessages((prev: Message[]) => [
          ...prev,
          {
            type: "system",
            content: `✅ Web page "${data.document.url}" processed successfully (${data.document.chunk_count} chunks)`,
            timestamp: new Date().toISOString(),
          },
        ])
        setDocuments(data.document || null)
      } else {
        throw new Error(data.detail || "URL processing failed")
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error"
      setMessages((prev: Message[]) => [
        ...prev,
        {
          type: "system",
          content: `❌ URL processing failed: ${errorMessage}`,
          timestamp: new Date().toISOString(),
        },
      ])
    }
  }

  // const deleteDocument = async (documentId: string, filename: string): Promise<void> => {
  //   if (!window.confirm(`Delete "${filename}"?`)) return

  //   try {
  //     const {
  //       data: { session },
  //     } = await supabase.auth.getSession()
  //     const res = await fetch(`http://localhost:8000/api/documents/${documentId}`, {
  //       method: "DELETE",
  //       headers: {
  //         Authorization: `Bearer ${session?.access_token}`,
  //       },
  //     })

  //     if (res.ok) {
  //       setMessages((prev: Message[]) => [
  //         ...prev,
  //         {
  //           type: "system",
  //           content: `🗑️ Document "${filename}" deleted`,
  //           timestamp: new Date().toISOString(),
  //         },
  //       ])
  //       loadDocuments(sessionId)
  //     }
  //   } catch (error) {
  //     console.error("Delete failed:", error)
  //   }
  // }

  const handleDrag = (e: React.DragEvent<HTMLDivElement>): void => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>): void => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0])
    }
  }

  const handleFileUpload = async (file: File): Promise<void> => {
    const allowedTypes = [
      "application/pdf",
      "content/plain",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
    ]

    if (!allowedTypes.includes(file.type) && !file.name.match(/\.(pdf|txt|docx|doc)$/i)) {
      alert("Supported formats: PDF, TXT, DOC, DOCX")
      return
    }

    if (file.size > 50 * 1024 * 1024) {
      alert("File size must be less than 50MB")
      return
    }

    setIsUploadingDoc(true)
    await uploadFile(file)
    setIsUploadingDoc(false)
  }

  const handleUrlSubmit = async (url: string): Promise<void> => {
    if (!url.trim()) return

    setIsUploadingDoc(true)
    await uploadUrl(url.trim())
    setIsUploadingDoc(false)
    if (urlInputRef.current) {
      urlInputRef.current.value = ""
    }
  }

  const handleSend = async (): Promise<void> => {
    const {
      data: { session },
    } = await supabase.auth.getSession()

    const trimmed = inputValue.trim()
    if (!trimmed || isLoading) return

    // Create user message immediately
    const userMessage: Message = { 
      type: "human", 
      content: trimmed,
      timestamp: new Date().toISOString() 
    }
    
    // Create loading message
    const loadingMessage: Message = { 
      type: "ai", 
      content: "Loading......",
      timestamp: new Date().toISOString() 
    }

    // const newMessages: Message[] = [
    //   ...messages,
    //   { type: "human", content: inputValue.trim() },
    //   { type: "ai", content: "Loading......" },
    // ]
    setMessages(prev => [...prev, userMessage, loadingMessage])
    setInputValue("")
    setIsLoading(true)

    try {
      // const endpoint = 
      //   documents.length > 0
      //     ? "http://localhost:8000/api/mentor/enhanced-chat"
      //     : "http://localhost:8000/api/mentor/chat"

      // Check if documents exist before sending request
      const hasDocuments = !!documents

      const res = await fetch("http://localhost:8000/api/mentor/enhanced-chat", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: trimmed,
          session_id: sessionId,
          has_documents: hasDocuments, // Pass documents flag to backend
          document_id: documents?.document_id || null
        }),
      })

      const data = await res.json()

      if (res.ok) {
        const responsecontent = data.response || "Sorry! I couldn't answer that"
        
        // Create AI response message
        const aiMessage: Message = {
          type: "ai",
          content: responsecontent,
          timestamp: new Date().toISOString(),
          source: data.source,
        }

        // Replace loading message with actual response
        setMessages(prev => {
          const newMessages = [...prev]
          newMessages[newMessages.length - 1] = aiMessage
          return newMessages
        })

          // 🔑 Reset the document after it's used once
        if (hasDocuments) {
          setDocuments(null)
        }
      } else {
        throw new Error(data.detail || "Chat request failed")
      }
    } catch (error) {
      console.error("Chat error:", error)
      // Replace loading message with error
      const errorMessage: Message = { 
        type: "ai", 
        content: "Error connecting to AI Mentor. Please try again.", 
        timestamp: new Date().toISOString() 
      }
      setMessages(prev => {
        const newMessages = [...prev]
        newMessages[newMessages.length - 1] = errorMessage
        return newMessages
      })
    } finally {
      setIsLoading(false)
    }
  }

  // const formatFileSize = (bytes: number): string => {
  //   if (bytes === 0) return "0 Bytes"
  //   const k = 1024
  //   const sizes = ["Bytes", "KB", "MB", "GB"]
  //   const i = Math.floor(Math.log(bytes) / Math.log(k))
  //   return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  // }

  // const getFileIcon = (fileType?: string, isWebPage?: boolean): string => {
  //   if (isWebPage) return "🌐"
  //   if (fileType?.includes("pdf")) return "📄"
  //   if (fileType?.includes("word")) return "📝"
  //   if (fileType?.includes("content")) return "📋"
  //   return "📁"
  // }
const isInitialScroll = useRef(true);

useEffect(() => {
  if (!messagesEndRef.current || messages.length === 0) return;
  
  const isInitial = isInitialScroll.current;
  const delay = isInitialLoading ? 150 : (isInitial ? 100 : 10);
  const behavior = isInitial ? "auto" : "smooth";
  
  setTimeout(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ 
        behavior,
        block: "end"
      });
      
      if (isInitialScroll.current) {
        isInitialScroll.current = false;
      }
    }
  }, delay);
}, [messages, isInitialLoading])

  // Show loading screen during initial load
  if (isInitialLoading) {
    return (
      <div className="mt-12 h-[80vh] bg-cover bg-center text-white rounded-2xl w-full max-w-[80vw] shadow-xl p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="text-2xl mb-4">Loading Chat...</div>
          <div className="text-sm opacity-75">Please wait while we initialize your session</div>
        </div>
      </div>
    )
  }

  return (
    <div
      className="mt-12 h-[80vh] bg-cover bg-center content-white rounded-2xl w-full max-w-[80vw] shadow-xl p-6 space-y-4"
      style={{ backgroundImage: "url('/MENTOR.png')" }}
    >
      <div className="content-xl font-bold content-white border-b border-white pb-4 tracking-wide">AI Mentor</div>

      <div className={`flex flex-col md:flex-row gap-6 transition-all duration-300`}>
        <div
          className={`flex-1 flex flex-col gap-2 overflow-y-auto max-h-[50vh] pr-2 ${dragActive ? "bg-blue-50 border-2 border-dashed border-blue-300" : ""}`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          {dragActive && (
            <div className="flex items-center justify-center h-32 content-blue-600 content-lg font-medium">
              📁 Drop your document here (PDF, TXT, DOC, DOCX)
            </div>
          )}

          {messages.map((msg, i) => (
            <div
              key={msg.id || i}
              className={`max-w-[80%] px-4 py-3 rounded-xl content-sm ${
                msg.type === "human" ? "bg-[#1a1d24] self-end ml-auto" : "bg-[#232732] content-white self-start"
              }`}
            >
              {msg.type === "ai" && msg.source === "documents" && (
                <div className="content-xs content-blue-600 mb-1">📚 From your documents</div>
              )}
              <div className="whitespace-pre-wrap">{msg.content}</div>
              <div className="content-xs opacity-75 mt-1">{msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString() : ''}</div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="relative mt-6">
        <div className="flex gap-2 mb-3">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploadingDoc}
            className="px-3 py-1 content-sm bg-blue-100 hover:bg-blue-200 content-blue-800 rounded-md disabled:opacity-50"
          >
            📎 Upload File
          </button>
          <div className="flex-1">
            <input
              ref={urlInputRef}
              type="url"
              placeholder="Or paste a URL to analyze..."
              className="w-full px-3 py-1 content-sm border rounded-md content-gray-900 bg-white placeholder-gray-500"
              onKeyPress={(e) => {
                if (e.key === "Enter") {
                  handleUrlSubmit((e.target as HTMLInputElement).value)
                }
              }}
            />
          </div>
          <button
            onClick={() => handleUrlSubmit(urlInputRef.current?.value || "")}
            disabled={isUploadingDoc}
            className="px-3 py-1 content-sm bg-green-100 hover:bg-green-200 content-green-800 rounded-md disabled:opacity-50"
          >
            🌐 Add URL
          </button>
        </div>

        <div className="flex gap-2">
          <input
            type="content"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                handleSend()
              }
            }}
            placeholder={"Ask about your documents or chat normally..."}
            className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 bg-white placeholder-gray-500"
            disabled={isLoading}
          />
          <button
            onClick={handleSend}
            disabled={isLoading || !inputValue.trim()}
            className="px-6 py-2 bg-blue-500 content-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? "⏳" : "Send"}
          </button>
        </div>

        {isUploadingDoc && <div className="mt-2 content-sm content-blue-600">🔄 Processing document...</div>}

        <input
          ref={fileInputRef}
          type="file"
          onChange={(e) => {
            const files = e.target.files
            if (files?.[0]) {
              handleFileUpload(files[0])
            }
          }}
          accept=".pdf,.txt,.doc,.docx"
          className="hidden"
        />
      </div>
    </div>
  )
}

export default Chat
