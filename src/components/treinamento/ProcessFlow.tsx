import { useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  MarkerType,
  ReactFlow,
  type Edge,
  type Node,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { TrainingProcess } from "@/types/treinamento";
import { ProcessDetails } from "./ProcessDetails";
import { ProcessNode, type TrainingFlowNodeData } from "./ProcessNode";

const nodeTypes: NodeTypes = { training: ProcessNode };

export function ProcessFlow({ process }: { process: TrainingProcess }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia("(max-width: 767px)").matches);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const nodes = useMemo<Node<TrainingFlowNodeData>[]>(() =>
    process.nodes.map((node) => ({
      id: node.id,
      type: "training",
      position: node.position,
      data: { node, selected: selectedId === node.id },
      selectable: true,
    })),
  [process.nodes, selectedId]);

  const edges = useMemo<Edge[]>(() =>
    process.edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      label: edge.label,
      animated: edge.kind === "warning",
      markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
      style: {
        stroke: edge.kind === "danger" ? "hsl(var(--destructive))"
          : edge.kind === "warning" ? "hsl(var(--warning))"
          : edge.kind === "success" ? "hsl(var(--chart-2))"
          : "hsl(var(--primary))",
        strokeWidth: 1.5,
      },
      labelStyle: { fill: "hsl(var(--foreground))", fontSize: 10, fontWeight: 700 },
      labelBgStyle: { fill: "hsl(var(--card))", fillOpacity: 0.96 },
      labelBgPadding: [6, 4],
      labelBgBorderRadius: 6,
    })),
  [process.edges]);

  const selectedNode = process.nodes.find((node) => node.id === selectedId) ?? null;

  if (isMobile) {
    return (
      <div className="relative">
        <div className="relative space-y-3">
          {process.nodes.map((node, index) => (
            <button
              type="button"
              key={node.id}
              onClick={() => setSelectedId(node.id)}
              className={`relative block w-full rounded-xl border p-4 text-left ${selectedId === node.id ? "border-primary ring-2 ring-primary/15" : "border-border"} bg-card`}
            >
              {index < process.nodes.length - 1 ? <span className="absolute bottom-[-13px] left-1/2 h-3 border-l border-primary" /> : null}
              <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-primary">{node.department}</p>
              <p className="mt-1 text-sm font-bold">{node.title}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{node.summary}</p>
            </button>
          ))}
        </div>
        <ProcessDetails node={selectedNode} onClose={() => setSelectedId(null)} />
      </div>
    );
  }

  return (
    <div className="relative h-[520px] overflow-hidden rounded-xl border border-border bg-background/40">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.16 }}
        minZoom={0.35}
        maxZoom={1.6}
        onNodeClick={(_, node) => setSelectedId(node.id)}
        onPaneClick={() => setSelectedId(null)}
        nodesConnectable={false}
        nodesDraggable
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={24} size={1} />
        <Controls showInteractive={false} position="bottom-left" />
      </ReactFlow>
      <ProcessDetails node={selectedNode} onClose={() => setSelectedId(null)} />
    </div>
  );
}
