import React, { useState, useMemo } from "react";
import { 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  Tooltip, 
  Legend 
} from "recharts";
import { 
  Vote, 
  Users, 
  FileCheck, 
  FileX, 
  FileMinus, 
  MapPin, 
  ChevronUp, 
  ChevronDown, 
  Sparkles, 
  Award,
  Globe,
  Phone,
  Facebook,
  Info,
  Calendar
} from "lucide-react";
import { motion } from "motion/react";
import { ElectionData, Candidate } from "../types";

interface DashboardViewProps {
  data: ElectionData;
}

export default function DashboardView({ data }: DashboardViewProps) {
  const [selectedDistrictId, setSelectedDistrictId] = useState<number | "all">("all");
  const [selectedStationId, setSelectedStationId] = useState<number | "all">("all");
  const [sortField, setSortField] = useState<"id" | "votes">("votes");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Stations filtered by the selected district
  const filteredStations = useMemo(() => {
    if (selectedDistrictId === "all") return data.stations || [];
    return (data.stations || []).filter(s => s.districtId === selectedDistrictId);
  }, [data.stations, selectedDistrictId]);

  // Filtered station or "all"
  const currentStation = useMemo(() => {
    if (selectedStationId === "all") return null;
    return filteredStations.find(s => s.id === selectedStationId) || null;
  }, [filteredStations, selectedStationId]);

  // Aggregate stats based on selection
  const stats = useMemo(() => {
    if (currentStation) {
      const candidateVotes = data.candidates.reduce((acc, c) => {
        acc[c.id] = currentStation.candidate_votes[c.id] || 0;
        return acc;
      }, {} as { [id: number]: number });

      return {
        voters: currentStation.voters,
        voted: currentStation.voted,
        ballots_received: currentStation.ballots_received,
        ballots_used: currentStation.ballots_used,
        ballots_good: currentStation.ballots_good,
        ballots_bad: currentStation.ballots_bad,
        ballots_no_vote: currentStation.ballots_no_vote,
        ballots_remaining: currentStation.ballots_remaining,
        candidate_votes: candidateVotes,
        name: currentStation.name
      };
    }

    const districtLabel = selectedDistrictId === "all" 
      ? "ภาพรวมทั้งตำบล" 
      : (data.districts?.find(d => d.id === selectedDistrictId)?.name || `ภาพรวมเขต ${selectedDistrictId}`);

    // Sum overall
    const initialStats = {
      voters: 0,
      voted: 0,
      ballots_received: 0,
      ballots_used: 0,
      ballots_good: 0,
      ballots_bad: 0,
      ballots_no_vote: 0,
      ballots_remaining: 0,
      candidate_votes: data.candidates.reduce((acc, c) => {
        acc[c.id] = 0;
        return acc;
      }, {} as { [id: number]: number }),
      name: districtLabel
    };

    return filteredStations.reduce((acc, s) => {
      acc.voters += s.voters || 0;
      acc.voted += s.voted || 0;
      acc.ballots_received += s.ballots_received || 0;
      acc.ballots_used += s.ballots_used || 0;
      acc.ballots_good += s.ballots_good || 0;
      acc.ballots_bad += s.ballots_bad || 0;
      acc.ballots_no_vote += s.ballots_no_vote || 0;
      acc.ballots_remaining += s.ballots_remaining || 0;
      
      data.candidates.forEach(c => {
        acc.candidate_votes[c.id] += s.candidate_votes[c.id] || 0;
      });

      return acc;
    }, initialStats);
  }, [data, filteredStations, currentStation, selectedDistrictId]);

  const turnoutPercentage = useMemo(() => {
    if (!stats.voters) return 0;
    return Number(((stats.voted / stats.voters) * 100).toFixed(1));
  }, [stats]);

  // Prepared candidate lists with votes
  const candidateList = useMemo(() => {
    return data.candidates.map(c => ({
      ...c,
      votes: stats.candidate_votes[c.id] || 0,
      percentage: stats.ballots_good > 0 
        ? Number(((stats.candidate_votes[c.id] / stats.ballots_good) * 100).toFixed(1)) 
        : 0
    }));
  }, [data.candidates, stats]);

  // Sort candidate list based on user preference (matches Looker Studio screenshot behavior!)
  const sortedCandidates = useMemo(() => {
    const list = [...candidateList];
    list.sort((a, b) => {
      let comparison = 0;
      if (sortField === "votes") {
        comparison = a.votes - b.votes;
      } else {
        comparison = a.id - b.id;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });
    return list;
  }, [candidateList, sortField, sortOrder]);

  const toggleSort = (field: "id" | "votes") => {
    if (sortField === field) {
      setSortOrder(prev => prev === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  // Prepare chart data (Pie/Donut chart)
  const chartData = useMemo(() => {
    return candidateList
      .filter(c => c.votes > 0)
      .map(c => ({
        name: c.name,
        value: c.votes,
        color: c.color || "#cbd5e1"
      }));
  }, [candidateList]);

  // Beautiful Mascot illustration SVG code to avoid external loading issues
  const mascotSvg = (
    <svg viewBox="0 0 100 120" className="w-16 h-20 animate-bounce" style={{ animationDuration: "3s" }}>
      {/* Robot Mascot wearing ECT hat */}
      <rect x="25" y="40" width="50" height="50" rx="15" fill="#10B981" stroke="#047857" strokeWidth="3" />
      <circle cx="40" cy="65" r="6" fill="#fff" />
      <circle cx="40" cy="65" r="3" fill="#047857" />
      <circle cx="60" cy="65" r="6" fill="#fff" />
      <circle cx="60" cy="65" r="3" fill="#047857" />
      <rect x="42" y="75" width="16" height="5" rx="2" fill="#fff" />
      {/* Cap */}
      <path d="M20 40 Q50 20 80 40 Z" fill="#FBBF24" stroke="#D97706" strokeWidth="2" />
      <rect x="45" y="15" width="10" height="15" fill="#3B82F6" />
      <text x="50" y="32" fontSize="10" fontWeight="bold" fill="#1e293b" textAnchor="middle" className="font-display">ECT</text>
      {/* Arms & Legs */}
      <rect x="18" y="55" width="8" height="20" rx="4" fill="#34D399" />
      <rect x="74" y="55" width="8" height="20" rx="4" fill="#34D399" />
      <rect x="35" y="90" width="10" height="15" rx="3" fill="#64748B" />
      <rect x="55" y="90" width="10" height="15" rx="3" fill="#64748B" />
    </svg>
  );

  return (
    <div className="w-full space-y-6">
      {/* Header Banner - Matches Lamphun ECT layout */}
      <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-pink-500 via-purple-600 to-blue-500 p-1 shadow-md">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 rounded-xl bg-white/95 px-6 py-4 md:py-3 backdrop-blur-xs">
          
          {/* Official Seal / Logo Left */}
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-linear-to-tr from-amber-400 to-yellow-300 p-1 shadow-inner">
              <div className="flex h-full w-full items-center justify-center rounded-full bg-blue-700 font-display text-white text-xs font-bold leading-tight text-center">
                กกต.
              </div>
            </div>
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight text-gray-800 md:text-2xl">{data.title}</h1>
              <p className="text-sm font-medium text-pink-600">{data.subTitle}</p>
            </div>
          </div>

          {/* District Name & Station Filter */}
          <div className="flex flex-col items-center md:items-end gap-2 w-full md:w-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
              <MapPin className="h-3 w-3" />
              {data.districtName}
            </span>
            
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <div className="flex items-center gap-1.5 w-full md:w-auto">
                <span className="text-xs font-bold text-gray-600 whitespace-nowrap font-display">เลือกเขต:</span>
                <select
                  id="district-selector"
                  value={selectedDistrictId}
                  onChange={(e) => {
                    const val = e.target.value === "all" ? "all" : Number(e.target.value);
                    setSelectedDistrictId(val);
                    setSelectedStationId("all"); // reset station
                  }}
                  className="w-full md:w-36 rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-semibold shadow-xs focus:border-purple-500 focus:outline-hidden text-slate-700"
                >
                  <option value="all">🌍 ทุกเขตเลือกตั้ง</option>
                  {(data.districts || []).map((d) => (
                    <option key={d.id} value={d.id}>
                      🗳️ {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 w-full md:w-auto">
                <span className="text-xs font-bold text-gray-600 whitespace-nowrap font-display">หน่วย:</span>
                <select
                  id="station-selector"
                  value={selectedStationId}
                  onChange={(e) => setSelectedStationId(e.target.value === "all" ? "all" : Number(e.target.value))}
                  className="w-full md:w-36 rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-semibold shadow-xs focus:border-purple-500 focus:outline-hidden text-slate-700"
                >
                  <option value="all">📊 ภาพรวม</option>
                  {filteredStations.map((s) => (
                    <option key={s.id} value={s.id}>
                      📍 {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Main Content Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN: Candidate Scores Table & Donut Chart (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Main Visual and Chart Panel */}
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs">
            <h2 className="font-display text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
              <Vote className="h-5 w-5 text-purple-600" />
              สัดส่วนคะแนนผู้สมัคร ({stats.name})
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              {/* Donut Chart */}
              <div className="md:col-span-6 h-[260px] flex items-center justify-center relative">
                {chartData.length > 0 ? (
                  <>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={chartData}
                          cx="50%"
                          cy="50%"
                          innerRadius={65}
                          outerRadius={95}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          formatter={(value) => [`${Number(value).toLocaleString()} คะแนน`, "คะแนนที่ได้"]}
                          contentStyle={{ fontFamily: "var(--font-sans)", borderRadius: "8px" }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    {/* Centered Total Score Info */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-xs font-bold text-gray-400 font-display">บัตรดีทั้งหมด</span>
                      <span className="text-2xl font-extrabold text-slate-800 tracking-tight font-mono">
                        {stats.ballots_good.toLocaleString()}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">คะแนน</span>
                    </div>
                  </>
                ) : (
                  <div className="text-center text-gray-400 text-sm py-10">
                    <Vote className="h-12 w-12 mx-auto mb-2 opacity-30" />
                    ยังไม่มีข้อมูลคะแนนโหวตดีบันทึกเข้ามา
                  </div>
                )}
              </div>

              {/* Chart Legend Info */}
              <div className="md:col-span-6 space-y-2 max-h-[250px] overflow-y-auto pr-2">
                {candidateList.map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-xs border-b border-slate-50 pb-1.5 last:border-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="h-3 w-3 rounded-full flex-shrink-0" style={{ backgroundColor: c.color }} />
                      <span className="font-bold text-slate-700 min-w-[20px]">{c.id}.</span>
                      <span className="font-semibold text-slate-600 truncate">{c.name}</span>
                    </div>
                    <div className="text-right flex-shrink-0 pl-2">
                      <span className="font-mono font-bold text-slate-800 mr-1.5">{c.votes.toLocaleString()}</span>
                      <span className="text-slate-400 font-mono">({c.percentage}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sorted Score Table Panel (Matches Looker Studio EP 2 Screenshot!) */}
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-gray-800 flex items-center gap-2">
                  <Award className="h-5 w-5 text-amber-500" />
                  ตารางสรุปผลคะแนนเรียงลำดับ
                </h2>
                <p className="text-xs text-gray-400 font-sans mt-0.5">
                  * คลิกหัวข้อคอลัมน์เพื่อเรียงลำดับตามหมายเลขหรือคะแนนได้ทันที
                </p>
              </div>

              {/* Connection Indicator */}
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 border border-emerald-100 animate-pulse">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                ออนไลน์แบบเรียลไทม์
              </div>
            </div>

            <div className="overflow-x-auto">
              <table id="candidate-sort-table" className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-amber-400 font-display text-slate-900 text-sm font-bold shadow-xs">
                    <th className="px-4 py-3 rounded-l-lg text-center w-16">อันดับ</th>
                    <th 
                      onClick={() => toggleSort("id")}
                      className="px-4 py-3 text-center cursor-pointer hover:bg-amber-500 transition-colors w-32"
                    >
                      <div className="flex items-center justify-center gap-1">
                        หมายเลขผู้สมัคร
                        {sortField === "id" && (sortOrder === "asc" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />)}
                      </div>
                    </th>
                    <th className="px-4 py-3">ชื่อ-นามสกุล / สังกัดกลุ่ม</th>
                    <th 
                      onClick={() => toggleSort("votes")}
                      className="px-4 py-3 text-right cursor-pointer hover:bg-amber-500 transition-colors rounded-r-lg w-40"
                    >
                      <div className="flex items-center justify-end gap-1">
                        คะแนนที่ได้
                        {sortField === "votes" && (sortOrder === "asc" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />)}
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedCandidates.map((candidate, idx) => {
                    // Find actual rank (since they might be sorted differently, let's show its true sorted position)
                    const displayRank = idx + 1;
                    return (
                      <tr 
                        key={candidate.id} 
                        className="hover:bg-slate-50/50 transition-colors group"
                      >
                        <td className="px-4 py-3.5 text-center font-mono font-bold text-slate-500">
                          {displayRank}.
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span 
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-white font-mono font-bold text-sm shadow-xs transition-transform group-hover:scale-110" 
                            style={{ backgroundColor: candidate.color || "#475569" }}
                          >
                            {candidate.id}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div>
                            <span className="font-display font-bold text-slate-800 text-sm md:text-base">
                              {candidate.name}
                            </span>
                            {candidate.party && (
                              <p className="text-xs text-slate-400 font-sans mt-0.5">
                                {candidate.party}
                              </p>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-base font-extrabold text-slate-900">
                          <div className="flex flex-col items-end">
                            <span>{candidate.votes.toLocaleString()}</span>
                            <span className="text-xs font-normal text-slate-400 font-sans">
                              {candidate.percentage}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: Statistics Cards, Mascot & Footer (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Turnout Progress Bar Widget */}
          <div className="rounded-2xl border border-emerald-100 bg-emerald-800 p-6 text-white shadow-md relative overflow-hidden">
            {/* Background Accent circles */}
            <div className="absolute -right-12 -top-12 h-36 w-36 rounded-full bg-emerald-700/40 pointer-events-none" />
            <div className="absolute -left-6 -bottom-6 h-20 w-20 rounded-full bg-emerald-700/30 pointer-events-none" />

            <div className="relative z-10 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold text-emerald-100 tracking-wide uppercase">
                    ผู้มาใช้สิทธิเลือกตั้ง ({stats.name})
                  </h3>
                  <p className="font-mono text-4xl font-extrabold mt-1 tracking-tight">
                    {stats.voted.toLocaleString()} <span className="text-sm font-medium font-display text-emerald-200">คน</span>
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-block bg-emerald-700/60 rounded-full px-3 py-1 text-sm font-bold font-mono text-emerald-300">
                    {turnoutPercentage}%
                  </span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="h-3 w-full bg-emerald-950/40 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-amber-400 rounded-full transition-all duration-500 ease-out"
                    style={{ width: `${Math.min(100, turnoutPercentage)}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-emerald-200 font-semibold font-display">
                  <span>ผู้มาใช้สิทธิ {stats.voted.toLocaleString()} คน</span>
                  <span>ผู้มีสิทธิทั้งหมด {stats.voters.toLocaleString()} คน</span>
                </div>
              </div>
            </div>
          </div>

          {/* Stats Badge Panel */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* Eligible Voters Card (Purple) */}
            <div className="rounded-2xl bg-purple-600 text-white p-5 shadow-xs relative overflow-hidden sm:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-purple-100 uppercase tracking-wide">จำนวนผู้มีสิทธิเลือกตั้ง</p>
                  <p className="font-mono text-3xl font-extrabold mt-1">{stats.voters.toLocaleString()}</p>
                </div>
                <Users className="h-10 w-10 text-purple-200/50 flex-shrink-0" />
              </div>
            </div>

            {/* Valid Ballots Card */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-xs flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">บัตรดี</p>
                  <p className="font-mono text-2xl font-extrabold text-slate-800 mt-1">{stats.ballots_good.toLocaleString()}</p>
                </div>
                <div className="h-9 w-9 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-500">
                  <FileCheck className="h-5 w-5" />
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-3 font-sans">
                สัดส่วนบัตรดี {stats.ballots_used > 0 ? ((stats.ballots_good / stats.ballots_used) * 100).toFixed(1) : 0}% ของบัตรที่ใช้
              </p>
            </div>

            {/* Invalid Ballots Card */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-xs flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">บัตรเสีย</p>
                  <p className="font-mono text-2xl font-extrabold text-rose-600 mt-1">{stats.ballots_bad.toLocaleString()}</p>
                </div>
                <div className="h-9 w-9 rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
                  <FileX className="h-5 w-5" />
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-3 font-sans text-rose-500/80">
                สัดส่วนบัตรเสีย {stats.ballots_used > 0 ? ((stats.ballots_bad / stats.ballots_used) * 100).toFixed(1) : 0}% ของบัตรที่ใช้
              </p>
            </div>

            {/* No Vote / Abstain Ballots Card */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-xs flex flex-col justify-between sm:col-span-2">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">บัตรไม่เลือกผู้สมัครผู้ใด (No Vote)</p>
                  <p className="font-mono text-2xl font-extrabold text-slate-700 mt-1">{stats.ballots_no_vote.toLocaleString()}</p>
                </div>
                <div className="h-9 w-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                  <FileMinus className="h-5 w-5" />
                </div>
              </div>
              <div className="flex justify-between items-center text-xs text-slate-400 mt-3 font-sans w-full">
                <span>คิดเป็น {stats.ballots_used > 0 ? ((stats.ballots_no_vote / stats.ballots_used) * 100).toFixed(1) : 0}% ของบัตรที่ใช้</span>
                <span className="font-mono text-[10px] bg-slate-100 px-1.5 py-0.5 rounded-sm">รวมบัตรที่ใช้: {stats.ballots_used.toLocaleString()}</span>
              </div>
            </div>

          </div>

          {/* Election Info Mascot Card (Matches Mascot & Date in screenshot) */}
          <div className="rounded-2xl border-2 border-dashed border-sky-200 bg-sky-50/50 p-6 flex items-center justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-800">
                <Calendar className="h-3.5 w-3.5" />
                กำหนดการเลือกตั้ง
              </span>
              <p className="font-display text-xl font-black text-sky-900 leading-tight">
                เลือกตั้ง อบต.
              </p>
              <p className="font-display text-2xl font-black text-rose-600 leading-none animate-pulse">
                {data.electionDate || "11 ม.ค. 69"}
              </p>
              <p className="text-xs font-bold text-sky-700">
                {data.electionTime || "เวลา 08:00 - 17:00 น."}
              </p>
            </div>
            <div className="flex-shrink-0">
              {mascotSvg}
            </div>
          </div>

          {/* Footer - Social & Tel (Matches look in Lamphun/Udonthani banner) */}
          <div className="rounded-2xl bg-slate-900 text-slate-400 p-5 text-xs space-y-3 shadow-md">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-1.5 text-amber-400 font-display font-bold">
                <Sparkles className="h-4 w-4" />
                <span>{data.campaignSlogan || "#อุดรธานีร่วมใจ พลังใหม่พัฒนา"}</span>
              </div>
              <div className="font-mono text-[10px] text-slate-500">
                Data Updated: {new Date().toLocaleTimeString()}
              </div>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-400">
              <a 
                href={data.ectUrl || "https://www.ect.go.th/th/udonthani"} 
                target="_blank" 
                rel="noreferrer" 
                className="flex items-center gap-1.5 hover:text-white transition-colors"
              >
                <Globe className="h-3.5 w-3.5 text-sky-400" />
                <span>{(data.ectUrl || "https://www.ect.go.th/th/udonthani").replace(/^https?:\/\//, "").replace(/^www\./, "")}</span>
              </a>
              <div className="flex items-center gap-1.5">
                <Facebook className="h-3.5 w-3.5 text-blue-400" />
                <span>{data.ectName || "สำนักงานคณะกรรมการการเลือกตั้งประจำจังหวัดอุดรธานี"}</span>
              </div>
              <div className="flex items-center gap-1.5 sm:col-span-2">
                <Phone className="h-3.5 w-3.5 text-emerald-400" />
                <span>{data.ectPhone || "042 211 116-7"} (สายด่วนติดต่อเพื่อสอบถามข้อมูลเพิ่มเติม)</span>
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
