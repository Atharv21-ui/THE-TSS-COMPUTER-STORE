import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronUp, Edit3, RotateCcw, Shield, X } from 'lucide-react';
import { useAdminEdit } from '../context/AdminEditContext';
import './GlobalPressHoldEditor.css';

export const AdminDirectorBar: React.FC = () => {
  const { isAdmin, editModeEnabled, setEditModeEnabled, overrides, resetPageOverrides } =
    useAdminEdit();
  const [minimized, setMinimized] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  if (!isAdmin) return null;

  const pageOverrideCount = Object.values(overrides).filter(
    (item) => item.pathname === location.pathname
  ).length;

  if (minimized) {
    return (
      <button
        type="button"
        data-admin-editor-ui="true"
        className="tss-director-pill"
        onClick={() => setMinimized(false)}
      >
        <span className="tss-director-dot" />
        <span>DIRECTOR CMS</span>
        <ChevronUp size={14} />
      </button>
    );
  }

  return (
    <div data-admin-editor-ui="true" className="tss-director-bar">
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span className="tss-director-dot" />
        <span className="tss-director-label">DIRECTOR CMS ACTIVE</span>
        <span className="tss-director-hint">
          &bull; Press &amp; hold anything to edit text, photo, or product
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <button
          type="button"
          className={`tss-director-btn ${editModeEnabled ? 'active' : ''}`}
          onClick={() => setEditModeEnabled(!editModeEnabled)}
        >
          <Edit3 size={12} />
          {editModeEnabled ? 'HOLD-TO-EDIT: ON' : 'HOLD-TO-EDIT: OFF'}
        </button>

        {pageOverrideCount > 0 && (
          <button
            type="button"
            className="tss-director-btn"
            onClick={() => {
              resetPageOverrides(location.pathname);
              window.location.reload();
            }}
            title="Reset all live text/photo edits on this page"
          >
            <RotateCcw size={12} />
            RESET ({pageOverrideCount})
          </button>
        )}

        <button
          type="button"
          className="tss-director-btn"
          onClick={() => navigate('/admin')}
        >
          <Shield size={12} />
          ADMIN CONSOLE
        </button>

        <button
          type="button"
          className="tss-director-btn"
          onClick={() => setMinimized(true)}
          aria-label="Minimize Director Bar"
          style={{ padding: '5px 7px' }}
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
};

export default AdminDirectorBar;
