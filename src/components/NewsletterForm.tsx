import { useState } from "react";
import { subscribeNewsletter } from "../lib/api";

export default function NewsletterForm({ variant = "dark" }: { variant?: "dark" | "light" }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    try {
      await subscribeNewsletter(email);
      setStatus("done");
      setEmail("");
    } catch {
      setStatus("error");
    }
  };

  if (status === "done") {
    return (
      <p className={variant === "dark" ? "text-cream/80 text-sm" : "text-espresso/70 text-sm"}>
        You're subscribed. We'll email you when we send a drop or update.
      </p>
    );
  }

  return (
    <div className="w-full min-w-0">
      <form onSubmit={handleSubmit} className="flex w-full min-w-0">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@email.com"
          className={
            variant === "dark"
              ? "w-full min-w-0 flex-1 bg-cream/10 border border-cream/20 rounded-l-full px-3 sm:px-4 py-2.5 text-sm placeholder:text-cream/40 focus:outline-none focus:border-cola-red"
              : "w-full min-w-0 flex-1 bg-transparent px-3 sm:px-5 py-3 text-espresso placeholder:text-espresso/40 focus:outline-none"
          }
        />
        <button
          disabled={status === "loading"}
          className={
            variant === "dark"
              ? "shrink-0 whitespace-nowrap bg-cola-red text-[#fbf5e9] border-2 border-[#1e1a18] px-3 sm:px-4 rounded-r-full text-sm font-semibold hover:bg-cola-red-dark transition-colors disabled:opacity-60 cursor-pointer"
              : "shrink-0 whitespace-nowrap bg-cola-red text-[#fbf5e9] border-2 border-[#1e1a18] shadow-[0_2px_0_#1e1a18] active:translate-y-0.5 px-3 sm:px-6 py-2.5 rounded-full font-semibold hover:bg-[#b81d1d] transition-all disabled:opacity-60 cursor-pointer"
          }
        >
          {status === "loading" ? "…" : variant === "dark" ? "Join" : "Subscribe"}
        </button>
      </form>
      <p className={variant === "dark" ? "mt-2 text-[10px] text-cream/55" : "mt-2 text-[10px] text-espresso/50"}>
        Occasional launch and offer emails. Unsubscribe anytime.
      </p>
      {status === "error" && (
        <p className="text-cola-red text-xs mt-2">Something went wrong, try again in a moment.</p>
      )}
    </div>
  );
}
