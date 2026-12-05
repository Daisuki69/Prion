import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Laptop,
  Mail,
  MessageSquarePlus,
  Server,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import type { HelpdeskTicket, TicketPriority, TicketStatus } from '../lib/helpdeskData';

interface TicketDetailModalProps {
  ticket: HelpdeskTicket | null;
  onClose: () => void;
  onUpdateStatus: (ticketId: string, status: TicketStatus) => void;
  onAssignToMe: (ticketId: string) => void;
  onAddWorkNote: (ticketId: string, body: string) => void;
}

function getPriorityStyle(priority: TicketPriority): string {
  if (priority === 'CRITICAL') return 'bg-red-50 text-red-700 border-red-200';
  if (priority === 'High') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

function getStatusStyle(status: TicketStatus): string {
  if (status === 'Escalated') return 'bg-red-600 text-white border-red-600';
  if (status === 'In Progress') return 'bg-sky-50 text-sky-800 border-sky-200';
  if (status === 'Resolved') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  return 'bg-slate-100 text-slate-800 border-slate-300';
}

export function TicketDetailModal({
  ticket,
  onClose,
  onUpdateStatus,
  onAssignToMe,
  onAddWorkNote,
}: TicketDetailModalProps) {
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    setNoteDraft('');
  }, [ticket?.id]);

  useEffect(() => {
    if (!ticket) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ticket, onClose]);

  if (!ticket) return null;

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteDraft.trim();
    if (!trimmed) return;
    onAddWorkNote(ticket.id, trimmed);
    setNoteDraft('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-modal-title"
    >
      <div
        className="w-full max-w-4xl max-h-[90dvh] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <span className="font-mono text-sm font-extrabold text-[#0f2942] bg-white border border-slate-200 px-2.5 py-1 rounded-md tabular-nums">
              {ticket.id}
            </span>
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-md border ${getStatusStyle(ticket.status)}`}
            >
              {ticket.status}
            </span>
            <span
              className={`text-xs font-extrabold px-2.5 py-1 rounded-md border ${getPriorityStyle(ticket.priority)}`}
            >
              {ticket.priority} PRIORITY
            </span>
            <span className="text-xs font-mono text-slate-500 tabular-nums hidden sm:inline">
              Logged {ticket.time}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close ticket details"
            className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5 min-w-0">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                {ticket.category} · {ticket.affectedService}
              </p>
              <h2
                id="ticket-modal-title"
                className="text-xl sm:text-2xl font-display font-extrabold text-slate-900 mt-1 leading-snug"
              >
                {ticket.subject}
              </h2>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Incident Description
              </h3>
              <p className="text-sm sm:text-[15px] text-slate-800 leading-relaxed">
                {ticket.description}
              </p>
            </div>

            <div className="rounded-xl bg-[#0b1929] text-slate-100 border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-sky-300 uppercase tracking-wider">
                  <Activity className="w-4 h-4" />
                  <span>System Diagnostics &amp; Telemetry</span>
                </div>
                <span className="font-mono text-[11px] text-slate-400">LIVE CAPTURE</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                <div className="rounded-lg bg-white/5 border border-white/10 px-3 py-2">
                  <span className="block text-[10px] text-slate-400 uppercase">Affected Node</span>
                  <span className="text-sky-200 font-semibold break-all">{ticket.diagnostics.node}</span>
                </div>
                <div className="rounded-lg bg-white/5 border border-white/10 px-3 py-2">
                  <span className="block text-[10px] text-slate-400 uppercase">Error Signature</span>
                  <span
                    className={`font-bold break-all ${
                      ticket.priority === 'CRITICAL' ? 'text-red-300' : 'text-amber-300'
                    }`}
                  >
                    {ticket.diagnostics.errorCode}
                  </span>
                </div>
                <div className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 sm:col-span-2">
                  <span className="block text-[10px] text-slate-400 uppercase">Source / Endpoint IP</span>
                  <span className="text-slate-100 font-semibold tabular-nums">{ticket.diagnostics.sourceIp}</span>
                </div>
              </div>

              <p className="text-xs font-mono text-slate-300 leading-relaxed border-t border-white/10 pt-2.5">
                {ticket.diagnostics.detail}
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Work Notes &amp; Activity ({ticket.workNotes.length})
                </h3>
              </div>

              <div className="space-y-2.5">
                {ticket.workNotes.map((note) => (
                  <div
                    key={note.id}
                    className={`rounded-xl border p-3.5 text-sm ${
                      note.kind === 'tech'
                        ? 'bg-sky-50/70 border-sky-200'
                        : note.kind === 'system'
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{note.author}</span>
                        <span className="text-slate-500">· {note.role}</span>
                      </div>
                      <span className="font-mono text-slate-500 tabular-nums">{note.time}</span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{note.body}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleNoteSubmit} className="space-y-2.5 pt-1">
                <textarea
                  rows={2}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Add internal work note or diagnostic update..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#0f2942] focus:ring-2 focus:ring-[#0f2942]/15 resize-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!noteDraft.trim()}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0f2942] hover:bg-[#163a5c] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    <MessageSquarePlus className="w-4 h-4" />
                    <span>Add Work Note</span>
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Incident Actions
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={ticket.status === 'In Progress'}
                  onClick={() => onUpdateStatus(ticket.id, 'In Progress')}
                  className="min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-sky-50 hover:border-sky-300 disabled:opacity-50 disabled:hover:bg-white text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Clock className="w-4 h-4 text-sky-700" />
                  <span>{ticket.status === 'In Progress' ? 'In Progress (Active)' : 'Acknowledge / Start Work'}</span>
                </button>

                <button
                  type="button"
                  disabled={ticket.status === 'Escalated'}
                  onClick={() => onUpdateStatus(ticket.id, 'Escalated')}
                  className="min-h-[42px] px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-900 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-700" />
                  <span>{ticket.status === 'Escalated' ? 'Escalated to Tier 2' : 'Escalate to Network Ops'}</span>
                </button>

                {ticket.status === 'Resolved' ? (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(ticket.id, 'Open')}
                    className="min-h-[42px] px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors sm:col-span-2 lg:col-span-1"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>Reopen Incident</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(ticket.id, 'Resolved')}
                    className="min-h-[42px] px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors sm:col-span-2 lg:col-span-1"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Mark Resolved</span>
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Requester &amp; Endpoint
              </h3>
              <dl className="space-y-2.5 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-slate-500 shrink-0">Requester</dt>
                  <dd className="font-semibold text-slate-900 text-right">{ticket.requester}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-slate-500 shrink-0 inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email</span>
                  </dt>
                  <dd className="font-mono text-xs text-slate-700 text-right break-all">
                    {ticket.requesterEmail}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-slate-500 shrink-0 inline-flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Location</span>
                  </dt>
                  <dd className="text-slate-800 text-right">{ticket.location}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-slate-500 shrink-0 inline-flex items-center gap-1.5">
                    <Laptop className="w-3.5 h-3.5" />
                    <span>Device ID</span>
                  </dt>
                  <dd className="font-mono text-xs font-semibold text-[#0f2942] text-right">
                    {ticket.workstationId}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Routing &amp; SLA
              </h3>
              <dl className="space-y-2.5 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-slate-500 shrink-0">Queue</dt>
                  <dd className="font-semibold text-slate-800 text-right">IT Operations Desk</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500 shrink-0">Assignee</dt>
                  <dd className="text-right flex items-center gap-2">
                    <span
                      className={`font-semibold ${
                        ticket.assignee === 'Unassigned' ? 'text-amber-700' : 'text-slate-900'
                      }`}
                    >
                      {ticket.assignee}
                    </span>
                    {ticket.assignee === 'Unassigned' && (
                      <button
                        type="button"
                        onClick={() => onAssignToMe(ticket.id)}
                        className="px-2 py-1 rounded-md bg-[#0f2942] hover:bg-[#163a5c] text-white text-xs font-bold inline-flex items-center gap-1"
                      >
                        <UserCheck className="w-3 h-3" />
                        <span>Assign to me</span>
                      </button>
                    )}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-slate-500 shrink-0 inline-flex items-center gap-1.5">
                    <Server className="w-3.5 h-3.5" />
                    <span>Service</span>
                  </dt>
                  <dd className="text-slate-800 text-right">{ticket.affectedService}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-slate-500 shrink-0">SLA Target</dt>
                  <dd
                    className={`font-mono text-xs font-bold text-right ${
                      ticket.slaTarget.includes('BREACH') || ticket.slaTarget.includes('At Risk')
                        ? 'text-red-600'
                        : 'text-slate-700'
                    }`}
                  >
                    {ticket.slaTarget}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-slate-500 shrink-0">Logged</dt>
                  <dd className="font-mono text-xs text-slate-600 text-right tabular-nums">
                    {ticket.time}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
