import { Bell } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function Topbar({ title }) {
  const navigate = useNavigate();

  return (
    <header className="topbar">
      <div>
        <p className="breadcrumb">Workspace / {title}</p>
        <h1>{title}</h1>
      </div>

      <div className="topbar-actions">
        <button
          className="icon-button"
          aria-label="View alerts"
          onClick={() => navigate("/alerts")}
        >
          <Bell size={19} />
        </button>
      </div>
    </header>
  );
}
