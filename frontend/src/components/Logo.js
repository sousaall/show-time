import { Music2 } from "lucide-react";

export default function Logo({ className = "", size = "default" }) {
  const sizes = {
    small: "text-xl",
    default: "text-3xl",
    large: "text-5xl"
  };

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="relative">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-500 via-purple-500 to-yellow-500 rounded-full blur-lg opacity-50" />
        <div className="relative bg-zinc-900 p-3 rounded-full border border-white/10">
          <Music2 className={`${size === "small" ? "w-5 h-5" : size === "large" ? "w-10 h-10" : "w-7 h-7"} text-blue-500`} />
        </div>
      </div>
      <div>
        <h1 className={`font-bold ${sizes[size]} gradient-text tracking-tight`} style={{ fontFamily: 'Outfit, sans-serif' }}>
          Show Time
        </h1>
      </div>
    </div>
  );
}
