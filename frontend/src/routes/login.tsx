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
import { getKarigarsApi } from "@/lib/api";

export function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"admin" | "karigar">("admin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [karigars, setKarigars] = useState<any[]>([]);

  useEffect(() => {
    // Check if already logged in
    const session = localStorage.getItem("aurum_user");
    if (session) {
      try {
        const user = JSON.parse(session);
        if (user.role === "karigar") navigate("/karigars");
        else navigate("/");
      } catch (e) {
        localStorage.removeItem("aurum_user");
      }
    }

    // Pre-fetch Karigars for validation
    getKarigarsApi().then((data) => {
      if (data) setKarigars(data);
    });
  }, [navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      toast.error("Please enter both ID/Username and Password");
      return;
    }

    setLoading(true);

    if (mode === "admin") {
      // Default Admin Authentication
      if (
        (username.trim().toLowerCase() === "admin" && password === "admin123") ||
        (username.trim().toLowerCase() === "rakesh" && password === "123456")
      ) {
        const userSession = {
          username: username.trim(),
          name: username.trim().toLowerCase() === "admin" ? "Admin Owner" : "Rakesh Mehta",
          role: "admin",
          loginTime: new Date().toISOString(),
        };
        localStorage.setItem("aurum_user", JSON.stringify(userSession));
        toast.success(`Welcome back, ${userSession.name}! Authenticated as Admin.`);
        setLoading(false);
        navigate("/");
      } else {
        setLoading(false);
        toast.error("Invalid Admin Username or Password. Try 'admin' / 'admin123'");
      }
    } else {
      // Karigar Authentication from MongoDB
      const foundKarigar = karigars.find(
        (k) =>
          k.username?.toLowerCase() === username.trim().toLowerCase() &&
          k.password === password
      );

      if (foundKarigar) {
        const karigarSession = {
          username: foundKarigar.username,
          name: foundKarigar.name,
          role: "karigar",
          code: foundKarigar.code,
          specialization: foundKarigar.specialization,
          loginTime: new Date().toISOString(),
        };
        localStorage.setItem("aurum_user", JSON.stringify(karigarSession));
        toast.success(`Welcome Karigar ${foundKarigar.name}! Authenticated successfully.`);
        setLoading(false);
        navigate("/karigars");
      } else {
        setLoading(false);
        toast.error("Karigar ID or Password invalid. Check Karigar credentials created in Karigar Hub.");
      }
    }
  };

  const fillDemoAdmin = () => {
    setMode("admin");
    setUsername("admin");
    setPassword("admin123");
  };

  const fillDemoKarigar = () => {
    setMode("karigar");
    if (karigars.length > 0) {
      setUsername(karigars[0].username || "ramesh_krg");
      setPassword(karigars[0].password || "123456");
    } else {
      setUsername("ramesh_krg");
      setPassword("123456");
    }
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
          <div className="grid size-16 mx-auto place-items-center rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-600 text-white font-extrabold shadow-lg border border-amber-300/40 text-2xl">
            ✨
          </div>
          <div className="flex items-center justify-center gap-2">
            <h1 className="text-2xl font-black tracking-tight text-slate-900 font-display">
              Jewellarify ERP Software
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
                onClick={fillDemoKarigar}
                className="text-xs text-amber-700 hover:text-amber-800 font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Hammer className="size-3.5" />
                Are you a Karigar? Switch to Karigar Goldsmith Login
              </button>
            ) : (
              <button
                type="button"
                onClick={fillDemoAdmin}
                className="text-xs text-amber-700 hover:text-amber-800 font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <ShieldCheck className="size-3.5" />
                Are you Admin / Manager? Switch to Admin Login
              </button>
            )}

            {/* Quick Demo Autofill Hint */}
            <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-slate-500">
              <Sparkles className="size-3 text-amber-600" />
              <span>Demo Login: </span>
              <button
                type="button"
                onClick={fillDemoAdmin}
                className="text-amber-800 font-medium underline hover:text-amber-900"
              >
                Admin (admin / admin123)
              </button>
            </div>
          </div>
        </div>

        {/* Footer Info */}
        <p className="text-center text-[11px] text-slate-500">
          Aurum Bullion & Jewellery ERP v2026.4 · Secured with MongoDB Atlas & HUID BIS Verification
        </p>
      </div>
    </div>
  );
}
