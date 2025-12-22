import { useState, useEffect, useRef } from 'react';
import io, { Socket } from 'socket.io-client';
import { Send, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import api from '@/lib/api'; // Import your API helper

const SOCKET_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";
const socket: Socket = io(SOCKET_URL);
// const socket: Socket = io("http://localhost:5000");

interface EventChatProps {
  eventId: string;
  userName: string;
}

interface Message {
  _id?: string;
  room?: string;
  author: string; // "sender" in DB, mapped to "author" for frontend consistency
  message: string; // "content" in DB
  time?: string;
}

const EventChat = ({ eventId, userName }: EventChatProps) => {
  const [currentMessage, setCurrentMessage] = useState("");
  const [messageList, setMessageList] = useState<Message[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  // 1. Fetch old messages from Database on Load
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await api.get(`/api/events/${eventId}/messages`);
        
        // Convert DB format to UI format
        const history = res.data.map((msg: any) => ({
          author: msg.sender,
          message: msg.content,
          time: new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }));
        
        setMessageList(history);
      } catch (error) {
        console.error("Failed to load chat history", error);
      }
    };

    fetchHistory();
  }, [eventId]);

  const sendMessage = async () => {
    if (currentMessage !== "") {
      const messageData = {
        room: eventId,
        author: userName || "Anonymous",
        message: currentMessage,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      // Emit to server (which saves to DB)
      await socket.emit("send_message", messageData);
      
      // We don't manually update list here anymore, 
      // we wait for the "receive_message" event from server to avoid duplicates
      setCurrentMessage("");
    }
  };

  useEffect(() => {
    socket.emit("join_event", eventId);

    const handleReceiveMessage = (data: any) => {
      // If the message comes from DB/Server, ensure format matches
      const formattedMsg = {
        author: data.author || data.sender,
        message: data.message || data.content,
        time: data.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessageList((list) => [...list, formattedMsg]);
    };

    socket.on("receive_message", handleReceiveMessage);

    return () => {
      socket.off("receive_message", handleReceiveMessage);
    };
  }, [eventId]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messageList]);

  return (
    <Card className="mt-8 border-primary/20">
      <CardHeader className="pb-4">
        <CardTitle className="text-xl flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-primary" />
          Discussion Board
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[400px] flex flex-col gap-4">
          <ScrollArea className="flex-1 pr-4 border rounded-md p-4 bg-secondary/20">
            <div className="flex flex-col gap-3">
              {messageList.length === 0 && (
                <div className="text-center text-muted-foreground py-10">
                  No messages yet. Be the first to start the conversation!
                </div>
              )}
              {messageList.map((msg, index) => {
                const isMe = msg.author === userName;
                return (
                  <div key={index} className={`flex gap-3 ${isMe ? "flex-row-reverse" : "flex-row"}`}>
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className={isMe ? "bg-primary text-primary-foreground" : ""}>
                        {msg.author ? msg.author[0].toUpperCase() : "?"}
                      </AvatarFallback>
                    </Avatar>
                    <div className={`max-w-[80%] rounded-lg p-3 text-sm ${isMe ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                      <p className="font-semibold text-xs mb-1 opacity-90">{msg.author}</p>
                      <p>{msg.message}</p>
                      <p className="text-[10px] mt-1 opacity-70 text-right">{msg.time}</p>
                    </div>
                  </div>
                );
              })}
              <div ref={scrollRef} />
            </div>
          </ScrollArea>
          <div className="flex gap-2">
            <Input
              placeholder="Type your message..."
              value={currentMessage}
              onChange={(e) => setCurrentMessage(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && sendMessage()}
              className="flex-1"
            />
            <Button onClick={sendMessage} size="icon">
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default EventChat;