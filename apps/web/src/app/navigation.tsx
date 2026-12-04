import { Popover } from "radix-ui";
import { useState } from "react";
import { NavLink } from "react-router";

function NavigationLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="grid gap-1">
      <NavLink to="/competitions" className="nav-link" onClick={onNavigate}>
        Competitions
      </NavLink>
      <NavLink to="/players" className="nav-link" onClick={onNavigate}>
        Players
      </NavLink>
    </nav>
  );
}

export function MobileNavigation() {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-md hover:bg-white/15 focus-visible:outline-2"
            aria-label="Navigation menu"
          >
            <span aria-hidden="true" className="grid gap-1">
              <span className="h-0.5 w-5 rounded-full bg-current" />
              <span className="h-0.5 w-5 rounded-full bg-current" />
              <span className="h-0.5 w-5 rounded-full bg-current" />
            </span>
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            aria-label="Navigation"
            align="end"
            sideOffset={8}
            className="z-20 w-48 rounded-xl border bg-card p-2 text-card-foreground shadow-md lg:hidden"
          >
            <NavigationLinks onNavigate={() => setOpen(false)} />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

export function DesktopNavigation() {
  return (
    <aside className="panel sticky top-6 hidden self-start lg:block">
      <NavigationLinks />
    </aside>
  );
}
