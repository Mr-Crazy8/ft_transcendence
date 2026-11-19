import { useState, useEffect, useRef } from 'react'
import Sidebar from './components/ui/Sidebar'
import NotificationSection from './components/NotificationSection'
import MessageBubble from './components/chat/MessageBubble'
import MessageComposer from './components/chat/MessageComposer'
import ConversationListPane from './components/chat/ConversationListPane'
import TopNavbar from './components/ui/TopNavbar'
import { chatApi } from './api/chatApi'
import { client } from './api/client'
import { socketManager } from './api/socket'
import type { ConversationResponse, MessageResponse } from './types/api'

type NavigationTab = 'feed' | 'explore' | 'connections' | 'messages' | 'notifications' | 'settings'

//const currentUserId = 1 // Placeholder for the current authenticated user's ID 




export default function App() {
  const [activeTab, setActiveTab] = useState<NavigationTab>('notifications')
  const [messages, setMessages] = useState<MessageResponse[]>([])
  
  const [selectedConversationId, setSelectedConversationId] = useState<number | null>(null)

  const [conversations, setConversations] = useState<ConversationResponse[]>([])

  const [NotificationsRefresh, setNotificationsRefresh] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [currentUserId, setCurrentUserId] = useState<number | null>(null)

  const joinedConversationId = useRef<number | null>(null)


  useEffect(() => {
    client.get<{ id: number}>('/auth/me').then((me) => setCurrentUserId(me.id)).catch((err) => console.error('Could not load current user:', err))
  }, [])






  useEffect(() => {
    if (currentUserId === null) return
    chatApi.fetchConversations().then(setConversations).catch(console.error)
  }, [currentUserId])


  
  useEffect(() => {

    if (currentUserId === null) return 

    socketManager.connect()

    socketManager.on('message:new', (newMessage: MessageResponse) => {setMessages(prev => [...prev, newMessage])})

    socketManager.on('notification:new', () => {setNotificationsRefresh(prev => prev + 1)})


    socketManager.on('connect', () => {
      if (joinedConversationId.current !== null) {
        socketManager.emit('conversation:join', { conversation_id: joinedConversationId.current})
      }
    })


    return () => {
      socketManager.off('message:new')
      socketManager.off('notification:new')
      socketManager.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!selectedConversationId) return

    const conversationId = Number(selectedConversation)
    joinedConversationId.current = conversationId

    socketManager.emit('conversation:join', { conversationId: conversationId})

    chatApi.fetchMessages(conversationId).then(setMessages).catch(console.error)


    return () => {
      joinedConversationId.current = null
      socketManager.emit('conversation:leave', { conversation_id: conversationId})
      setMessages([])
    }
  }, [selectedConversationId])




  const selectedConversation = conversations.find(
    (c) => c.id === Number(selectedConversationId)
  )



  const conversationMessages = messages.filter(
    (msg) => msg.conversation_id === Number(selectedConversationId)
  )

  const handleSendMessage = (text: string) => {
    if (!selectedConversationId) return


    try {
      socketManager.emit('message:send', {
        conversation_id: Number(selectedConversationId),
        content: text
      })
    } catch (error) { console.error('Error sending message: ', error) }
  }

  return (

    <div className="min-h-screen bg-[#0E0F13] text-[#F4F4F7] flex flex-col">

      <TopNavbar onSearchChange={setSearchQuery} searchQuery={searchQuery}/>

      <div className="flex-1   flex flex-col md:flex-row overflow-hidden  ">

          <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />

          {activeTab === 'notifications' && <NotificationSection key={NotificationsRefresh} />}

          {activeTab === 'messages' && (
            <div className="flex flex-col md:flex-row flex-1  overflow-hidden">

              <div className="w-full md:w-80 shrink-0 border-b md:border-b-0 md:border-r border-[#2A2B35]">
                
                <ConversationListPane
                selectedConversationId={selectedConversationId}
                onSelectConversation={setSelectedConversationId}
                />
                
                
              </div>  

              <div className="flex-1 flex flex-col h-full bg-[#14151C]">
                    <div className="p-4 border-b border-[#2A2B35] bg-[#1A1B22]">
                          <h1 className="text-sm font-semibold text-[#F4F4F7]">
                            {selectedConversation?.id ? `Conversation ${selectedConversation.id}` : 'Select a conversation'}
                          </h1>
                    </div>
                    <div className="flex-1 p-4 overflow-y-auto space-y-3">
                      {conversationMessages.map((msg) => (
                        <MessageBubble
                          key={msg.id}
                          message={msg}
                          isCurrentUser={msg.sender_id === currentUserId}
                        />
                      ))}
                      {conversationMessages.length === 0 && (
                        <div className="text-center text-xs text-[#5D5E6B] py-8">
                          NO messages yet. Start the conversation!
                        </div>
                      )}
                    </div>
                    <MessageComposer onSendMessage={handleSendMessage} />
              </div>
            </div>
          )}
      </div>
    </div>
  )
}




// import { useState } from 'react'
// import Sidebar from './components/ui/Sidebar'
// import NotificationSection from './components/NotificationSection'
// import  MessageBubble  from './components/chat/MessageBubble'
// import MessageComposer from './components/chat/MessageComposer'
// import ConversationListPane from './components/chat/ConversationListPane'
// import  { mockMessages, type Message } from './data/mockMessages'
// import  { mockConversations} from './data/mockMessages'
// import TopNavbar from './components/ui/TopNavbar'


// type NavigationTab = 'notifications' | 'messages'



// export default function App()
// {
//   const [activeTab, setActiveTab] = useState<NavigationTab>('notifications')
//   const [messages, setMesssage] = useState<Message[]>(mockMessages)
//   const [selectedConversationId, setSelectedConversationId] = useState<string>(mockConversations[0].id)


//   const selectedConversation = mockConversations.find((c) => c.id === selectedConversationId)

//   const conversationMessages = messages.filter(
//     (msg) => msg.conversationId === selectedConversationId
//   )


//   // const handleSelectConverstaion = (id: string) => {
//   //   setSelectedConversationId(id)
//   // }


//   const handleSendMessage = (text: string) => {
//     const newMessage: Message = {
//       id: `msg-${Date.now()}`,
//       conversationId: selectedConversationId,
//       senderId: 'current-user',
//       content: text,
//       createdAt: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}),
//     }
//     setMesssage((prev) => [...prev, newMessage])
//   }


  
// const [searchQuery, setSearchQuery] = useState('')




//   return (
//     <div className="min-h-screen bg-[#0E0F13] text-[#F4F4F7]">
//       <TopNavbar searchQuery={searchQuery} onSearchChange={setSearchQuery} />

//       <div className="w-full max-w-6xl h-[90vh] mx-auto bg-[#14151C] border border-[#2A2B35] rounded-xl overflow-hidden  flex">

//         <Sidebar activeTab={activeTab} onTabChange={setActiveTab}/>

//           <div className="flex-1 flex flex-col overflow-hidden">

//             {activeTab === 'notifications' && (<NotificationSection/>)}
//             {activeTab === 'messages' && (
//               <div className="flex flex-col h-full">
//                   <div className='flex flex-1'>
//                     <ConversationListPane 
//                       selectedConversationId={selectedConversationId}
//                       onSelectConversation={setSelectedConversationId}
//                     />
//                   </div>
//                   <div className="flex-1 flex flex-col">
//                     <div className="P-4 border-b border-[#2A2B35] bg-[#1A1B22]">
//                       <h1 className="text-sm font-semibold text-[#F4F4F7]">
//                       {selectedConversation?.participantName || 'Select a conversation'}
//                       </h1>
//                     </div>
//                     <div className="flex-1 p-4 overflow-y-auto space-y-3">
//                       {conversationMessages.map((msg) => (
//                         <MessageBubble
//                         key={msg.id}
//                         message={msg}
//                         isCurrentUser={msg.sender_id === currentUserId}
//                         />
//                       ))}
//                       {conversationMessages.length === 0 && (
//                       <div className="text-center text-xs text-[#5D5E6B] py-8">
//                         No messages yet. Start the conversation!
//                       </div>
//                     )}
//                   </div>
//                     <MessageComposer onSendMessage={handleSendMessage} />
//                 </div>
//               </div>
//             )}
//           </div>
//       </div>
//     </div>
//   )
// }