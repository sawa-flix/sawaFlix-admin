'use client';
import React from 'react';
import { Building2, ExternalLink, FileText, Globe, MessageSquareText, User } from 'lucide-react';

// Shape returned by GET /api/admin/verifications/:id?type=org (admin backend).
export interface OrganizationApplication {
    id: string;
    organization_id?: string;
    user_id?: string;
    legal_name?: string;
    brand_name?: string | null;
    organization_type?: string;
    website_url?: string | null;
    primary_country?: string | null;
    description?: string | null;
    representative_full_name?: string;
    representative_title?: string;
    representative_email?: string;
    representative_id_url?: string | null;
    incorporation_number?: string | null;
    certificate_of_incorporation_url?: string | null;
    tax_certificate_url?: string | null;
    proof_of_address_url?: string | null;
    sectors?: string[] | null;
    portfolio_links?: (string | { url?: string; label?: string })[] | null;
    rights_documentation_urls?: string[] | null;
    status: 'pending' | 'approved' | 'rejected' | 'info_requested';
    review_notes?: string | null;
    reviewed_by?: string | null;
    submitted_at?: string | null;
}

const isHttpUrl = (value: string) => /^https?:\/\//i.test(value);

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

function Field({ label, value }: { label: string; value?: React.ReactNode }) {
    const empty = value === undefined || value === null || value === '';
    return (
        <div>
            <FieldLabel>{label}</FieldLabel>
            <div className={`mt-0.5 text-sm break-words ${empty ? 'text-slate-400' : 'text-slate-900'}`}>{empty ? 'Not provided' : value}</div>
        </div>
    );
}

function DocumentLink({ label, url }: { label: string; url?: string | null }) {
    if (!url) {
        return (
            <div className="flex items-center gap-3 p-3.5 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60">
                <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-300 flex items-center justify-center shrink-0"><FileText size={16} /></div>
                <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-500 truncate">{label}</p>
                    <p className="text-[11px] text-slate-400">Not submitted</p>
                </div>
            </div>
        );
    }
    const linkable = isHttpUrl(url);
    const content = (
        <>
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"><FileText size={16} /></div>
            <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">{label}</p>
                <p className="text-[11px] text-slate-400 truncate">{linkable ? 'Click to open document' : url}</p>
            </div>
            {linkable && <ExternalLink size={14} className="text-slate-400 shrink-0" />}
        </>
    );
    const className = 'flex items-center gap-3 p-3.5 bg-white rounded-2xl border border-slate-200 transition-colors w-full text-left';
    return linkable
        ? <a href={url} target="_blank" rel="noopener noreferrer" className={`${className} hover:bg-slate-50`}>{content}</a>
        : <div className={className}>{content}</div>;
}

export default function OrganizationApplicationDetails({ data }: { data: OrganizationApplication }) {
    const portfolio = (data.portfolio_links ?? [])
        .map(link => (typeof link === 'string' ? { url: link, label: link } : { url: link?.url ?? '', label: link?.label || link?.url || '' }))
        .filter(link => link.url);
    const rightsDocs = data.rights_documentation_urls ?? [];

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="space-y-6 lg:col-span-1">
                <SectionCard icon={<Building2 size={16} />} title="Organization">
                    <div className="space-y-4">
                        <Field label="Legal Name" value={data.legal_name} />
                        <Field label="Brand / Public Name" value={data.brand_name} />
                        <Field label="Organization Type" value={data.organization_type} />
                        <div className="grid grid-cols-2 gap-4">
                            <Field label="Country" value={data.primary_country} />
                            <Field label="Registration No." value={data.incorporation_number} />
                        </div>
                        <Field
                            label="Website"
                            value={data.website_url && isHttpUrl(data.website_url)
                                ? <a href={data.website_url} target="_blank" rel="noopener noreferrer" className="text-red-600 hover:text-red-700 font-medium">{data.website_url}</a>
                                : data.website_url}
                        />
                        <Field label="Submitted" value={data.submitted_at ? new Date(data.submitted_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : undefined} />
                    </div>
                </SectionCard>

                <SectionCard icon={<User size={16} />} title="Authorized Representative">
                    <div className="space-y-4">
                        <Field label="Full Name" value={data.representative_full_name} />
                        <Field label="Title" value={data.representative_title} />
                        <Field
                            label="Email"
                            value={data.representative_email
                                ? <a href={`mailto:${data.representative_email}`} className="text-red-600 hover:text-red-700 font-medium">{data.representative_email}</a>
                                : undefined}
                        />
                    </div>
                </SectionCard>
            </div>

            <div className="space-y-6 lg:col-span-2">
                <SectionCard icon={<Globe size={16} />} title="Profile & Portfolio">
                    <div className="space-y-5">
                        <div>
                            <FieldLabel>Description</FieldLabel>
                            <p className={`mt-0.5 text-sm leading-relaxed whitespace-pre-line ${data.description ? 'text-slate-900' : 'text-slate-400'}`}>
                                {data.description || 'No description provided'}
                            </p>
                        </div>
                        {data.sectors && data.sectors.length > 0 && (
                            <div>
                                <FieldLabel>Sectors</FieldLabel>
                                <div className="flex flex-wrap gap-1.5 mt-1">
                                    {data.sectors.map(sector => (
                                        <span key={sector} className="text-[11px] font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200/80">{sector}</span>
                                    ))}
                                </div>
                            </div>
                        )}
                        <div>
                            <FieldLabel>Portfolio Links</FieldLabel>
                            {portfolio.length > 0 ? (
                                <div className="flex flex-wrap gap-2 mt-1.5">
                                    {portfolio.map((link, i) => (
                                        <a key={i} href={link.url} target="_blank" rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors max-w-full">
                                            <ExternalLink size={13} className="text-slate-400 shrink-0" />
                                            <span className="truncate">{link.label}</span>
                                        </a>
                                    ))}
                                </div>
                            ) : (
                                <p className="mt-0.5 text-sm text-slate-400">No portfolio links submitted.</p>
                            )}
                        </div>
                    </div>
                </SectionCard>

                <SectionCard icon={<FileText size={16} />} title="Verification Documents">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <DocumentLink label="Certificate of Incorporation" url={data.certificate_of_incorporation_url} />
                        <DocumentLink label="Representative ID / Passport" url={data.representative_id_url} />
                        <DocumentLink label="Tax Certificate" url={data.tax_certificate_url} />
                        <DocumentLink label="Proof of Address" url={data.proof_of_address_url} />
                        {rightsDocs.map((url, i) => (
                            <DocumentLink key={url + i} label={`Rights Documentation ${rightsDocs.length > 1 ? i + 1 : ''}`.trim()} url={url} />
                        ))}
                    </div>
                </SectionCard>

                {data.review_notes && (
                    <SectionCard icon={<MessageSquareText size={16} />} title="Previous Review Notes">
                        <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">{data.review_notes}</p>
                    </SectionCard>
                )}
            </div>
        </div>
    );
}
