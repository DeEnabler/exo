"use client";

import { useState, useMemo } from "react";
import { useExoAgents, useConversations, useSandboxes, useExoAgentConfig, useAgentTools, useExoStatus } from "@/hooks/use-exo";
import { useAgents } from "@/hooks/use-data";
import { Card } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { ScrollArea } from "./ui/scroll-area";
import { cn } from "@/lib/utils";
import { Lock, Pencil, Boxes, Cpu, KeyRound, Wrench, GitBranch, BookOpen, Database, Server, Activity, Bot, MessageSquare, Camera } from "lucide-react";

export function SubstrateInspector() {
  const { agents: exoAgents, loading: exoLoading } = useExoAgents();
  const { agents: mcAgents } = useAgents();
  const { live: exoLive } = useExoStatus();
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const { conversations, loading: convsLoading } = useConversations(selectedAgentId);
  const { sandboxes, loading: sandboxesLoading } = useSandboxes(selectedAgentId);
  const { config, loading: configLoading } = useExoAgentConfig(selectedAgentId);
  const { tools, loading: toolsLoading } = useAgentTools(selectedAgentId);

  const live = exoLive;

  const selectedAgent = useMemo(() => exoAgents.find((a) => a.id === selectedAgentId), [exoAgents, selectedAgentId]);
  const mcAgent = useMemo(() => mcAgents.find((a) => a.exoAgentId === selectedAgentId), [mcAgents, selectedAgentId]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[calc(100vh-9rem)]">
      {/* Substrate (left, trusted, read-only) */}
      <Card className="glass flex flex-col overflow-hidden border-substrate/30">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border/40 bg-substrate/10">
          <Lock className="h-4 w-4 text-substrate-foreground" />
          <h2 className="text-sm font-semibold">Substrate — Trusted</h2>
          <Badge variant="outline" className="ml-2 text-[10px] font-mono">
            {live ? "live exoharness" : "local mirror"}
          </Badge>
          <span className="ml-auto text-xs text-muted-foreground">read-only</span>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-4">
            <Section title="Agents" icon={Bot}>
              {exoLoading ? <Skeleton/> : exoAgents.length === 0 ? <Empty/> : (
                <ul className="space-y-1">
                  {exoAgents.map((a) => (
                    <li key={a.id}>
                      <button
                        onClick={() => setSelectedAgentId(a.id)}
                        className={cn(
                          "flex w-full items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-accent/50",
                          selectedAgentId === a.id && "bg-accent",
                        )}
                      >
                        <Bot className="h-3.5 w-3.5 text-substrate-foreground shrink-0" />
                        <span className="flex-1 text-left truncate">{a.name}</span>
                        <span className="font-mono text-[10px] text-muted-foreground">{a.slug}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
            {selectedAgent && (
              <>
                <Section title="Conversations" icon={MessageSquare}>
                  {convsLoading ? <Skeleton/> : conversations.length === 0 ? <Empty/> : (
                    <ul className="space-y-1">
                      {conversations.map((c) => (
                        <li key={c.id} className="flex items-center gap-2 rounded px-2 py-1 text-xs hover:bg-accent/30">
                          <GitBranch className={cn("h-3 w-3 shrink-0", c.slug.includes("-fork-") ? "text-info" : "text-muted-foreground")} />
                          <span className="flex-1 truncate">{c.name}</span>
                          <span className="font-mono text-[10px] text-muted-foreground">{c.id.slice(0, 8)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>
                <Section title="Sandboxes" icon={Boxes}>
                  {sandboxesLoading ? <Skeleton/> : sandboxes.length === 0 ? <Empty/> : (
                    <ul className="space-y-1">
                      {sandboxes.map((s) => (
                        <li key={s.id} className="flex items-center gap-2 rounded px-2 py-1 text-xs">
                          <span className={cn("h-2 w-2 rounded-full", s.runningHandle ? "bg-success" : "bg-muted-foreground/40")} />
                          <span className="flex-1 truncate font-mono">{s.provider}</span>
                          <span className="text-muted-foreground truncate">{s.image.slice(0, 30)}</span>
                          {s.latestSnapshotId && <Camera className="h-3 w-3 text-info" />}
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>
                <Section title="Bindings" icon={KeyRound}>
                  <Empty text="Bindings loaded via /api/exo/bindings"/>
                </Section>
                <Section title="Secrets" icon={Lock}>
                  <Empty text="Secret metadata loaded via /api/exo/secrets (values encrypted)"/>
                </Section>
              </>
            )}
          </div>
        </ScrollArea>
      </Card>

      {/* Executor (right, swappable, editable) */}
      <Card className="glass flex flex-col overflow-hidden border-executor/30">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border/40 bg-executor/10">
          <Pencil className="h-4 w-4 text-executor-foreground" />
          <h2 className="text-sm font-semibold">Executor — Swappable</h2>
          <span className="ml-auto text-xs text-muted-foreground">editable → /self</span>
          {selectedAgent && (
            <Button size="sm" variant="outline" className="h-6 text-xs" onClick={() => window.location.href = `/self?agent=${selectedAgent.id}`}>
              Open editor
            </Button>
          )}
        </div>
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-4">
            {!selectedAgent ? (
              <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">
                Select an agent on the left to inspect its executor config
              </div>
            ) : (
              <>
                <Section title="Agent Config" icon={Cpu}>
                  {configLoading ? <Skeleton/> : config ? (
                    <dl className="space-y-1.5 text-xs">
                      <Row label="harness" value={config.harness} mono />
                      <Row label="model" value={config.model} mono />
                      <Row label="maxToolRoundTrips" value={String(config.maxToolRoundTrips)} mono />
                      {config.typescript && <Row label="modulePath" value={config.typescript.modulePath} mono />}
                      <Row label="instructions" value={`${config.instructions.length} chars`} />
                      {config.memoryInstruction && <Row label="memoryInstruction" value={`${config.memoryInstruction.length} chars`} />}
                    </dl>
                  ) : <Empty text="No executor config — agent will use defaults" />}
                </Section>
                <Section title="Tools" icon={Wrench}>
                  {toolsLoading ? <Skeleton/> : tools.length === 0 ? <Empty text="No installed tools"/> : (
                    <ul className="space-y-1">
                      {tools.map((t) => (
                        <li key={t} className="flex items-center gap-2 rounded px-2 py-1 text-xs hover:bg-accent/30">
                          <Wrench className="h-3 w-3 text-warning shrink-0" />
                          <span className="font-mono">{t}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>
                <Section title="Linked MC Agent" icon={Bot}>
                  {mcAgent ? (
                    <dl className="space-y-1.5 text-xs">
                      <Row label="id" value={mcAgent.id} mono />
                      <Row label="name" value={mcAgent.name} />
                      <Row label="capabilities" value={`${mcAgent.capabilities.length}`} />
                      <Row label="skills" value={`${mcAgent.skillIds.length}`} />
                    </dl>
                  ) : <Empty text="Not linked to a Mission Control agent" />}
                </Section>
              </>
            )}
          </div>
        </ScrollArea>
      </Card>
    </div>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: typeof Bot; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {title}
      </div>
      {children}
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("truncate", mono && "font-mono")}>{value}</dd>
    </div>
  );
}

function Skeleton() { return <div className="h-6 w-full rounded bg-muted/40 animate-pulse" />; }
function Empty({ text = "Empty" }: { text?: string }) { return <div className="text-xs text-muted-foreground/60 italic">{text}</div>; }
