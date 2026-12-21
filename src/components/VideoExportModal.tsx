import { useEffect, useRef, useState } from 'react';
import {
  exportDeckVideo,
  TOTAL_VIDEO_SECONDS,
  VIDEO_FORMATS,
  type ExportController,
  type ExportResult,
  type FormatConfig,
  type VideoFormat,
  type VideoFps,
} from '../utils/videoExporter';

interface VideoExportModalProps {
  open: boolean;
  onClose: () => void;
  controllerRef: React.MutableRefObject<ExportController | null>;
  ambientBgUrl: string;
}

export function VideoExportModal({
  open,
  onClose,
  controllerRef,
  ambientBgUrl,
}: VideoExportModalProps) {
  const [selectedFormat, setSelectedFormat] = useState<VideoFormat>('reel');
  const [selectedFps, setSelectedFps] = useState<VideoFps>(60);
  const [isRecording, setIsRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [frameInfo, setFrameInfo] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (result?.blobUrl) {
        URL.revokeObjectURL(result.blobUrl);
      }
    };
  }, [result?.blobUrl]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRecording) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isRecording, onClose, open]);

  if (!open) return null;

  const formatConfig: FormatConfig =
    VIDEO_FORMATS.find((f) => f.id === selectedFormat) ?? VIDEO_FORMATS[0];

  const handleStartExport = async () => {
    const controller = controllerRef.current;
    if (!controller) {
      setErrorMsg('3D engine is still loading.');
      return;
    }

    if (result?.blobUrl) {
      URL.revokeObjectURL(result.blobUrl);
      setResult(null);
    }

    setErrorMsg(null);
    setProgress(0);
    setStatusText('Initializing HD encoder...');
    setFrameInfo(`${formatConfig.width}×${formatConfig.height} · ${selectedFps} FPS`);
    setIsRecording(true);

    const abort = new AbortController();
    abortRef.current = abort;

    try {
      const exportResult = await exportDeckVideo(formatConfig, {
        controller,
        ambientBgUrl,
        fps: selectedFps,
        onProgress: (pct, text, info) => {
          setProgress(pct);
          setStatusText(text);
          setFrameInfo(info);
        },
        signal: abort.signal,
      });
      setResult(exportResult);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setErrorMsg(err instanceof Error ? err.message : 'Video export failed.');
      }
    } finally {
      setIsRecording(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    setIsRecording(false);
    setProgress(0);
    setStatusText('');
    setFrameInfo('');
  };

  return (
    <div
      className="video-modal-backdrop"
      onClick={() => {
        if (!isRecording) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="video-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="video-modal-head">
          <div>
            <div className="video-modal-kicker">KLYVEN · HD MP4 RENDERER</div>
            <h3 className="video-modal-title">
              {isRecording
                ? 'Rendering HD Video...'
                : result
                ? 'Your HD Video Is Ready'
                : 'Export Presentation Video'}
            </h3>
          </div>
          {!isRecording && (
            <button
              type="button"
              className="video-modal-close"
              onClick={onClose}
              aria-label="Close video export"
            >
              ✕
            </button>
          )}
        </div>

        {isRecording ? (
          <div className="video-progress-box">
            <p className="video-modal-desc" style={{ marginBottom: 14 }}>
              Each frame is rendered offline at native <strong>{formatConfig.width}×{formatConfig.height}</strong> for
              buttery-smooth playback with zero dropped frames.
            </p>
            <div className="video-progress-stats">
              <span>{statusText}</span>
              <span className="video-progress-pct">{Math.round(progress * 100)}%</span>
            </div>
            <div className="video-rec-track" style={{ height: 6, marginBottom: 10 }}>
              <div
                className="video-rec-fill"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
            <div className="video-done-meta" style={{ marginBottom: 20 }}>
              <span>{frameInfo}</span>
              <span>Locked frame timing</span>
            </div>
            <div className="video-modal-actions">
              <button type="button" className="video-btn-secondary" onClick={handleCancel}>
                Cancel Export
              </button>
            </div>
          </div>
        ) : result ? (
          <div className="video-done-wrap">
            <video
              className="video-preview"
              src={result.blobUrl}
              controls
              playsInline
              autoPlay
              loop
            />
            <div className="video-done-meta">
              <span>{result.codecLabel}</span>
              <span>{(result.sizeBytes / (1024 * 1024)).toFixed(1)} MB</span>
            </div>
            <div className="video-modal-actions">
              <a className="video-btn-primary" href={result.blobUrl} download={result.filename}>
                Download MP4
              </a>
              <button
                type="button"
                className="video-btn-secondary"
                onClick={() => {
                  URL.revokeObjectURL(result.blobUrl);
                  setResult(null);
                }}
              >
                Export Another
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="video-modal-desc">
              Renders every frame offline at full HD (~{Math.round(TOTAL_VIDEO_SECONDS)}s) into a
              smooth, lag-free MP4 ready for Instagram Reels, Stories, LinkedIn, and YouTube.
            </p>

            <div className="video-format-grid">
              {VIDEO_FORMATS.map((fmt) => {
                const active = fmt.id === selectedFormat;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    className={`video-format-btn${active ? ' is-selected' : ''}`}
                    onClick={() => setSelectedFormat(fmt.id)}
                  >
                    <span className="video-format-ratio">{fmt.ratio}</span>
                    <span className="video-format-label">{fmt.label}</span>
                    <span className="video-format-desc">{fmt.description}</span>
                    <span className="video-format-res">
                      {fmt.width}×{fmt.height}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="video-fps-row">
              <span className="video-fps-label">Frame Rate</span>
              <div className="video-fps-toggle">
                <button
                  type="button"
                  className={`video-fps-btn${selectedFps === 60 ? ' is-selected' : ''}`}
                  onClick={() => setSelectedFps(60)}
                >
                  60 FPS · Ultra Smooth
                </button>
                <button
                  type="button"
                  className={`video-fps-btn${selectedFps === 30 ? ' is-selected' : ''}`}
                  onClick={() => setSelectedFps(30)}
                >
                  30 FPS · Faster
                </button>
              </div>
            </div>

            {errorMsg && <p className="video-modal-error">{errorMsg}</p>}

            <div className="video-modal-actions">
              <button type="button" className="video-btn-primary" onClick={handleStartExport}>
                Render HD MP4
              </button>
              <button type="button" className="video-btn-secondary" onClick={onClose}>
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
