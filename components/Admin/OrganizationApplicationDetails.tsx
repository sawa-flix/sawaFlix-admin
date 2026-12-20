'use client';
import React from 'react';
import { Building2, ExternalLink, FileText, Globe, User } from 'lucide-react';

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

function Field({ label, value }: { label: string; value?: React.ReactNode }) {
    return (
        <div>
            <label className="text-xs text-gray-500 block">{label}</label>
            <div className="text-gray-300 break-words">{value || 'Not provided'}</div>
        </div>
    );
}

function DocumentLink({ label, url }: { label: string; url?: string | null }) {
    if (!url) {
        return (
            <div className="flex items-center gap-3 p-4 bg-gray-800/40 rounded-lg border border-dashed border-gray-700">
                <div className="p-2 bg-gray-700/40 rounded text-gray-500"><FileText size={20} /></div>
                <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-400 truncate">{label}</p>
                    <p className="text-xs text-gray-600">Not submitted</p>
                </div>
            </div>
        );
    }
    const content = (
        <>
            <div className="p-2 bg-red-500/10 rounded text-red-500"><FileText size={20} /></div>
            <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{label}</p>
                <p className="text-xs text-gray-500 truncate">{isHttpUrl(url) ? 'Click to open document' : url}</p>
            </div>
            {isHttpUrl(url) && <ExternalLink size={16} className="text-gray-500" />}
        </>
    );
    const className = 'flex items-center gap-3 p-4 bg-gray-800 rounded-lg border border-gray-700 hover:bg-gray-700 transition-colors w-full text-left';
    return isHttpUrl(url)
        ? <a href={url} target="_blank" rel="noopener noreferrer" className={className}>{content}</a>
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
                <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
                    <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                        <Building2 size={18} className="text-red-500" />
                        Organization
                    </h2>
                    <div className="space-y-4">
                        <Field label="Legal Name" value={<span className="text-white font-medium">{data.legal_name}</span>} />
                        <Field label="Brand / Public Name" value={data.brand_name} />
                        <div>
                            <label className="text-xs text-gray-500 block">Organization Type</label>
                            <div className="inline-block mt-1 px-3 py-1 rounded-full bg-red-600/10 text-red-500 text-sm font-medium border border-red-600/20">
                                {data.organization_type || 'Unspecified'}
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <Field label="Country" value={data.primary_country} />
                            <Field label="Registration No." value={data.incorporation_number} />
                        </div>
                        <Field
                            label="Website"
                            value={data.website_url && isHttpUrl(data.website_url)
                                ? <a href={data.website_url} target="_blank" rel="noopener noreferrer" className="text-red-400 hover:underline">{data.website_url}</a>
                                : data.website_url}
                        />
                        <Field label="Submitted" value={data.submitted_at ? new Date(data.submitted_at).toLocaleString() : undefined} />
                    </div>
                </div>

                <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
                    <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                        <User size={18} className="text-red-500" />
                        Authorized Representative
                    </h2>
                    <div className="space-y-4">
                        <Field label="Full Name" value={<span className="text-white font-medium">{data.representative_full_name}</span>} />
                        <Field label="Title" value={data.representative_title} />
                        <Field
                            label="Email"
                            value={data.representative_email
                                ? <a href={`mailto:${data.representative_email}`} className="text-red-400 hover:underline">{data.representative_email}</a>
                                : undefined}
                        />
                    </div>
                </div>
            </div>

            <div className="space-y-6 lg:col-span-2">
                <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
                    <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                        <Globe size={18} className="text-red-500" />
                        Profile & Portfolio
                    </h2>
                    <div className="space-y-5">
                        <div>
                            <label className="text-xs text-gray-500 block">Description</label>
                            <div className="text-gray-300 text-sm mt-1 leading-relaxed whitespace-pre-line">{data.description || 'No description provided'}</div>
                        </div>
                        {data.sectors && data.sectors.length > 0 && (
                            <div>
                                <label className="text-xs text-gray-500 block">Sectors</label>
                                <div className="flex flex-wrap gap-2 mt-1">
                                    {data.sectors.map(sector => (
                                        <span key={sector} className="px-2 py-0.5 rounded bg-gray-800 text-gray-300 text-xs border border-gray-700">{sector}</span>
                                    ))}
                                </div>
                            </div>
                        )}
                        <div>
                            <label className="text-xs text-gray-500 block mb-2">Portfolio Links</label>
                            {portfolio.length > 0 ? (
                                <div className="flex flex-wrap gap-3">
                                    {portfolio.map((link, i) => (
                                        <a key={i} href={link.url} target="_blank" rel="noopener noreferrer"
                                            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 transition-colors border border-gray-700 max-w-full">
                                            <ExternalLink size={14} className="shrink-0" />
                                            <span className="text-sm truncate">{link.label}</span>
                                        </a>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-gray-500 text-sm">No portfolio links submitted.</p>
                            )}
                        </div>
                    </div>
                </div>

                <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
                    <h2 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
                        <FileText size={18} className="text-red-500" />
                        Verification Documents
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <DocumentLink label="Certificate of Incorporation" url={data.certificate_of_incorporation_url} />
                        <DocumentLink label="Representative ID / Passport" url={data.representative_id_url} />
                        <DocumentLink label="Tax Certificate" url={data.tax_certificate_url} />
                        <DocumentLink label="Proof of Address" url={data.proof_of_address_url} />
                        {rightsDocs.map((url, i) => (
                            <DocumentLink key={url + i} label={`Rights Documentation ${rightsDocs.length > 1 ? i + 1 : ''}`.trim()} url={url} />
                        ))}
                    </div>
                </div>

                {data.review_notes && (
                    <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
                        <h2 className="text-sm font-semibold text-gray-400 mb-2 uppercase tracking-wider">Previous Review Notes</h2>
                        <p className="text-gray-300 text-sm whitespace-pre-line">{data.review_notes}</p>
                    </div>
                )}
            </div>
        </div>
    );
}
