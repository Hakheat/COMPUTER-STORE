import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { X, CheckCircle2, Loader2, RefreshCw, Clock, Download } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';

function BakongEmblem({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="19" fill="#E1232E" />
      {/* 8-point Bakong-inspired geometric star */}
      <g transform="translate(20 20)" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinejoin="round">
        <rect x="-8.5" y="-8.5" width="17" height="17" rx="2" />
        <rect x="-8.5" y="-8.5" width="17" height="17" rx="2" transform="rotate(45)" />
      </g>
      <circle cx="20" cy="20" r="3.4" fill="#fff" />
      <circle cx="20" cy="20" r="1.7" fill="#E1232E" />
    </svg>
  );
}

function KhqrWordmark() {
  return (
    <div className="flex items-center justify-center select-none" aria-label="KHQR">
      <svg viewBox="0 0 210 42" className="h-9 w-auto" aria-hidden="true">
        {/* K */}
        <path
          d="M12 6v30M12 22L31 6M19 16l14 20"
          fill="none"
          stroke="#E1232E"
          strokeWidth="6.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* H */}
        <path
          d="M52 6v30M81 6v30M52 21h29"
          fill="none"
          stroke="#E1232E"
          strokeWidth="6.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Q (square rounded with center red block) */}
        <rect
          x="101"
          y="7"
          width="32"
          height="28"
          rx="5"
          fill="none"
          stroke="#E1232E"
          strokeWidth="6.2"
        />
        <rect x="111.5" y="15.5" width="11" height="11" rx="1.5" fill="#E1232E" />
        <path d="M126 28l11 10" stroke="#E1232E" strokeWidth="6" strokeLinecap="round" />
        {/* R */}
        <path
          d="M156 36V7h18a9 9 0 0 1 0 18h-18M170 25l12 11"
          fill="none"
          stroke="#E1232E"
          strokeWidth="6.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

const EXPIRY_SECONDS = 300; // 5 minutes

export function KhqrModal({
  open,
  khqr,
  onClose,
  onConfirmed,
  confirming,
  checkEndpoint = '/payments/khqr/check',
  confirmLabel,
}) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [checking, setChecking] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [paid, setPaid] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(EXPIRY_SECONDS);

  useEffect(() => {
    if (!open || !khqr?.qrPayload) {
      setQrDataUrl('');
      setPaid(false);
      setStatusMsg('');
      setSecondsLeft(EXPIRY_SECONDS);
      return;
    }
    setSecondsLeft(EXPIRY_SECONDS);
    QRCode.toDataURL(khqr.qrPayload, {
      width: 400,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [open, khqr]);

  // Countdown timer
  useEffect(() => {
    if (!open || !khqr || paid || secondsLeft <= 0) return undefined;
    const tick = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(tick);
  }, [open, khqr, paid, secondsLeft]);

  const expired = secondsLeft <= 0 && !paid;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  async function checkPayment(silent = false) {
    if (!khqr?.md5 || paid) return;
    if (!silent) setChecking(true);
    try {
      const { data: res } = await apiClient.post(checkEndpoint, {
        md5: khqr.md5,
        paymentId: khqr.paymentId,
      });
      if (res.data?.verified) {
        setPaid(true);
        setStatusMsg('Payment verified via Bakong Open API!');
      } else if (!silent) {
        setStatusMsg(res.data?.message || 'Payment not received yet. Ask customer to scan & pay.');
      }
    } catch (err) {
      if (!silent) setStatusMsg(getApiErrorMessage(err));
    } finally {
      if (!silent) setChecking(false);
    }
  }

  useEffect(() => {
    if (!open || !khqr?.md5 || !khqr?.hasToken || paid || expired) return undefined;
    const timer = setInterval(() => {
      checkPayment(true);
    }, 4000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, khqr?.md5, khqr?.hasToken, paid, expired]);

  if (!open || !khqr) return null;

  function handleDownloadQr() {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `KHQR-${khqr.orderNumber || khqr.reference || 'payment'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 backdrop-blur-md p-4 overflow-y-auto">
      <div className="relative w-full max-w-[380px] rounded-3xl bg-white shadow-2xl overflow-hidden animate-fade-in-up border border-slate-200">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 z-20 h-8 w-8 rounded-full bg-white/90 hover:bg-white text-slate-700 shadow flex items-center justify-center transition"
        >
          <X className="h-4 w-4" />
        </button>

        {/* KHQR Poster Card */}
        <div className="relative bg-white overflow-hidden">
          {/* Top Red Bar with angled corner notch */}
          <div className="relative h-4 w-full bg-[#E1232E]">
            <div
              className="absolute left-0 top-4 w-0 h-0"
              style={{
                borderTop: '14px solid #E1232E',
                borderRight: '14px solid transparent',
              }}
            />
          </div>

          <div className="px-6 pt-6 pb-5 text-center relative z-10">
            {/* KHQR Red Wordmark */}
            <KhqrWordmark />

            {/* QR Frame with Soft-Grey Rounded Corner Brackets */}
            <div className="relative mx-auto mt-5 w-[216px] h-[216px] p-3.5 flex items-center justify-center">
              {/* 4 Corner Brackets */}
              <span className="absolute top-0 left-0 h-9 w-9 border-t-[3.5px] border-l-[3.5px] border-slate-300 rounded-tl-2xl pointer-events-none" />
              <span className="absolute top-0 right-0 h-9 w-9 border-t-[3.5px] border-r-[3.5px] border-slate-300 rounded-tr-2xl pointer-events-none" />
              <span className="absolute bottom-0 left-0 h-9 w-9 border-b-[3.5px] border-l-[3.5px] border-slate-300 rounded-bl-2xl pointer-events-none" />
              <span className="absolute bottom-0 right-0 h-9 w-9 border-b-[3.5px] border-r-[3.5px] border-slate-300 rounded-br-2xl pointer-events-none" />

              {qrDataUrl ? (
                <div className="relative w-full h-full">
                  <img src={qrDataUrl} alt="KHQR Code" className="w-full h-full object-contain" />
                  <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="rounded-full bg-white p-[2px] shadow-sm">
                      <BakongEmblem size={26} />
                    </span>
                  </span>
                </div>
              ) : (
                <Loader2 className="h-8 w-8 text-slate-400 animate-spin" />
              )}
            </div>

            {/* Merchant Info (matching poster typography) */}
            <div className="mt-4 space-y-1">
              <p className="text-[22px] font-black tracking-tight text-slate-950 leading-tight uppercase">
                {khqr.merchantName || 'COMPUTER STORE'}
              </p>
              {khqr.merchantId && (
                <p className="text-[12.5px] font-bold text-slate-800 tracking-wide">
                  Merchant ID {khqr.merchantId}
                </p>
              )}
            </div>

            {/* Amount Pill */}
            <div className="mt-3.5 inline-flex items-baseline gap-2.5 rounded-full bg-slate-50 border border-slate-200/90 px-5 py-1.5">
              <span className="text-xl font-black text-slate-950 tabular-nums">
                ${Number(khqr.amountUsd || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                ≈ {Number(khqr.amountKhr || 0).toLocaleString()} ៛
              </span>
            </div>

            {/* Bottom Poster Footer: Member of Bakong + Supported Banks */}
            <div className="mt-5 pt-2 flex items-end justify-between text-left relative">
              <div className="relative z-10">
                <p className="text-[10px] italic font-semibold text-slate-600 leading-none mb-1">
                  Member of
                </p>
                <div className="flex items-center gap-1.5">
                  <svg width="24" height="24" viewBox="0 0 40 40" aria-hidden="true">
                    <g transform="translate(20 20)" fill="none" stroke="#E1232E" strokeWidth="2.6" strokeLinejoin="round">
                      <rect x="-10" y="-10" width="20" height="20" rx="2" />
                      <rect x="-10" y="-10" width="20" height="20" rx="2" transform="rotate(45)" />
                    </g>
                    <circle cx="20" cy="20" r="4.2" fill="none" stroke="#E1232E" strokeWidth="2.2" />
                  </svg>
                  <div className="leading-none">
                    <p className="text-[12px] font-black text-[#E1232E] tracking-tight">បាគង</p>
                    <p className="text-[6.5px] font-extrabold text-[#E1232E] tracking-[0.22em] mt-0.5">
                      BAKONG
                    </p>
                  </div>
                </div>
                <p className="mt-1.5 text-[9.5px] font-semibold text-slate-500">
                  ABA · ACLEDA · Wing · Canadia · All Banks
                </p>
              </div>
            </div>
          </div>

          {/* Bottom-Right Sweeping Red Wave Decoration */}
          <svg
            viewBox="0 0 180 120"
            className="absolute -right-2 -bottom-2 w-40 h-28 pointer-events-none select-none"
            aria-hidden="true"
          >
            <path
              d="M180 120 V18 C135 5, 92 22, 68 58 C52 82, 42 104, 34 120 H84 C94 98, 108 74, 130 62 C148 52, 166 56, 180 68 Z"
              fill="#E1232E"
            />
          </svg>
        </div>

        {/* Action Panel */}
        <div className="bg-slate-50 border-t border-slate-200 px-5 py-4 space-y-2.5">
          {paid ? (
            <div className="flex items-center justify-center gap-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-2 text-xs font-bold">
              <CheckCircle2 className="h-4 w-4" />
              Payment Verified! Ready to complete sale.
            </div>
          ) : expired ? (
            <div className="flex items-center justify-center gap-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 px-3 py-2 text-xs font-bold">
              <Clock className="h-4 w-4" />
              QR Expired — Close and generate a new QR.
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-2 truncate">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E1232E] shrink-0" />
                <span className="truncate">
                  {statusMsg || (khqr.hasToken ? 'Waiting for payment...' : 'Scan to pay')}
                </span>
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold shrink-0 ${
                  secondsLeft <= 60
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-slate-200/80 text-slate-800'
                }`}
              >
                <Clock className="h-3 w-3" />
                {mins}:{secs}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2">
            <div className="flex items-center gap-2">
              {khqr.hasToken && !paid && !expired && (
                <button
                  type="button"
                  disabled={checking}
                  onClick={() => checkPayment(false)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
                  Check Status
                </button>
              )}

              <button
                type="button"
                disabled={!qrDataUrl}
                onClick={handleDownloadQr}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition"
              >
                <Download className="h-3.5 w-3.5" />
                Download KHQR
              </button>
            </div>

            <button
              type="button"
              disabled={confirming}
              onClick={onConfirmed}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white py-2.5 text-sm font-bold shadow-sm transition"
            >
              {confirming ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {confirmLabel || (paid ? 'Complete Sale' : 'Confirm Paid & Complete Sale')}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
