"use client";

import { useState, useMemo } from "react";
import { useExoAgents, useConversations } from "@/hooks/use-exo";
import { EventStream } from "@/components/event-stream";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { History } from "lucide-react";

export default function EventsPage() {
  const { agents, loading: agentsLoading } = useExoAgents();
  const [agentId, setAgentId] = useState<string | null>(null);
  const selectedAgent = agentId ?? agents[0]?.id ?? null;
  const { conversations, loading: convsLoading } = useConversations(selectedAgent);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const selectedConv = conversationId ?? conversations[0]?.id ?? null;

  const convOptions = useMemo(
    () => conversations.map((c) => ({ value: c.id, label: c.name || c.slug })),
    [conversations],
  );

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col">
      <header className="flex items-center gap-3 border-b border-border/40 px-4 py-2.5">
        <History className="h-4 w-4 text-muted-foreground" />
        <h1 className="text-sm font-semibold">Event Stream</h1>
        <div className="ml-auto flex items-center gap-2">
          <Select value={selectedAgent ?? undefined} onValueChange={setAgentId}>
            <SelectTrigger className="h-8 w-48 text-xs"><SelectValue placeholder="Agent" /></SelectTrigger>
            <SelectContent>
              {agents.map((a) => <SelectItem key={a.id} value={a.id} className="text-xs">{a.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={selectedConv ?? undefined} onValueChange={setConversationId} disabled={!selectedAgent}>
            <SelectTrigger className="h-8 w-64 text-xs"><SelectValue placeholder="Conversation" /></SelectTrigger>
            <SelectContent>
              {convOptions.map((c) => <SelectItem key={c.value} value={c.value} className="text-xs">{c.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </header>
      <div className="flex-1 overflow-hidden">
        {agentsLoading || convsLoading ? (
          <div className="p-4 space-y-2"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/2" /></div>
        ) : selectedAgent && selectedConv ? (
          <EventStream agentId={selectedAgent} conversationId={selectedConv} />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            {agents.length === 0 ? "No EXO agents. Run pnpm seed:demo to load demo data." : "No conversations for this agent."}
          </div>
        )}
      </div>
    </div>
  );
}
