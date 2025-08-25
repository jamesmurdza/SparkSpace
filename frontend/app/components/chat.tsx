"use client";
import { useState, useEffect, useRef } from "react";
import { Send } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { v4 as uuidv4 } from "uuid";

const Chat = () => {
  useEffect(() => {
    const existing = localStorage.getItem("chat_session_id");
    if (existing) {
      setSessionId(existing);
    } else {
      const newId = uuidv4();
      localStorage.setItem("chat_session_id", newId);
      setSessionId(newId);
    }
  }, []);
  const [messages, setMessages] = useState([
    { type: "user", text: "How can I improve my time management skills?" },
    { type: "user", text: "What are some strategies for effective team leadership?" },
    { type: "user", text: "Can you give me tips for public speaking?" },
    {
      type: "ai",
      text:
        "Certainly! One important aspect of public speaking is to know your audience. " +
        "Tailor your message to their interests and level of understanding.",
    },
  ]);

  const [inputValue, setInputValue] = useState("");
  const [isLoading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState("generated-uuid");

  const messagesEndRef = useRef<HTMLDivElement>(null)

  const handleSend = async () => {

    const { data: { session } } = await supabase.auth.getSession();

    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;

    // Add user message
    const newMessages = [...messages, { type: "user", text: inputValue.trim() }, {type: "ai", text: "Loading......"}]
    setMessages(newMessages);
    setInputValue(""); // Clear input
    setLoading(true);

    // Optionally: add auto-reply here later
    try {
      const res = await fetch("http://localhost:8000/api/mentor/chat", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${session?.access_token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: trimmed,
          session_id: sessionId
        })
      });

      const data = await res.json();

      setMessages([...newMessages.slice(0, -1), { type: "ai", text: data.response || "Sorry! I couldn't answer that" }]);
    } catch(error) {
      setMessages([
        ...newMessages.slice(0, -1),
        { type: "ai", text: "Error connecting to AI Mentor. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  return (
    <div className="mt-12 h-[80vh] bg-cover bg-center text-white rounded-2xl w-full max-w-[80vw] shadow-xl p-6 space-y-4"  style={{ backgroundImage: "url('/MENTOR.png')" }}>
     <div className="text-xl font-bold  text-white border-b border-white pb-4 tracking-wide">
  AI Mentor
</div>


      <div className="flex flex-col md:flex-row gap-6">
        

        {/* Chat Messages */}
        <div className="flex-1 flex flex-col gap-2 overflow-y-auto max-h-[50vh] pr-2">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`max-w-[80%] px-4 py-3 rounded-xl text-sm ${
                msg.type === "user"
                  ? "bg-[#1a1d24] self-end ml-auto"
                  : "bg-[#232732] text-white self-start "
              }`}
            >
              {msg.text}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      <div className="relative mt-23">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Type your message..."
          className="w-[99%] bg-[#1a1d24] text-white placeholder-gray-400 rounded-full px-6 py-3 pr-12 outline-none border border-transparent focus:border-gray-600"

          onKeyDown={(e) => e.key === "Enter" && handleSend()}
        />
        <button
          onClick={handleSend}
          className="absolute right-6 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
        >
          <Send size={26} />
        </button>
      </div>
    </div>
  );
};

export default Chat;
