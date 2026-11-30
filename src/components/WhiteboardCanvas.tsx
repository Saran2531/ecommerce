import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Pencil,
  Highlighter,
  Minus,
  MoveUpRight,
  Square,
  Circle,
  Type,
  Eraser,
  Undo2,
  Trash2,
  Download,
  Grid
} from 'lucide-react';
import { Point, RemoteCursor, WhiteboardOp, WhiteboardTool } from '../types';

interface WhiteboardCanvasProps {
  ops: WhiteboardOp[];
  remoteCursors: Record<string, RemoteCursor>;
  userId: string;
  userName: string;
  onEmitOp: (op: WhiteboardOp) => void;
  onRemoveOp: (opId: string) => void;
  onClear: () => void;
  onEmitCursor: (x: number, y: number, tool: string, color: string) => void;
}

const PALETTE = ['#F8FAFC', '#6366F1', '#10B981', '#F59E0B', '#EF4444', '#38BDF8'];
const WIDTHS = [2, 4, 8];

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  headLen: number
) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLen * Math.cos(angle - Math.PI / 6),
    to.y - headLen * Math.sin(angle - Math.PI / 6)
  );
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLen * Math.cos(angle + Math.PI / 6),
    to.y - headLen * Math.sin(angle + Math.PI / 6)
  );
  ctx.stroke();
}

function renderOp(ctx: CanvasRenderingContext2D, op: WhiteboardOp) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (op.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.lineWidth = op.strokeWidth * 3.5;
  } else if (op.tool === 'highlighter') {
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = op.color;
    ctx.lineWidth = op.strokeWidth * 3.2;
  } else {
    ctx.strokeStyle = op.color;
    ctx.fillStyle = op.color;
    ctx.lineWidth = op.strokeWidth;
  }

  if (op.tool === 'pen' || op.tool === 'highlighter' || op.tool === 'eraser') {
    const pts = op.points || [];
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (pts.length > 1) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i += 1) {
        const midX = (pts[i].x + pts[i + 1].x) / 2;
        const midY = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
  } else if (op.tool === 'line' && op.start && op.end) {
    ctx.beginPath();
    ctx.moveTo(op.start.x, op.start.y);
    ctx.lineTo(op.end.x, op.end.y);
    ctx.stroke();
  } else if (op.tool === 'arrow' && op.start && op.end) {
    ctx.beginPath();
    ctx.moveTo(op.start.x, op.start.y);
    ctx.lineTo(op.end.x, op.end.y);
    ctx.stroke();
    drawArrowHead(ctx, op.start, op.end, Math.max(10, op.strokeWidth * 3.2));
  } else if (op.tool === 'rect' && op.start && op.end) {
    const x = Math.min(op.start.x, op.end.x);
    const y = Math.min(op.start.y, op.end.y);
    const w = Math.abs(op.end.x - op.start.x);
    const h = Math.abs(op.end.y - op.start.y);
    ctx.strokeRect(x, y, w, h);
  } else if (op.tool === 'ellipse' && op.start && op.end) {
    const cx = (op.start.x + op.end.x) / 2;
    const cy = (op.start.y + op.end.y) / 2;
    const rx = Math.abs(op.end.x - op.start.x) / 2;
    const ry = Math.abs(op.end.y - op.start.y) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (op.tool === 'text' && op.start && op.text) {
    const fontSize = Math.max(15, op.strokeWidth * 4 + 8);
    ctx.font = `500 ${fontSize}px "DM Sans", sans-serif`;
    ctx.textBaseline = 'top';
    const lines = op.text.split('\n');
    lines.forEach((line, idx) => {
      ctx.fillText(line, op.start!.x, op.start!.y + idx * (fontSize * 1.3));
    });
  }

  ctx.restore();
}

export const WhiteboardCanvas: React.FC<WhiteboardCanvasProps> = ({
  ops,
  remoteCursors,
  userId,
  userName,
  onEmitOp,
  onRemoveOp,
  onClear,
  onEmitCursor
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [tool, setTool] = useState<WhiteboardTool>('pen');
  const [color, setColor] = useState<string>('#F8FAFC');
  const [strokeWidth, setStrokeWidth] = useState<number>(3);
  const [showGrid, setShowGrid] = useState<boolean>(true);

  const [draftOp, setDraftOp] = useState<WhiteboardOp | null>(null);
  const [textInput, setTextInput] = useState<{
    x: number;
    y: number;
    value: string;
  } | null>(null);

  const isDrawingRef = useRef(false);
  const draftOpRef = useRef<WhiteboardOp | null>(null);
  const lastCursorEmitRef = useRef<number>(0);

  // Logical canvas coordinate space (1600 x 900 scaled to fit cleanly)
  const CANVAS_W = 1600;
  const CANVAS_H = 900;

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    for (const op of ops) {
      renderOp(ctx, op);
    }
    if (draftOpRef.current) {
      renderOp(ctx, draftOpRef.current);
    }
  }, [ops]);

  useEffect(() => {
    redraw();
  }, [redraw, draftOp]);

  const toCanvasPoint = (clientX: number, clientY: number): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * CANVAS_H
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'select') return;
    const pt = toCanvasPoint(e.clientX, e.clientY);

    if (tool === 'text') {
      setTextInput({ x: pt.x, y: pt.y, value: '' });
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;

    const newOp: WhiteboardOp = {
      id: `op_${crypto.randomUUID()}`,
      authorId: userId,
      authorName: userName,
      tool,
      color,
      strokeWidth,
      points: tool === 'pen' || tool === 'highlighter' || tool === 'eraser' ? [pt] : undefined,
      start: pt,
      end: pt,
      createdAt: new Date().toISOString()
    };

    draftOpRef.current = newOp;
    setDraftOp(newOp);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toCanvasPoint(e.clientX, e.clientY);
    const now = Date.now();
    if (now - lastCursorEmitRef.current > 45) {
      lastCursorEmitRef.current = now;
      onEmitCursor(pt.x / CANVAS_W, pt.y / CANVAS_H, tool, color);
    }

    if (!isDrawingRef.current || !draftOpRef.current) return;

    const current = draftOpRef.current;
    if (current.tool === 'pen' || current.tool === 'highlighter' || current.tool === 'eraser') {
      const updated: WhiteboardOp = {
        ...current,
        points: [...(current.points || []), pt]
      };
      draftOpRef.current = updated;
      setDraftOp(updated);
    } else {
      const updated: WhiteboardOp = {
        ...current,
        end: pt
      };
      draftOpRef.current = updated;
      setDraftOp(updated);
    }
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current || !draftOpRef.current) return;
    isDrawingRef.current = false;
    const finalOp = draftOpRef.current;
    draftOpRef.current = null;
    setDraftOp(null);
    onEmitOp(finalOp);
  };

  const commitTextInput = () => {
    if (!textInput) return;
    const trimmed = textInput.value.trim();
    if (trimmed) {
      onEmitOp({
        id: `op_${crypto.randomUUID()}`,
        authorId: userId,
        authorName: userName,
        tool: 'text',
        color,
        strokeWidth,
        start: { x: textInput.x, y: textInput.y },
        text: trimmed,
        createdAt: new Date().toISOString()
      });
    }
    setTextInput(null);
  };

  const handleUndo = () => {
    const myLast = [...ops].reverse().find((o) => o.authorId === userId);
    if (myLast) {
      onRemoveOp(myLast.id);
    }
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = CANVAS_W;
    outCanvas.height = CANVAS_H;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return;
    outCtx.fillStyle = '#0E131D';
    outCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    outCtx.drawImage(canvas, 0, 0);
    const link = document.createElement('a');
    link.download = `cadence-whiteboard-${Date.now()}.png`;
    link.href = outCanvas.toDataURL('image/png');
    link.click();
  };

  const tools: Array<{ id: WhiteboardTool; label: string; icon: React.ReactNode }> = [
    { id: 'pen', label: 'Pen', icon: <Pencil className="h-4 w-4" /> },
    { id: 'highlighter', label: 'Highlighter', icon: <Highlighter className="h-4 w-4" /> },
    { id: 'line', label: 'Line', icon: <Minus className="h-4 w-4" /> },
    { id: 'arrow', label: 'Arrow', icon: <MoveUpRight className="h-4 w-4" /> },
    { id: 'rect', label: 'Rectangle', icon: <Square className="h-4 w-4" /> },
    { id: 'ellipse', label: 'Ellipse', icon: <Circle className="h-4 w-4" /> },
    { id: 'text', label: 'Text', icon: <Type className="h-4 w-4" /> },
    { id: 'eraser', label: 'Eraser', icon: <Eraser className="h-4 w-4" /> }
  ];

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0E131D]"
    >
      {/* Top Whiteboard Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#131924] px-3 py-2">
        <div className="flex items-center gap-1">
          {tools.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTool(t.id)}
              title={t.label}
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                tool === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
              }`}
            >
              {t.icon}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 border-r border-slate-800 pr-3">
            {PALETTE.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => setColor(swatch)}
                aria-label={`Color ${swatch}`}
                className={`h-5 w-5 rounded-full transition-transform ${
                  color === swatch
                    ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#131924]'
                    : 'opacity-80 hover:opacity-100'
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>

          <div className="flex items-center gap-1 border-r border-slate-800 pr-3">
            {WIDTHS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setStrokeWidth(w)}
                title={`Stroke ${w}px`}
                className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                  strokeWidth === w
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:bg-slate-800'
                }`}
              >
                <span
                  className="rounded-full bg-current"
                  style={{ width: w + 3, height: w + 3 }}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowGrid((g) => !g)}
              title="Toggle dot grid"
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                showGrid
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:bg-slate-800'
              }`}
            >
              <Grid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleUndo}
              title="Undo my last stroke"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleExportPng}
              title="Export whiteboard PNG"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClear}
              title="Clear whiteboard"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Canvas Surface */}
      <div
        className="relative flex-1 overflow-hidden flex items-center justify-center p-2"
        style={
          showGrid
            ? {
                backgroundImage:
                  'radial-gradient(rgba(148, 163, 184, 0.16) 1px, transparent 1px)',
                backgroundSize: '24px 24px'
              }
            : undefined
        }
      >
        <div className="relative w-full h-full flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="max-h-full max-w-full aspect-video touch-none cursor-crosshair rounded-lg"
          />

          {/* Floating Text Input when Text Tool clicked */}
          {textInput && (
            <div
              className="absolute z-20"
              style={{
                left: `${(textInput.x / CANVAS_W) * 100}%`,
                top: `${(textInput.y / CANVAS_H) * 100}%`
              }}
            >
              <input
                type="text"
                autoFocus
                value={textInput.value}
                onChange={(e) =>
                  setTextInput((prev) => (prev ? { ...prev, value: e.target.value } : null))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitTextInput();
                  if (e.key === 'Escape') setTextInput(null);
                }}
                onBlur={commitTextInput}
                placeholder="Type annotation…"
                className="min-w-[180px] rounded-md border border-indigo-500 bg-slate-950/95 px-2.5 py-1 text-sm text-white outline-none"
                style={{ color }}
              />
            </div>
          )}

          {/* Live Remote Collaborator Cursors */}
          {Object.values(remoteCursors).map((cur) => (
            <div
              key={cur.socketId}
              className="pointer-events-none absolute z-10 flex items-center gap-1 -translate-x-1 -translate-y-1 transition-transform duration-75"
              style={{
                left: `${cur.x * 100}%`,
                top: `${cur.y * 100}%`
              }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path
                  d="M2 2L14 7L8.5 9L6.5 14.5L2 2Z"
                  fill={cur.color || '#6366F1'}
                  stroke="#0B0F17"
                  strokeWidth="1.2"
                />
              </svg>
              <span
                className="rounded px-1.5 py-0.5 text-[11px] font-medium text-white whitespace-nowrap"
                style={{ backgroundColor: cur.color || '#6366F1' }}
              >
                {cur.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
