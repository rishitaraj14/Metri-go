import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bot,
  Compass,
  Info,
  LayoutDashboard,
  Pin,
  Trash2,
  X,
} from 'lucide-react';
import { useTransit } from '../context/TransitContext';
import { formatCurrency, formatRelativeTime } from '../services/api';

export function Sidebar({ mobileOpen, onCloseMobile }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { workspace, health, journeys, activeJourney, selectJourneyToView, togglePin, deleteJourney } =
    useTransit();

  const getCleanName = (query) => (query || '').split(',')[0].trim();

  const sidebarContent = (
    <div
      style={{
        width: '280px',
        height: '100vh',
        background: 'rgba(15, 15, 25, 0.82)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderRight: '1px solid rgba(255, 255, 255, 0.05)',
        display: 'flex',
        flexDirection: 'column',
        padding: '24px 14px 16px 14px',
        position: 'relative',
        flexShrink: 0,
        zIndex: 100,
      }}
    >
      {/* Brand Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '25px',
          paddingLeft: '6px',
        }}
      >
        <Link
          to="/"
          onClick={onCloseMobile}
          style={{ display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}
        >
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #ff2d55, #bf5af2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '20px',
              boxShadow: '0 4px 12px rgba(255, 45, 85, 0.3)',
            }}
          >
            🛺
          </div>
          <div>
            <span
              style={{
                fontSize: '18px',
                fontWeight: '800',
                letterSpacing: '-0.02em',
                background: 'linear-gradient(135deg, #ff2d55, #bf5af2)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              MetriGo
            </span>
            <div
              style={{
                fontSize: '9px',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                color: 'rgba(255,255,255,0.4)',
                marginTop: '-2px',
              }}
            >
              AI Transit Hub
            </div>
          </div>
        </Link>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden"
          style={{
            background: 'none',
            border: 'none',
            color: 'rgba(255,255,255,0.6)',
            cursor: 'pointer',
            padding: '4px',
          }}
          aria-label="Close sidebar"
        >
          <X size={18} />
        </button>
      </div>

      {/* Vertical Navigation Links */}
      <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '20px' }}>
        <Link
          to="/"
          onClick={onCloseMobile}
          className={`sidebar-link ${location.pathname === '/' ? 'active' : ''}`}
        >
          <LayoutDashboard size={16} /> Dashboard
        </Link>

        <Link
          to="/plan"
          onClick={onCloseMobile}
          className={`sidebar-link ${location.pathname === '/plan' ? 'active' : ''}`}
        >
          <Compass size={16} /> Plan Journey
        </Link>

        <Link
          to="/results"
          onClick={onCloseMobile}
          className={`sidebar-link ${location.pathname === '/results' ? 'active' : ''}`}
        >
          <BarChart3 size={16} /> Fares &amp; Map
        </Link>

        <Link
          to="/chat"
          onClick={onCloseMobile}
          className={`sidebar-link ${location.pathname === '/chat' ? 'active' : ''}`}
        >
          <Bot size={16} /> AI Assistant
        </Link>

        <Link
          to="/about"
          onClick={onCloseMobile}
          className={`sidebar-link ${location.pathname === '/about' ? 'active' : ''}`}
        >
          <Info size={16} /> About Stack
        </Link>
      </nav>

      {/* Journey Inbox Header */}
      <div
        style={{
          padding: '10px 6px',
          borderTop: '1px solid rgba(255, 255, 255, 0.05)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          marginTop: '5px',
        }}
      >
        <span
          style={{
            fontSize: '11px',
            fontWeight: '700',
            letterSpacing: '0.05em',
            color: 'rgba(255,255,255,0.45)',
            textTransform: 'uppercase',
          }}
        >
          Journey Inbox
        </span>
        <span
          style={{
            fontSize: '10px',
            background: 'rgba(191, 90, 242, 0.15)',
            color: '#bf5af2',
            padding: '1px 6px',
            borderRadius: '10px',
            marginLeft: 'auto',
            fontWeight: 'bold',
          }}
        >
          {journeys.length}
        </span>
      </div>

      {/* Scrollable list of Saved Commutes */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          padding: '2px 4px',
          marginBottom: '15px',
        }}
      >
        {journeys.length === 0 ? (
          <div
            style={{
              padding: '20px 10px',
              textAlign: 'center',
              color: 'rgba(255,255,255,0.3)',
              fontSize: '11.5px',
            }}
          >
            📬 Inbox empty. Calculate a route to save commutes!
          </div>
        ) : (
          journeys.map((item) => {
            const isActive = activeJourney?.id === item.id;
            return (
              <div
                key={item.id}
                onClick={() => {
                  selectJourneyToView(item);
                  onCloseMobile?.();
                  navigate('/results');
                }}
                style={{
                  padding: '10px 12px',
                  cursor: 'pointer',
                  borderRadius: '8px',
                  border: isActive
                    ? '1px solid rgba(191, 90, 242, 0.35)'
                    : '1px solid rgba(255,255,255,0.03)',
                  backgroundColor: isActive ? 'rgba(191, 90, 242, 0.1)' : 'rgba(255,255,255,0.01)',
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  transition: 'all 0.2s',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '9.5px',
                    color: 'rgba(255,255,255,0.4)',
                  }}
                >
                  <span style={{ fontWeight: '600', color: '#bf5af2' }}>{item.city}</span>
                  <span>{formatRelativeTime(item.createdAt)}</span>
                </div>
                <div
                  style={{
                    fontSize: '11.5px',
                    fontWeight: '500',
                    color: '#f3f4f6',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    paddingRight: '34px',
                  }}
                >
                  {getCleanName(item.originName)} ➔ {getCleanName(item.destName)}
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '9.5px',
                    color: 'rgba(255,255,255,0.4)',
                  }}
                >
                  <span>{item.distanceKm} km</span>
                  <span style={{ color: 'rgba(255,255,255,0.6)', fontWeight: '600' }}>
                    {formatCurrency(item.fares.auto.streetMin, item.currencySymbol, item.currencyCode)}-
                    {formatCurrency(item.fares.auto.streetMax, item.currencySymbol, item.currencyCode)}
                  </span>
                </div>

                <div
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '22px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <button
                    type="button"
                    onClick={(e) => togglePin(item, e)}
                    title={item.isPinned ? 'Unpin route' : 'Pin route'}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: item.isPinned ? 'var(--accent-yellow)' : 'rgba(255,255,255,0.28)',
                      cursor: 'pointer',
                      padding: '2px',
                    }}
                  >
                    <Pin size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => deleteJourney(item.id, e)}
                    title="Delete route"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'rgba(255,255,255,0.3)',
                      cursor: 'pointer',
                      padding: '2px',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = '#ff453a')}
                    onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.3)')}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Workspace Status Footer */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '12px 6px 0 6px',
          borderTop: '1px solid rgba(255, 255, 255, 0.05)',
          marginTop: 'auto',
        }}
      >
        <div
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #bf5af2, #ff2d55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: '700',
            fontSize: '13px',
            color: '#fff',
            flexShrink: 0,
          }}
        >
          {(workspace?.name?.[0] || 'M').toUpperCase()}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <span
            style={{
              fontSize: '13px',
              fontWeight: '600',
              color: '#f3f4f6',
              lineHeight: '1.2',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {workspace?.name || 'MetriGo Workspace'}
          </span>
          <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.35)' }}>
            {health?.status === 'ok' ? 'Active Session · Live Maps' : 'Active Session'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
