"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import { useExoAgents, useExoAgentConfig, useAgentTools } from "@/hooks/use-exo";
import { Card } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import { Textarea } from "./ui/textarea";
import { Input } from "./ui/input";
import { apiFetch } from "@/lib/api-client";
import { showSuccess, showError } from "@/lib/toast";
import { cn } from "@/lib/utils";
import * as Diff from "diff";
import type { ExoAgentConfig, ExoHarnessKind } from "@/lib/types";
import { Save, Loader2, RotateCcw, Wrench, Trash2, Plus, Cpu, BookOpen, Brain, Zap } from "lucide-react";

export function SelfEditor({ agentId: initialAgentId }: { agentId?: string }) {
  const { agents } = useExoAgents();
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(initialAgentId ?? null);
  const { config, loading: configLoading, refetch: refetchConfig } = useExoAgentConfig(selectedAgentId);
  const { tools, refetch: refetchTools } = useAgentTools(selectedAgentId);

  const [draft, setDraft] = useState<ExoAgentConfig | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newTool, setNewTool] = useState({ name: "", source: "" });

  useEffect(() => {
    if (config) setDraft({ ...config });
    else setDraft(null);
    setDirty(false);
  }, [config]);

  const updateDraft = (patch: Partial<ExoAgentConfig>) => {
    setDraft((cur) => cur ? { ...cur, ...patch } : cur);
    setDirty(true);
  };

  const diffLines = useMemo(() => {
    if (!config || !draft) return [];
    const oldText = JSON.stringify(config, null, 2);
    const newText = JSON.stringify(draft, null, 2);
    return Diff.diffLines(oldText, newText);
  }, [config, draft]);

  const apply = useCallback(async (rebuild: boolean) => {
    if (!selectedAgentId || !draft) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/api/exo/agents/${encodeURIComponent(selectedAgentId)}/config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: draft, rebuild }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showSuccess(rebuild ? "Config applied + guardian rebuild queued" : "Config applied");
      setDirty(false);
      refetchConfig();
    } catch (e) {
      showError(`Apply failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSaving(false);
    }
  }, [selectedAgentId, draft, refetchConfig]);

  const installTool = useCallback(async () => {
    if (!selectedAgentId || !newTool.name || !newTool.source) return;
    try {
      const res = await apiFetch(`/api/exo/agents/${encodeURIComponent(selectedAgentId)}/tools/install`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newTool.name, moduleSource: newTool.source }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showSuccess(`Tool "${newTool.name}" installed — active next turn`);
      setNewTool({ name: "", source: "" });
      refetchTools();
    } catch (e) {
      showError(`Install failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, [selectedAgentId, newTool, refetchTools]);

  const uninstallTool = useCallback(async (name: string) => {
    if (!selectedAgentId) return;
    try {
      const res = await apiFetch(`/api/exo/agents/${encodeURIComponent(selectedAgentId)}/tools/${encodeURIComponent(name)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showSuccess(`Tool "${name}" removed`);
      refetchTools();
    } catch (e) {
      showError(`Uninstall failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, [selectedAgentId, refetchTools]);

  if (agents.length === 0) {
    return <div className="flex items-center justify-center h-64 text-sm text-muted-foreground">No EXO agents — run seed-demo first</div>;
  }

  return (
    <div className="space-y-4">
      {/* Agent picker */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Agent</span>
        {agents.map((a) => (
          <Button
            key={a.id}
            size="sm"
            variant={selectedAgentId === a.id ? "default" : "outline"}
            onClick={() => setSelectedAgentId(a.id)}
          >
            {a.name}
          </Button>
        ))}
      </div>

      {!selectedAgentId ? (
        <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">Select an agent to edit</div>
      ) : configLoading ? (
        <div className="flex items-center justify-center h-32 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading config…</div>
      ) : (
        <Tabs defaultValue="prompt" className="w-full">
          <TabsList>
            <TabsTrigger value="prompt"><Cpu className="h-3.5 w-3.5 mr-1.5" /> Prompt</TabsTrigger>
            <TabsTrigger value="tools"><Wrench className="h-3.5 w-3.5 mr-1.5" /> Tools</TabsTrigger>
            <TabsTrigger value="memory"><Brain className="h-3.5 w-3.5 mr-1.5" /> Memory</TabsTrigger>
            <TabsTrigger value="executor"><Zap className="h-3.5 w-3.5 mr-1.5" /> Executor</TabsTrigger>
          </TabsList>

          {/* Prompt tab */}
          <TabsContent value="prompt" className="space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <Card className="glass p-3">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Current instructions</h3>
                  {dirty && <Badge className="bg-warning/20 text-warning border-warning/30 text-[10px]">modified</Badge>}
                </div>
                <Textarea
                  className="font-mono text-xs min-h-64"
                  value={draft?.instructions ?? ""}
                  onChange={(e) => updateDraft({ instructions: e.target.value })}
                  aria-label="Agent instructions (system prompt)"
                />
              </Card>
              <Card className="glass p-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Diff</h3>
                <pre className="text-xs font-mono overflow-x-auto min-h-64 max-h-96">
                  {diffLines.length === 0 ? (
                    <span className="text-muted-foreground">No changes</span>
                  ) : diffLines.map((part, i) => (
                    <span
                      key={i}
                      className={cn(
                        part.added && "bg-success/20 text-success",
                        part.removed && "bg-destructive/20 text-destructive",
                      )}
                    >
                      {part.value}
                    </span>
                  ))}
                </pre>
              </Card>
            </div>
            <ApplyBar dirty={dirty} saving={saving} onApply={() => apply(false)} onApplyRebuild={() => apply(true)} onRevert={() => { setDraft(config ? { ...config } : null); setDirty(false); }} />
          </TabsContent>

          {/* Tools tab */}
          <TabsContent value="tools" className="space-y-3">
            <Card className="glass p-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Installed tools</h3>
              {tools.length === 0 ? (
                <div className="text-xs text-muted-foreground italic py-4">No tools installed — agent uses built-ins only</div>
              ) : (
                <ul className="space-y-1">
                  {tools.map((t) => (
                    <li key={t} className="flex items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-accent/30">
                      <Wrench className="h-3.5 w-3.5 text-warning shrink-0" />
                      <span className="font-mono flex-1">{t}</span>
                      <Button size="sm" variant="ghost" className="h-6 px-2 text-xs text-destructive" onClick={() => uninstallTool(t)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="glass p-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Install new tool</h3>
              <div className="space-y-2">
                <Input
                  placeholder="tool-name (lowercase, hyphens)"
                  value={newTool.name}
                  onChange={(e) => setNewTool((s) => ({ ...s, name: e.target.value }))}
                  className="font-mono text-xs"
                />
                <Textarea
                  placeholder="// TypeScript module default-exporting { definition, initialize }"
                  className="font-mono text-xs min-h-48"
                  value={newTool.source}
                  onChange={(e) => setNewTool((s) => ({ ...s, source: e.target.value }))}
                />
                <Button size="sm" onClick={installTool} disabled={!newTool.name || !newTool.source}>
                  <Plus className="h-3.5 w-3.5 mr-1.5" /> Install tool (active next turn)
                </Button>
              </div>
            </Card>
          </TabsContent>

          {/* Memory tab */}
          <TabsContent value="memory" className="space-y-3">
            <Card className="glass p-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Memory instruction (injected each turn)</h3>
              <Textarea
                className="font-mono text-xs min-h-48"
                value={draft?.memoryInstruction ?? ""}
                onChange={(e) => updateDraft({ memoryInstruction: e.target.value })}
                placeholder="Persistent context the agent reads every turn (durable memory store)"
              />
            </Card>
            <ApplyBar dirty={dirty} saving={saving} onApply={() => apply(false)} onApplyRebuild={() => apply(true)} onRevert={() => { setDraft(config ? { ...config } : null); setDirty(false); }} />
          </TabsContent>

          {/* Executor tab */}
          <TabsContent value="executor" className="space-y-3">
            <Card className="glass p-3 space-y-3">
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block mb-1.5">Harness kind (executor implementation)</label>
                <div className="flex flex-wrap gap-2">
                  {(["Basic", "Rlm", "TypeScript", "Exo"] as ExoHarnessKind[]).map((h) => (
                    <Button
                      key={h}
                      size="sm"
                      variant={draft?.harness === h ? "default" : "outline"}
                      onClick={() => updateDraft({ harness: h })}
                    >
                      {h}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block mb-1.5">Model</label>
                  <Input
                    className="font-mono text-xs"
                    value={draft?.model ?? ""}
                    onChange={(e) => updateDraft({ model: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block mb-1.5">Max tool round-trips</label>
                  <Input
                    type="number" min={1} max={200}
                    className="font-mono text-xs"
                    value={draft?.maxToolRoundTrips ?? 50}
                    onChange={(e) => updateDraft({ maxToolRoundTrips: Number(e.target.value) })}
                  />
                </div>
              </div>
              {draft?.harness === "TypeScript" && (
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block mb-1.5">TypeScript module path</label>
                  <Input
                    className="font-mono text-xs"
                    value={draft?.typescript?.modulePath ?? ""}
                    onChange={(e) => updateDraft({ typescript: { modulePath: e.target.value } })}
                    placeholder="examples/exo/harness.ts"
                  />
                </div>
              )}
            </Card>
            <ApplyBar dirty={dirty} saving={saving} onApply={() => apply(false)} onApplyRebuild={() => apply(true)} onRevert={() => { setDraft(config ? { ...config } : null); setDirty(false); }} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function ApplyBar({ dirty, saving, onApply, onApplyRebuild, onRevert }: {
  dirty: boolean; saving: boolean; onApply: () => void; onApplyRebuild: () => void; onRevert: () => void;
}) {
  return (
    <div className="flex items-center gap-2 sticky bottom-2">
      <Button size="sm" variant="outline" onClick={onRevert} disabled={!dirty || saving}>
        <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Revert
      </Button>
      <Button size="sm" onClick={onApply} disabled={!dirty || saving}>
        {saving ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1.5" />}
        Apply
      </Button>
      <Button size="sm" variant="secondary" onClick={onApplyRebuild} disabled={!dirty || saving} title="Apply config + queue guardian rebuild (deferred until turn ends)">
        {saving ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Zap className="h-3.5 w-3.5 mr-1.5" />}
        Apply + rebuild
      </Button>
      {dirty && <span className="text-xs text-warning">Unsaved changes</span>}
    </div>
  );
}
