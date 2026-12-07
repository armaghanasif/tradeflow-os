(function () {
  const STORAGE_KEY = "tradeflow_demo_v2";

  const INITIAL_STATE = {
    routeOptimized: false,
    techs: [
      { id: "t1", name: "Marcus Chen", role: "Lead HVAC Specialist", status: "En Route", x: 165, y: 118, color: "#0284c7", rating: "4.98" },
      { id: "t2", name: "Elena Rostova", role: "Master Electrician", status: "On Site", x: 315, y: 185, color: "#0f766e", rating: "4.96" },
      { id: "t3", name: "Devon Brooks", role: "Plumbing & Hydronics", status: "Available", x: 110, y: 230, color: "#059669", rating: "4.95" },
      { id: "t4", name: "Sadia Tariq", role: "Commercial Controls", status: "En Route", x: 390, y: 92, color: "#b45309", rating: "5.00" }
    ],
    jobs: [
      {
        id: "TF-1042",
        customer: "Northside Dental Clinic",
        service: "Commercial HVAC Compressor Repair",
        address: "410 Market St, Suite 200",
        amount: 1450,
        status: "en_route",
        priority: "urgent",
        paid: true,
        techId: "t1",
        eta: "12 mins away",
        startHour: 9,
        duration: 2.5,
        mapX: 235,
        mapY: 90,
        notes: "Roof access code #4419. Compressor tripping high-pressure switch."
      },
      {
        id: "TF-1043",
        customer: "Briarwood Bistro",
        service: "3-Phase Panel Inspection & Load Balance",
        address: "88 Cedar Blvd",
        amount: 875,
        status: "in_progress",
        priority: "vip",
        paid: true,
        techId: "t2",
        eta: "On site now",
        startHour: 10,
        duration: 2,
        mapX: 345,
        mapY: 160,
        notes: "Kitchen sub-panel thermal scan + breaker torque verification."
      },
      {
        id: "TF-1044",
        customer: "Sarah Jenkins",
        service: "Tankless Water Heater Replacement",
        address: "1920 Pineview Ln",
        amount: 2200,
        status: "quoted",
        priority: "standard",
        paid: false,
        techId: "t3",
        eta: "Pending quote approval",
        startHour: 13,
        duration: 3,
        mapX: 160,
        mapY: 215,
        notes: "Includes Navien NPE-240A2 unit, expansion tank, and vent retrofit."
      },
      {
        id: "TF-1045",
        customer: "Meridian Cold Storage",
        service: "BMS Temperature Sensor Calibration",
        address: "715 Dockside Pkwy",
        amount: 1180,
        status: "en_route",
        priority: "vip",
        paid: true,
        techId: "t4",
        eta: "19 mins away",
        startHour: 11.5,
        duration: 2,
        mapX: 430,
        mapY: 130,
        notes: "Zone 3 glycol loop drifting +1.8°F; recalibrate Modbus transmitters."
      },
      {
        id: "TF-1041",
        customer: "Summit Fitness Club",
        service: "Locker Room Valve & Pressure Audit",
        address: "550 Harbor Way",
        amount: 640,
        status: "completed",
        priority: "standard",
        paid: true,
        techId: "t3",
        eta: "Completed at 11:20 AM",
        startHour: 8,
        duration: 1.5,
        mapX: 90,
        mapY: 145,
        notes: "Replaced 2 mixing valves; pressure stabilized at 58 PSI."
      }
    ],
    smsLog: [
      { time: "09:38 AM", to: "Northside Dental", body: "Apex Field: Marcus Chen is 12 mins away. Track live arrival: trdf.io/1042" },
      { time: "09:15 AM", to: "Meridian Cold Storage", body: "Apex Field: Sadia Tariq dispatched for Zone 3 BMS calibration. ETA 19 mins." },
      { time: "08:52 AM", to: "Sarah Jenkins", body: "Your fixed quote ($2,200) for Tankless Water Heater is ready: trdf.io/1044" }
    ]
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : structuredClone(INITIAL_STATE);
    } catch {
      return structuredClone(INITIAL_STATE);
    }
  }

  let state = loadState();
  let activeTab = "command";
  let activeFilter = "all";
  let searchQuery = "";
  let selectedTechId = null;
  let selectedCustomerJobId = state.jobs[0]?.id || "";
  let drawerJobId = null;

  const STATUS_META = {
    quoted: { label: "Quoted", next: "en_route", nextLabel: "Dispatch" },
    en_route: { label: "En Route", next: "in_progress", nextLabel: "Start Work" },
    in_progress: { label: "In Progress", next: "completed", nextLabel: "Complete" },
    completed: { label: "Completed", next: null, nextLabel: null }
  };

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }

  function showToast(message) {
    const stack = document.getElementById("toastStack");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function getTech(id) {
    return state.techs.find(t => t.id === id) || state.techs[0];
  }

  function renderClock() {
    const now = new Date();
    const days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const hrs = now.getHours();
    const mins = String(now.getMinutes()).padStart(2, "0");
    const ampm = hrs >= 12 ? "PM" : "AM";
    const h12 = hrs % 12 || 12;
    document.getElementById("liveClock").textContent = `${days[now.getDay()]} · ${String(h12).padStart(2, "0")}:${mins} ${ampm}`;
  }

  function renderKPIs() {
    const activeCount = state.jobs.filter(j => j.status !== "completed").length;
    const collected = state.jobs.filter(j => j.paid).reduce((s, j) => s + j.amount, 0);
    const pending = state.jobs.filter(j => !j.paid).reduce((s, j) => s + j.amount, 0);
    document.getElementById("navActiveCount").textContent = String(activeCount);

    document.getElementById("kpiGrid").innerHTML = `
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Active Field Jobs</span>
          <span class="kpi-delta">Live</span>
        </div>
        <div class="kpi-val">${activeCount}</div>
        <div class="kpi-sub">Across ${state.techs.length} active trucks</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">On-Time Arrival</span>
          <span class="kpi-delta">+14.2%</span>
        </div>
        <div class="kpi-val">98.4%</div>
        <div class="kpi-sub">Automated SMS ETA alerts</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Pending Quotes</span>
          <span class="kpi-delta" style="background:var(--amber-soft);color:#b45309;">Magic Link</span>
        </div>
        <div class="kpi-val">$${pending.toLocaleString()}</div>
        <div class="kpi-sub">2-tap mobile approval ready</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Collected Today</span>
          <span class="kpi-delta">Stripe</span>
        </div>
        <div class="kpi-val">$${collected.toLocaleString()}</div>
        <div class="kpi-sub">Same-day instant settlement</div>
      </div>
    `;
  }

  function renderMap() {
    const mapEl = document.getElementById("radarMap");
    const routes = state.jobs
      .filter(j => j.status !== "completed")
      .map(j => {
        const t = getTech(j.techId);
        const dim = selectedTechId && selectedTechId !== t.id ? 0.2 : 0.9;
        return `
          <line class="route-dash" x1="${t.x}" y1="${t.y}" x2="${j.mapX}" y2="${j.mapY}"
            stroke="${t.color}" stroke-width="2" stroke-dasharray="5 4" opacity="${dim}" />
          <circle cx="${j.mapX}" cy="${j.mapY}" r="5" fill="#ffffff" stroke="${t.color}" stroke-width="2.5" opacity="${dim}" />
          <text x="${j.mapX + 9}" y="${j.mapY + 4}" fill="#334155" font-size="10" font-weight="600" font-family="JetBrains Mono" opacity="${dim}">${j.id}</text>
        `;
      })
      .join("");

    const techPins = state.techs
      .map(t => {
        const isSel = selectedTechId === t.id;
        return `
          <g class="map-pin" data-tech="${t.id}" style="cursor:pointer;">
            <circle cx="${t.x}" cy="${t.y}" r="${isSel ? 18 : 13}" fill="${t.color}" opacity="0.2" />
            <circle cx="${t.x}" cy="${t.y}" r="7.5" fill="${t.color}" stroke="#ffffff" stroke-width="2.5" />
            <text x="${t.x}" y="${t.y - 13}" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="700">${t.name.split(" ")[0]}</text>
          </g>
        `;
      })
      .join("");

    mapEl.innerHTML = `
      <svg viewBox="0 0 520 310" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#e2e8f0" stroke-width="1"/>
          </pattern>
        </defs>
        <rect width="520" height="310" fill="url(#grid)" />
        <path d="M 20 80 Q 190 40 310 140 T 500 110" fill="none" stroke="#cbd5e1" stroke-width="6" stroke-linecap="round" />
        <path d="M 60 280 Q 210 190 360 240 T 510 200" fill="none" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round" />
        ${routes}
        ${techPins}
      </svg>
    `;

    mapEl.querySelectorAll("[data-tech]").forEach(pin => {
      pin.addEventListener("click", () => {
        selectedTechId = selectedTechId === pin.dataset.tech ? null : pin.dataset.tech;
        renderMap();
        renderJobs();
      });
    });

    document.getElementById("mapTechStrip").innerHTML = state.techs
      .map(t => `
        <div class="tech-chip ${selectedTechId === t.id ? "selected" : ""}" data-chip-tech="${t.id}">
          <div>
            <div class="tech-chip-name">${t.name}</div>
            <div class="tech-chip-role">${t.role}</div>
          </div>
          <span class="status-badge" style="background:var(--surface-hover);color:${t.color};">${t.status}</span>
        </div>
      `)
      .join("");

    document.querySelectorAll("[data-chip-tech]").forEach(chip => {
      chip.addEventListener("click", () => {
        selectedTechId = selectedTechId === chip.dataset.chipTech ? null : chip.dataset.chipTech;
        renderMap();
        renderJobs();
      });
    });
  }

  function renderJobs() {
    const list = document.getElementById("jobList");
    const q = searchQuery.toLowerCase();
    const filtered = state.jobs.filter(j => {
      if (activeFilter !== "all" && j.status !== activeFilter) return false;
      if (selectedTechId && j.techId !== selectedTechId) return false;
      if (q) {
        const tech = getTech(j.techId).name.toLowerCase();
        const hay = `${j.id} ${j.customer} ${j.service} ${j.address} ${tech}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      list.innerHTML = `<div class="muted-sm" style="padding:24px;text-align:center;">No jobs match current filter.</div>`;
      return;
    }

    list.innerHTML = filtered
      .map(job => {
        const tech = getTech(job.techId);
        const meta = STATUS_META[job.status];
        return `
          <div class="job-row ${drawerJobId === job.id ? "highlighted" : ""}" data-open-job="${job.id}">
            <div>
              <div class="job-id-line">
                <span class="job-id">${job.id}</span>
                <span class="priority-tag prio-${job.priority}">${job.priority}</span>
                <span class="muted-xs" style="margin:0;">· ${tech.name}</span>
              </div>
              <div class="job-title">${job.customer} — ${job.service}</div>
              <div class="job-meta">${job.address} · ${job.paid ? "Paid / Approved" : "Awaiting Approval"}</div>
            </div>
            <div class="job-right">
              <span class="job-price">$${job.amount.toLocaleString()}</span>
              <span class="status-badge st-${job.status}">${meta.label}</span>
              ${
                meta.next
                  ? `<button class="btn btn-primary btn-sm" data-advance="${job.id}">${meta.nextLabel}</button>`
                  : `<button class="btn btn-secondary btn-sm" data-portal="${job.id}">Receipt</button>`
              }
            </div>
          </div>
        `;
      })
      .join("");

    list.querySelectorAll("[data-open-job]").forEach(row => {
      row.addEventListener("click", e => {
        if (e.target.closest("button")) return;
        openDrawer(row.dataset.openJob);
      });
    });

    list.querySelectorAll("[data-advance]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        advanceJob(btn.dataset.advance);
      });
    });

    list.querySelectorAll("[data-portal]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        selectedCustomerJobId = btn.dataset.portal;
        switchTab("portal");
      });
    });
  }

  function advanceJob(jobId) {
    const job = state.jobs.find(j => j.id === jobId);
    if (!job) return;
    const nextStatus = STATUS_META[job.status].next;
    if (!nextStatus) return;

    job.status = nextStatus;
    if (nextStatus === "en_route") {
      job.paid = true;
      job.eta = "14 mins away";
      state.smsLog.unshift({ time: "Just now", to: job.customer, body: `Apex Field: ${getTech(job.techId).name} is en route (ETA 14m). Live tracker: trdf.io/${job.id.split("-")[1]}` });
    } else if (nextStatus === "in_progress") {
      job.eta = "Technician on site";
    } else if (nextStatus === "completed") {
      job.paid = true;
      job.eta = "Completed just now";
      state.smsLog.unshift({ time: "Just now", to: job.customer, body: `Apex Field: Job ${job.id} completed & receipt ($${job.amount}) settled via Stripe.` });
    }
    saveState();
    renderAll();
    if (drawerJobId === jobId) openDrawer(jobId);
    showToast(`${job.id} updated to ${STATUS_META[nextStatus].label}`);
  }

  function openDrawer(jobId) {
    drawerJobId = jobId;
    const job = state.jobs.find(j => j.id === jobId);
    if (!job) return;
    const tech = getTech(job.techId);

    document.getElementById("drawerJobId").textContent = `${job.id} · ${job.priority.toUpperCase()}`;
    document.getElementById("drawerTitle").textContent = job.customer;

    document.getElementById("drawerBody").innerHTML = `
      <div class="card" style="padding:14px;">
        <div class="muted-xs">Service Scope</div>
        <div style="font-weight:600;margin-top:3px;">${job.service}</div>
        <div class="muted-xs" style="margin-top:6px;">${job.address}</div>
      </div>

      <div class="card" style="padding:14px;">
        <div class="form-group" style="margin-bottom:10px;">
          <label for="drawerTechSelect">Assigned Field Technician</label>
          <select id="drawerTechSelect">
            ${state.techs.map(t => `<option value="${t.id}" ${t.id === tech.id ? "selected" : ""}>${t.name} (${t.role})</option>`).join("")}
          </select>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="muted-xs">Quote Value</span>
          <strong style="font-size:1.15rem;color:var(--accent);">$${job.amount.toLocaleString()}</strong>
        </div>
      </div>

      <div class="card" style="padding:14px;">
        <div class="muted-xs">Dispatch Notes</div>
        <p class="muted-sm" style="margin:6px 0 0;">${job.notes || "Standard service SLA."}</p>
      </div>

      <div style="display:flex;flex-direction:column;gap:8px;">
        ${STATUS_META[job.status].next ? `<button class="btn btn-primary" id="drawerAdvanceBtn">${STATUS_META[job.status].nextLabel} →</button>` : ""}
        <button class="btn btn-secondary" id="drawerOpenPortalBtn">Preview in Customer Phone Portal</button>
      </div>
    `;

    document.getElementById("drawerTechSelect").addEventListener("change", e => {
      job.techId = e.target.value;
      saveState();
      renderAll();
      showToast(`Reassigned ${job.id} to ${getTech(job.techId).name}`);
    });

    const advBtn = document.getElementById("drawerAdvanceBtn");
    if (advBtn) advBtn.addEventListener("click", () => advanceJob(job.id));

    document.getElementById("drawerOpenPortalBtn").addEventListener("click", () => {
      selectedCustomerJobId = job.id;
      closeDrawer();
      switchTab("portal");
    });

    document.getElementById("jobDrawer").classList.add("open");
    renderJobs();
  }

  function closeDrawer() {
    drawerJobId = null;
    document.getElementById("jobDrawer").classList.remove("open");
    renderJobs();
  }

  function renderGantt() {
    const scoreEl = document.getElementById("efficiencyScore");
    const subEl = document.getElementById("efficiencySub");
    const driveEl = document.getElementById("driveTimeVal");
    const capEl = document.getElementById("capacityVal");

    if (state.routeOptimized) {
      scoreEl.textContent = "96%";
      subEl.textContent = "Routes clustered by geo-zone — 42 mins & $140 fuel saved today";
      driveEl.textContent = "1h 36m";
    } else {
      scoreEl.textContent = "84%";
      subEl.textContent = "2 overlapping travel windows detected in Northside & Midtown";
      driveEl.textContent = "2h 18m";
    }

    const totalRev = state.jobs.reduce((s, j) => s + j.amount, 0);
    capEl.textContent = `$${totalRev.toLocaleString()}`;

    document.getElementById("ganttRows").innerHTML = state.techs
      .map(t => {
        const techJobs = state.jobs.filter(j => j.techId === t.id);
        const blocks = techJobs
          .map(j => {
            const leftPct = Math.max(0, ((j.startHour - 8) / 10) * 100);
            const widthPct = Math.min(100 - leftPct, (j.duration / 10) * 100);
            return `
              <div class="gantt-block" data-gantt-job="${j.id}"
                style="left:${leftPct}%;width:${widthPct}%;background:#ffffff;border-color:${t.color};color:#0f172a;">
                <span>${j.id} · ${j.customer.split(" ")[0]}</span>
                <span style="color:${t.color};font-weight:700;">$${j.amount}</span>
              </div>
            `;
          })
          .join("");

        return `
          <div class="gantt-row">
            <div>
              <div class="tech-chip-name">${t.name}</div>
              <div class="tech-chip-role">${t.role}</div>
            </div>
            <div class="gantt-track">${blocks}</div>
          </div>
        `;
      })
      .join("");

    document.querySelectorAll("[data-gantt-job]").forEach(b => {
      b.addEventListener("click", () => openDrawer(b.dataset.ganttJob));
    });
  }

  function renderCustomerPortal() {
    const select = document.getElementById("customerJobSelect");
    select.innerHTML = state.jobs
      .map(j => `<option value="${j.id}" ${j.id === selectedCustomerJobId ? "selected" : ""}>${j.id} — ${j.customer}</option>`)
      .join("");

    const job = state.jobs.find(j => j.id === selectedCustomerJobId) || state.jobs[0];
    if (!job) return;
    const tech = getTech(job.techId);
    const steps = ["quoted", "en_route", "in_progress", "completed"];
    const idx = steps.indexOf(job.status);

    document.getElementById("phonePortalScreen").innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span class="job-id">${job.id}</span>
        <span class="status-badge st-${job.status}">${STATUS_META[job.status].label}</span>
      </div>

      <div>
        <div class="muted-xs">Apex Mechanical &amp; Field</div>
        <h3 style="font-size:1.12rem;margin-top:2px;">${job.service}</h3>
        <div class="muted-xs" style="margin-top:3px;">${job.address}</div>
      </div>

      <div class="phone-step-bar">
        ${steps.map((_, i) => `<div class="p-step ${i < idx ? "done" : i === idx ? "current" : ""}"></div>`).join("")}
      </div>

      <div class="card" style="padding:12px;background:var(--surface);">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-weight:600;font-size:0.86rem;">${tech.name}</div>
            <div class="muted-xs">★ ${tech.rating} · ${tech.role}</div>
          </div>
          <span class="status-live" style="font-size:0.72rem;">${job.eta}</span>
        </div>
      </div>

      <div class="card" style="padding:14px;background:var(--surface);margin-top:auto;">
        <div class="muted-xs">Fixed-Price Scope Total</div>
        <div style="font-family:'Outfit',sans-serif;font-size:1.7rem;font-weight:700;margin:4px 0;">$${job.amount.toLocaleString()}</div>
        <div class="muted-xs" style="color:${job.paid ? "var(--emerald)" : "var(--amber)"};margin-bottom:12px;">
          ${job.paid ? "✓ Approved &amp; Paid via Stripe" : "● Awaiting 1-Tap Customer Approval"}
        </div>
        ${
          !job.paid
            ? `<button class="btn btn-success" style="width:100%;justify-content:center;" id="phoneApproveBtn">Approve Quote &amp; Pay $${job.amount.toLocaleString()}</button>`
            : `<div class="muted-xs" style="text-align:center;color:var(--emerald);">Instant digital receipt sent · Zero login required</div>`
        }
      </div>
    `;

    const approveBtn = document.getElementById("phoneApproveBtn");
    if (approveBtn) {
      approveBtn.addEventListener("click", () => {
        job.paid = true;
        if (job.status === "quoted") {
          job.status = "en_route";
          job.eta = "14 mins away";
        }
        state.smsLog.unshift({ time: "Just now", to: job.customer, body: `Payment of $${job.amount} confirmed! ${tech.name} is now en route.` });
        saveState();
        renderAll();
        showToast(`${job.id} approved & paid via Customer Portal`);
      });
    }
  }

  function renderQuoteCalculator() {
    const hrs = Number(document.getElementById("qbLaborHrs").value || 0);
    const parts = Number(document.getElementById("qbPartsCost").value || 0);
    const sla = Number(document.getElementById("qbSlaFee").value || 0);
    const total = hrs * 145 + parts + sla;
    const cost = hrs * 58 + parts * 0.65;
    const margin = total > 0 ? (((total - cost) / total) * 100).toFixed(1) : "0.0";

    document.getElementById("qbTotalDisplay").textContent = `$${total.toLocaleString()}`;
    document.getElementById("liveMarginBadge").textContent = `Gross Margin: ${margin}%`;
  }

  function renderRevenueChart() {
    const days = [
      { d: "Mon", v: 3200 },
      { d: "Tue", v: 4100 },
      { d: "Wed", v: 3850 },
      { d: "Thu", v: 5200 },
      { d: "Fri", v: 4750 },
      { d: "Sat", v: 2900 },
      { d: "Today", v: state.jobs.reduce((s, j) => s + j.amount, 0) }
    ];
    const max = Math.max(...days.map(x => x.v), 6000);
    const bars = days
      .map((x, i) => {
        const h = Math.round((x.v / max) * 145);
        const xPos = i * 54 + 14;
        const fill = i === 6 ? "#0f766e" : "#cbd5e1";
        return `
          <rect x="${xPos}" y="${165 - h}" width="32" height="${h}" rx="6" fill="${fill}" />
          <text x="${xPos + 16}" y="185" text-anchor="middle" fill="#64748b" font-size="10.5" font-family="JetBrains Mono">${x.d}</text>
        `;
      })
      .join("");

    document.getElementById("revenueChart").innerHTML = `
      <svg viewBox="0 0 390 198" style="width:100%;height:100%;">
        ${bars}
      </svg>
    `;
  }

  function renderSmsFeed() {
    document.getElementById("smsFeed").innerHTML = state.smsLog
      .map(s => `
        <div class="sms-bubble">
          <div class="sms-meta">${s.time} · TO: ${s.to}</div>
          <div>${s.body}</div>
        </div>
      `)
      .join("");
  }

  function switchTab(tabName) {
    activeTab = tabName;
    document.querySelectorAll(".nav-item").forEach(btn => btn.classList.toggle("active", btn.dataset.tab === tabName));
    document.querySelectorAll(".tab-view").forEach(v => v.classList.toggle("active", v.id === `tab-${tabName}`));
    document.getElementById("sidebar").classList.remove("open");
  }

  function renderAll() {
    renderKPIs();
    renderMap();
    renderJobs();
    renderGantt();
    renderCustomerPortal();
    renderQuoteCalculator();
    renderRevenueChart();
    renderSmsFeed();
  }

  // Navigation & Global Events
  document.querySelectorAll(".nav-item").forEach(btn => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));
  document.getElementById("mobileMenuBtn").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));

  document.getElementById("globalSearch").addEventListener("input", e => {
    searchQuery = e.target.value;
    renderJobs();
  });

  document.addEventListener("keydown", e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      document.getElementById("globalSearch").focus();
    }
  });

  document.querySelectorAll("#statusFilters .filter-pill").forEach(pill => {
    pill.addEventListener("click", () => {
      document.querySelectorAll("#statusFilters .filter-pill").forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      activeFilter = pill.dataset.filter;
      renderJobs();
    });
  });

  document.getElementById("customerJobSelect").addEventListener("change", e => {
    selectedCustomerJobId = e.target.value;
    renderCustomerPortal();
  });

  document.getElementById("optimizeRoutesBtn").addEventListener("click", () => {
    state.routeOptimized = true;
    state.jobs.forEach((j, idx) => {
      j.startHour = 8.5 + (idx % 3) * 2.5;
    });
    saveState();
    renderGantt();
    showToast("Routes optimized: 42 mins drive time & $140 fuel saved");
  });

  // Quote Builder
  ["qbLaborHrs", "qbPartsCost", "qbSlaFee"].forEach(id => {
    document.getElementById(id).addEventListener("input", renderQuoteCalculator);
  });

  document.getElementById("quoteBuilderForm").addEventListener("submit", e => {
    e.preventDefault();
    const hrs = Number(document.getElementById("qbLaborHrs").value || 0);
    const parts = Number(document.getElementById("qbPartsCost").value || 0);
    const sla = Number(document.getElementById("qbSlaFee").value || 0);
    const total = hrs * 145 + parts + sla;
    const newId = `TF-${1046 + state.jobs.length}`;

    state.jobs.unshift({
      id: newId,
      customer: document.getElementById("qbCustomer").value.trim(),
      service: document.getElementById("qbService").value.trim(),
      address: document.getElementById("qbAddress").value.trim(),
      amount: total,
      status: "quoted",
      priority: sla > 0 ? "urgent" : "standard",
      paid: false,
      techId: "t1",
      eta: "Pending quote approval",
      startHour: 14,
      duration: 2,
      mapX: 280,
      mapY: 140,
      notes: "Generated via Interactive Quote & Margin Builder."
    });
    selectedCustomerJobId = newId;
    saveState();
    renderAll();
    switchTab("command");
    showToast(`Quote ${newId} ($${total.toLocaleString()}) added to Dispatch Queue`);
  });

  // AI Intake
  document.getElementById("quickIntakeBtn").addEventListener("click", () => switchTab("intake"));
  document.querySelectorAll(".sample-msg").forEach(btn => {
    btn.addEventListener("click", () => {
      document.getElementById("aiIntakeText").value = btn.dataset.msg;
    });
  });

  document.getElementById("parseIntakeBtn").addEventListener("click", () => {
    const raw = document.getElementById("aiIntakeText").value.trim();
    if (!raw) {
      showToast("Paste or select a customer message first");
      return;
    }
    const isEmergency = /emerg|urgent|today|rising|leak/i.test(raw);
    const newId = `TF-${1046 + state.jobs.length}`;
    const customer = raw.includes("Westside Bakery") ? "Westside Bakery" : raw.includes("Oakwood Dental") ? "Oakwood Dental" : "Inbound SMS Lead";
    const service = raw.includes("freezer") ? "Walk-In Freezer Compressor Emergency" : raw.includes("thermostat") ? "3x Smart Thermostat Calibration" : "Field Service Diagnostic";
    const address = raw.includes("44 Elm St") ? "44 Elm St" : raw.includes("902 Pine Rd") ? "902 Pine Rd" : "Metro Service Area";
    const amount = isEmergency ? 1350 : 690;

    state.jobs.unshift({
      id: newId,
      customer,
      service,
      address,
      amount,
      status: "quoted",
      priority: isEmergency ? "urgent" : "standard",
      paid: false,
      techId: "t4",
      eta: "Pending quote approval",
      startHour: 15,
      duration: 2,
      mapX: 210,
      mapY: 175,
      notes: `Parsed from inbound SMS: "${raw}"`
    });
    state.smsLog.unshift({ time: "Just now", to: customer, body: `Auto-reply: Received your request! Quote (${newId} · $${amount}) ready: trdf.io/${newId.split("-")[1]}` });
    selectedCustomerJobId = newId;
    saveState();
    renderAll();
    switchTab("command");
    showToast(`AI Intake created ${newId} for ${customer}`);
  });

  // Modal & Drawer Controls
  const modal = document.getElementById("jobModal");
  const techSelect = document.getElementById("jobTech");
  techSelect.innerHTML = state.techs.map(t => `<option value="${t.id}">${t.name} (${t.role})</option>`).join("");

  function toggleModal(open) {
    modal.classList.toggle("open", open);
    modal.setAttribute("aria-hidden", String(!open));
  }

  document.getElementById("newJobBtn").addEventListener("click", () => toggleModal(true));
  document.getElementById("closeModalBtn").addEventListener("click", () => toggleModal(false));
  document.getElementById("cancelModalBtn").addEventListener("click", () => toggleModal(false));
  document.getElementById("closeDrawerBtn").addEventListener("click", closeDrawer);
  document.getElementById("jobDrawer").addEventListener("click", e => {
    if (e.target.id === "jobDrawer") closeDrawer();
  });

  document.getElementById("newJobForm").addEventListener("submit", e => {
    e.preventDefault();
    const newId = `TF-${1046 + state.jobs.length}`;
    state.jobs.unshift({
      id: newId,
      customer: document.getElementById("jobCustomer").value.trim(),
      service: document.getElementById("jobService").value.trim(),
      address: document.getElementById("jobAddress").value.trim(),
      amount: Number(document.getElementById("jobAmount").value || 500),
      status: "quoted",
      priority: document.getElementById("jobPriority").value,
      paid: false,
      techId: techSelect.value,
      eta: "Pending quote approval",
      startHour: 12.5,
      duration: 2,
      mapX: 260,
      mapY: 165,
      notes: "Dispatched manually from Command Center."
    });
    selectedCustomerJobId = newId;
    saveState();
    renderAll();
    e.target.reset();
    toggleModal(false);
    showToast(`Dispatched ${newId} & generated live tracker`);
  });

  document.getElementById("resetDemoBtn").addEventListener("click", () => {
    state = structuredClone(INITIAL_STATE);
    selectedCustomerJobId = state.jobs[0].id;
    selectedTechId = null;
    saveState();
    renderAll();
    showToast("Demo data restored to default state");
  });

  renderClock();
  setInterval(renderClock, 30000);
  renderAll();
})();
