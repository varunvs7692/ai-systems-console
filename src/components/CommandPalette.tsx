import { useEffect, useMemo, useRef, useState } from "react";

export interface PaletteCommand {
  id: string;
  label: string;
  group: string;
  hint?: string;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  commands: PaletteCommand[];
  onClose: () => void;
}

export function CommandPalette({ open, commands, onClose }: CommandPaletteProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setQuery("");
      if (!dialog.open) dialog.showModal();
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.group.toLowerCase().includes(q) ||
        (cmd.hint || "").toLowerCase().includes(q)
    );
  }, [commands, query]);

  const runCommand = (cmd: PaletteCommand) => {
    onClose();
    cmd.action();
  };

  return (
    <dialog
      ref={dialogRef}
      className="cmd-dialog"
      aria-label="Command palette"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="cmd-panel">
        <div className="cmd-head">
          <input
            ref={inputRef}
            type="search"
            value={query}
            placeholder="Jump to tab, pause polling, export snapshot..."
            aria-label="Filter commands"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && filtered.length > 0) {
                e.preventDefault();
                runCommand(filtered[0]);
              }
            }}
          />
          <button className="btn sec" style={{ marginTop: 0 }} onClick={onClose}>
            Esc
          </button>
        </div>
        <div className="cmd-list" role="listbox" aria-label="Available commands">
          {filtered.map((cmd) => (
            <button
              key={cmd.id}
              type="button"
              role="option"
              aria-selected={false}
              className="cmd-item"
              onClick={() => runCommand(cmd)}
            >
              <span>
                <strong className="cmd-group">{cmd.group}</strong> {cmd.label}
              </span>
              {cmd.hint && <span className="cmd-hint">{cmd.hint}</span>}
            </button>
          ))}
          {filtered.length === 0 && <div className="cmd-empty">No matching commands.</div>}
        </div>
      </div>
    </dialog>
  );
}
