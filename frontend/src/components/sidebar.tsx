import { NavLink } from "react-router-dom";

export default function Sidebar() {
    
    const linkStyle = ({ isActive }: { isActive: boolean }) => `block rounded-lg px-3 py-3 text-sm ${ isActive ? "bg-bg-elevated text-text-primary" : "text-text-secondary hover:bg-bg-elevated hover:text-text-primary" }`;

  return (
    <aside className="flex flex-col w-60 min-h-screen shrink-0 bg-bg-elevated border-r border-border-subtle p-5">

      <nav className="flex-1 space-y-2">
        <NavLink to="/dashboard" className={linkStyle}>
          🏠 Feed
        </NavLink>

        <NavLink to="/explore" className={linkStyle}>
          🌍 Explore
        </NavLink>

        <NavLink to="/connections" className={linkStyle}>
          👥 Connections
        </NavLink>

        <NavLink to="/messages" className={linkStyle}>
          💬 Messages
        </NavLink>

        <NavLink to="/notifications" className={linkStyle}>
          🔔 Notifications
        </NavLink>

        <NavLink to="/settings" className={linkStyle}>
          ⚙️ Settings
        </NavLink>
      </nav>

    </aside>
  );
}