import type { Message } from "../../data/mockMessages"


type MessageBubbleProps = {
    message: Message
    isCurrentUser: boolean
}




export default function MessageBubble({ message, isCurrentUser } : MessageBubbleProps) 
{
    return (
        <div className={`flex ${isCurrentUser ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[70%] px-4 py-2 rounded-2xl text-sm leading-relaxed ${isCurrentUser ? 'bg-[#6c63FF] text-white rounded-br-none' : 'bg-[#2A2B35] text-[#F4F4F7] rounded-bl-none'}`}>
                <p>{message.content}</p>
                <div className={`flex justify-end items-center gap-1 mt-1 text-[10px] ${isCurrentUser ? 'text-white/70' : 'text-[#5D5E6B]'}`}>
                    <span>{message.createdAt}</span>
                    {isCurrentUser && message.readAt && (
                        <span>. Read</span>
                    )}
                </div>

            </div>
        </div>
    )
}