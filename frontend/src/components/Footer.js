import { Instagram } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-zinc-900/50 border-t border-zinc-800 py-4">
      <div className="container mx-auto px-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-zinc-500">
          <div className="flex items-center gap-4">
            <a
              href="https://instagram.com/sousasinger"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 hover:text-pink-400 transition-colors"
              data-testid="footer-instagram"
            >
              <Instagram className="w-4 h-4" />
              @sousasinger
            </a>
          </div>
          <p className="flex items-center gap-1">
            <span className="text-lg">©</span> 2024 Show Time
          </p>
        </div>
      </div>
    </footer>
  );
}
