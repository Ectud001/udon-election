import React, { useState, useEffect } from "react";
import { 
  Users, 
  Settings, 
  Save, 
  Plus, 
  Trash2, 
  Info, 
  Globe, 
  MapPin, 
  Palette, 
  FileText,
  AlertCircle,
  Layers,
  Map
} from "lucide-react";
import { ElectionData, Candidate, District, PollingStation } from "../types";

interface CandidateSettingsViewProps {
  data: ElectionData;
  onUpdateCandidates: (candidates: Candidate[]) => Promise<boolean>;
  onUpdateMeta: (meta: { 
    title: string; 
    subTitle: string; 
    districtName: string;
    electionDate?: string;
    electionTime?: string;
    campaignSlogan?: string;
    ectName?: string;
    ectUrl?: string;
    ectPhone?: string;
  }) => Promise<boolean>;
  onUpdateStructure: (districts: District[], stations: PollingStation[]) => Promise<boolean>;
  isSaving: boolean;
}

export default function CandidateSettingsView({
  data,
  onUpdateCandidates,
  onUpdateMeta,
  onUpdateStructure,
  isSaving
}: CandidateSettingsViewProps) {
  // Meta settings state
  const [title, setTitle] = useState("");
  const [subTitle, setSubTitle] = useState("");
  const [districtName, setDistrictName] = useState("");
  const [electionDate, setElectionDate] = useState("");
  const [electionTime, setElectionTime] = useState("");
  const [campaignSlogan, setCampaignSlogan] = useState("");
  const [ectName, setEctName] = useState("");
  const [ectUrl, setEctUrl] = useState("");
  const [ectPhone, setEctPhone] = useState("");

  // Candidates settings state
  const [candidates, setCandidates] = useState<Candidate[]>([]);

  // Districts & Stations settings state
  const [districts, setDistricts] = useState<District[]>([]);
  const [stations, setStations] = useState<PollingStation[]>([]);

  useEffect(() => {
    setTitle(data.title || "");
    setSubTitle(data.subTitle || "");
    setDistrictName(data.districtName || "");
    setElectionDate(data.electionDate || "");
    setElectionTime(data.electionTime || "");
    setCampaignSlogan(data.campaignSlogan || "");
    setEctName(data.ectName || "");
    setEctUrl(data.ectUrl || "");
    setEctPhone(data.ectPhone || "");
    setCandidates(JSON.parse(JSON.stringify(data.candidates || [])));
    setDistricts(JSON.parse(JSON.stringify(data.districts || [])));
    setStations(JSON.parse(JSON.stringify(data.stations || [])));
  }, [data]);

  // Report Info Save
  const handleMetaSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateMeta({ 
      title, 
      subTitle, 
      districtName,
      electionDate,
      electionTime,
      campaignSlogan,
      ectName,
      ectUrl,
      ectPhone
    });
  };

  // Candidates Handlers
  const handleCandidateChange = (id: number, field: keyof Candidate, value: string) => {
    setCandidates(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  const handleColorChange = (id: number, color: string) => {
    setCandidates(prev => prev.map(c => c.id === id ? { ...c, color } : c));
  };

  const handleAddCandidate = () => {
    const nextId = candidates.length > 0 ? Math.max(...candidates.map(c => c.id)) + 1 : 1;
    const defaultColor = colorPalette[(nextId - 1) % colorPalette.length];
    const newCandidate: Candidate = {
      id: nextId,
      name: `ผู้สมัครหมายเลข ${nextId}`,
      party: "อิสระ",
      color: defaultColor
    };
    setCandidates([...candidates, newCandidate]);
  };

  const handleDeleteCandidate = (id: number) => {
    if (candidates.length <= 1) {
      alert("ต้องมีผู้สมัครในระบบอย่างน้อย 1 ท่าน");
      return;
    }
    if (window.confirm(`คุณแน่ใจที่จะลบผู้สมัครหมายเลข ${id} หรือไม่? คะแนนสะสมของหมายเลขนี้ในทุกหน่วยจะถูกเซ็ตออกเมื่อกดบันทึก`)) {
      setCandidates(candidates.filter(c => c.id !== id));
    }
  };

  const handleCandidateSave = async () => {
    if (candidates.some(c => !c.name.trim())) {
      alert("กรุณากรอกชื่อผู้สมัครให้ครบถ้วนทุกช่อง");
      return;
    }
    await onUpdateCandidates(candidates);
  };

  // Districts Handlers
  const handleAddDistrict = () => {
    const nextId = districts.length > 0 ? Math.max(...districts.map(d => d.id)) + 1 : 1;
    const newDistrict: District = {
      id: nextId,
      name: `เขตเลือกตั้งที่ ${nextId}`
    };
    setDistricts([...districts, newDistrict]);
  };

  const handleDeleteDistrict = (id: number) => {
    if (districts.length <= 1) {
      alert("ต้องมีเขตเลือกตั้งในระบบอย่างน้อย 1 เขต");
      return;
    }
    if (window.confirm(`คุณแน่ใจที่จะลบเขตเลือกตั้งนี้หรือไม่? หน่วยเลือกตั้งที่สังกัดอยู่จะถูกปรับไปสังกัดเขตอื่นๆ โดยอัตโนมัติ`)) {
      const remainingDistricts = districts.filter(d => d.id !== id);
      const fallbackDistrictId = remainingDistricts[0].id;

      // Reassign stations to fallback district
      const updatedStations = stations.map(s => {
        if (s.districtId === id) {
          return { ...s, districtId: fallbackDistrictId };
        }
        return s;
      });

      setDistricts(remainingDistricts);
      setStations(updatedStations);
    }
  };

  const handleDistrictNameChange = (id: number, name: string) => {
    setDistricts(prev => prev.map(d => d.id === id ? { ...d, name } : d));
  };

  // Stations Handlers
  const handleAddStation = () => {
    const nextId = stations.length > 0 ? Math.max(...stations.map(s => s.id)) + 1 : 1;
    const defaultDistrictId = districts.length > 0 ? districts[0].id : 1;

    // Create empty candidate votes
    const candidateVotes: { [candidateId: number]: number } = {};
    candidates.forEach(c => {
      candidateVotes[c.id] = 0;
    });

    const newStation: PollingStation = {
      id: nextId,
      name: `หน่วยเลือกตั้งที่ ${nextId}`,
      districtId: defaultDistrictId,
      voters: 300,
      voted: 0,
      ballots_received: 320,
      ballots_used: 0,
      ballots_good: 0,
      ballots_bad: 0,
      ballots_no_vote: 0,
      ballots_remaining: 320,
      candidate_votes: candidateVotes
    };
    setStations([...stations, newStation]);
  };

  const handleDeleteStation = (id: number) => {
    if (stations.length <= 1) {
      alert("ต้องมีหน่วยเลือกตั้งในระบบอย่างน้อย 1 หน่วย");
      return;
    }
    if (window.confirm(`คุณแน่ใจที่จะลบหน่วยเลือกตั้งที่ ${id} หรือไม่? ข้อมูลสถิติและคะแนนในหน่วยนี้จะถูกลบออกถาวรเมื่อกดบันทึก`)) {
      setStations(stations.filter(s => s.id !== id));
    }
  };

  const handleStationFieldChange = (id: number, field: keyof PollingStation, value: any) => {
    setStations(prev => prev.map(s => {
      if (s.id === id) {
        if (field === "districtId") {
          return { ...s, districtId: Number(value) };
        }
        if (field === "name") {
          return { ...s, name: String(value) };
        }
        // numbers
        const numVal = Math.max(0, parseInt(value) || 0);
        return { ...s, [field]: numVal };
      }
      return s;
    }));
  };

  const handleStructureSave = async () => {
    if (districts.some(d => !d.name.trim())) {
      alert("กรุณากรอกชื่อเขตเลือกตั้งให้ครบถ้วนทุกช่อง");
      return;
    }
    if (stations.some(s => !s.name.trim())) {
      alert("กรุณากรอกชื่อหน่วยเลือกตั้งให้ครบถ้วนทุกช่อง");
      return;
    }
    await onUpdateStructure(districts, stations);
  };

  // Predefined color palette for election candidate themes
  const colorPalette = [
    "#FBBF24", // Yellow
    "#8B5CF6", // Purple
    "#F97316", // Orange
    "#10B981", // Green
    "#06B6D4", // Cyan
    "#3B82F6", // Blue
    "#EC4899", // Pink
    "#EF4444", // Red
    "#64748B"  // Slate
  ];

  return (
    <div className="space-y-6">
      
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN: Report Info Settings & Districts Management */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Card 1: Meta Settings */}
          <div className="bg-white border border-slate-100 rounded-2xl shadow-xs p-6 space-y-6">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <Settings className="h-5 w-5 text-slate-500" />
              <h3 className="font-display text-base font-bold text-slate-800">ตั้งค่าหัวข้อรายงานผล</h3>
            </div>

            <form onSubmit={handleMetaSave} className="space-y-4 font-sans">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  หัวข้อรายงานหลัก
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 p-2 text-sm shadow-inner focus:border-purple-500 focus:outline-hidden font-bold"
                  placeholder="หัวข้อรายงานหลัก..."
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  ตำแหน่ง / รายการเลือกตั้ง
                </label>
                <input
                  type="text"
                  value={subTitle}
                  onChange={(e) => setSubTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 p-2 text-sm shadow-inner focus:border-purple-500 focus:outline-hidden"
                  placeholder="ตำแหน่งเลือกตั้ง..."
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  เขตพื้นที่ / หน่วยที่ตั้งรวม
                </label>
                <input
                  type="text"
                  value={districtName}
                  onChange={(e) => setDistrictName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 p-2 text-sm shadow-inner focus:border-purple-500 focus:outline-hidden"
                  placeholder="เขตการทำงาน..."
                  required
                />
              </div>

              <div className="border-t border-slate-100 pt-3 space-y-3">
                <p className="text-xs font-bold text-indigo-600">📅 กำหนดการและแคมเปญ</p>
                
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-0.5">
                      วันที่เลือกตั้ง
                    </label>
                    <input
                      type="text"
                      value={electionDate}
                      onChange={(e) => setElectionDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 p-2 text-xs shadow-inner focus:border-purple-500 focus:outline-hidden font-semibold"
                      placeholder="เช่น 11 ม.ค. 69"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-0.5">
                      เวลาเลือกตั้ง
                    </label>
                    <input
                      type="text"
                      value={electionTime}
                      onChange={(e) => setElectionTime(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 p-2 text-xs shadow-inner focus:border-purple-500 focus:outline-hidden"
                      placeholder="เช่น เวลา 08:00 - 17:00 น."
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-0.5">
                    สโลแกน / แฮชแท็กแคมเปญ
                  </label>
                  <input
                    type="text"
                    value={campaignSlogan}
                    onChange={(e) => setCampaignSlogan(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 p-2 text-xs shadow-inner focus:border-purple-500 focus:outline-hidden text-amber-600 font-bold"
                    placeholder="เช่น #อุดรธานีร่วมใจ พลังใหม่พัฒนา"
                  />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3 space-y-3">
                <p className="text-xs font-bold text-emerald-600">🏢 ข้อมูลสำนักงาน กกต. ประจำจังหวัด</p>
                
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-0.5">
                    ชื่อหน่วยงาน/สำนักงาน กกต.
                  </label>
                  <input
                    type="text"
                    value={ectName}
                    onChange={(e) => setEctName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 p-2 text-xs shadow-inner focus:border-purple-500 focus:outline-hidden font-semibold"
                    placeholder="เช่น สำนักงานคณะกรรมการการเลือกตั้ง..."
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-0.5">
                    ลิงก์เว็บไซต์ (URL)
                  </label>
                  <input
                    type="text"
                    value={ectUrl}
                    onChange={(e) => setEctUrl(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 p-2 text-xs shadow-inner focus:border-purple-500 focus:outline-hidden font-mono"
                    placeholder="เช่น https://www.ect.go.th/th/udonthani"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-0.5">
                    เบอร์โทรศัพท์ติดต่อ
                  </label>
                  <input
                    type="text"
                    value={ectPhone}
                    onChange={(e) => setEctPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 p-2 text-xs shadow-inner focus:border-purple-500 focus:outline-hidden"
                    placeholder="เช่น 042 211 116-7"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full inline-flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg px-4 py-2.5 text-xs font-bold shadow-xs cursor-pointer transition-colors"
              >
                <Save className="h-4 w-4" />
                บันทึกหัวข้อและตั้งค่าทั้งหมด
              </button>
            </form>
          </div>

          {/* Card 2: Districts Management */}
          <div className="bg-white border border-slate-100 rounded-2xl shadow-xs p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <Map className="h-5 w-5 text-indigo-600" />
                <div>
                  <h3 className="font-display text-base font-bold text-slate-800">จัดการเขตเลือกตั้ง ({districts.length} เขต)</h3>
                  <p className="text-[10px] text-slate-400">เพิ่ม/ลดจำนวนเขตเลือกตั้ง</p>
                </div>
              </div>

              <button
                onClick={handleAddDistrict}
                className="inline-flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                เพิ่มเขต
              </button>
            </div>

            <div className="space-y-2.5 max-h-[250px] overflow-y-auto pr-1">
              {districts.map((d) => (
                <div key={d.id} className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="font-mono font-bold text-xs text-indigo-600 bg-indigo-50 px-2 py-1 rounded">
                    ID {d.id}
                  </span>
                  <input
                    type="text"
                    value={d.name}
                    onChange={(e) => handleDistrictNameChange(d.id, e.target.value)}
                    className="flex-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs focus:border-indigo-500 focus:outline-hidden font-bold"
                    placeholder="ชื่อเขตเลือกตั้ง..."
                  />
                  <button
                    onClick={() => handleDeleteDistrict(d.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors"
                    title="ลบเขตเลือกตั้ง"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="bg-sky-50 border border-sky-100 rounded-xl p-3 flex items-start gap-2 text-[11px] text-sky-800">
              <Info className="h-4 w-4 text-sky-500 flex-shrink-0 mt-0.5" />
              <p className="font-sans leading-normal">
                เมื่อลบเขตเลือกตั้ง หน่วยย่อยที่เคยสังกัดเขตดังกล่าว จะถูกย้ายไปสังกัดเขตแรกโดยอัตโนมัติ เพื่อป้องกันข้อมูลคลาดเคลื่อน
              </p>
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: Candidates Settings */}
        <div className="lg:col-span-7 bg-white border border-slate-100 rounded-2xl shadow-xs p-6 space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-purple-600" />
              <div>
                <h3 className="font-display text-base font-bold text-slate-800">จัดการผู้สมัครรับเลือกตั้ง ({candidates.length} ท่าน)</h3>
                <p className="text-xs text-slate-400">เพิ่ม ลด ปรับสี และรายชื่อหมายเลขผู้สมัคร</p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleAddCandidate}
                className="inline-flex items-center gap-1 bg-purple-50 hover:bg-purple-100 text-purple-600 rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                เพิ่มผู้สมัคร
              </button>
              
              <button
                onClick={handleCandidateSave}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg px-3 py-1.5 text-xs font-bold shadow-xs cursor-pointer transition-colors"
              >
                <Save className="h-3.5 w-3.5" />
                บันทึกรายชื่อผู้สมัคร
              </button>
            </div>
          </div>

          {/* Candidates List Form */}
          <div className="space-y-3.5 max-h-[500px] overflow-y-auto pr-1">
            {candidates.map((c) => (
              <div 
                key={c.id}
                className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-3.5 bg-slate-50/50 rounded-xl border border-slate-100 relative group"
              >
                {/* Candidate Number Bubble */}
                <div 
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white font-mono font-bold text-sm shadow-xs flex-shrink-0" 
                  style={{ backgroundColor: c.color || "#475569" }}
                >
                  {c.id}
                </div>

                {/* Name Input */}
                <div className="flex-1 min-w-0 w-full">
                  <label className="block text-[10px] font-bold text-slate-400 mb-0.5">ชื่อ-นามสกุล ผู้สมัคร</label>
                  <input
                    type="text"
                    value={c.name}
                    onChange={(e) => handleCandidateChange(c.id, "name", e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white p-1.5 text-xs font-bold focus:border-purple-500 focus:outline-hidden"
                    placeholder="ชื่อ-นามสกุล..."
                  />
                </div>

                {/* Party / Team Input */}
                <div className="flex-1 min-w-0 w-full">
                  <label className="block text-[10px] font-bold text-slate-400 mb-0.5">กลุ่มการเมือง / สังกัด</label>
                  <input
                    type="text"
                    value={c.party || ""}
                    onChange={(e) => handleCandidateChange(c.id, "party", e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white p-1.5 text-xs focus:border-purple-500 focus:outline-hidden"
                    placeholder="พรรคหรือสังกัด..."
                  />
                </div>

                {/* Color Selector */}
                <div className="flex-shrink-0">
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">สีประจำตัว</label>
                  <div className="flex items-center gap-1">
                    {colorPalette.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => handleColorChange(c.id, color)}
                        className={`h-4 w-4 rounded-full border transition-all ${
                          c.color === color ? "border-slate-800 scale-110 shadow-xs" : "border-transparent"
                        }`}
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ))}
                  </div>
                </div>

                {/* Delete button */}
                <button
                  onClick={() => handleDeleteCandidate(c.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 self-end sm:self-center transition-colors"
                  title="ลบผู้สมัคร"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 flex items-start gap-2 text-xs text-amber-800">
            <AlertCircle className="h-4.5 w-4.5 text-amber-500 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold">ข้อควรระวังในการเพิ่ม/ลบผู้สมัคร</span>
              <p className="text-amber-700/90 font-sans leading-relaxed">
                การลบผู้สมัคร คะแนนสะสมและชื่อผู้สมัครนั้นจะถูกล้างออกจากบอร์ดเลือกตั้งทันที การเพิ่มผู้สมัครจะทำการเปิดฟิลด์คะแนนในหน้าบันทึกของทุกหน่วยเลือกตั้งเป็น 0 เสมอ
              </p>
            </div>
          </div>
        </div>

      </div>

      {/* FULL ROW: Polling Stations Management */}
      <div className="bg-white border border-slate-100 rounded-2xl shadow-xs p-6 space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="font-display text-base font-bold text-slate-800">จัดการหน่วยเลือกตั้งย่อย ({stations.length} หน่วย)</h3>
              <p className="text-xs text-slate-400">เพิ่ม/ลดหน่วยเลือกตั้งย่อย กำหนดการจับคู่เขต และตั้งค่าผู้มีสิทธิ์เลือกตั้งเริ่มต้น</p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleAddStation}
              className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              เพิ่มหน่วยเลือกตั้งใหม่
            </button>
            <button
              onClick={handleStructureSave}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-3 py-1.5 text-xs font-bold shadow-xs cursor-pointer transition-colors"
            >
              <Save className="h-3.5 w-3.5" />
              บันทึกโครงสร้างเขตและหน่วยเลือกตั้ง
            </button>
          </div>
        </div>

        {/* Polling Stations Spreadsheet Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-left text-xs text-slate-600 min-w-[800px]">
            <thead>
              <tr className="bg-slate-50 text-slate-700 font-display font-bold border-b border-slate-200">
                <th className="p-3 w-20">ID</th>
                <th className="p-3 w-56">ชื่อหน่วยเลือกตั้ง</th>
                <th className="p-3 w-56">สังกัดเขตเลือกตั้ง</th>
                <th className="p-3 w-40">จำนวนผู้มีสิทธิ์ (คน)</th>
                <th className="p-3 w-40">จำนวนบัตรรับมา (ใบ)</th>
                <th className="p-3 w-20 text-center">ดำเนินการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stations.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/50">
                  <td className="p-3 font-mono font-bold text-slate-800">
                    #{s.id}
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={s.name}
                      onChange={(e) => handleStationFieldChange(s.id, "name", e.target.value)}
                      className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs font-bold focus:border-emerald-500 focus:outline-hidden"
                      placeholder="เช่น หน่วยเลือกตั้งที่..."
                    />
                  </td>
                  <td className="p-2">
                    <select
                      value={s.districtId}
                      onChange={(e) => handleStationFieldChange(s.id, "districtId", e.target.value)}
                      className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs focus:border-emerald-500 focus:outline-hidden font-semibold text-slate-700 bg-white"
                    >
                      {districts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={s.voters}
                      onChange={(e) => handleStationFieldChange(s.id, "voters", e.target.value)}
                      className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs font-mono text-center focus:border-emerald-500 focus:outline-hidden"
                      min={0}
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={s.ballots_received}
                      onChange={(e) => handleStationFieldChange(s.id, "ballots_received", e.target.value)}
                      className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs font-mono text-center focus:border-emerald-500 focus:outline-hidden"
                      min={0}
                    />
                  </td>
                  <td className="p-2 text-center">
                    <button
                      onClick={() => handleDeleteStation(s.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                      title="ลบหน่วยเลือกตั้ง"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="text-[11px] text-slate-400 flex items-center gap-1.5 bg-slate-50 p-3 rounded-lg border border-slate-150">
          <Info className="h-4.5 w-4.5 text-emerald-500 flex-shrink-0" />
          <span>
            <strong>คำแนะนำในการจัดเก็บ:</strong> เมื่อทำการ เพิ่ม/ลด เขตหรือหน่วยเลือกตั้งเสร็จเรียบร้อยแล้ว กรุณากดปุ่ม <strong>"บันทึกโครงสร้างเขตและหน่วยเลือกตั้ง"</strong> ที่อยู่มุมขวาบน เพื่อนำโครงสร้างใหม่ไปเผยแพร่ในหน้าบอร์ดและหน้ากรอกคะแนนเรียลไทม์
          </span>
        </div>

      </div>

    </div>
  );
}
