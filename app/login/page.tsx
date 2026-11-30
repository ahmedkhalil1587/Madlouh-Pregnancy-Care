"use client";

import { FormEvent, Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CircleCheck, ShieldCheck } from "lucide-react";
import { api } from "@/lib/client";

type Mode = "login" | "signup";
type AccountType = "doctor" | "patient";

function AuthForm() {
  const params = useSearchParams();
  const returnTo = params.get("return_to") || "/";
  const [mode, setMode] = useState<Mode>("login");
  const [step, setStep] = useState<"details" | "code" | "pending">("details");
  const [accountType, setAccountType] = useState<AccountType>("patient");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const payload = () => ({ email, mode, ...(mode === "signup" ? { accountType, fullName } : {}) });
  const switchMode = (next: Mode) => { setMode(next); setStep("details"); setError(""); setCode(""); };

  const sendCode = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true); setError("");
    try { await api("/api/auth/request-otp", payload()); setStep("code"); }
    catch (err) { setError(err instanceof Error ? err.message : "تعذر إرسال الرمز"); }
    finally { setSaving(false); }
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true); setError("");
    try {
      const result = await api<{ pending?: boolean }>("/api/auth/verify-otp", { ...payload(), code });
      if (result.pending) setStep("pending");
      else window.location.replace(returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/");
    } catch (err) { setError(err instanceof Error ? err.message : "رمز التحقق غير صحيح"); }
    finally { setSaving(false); }
  };

  return (
    <main className="auth-wrap">
      <section className="auth-card">
        <img className="welcome-logo" src="/madlouhmed-logo.jfif" alt="مجمع المدلوح الطبي MadlouhMed" />
        {step === "pending" ? (
          <div className="done">
            <CircleCheck />
            <h2>استلمنا طلبك</h2>
            <p>طلب حساب الطبيب قيد مراجعة الإدارة. سيصلك بريد على <b dir="ltr">{email}</b> فور الموافقة، وبعدها تسجّل الدخول برمز يصلك على البريد.</p>
            <button className="btn lg" onClick={() => switchMode("login")}>العودة لتسجيل الدخول</button>
          </div>
        ) : <>
          <h1>{mode === "login" ? "تسجيل الدخول" : "حساب جديد"}</h1>
          <p>{mode === "login" ? "ندخلك برمز تحقق يصل إلى بريدك، بدون كلمة مرور." : "اختر نوع الحساب ثم أكّد بريدك برمز يصلك عليه."}</p>
          <div className="seg" role="tablist">
            <button type="button" className={mode === "login" ? "on" : ""} onClick={() => switchMode("login")}>تسجيل الدخول</button>
            <button type="button" className={mode === "signup" ? "on" : ""} onClick={() => switchMode("signup")}>حساب جديد</button>
          </div>
          {error && <div className="notice error" style={{ marginBottom: 14 }}>{error}</div>}
          {step === "details" ? (
            <form onSubmit={sendCode}>
              {mode === "signup" && <>
                <div className="choice">
                  <label><input type="radio" name="type" checked={accountType === "patient"} onChange={() => setAccountType("patient")} />مريضة<small>أي بريد إلكتروني. يكفي رمز التحقق.</small></label>
                  <label><input type="radio" name="type" checked={accountType === "doctor"} onChange={() => setAccountType("doctor")} />طبيب<small>بريد المجمع @madlouh.com.sa، ويحتاج موافقة الإدارة.</small></label>
                </div>
                <label>الاسم الكامل<input required minLength={3} value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" /></label>
              </>}
              <label>البريد الإلكتروني
                <input type="email" required dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email"
                  placeholder={mode === "signup" && accountType === "doctor" ? "name@madlouh.com.sa" : "name@example.com"} />
              </label>
              <button className="primary" disabled={saving}><ShieldCheck />{saving ? "جارٍ الإرسال…" : "إرسال رمز التحقق"}</button>
            </form>
          ) : (
            <form onSubmit={verify}>
              <label>رمز التحقق
                <input required inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" placeholder="••••••" value={code} onChange={(e) => setCode(e.target.value)} />
                <small>أرسلنا رمزًا من 6 أرقام إلى <span dir="ltr">{email}</span>. صالح 10 دقائق.</small>
              </label>
              <button className="primary" disabled={saving}><ShieldCheck />{saving ? "جارٍ التحقق…" : mode === "login" ? "دخول" : "إنشاء الحساب"}</button>
              <button type="button" className="btn lg" onClick={() => { setStep("details"); setCode(""); setError(""); }}>تغيير البريد</button>
            </form>
          )}
        </>}
      </section>
    </main>
  );
}

export default function LoginPage() {
  return <Suspense fallback={null}><AuthForm /></Suspense>;
}
