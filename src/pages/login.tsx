import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { ArrowLeft, CalendarDays, CheckCircle2, Eye, EyeOff, Fingerprint, Lock, Plane, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { limparNavegacao } from "@/lib/navigation-state";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { API_BASE } from "@/lib/api";

const flightRoutes = [
  { y: "-18vh", duration: "19s", delay: "-4s", size: 22, opacity: 0.34 },
  { y: "8vh", duration: "25s", delay: "-14s", size: 16, opacity: 0.2 },
  { y: "25vh", duration: "23s", delay: "-8s", size: 18, opacity: 0.25 },
  { y: "-34vh", duration: "31s", delay: "-22s", size: 14, opacity: 0.16 },
  { y: "35vh", duration: "25s", delay: "-17s", size: 20, opacity: 0.22 },
];

function isValidUsername(value: string) {
  return value.length > 0 && !/\s/.test(value);
}

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
  }, []);

  if (!installEvent) return null;

  const install = async () => {
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  };

  return (
    <button
      type="button"
      onClick={() => void install()}
      className="fixed left-1/2 top-2 z-30 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#38d7ff]/30 bg-[#38d7ff]/10 px-4 py-1.5 text-xs font-semibold text-[#8be8ff] transition-colors hover:bg-[#38d7ff]/20"
    >
      Instalar Share Brasil
    </button>
  );
}

export default function Login() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberUser, setRememberUser] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isUsernameFocused, setIsUsernameFocused] = useState(false);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [isRecoverySubmitting, setIsRecoverySubmitting] = useState(false);
  const [recoverySuccess, setRecoverySuccess] = useState(false);
  const [recoveryCpf, setRecoveryCpf] = useState("");
  const [recoveryBirthDate, setRecoveryBirthDate] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [recoveryError, setRecoveryError] = useState("");

  // Trava a rolagem da página inteira enquanto o login está aberto
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prev = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      htmlHeight: html.style.height,
      bodyHeight: body.style.height,
    };
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.height = "100%";
    body.style.height = "100%";
    return () => {
      html.style.overflow = prev.htmlOverflow;
      body.style.overflow = prev.bodyOverflow;
      html.style.height = prev.htmlHeight;
      body.style.height = prev.bodyHeight;
    };
  }, []);

  useEffect(() => {
    const savedUser = window.localStorage.getItem("login_username");
    if (savedUser) {
      setUsername(savedUser);
      setRememberUser(true);
    }

    if (!isSupabaseConfigured) {
      setIsCheckingSession(false);
      return;
    }

    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate("/", { replace: true });
      else setIsCheckingSession(false);
    });
  }, [navigate]);

  const handleUsernameChange = (value: string) => {
    setUsername(value.replace(/\s+/g, "").toLowerCase());
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedUsername = username.trim();
    if (!trimmedUsername || !password) {
      toast({
        title: "Campos obrigatórios",
        description: "Preencha seu usuário e senha para continuar.",
        variant: "destructive",
      });
      return;
    }

    if (!isValidUsername(trimmedUsername)) {
      toast({
        title: "Usuário inválido",
        description: "Informe um usuário ou e-mail válido, sem espaços.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      if (!isSupabaseConfigured) {
        throw new Error("Supabase não configurado");
      }
      const formattedLogin = trimmedUsername.includes("@")
        ? trimmedUsername
        : `${trimmedUsername}@share-brasil.com`;

      if (rememberUser) window.localStorage.setItem("login_username", trimmedUsername);
      else window.localStorage.removeItem("login_username");

      const { error } = await supabase.auth.signInWithPassword({
        email: formattedLogin,
        password,
      });
      if (error) throw error;
      limparNavegacao(window.sessionStorage);
      navigate("/", { replace: true });
    } catch (error) {
      console.error("User sign-in failed", error);
      const message = error instanceof Error ? error.message.toLowerCase() : "";
      toast({
        title: "Acesso negado",
        description: message.includes("supabase não configurado")
          ? "Configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY no arquivo .env."
          : message.includes("invalid api key")
          ? "Chave de autenticação do Supabase inválida ou incompleta."
          : message.includes("invalid login credentials") || message.includes("invalid_credentials")
          ? "Usuário ou senha incorretos. Tente novamente."
          : message.includes("email not confirmed")
          ? "E-mail ainda não confirmado. Verifique sua caixa de entrada."
          : "Não foi possível realizar o login. Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordRecovery = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isRecoverySubmitting) return;
    setRecoveryError("");

    const cpf = recoveryCpf.replace(/\D/g, "");
    if (cpf.length !== 11 || !recoveryBirthDate) {
      setRecoveryError("Informe um CPF válido e sua data de nascimento.");
      return;
    }
    if (newPassword.length < 12 || newPassword.length > 128) {
      setRecoveryError("A nova senha deve ter entre 12 e 128 caracteres.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setRecoveryError("As senhas digitadas não são iguais.");
      return;
    }

    setIsRecoverySubmitting(true);
    try {
      const response = await fetch(`${API_BASE}/api/auth/password-reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        cache: "no-store",
        body: JSON.stringify({ cpf, data_nascimento: recoveryBirthDate, nova_senha: newPassword }),
      });
      if (!response.ok) {
        setRecoveryError(response.status === 429
          ? "Muitas tentativas. Aguarde um minuto e tente novamente."
          : "Não foi possível confirmar os dados informados. Confira e tente novamente.");
        return;
      }
      setNewPassword("");
      setConfirmNewPassword("");
      setRecoverySuccess(true);
    } catch {
      setRecoveryError("Não foi possível conectar ao serviço. Tente novamente em instantes.");
    } finally {
      setIsRecoverySubmitting(false);
    }
  };

  const isValid = isValidUsername(username);

  if (isCheckingSession) {
    return <div className="fixed inset-0 bg-[#030814]" aria-label="Verificando sessão" />;
  }

  return (
    <main className="login-root fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#030814] p-[clamp(0.5rem,2dvh,2rem)] text-white">
      <InstallPrompt />

      <style>{`
        .login-root {
          --lg-field-h: clamp(2.5rem, 6.4dvh, 3.5rem);
          --lg-gap: clamp(0.4rem, 1.8dvh, 1.25rem);
          --lg-logo-h: clamp(2rem, 8.5dvh, 5rem);
          --lg-pad-y: clamp(0.75rem, 3dvh, 2.25rem);
          --lg-pad-x: clamp(1rem, 3.2vw + 0.5rem, 2rem);
          --lg-radius: clamp(1.5rem, 5dvh, 3.25rem);
          --lg-font: clamp(0.875rem, 1.9dvh + 0.25rem, 1rem);
        }
        .login-root .lg-card {
          width: 100%;
          max-width: 416px;
          max-height: 100%;
          padding: var(--lg-pad-y) var(--lg-pad-x);
          border-radius: var(--lg-radius);
          overflow-y: auto;
          scrollbar-width: none;
        }
        .login-root .lg-card::-webkit-scrollbar { display: none; }
        .login-root .lg-logo { height: var(--lg-logo-h); width: auto; }
        .login-root .lg-form { display: flex; flex-direction: column; gap: var(--lg-gap); margin-top: var(--lg-gap); }
        .login-root .lg-group { display: flex; flex-direction: column; gap: clamp(0.25rem, 1dvh, 0.5rem); }
        .login-root .lg-field { height: var(--lg-field-h); font-size: var(--lg-font); }
        .login-root .lg-btn {
          height: var(--lg-field-h);
          font-size: var(--lg-font);
          padding: 0 1rem;
          border-radius: 9999px;
        }
        @keyframes login-flight {
          0% { opacity: 0; transform: translate3d(-25vw, var(--flight-y), 0) rotate(45deg) scale(.8); }
          15% { opacity: var(--flight-opacity); }
          85% { opacity: var(--flight-opacity); }
          100% { opacity: 0; transform: translate3d(125vw, var(--flight-y), 0) rotate(45deg) scale(1); }
        }
        .login-flight { animation: login-flight var(--flight-duration) linear var(--flight-delay) infinite; }
        @media (prefers-reduced-motion: reduce) { .login-flight { animation: none; opacity: 0; } }
      `}</style>

      {/* Fundo */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(20,67,122,.5),transparent_55%),radial-gradient(circle_at_bottom_right,rgba(17,94,133,.3),transparent_42%)]" />
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-center bg-no-repeat opacity-20 mix-blend-screen"
        style={{
          backgroundImage: "url('https://upload.wikimedia.org/wikipedia/commons/8/80/World_map_-_low_resolution.svg')",
          backgroundSize: "min(90%, 1400px) auto",
          filter: "invert(70%) sepia(100%) saturate(300%) hue-rotate(150deg) brightness(120%) drop-shadow(0 0 10px rgba(57,208,255,0.2))",
          maskImage: "radial-gradient(circle at center, black 30%, transparent 80%)",
          WebkitMaskImage: "radial-gradient(circle at center, black 30%, transparent 80%)",
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#02050d]/95 via-[#061225]/80 to-[#081b31]/95" />

      {/* Aviões */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {flightRoutes.map((route, index) => (
          <div
            key={index}
            className="login-flight absolute left-0 top-1/2 text-[#39d0ff]"
            style={{
              "--flight-duration": route.duration,
              "--flight-delay": route.delay,
              "--flight-y": route.y,
              "--flight-opacity": route.opacity,
            } as CSSProperties}
          >
            <Plane style={{ width: route.size, height: route.size }} className="drop-shadow-[0_0_12px_rgba(57,208,255,.5)]" />
          </div>
        ))}
      </div>

      {/* Card */}
      <section className="lg-card relative z-20 border border-white/10 bg-[#061223]/75 shadow-[0_40px_80px_-20px_rgba(0,10,20,.85)] backdrop-blur-xl">
        <div className="text-center">
          <img src="/logoshare.branco.png" alt="Logo Share Brasil" className="lg-logo mx-auto object-contain" />
          <p className="mt-[clamp(0.15rem,0.8dvh,0.5rem)] text-[clamp(0.75rem,1.6dvh+0.2rem,0.875rem)] text-[#94a3b8]">
            {isRecoveryMode ? "Redefinição de senha" : "Acesso ao Portal do Colaborador"}
          </p>
        </div>

        {isRecoveryMode ? recoverySuccess ? (
          <div className="lg-form text-center" role="status">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#38d7ff]" />
            <h2 className="text-lg font-semibold text-white">Senha redefinida</h2>
            <p className="text-sm leading-relaxed text-[#94a3b8]">
              Se os dados informados correspondem ao cadastro, sua senha foi alterada. Volte ao login e acesse com sua nova senha.
            </p>
            <Button
              type="button"
              onClick={() => { setIsRecoveryMode(false); setRecoverySuccess(false); setRecoveryError(""); }}
              className="lg-btn w-full border-[rgb(8,108,144)] bg-[rgba(7,119,146,0.92)] font-medium text-black hover:bg-[#6be4ff]"
            >
              Voltar para o login
            </Button>
          </div>
        ) : (
          <form className="lg-form" onSubmit={handlePasswordRecovery}>
            <button
              type="button"
              onClick={() => { setIsRecoveryMode(false); setRecoveryError(""); }}
              className="inline-flex w-fit items-center gap-2 text-sm text-[#94a3b8] transition-colors hover:text-[#38d7ff]"
            >
              <ArrowLeft className="h-4 w-4" /> Voltar ao login
            </button>
            <div>
              <h2 className="text-lg font-semibold text-white">Esqueci minha senha</h2>
              <p className="mt-1 text-sm leading-relaxed text-[#94a3b8]">
                Confirme sua identidade com o CPF e a data de nascimento cadastrados e escolha uma nova senha.
              </p>
            </div>

            <div className="lg-group">
              <Label htmlFor="recovery-cpf" className="ml-1 text-sm font-medium text-[#cbd5e1]">CPF</Label>
              <div className="group relative">
                <Fingerprint className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/30 transition-colors group-focus-within:text-[#38d7ff]" />
                <Input
                  id="recovery-cpf"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={11}
                  value={recoveryCpf}
                  onChange={event => setRecoveryCpf(event.target.value.replace(/\D/g, "").slice(0, 11))}
                  placeholder="Somente números"
                  disabled={isRecoverySubmitting}
                  className="lg-field rounded-2xl border-white/10 bg-white/5 pl-12 pr-4 text-white placeholder:text-white/20 focus-visible:border-[#38d7ff]/50 focus-visible:bg-white/10 focus-visible:ring-[#38d7ff]/50"
                />
              </div>
            </div>

            <div className="lg-group">
              <Label htmlFor="recovery-birth-date" className="ml-1 text-sm font-medium text-[#cbd5e1]">Data de nascimento</Label>
              <div className="group relative">
                <CalendarDays className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/30 transition-colors group-focus-within:text-[#38d7ff]" />
                <Input
                  id="recovery-birth-date"
                  type="date"
                  autoComplete="bday"
                  value={recoveryBirthDate}
                  onChange={event => setRecoveryBirthDate(event.target.value)}
                  disabled={isRecoverySubmitting}
                  className="lg-field [color-scheme:dark] rounded-2xl border-white/10 bg-white/5 pl-12 pr-4 text-white focus-visible:border-[#38d7ff]/50 focus-visible:bg-white/10 focus-visible:ring-[#38d7ff]/50"
                />
              </div>
            </div>

            <div className="lg-group">
              <Label htmlFor="new-password" className="ml-1 text-sm font-medium text-[#cbd5e1]">Nova senha</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                value={newPassword}
                onChange={event => setNewPassword(event.target.value)}
                placeholder="Mínimo de 12 caracteres"
                disabled={isRecoverySubmitting}
                className="lg-field rounded-2xl border-white/10 bg-white/5 px-4 text-white placeholder:text-white/20 focus-visible:border-[#38d7ff]/50 focus-visible:bg-white/10 focus-visible:ring-[#38d7ff]/50"
              />
            </div>

            <div className="lg-group">
              <Label htmlFor="confirm-new-password" className="ml-1 text-sm font-medium text-[#cbd5e1]">Confirmar nova senha</Label>
              <Input
                id="confirm-new-password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                value={confirmNewPassword}
                onChange={event => setConfirmNewPassword(event.target.value)}
                placeholder="Digite a senha novamente"
                disabled={isRecoverySubmitting}
                className="lg-field rounded-2xl border-white/10 bg-white/5 px-4 text-white placeholder:text-white/20 focus-visible:border-[#38d7ff]/50 focus-visible:bg-white/10 focus-visible:ring-[#38d7ff]/50"
              />
            </div>

            {recoveryError && <p className="text-sm leading-relaxed text-red-300" role="alert">{recoveryError}</p>}

            <Button
              type="submit"
              disabled={isRecoverySubmitting || recoveryCpf.length !== 11 || !recoveryBirthDate || newPassword.length < 12 || !confirmNewPassword}
              className="lg-btn w-full border-[rgb(8,108,144)] bg-[rgba(7,119,146,0.92)] font-medium text-black shadow-[0_8px_16px_-10px_rgba(56,215,255,.4)] transition-all hover:bg-[#6be4ff] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/30 disabled:shadow-none"
            >
              {isRecoverySubmitting ? "Verificando dados..." : "Redefinir senha"}
            </Button>
          </form>
        ) : <form className="lg-form" onSubmit={handleSubmit}>
          <div className="lg-group">
            <Label htmlFor="username" className="ml-1 text-sm font-medium text-[#cbd5e1]">LOGIN</Label>
            <div className="group relative">
              <User className={`pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 transition-colors ${isUsernameFocused ? "text-[#38d7ff]" : "text-white/30"}`} />
              <Input
                id="username"
                type="text"
                value={username}
                onChange={(event) => handleUsernameChange(event.target.value)}
                onFocus={() => setIsUsernameFocused(true)}
                onBlur={() => setIsUsernameFocused(false)}
                placeholder="seu.nome"
                autoComplete="username"
                disabled={isSubmitting}
                className={`lg-field rounded-2xl border-white/10 bg-white/5 pl-12 pr-4 text-white placeholder:text-white/20 focus-visible:border-[#38d7ff]/50 focus-visible:bg-white/10 focus-visible:ring-[#38d7ff]/50 ${username.includes("@") ? "" : "min-[420px]:pr-44"}`}
              />
              {!username.includes("@") && (
                <span className={`pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 items-center gap-2 text-sm font-medium min-[420px]:flex ${isUsernameFocused || isValid ? "text-white/60" : "text-white/30"}`}>
                  @share-brasil.com
                  {isValid && !isUsernameFocused && <CheckCircle2 className="h-4 w-4 text-[#38d7ff]" />}
                </span>
              )}
            </div>
          </div>

          <div className="lg-group">
            <Label htmlFor="password" className="ml-1 text-sm font-medium text-[#cbd5e1]">Senha</Label>
            <div className="group relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/30 transition-colors group-focus-within:text-[#38d7ff]" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                disabled={isSubmitting}
                className="lg-field rounded-2xl border-white/10 bg-white/5 pl-12 pr-12 tracking-widest text-white placeholder:text-white/20 placeholder:tracking-normal focus-visible:border-[#38d7ff]/50 focus-visible:bg-white/10 focus-visible:ring-[#38d7ff]/50"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                disabled={isSubmitting}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30 transition-colors hover:text-white/80 focus-visible:text-[#38d7ff]"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 px-1">
            <Checkbox
              id="remember-user"
              checked={rememberUser}
              onCheckedChange={(checked) => setRememberUser(checked === true)}
              disabled={isSubmitting}
              className="h-5 w-5 rounded-md border-white/20 bg-white/5 data-[state=checked]:border-[#38d7ff] data-[state=checked]:bg-[#38d7ff] data-[state=checked]:text-[#02111f]"
            />
            <Label htmlFor="remember-user" className="cursor-pointer text-sm font-medium text-[#94a3b8] transition-colors hover:text-white">
              Lembrar meu acesso
            </Label>
          </div>

          <Button
            type="submit"
            disabled={isSubmitting || !isValid || !password}
            className="lg-btn w-full border-[rgb(8,108,144)] bg-[rgba(7,119,146,0.92)] font-medium text-black shadow-[0_8px_16px_-10px_rgba(56,215,255,.4)] transition-all hover:bg-[#6be4ff] hover:shadow-[0_12px_24px_-10px_rgba(56,215,255,.6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38d7ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#061223] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/30 disabled:shadow-none"
          >
            {isSubmitting ? "Autenticando..." : "Acessar Plataforma"}
          </Button>
          <button
            type="button"
            onClick={() => { setIsRecoveryMode(true); setRecoverySuccess(false); setRecoveryError(""); }}
            className="self-center text-sm font-medium text-[#94a3b8] underline-offset-4 transition-colors hover:text-[#38d7ff] hover:underline"
          >
            Esqueci minha senha
          </button>
        </form>
        }
      </section>
    </main>
  );
}
