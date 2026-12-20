'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
    ArrowLeft,
    CheckCircle,
    XCircle,
    MessageCircle,
    FileText,
    ExternalLink,
    Play,
    User,
    Clock,
    Globe,
    Eye,
    Loader2,
    AlertCircle,
    Building2,
    X,
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { getFriendlyError } from '@/utils/errorMessages';
import { useAdminNotifications } from '@/contexts/AdminNotificationContext';
import { SawaflixLoader } from '@/components/SawaflixLogo';
import OrganizationApplicationDetails, { OrganizationApplication } from './OrganizationApplicationDetails';

interface VerificationData {
    id: string;
    status: 'pending' | 'approved' | 'rejected' | 'info_requested';
    identity: {
        legalName: string;
        stageName?: string;
        email: string;
        phone: string;
        dob?: string;
        nationality?: string;
        location?: string;
        avatarUrl?: string;
    };
    professional: {
        category: string;
        bio: string;
        yearsActive: number;
        experience?: string | number;
        ethnicGroup?: string;
        languages?: string[];
        focusArea?: string;
        signatureDishes?: string;
        roles?: string[];
        filmography?: string;
        genre?: string[];
        label?: string;
    };
    portfolio: {
        links: { url: string; type: 'youtube' | 'spotify' | 'other' }[];
        videos: { url: string; title: string; description?: string }[];
    };
    documents: {
        idCardUrl: string;
        selfieUrl?: string;
        endorsementUrl?: string;
        distributorProofUrl?: string;
        productionProofUrl?: string;
        foodLicenseUrl?: string;
        verificationVideoUrl?: string;
    };
}

// Simple Toast notification for immediate UI feedback
function Toast({ message, type, onClose }: { message: string; type: 'success' | 'error'; onClose: () => void }) {
    useEffect(() => {
        const t = setTimeout(onClose, 4000);
        return () => clearTimeout(t);
    }, [onClose]);

    return (
        <div className={`fixed top-6 right-6 z-[100] flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-white shadow-lg border text-xs font-semibold animate-in slide-in-from-top duration-300 ${type === 'success' ? 'border-emerald-200 text-emerald-700' : 'border-rose-200 text-rose-700'}`}>
            {type === 'success' ? <CheckCircle size={16} className="text-emerald-500" /> : <AlertCircle size={16} className="text-rose-500" />}
            <span>{message}</span>
        </div>
    );
}
const LIVEURL = process.env.NEXT_PUBLIC_ADMIN_BACKEND_URL || 'https://adminapi.sawaflix.com';
const supabase = createClient();
export default function VerificationDetails({ id }: { id: string }) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const applicantType: 'creator' | 'org' = searchParams.get('type') === 'org' ? 'org' : 'creator';
    const [data, setData] = useState<VerificationData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionModal, setActionModal] = useState<'approve' | 'reject' | 'info' | null>(null);
    const [feedback, setFeedback] = useState('');
    const [actionLoading, setActionLoading] = useState(false);

    // Feature: Media Viewer & Toast (HEAD)
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
    const [viewerMedia, setViewerMedia] = useState<{ url: string; type: 'image' | 'youtube' | 'video' | 'other' } | null>(null);

    // Feature: Admin Notifications (AdminVerification)
    const { addNotification } = useAdminNotifications();

    const getYouTubeEmbedUrl = (url: string) => {
        try {
            const urlObj = new URL(url);
            let videoId = '';
            if (urlObj.hostname.includes('youtube.com')) {
                videoId = urlObj.searchParams.get('v') || '';
            } else if (urlObj.hostname.includes('youtu.be')) {
                videoId = urlObj.pathname.slice(1);
            }
            return videoId ? `https://www.youtube.com/embed/${videoId}?autoplay=1` : url;
        } catch {
            return url;
        }
    };

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            setError('');
            try {
                // Validate JWT server-side before using the token
                const { data: { user: authUser } } = await supabase.auth.getUser();
                if (!authUser) {
                    setError('Not authenticated. Please log in.');
                    setLoading(false);
                    return;
                }
                const { data: { session } } = await supabase.auth.getSession();
                const headers = {
                    'Authorization': `Bearer ${session?.access_token}`,
                    'Content-Type': 'application/json'
                };

                // Strategy 1: Path parameter (Standard)
                console.log(`[Strategy 1] Fetching by Path: ${LIVEURL}/api/admin/verifications/${id}?type=${applicantType}`);
                let res = await fetch(`${LIVEURL}/api/admin/verifications/${id}?type=${applicantType}`, { headers });
                
                // Strategy 2: Query parameter (Fallback for some backend versions)
                if (res.status === 404 && applicantType === 'creator') {
                    console.warn(`[Strategy 2] Path param failed. Retrying with Query param: ${LIVEURL}/api/admin/verifications?id=${id}`);
                    res = await fetch(`${LIVEURL}/api/admin/verifications?id=${id}`, { headers });
                }

                if (res.status === 401 || res.status === 403) {
                    router.push('/login?error=Access+denied.+This+portal+is+restricted+to+administrators+only.');
                    return;
                }
                
                if (!res.ok) {
                    const status = res.status;
                    const statusText = res.statusText;
                    const url = res.url;
                    throw new Error(`BACKEND_ERROR|${status}|${statusText}|${url}`);
                }
                
                const result = await res.json();
                setData(result.data);
            } catch (err: any) {
                console.error('Fetch error:', err);
                setError(getFriendlyError(err));
            } finally {
                setLoading(false);
            }
        };

        if (id) fetchData();
    }, [id, applicantType]);

    const resolveName = (item: any) => {
        if (!item) return "Unknown Creator";
        return item.stage_name || item.identity?.stageName || item.legal_name || item.full_name || (item.identity?.legalName) || "Unknown Creator";
    };

    const handleAction = async (type: 'approve' | 'reject' | 'info') => {
        if ((type === 'reject' || type === 'info') && !feedback.trim()) {
            setToast({ message: 'Please enter a message before submitting.', type: 'error' });
            return;
        }
        if ((type === 'reject' || type === 'info') && feedback.trim().length < 5) {
            setToast({ message: 'Please enter at least 5 characters.', type: 'error' });
            return;
        }

        setActionLoading(true);

        try {
            // Validate JWT server-side before using the token
            const { data: { user: authUser } } = await supabase.auth.getUser();
            const { data: { session } } = await supabase.auth.getSession();
            
            if (!authUser || !session) {
                console.warn('No auth session available for verification action');
                window.location.href = '/login';
                return;
            }

            const actionEndpointMap: Record<'approve' | 'reject' | 'info', string> = {
                approve: 'approve',
                reject: 'reject',
                info: 'request-info',
            };
            const url = `${LIVEURL}/api/admin/verifications/${id}/${actionEndpointMap[type]}`;
            
            const res = await fetch(url, {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${session.access_token}`,
                    'Content-Type': 'application/json' 
                },
                body: JSON.stringify({
                    type: applicantType,
                    notes: feedback.trim() || (type === 'approve' ? 'Approved by admin' : `Action: ${type}`)
                })
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || errData.message || `Failed to ${type} verification`);
            }

            // Sync with Global Admin Notifications
            const creatorName = resolveName(data);
            const subject = applicantType === 'org' ? 'Organization' : 'Creator';
            addNotification({
                type: type === 'approve' ? 'approved' : type === 'reject' ? 'rejected' : 'info',
                title: type === 'approve' ? `${subject} Approved` : type === 'reject' ? `${subject} Rejected` : 'Info Requested',
                message: `${creatorName} has been ${type === 'approve' ? 'approved' : type === 'reject' ? 'rejected' : 'sent a request for more info'}.`
            });

            // Local Toast & Optimistic UI
            if (type === 'approve') {
                setToast({ message: `${subject} approved successfully! Redirecting...`, type: 'success' });
                if (data) setData({ ...data, status: 'approved' });
                setTimeout(() => router.push('/admin'), 1500);
            } else if (type === 'reject') {
                setToast({ message: 'Submission rejected. Redirecting...', type: 'success' });
                if (data) setData({ ...data, status: 'rejected' });
                setTimeout(() => router.push('/admin'), 1500);
            } else {
                setToast({ message: `Message sent to ${applicantType === 'org' ? 'the organization' : 'creator'}. Submission stays in queue.`, type: 'success' });
                if (data) setData({ ...data, status: 'info_requested' });
            }

            setActionModal(null);
            setFeedback('');

        } catch (err: any) {
            console.error(err);
            setToast({ message: getFriendlyError(err), type: 'error' });
            addNotification({
                type: 'info',
                title: 'Action Failed',
                message: `Failed to ${type} ${resolveName(data)}. Please try again.`
            });
        } finally {
            setActionLoading(false);
        }
    };

    const statusConfig = {
        pending: { label: 'Pending', className: 'bg-amber-50 text-amber-600 border-amber-200', icon: <Clock size={11} /> },
        approved: { label: 'Approved', className: 'bg-emerald-50 text-emerald-600 border-emerald-200', icon: <CheckCircle size={11} /> },
        rejected: { label: 'Rejected', className: 'bg-rose-50 text-rose-600 border-rose-200', icon: <XCircle size={11} /> },
        info_requested: { label: 'Info Requested', className: 'bg-sky-50 text-sky-600 border-sky-200', icon: <MessageCircle size={11} /> },
    };

    if (loading) {
        return (
            <div className="flex h-[50vh] items-center justify-center">
                <SawaflixLoader size={54} text="Loading application..." />
            </div>
        );
    }

    if (error || !data) {
        const fallbackName = searchParams.get('name') || "Unknown Creator";
        const fallbackCategory = searchParams.get('category') || "Unknown Category";

        const generateReport = () => {
            const report = `FRONTEND DIAGNOSTIC REPORT\n--------------------------\nTarget ID: ${id}\nReported Error: ${error}\nTimestamp: ${new Date().toISOString()}\nBrowser: ${navigator.userAgent}\nSuggested Fix: Backend devs should ensure the [id] route supports searching by creator_id/submission_id.`;
            navigator.clipboard.writeText(report);
            setToast({ message: 'Diagnostic report copied to clipboard!', type: 'success' });
        };

        return (
            <div className="max-w-xl mx-auto py-12">
                {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
                <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-8 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto mb-4">
                        <AlertCircle size={26} />
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">Could not load this application</h2>
                    <p className="text-xs text-slate-500 mt-1.5">
                        We couldn&apos;t retrieve the details for <span className="font-semibold text-slate-700">{fallbackName}</span> ({fallbackCategory}).
                    </p>
                    <div className="mt-5 bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-left">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">Error details</p>
                        <code className="text-xs text-slate-600 break-all">{error}</code>
                    </div>
                    <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
                        <Link href="/admin" className="flex-1 px-4 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition-colors">
                            Back to Queue
                        </Link>
                        <button onClick={generateReport} className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl transition-colors shadow-xs cursor-pointer">
                            Copy Backend Report
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const resolvedName = (data as any)?.stage_name || (data as any)?.identity?.stageName || (data as any)?.legal_name || (data as any)?.full_name || data?.identity?.legalName || "Unknown Creator";
    const currentStatus = statusConfig[data.status] ?? statusConfig.pending;
    const isActionable = data.status === 'pending' || data.status === 'info_requested';
    const isOrg = applicantType === 'org';
    const orgData = data as unknown as OrganizationApplication;
    const headerCategory = isOrg ? orgData.organization_type : data?.professional?.category;
    const headerSubtitle = isOrg
        ? (orgData.brand_name && orgData.brand_name !== orgData.legal_name ? orgData.brand_name : orgData.primary_country)
        : data?.identity?.legalName && data.identity.legalName !== resolvedName ? data.identity.legalName : data?.identity?.email;
    const subject = isOrg ? 'organization' : 'creator';

    const documentEntries = data?.documents
        ? Object.entries(data.documents).filter(([key, url]) => key !== 'idCardUrl' && key !== 'selfieUrl' && !!url) as [string, string][]
        : [];
    const prettyKey = (key: string) => key.replace('Url', '').replace(/([A-Z])/g, ' $1').trim();

    return (
        <div className="space-y-6 pb-28">
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

            <Link href="/admin" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors">
                <ArrowLeft size={14} /> Back to Verification Queue
            </Link>

            {/* Header */}
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                    {isOrg ? (
                        <Building2 size={24} className="text-slate-400" />
                    ) : data?.identity?.avatarUrl ? (
                        <img src={data.identity.avatarUrl} alt={resolvedName} className="w-full h-full object-cover" />
                    ) : (
                        <span className="text-slate-500 font-bold text-lg">{resolvedName.charAt(0).toUpperCase()}</span>
                    )}
                </div>
                <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        {isOrg ? 'Organization Verification' : 'Creator Verification'}
                    </p>
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight truncate">{resolvedName}</h1>
                    {headerSubtitle && <p className="text-xs text-slate-500 truncate">{headerSubtitle}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {headerCategory && (
                        <span className="text-[11px] font-medium text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200/80">
                            {headerCategory}
                        </span>
                    )}
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${currentStatus.className}`}>
                        {currentStatus.icon}
                        {currentStatus.label}
                    </span>
                </div>
            </div>

            {isOrg ? (
                <OrganizationApplicationDetails data={orgData} />
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left column */}
                    <div className="space-y-6 lg:col-span-1">
                        <SectionCard icon={<User size={16} />} title="Identity">
                            <div className="space-y-4">
                                <InfoField label="Legal Name" value={data?.identity?.legalName} />
                                <InfoField label="Stage Name" value={data?.identity?.stageName} />
                                {data?.identity?.email && <InfoField label="Email" value={data.identity.email} />}
                                {data?.identity?.phone && <InfoField label="Phone" value={data.identity.phone} />}
                                <div className="grid grid-cols-2 gap-4">
                                    <InfoField label="Date of Birth" value={data?.identity?.dob} />
                                    <InfoField label="Location" value={data?.identity?.location || data?.identity?.nationality} />
                                </div>
                            </div>
                        </SectionCard>

                        <SectionCard icon={<Globe size={16} />} title="Professional Profile">
                            <div className="space-y-4">
                                <InfoField label="Bio" value={data?.professional?.bio} multiline />
                                <div className="grid grid-cols-2 gap-4">
                                    <InfoField label="Experience" value={(() => { const v = data?.professional?.experience || data?.professional?.yearsActive; return typeof v === 'number' ? `${v} year${v === 1 ? '' : 's'}` : v; })()} />
                                    {data?.professional?.label && <InfoField label="Label / Affiliation" value={data.professional.label} />}
                                </div>
                                {data?.professional?.genre && data.professional.genre.length > 0 && (
                                    <div>
                                        <FieldLabel>Genres</FieldLabel>
                                        <div className="flex flex-wrap gap-1.5 mt-1">
                                            {data.professional.genre.map(g => (
                                                <span key={g} className="text-[11px] font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200/80">{g}</span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </SectionCard>
                    </div>

                    {/* Right column */}
                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard icon={<Play size={16} />} title="Portfolio & Content">
                            {data?.portfolio?.links && data.portfolio.links.length > 0 && (
                                <div className="mb-5">
                                    <FieldLabel>Social & Streaming</FieldLabel>
                                    <div className="flex flex-wrap gap-2 mt-1.5">
                                        {data.portfolio.links.map((link, i) => (
                                            <a key={i} href={link.url} target="_blank" rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors">
                                                <ExternalLink size={13} className="text-slate-400" />
                                                <span className="capitalize">{link.type}</span>
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {data?.portfolio?.videos && data.portfolio.videos.length > 0 ? (
                                <div>
                                    <FieldLabel>Submitted Videos</FieldLabel>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-1.5">
                                        {data.portfolio.videos.map((video, i) => (
                                            <button key={i} onClick={() => setViewerMedia({ url: video.url, type: video.url.includes('youtube') || video.url.includes('youtu.be') ? 'youtube' : 'video' })}
                                                className="group relative aspect-video bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 block w-full text-left cursor-pointer">
                                                <div className="absolute inset-0 flex items-center justify-center">
                                                    <span className="w-11 h-11 rounded-full bg-white shadow-xs border border-slate-200 flex items-center justify-center text-slate-500 group-hover:text-red-600 transition-colors">
                                                        <Play size={18} />
                                                    </span>
                                                </div>
                                                <div className="absolute inset-x-0 bottom-0 bg-white/90 border-t border-slate-200 px-3 py-2">
                                                    <p className="text-xs font-semibold text-slate-900 truncate">{video.title}</p>
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                !(data?.portfolio?.links && data.portfolio.links.length > 0) && (
                                    <p className="text-xs text-slate-400">No portfolio items submitted.</p>
                                )
                            )}
                        </SectionCard>

                        <SectionCard icon={<FileText size={16} />} title="Documents & Verification">
                            {(!data?.documents?.idCardUrl && !data?.documents?.selfieUrl && documentEntries.length === 0) ? (
                                <p className="text-xs text-slate-400">No documents submitted.</p>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {data?.documents?.idCardUrl && (
                                        <ImageTile label="National ID / Passport" url={data.documents.idCardUrl} aspect="aspect-[3/2]" onOpen={() => setViewerMedia({ url: data.documents.idCardUrl, type: 'image' })} />
                                    )}
                                    {data?.documents?.selfieUrl && (
                                        <ImageTile label="Selfie with ID" url={data.documents.selfieUrl} aspect="aspect-[3/2]" onOpen={() => setViewerMedia({ url: data.documents.selfieUrl!, type: 'image' })} />
                                    )}
                                    {documentEntries.map(([key, url]) => (
                                        <button
                                            key={key}
                                            onClick={() => {
                                                if (url.match(/\.(pdf|doc|docx|txt)$/i)) {
                                                    window.open(url, '_blank', 'noopener,noreferrer');
                                                } else {
                                                    setViewerMedia({ url, type: url.includes('youtube') || url.includes('youtu.be') ? 'youtube' : url.match(/\.(mp4|webm|ogg|mov)$/i) ? 'video' : 'image' });
                                                }
                                            }}
                                            className="flex items-center gap-3 p-3.5 bg-white rounded-2xl border border-slate-200 hover:bg-slate-50 transition-colors w-full text-left cursor-pointer">
                                            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"><FileText size={16} /></div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-xs font-semibold text-slate-900 truncate capitalize">{prettyKey(key)}</p>
                                                <p className="text-[11px] text-slate-400">Click to view document</p>
                                            </div>
                                            <ExternalLink size={14} className="text-slate-400 shrink-0" />
                                        </button>
                                    ))}
                                </div>
                            )}
                        </SectionCard>
                    </div>
                </div>
            )}

            {/* Sticky Action Bar */}
            <div className="fixed bottom-0 left-0 right-0 lg:left-64 bg-white/95 backdrop-blur border-t border-slate-200 px-4 sm:px-6 lg:px-8 py-3.5 z-40">
                <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
                    <p className="text-xs text-slate-500 hidden sm:block">
                        {!isActionable ? `This application is already ${currentStatus.label.toLowerCase()}.` : `Review the ${subject}'s details, then choose an action.`}
                    </p>
                    <div className="flex gap-2 ml-auto">
                        <button
                            onClick={() => setActionModal('info')}
                            disabled={actionLoading || !isActionable}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                            <MessageCircle size={14} />
                            Request Info
                        </button>
                        <button
                            onClick={() => setActionModal('reject')}
                            disabled={actionLoading || !isActionable}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                            <XCircle size={14} />
                            Reject
                        </button>
                        <button
                            onClick={() => setActionModal('approve')}
                            disabled={actionLoading || !isActionable}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                            {actionLoading ? <Loader2 className="animate-spin" size={14} /> : <CheckCircle size={14} />}
                            Approve
                        </button>
                    </div>
                </div>
            </div>

            {/* Action Modal */}
            {actionModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
                    <div className="bg-white rounded-3xl w-full max-w-lg border border-slate-200 shadow-xl overflow-hidden">
                        <div className="p-6 border-b border-slate-100">
                            <h3 className="text-base font-bold text-slate-900">
                                {actionModal === 'approve' && 'Confirm approval'}
                                {actionModal === 'reject' && 'Reject application'}
                                {actionModal === 'info' && 'Request more information'}
                            </h3>
                            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                {actionModal === 'approve'
                                    ? `You are about to approve "${resolvedName}". ${isOrg ? 'The organization gets publishing access and owner membership.' : 'They will gain verified creator access immediately.'}`
                                    : actionModal === 'reject'
                                        ? `This rejects the application. Give the ${subject} a clear reason.`
                                        : `The application stays in the queue as "Info Requested" until the ${subject} responds.`}
                            </p>
                        </div>

                        <div className="p-6 space-y-4">
                            {actionModal !== 'approve' && (
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        {actionModal === 'reject' ? 'Reason for rejection' : `Message to ${subject}`}
                                        <span className="text-red-500 ml-0.5">*</span>
                                    </label>
                                    <textarea
                                        value={feedback}
                                        onChange={(e) => setFeedback(e.target.value)}
                                        className="w-full h-32 bg-white border border-slate-200 rounded-2xl p-3 text-sm text-slate-900 placeholder:text-slate-400 resize-none focus:outline-none focus:border-red-300 focus:ring-2 focus:ring-red-100 transition-all"
                                        placeholder={
                                            actionModal === 'reject'
                                                ? 'e.g. Your ID document is not clearly readable. Please resubmit with a higher quality image...'
                                                : 'e.g. Please provide a clearer selfie with your ID card visible...'
                                        }
                                    />
                                    <p className="text-[11px] text-slate-400 mt-1">{feedback.trim().length} characters · minimum 5</p>
                                </div>
                            )}

                            <div className="flex justify-end gap-2">
                                <button
                                    onClick={() => { setActionModal(null); setFeedback(''); }}
                                    disabled={actionLoading}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={() => handleAction(actionModal)}
                                    disabled={actionLoading}
                                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-semibold transition-colors shadow-xs disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${actionModal === 'approve' ? 'bg-emerald-600 hover:bg-emerald-700' :
                                        actionModal === 'reject' ? 'bg-rose-600 hover:bg-rose-700' :
                                            'bg-slate-900 hover:bg-slate-800'
                                        }`}
                                >
                                    {actionLoading && <Loader2 className="animate-spin" size={14} />}
                                    {actionModal === 'approve' ? 'Approve' :
                                        actionModal === 'reject' ? 'Reject' : 'Send Request'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Media Viewer */}
            {viewerMedia && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm" onClick={() => setViewerMedia(null)}>
                    <button
                        onClick={() => setViewerMedia(null)}
                        className="absolute top-6 right-6 p-2 bg-white hover:bg-slate-100 text-slate-700 rounded-full shadow-md transition-colors z-[70] cursor-pointer"
                        aria-label="Close preview"
                    >
                        <X size={20} />
                    </button>

                    <div
                        className="relative max-w-5xl w-full max-h-[90vh] flex items-center justify-center"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {viewerMedia.type === 'image' && (
                            <img
                                src={viewerMedia.url}
                                alt="Media preview"
                                className="max-w-full max-h-[90vh] object-contain rounded-2xl shadow-2xl bg-white"
                            />
                        )}
                        {viewerMedia.type === 'youtube' && (
                            <div className="w-full aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl">
                                <iframe
                                    src={getYouTubeEmbedUrl(viewerMedia.url)}
                                    className="w-full h-full"
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                    allowFullScreen
                                />
                            </div>
                        )}
                        {viewerMedia.type === 'video' && (
                            <video
                                src={viewerMedia.url}
                                controls
                                autoPlay
                                className="max-w-full max-h-[90vh] object-contain rounded-2xl shadow-2xl bg-black"
                            />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

function SectionCard({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
    return (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-5 sm:p-6">
            <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                <span className="text-slate-400">{icon}</span>
                {title}
            </h2>
            {children}
        </div>
    );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
    return <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">{children}</span>;
}

function InfoField({ label, value, multiline }: { label: string; value?: React.ReactNode; multiline?: boolean }) {
    const empty = value === undefined || value === null || value === '';
    return (
        <div>
            <FieldLabel>{label}</FieldLabel>
            <div className={`mt-0.5 text-sm ${empty ? 'text-slate-400' : 'text-slate-900'} ${multiline ? 'leading-relaxed whitespace-pre-line' : 'break-words'}`}>
                {empty ? 'Not provided' : value}
            </div>
        </div>
    );
}

function ImageTile({ label, url, aspect, onOpen }: { label: string; url: string; aspect: string; onOpen: () => void }) {
    return (
        <div className="space-y-1.5">
            <FieldLabel>{label}</FieldLabel>
            <button
                onClick={onOpen}
                className={`relative ${aspect} w-full bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 group cursor-pointer block`}
            >
                <img src={url} alt={label} className="w-full h-full object-cover transition-transform group-hover:scale-[1.03]" />
                <span className="absolute inset-0 bg-slate-900/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="w-9 h-9 rounded-full bg-white shadow flex items-center justify-center text-slate-700"><Eye size={16} /></span>
                </span>
            </button>
        </div>
    );
}
