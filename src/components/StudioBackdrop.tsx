"use client";

import React, { useEffect, useRef } from "react";

const NODES: Array<[number, number, number]> = [
  [120, 140, 3], [260, 90, 2.2], [390, 210, 3.4], [210, 300, 2.4], [330, 380, 2.8],
  [80, 420, 2.2], [470, 120, 2.4], [520, 330, 3], [180, 520, 2.6], [420, 520, 2.2],
  [600, 220, 2.4], [560, 470, 3],
];

const EDGES: Array<[number, number]> = [
  [0, 1], [1, 2], [0, 3], [2, 4], [3, 4], [3, 5], [2, 6], [4, 7], [5, 8], [4, 9], [6, 10], [7, 10], [7, 11], [9, 11], [8, 9],
];

function NodeCluster({ side }: { side: "left" | "right" }) {
  return (
    <svg viewBox="0 0 680 620" className={"lab-nodes lab-nodes-" + side} aria-hidden="true">
      <g stroke="#181A20" strokeOpacity="0.13" strokeWidth="1">
        {EDGES.map(([a, b], i) => (
          <line key={i} x1={NODES[a][0]} y1={NODES[a][1]} x2={NODES[b][0]} y2={NODES[b][1]} className="lab-edge" style={{ animationDelay: (i % 5) * 1.4 + "s" }} />
        ))}
      </g>
      <g fill="none" stroke="#1D4ED8" strokeOpacity="0.28">
        <polygon points="330,380 420,520 210,300" strokeWidth="1" />
        <circle cx="390" cy="210" r="46" strokeDasharray="2 7" className="lab-orbit" />
      </g>
      {NODES.map(([x, y, r], i) => (
        <g key={i} className="lab-node" style={{ animationDelay: (i % 6) * 0.9 + "s" }}>
          <circle cx={x} cy={y} r={r + 5} fill="#1D4ED8" fillOpacity="0.08" />
          <circle cx={x} cy={y} r={r} fill={i % 3 === 0 ? "#1D4ED8" : "#181A20"} fillOpacity={i % 3 === 0 ? 0.55 : 0.32} />
        </g>
      ))}
    </svg>
  );
}

export function StudioBackdrop() {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const onMove = (event: MouseEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const x = event.clientX / window.innerWidth - 0.5;
        const y = event.clientY / window.innerHeight - 0.5;
        el.style.setProperty("--px", x.toFixed(3));
        el.style.setProperty("--py", y.toFixed(3));
      });
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div aria-hidden="true" className="lab-canvas" ref={ref}>
      <div className="lab-parallax lab-parallax-back">
        <NodeCluster side="left" />
      </div>
      <div className="lab-parallax lab-parallax-front">
        <NodeCluster side="right" />
      </div>
      <div className="lab-sweep" />
      <div className="lab-sweep lab-sweep-late" />
    </div>
  );
}
