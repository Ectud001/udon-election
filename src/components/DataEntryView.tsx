import React, { useState, useEffect } from "react";
import { 
  Save, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  Edit3, 
  FileSpreadsheet, 
  FileText,
  Trash2,
  ChevronRight,
  Info,
  HelpCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { ElectionData, PollingStation, Candidate } from "../types";

interface DataEntryViewProps {
  data: ElectionData;
  onUpdateStation: (stationId: number, stationData: Partial<PollingStation>) => Promise<boolean>;
  onResetData: () => Promise<void>;
  isSaving: boolean;
}

export default function DataEntryView({ 
  data, 
  onUpdateStation, 
  onResetData,
  isSaving 
}: DataEntryViewProps) {
  // Mode: "grid" (spreadsheet) or "form" (single station form)
  const [viewMode, setViewMode] = useState<"grid" | "form">("grid");
  const [selectedStationId, setSelectedStationId] = useState<number>(1);
  
  // Local state for editing stations
  const [localStations, setLocalStations] = useState<PollingStation[]>([]);
  const [hasChanges, setHasChanges] = useState<{ [stationId: number]: boolean }>({});
  const [saveSuccess, setSaveSuccess] = useState<{ [stationId: number]: boolean }>({});

  // Sync with prop data when it arrives or updates
  useEffect(() => {
    const stationsList = data.stations || [];
    setLocalStations(JSON.parse(JSON.stringify(stationsList)));
    
    // Safety check: ensure selectedStationId exists in current stations
    if (stationsList.length > 0) {
      const exists = stationsList.some(s => s.id === selectedStationId);
      if (!exists) {
        setSelectedStationId(stationsList[0].id);
      }
    }
  }, [data.stations]);

  // Handle input change in local state
  const handleValueChange = (stationId: number, field: keyof Omit<PollingStation, "id" | "name" | "candidate_votes">, value: string) => {
    const numVal = Math.max(0, parseInt(value) || 0);
    setLocalStations(prev => prev.map(s => {
      if (s.id === stationId) {
        const updated = { ...s, [field]: numVal };
        // If they change ballots_good/bad/no_vote, automatically re-calculate ballots_used
        if (field === "ballots_good" || field === "ballots_bad" || field === "ballots_no_vote") {
          updated.ballots_used = (updated.ballots_good || 0) + (updated.ballots_bad || 0) + (updated.ballots_no_vote || 0);
          // And automatically set voted equal to ballots_used for convenience
          updated.voted = updated.ballots_used;
        }
        // If they change ballots_received or ballots_used, automatically compute ballots_remaining
        if (field === "ballots_received" || field === "ballots_good" || field === "ballots_bad" || field === "ballots_no_vote") {
          updated.ballots_remaining = Math.max(0, updated.ballots_received - updated.ballots_used);
        }
        return updated;
      }
      return s;
    }));
    setHasChanges(prev => ({ ...prev, [stationId]: true }));
  };

  // Handle candidate vote changes
  const handleCandidateVoteChange = (stationId: number, candidateId: number, value: string) => {
    const numVal = Math.max(0, parseInt(value) || 0);
    setLocalStations(prev => prev.map(s => {
      if (s.id === stationId) {
        const updatedVotes = { ...s.candidate_votes, [candidateId]: numVal };
        return { ...s, candidate_votes: updatedVotes };
      }
      return s;
    }));
    setHasChanges(prev => ({ ...prev, [stationId]: true }));
  };

  // Save changes for a single station
  const saveStation = async (stationId: number) => {
    const stationToSave = localStations.find(s => s.id === stationId);
    if (!stationToSave) return;

    const success = await onUpdateStation(stationId, stationToSave);
    if (success) {
      setHasChanges(prev => ({ ...prev, [stationId]: false }));
      setSaveSuccess(prev => ({ ...prev, [stationId]: true }));
      setTimeout(() => {
        setSaveSuccess(prev => ({ ...prev, [stationId]: false }));
      }, 3000);
    }
  };

  // Reset local state & server state
  const handleReset = async () => {
    if (window.confirm("คุณต้องการรีเซ็ตข้อมูลคะแนนทั้งหมดกลับเป็นค่าเริ่มต้นตามที่กำหนดหรือไม่?")) {
      await onResetData();
      setHasChanges({});
      setSaveSuccess({});
    }
  };

  // Row sums for spreadsheet totals
  const totals = React.useMemo(() => {
    const sum = {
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
      }, {} as { [id: number]: number })
    };

    localStations.forEach(s => {
      sum.voters += s.voters || 0;
      sum.voted += s.voted || 0;
      sum.ballots_received += s.ballots_received || 0;
      sum.ballots_used += s.ballots_used || 0;
      sum.ballots_good += s.ballots_good || 0;
      sum.ballots_bad += s.ballots_bad || 0;
      sum.ballots_no_vote += s.ballots_no_vote || 0;
      sum.ballots_remaining += s.ballots_remaining || 0;
      
      data.candidates.forEach(c => {
        sum.candidate_votes[c.id] += s.candidate_votes[c.id] || 0;
      });
    });

    return sum;
  }, [localStations, data.candidates]);

  // Validation functions
  const validateStation = (s: PollingStation) => {
    const errors: string[] = [];
    
    // 1. Check if ballots sum up correctly
    const computedBallotsUsed = (s.ballots_good || 0) + (s.ballots_bad || 0) + (s.ballots_no_vote || 0);
    if (s.ballots_used !== computedBallotsUsed) {
      errors.push(`บัตรดี (${s.ballots_good}) + เสีย (${s.ballots_bad}) + ไม่เลือก (${s.ballots_no_vote}) ไม่ตรงกับ บัตรที่ใช้ (${s.ballots_used})`);
    }

    // 2. Check if voted equals ballots_used
    if (s.voted !== s.ballots_used) {
      errors.push(`ผู้มาใช้สิทธิ (${s.voted}) ไม่เท่ากับ บัตรที่ใช้ (${s.ballots_used})`);
    }

    // 3. Check if ballots_received equals used + remaining
    if (s.ballots_received !== (s.ballots_used + s.ballots_remaining)) {
      errors.push(`บัตรได้รับมา (${s.ballots_received}) ไม่เท่ากับ ใช้ (${s.ballots_used}) + เหลือ (${s.ballots_remaining})`);
    }

    // 4. Check if sum of candidate votes equals ballots_good
    const sumCandidateVotes = data.candidates.reduce((sum, c) => sum + (s.candidate_votes[c.id] || 0), 0);
    if (sumCandidateVotes !== s.ballots_good) {
      errors.push(`ผลรวมโหวตผู้สมัคร (${sumCandidateVotes}) ไม่เท่ากับ บัตรดี (${s.ballots_good})`);
    }

    // 5. Check if more voted than eligible
    if (s.voted > s.voters) {
      errors.push(`ผู้มาใช้สิทธิ (${s.voted}) มากกว่า ผู้มีสิทธิเลือกตั้ง (${s.voters})`);
    }

    return errors;
  };

  const selectedStationLocal = localStations.find(s => s.id === selectedStationId);
  const selectedStationErrors = selectedStationLocal ? validateStation(selectedStationLocal) : [];

  const modifiedCount = Object.values(hasChanges).filter(Boolean).length;

  return (
    <div className="space-y-6">
      
      {/* Settings & Info bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-slate-800">
              หน้าบันทึกและตรวจสอบคะแนนเลือกตั้ง
            </h2>
            <p className="text-xs text-slate-400 font-sans">
              บันทึกคะแนนดิบแยกตามหน่วยเลือกตั้ง ระบบจะทำการคำนวณและแจ้งเตือนวิเคราะห์ข้อมูลทันที
            </p>
          </div>
        </div>

        {/* Action Buttons & Navigation Mode */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Toggle between Grid View and Form View */}
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
            <button
              onClick={() => setViewMode("grid")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold transition-all ${
                viewMode === "grid" 
                  ? "bg-white text-slate-800 shadow-xs" 
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              ตาราง spreadsheet
            </button>
            <button
              onClick={() => setViewMode("form")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold transition-all ${
                viewMode === "form" 
                  ? "bg-white text-slate-800 shadow-xs" 
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              กรอกฟอร์มทีละหน่วย
            </button>
          </div>

          <button
            onClick={handleReset}
            className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-600 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            รีเซ็ตคะแนนเริ่มต้น
          </button>
        </div>
      </div>

      {/* Grid mode notifications */}
      {modifiedCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between gap-3 text-sm text-amber-800 animate-pulse">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0" />
            <span>
              มีข้อมูลการนับคะแนนที่แก้ไขและยังไม่ได้บันทึกจำนวน <strong>{modifiedCount} หน่วยเลือกตั้ง</strong>
            </span>
          </div>
          <p className="text-xs font-bold text-amber-700 font-display">
            * กรุณากดปุ่มบันทึก (Save) ท้ายตารางหรือฟอร์มของหน่วยนั้นเพื่ออัปเดตผลออนไลน์
          </p>
        </div>
      )}

      {/* VIEW 1: SPREADSHEET GRID VIEW */}
      {viewMode === "grid" && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
              <span className="bg-amber-400 text-slate-900 rounded px-2 py-1 font-mono">บันทึกแล้ว</span>
              <span className="text-slate-700">ครบทั้ง {localStations.length} หน่วยเลือกตั้ง</span>
            </div>
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-slate-400" />
              <span>แนะนำ: บรรทัด "รวม" และสูตรคำนวณบัตรใช้, บัตรเหลือ จะคำนวณให้อัตโนมัติในตาราง</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs text-slate-600 min-w-[1200px]">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-display font-bold border-b border-slate-200">
                  <th className="p-3 border-r border-slate-200 w-60 sticky left-0 bg-slate-100 z-10">ข้อมูลการใช้สิทธิ / คะแนน</th>
                  <th className="p-3 border-r border-slate-200 text-center bg-slate-200 font-mono text-slate-900 w-28">รวม (Total)</th>
                  {localStations.map(s => (
                    <th key={s.id} className="p-3 border-r border-slate-200 text-center w-24">
                      <div className="flex flex-col items-center justify-center gap-0.5">
                        <span className="font-semibold text-[11px]">หน่วยที่</span>
                        <span className="font-mono text-sm font-black">{s.id}</span>
                        {hasChanges[s.id] && (
                          <span className="text-[9px] bg-amber-100 text-amber-700 font-bold px-1 rounded">รอเซฟ</span>
                        )}
                        {saveSuccess[s.id] && (
                          <span className="text-[9px] bg-emerald-100 text-emerald-700 font-bold px-1 rounded">เซฟสำเร็จ!</span>
                        )}
                      </div>
                    </th>
                  ))}
                  <th className="p-3 text-center w-24">การดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                
                {/* 1. จำนวนผู้มีสิทธิเลือกตั้ง */}
                <tr className="hover:bg-slate-50/40">
                  <td className="p-3 font-semibold text-slate-700 border-r border-slate-200 sticky left-0 bg-white group-hover:bg-slate-50/40">1. จำนวนผู้มีสิทธิเลือกตั้ง</td>
                  <td className="p-3 font-mono font-bold text-center bg-slate-50 border-r border-slate-200 text-slate-800">{totals.voters.toLocaleString()}</td>
                  {localStations.map(s => (
                    <td key={s.id} className="p-2 border-r border-slate-200">
                      <input
                        type="number"
                        value={s.voters}
                        onChange={(e) => handleValueChange(s.id, "voters", e.target.value)}
                        className="w-full text-center bg-slate-50 hover:bg-slate-100/50 focus:bg-white rounded border border-slate-200 p-1 font-mono focus:border-amber-500 focus:outline-hidden"
                      />
                    </td>
                  ))}
                  <td className="p-2 text-center" rowSpan={8}>
                    <p className="text-[10px] text-slate-400 mb-1">เซฟแยกทีละหน่วย:</p>
                    <div className="flex flex-col gap-1.5 max-h-[300px] overflow-y-auto p-1 bg-slate-50/50 rounded-lg border border-slate-100">
                      {localStations.map(s => (
                        <button
                          key={s.id}
                          onClick={() => saveStation(s.id)}
                          disabled={!hasChanges[s.id] || isSaving}
                          className={`inline-flex items-center justify-between gap-1 w-full p-1.5 rounded font-mono text-[10px] font-bold text-left transition-all ${
                            hasChanges[s.id] 
                              ? "bg-amber-500 text-white shadow-xs hover:bg-amber-600" 
                              : "bg-slate-100 text-slate-400 cursor-not-allowed"
                          }`}
                        >
                          <span>หน่วย {s.id}</span>
                          <Save className="h-3 w-3 flex-shrink-0" />
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>

                {/* 2. จำนวนผู้มีสิทธิที่มาแสดงตน */}
                <tr className="hover:bg-slate-50/40">
                  <td className="p-3 font-semibold text-slate-700 border-r border-slate-200 sticky left-0 bg-white">2. จำนวนผู้มีสิทธิที่มาแสดงตน</td>
                  <td className="p-3 font-mono font-bold text-center bg-slate-50 border-r border-slate-200 text-slate-800">{totals.voted.toLocaleString()}</td>
                  {localStations.map(s => (
                    <td key={s.id} className="p-2 border-r border-slate-200">
                      <input
                        type="number"
                        value={s.voted}
                        onChange={(e) => handleValueChange(s.id, "voted", e.target.value)}
                        className="w-full text-center bg-slate-50 hover:bg-slate-100/50 focus:bg-white rounded border border-slate-200 p-1 font-mono focus:border-amber-500 focus:outline-hidden"
                      />
                    </td>
                  ))}
                </tr>

                {/* 3. จำนวนบัตรเลือกตั้งที่ได้รับมา */}
                <tr className="hover:bg-slate-50/40">
                  <td className="p-3 font-semibold text-slate-700 border-r border-slate-200 sticky left-0 bg-white">3. จำนวนบัตรเลือกตั้งที่ได้รับมา</td>
                  <td className="p-3 font-mono font-bold text-center bg-slate-50 border-r border-slate-200 text-slate-800">{totals.ballots_received.toLocaleString()}</td>
                  {localStations.map(s => (
                    <td key={s.id} className="p-2 border-r border-slate-200">
                      <input
                        type="number"
                        value={s.ballots_received}
                        onChange={(e) => handleValueChange(s.id, "ballots_received", e.target.value)}
                        className="w-full text-center bg-slate-50 hover:bg-slate-100/50 focus:bg-white rounded border border-slate-200 p-1 font-mono focus:border-amber-500 focus:outline-hidden"
                      />
                    </td>
                  ))}
                </tr>

                {/* 4. จำนวนบัตรเลือกตั้งที่ใช้ */}
                <tr className="hover:bg-slate-50/40 bg-slate-50/10">
                  <td className="p-3 font-bold text-slate-800 border-r border-slate-200 sticky left-0 bg-white">4. จำนวนบัตรเลือกตั้งที่ใช้</td>
                  <td className="p-3 font-mono font-bold text-center bg-slate-100 border-r border-slate-200 text-slate-900">{totals.ballots_used.toLocaleString()}</td>
                  {localStations.map(s => {
                    const error = s.voted !== s.ballots_used;
                    return (
                      <td key={s.id} className={`p-2 border-r border-slate-200 font-mono font-bold text-center text-slate-700 ${error ? "bg-amber-50 text-amber-700" : ""}`}>
                        {s.ballots_used.toLocaleString()}
                      </td>
                    );
                  })}
                </tr>

                {/* 4.1 จำนวนบัตรดี */}
                <tr className="hover:bg-slate-50/40 pl-4">
                  <td className="p-3 pl-6 font-medium text-slate-600 border-r border-slate-200 sticky left-0 bg-white">   4.1 จำนวนบัตรดี</td>
                  <td className="p-3 font-mono font-bold text-center bg-slate-50 border-r border-slate-200 text-slate-800">{totals.ballots_good.toLocaleString()}</td>
                  {localStations.map(s => (
                    <td key={s.id} className="p-2 border-r border-slate-200">
                      <input
                        type="number"
                        value={s.ballots_good}
                        onChange={(e) => handleValueChange(s.id, "ballots_good", e.target.value)}
                        className="w-full text-center bg-slate-50 hover:bg-slate-100/50 focus:bg-white rounded border border-slate-200 p-1 font-mono focus:border-amber-500 focus:outline-hidden font-bold"
                      />
                    </td>
                  ))}
                </tr>

                {/* 4.2 จำนวนบัตรเสีย */}
                <tr className="hover:bg-slate-50/40">
                  <td className="p-3 pl-6 font-medium text-slate-600 border-r border-slate-200 sticky left-0 bg-white">   4.2 จำนวนบัตรเสีย</td>
                  <td className="p-3 font-mono font-bold text-center bg-slate-50 border-r border-slate-200 text-slate-800">{totals.ballots_bad.toLocaleString()}</td>
                  {localStations.map(s => (
                    <td key={s.id} className="p-2 border-r border-slate-200">
                      <input
                        type="number"
                        value={s.ballots_bad}
                        onChange={(e) => handleValueChange(s.id, "ballots_bad", e.target.value)}
                        className="w-full text-center bg-slate-50 hover:bg-slate-100/50 focus:bg-white rounded border border-slate-200 p-1 font-mono focus:border-amber-500 focus:outline-hidden"
                      />
                    </td>
                  ))}
                </tr>

                {/* 4.3 จำนวนบัตรไม่เลือกผู้ใด */}
                <tr className="hover:bg-slate-50/40">
                  <td className="p-3 pl-6 font-medium text-slate-600 border-r border-slate-200 sticky left-0 bg-white">   4.3 จำนวนบัตรไม่เลือกผู้ใด</td>
                  <td className="p-3 font-mono font-bold text-center bg-slate-50 border-r border-slate-200 text-slate-800">{totals.ballots_no_vote.toLocaleString()}</td>
                  {localStations.map(s => (
                    <td key={s.id} className="p-2 border-r border-slate-200">
                      <input
                        type="number"
                        value={s.ballots_no_vote}
                        onChange={(e) => handleValueChange(s.id, "ballots_no_vote", e.target.value)}
                        className="w-full text-center bg-slate-50 hover:bg-slate-100/50 focus:bg-white rounded border border-slate-200 p-1 font-mono focus:border-amber-500 focus:outline-hidden"
                      />
                    </td>
                  ))}
                </tr>

                {/* 5. จำนวนบัตรที่เหลือ */}
                <tr className="hover:bg-slate-50/40">
                  <td className="p-3 font-semibold text-slate-700 border-r border-slate-200 sticky left-0 bg-white">5. จำนวนบัตรที่เหลือ</td>
                  <td className="p-3 font-mono font-bold text-center bg-slate-50 border-r border-slate-200 text-slate-800">{totals.ballots_remaining.toLocaleString()}</td>
                  {localStations.map(s => (
                    <td key={s.id} className="p-2 border-r border-slate-200">
                      <input
                        type="number"
                        value={s.ballots_remaining}
                        onChange={(e) => handleValueChange(s.id, "ballots_remaining", e.target.value)}
                        className="w-full text-center bg-slate-50 hover:bg-slate-100/50 focus:bg-white rounded border border-slate-200 p-1 font-mono focus:border-amber-500 focus:outline-hidden"
                      />
                    </td>
                  ))}
                </tr>

                {/* CANDIDATES TITLE ROW */}
                <tr className="bg-slate-100 text-slate-700 font-display font-bold">
                  <td className="p-3 border-r border-slate-200 sticky left-0 bg-slate-100 z-10" colSpan={13}>
                    🏆 คะแนนผู้สมัครรายบุคคล
                  </td>
                </tr>

                {/* CANDIDATE ROWS */}
                {data.candidates.map(candidate => (
                  <tr key={candidate.id} className="hover:bg-slate-50/40 group">
                    <td className="p-3 border-r border-slate-200 sticky left-0 bg-white flex items-center gap-2">
                      <span 
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-white font-mono font-bold text-[10px] shadow-xs" 
                        style={{ backgroundColor: candidate.color || "#475569" }}
                      >
                        {candidate.id}
                      </span>
                      <span className="font-semibold text-slate-700">{candidate.name}</span>
                    </td>
                    <td className="p-3 font-mono font-bold text-center bg-amber-50 text-amber-900 border-r border-slate-200">
                      {totals.candidate_votes[candidate.id].toLocaleString()}
                    </td>
                    {localStations.map(s => (
                      <td key={s.id} className="p-2 border-r border-slate-200">
                        <input
                          type="number"
                          value={s.candidate_votes[candidate.id] || 0}
                          onChange={(e) => handleCandidateVoteChange(s.id, candidate.id, e.target.value)}
                          className="w-full text-center hover:bg-slate-100/50 focus:bg-white rounded border border-slate-200 p-1 font-mono focus:border-purple-500 focus:outline-hidden"
                        />
                      </td>
                    ))}
                  </tr>
                ))}

                {/* TOTAL CANDIDATE VOTES ROW */}
                <tr className="bg-slate-100 font-bold border-t border-slate-200">
                  <td className="p-3 text-slate-800 border-r border-slate-200 sticky left-0 bg-slate-100">รวมคะแนนผู้สมัครทั้งหมด</td>
                  <td className="p-3 font-mono font-bold text-center text-emerald-950 bg-emerald-100 border-r border-slate-200">
                    {data.candidates.reduce((sum, c) => sum + (totals.candidate_votes[c.id] || 0), 0).toLocaleString()}
                  </td>
                  {localStations.map(s => {
                    const sumVotes = data.candidates.reduce((sum, c) => sum + (s.candidate_votes[c.id] || 0), 0);
                    const isError = sumVotes !== s.ballots_good;
                    return (
                      <td 
                        key={s.id} 
                        className={`p-3 border-r border-slate-200 text-center font-mono font-bold ${
                          isError ? "bg-amber-100 text-amber-700 text-xs" : "text-emerald-800 bg-emerald-50/50"
                        }`}
                        title={isError ? `คะแนนโหวตรวม ${sumVotes} ไม่เท่ากับ จำนวนบัตรดี ${s.ballots_good}` : ""}
                      >
                        {sumVotes.toLocaleString()}
                        {isError && (
                          <div className="text-[9px] font-semibold text-amber-600 block mt-0.5">
                            ≠ บัตรดี ({s.ballots_good})
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>

              </tbody>
            </table>
          </div>

          <div className="p-4 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-3">
            <span className="text-xs text-slate-500">
              * ข้อมูลที่ท่านพิมพ์จะทำคำนวณสดและเช็ค validation ทันที กรุณากดปุ่ม <strong>"เซฟ"</strong> เพื่อส่งขึ้นบอร์ดรายงานผลสด
            </span>
            <div className="flex gap-2">
              {localStations.map(s => hasChanges[s.id] && (
                <button
                  key={`save-all-${s.id}`}
                  onClick={() => saveStation(s.id)}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs py-1.5 px-3 rounded-lg shadow-xs cursor-pointer transition-colors"
                >
                  <Save className="h-3.5 w-3.5" />
                  บันทึกหน่วยที่ {s.id}
                </button>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* VIEW 2: FORM/MOBILE VIEW - STEP BY STEP */}
      {viewMode === "form" && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          
          {/* Station Selector Sidebar */}
          <div className="md:col-span-4 space-y-2">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">เลือกหน่วยนับคะแนน</p>
            <div className="grid grid-cols-2 sm:grid-cols-5 md:grid-cols-1 gap-2">
              {localStations.map((s) => {
                const sErrors = validateStation(s);
                const hasLocalChange = hasChanges[s.id];
                const isSelected = selectedStationId === s.id;
                
                return (
                  <button
                    key={s.id}
                    onClick={() => setSelectedStationId(s.id)}
                    className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected 
                        ? "bg-purple-600 border-purple-600 text-white shadow-md font-bold scale-102" 
                        : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-display text-xs">หน่วยที่ {s.id}</p>
                      <p className={`text-[10px] ${isSelected ? "text-purple-200" : "text-slate-400"} truncate`}>
                        {s.name}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {hasLocalChange && (
                        <span className={`inline-block h-2 w-2 rounded-full ${isSelected ? "bg-amber-300" : "bg-amber-500"}`} title="มีข้อมูลรอการเซฟ" />
                      )}
                      {sErrors.length > 0 ? (
                        <AlertTriangle className={`h-4 w-4 ${isSelected ? "text-amber-200" : "text-amber-500"}`} title={`${sErrors.length} ข้อสังเกต`} />
                      ) : (
                        <CheckCircle2 className={`h-4 w-4 ${isSelected ? "text-emerald-300" : "text-emerald-500"}`} />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Form Editor Details */}
          {selectedStationLocal && (
            <div className="md:col-span-8 bg-white border border-slate-100 rounded-2xl shadow-sm p-6 space-y-6">
              
              {/* Form Title */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-800 flex items-center gap-2">
                    <Edit3 className="h-5 w-5 text-purple-600" />
                    ฟอร์มบันทึกคะแนน: {selectedStationLocal.name}
                  </h3>
                  <p className="text-xs text-slate-400">
                    กรอกคะแนนดิบและค่าสถิติต่างๆ ในฟอร์มระบบจะคำนวณผลลัพธ์และทำ Verification ให้ทันที
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => saveStation(selectedStationId)}
                    disabled={!hasChanges[selectedStationId] || isSaving}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold shadow-xs cursor-pointer transition-all ${
                      hasChanges[selectedStationId]
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "bg-slate-100 text-slate-400 cursor-not-allowed"
                    }`}
                  >
                    {saveSuccess[selectedStationId] ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        บันทึกสำเร็จแล้ว
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        บันทึกคะแนนหน่วยนี้
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Form Validations Alert Panel */}
              {selectedStationErrors.length > 0 && (
                <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                    <AlertTriangle className="h-4 w-4 text-amber-500 flex-shrink-0" />
                    <span>แจ้งเตือนสูตรคำนวณและข้อผิดพลาดในข้อมูล ({selectedStationErrors.length} ข้อ):</span>
                  </div>
                  <ul className="list-disc pl-5 text-xs text-amber-700/90 space-y-0.5 font-sans">
                    {selectedStationErrors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Input Fields Sections */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                
                {/* Section A: ข้อมูลการใช้สิทธิบัตร */}
                <div className="space-y-4">
                  <h4 className="font-display font-bold text-slate-700 border-b border-slate-100 pb-2 flex items-center gap-1 text-sm">
                    <span>📝 1. ข้อมูลจำนวนบัตรและการใช้สิทธิ</span>
                  </h4>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 mb-1">
                        1. จำนวนผู้มีสิทธิเลือกตั้งทั้งหมด (คน)
                      </label>
                      <input
                        type="number"
                        value={selectedStationLocal.voters}
                        onChange={(e) => handleValueChange(selectedStationId, "voters", e.target.value)}
                        className="w-full rounded-lg border border-slate-200 p-2 font-mono text-sm shadow-inner focus:border-purple-500 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-500 mb-1">
                        2. จำนวนบัตรเลือกตั้งที่ได้รับมา (ใบ)
                      </label>
                      <input
                        type="number"
                        value={selectedStationLocal.ballots_received}
                        onChange={(e) => handleValueChange(selectedStationId, "ballots_received", e.target.value)}
                        className="w-full rounded-lg border border-slate-200 p-2 font-mono text-sm shadow-inner focus:border-purple-500 focus:outline-hidden"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 border border-slate-100 rounded-xl p-3 bg-slate-50/50">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1 text-center truncate">
                          4.1 บัตรดี
                        </label>
                        <input
                          type="number"
                          value={selectedStationLocal.ballots_good}
                          onChange={(e) => handleValueChange(selectedStationId, "ballots_good", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white p-1.5 font-mono text-xs text-center focus:border-purple-500 focus:outline-hidden font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1 text-center truncate text-rose-500">
                          4.2 บัตรเสีย
                        </label>
                        <input
                          type="number"
                          value={selectedStationLocal.ballots_bad}
                          onChange={(e) => handleValueChange(selectedStationId, "ballots_bad", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white p-1.5 font-mono text-xs text-center focus:border-purple-500 focus:outline-hidden"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1 text-center truncate">
                          4.3 ไม่เลือกใคร
                        </label>
                        <input
                          type="number"
                          value={selectedStationLocal.ballots_no_vote}
                          onChange={(e) => handleValueChange(selectedStationId, "ballots_no_vote", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white p-1.5 font-mono text-xs text-center focus:border-purple-500 focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-slate-100 p-3 rounded-xl border border-slate-100">
                      <div>
                        <span className="block font-bold text-slate-500">รวมบัตรที่ใช้ (ข้อ 4):</span>
                        <span className="font-mono text-lg font-black text-slate-800">
                          {selectedStationLocal.ballots_used.toLocaleString()} <span className="text-[10px] text-slate-400 font-normal font-sans">ใบ</span>
                        </span>
                      </div>
                      <div>
                        <span className="block font-bold text-slate-500">บัตรที่เหลือ (ข้อ 5):</span>
                        <span className="font-mono text-lg font-black text-slate-800">
                          {selectedStationLocal.ballots_remaining.toLocaleString()} <span className="text-[10px] text-slate-400 font-normal font-sans">ใบ</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Section B: คะแนนผู้สมัครนายก อบต */}
                <div className="space-y-4">
                  <h4 className="font-display font-bold text-slate-700 border-b border-slate-100 pb-2 flex items-center gap-1 text-sm">
                    <span>🏆 2. คะแนนผู้สมัครนายก อบต.</span>
                  </h4>

                  <div className="space-y-3.5 bg-slate-50/30 border border-slate-100 rounded-xl p-4">
                    {data.candidates.map(candidate => (
                      <div key={candidate.id} className="flex items-center gap-3">
                        <span 
                          className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-white font-mono font-bold text-xs shadow-xs" 
                          style={{ backgroundColor: candidate.color || "#475569" }}
                        >
                          {candidate.id}
                        </span>
                        
                        <div className="flex-1 min-w-0">
                          <p className="font-display text-xs font-bold text-slate-700 truncate">{candidate.name}</p>
                          {candidate.party && <p className="text-[10px] text-slate-400">{candidate.party}</p>}
                        </div>

                        <div className="w-24">
                          <input
                            type="number"
                            value={selectedStationLocal.candidate_votes[candidate.id] || 0}
                            onChange={(e) => handleCandidateVoteChange(selectedStationId, candidate.id, e.target.value)}
                            className="w-full text-center rounded-lg border border-slate-200 bg-white p-2 font-mono text-sm font-bold shadow-xs focus:border-purple-500 focus:outline-hidden"
                          />
                        </div>
                      </div>
                    ))}

                    <div className="flex justify-between items-center border-t border-slate-200/60 pt-3.5 text-xs">
                      <span className="font-bold text-slate-600">คะแนนโหวตรวมผู้สมัคร:</span>
                      <span className="font-mono font-extrabold text-slate-900 text-sm">
                        {data.candidates.reduce((sum, c) => sum + (selectedStationLocal.candidate_votes[c.id] || 0), 0).toLocaleString()} / {selectedStationLocal.ballots_good.toLocaleString()} บัตรดี
                      </span>
                    </div>
                  </div>
                </div>

              </div>

              {/* Bottom Quick Navigation */}
              {(() => {
                const currentIndex = localStations.findIndex(s => s.id === selectedStationId);
                const hasPrev = currentIndex > 0;
                const hasNext = currentIndex < localStations.length - 1;
                
                return (
                  <div className="border-t border-slate-100 pt-4 flex justify-between">
                    <button
                      onClick={() => hasPrev && setSelectedStationId(localStations[currentIndex - 1].id)}
                      disabled={!hasPrev}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      ◀ หน่วยก่อนหน้า
                    </button>
                    <button
                      onClick={() => hasNext && setSelectedStationId(localStations[currentIndex + 1].id)}
                      disabled={!hasNext}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      หน่วยถัดไป ▶
                    </button>
                  </div>
                );
              })()}

            </div>
          )}

        </div>
      )}

    </div>
  );
}
