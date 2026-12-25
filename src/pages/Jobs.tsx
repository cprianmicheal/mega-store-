import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  MapPin,
  Clock,
  CheckCircle2,
  Send,
  Truck,
  Store as StoreIcon,
  X,
} from 'lucide-react';
import { useStore } from '../store';
import { JobListing } from '../types';

export default function Jobs() {
  const { jobListings, jobInquiries, addJobInquiry, user, isAuthenticated, addToast } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const showMine = searchParams.get('mine') === '1';

  const [typeFilter, setTypeFilter] = useState('');
  const [query, setQuery] = useState('');
  const [selectedJob, setSelectedJob] = useState<JobListing | null>(null);

  const [applicantName, setApplicantName] = useState(isAuthenticated ? user.full_name : '');
  const [applicantPhone, setApplicantPhone] = useState(isAuthenticated ? user.phone || '' : '');
  const [applicantEmail, setApplicantEmail] = useState(isAuthenticated ? user.email || '' : '');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [resumeNotes, setResumeNotes] = useState('');

  const filteredJobs = useMemo(() => {
    return jobListings.filter((j) => {
      if (typeFilter && j.employment_type !== typeFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          j.title.toLowerCase().includes(q) ||
          j.company_name.toLowerCase().includes(q) ||
          j.location.toLowerCase().includes(q) ||
          j.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [jobListings, typeFilter, query]);

  const myApplications = useMemo(() => {
    if (!isAuthenticated) return jobInquiries;
    return jobInquiries.filter(
      (inq) =>
        (user.email && inq.applicant_email.toLowerCase() === user.email.toLowerCase()) ||
        inq.applicant_name.toLowerCase() === user.full_name.toLowerCase()
    );
  }, [jobInquiries, isAuthenticated, user]);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;
    if (!applicantName.trim() || !applicantPhone.trim() || !applicantEmail.trim() || !resumeNotes.trim()) {
      addToast('Please fill in your name, email, phone, and summary.', 'error');
      return;
    }
    addJobInquiry({
      job_id: selectedJob.id,
      job_title: selectedJob.title,
      poster_name: selectedJob.company_name,
      applicant_name: applicantName.trim(),
      applicant_phone: applicantPhone.trim(),
      applicant_email: applicantEmail.trim(),
      portfolio_url: portfolioUrl.trim() || undefined,
      resume_notes: resumeNotes.trim(),
      status: 'new',
    });
    addToast('Your job application has been submitted.', 'success', 'Application Sent');
    setSelectedJob(null);
    setResumeNotes('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-[#142B4A] rounded-2xl p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F47B20]">
            <Briefcase className="w-4 h-4" />
            <span>Jobs &amp; Partner Opportunities</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">
            Careers, Dispatch Fleet Roles &amp; Regional Partner Openings
          </h1>
          <p className="text-xs sm:text-sm text-slate-200">
            Explore verified full-time, remote, logistics coordination, and regional onboarding roles across all 36 Nigerian states and FCT Abuja.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSearchParams(showMine ? {} : { mine: '1' })}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold border min-h-[44px] ${
              showMine ? 'bg-[#F47B20] border-[#F47B20] text-white' : 'bg-white/10 border-white/20 text-white'
            }`}
          >
            My Applications ({myApplications.length})
          </button>
          <Link
            to="/join-team"
            className="px-4 py-2.5 rounded-xl bg-white text-[#142B4A] text-xs font-bold inline-flex items-center gap-1.5 min-h-[44px]"
          >
            <span>Operations Team Application</span>
          </Link>
        </div>
      </div>

      {/* Partner Quick Links */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link
          to="/logistics/register"
          className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between hover:border-[#F47B20] transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#F47B20] flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-[#142B4A]">Become a Dispatch Rider or Logistics Partner</div>
              <div className="text-[11px] text-slate-500">Free partner onboarding across all 36 states &amp; FCT Abuja</div>
            </div>
          </div>
          <span className="text-xs font-bold text-[#F47B20]">Register Free</span>
        </Link>
        <Link
          to="/sell"
          className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between hover:border-[#142B4A] transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#142B4A] flex items-center justify-center">
              <StoreIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-[#142B4A]">Open a Seller Store on Mega Store</div>
              <div className="text-[11px] text-slate-500">Free registration, ₦500/month active seller subscription</div>
            </div>
          </div>
          <span className="text-xs font-bold text-[#142B4A]">Start Selling</span>
        </Link>
      </div>

      {showMine ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg font-extrabold text-[#142B4A]">
              My Job Applications ({myApplications.length})
            </h2>
            <button type="button" onClick={() => setSearchParams({})} className="text-xs font-bold text-[#F47B20]">
              View All Openings
            </button>
          </div>
          {myApplications.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">No job applications submitted yet.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myApplications.map((app) => (
                <div key={app.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#142B4A]">{app.job_title}</span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold uppercase text-[#142B4A]">
                      {app.status}
                    </span>
                  </div>
                  <div className="text-slate-500">{app.poster_name}</div>
                  <div className="text-slate-600 line-clamp-2">{app.resume_notes}</div>
                  <div className="text-[10px] text-slate-400">
                    Submitted {new Date(app.created_at).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 text-xs">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search role title, logistics fleet, Lagos, Abuja..."
              className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
            />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#142B4A]"
            >
              <option value="">All Employment Types</option>
              <option value="Full-Time">Full-Time</option>
              <option value="Part-Time">Part-Time</option>
              <option value="Remote">Remote</option>
              <option value="Commission / Agent">Commission / Agent</option>
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredJobs.map((job) => (
              <div
                key={job.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded bg-[#F3F5F8] text-[#142B4A] font-bold text-[11px]">
                      {job.employment_type}
                    </span>
                    <span className="text-[11px] font-bold text-[#F47B20] tabular-nums">{job.compensation}</span>
                  </div>
                  <h3 className="font-heading text-base font-extrabold text-[#142B4A]">{job.title}</h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">{job.company_name}</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {job.location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {new Date(job.posted_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{job.description}</p>
                  <div className="space-y-1 pt-1">
                    {job.requirements.map((req, idx) => (
                      <div key={idx} className="text-[11px] text-slate-600 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{req}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedJob(job)}
                  className="w-full py-2.5 rounded-xl bg-[#142B4A] hover:bg-[#0f213a] text-white text-xs font-bold inline-flex items-center justify-center gap-2 min-h-[44px]"
                >
                  <Send className="w-3.5 h-3.5 text-[#F47B20]" />
                  <span>Apply Now</span>
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Apply Modal */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-heading font-bold text-base text-[#142B4A]">Apply for Position</h3>
              <button type="button" onClick={() => setSelectedJob(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="font-bold text-[#142B4A]">{selectedJob.title}</div>
              <div className="text-slate-500">
                {selectedJob.company_name} • {selectedJob.location}
              </div>
            </div>
            <form onSubmit={handleApply} className="space-y-3 text-xs">
              <input
                type="text"
                value={applicantName}
                onChange={(e) => setApplicantName(e.target.value)}
                placeholder="Full Name *"
                required
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="tel"
                  value={applicantPhone}
                  onChange={(e) => setApplicantPhone(e.target.value)}
                  placeholder="Phone / WhatsApp *"
                  required
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
                <input
                  type="email"
                  value={applicantEmail}
                  onChange={(e) => setApplicantEmail(e.target.value)}
                  placeholder="Email *"
                  required
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
              </div>
              <input
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="LinkedIn / Portfolio URL (optional)"
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
              />
              <textarea
                rows={3}
                value={resumeNotes}
                onChange={(e) => setResumeNotes(e.target.value)}
                placeholder="Briefly describe your experience and location..."
                required
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#F47B20] text-white font-bold min-h-[44px]">
                Submit Application
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
