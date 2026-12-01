import React, { useState } from 'react';
import { ShieldCheck, Lock, LogIn, LogOut, X, AlertTriangle, Loader2 } from 'lucide-react';
import { User } from 'firebase/auth';
import { OWNER_ADMIN_EMAIL, signInOwnerWithGoogle, signOutOwner } from '../firebase';
import { sound } from '../utils/audio';

interface OwnerDeleteGuardModalProps {
  isOpen: boolean;
  ownerUser: User | null;
  actionLabel: string | null;
  onConfirmAuthorizedAction?: () => Promise<void>;
  onClose: () => void;
}

export const OwnerDeleteGuardModal: React.FC<OwnerDeleteGuardModalProps> = ({
  isOpen,
  ownerUser,
  actionLabel,
  onConfirmAuthorizedAction,
  onClose,
}) => {
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const isDeleteRequest = Boolean(actionLabel && onConfirmAuthorizedAction);

  const handleSignInAndProceed = async () => {
    setErrorMsg('');
    setIsBusy(true);
    sound.playClick();
    try {
      await signInOwnerWithGoogle();
      if (onConfirmAuthorizedAction) {
        await onConfirmAuthorizedAction();
      }
      sound.playSuccess();
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'تعذر تسجيل الدخول بحساب المالك. يرجى المحاولة مرة أخرى.';
      setErrorMsg(msg);
    } finally {
      setIsBusy(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMsg('');
    setIsBusy(true);
    sound.playClick();
    try {
      await signOutOwner();
      sound.playSuccess();
      onClose();
    } catch {
      setErrorMsg('تعذر قفل وضع الحذف حالياً.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[10050] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => {
        if (!isBusy) onClose();
      }}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
              {ownerUser ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black leading-tight">
                {isDeleteRequest
                  ? 'تأكيد صلاحية المالك للحذف'
                  : ownerUser
                  ? 'حساب المالك مُفعّل للحذف'
                  : 'حماية المنصة من الحذف'}
              </h3>
              <p className="text-xs font-medium text-slate-300">
                لا يُسمح بحذف أي محتوى إلا من قِبل المالك فقط
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-white/10 text-slate-300 hover:text-white disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          {isDeleteRequest && actionLabel && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-black text-rose-900">
              الإجراء المطلوب: {actionLabel}
            </div>
          )}

          {ownerUser ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 font-black text-sm">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>تم التحقق من حساب المالك بنجاح</span>
              </div>
              <p className="text-xs font-bold text-emerald-700" dir="ltr">
                {ownerUser.email}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                يمكنك الآن تنفيذ عمليات الحذف بأمان. يُنصح بالضغط على «قفل الحذف» عند ترك السبورة الذكية أمام الطلاب.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-2">
              <div className="flex items-center gap-2 text-amber-900 font-black text-sm">
                <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                <span>الحذف محمي بكلمة مرور حساب المالك</span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed font-medium">
                جميع الملفات والكتب والشهادات والباوربوينتات محفوظة بشكل دائم في Firebase، ولا يمكن حذف أي عنصر إلا بعد تسجيل الدخول بحساب المالك المعتمد:
              </p>
              <div
                dir="ltr"
                className="text-xs font-black text-slate-900 bg-white border border-amber-200 rounded-xl px-3 py-2 text-center select-all"
              >
                {OWNER_ADMIN_EMAIL}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl bg-rose-50 border border-rose-300 px-4 py-3 flex items-start gap-2 text-xs font-black text-rose-800">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-2.5 pt-1">
            {!ownerUser ? (
              <button
                id="btn-owner-google-signin"
                type="button"
                disabled={isBusy}
                onClick={handleSignInAndProceed}
                className="w-full py-3.5 px-5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-sm shadow-md active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {isBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري التحقق من حساب المالك...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>
                      {isDeleteRequest
                        ? 'تسجيل الدخول بحساب المالك وتأكيد الحذف'
                        : 'تسجيل الدخول بحساب المالك (Google)'}
                    </span>
                  </>
                )}
              </button>
            ) : (
              <>
                {isDeleteRequest && onConfirmAuthorizedAction && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={async () => {
                      setErrorMsg('');
                      setIsBusy(true);
                      try {
                        await onConfirmAuthorizedAction();
                        sound.playSuccess();
                        onClose();
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error ? err.message : 'تعذر إتمام عملية الحذف.'
                        );
                      } finally {
                        setIsBusy(false);
                      }
                    }}
                    className="w-full py-3.5 px-5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                    <span>تأكيد الحذف نهائياً</span>
                  </button>
                )}

                <button
                  id="btn-owner-lock-signout"
                  type="button"
                  disabled={isBusy}
                  onClick={handleSignOut}
                  className="w-full py-3 px-5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>قفل الحذف (تسجيل خروج المالك)</span>
                </button>
              </>
            )}

            <button
              type="button"
              disabled={isBusy}
              onClick={onClose}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
