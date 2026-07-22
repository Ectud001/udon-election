import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

interface Candidate {
  id: number;
  name: string;
  party?: string;
  color?: string;
}

interface District {
  id: number;
  name: string;
}

interface PollingStation {
  id: number; // 1 to 10
  name: string; // e.g. "หน่วยเลือกตั้งที่ 1"
  districtId: number; // reference to District.id
  voters: number; // จำนวนผู้มีสิทธิเลือกตั้ง
  voted: number; // จำนวนผู้มีสิทธิที่มาแสดงตน
  ballots_received: number; // จำนวนบัตรเลือกตั้งที่ได้รับมา
  ballots_used: number; // จำนวนบัตรเลือกตั้งที่ใช้
  ballots_good: number; // จำนวนบัตรดี
  ballots_bad: number; // จำนวนบัตรเสีย
  ballots_no_vote: number; // จำนวนบัตรไม่เลือกผู้ใด
  ballots_remaining: number; // จำนวนบัตรที่เหลือ
  candidate_votes: { [candidateId: number]: number }; // คะแนนแต่ละผู้สมัคร
}

interface ElectionData {
  title: string;
  subTitle: string;
  districtName: string;
  candidates: Candidate[];
  stations: PollingStation[];
  districts: District[];
  electionDate?: string;
  electionTime?: string;
  campaignSlogan?: string;
  ectName?: string;
  ectUrl?: string;
  ectPhone?: string;
}

const DATA_FILE = path.join(process.cwd(), "election_data.json");

// Default initial data that matches the screenshot perfectly
const DEFAULT_DATA: ElectionData = {
  title: "รายงานผลคะแนนเลือกตั้ง (อย่างไม่เป็นทางการ)",
  subTitle: "การเลือกตั้งนายกองค์การบริหารส่วนตำบล A",
  districtName: "อำเภอเมืองอุดรธานี จังหวัดอุดรธานี",
  electionDate: "11 ม.ค. 69",
  electionTime: "เวลา 08:00 - 17:00 น.",
  campaignSlogan: "#อุดรธานีร่วมใจ พลังใหม่พัฒนา",
  ectName: "สำนักงานคณะกรรมการการเลือกตั้งประจำจังหวัดอุดรธานี",
  ectUrl: "https://www.ect.go.th/th/udonthani",
  ectPhone: "042 211 116-7",
  candidates: [
    { id: 1, name: "นายก 1", party: "กลุ่มร่วมใจพัฒนา", color: "#FBBF24" }, // Yellow
    { id: 2, name: "นายก 2", party: "กลุ่มก้าวหน้าท้องถิ่น", color: "#8B5CF6" }, // Purple
    { id: 3, name: "นายก 3", party: "กลุ่มรักบ้านเกิด", color: "#F97316" }, // Orange
    { id: 4, name: "นายก 4", party: "กลุ่มพัฒนาคุณธรรม", color: "#10B981" }, // Green
    { id: 5, name: "นายก 5", party: "อิสระ", color: "#06B6D4" } // Cyan
  ],
  districts: [
    { id: 1, name: "เขตเลือกตั้งที่ 1" },
    { id: 2, name: "เขตเลือกตั้งที่ 2" }
  ],
  stations: [
    {
      id: 1,
      name: "หน่วยเลือกตั้งที่ 1",
      districtId: 1,
      voters: 300,
      voted: 250,
      ballots_received: 320,
      ballots_used: 250,
      ballots_good: 230,
      ballots_bad: 5,
      ballots_no_vote: 15,
      ballots_remaining: 70,
      candidate_votes: { 1: 150, 2: 40, 3: 10, 4: 20, 5: 5 }
    },
    {
      id: 2,
      name: "หน่วยเลือกตั้งที่ 2",
      districtId: 1,
      voters: 300,
      voted: 200,
      ballots_received: 320,
      ballots_used: 200,
      ballots_good: 180,
      ballots_bad: 6,
      ballots_no_vote: 14,
      ballots_remaining: 120,
      candidate_votes: { 1: 120, 2: 15, 3: 10, 4: 15, 5: 20 }
    },
    {
      id: 3,
      name: "หน่วยเลือกตั้งที่ 3",
      districtId: 1,
      voters: 400,
      voted: 330,
      ballots_received: 420,
      ballots_used: 330,
      ballots_good: 310,
      ballots_bad: 7,
      ballots_no_vote: 13,
      ballots_remaining: 90,
      candidate_votes: { 1: 20, 2: 10, 3: 250, 4: 20, 5: 10 }
    },
    {
      id: 4,
      name: "หน่วยเลือกตั้งที่ 4",
      districtId: 1,
      voters: 800,
      voted: 700,
      ballots_received: 820,
      ballots_used: 700,
      ballots_good: 680,
      ballots_bad: 8,
      ballots_no_vote: 12,
      ballots_remaining: 120,
      candidate_votes: { 1: 500, 2: 100, 3: 50, 4: 30, 5: 0 }
    },
    {
      id: 5,
      name: "หน่วยเลือกตั้งที่ 5",
      districtId: 1,
      voters: 150,
      voted: 140,
      ballots_received: 170,
      ballots_used: 140,
      ballots_good: 120,
      ballots_bad: 9,
      ballots_no_vote: 11,
      ballots_remaining: 30,
      candidate_votes: { 1: 100, 2: 5, 3: 5, 4: 0, 5: 10 }
    },
    {
      id: 6,
      name: "หน่วยเลือกตั้งที่ 6",
      districtId: 2,
      voters: 250,
      voted: 200,
      ballots_received: 270,
      ballots_used: 200,
      ballots_good: 180,
      ballots_bad: 5,
      ballots_no_vote: 15,
      ballots_remaining: 70,
      candidate_votes: { 1: 150, 2: 20, 3: 5, 4: 5, 5: 0 }
    },
    {
      id: 7,
      name: "หน่วยเลือกตั้งที่ 7",
      districtId: 2,
      voters: 300,
      voted: 250,
      ballots_received: 320,
      ballots_used: 250,
      ballots_good: 230,
      ballots_bad: 8,
      ballots_no_vote: 12,
      ballots_remaining: 70,
      candidate_votes: { 1: 20, 2: 150, 3: 15, 4: 20, 5: 25 }
    },
    {
      id: 8,
      name: "หน่วยเลือกตั้งที่ 8",
      districtId: 2,
      voters: 200,
      voted: 160,
      ballots_received: 220,
      ballots_used: 160,
      ballots_good: 140,
      ballots_bad: 9,
      ballots_no_vote: 11,
      ballots_remaining: 60,
      candidate_votes: { 1: 120, 2: 5, 3: 10, 4: 0, 5: 5 }
    },
    {
      id: 9,
      name: "หน่วยเลือกตั้งที่ 9",
      districtId: 2,
      voters: 190,
      voted: 170,
      ballots_received: 210,
      ballots_used: 170,
      ballots_good: 160,
      ballots_bad: 2,
      ballots_no_vote: 8,
      ballots_remaining: 40,
      candidate_votes: { 1: 140, 2: 5, 3: 5, 4: 10, 5: 0 }
    },
    {
      id: 10,
      name: "หน่วยเลือกตั้งที่ 10",
      districtId: 2,
      voters: 110,
      voted: 100,
      ballots_received: 130,
      ballots_used: 100,
      ballots_good: 80,
      ballots_bad: 3,
      ballots_no_vote: 17,
      ballots_remaining: 30,
      candidate_votes: { 1: 20, 2: 20, 3: 20, 4: 0, 5: 20 }
    }
  ]
};

// Load data from file, or use default
let electionData: ElectionData = DEFAULT_DATA;
try {
  if (fs.existsSync(DATA_FILE)) {
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    electionData = JSON.parse(raw);
    
    // MIGRATION: Ensure districts exist
    if (!electionData.districts) {
      electionData.districts = [
        { id: 1, name: "เขตเลือกตั้งที่ 1" },
        { id: 2, name: "เขตเลือกตั้งที่ 2" }
      ];
    }
    // MIGRATION: Ensure districtId exist on stations
    if (electionData.stations) {
      electionData.stations = electionData.stations.map((s, idx) => ({
        ...s,
        districtId: s.districtId || (idx < 5 ? 1 : 2)
      }));
    }
    // MIGRATION: Ensure new date and organization fields exist
    if (!electionData.electionDate) electionData.electionDate = "11 ม.ค. 69";
    if (!electionData.electionTime) electionData.electionTime = "เวลา 08:00 - 17:00 น.";
    if (!electionData.campaignSlogan || electionData.campaignSlogan.includes("ลำพูน")) {
      electionData.campaignSlogan = "#อุดรธานีร่วมใจ พลังใหม่พัฒนา";
    }
    if (!electionData.ectName || electionData.ectName.includes("ลำพูน")) {
      electionData.ectName = "สำนักงานคณะกรรมการการเลือกตั้งประจำจังหวัดอุดรธานี";
    }
    if (!electionData.ectUrl || electionData.ectUrl.includes("lamphun")) {
      electionData.ectUrl = "https://www.ect.go.th/th/udonthani";
    }
    if (!electionData.ectPhone || electionData.ectPhone.includes("053")) {
      electionData.ectPhone = "042 211 116-7";
    }
    if (electionData.districtName && electionData.districtName.includes("ลำพูน")) {
      electionData.districtName = "อำเภอเมืองอุดรธานี จังหวัดอุดรธานี";
    }
    
    // Save migrated data to persist
    fs.writeFileSync(DATA_FILE, JSON.stringify(electionData, null, 2), "utf-8");
  } else {
    fs.writeFileSync(DATA_FILE, JSON.stringify(DEFAULT_DATA, null, 2), "utf-8");
  }
} catch (err) {
  console.error("Failed to read/write data file, using in-memory default", err);
}


function saveData() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(electionData, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to save data file", err);
  }
}

// SSE Clients
let clients: any[] = [];

function notifyClients() {
  const payload = JSON.stringify({ type: "UPDATE", data: electionData });
  clients.forEach((client) => {
    client.write(`data: ${payload}\n\n`);
  });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route: Health
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // API Route: Get all election data
  app.get("/api/election", (req, res) => {
    res.json(electionData);
  });

  // API Route: Update a single polling station
  app.post("/api/election/station", (req, res) => {
    const { stationId, data } = req.body;
    
    if (stationId === undefined || !data) {
      return res.status(400).json({ error: "Missing stationId or data" });
    }

    const index = electionData.stations.findIndex((s) => s.id === Number(stationId));
    if (index === -1) {
      return res.status(404).json({ error: `Station ID ${stationId} not found` });
    }

    // Update the station details (ensure types are correctly preserved as numbers)
    electionData.stations[index] = {
      ...electionData.stations[index],
      voters: Number(data.voters) || 0,
      voted: Number(data.voted) || 0,
      ballots_received: Number(data.ballots_received) || 0,
      ballots_used: Number(data.ballots_used) || 0,
      ballots_good: Number(data.ballots_good) || 0,
      ballots_bad: Number(data.ballots_bad) || 0,
      ballots_no_vote: Number(data.ballots_no_vote) || 0,
      ballots_remaining: Number(data.ballots_remaining) || 0,
      candidate_votes: data.candidate_votes || {}
    };

    saveData();
    notifyClients();

    res.json({ success: true, message: `Updated station ${stationId} successfully`, data: electionData.stations[index] });
  });

  // API Route: Update candidates configuration (names/colors/parties) (supports additions/removals)
  app.post("/api/election/candidates", (req, res) => {
    const { candidates } = req.body;
    if (!Array.isArray(candidates)) {
      return res.status(400).json({ error: "Candidates must be an array" });
    }

    electionData.candidates = candidates.map((c: any) => ({
      id: Number(c.id),
      name: String(c.name),
      party: c.party ? String(c.party) : undefined,
      color: c.color ? String(c.color) : undefined
    }));

    // Post-update: ensure all station candidate_votes keys match the updated candidate IDs exactly
    const activeCandidateIds = electionData.candidates.map(c => c.id);
    electionData.stations.forEach(station => {
      if (!station.candidate_votes) {
        station.candidate_votes = {};
      }
      // Initialize new candidates to 0
      activeCandidateIds.forEach(cid => {
        if (station.candidate_votes[cid] === undefined) {
          station.candidate_votes[cid] = 0;
        }
      });
      // Delete old candidates that are no longer active
      Object.keys(station.candidate_votes).forEach(key => {
        const cid = Number(key);
        if (!activeCandidateIds.includes(cid)) {
          delete station.candidate_votes[cid];
        }
      });
    });

    saveData();
    notifyClients();

    res.json({ success: true, data: electionData.candidates });
  });

  // API Route: Update full election structure (districts and polling stations list)
  app.post("/api/election/structure", (req, res) => {
    const { districts, stations } = req.body;
    
    if (districts && Array.isArray(districts)) {
      electionData.districts = districts.map((d: any) => ({
        id: Number(d.id),
        name: String(d.name)
      }));
    }

    if (stations && Array.isArray(stations)) {
      electionData.stations = stations.map((s: any) => {
        // Find existing station to keep votes and details, or initialize defaults
        const existing = electionData.stations.find(es => es.id === Number(s.id));
        
        const candidateVotes: { [candidateId: number]: number } = {};
        electionData.candidates.forEach(c => {
          candidateVotes[c.id] = existing ? (existing.candidate_votes[c.id] || 0) : 0;
        });

        return {
          id: Number(s.id),
          name: String(s.name),
          districtId: Number(s.districtId) || 1,
          voters: existing ? Number(existing.voters) : 100,
          voted: existing ? Number(existing.voted) : 0,
          ballots_received: existing ? Number(existing.ballots_received) : 120,
          ballots_used: existing ? Number(existing.ballots_used) : 0,
          ballots_good: existing ? Number(existing.ballots_good) : 0,
          ballots_bad: existing ? Number(existing.ballots_bad) : 0,
          ballots_no_vote: existing ? Number(existing.ballots_no_vote) : 0,
          ballots_remaining: existing ? Number(existing.ballots_remaining) : 120,
          candidate_votes: existing ? { ...existing.candidate_votes } : candidateVotes
        };
      });
    }

    saveData();
    notifyClients();

    res.json({ success: true, data: { districts: electionData.districts, stations: electionData.stations } });
  });


  // API Route: Update global headers (title/subtitle/district, election dates, and ect info)
  app.post("/api/election/meta", (req, res) => {
    const { 
      title, 
      subTitle, 
      districtName, 
      electionDate, 
      electionTime, 
      campaignSlogan, 
      ectName, 
      ectUrl, 
      ectPhone 
    } = req.body;
    
    if (title !== undefined) electionData.title = String(title);
    if (subTitle !== undefined) electionData.subTitle = String(subTitle);
    if (districtName !== undefined) electionData.districtName = String(districtName);
    if (electionDate !== undefined) electionData.electionDate = String(electionDate);
    if (electionTime !== undefined) electionData.electionTime = String(electionTime);
    if (campaignSlogan !== undefined) electionData.campaignSlogan = String(campaignSlogan);
    if (ectName !== undefined) electionData.ectName = String(ectName);
    if (ectUrl !== undefined) electionData.ectUrl = String(ectUrl);
    if (ectPhone !== undefined) electionData.ectPhone = String(ectPhone);

    saveData();
    notifyClients();

    res.json({ 
      success: true, 
      data: { 
        title: electionData.title, 
        subTitle: electionData.subTitle, 
        districtName: electionData.districtName,
        electionDate: electionData.electionDate,
        electionTime: electionData.electionTime,
        campaignSlogan: electionData.campaignSlogan,
        ectName: electionData.ectName,
        ectUrl: electionData.ectUrl,
        ectPhone: electionData.ectPhone
      } 
    });
  });

  // API Route: Reset to defaults
  app.post("/api/election/reset", (req, res) => {
    electionData = JSON.parse(JSON.stringify(DEFAULT_DATA));
    saveData();
    notifyClients();
    res.json({ success: true, message: "Reset to default Thai template successfully", data: electionData });
  });

  // SSE Stream Endpoint: Multi-user real-time sync
  app.get("/api/realtime", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    // Immediately send the current state to the connecting client
    const initialPayload = JSON.stringify({ type: "INIT", data: electionData });
    res.write(`data: ${initialPayload}\n\n`);

    clients.push(res);

    // Periodic heartbeat to prevent proxies/gateways from timing out the idle stream
    const heartbeatInterval = setInterval(() => {
      res.write(": ping\n\n");
    }, 15000);

    req.on("close", () => {
      clearInterval(heartbeatInterval);
      clients = clients.filter((client) => client !== res);
    });
  });

  // Serve static assets in production, otherwise Vite development server
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Election Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
