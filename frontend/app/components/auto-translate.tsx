"use client"

interface AutoTranslateMessageProps {
  message: string
  originalMessage: string
  isTranslated: boolean
  autoTranslateEnabled: boolean
  sender: string
  time: string
  language: string
  isOwn: boolean
  profileImage: string
}

export default function AutoTranslateMessage({
  message,
  originalMessage,
  isTranslated,
  autoTranslateEnabled,
  sender,
  time,
  language,
  isOwn,
  profileImage,
}: AutoTranslateMessageProps) {
  // Determine what to display based on auto-translate setting
  const displayMessage = autoTranslateEnabled && isTranslated ? message : originalMessage
  const showOriginalSection = autoTranslateEnabled && isTranslated

  return (
    <div className={`flex flex-col ${isOwn ? "items-end" : ""}`}>
      {/* Message Header - Only for other users */}
      {!isOwn && (
        <div className="flex items-center gap-2 mb-2">
          <img
            src={profileImage || "/placeholder.svg"}
            alt="profile"
            className="w-10 h-10 md:w-12 md:h-12 flex-shrink-0"
          />
          <div className="flex items-center gap-2 md:gap-3 text-sm flex-wrap">
            <span className="font-medium text-gray-800 text-lg md:text-xl">{sender}</span>
            <span
              className={`px-2 py-1 rounded font-medium text-sm md:text-lg text-gray-800 shadow-sm ${
                language === "ES" ? "bg-orange-200/80" : "bg-green-200/80"
              } backdrop-blur-sm`}
            >
              {language}
            </span>
          </div>
        </div>
      )}

      {/* Message Content */}
      <div className={`${isOwn ? "mr-0" : "ml-12 md:ml-14"}`}>
        <div
          className={`border border-gray-200/50 rounded-2xl p-3 shadow-md backdrop-blur-sm ${
            isOwn ? "bg-blue-100/80 border-blue-200/50 w-auto max-w-xs" : "bg-white/90 w-full max-w-xs md:w-48"
          } ${showOriginalSection ? "min-h-20" : ""}`}
        >
          {/* Main Message Text */}
          <p className="font-medium text-gray-800 text-sm md:text-base">{displayMessage}</p>

          {/* Time inside message box */}
          <div className={`flex mt-2 ${isOwn ? "justify-end" : "justify-start"}`}>
            <span className="text-xs text-gray-500">{time}</span>
          </div>

          {/* Original Text Section - Only show when auto-translate is ON and message is translated */}
          {showOriginalSection && (
            <div className="border-t border-gray-200/50 mt-2 pt-2">
              <p className="text-xs md:text-sm text-gray-600">Original: {originalMessage}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
