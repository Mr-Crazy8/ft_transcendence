import { useState, useEffect } from "react";
import ConversationItem from "./ConversationItem";
import { chatApi } from "../../api/chatApi";
import type { ConversationResponse } from "../../types/api";
import { mockConversations } from "../../data/mockMessages";
import type { Conversation } from "../../data/mockMessages";

type ConversationListPaneProps = {
    selectedConversationId: string
    onSelectConversation: (id: string) => void
}


export default function ConversationListPane({selectedConversationId, onSelectConversation} : ConversationListPaneProps) {

    const [searchQuery, setSearchQuery] = useState('')

    const filteredConversations = mockConversations.filter((conv) => conv.participantName.toLowerCase().includes(searchQuery.toLowerCase()))


    return (
        <div className="flex flex-col h-full bg-[#14151C] border-r border-[#2a2b35] p-4">
            <div className="mb-4">
                <input 
                    type="text"
                    placeholder="Search conversations..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-[#1a1b22] border border-[#2a2b35] text-sm text-[#F4F4F7] placeholder-[#5D5E6B] focus:outline-none focus:border-[#6C63FF]"
                />
            </div>
            <div className="flex-1 overflow-y-auto space-y-1">
                {
                    filteredConversations.map((conversation) => (
                        <ConversationItem
                            key={conversation.id}
                            conversation={conversation}
                            isSelected={selectedConversationId === conversation.id}
                            onSelect={() => onSelectConversation(conversation.id)}                        
                        />
                    ))}
                {
                    filteredConversations.length === 0 && (
                        <div className="text-center text-xs text-[#5D5E6B] py-8">
                            No conversation found
                        </div>
                    )}
            </div>
        </div>
    )
}