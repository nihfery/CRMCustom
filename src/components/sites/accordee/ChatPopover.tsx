"use client";

import { Popover } from "@base-ui/react/popover";
import { useRef, type ReactElement, type ReactNode } from "react";

type Props = {
  trigger: ReactElement;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  children: ReactNode;
  className?: string;
};

export function ChatPopover({ trigger, open, onOpenChange, label, children, className = "" }: Props) {
  const container = useRef<HTMLElement | null>(null);
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger
        render={trigger}
        ref={(button: HTMLButtonElement | null) => {
          container.current = button?.closest<HTMLElement>(".accordee") ?? null;
        }}
      />
      <Popover.Portal container={container}>
        <Popover.Positioner
          className="ac-chat-popper"
          side="bottom"
          align="start"
          sideOffset={8}
          collisionPadding={8}
        >
          <Popover.Popup
            aria-label={label}
            className={`ac-chat-menu ${className}`}
            onKeyDown={(event) => {
              if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
              const options = Array.from(
                event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
              );
              if (!options.length) return;
              const index = options.indexOf(document.activeElement as HTMLButtonElement);
              const direction = event.key === "ArrowDown" ? 1 : -1;
              options[(Math.max(-1, index) + direction + options.length) % options.length]?.focus();
              event.preventDefault();
            }}
          >
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
