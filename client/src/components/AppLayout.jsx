import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function AppLayout({ title, children }) {
  return (
    <div className="app-layout">
      <Sidebar />

      <main className="dashboard-main">
        <Topbar title={title} />
        {children}
      </main>
    </div>
  );
}
