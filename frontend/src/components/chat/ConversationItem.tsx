import { type Conversation } from "../../data/mockMessages";
import Avatar from "../ui/Avatar"




type ConversationItemProps = {
    conversation: Conversation
    isSelected: boolean
    onSelect: () => void
}

export default function ConversationItem({conversation, isSelected, onSelect,} : ConversationItemProps) 
{

    return (
        <div
         onClick={onSelect}
         className={`
            flex items-center gap-3 p-3 rounded-lg cursor-pointer
            ${isSelected ? "bg-[#1e2029] border border-[#3F404E]" : "hover:bg-[#1a1b23]"}
            transition-colors`} 
        >
        <Avatar name={conversation.participantName} size="w-10 h-10" />
        <div className="flex-1 min-w-0">
            <div className="flex justify-between items-center mb-0.5">

            <span className={`text-sm font-medium ${isSelected ? "text-[#F4F4F7]" : "text-[#F4F4F7]"}`}>
            {conversation.participantName}
            </span>
            <span className={`text-xs ${isSelected ? "text-[#9E9EA7]" : "text-[#5D5E6B]"}`}>
            {conversation.updatedAt}
            </span>
            </div>
            <p className={`text-xs truncate ${isSelected ? "text-[#9E9EA7]" : "text-[#5D5E6B]"}`}>
                {conversation.lastMessage}
            </p> 
        </div>

        {conversation.unreadCount > 0 && (
            <div className="w-5 h-5 rounded-full bg-[#6C63FF] text-white text-[10px] font-semibold flex items-center justify-center">
                {conversation.unreadCount}
            </div>
        )}
        </div>
    )


    

}