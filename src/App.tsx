import React, { useState, useEffect, useRef } from "react";
import { 
  Vote, 
  LayoutDashboard, 
  FileEdit, 
  Settings, 
  Activity, 
  Wifi, 
  WifiOff, 
  Bell, 
  AlertTriangle,
  Layers,
  Share2,
  Copy,
  Check,
  ExternalLink,
  Globe
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

import { ElectionData, PollingStation, Candidate } from "./types";
import DashboardView from "./components/DashboardView";
import DataEntryView from "./components/DataEntryView";
import CandidateSettingsView from "./components/CandidateSettingsView";

export default function App() {
  const [accessLevel] = useState<"dashboard" | "entry" | "settings">((() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const view = params.get("view");
      if (view === "settings") return "settings";
      if (view === "entry") return "entry";
    }
    return "dashboard";
  }));

  const [activeTab, setActiveTab] = useState<"dashboard" | "entry" | "settings">((() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const view = params.get("view");
      if (view === "settings") return "settings";
      if (view === "entry") return "entry";
    }
    return "dashboard";
  }));
  const [electionData, setElectionData] = useState<ElectionData | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<"connecting" | "online" | "offline">("connecting");
  const [isSaving, setIsSaving] = useState(false);
  const [notification, setNotification] = useState<{ message: string; type: "info" | "success" | "warn" } | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [copiedTab, setCopiedTab] = useState<string | null>(null);
  
  const eventSourceRef = useRef<EventSource | null>(null);

  // Quick notification helper
  const showNotification = (message: string, type: "info" | "success" | "warn" = "info") => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  // Sync state to URL view parameter
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("view") !== activeTab) {
        params.set("view", activeTab);
        const newUrl = `${window.location.pathname}?${params.toString()}`;
        window.history.pushState({ path: newUrl }, "", newUrl);
      }
    }
  }, [activeTab]);

  // Transform URL for sharing to make sure people on mobile/external can access
  const getShareableUrl = (tab: "dashboard" | "entry" | "settings") => {
    if (typeof window === "undefined") return "";
    const url = new URL(window.location.href);
    url.searchParams.set("view", tab);
    
    // Convert private dev domain (ais-dev-*) to public shared preview domain (ais-pre-*)
    // so that other people (e.g. on mobile/external network) can access it without 403 or security cookie blocks.
    if (url.hostname.startsWith("ais-dev-")) {
      url.hostname = url.hostname.replace("ais-dev-", "ais-pre-");
    }
    return url.toString();
  };

  // Copy link helper
  const handleCopyLink = (tab: "dashboard" | "entry" | "settings") => {
    const shareableUrl = getShareableUrl(tab);
    navigator.clipboard.writeText(shareableUrl);
    setCopiedTab(tab);
    showNotification(`📋 คัดลอกลิงก์หน้า ${tab === "dashboard" ? "แสดงผลสด" : tab === "entry" ? "บันทึกข้อมูล" : "ตั้งค่าโครงสร้าง"} เรียบร้อยแล้ว`, "success");
    setTimeout(() => setCopiedTab(null), 2000);
  };

  // Helper to open link in new tab
  const handleOpenLink = (tab: "dashboard" | "entry" | "settings") => {
    const shareableUrl = getShareableUrl(tab);
    window.open(shareableUrl, "_blank");
  };

  // Fetch initial data & set up real-time SSE sync with smart polling backup
  useEffect(() => {
    let active = true;
    let fallbackIntervalId: NodeJS.Timeout | null = null;
    let es: EventSource | null = null;

    // 1. Initial direct REST fetch
    const fetchInitialData = async () => {
      try {
        const res = await fetch("/api/election");
        if (res.ok && active) {
          const data = await res.json();
          setElectionData(data);
          setConnectionStatus("online");
        }
      } catch (err) {
        console.error("REST Fetch error", err);
        if (active) setConnectionStatus("offline");
      }
    };

    fetchInitialData();

    // Start fallback polling safely (avoiding duplicates)
    const startFallbackPolling = () => {
      if (fallbackIntervalId) return; // Already polling
      
      fallbackIntervalId = setInterval(async () => {
        try {
          const res = await fetch("/api/election");
          if (res.ok && active) {
            const data = await res.json();
            // Deep compare or check update to prevent unnecessary re-renders
            setElectionData(prev => {
              if (JSON.stringify(prev) !== JSON.stringify(data)) {
                return data;
              }
              return prev;
            });
            setConnectionStatus("online");
          }
        } catch (e) {
          if (active) setConnectionStatus("offline");
        }
      }, 6000);
    };

    // 2. Set up SSE connection
    const connectSSE = () => {
      if (!active) return;
      setConnectionStatus("connecting");
      
      try {
        es = new EventSource("/api/realtime");
        eventSourceRef.current = es;

        es.onopen = () => {
          if (!active) return;
          setConnectionStatus("online");
          showNotification("⚡ เชื่อมต่อระบบประสานข้อมูลแบบเรียลไทม์สำเร็จ", "success");
          
          // If SSE is successful, clear polling to reduce server load
          if (fallbackIntervalId) {
            clearInterval(fallbackIntervalId);
            fallbackIntervalId = null;
          }
        };

        es.onmessage = (event) => {
          if (!active) return;
          try {
            const payload = JSON.parse(event.data);
            if (payload.data) {
              setElectionData(payload.data);
              
              if (payload.type === "UPDATE") {
                showNotification("🔔 มีการอัปเดตคะแนนเลือกตั้งจากผู้ใช้งานรายอื่นในระบบสด!", "info");
              }
            }
          } catch (err) {
            console.error("SSE message parsing error", err);
          }
        };

        es.onerror = () => {
          if (!active) return;
          // When SSE disconnects temporarily, don't close permanently.
          // EventSource will natively try to reconnect in the background.
          // In the meantime, activate backup polling so updates continue.
          setConnectionStatus("connecting");
          startFallbackPolling();
        };
      } catch (err) {
        console.error("Failed to connect to SSE", err);
        startFallbackPolling();
      }
    };

    connectSSE();

    // Cleanup on unmount
    return () => {
      active = false;
      if (es) {
        es.close();
      }
      if (fallbackIntervalId) {
        clearInterval(fallbackIntervalId);
      }
    };
  }, []);

  // API Call: Save polling station details
  const handleUpdateStation = async (stationId: number, stationData: Partial<PollingStation>): Promise<boolean> => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/election/station", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stationId, data: stationData })
      });

      if (res.ok) {
        const result = await res.json();
        // Set local state immediately for instant feedback, though SSE will also broadcast it
        if (electionData) {
          const updatedStations = electionData.stations.map(s => {
            if (s.id === stationId) return result.data;
            return s;
          });
          setElectionData({ ...electionData, stations: updatedStations });
        }
        showNotification(`✅ บันทึกคะแนนหน่วยเลือกตั้งที่ ${stationId} สำเร็จและออนไลน์เรียบร้อย`, "success");
        setIsSaving(false);
        return true;
      } else {
        const err = await res.json();
        showNotification(`❌ บันทึกไม่สำเร็จ: ${err.error}`, "warn");
        setIsSaving(false);
        return false;
      }
    } catch (err) {
      console.error("Update station error", err);
      showNotification("❌ เชื่อมต่อเครือข่ายล้มเหลว กรุณาลองใหม่อีกครั้ง", "warn");
      setIsSaving(false);
      return false;
    }
  };

  // API Call: Save candidates details
  const handleUpdateCandidates = async (candidates: Candidate[]): Promise<boolean> => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/election/candidates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidates })
      });

      if (res.ok) {
        showNotification("📝 บันทึกรายชื่อและข้อมูลผู้สมัครใหม่เรียบร้อยแล้ว", "success");
        setIsSaving(false);
        return true;
      } else {
        showNotification("❌ บันทึกผู้สมัครล้มเหลว", "warn");
        setIsSaving(false);
        return false;
      }
    } catch (err) {
      console.error(err);
      showNotification("❌ เกิดข้อผิดพลาดทางเทคนิคในการแก้ไขข้อมูล", "warn");
      setIsSaving(false);
      return false;
    }
  };

  // API Call: Save election structure (districts and stations)
  const handleUpdateStructure = async (districts: any[], stations: any[]): Promise<boolean> => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/election/structure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ districts, stations })
      });

      if (res.ok) {
        showNotification("🧱 อัปเดตโครงสร้างเขตและหน่วยเลือกตั้งสำเร็จแล้ว", "success");
        setIsSaving(false);
        return true;
      } else {
        showNotification("❌ อัปเดตโครงสร้างล้มเหลว", "warn");
        setIsSaving(false);
        return false;
      }
    } catch (err) {
      console.error(err);
      showNotification("❌ มีข้อผิดพลาดในระบบเครือข่าย", "warn");
      setIsSaving(false);
      return false;
    }
  };


  // API Call: Save metadata headers and configurations
  const handleUpdateMeta = async (meta: { 
    title: string; 
    subTitle: string; 
    districtName: string;
    electionDate?: string;
    electionTime?: string;
    campaignSlogan?: string;
    ectName?: string;
    ectUrl?: string;
    ectPhone?: string;
  }): Promise<boolean> => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/election/meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(meta)
      });

      if (res.ok) {
        showNotification("⚙️ อัปเดตหัวข้อและรายละเอียดรายงานผลเรียบร้อยแล้ว", "success");
        setIsSaving(false);
        return true;
      } else {
        showNotification("❌ อัปเดตหัวข้อล้มเหลว", "warn");
        setIsSaving(false);
        return false;
      }
    } catch (err) {
      console.error(err);
      showNotification("❌ เกิดข้อผิดพลาดทางเทคนิคในการเชื่อมต่อ", "warn");
      setIsSaving(false);
      return false;
    }
  };

  // API Call: Reset to default datasets (Screenshot values)
  const handleResetData = async () => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/election/reset", { method: "POST" });
      if (res.ok) {
        showNotification("🔄 รีเซ็ตข้อมูลคะแนนและค่าผู้สมัครกลับเป็นค่าเริ่มต้นตามที่กำหนดเรียบร้อย", "success");
      } else {
        showNotification("❌ รีเซ็ตรูปแบบข้อมูลล้มเหลว", "warn");
      }
    } catch (err) {
      console.error(err);
      showNotification("❌ มีปัญหาในการเชื่อมต่อเชิร์ฟเวอร์", "warn");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 pb-12 font-sans selection:bg-purple-100 selection:text-purple-900">
      
      {/* Dynamic Toast / Realtime Sync Alert Notification */}
      <AnimatePresence>
        {notification && (
          <motion.div 
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-xs font-bold max-w-md w-[90%] md:w-auto"
            style={{
              backgroundColor: notification.type === "success" ? "#ECFDF5" : notification.type === "warn" ? "#FEF2F2" : "#EFF6FF",
              borderColor: notification.type === "success" ? "#10B981" : notification.type === "warn" ? "#EF4444" : "#3B82F6",
              color: notification.type === "success" ? "#065F46" : notification.type === "warn" ? "#991B1B" : "#1E40AF"
            }}
          >
            <Bell className={`h-4.5 w-4.5 flex-shrink-0 ${notification.type === "success" ? "text-emerald-500 animate-bounce" : "text-sky-500 animate-pulse"}`} />
            <span>{notification.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Primary Top Sticky Header Nav */}
      <header className="sticky top-0 z-40 bg-slate-900 text-white border-b border-slate-800 shadow-md">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          
          {/* Logo Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-purple-600 flex items-center justify-center text-white flex-shrink-0 shadow-md">
              <Vote className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display font-black text-sm md:text-base tracking-tight text-white flex items-center gap-2">
                <span>ระบบนับคะแนนเลือกตั้งเรียลไทม์</span>
                <span className="hidden sm:inline bg-purple-500/20 text-purple-300 border border-purple-500/30 font-semibold text-[10px] px-1.5 py-0.5 rounded">อบต. A</span>
              </h1>
              <p className="text-[10px] text-slate-400 font-sans leading-none truncate">
                บอร์ดบันทึกและนำเสนอผลโหวตออนไลน์อย่างเป็นระบบ
              </p>
            </div>
          </div>

          {/* Tab Navigation Menu */}
          <nav className="flex items-center gap-1">
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`flex items-center gap-1.5 px-3 py-1.5 md:px-4 md:py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === "dashboard"
                  ? "bg-purple-600 text-white font-black shadow-md"
                  : "text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
            >
              <LayoutDashboard className="h-4 w-4" />
              <span className="hidden sm:inline">หน้าแสดงผลสด</span>
            </button>

            {(accessLevel === "entry" || accessLevel === "settings") && (
              <button
                onClick={() => setActiveTab("entry")}
                className={`flex items-center gap-1.5 px-3 py-1.5 md:px-4 md:py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "entry"
                    ? "bg-purple-600 text-white font-black shadow-md"
                    : "text-slate-400 hover:text-white hover:bg-slate-800"
                }`}
              >
                <FileEdit className="h-4 w-4" />
                <span className="hidden sm:inline">บันทึกข้อมูลเข้า</span>
              </button>
            )}

            {accessLevel === "settings" && (
              <button
                onClick={() => setActiveTab("settings")}
                className={`flex items-center gap-1.5 px-3 py-1.5 md:px-4 md:py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "settings"
                    ? "bg-purple-600 text-white font-black shadow-md"
                    : "text-slate-400 hover:text-white hover:bg-slate-800"
                }`}
              >
                <Settings className="h-4 w-4" />
                <span className="hidden sm:inline">ตั้งค่าโครงสร้าง</span>
              </button>
            )}
          </nav>

          {/* Share links button & Connection Sync Indicator */}
          <div className="flex items-center gap-2">
            {accessLevel === "settings" && (
              <button
                onClick={() => setIsShareModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 text-purple-300 border border-purple-500/30 hover:text-white hover:bg-slate-700 hover:border-purple-500/50 transition-all cursor-pointer shadow-sm"
                title="ดูลิงก์แชร์แยกหน้า"
              >
                <Share2 className="h-3.5 w-3.5 text-purple-400" />
                <span>ลิงก์แชร์แยกหน้า</span>
              </button>
            )}

            {connectionStatus === "online" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-400 border border-emerald-500/20">
                <Wifi className="h-3 w-3 animate-pulse" />
                <span className="hidden md:inline">ระบบหลักออนไลน์</span>
              </span>
            ) : connectionStatus === "connecting" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-1 text-[10px] font-bold text-amber-400 border border-amber-500/20 animate-pulse">
                <Activity className="h-3 w-3 animate-spin" style={{ animationDuration: "3s" }} />
                <span>กำลังเชื่อมต่อ...</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-1 text-[10px] font-bold text-rose-400 border border-rose-500/20">
                <WifiOff className="h-3 w-3" />
                <span>ออฟไลน์</span>
              </span>
            )}
          </div>

        </div>
      </header>

      {/* Main Responsive Body Container */}
      <main className="max-w-7xl mx-auto px-4 md:px-6 pt-6 z-10 relative">
        <AnimatePresence mode="wait">
          {!electionData ? (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-24 text-slate-500 gap-3"
            >
              <Activity className="h-10 w-10 text-purple-600 animate-spin" />
              <p className="font-display font-bold text-sm">กำลังโหลดข้อมูลและซิงค์ระบบออนไลน์...</p>
            </motion.div>
          ) : (
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.15 }}
              className="outline-hidden"
            >
              {activeTab === "dashboard" && (
                <DashboardView data={electionData} />
              )}
              {activeTab === "entry" && (accessLevel === "entry" || accessLevel === "settings") && (
                <DataEntryView 
                  data={electionData} 
                  onUpdateStation={handleUpdateStation}
                  onResetData={handleResetData}
                  isSaving={isSaving}
                />
              )}
              {activeTab === "settings" && accessLevel === "settings" && (
                <CandidateSettingsView 
                  data={electionData}
                  onUpdateCandidates={handleUpdateCandidates}
                  onUpdateMeta={handleUpdateMeta}
                  onUpdateStructure={handleUpdateStructure}
                  isSaving={isSaving}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Beautiful Share Links Modal */}
      <AnimatePresence>
        {isShareModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsShareModalOpen(false)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
            />

            {/* Modal Body */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white rounded-2xl shadow-2xl border border-slate-150 w-full max-w-xl overflow-hidden z-10"
            >
              {/* Header */}
              <div className="bg-slate-900 text-white p-5 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-lg bg-purple-600 flex items-center justify-center text-white">
                    <Share2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm md:text-base text-white">
                      🔗 ลิงก์สำหรับแชร์แยกประเภทการใช้งาน
                    </h3>
                    <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                      แชร์ให้บุคคลอื่นเข้าใช้งานเฉพาะส่วนได้ด้วยลิงก์ตรงที่แยกออกจากกันอย่างสมบูรณ์
                    </p>
                  </div>
                </div>
              </div>

              {/* Links List */}
              <div className="p-5 space-y-4">
                
                {/* 1. Dashboard View Link */}
                <div className="p-4 rounded-xl bg-sky-50/50 border border-sky-100 hover:border-sky-200 transition-colors">
                  <div className="flex justify-between items-start gap-2 mb-1.5">
                    <span className="text-xs font-bold text-sky-800 bg-sky-100 px-2.5 py-0.5 rounded-full">
                      1. หน้าแสดงผลสด (ดูออนไลน์)
                    </span>
                    <span className="text-[10px] font-bold text-slate-400 font-sans">เหมาะสำหรับประชาชนทั่วไป</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mb-2.5">
                    หน้าแสดงแผนภูมิ รายการหน่วยเลือกตั้งอันดับคะแนน และความคืบหน้าแบบสดๆ
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={getShareableUrl("dashboard")}
                      className="flex-1 bg-white border border-slate-200 rounded-lg p-2 text-[10px] font-mono text-slate-600 outline-hidden select-all"
                    />
                    <button
                      onClick={() => handleCopyLink("dashboard")}
                      className="flex items-center gap-1 bg-sky-600 hover:bg-sky-700 text-white rounded-lg px-3 py-2 text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap"
                    >
                      {copiedTab === "dashboard" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedTab === "dashboard" ? "คัดลอกแล้ว" : "คัดลอก"}</span>
                    </button>
                    <button
                      onClick={() => handleOpenLink("dashboard")}
                      className="flex items-center bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg p-2 text-[11px] font-bold transition-all cursor-pointer"
                      title="เปิดในแท็บใหม่"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* 2. Data Entry View Link */}
                <div className="p-4 rounded-xl bg-purple-50/50 border border-purple-100 hover:border-purple-200 transition-colors">
                  <div className="flex justify-between items-start gap-2 mb-1.5">
                    <span className="text-xs font-bold text-purple-800 bg-purple-100 px-2.5 py-0.5 rounded-full">
                      2. หน้าบันทึกข้อมูลเข้า (ป้อนคะแนน)
                    </span>
                    <span className="text-[10px] font-bold text-amber-600 font-sans">สิทธิ์เฉพาะผู้บันทึกคะแนน</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mb-2.5">
                    หน้าบันทึกคะแนนดิบ แยกทีละหน่วยเลือกตั้ง (หน่วยที่ 1 - 10) ระบบจะอัปเดตออนไลน์แบบสดทันที
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={getShareableUrl("entry")}
                      className="flex-1 bg-white border border-slate-200 rounded-lg p-2 text-[10px] font-mono text-slate-600 outline-hidden select-all"
                    />
                    <button
                      onClick={() => handleCopyLink("entry")}
                      className="flex items-center gap-1 bg-purple-600 hover:bg-purple-700 text-white rounded-lg px-3 py-2 text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap"
                    >
                      {copiedTab === "entry" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedTab === "entry" ? "คัดลอกแล้ว" : "คัดลอก"}</span>
                    </button>
                    <button
                      onClick={() => handleOpenLink("entry")}
                      className="flex items-center bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg p-2 text-[11px] font-bold transition-all cursor-pointer"
                      title="เปิดในแท็บใหม่"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* 3. Settings View Link */}
                <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100 hover:border-emerald-200 transition-colors">
                  <div className="flex justify-between items-start gap-2 mb-1.5">
                    <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                      3. หน้าตั้งค่าและโครงสร้าง (แอดมิน)
                    </span>
                    <span className="text-[10px] font-bold text-rose-600 font-sans">สิทธิ์เฉพาะแอดมิน/กกต.</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mb-2.5">
                    หน้าตั้งค่าหัวข้อประกาศ กำหนดการ วันเลือกตั้ง สโลแกน และแก้ไขรายละเอียดผู้สมัคร
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={getShareableUrl("settings")}
                      className="flex-1 bg-white border border-slate-200 rounded-lg p-2 text-[10px] font-mono text-slate-600 outline-hidden select-all"
                    />
                    <button
                      onClick={() => handleCopyLink("settings")}
                      className="flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-3 py-2 text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap"
                    >
                      {copiedTab === "settings" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedTab === "settings" ? "คัดลอกแล้ว" : "คัดลอก"}</span>
                    </button>
                    <button
                      onClick={() => handleOpenLink("settings")}
                      className="flex items-center bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg p-2 text-[11px] font-bold transition-all cursor-pointer"
                      title="เปิดในแท็บใหม่"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

              </div>

              {/* Security Warning Disclaimer */}
              <div className="bg-slate-50 p-4 border-t border-slate-100 space-y-2">
                <div className="flex gap-2.5 items-start">
                  <AlertTriangle className="h-4.5 w-4.5 text-amber-500 flex-shrink-0 mt-0.5 animate-bounce" />
                  <div className="text-[10px] text-slate-500 leading-normal font-sans">
                    <span className="font-bold text-slate-700">⚠️ ข้อควรระวังด้านความปลอดภัย:</span> ลิงก์สำหรับ <span className="font-bold text-purple-700">"บันทึกข้อมูลเข้า"</span> และ <span className="font-bold text-emerald-700">"ตั้งค่าโครงสร้าง"</span> สามารถแก้ไขข้อมูลคะแนนและกำหนดการจริงในฐานข้อมูลได้ โปรดส่งและแบ่งปันให้เฉพาะเจ้าหน้าที่ผู้รับผิดชอบหรือบุคลากร กกต. เท่านั้น!
                  </div>
                </div>
                <div className="flex gap-2.5 items-start border-t border-slate-200/60 pt-2">
                  <div className="h-4.5 w-4.5 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-600 font-bold text-xs flex-shrink-0">✓</div>
                  <div className="text-[10px] text-slate-500 leading-normal font-sans">
                    <span className="font-bold text-emerald-600">📱 รองรับโทรศัพท์มือถือและบุคคลภายนอก:</span> ระบบได้แปลงลิงก์สำหรับการแชร์เป็นรูปแบบสาธารณะ (<code className="bg-slate-100 px-1 rounded text-purple-600">ais-pre-*</code>) เรียบร้อยแล้ว สามารถเปิดบนมือถือ แท็บเล็ต หรือส่งให้คนอื่นได้ทันที โดยไม่มีปัญหาการบล็อกคุกกี้ความปลอดภัยหรือติดสิทธิ์แอดมิน (403 Forbidden)
                  </div>
                </div>
              </div>

              {/* Close Footer */}
              <div className="p-3 border-t border-slate-100 bg-white flex justify-end">
                <button
                  onClick={() => setIsShareModalOpen(false)}
                  className="bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-lg px-4 py-1.5 text-xs transition-all cursor-pointer"
                >
                  ปิดหน้าต่าง
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
