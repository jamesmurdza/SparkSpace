import Chat from "../components/chat";

export default function AiMentor() {
  return (
    <main className="relative min-h-screen flex items-center justify-center bg-gradient-to-br from-[#90e0ef] via-[#0077b6] to-[#03045e] p-4">
      
      {/* Absolute logo in top-left */}
      <div className="absolute top-6 left-6 flex items-center gap-3 z-50">
        <img src="/logo.png" alt="SparkSpace Logo" className="w-10 h-10" />
        <h1 className="text-4xl font-bold italic text-black tracking-wide">SparkSpace</h1>
      </div>

      {/* Chat container centered */}
      <Chat />
    </main>
  );
}
