"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKey,
  type PointerEvent as ReactPointer,
} from "react";
import {
  AppWindow,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileText,
  GripVertical,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  LayoutTemplate,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  MessageSquare,
  Monitor,
  MoreHorizontal,
  PanelRight,
  Plus,
  Sparkles,
  Star,
  Type,
  Workflow,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { AgentMark } from "./shared";
import { Avatar, staff } from "./shell-data";
import {
  useCompanies,
  findCompany,
  linkChoices,
  noteStamp,
  noteTemplates,
  recordKinds,
  type BlockKind,
  type Note,
  type NoteBlock,
  useReadyNote,
} from "./support-model";
import {
  positionMenu,
  SupportMenu,
  type MenuItem,
  type MenuPosition,
} from "./SupportView";
import "./notes.css";

const commands: {
  name: string;
  description: string;
  kind: BlockKind;
  icon: typeof Type;
}[] = [
  {
    name: "Heading 1",
    description: "Large section heading",
    kind: "h1",
    icon: Heading1,
  },
  {
    name: "Heading 2",
    description: "Medium section heading",
    kind: "h2",
    icon: Heading2,
  },
  {
    name: "Heading 3",
    description: "Small section heading",
    kind: "h3",
    icon: Heading3,
  },
  {
    name: "Body",
    description: "Just start typing with plain text",
    kind: "body",
    icon: Type,
  },
  {
    name: "Bulleted list",
    description: "Create a simple bulleted list",
    kind: "bullet",
    icon: List,
  },
  {
    name: "Numbered list",
    description: "Create a list with numbering",
    kind: "number",
    icon: ListOrdered,
  },
  {
    name: "Image",
    description: "Upload an image",
    kind: "image",
    icon: ImageIcon,
  },
];
const layouts = ["Pop-up", "Drawer", "Full screen", "Minimize"];
const kindIcons: Record<string, typeof FileText> = {
  Meeting: CalendarDays,
  Contract: FileText,
  Transaction: FileText,
  Message: MessageSquare,
  Task: Check,
  App: AppWindow,
  Workflow,
};
const blankBlock = (): NoteBlock => ({ kind: "body", text: "" });
const titleOf = (note: Note) => note.title || "Untitled note";
function blockMarkdown(block: NoteBlock) {
  const prefix = {
    body: "",
    h1: "# ",
    h2: "## ",
    h3: "### ",
    bullet: "- ",
    number: "1. ",
    image: "",
  }[block.kind];
  return block.kind === "image"
    ? "![Image](" + block.text + ")"
    : prefix + block.text;
}
type NoteEditorProps = {
  note: Note;
  onChange: (note: Note) => void;
  onClose: () => void;
};
export function NoteEditor(props: NoteEditorProps) {
  const current = useReadyNote(props.note);
  if (!current || current.deleted) return null;
  return <EditableNote {...props} note={current} />;
}
function EditableNote({ note, onChange, onClose }: NoteEditorProps) {
  const companies = useCompanies();
  const router = useRouter();
  const [layout, setLayout] = useState("Pop-up"),
    [menu, setMenu] = useState<MenuPosition | null>(null),
    [group, setGroup] = useState(""),
    [slash, setSlash] = useState<number | null>(null),
    [command, setCommand] = useState(0),
    [blockIndex, setBlockIndex] = useState(0),
    [writing, setWriting] = useState(false),
    [notice, setNotice] = useState("");
  const [dock, setDock] = useState<HTMLElement | null>(null),
    [beforeMinimize, setBeforeMinimize] = useState("Pop-up");
  const [box, setBox] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const paper = useRef<HTMLElement>(null),
    title = useRef<HTMLInputElement>(null),
    fileInput = useRef<HTMLInputElement>(null),
    imageIndex = useRef(0),
    fields = useRef<(HTMLTextAreaElement | null)[]>([]),
    latest = useRef(note),
    onLatest = useRef(onChange),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const company = findCompany(note.company);
  useEffect(() => {
    latest.current = note;
    onLatest.current = onChange;
  }, [note, onChange]);
  useEffect(() => {
    if (!note.title) title.current?.focus();
    return () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [note.id, note.title]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 1600);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (slash !== null) {
        setSlash(null);
        return;
      }
      if (menu) {
        setMenu(null);
        return;
      }
      onClose();
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [menu, slash, onClose]);
  const update = (patch: Partial<Note>) =>
    onChange({ ...note, ...patch, stamp: noteStamp(), updated: "Today" });
  const open = (key: string, target: Element, width = 220) => {
    if (key === "layout") setDock(target.closest("main"));
    setGroup("");
    setMenu(positionMenu(key, target, width));
  };
  const hide = () => setMenu(null);
  const focus = (i: number, offset?: number) =>
    requestAnimationFrame(() => {
      const f = fields.current[i];
      f?.focus();
      if (f && offset !== undefined) f.setSelectionRange(offset, offset);
    });
  function changeBlock(i: number, text: string) {
    const blocks = note.blocks.map((b, j) => (j === i ? { ...b, text } : b));
    update({ blocks });
    if (/^\/[^\s]*$/.test(text)) {
      setSlash(i);
      setCommand(0);
    } else setSlash(null);
  }
  function newBlock(i: number, kind: BlockKind = "body") {
    const blocks = [...note.blocks];
    blocks.splice(i + 1, 0, { kind, text: "" });
    update({ blocks });
    setSlash(null);
    hide();
    focus(i + 1);
  }
  function chooseKind(kind: BlockKind, i: number) {
    setSlash(null);
    hide();
    if (kind === "image") {
      imageIndex.current = i;
      fileInput.current?.click();
      return;
    }
    const blocks = note.blocks.map((b, j) =>
      j === i ? { kind, text: b.text.startsWith("/") ? "" : b.text } : b,
    );
    update({ blocks });
    focus(i);
  }
  const matching = commands.filter(
    (c) =>
      slash === null ||
      c.name
        .toLowerCase()
        .includes(note.blocks[slash]?.text.slice(1).toLowerCase() || ""),
  );
  function keyBlock(e: ReactKey<HTMLTextAreaElement>, i: number) {
    const field = e.currentTarget,
      b = note.blocks[i],
      start = field.selectionStart,
      end = field.selectionEnd;
    if (slash === i && matching.length) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setCommand(
          (command + matching.length + (e.key === "ArrowDown" ? 1 : -1)) %
            matching.length,
        );
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        chooseKind(matching[command % matching.length].kind, i);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setSlash(null);
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      const blocks = [...note.blocks];
      if (!b.text && (b.kind === "bullet" || b.kind === "number")) {
        chooseKind("body", i);
        return;
      }
      blocks[i] = { ...b, text: b.text.slice(0, start) };
      blocks.splice(i + 1, 0, {
        kind: b.kind === "bullet" || b.kind === "number" ? b.kind : "body",
        text: b.text.slice(end),
      });
      update({ blocks });
      focus(i + 1, 0);
    } else if (e.key === "Backspace" && start === 0 && end === 0) {
      if (b.kind !== "body") {
        e.preventDefault();
        chooseKind("body", i);
      } else if (i > 0) {
        e.preventDefault();
        const blocks = [...note.blocks],
          prev = blocks[i - 1];
        if (prev.kind === "image") {
          blocks.splice(i - 1, 1);
          update({ blocks });
          focus(i - 1, 0);
          return;
        }
        const pos = prev.text.length;
        blocks[i - 1] = { ...prev, text: prev.text + b.text };
        blocks.splice(i, 1);
        update({ blocks });
        focus(i - 1, pos);
      }
    } else if (e.key === "ArrowUp" && !start && i > 0) {
      e.preventDefault();
      focus(i - 1, note.blocks[i - 1].text.length);
    } else if (
      e.key === "ArrowDown" &&
      end === b.text.length &&
      i + 1 < note.blocks.length
    ) {
      e.preventDefault();
      focus(i + 1, 0);
    }
  }
  async function loadImage(file: File | undefined) {
    if (!file || !file.type.startsWith("image/")) return;
    const img = await createImageBitmap(file);
    const scale = Math.min(1, 1100 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    img.close();
    const i = imageIndex.current,
      data = canvas.toDataURL("image/webp", 0.8);
    const blocks = [...latest.current.blocks];
    blocks[i] = { kind: "image", text: data };
    if (i === blocks.length - 1) blocks.push(blankBlock());
    onLatest.current({
      ...latest.current,
      blocks,
      stamp: noteStamp(),
      updated: "Today",
    });
    focus(i + 1);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        window.location.origin + "/notes?note=" + encodeURIComponent(note.id),
      );
      setNotice("Link copied");
    } catch {
      setNotice("Copy unavailable");
    }
    hide();
  }
  function exportNote() {
    const data = new Blob(
      [
        "# " +
          titleOf(note) +
          "\n\n" +
          note.blocks.map(blockMarkdown).join("\n"),
      ],
      { type: "text/markdown;charset=utf-8" },
    );
    const url = URL.createObjectURL(data),
      link = document.createElement("a");
    link.href = url;
    link.download = titleOf(note).replace(/[<>:"/\\|?*]/g, "-") + ".md";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    hide();
  }
  function writeAI() {
    hide();
    setWriting(true);
    if (timer.current) clearTimeout(timer.current);
    const samples = import("./note-overviews.json");
    timer.current = setTimeout(async () => {
      const overviews = (await samples).default as Record<string, NoteBlock[]>;
      if (!timer.current) return;
      const current = latest.current,
        c = findCompany(current.company);
      const summary: NoteBlock[] = overviews[current.company] ?? [
        { kind: "h2", text: "Overview" },
        {
          kind: "body",
          text:
            current.company +
            " is a customer" +
            (c?.contract ? " on the " + c.contract.title.split(" · ")[0] : "") +
            ".",
        },
        { kind: "h2", text: "Next steps" },
        { kind: "number", text: "Confirm their priorities for next quarter" },
        { kind: "number", text: "Follow up with the account team" },
      ];
      onLatest.current({
        ...current,
        title: current.title || current.company + " account summary",
        blocks: [
          ...(current.blocks.some((b) => b.text.trim()) ? current.blocks : []),
          ...summary,
        ],
        stamp: noteStamp(),
        updated: "Today",
      });
      setWriting(false);
      timer.current = null;
    }, 650);
  }
  function moveBlock(i: number, delta: number) {
    const next = i + delta;
    if (next < 0 || next >= note.blocks.length) return;
    const blocks = [...note.blocks];
    [blocks[i], blocks[next]] = [blocks[next], blocks[i]];
    update({ blocks });
    focus(next);
    hide();
  }
  function drag(e: ReactPointer<HTMLElement>, resize = false) {
    if (
      layout !== "Pop-up" ||
      window.innerWidth < 768 ||
      (e.target as HTMLElement).closest("button")
    )
      return;
    const r = paper.current?.getBoundingClientRect();
    if (!r) return;
    const x = e.clientX,
      y = e.clientY;
    e.preventDefault();
    const onMove = (v: PointerEvent) => {
      const dx = v.clientX - x,
        dy = v.clientY - y;
      setBox(
        resize
          ? {
              x: r.x + Math.min(r.width - 330, dx),
              y: r.y + Math.min(r.height - 260, dy),
              w: Math.max(330, r.width - dx),
              h: Math.max(260, r.height - dy),
            }
          : {
              x: Math.max(0, Math.min(window.innerWidth - r.width, r.x + dx)),
              y: Math.max(0, Math.min(window.innerHeight - 44, r.y + dy)),
              w: r.width,
              h: r.height,
            },
      );
    };
    const stop = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", stop);
  }
  const choose = (fn: () => void) => () => {
    hide();
    fn();
  };
  let options: MenuItem[] = [];
  if (menu?.key === "layout")
    options = layouts.map((v, i) => ({
      label: v,
      icon: [
        <Monitor key="pop" size={14} />,
        <PanelRight key="draw" size={14} />,
        <Maximize2 key="full" size={14} />,
        <ChevronDown key="min" size={14} />,
      ][i],
      active: layout === v,
      onClick: () => {
        hide();
        if (v === "Minimize") setBeforeMinimize(layout);
        setLayout(v);
        setBox(null);
      },
    }));
  if (menu?.key === "more")
    options = [
      {
        label: "Go to " + note.company,
        onClick: () => router.push("/customers/" + company?.id),
      },
      { label: "Copy link", onClick: copy },
      {
        label: note.favorite ? "Remove from favorites" : "Add to favorites",
        onClick: choose(() => update({ favorite: !note.favorite })),
      },
      {
        label: "Delete",
        danger: true,
        onClick: choose(() => {
          update({ deleted: true });
          onClose();
        }),
      },
    ];
  if (menu?.key === "company")
    options = companies.map((c) => ({
      label: c.name,
      active: c.name === note.company,
      icon: <Avatar file={c.mesh} square />,
      onClick: choose(() => update({ company: c.name })),
    }));
  if (menu?.key === "block")
    options = [
      ...commands
        .filter((c) => c.kind !== "image")
        .map((c) => ({
          label: c.name,
          icon: <c.icon size={14} />,
          onClick: () => chooseKind(c.kind, blockIndex),
        })),
      {
        label: "Move up",
        icon: <ArrowUp size={14} />,
        onClick: () => moveBlock(blockIndex, -1),
      },
      {
        label: "Move down",
        icon: <ArrowDown size={14} />,
        onClick: () => moveBlock(blockIndex, 1),
      },
      {
        label: "Duplicate",
        icon: <Copy size={14} />,
        onClick: choose(() => {
          const blocks = [...note.blocks];
          blocks.splice(blockIndex, 0, { ...blocks[blockIndex] });
          update({ blocks });
        }),
      },
      {
        label: "Delete",
        danger: true,
        onClick: choose(() => {
          const blocks = note.blocks.filter((_, i) => i !== blockIndex);
          update({ blocks: blocks.length ? blocks : [blankBlock()] });
        }),
      },
    ];
  const empty =
    note.blocks.length === 1 &&
    !note.blocks[0].text &&
    !writing &&
    slash === null;
  const author = staff.find((p) => p.name === note.author);
  if (layout === "Minimize")
    return (
      <div className="ac-note-minimized" onClick={(e) => e.stopPropagation()}>
        <FileText size={16} />
        <button onClick={() => setLayout(beforeMinimize)}>
          {titleOf(note)}
        </button>
        <button
          aria-label="Restore note"
          onClick={() => setLayout(beforeMinimize)}
        >
          <Maximize2 size={14} />
        </button>
        <button aria-label="Close" onClick={onClose}>
          <X size={14} />
        </button>
      </div>
    );
  const content = (
    <>
      <section
        ref={paper}
        className="ac-note-editor"
        role="dialog"
        aria-label="Note"
        data-layout={layout}
        style={
          box
            ? {
                left: box.x,
                top: box.y,
                width: box.w,
                height: box.h,
                bottom: "auto",
                right: "auto",
              }
            : undefined
        }
        onClick={(e) => e.stopPropagation()}
      >
        {layout === "Pop-up" && (
          <div
            className="ac-note-resize"
            onPointerDown={(e) => drag(e, true)}
          />
        )}
        <header
          onPointerDown={(e) => drag(e)}
          onDoubleClick={(e) => {
            setDock(e.currentTarget.closest("main"));
            setLayout(layout === "Full screen" ? "Pop-up" : "Full screen");
          }}
        >
          <button className="ac-note-ident" onClick={() => {}}>
            <Avatar file={company?.mesh || "g1"} square />
            {note.company}
          </button>
          <span />
          <button
            title={note.favorite ? "Remove from favorites" : "Add to favorites"}
            aria-label={
              note.favorite ? "Remove from favorites" : "Add to favorites"
            }
            aria-pressed={note.favorite}
            onClick={() => update({ favorite: !note.favorite })}
          >
            <Star size={15} fill={note.favorite ? "currentColor" : "none"} />
          </button>
          <button
            aria-label={"More for " + titleOf(note)}
            onClick={(e) => open("more", e.currentTarget)}
          >
            <MoreHorizontal size={15} />
          </button>
          <i />
          <button
            aria-label="Layout"
            title="Layout"
            onClick={(e) => open("layout", e.currentTarget)}
          >
            <Monitor size={15} />
            <ChevronDown size={11} />
          </button>
          <button aria-label="Close" onClick={onClose}>
            <X size={14} />
          </button>
        </header>
        {
          <div className="ac-note-scroll">
            <div className="ac-note-tools">
              <button
                title="Link a record"
                aria-label="Link a record"
                onClick={(e) => open("link", e.currentTarget)}
              >
                <Link2 size={16} />
              </button>
              <button
                title="Write with AI"
                aria-label="Write with AI"
                onClick={writeAI}
              >
                <Sparkles size={16} />
              </button>
              <button title="Copy link" aria-label="Copy link" onClick={copy}>
                <Copy size={16} />
              </button>
              <button title="Export" aria-label="Export" onClick={exportNote}>
                <Download size={16} />
              </button>
            </div>
            <article>
              <div className="ac-note-links">
                {note.links.map((l, i) => {
                  const Icon = kindIcons[l.kind] || Link2;
                  return (
                    <span key={l.kind + l.label}>
                      <Icon size={13} />
                      <Link href={l.href} title={l.kind + ": " + l.label}>
                        {l.label}
                      </Link>
                      <button
                        aria-label={"Unlink " + l.label}
                        onClick={() =>
                          update({
                            links: note.links.filter((_, j) => j !== i),
                          })
                        }
                      >
                        <X size={11} />
                      </button>
                    </span>
                  );
                })}
                <button onClick={(e) => open("link", e.currentTarget)}>
                  {note.links.length ? <Plus size={14} /> : <Link2 size={14} />}{" "}
                  {note.links.length
                    ? "Link"
                    : "Link a meeting, contract or task"}
                </button>
              </div>
              {note.ai && (
                <span className="ac-note-ai-badge">
                  <Sparkles size={13} />
                  AI meeting notes
                </span>
              )}
              <input
                ref={title}
                className="ac-note-title"
                placeholder="Untitled note"
                aria-label="Note title"
                value={note.title}
                onChange={(e) => update({ title: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    focus(0, 0);
                  }
                }}
              />
              <div className="ac-note-byline">
                <span className="ac-note-author">
                  {author ? (
                    <Avatar file={author.avatar} />
                  ) : (
                    <AgentMark agent={note.author} size={18} />
                  )}{" "}
                  {note.author}
                </span>
                <b>·</b>
                <span>Last updated {note.stamp}</span>
                <b>·</b>
                <button
                  role="combobox"
                  aria-controls="ac-note-customer-menu"
                  aria-expanded={menu?.key === "company"}
                  aria-label="Customer"
                  onClick={(e) => open("company", e.currentTarget, 250)}
                >
                  <Avatar file={company?.mesh || "g1"} square />
                  {note.company}
                </button>
              </div>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  void loadImage(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <div className="ac-note-blocks">
                {note.blocks.map((b, i) => {
                  const ph = b.kind.startsWith("h")
                    ? "Heading " + b.kind.slice(1)
                    : b.kind === "bullet" || b.kind === "number"
                      ? "List"
                      : i === 0
                        ? "Start writing, or press / for commands"
                        : "";
                  return (
                    <div key={i} className="ac-note-block" data-kind={b.kind}>
                      <div className="ac-note-handles">
                        <button
                          aria-label="Add block"
                          onClick={() => newBlock(i)}
                        >
                          <Plus size={12} />
                        </button>
                        <button
                          aria-label="Block options"
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData(
                              "text/ac-note-block",
                              String(i),
                            )
                          }
                          onClick={(e) => {
                            setBlockIndex(i);
                            open("block", e.currentTarget);
                          }}
                        >
                          <GripVertical size={13} />
                        </button>
                      </div>
                      <div
                        className="ac-note-line"
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          const from =
                            e.dataTransfer.getData("text/ac-note-block");
                          if (from !== "") {
                            e.preventDefault();
                            moveBlock(Number(from), i - Number(from));
                          }
                        }}
                      >
                        {b.kind === "bullet" && <span>•</span>}
                        {b.kind === "number" && (
                          <span>
                            {i +
                              1 -
                              note.blocks
                                .slice(0, i)
                                .reduce(
                                  (last, b, j) =>
                                    b.kind === "number" ? last : j + 1,
                                  0,
                                )}
                            .{" "}
                          </span>
                        )}
                        {b.kind === "image" ? (
                          <Image
                            unoptimized
                            alt="Note attachment"
                            src={b.text}
                            width={1100}
                            height={800}
                            style={{ height: "auto" }}
                          />
                        ) : (
                          <textarea
                            ref={(el) => {
                              fields.current[i] = el;
                            }}
                            rows={1}
                            placeholder={ph}
                            value={b.text}
                            aria-label={ph || "Body"}
                            onChange={(e) => changeBlock(i, e.target.value)}
                            onKeyDown={(e) => keyBlock(e, i)}
                          />
                        )}
                      </div>
                      {slash === i && matching.length > 0 && (
                        <div role="menu" className="ac-note-commands">
                          {matching.map((c, j) => (
                            <button
                              key={c.kind}
                              role="menuitem"
                              data-active={j === command % matching.length}
                              onMouseDown={(e) => e.preventDefault()}
                              onMouseEnter={() => setCommand(j)}
                              onClick={() => chooseKind(c.kind, i)}
                            >
                              <c.icon size={16} />
                              <span>
                                {c.name}
                                <small>{c.description}</small>
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              {writing && (
                <div className="ac-note-writing">
                  <Sparkles size={14} />
                  Rune is writing · Overview{" "}
                  <button
                    onClick={() => {
                      if (timer.current) clearTimeout(timer.current);
                      timer.current = null;
                      setWriting(false);
                    }}
                  >
                    Stop
                  </button>
                </div>
              )}
              {empty && (
                <div className="ac-note-start">
                  <button onClick={() => focus(0, 0)}>
                    <FileText size={15} />
                    Start writing
                  </button>
                  <button onClick={writeAI}>
                    <Sparkles size={15} />
                    Write with AI
                  </button>
                  <small>Templates</small>
                  {Object.keys(noteTemplates).map((t) => (
                    <button
                      key={t}
                      onClick={() => {
                        update({
                          blocks: noteTemplates[t].map((b) => ({ ...b })),
                        });
                        focus(1);
                      }}
                    >
                      <LayoutTemplate size={15} />
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </article>
          </div>
        }
        {notice && (
          <div role="status" className="ac-note-notice">
            {notice}
          </div>
        )}
      </section>
      {menu?.key === "link" ? (
        <>
          <button
            className="ac-support-under"
            aria-label="Close menu"
            onClick={hide}
          />
          <div
            className="ac-support-menu"
            role="menu"
            onClick={(e) => e.stopPropagation()}
            style={{
              left: menu.left,
              top: menu.top,
              width: 220,
              maxHeight: "min(420px,calc(100dvh - " + (menu.top + 8) + "px))",
            }}
          >
            <small>Link to</small>
            {recordKinds.map((k) => {
              const Icon = kindIcons[k],
                n = linkChoices(company, k).length;
              return (
                <button
                  key={k}
                  role="menuitem"
                  aria-expanded={group === k}
                  disabled={!n}
                  onMouseEnter={() => setGroup(k)}
                  onFocus={() => setGroup(k)}
                  onClick={() => setGroup(k)}
                >
                  <Icon size={15} />
                  <span>{k}</span>
                  {n}
                  <ChevronRight size={12} />
                </button>
              );
            })}
            <button
              role="menuitem"
              onClick={() => router.push("/customers/" + company?.id)}
            >
              <BookOpen size={14} />
              <span>Open {note.company}</span>
            </button>
          </div>
          {group && linkChoices(company, group).length > 0 && (
            <div
              className="ac-support-menu ac-note-records"
              role="menu"
              onClick={(e) => e.stopPropagation()}
              style={{
                left: Math.max(
                  8,
                  menu.left > 250
                    ? menu.left - 244
                    : Math.min(window.innerWidth - 250, menu.left + 216),
                ),
                top: Math.min(menu.top + 24, window.innerHeight - 180),
                width: 240,
                maxHeight:
                  "min(330px,calc(100dvh - " +
                  (Math.min(menu.top + 24, window.innerHeight - 180) + 8) +
                  "px))",
              }}
            >
              {linkChoices(company, group).map((item, i) => (
                <button
                  role="menuitem"
                  key={item.href + i}
                  onClick={() => {
                    if (
                      !note.links.some(
                        (l) => l.label === item.label && l.kind === group,
                      )
                    )
                      update({
                        links: [
                          ...note.links,
                          { kind: group, label: item.label, href: item.href },
                        ],
                      });
                    hide();
                  }}
                >
                  <span>
                    {item.label}
                    {item.detail && <em>{item.detail}</em>}
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        menu && (
          <SupportMenu
            id="ac-note-customer-menu"
            key={menu.key}
            menu={menu}
            items={options}
            width={menu.key === "company" ? 250 : 220}
            title={menu.key === "layout" ? "Open as" : undefined}
            search={menu.key === "company" ? "Search customers" : undefined}
            onClose={hide}
          />
        )
      )}
    </>
  );
  return dock && (layout === "Drawer" || layout === "Full screen")
    ? createPortal(content, dock)
    : content;
}
