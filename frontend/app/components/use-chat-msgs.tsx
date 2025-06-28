"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"

interface Message {
  id: number
  message: string
  originalMessage: string
  isTranslated: boolean
  sender: string
  time: string
  language: string
  isOwn: boolean
  profileImage: string
}

export function useChatMessages() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      message: "Hey!",
      originalMessage: "Hola",
      isTranslated: true,
      sender: "Iqra",
      time: "2:03 PM",
      language: "ES",
      isOwn: false,
      profileImage: "/p2.svg",
    },
    {
      id: 2,
      message: "Hello!",
      originalMessage: "Hello!",
      isTranslated: false,
      sender: "Hafsa",
      time: "2:03 PM",
      language: "EN",
      isOwn: true,
      profileImage: "/profile.svg",
    },
  ])

  const [inputMessage, setInputMessage] = useState("")
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const getCurrentTime = () => {
    const now = new Date()
    return now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  }

  const sendMessage = () => {
    if (inputMessage.trim() === "") return

    const newMessage: Message = {
      id: messages.length + 1,
      message: inputMessage,
      originalMessage: inputMessage,
      isTranslated: false,
      sender: "Hafsa", // Current user
      time: getCurrentTime(),
      language: "EN",
      isOwn: true,
      profileImage: "/profile.svg",
    }

    setMessages((prev) => [...prev, newMessage])
    setInputMessage("")
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault()
      sendMessage()
    }
  }

  return {
    messages,
    inputMessage,
    setInputMessage,
    sendMessage,
    handleKeyPress,
    messagesEndRef,
  }
}
