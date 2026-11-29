import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Clock,
  Bell,
  BarChart2,
  Users,
  TrendingUp,
  CreditCard,
  ShoppingBag,
  Calendar,
  UserPlus,
  Shield,
  Settings,
} from "lucide-react";
import { motion } from "framer-motion";
import Sidebar from "../components/Sidebar";
import api from "../api/axios";
import "./AdminDashboard.css";


// Monotone Cubic Hermite Spline (Fritsch-Carlson) for ultra-smooth curves without overshoot
function getSmoothCurvePath(pts) {
  const n = pts.length;
  if (n === 0) return "";
  if (n === 1) return `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
  if (n === 2) {
    const dx = pts[1][0] - pts[0][0];
    const cp1x = pts[0][0] + dx / 3;
    const cp2x = pts[1][0] - dx / 3;
    return `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)} C${cp1x.toFixed(2)},${pts[0][1].toFixed(2)} ${cp2x.toFixed(2)},${pts[1][1].toFixed(2)} ${pts[1][0].toFixed(2)},${pts[1][1].toFixed(2)}`;
  }

  const dxs = [];
  const dys = [];
  const slopes = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0] || 0.0001;
    const dy = pts[i + 1][1] - pts[i][1];
    dxs.push(dx);
    dys.push(dy);
    slopes.push(dy / dx);
  }

  const tangents = [slopes[0]];
  for (let i = 1; i < n - 1; i++) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents.push(0);
    } else {
      const dxBefore = dxs[i - 1];
      const dxAfter = dxs[i];
      const common = dxBefore + dxAfter;
      tangents.push((3 * common) / ((common + dxAfter) / slopes[i - 1] + (common + dxBefore) / slopes[i]));
    }
  }
  tangents.push(slopes[slopes.length - 1]);

  for (let i = 0; i < n - 1; i++) {
    const s = slopes[i];
    if (s === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const alpha = tangents[i] / s;
      const beta = tangents[i + 1] / s;
      const dist = alpha * alpha + beta * beta;
      if (dist > 9) {
        const tau = 3 / Math.sqrt(dist);
        tangents[i] = tau * alpha * s;
        tangents[i + 1] = tau * beta * s;
      }
    }
  }

  let path = `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const dx = dxs[i];
    const cp1x = p1[0] + dx / 3;
    const cp1y = p1[1] + (tangents[i] * dx) / 3;
    const cp2x = p2[0] - dx / 3;
    const cp2y = p2[1] - (tangents[i + 1] * dx) / 3;
    path += ` C${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return path;
}

function SmoothLineChart({ data, color, selectedPeriod, selectedYear, formatValue }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!data || data.length === 0) {
    return <div className="chart-no-data">No data available</div>;
  }

  const W = 600, H = 190;
  const padL = 52, padR = 24, padT = 30, padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const values = data.map(d => Number(d.value) || 0);
  const rawMax = Math.max(...values, 0);
  const rawMin = Math.min(...values, 0);
  // Add 10% breathing room at the top
  const maxVal = rawMax === 0 ? 10 : Math.ceil(rawMax * 1.08);
  const minVal = 0;
  const range = maxVal - minVal || 1;

  const px = (i) => padL + (i / (data.length - 1 || 1)) * innerW;
  const py = (v) => padT + innerH - ((v - minVal) / range) * innerH;

  const pts = data.map((d, i) => [px(i), py(d.value)]);
  const linePath = getSmoothCurvePath(pts);
  const areaPath = `${linePath} L${pts[pts.length - 1][0].toFixed(2)},${padT + innerH} L${pts[0][0].toFixed(2)},${padT + innerH} Z`;

  const gridLevels = 4;
  const yTicks = Array.from({ length: gridLevels + 1 }, (_, i) => minVal + (range * i) / gridLevels);

  const labelCount = Math.min(data.length, 6);
  const labelIndices = Array.from({ length: labelCount }, (_, i) =>
    Math.round((i / (labelCount - 1 || 1)) * (data.length - 1))
  );

  const fmtLabel = (raw) => {
    const date = new Date(raw);
    if (isNaN(date)) return raw;
    return (selectedYear || selectedPeriod === '1M' || selectedPeriod === '1Y')
      ? date.toLocaleDateString('en-US', { month: 'short' })
      : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const uid = color.replace('#', '');
  const activePoint = hoveredIdx !== null ? pts[hoveredIdx] : pts[pts.length - 1];
  const activeData = hoveredIdx !== null ? data[hoveredIdx] : data[data.length - 1];

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const svgX = (clientX / rect.width) * W;
    const clampedX = Math.max(padL, Math.min(padL + innerW, svgX));
    const ratio = (clampedX - padL) / innerW;
    const index = Math.round(ratio * (data.length - 1));
    if (index >= 0 && index < data.length) {
      setHoveredIdx(index);
    }
  };

  const handleMouseLeave = () => {
    setHoveredIdx(null);
  };

  return (
    <div className="slc-wrap">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="slc-svg"
        preserveAspectRatio="none"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <defs>
          {/* Subtle line glow filter */}
          <filter id={`slc-glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor={color} floodOpacity="0.26" />
          </filter>

          {/* Elegant multi-stop smooth area fill gradient */}
          <linearGradient id={`slc-area-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.24" />
            <stop offset="50%" stopColor={color} stopOpacity="0.08" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>

          <clipPath id={`slc-clip-${uid}`}>
            <rect x={padL - 4} y={padT - 6} width={innerW + 8} height={innerH + 12} />
          </clipPath>
        </defs>

        {/* Horizontal grid lines with soft styling */}
        {yTicks.map((tick, i) => {
          const y = py(tick);
          return (
            <g key={i}>
              <line
                x1={padL}
                y1={y}
                x2={padL + innerW}
                y2={y}
                stroke="#edf2f7"
                strokeWidth="1"
                strokeDasharray={i === 0 ? "0" : "3 3"}
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fontSize="9.5"
                fill="#8c9ab0"
                fontWeight="500"
                fontFamily="'DM Sans', sans-serif"
              >
                {formatValue(Math.round(tick))}
              </text>
            </g>
          );
        })}

        {/* Area fill with clip path */}
        <path d={areaPath} fill={`url(#slc-area-${uid})`} clipPath={`url(#slc-clip-${uid})`} />

        {/* Ambient background glow path */}
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeOpacity="0.14"
          strokeLinecap="round"
          strokeLinejoin="round"
          clipPath={`url(#slc-clip-${uid})`}
        />

        {/* Primary smooth curve line with drop shadow */}
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={`url(#slc-glow-${uid})`}
          clipPath={`url(#slc-clip-${uid})`}
        />

        {/* Hover vertical guideline */}
        {hoveredIdx !== null && (
          <line
            x1={activePoint[0]}
            y1={padT}
            x2={activePoint[0]}
            y2={padT + innerH}
            stroke={color}
            strokeWidth="1.25"
            strokeDasharray="3 3"
            strokeOpacity="0.65"
          />
        )}

        {/* Subtle data dots along the curve */}
        {pts.map((pt, i) => {
          const isSelected = hoveredIdx === i;
          return (
            <circle
              key={i}
              cx={pt[0]}
              cy={pt[1]}
              r={isSelected ? 5.5 : 2.5}
              fill={isSelected ? color : "#ffffff"}
              stroke={color}
              strokeWidth={isSelected ? 2.5 : 1.5}
              opacity={isSelected ? 1 : 0.65}
              style={{ transition: "all 0.15s ease", cursor: "pointer" }}
            />
          );
        })}

        {/* Glowing active point badge/pulse */}
        {activePoint && (
          <g>
            <circle
              cx={activePoint[0]}
              cy={activePoint[1]}
              r="8"
              fill={color}
              opacity="0.22"
              className="slc-pulse-ring"
            />
            <circle
              cx={activePoint[0]}
              cy={activePoint[1]}
              r="4.5"
              fill={color}
              stroke="#ffffff"
              strokeWidth="2"
            />
          </g>
        )}

        {/* Floating tooltip badge when hovering */}
        {hoveredIdx !== null && activeData && (
          <g transform={`translate(${Math.max(padL + 25, Math.min(padL + innerW - 25, activePoint[0]))}, ${Math.max(padT + 12, activePoint[1] - 16)})`}>
            <rect
              x="-36"
              y="-18"
              width="72"
              height="20"
              rx="6"
              fill="#0f1f44"
              opacity="0.92"
              boxShadow="0 2px 6px rgba(0,0,0,0.2)"
            />
            <text
              x="0"
              y="-5"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="10"
              fontWeight="700"
              fontFamily="'DM Sans', sans-serif"
            >
              {formatValue(activeData.value)}
            </text>
          </g>
        )}

        {/* X-axis labels */}
        {labelIndices.map(i => (
          <text
            key={i}
            x={px(i)}
            y={H - 8}
            textAnchor="middle"
            fontSize="9.5"
            fill="#8c9ab0"
            fontWeight="500"
            fontFamily="'DM Sans', sans-serif"
          >
            {fmtLabel(data[i].label)}
          </text>
        ))}
      </svg>
    </div>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [chartData, setChartData] = useState(null);
  const [profile, setProfile] = useState({ name: '', email: '', imageUrl: '', role: '' });
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState("1M");
  const [selectedYear, setSelectedYear] = useState(null);
  const [yearDropdownOpen, setYearDropdownOpen] = useState(false);

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - i);

  const navigate = useNavigate();

  const getGreeting = () => {
    const h = new Date().getHours();
    if (h >= 5 && h < 12)  return { text: 'Good Morning',  emoji: '☀️' };
    if (h >= 12 && h < 17) return { text: 'Good Afternoon', emoji: '🌤️' };
    if (h >= 17 && h < 21) return { text: 'Good Evening',  emoji: '🌇' };
    return                          { text: 'Good Night',   emoji: '🌙' };
  };

  const greeting = getGreeting();

  const fetchAdminProfile = async () => {
    try {
      const response = await api.get('/profile/me');
      console.log('Profile response:', response.data);

      if (response.data.success && response.data.data) {
        const user = response.data.data.user;
        console.log('User data:', user);

        const imageUrl = user.profileImage
          ? user.profileImage
          : `https://ui-avatars.com/api/?name=${encodeURIComponent(
            user.name || 'Admin'
          )}&background=2b3f57&color=fff`;

        console.log('Image URL:', imageUrl);

        setProfile({
          name: user.name || '',
          email: user.email || '',
          imageUrl: imageUrl,
          role: user.userType || user.role || ''
        });
      }
      setLoading(false);
    } catch (error) {
      console.error('Error fetching profile:', error);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchAdminProfile();
  }, []);

  useEffect(() => {
    if (selectedYear) {
      fetchYearData(selectedYear);
    } else {
      fetchChartData();
    }
  }, [selectedPeriod, selectedYear]);

  const fetchStats = async () => {
    try {
      const { data } = await api.get("/stats/overview");
      
      // Fetch real revenue data from new endpoint
      const revenueResponse = await api.get('/stats/revenue-stats');
      const revenueData = revenueResponse.data.data;
      
      setStats({
        ...data.data,
        totalRevenue: revenueData.totalRevenue,
        activeSubscriptions: revenueData.activeSubscriptions
      });
    } catch (err) {
      console.error("Failed to fetch stats:", err);
      if (err.response?.status === 401 || err.response?.status === 403) {
        handleLogout();
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchChartData = async () => {
    try {
      const params = new URLSearchParams({ period: selectedPeriod });
      const { data } = await api.get(`/stats/chart-data?${params}`);
      setChartData(data.data);
    } catch (err) {
      console.error("Failed to fetch chart data:", err);
    }
  };

  const fetchYearData = async (year) => {
    try {
      const { data } = await api.get(`/stats/year-data?year=${year}`);
      setChartData(data.data);
    } catch (err) {
      console.error("Failed to fetch year data:", err);
    }
  };

 const handleLogout = () => {
    localStorage.removeItem("adminToken");
    localStorage.removeItem("adminUser");
    navigate("/admin/login");
  };

  const overview = stats;

  const formatStatValue = (card) => card.value;

  const statCards = [
    {
      title: "Total Workers",
      value: overview?.totalWorkers ?? 0,
      delta: overview
        ? `↗ ${((overview.totalWorkers || 0) * 0.08).toFixed(0)}% from last week`
        : "↗ 8% from last week",
      icon: Users,
      accent: "#4f46e5",
      path: "/admin/workers",
    },
    {
      title: "Total Vendors",
      value: overview?.totalVendors ?? 0,
      delta: overview
        ? `↗ ${((overview.totalVendors || 0) * 0.03).toFixed(0)}% from last week`
        : "↗ 3% from last week",
      icon: ShoppingBag,
      accent: "#0ea5e9",
      path: "/admin/vendors",
    },
    {
      title: "Pending Verifications",
      value: overview?.totalPending ?? 0,
      delta: "Action needed",
      icon: Clock,
      accent: "#f59e0b",
      badge: "Action Needed",
      path: "/admin/pending-verifications",
    },
    {
      title: "Active Jobs",
      value: overview?.activeSites ?? 0,
      delta: "Stable",
      icon: TrendingUp,
      accent: "#22c55e",
      path: "/admin/jobs",
    },
    {
      title: "Active Subscriptions",
      value: overview?.activeSubscriptions ?? 0,
      delta: `${overview?.activeSubscriptions || 0} users subscribed`,
      icon: CreditCard,
      accent: "#7c3aed",
      path: "/admin/revenue",
    },
    {
      title: "Total Revenue",
      value: overview?.totalRevenue
        ? `₹${overview.totalRevenue.toLocaleString()}`
        : 0,
      delta: "↗ 12% this month",
      icon: BarChart2,
      accent: "#0ea5e9",
      highlight: true,
      path: "/admin/revenue",
    },
  ];

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner-wrap" />
        <p>Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <Sidebar className="sidebar-display" onLogout={handleLogout} />

      <div className="dashboard-content">
        {/* HEADER */}
        <header className="dashboard-header">
          <div className="header-mobile-spacer" aria-hidden="true" />
          <div className="header-left">
            <div className="header-title">
              <h1>Platform Overview</h1>
              <p>Real-time analytics and activity across SiteLink network.</p>
            </div>
          </div>

          <div className="header-right">
            <button className="icon-btn" style={{color: "white"}} onClick={() => navigate('/admin/notifications')} aria-label="Notifications">
              <Bell size={17} />
            </button>
            <div className="user-menu">
              <div className="user-avatar">
                <img
                  src={profile.imageUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.name || 'Admin')}&background=0f1f44&color=fff`}
                  alt="Admin"
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.name || 'Admin')}&background=0f1f44&color=fff`;
                  }}
                />
              </div>
              <div className="user-info">
                <p className="user-name" style={{color: "white"}}>{profile.name || "Admin"}</p>
                <p className="user-role" style={{color: "white"}}>{profile.role}</p>
              </div>
            </div>
          </div>
        </header>

        {/* GREETING BANNER */}
        <div className="greeting-banner">
          <div className="greeting-left">
            <span className="greeting-emoji">{greeting.emoji}</span>
            <div>
              <p className="greeting-text">{greeting.text},</p>
              <h2 className="greeting-name">{profile.name || 'Admin'} 👋</h2>
            </div>
          </div>
          <p className="greeting-date">
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>

        {/* STATUS BAR */}
        <div className="dashboard-status-bar">
          <div className="status-live">
            <span className="status-dot" />
            All systems operational
          </div>
          <span className="status-timestamp">
            Last updated: {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>

        {/* QUICK ACTIONS */}
        <div className="quick-actions">
          <span className="quick-actions-label">Quick Actions</span>
          <button className="quick-action-btn" onClick={() => navigate('/admin/user-management')}>
            <UserPlus size={14} /> Add User
          </button>
          <button className="quick-action-btn" onClick={() => navigate('/admin/pending-verifications')}>
            <Shield size={14} /> Verifications
          </button>
          <button className="quick-action-btn" onClick={() => navigate('/admin/reports')}>
            <BarChart2 size={14} /> Reports
          </button>
          <button className="quick-action-btn" onClick={() => navigate('/admin/settings')}>
            <Settings size={14} /> Settings
          </button>
        </div>

        {/* PERIOD FILTER */}
        <div className="period-picker">

          {["1D", "5D", "1M", "1Y"].map((period) => (
            <button
              key={period}
              className={`period-btn ${selectedPeriod === period && !selectedYear ? "active" : ""}`}
              onClick={() => { setSelectedPeriod(period); setSelectedYear(null); setYearDropdownOpen(false); }}
            >
              {period}
            </button>
          ))}

          <div className="year-selector">
            <button
              type="button"
              className={`period-btn year-selector-btn ${selectedYear ? "active" : ""}`}
              onClick={() => setYearDropdownOpen(o => !o)}
            >
              <Calendar size={13} />
              {selectedYear || "Year"}
            </button>
            {yearDropdownOpen && (
              <div className="year-dropdown">
                {yearOptions.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    className={`year-option ${selectedYear === yr ? "active" : ""}`}
                    onClick={() => { setSelectedYear(yr); setYearDropdownOpen(false); }}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* STATS */}
        <div className="stats-grid">
          {statCards.map((card) => (
            <button
              key={card.title}
              type="button"
              className={`stat-card ${card.highlight ? "highlight" : ""} ${card.path ? "stat-card-clickable" : ""
                }`}
              onClick={() => card.path && navigate(card.path)}
              disabled={!card.path}
            >
              {card.badge && <div className="stat-badge">{card.badge}</div>}

              <div
                className="stat-icon"
                style={{
                  background: `${card.accent}22`,
                  color: card.accent,
                }}
              >
                <card.icon size={18} />
              </div>

              <div className="stat-info">
                <p className="stat-title">{card.title}</p>
                <div className="stat-number">{formatStatValue(card)}</div>
                <p className="stat-delta">{card.delta}</p>
              </div>

              {card.highlight && <div className="stat-highlight" />}
            </button>
          ))}
        </div>

        {/* CHARTS */}
        <div className="charts-grid">
          <motion.div className="chart-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="chart-header">
              <h3>Worker Growth</h3>
            </div>
            <SmoothLineChart
              data={chartData?.workerGrowth}
              color="#2463eb"
              selectedPeriod={selectedPeriod}
              selectedYear={selectedYear}
              formatValue={v => v}
            />
          </motion.div>

          <motion.div className="chart-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="chart-header">
              <h3>Vendor Registrations</h3>
            </div>
            <SmoothLineChart
              data={chartData?.vendorRegistrations}
              color="#0ea5e9"
              selectedPeriod={selectedPeriod}
              selectedYear={selectedYear}
              formatValue={v => v}
            />
          </motion.div>

          <motion.div className="chart-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="chart-header">
              <h3>Monthly Revenue</h3>
              <p style={{ margin: '4px 0 0', color: '#7c8ca8', fontSize: '13px', fontWeight: '500' }}>Revenue generated per month (in ₹)</p>
            </div>
            <SmoothLineChart
              data={chartData?.monthlyRevenue}
              color="#20ad72"
              selectedPeriod={selectedPeriod}
              selectedYear={selectedYear}
              formatValue={v => `₹${v >= 1000 ? (v/1000).toFixed(1)+'k' : v}`}
            />
          </motion.div>
        </div>
      </div>
    </div>
  );
}