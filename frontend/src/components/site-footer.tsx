interface SiteFooterProps {
  sourceFiles?: string[];
  generatedAt?: string | null;
}

export function SiteFooter({ sourceFiles, generatedAt }: SiteFooterProps) {
  return (
    <footer className="mt-auto border-t border-border bg-neutral-50/60">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-6 py-10 text-xs text-neutral-500 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-medium text-neutral-800">Rahul Khanchandani</p>
          <p className="mt-0.5">
            Senior Software Engineer | Full Stack Developer
          </p>
        </div>

        <div className="sm:text-right">
          {sourceFiles && sourceFiles.length > 0 ? (
            <p className="font-mono text-[11px] text-neutral-500">
              Knowledge base built from {sourceFiles.length} resume
              {sourceFiles.length === 1 ? "" : "s"}
              {generatedAt ? ` · ${new Date(generatedAt).toLocaleDateString()}` : ""}
            </p>
          ) : (
            <p className="font-mono text-[11px] text-neutral-400">
              Powered by a single consolidated resume knowledge base
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}
