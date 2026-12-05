export type TicketPriority = 'Normal' | 'High' | 'CRITICAL';

export type TicketStatus = 'Open' | 'In Progress' | 'Escalated' | 'Resolved';

export interface TicketWorkNote {
  id: string;
  author: string;
  role: string;
  time: string;
  body: string;
  kind: 'system' | 'tech' | 'requester';
}

export interface HelpdeskTicket {
  id: string;
  subject: string;
  requester: string;
  requesterEmail: string;
  department: string;
  location: string;
  workstationId: string;
  category: string;
  affectedService: string;
  priority: TicketPriority;
  status: TicketStatus;
  assignee: string;
  slaTarget: string;
  time: string;
  description: string;
  diagnostics: {
    node: string;
    errorCode: string;
    sourceIp: string;
    detail: string;
  };
  workNotes: TicketWorkNote[];
}

interface StaffProfile {
  name: string;
  department: string;
  email: string;
  floor: string;
  workstationPrefix: string;
}

const PRION_STAFF_DIRECTORY: StaffProfile[] = [
  { name: 'J. Alvarez', department: 'Finance', email: 'j.alvarez@prion.inc', floor: 'Floor 3 · West Wing', workstationPrefix: 'WIN11-FIN-038' },
  { name: 'M. Pascual', department: 'HR', email: 'm.pascual@prion.inc', floor: 'Floor 2 · North Wing', workstationPrefix: 'WIN11-HR-014' },
  { name: 'L. Gonzales', department: 'Ops', email: 'l.gonzales@prion.inc', floor: 'Floor 4 · East Wing', workstationPrefix: 'WIN11-OPS-071' },
  { name: 'S. Navarro', department: 'Marketing', email: 's.navarro@prion.inc', floor: 'Floor 3 · South Wing', workstationPrefix: 'MBP-MKT-118' },
  { name: 'R. Tolentino', department: 'Legal', email: 'r.tolentino@prion.inc', floor: 'Floor 5 · Executive', workstationPrefix: 'WIN11-LGL-009' },
  { name: 'E. Domingo', department: 'Sales', email: 'e.domingo@prion.inc', floor: 'Floor 2 · East Wing', workstationPrefix: 'WIN11-SLS-054' },
  { name: 'K. Mercado', department: 'Admin', email: 'k.mercado@prion.inc', floor: 'Floor 1 · Reception', workstationPrefix: 'WIN11-ADM-012' },
  { name: 'P. Castillo', department: 'Engineering', email: 'p.castillo@prion.inc', floor: 'Floor 4 · Dev Bay', workstationPrefix: 'LNX-ENG-204' },
  { name: 'N. Soriano', department: 'Procurement', email: 'n.soriano@prion.inc', floor: 'Floor 3 · North Wing', workstationPrefix: 'WIN11-PRC-027' },
  { name: 'T. Aquino', department: 'Compliance', email: 't.aquino@prion.inc', floor: 'Floor 5 · Audit Suite', workstationPrefix: 'WIN11-CMP-019' },
  { name: 'G. Salazar', department: 'Treasury', email: 'g.salazar@prion.inc', floor: 'Floor 3 · West Wing', workstationPrefix: 'WIN11-TRS-031' },
  { name: 'D. Morales', department: 'Product', email: 'd.morales@prion.inc', floor: 'Floor 4 · Studio B', workstationPrefix: 'MBP-PRD-088' },
  { name: 'A. Tan', department: 'Operations', email: 'a.tan@prion.inc', floor: 'Floor 4 · East Wing', workstationPrefix: 'WIN11-OPS-066' },
  { name: 'C. Lim', department: 'Payroll', email: 'c.lim@prion.inc', floor: 'Floor 3 · Vault Room', workstationPrefix: 'WIN11-PAY-004' },
  { name: 'V. Manalo', department: 'Facilities', email: 'v.manalo@prion.inc', floor: 'Basement · Control', workstationPrefix: 'WIN11-FAC-003' },
  { name: 'B. Cruz', department: 'Customer Ops', email: 'b.cruz@prion.inc', floor: 'Floor 2 · Support Hub', workstationPrefix: 'WIN11-CUS-095' },
  { name: 'H. Rivera', department: 'Analytics', email: 'h.rivera@prion.inc', floor: 'Floor 4 · Data Lab', workstationPrefix: 'LNX-ANL-142' },
  { name: 'F. Santiago', department: 'Audit', email: 'f.santiago@prion.inc', floor: 'Floor 5 · Audit Suite', workstationPrefix: 'WIN11-AUD-011' },
];

interface InitialSeedSpec {
  id: string;
  subject: string;
  requesterName: string;
  department: string;
  email: string;
  location: string;
  workstationId: string;
  category: string;
  affectedService: string;
  priority: TicketPriority;
  status: TicketStatus;
  assignee: string;
  slaTarget: string;
  offsetMin: number;
  description: string;
  diagnostics: HelpdeskTicket['diagnostics'];
  initialNote: string;
}

const INITIAL_TICKET_SPECS: InitialSeedSpec[] = [
  {
    id: 'INC-4012',
    subject: 'Conference Room B HDMI adapter replacement',
    requesterName: 'R. Mendoza',
    department: 'HR',
    email: 'r.mendoza@prion.inc',
    location: 'Floor 2 · Conference Room B',
    workstationId: 'AV-CONF-2B',
    category: 'Hardware & AV',
    affectedService: 'Meeting Room Display Hub',
    priority: 'Normal',
    status: 'Open',
    assignee: 'Paolo Santos',
    slaTarget: '4h SLA · On Track',
    offsetMin: 76,
    description:
      'Display signal cuts out every few seconds when laptops are plugged into the main table USB-C to HDMI dongle. HR candidate interviews begin at 10:30 AM and we need a spare adapter swapped before then.',
    diagnostics: {
      node: 'av-dock-conf2b.prion.internal',
      errorCode: 'HDMI_EDID_LINK_DROP',
      sourceIp: '10.24.12.44',
      detail: 'Physical connector strain reported on port 1; replacement stock available in IT Supply Cabinet B2.',
    },
    initialNote: 'Logged via Self-Service Portal. Spare USB-C/HDMI kit queued for Floor 2 run.',
  },
  {
    id: 'INC-4013',
    subject: 'VPN certificate renewal for remote finance laptop',
    requesterName: 'C. Bautista',
    department: 'Finance',
    email: 'c.bautista@prion.inc',
    location: 'Floor 3 · West Wing',
    workstationId: 'WIN11-FIN-021',
    category: 'Network & VPN',
    affectedService: 'PRION WireGuard / IPSec Gateway',
    priority: 'Normal',
    status: 'In Progress',
    assignee: 'Paolo Santos',
    slaTarget: '4h SLA · 2h 40m left',
    offsetMin: 52,
    description:
      'Desktop VPN client shows a warning that the device client certificate expires in 48 hours. Requesting automated MDM certificate push before month-end reconciliation work from home.',
    diagnostics: {
      node: 'vpn-ca-01.prion.internal',
      errorCode: 'CERT_EXPIRY_WARNING_48H',
      sourceIp: '10.24.30.118',
      detail: 'Serial 4A:91:CF:08 expires in 48h; SCEP renewal profile pending workstation check-in.',
    },
    initialNote: 'Triggered MDM SCEP profile sync; waiting for laptop next check-in.',
  },
  {
    id: 'INC-4014',
    subject: 'Printer queue jammed on 4th Floor East Wing',
    requesterName: 'A. Villanueva',
    department: 'Ops',
    email: 'a.villanueva@prion.inc',
    location: 'Floor 4 · East Print Bay',
    workstationId: 'PRT-4E-RICOH02',
    category: 'Printers & Peripherals',
    affectedService: 'FollowMe Print Spooler',
    priority: 'Normal',
    status: 'Open',
    assignee: 'Unassigned',
    slaTarget: '4h SLA · 3h 10m left',
    offsetMin: 33,
    description:
      'Ricoh MFP near the Operations desks is stuck on a 42-page PDF job from earlier this morning and subsequent print badges are piling up in the spooler without releasing.',
    diagnostics: {
      node: 'print-spool-01.prion.internal',
      errorCode: 'SPOOLER_JOB_STALLED',
      sourceIp: '10.24.41.19',
      detail: 'Job #8821 locked in rendering state; spooler service restart + tray 2 check recommended.',
    },
    initialNote: 'Auto-routed to Floor 4 Helpdesk Queue.',
  },
  {
    id: 'INC-4015',
    subject: 'New intern onboarding mailbox alias request',
    requesterName: 'D. Ramos',
    department: 'Admin',
    email: 'd.ramos@prion.inc',
    location: 'Floor 1 · Admin Office',
    workstationId: 'WIN11-ADM-008',
    category: 'Identity & Access',
    affectedService: 'PRION Mail Relay & Directory',
    priority: 'Normal',
    status: 'In Progress',
    assignee: 'Paolo Santos',
    slaTarget: '8h SLA · On Track',
    offsetMin: 19,
    description:
      'Please verify that the new IT Helpdesk intern mailbox alias is included in the internal IT-Alerts distribution group and confirm outbound mail permissions match onboarding checklist.',
    diagnostics: {
      node: 'mail-dir-01.prion.internal',
      errorCode: 'GROUP_MEMBERSHIP_PENDING',
      sourceIp: '10.24.10.22',
      detail: 'Alias paolo.it@prion.inc provisioned; pending sync to All-IT distribution list.',
    },
    initialNote: 'HR approval verified. Awaiting directory replication cycle.',
  },
  {
    id: 'INC-4016',
    subject: 'SSO browser cache timeout on Marketing workstation',
    requesterName: 'K. Reyes',
    department: 'Marketing',
    email: 'k.reyes@prion.inc',
    location: 'Floor 3 · South Wing',
    workstationId: 'MBP-MKT-105',
    category: 'Authentication & SSO',
    affectedService: 'PRION Enterprise SSO',
    priority: 'High',
    status: 'Open',
    assignee: 'Unassigned',
    slaTarget: '1h SLA · 42m left',
    offsetMin: 6,
    description:
      'Keep getting redirected back to the Workplace Sign In screen whenever opening the shared campaign drive or internal ticketing link. Cleared cookies once, worked for 5 minutes, then expired again.',
    diagnostics: {
      node: 'sso-edge-02.prion.internal',
      errorCode: 'ERR_SAML_TOKEN_EXPIRED',
      sourceIp: '10.24.34.91',
      detail: 'Session cookie rejected after clock/token drift on edge node 02.',
    },
    initialNote: 'Flagged High Priority — multiple campaign deadlines active.',
  },
];

interface FloodTicketTemplate {
  subject: string;
  category: string;
  affectedService: string;
  priority: TicketPriority;
  slaTarget: string;
  node: string;
  errorCode: string;
  originKind: 'bot-probe' | 'staff-impact';
  buildDescription: (staff: StaffProfile) => string;
  telemetryDetail: string;
}

const FLOOD_TEMPLATES: FloodTicketTemplate[] = [
  {
    subject: 'Core Auth Gateway timeout on node #04',
    category: 'Authentication & SSO',
    affectedService: 'Core Auth Gateway',
    priority: 'CRITICAL',
    slaTarget: '15m SLA · BREACH IMMINENT',
    node: 'auth-gw-04.prion.internal',
    errorCode: 'HTTP_504_GATEWAY_TIMEOUT',
    originKind: 'bot-probe',
    buildDescription: (s) =>
      `Automated health watchdog & session attempts from ${s.department} (${s.workstationPrefix}) failed to complete SAML handshake on Auth Node #04. Request queue saturated at 98% worker utilization.`,
    telemetryDetail: 'Spike in concurrent unauthenticated POST /sso/token requests exceeding 12,000ms timeout threshold.',
  },
  {
    subject: 'SSO session token invalidation on workstation',
    category: 'Authentication & SSO',
    affectedService: 'PRION Enterprise SSO',
    priority: 'CRITICAL',
    slaTarget: '15m SLA · At Risk',
    node: 'sso-cluster-01.prion.internal',
    errorCode: 'ERR_SESSION_REVOKED_BURST',
    originKind: 'staff-impact',
    buildDescription: (s) =>
      `${s.name} reports active workspace sessions abruptly signing out across browser tabs on ${s.workstationPrefix}. Re-authentication succeeds intermittently then drops back to login.`,
    telemetryDetail: 'Redis session store read latency spiked to 4,820ms during burst traffic.',
  },
  {
    subject: 'Unable to reach internal payroll portal',
    category: 'Payroll & ERP',
    affectedService: 'PRION Payroll Portal',
    priority: 'CRITICAL',
    slaTarget: '15m SLA · At Risk',
    node: 'payroll-app-02.prion.internal',
    errorCode: 'HTTP_503_UPSTREAM_SATURATED',
    originKind: 'staff-impact',
    buildDescription: (s) =>
      `Payroll & Finance dashboard throws "503 Service Unavailable" when loading employee timesheet batches from ${s.floor}. Blocking scheduled afternoon cutoff.`,
    telemetryDetail: 'Upstream API pool exhausted (512/512 active connections); reverse proxy dropping incoming keep-alive.',
  },
  {
    subject: 'VPN client handshake failing repeatedly',
    category: 'Network & VPN',
    affectedService: 'PRION VPN Concentrator',
    priority: 'High',
    slaTarget: '30m SLA · Active',
    node: 'vpn-edge-mnl.prion.inc',
    errorCode: 'TLS_HANDSHAKE_RETRY_EXCEEDED',
    originKind: 'staff-impact',
    buildDescription: (s) =>
      `User on ${s.workstationPrefix} cannot establish corporate tunnel; client loops at "Validating Auth Assertion" before timing out after 30 seconds.`,
    telemetryDetail: 'RADIUS authentication backend returning transient timeouts while processing helpdesk API backlog.',
  },
  {
    subject: 'Corporate email sync stalled on desktop',
    category: 'Email & Collaboration',
    affectedService: 'PRION Mail Relay',
    priority: 'High',
    slaTarget: '1h SLA · Active',
    node: 'mail-imap-03.prion.internal',
    errorCode: 'IMAP_AUTH_RATE_LIMITED',
    originKind: 'staff-impact',
    buildDescription: (s) =>
      `Desktop mail client on ${s.workstationPrefix} stopped receiving new internal messages 10 minutes ago and prompts repeatedly for SSO re-verification.`,
    telemetryDetail: 'Auth token validation queue backed up behind automated ticket API flood.',
  },
  {
    subject: 'Shared network drive access denied (Floor 3)',
    category: 'Storage & File Shares',
    affectedService: 'SMB Corporate NAS',
    priority: 'High',
    slaTarget: '1h SLA · Active',
    node: 'nas-fl3-01.prion.internal',
    errorCode: 'KERBEROS_TGT_UNAVAILABLE',
    originKind: 'staff-impact',
    buildDescription: (s) =>
      `Attempting to open shared ${s.department} working folders returns "Network credentials could not be verified." Multiple teammates in ${s.floor} seeing identical prompt.`,
    telemetryDetail: 'Domain controller ticket-granting service reporting high CPU load from auth retries.',
  },
  {
    subject: 'ERP dashboard returning 503 Service Unavailable',
    category: 'Payroll & ERP',
    affectedService: 'PRION Core ERP',
    priority: 'CRITICAL',
    slaTarget: '15m SLA · BREACH IMMINENT',
    node: 'erp-api-01.prion.internal',
    errorCode: 'ERR_WORKER_POOL_EXHAUSTED',
    originKind: 'bot-probe',
    buildDescription: (s) =>
      `Core ERP portal failed to load inventory and vendor ledgers for ${s.name} (${s.department}). Gateway logs show abnormal burst of malformed helpdesk webhook callbacks.`,
    telemetryDetail: '4,200+ synthetic requests/min hitting shared ingress load balancer.',
  },
  {
    subject: 'Password reset verification code never arrived',
    category: 'Identity & Access',
    affectedService: 'Self-Service Password Reset',
    priority: 'Normal',
    slaTarget: '2h SLA · Queued',
    node: 'notif-sms-02.prion.internal',
    errorCode: 'OTP_DISPATCH_DELAYED',
    originKind: 'staff-impact',
    buildDescription: (s) =>
      `Requested an internal passphrase reset on ${s.workstationPrefix} after getting signed out, but no verification code has arrived after 15 minutes.`,
    telemetryDetail: 'Outbound notification worker delayed behind 240+ queued incident webhooks.',
  },
  {
    subject: 'Multi-factor prompt looping on HR portal',
    category: 'Authentication & SSO',
    affectedService: 'HRIS & Attendance Suite',
    priority: 'High',
    slaTarget: '30m SLA · Active',
    node: 'hris-auth-01.prion.internal',
    errorCode: 'MFA_CHALLENGE_STALE_NONCE',
    originKind: 'bot-probe',
    buildDescription: (s) =>
      `Approving the sign-in prompt on ${s.workstationPrefix} refreshes back to step 1 instead of opening HR records. Suspect stale session nonce or replay saturation.`,
    telemetryDetail: 'Repeated token replay anomalies flagged on ingress WAF rule #412.',
  },
  {
    subject: 'Conference room display proxy disconnected',
    category: 'Hardware & AV',
    affectedService: 'Wireless Cast Gateway',
    priority: 'Normal',
    slaTarget: '4h SLA · Queued',
    node: 'cast-proxy-03.prion.internal',
    errorCode: 'MDNS_HEARTBEAT_TIMEOUT',
    originKind: 'staff-impact',
    buildDescription: (s) =>
      `Room screen near ${s.floor} dropped wireless casting mid-standup and refuses pairing PINs from ${s.workstationPrefix}.`,
    telemetryDetail: 'Local VLAN management controller experiencing packet loss from broadcast storm.',
  },
  {
    subject: 'Automated Ticket API burst anomaly detected',
    category: 'Security & Rate Limiting',
    affectedService: 'IT Helpdesk Ingress Gateway',
    priority: 'CRITICAL',
    slaTarget: '15m SLA · BREACH IMMINENT',
    node: 'desk-ingress-01.prion.internal',
    errorCode: 'WAF_BOT_FLOOD_SIGNATURE',
    originKind: 'bot-probe',
    buildDescription: (s) =>
      `Ingress monitor captured scripted POST bursts spoofing internal department headers (${s.department} / ${s.email}) to flood the IT support queue and mask concurrent alerts.`,
    telemetryDetail: 'Non-browser User-Agent & rotating proxy X-Forwarded-For headers detected; 300-cap throttle engaged.',
  },
];

export function buildInitialTickets(baseMs: number): HelpdeskTicket[] {
  return INITIAL_TICKET_SPECS.map((spec) => {
    const loggedTime = new Date(baseMs - spec.offsetMin * 60000).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    return {
      id: spec.id,
      subject: spec.subject,
      requester: `${spec.requesterName} (${spec.department})`,
      requesterEmail: spec.email,
      department: spec.department,
      location: spec.location,
      workstationId: spec.workstationId,
      category: spec.category,
      affectedService: spec.affectedService,
      priority: spec.priority,
      status: spec.status,
      assignee: spec.assignee,
      slaTarget: spec.slaTarget,
      time: loggedTime,
      description: spec.description,
      diagnostics: spec.diagnostics,
      workNotes: [
        {
          id: `${spec.id}-note-1`,
          author: 'PRION Service Desk',
          role: 'Automated Triage',
          time: loggedTime,
          body: spec.initialNote,
          kind: 'system',
        },
      ],
    };
  });
}

export function createFloodTicket(
  ticketNum: number,
  timestampMs: number,
  wave: 1 | 2 | 3,
): HelpdeskTicket {
  const id = `INC-${ticketNum}`;
  const staff = PRION_STAFF_DIRECTORY[Math.floor(Math.random() * PRION_STAFF_DIRECTORY.length)];

  const candidatePool =
    wave === 1
      ? FLOOD_TEMPLATES.filter((t) => t.priority !== 'CRITICAL' || Math.random() < 0.35)
      : FLOOD_TEMPLATES;
  const tpl = candidatePool[Math.floor(Math.random() * candidatePool.length)] || FLOOD_TEMPLATES[0];

  const time = new Date(timestampMs).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const externalOctet = 40 + (ticketNum % 190);
  const internalOctet = 10 + (ticketNum % 210);
  const sourceIp =
    tpl.originKind === 'bot-probe'
      ? `185.220.101.${externalOctet} (Proxy Relay)`
      : `10.24.${20 + (ticketNum % 25)}.${internalOctet}`;

  const notes: TicketWorkNote[] = [
    {
      id: `${id}-n1`,
      author: tpl.originKind === 'bot-probe' ? 'Ingress Watchdog' : staff.name,
      role: tpl.originKind === 'bot-probe' ? 'Gateway Monitor' : `${staff.department} Staff`,
      time,
      body:
        tpl.originKind === 'bot-probe'
          ? `Automated alert generated on ${tpl.node} (${tpl.errorCode}).`
          : `Submitted from ${staff.workstationPrefix} (${staff.floor}).`,
      kind: tpl.originKind === 'bot-probe' ? 'system' : 'requester',
    },
  ];

  if (tpl.priority === 'CRITICAL') {
    notes.push({
      id: `${id}-n2`,
      author: 'Auto-Escalation Engine',
      role: 'SLA Monitor',
      time,
      body: `Matched P1 outage pattern (${tpl.errorCode}). Paged IT Operations Desk.`,
      kind: 'system',
    });
  }

  return {
    id,
    subject: tpl.subject,
    requester: `${staff.name} (${staff.department})`,
    requesterEmail: staff.email,
    department: staff.department,
    location: staff.floor,
    workstationId: staff.workstationPrefix,
    category: tpl.category,
    affectedService: tpl.affectedService,
    priority: tpl.priority,
    status: tpl.priority === 'CRITICAL' && wave === 3 ? 'Escalated' : 'Open',
    assignee: 'Unassigned',
    slaTarget: tpl.slaTarget,
    time,
    description: tpl.buildDescription(staff),
    diagnostics: {
      node: tpl.node,
      errorCode: tpl.errorCode,
      sourceIp,
      detail: tpl.telemetryDetail,
    },
    workNotes: notes,
  };
}

interface AmbientTicketTemplate {
  subject: string;
  category: string;
  affectedService: string;
  priority: TicketPriority;
  slaTarget: string;
  node: string;
  errorCode: string;
  buildDescription: (staff: StaffProfile) => string;
  telemetryDetail: string;
}

const AMBIENT_TEMPLATES: AmbientTicketTemplate[] = [
  {
    subject: 'Replacement wireless mouse battery / receiver swap',
    category: 'Hardware & Peripherals',
    affectedService: 'Endpoint Peripherals',
    priority: 'Normal',
    slaTarget: '8h SLA · On Track',
    node: 'asset-desk-01.prion.internal',
    errorCode: 'USB_HID_UNRESPONSIVE',
    buildDescription: (s) =>
      `${s.name} in ${s.department} requested a replacement Logitech USB unifying dongle or wired mouse for ${s.workstationPrefix} at ${s.floor}.`,
    telemetryDetail: 'Routine hardware swap request logged via internal Self-Service Portal.',
  },
  {
    subject: 'Second monitor DisplayPort cable flickering intermittently',
    category: 'Hardware & AV',
    affectedService: 'Workstation Dock',
    priority: 'Normal',
    slaTarget: '4h SLA · On Track',
    node: 'dock-mon-02.prion.internal',
    errorCode: 'DP_LINK_TRAINING_RETRY',
    buildDescription: (s) =>
      `External Dell display blanks out briefly when bumping the desk dock on ${s.workstationPrefix}. Requesting a spare DisplayPort cable drop-off at ${s.floor}.`,
    telemetryDetail: 'Single endpoint display cable wear; no broader floor network impact.',
  },
  {
    subject: 'Toner low warning on 3rd Floor North multifunction printer',
    category: 'Printers & Peripherals',
    affectedService: 'FollowMe Print Spooler',
    priority: 'Normal',
    slaTarget: '4h SLA · On Track',
    node: 'prt-3n-ricoh01.prion.internal',
    errorCode: 'TONER_CARTRIDGE_LOW_10PCT',
    buildDescription: (s) =>
      `${s.name} reported yellow/black streak alerts and low toner prompt while printing ${s.department} review packets near ${s.floor}.`,
    telemetryDetail: 'SNMP supply sensor at 8% black toner remaining.',
  },
  {
    subject: 'Shared team calendar delegate access for new coordinator',
    category: 'Email & Collaboration',
    affectedService: 'PRION Mail & Calendar',
    priority: 'Normal',
    slaTarget: '8h SLA · On Track',
    node: 'mail-cal-01.prion.internal',
    errorCode: 'ACL_DELEGATE_REQUEST',
    buildDescription: (s) =>
      `Manager approved editor permissions on the ${s.department} shared schedule calendar for ${s.name} (${s.email}).`,
    telemetryDetail: 'Standard RBAC calendar delegation ticket awaiting IT Helpdesk approval.',
  },
  {
    subject: 'Figma / PDF Pro license seat reassignment request',
    category: 'Software & Licensing',
    affectedService: 'Enterprise Software Portal',
    priority: 'Normal',
    slaTarget: '8h SLA · On Track',
    node: 'sam-license-01.prion.internal',
    errorCode: 'LICENSE_SEAT_PROVISION',
    buildDescription: (s) =>
      `Requesting an available seat from the ${s.department} license pool for ${s.workstationPrefix} ahead of afternoon client prep.`,
    telemetryDetail: 'Pool has 4 unassigned seats available for automatic MDM deployment.',
  },
  {
    subject: 'Guest Wi-Fi visitor voucher code needed for afternoon audit',
    category: 'Network & VPN',
    affectedService: 'PRION-Guest Wireless',
    priority: 'Normal',
    slaTarget: '2h SLA · On Track',
    node: 'wifi-ctrl-01.prion.internal',
    errorCode: 'GUEST_PORTAL_VOUCHER_REQ',
    buildDescription: (s) =>
      `${s.name} needs two 8-hour guest Wi-Fi passes for external visitors arriving at ${s.floor} at 1:30 PM.`,
    telemetryDetail: 'Isolated guest VLAN pass generation pending desk verification.',
  },
  {
    subject: 'Outlook desktop signature template formatting misaligned',
    category: 'Email & Collaboration',
    affectedService: 'PRION Mail Relay',
    priority: 'Normal',
    slaTarget: '8h SLA · On Track',
    node: 'mail-tpl-01.prion.internal',
    errorCode: 'HTML_SIG_WRAP_MISMATCH',
    buildDescription: (s) =>
      `Corporate logo banner wraps awkwardly in replies sent from ${s.workstationPrefix}. Needs updated HTML signature snippet applied.`,
    telemetryDetail: 'Cosmetic client profile formatting request.',
  },
];

export function createAmbientTicket(ticketNum: number, timestampMs: number): HelpdeskTicket {
  const id = `INC-${ticketNum}`;
  const staff = PRION_STAFF_DIRECTORY[Math.floor(Math.random() * PRION_STAFF_DIRECTORY.length)];
  const tpl = AMBIENT_TEMPLATES[Math.floor(Math.random() * AMBIENT_TEMPLATES.length)];
  const time = new Date(timestampMs).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const sourceIp = `10.24.${12 + (ticketNum % 30)}.${20 + (ticketNum % 180)}`;

  return {
    id,
    subject: tpl.subject,
    requester: `${staff.name} (${staff.department})`,
    requesterEmail: staff.email,
    department: staff.department,
    location: staff.floor,
    workstationId: staff.workstationPrefix,
    category: tpl.category,
    affectedService: tpl.affectedService,
    priority: tpl.priority,
    status: 'Open',
    assignee: 'Unassigned',
    slaTarget: tpl.slaTarget,
    time,
    description: tpl.buildDescription(staff),
    diagnostics: {
      node: tpl.node,
      errorCode: tpl.errorCode,
      sourceIp,
      detail: tpl.telemetryDetail,
    },
    workNotes: [
      {
        id: `${id}-n1`,
        author: staff.name,
        role: `${staff.department} Staff`,
        time,
        body: `Submitted via PRION Self-Service from ${staff.workstationPrefix} (${staff.floor}).`,
        kind: 'requester',
      },
    ],
  };
}
