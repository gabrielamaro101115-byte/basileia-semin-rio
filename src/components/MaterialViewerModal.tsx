import { useEffect, useState } from 'react';
import { Download, ExternalLink, FileText, Globe, PlayCircle, X } from 'lucide-react';
import { api } from '../api/client';
import type { StudyMaterial } from '../types';

interface MaterialViewerModalProps {
  material: StudyMaterial | null;
  token: string;
  onClose: () => void;
}

function getSafeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getVideoEmbedUrl(raw: string): { kind: 'iframe' | 'video' | 'link'; src: string } {
  const safe = getSafeExternalUrl(raw);
  if (!safe) return { kind: 'link', src: '' };
  const parsed = new URL(safe);
  const host = parsed.hostname.toLowerCase();

  if (host.includes('youtube.com')) {
    const vid = parsed.searchParams.get('v');
    if (vid && /^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
      return { kind: 'iframe', src: `https://www.youtube.com/embed/${vid}` };
    }
    if (parsed.pathname.startsWith('/embed/')) {
      return { kind: 'iframe', src: safe };
    }
  }
  if (host === 'youtu.be') {
    const vid = parsed.pathname.slice(1);
    if (vid && /^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
      return { kind: 'iframe', src: `https://www.youtube.com/embed/${vid}` };
    }
  }
  if (host.includes('vimeo.com')) {
    const match = parsed.pathname.match(/\/(\d+)/);
    if (match) {
      return { kind: 'iframe', src: `https://player.vimeo.com/video/${match[1]}` };
    }
  }
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(parsed.pathname)) {
    return { kind: 'video', src: safe };
  }
  return { kind: 'link', src: safe };
}

export function MaterialViewerModal({ material, token, onClose }: MaterialViewerModalProps) {
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    if (!material) return;
    const isInternalPdf = material.type === 'PDF' && material.url.startsWith('/api/materials/');
    if (!isInternalPdf) {
      setPdfBlobUrl(null);
      setPdfError(null);
      return;
    }

    let revoked = false;
    let createdUrl: string | null = null;
    setLoadingPdf(true);
    setPdfError(null);

    api
      .fetchPdfBlobUrl(token, material.url, false)
      .then((blobUrl) => {
        if (revoked) {
          URL.revokeObjectURL(blobUrl);
          return;
        }
        createdUrl = blobUrl;
        setPdfBlobUrl(blobUrl);
      })
      .catch((err) => {
        if (!revoked) {
          setPdfError(err instanceof Error ? err.message : 'Erro ao carregar PDF.');
        }
      })
      .finally(() => {
        if (!revoked) setLoadingPdf(false);
      });

    return () => {
      revoked = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [material, token]);

  if (!material) return null;

  const isInternalPdf = material.type === 'PDF' && material.url.startsWith('/api/materials/');
  const safeExternal = getSafeExternalUrl(material.url);
  const videoEmbed = material.type === 'Videoaula' ? getVideoEmbedUrl(material.url) : null;

  const downloadFilename = `${material.title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 50)}.pdf`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="viewer-modal-title"
      className="fixed inset-0 z-50 bg-[#0D1646]/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="text-xs text-[#475569]">
              <span className="font-semibold text-[#C59434]">{material.type}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>{material.module}</span>
              {material.durationOrPages && (
                <>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span>{material.durationOrPages}</span>
                </>
              )}
            </div>
            <h3 id="viewer-modal-title" className="font-display text-2xl font-semibold text-[#0D1646] truncate">
              {material.title}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar visualizador"
            className="p-2 text-[#475569] hover:text-[#0D1646] hover:bg-[#F5F6FA] rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          <p className="text-sm text-[#475569] leading-relaxed">{material.description}</p>

          {material.type === 'PDF' && (
            <div className="space-y-4">
              {isInternalPdf ? (
                <>
                  {loadingPdf && (
                    <div className="h-80 rounded-lg border border-slate-200 bg-[#F5F6FA] flex items-center justify-center text-sm text-[#475569]">
                      Carregando apostila PDF...
                    </div>
                  )}
                  {pdfError && (
                    <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800">
                      {pdfError}
                    </div>
                  )}
                  {pdfBlobUrl && !loadingPdf && (
                    <iframe
                      title={material.title}
                      src={pdfBlobUrl}
                      className="w-full h-[460px] rounded-lg border border-slate-200 bg-[#F5F6FA]"
                    />
                  )}
                </>
              ) : (
                <div className="p-6 rounded-lg border border-slate-200 bg-[#F5F6FA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <FileText className="w-6 h-6 text-[#0D1646] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-[#0D1646]">
                        Documento PDF Externo
                      </div>
                      <p className="text-xs text-[#475569]">
                        Este arquivo está hospedado em endereço externo autorizado pelo docente.
                      </p>
                    </div>
                  </div>
                  {safeExternal && (
                    <a
                      href={safeExternal}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] rounded-lg whitespace-nowrap shrink-0"
                    >
                      Abrir PDF
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {material.type === 'Videoaula' && videoEmbed && (
            <div className="space-y-3">
              {videoEmbed.kind === 'iframe' && (
                <div className="aspect-video w-full rounded-lg overflow-hidden border border-slate-200 bg-[#0D1646]">
                  <iframe
                    title={material.title}
                    src={videoEmbed.src}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              )}
              {videoEmbed.kind === 'video' && (
                <video
                  controls
                  src={videoEmbed.src}
                  className="w-full rounded-lg border border-slate-200 bg-black max-h-[440px]"
                />
              )}
              {videoEmbed.kind === 'link' && videoEmbed.src && (
                <div className="p-6 rounded-lg border border-slate-200 bg-[#F5F6FA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <PlayCircle className="w-6 h-6 text-[#0D1646] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-[#0D1646]">
                        Reprodução de Videoaula Gravada
                      </div>
                      <p className="text-xs text-[#475569]">
                        Clique no botão ao lado para assistir à aula na plataforma de origem.
                      </p>
                    </div>
                  </div>
                  <a
                    href={videoEmbed.src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] rounded-lg whitespace-nowrap shrink-0"
                  >
                    Assistir Videoaula
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          )}

          {material.type === 'Link' && (
            <div className="p-6 rounded-lg border border-slate-200 bg-[#F5F6FA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <Globe className="w-6 h-6 text-[#0D1646] shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-semibold text-[#0D1646]">
                    Link de Referência Acadêmica
                  </div>
                  <p className="text-xs text-[#475569] truncate">
                    {safeExternal ?? material.url}
                  </p>
                </div>
              </div>
              {safeExternal && (
                <a
                  href={safeExternal}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] rounded-lg whitespace-nowrap shrink-0"
                >
                  Acessar Link
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-[#F5F6FA] flex items-center justify-between gap-4">
          <span className="text-xs text-[#475569]">
            Docente: <strong className="text-[#0D1646]">{material.authorName}</strong>
          </span>
          <div className="flex items-center gap-3">
            {material.type === 'PDF' && isInternalPdf && pdfBlobUrl && (
              <a
                href={pdfBlobUrl}
                download={downloadFilename}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0D1646] bg-[#E0B556] hover:bg-[#C59434] hover:text-white rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Baixar PDF
              </a>
            )}
            {material.type === 'Videoaula' && safeExternal && (
              <a
                href={safeExternal}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0D1646] bg-white border border-slate-300 hover:border-[#0D1646] rounded-lg transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Abrir na origem
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0D1646] hover:bg-[#16225C] rounded-lg transition-colors cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
