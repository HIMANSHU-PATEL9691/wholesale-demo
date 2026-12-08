import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  ShieldCheck,
  Lock,
  User,
  Key,
  Hammer,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { loginApi } from "@/lib/api";

export function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"admin" | "karigar">("admin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const session = localStorage.getItem("aurum_user");
    const token = localStorage.getItem("aurum_token");
    if (session && token) {
      try {
        const user = JSON.parse(session);
        if (String(user.role || "").toLowerCase() === "karigar") navigate("/karigars");
        else navigate("/");
      } catch (e) {
        localStorage.removeItem("aurum_user");
        localStorage.removeItem("aurum_token");
      }
    }
  }, [navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      toast.error("Please enter both ID/Username and Password");
      return;
    }

    setLoading(true);
    setErrorMsg("");
    try {
      const response = await loginApi({
        username: username.trim(),
        password,
        mode,
      });

      if (!response?.token || !response?.user) {
        throw new Error("Invalid authentication response from server");
      }

      const normalizedRole = String(response.user.role || "STAFF").toLowerCase();
      const userSession = {
        id: response.user.id,
        tenantId: response.user.tenantId,
        username: response.user.username,
        name: response.user.name,
        role: normalizedRole,
        karigarId: response.user.karigarId || response.user.karigar?.id || null,
        code: response.user.karigar?.code || undefined,
        specialization: response.user.karigar?.specialization || undefined,
        loginTime: new Date().toISOString(),
      };

      localStorage.setItem("aurum_token", response.token);
      localStorage.setItem("aurum_user", JSON.stringify(userSession));
      toast.success(`Welcome ${userSession.name}! Authenticated successfully.`);

      if (normalizedRole === "karigar") {
        navigate("/karigars");
      } else {
        navigate("/");
      }
    } catch (err: any) {
      const msg = err?.message || "Invalid Username or Password";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const switchToAdmin = () => {
    setMode("admin");
    setUsername("");
    setPassword("");
    setErrorMsg("");
  };

  const switchToKarigar = () => {
    setMode("karigar");
    setUsername("");
    setPassword("");
    setErrorMsg("");
  };

  return (
    <div className="min-h-screen w-full bg-white text-slate-900 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background Soft Gold Glow Effects */}
      <div className="absolute -top-32 -left-32 size-96 rounded-full bg-amber-200/30 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 size-96 rounded-full bg-amber-300/30 blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-[650px] rounded-full bg-gradient-to-tr from-amber-100/40 via-amber-50/60 to-transparent blur-3xl pointer-events-none" />

      {/* Main Login Card Container */}
      <div className="w-full max-w-md space-y-6 relative z-10">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto size-20 overflow-hidden rounded-2xl bg-black p-1 shadow-lg border border-amber-300/60 flex items-center justify-center">
            <img
              src="/logo.png"
              alt="JEWELLARIEFY ERP Logo"
              className="size-full rounded-xl object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).src = "/favicon.png";
              }}
            />
          </div>
          <div className="flex items-center justify-center gap-2">
            <h1 className="text-2xl font-black tracking-tight text-slate-900 font-display">
              JEWELLARIEFY ERP
            </h1>
            <span className="rounded-md bg-amber-500 text-white text-[10px] font-extrabold px-2 py-0.5 shadow-2xs">
              PRO
            </span>
          </div>
          <p className="text-xs text-amber-900/80 font-bold uppercase tracking-wider">
            Ankit Jewellers · Govt. Approved BIS Wholesale Jewellery ERP
          </p>
        </div>


        {/* Login Box */}
        <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-xl shadow-amber-900/5 space-y-6">
          {/* Auth Mode Toggle Tabs */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setMode("admin");
                setUsername("");
                setPassword("");
                setErrorMsg("");
              }}
              className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === "admin"
                  ? "bg-amber-600 text-white font-bold shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ShieldCheck className="size-3.5" /> Admin / Staff
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("karigar");
                setUsername("");
                setPassword("");
                setErrorMsg("");
              }}
              className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === "karigar"
                  ? "bg-amber-600 text-white font-bold shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Hammer className="size-3.5" /> Karigar Portal
            </button>
          </div>

          <div className="space-y-1 text-center">
            <h2 className="text-base font-bold text-slate-900">
              {mode === "admin" ? "Admin & Management Login" : "Karigar Goldsmith Login"}
            </h2>
            <p className="text-xs text-slate-500">
              {mode === "admin"
                ? "Enter staff credentials to open complete ERP workspace"
                : "Enter your Karigar ID & Password to view your job work"}
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleLogin} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <Label htmlFor="login-user" className="text-slate-700 font-semibold">
                {mode === "admin" ? "Admin / Staff Username" : "Karigar Login ID (Username)"}
              </Label>
              <div className="relative">
                <User className="size-4 absolute left-3 top-2.5 text-slate-400 pointer-events-none" />
                <Input
                  id="login-user"
                  type="text"
                  placeholder={mode === "admin" ? "e.g. admin" : "e.g. ramesh_krg"}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="pl-9 bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:ring-amber-600/20"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-pass" className="text-slate-700 font-semibold">
                Password
              </Label>
              <div className="relative">
                <Lock className="size-4 absolute left-3 top-2.5 text-slate-400 pointer-events-none" />
                <Input
                  id="login-pass"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9 pr-9 bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:ring-amber-600/20"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {errorMsg ? (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
              >
                {errorMsg}
              </div>
            ) : null}

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-10 gap-2 font-bold text-sm bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white shadow-md shadow-amber-600/20 transition-all"
            >
              {loading ? (
                "Authenticating..."
              ) : (
                <>
                  Login to {mode === "admin" ? "ERP Software" : "Karigar Portal"}
                  <ArrowRight className="size-4" />
                </>
              )}
            </Button>
          </form>

          {/* Toggle Portal Link */}
          <div className="pt-3 border-t border-slate-100 text-center space-y-2">
            {mode === "admin" ? (
              <button
                type="button"
                onClick={switchToKarigar}
                className="text-xs text-amber-700 hover:text-amber-800 font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Hammer className="size-3.5" />
                Are you a Karigar? Switch to Karigar Goldsmith Login
              </button>
            ) : (
              <button
                type="button"
                onClick={switchToAdmin}
                className="text-xs text-amber-700 hover:text-amber-800 font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <ShieldCheck className="size-3.5" />
                Are you Admin / Manager? Switch to Admin Login
              </button>
            )}

            <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-slate-500">
              <Sparkles className="size-3 text-amber-600" />
              <span>Authenticated via PostgreSQL JWT Session</span>
            </div>
          </div>
        </div>

        {/* Footer Info */}
        <p className="text-center text-[11px] text-slate-500">
          JEWELLARIEFY ERP v2026.4 · Secured with PostgreSQL & Prisma · HUID BIS Verification
        </p>
      </div>
    </div>
  );
}
