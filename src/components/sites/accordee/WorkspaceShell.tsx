"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { AgentMark, type Agent } from "./shared";
import {
  Avatar,
  ShellIcon,
  agentRoles,
  library,
  navSections,
  settings,
  staff,
  useShellPrefs,
  workspaceLogo,
  orderedNav,
  type NavItem,
  type ShellPrefs,
} from "./shell-data";
import {
  ShellHelp,
  ShellShare,
  ShellThemes,
  ShellInvite,
} from "./shell-panels";
import { ShellSearch } from "./shell-search";
import { WorkspaceSetup } from "./WorkspaceSetup";
import { useWorkspaceBadges } from "./workspace-badges";
import "./workspace-shell.css";

type Overlay =
  | "workspace"
  | "profile"
  | "account"
  | "more"
  | "quick"
  | "share"
  | "mobile-actions"
  | "search"
  | "themes"
  | "help"
  | "invite"
  | "new-workspace";
type Menu = { kind: Overlay; anchor?: DOMRect };
type Show = (kind: Overlay, anchor?: { currentTarget: HTMLElement }) => void;
type Props = {
  agent: Agent;
  agents: Agent[];
  onSelectAgent: (id: string) => void;
  onQuickChat: (agentId?: string) => void;
  onAskQuestion?: (text: string) => void;
  onStartOver?: () => void;
  onAgentSettings?: () => void;
  conversationTitle?: string | null;
  pageHeader?: ReactNode;
  pageTitle?: string;
  children: ReactNode;
};
function SideLink({
  item,
  badge,
  current,
  close,
}: {
  item: NavItem;
  badge?: number;
  current: boolean;
  close: () => void;
}) {
  return (
    <Link
      href={item.href}
      prefetch={false}
      onClick={close}
      aria-current={current ? "page" : undefined}
      title={item.name}
      className="ac-side-row"
    >
      {item.name === "Agents" ? <AgentMark /> : <ShellIcon name={item.icon} />}
      <span className="ac-side-label">{item.name}</span>
      {typeof badge === "number" && badge > 0 && <span className="ac-side-badge">{badge}</span>}
      {item.name === "Agents" && (
        <span className="ac-key-pair">
          <kbd>⌘</kbd>
          <kbd>Y</kbd>
        </span>
      )}
    </Link>
  );
}

function SideBar({
  prefs,
  update,
  drawer,
  activeMenu,
  show,
  dismiss,
  onResize,
}: {
  prefs: ShellPrefs;
  update: (patch: Partial<ShellPrefs>) => void;
  drawer?: boolean;
  activeMenu?: Overlay;
  show: Show;
  dismiss: () => void;
  onResize?: (startX: number) => void;
}) {
  const pathname = usePathname();
  const badges = useWorkspaceBadges();
  const user = staff.find((s) => s.name === prefs.user) ?? staff[0];
  const link = (item: NavItem) => (
    <SideLink
      key={item.href}
      item={item}
      badge={badges[item.href] ?? item.badge}
      current={
        pathname === item.href ||
        (item.href !== "/" && pathname.startsWith(item.href + "/")) ||
        (item === settings && pathname.startsWith("/settings"))
      }
      close={dismiss}
    />
  );
  const btn = (name: string, icon: string, menu: Overlay) => (
    <button
      className="ac-side-row"
      title={name}
      aria-haspopup="dialog"
      aria-expanded={activeMenu === menu}
      onClick={(e) => show(menu, e)}
    >
      <ShellIcon name={icon} />
      <span className="ac-side-label">{name}</span>
    </button>
  );
  return (
    <aside
      className={`ac-sidebar${drawer ? " ac-side-drawer" : ""}`}
      data-counts={prefs.counts}
      data-shortcuts={prefs.shortcuts}
      data-collapsed={(!drawer && prefs.collapsed) || undefined}
      aria-label={drawer ? "Navigation" : "Workspace navigation"}
    >
      {!drawer && (
        <div
          className="ac-side-resize"
          onPointerDown={(e) => {
            if (e.button === 0) {
              e.preventDefault();
              onResize?.(e.clientX);
            }
          }}
        />
      )}
      <div className="ac-side-top">
        <button
          className="ac-side-workspace"
          aria-haspopup="menu"
          aria-expanded={activeMenu === "workspace"}
          onClick={(e) => show("workspace", e)}
        >
          <Avatar file={workspaceLogo(prefs, prefs.workspace)} square />
          <span>{prefs.workspace}</span>
          <ShellIcon name="locally-inc" size={14} />
        </button>
        <button
          className="ac-shell-icon-button"
          title={drawer ? "Close menu" : "Toggle sidebar"}
          aria-label={
            drawer
              ? "Close menu"
              : prefs.collapsed
                ? "Expand sidebar"
                : "Collapse sidebar"
          }
          onClick={
            drawer ? dismiss : () => update({ collapsed: !prefs.collapsed })
          }
        >
          {drawer ? <X size={16} /> : <ShellIcon name="collapse-sidebar" />}
        </button>
      </div>
      <div className="ac-side-search">
        <button
          className="ac-side-row"
          title="Search (⌘K)"
          onClick={() => show("search")}
        >
          <ShellIcon name="search-k" />
          <span className="ac-side-label">Search</span>
          <span className="ac-key-pair">
            <kbd>⌘</kbd>
            <kbd>K</kbd>
          </span>
        </button>
      </div>
      <div className="ac-side-body">
        <div className="ac-side-scroll">
          {navSections.map((section) => (
            <section key={section.name}>
              {section.name !== "Main" && (
                <button
                  className="ac-side-section"
                  aria-expanded={!prefs.folded.includes(section.name)}
                  onClick={() =>
                    update({
                      folded: prefs.folded.includes(section.name)
                        ? prefs.folded.filter((i) => i !== section.name)
                        : [...prefs.folded, section.name],
                    })
                  }
                >
                  <span>{prefs.groupNames[section.name] || section.name}</span>
                  <ShellIcon name="your-space" size={8} />
                </button>
              )}
              {(!prefs.folded.includes(section.name) ||
                (prefs.collapsed && !drawer)) && (
                <nav
                  aria-label={prefs.groupNames[section.name] || section.name}
                >
                  {orderedNav(section.name, prefs)
                    .filter((i) => !prefs.hidden.includes(i.name))
                    .map(link)}
                </nav>
              )}
            </section>
          ))}
        </div>
        <div className="ac-side-bottom">
          <div className="ac-side-links">
            {link(library)}
            {btn("Themes", "themes", "themes")}
            {link(settings)}
            {btn("More", "more", "more")}
          </div>
          <div className="ac-side-account">
            <button
              title={user.name}
              aria-haspopup="menu"
              aria-expanded={activeMenu === "profile"}
              onClick={(e) => show("profile", e)}
            >
              <Avatar file={user.avatar} status={prefs.status} />
              <span>{user.name}</span>
            </button>
            <button
              aria-label="Account options"
              className="ac-shell-icon-button"
              onClick={(e) => show("account", e)}
            >
              <ShellIcon name="account-options" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}

function ChromeHeader({
  agent,
  conversationTitle,
  onQuickChat,
  show,
  openDrawer,
  onStartOver,
  pageHeader,
  pageTitle,
}: Pick<
  Props,
  | "agent"
  | "onQuickChat"
  | "conversationTitle"
  | "onStartOver"
  | "pageHeader"
  | "pageTitle"
> & { show: Show; openDrawer: () => void }) {
  const route = usePathname().split("/")[1];
  const pageIcon = [
    ...navSections.flatMap((section) => section.items),
    library,
    settings,
  ].find((item) => item.href.split("/")[1] === route)?.icon;
  const title =
    pageTitle ?? (conversationTitle ? agent.name : `Ask ${agent.name}`);
  const breadcrumb = (
    <>
      <AgentMark agent={agent} />
      <span className="ac-crumb-category">Agent</span>
      <span className="ac-crumb-slash">/</span>
      {conversationTitle ? (
        <button onClick={onStartOver}>{title}</button>
      ) : (
        <span>{title}</span>
      )}
    </>
  );
  return (
    <>
      {pageHeader && (
        <div
          className="ac-custom-page-header"
          onClickCapture={(event) => {
            const target =
              event.target instanceof Element
                ? event.target.closest<HTMLButtonElement>(
                    'button[aria-label="Quick Chat options"]',
                  )
                : null;
            if (target) {
              event.stopPropagation();
              show("quick", { currentTarget: target });
            }
          }}
        >
          {pageHeader}
        </div>
      )}
      <header
        className={`ac-shell-header ${pageHeader ? "ac-compact-header-only" : ""}`}
      >
        <div className="ac-header-left">
          <button
            className="ac-shell-icon-button ac-mobile"
            aria-label="Open menu"
            onClick={openDrawer}
          >
            <ShellIcon name="open-menu" size={20} />
          </button>
          <nav aria-label="Breadcrumb">
            {pageHeader ? (
              <>
                {pageIcon && <ShellIcon name={pageIcon} />}
                <span>{title}</span>
              </>
            ) : (
              breadcrumb
            )}
          </nav>
        </div>
        <div className="ac-desktop ac-header-actions">
          <div className="ac-quick-split">
            <button
              title={`Start a quick chat with ${agent.name}`}
              onClick={() => onQuickChat()}
            >
              <ShellIcon name="quick-chat" size={14} />
              Quick Chat
            </button>
            <button
              aria-label="Quick Chat options"
              onClick={(e) => show("quick", e)}
            >
              <ShellIcon name="quick-chat-options" size={14} />
            </button>
          </div>
          <Link href="/memory" className="ac-header-action">
            <ShellIcon name="memory" />
            Memory
          </Link>
          <button
            className="ac-header-action"
            onClick={(e) => show("share", e)}
          >
            <ShellIcon name="share" />
            Share
          </button>
          <i className="ac-header-sep" />
          <div className="ac-avatars">
            {staff.map((p) => (
              <span key={p.name} tabIndex={0} title={`${p.name}, ${p.role}`}>
                <Avatar file={p.avatar} />
              </span>
            ))}
          </div>
          <i className="ac-header-sep" />
          <button
            className="ac-shell-icon-button"
            title="Help"
            aria-label="Help"
            onClick={() => show("help")}
          >
            <ShellIcon name="help" />
          </button>
        </div>
        <div className="ac-mobile ac-header-actions">
          <button
            className="ac-shell-icon-button"
            title="Search"
            aria-label="Search"
            onClick={() => show("search")}
          >
            <ShellIcon name="search" />
          </button>
          <button
            className="ac-shell-icon-button"
            title="Quick Chat"
            aria-label="Quick Chat"
            onClick={() => onQuickChat()}
          >
            <ShellIcon name="quick-chat" />
          </button>
          <button
            className="ac-shell-icon-button"
            aria-label="More actions"
            onClick={(e) => show("mobile-actions", e)}
          >
            <ShellIcon name="more-actions" size={20} />
          </button>
        </div>
      </header>
    </>
  );
}

function MenuRow({
  icon,
  text,
  selected,
  onClick,
  href,
  children,
}: {
  icon?: string;
  text: string;
  selected?: boolean;
  onClick?: () => void;
  href?: string;
  children?: ReactNode;
}) {
  const inner = (
    <>
      {icon && <ShellIcon name={icon} />}
      {children}
      <span>{text}</span>
      {selected && <Check size={15} />}
    </>
  );
  return href ? (
    <Link role="menuitem" prefetch={false} href={href} onClick={onClick}>
      {inner}
    </Link>
  ) : (
    <button role="menuitem" onClick={onClick}>
      {inner}
    </button>
  );
}

export function WorkspaceShell({
  agent,
  agents,
  onQuickChat,
  onAskQuestion,
  onStartOver,
  onAgentSettings,
  conversationTitle,
  pageHeader,
  pageTitle,
  children,
}: Props) {
  const [prefs, update] = useShellPrefs();
  const [menu, setMenu] = useState<Menu | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [dragWidth, setDragWidth] = useState<number>();
  const router = useRouter();
  const dragging = useRef<{ start: number; width: number } | null>(null);
  const isPopover =
    menu &&
    [
      "workspace",
      "account",
      "profile",
      "more",
      "quick",
      "share",
      "mobile-actions",
    ].includes(menu.kind);
  const currentUser = staff.find((s) => s.name === prefs.user) ?? staff[0];
  const show: Show = (kind, event) => {
    if (
      kind !== "workspace" &&
      kind !== "more" &&
      kind !== "profile" &&
      kind !== "account"
    )
      setDrawer(false);
    const anchor = event?.currentTarget.getBoundingClientRect();
    setMenu((current) => (current?.kind === kind ? null : { kind, anchor }));
  };
  const close = () => setMenu(null);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setDrawer(false);
        setMenu((current) =>
          current?.kind === "search" ? null : { kind: "search" },
        );
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        router.push("/");
      }
      if (e.key === "Escape" && !e.defaultPrevented) {
        if (menu) setMenu(null);
        else setDrawer(false);
      }
    }
    function openHelp() {
      setDrawer(false);
      setMenu({ kind: "help" });
    }
    window.addEventListener("keydown", keys);
    window.addEventListener("accordee:help", openHelp);
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("accordee:help", openHelp);
    };
  }, [menu, router]);
  useEffect(() => {
    if (dragWidth === undefined) return;
    const pointerMove = (e: PointerEvent) => {
      if (dragging.current)
        setDragWidth(
          Math.min(
            488,
            Math.max(
              140,
              dragging.current.width + e.clientX - dragging.current.start,
            ),
          ),
        );
    };
    const pointerUp = (e: PointerEvent) => {
      if (!dragging.current) return;
      const width = dragging.current.width + e.clientX - dragging.current.start;
      dragging.current = null;
      setDragWidth(undefined);
      update({
        width: Math.min(488, Math.max(140, width)),
        collapsed: width < 124,
      });
    };
    window.addEventListener("pointermove", pointerMove);
    window.addEventListener("pointerup", pointerUp);
    return () => {
      window.removeEventListener("pointermove", pointerMove);
      window.removeEventListener("pointerup", pointerUp);
    };
  }, [dragWidth, update]);
  function startResize(start: number) {
    const width = prefs.collapsed ? 64 : prefs.width;
    dragging.current = { start, width };
    setDragWidth(width);
  }
  function activateQuick(id?: string) {
    close();
    onQuickChat(id);
  }
  function menuStyle() {
    if (!menu?.anchor) return {};
    const { left, right, bottom, top } = menu.anchor;
    const width =
      menu.kind === "share"
        ? 320
        : menu.kind === "quick" || menu.kind === "account"
          ? 256
          : 224;
    const alignEnd = ["quick", "share", "mobile-actions", "account"].includes(
      menu.kind,
    );
    const above = ["account", "profile", "more"].includes(menu.kind);
    return {
      width,
      left: Math.max(
        8,
        Math.min(innerWidth - width - 8, alignEnd ? right - width : left),
      ),
      ...(above
        ? { bottom: innerHeight - top + 6, maxHeight: Math.max(top - 14, 110) }
        : {
            top: bottom + 6,
            maxHeight: Math.max(innerHeight - bottom - 14, 140),
          }),
    };
  }
  let options: ReactNode;
  if (menu?.kind === "workspace")
    options = (
      <>
        <small>Switch workspace</small>
        {prefs.workspaces.map((name) => (
          <MenuRow
            key={name}
            text={name}
            selected={name === prefs.workspace}
            onClick={() => {
              update({ workspace: name });
              close();
            }}
          >
            <Avatar square file={workspaceLogo(prefs, name)} />
          </MenuRow>
        ))}
        <hr />
        <MenuRow
          text="New Workspace"
          icon="open-menu"
          onClick={() => show("new-workspace")}
        />
        <MenuRow
          text="Workspace settings"
          icon="settings"
          href="/settings/general"
          onClick={close}
        />
        <MenuRow
          text="Sign Out"
          icon="account-options"
          onClick={() => show("account")}
        />
      </>
    );
  if (menu?.kind === "more")
    options = (
      <>
        <small>More</small>
        <MenuRow
          text="Edit Sidebar"
          href="/settings/sidebar"
          icon="collapse-sidebar"
          onClick={close}
        />
        <MenuRow text="Get Help" icon="help" onClick={() => show("help")} />
        <MenuRow
          text="Invite Users"
          icon="customers"
          onClick={() => show("invite")}
        />
      </>
    );
  if (menu?.kind === "quick")
    options = (
      <>
        <small>Quick chat with</small>
        {agents.map((a) => (
          <button
            role="menuitem"
            key={a.id}
            onClick={() => activateQuick(a.id)}
          >
            <AgentMark agent={a} size={22} />
            <span className="ac-menu-two">
              <strong>{a.name}</strong>
              <em>{agentRoles[a.id] || a.role || "CRM assistant"}</em>
            </span>
          </button>
        ))}
        <hr />
        <MenuRow
          href="/settings/ai-agents"
          text="Manage agents"
          icon="settings"
          onClick={close}
        />
      </>
    );
  if (menu?.kind === "profile")
    options = (
      <>
        <small>
          Signed in as <span>Admin</span>
        </small>
        <div className="ac-menu-user">
          <Avatar file={currentUser.avatar} />
          <div>
            {prefs.user}
            <em>
              {prefs.user === "Jane Moore"
                ? "jane@locally.inc"
                : prefs.workspace}
            </em>
          </div>
        </div>
        {["Online", "Away", "Do not disturb"].map((s) => (
          <MenuRow
            key={s}
            text={s}
            selected={prefs.status === s}
            onClick={() => {
              update({ status: s });
              close();
            }}
          >
            <i className="ac-status-dot" data-status={s} />
          </MenuRow>
        ))}
        <hr />
        <MenuRow
          text="Profile"
          href="/settings/profile"
          icon="customers"
          onClick={close}
        />
        <MenuRow
          text="Notifications"
          href="/settings/notifications"
          icon="inbox"
          onClick={close}
        />
        <MenuRow
          text="Settings"
          href="/settings/general"
          icon="settings"
          onClick={close}
        />
        <hr />
        <MenuRow
          text="Keyboard shortcuts"
          icon="search"
          onClick={() => show("search")}
        />
        <MenuRow
          text="Help & support"
          icon="help"
          onClick={() => show("help")}
        />
        <MenuRow
          text="Dark mode"
          icon="themes"
          selected={prefs.theme.appearance === "Dark"}
          onClick={() =>
            update({
              theme: {
                ...prefs.theme,
                appearance:
                  prefs.theme.appearance === "Dark" ? "Light" : "Dark",
              },
            })
          }
        />
        <hr />
        <MenuRow
          text="Switch account"
          icon="customers"
          onClick={() => setMenu({ kind: "account", anchor: menu.anchor })}
        />
        <MenuRow
          text="Sign out"
          icon="account-options"
          onClick={() => setMenu({ kind: "account", anchor: menu.anchor })}
        />
      </>
    );
  if (menu?.kind === "account")
    options = (
      <>
        <small>Switch account</small>
        {[
          ["Jane Moore", "jane@locally.inc", "a03", "Locally inc."],
          [
            "Jane Moore",
            "Acme Studio · jane@acme-studio.com",
            "a01",
            "Acme Studio",
          ],
          ["Jane Moore", "Personal · jane.moore@gmail.com", "a17", "Personal"],
          [
            "Veronica Han",
            "Locally inc. · veronica@locally.io",
            "a08",
            "Locally inc.",
          ],
          ["John Harry", "Northwind · john@northwind.co", "a12", "Northwind"],
        ].map(([name, detail, avatar, space]) => (
          <button
            role="menuitem"
            key={detail}
            onClick={() => {
              update({ user: name, workspace: space });
              close();
            }}
          >
            <Avatar file={avatar} />
            <span className="ac-menu-two">
              <strong>{name}</strong>
              <em>{detail}</em>
            </span>
            {prefs.user === name && prefs.workspace === space && (
              <Check size={14} />
            )}
          </button>
        ))}
        <hr />
        <MenuRow
          text="Add New Account"
          icon="customers"
          onClick={() => show("new-workspace")}
        />
        <MenuRow
          text="Log Out"
          icon="account-options"
          onClick={() => {
            update({ user: "Jane Moore", workspace: "Locally inc." });
            close();
          }}
        />
      </>
    );
  if (menu?.kind === "mobile-actions")
    options = (
      <>
        {!pageHeader && (
          <>
            <MenuRow
              text="Start from scratch"
              icon="memory"
              onClick={() => {
                close();
                onStartOver?.();
              }}
            />
            <MenuRow
              text="Agent settings"
              icon="settings"
              onClick={() => {
                close();
                onAgentSettings?.();
              }}
            />
            <hr />
          </>
        )}
        <MenuRow text="Memory" icon="memory" href="/memory" onClick={close} />
        <MenuRow
          text="Share"
          icon="share"
          onClick={() => setMenu({ kind: "share", anchor: menu.anchor })}
        />
        <MenuRow text="Help" icon="help" onClick={() => show("help")} />
      </>
    );
  if (menu?.kind === "share")
    options = <ShellShare title={conversationTitle || `Ask ${agent.name}`} />;
  const barProps = { prefs, update, show, activeMenu: menu?.kind };
  return (
    <div
      className="ac-workspace"
      data-reduce-motion={prefs.reduceMotion || undefined}
      data-appearance={prefs.theme.appearance}
      data-theme-color={prefs.theme.color}
      data-density={prefs.theme.density}
      data-layout={prefs.theme.layout}
      data-font={prefs.theme.font}
      style={
        {
          "--ac-side-width": `${dragWidth ?? (prefs.collapsed ? 64 : prefs.width)}px`,
        } as CSSProperties
      }
    >
      <div className="ac-workspace-frame">
        <SideBar
          {...barProps}
          dismiss={() => setDrawer(false)}
          onResize={startResize}
        />
        <main className="ac-workspace-main">
          <ChromeHeader
            {...{
              agent,
              conversationTitle,
              onQuickChat,
              onStartOver,
              show,
              pageHeader,
              pageTitle,
            }}
            openDrawer={() => setDrawer(true)}
          />
          {children}
          {menu?.kind === "help" && <ShellHelp onClose={close} />}
        </main>
      </div>
      {drawer && (
        <div className="ac-mobile-nav-layer">
          <button
            className="ac-shell-underlay"
            aria-label="Close navigation"
            onClick={() => setDrawer(false)}
          />
          <SideBar {...barProps} drawer dismiss={() => setDrawer(false)} />
        </div>
      )}
      {isPopover && (
        <div className="ac-shell-pop-layer">
          <button
            className="ac-shell-underlay"
            aria-label="Dismiss menu"
            onClick={close}
          />
          <div
            role={menu.kind === "share" ? "dialog" : "menu"}
            className="ac-shell-popover"
            data-menu={menu.kind}
            style={menuStyle()}
          >
            {options}
          </div>
        </div>
      )}
      {menu?.kind === "search" && (
        <ShellSearch
          onClose={close}
          onAsk={(text) => {
            close();
            if (onAskQuestion) onAskQuestion(text);
            else onQuickChat();
          }}
        />
      )}
      {menu?.kind === "themes" && (
        <ShellThemes
          theme={prefs.theme}
          onChange={(theme) => update({ theme })}
          onClose={close}
        />
      )}
      {menu?.kind === "new-workspace" && (
        <WorkspaceSetup
          onClose={close}
          onCreate={(name, logo, profile) => {
            update({
              workspace: name,
              logos: { ...prefs.logos, [name]: logo },
              profiles: { ...prefs.profiles, [name]: profile },
              workspaces: [...new Set([...prefs.workspaces, name])],
            });
            close();
          }}
        />
      )}
      {menu?.kind === "invite" && (
        <ShellInvite workspace={prefs.workspace} onClose={close} />
      )}
    </div>
  );
}
